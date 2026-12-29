# test/cards — measuring the insurance-card reader

Made-up insurance cards, drawn by code, and a run of the page's own reader over
them. **Never put a real card here, not even a blanked one** — this repository
is public. The names, numbers and layouts are invented; insurers' names appear
because reading them is what is measured.

| File | What it is |
|---|---|
| `draw.js` | The cards (`CARDS`) and the photos of them (`SCENES`): one card, several on one photo, on its side, upside down, on its end, at an angle, dark, blurred, with glare, small, or photocopied. Browser code; it needs only a canvas |
| `bench.mjs` | Runs `web-app/intake/script_intake.html`'s own reader over the scenes in Chromium and says what came out right, missing or wrong |

```bash
node test/cards/bench.mjs                    # every scene (about a minute and a half)
node test/cards/bench.mjs side- two-         # the scenes whose names start so
node test/cards/bench.mjs --shots <dir>      # also save each photo and each cut-out card
node test/cards/bench.mjs --lines <file>     # also save the lines the reader returned
node test/cards/bench.mjs --source <page>    # another copy of the page (a before / after)
```

The first run fetches the reader's files (the versions the page pins) from the
npm registry into the system's temporary folder. It is **not** in CI: it takes
too long and needs the network. CI covers the same code through
`test/client/i3-card-lines.json` and `i3-card-lines-2.json`, which hold what the
real reader returned; `i3-card-lines-2.json` came from `--lines`.

**Run it before and after a change to the reader.** A wrong value that is not
marked "Check this one" is the one result that must stay at zero. The `new-*`
scenes were drawn after the reader was tuned on the others; when you tune on
them too, draw new ones, or the total says only how well it knows its own test.
Drawn cards are cleaner than real ones: read the total as a comparison between
two versions, not as what a rep will see.
