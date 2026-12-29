/* Measure the Intake card reader on made-up cards (28post Batch C, C1).
 *
 *   node test/cards/bench.mjs                    every scene, a table and the totals
 *   node test/cards/bench.mjs two- side-         only scenes whose name starts so
 *   node test/cards/bench.mjs --lines out.json   also keep what the reader read, for the Node pins
 *   node test/cards/bench.mjs --shots dir        also save each photo (and each card picture)
 *   node test/cards/bench.mjs --source file      read the page's code from another copy (a "before")
 *
 * It runs the PAGE'S OWN code (the script in web-app/intake/script_intake.html)
 * in Chromium, with the reader's pinned files served from npm packages — the
 * page still checks each against its SHA-256. Not in CI: the files are 48 MB,
 * and a scene takes seconds. The numbers belong in the batch's record.
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..', '..');
const { chromium } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(k); return i < 0 ? '' : args.splice(i, 2)[1]; };
const linesOut = opt('--lines'), shots = opt('--shots'), source = opt('--source') || path.join(ROOT, 'web-app', 'intake', 'script_intake.html');
const only = args;

/** The reader's files, from the npm registry once, kept in the temp folder. */
function packs() {
  const dir = path.join(os.tmpdir(), 'team-tools-card-bench'), at = (n) => path.join(dir, n, 'package');
  [['ort', 'onnxruntime-web@1.30.0'], ['models', '@gutenye/ocr-models@1.4.2']].forEach(([n, spec]) => {
    if (fs.existsSync(at(n))) return;
    fs.mkdirSync(path.join(dir, n), { recursive: true });
    const tgz = execFileSync('npm', ['pack', '--silent', spec], { cwd: dir, encoding: 'utf8' }).trim().split('\n').pop();
    execFileSync('tar', ['xzf', path.join(dir, tgz), '-C', path.join(dir, n)]);
  });
  return { 'onnxruntime-web': at('ort'), '@gutenye/ocr-models': at('models') };
}

const html = fs.readFileSync(source, 'utf8');
const code = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
const names = Object.keys(createRequire(import.meta.url)('./draw.js').CARD_BENCH.SCENES).filter((n) => !only.length || only.some((p) => n.startsWith(p)));
const from = packs();
const browser = await chromium.launch();

async function worker(queue, out) {
  const page = await browser.newPage();
  await page.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.hostname === 'cdn.jsdelivr.net') {
      const m = /^\/npm\/((?:@[^/]+\/)?[^@/]+)@[^/]+\/(.+)$/.exec(u.pathname);
      return r.fulfill({ body: fs.readFileSync(path.join(from[m[1]], m[2])), headers: { 'access-control-allow-origin': '*' } });
    }
    return r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>bench</title>' });
  });
  await page.goto('https://bench.example/');   // a secure origin: the page's checksum needs crypto.subtle
  await page.addScriptTag({ path: path.join(HERE, 'draw.js') });
  await page.evaluate(() => { window.esc = (s) => String(s); window.icon = () => ''; window.showToast = () => {}; });
  await page.addScriptTag({ content: code });
  while (queue.length) {
    const name = queue.shift();
    const res = await page.evaluate(async (name) => {
      const src = CARD_BENCH.photo(name), engine = await intakeOcrEngine_(), t0 = performance.now();
      const read = [], keep = { find: (img) => engine.find(img), read: async (img, o) => { const l = await engine.read(img, o); read.push(l); return l; } };
      let reads;
      if (typeof intakeCardReadImage_ === 'function') reads = (await intakeCardReadImage_(keep, src, 1)).reads;
      else reads = [intakeCardParse_(intakeCardRows_(await keep.read(await intakeCardImage_(src))))];
      const cards = intakeCardGroup_(reads);
      return { src, ms: Math.round(performance.now() - t0), tries: read.length, lines: read, pics: reads.map((r) => (r && r.pic) || ''),
        cards: cards.map((c) => ({ payer: c.fields.payer || '', plan: c.fields.plan || '', memberId: c.fields.memberId || '', group: c.fields.group || '', mbi: c.fields.mbi || '', unsure: Object.keys(c.fields.unsure || {}), line: intakeCardLine_(c.fields), photo: [] })), faults: reads.map((r) => ((r && r.faults) || []).join('+')) };
    }, name);
    out[name] = res;
  }
}

