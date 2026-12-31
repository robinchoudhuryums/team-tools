// Playwright driver for the visual audit: scenarios × viewport × theme.
// Run `node build.mjs` first (page.html is generated, not committed).
// Usage: node shoot.mjs [name-substring ...]   — no args shoots everything.
//        node shoot.mjs --ci   — the CI subset (ci-gate.cjs), exit 1 on a layout finding.
import { chromium } from 'playwright';
import { chromiumPath } from './chromium-path.cjs';   // F74 (cycle 26): the ONE resolver for every script here
import { SHOT_DATE, shotDate } from './shot-clock.cjs';   // X1: the one day every shot is drawn on
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import gate from './ci-gate.cjs';
import contrast from './contrast.cjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// I3: the reader's real output for a specimen card (fake data), shared with the Node pins.
const I3_CARD_LINES = JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, '..', 'client', 'i3-card-lines.json'), 'utf8'))['c-bcbs/phone']);
// I3a: a read with one value the reader was unsure of (the group), and a broken second image beside it.
const I3_CARD_LINES_UNSURE = JSON.stringify(JSON.parse(fs.readFileSync(path.join(HERE, '..', 'client', 'i3-card-lines.json'), 'utf8'))['c-uhc/small']);
// F21 (cycle 26): two different cards attached — the Medicare card and a plan
// card — are two suggestions, each with its own boxes, line and buttons.
// FV1: two PLAN cards carry the "Same card as Card 1" button (the mobile shot);
// a Medicare card beside a plan card never does (the wide one).
/** The intake email's image grid, read from the server source, so the scenario cannot show other numbers. */
function emailImgGrid_() {
  const src = fs.readFileSync(path.join(HERE, '..', '..', 'web-app', '60_intake.js'), 'utf8');
  const w = +/const INTAKE_EMAIL_IMG_WIDTH = (\d+);/.exec(src)[1], per = +/const INTAKE_EMAIL_IMG_PER_ROW = (\d+);/.exec(src)[1];
  return { per, width: w, table: 'border-collapse:collapse;table-layout:fixed;width:100%;', cell: 'width:' + Math.round(100 / per) + '%;padding:8px 8px 0 0;vertical-align:top;',
    img: 'display:block;width:' + w + 'px;max-width:100%;height:auto;border:1px solid #dce0e7;border-radius:6px;' };
}
const I3_TWO_CARDS = (function (first, second) {
  const all = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'client', 'i3-card-lines.json'), 'utf8'));
  return "(function(){ var L = " + JSON.stringify([all[first], all[second]]) + ", n = 0; window.INTAKE_OCR_ENGINE = { read: function () { return Promise.resolve(L[n++ % 2]); } }; " +
    "var mk = function (fill, label) { var c = document.createElement('canvas'); c.width = 320; c.height = 200; var x = c.getContext('2d'); x.fillStyle = fill; x.fillRect(0, 0, 320, 200); x.fillStyle = '#fff'; x.font = '18px sans-serif'; x.fillText(label, 20, 40); return c.toDataURL('image/png'); }; " +
    "INTAKE_STATE.pmd.images = [mk('#b23a48', 'Specimen card 1'), mk('#2b7cc9', 'Specimen card 2')]; intakeRenderGallery_('pmd'); var b = document.querySelector('[data-card-read]'); if (b) b.click(); " +
    "setTimeout(function () { var p = document.getElementById('intk-card-read'); if (p) p.scrollIntoView({ block: 'center' }); }, 300); })()";
});
// 28post Batch C: a photo of made-up cards drawn by test/cards/draw.js, cut out by the page's own code; the reader
// itself (30 MB) is stood in for — each cut-out answers with what the real reader returned for that card.
const BC_CARDS = (function (scene, names, form, then) {
  const all = JSON.parse(fs.readFileSync(path.join(HERE, '..', 'client', 'i3-card-lines-2.json'), 'utf8'));
  const draw = fs.readFileSync(path.join(HERE, '..', 'cards', 'draw.js'), 'utf8');
  return draw + "\n;(function(){ var L = " + JSON.stringify(names.map((n) => all[n] || [])) + ", n = 0; window.INTAKE_OCR_ENGINE = { read: function () { return Promise.resolve(L[Math.min(n++, L.length - 1)]); } }; " +
    "INTAKE_STATE." + form + ".images = [CARD_BENCH.photo('" + scene + "')]; intakeRenderGallery_('" + form + "'); var b = document.querySelector('[data-card-read]'); if (b) b.click(); " +
    "setTimeout(function () { " + (then || '') + " var p = document.getElementById('intk-card-read'); if (p) p.scrollIntoView({ block: 'start' }); }, 1200); })()";
});
// 28post Batch B: the PMD preview with three made-up card pictures, drawn by the page from the server's own grid.
const B_PREVIEW_IMAGES = "(function(){ var mk = function (fill, label) { var c = document.createElement('canvas'); c.width = 1000; c.height = 630; var x = c.getContext('2d'); x.fillStyle = fill; x.fillRect(0, 0, 1000, 630); x.fillStyle = '#fff'; x.font = '54px sans-serif'; x.fillText(label, 60, 120); return c.toDataURL('image/png'); }; " +
  "INTAKE_STATE.pmd.images = [mk('#b23a48', 'Specimen front'), mk('#2b7cc9', 'Specimen back'), mk('#5b6472', 'Second card')]; INTAKE_STATE.preview = { form: 'pmd', payload: {} }; INTAKE_STATE.ppd.agents = []; INTAKE_STATE.ppd.team = []; " +
  "intakeBuildAcctModal_('pmd', '<div style=\"max-width:680px;margin:0 auto;padding:22px 12px;font-family:Arial,sans-serif;color:#0f1623\"><table width=\"100%\" style=\"border-collapse:collapse;font-size:14px\"><tr><td style=\"padding:8px 10px;width:44%\">Primary Insurance &amp; Member ID#</td><td style=\"padding:8px 10px\">Sample Health 000-000</td></tr><tr data-intk-img-slot=\"1\"></tr><tr><td style=\"padding:8px 10px\">PCP Name</td><td style=\"padding:8px 10px\">Dr. Sample</td></tr></table></div>'); " +
  "intakePreviewFillImages_('pmd', { imgCellStyle: 'padding:10px 10px 12px;border-bottom:1px solid #dce0e7;', imgCaptionStyle: 'font-size:12px;color:#3e4756;', imgGrid: " + JSON.stringify(emailImgGrid_()) + " }); var s = document.querySelector('.intk-prev [data-intk-img-slot]'); if (s) s.scrollIntoView({ block: 'center' }); })()";
const B_FIND = "(function(){ var i = document.getElementById('kb-home-jump'); i.value = 'where is my order'; kbHomeJump_(i); kbHomeFind_(i.value, false); setTimeout(function () { document.getElementById('kb-home').scrollIntoView(); }, 300); })()";
const PAGE = 'file://' + path.join(HERE, 'page.html');
const PAGE_HB = 'file://' + path.join(HERE, 'page-handbook.html');   // HB1.4: the handbook app (opts.page: 'handbook')
// X2: a run moved to another day keeps its shots and its report in a folder of
// that day's name, so CI's weekend gate does not write over the first gate's.
const RUN_DAY = shotDate().toISOString().slice(0, 10);
const MOVED = RUN_DAY !== SHOT_DATE;
const OUT = MOVED ? path.join(HERE, 'shots', RUN_DAY) : path.join(HERE, 'shots');
fs.mkdirSync(OUT, { recursive: true });

// Chromium resolution — explicit env override → the pre-provisioned
// pw-browsers install (newest build, either layout) → Playwright's own default
// download — is chromium-path.cjs's, shared by every script here (F74).

const WIDE = { width: 1440, height: 900 };
const COMPACT = { width: 480, height: 800 };
const COMPACT_SM = { width: 360, height: 640 };
const MOBILE = { width: 390, height: 844 };
// F65 (cycle 26): the widths BETWEEN the phone and the desk — a window beside
// another app, half a 1920 screen. The handbook's rail is still on screen there.
const TABLET = { width: 800, height: 900 };
const HALF = { width: 960, height: 900 };
// Cycle 28 F93: a laptop, or a window beside another — ABOVE the shell's 1024px
// fold, where the sidebar is on screen and a view has ~850px. The matrix shot
// nothing between 960px and 1440px, which is where a seven-column table is
// wider than its card and nothing folds.
const LAPTOP = { width: 1100, height: 900 };
// 26post R5: a desktop monitor — where the handbook's reading column had left ~480px blank before its rail.
const DESKTOP = { width: 1920, height: 1000 };

// [name, {tool, tab}, viewport, mode, query, post?]
// `post` (optional 6th element) is a JS expression evaluated in the page AFTER
// the nav settles — the first mechanism for shooting a MODAL state (the
// Visual Audit Stage lists modal/overlay states as an uncovered gap; tab
// landings alone cannot reach them).
// The KB lookup post-hooks type a query and let the debounce fire, so the shot
// carries RESULTS. Empty boxes are what the matrix photographed for weeks, and
// empty boxes are not where either 2026-09-21 defect lived.
// 28post Batch 5: the OOP Order open with an item chosen (the hook that follows closes the timer).
const OOP_UID = 'cnOopState_().items[0].uid';
// 28post Batch 6 — a second item on the order OOP_OPEN started, and the answers of both.
const OOP_TWO = "cnOopItems_(cnOopState_()).push({item:'Bariatric Transfer Bench',code:'E0247',prices:[{label:'OOP Price - pick-up',value:'$90.50'},{label:'W/ Shipping Cost',value:'$118.00'}],method:'W/ Shipping Cost',unitPrice:'$118.00',qty:3,elig:{verdict:'no',why:'Honolulu does not deliver this item\\n3,770 mi from Dallas in a straight line · limit 100 mi',address:'Irving, TX 75038'}}); document.getElementById('cnS-addr').value='Irving, TX 75038'; cnOopState_().items[0].elig={verdict:'yes',why:'Available anywhere in the US',address:'Irving, TX 75038'}; cnOopRefreshOrder_(); cnOopPickMethod_(" + OOP_UID + ",1); document.getElementById('cnO-order').scrollIntoView();";
const OOP_OPEN = "var n=CN_STATE.rollingNotes[0]; cnOpenEmailComposer_(n.noteId); var u=document.getElementById('cnC-update-info'); u.value='OOP Order'; cnComposerUpdateInfoChanged_();var q=document.getElementById('cnO-q'); q.value='scout'; cnOopOrderSearch_('scout'); setTimeout(function(){ cnOopChoose_(0); ";
// 28post Batch 7: the order's email preview, its items' pictures drawn (the second one is no longer stored).
const OOP_PREVIEW = " setTimeout(function(){ var c=CN_STATE.composer; google.script.run.withSuccessHandler(function(r){ c.preview=r; c.step='preview'; cnRenderComposerModal_(); setTimeout(function(){ document.querySelector('.cn-compose-preview .is-mail').scrollIntoView({block:'center'}); }, 300); }).previewCallNoteEmail(c.noteId, Object.assign({}, c.selections, {updateInfo:'OOP Order', departments:['Billing']})); }, 200);";
const KBD_SEARCH = "kbDrawerOpen_(); setTimeout(function(){ var a=document.getElementById('kb-ins-input-d'); if(a){a.value='aetna'; insLookupInput_(a);} var b=document.getElementById('kb-oop-item-d'); var c=document.getElementById('kb-oop-addr-d'); if(b&&c){b.value='scout'; c.value='75038'; oopLookupInput_(c);} }, 10)";
const E6_SIGNAL_SCROLL = "setTimeout(function(){ var r=document.querySelector('#kb-land-blocks .kb-land-req'); if(r) r.scrollIntoView({ block: 'start' }); }, 300)";
const KBL_SEARCH = "var a=document.getElementById('kb-ins-input'); if(a){a.value='aetna'; insLookupInput_(a);} var b=document.getElementById('kb-oop-item'); var c=document.getElementById('kb-oop-addr'); if(b&&c){b.value='scout'; c.value='75038'; oopLookupInput_(c);}";

// Cycle 26 F5: a plan nobody lists, searched while one payor table was never
// imported, one is empty and one is only partly read — the no-match that names
// what it did not search instead of saying "plan not listed → TRY".
const KBL_NOTFOUND_GAP = "var a=document.getElementById('kb-ins-input'); if(a){a.value='molina'; insLookupInput_(a);}" +
  " (function tick(n){ var g=document.querySelector('#kb-ins-results .kb-ins-guide');" +
  " if(g){ g.scrollIntoView({ block: 'end' }); return; } if(n>0) setTimeout(function(){tick(n-1);}, 50); })(18)";

// Cycle 28 F2 + F1: a plan spelled nearly as typed — the notice that names it,
// the card's "near spelling" mark — with its details opened, so the sheet's
// non-code columns are on camera under their own heading, untoned.
// The results panel scrolls, so one frame cannot hold both: the wide shot ends
// on the opened card (the mark, the answers, the other columns), the phone
// shot starts at the notice.
const KBL_NEAR_ = (sel, block) => "var a=document.getElementById('kb-ins-input'); if(a){a.value='humanna gold'; insLookupInput_(a);}" +
  " (function tick(n){ var b=document.querySelector('#kb-ins-results .kb-ins-det-btn');" +
  " if(b){ insToggleLegend_(b); var g=document.querySelector('#kb-ins-results " + sel + "'); if(g) g.scrollIntoView({ block: '" + block + "' }); return; }" +
  " if(n>0) setTimeout(function(){tick(n-1);}, 50); })(18)";
const KBL_NEAR_CARD = KBL_NEAR_('.kb-ins-card', 'end');
const KBL_NEAR_NOTICE = KBL_NEAR_('.kb-ins-guide', 'start');

// The acceptance-by-code grid is behind a disclosure, so the codes T3 NAMES
// were never in a shot. This polls for the button rather than guessing a delay:
// the results arrive on a 350ms debounce and the shooter waits 1000ms, so a
// fixed timeout that drifted either way would photograph a closed panel.
const KBL_CODES = KBL_SEARCH +
  "; (function tick(n){ var b=document.querySelector('#kb-ins-results .kb-ins-det-btn');" +
  " if(b){ insToggleLegend_(b); return; } if(n>0) setTimeout(function(){tick(n-1);}, 50); })(16)";

// 25post B: the eligibility CARDS (verdict lines, facts list) sit below the
// fold inside the panel's own scroller; poll for the last row, then scroll it in.
const KBL_ELIG_CARDS = KBL_SEARCH +
  "; (function tick(n){ var rows=document.querySelectorAll('#kb-oop-results .kb-ins-row');" +
  " if(rows.length >= 3){ rows[rows.length-1].scrollIntoView({ block: 'end' }); return; } if(n>0) setTimeout(function(){tick(n-1);}, 50); })(18)";

// 25post C1: the eligibility map, opened — poll for the toggle, press it,
// scroll the drawn map into view.
// D4 (operator 2026-10-27): the three image-chip states side by side — the
// mock answers "not imported" for these keys, then one chip is put back to
// loading and one to failed, so all three (and an article image's "not
// stored") are in one shot.
const DAYEDIT_RANGE = "openDayEditModal('E-1077', 'Nina Patel'); setTimeout(function () { var f = document.getElementById('de-date'), t = document.getElementById('de-date-to'); if (!f || !t) return; var today = f.value; var d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 4); f.value = d.toISOString().slice(0, 10); f.dispatchEvent(new Event('change', { bubbles: true })); setTimeout(function () { t.value = today; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); var r = document.getElementById('de-range-closed-row'); if (r) r.scrollIntoView({ block: 'center' }); }, 500); }, 600)";

const DAYEDIT_ACTIVITY = "openDayEditModal('E-1077', 'Nina Patel', new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10));" +
  " setTimeout(function(){ ['de-clockin','de-clockout'].forEach(function(id){ var e=document.getElementById(id); e.value=''; e.dispatchEvent(new Event('input')); });" +
  " deApplySuggestion_('ClockIn'); }, 500)";
// FO-26-61 (26post): Day Edit on a Philippines rep's past day (the ?ph=1 fixture), opened as the close card opens it.
const DAYEDIT_PH = "openDayEditModal('E-1088', 'Sam Ortiz', new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10))";
const KBL_IMG_STATES = "var m=document.getElementById('kb-main'); if(m){ m.innerHTML='<div class=\"kb-article\"><h2>Image states</h2>' +" +
  " kbMd_('![The Log screen](manimg:fig-d4-load)\\n\\n![The New Order button](manimg:fig-d4-gone)\\n\\n![The Patient tab](manimg:fig-d4-fail)\\n\\nRow icon ![Hold icon](manimg:icon-d4-gone) beside its name.\\n\\n![Old screenshot](kbimg:kbimg-000000000000000000000000)') + '</div>';" +
  " setTimeout(function(){ var c=m.querySelectorAll('.kb-manimg'); if(c[0]) kbImgChipState_(c[0],'data-mi','loading'); if(c[2]) kbImgChipState_(c[2],'data-mi','failed'); }, 600); }";
const KBL_ELIG_MAP = KBL_SEARCH +
  "; (function tick(n){ var b=document.querySelector('#kb-oop-results .kb-oop-mapbtn');" +
  " if(b){ oopToggleMap_(b); setTimeout(function(){ var m=document.querySelector('#kb-oop-results .kb-oop-map'); if(m) m.scrollIntoView({ block: 'center' }); }, 100); return; }" +
  " if(n>0) setTimeout(function(){tick(n-1);}, 50); })(18)";

// The DRAWER's cross-reference sits under the item row, below the fold at
// ~340px. That width is exactly where T1/T2's defects lived, so it is shot
// rather than reasoned about: scroll the drawer body once the results land.
// Scrolls whatever inside the drawer actually scrolls, rather than naming a
// container — the first attempt named #kbd-body, which is not the scroller, and
// produced a shot identical to the un-scrolled one. A hook that silently does
// nothing photographs the wrong thing and reports 0px overflow either way.
const KBD_XREF = KBD_SEARCH.replace('}, 10)',
  " setTimeout(function(){ var root=document.getElementById('kb-drawer')||document.body;" +
  " Array.prototype.forEach.call(root.querySelectorAll('*'), function(el){" +
  " if (el.scrollHeight > el.clientHeight + 4) el.scrollTop = el.scrollHeight; }); }, 750); }, 10)");

// The manual-copy failover (T5). It is the failure surface for every text copy
// in the app now, including a saved call note, and nothing had ever drawn it.
// Driven through the REAL path — a denied clipboard and a false execCommand —
// rather than by calling the modal, so the shot is of what a rep would see.
const MANUAL_COPY = "try { Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true }); } catch (e) {}" +
  " document.execCommand = function () { return false; };" +
  " copyWithFeedback_('Drive Scout 3 Wheel (W/ Shipping Cost) \u2014 $1,070.00'," +
  " { ok: 'Copied', label: 'Drive Scout 3 Wheel \u00b7 W/ Shipping Cost' });";

const HB_PAGE = { page: 'handbook' };
// F65 (cycle 26): a handbook scenario whose named boxes must each be at least so wide (see `tooNarrow` below).
const HB_MIN = (minWidth) => ({ page: 'handbook', minWidth });
// 26post R5: a handbook scenario whose named boxes must each sit centred in their parent's content box (see `offCentre` below).
const HB_CENTRED = (centred) => ({ page: 'handbook', centred });
const HB_SEARCH = "var q=document.getElementById('hb-q'); q.value='waiting'; hbSearch_('waiting', true)";
const HB_DEPT = "try { localStorage.setItem('umsHbDept', 'Chapter 03 \u2014 Respiratory & Resupply'); } catch (e) {} hbPaintDeptPicker_(); hbHome_(false)";
const HB_FIRST = "hbApplyMe_(99, { email: 'alex.kim@example.com', name: 'Alex Kim', setUp: true, isAdmin: false, isManager: false, me: null, managers: [{ email: 'dana.reyes@example.com', name: 'Dana Reyes' }] }); hbHome_(false)";
// HBR3: a sitting is one question per screen — answer each (the first option shown) and step on, then submit.
const HB_QUIZ_RESULT = "hbTakeQuiz_('q-core-calls', true); setTimeout(function(){ var t=HB_QZ.taking; for (var k=0;k<t.order.length;k++){ var i=document.querySelector('#hb-qz-card input'); i.checked=true; hbQuizPick_(i); if(k<t.order.length-1) hbQuizStep_(1); } hbSubmitQuiz_(); }, 400)";
const HB_QUIZ_STEP2 = "hbTakeQuiz_('q-core-calls', true); setTimeout(function(){ var i=document.querySelectorAll('#hb-qz-card input')[1]; i.checked=true; hbQuizPick_(i); hbQuizStep_(1); var j=document.querySelectorAll('#hb-qz-card input')[0]; j.checked=true; hbQuizPick_(j); }, 400)";
const HB_PROGRESS = "hbGoTraining_(); setTimeout(function(){ var e=document.getElementById('hb-tr-progress'); if(e) e.scrollIntoView(); var d=e && e.querySelector('details'); if(d) d.open=true; }, 500)";
const HB_NOTES = "try { localStorage.setItem('umsHbNotes', JSON.stringify({ 'man-0-11': { t: 'Read the Ticket State before the note.\\nA split shipment has two tracking numbers — give both.', ms: Date.now() - 3600000 }, 'man-0-10': { t: 'Pat. Resp. is what they owe BEFORE delivery.', ms: Date.now() - 86400000 }, 'man-0-2': { t: '', ms: 5 } })); } catch (e) {} ";
const HB_LARGE = (o) => "hbApplyDisplay_(" + o + ", true)";
const HB_READING = "Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { q: [], speak: function (u) { this.q.push(u); }, pause: function () {}, resume: function () {}, cancel: function () {}, getVoices: function () { return []; }, addEventListener: function () {} } });" +
  " window.SpeechSynthesisUtterance = function (t) { this.text = t; };" +
  " setTimeout(function () { hbReadAloud_(); var s = window.speechSynthesis; for (var i = 0; i < 2; i++) { var u = s.q[s.q.length - 1]; if (u && u.onend) u.onend(); } }, 400)";
const HB_FAILED = "setTimeout(function(){ HB_SO.setUp = undefined; HB_SO.signoffs = {}; HB_SO.error = 'The Handbook spreadsheet is busy.'; HB_TR.mine = { error: 'offline' };" +
  " hbPaintCounts_(); hbPatchHome_(); hbShelfView_('me'); }, 300)";
const HB_SUGGEST = "setTimeout(function(){ var b=document.querySelector('[data-kb-man-fb=\"suggest\"]'); if(b){ b.disabled=false; MANUAL_HOST.suggestEdit(b); } }, 300)";

// 28post Batch 8: the coaching composer — one section linked from a first search, the list still open under it.
const FO97_TREE = JSON.stringify([['10-1', '10.1 2026 annual figures'], ['10-2', '10.2 Billing types and product categories'], ['10-5', '10.5 Secondary coverage: Medigap, dual eligibility, QMB'], ['10-19', '10.19 Patient payments and invoices'], ['10-21', '10.21 FAQ']]
  .map(([n, title], i) => ({ id: 'man-' + n, title, department: 'Chapter 10 \u2014 Billing & Denials', type: 'article', status: 'published', sortOrder: i })));
const FO97_PICK = (q) => "coachOpenDrawer_(null); COACH_HB.tree = " + FO97_TREE + "; document.getElementById('coach-hb-q').value = '" + q + "'; coachHbSearch_();"
  + " setTimeout(function () { document.querySelector('[data-coach-hb-pick]').click(); document.getElementById('coach-hb-wrap').scrollIntoView({ block: 'center' }); }, 400)";
const B8_PICK = "coachOpenDrawer_(null); document.getElementById('coach-hb-q').value = 'waiting'; coachHbSearch_();"
  + " setTimeout(function () { document.querySelector('[data-coach-hb-pick]').click(); document.getElementById('coach-hb-wrap').scrollIntoView({ block: 'center' }); }, 400)";
// 28post Batch 10: the managers' summary in view; the past winners unfolded.
const B10_SUMMARY = "document.getElementById('m-badge-sum').scrollIntoView({ block: 'center' })";
const B10_PAST = "var p = document.querySelector('#dash-w-badges .aw-past'); p.open = true; p.scrollIntoView({ block: 'center' })";
// 28post Batch D: a call recording in the coaching composer — chosen (a real one-second tone), and being sent.
const BD_WAV = "(function () { var n = 8000, u = new Uint8Array(44 + n), v = new DataView(u.buffer), w = function (o, t) { for (var i = 0; i < t.length; i++) u[o + i] = t.charCodeAt(i); };"
  + " w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); u.fill(128, 44); return new File([u], 'users.359.1795638228234-+15550100123-x359u1.wav', { type: 'audio/wav' }); })()";
