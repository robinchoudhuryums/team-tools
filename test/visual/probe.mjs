// A one-off MEASUREMENT of one screen (Cycle 28 Batch 8): load the built page
// as shoot.mjs does, go to a tool/tab, run a hook, then print what an
// expression measures. For a "before and after" of a layout fix — the matrix
// shoots and gates; this answers one question about one screen.
//
//   node probe.mjs '<json>'
//   { "page": "handbook"?, "query": "?failrpc=…"?, "w": 960, "h": 900, "mode": "light"|"dark",
//     "tool": "manage", "tab": "callNotesAdmin", "post": "<js run in the page>",
//     "measure": "<js expression evaluated in the page; its JSON is printed>",
//     "shot": "<file under shots/ to write, optional>", "wait": 0, "day": "2026-12-16"? }
// `node build.mjs` first (page.html is generated).
import { chromium } from 'playwright';
import { chromiumPath } from './chromium-path.cjs';
import { shotDate } from './shot-clock.cjs';   // X1: the one day every shot is drawn on
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const o = JSON.parse(process.argv[2] || '{}');
const browser = await chromium.launch({ executablePath: chromiumPath() });
const ctx = await browser.newContext({ viewport: { width: o.w || 1440, height: o.h || 900 } });
// pdf.js and pdf-lib from node_modules, as shoot.mjs serves them (no network here or in CI).
const servePdfJs = (route) => {
  const file = path.join(HERE, 'node_modules/pdfjs-dist/build', path.basename(new URL(route.request().url()).pathname));
  if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: '', headers: { 'access-control-allow-origin': '*' } });
  return route.fulfill({ path: file, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
};
await ctx.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/*', servePdfJs);
await ctx.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/*', servePdfJs);
await ctx.route('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js', (route) =>
  route.fulfill({ path: path.join(HERE, 'node_modules/pdf-lib/dist/pdf-lib.min.js'), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
const fake = shotDate(o.day);   // the matrix's own day (shot-clock.cjs)
fake.setUTCHours(9, 0, 0, 0);
await page.clock.install({ time: fake });
await page.addInitScript((m) => {
  try {
    localStorage.clear();
    localStorage.setItem('umsTimeClockMode', m);
    localStorage.setItem('umsTour', JSON.stringify({ seenVersion: 9999 }));
    localStorage.setItem('umsTzWarnedDay', new Date().toLocaleDateString('sv-SE'));
  } catch (e) {}
}, o.mode || 'light');
await page.goto('file://' + path.join(HERE, o.page === 'handbook' ? 'page-handbook.html' : 'page.html') + (o.query || ''), { waitUntil: 'load' });
await page.waitForTimeout(1200);
if (o.tool) {
  await page.evaluate(([tool, tab]) => window.enterTool(tool, tab || undefined), [o.tool, o.tab]);
  await page.waitForTimeout(1800);
}
if (o.post) {
  await page.evaluate((code) => (0, eval)(code), o.post);
  await page.waitForTimeout(1000 + (o.wait || 0));
}
const out = o.measure ? await page.evaluate((code) => (0, eval)(code), o.measure) : null;
if (o.shot) await page.screenshot({ path: path.join(HERE, 'shots', o.shot) });
console.log(JSON.stringify({ out, errors }, null, 1));
await browser.close();