const { CARDS, SCENES } = createRequire(import.meta.url)('./draw.js').CARD_BENCH;
const started = Date.now(), out = {}, queue = names.slice();
await Promise.all([0, 1, 2].map(() => worker(queue, out)));
await browser.close();

const KEYS = ['payer', 'plan', 'memberId', 'group', 'mbi'], T = { want: 0, right: 0, missing: 0, wrong: 0, silent: 0, cards: 0, found: 0, extra: 0 };
const flat = (v) => String(v).toUpperCase().replace(/[^A-Z0-9]/g, '');
names.forEach((name) => {
  const r = out[name], wants = SCENES[name].cards.map((p) => CARDS[p.card].want).filter(Boolean), left = r.cards.slice(), notes = [];
  let right = 0, want = 0;
  // Which offered card is which: the one agreeing on most fields.
  const agree = (c, w) => KEYS.filter((k) => w[k] && c[k] && (w[k] instanceof RegExp ? w[k].test(k === 'plan' ? c.line : c[k]) : flat(c[k]).startsWith(flat(w[k])))).length;
  wants.map((w) => ({ w })).forEach((x) => {
    left.sort((a, b) => agree(b, x.w) - agree(a, x.w));
    const c = left.length && agree(left[0], x.w) ? left.shift() : null;
    T.cards++; if (c) T.found++;
    KEYS.forEach((k) => {
      const w = x.w[k], v = c ? (k === 'plan' ? c.line : c[k]) : '';
      if (!w) { if (c && c[k] && k !== 'plan' && k !== 'payer') { T.wrong++; if (!c.unsure.includes(k)) T.silent++; notes.push('not on the card: ' + k + ' ' + c[k]); } return; }
      want++; T.want++;
      const ok = v && (w instanceof RegExp ? w.test(v) : flat(v) === flat(w) || (k === 'memberId' && flat(v).startsWith(flat(w)) && /^\d{2}$/.test(flat(v).slice(flat(w).length))));
      if (ok) { right++; T.right++; } else if (!c || (k === 'plan' ? true : !v)) { T.missing++; notes.push('missing ' + k); }
      else { T.wrong++; if (!c.unsure.includes(k)) T.silent++; notes.push('WRONG ' + k + ' "' + v + '"' + (c.unsure.includes(k) ? ' (marked)' : ' NOT MARKED')); }
    });
  });
  const spare = left.filter((c) => c.memberId || c.mbi || c.payer); T.extra += spare.length;
  spare.forEach((c) => notes.push('extra card: ' + c.line));
  const ph = r.faults.filter(Boolean);
  console.log((right === want && !spare.length ? 'ok  ' : '    ') + name.padEnd(22) + (right + '/' + want).padEnd(6) + (r.ms / 1000).toFixed(1).padStart(5) + ' s  ' + String(r.tries).padStart(2) + ' reads  ' + (ph.length ? '[' + ph.join(', ') + '] ' : '') + notes.join('; '));
  if (shots) { fs.mkdirSync(shots, { recursive: true }); [r.src, ...r.pics].forEach((u, i) => { if (u) fs.writeFileSync(path.join(shots, name + (i ? '-card' + i : '') + (/^data:image\/png/.test(u) ? '.png' : '.jpg')), Buffer.from(u.split(',')[1], 'base64')); }); }
});
console.log('\nfields ' + T.right + '/' + T.want + ' right, ' + T.missing + ' missing, ' + T.wrong + ' wrong (' + T.silent + ' not marked) · cards ' + T.found + '/' + T.cards + ' found, ' + T.extra + ' extra · ' + names.length + ' scenes in ' + Math.round((Date.now() - started) / 1000) + ' s');
if (linesOut) fs.writeFileSync(linesOut, JSON.stringify(Object.fromEntries(names.map((n) => [n, out[n].lines.map((L) => L.map((l) => ({ text: l.text, x: Math.round(l.x), y: Math.round(l.y), w: Math.round(l.w), h: Math.round(l.h), ang: +(+l.ang).toFixed(3), probs: (l.probs || []).map((p) => +p.toFixed(3)) })))]))));
