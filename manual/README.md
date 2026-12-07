# Policies & Procedures Handbook v3.0 — source and build

The single source for the UMS Policies & Procedures Handbook. Everything a CSR reads — the HTML manual, the
per-department Word extracts, the review packets, and (next) the Reference module's articles — is
generated from this directory. **Edit here, never in the outputs.**

## Layout

| Path | What it holds |
|---|---|
| `src/p0.md` … `src/p10.md` | The eleven chapters (the file key is the chapter number since the October 2026 renumber; p4 = Sales). Chapters 0 (CSR Core), 1 (Call Handling) and 10 (Billing & Denials) go into every department guide |
| `src/appendix_a.md`, `_b`, `_c` | Glossary, escalation directory, quick reference cards. Appendices D (changelog) and E (index) are generated |
| `data/*.json` | Structured facts rendered into the text: equipment (`equipment.json`), roster, glossary, fees, changelog, icons, figures. **Curated by hand — these are the source, not generated** |
| `data/chapter_style.json` | Each chapter's department name, colour (light and dark) and icon — the ONE source for the HTML, the Word files, the diagrams and the Reference reader's icons and `--man-pN` tokens |
| `data/extracts.json` | What each department guide (Word) carries: the default chapters, the guide's own chapter, and any extra chapters, sections or cards. Edit this, never the text, to change a guide |
| `data/index.json` | Curated index topics (`extra`): terms the index would not otherwise list — the email update types and note statuses — indexed wherever the text uses them |
| `data/renumber-2026-10.json` | The October 2026 renumber's crosswalk, new section → old. The HTML search uses it to find a section by its old number ("formerly 9.4") |
| `roles.py`, `footnotes.py`, `numbering.py` | Shared by the build and the export: the role resolver, footnotes, section-number display |
| `rasterize_diagrams.py`, `check_pdf.py` | Diagrams and chapter badges as PNGs for Word; the blank-page check on a PDF of the manual |
| `training/` | Material taken out of the manual for the app's Training module (the Billing knowledge check). Not built |
| `data/thumbs.json`, `data/figures_b64.json` | Embedded product photos and screenshots (base64) |
| `mocks_b1.py`, `mocks_b2.py`, `mocks_power.py`, `make_diagrams.py` | Diagram sources. `make_flow_diagrams.py` writes them to `diagrams/` |
| `packets/spec.json` | The departmental review questions, one packet per chapter key except Chapters 8 and 9 (Oxygen and After Hours — the CSR manager reviews them; on 2026-10-12 the Oxygen packet was dissolved into Service and Billing, and the After Hours questions moved to the Field Ops packet, marked ▲ for Parth Shah), plus the Denials packet (`denials`). `make_packets.sh` removes the files of a packet the spec no longer has. A packet's `recipients` list builds one more file per recipient who has questions flagged for them (`Review-Packet-C<N>-<Name>-<Recipient>`): `only` keeps the questions carrying their marker (◆, ▲), `skip` leaves out the questions marked for someone else, and every cut keeps the chapter's closing "Anything else?"; every other recipient uses the chapter packet. A recipient flagged in more than one chapter (Ozaire: Power and Field Ops) gets ONE packet, `Review-Packet-C5-C6-<Recipient>`, each chapter's questions under its own heading, numbered straight through, then one closing "Anything else?" for all of them. They are the questions approved on 2026-10-01/02, renumbered to the October chapters, plus the October additions the operator approves. A row quotes the manual's current text for each section in `sec` (`5.3~text` shows only the table rows containing *text*; `"diagrams": true` shows the section's diagram as an image); `roster` (a chapter key or a list of role names) shows that team's rows cut from the built B.1 directory; a `q` row is an open question. The approved format has no "why" line, so a question carries its ask in its own text. Keys starting with `_` are notes |
| `make_review_packets.py`, `packet_model.py`, `render_packet.js`, `packet_diagrams.py` | The packet build `make_packets.sh` runs: the Markdown packets from `packets/spec.json`, their Word model and renderer, and the diagram screenshots taken from the built HTML |
| `make_review_pdfs.py` | The PDFs that go out beside the packets (`make_packets.sh` runs it): the full handbook's (without Appendix D, the changelog — owner-only), and each reviewed chapter on its own, printed by Chromium from the built HTML handbook in its print-doc mode (`make_html.py`), so they look like the digital handbook — chapter colours and icons, section chips, banners, diagrams — with a cover, a linked contents page and "Page N of M" on every page. Cross-references and web addresses are clickable and the headings are bookmarks; in a chapter PDF a section the chapter does not carry reads "(in the full handbook)" rather than a dead link. Every PDF is checked for blank pages. Output `review-packets/pdf/` |
| `chromium_path.py` | The ONE way the scripts here launch Chromium (`launch(p)`): Playwright's own browser, else the pre-installed one — `CHROMIUM_PATH` or `CHROMIUM`, then the newest `chromium-<build>` under `PLAYWRIGHT_BROWSERS_PATH` or `/opt/pw-browsers`, in either layout (`chrome-linux64/` is the Claude Code web container's). The twin of `test/visual/chromium-path.cjs`; `--check` runs its self-test, which also fails a script that launches Chromium itself (CI) |
| `built_date.py` | The build date every output shows: the date of the last commit touching `src/`, `data/` or `diagrams/` (today's date while any of those has uncommitted changes, or without git). `MANUAL_BUILT=MM/DD/YYYY` overrides it |
| `feedback_report.py` | The reps' feedback as a worklist (cycle 25 E3): Admin → Reference → Handbook → **Export feedback** writes a Google Sheet; download its Feedback tab as CSV and run `python3 feedback_report.py <file>.csv > feedback.md` — the open suggested edits and out-of-date flags grouped by source file, each quoted, then the sections voted not helpful. Re-importing a section whose text changed closes what was raised before the change. `--check` runs its self-test (CI does) |
| `data/quizzes.json`, `quizzes.py` | The official quizzes (handbook app HB3.1): one entry per quiz — `id` (`q-…`), `title`, `section` (the section or chapter it belongs to, as `§8-2`), `passPct`, `status` (`draft` or `published` — HB3.5: a draft is checked like any quiz but only a published one is exported, so nothing reaches readers until the operator approves it), and its `questions`, each single-answer (`correct` an option number from 0), `multi` (`correct` a list) or `truefalse`, with an `explain` (what a wrong answer is shown) and the `section` it tests. `quizzes.py` checks the bank when the export runs — a section that does not exist fails it like a broken cross-reference — and `manual.json` carries the quizzes to Team Tools' Import, which stores them for the handbook app. The format and the rules are in `quizzes.py`'s header; `--check` runs its self-test (CI does) |
| `data/forms.json`, `forms.py` | The handbook's form library (handbook app HB4.1): one entry per form — `id` (`form-…`), `title`, `summary`, `file` (a PDF's name inside the repo's `forms/` folder — the same files Team Tools attaches to external emails) and `sections` (where the handbook offers it, as `§10-19.6`). `forms.py` checks the list when the export runs — a missing or non-PDF file, one over 1 MB, or a section that does not exist fails it — and `manual.json` carries each PDF as a data URI to Team Tools' Import (the `ManualFiles` tab). `--check` runs its self-test (CI does) |
| `packets/spec-october-full.json` | The October 2026 update's full question set, kept as the source for candidate questions; not built |

## Conventions the build enforces

- **Section numbers change only in a deliberate renumber.** Sources use `§5-9.2`; readers see `5.9.2` (`numbering.py`). Cards `§C-5` display as **CARD 5**. The one renumber so far (October 2026) is recorded in `data/renumber-2026-10.json`.
- **Cross-references** are `[[§5-9.2]]`. An unresolvable reference **fails the build** — there are no exemptions.
- **Placeholders** expand from data at build time: `{{eq:…}}` equipment tables, `{{roster:…}}` (`roster:all` is the Appendix B.1 directory, and `roster:pN` one chapter's rows in the same shape — Role, Holder, Backup, How to reach, A–Z by role; `roster:oncall` is the after-hours on-call table, one row per person; `roster:leads` the department leads), `{{glossary:…}}`, `{{fees}}`, `{{waiver-matrix}}`, `{{diagram:name}}`, `{{figure:id}}`, and `{{gallery:id|id|…|title=Name}}` — a tutorial slideshow: the HTML handbook and the app's reader show one slide at a time with Previous / Next (← / →), while Word and every printout show each slide in turn; and `{{lookup:insurance}}` — a sheet the app also offers as a lookup (`data/lookups.json`): print and HTML link the sheet, and the export writes `[Insurance lookup](lookup:insurance)`, which the app's reader opens as the Ctrl/⌘+K drawer's lookup; and `{{peek:id|text}}` — a CRM button or tab named in the text, shown on hover, focus or a tap as its locator screenshot (`id` is a figure in `data/figures.json`; an unknown one fails the build): the HTML handbook carries each named image once, the export writes `[text](peek:fig-…)` and carries the image like any figure, and Word and print keep the words. Use it for the small "where is it" crops, not a full-window screenshot.
- **Roles** are written `` `[ROLE: Name]` `` and must exist in `data/roster.json`. Each links to that person's B.1 row. The match tries the exact role name first (`roles.py`), so name the role exactly.
- **Tables** stay tables in every output. A table whose first header is `Step` is drawn as numbered steps; a header that opens with ✓ or ✗ tints its column green or red (the Do's & Don'ts tables). A list item that opens with `☐` is a checklist line.
- **Footnotes** are `text.[^1]` with `[^1]: note` on its own line in the same level-2 section; they are numbered per section and gathered under "Notes" at its end. A marker without a definition, or the reverse, fails the build.
- **Headings:** in the HTML, a section number is a chip in its chapter's colour and the section heading carries a thinner left rule; sub-section numbers take the colour. Both are keyed off the heading id, so the source needs no markup.
- **Wording:** MA means only Medicare Advantage — Medical Assistant is written in full. The first mention in a chapter is "traditional (Original) Medicare", later ones "traditional Medicare".
- **Glossary:** an abbreviation whose definition spells it out becomes a search synonym in the app. A full-name entry such as "Original Medicare" is there so a search for the other name finds the glossary.
- **Callouts** are `> **Critical — …**`, `**Policy**`, `**Watch-out**`, `**Script**` or `**Note**`. Critical is reserved for patient safety or federal law.
- **`[PENDING: …]`** markers are allowed in drafts; `RELEASE=1 python3 build.py` fails while any remain.

## Building

Requires **Python 3.12+** (the build uses 3.12 f-strings) with `markdown`, `beautifulsoup4`, Playwright (Chromium) and Pillow, and Node with the `docx` package. LibreOffice Writer is optional: only `make_all.sh`'s blank-page check of the Word PDF uses it.

**In a Claude Code cloud container** (the default `python3` there is 3.11, and Python Playwright must match the pre-installed Chromium in `/opt/pw-browsers`):

```bash
/usr/bin/python3.12 -m pip install --break-system-packages markdown beautifulsoup4 "playwright==1.56.0" pillow pypdf
mkdir -p /tmp/py && ln -sf /usr/bin/python3.12 /tmp/py/python3   # then run the scripts with PATH=/tmp/py:$PATH
apt-get update && apt-get install -y libreoffice-writer           # optional — the Word PDF check only
PATH=/tmp/py:$PATH MANUAL_OUT=/tmp/out ./make_all.sh && PATH=/tmp/py:$PATH MANUAL_OUT=/tmp/out ./make_packets.sh
```

Behind the container's HTTPS proxy, `make_review_pdfs.py` fetches the IBM Plex web fonts itself (through the proxy and its CA bundle); without them the PDFs fall back to a system font.

```bash
./make_all.sh        # manual HTML + Word extracts, with all structural and render checks
./make_packets.sh    # review packets (Markdown + Word) and the review PDFs (review-packets/pdf/); run after make_all.sh — packet_diagrams.py and make_review_pdfs.py use the built HTML (Python Playwright)
```

**The HTML manual** (`Policies-and-Procedures-Handbook-v3.0.html`, one file): search finds a section by its current number first, then by its old number with a "formerly 9.4" label, and "part N" opens the chapter that part became. **Print section** and **Print cards** sit in the breadcrumb bar; Ctrl+P still prints the quick-reference cards. It works at phone width (one column; Contents & search opens a panel that scrolls on its own), and dark mode never prints.

**The Word manual** (`docx/Policies-and-Procedures-Handbook-v3.0.docx`) opens with a cover and a linked contents list; Word asks to update fields when it opens — answer **Yes** to fill in the page numbers. Every diagram prints on its own landscape page, and headings carry outline levels, so a PDF made from it has bookmarks. The department guides are the same copy without the cover.

Output goes to `$MANUAL_OUT` (default `./dist`). The packets are `review-packets/Review-Packet-C<N>-<Name>.md` and `review-packets/word/Review-Packet-C<N>-<Name>.docx`; a reported MISSING names a section or directory row that a question quotes but the manual no longer has. A question is answered on a fill-in line ("Correct, or needs change? ____"), not checkboxes, since the packets go out as Google Docs. The full manual's Word file opens with a cover and a contents list linked to every chapter and section — Word fills its page numbers when the file opens (answer **Yes** to updating fields) — and every diagram prints on a landscape page of its own. Its headings carry outline levels, so a PDF saved from Word (Save as PDF → Options → *Create bookmarks using: Headings*) has bookmarks. A PDF of the Word manual is made and checked for blank pages only where LibreOffice works; otherwise export it from Word or Google Docs and check it by eye. `out/` holds intermediate Markdown. Both are git-ignored.

## Reference articles (team-tools)

`python3 export_reference.py` (run last by `make_all.sh`, or on its own — it needs only Python 3.12)
writes `$MANUAL_OUT/reference/manual.json` — **the one file to upload**. It carries the version and build
date, the Chapter 1 call router, the dated changelog, the images every section cites (icons, figures,
equipment photos — the import stores them in the KB spreadsheet's `ManualImages` tab), and the articles: one per level-2 section, one per quick reference card, one per
Appendix B section, one glossary article, and the front page — ids `man-5-9`, `man-c-5`, `man-b-1`, `man-a`,
`man-howto`. Bodies are the Markdown the Reference renderer draws: callouts stay `>` blocks, Script callouts
become copyable snippets, cross-references become `kb:man-5-9#5.9.2` links. **The export fails and writes
nothing** on a reference or role that does not resolve (in a body, the router or the changelog), a body over
the Reference limit (49,000 characters), HTML the renderer would print literally, or a placeholder left
unexpanded. It is deterministic, so exporting unchanged source gives identical files and a re-import changes
nothing.

To load it: Reference → **Manual** → **Choose File** → `manual.json` from your computer → **Check** →
**Import** (no Drive: the domain disables Apps Script's Drive). Articles arrive as **drafts**; sections are **read-only in the app** (this directory is the one
source — reps send corrections with "Suggest an edit"). A section the manual no longer has is listed on the
check and removed only if you tick the box. In Reference the manual reads as one continuous page per chapter,
with working cross-references, previews, the call router in the Ctrl/⌘+K drawer, and section-number search
(`5.9`, `5-9`, `§5-9`, `card 5`, `chapter 5`). Departments are labelled "Chapter NN — Name"; the app still reads
older "Part NN —" labels.

**Diagrams are different: they ship with the app's code.** When the export runs inside the team-tools repo
it also rewrites `web-app/kb/script_manual_diagrams.html` from `diagrams/*.svg` — allowlisted, themed for
the app (light and dark) and cross-linked — but only when a diagram changed. A changed diagram therefore
reaches Reference by **commit + deploy**, not by the import; the Node harness fails if a diagram changed and
the partial was not regenerated.