const BD_PICK = "coachOpenDrawer_(null); coachAudFile_(" + BD_WAV + "); setTimeout(function () { document.getElementById('coach-aud-slot').scrollIntoView({ block: 'center' }); }, 300)";
const BD_SEND = "coachOpenDrawer_(null); coachAudFile_(" + BD_WAV + "); setTimeout(function () { COACH_SENDING = true; COACH_DRAWER.aud.parts = 5; COACH_DRAWER.aud.done = 2; coachAudPaint_(); document.getElementById('coach-aud-slot').scrollIntoView({ block: 'center' }); }, 300)";
// 28post Batch 9: Log coaching on Praise, the badge ticked.
const B9_PRAISE = "coachOpenDrawer_(null); coachSetKind_('praise'); document.getElementById('coach-badge').checked = true;"
  + " document.getElementById('coach-badge-wrap').scrollIntoView({ block: 'center' })";
const B4_IMAGE = "setTimeout(function () { var t = document.getElementById('ed-is-title'); if (t) t.value = 'Remote work policy'; var b = document.getElementById('ed-is-body'); if (b) b.value = 'You may work from home on Fridays.\\n\\n![Desk set-up](https://example.org/desk.png)\\n\\nAsk your manager first.'; var p = document.querySelector('[data-ed-wp=\\\"preview\\\"]'); if (p) p.click(); var w = document.getElementById('ed-is-wp'); if (w) w.scrollIntoView(); }, 800);";
const B4_PRAISE = "(function () { var g = document.querySelector('.coach-recog'); g.previousElementSibling.remove(); g.outerHTML = coachRecognitionHtml_([{ coachId: 'p1', empId: 'E-1090', empName: 'Leo Kim', patientTRX: 'TRX-311', severity: 'praise', badge: true, status: 'open', whatHappened: 'Calmed an upset caller and set the right expectation for delivery.', noteId: 'n-1', noteDate: '2026-12-02', qaFileId: 'qa-file-1', imageKey: 'k', audioKey: 'a', audio: { days: 90, waiting: false, day: new Date(Date.now() + 77 * 864e5).toISOString().slice(0, 10), daysLeft: 77 }, createdAt: '2026-12-03 10:00:00' }], false); var e = document.querySelector('[data-coach-id=\\\"p1\\\"]') || document.querySelector('.coach-recog-body'); if (e) e.scrollIntoView({ block: 'center' }); })()";
const B4_IMPORT = "cnAdminTab_('config'); setTimeout(function () { var p = document.getElementById('cn-dt-prev-InsurancePayors'), c = p.closest('.cn-cfg-card[data-cfg]'); if (c) cnCfgToggle_(c.getAttribute('data-cfg'), true); cnDTableRead_('InsurancePayors', new File(['Insurance,K0823\\nA,X'], 'payors.csv', { type: 'text/csv' })); setTimeout(function () { document.querySelector('[data-dt-roles]').scrollIntoView({ block: 'center' }); }, 500); }, 1200);";
const SCENARIOS = [
  // HB1.4 — the handbook app (handbook-app/): its home (first visit, and with a
  // department chosen), a section by link, search, the phone contents and the
  // suggest-an-edit dialog. The reader inside is Team Tools' shared partial,
  // already shot under reference-manual-*; these shoot the frame around it.
  ['handbook-home-light-wide',     {}, WIDE,   'light', '', '', HB_PAGE],
  ['handbook-home-dark-wide',      {}, WIDE,   'dark',  '', '', HB_PAGE],
  ['handbook-home-light-mobile',   {}, MOBILE, 'light', '', '', HB_PAGE],
  ['handbook-mydept-light-wide',   {}, WIDE,   'light', '', HB_DEPT, HB_PAGE],
  // HBR1 — home's shelf on the reader's own view, and home in dark on a phone.
  ['handbook-shelf-me-light-wide', {}, WIDE,   'light', '', "setTimeout(function(){ hbShelfView_('me'); }, 300)", HB_PAGE],
  ['handbook-home-dark-mobile',    {}, MOBILE, 'dark',  '', '', HB_PAGE],
  // F65 (cycle 26): home and search at 800 and 960px — the rail still showing.
  // The two-column layouts folded only at 760px, so the hero's own column (the
  // greeting, the heading, the search box) was a sliver beside the shelf.
  // Each names the boxes that carry its content and the width each needs
  // (minWidth): `narrowText` only reports text under 48px — narrower than a
  // word — and the old hero column was EXACTLY 48px at 800 (208 at 960), so
  // these scenarios passed on the layout they exist to catch until they said
  // what "usable" is. Measured before → after: the hero's column 48 → 442px at
  // 800 and 208 → 602 at 960; Continue reading 255 → 504; the results list 222 → 504.
  ['handbook-home-light-tablet',   {}, TABLET, 'light', '', '', HB_MIN({ '.hb-hero-l': 340, '#hb-cont': 300, '#hb-due': 300 })],
  ['handbook-home-dark-half',      {}, HALF,   'dark',  '', '', HB_MIN({ '.hb-hero-l': 340 })],
  ['handbook-search-light-tablet', {}, TABLET, 'light', '', HB_SEARCH, HB_MIN({ '.hb-results-list': 400 })],
  // F47 + F55 (cycle 26): what a failed read looks like — home with the sign-offs
  // and the training plans not loaded (My reading, Due for you, the rail's "?"),
  // Saved with the bookmarks not loaded, and a section read from a kept copy
  // the server could not confirm (the banner) with no sign-off state to show.
  ['handbook-failed-light-wide',   {}, WIDE,   'light', '', HB_FAILED, HB_PAGE],
  ['handbook-saved-failed-light-mobile', {}, MOBILE, 'light', '', "hbGoSaved_(); setTimeout(function(){ HB_SV.error = 'The Handbook spreadsheet could not be opened.'; HB_SV.bookmarks = []; hbPaintSaved_(); }, 300)", HB_PAGE],
  // (Section 0.11: it holds a CRITICAL callout, whose kicker failed axe's contrast in dark mode until
  // the Batch 8 follow-ons — FO1. No other dark scenario shot one without high contrast.)
  ['handbook-stale-dark-mobile',   {}, MOBILE, 'dark',  '?s=0.11', "setTimeout(function(){ HB_STALE.on = true; hbPaintStale_(); HB_SO.setUp = undefined; HB_SO.error = 'offline'; hbRepaintBar_(); }, 300)", { page: 'handbook', uncovered: ['#hb-quizbar [data-hb-bar="retry"]'] }],   // Cycle 28 F86: Try again stays on screen beside the wrapped line
  // HBR2 — a chapter opened at its top (the masthead as a banner, the side column), and Suggest a topic.
  ['handbook-chapter-light-wide',  {}, WIDE,   'light', '', "setTimeout(function(){ MANUAL_HOST.openItem('man-0-2', '', { chapter: true }); setTimeout(function(){ document.getElementById('kb-main').scrollTop = 0; }, 900); }, 300)", HB_PAGE],
  ['handbook-suggest-topic-light-mobile', {}, MOBILE, 'light', '', HB_SEARCH + "; setTimeout(function(){ hbSuggestTopic_(); }, 600)", HB_PAGE],
  ['handbook-section-light-wide',  {}, WIDE,   'light', '?s=3.8.1', '', HB_PAGE],
  // 26post R5: the reading column CENTRED in its area on a desktop monitor, the reader bar's
  // contents on the column's edges — before, the column sat left and ~480px stood blank before the rail.
  ['handbook-section-light-desktop', {}, DESKTOP, 'light', '?s=3.8.1', '', HB_CENTRED(['#kb-main > .kb-man-part', '#kb-main > .kb-man-mast'])],
  ['handbook-chapter-dark-desktop', {}, DESKTOP, 'dark', '', "setTimeout(function(){ MANUAL_HOST.openItem('man-0-2', '', { chapter: true }); setTimeout(function(){ document.getElementById('kb-main').scrollTop = 0; }, 900); }, 300)", HB_CENTRED(['#kb-main > .kb-man-mast', '#kb-main > .kb-man-part'])],
  // HB2.4: a slideshow stepped once (its announcement filled) and tables that
  // overflow a phone (each a named Tab stop) — for axe as much as for the eye.
  ['handbook-slideshow-dark-mobile', {}, MOBILE, 'dark', '?s=0.10', "setTimeout(function(){ var g = document.querySelector('.kb-gallery'); if (g) { kbGalleryStep_(g, 1); g.scrollIntoView(); } }, 300)", HB_PAGE],
  ['handbook-search-light-wide',   {}, WIDE,   'light', '', HB_SEARCH, HB_PAGE],
  // HB4.1: the form library, a form open in the viewer (the real PDF drawn by
  // pdf.js) on a phone, and a section whose bar offers a form.
  ['handbook-forms-light-wide',    {}, WIDE,   'light', '', 'hbGoForms_()', HB_PAGE],
  ['handbook-form-view-dark-mobile', {}, MOBILE, 'dark', '', "hbOpenForm_('form-pt-ot-rx')", HB_PAGE],
  ['handbook-form-bar-light-wide', {}, WIDE,   'light', '?s=0.11', '', HB_PAGE],
  ['handbook-search-light-mobile', {}, MOBILE, 'light', '', HB_SEARCH, HB_PAGE],
  ['handbook-contents-light-mobile', {}, MOBILE, 'light', '', 'hbToggleSide_()', HB_PAGE],
  ['handbook-suggest-light-wide',  {}, WIDE,   'light', '?s=3.8', HB_SUGGEST, HB_PAGE],
  // HB2.1 — the people view (profile, "Your team", the admin's lists), and a
  // first visit's home prompt.
  ['handbook-people-light-wide',   {}, WIDE,   'light', '', 'hbGoPeople_()', HB_PAGE],
  ['handbook-people-dark-mobile',  {}, MOBILE, 'dark',  '', 'hbGoPeople_()', HB_PAGE],
  // FO8 (cycle 26): Profile at 960px — the team column was 304px beside the 340px profile card.
  ['handbook-people-light-half',   {}, HALF,   'light', '', 'hbGoPeople_()', HB_MIN({ '.hb-pp-right': 400 })],
  ['handbook-firstvisit-light-mobile', {}, MOBILE, 'light', '', HB_FIRST, HB_PAGE],
  // HB3.2 — quizzes: the list, a sitting, a result, the bar on a section.
  ['handbook-quizzes-light-wide',  {}, WIDE,   'light', '', 'hbGoQuizzes_()', HB_PAGE],
  ['handbook-quiz-take-light-mobile', {}, MOBILE, 'light', '', "hbTakeQuiz_('q-core-calls', true)", HB_PAGE],
  ['handbook-quiz-result-dark-wide', {}, WIDE, 'dark', '', HB_QUIZ_RESULT, HB_PAGE],
  // HBR3 — the quiz cards on a phone in dark, the To do filter, a sitting on its second question, the result on a phone.
  ['handbook-quizzes-dark-mobile', {}, MOBILE, 'dark', '', 'hbGoQuizzes_()', HB_PAGE],
  ['handbook-quizzes-todo-light-wide', {}, WIDE, 'light', '', "hbGoQuizzes_(); setTimeout(function(){ hbQuizFilterSet_('todo'); }, 400)", HB_PAGE],
  ['handbook-quiz-take-light-wide', {}, WIDE, 'light', '', HB_QUIZ_STEP2, HB_PAGE],
  ['handbook-quiz-take-dark-wide', {}, WIDE, 'dark', '', HB_QUIZ_STEP2, HB_PAGE],
  ['handbook-quiz-result-light-mobile', {}, MOBILE, 'light', '', HB_QUIZ_RESULT, HB_PAGE],
  ['handbook-quizbar-light-mobile', {}, MOBILE, 'light', '?s=0.11', '', HB_PAGE],
  // HB3.3 — training: My training and Team training; the two editors.
  ['handbook-training-light-wide', {}, WIDE,   'light', '', 'hbGoTraining_()', HB_PAGE],
  ['handbook-training-dark-mobile', {}, MOBILE, 'dark', '', 'hbGoTraining_()', HB_PAGE],
  // HBR4 — a manager's Mine view, the Display panel in dark, the form viewer's frame on a wide screen.
  ['handbook-training-mine-light-wide', {}, WIDE, 'light', '', "hbGoTraining_(); setTimeout(function(){ hbTrTab_('mine'); }, 400)", HB_PAGE],
  ['handbook-display-dark-mobile', {}, MOBILE, 'dark', '', "setTimeout(function(){ hbOpenDisplay_(); }, 300)", HB_PAGE],
  // Cycle 28 F85: the viewer's Download / Close row is inside the dialog (`covered`). (The wait was an EIGHTH entry, which nothing read.)
  ['handbook-form-view-light-wide', {}, WIDE, 'light', '', "hbOpenForm_('form-eaa')", { page: 'handbook', wait: 1500, uncovered: ['.hb-fv .modal-footer'] }],
  ['handbook-quiz-editor-light-wide', {}, WIDE, 'light', '', "hbGoTraining_(); setTimeout(function(){ hbEditTeamQuiz_('tq-00000000000a'); }, 400)", HB_PAGE],
  ['handbook-plan-editor-light-mobile', {}, MOBILE, 'light', '', "hbGoTraining_(); setTimeout(function(){ hbEditPlan_('pl-000000000001'); }, 400)", HB_PAGE],
  // HB2.3 — the Display panel; the largest text with wide spacing, high
  // contrast and the easier-reading font at phone width; larger text and high
  // contrast on a desktop; a section being read aloud (the block marked).
  ['handbook-display-light-mobile', {}, MOBILE, 'light', '?s=0.11', "setTimeout(function(){ hbOpenDisplay_(); }, 300)", HB_PAGE],
  ['handbook-large-dark-mobile',   {}, MOBILE, 'dark',  '?s=0.11', HB_LARGE('{ size: 3, spacing: 2, contrast: true, font: true }'), HB_PAGE],
  ['handbook-large-light-wide',    {}, WIDE,   'light', '?s=0.10', HB_LARGE('{ size: 2, contrast: true }'), HB_PAGE],
  ['handbook-reading-light-wide',  {}, WIDE,   'light', '?s=0.11', HB_READING, HB_PAGE],
  // HB2.2 — Saved (bookmarks, one no longer in the handbook; notes, sync off)
  // and the note editor over a section.
  ['handbook-saved-light-wide',    {}, WIDE,   'light', '', HB_NOTES + 'hbGoSaved_()', HB_PAGE],
  ['handbook-saved-dark-mobile',   {}, MOBILE, 'dark',  '', HB_NOTES + 'hbGoSaved_()', HB_PAGE],
  ['handbook-note-light-mobile',   {}, MOBILE, 'light', '?s=0.11', HB_NOTES + "setTimeout(function(){ hbEditNote_('man-0-11'); }, 300)", HB_PAGE],
  // HB3.4 — the sign-off on the bar (signed; the changed-since ask is on
  // handbook-quizbar-light-mobile) and the manager's per-person progress.
  ['handbook-signed-dark-wide',    {}, WIDE,   'dark',  '?s=0.10', '', HB_PAGE],
  ['handbook-progress-light-wide', {}, WIDE,   'light', '', HB_PROGRESS, HB_PAGE],
  ['handbook-progress-dark-mobile', {}, MOBILE, 'dark', '', HB_PROGRESS, HB_PAGE],
  ['clock-light-wide',      { tool: 'timeClock', tab: 'clock' },      WIDE, 'light', ''],
  ['clock-dark-wide',       { tool: 'timeClock', tab: 'clock' },      WIDE, 'dark',  ''],
  // 22post E — Customize dashboard: the panel open mid-edit (Spanish hidden,
  // Your numbers widened), on desktop and phone; and a saved custom layout.
  ['dash-customize-light-wide', { tool: 'timeClock', tab: 'clock' }, WIDE, 'light', '', "clkDashOpenCustomize_();clkDashCustSet_(3,'show',false);clkDashCustSet_(1,'width','full')"],
  ['dash-customize-dark-mobile', { tool: 'timeClock', tab: 'clock' }, MOBILE, 'dark', '', "clkDashOpenCustomize_();clkDashCustSet_(3,'show',false)"],
  ['dash-custom-layout-light-wide', { tool: 'timeClock', tab: 'clock' }, WIDE, 'light', '', "clkDashWriteOwn_({items:[{id:'needsYou',show:true,width:'half'},{id:'teammates',show:true,width:'half'},{id:'mine',show:true,width:'full'},{id:'requests',show:true,width:'half'},{id:'punches',show:true,width:'half'},{id:'team',show:false,width:'half'},{id:'spanish',show:false,width:'half'}]});clkDashRepaintView_()"],
  // Operator 2026-08-31 — the rep forgot to punch in and has a request
  // AWAITING approval: the chip must be visible above the punch buttons, which
  // is the whole point (it is what stops them punching again "to be safe").
  ['clock-pendingadj-light-wide', { tool: 'timeClock', tab: 'clock' }, WIDE, 'light', '?pendingadj=1'],
  // Design handoff PR 6 — "Needs you" leads the dashboard's main column. The
  // populated fixture rides every clock scenario; these two shoot the states a
  // populated fixture can never show: a CLEAN empty round (the block renders
  // nothing — the design's own rule) and a failed fetch (the warn card, never
  // "nothing pending" — INV-175/187).
  ['clock-needsyou-empty-light-wide', { tool: 'timeClock', tab: 'clock' }, WIDE, 'light', '?fixture=empty'],
  ['clock-needsyou-error-light-wide', { tool: 'timeClock', tab: 'clock' }, WIDE, 'light', '?failrpc=getMyPendingTasks'],
  // F-13 / F-41 (2026-09-17 broad-scan, Batch 2): the two Dashboard reads that
  // used to render a FAILURE as data — the carousels as the authoritative "No
  // call data for this period.", the shift-strip coverage chip as the same
  // blank that means "no call activity today". Both are DOM-pinned; these put
  // the warn card and the "coverage unavailable" chip on camera (a new block
  // ships its error scenario — INV-175: failed ≠ absent, on camera).
  ['clock-dash-error-light-wide',     { tool: 'timeClock', tab: 'clock' }, WIDE, 'light', '?failrpc=getDashboardMetrics'],
  ['clock-coverage-error-light-wide', { tool: 'timeClock', tab: 'clock' }, WIDE, 'light', '?failrpc=getMyMetrics'],
  ['timeoff-light-wide',    { tool: 'timeClock', tab: 'timeoff' },    WIDE, 'light', ''],
  ['timeoff-dark-wide',     { tool: 'timeClock', tab: 'timeoff' },    WIDE, 'dark',  ''],
  // DS1 (cycle 26): the rep's pay statement for the PREVIOUS period — inferred Clock Ins with the
  // "Confirm Clock In" request button (inside the adjust window), text-only older ones, and one already pending.
  ['paystmt-confirm-light-wide',  { tool: 'timeClock', tab: 'timeoff' }, WIDE,   'light', '', "openPayStatement_(1, '', '')"],
  ['paystmt-confirm-dark-mobile', { tool: 'timeClock', tab: 'timeoff' }, MOBILE, 'dark',  '', "openPayStatement_(1, '', '')"],
  ['manage-light-wide',     { tool: 'manage',    tab: 'manage' },     WIDE, 'light', ''],
  // X1: a MONDAY — the one weekday the fixture's flagged (incomplete) row is in the day shown (FO-28-27).
  ['manage-dark-wide',      { tool: 'manage',    tab: 'manage' },     WIDE, 'dark',  '', '', { day: '2026-12-14' }],
  // G1 + F19 (cycle 25 E2): the pay-period close checklist sits in the
  // Periodic group, collapsed by default — these open it.
  ['manage-periodic-light-wide',   { tool: 'manage', tab: 'manage' }, WIDE,   'light', '', "mgrToggleGroup_('periodic', document.querySelector('#mgr-group-periodic .mgr-group-toggle'))"],
  ['manage-periodic-light-mobile', { tool: 'manage', tab: 'manage' }, MOBILE, 'light', '', "mgrToggleGroup_('periodic', document.querySelector('#mgr-group-periodic .mgr-group-toggle'))"],
  ['manage-periodic-error-light-wide', { tool: 'manage', tab: 'manage' }, WIDE, 'light', '?failrpc=getPayPeriodClose', "mgrToggleGroup_('periodic', document.querySelector('#mgr-group-periodic .mgr-group-toggle'))"],
  // 26post L (operator 2026-12-09): Needs-you's All tab — the three queues three wide on a wide window, folded on a narrower
  // one; the Periodic cards two to a row; the Needs/Live Status pair at the 960px view where it folds to one column.
  ['manage-needs-all-light-wide', { tool: 'manage', tab: 'manage' }, WIDE, 'light', '', "mgrNeedsTab_('all', true)"],
  ['manage-needs-all-dark-half',  { tool: 'manage', tab: 'manage' }, HALF, 'dark',  '', "mgrNeedsTab_('all', true)"],
  ['manage-light-half',           { tool: 'manage', tab: 'manage' }, HALF, 'light', '', "mgrToggleGroup_('periodic', document.querySelector('#mgr-group-periodic .mgr-group-toggle'))"],
  // FR2 (cycle 26): the notice a partly failed bulk approve shows — each request's own reason, one button; the phone is where a long reason wraps.
  // Cycle 28 FO-28-26 (Batch 16): the adjustment queue with one request ticked and one being decided (dimmed,
  // F42) — the bulk bar counts the tick. Every earlier Manage shot drew the queue untouched.
  ['manage-adjust-ticked-light-wide', { tool: 'manage', tab: 'manage' }, WIDE, 'light', '',
    "mgrNeedsTab_('adjust', true); setTimeout(function () { var b = document.querySelectorAll('.mgr-adj-chk'); if (b[0]) b[0].checked = true; if (b[1]) adjMarkDeciding_([b[1].getAttribute('data-req-id')], true); adjBulkSync_(); }, 900)",
    { uncovered: ['#mgr-adjust-queue .mgr-adj-chk:checked'] }],
  ['manage-bulkfail-dark-mobile', { tool: 'manage', tab: 'manage' }, MOBILE, 'dark', '',
    "mgrBulkFailDialog_('Approved', 2, [{ who: 'Nina Patel', date: '2026-11-12', error: 'This request was already Approved by another manager.' }, { who: 'Sam Ortiz', date: '2026-11-13', error: 'Cannot edit dates more than 30 days back.' }])"],
  ['cn-log-light-wide',     { tool: 'callNotes', tab: 'callNotes' },  WIDE, 'light', ''],
  // F35 (cycle 25): History had never been shot; its preset row gained a button.
  ['cn-history-light-wide',   { tool: 'callNotes', tab: 'callNotesHistory' }, WIDE,   'light', ''],
  ['cn-history-light-mobile', { tool: 'callNotes', tab: 'callNotesHistory' }, MOBILE, 'light', ''],
  ['cn-log-dark-wide',      { tool: 'callNotes', tab: 'callNotes' },  WIDE, 'dark',  ''],
  // 26post O1 (operator 2026-12-09) — the OOP Order tool: an item searched, chosen, a delivery method, two of it, the delivery area checked; and the search.
  // 28post Batch 5: the delivery-area answer near its limit, the fields Preview
  // stopped for, a delivery method's hint, and the tutorial over the window.
  ['cn-oop-near-light-wide', { tool: 'callNotes', tab: 'callNotes' }, WIDE, 'light', '', OOP_OPEN + "cnOopState_().items[0].elig={verdict:'yes',near:true,why:'92 mi from Dallas in a straight line · limit 100 mi\\nThe drive is longer, so check before promising delivery',address:''}; cnOopPaintElig_(" + OOP_UID + "); document.querySelectorAll('.cn-oopo-mrow .cn-tip')[2].focus(); document.querySelector('.cn-oopo-methods').scrollIntoView({block:'center'});" + ' }, 500);', { wait: 2000 }],
  ['cn-oop-missing-light-wide', { tool: 'callNotes', tab: 'callNotes' }, WIDE, 'light', '', OOP_OPEN + "cnComposerGoToPreview_();" + ' }, 500);', { wait: 2000 }],
  ['cn-oop-outside-marked-light-wide', { tool: 'callNotes', tab: 'callNotes' }, WIDE, 'light', '', OOP_OPEN + "document.getElementById('cnS-addr').value='Honolulu'; CN_STATE.composer.selections.departments=['Billing']; cnOopPickMethod_(" + OOP_UID + ",1); cnOopState_().items[0].elig={verdict:'no',why:'3,770 mi from Dallas in a straight line · limit 100 mi',address:'Honolulu'}; cnOopPaintElig_(" + OOP_UID + "); cnComposerGoToPreview_();" + ' }, 500);', { wait: 2000 }],
  ['cn-oop-near-dark-mobile', { tool: 'callNotes', tab: 'callNotes' }, MOBILE, 'dark', '', OOP_OPEN + "cnOopState_().items[0].elig={verdict:'yes',near:true,why:'92 mi from Dallas in a straight line · limit 100 mi\\nThe drive is longer, so check before promising delivery',address:''}; cnOopPaintElig_(" + OOP_UID + "); document.querySelectorAll('.cn-oopo-mrow .cn-tip')[2].focus(); document.querySelector('.cn-oopo-methods').scrollIntoView({block:'center'});" + ' }, 500);', { wait: 2000 }],
  ['cn-oop-missing-dark-mobile', { tool: 'callNotes', tab: 'callNotes' }, MOBILE, 'dark', '', OOP_OPEN + "cnComposerGoToPreview_();" + ' }, 500);', { wait: 2000 }],
  ['cn-oop-outside-marked-dark-mobile', { tool: 'callNotes', tab: 'callNotes' }, MOBILE, 'dark', '', OOP_OPEN + "document.getElementById('cnS-addr').value='Honolulu'; CN_STATE.composer.selections.departments=['Billing']; cnOopPickMethod_(" + OOP_UID + ",1); cnOopState_().items[0].elig={verdict:'no',why:'3,770 mi from Dallas in a straight line · limit 100 mi',address:'Honolulu'}; cnOopPaintElig_(" + OOP_UID + "); cnComposerGoToPreview_();" + ' }, 500);', { wait: 2000 }],
  ['cn-oop-tutorial-light-wide', { tool: 'callNotes', tab: 'callNotes' }, WIDE, 'light', '', "var n=CN_STATE.rollingNotes[0]; cnOpenEmailComposer_(n.noteId); var u=document.getElementById('cnC-update-info'); u.value='OOP Order'; cnComposerUpdateInfoChanged_(); setTimeout(cnOopOpenTutorial_, 300);", { wait: 2000 }],
  ['cn-oop-order-light-wide', { tool: 'callNotes', tab: 'callNotes' }, WIDE, 'light', '', "var n=CN_STATE.rollingNotes[0]; cnOpenEmailComposer_(n.noteId); var u=document.getElementById('cnC-update-info'); u.value='OOP Order'; cnComposerUpdateInfoChanged_();setTimeout(function(){ var a=document.getElementById('cnS-addr'); if (a) a.value='75038'; var q=document.getElementById('cnO-q'); q.value='scout'; cnOopOrderSearch_('scout'); setTimeout(function(){ cnOopChoose_(0); setTimeout(function(){ cnOopPickMethod_(" + OOP_UID + ",1); var qty=document.getElementById('cnO-qty-'+" + OOP_UID + "); qty.value='2'; cnOopQty_(" + OOP_UID + ",'2'); var sf=document.querySelector('.sf-oop'); if (sf) sf.scrollIntoView(); }, 400); }, 500); }, 300);", { wait: 2000 }],
  ['cn-oop-order-dark-mobile', { tool: 'callNotes', tab: 'callNotes' }, MOBILE, 'dark', '', "var n=CN_STATE.rollingNotes[0]; cnOpenEmailComposer_(n.noteId); var u=document.getElementById('cnC-update-info'); u.value='OOP Order'; cnComposerUpdateInfoChanged_();setTimeout(function(){ var a=document.getElementById('cnS-addr'); if (a) a.value='75038'; var q=document.getElementById('cnO-q'); q.value='scout'; cnOopOrderSearch_('scout'); setTimeout(function(){ cnOopChoose_(0); setTimeout(function(){ cnOopPickMethod_(" + OOP_UID + ",1); var qty=document.getElementById('cnO-qty-'+" + OOP_UID + "); qty.value='2'; cnOopQty_(" + OOP_UID + ",'2'); var sf=document.querySelector('.sf-oop'); if (sf) sf.scrollIntoView(); }, 400); }, 500); }, 300);", { wait: 2000 }],
  ['cn-oop-pics-light-wide', { tool: 'callNotes', tab: 'callNotes' }, WIDE, 'light', '', OOP_OPEN + OOP_TWO + OOP_PREVIEW + ' }, 500);', { wait: 2400 }],
  ['cn-oop-pics-dark-mobile', { tool: 'callNotes', tab: 'callNotes' }, MOBILE, 'dark', '', OOP_OPEN + OOP_TWO + OOP_PREVIEW + ' }, 500);', { wait: 2400 }],
  ['cn-oop-two-light-wide', { tool: 'callNotes', tab: 'callNotes' }, WIDE, 'light', '', OOP_OPEN + OOP_TWO + ' }, 500);', { wait: 2000 }],
  ['cn-oop-two-dark-wide', { tool: 'callNotes', tab: 'callNotes' }, WIDE, 'dark', '', OOP_OPEN + OOP_TWO + ' }, 500);', { wait: 2000 }],
  ['cn-oop-two-light-mobile', { tool: 'callNotes', tab: 'callNotes' }, MOBILE, 'light', '', OOP_OPEN + OOP_TWO + ' }, 500);', { wait: 2000 }],
  ['cn-oop-two-dark-mobile', { tool: 'callNotes', tab: 'callNotes' }, MOBILE, 'dark', '', OOP_OPEN + OOP_TWO + ' }, 500);', { wait: 2000 }],
  // 26post O2 — the item pictures: the admin's "Item pictures" section after a press (the pricing panel, Admin → System).
  ['admin-oop-images-light-wide', { tool: 'manage', tab: 'callNotesAdmin' }, WIDE, 'light', '', "cnAdminTab_('system'); setTimeout(function(){ var sec=document.getElementById('cn-sys-sec-oop'); var f=sec ? sec.closest('.cn-sys-fold') : null; if (f) cnSysFoldOpen_(f, true); cnOopImagesSync_(); setTimeout(function(){ var s2=document.getElementById('cn-oop-img-sec'); if (s2) s2.scrollIntoView(); }, 400); }, 900);", { wait: 2200 }],
  ['cn-oop-search-light-tablet', { tool: 'callNotes', tab: 'callNotes' }, TABLET, 'light', '', "var n=CN_STATE.rollingNotes[0]; cnOpenEmailComposer_(n.noteId); var u=document.getElementById('cnC-update-info'); u.value='OOP Order'; cnComposerUpdateInfoChanged_();setTimeout(function(){ var q=document.getElementById('cnO-q'); q.value='scout'; cnOopOrderSearch_('scout'); setTimeout(function(){ var sf=document.querySelector('.sf-oop'); if (sf) sf.scrollIntoView(); }, 300); }, 300);", { wait: 1500 }],
  ['metrics-light-wide',    { tool: 'timeClock', tab: 'metricsMyStats' },         WIDE, 'light', ''],
  ['metrics-dark-wide',     { tool: 'timeClock', tab: 'metricsMyStats' },         WIDE, 'dark',  ''],
  // Cycle-14 Phase 2 — Team Metrics was never in the matrix, and it is now the
  // home of the sub-queue views (segmented bars are exactly what code review
  // cannot verify).
  ['metrics-team-light-wide', { tool: 'timeClock', tab: 'metricsTeam' },   WIDE, 'light', '?teamrange=7d'],
  // FO-26-107: the "· 3 thin" link beside a rep's coverage, opened — the notes not counted.
  ['metrics-team-thin-light-wide', { tool: 'timeClock', tab: 'metricsTeam' }, WIDE, 'light', '?teamrange=7d', "setTimeout(function(){ var b=document.querySelector('.thin-link'); if (b) thinNotesOpen_(b); }, 900);", { wait: 1800 }],
  // FO-26-109: Team Members with each person's dates, and an offboarded person's.
  ['admin-team-dates-light-wide', { tool: 'manage', tab: 'callNotesAdmin' }, WIDE, 'light', '', "cnAdminTab_('config'); setTimeout(function(){ if (typeof cnCfgToggle_ === 'function') cnCfgToggle_('team', true); var el=document.getElementById('cn-admin-onboard'); if (el) el.scrollIntoView(); }, 900);", { wait: 2000 }],
  // X3 (cycle 22): Team Metrics' DEFAULT range is today, which the one-day-lagged
  // call-data report never covers — every rep listed through notes, no rates
  // (M1: "—", never a red 0%). The three shots above/below preset a past range.
  ['metrics-team-today-light-wide', { tool: 'timeClock', tab: 'metricsTeam' }, WIDE, 'light', ''],
  // Cycle 26 F35: the same lagged Today on a phone in dark — ONE call row
  // with no figure and its reason (it drew "Answered 0 · Missed 0" in green),
  // and the outbound row saying the export is not in yet.
  ['metrics-team-today-dark-mobile', { tool: 'timeClock', tab: 'metricsTeam' }, MOBILE, 'dark', ''],
  // Cycle 26 F35: My Stats on TODAY — the outbound export never holds it, and
  // the rail says so whatever was placed (no row at all before).
  ['metrics-today-light-wide', { tool: 'timeClock', tab: 'metricsMyStats' }, WIDE, 'light', '', "M_STATE.myMode='single';M_STATE.myDate=mTodayIso_();mMyStatsSyncPresets_();mLoadMyStats_()"],
  // Batch PD (cycle 26): a rep with two partial days — the Dashboard card's
  // "15.25 of 16 workdays, 2 partial" beside its pace, and the My Stats count
  // trends' rings and "Partial days: …" note.
  ['clock-partial-light-wide', { tool: 'timeClock', tab: 'clock' }, WIDE, 'light', '?partial=1'],
  ['clock-partial-dark-mobile', { tool: 'timeClock', tab: 'clock' }, MOBILE, 'dark', '?partial=1'],
  ['metrics-partial-light-wide', { tool: 'timeClock', tab: 'metricsMyStats' }, WIDE, 'light', '?partial=1'],
  ['metrics-partial-dark-mobile', { tool: 'timeClock', tab: 'metricsMyStats' }, MOBILE, 'dark', '?partial=1'],
  // FQ8 (cycle 26): the same rep's 7-day RANGE — the "Partial days" row under Calls answered.
  ['metrics-partial-range-light-wide', { tool: 'timeClock', tab: 'metricsMyStats' }, WIDE, 'light', '?partial=1', "mMyPreset_('7d')"],
  ['metrics-team-dark-wide',  { tool: 'timeClock', tab: 'metricsTeam' },   WIDE, 'dark',  '?teamrange=7d'],
  // 26post S1 + S3 (operator 2026-12-09) — the headline card in a range with days before the Queue Split column, and its Spanish figure.
  ['metrics-range-split-light-wide', { tool: 'timeClock', tab: 'metricsMyStats' }, WIDE, 'light', '', "mMyPreset_('7d')"],
  ['metrics-range-split-dark-mobile', { tool: 'timeClock', tab: 'metricsMyStats' }, MOBILE, 'dark', '', "mMyPreset_('7d')"],
  ['metrics-team-spanish-dark-tablet', { tool: 'timeClock', tab: 'metricsTeam' }, TABLET, 'dark', '?teamrange=7d'],
  // Cycle 28 F29: Team Metrics AS A REP — the allow-list view (no per-rep
  // table), one trend day withheld and said; and a window two colleagues
  // filled, where every figure is a dash with its reason. The phone shot is
  // the one that shows whether the reason wraps inside its cell.
  ['metrics-team-rep-light-wide', { tool: 'timeClock', tab: 'metricsTeam' }, WIDE, 'light', '?teamrange=7d&role=rep'],
  ['metrics-team-rep-held-light-wide', { tool: 'timeClock', tab: 'metricsTeam' }, WIDE, 'light', '?teamrange=7d&role=rep&teamcohort=2'],
  ['metrics-team-rep-held-dark-mobile', { tool: 'timeClock', tab: 'metricsTeam' }, MOBILE, 'dark', '?teamrange=7d&role=rep&teamcohort=2'],
  ['intake-light-wide',     { tool: 'intake',    tab: null },         WIDE, 'light', ''],
  ['intake-catalog-light-wide', { tool: 'intake', tab: 'intakeCatalog' }, WIDE, 'light', ''],
  // 2026-08-31 coverage pass — the matrix covered 18 of 29 registry tabs.
  // These three were the highest-value misses: BOTH Intake account forms are
  // PHI-bearing 20+ field layouts that only the PPD sibling was ever shot
  // against, and Team Notes is the manager surface for the whole Call Notes
  // module (training queue, review candidates, per-rep, stats).
  ['intake-pmd-light-wide', { tool: 'intake', tab: 'intakePmdAccount' }, WIDE, 'light', ''],
  // I1 (operator 2026-11-05/06): the PMD form after leaving each field — tidied
  // values (a two-digit year written out, a clean Medicare ID, the SSN shown),
  // amber notes (the same number twice, an email typo), and the Maps check
  // suggesting Google's spelling (toggle on).
  ['intake-pmd-checks-light-wide', { tool: 'intake', tab: 'intakePmdAccount' }, WIDE, 'light', '', "(function(){ if (empState) { empState.flags = empState.flags || {}; empState.flags.intakeAddressCheck = true; } var f = function (i, v) { var el = document.querySelector('#intk-pmd-form [data-intk-idx=\"' + i + '\"]'); if (!el) return; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }; f(1, 'Ana Ruiz'); f(2, '+1 (469) 111 3333'); f(3, '4691113333'); f(4, 'ana@gmial.com'); f(5, '1/2/50'); f(6, '123 elm street dallas tx 75201'); f(8, 'medicare 1eg4 te5 mk72'); f(10, '123456789'); var a = document.querySelector('#intk-pmd-form [data-intk-idx=\"1\"]'); if (a) a.scrollIntoView(); if (document.activeElement) document.activeElement.blur(); })()", { wait: 600 }],
  ['intake-pmd-checks-dark-mobile', { tool: 'intake', tab: 'intakePmdAccount' }, MOBILE, 'dark', '', "(function(){ if (empState) { empState.flags = empState.flags || {}; empState.flags.intakeAddressCheck = true; } var f = function (i, v) { var el = document.querySelector('#intk-pmd-form [data-intk-idx=\"' + i + '\"]'); if (!el) return; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }; f(1, 'Ana Ruiz'); f(2, '+1 (469) 111 3333'); f(3, '4691113333'); f(4, 'ana@gmial.com'); f(5, '1/2/50'); f(6, '123 elm street dallas tx 75201'); f(8, 'medicare 1eg4 te5 mk72'); f(10, '123456789'); var a = document.querySelector('#intk-pmd-form [data-intk-idx=\"1\"]'); if (a) a.scrollIntoView(); if (document.activeElement) document.activeElement.blur(); })()", { wait: 600 }],
  // I2 (operator 2026-11-05): the Drafts list — three forms' saved drafts,
  // a long name, and the rail's count behind it.
  ['intake-drafts-light-wide', { tool: 'intake', tab: 'intakePmdAccount' }, WIDE, 'light', '', "(function(){ var o = intakeDraftOwner_(); var n = Date.now(); localStorage.setItem('umsIntakeSaved', JSON.stringify([{ id: 'v1', form: 'pmd', owner: o, at: n - 600000, label: 'Ana Ruiz', answers: { 1: 'Ana Ruiz' }, lang: 'EN' }, { id: 'v2', form: 'ppd', owner: o, at: n - 7200000, label: 'Jane Doe \u2014 TRX 12345', patientInfo: 'Jane Doe \u2014 TRX 12345', answers: {}, lang: 'EN' }, { id: 'v3', form: 'pap', owner: o, at: n - 79200000, label: 'Bartholomew Featherstonehaugh-Montgomery III', answers: {}, lang: 'EN' }])); intakeEnterAcct_('pmd', 'PMD Account'); intakeOpenDraftsList_(); })()", { wait: 400 }],
  ['intake-drafts-dark-mobile', { tool: 'intake', tab: 'intakePmdAccount' }, MOBILE, 'dark', '', "(function(){ var o = intakeDraftOwner_(); var n = Date.now(); localStorage.setItem('umsIntakeSaved', JSON.stringify([{ id: 'v1', form: 'pmd', owner: o, at: n - 600000, label: 'Ana Ruiz', answers: { 1: 'Ana Ruiz' }, lang: 'EN' }, { id: 'v2', form: 'ppd', owner: o, at: n - 7200000, label: 'Jane Doe \u2014 TRX 12345', patientInfo: 'Jane Doe \u2014 TRX 12345', answers: {}, lang: 'EN' }, { id: 'v3', form: 'pap', owner: o, at: n - 79200000, label: 'Bartholomew Featherstonehaugh-Montgomery III', answers: {}, lang: 'EN' }])); intakeEnterAcct_('pmd', 'PMD Account'); intakeOpenDraftsList_(); })()", { wait: 400 }],
  // I3 (operator 2026-11-06): what the card reader offers — the reader stood in
  // with what the real one returned for a specimen card photo.
  ['intake-card-read-light-wide', { tool: 'intake', tab: 'intakePmdAccount' }, WIDE, 'light', '', "(function(){ var L = " + I3_CARD_LINES + "; window.INTAKE_OCR_ENGINE = { read: function () { return Promise.resolve(L); } }; var c = document.createElement('canvas'); c.width = 320; c.height = 200; var x = c.getContext('2d'); x.fillStyle = '#2b7cc9'; x.fillRect(0, 0, 320, 200); x.fillStyle = '#fff'; x.font = '18px sans-serif'; x.fillText('Specimen card', 20, 40); INTAKE_STATE.pmd.images = [c.toDataURL('image/png')]; intakeRenderGallery_('pmd'); var b = document.querySelector('[data-card-read]'); if (b) b.click(); setTimeout(function () { var p = document.getElementById('intk-card-read'); if (p) p.scrollIntoView({ block: 'center' }); }, 300); })()", { wait: 700 }],
  ['intake-card-read-dark-mobile', { tool: 'intake', tab: 'intakePmdAccount' }, MOBILE, 'dark', '', "(function(){ var L = " + I3_CARD_LINES_UNSURE + "; window.INTAKE_OCR_ENGINE = { read: function () { return Promise.resolve(L); } }; var c = document.createElement('canvas'); c.width = 320; c.height = 200; var x = c.getContext('2d'); x.fillStyle = '#2b7cc9'; x.fillRect(0, 0, 320, 200); x.fillStyle = '#fff'; x.font = '18px sans-serif'; x.fillText('Specimen card', 20, 40); INTAKE_STATE.pmd.images = [c.toDataURL('image/png'), 'data:image/png;base64,AAAA']; intakeRenderGallery_('pmd'); var b = document.querySelector('[data-card-read]'); if (b) b.click(); setTimeout(function () { var p = document.getElementById('intk-card-read'); if (p) p.scrollIntoView({ block: 'center' }); }, 300); })()", { wait: 700 }],
  ['intake-card-photo-light-wide', { tool: 'intake', tab: 'intakePmdAccount' }, WIDE, 'light', '', BC_CARDS('two-stacked', ['medicare-over', 'uhcdual-side'], 'pmd'), { wait: 2200 }],
  ['intake-card-photo-dark-mobile', { tool: 'intake', tab: 'intakePapAccount' }, MOBILE, 'dark', '', BC_CARDS('glare-over-uhcchoice', ['uhcchoice-glare'], 'pap'), { wait: 2200 }],
  ['intake-card-photo-es-compact', { tool: 'intake', tab: 'intakePmdAccount' }, COMPACT, 'light', '', "intakeSetLang_('pmd', 'ES');" + BC_CARDS('glare-over-uhcchoice', ['uhcchoice-glare'], 'pmd', "var z = document.querySelector('[data-card-pic]'); if (z) z.click();"), { wait: 2200 }],
  ['intake-card-two-light-wide', { tool: 'intake', tab: 'intakePmdAccount' }, WIDE, 'light', '', I3_TWO_CARDS('c-medicare/clean', 'c-humana/clean'), { wait: 700 }],
  ['intake-card-two-dark-mobile', { tool: 'intake', tab: 'intakePmdAccount' }, MOBILE, 'dark', '', I3_TWO_CARDS('c-uhc/clean', 'c-humana/clean'), { wait: 700 }],
  // 28post Batch B: the progress circle's list, over the form and (a phone) in the rail; the preview's two images side by side.
  ['intake-blank-light-wide', { tool: 'intake', tab: 'intakePmdAccount' }, WIDE, 'light', '', "intakeBlankToggle_('pmd')"],
  ['intake-blank-dark-mobile', { tool: 'intake', tab: null }, MOBILE, 'dark', '', "intakeBlankToggle_('ppd')"],
  ['intake-blank-light-compact', { tool: 'intake', tab: 'intakePapAccount' }, COMPACT, 'light', '?compact=1', "intakeBlankToggle_('pap')"],
  ['intake-preview-images-light-wide', { tool: 'intake', tab: 'intakePmdAccount' }, WIDE, 'light', '', B_PREVIEW_IMAGES],
  ['intake-preview-images-light-mobile', { tool: 'intake', tab: 'intakePmdAccount' }, MOBILE, 'light', '', B_PREVIEW_IMAGES],
  ['intake-pap-light-wide', { tool: 'intake', tab: 'intakePapAccount' }, WIDE, 'light', ''],
  // 26post R4: the language switch on the rail; a diagnosis offered for its own question (a neurological one marked); the Sent view of a Spanish form, in English.
  ['intake-ppd-dx-light-wide', { tool: 'intake', tab: null }, WIDE, 'light', '', "(function(){ var g = document.querySelector('.intk-condition[data-qnum=\"41\"] .intk-cond-opt[data-set=\"Multiple sclerosis (MS)\"]'); if (g) intakeCondToggle_(g); var n = document.getElementById('intk-ppd-qnotes'); if (n) { n.value = 'Daughter says she has CHF and uses oxygen at night'; n.dispatchEvent(new Event('input', { bubbles: true })); } var r = document.querySelector('.intk-dx-suggest[data-dx-from=\"41\"]'); if (r) r.closest('.intk-row').scrollIntoView({ block: 'start' }); if (document.activeElement) document.activeElement.blur(); })()", { wait: 400 }],
  ['intake-ppd-dx-es-dark-mobile', { tool: 'intake', tab: null }, MOBILE, 'dark', '', "intakeSetLang_('ppd', 'ES'); " + "(function(){ var g = document.querySelector('.intk-condition[data-qnum=\"41\"] .intk-cond-opt[data-set=\"Multiple sclerosis (MS)\"]'); if (g) intakeCondToggle_(g); var n = document.getElementById('intk-ppd-qnotes'); if (n) { n.value = 'Daughter says she has CHF and uses oxygen at night'; n.dispatchEvent(new Event('input', { bubbles: true })); } var r = document.querySelector('.intk-dx-suggest[data-dx-from=\"41\"]'); if (r) r.closest('.intk-row').scrollIntoView({ block: 'start' }); if (document.activeElement) document.activeElement.blur(); })()", { wait: 400 }],
  ['intake-sent-es-light-mobile', { tool: 'intake', tab: 'intakeSent' }, MOBILE, 'light', '', "intakeOpenModal_('PPD — Ana Ruiz', intakeRenderSentDetail_({ formType: 'PPD', submissionId: 'S-ES', language: 'ES', patientInfo: 'Ana Ruiz', timestamp: '2026-12-01 10:12', repName: 'Avery Blake', recipient: 'power@example.com', answers: { '1': 'Walker', '38': '210', '41': 'Multiple sclerosis (MS)', '43': 'Multiple sclerosis (MS)', notes: 'Prefiere llamadas en la tarde' }, feedback: [], recommendations: { complex: [], standard: [] }, factors: [] }))", { wait: 300 }],
  // 25post A1: a Sent PPD's detail — each recommendation with its reason.
  ['intake-sent-detail-light-wide', { tool: 'intake', tab: 'intakeSent' }, WIDE, 'light', '', "intakeOpenSent_(document.querySelector('[data-sent-idx]')); setTimeout(function () { var g = document.querySelector('.intk-sent-grp'); if (g) g.scrollIntoView({ block: 'start' }); }, 250)"],
  ['cn-teamnotes-light-wide', { tool: 'callNotes', tab: 'callNotesManage' }, WIDE, 'light', ''],
  // 26post R3: Team Notes lands on the All view now; the training queue, the
  // old landing, keeps its shot, and All is shot in dark at phone width.
  ['cn-teamnotes-training-light-wide', { tool: 'callNotes', tab: 'callNotesManage' }, WIDE, 'light', '', "cnMgrLoadQueue_('training')"],
  ['cn-teamnotes-all-dark-mobile', { tool: 'callNotes', tab: 'callNotesManage' }, MOBILE, 'dark', ''],
  // Operator 2026-09-10 — the Per-Rep view: the read-only card with its
  // Coach / Delete actions had never been on camera (the default Team Notes
  // scenario lands on the training queue), which is how Coach shipped as an
  // unstyled native button beside a styled Delete.
  ['cn-teamnotes-rep-light-wide', { tool: 'callNotes', tab: 'callNotesManage' }, WIDE, 'light', '', 'cnMgrLoadRepView_()'],
  ['intake-dark-wide',      { tool: 'intake',    tab: null },         WIDE, 'dark',  ''],
  ['reference-light-wide',  { tool: 'reference', tab: null },         WIDE, 'light', ''],
  // 28post Batch B: "Go to a section" by words; an article being deleted.
  ['reference-find-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '', B_FIND, { wait: 700 }],
  ['reference-find-dark-mobile', { tool: 'reference', tab: null }, MOBILE, 'dark', '', B_FIND, { wait: 700 }],
  // E6 (cycle 25, G4): the admin's "What people search for" block and a content
  // request's search hint sit at the bottom of the landing's own scroller, so
  // the landing shots never reached them — scroll the requests into view.
  ['reference-search-signal-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '', E6_SIGNAL_SCROLL],
  ['reference-search-signal-dark-mobile', { tool: 'reference', tab: null }, MOBILE, 'dark', '', E6_SIGNAL_SCROLL],
  ['training-light-wide',   { tool: 'develop',   tab: null },         WIDE, 'light', ''],
  ['coaching-light-wide',   { tool: 'develop',   tab: 'coaching' },   WIDE, 'light', ''],
  // FW6 (cycle 26): Team Training — the manager's assignment matrix had no scenario, which is how its
  // fixture came to render the error state unseen.
  ['training-team-light-wide', { tool: 'develop', tab: 'trainingManage' }, WIDE, 'light', ''],
  ['clock-light-compact',   { tool: 'timeClock', tab: 'clock' },      COMPACT, 'light', '?compact=1'],
  ['cn-log-light-compact',  { tool: 'callNotes', tab: 'callNotes' },  COMPACT, 'light', '?compact=1'],
  ['cn-log-dark-compact',   { tool: 'callNotes', tab: 'callNotes' },  COMPACT, 'dark',  '?compact=1'],
  ['clock-light-mobile',    { tool: 'timeClock', tab: 'clock' },      MOBILE, 'light', ''],
  ['cn-log-light-mobile',   { tool: 'callNotes', tab: 'callNotes' },  MOBILE, 'light', ''],
  // Cycle-16 Batch 4 — the matrix shot five of nine tools at ONE viewport, and
  // that gap is why F2 survived two interface-focused cycles: Reference's
  // reader measured 70px at 390px and `kb/script_kb.html` carried zero media
  // queries, but the only Reference scenario was `reference-light-wide`, where
  // the two-column shell is correct. Every REP-FACING tool now has a mobile
  // scenario, and the two mid-task tools (the ones whose pop-out the KB drawer
  // edge-tab treats as first-class) have a compact one.
  ['reference-light-mobile',  { tool: 'reference', tab: null },              MOBILE,  'light', ''],
  ['reference-light-compact', { tool: 'reference', tab: null },              COMPACT, 'light', '?compact=1'],
  ['intake-light-mobile',     { tool: 'intake',    tab: null },              MOBILE,  'light', ''],
  ['intake-light-compact',    { tool: 'intake',    tab: null },              COMPACT, 'light', '?compact=1'],
  ['metrics-light-mobile',    { tool: 'timeClock', tab: 'metricsMyStats' },              MOBILE,  'light', ''],
  ['metrics-team-light-mobile', { tool: 'timeClock', tab: 'metricsTeam' },     MOBILE,  'light', '?teamrange=7d'],
  ['training-light-mobile',   { tool: 'develop',   tab: null },              MOBILE,  'light', ''],
  // Cycle-17 Batch 7 — three coverage gaps the Visual Audit Stage had been
  // carrying as known-uncovered: (a) dark parity for Reference / Training /
  // Coaching (light-only until now — a theme defect there was unshootable);
  // (b) the Admin panel at ANY viewport (needed the getAutomationHealth-family
  // fixtures); (c) the first ERROR-STATE shots — `?failrpc=<name>` makes the
  // mock invoke the FAILURE handler for the named RPCs, so the
  // errorStateHtml_ paths (A12/INV-175: warn card + glyph, never an
  // empty-state) render on camera instead of only in source pins.
  ['reference-dark-wide',     { tool: 'reference', tab: null },              WIDE, 'dark',  ''],
  ['training-dark-wide',      { tool: 'develop',   tab: null },              WIDE, 'dark',  ''],
  ['coaching-dark-wide',      { tool: 'develop',   tab: 'coaching' },        WIDE, 'dark',  ''],
  // Design handoff PR 4 (K12) — the composer DRAWER (post hook), the empty
  // team state (`?fixture=empty`), the REP view (never shot before — the
  // fixture returned {items:[]}; `?role=rep` flips the role flags), a phone
  // width, and a forced-fail error state (INV-175 — failed ≠ empty).
  ['coaching-drawer-light-wide', { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '', 'coachOpenDrawer_(null)'],
  ['coaching-empty-light-wide',  { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '?fixture=empty'],
  ['coaching-mine-light-wide',   { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '?role=rep'],
  ['coaching-mine-dark-wide',    { tool: 'develop', tab: 'coaching' }, WIDE, 'dark',  '?role=rep'],
  ['coaching-light-mobile',      { tool: 'develop', tab: 'coaching' }, MOBILE, 'light', ''],
  ['coaching-mine-light-mobile', { tool: 'develop', tab: 'coaching' }, MOBILE, 'light', '?role=rep'],
  ['coaching-error-light-wide',  { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '?failrpc=getCoachingDashboard'],
  // Cycle 28 FO-28-26 (Batch 16): the roster read answered `{error}` — the board's warning (F77); and the drawer
  // opened from Mine while its own roster read has not answered — the "Loading employees…" picker (F71).
  ['coaching-rosterfail-light-wide', { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '?fixture=rosterfail'],
  ['coaching-drawer-loading-light-wide', { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '?hangrpc=getEmployeesList',
    "coachSwitchMode_('mine'); setTimeout(function () { coachOpenDrawer_(null); }, 600)", { uncovered: ['#coach-emp'] }],
  // Batch F (operator 2026-11-02): the 1-on-1 log dialog (wide and phone) and a coaching item's screenshot.
  ['coaching-1on1-light-wide',   { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '', "coachOpenOneOnOne_('E-1042')"],
  ['coaching-1on1-dark-mobile',  { tool: 'develop', tab: 'coaching' }, MOBILE, 'dark', '', "coachOpenOneOnOne_('E-1042')"],
  // 28post Batch 8: the composer with handbook sections picked and more found (wide, phone, dark), and a number with no such part.
  ['coaching-handbook-light-wide',  { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '', B8_PICK],
  ['coaching-handbook-dark-wide',   { tool: 'develop', tab: 'coaching' }, WIDE, 'dark', '', B8_PICK],
  ['coaching-handbook-light-mobile', { tool: 'develop', tab: 'coaching' }, MOBILE, 'light', '', B8_PICK],
  // FO-28-97 — a chapter by its number, the words that find it whole, and the
  // chapter open in the drawer from a card.
  ['coaching-handbook-chapter-light-wide', { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '', FO97_PICK('10')],
  ['coaching-handbook-chapter-dark-wide', { tool: 'develop', tab: 'coaching' }, WIDE, 'dark', '', FO97_PICK('10')],
  ['coaching-handbook-chapter-light-mobile', { tool: 'develop', tab: 'coaching' }, MOBILE, 'light', '', FO97_PICK('waiting')],
  ['coaching-chapter-drawer-light-wide', { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '', "KB_DRAWER.tree = " + FO97_TREE + "; kbDrawerOpenAt_('man-ch-10', '')"],
  ['coaching-chapter-drawer-dark-wide', { tool: 'develop', tab: 'coaching' }, WIDE, 'dark', '', "KB_DRAWER.tree = " + FO97_TREE + "; kbDrawerOpenAt_('man-ch-10', '')"],
  ['coaching-handbook-number-light-wide', { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '',
    "coachOpenDrawer_(null); COACH_HB.tree = [{ id: 'man-0-2', title: '0.2 Status update for a DME order', status: 'published' }]; document.getElementById('coach-hb-q').value = '0.2.9'; coachHbSearch_(); setTimeout(function () { document.getElementById('coach-hb-wrap').scrollIntoView({ block: 'center' }); }, 300)"],
  // 28post Batch 9 — team badges (look B): the holder's note and the Team badges
  // card, a team with none, Stats → Me with a full shelf and before the first,
  // the managers' 100% day marks, and Praise with the badge ticked.
  ['badges-dash-light-wide',   { tool: 'timeClock', tab: 'clock' }, WIDE, 'light', '?awards=news'],
  ['badges-dash-dark-wide',    { tool: 'timeClock', tab: 'clock' }, WIDE, 'dark', '?awards=news'],
  ['badges-dash-dark-mobile',  { tool: 'timeClock', tab: 'clock' }, MOBILE, 'dark', '?awards=news', "document.getElementById('dash-award-news').scrollIntoView({ block: 'center' })"],
  ['badges-dash-one-light-wide', { tool: 'timeClock', tab: 'clock' }, WIDE, 'light', '?awards=one'],
  ['badges-dash-none-light-wide', { tool: 'timeClock', tab: 'clock' }, WIDE, 'light', '?awards=none'],
  ['badges-me-light-wide',     { tool: 'timeClock', tab: 'metricsMyStats' }, WIDE, 'light', '?awards=news'],
  ['badges-me-dark-mobile',    { tool: 'timeClock', tab: 'metricsMyStats' }, MOBILE, 'dark', '?awards=news'],
  ['badges-me-none-light-wide', { tool: 'timeClock', tab: 'metricsMyStats' }, WIDE, 'light', '?awards=none'],
  ['badges-team-light-wide',   { tool: 'timeClock', tab: 'metricsTeam' }, WIDE, 'light', '?teamrange=day'],
  ['badges-team-dark-mobile',  { tool: 'timeClock', tab: 'metricsTeam' }, MOBILE, 'dark', '?teamrange=day'],
  // Batch 10: the managers' badge summary, and the card's past winners unfolded.
  ['badges-summary-light-wide', { tool: 'timeClock', tab: 'metricsTeam' }, WIDE, 'light', '?teamrange=7d', B10_SUMMARY],
  ['badges-summary-dark-mobile', { tool: 'timeClock', tab: 'metricsTeam' }, MOBILE, 'dark', '?teamrange=7d', B10_SUMMARY],
  ['badges-past-light-wide',   { tool: 'timeClock', tab: 'clock' }, WIDE, 'light', '', B10_PAST],
  ['badges-past-dark-mobile',  { tool: 'timeClock', tab: 'clock' }, MOBILE, 'dark', '', B10_PAST],
  // FO-28-100: a praise card with everything the composer lets it carry.
  ['coaching-praise-links-light-wide', { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '', B4_PRAISE],
  ['coaching-praise-links-dark-mobile', { tool: 'develop', tab: 'coaching' }, MOBILE, 'dark', '', B4_PRAISE],
  ['coaching-praise-badge-light-wide', { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '', B9_PRAISE],
  ['coaching-praise-badge-dark-mobile', { tool: 'develop', tab: 'coaching' }, MOBILE, 'dark', '', B9_PRAISE],
  // 28post Batch D (operator 2026-12-30): the composer's recording slot chosen and sending, one from a QA review, and the player.
  ['coaching-rec-light-wide',   { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '', BD_PICK],
  ['coaching-rec-dark-mobile',  { tool: 'develop', tab: 'coaching' }, MOBILE, 'dark', '', BD_PICK],
  ['coaching-rec-send-light-wide', { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '', BD_SEND],
  ['coaching-rec-send-dark-wide', { tool: 'develop', tab: 'coaching' }, WIDE, 'dark', '', BD_SEND],
  ['coaching-rec-qa-light-wide', { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '', "coachOpenDrawer_({ qaFileId: 'qa-file-1' }); setTimeout(function () { document.getElementById('coach-aud-slot').scrollIntoView({ block: 'center' }); }, 300)"],
  ['coaching-rec-play-light-wide', { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '', "coachOpenAudio_('c1')"],
  ['coaching-rec-play-dark-mobile', { tool: 'develop', tab: 'coaching' }, MOBILE, 'dark', '', "coachOpenAudio_('c1')"],
  ['coaching-shot-light-wide',   { tool: 'develop', tab: 'coaching' }, WIDE, 'light', '', "coachOpenImage_('c1')"],
  // Batch H (operator 2026-11-02): a PDF document — signing it with its boxes (wide and phone), its
  // certificate, and the manager drawing a box on a chosen PDF (the post hook feeds the fixture PDF in).
  ['empdocs-pdf-sign-light-wide',  { tool: 'develop', tab: 'myDocs' }, WIDE, 'light', '', "edOpenDoc_('d-pdf')", { wait: 1500 }],
  ['empdocs-pdf-sign-dark-mobile', { tool: 'develop', tab: 'myDocs' }, MOBILE, 'dark', '', "edOpenDoc_('d-pdf')", { wait: 1500 }],
  // ED1: signing with a typed signature and initials — both kinds of box paint
  // live; the same PIP signed, its drawings in place and the over-long comment
  // marked on the page and listed in full beneath it.
  ['empdocs-pdf-signing-light-wide', { tool: 'develop', tab: 'myDocs' }, WIDE, 'light', '',
    "edOpenDoc_('d-pdf'); setTimeout(function () { var c = document.getElementById('ed-ack-check'); if (c) { c.checked = true; c.dispatchEvent(new Event('change')); } var t = document.getElementById('ed-sig-typed-toggle'); if (t) t.click(); var a = document.getElementById('ed-sig-typed-input'); if (a) { a.value = 'Sam Ortiz'; a.dispatchEvent(new Event('input')); } var b = document.getElementById('ed-ini-typed-input'); if (b) { b.value = 'SO'; b.dispatchEvent(new Event('input')); } var n = document.querySelector('[data-fid=\"employee-comments\"]'); if (n) { n.value = 'I understand the goals and will check in after the first week.'; n.dispatchEvent(new Event('input')); } if (document.activeElement) document.activeElement.blur(); var bd = document.querySelector('#ed-reader-overlay .body'); if (bd) bd.scrollTop = 0; }, 1300);", { wait: 2200 }],
  ['empdocs-pdf-signed-light-wide', { tool: 'develop', tab: 'myDocs' }, WIDE, 'light', '', "edOpenDoc_('d-pdf-signed')", { wait: 1500 }],
  ['empdocs-pdf-signed-dark-mobile', { tool: 'develop', tab: 'myDocs' }, MOBILE, 'dark', '', "edOpenDoc_('d-pdf-signed'); setTimeout(function () { var o = document.getElementById('ed-pdf-over'); if (o) o.scrollIntoView(); }, 1300)", { wait: 2000 }],
  ['empdocs-cert-light-wide',      { tool: 'develop', tab: 'myDocs' }, WIDE, 'light', '', "edOpenCertificate_('d-signed')", { wait: 1500 }],
  ['empdocs-issue-pdf-light-wide', { tool: 'develop', tab: 'docsManage' }, WIDE, 'light', '',
    "edIssueMode_('pdf'); google.script.run.withSuccessHandler(function (r) { edIssuePdfFile_(new File([edDataUriBytes_(r.dataUri)], 'PIP - Sam Ortiz.pdf', { type: 'application/pdf' })); setTimeout(function () { var t = document.getElementById('ed-box-type'); if (t) t.value = 'date'; edAddBox_(1, { x: 0.215, y: 0.163, w: 0.25, h: 0.03 }); if (t) t.value = 'signature'; edAddBox_(1, edBoxFromDrag_(0.098, 0.335, 0.098, 0.335, 'signature', { w: 612, h: 792 })); }, 1200); }).getEmpDocPdf('d-pdf');", { wait: 2500 }],
  // ED2 (operator 2026-11-06): the box editor — a box duplicated and the copy selected (its ring,
  // Duplicate, Remove and the resize corner), the page zoomed to 125%; a FILLABLE PDF chosen — its
  // warnings and the offer of its own fields; on a phone, the offer taken; the reader zoomed in.
  ['empdocs-issue-edit-light-wide', { tool: 'develop', tab: 'docsManage' }, WIDE, 'light', '',
    "edIssueMode_('pdf'); google.script.run.withSuccessHandler(function (r) { edIssuePdfFile_(new File([edDataUriBytes_(r.dataUri)], 'PIP - Sam Ortiz.pdf', { type: 'application/pdf' })); setTimeout(function () { var t = document.getElementById('ed-box-type'); if (t) t.value = 'date'; edAddBox_(1, { x: 0.215, y: 0.163, w: 0.25, h: 0.03 }); edDuplicateBox_(0); edPdfSetZoom_(document.getElementById('ed-is-pdf-pages'), 1.25); var b = document.querySelector('#ed-is-pdf-pages [data-ed-box=\"1\"]'); if (b) { b.focus(); b.scrollIntoView({ block: 'center' }); } }, 1200); }).getEmpDocPdf('d-pdf');", { wait: 2600 }],
  ['empdocs-issue-form-light-wide', { tool: 'develop', tab: 'docsManage' }, WIDE, 'light', '',
    "edIssueMode_('pdf'); edIssuePdfFile_(new File([edDataUriBytes_(ED2_FORM_PDF_URI)], 'Remote Work Agreement.pdf', { type: 'application/pdf' })); setTimeout(function () { var w = document.getElementById('ed-is-pdf-wrap'); if (w) w.scrollIntoView(); }, 1600);", { wait: 2400 }],
  ['empdocs-issue-form-dark-mobile', { tool: 'develop', tab: 'docsManage' }, MOBILE, 'dark', '',
    "edIssueMode_('pdf'); edIssuePdfFile_(new File([edDataUriBytes_(ED2_FORM_PDF_URI)], 'Remote Work Agreement.pdf', { type: 'application/pdf' })); setTimeout(function () { var u = document.querySelector('[data-ed-form-use]'); if (u) u.click(); var p = document.getElementById('ed-is-pdf-pages'); if (p) p.scrollIntoView(); }, 1600);", { wait: 2600 }],
  ['empdocs-pdf-zoom-light-wide', { tool: 'develop', tab: 'myDocs' }, WIDE, 'light', '',
    "edOpenDoc_('d-pdf'); setTimeout(function () { var i = document.querySelector('[data-ed-zoom-for=\"ed-pdf-pages\"] [data-ed-zoom=\"in\"]'); if (i) { i.click(); i.click(); } }, 1300);", { wait: 2200 }],
  // ED3 (operator 2026-11-06): a signed PDF's finished copy (answers, drawings, the certificate,
  // the copy line); its email panel on a phone with an outside address; a written document's copy.
  ['empdocs-copy-light-wide', { tool: 'develop', tab: 'myDocs' }, WIDE, 'light', '',
    "edOpenDoc_('d-pdf-signed'); setTimeout(function () { var b = document.querySelector('[data-ed-copy=\"print\"]'); if (b) b.click(); }, 1300);", { wait: 3200 }],
  ['empdocs-copy-email-dark-mobile', { tool: 'develop', tab: 'myDocs' }, MOBILE, 'dark', '',
    "edOpenDoc_('d-pdf-signed'); setTimeout(function () { var b = document.querySelector('[data-ed-copy=\"email\"]'); if (b) b.click(); setTimeout(function () { var m = document.getElementById('ed-mail-mgr'); if (m) { m.checked = true; } var x = document.getElementById('ed-mail-extra'); if (x) { x.value = 'sam.ortiz.home@gmail.com'; x.dispatchEvent(new Event('change')); } var n = document.getElementById('ed-mail-note'); if (n) n.value = 'For your records.'; if (document.activeElement) document.activeElement.blur(); var p = document.getElementById('ed-copy-mail'); if (p) p.scrollIntoView(); }, 1800); }, 1300);", { wait: 4000 }],
  ['empdocs-copy-written-light-wide', { tool: 'develop', tab: 'myDocs' }, WIDE, 'light', '',
    "edOpenDoc_('d-signed'); setTimeout(function () { var b = document.querySelector('[data-ed-copy=\"print\"]'); if (b) b.click(); }, 1300);", { wait: 3200 }],
  // ED4 (operator 2026-11-09): a written document on its letterhead (centred heading, page break,
  // the signature block signed); the issue form's Preview on the employee's letterhead; the
  // admin's letterhead cards; the written document's printed copy.
  ['empdocs-letterhead-light-wide', { tool: 'develop', tab: 'myDocs' }, WIDE, 'light', '', "edOpenDoc_('d-signed')", { wait: 1200 }],
  // Cycle 26 F14: a signed document whose signature record no longer verifies — the note above it.
  ['empdocs-record-altered-light-wide', { tool: 'develop', tab: 'myDocs' }, WIDE, 'light', '', "edOpenDoc_('d-altered')", { wait: 1200 }],
  ['empdocs-letterhead-dark-mobile', { tool: 'develop', tab: 'myDocs' }, MOBILE, 'dark', '', "edOpenDoc_('d-signed')", { wait: 1200 }],
  ['empdocs-issue-preview-light-wide', { tool: 'develop', tab: 'docsManage' }, WIDE, 'light', '',
    "setTimeout(function () { var e = document.getElementById('ed-is-emp'); if (e) { e.value = e.options[1] ? e.options[1].value : ''; e.dispatchEvent(new Event('change')); } var t = document.getElementById('ed-is-title'); if (t) t.value = 'Remote work policy'; var b = document.getElementById('ed-is-body'); if (b) b.value = ':::center\\n**Remote work policy**\\n:::\\n\\nYou may work from home on Fridays with your manager\u2019s approval.\\n\\n[signature]'; var p = document.querySelector('[data-ed-wp=\\\"preview\\\"]'); if (p) p.click(); var w = document.getElementById('ed-is-wp'); if (w) w.scrollIntoView(); }, 800);", { wait: 1800 }],
  // 28post follow-ons Batch 4: the Preview of a body that names an image by its web address (FO-28-38).
  ['empdocs-issue-image-light-wide', { tool: 'develop', tab: 'docsManage' }, WIDE, 'light', '', B4_IMAGE, { wait: 1800 }],
  ['empdocs-issue-image-dark-mobile', { tool: 'develop', tab: 'docsManage' }, MOBILE, 'dark', '', B4_IMAGE, { wait: 1800 }],
  // Cycle 28 FO-28-26 (Batch 16): the employee list answered `{error}` — Issue Docs' warning under the picker (F77).
  ['empdocs-issue-rosterfail-light-wide', { tool: 'develop', tab: 'docsManage' }, WIDE, 'light', '?fixture=rosterfail',
    "setTimeout(function () { var w = document.getElementById('ed-is-emp-warn'); if (w) w.scrollIntoView({ block: 'center' }); }, 1200)", { uncovered: ['#ed-is-emp-warn .tr-qed-warn'] }],
  ['empdocs-letterheads-admin-light-wide', { tool: 'manage', tab: 'callNotesAdmin' }, WIDE, 'light', '',
    // F84 (Cycle 28): the card is folded since 26post R14 — open it, or the editor is never drawn. No scroll: a
    // wide shot is the whole page, and a scrolled one has the sticky tab strip and jump bar painted over the card.
    "cnAdminTab_('config'); setTimeout(function () { if (typeof cnCfgToggle_ === 'function') cnCfgToggle_('letterheads', true); }, 1000);", { wait: 2000 }],
  ['empdocs-copy-letterhead-light-wide', { tool: 'develop', tab: 'myDocs' }, WIDE, 'light', '',
    "edOpenDoc_('d-signed'); setTimeout(function () { var b = document.querySelector('[data-ed-copy=\\\"print\\\"]'); if (b) b.click(); }, 1300);", { wait: 3200 }],
  ['admin-light-wide',        { tool: 'manage',    tab: 'callNotesAdmin' },  WIDE, 'light', ''],
  ['admin-dark-wide',         { tool: 'manage',    tab: 'callNotesAdmin' },  WIDE, 'dark',  ''],
  ['metrics-error-light-wide',    { tool: 'timeClock', tab: 'metricsMyStats' },          WIDE,   'light', '?failrpc=getMyMetrics'],
  ['cn-log-error-light-wide',     { tool: 'callNotes', tab: 'callNotes' },   WIDE,   'light', '?failrpc=getMyCallNotes'],
  ['reference-error-light-mobile', { tool: 'reference', tab: null },         MOBILE, 'light', '?failrpc=getReferenceTree'],
  // Operator feedback 2026-08-06 — the two redesigned status views (combined
  // color-coded lists): fixtures cover all four DR tones + an overdue Spanish
  // pending card, so the tone vocabulary itself is on camera.
  ['spanish-light-wide',   { tool: 'timeClock', tab: 'metricsSpanish' }, WIDE, 'light', ''],
  // Operator 2026-09-10 — a pending card EXPANDED (Expand ⇄ Collapse): the
  // full request body in place of the snippet, the button reading Collapse.
  ['spanish-expanded-light-wide', { tool: 'timeClock', tab: 'metricsSpanish' }, WIDE, 'light', '', "spanishExpand_(document.querySelector('.sp-more[data-thread]'))"],
  ['deptreq-light-wide',   { tool: 'callNotes', tab: 'metricsDeptReq' }, WIDE, 'light', ''],
  // Operator 2026-09-10 (note 6) — a request card EXPANDED: the source note's
  // fields in the detail panel under a subject carrying patient & TRX.
  ['deptreq-expanded-light-wide', { tool: 'callNotes', tab: 'metricsDeptReq' }, WIDE, 'light', '', "drExpand_(document.querySelector('.dr-expand[data-req]'))"],
  // DR-3 (operator 2026-10-27): the department's reply on a Replies-to-check card, drawn as a conversation.
  ['deptreq-reply-light-wide', { tool: 'callNotes', tab: 'metricsDeptReq' }, WIDE, 'light', '', "drReplyToggle_(document.querySelector('#dr-looks .dr-reply-btn'))"],
  ['deptreq-reply-dark-mobile', { tool: 'callNotes', tab: 'metricsDeptReq' }, MOBILE, 'dark', '', "drReplyToggle_(document.querySelector('#dr-looks .dr-reply-btn'))"],
  // 22post A-7 — the manager top row (team-wide cards beside the resolution
  // table) STACKS in the pop-out; and the sort + date controls in dark mode.
  ['deptreq-light-compact', { tool: 'callNotes', tab: 'metricsDeptReq' }, COMPACT, 'light', '?compact=1'],
  // 26post R3: the lists open on the last 30 days; a request sent 45 days ago
  // is hidden, and the line saying so (with Show all loaded) is on camera.
  ['deptreq-range-hidden-light-mobile', { tool: 'callNotes', tab: 'metricsDeptReq' }, MOBILE, 'light', '',
    "(function () { var d = DR_LAST_DATA; if (!d) return; d.mine.push({ requestId: 'r-old', toDept: 'Billing', label: 'Close Order', patientTrx: 'A. Brooks · TRX 40001', createdAt: '', createdMs: Date.now() - 45 * 86400000, byName: 'Avery Blake', status: 'open', elapsedMin: 9000, slaBusiness: true, slaStatus: 'overdue', slaDays: 2 }); drRerender_(); var n = document.querySelector('.dr-range-hidden'); if (n) n.scrollIntoView({ block: 'center' }); })()"],
  ['deptreq-dark-wide',     { tool: 'callNotes', tab: 'metricsDeptReq' }, WIDE, 'dark', ''],
  // Batch D (operator 2026-11-02) — three OPEN requests to Billing for one TRX fold into one card:
  // the newest on top, "2 follow-ups with no response", then the earlier two opened.
  ['deptreq-fold-light-wide', { tool: 'callNotes', tab: 'metricsDeptReq' }, WIDE, 'light', '', "(function(){var m=DR_LAST_DATA.mine;var b=m.filter(function(r){return r.requestId==='r2';})[0];var a=Object.assign({},b,{requestId:'r2b',createdMs:b.createdMs+86400000,createdAt:'next day 11:05',elapsedMin:610});var c=Object.assign({},b,{requestId:'r2c',createdMs:b.createdMs+2*86400000,createdAt:'today 08:20',elapsedMin:95,slaStatus:''});m.push(a,c);drRerender_();})();drFoldToggle_(document.querySelector('.dr-fold-toggle'))"],
  ['deptreq-fold-dark-mobile', { tool: 'callNotes', tab: 'metricsDeptReq' }, MOBILE, 'dark', '', "(function(){var m=DR_LAST_DATA.mine;var b=m.filter(function(r){return r.requestId==='r2';})[0];var a=Object.assign({},b,{requestId:'r2b',createdMs:b.createdMs+86400000,createdAt:'next day 11:05',elapsedMin:610});var c=Object.assign({},b,{requestId:'r2c',createdMs:b.createdMs+2*86400000,createdAt:'today 08:20',elapsedMin:95,slaStatus:''});m.push(a,c);drRerender_();})()"],
  // Cycle 25 E4 (ST1): "Replies to check" leads the tab — at phone width too.
  ['deptreq-looks-light-mobile', { tool: 'callNotes', tab: 'metricsDeptReq' }, MOBILE, 'light', ''],
  // 26post DR (operator 2026-12-09) — several requests selected for one resolve, and the folded explanation opened.
  ['deptreq-bulk-light-wide', { tool: 'callNotes', tab: 'metricsDeptReq' }, WIDE, 'light', '', "drSetView_('open');drSelAll_(true)"],
  ['deptreq-bulk-dark-mobile', { tool: 'callNotes', tab: 'metricsDeptReq' }, MOBILE, 'dark', '', "drSetView_('open');drSelAll_(true)"],
  // 28post Batch 2 — Mark resolved's dialog with its optional comment, and the
  // comment read back at the top of the request's Expand.
  ['deptreq-resolve-light-wide', { tool: 'callNotes', tab: 'metricsDeptReq' }, WIDE, 'light', '', "drSetView_('open');var b=document.querySelector('.sp-task[data-req=r2]:not(.dr-look) .sp-resolve');drResolveClick_(b);document.getElementById('dr-res-note').value='Shipped today, tracking 1Z 999. The driver will call before noon.';"],
  ['deptreq-resolve-dark-mobile', { tool: 'callNotes', tab: 'metricsDeptReq' }, MOBILE, 'dark', '', "drSetView_('open');var b=document.querySelector('.sp-task[data-req=r2]:not(.dr-look) .sp-resolve');drResolveClick_(b);document.getElementById('dr-res-note').value='Shipped today, tracking 1Z 999. The driver will call before noon.';"],
  // 28post Batch 3 — an urgent request: its dialog after a press with no comment;
  // the managers' first view, where it leads; the composer's Urgent box and preview.
  ['deptreq-urgent-need-light-wide', { tool: 'callNotes', tab: 'metricsDeptReq' }, WIDE, 'light', '', "drSetView_('open');drResolveClick_(document.querySelector('.sp-task[data-req=r1]:not(.dr-look) .sp-resolve'));drResolveAskGo_();"],
  ['deptreq-urgent-need-dark-mobile', { tool: 'callNotes', tab: 'metricsDeptReq' }, MOBILE, 'dark', '', "drSetView_('open');drResolveClick_(document.querySelector('.sp-task[data-req=r1]:not(.dr-look) .sp-resolve'));drResolveAskGo_();"],
  ['deptreq-urgent-list-dark-wide', { tool: 'callNotes', tab: 'metricsDeptReq' }, WIDE, 'dark', '', "drSetView_('open')"],
  ['deptreq-urgent-list-light-mobile', { tool: 'callNotes', tab: 'metricsDeptReq' }, MOBILE, 'light', '', "drSetView_('open')"],
  ['composer-urgent-light-wide', { tool: 'callNotes' }, WIDE, 'light', '', "cnOpenEmailComposer_(CN_STATE.rollingNotes[0].noteId);cnComposerUrgentChanged_(true, true);"],
  ['composer-urgent-dark-mobile', { tool: 'callNotes' }, MOBILE, 'dark', '', "cnOpenEmailComposer_(CN_STATE.rollingNotes[0].noteId);cnComposerUrgentChanged_(true, true);"],
  ['composer-urgent-preview-light-wide', { tool: 'callNotes' }, WIDE, 'light', '', "cnOpenEmailComposer_(CN_STATE.rollingNotes[0].noteId);cnComposerUrgentChanged_(true, true);CN_STATE.composer.selections.updateInfo='Close Order';cnComposerRunPreview_();"],
  // 28post Batch 4 — the Escalated tray at the top of a manager's log (a rep's
  // note, their own, an older one, one whose Sheet did not open, one deleted);
  // the flag button on; and a manager with no log of their own.
  ['cn-esc-tray-light-wide', { tool: 'callNotes' }, WIDE, 'light', '?esc=1', "document.getElementById('cn-esc-tray').scrollIntoView()"],
  ['cn-esc-tray-dark-wide', { tool: 'callNotes' }, WIDE, 'dark', '?esc=1', "document.getElementById('cn-esc-tray').scrollIntoView()"],
  ['cn-esc-tray-light-mobile', { tool: 'callNotes' }, MOBILE, 'light', '?esc=1', "document.getElementById('cn-esc-tray').scrollIntoView()"],
  ['cn-esc-tray-dark-mobile', { tool: 'callNotes' }, MOBILE, 'dark', '?esc=1', "document.getElementById('cn-esc-tray').scrollIntoView()"],
  ['cn-esc-flag-light-wide', { tool: 'callNotes' }, WIDE, 'light', '', "document.querySelector('.flag-btn.escalation').click()"],
  ['cn-esc-flag-dark-mobile', { tool: 'callNotes' }, MOBILE, 'dark', '', "document.querySelector('.flag-btn.escalation').click();document.querySelector('.flag-btn.escalation').scrollIntoView({block:'center'})"],
  ['cn-esc-tray-light-compact', { tool: 'callNotes', tab: 'callNotes' }, COMPACT, 'light', '?compact=1&esc=1', "document.querySelector('.flag-btn.escalation').click();document.getElementById('cn-esc-tray').scrollIntoView()"],
  // FO-28-79 — the count on Call Notes in the nav, and the line in the manager's Needs you.
  ['cn-esc-needs-light-wide', { tool: 'timeClock' }, WIDE, 'light', '?esc=1', "cnEscBadgePoll_()"],
  ['cn-esc-needs-dark-mobile', { tool: 'timeClock' }, MOBILE, 'dark', '?esc=1', "cnEscBadgePoll_()"],
  ['cn-esc-unenrolled-light-wide', { tool: 'callNotes' }, WIDE, 'light', '?esc=1', "CN_STATE.enrolled=false;cnRenderNotesView(document.getElementById('view-area'))"],
  ['deptreq-said-light-wide', { tool: 'callNotes', tab: 'metricsDeptReq' }, WIDE, 'light', '', "drSetView_('mine');drResolveClick_(document.querySelector('.sp-task[data-req=r2] .sp-resolve'));document.getElementById('dr-res-note').value='Shipped today, tracking 1Z 999.\\nThe driver will call before noon.';drResolveAskGo_();setTimeout(function(){drExpand_(document.querySelector('.dr-expand[data-req=r2]'));},300);"],
  ['deptreq-how-light-tablet', { tool: 'callNotes', tab: 'metricsDeptReq' }, TABLET, 'light', '', "drToggleHow_(document.querySelector('.dr-how-toggle'))"],
  // DR1 (operator 2026-11-09): the manager's Audit list — the range, the filters, Copy table / Download CSV and the
  // Checked in CRM boxes (one checked, one row sent before thread tracking); wide, phone (the table's labelled
  // stacked cells) and the pop-out, and one with a type filter applied.
  // 28post Batch A — closed with no confirmation (opened), and the managers' clean-up with its count.
  ['deptreq-closed-light-wide', { tool: 'callNotes', tab: 'metricsDeptReq' }, WIDE, 'light', '', "document.querySelector('[aria-controls=dr-closed-list]').click()"],
  ['deptreq-closed-dark-mobile', { tool: 'callNotes', tab: 'metricsDeptReq' }, MOBILE, 'dark', '', "document.querySelector('[aria-controls=dr-closed-list]').click()"],
  ['deptreq-closeold-light-wide', { tool: 'callNotes', tab: 'metricsDeptReq' }, WIDE, 'light', '', "document.querySelector('[aria-controls=dr-closeold-body]').click();document.getElementById('dr-closeold-check').click()"],
  ['deptreq-closeold-dark-mobile', { tool: 'callNotes', tab: 'metricsDeptReq' }, MOBILE, 'dark', '', "document.querySelector('[aria-controls=dr-closeold-body]').click();document.getElementById('dr-closeold-check').click()"],
  ['deptreq-audit-light-wide', { tool: 'callNotes', tab: 'metricsDeptReq' }, WIDE, 'light', '', "drSetAuditMode_(true)"],
  ['deptreq-audit-dark-mobile', { tool: 'callNotes', tab: 'metricsDeptReq' }, MOBILE, 'dark', '', "drSetAuditMode_(true)"],
  ['deptreq-audit-light-compact', { tool: 'callNotes', tab: 'metricsDeptReq' }, COMPACT, 'light', '?compact=1', "drSetAuditMode_(true)"],
  ['deptreq-audit-filtered-dark-wide', { tool: 'callNotes', tab: 'metricsDeptReq' }, WIDE, 'dark', '', "drSetAuditMode_(true);drAuditSetFilter_('type','Close Order');drAuditSetFilter_('crm','unchecked')"],
  // 22post A-2a — the Scratchpad with the standard modal buttons.
  ['cn-scratchpad-dark-wide', { tool: 'callNotes', tab: 'callNotes' }, WIDE, 'dark', '', "cnOpenScratchpadModal_()"],
  // 22post B-2b — the floating panel in the pop-out: clamped inside the narrow
  // window, the form still visible around it (no backdrop).
  ['cn-scratchpad-light-compact', { tool: 'callNotes', tab: 'callNotes' }, COMPACT, 'light', '?compact=1', "cnOpenScratchpadModal_()"],
  // F62 (cycle 26): the pad's own dialogs paint ABOVE it — in the pop-out the pad covers most of the window.
  ['cn-scratchpad-newpage-light-compact', { tool: 'callNotes', tab: 'callNotes' }, COMPACT, 'light', '?compact=1', "cnOpenScratchpadModal_(); setTimeout(function () { cnScratchPageAdd_(); }, 400)"],
  ['cn-scratchpad-delete-dark-compact', { tool: 'callNotes', tab: 'callNotes' }, COMPACT, 'dark', '?compact=1', "cnOpenScratchpadModal_(); setTimeout(function () { cnScratchPageDelete_(); }, 400)"],
  // FT1 (cycle 26 follow-ons): unsaved text with no page to go to — the held
  // row, in the pop-out with a full pad and wide with room.
  ['cn-scratchpad-held-light-compact', { tool: 'callNotes', tab: 'callNotes' }, COMPACT, 'light', '?compact=1', "cnOpenScratchpadModal_(); setTimeout(function () { var pg = []; for (var i = 0; i < 10; i++) pg.push({ id: i ? 'p' + i : 'main', name: i ? 'Page ' + (i + 1) : 'Notes' }); CN_SCRATCH.pages = pg; CN_SCRATCH.pending['held~demo1'] = 'Callback for the Ortiz order — ask for <b>Dana</b> at ext 4410 before 3, and confirm the delivery window'; cnScratchRenderPages_(); }, 500)"],
  ['cn-scratchpad-held-dark-wide', { tool: 'callNotes', tab: 'callNotes' }, WIDE, 'dark', '', "cnOpenScratchpadModal_(); setTimeout(function () { CN_SCRATCH.pending['held~demo1'] = 'Callback for the Ortiz order — ask for <b>Dana</b> at ext 4410 before 3'; cnScratchRenderPages_(); }, 500)"],
  // Operator 2026-08-17 (full-width round): the new .sp-top head+chart grid
  // stacks <1024px — shoot the stacked form so the breakpoint is on camera.
  ['spanish-light-mobile', { tool: 'timeClock', tab: 'metricsSpanish' }, MOBILE, 'light', ''],
  // SP1 (operator 2026-11-09): the resolve dialog — how it ended and a note — for one request and for three selected.
  ['spanish-resolve-dialog-light-wide', { tool: 'timeClock', tab: 'metricsSpanish' }, WIDE, 'light', '', "spanishResolve_(document.querySelector('.sp-resolve[data-thread]'));setTimeout(function(){var r=document.querySelector('input[name=sp-res-outcome]');if(r){r.click();}var n=document.getElementById('sp-res-note');if(n)n.value='Called back, left the pick-up time with the daughter.';},50)"],
  ['spanish-resolve-dialog-dark-mobile', { tool: 'timeClock', tab: 'metricsSpanish' }, MOBILE, 'dark', '', "spanishResolveAsk_(3)"],
  // Batch C (operator 2026-11-02) — past SPANISH_GROUP_MIN the list folds into
  // collapsible groups: by received day, and by sending department with two
  // requests selected (the bar's count and Resolve selected on camera).
  ['spanish-grouped-light-wide', { tool: 'timeClock', tab: 'metricsSpanish' }, WIDE, 'light', '', "(function(){var b=SPANISH_STATE.pendingRes.pending.slice();var d=['Billing','Intake','Billing','','Resupply','Intake'];var out=[];for(var i=0;i<18;i++){var x=Object.assign({},b[i%b.length]);x.threadId='g'+i;x.receivedMs=Date.now()-Math.floor(i/5)*86400000-i*600000;x.ageHours=Math.round((Date.now()-x.receivedMs)/3600000);x.senderDept=d[i%d.length];x.escalated=x.ageHours>=168;out.push(x);}out.sort(function(a,c){return c.ageHours-a.ageHours});SPANISH_STATE.pendingRes.pending=out;spanishRenderList_();})();spAssignPoll_()"],
  ['spanish-grouped-dept-dark-mobile', { tool: 'timeClock', tab: 'metricsSpanish' }, MOBILE, 'dark', '', "(function(){var b=SPANISH_STATE.pendingRes.pending.slice();var d=['Billing','Intake','Billing','','Resupply','Intake'];var out=[];for(var i=0;i<18;i++){var x=Object.assign({},b[i%b.length]);x.threadId='g'+i;x.receivedMs=Date.now()-Math.floor(i/5)*86400000-i*600000;x.ageHours=Math.round((Date.now()-x.receivedMs)/3600000);x.senderDept=d[i%d.length];x.escalated=x.ageHours>=168;out.push(x);}out.sort(function(a,c){return c.ageHours-a.ageHours});SPANISH_STATE.pendingRes.pending=out;spanishRenderList_();})();spanishSetGroupBy_('dept');document.querySelectorAll('input.sp-sel')[0].click();document.querySelectorAll('input.sp-sel')[1].click()"],
  // Operator 2026-08-18 (width round): Punctuality had never been shot — the
  // inner 780/820px caps survived two width passes because of it.
  ['punctuality-light-wide', { tool: 'manage', tab: 'punctuality' }, WIDE, 'light', ''],
  // Design handoff PR 3 (Manage): Punctuality dark parity + mobile + the
  // EXPANDED row (the detailRow is the whole point of the redesign), and
  // Coverage — which had never been shot at all — in light/dark/mobile.
  ['punctuality-dark-wide',   { tool: 'manage', tab: 'punctuality' }, WIDE, 'dark', ''],
  ['punctuality-light-mobile', { tool: 'manage', tab: 'punctuality' }, MOBILE, 'light', ''],
  ['punctuality-expanded-light-wide', { tool: 'manage', tab: 'punctuality' }, WIDE, 'light', '', "(function(){var b=document.querySelector('.pt-wrap .m-qtoggle'); if (b) b.click();})()"],
  ['coverage-light-wide',  { tool: 'manage', tab: 'coverage' }, WIDE, 'light', ''],
  ['coverage-dark-wide',   { tool: 'manage', tab: 'coverage' }, WIDE, 'dark', ''],
  ['coverage-light-mobile', { tool: 'manage', tab: 'coverage' }, MOBILE, 'light', ''],
  // QA module Phase 1 (2026-08-27): the queue list — status tones, assignee
  // pills, filter chips. The detail/player needs chunked audio and stays an
  // uncovered scenario (noted in the Visual Audit Stage).
  ['qa-queue-light-wide', { tool: 'qa', tab: 'qaQueue' }, WIDE, 'light', ''],
  ['qa-queue-light-mobile', { tool: 'qa', tab: 'qaQueue' }, MOBILE, 'light', ''],
  // PR 5 (design handoff): dark parity for the coverage-first queue, the
  // genuinely-empty store (`?fixture=empty` — coverage + recordings empty
  // states), and the two-pane detail at a phone width.
  ['qa-queue-dark-wide', { tool: 'qa', tab: 'qaQueue' }, WIDE, 'dark', ''],
  // FO-28-45 (Cycle 28 Batch 17): the folded queue's "Sort by" select and direction button in dark mode.
  ['qa-queue-dark-mobile', { tool: 'qa', tab: 'qaQueue' }, MOBILE, 'dark', ''],
  ['qa-queue-empty-light-wide', { tool: 'qa', tab: 'qaQueue' }, WIDE, 'light', '?fixture=empty'],
  ['qa-detail-light-mobile', { tool: 'qa', tab: 'qaQueue' }, MOBILE, 'light', '', "qaOpenDetail_('qaFileBbbbbbbb2')"],
  // QA Phase 2 — the per-agent stats table (mtRenderTable_ with dynamic
  // criterion columns; em dashes for null averages, the '(unassigned)' row).
  ['qa-stats-light-wide', { tool: 'qa', tab: 'qaStats' }, WIDE, 'light', ''],
  // FO-28-31: a list longer than Stats counts — the line that says which recordings the figures are of.
  ['qa-stats-older-light-mobile', { tool: 'qa', tab: 'qaStats' }, MOBILE, 'light', '',
    "qaRenderStats_({ agents: [{ agent: 'Maria Garcia', recordings: 1200, reviewed: 1100, scorecards: 1150, avgScore: 4.3, perCriterion: { greeting: 4.7 } }], criteria: [{ key: 'greeting', label: 'Greeting & opening' }], calibration: [], totalRecordings: 2000, totalScorecards: 1150, older: { rows: 1240, since: '2026-03-02' } }); window.scrollTo(0, 99999)"],
  // FO-26-18: audio stored in the mailbox but not under its label.
  ['qa-upload-unlabelled-dark-mobile', { tool: 'qa', tab: 'qaQueue' }, MOBILE, 'dark', '',
    "QA_UPLOAD.items = [{ name: 'a call.mp3', size: 9, status: 'done', unlabelled: 'Label limit reached' }, { name: 'b call.mp3', size: 9, status: 'done', unlabelled: 'Label limit reached' }]; qaUploadPaint_(); document.querySelector('.qa-up-row').scrollIntoView({ block: 'center', behavior: 'instant' })"],
  // QA Log (operator 2026-09-04): the reviewer's ledger — day groups, a
  // manual (recording-less) entry, Yes/No + dropdown chips, an unindexed
  // recording; the empty twin and the cold failure per the C7 rule.
  ['qa-log-light-wide', { tool: 'qa', tab: 'qaLog' }, WIDE, 'light', ''],
  ['qa-log-light-mobile', { tool: 'qa', tab: 'qaLog' }, MOBILE, 'light', ''],
  // Cycle 28 FO-28-29 (Batch 16): the Log draws Yes AND No check chips — the only
  // dark scenario that measures the "no" chip (F90 fixed the "yes" one).
  ['qa-log-dark-mobile', { tool: 'qa', tab: 'qaLog' }, MOBILE, 'dark', ''],
  ['qa-log-empty-light-wide', { tool: 'qa', tab: 'qaLog' }, WIDE, 'light', '?fixture=empty'],
  ['qa-log-error-light-wide', { tool: 'qa', tab: 'qaLog' }, WIDE, 'light', '?failrpc=getQaLog'],
  ['qa-log-new-light-wide', { tool: 'qa', tab: 'qaLog' }, WIDE, 'light', '', "qaLogNew_()"],
  // QA Phase 3 — the agent-facing read-only My Reviews tab (canSeeQa-gated
  // since the 2026-08-28 operator decision; the persona here is a QA member).
  // The post hook presses Play on the first card, so the follow-on's
  // per-card player + waveform (real decode of the mock's WAV) are on camera.
  ['qa-myreviews-light-wide', { tool: 'qa', tab: 'qaMyReviews' }, WIDE, 'light', '', "qaMyRevPlay_('qaFileCccccccc3')"],
  // X3 — the day a recording's audio goes: the queue's pill in the last week
  // and "goes tonight"; the open review's line; the agent's line beside Play.
  ['qa-queue-audioends-light-wide', { tool: 'qa', tab: 'qaQueue' }, WIDE, 'light', '', "setTimeout(function () { var e = document.querySelector('.qa-gone-pill.soon'); if (e) e.scrollIntoView({ block: 'center', behavior: 'instant' }); }, 700)", { wait: 1500, uncovered: ['.qa-gone-pill.soon'] }],
  ['qa-queue-audioends-dark-mobile', { tool: 'qa', tab: 'qaQueue' }, MOBILE, 'dark', '', "setTimeout(function () { var e = document.querySelector('.qa-gone-pill.soon'); if (e) e.scrollIntoView({ block: 'center', behavior: 'instant' }); }, 700)", { wait: 1500, uncovered: ['.qa-gone-pill.soon'] }],
  ['qa-detail-audioends-light-wide', { tool: 'qa', tab: 'qaQueue' }, WIDE, 'light', '', "qaOpenDetail_('upl-00000000000000000000000000000002')"],
  ['qa-detail-audioends-dark-mobile', { tool: 'qa', tab: 'qaQueue' }, MOBILE, 'dark', '', "qaOpenDetail_('upl-00000000000000000000000000000002')"],
  ['qa-myreviews-audioends-light-mobile', { tool: 'qa', tab: 'qaMyReviews' }, MOBILE, 'light', '', "qaMyRevPlay_('upl-00000000000000000000000000000005'); setTimeout(function () { var e = document.querySelector('.qa-audio-ends'); if (e) window.scrollTo(0, window.scrollY + e.getBoundingClientRect().top - window.innerHeight / 2); }, 600)", { wait: 1200 }],
  // X4 — removed audio put back: the open review's button beside its note, the
  // same while it goes up, and the drop list's offer (one row, or all of them).
  ['qa-detail-restore-light-wide', { tool: 'qa', tab: 'qaQueue' }, WIDE, 'light', '', "qaOpenDetail_('upl-00000000000000000000000000000004')", { uncovered: ['#qa-restore-btn'] }],
  ['qa-detail-restore-dark-mobile', { tool: 'qa', tab: 'qaQueue' }, MOBILE, 'dark', '', "qaOpenDetail_('upl-00000000000000000000000000000004'); QA_UPLOAD.items = [{ name: 'x', size: 9, restore: QA_STATE.det.fileId, status: 'send', done: 1, parts: 3 }]; qaUploadPaint_()"],
  // X5 — damaged audio: the same button under the player's error.
  ['qa-detail-damaged-light-wide', { tool: 'qa', tab: 'qaQueue' }, WIDE, 'light', '?fixture=audiobad', "qaOpenDetail_('upl-00000000000000000000000000000002')", { uncovered: ['#qa-restore-btn'] }],
  ['qa-detail-damaged-dark-mobile', { tool: 'qa', tab: 'qaQueue' }, MOBILE, 'dark', '?fixture=audiobad', "qaOpenDetail_('upl-00000000000000000000000000000002'); setTimeout(function () { var e = document.getElementById('qa-restore-btn'); if (e) e.scrollIntoView({ block: 'center', behavior: 'instant' }); }, 700)", { wait: 1500, uncovered: ['#qa-restore-btn'] }],
  ['qa-upload-restore-light-wide', { tool: 'qa', tab: 'qaQueue' }, WIDE, 'light', '', "QA_UPLOAD.items = [{ name: 'ipbx.example.callrecording.users.412.1795638228234-1793168132600-+15550100123-x412u1_E-999', size: 9, status: 'dup', goneId: 'a' }, { name: 'ipbx.example.callrecording.users.359.1795638228234-1793168132600-+15550100123-x359u1_E-999', size: 9, status: 'dup', goneId: 'b' }, { name: 'a call.mp3', size: 9, status: 'dup' }, { name: 'back.mp3', size: 9, status: 'back', msg: 'the recording is New again' }, { name: 'failed.mp3', size: 9, status: 'fail', msg: 'Piece 2 of 3 did not arrive — drop the file again to finish it.' }]; qaUploadPaint_()", { uncovered: ['.qa-up-row .qa-btn'] }],
  ['qa-upload-restore-dark-mobile', { tool: 'qa', tab: 'qaQueue' }, MOBILE, 'dark', '', "QA_UPLOAD.items = [{ name: 'ipbx.example.callrecording.users.412.1795638228234-1793168132600-+15550100123-x412u1_E-999', size: 9, status: 'dup', goneId: 'a' }, { name: 'ipbx.example.callrecording.users.359.1795638228234-1793168132600-+15550100123-x359u1_E-999', size: 9, status: 'dup', goneId: 'b' }, { name: 'a call.mp3', size: 9, status: 'dup' }, { name: 'back.mp3', size: 9, status: 'back', msg: 'the recording is New again' }, { name: 'failed.mp3', size: 9, status: 'fail', msg: 'Piece 2 of 3 did not arrive — drop the file again to finish it.' }]; qaUploadPaint_(); setTimeout(function () { var e = document.querySelector('.qa-up-row .qa-btn'); if (e) e.scrollIntoView({ block: 'center', behavior: 'instant' }); }, 700)", { wait: 1500, uncovered: ['.qa-up-row .qa-btn'] }],
  // The recording DETAIL (follow-on 2026-08-28 — the standing matrix gap):
  // player assembled from the mock's real 1s WAV chunk, waveform, scorecard
  // form + list, comment timeline. Opened via the post hook (the sched-modal
  // precedent).
  ['qa-detail-light-wide', { tool: 'qa', tab: 'qaQueue' }, WIDE, 'light', '', "qaOpenDetail_('qaFileBbbbbbbb2')"],
  // Cycle 28 F46 + F48: a recording the capped list does not hold opens through
  // the get-one read — here one a manager deleted after its review was shared
  // (no status actions, the agent read-only, Unshare the one thing offered);
  // and F47: the queue whose tail read left rows of the period out.
  ['qa-detail-deleted-light-wide', { tool: 'qa', tab: 'qaQueue' }, WIDE, 'light', '', "qaOpenDetail_('qaFileOlderDel9')"],
  ['qa-detail-deleted-dark-mobile', { tool: 'qa', tab: 'qaQueue' }, MOBILE, 'dark', '', "qaOpenDetail_('qaFileOlderDel9')"],
  ['qa-queue-cut-light-wide', { tool: 'qa', tab: 'qaQueue' }, WIDE, 'light', '',
    "QA_STATE.queue.tailCut = { rows: 640, scanned: 2000, inPeriod: 9, doneInPeriod: 4 }; QA_STATE.queue.total = 1850; qaRenderQueue_();"],
  // F8 (cycle 18): Time / PTO is the most recently RESTRUCTURED rep-facing page
  // (consolidated to one page 2026-08-18 — quick-actions card + stacked rail)
  // and was shot only at 1440px, so the stacking of that new rail was never on
  // camera. Every other rep-facing tool has a mobile scenario; this closes the
  // gap the Visual Audit Stage's own claim already implied.
  ['timeoff-light-mobile', { tool: 'timeClock', tab: 'timeoff' }, MOBILE, 'light', ''],
  // Operator 2026-08-18 (fluid pop-out type, then the same day's narrow
  // round): the CN pop-out shrunk BELOW its 480px launch width. At 360px this
  // now shows the ≤400px STACKED framing — one-column trio, labels above
  // values, one-column save quadrant, note cards without the timestamp
  // column — with the clamp() type near its floor. Between 401 and 480px the
  // compact grids still hold (2-up trio, 84px labels) and only the type
  // scales; this scenario is the stacked side of that boundary, on camera.
  ['cn-log-light-compact-sm', { tool: 'callNotes', tab: 'callNotes' }, COMPACT_SM, 'light', '?compact=1'],
  // Pilot round 2 (2026-08-24): the scheduled-call reminders modal — the
  // matrix's first modal-state scenario (via the `post` hook). The fixture
  // carries one upcoming + one 2h-overdue item, so the overdue tone and the
  // Done/Cancel controls are on camera; the create form's label-for naming is
  // what a11y-names.mjs cannot reach (it walks tab landings too).
  ['cn-sched-modal-light-wide', { tool: 'callNotes', tab: 'callNotes' }, WIDE, 'light', '', 'cnOpenSchedModal_()'],
  // Round-3 follow-through: dark parity + the compact pop-out form of the same
  // modal (a theme or compact defect there was unshootable while the modal had
  // one scenario — the reference/training dark-parity lesson, batch ⑦).
  ['cn-sched-modal-dark-wide',     { tool: 'callNotes', tab: 'callNotes' }, WIDE,    'dark',  '', 'cnOpenSchedModal_()'],
  ['cn-sched-modal-light-compact', { tool: 'callNotes', tab: 'callNotes' }, COMPACT, 'light', '?compact=1', 'cnOpenSchedModal_()'],
  // Round-3 follow-ons: the OPEN Reference reader — comments thread (edit/
  // delete cluster, add form) + the feedback bar were unshootable while the
  // matrix only walked the Reference landing.
  ['reference-reader-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '', "kbOpenItem_('kb-1')"],
  // Batch M1 — a procedures-manual article as the export writes it (the real
  // 0.10 since manual fixes E: label-toned callouts, a table inside a callout,
  // the diagram and the icon tables), and the admin Manual dialog after a Check.
  ['reference-manual-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '', "kbOpenItem_('man-0-10')"],
  // Batch M2 — the part page scrolled to its second section (the "Updated"
  // badge, the per-section feedback bar), and a cross-reference preview card.
  ['reference-manual-part-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '', "kbOpenItem_('man-0-11')"],
  // Batch M2 — the call router in the Ctrl+K drawer, filtered; and a typed
  // section number in Reference search (the jump row).
  ['reference-manual-router-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '',
    "kbOpenRouterFromTab_(); setTimeout(function(){ var i=document.getElementById('kbd-rt-q'); if(i){ i.value='waiting'; i.dispatchEvent(new Event('input')); } }, 500)"],
  ['reference-manual-router-dark-wide', { tool: 'reference', tab: null }, WIDE, 'dark', '', 'kbOpenRouterFromTab_()'],
  ['reference-manual-jump-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '',
    "var s=document.getElementById('kb-search'); if(s){ s.value='0.10.2'; kbDoSearch_('0.10.2'); }"],
  ['reference-manual-xref-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '',
    "kbOpenItem_('man-0-11'); setTimeout(function(){ var a=document.querySelector('#kb-man-sec-man-0-11 a.kb-xref[data-kb-id=\"man-0-10\"]'); if(a) kbXrefShow_(a); }, 400)"],
  ['reference-manual-dark-wide',  { tool: 'reference', tab: null }, WIDE, 'dark',  '',
    "kbOpenItem_('man-0-11'); setTimeout(function(){ var h=document.getElementById('kb-h-0-11-1-notating-a-call'); if(h) h.scrollIntoView(); }, 300)"],   // the 0.11 feature fixture: nested list, Critical, snippet
  // Batch M3 — the manual's diagrams (the generated partial, themed through
  // the --dg-* token map) in both themes and at phone width (it must scroll
  // inside itself), and its images (a figure, an equipment photo, the icons,
  // and one key the import has not carried: the "not imported" chip).
  ['reference-manual-diagram-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '',
    "kbOpenItem_('man-0-10'); setTimeout(function(){ var f=document.querySelector('figure.kb-diagram'); if(f) f.scrollIntoView(); }, 300)"],
  ['reference-manual-diagram-dark-wide', { tool: 'reference', tab: null }, WIDE, 'dark', '',
    "kbOpenItem_('man-0-10'); setTimeout(function(){ var f=document.querySelector('figure.kb-diagram'); if(f) f.scrollIntoView(); }, 300)"],
  ['reference-manual-diagram-light-mobile', { tool: 'reference', tab: null }, MOBILE, 'light', '',
    "kbOpenItem_('man-0-10'); setTimeout(function(){ var f=document.querySelector('figure.kb-diagram'); if(f) f.scrollIntoView(); }, 300)"],
  ['reference-manual-diagram-full-dark-wide', { tool: 'reference', tab: null }, WIDE, 'dark', '',
    "kbOpenItem_('man-0-10'); setTimeout(function(){ var b=document.querySelector('figure.kb-diagram .kb-diagram-full'); if(b) kbDiagramOpen_(b); }, 400)"],
  // Operator 2026-10-23 — a named button's screenshot beside the text (0.10's
  // Messages), and a 5.2 slide open as its slideshow at full size.
  ['reference-manual-peek-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '',
    "kbOpenItem_('man-0-10'); setTimeout(function(){ var p=document.querySelector('.kb-peek[data-peek=\"fig-nav-messages-button\"]'); if(p){ p.scrollIntoView({ block: 'center' }); setTimeout(function(){ kbPeekShow_(p); }, 300); } }, 600)"],
  ['reference-manual-viewer-dark-wide', { tool: 'reference', tab: null }, WIDE, 'dark', '',
    "kbOpenItem_('man-5-2'); setTimeout(function(){ var i=document.querySelector('.kb-gallery .kb-gal-slide img'); if(i) kbImageOpen_(i); }, 700)"],
  ['reference-manual-images-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '',
    "kbOpenItem_('man-0-11'); setTimeout(function(){ var h=document.getElementById('kb-h-0-11-3-what-to-include-in-the-body'); if(h) h.scrollIntoView(); }, 600)"],
  ['reference-manual-images-dark-wide', { tool: 'reference', tab: null }, WIDE, 'dark', '',
    "kbOpenItem_('man-0-10'); setTimeout(function(){ var h=document.getElementById('kb-h-0-10-1-trx-type'); if(h) h.scrollIntoView(); }, 600)"],
  // Batch M4 — the manual's recent changes on the Reference landing and in the
  // What's new panel; a HCPCS code clicked (the drawer's lookups, the code in
  // the item box); and a cross-reference previewed from the KEYBOARD.
  ['reference-landing-manual-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '?whatsnew=manual', ''],
  ['reference-landing-manual-dark-mobile', { tool: 'reference', tab: null }, MOBILE, 'dark', '?whatsnew=manual',
    "setTimeout(function(){ var l=document.querySelector('#kb-main .mr-list'); if(l) l.scrollIntoView(); }, 400)"],
  ['whatsnew-manual-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '?whatsnew=manual', 'whatsNewOpen_()'],
  // 26post N: Settings → Email notifications — a manager who is also a Spanish
  // member sees every group, the always-emailed list and the brief's note.
  ['notify-prefs-light-wide', { tool: 'timeClock', tab: 'clock' }, WIDE, 'light', '', 'notifyPrefsOpen_()', { wait: 900 }],
  ['notify-prefs-dark-mobile', { tool: 'timeClock', tab: 'clock' }, MOBILE, 'dark', '', 'notifyPrefsOpen_()', { wait: 900 }],
  // 26post G: the New day card over the Dashboard (the mock state is clocked in).
  ['newday-light-wide', { tool: 'timeClock', tab: 'clock' }, WIDE, 'light', '', "NEWDAY.lastUseDay='2026-12-09'; NEWDAY.lastUseMs=Date.now()-14*3600000; newDayCheck_();", { wait: 900 }],
  ['newday-dark-mobile', { tool: 'timeClock', tab: 'clock' }, MOBILE, 'dark', '', "NEWDAY.lastUseDay='2026-12-09'; NEWDAY.lastUseMs=Date.now()-14*3600000; newDayCheck_();", { wait: 900 }],
  // FO-26-112: the external composer's price picker with an item's picture.
  ['cn-ext-oop-picture-light-wide', { tool: 'callNotes', tab: 'callNotes' }, WIDE, 'light', '', "cnOpenExternalEmailModal_(null); setTimeout(function(){ var q=document.getElementById('cnX-oop-q'); if (q) { q.value='scout'; cnExtOopSearch_(); setTimeout(function(){ var r=document.getElementById('cnX-oop-results'); if (r) r.scrollIntoView(); }, 400); } }, 500);", { wait: 1800 }],
  ['reference-manual-hcpcs-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '',
    "kbOpenItem_('man-0-11'); setTimeout(function(){ var a=document.querySelector('#kb-man-sec-man-0-11 a.kb-hcpcs[data-hcpcs=\"E0601\"]'); if(a) a.click(); }, 600)"],
  ['reference-manual-xref-focus-dark-wide', { tool: 'reference', tab: null }, WIDE, 'dark', '',
    "kbOpenItem_('man-0-11'); setTimeout(function(){ var a=document.querySelector('#kb-man-sec-man-0-11 a.kb-xref[data-kb-id=\"man-0-10\"]'); if(a) a.focus(); }, 500)"],
  // Batch M5a — a preview focused on the part of its target the link is about
  // (the fax row → 0.10's navigation callout), the click that jumped to another
  // chapter (10.4, landed on the deductible answer, with the "Back to 0.11" chip —
  // wide and at phone width, where the chip's title must ellipsize), and the
  // drawer's trail after a cross-reference ("Back to 0.11" above the reader).
  ['reference-manual-xref-part-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '',
    "kbOpenItem_('man-0-11'); setTimeout(function(){ var a=document.querySelector('#kb-man-sec-man-0-11 a.kb-xref[data-kb-id=\"man-0-10\"][data-kb-anchor=\"\"]'); if(a){ a.scrollIntoView({block:'center'}); kbXrefShow_(a); } }, 500)"],
  ['reference-manual-backchip-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '',
    "kbOpenItem_('man-0-11'); setTimeout(function(){ var a=document.querySelector('#kb-man-sec-man-0-11 a.kb-xref[data-kb-id=\"man-10-4\"]'); if(a) a.click(); }, 500)"],
  ['reference-manual-backchip-dark-mobile', { tool: 'reference', tab: null }, MOBILE, 'dark', '',
    "kbOpenItem_('man-0-11'); setTimeout(function(){ var a=document.querySelector('#kb-man-sec-man-0-11 a.kb-xref[data-kb-id=\"man-10-4\"]'); if(a) a.click(); setTimeout(function(){ var m=document.getElementById('kb-main'); if(m) m.scrollIntoView(); window.scrollTo(0,0); }, 600); }, 500)"],
  ['reference-drawer-backto-dark-wide', { tool: 'reference', tab: null }, WIDE, 'dark', '',
    "kbDrawerOpen_(); kbDrawerOpenItem_('man-0-11'); setTimeout(function(){ var a=document.querySelector('#kbd-body a.kb-xref[data-kb-id=\"man-0-10\"][data-kb-anchor=\"\"]'); if(a) a.click(); }, 600)"],
  // Batch M5b — Reference search: a call-router hit ("The caller said …", the
  // phone mark) above a section, the matched terms marked (a stem, a phrase),
  // in the tab and in the drawer.
  ['reference-search-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '',
    "var s=document.getElementById('kb-search'); if(s){ s.value='waiting on doctor'; kbDoSearch_('waiting on doctor'); }"],
  ['reference-search-drawer-dark-wide', { tool: 'reference', tab: null }, WIDE, 'dark', '',
    "kbDrawerOpen_(); setTimeout(function(){ var q=document.getElementById('kbd-q'); if(q){ q.value='waiting on doctor'; kbDrawerSearch_('waiting on doctor'); } }, 300)"],
  ['reference-manual-import-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '',
    "kbOpenManualImport_(); kbManualSetFile_({ name: 'manual.json', size: 1577555, text: 'x'.repeat(1577555) }); kbManualRun_(true)"],
  // Operator testing 2026-10-08 — the reader's polish on two REAL sections (3.8's
  // thumbnail table and policy callout; 5.2's tables and numbered list): the
  // number chips, the chapter-coloured rule and sub-section numbers, and both
  // table kinds, in light, dark and at phone width; and an import that finished
  // (the toast, the result, the rebuilt publish block).
  ['reference-manual-polish-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '', "kbOpenItem_('man-3-8')"],
  ['reference-manual-polish-dark-wide', { tool: 'reference', tab: null }, WIDE, 'dark', '', "kbOpenItem_('man-3-8')"],
  ['reference-manual-polish-light-mobile', { tool: 'reference', tab: null }, MOBILE, 'light', '', "kbOpenItem_('man-3-8')"],
  ['reference-manual-polish-pak-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '', "kbOpenItem_('man-5-2')"],
  ['reference-manual-power-diagram-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '',
    "kbOpenItem_('man-5-1'); setTimeout(function(){ var f=document.querySelector('figure.kb-diagram'); if(f) f.scrollIntoView(); }, 400)"],
  ['reference-manual-power-diagram-dark-wide', { tool: 'reference', tab: null }, WIDE, 'dark', '',
    "kbOpenItem_('man-5-1'); setTimeout(function(){ var f=document.querySelector('figure.kb-diagram'); if(f) f.scrollIntoView(); }, 400)"],
  ['reference-manual-imported-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '',
    "kbOpenManualImport_(); kbManualSetFile_({ name: 'manual.json', size: 1577555, text: 'x'.repeat(1577555) }); kbManualRun_(false)"],
  // Cycle 25 E3 — the handbook loop: the feedback export's answer in the
  // Handbook dialog (a cut window, warn tone), and the Issue field's handbook
  // strip on the Log at phone width and in dark mode.
  ['reference-manual-feedback-export-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '',
    "kbOpenManualImport_(); kbManualExportFeedback_()"],
  ['reference-review-due-light-mobile', { tool: 'reference', tab: null }, MOBILE, 'light', '',
    "setTimeout(function(){ var r=document.querySelector('.kb-land-rd'); if(r) r.scrollIntoView(); }, 600)"],
  ['cn-log-handbook-strip-light-mobile', { tool: 'callNotes', tab: 'callNotes' }, MOBILE, 'light', '',
    "cnSetFieldValue_('cn-fld-issue', 'Patient waiting on the doctor to sign the order'); kbHbStripRefresh_()"],
  ['cn-log-handbook-strip-dark-wide', { tool: 'callNotes', tab: 'callNotes' }, WIDE, 'dark', '',
    "cnSetFieldValue_('cn-fld-issue', 'Patient waiting on the doctor to sign the order'); kbHbStripRefresh_()"],
  // 26post R3: the strip is a toggle in the Issue label; opened, its list lies
  // over the form (a phone, where the label sits above the field, and wide).
  ['cn-log-handbook-open-light-mobile', { tool: 'callNotes', tab: 'callNotes' }, MOBILE, 'light', '',
    "cnSetFieldValue_('cn-fld-issue', 'Patient waiting on the doctor to sign the order'); kbHbStripRefresh_(); setTimeout(function () { kbHbStripToggle_(true); }, 400)", { wait: 700 }],
  ['cn-log-handbook-open-dark-wide', { tool: 'callNotes', tab: 'callNotes' }, WIDE, 'dark', '',
    "cnSetFieldValue_('cn-fld-issue', 'Patient waiting on the doctor to sign the order'); kbHbStripRefresh_(); setTimeout(function () { kbHbStripToggle_(true); }, 400)", { wait: 700 }],
  // Cycle 21 (operator report, 2026-09-21) — the KB DRAWER had never been shot,
  // by any scenario, at any width. That is why both lookups sat inside
  // `.kbd-sec` — a mono/uppercase flex HEADING bar — for weeks: every result
  // rendered as a row of 10px uppercase and the ~340px drawer scrolled
  // sideways, and nothing rendered it. The DOM pins passed throughout because
  // they asserted the sections MOUNT, which they did, inside the heading bar.
  // Shot at WIDE (the drawer is fixed-width, so this is its real geometry) and
  // in the COMPACT pop-out, which is where a rep actually keeps it.
  ['reference-drawer-light-wide',   { tool: 'reference', tab: null }, WIDE,    'light', '',           KBD_SEARCH],
  ['reference-drawer-dark-wide',    { tool: 'reference', tab: null }, WIDE,    'dark',  '',           KBD_SEARCH],
  ['reference-drawer-light-compact',{ tool: 'reference', tab: null }, COMPACT, 'light', '?compact=1', KBD_SEARCH],
  ['reference-results-light-wide',  { tool: 'reference', tab: null }, WIDE,    'light', '',           KBL_SEARCH],
  ['reference-results-dark-wide',   { tool: 'reference', tab: null }, WIDE,    'dark',  '',           KBL_SEARCH],
  ['reference-elig-cards-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '', KBL_ELIG_CARDS],
  ['reference-elig-cards-dark-mobile', { tool: 'reference', tab: null }, MOBILE, 'dark', '', KBL_ELIG_CARDS],
  ['reference-img-states-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '', KBL_IMG_STATES],
  ['reference-img-states-dark-mobile', { tool: 'reference', tab: null }, MOBILE, 'dark', '', KBL_IMG_STATES],
  ['reference-elig-map-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '', KBL_ELIG_MAP],
  ['reference-elig-map-dark-mobile', { tool: 'reference', tab: null }, MOBILE, 'dark', '', KBL_ELIG_MAP],
  // T3 — the join, both directions in one frame: the payor's code columns
  // NAMED (and the three states that are not a name), and the item row's
  // cross-reference to the payor on screen.
  ['reference-codes-light-wide',    { tool: 'reference', tab: null }, WIDE,    'light', '',           KBL_CODES],
  ['reference-codes-dark-wide',     { tool: 'reference', tab: null }, WIDE,    'dark',  '',           KBL_CODES],
  ['reference-drawer-xref-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '',            KBD_XREF],
  ['reference-notfound-gap-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '', KBL_NOTFOUND_GAP],
  ['reference-notfound-gap-dark-mobile', { tool: 'reference', tab: null }, MOBILE, 'dark', '', KBL_NOTFOUND_GAP],
  ['reference-near-spelling-light-wide', { tool: 'reference', tab: null }, WIDE, 'light', '', KBL_NEAR_CARD],
  ['reference-near-spelling-dark-mobile', { tool: 'reference', tab: null }, MOBILE, 'dark', '', KBL_NEAR_NOTICE],
  ['manual-copy-light-wide',        { tool: 'reference', tab: null }, WIDE,    'light', '',           MANUAL_COPY],
  ['manual-copy-dark-wide',         { tool: 'reference', tab: null }, WIDE,    'dark',  '',           MANUAL_COPY],

  // Admin lands on OVERVIEW, so the CONFIG pane — where the operator-facing
  // editors live, incl. the 2026-08-25 Reference data-table upload — had no
  // coverage at all. One post-hook closes it (the sched-modal precedent).
  ['admin-config-light-wide', { tool: 'manage', tab: 'callNotesAdmin' }, WIDE, 'light', '', "cnAdminTab_('config')"],
  // 26post L: the folded Config cards two to a row in People, Email and Data — an open card spans its row; one column at 960px.
  ['admin-config-pairs-dark-wide',  { tool: 'manage', tab: 'callNotesAdmin' }, WIDE, 'dark',  '', "cnAdminTab_('config'); setTimeout(function () { cnCfgToggle_('team', false); cnCfgToggle_('spanish', true); }, 400)"],
  // 28post Batch 1 — the KPI colour editor, open.
  // FO-28-3: a payor table's import preview — which columns are items, which are information.
  ['admin-import-roles-light-wide', { tool: 'manage', tab: 'callNotesAdmin' }, WIDE, 'light', '', B4_IMPORT, { wait: 2400 }],
  ['admin-import-roles-dark-mobile', { tool: 'manage', tab: 'callNotesAdmin' }, MOBILE, 'dark', '', B4_IMPORT, { wait: 2400 }],
  ['admin-config-kpi-light-wide',   { tool: 'manage', tab: 'callNotesAdmin' }, WIDE,   'light', '', "cnAdminTab_('config'); setTimeout(function () { cnCfgToggle_('team', false); cnCfgToggle_('kpi', true); document.querySelector('[data-cfg=\"kpi\"]').scrollIntoView(); }, 400)"],
  ['admin-config-drclose-light-wide',   { tool: 'manage', tab: 'callNotesAdmin' }, WIDE,   'light', '', "cnAdminTab_('config'); setTimeout(function () { cnCfgToggle_('team', false); cnCfgToggle_('drclose', true); document.querySelector('[data-cfg=\"drclose\"]').scrollIntoView({ block: 'center' }); }, 400)"],
  ['admin-config-kpi-dark-mobile',  { tool: 'manage', tab: 'callNotesAdmin' }, MOBILE, 'dark',  '', "cnAdminTab_('config'); setTimeout(function () { cnCfgToggle_('team', false); cnCfgToggle_('kpi', true); document.querySelector('[data-cfg=\"kpi\"]').scrollIntoView(); }, 400)"],
  ['admin-config-light-half',       { tool: 'manage', tab: 'callNotesAdmin' }, HALF, 'light', '', "cnAdminTab_('config')"],
  // Cycle 28 F92: scrolled, the jump bar sticks BELOW the tool tab strip — it stuck under it (`covered`).
  ['admin-config-scrolled-light-wide',   { tool: 'manage', tab: 'callNotesAdmin' }, WIDE,   'light', '', "cnAdminTab_('config'); setTimeout(function () { window.scrollTo(0, 700); }, 400)", { uncovered: ['.cn-cfg-bar', '.tool-tab-bar'] }],
  ['admin-config-scrolled-light-mobile', { tool: 'manage', tab: 'callNotesAdmin' }, MOBILE, 'light', '', "cnAdminTab_('config'); setTimeout(function () { window.scrollTo(0, 700); }, 400)", { uncovered: ['.cn-cfg-bar'] }],
  // Each hook moves the PAGE only (window.scrollTo): `scrollIntoView` also
  // scrolls the table's own wrapper sideways — and a box with overflow:hidden —
  // so it REACHED the cut buttons, and all six scenarios passed with the fix
  // taken out.
  // F93 (Cycle 28): a row's ACTIONS must be in reach — pinned on a laptop, on
  // the card below 1024px. MEASURED before the fix: the QA queue 1155px in
  // 852px at 1100px (Open / Release / Assign off the edge), Team Punches' day
  // table 1040px in 806px (the edit pencil off the edge), Team Members clipped
  // with no scroll from 901px to 1123px (Dates and Offboard cut).
  ['qa-queue-actions-light-laptop', { tool: 'qa', tab: 'qaQueue' }, LAPTOP, 'light', '', "setTimeout(function () { var e = document.querySelector('.qa-rec-table .qa-row-actions'); if (e) window.scrollTo(0, window.scrollY + e.getBoundingClientRect().top - window.innerHeight / 2); }, 400)", { wait: 1200, uncovered: ['.qa-rec-table .qa-row-actions'] }],
  ['qa-queue-actions-light-tablet', { tool: 'qa', tab: 'qaQueue' }, TABLET, 'light', '', "setTimeout(function () { var e = document.querySelector('.qa-rec-table .qa-row-actions'); if (e) window.scrollTo(0, window.scrollY + e.getBoundingClientRect().top - window.innerHeight / 2); }, 400)", { wait: 1200, uncovered: ['.qa-rec-table .qa-row-actions'] }],
  // X1 (FO-28-87): a working day of its own — on a Saturday or Sunday nobody has punched, and there is no pencil.
  ['manage-punches-light-laptop', { tool: 'manage', tab: 'manage' }, LAPTOP, 'light', '', "setTimeout(function () { var e = document.querySelector('[data-tcal-edit]'); if (e) window.scrollTo(0, window.scrollY + e.getBoundingClientRect().top - window.innerHeight / 2); }, 600)", { wait: 1500, day: '2026-12-16', uncovered: ['[data-tcal-edit]'] }],
  ['manage-punches-light-half',   { tool: 'manage', tab: 'manage' }, HALF,   'light', '', "setTimeout(function () { var e = document.querySelector('[data-tcal-edit]'); if (e) window.scrollTo(0, window.scrollY + e.getBoundingClientRect().top - window.innerHeight / 2); }, 600)", { wait: 1500, day: '2026-12-16', uncovered: ['[data-tcal-edit]'] }],
  ['admin-team-light-laptop', { tool: 'manage', tab: 'callNotesAdmin' }, LAPTOP, 'light', '', "cnAdminTab_('config'); setTimeout(function () { if (typeof cnCfgToggle_ === 'function') cnCfgToggle_('team', true); var e = document.querySelector('.cn-ob-act button'); if (e) window.scrollTo(0, window.scrollY + e.getBoundingClientRect().top - window.innerHeight / 2); }, 900)", { wait: 2000, uncovered: ['.cn-ob-act button', '.cn-ob-dates-btn'] }],
  ['admin-team-light-half',   { tool: 'manage', tab: 'callNotesAdmin' }, HALF,   'light', '', "cnAdminTab_('config'); setTimeout(function () { if (typeof cnCfgToggle_ === 'function') cnCfgToggle_('team', true); var e = document.querySelector('.cn-ob-act button'); if (e) window.scrollTo(0, window.scrollY + e.getBoundingClientRect().top - window.innerHeight / 2); }, 900)", { wait: 2000, uncovered: ['.cn-ob-act button', '.cn-ob-dates-btn'] }],
  // Break coverage strip (2026-09-03): the planner RPC forced to fail on a COLD open — the strip must render the error card, never an empty strip.
  // F84 (Cycle 28): the strip lives in the Break schedules card, folded since 26post R14 — the failure was drawn, and never shot.
  ['admin-config-covfail-light-wide', { tool: 'manage', tab: 'callNotesAdmin' }, WIDE, 'light', '?failrpc=getBreakCoverage', "cnAdminTab_('config'); setTimeout(function () { if (typeof cnCfgToggle_ === 'function') cnCfgToggle_('breaks', true); }, 1000);", { wait: 1500 }],

  // A4 (2026-09-01): the Day Edit modal, rebuilt from four fixed slots to an
  // N-row break list. It had never been shot at all, which is how a modal that
  // silently collapsed a two-break day stayed invisible for as long as it did.
  // The fixture day carries TWO breaks, so the list, its numbering and the
  // remove controls are on camera; compact covers the pop-out width, where a
  // 3-column row (leave / return / remove) is the geometry most at risk.
  ['dayedit-light-wide',    { tool: 'manage', tab: 'manage' }, WIDE,    'light', '',
    "openDayEditModal('E-1077', 'Nina Patel')"],
  // 26post P2: the Overtime box, read as marked (`?ot=1`), scrolled into view; on a phone it wraps its hint.
  ['dayedit-ot-light-wide',  { tool: 'manage', tab: 'manage' }, WIDE,   'light', '?ot=1',
    "openDayEditModal('E-1077', 'Nina Patel'); setTimeout(function () { var b = document.getElementById('de-ot-wrap'); if (b) b.scrollIntoView({ block: 'center' }); }, 600)"],
  ['dayedit-ot-dark-mobile', { tool: 'manage', tab: 'manage' }, MOBILE, 'dark',  '?ot=1',
    "openDayEditModal('E-1077', 'Nina Patel'); setTimeout(function () { var b = document.getElementById('de-ot-wrap'); if (b) b.scrollIntoView({ block: 'center' }); }, 600)"],
  ['dayedit-dark-wide',     { tool: 'manage', tab: 'manage' }, WIDE,    'dark',  '',
    "openDayEditModal('E-1077', 'Nina Patel')"],
  // Cycle 28 F76: range mode — the "Also write on weekends and company holidays"
  // box under the dates (range mode only, unticked). The From date is moved four
  // days back so a To date of today makes a range; on a phone the label wraps.
  ['dayedit-range-light-wide',  { tool: 'manage', tab: 'manage' }, WIDE,   'light', '', DAYEDIT_RANGE, { wait: 1600 }],
  ['dayedit-range-dark-mobile', { tool: 'manage', tab: 'manage' }, MOBILE, 'dark',  '', DAYEDIT_RANGE, { wait: 1600 }],
  ['dayedit-light-compact', { tool: 'manage', tab: 'manage' }, COMPACT, 'light', '?compact=1',
    "openDayEditModal('E-1077', 'Nina Patel')"],
  // Round 12 E2 (operator 2026-10-28): the app-activity strip with both
  // suggestions — a past day, both clock slots cleared, Clock In applied (so
  // the Inferred tag is on camera beside the Out suggestion still offered).
  ['dayedit-activity-light-wide', { tool: 'manage', tab: 'manage' }, WIDE, 'light', '', DAYEDIT_ACTIVITY],
  ['dayedit-activity-dark-mobile', { tool: 'manage', tab: 'manage' }, MOBILE, 'dark', '', DAYEDIT_ACTIVITY],
  // DQ3 (cycle 26, operator 2026-11-19): a Clock In SAVED as inferred — the
  // "Confirm as is" button beside its tag; and, on the phone, after the press
  // (the tag reads Confirmed, the button Undo).
  ['dayedit-confirm-light-wide', { tool: 'manage', tab: 'manage' }, WIDE, 'light', '?inferred=1',
    "openDayEditModal('E-1077', 'Nina Patel')"],
  ['dayedit-confirm-dark-mobile', { tool: 'manage', tab: 'manage' }, MOBILE, 'dark', '?inferred=1',
    "openDayEditModal('E-1077', 'Nina Patel'); setTimeout(function(){ var b=document.getElementById('de-clockin-inf-confirm'); if (b) b.click(); }, 900)"],
  // FO-26-61 (26post): a Philippines rep's day with no lunch punched — the flag
  // line (as saved) above the activity panel and R18's lunch suggestion under the breaks.
  ['dayedit-flags-light-wide', { tool: 'manage', tab: 'manage' }, WIDE, 'light', '?ph=1', DAYEDIT_PH],
  ['dayedit-flags-dark-mobile', { tool: 'manage', tab: 'manage' }, MOBILE, 'dark', '?ph=1', DAYEDIT_PH],
  // AC1 (operator 2026-11-11): the same day's clicks and keystrokes per HOUR.
  ['dayedit-activity-hourly-light-wide', { tool: 'manage', tab: 'manage' }, WIDE, 'light', '',
    DAYEDIT_ACTIVITY + "; setTimeout(function(){ var b=document.querySelector('#de-act [data-de-act-scale=\"hour\"]'); if (b) b.click(); }, 900)"],
  // TC-02 (cycle 23): the Adjust modal's "which break" choice. The fixture day
  // already has a Lunch Out (getMyDayBreaks), so the add / correct radios are on
  // camera; the phone width is where the radio labels wrap.
  ['adjust-break-light-wide',   { tool: 'timeClock', tab: 'clock' }, WIDE,   'light', '',
    "openAdjustModal(); var t = document.getElementById('adj-type'); t.value = 'LunchOut'; t.dispatchEvent(new Event('change'))"],
  ['adjust-break-light-mobile', { tool: 'timeClock', tab: 'clock' }, MOBILE, 'light', '',
    "openAdjustModal(); var t = document.getElementById('adj-type'); t.value = 'LunchOut'; t.dispatchEvent(new Event('change'))"],

  // Follow-on (2026-09-01): the ADMIN sub-tabs were the matrix's last
  // wide-only surface, and the Visual Audit Stage had been carrying them as a
  // known gap since the 2026-08-11 `.toolbar-tabs` overflow was found BY HAND
  // at 390px. Each pane is genuinely different content — a status-card grid, a
  // usage panel, three tables, and the long operator-editor stack — so one
  // scenario per pane rather than one for the tab strip.
  ['admin-light-mobile',            { tool: 'manage', tab: 'callNotesAdmin' }, MOBILE, 'light', ''],
  ['admin-tags-light-mobile',       { tool: 'manage', tab: 'callNotesAdmin' }, MOBILE, 'light', '', "cnAdminTab_('tags')"],
  // A4 (cycle 22) — a failed taxonomy load is a named failure, not "No tags in use yet".
  ['admin-tags-fail-light-mobile',  { tool: 'manage', tab: 'callNotesAdmin' }, MOBILE, 'light', '?failrpc=getCallNotesTagTaxonomy', "cnAdminTab_('tags')"],
  ['admin-compliance-light-mobile', { tool: 'manage', tab: 'callNotesAdmin' }, MOBILE, 'light', '', "cnAdminTab_('compliance')"],
  ['admin-config-light-mobile',     { tool: 'manage', tab: 'callNotesAdmin' }, MOBILE, 'light', '', "cnAdminTab_('config')"],
  ['admin-sheets-light-mobile',     { tool: 'manage', tab: 'callNotesAdmin' }, MOBILE, 'light', '', "cnAdminTab_('sheets')"],
  // Design handoff PR 2 — the findings-first System pane: populated (one
  // warning per area on purpose), dark parity, mobile, the ALL-CLEAR state via
  // ?fixture=empty, and the X7 error state via a forced health-RPC failure.
  ['admin-system-light-mobile',      { tool: 'manage', tab: 'callNotesAdmin' }, MOBILE, 'light', '', "cnAdminTab_('system')"],
  ['admin-system-light-wide',        { tool: 'manage', tab: 'callNotesAdmin' }, WIDE, 'light', '', "cnAdminTab_('system')"],
  ['admin-system-dark-wide',         { tool: 'manage', tab: 'callNotesAdmin' }, WIDE, 'dark', '', "cnAdminTab_('system'); document.querySelectorAll('.cn-sys-fold').forEach(function(x){ cnSysFoldOpen_(x, true); })"],   // 26post R15: every section open, so the matrix still measures them
  // Cycle 25 E4 (ST1): the reply check's review report, scrolled into view (an over-fired rule in amber).
  ['admin-system-replycheck-light-wide', { tool: 'manage', tab: 'callNotesAdmin' }, WIDE, 'light', '',
    "cnAdminTab_('system'); setTimeout(function(){ cnAdminTab_('system', 'cn-sys-sec-replyreviews'); }, 700)"],   // 26post R15: the anchor opens its fold
  ['admin-system-replycheck-light-mobile', { tool: 'manage', tab: 'callNotesAdmin' }, MOBILE, 'light', '',
    "cnAdminTab_('system'); setTimeout(function(){ cnAdminTab_('system', 'cn-sys-sec-replyreviews'); }, 700)"],   // 26post R15: the anchor opens its fold
  ['admin-system-allclear-light-wide', { tool: 'manage', tab: 'callNotesAdmin' }, WIDE, 'light', '?fixture=empty', "cnAdminTab_('system')"],
  // Cycle 28 FO-28-21 (Batch 16): the jobs table's Failed and "Ran in part" heartbeat rows and the delivery-log
  // finding — the populated fixture is clean in all three (`?fixture=jobfail`, mock.js VARIANT_FIXTURES).
  ['admin-system-jobfail-light-wide', { tool: 'manage', tab: 'callNotesAdmin' }, WIDE, 'light', '?fixture=jobfail', "cnAdminTab_('system'); document.querySelectorAll('.cn-sys-fold').forEach(function(x){ cnSysFoldOpen_(x, true); })"],
  ['admin-system-jobfail-dark-mobile', { tool: 'manage', tab: 'callNotesAdmin' }, MOBILE, 'dark', '?fixture=jobfail', "cnAdminTab_('system'); document.querySelectorAll('.cn-sys-fold').forEach(function(x){ cnSysFoldOpen_(x, true); })"],
  ['admin-system-error-light-wide',  { tool: 'manage', tab: 'callNotesAdmin' }, WIDE, 'light', '?failrpc=getAutomationHealth', "cnAdminTab_('system'); document.querySelectorAll('.cn-sys-fold').forEach(function(x){ cnSysFoldOpen_(x, true); })"],   // 26post R15: every section open, so the matrix still measures them
  // The Drive grant the operator was actually missing (2026-09-09) — the
  // failing state of the new capability line, at both widths.
  ['admin-system-nodrive-light-wide',   { tool: 'manage', tab: 'callNotesAdmin' }, WIDE, 'light', '?drive=denied', "cnAdminTab_('system'); document.querySelectorAll('.cn-sys-fold').forEach(function(x){ cnSysFoldOpen_(x, true); })"],   // 26post R15: every section open, so the matrix still measures them
  ['admin-system-nodrive-light-mobile', { tool: 'manage', tab: 'callNotesAdmin' }, MOBILE, 'light', '?drive=denied', "cnAdminTab_('system'); document.querySelectorAll('.cn-sys-fold').forEach(function(x){ cnSysFoldOpen_(x, true); })"],   // 26post R15: every section open, so the matrix still measures them
  // DRV-1 (cycle 23): granted scope, DISABLED service — the domain's real
  // state, which the line read as green. The longest message it carries.
  ['admin-system-drivedisabled-light-wide',   { tool: 'manage', tab: 'callNotesAdmin' }, WIDE, 'light', '?drive=disabled', "cnAdminTab_('system'); document.querySelectorAll('.cn-sys-fold').forEach(function(x){ cnSysFoldOpen_(x, true); })"],   // 26post R15: every section open, so the matrix still measures them
  ['admin-system-drivedisabled-light-mobile', { tool: 'manage', tab: 'callNotesAdmin' }, MOBILE, 'light', '?drive=disabled', "cnAdminTab_('system'); document.querySelectorAll('.cn-sys-fold').forEach(function(x){ cnSysFoldOpen_(x, true); })"],   // 26post R15: every section open, so the matrix still measures them

  // Follow-on (2026-09-01): Manage Time was covered only at WIDE, so an inline
  // `grid-template-columns:1fr 1fr` on the analytics pair — which beats every
  // stylesheet rule, media queries included — kept a 44px page overflow at
  // 390px until it was measured by hand. On camera now so the next one is not.
  ['manage-light-mobile', { tool: 'manage', tab: 'manage' }, MOBILE, 'light', ''],
  // Operator 2026-09-02: a PH agent saw "Clock In" at midnight PHT. The
  // server half was roster data (Timezone = Asia/Manila under the ALL-CST
  // policy; fixed by the roster flip + the profile-vs-anchor warning). The
  // CLIENT half — any site reading the browser clock instead of the roster
  // frame — only shows when the two disagree, which no scenario had ever
  // arranged: the harness browser is UTC and the fixture roster was Kolkata,
  // but never with the clock frozen ACROSS the browser's midnight. This one
  // is a CSR whose roster says America/Chicago (`?tz=`), viewed from a
  // Manila browser (7th tuple entry: `timezoneId`), at 00:05 PHT = 11:05 CDT
  // mid-shift. The Dashboard must still read as Chicago: today's date, the
  // punches, the ribbon's now-cursor and the break-chip states all on the
  // CST day, not a fresh PHT day with "Clock In".
  // Cycle 26 (Batch 8 follow-on 11): Team Tools BETWEEN the phone and the desk.
  // Every scenario above is 360–480px or 1440px; nothing had ever shot the app
  // at the width of a window beside another one (800px), or half a 1920px
  // screen (960px) — the widths where the handbook's hero was a 48px sliver
  // (F65). One landing view per tool at 800, and the two densest at 960.
  ['clock-light-tablet', { tool: 'timeClock', tab: 'clock' }, TABLET, 'light', ''],
  ['manage-light-tablet', { tool: 'manage', tab: 'manage' }, TABLET, 'light', ''],
  ['timeoff-light-tablet', { tool: 'timeClock', tab: 'timeoff' }, TABLET, 'light', ''],
  ['cn-log-light-tablet', { tool: 'callNotes', tab: 'callNotes' }, TABLET, 'light', ''],
  ['cn-history-light-tablet', { tool: 'callNotes', tab: 'callNotesHistory' }, TABLET, 'light', ''],
  ['metrics-light-tablet', { tool: 'timeClock', tab: 'metricsMyStats' }, TABLET, 'light', ''],
  ['metrics-team-light-tablet', { tool: 'timeClock', tab: 'metricsTeam' }, TABLET, 'light', '?teamrange=7d'],
  ['spanish-light-tablet', { tool: 'timeClock', tab: 'metricsSpanish' }, TABLET, 'light', ''],
  ['deptreq-looks-light-tablet', { tool: 'callNotes', tab: 'metricsDeptReq' }, TABLET, 'light', ''],
  ['intake-light-tablet', { tool: 'intake', tab: null }, TABLET, 'light', ''],
  ['reference-light-tablet', { tool: 'reference', tab: null }, TABLET, 'light', ''],
  // Cycle 26 (second pass): below 1024px the shell caps the view at 600px, so
  // Reference folds THERE — the reader is the column (it was 272px beside a
  // 280px tree), and the chapter-end cards answer to their own width (their
  // titles were 5px). `minWidth` holds both; the second scenario looks at the cards.
  ['reference-manual-light-tablet', { tool: 'reference', tab: null }, TABLET, 'light', '', "kbOpenItem_('man-0-10')", { minWidth: { '.kb-main': 480, '.kb-man-cn': 200 } }],
  ['reference-manual-chapend-light-tablet', { tool: 'reference', tab: null }, TABLET, 'light', '', "kbOpenItem_('man-3-8'); setTimeout(function(){ var n=document.querySelector('.kb-man-chapnav'); if(n) n.scrollIntoView({ block: 'center' }); }, 500)", { minWidth: { '.kb-main': 480, '.kb-man-cn': 200 } }],
  ['reference-manual-chapend-light-mobile', { tool: 'reference', tab: null }, MOBILE, 'light', '', "kbOpenItem_('man-3-8'); setTimeout(function(){ var n=document.querySelector('.kb-man-chapnav'); if(n) n.scrollIntoView({ block: 'center' }); }, 500)", { minWidth: { '.kb-man-cn': 280 } }],
  ['training-light-tablet', { tool: 'develop', tab: null }, TABLET, 'light', ''],
  // Cycle 28 F87: at 800px the board's last column — Next 1-on-1 and its Log button — is inside the card (`covered`).
  ['coaching-light-tablet', { tool: 'develop', tab: 'coaching' }, TABLET, 'light', '', '', { uncovered: ['.coach-board [data-coach-1on1]'] }],
  ['qa-queue-light-tablet', { tool: 'qa', tab: 'qaQueue' }, TABLET, 'light', '', "setTimeout(function () { var e = document.querySelector('[data-qa-exempt]'); if (e) window.scrollTo(0, window.scrollY + e.getBoundingClientRect().top - window.innerHeight / 2); }, 400)", { wait: 1200, uncovered: ['[data-qa-exempt]'] }],   // F93: the coverage table's Exempt / Revoke, off the edge at 800px before the card fold
  ['admin-system-light-tablet', { tool: 'manage', tab: 'callNotesAdmin' }, TABLET, 'light', '', "cnAdminTab_('system'); document.querySelectorAll('.cn-sys-fold').forEach(function(x){ cnSysFoldOpen_(x, true); })"],   // 26post R15: every section open, so the matrix still measures them
  ['admin-config-light-tablet', { tool: 'manage', tab: 'callNotesAdmin' }, TABLET, 'light', '', "cnAdminTab_('config')"],
  ['manage-light-half', { tool: 'manage', tab: 'manage' }, HALF, 'light', ''],
  ['metrics-team-light-half', { tool: 'timeClock', tab: 'metricsTeam' }, HALF, 'light', '?teamrange=7d'],
  ['clock-light-wide-pht', { tool: 'timeClock', tab: 'clock' }, WIDE, 'light', '?tz=America/Chicago&role=rep', '', { tz: 'Asia/Manila', utc: [16, 5] }],
];

// --ci (cycle 25 E5, ST4): the gate's subset by EXACT name. A name the matrix
// does not have is refused before the browser starts — a filter that matches
// nothing would shoot nothing and pass.
const CI = process.argv.includes('--ci');
if (CI) {
  const names = new Set(SCENARIOS.map((s) => s[0]));
  const absent = gate.CI_SCENARIOS.filter((n) => !names.has(n));
  if (absent.length) { console.error('ci-gate: no such scenario: ' + absent.join(', ')); process.exit(1); }
}
// --axe (HB2.4): every HANDBOOK scenario through axe-core's WCAG 2.1 A + AA
// rules after its post hook — no screenshots; exit 1 on any violation. A
// filter after --axe narrows it (`node shoot.mjs --axe handbook-quiz`).
const AXE = process.argv.includes('--axe');
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
const AXE_SRC = AXE ? fs.readFileSync(path.join(HERE, 'node_modules/axe-core/axe.min.js'), 'utf8') : '';
const args = process.argv.slice(2).filter((a) => a !== '--axe' && a !== '--ci');
const only = CI ? null : (args.length ? args : null);
const axeReport = [];
const report = [];
const browser = await chromium.launch({ executablePath: chromiumPath() });

for (const [name, nav, vp, mode, query, post, opts] of SCENARIOS) {
  if (CI && !gate.CI_SCENARIOS.includes(name)) continue;
  if (only && !only.some((o) => name.includes(o))) continue;
  if (AXE && !(opts && opts.page === 'handbook')) continue;
  // opts (optional 7th entry): { tz: <IANA browser timezone>, utc: [h, m] frozen instant, day: 'YYYY-MM-DD' (a scenario whose subject needs a certain weekday; else shot-clock.cjs's), wait: extra ms after the post hook }.
  const ctxOpts = { viewport: vp, colorScheme: mode === 'dark' ? 'dark' : 'light' };
  if (opts && opts.tz) ctxOpts.timezoneId = opts.tz;
  const ctx = await browser.newContext(ctxOpts);
  // HB4.1: the handbook's form viewer loads pdf.js from a CDN; the harness
  // serves the same pinned build from node_modules (no network in CI or here).
  // Cycle 26 F56: both apps FETCH it now (checksum first), so the answer
  // carries the CORS header a fetch needs (jsDelivr is asked first, FO-26-71).
  const servePdfJs = (route) => {
    const file = path.join(HERE, 'node_modules/pdfjs-dist/build', path.basename(new URL(route.request().url()).pathname));
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: '', headers: { 'access-control-allow-origin': '*' } });
    return route.fulfill({ path: file, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
  };
  await ctx.route('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/*', servePdfJs);
  await ctx.route('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/*', servePdfJs);
  // ED3: the finished copy fetches pdf-lib from jsDelivr (SHA-256 pinned);
  // the harness serves the same pinned file from node_modules.
  await ctx.route('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js', (route) =>
    route.fulfill({ path: path.join(HERE, 'node_modules/pdf-lib/dist/pdf-lib.min.js'), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  // The day is shot-clock.cjs's (X1). Installed BEFORE the seeding below, which
  // writes "already warned TODAY" by this clock.
  const fake = shotDate(opts && opts.day);
  if (opts && opts.utc) fake.setUTCHours(opts.utc[0], opts.utc[1] || 0, 0, 0);
  else fake.setUTCHours(9, 0, 0, 0);   // 14:30 IST mid-shift
  await page.clock.install({ time: fake });
  // umsTzWarnedDay: the fixture roster tz (Asia/Kolkata) never matches the
  // sandbox browser (UTC), so the once-a-day sticky tz-mismatch toast
  // (9c5df81) would cover the top of EVERY screenshot. Seed "already warned
  // today" — the steady state, same posture as the tour-seen flag (seenVersion
  // 9999: above any TOUR_VERSION, so neither the full tour nor the what's-new
  // run starts — T1; tour-check.mjs walks the tour itself).
  await page.addInitScript((m) => { try { localStorage.clear(); localStorage.setItem('umsTimeClockMode', m); localStorage.setItem('umsTour', JSON.stringify({ seenVersion: 9999 })); localStorage.setItem('umsTzWarnedDay', new Date().toLocaleDateString('sv-SE')); } catch (e) {} }, mode);
  await page.goto((opts && opts.page === 'handbook' ? PAGE_HB : PAGE) + query, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  if (nav.tool) {
    await page.evaluate(([tool, tab]) => { try { window.enterTool(tool, tab || undefined); } catch (e) { console.error('enterTool threw: ' + e.message); } }, [nav.tool, nav.tab]);
    await page.waitForTimeout(1800);
  }
  if (post) {
    await page.evaluate((code) => { try { (0, eval)(code); } catch (e) { console.error('post hook threw: ' + e.message); } }, post);
    await page.waitForTimeout(1000 + ((opts && opts.wait) || 0));   // Batch H: a post hook that draws PDF pages needs longer
  }
  // Cycle 28 Batch 8 — (3c) A BOX SOMETHING ELSE COVERS, OR THAT IS CUT OFF. A
  // scenario may name boxes that must be in reach as it leaves the screen
  // (opts.uncovered: [selector]). Each is hit-tested 4px inside its four
  // corners: a corner where something else is on top, or that is outside the
  // window or clipped by a scroller, is reported with what was found there — and
  // so is a selector that matches nothing. Admin → Config's jump bar stuck
  // UNDER the tool tab strip, and the handbook's form viewer cut its own
  // Download / Close row: 0px of overflow, no squeezed text, every check passed.
  // Measured HERE, before the screenshots: a clipped-view scenario is scrolled
  // to the bottom for its second shot, and the scroll position is the
  // scenario's own (its hook's) — measured after, a button in plain reach read
  // as "under the edge of the window".
  const covered = opts && opts.uncovered ? await page.evaluate((sels) => sels.map((sel) => {
    const el = document.querySelector(sel);
    if (!el) return { sel, by: null };
    const r = el.getBoundingClientRect();
    const pts = [[r.left + 4, r.top + 4], [r.right - 4, r.top + 4], [r.left + 4, r.bottom - 4], [r.right - 4, r.bottom - 4]];
    for (let i = 0; i < pts.length; i++) {
      const x = pts[i][0], y = pts[i][1];
      const hit = (x >= 0 && y >= 0 && x <= window.innerWidth && y <= window.innerHeight) ? document.elementFromPoint(x, y) : null;
      if (!hit) return { sel, by: 'the edge of the window' };
      if (hit !== el && !el.contains(hit)) {
        const cls = typeof hit.className === 'string' ? hit.className.trim().split(/\s+/)[0] : '';
        return { sel, by: hit.tagName.toLowerCase() + (hit.id ? '#' + hit.id : (cls ? '.' + cls : '')) };
      }
    }
    return null;
  }).filter(Boolean), opts.uncovered) : [];
  if (AXE) {
    await page.addScriptTag({ content: AXE_SRC });
    const swept = await page.evaluate(contrast.SWEEP);
    const res = await page.evaluate((tags) => window.axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] })
      .then((r) => r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length,
        targets: v.nodes.slice(0, 4).map((n) => n.target.join(' ')), summary: (v.nodes[0] && v.nodes[0].failureSummary || '').split('\n').slice(0, 3).join(' ') }))), AXE_TAGS);
    axeReport.push({ name, viewport: vp.width + 'x' + vp.height, mode, violations: res, contrast: swept, errors: gate.keepErrors(errors, 4) });
    await ctx.close();
    continue;
  }
  // Compact/mobile use viewport-clipped frames: a fullPage capture PAINTS
  // off-viewport fixed elements (the closed KB drawer, the mobile nav) into
  // the stitched image — artifacts that read as bugs. Wide uses fullPage.
  const clipView = vp.width < 900;
  await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: !clipView });
  // F84 (Cycle 28) — the bottom shot scrolls the box that SCROLLS. It scrolled
  // `window`, but the handbook scrolls an inner panel and an open dialog its own
  // body, so every handbook bottom — and twelve Team Tools ones (Dashboard
  // Customize's Save, a PDF document's phone sign panel, Day Edit's lower half)
  // — was byte for byte the main shot: half of each screen never photographed.
  // The scroller is the one inside the topmost open dialog if there is one, else
  // the largest on screen (the page included); none at all is no bottom shot.
  // A bottom that is still the main shot is reported (`bottomSame`).
  let bottom = null;
  if (clipView) {
    bottom = await page.evaluate(gate.scrollToBottom);
    if (bottom) {
      await page.waitForTimeout(300);
      const bottomPath = path.join(OUT, name + '-bottom.png');
      await page.screenshot({ path: bottomPath });
      bottom.same = fs.readFileSync(bottomPath).equals(fs.readFileSync(path.join(OUT, name + '.png')));
    } else {
      try { fs.unlinkSync(path.join(OUT, name + '-bottom.png')); } catch (e) { /* none from an earlier run */ }
    }
  }
  const missing = await page.evaluate(() => Array.from(new Set(window.__MISSING__ || [])));
  const view = await page.evaluate(() => (typeof currentView !== 'undefined' ? currentView : '?'));
  // Cycle-16 Batch 4 — the one thing a SCREENSHOT cannot tell you. CLAUDE.md's
  // A2 gotcha states the rule ("a squeezed layout and an overflowing one look
  // identical in a screenshot — re-measure scrollWidth vs clientWidth after any
  // stacking change") and the harness never implemented it, so every check was
  // a manual side-run. `overflowPx > 0` means the page scrolls sideways.
  // Elements inside a legitimate overflow-x:auto scroller (the tool tab bar)
  // do NOT count — only the DOCUMENT's own scroll width does.
  const layout = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
  }));
  const overflowPx = Math.max(0, layout.scrollW - layout.clientW);
  // Cycle 25 F69 — the two layout failures overflowPx cannot see.
  // (1) VERTICAL RUNAWAY (F67): a visually hidden `position:absolute` element
  //     with no positioned ancestor inside its scroller escaped it and made the
  //     page 8,245px tall for a 900px window — no sideways scroll, no console
  //     error, just blank pixels. Measured as the document's scroll height past
  //     the bottom of everything VISIBLY laid out; a visually hidden box (a clip,
  //     or under 2px a side) is excluded, because it is exactly the escapee.
  // (2) SQUEEZED TEXT (F68): an unshrinkable sibling squeezed a card's
  //     `min-width: 0` text column to 22px at 390px. Any element that holds a
  //     real run of text (16+ characters of its own) laid out narrower than a
  //     word is reported.
  const shape = await page.evaluate(() => {
    const vh = window.innerHeight;
    let bottom = 0;
    const narrow = [];
    const all = document.body ? document.body.getElementsByTagName('*') : [];
    for (let i = 0; i < all.length; i++) {
      const el = all[i];
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      if ((cs.clip && cs.clip !== 'auto') || (cs.clipPath && cs.clipPath !== 'none' && /inset\(\s*(50|100)%/.test(cs.clipPath))) continue;
      if (cs.position === 'fixed') continue;   // fixed chrome never extends the document
      bottom = Math.max(bottom, r.bottom + window.scrollY);
      let own = '';
      for (let n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3) own += n.nodeValue;
      own = own.replace(/\s+/g, ' ').trim();
      // SVG <text> is drawn, not laid out in a column — a scaled-down diagram's labels are not squeezed text.
      // HBR1: vertical writing (a shelf spine's name) runs along the height — that is its column's length.
      const run = /^vertical/.test(cs.writingMode || '') ? r.height : r.width;
      if (own.length >= 16 && run < 48 && cs.display !== 'inline' && !(el instanceof SVGElement) && r.right > 0 && r.left < window.innerWidth) {
        narrow.push({ tag: el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''),
          w: Math.round(r.width), text: own.slice(0, 24) });
      }
    }
    const scrollH = document.documentElement.scrollHeight;
    return { runaway: Math.max(0, Math.round(scrollH - Math.max(bottom, vh))), scrollH, narrow: narrow.slice(0, 5) };
  });
  // Cycle 26 F65 — (3) A COLUMN TOO NARROW TO USE. A scenario may name the boxes
  // that carry its content and the width each needs (opts.minWidth:
  // { selector: px }). A box narrower than that — or not there at all, which is
  // a selector that stopped matching, not a pass — is reported. `narrowText`
  // cannot stand in for it: its floor is a word (48px), and a 208px column
  // beside a 360px one is past that floor and still wrong.
  const tooNarrow = opts && opts.minWidth ? await page.evaluate((want) => Object.keys(want).map((sel) => {
    const el = document.querySelector(sel);
    const w = el ? Math.round(el.getBoundingClientRect().width) : null;
    return w === null || w < want[sel] ? { sel, w, min: want[sel] } : null;
  }).filter(Boolean), opts.minWidth) : [];
  // 26post R5 — (3b) A COLUMN LEFT TO ONE SIDE. A scenario may name boxes that
  // must sit centred in their parent's content box (opts.centred: [selector]).
  // A box more than 2px off its parent's centre — or not there at all — is
  // reported. The handbook's reading column sat at the left of its area, ~480px
  // short of the rail at 1920px, and every width check passed it.
  const offCentre = opts && opts.centred ? await page.evaluate((sels) => sels.map((sel) => {
    const el = document.querySelector(sel);
    if (!el || !el.parentElement) return { sel, off: null };
    const r = el.getBoundingClientRect(), p = el.parentElement, pr = p.getBoundingClientRect(), cs = getComputedStyle(p);
    const left = pr.left + parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft);
    const right = pr.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight) - (p.offsetWidth - p.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth));
    const off = Math.round((r.left + r.right) / 2 - (left + right) / 2);
    return Math.abs(off) > 2 ? { sel, off } : null;
  }).filter(Boolean), opts.centred) : [];
  // Cycle 26 — (4) TEXT TOO FAINT TO READ. Every text element's colour against
  // what is painted behind it, composited and measured here rather than asked of
  // axe (contrast.cjs says why). Measured after the scroll above, which moves
  // nothing a colour depends on.
  const swept = await page.evaluate(contrast.SWEEP);
  report.push({
    name, view, missing,
    viewport: vp.width + 'x' + vp.height,
    overflowPx,
    verticalRunawayPx: shape.runaway,
    narrowText: shape.narrow,
    tooNarrow,
    offCentre,
    covered,
    bottom,
    mode,
    contrast: swept,
    errors: gate.keepErrors(errors, 8),   // F69: the broken-page lines are never the ones cut
  });
  await ctx.close();
}
await browser.close();
if (AXE) {
  fs.writeFileSync(path.join(HERE, 'axe-report.json'), JSON.stringify(axeReport, null, 2));
  // Cycle 26: the contrast sweep rides the same run and fails it too. axe leaves
  // a pair it cannot resolve "incomplete", and which pairs those are differs by
  // Chromium build — a PASS here was not CI's, three times. The sweep measures
  // the pair itself, so this command fails here where CI's axe would.
  const faint = axeReport.filter((r) => gate.contrastFindings(r).length);
  // F69 (cycle 26): a scenario whose page broke — its hook threw, or an
  // uncaught error — was not on the screen it names, so "no violations" says
  // nothing about that screen. It fails the run, by name.
  const broke = axeReport.filter((r) => gate.pageErrorsOf(r.errors).length);
  const bad = axeReport.filter((r) => gate.axeFailures(r).length);
  console.log('AXE (' + axeReport.length + ' handbook scenarios, WCAG 2.1 A + AA): ' + (bad.length ? 'FAIL' : 'PASS'));
  broke.forEach((r) => gate.pageErrorsOf(r.errors).forEach((e) => console.log('  ' + r.name + '  NOT CHECKED — the page broke: ' + String(e).slice(0, 160))));
  axeReport.filter((r) => r.violations.length).forEach((r) => r.violations.forEach((v) => console.log('  ' + r.name + '  ' + v.id + ' (' + v.impact + ', ' + v.nodes + ')  ' + v.targets.join(' | '))));
  console.log('CONTRAST SWEEP (' + axeReport.reduce((n, r) => n + (r.contrast ? r.contrast.checked : 0), 0) + ' text elements measured, ' +
    axeReport.reduce((n, r) => n + (r.contrast ? r.contrast.unchecked : 0), 0) + ' over an image and not judged): ' + (faint.length ? 'FAIL' : 'PASS'));
  faint.forEach((r) => gate.contrastFindings(r).forEach((f) => console.log('  ' + r.name + '  ' + f.detail)));
  if (!axeReport.length) { console.log('  no handbook scenario matched — nothing was checked'); process.exit(1); }
  process.exit(bad.length ? 1 : 0);
}
fs.writeFileSync(path.join(MOVED ? OUT : HERE, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
const overflowing = report.filter((r) => r.overflowPx > 0);
if (overflowing.length) {
  console.log('\nHORIZONTAL OVERFLOW (the page scrolls sideways — measure, do not eyeball):');
  overflowing.forEach((r) => console.log('  ' + r.name + '  +' + r.overflowPx + 'px @ ' + r.viewport));
}
// F69: a page taller than its content by more than this is a runaway, not a
// margin — ONE constant, the CI gate's.
const RUNAWAY_PX = gate.RUNAWAY_PX;
const runaway = report.filter((r) => r.verticalRunawayPx > RUNAWAY_PX);
if (runaway.length) {
  console.log('\nVERTICAL RUNAWAY (the page scrolls past its content — an escaped absolute element?):');
  runaway.forEach((r) => console.log('  ' + r.name + '  +' + r.verticalRunawayPx + 'px blank @ ' + r.viewport));
}
const cramped = report.filter((r) => r.tooNarrow.length);
if (cramped.length) {
  console.log('\nTOO NARROW (a box its scenario says must be usable is narrower than it needs):');
  cramped.forEach((r) => console.log('  ' + r.name + ' @ ' + r.viewport + '  ' + r.tooNarrow.map((n) => n.sel + ' ' + (n.w === null ? 'not found' : n.w + 'px') + ' (needs ' + n.min + 'px)').join(' · ')));
}
const lopsided = report.filter((r) => (r.offCentre || []).length);
if (lopsided.length) {
  console.log('\nOFF CENTRE (a box its scenario says sits centred is off its parent\'s centre):');
  lopsided.forEach((r) => console.log('  ' + r.name + ' @ ' + r.viewport + '  ' + r.offCentre.map((n) => n.sel + ' ' + (n.off === null ? 'not found' : (n.off > 0 ? '+' : '') + n.off + 'px')).join(' · ')));
}
const sameBottom = report.filter((r) => r.bottom && r.bottom.same);
if (sameBottom.length) {
  console.log('\nBOTTOM SAME AS MAIN (the second shot scrolled and still shows the first screen — F84):');
  sameBottom.forEach((r) => console.log('  ' + r.name + ' @ ' + r.viewport + '  ' + r.bottom.what + ' moved ' + r.bottom.moved + 'px'));
}
const hiddenUnder = report.filter((r) => (r.covered || []).length);
if (hiddenUnder.length) {
  console.log('\nCOVERED (a box its scenario says must be in reach is under something else, or cut off):');
  hiddenUnder.forEach((r) => console.log('  ' + r.name + ' @ ' + r.viewport + '  ' + r.covered.map((n) => n.sel + ' ' + (n.by === null ? 'not found' : 'under ' + n.by)).join(' · ')));
}
const squeezed = report.filter((r) => r.narrowText.length);
if (squeezed.length) {
  console.log('\nSQUEEZED TEXT (a text column laid out narrower than a word):');
  squeezed.forEach((r) => console.log('  ' + r.name + ' @ ' + r.viewport + '  ' + r.narrowText.map((n) => n.tag + ' ' + n.w + 'px "' + n.text + '"').join(' · ')));
}
// Cycle 26: reported for every scenario, gated for the handbook (`--axe`). The
// same pair shows on many screens, so the list is by PAIR, with how many
// scenarios show it — the fix is the pair's, not each screen's.
const faintRows = report.filter((r) => r.contrast && r.contrast.low.length);
if (faintRows.length) {
  const pairs = new Map();
  faintRows.forEach((r) => r.contrast.low.forEach((l) => {
    const k = r.mode + ' ' + l.el + ' ' + l.fg + ' on ' + l.bg;
    const p = pairs.get(k) || { mode: r.mode, l, n: 0, first: r.name };
    p.n++; pairs.set(k, p);
  }));
  console.log('\nLOW CONTRAST (text under WCAG AA against what is painted behind it — ' + faintRows.length + ' of ' + report.length + ' scenarios, ' + pairs.size + ' pairs):');
  Array.from(pairs.values()).sort((a, b) => b.n - a.n).slice(0, 40).forEach((p) =>
    console.log('  ' + p.mode + '  ' + p.l.el + '  ' + p.l.ratio + ':1 (needs ' + p.l.need + ')  ' + p.l.fg + ' on ' + p.l.bg + '  ×' + p.n + '  e.g. ' + p.first));
  if (pairs.size > 40) console.log('  … and ' + (pairs.size - 40) + ' more (report.json has every one)');
}
const fixtureGaps = report.filter((r) => r.missing.length);
if (fixtureGaps.length) {
  console.log('\nMISSING FIXTURES (these scenarios rendered a LOADER, not the real view):');
  fixtureGaps.forEach((r) => console.log('  ' + r.name + '  ' + r.missing.join(', ')));
}
if (CI) {
  const v = gate.ciVerdict(report, gate.CI_SCENARIOS, gate.KNOWN);
  console.log('\nCI GATE (' + gate.CI_SCENARIOS.length + ' scenarios, drawn on ' + new Date(RUN_DAY + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }) + ' ' + RUN_DAY + '): ' + (v.ok ? 'PASS' : 'FAIL'));
  v.failures.forEach((f) => console.log('  ' + f.scenario + '  ' + f.kind + '  ' + f.detail));
  v.stale.forEach((k) => console.log('  KNOWN entry ' + (k.match ? 'no longer fires — remove it from ci-gate.cjs' : 'has no `match`, so it excuses nothing — name the finding it is for') + ': ' + k.scenario + ' ' + k.kind));
  v.unshot.forEach((n) => console.log('  not shot: ' + n));
  if (!v.ok) process.exit(1);
}
