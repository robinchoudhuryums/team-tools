// The visual matrix's CI gate (cycle 25 E5, ST4).
//
// shoot.mjs MEASURES every scenario — sideways overflow, a page taller than its
// content (F69's `verticalRunawayPx`), a text column narrower than a word
// (F69's `narrowText`), RPCs with no fixture, uncaught page errors — but the
// matrix was manual, so a measurement only helped when someone ran it and read
// the report. `node shoot.mjs --ci` shoots the subset below in CI and fails on
// any of them. CommonJS so the Node harness can drive `ciVerdict` directly.
'use strict';

// A page taller than its visible content by more than this is a runaway, not a
// margin (F67's escaped separator made one 8,245px tall for a 900px window).
const RUNAWAY_PX = 200;

// The CI subset: every tool, at the widths where its layout defects have lived
// (390px phone, the 360/480 pop-out), plus the wide reader the F67 runaway was
// found on. Names are EXACT — a name that matches no scenario fails the run
// rather than shooting nothing and passing.
const CI_SCENARIOS = [
  'handbook-home-light-mobile',     // HB1.4: the handbook app's frame
  'handbook-home-light-tablet',     // F65 (cycle 26): 800px — the rail still on screen, the hero folded
  'handbook-search-light-tablet',
  'handbook-search-light-mobile',
  'handbook-section-light-wide',
  'handbook-section-light-desktop', // 26post R5: the reading column centred at 1920px
  'handbook-people-dark-mobile',    // HB2.1: the people view
  'handbook-quiz-take-light-mobile', // HB3.2: a quiz sitting
  'handbook-training-dark-mobile',  // HB3.3: My training + Team training
  'handbook-progress-dark-mobile',  // HB3.4: the per-person progress table
  'handbook-saved-dark-mobile',     // HB2.2: bookmarks and notes
  'handbook-display-light-mobile',  // HB2.3: the Display panel
  'clock-light-mobile',
  'clock-light-wide',
  'manage-light-mobile',
  'manage-periodic-light-mobile',
  'timeoff-light-mobile',
  'cn-log-light-mobile',
  'cn-log-light-compact-sm',
  'cn-history-light-mobile',
  'cn-log-handbook-strip-light-mobile',
  'metrics-light-mobile',
  'metrics-team-light-mobile',
  'spanish-light-mobile',
  'deptreq-looks-light-mobile',
  'intake-light-mobile',
  'intake-card-two-dark-mobile',    // cycle 26 F21 + FV1: two card suggestions, each with its own boxes and buttons, at 390px
  'training-team-light-wide',       // cycle 26 FW6: Team Training — it had no fixture, so it was never shot
  'reference-light-mobile',
  'reference-drawer-light-compact',
  'reference-manual-light-wide',
  'reference-manual-light-tablet',          // cycle 26: 800px — Reference folded at the shell's breakpoint, the reader the column
  'reference-manual-chapend-light-mobile',  // cycle 26: the chapter-end cards, one to a row when the reader is narrow
  'reference-manual-polish-light-mobile',
  'reference-manual-diagram-light-mobile',
  'training-light-mobile',
  'coaching-light-mobile',
  'qa-queue-light-mobile',
  'admin-system-light-mobile',
  'admin-config-light-mobile',
  'admin-config-scrolled-light-wide',   // Cycle 28 F92: the jump bar clear of the tool tab strip (`covered`)
  'qa-queue-actions-light-laptop', // F93 (Cycle 28): 1100px — the queue's row actions pinned, in reach
  'manage-punches-light-laptop',   // F93: Team Punches' edit pencil pinned
  'admin-team-light-laptop',       // F93: Team Members folds by its own width
];

// Findings that are KNOWN and owned elsewhere, each with its reason. The list
// only shrinks: an entry whose finding no longer fires fails the run too, so a
// fix cannot leave a stale excuse behind for the next regression to hide under.
//
// An entry is { scenario, kind, match, reason }. `match` is REQUIRED (cycle 26
// F69): a piece of the finding's own detail line — the element and its text.
// Entries were matched by scenario and kind alone, so the one there has been
// (a masthead index squeezed at 390px) excused ANY squeezed column on that
// screen, including the next one. An entry with no `match` excuses nothing and
// is reported stale.
const KNOWN = [];   // cycle 26: the one entry (the masthead index at 390px) is fixed — the masthead is a size container now

// The lines of a page's console that are a broken page, not noise: an uncaught
// error, or a harness hook (enterTool, a scenario's post hook) that threw —
// after which the page is NOT on the screen the scenario names.
const BROKEN_PAGE = /^PAGEERROR: |threw: /;
function pageErrorsOf(errors) {
  return (errors || []).filter((e) => BROKEN_PAGE.test(String(e)));
}
// What a report keeps of a page's console, at most `max` lines — the broken-
// page lines FIRST (F69). They were sliced with the rest, first come first
// kept, so eight console.error lines ahead of an uncaught error cut the one
// line the gate reads, and the scenario passed.
function keepErrors(errors, max) {
  const all = Array.from(new Set(errors || []));
  const broken = pageErrorsOf(all);
  return broken.concat(all.filter((e) => !BROKEN_PAGE.test(String(e)))).slice(0, Math.max(max, broken.length));
}

function findingsOf(r) {
  const out = [];
  if (r.overflowPx > 0) out.push({ kind: 'overflow', detail: '+' + r.overflowPx + 'px sideways' });
  if (r.verticalRunawayPx > RUNAWAY_PX) out.push({ kind: 'runaway', detail: '+' + r.verticalRunawayPx + 'px past the content' });
  (r.narrowText || []).forEach((n) => out.push({ kind: 'narrowText', detail: n.tag + ' ' + n.w + 'px "' + n.text + '"' }));
  // Cycle 26 F65: a box its scenario says must be usable (shoot.mjs `minWidth`) is narrower than it needs, or gone.
  (r.tooNarrow || []).forEach((n) => out.push({ kind: 'tooNarrow', detail: n.sel + ' ' + (n.w === null ? 'not found' : n.w + 'px') + ' (needs ' + n.min + 'px)' }));
  // 26post R5: a box its scenario says sits centred (shoot.mjs `centred`) is off its parent's centre, or gone.
  (r.offCentre || []).forEach((n) => out.push({ kind: 'offCentre', detail: n.sel + ' ' + (n.off === null ? 'not found' : (n.off > 0 ? '+' : '') + n.off + 'px off centre') }));
  // Cycle 28 Batch 8: a box its scenario says must be in reach (shoot.mjs `uncovered`) is under something else, cut off, or gone.
  (r.covered || []).forEach((n) => out.push({ kind: 'covered', detail: n.sel + ' ' + (n.by === null ? 'not found' : 'under ' + n.by) }));
  // F84 (Cycle 28): the second shot scrolled something and still came out as the first — half the screen unphotographed.
  if (r.bottom && r.bottom.same) out.push({ kind: 'bottomSame', detail: 'the -bottom shot is the main shot (' + r.bottom.what + ' moved ' + r.bottom.moved + 'px)' });
  (r.missing || []).forEach((m) => out.push({ kind: 'missingFixture', detail: m }));
  pageErrorsOf(r.errors).forEach((e) => out.push({ kind: 'pageError', detail: e.slice(0, 160) }));
  return out;
}

// Cycle 26 — the contrast sweep's verdict for one scenario (contrast.cjs). Text
// the sweep could not judge (over an image) is not a finding; it is counted in
// the report so "nothing low" is never read as "everything checked".
function contrastFindings(r) {
  const c = r && r.contrast;
  if (!c) return [{ kind: 'contrast', detail: 'not measured' }];
  return (c.low || []).map((l) => ({ kind: 'contrast',
    detail: l.el + ' ' + l.ratio + ':1 (needs ' + l.need + ') ' + l.fg + ' on ' + l.bg + ' "' + l.text + '"' }));
}

// { ok, failures: [{scenario, kind, detail}], stale: [KNOWN entries that did
// not fire], unshot: [subset names absent from the report] }
function ciVerdict(report, subset, known) {
  const byName = new Map(report.map((r) => [r.name, r]));
  const unshot = subset.filter((n) => !byName.has(n));
  const failures = [];
  const fired = new Set();
  subset.forEach((name) => {
    const r = byName.get(name);
    if (!r) return;
    findingsOf(r).forEach((f) => {
      const k = known.findIndex((x) => x.scenario === name && x.kind === f.kind && !!x.match && f.detail.indexOf(x.match) >= 0);
      if (k >= 0) fired.add(k);
      else failures.push({ scenario: name, kind: f.kind, detail: f.detail });
    });
  });
  const stale = known.filter((x, i) => !fired.has(i));
  return { ok: !failures.length && !stale.length && !unshot.length, failures, stale, unshot };
}

// The axe run's verdict for one scenario (F69): its violations and contrast
// findings — and a page that broke. A scenario whose navigation hook threw
// stayed on Home; axe then checked Home, found nothing, and the scenario the
// report names was called clean without having been drawn.
function axeFailures(r) {
  const out = pageErrorsOf(r && r.errors).map((e) => ({ kind: 'pageError', detail: String(e).slice(0, 160) }));
  ((r && r.violations) || []).forEach((v) => out.push({ kind: 'axe', detail: v.id + ' (' + v.impact + ', ' + v.nodes + ')  ' + (v.targets || []).join(' | ') }));
  return out.concat(contrastFindings(r));
}

// F84 (Cycle 28) — run IN THE PAGE (page.evaluate), so it is self-contained:
// scroll the box a reader would scroll to its end, for the matrix's second
// ("-bottom") shot. The box is a scroller inside the topmost open dialog when
// one is open (the dialog is what the reader is looking at), else the largest
// scroller on screen, the page itself counted at the window's size. A box
// scrolls when its content runs more than 8px past its height and its
// overflow-y lets it; it counts only while it is on screen. Returns
// { what, moved } — what was scrolled and by how many pixels — or null when
// nothing on the screen scrolls (no second shot is worth taking).
function scrollToBottom() {
  var W = window.innerWidth, H = window.innerHeight;
  var seen = function (r) { return Math.max(0, Math.min(r.right, W) - Math.max(r.left, 0)) * Math.max(0, Math.min(r.bottom, H) - Math.max(r.top, 0)); };
  var shown = function (el) { var cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden'; };
  var name = function (el) {
    var cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/)[0] : '';
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : (cls ? '.' + cls : ''));
  };
  // A candidate is a scroller with room LEFT below what is shown: one a hook has
  // already scrolled to its end has nothing more to show, and a second shot of it
  // would only repeat the first (it is still counted as a scroller, so the page
  // behind an open dialog is never scrolled in its place).
  var cands = [], scrollers = [];
  var page = document.scrollingElement || document.documentElement;
  if (page.scrollHeight - H > 8) {
    scrollers.push(page);
    if (page.scrollHeight - H - window.scrollY > 8) cands.push({ el: page, area: W * H, page: true });
  }
  var all = document.body ? document.body.getElementsByTagName('*') : [];
  for (var i = 0; i < all.length; i++) {
    var el = all[i];
    if (el.scrollHeight - el.clientHeight <= 8) continue;
    var cs = getComputedStyle(el);
    if (!/^(auto|scroll|overlay)$/.test(cs.overflowY) || !shown(el)) continue;
    var a = seen(el.getBoundingClientRect());
    if (a <= 1600) continue;
    scrollers.push(el);
    if (el.scrollHeight - el.clientHeight - el.scrollTop > 8) cands.push({ el: el, area: a });
  }
  var dialogs = Array.prototype.filter.call(document.querySelectorAll('.overlay, [role="dialog"], dialog[open]'), function (d) {
    return !d.hidden && shown(d) && seen(d.getBoundingClientRect()) > 1600;
  });
  // The LAST in the document paints on top: a reopened overlay moves to the end of <body> (g100, SH-01).
  var top = dialogs.length ? dialogs[dialogs.length - 1] : null;
  var pool = top ? cands.filter(function (c) { return !c.page && top.contains(c.el); }) : [];
  // A dialog whose own scroller is at its end shows its bottom already; a dialog
  // with no scroller of its own leaves the shot to the largest scroller —
  // unless it hides the whole window (FO-28-83): then scrolling what is behind
  // it can only repeat the first shot, and the dialog, all on screen, is its own
  // bottom. "Hides" = a box of its own, opaque, over every edge of the window (a
  // backdrop is see-through; computed colours write an alpha only below 1).
  if (!pool.length && top && scrollers.some(function (el) { return el !== page && top.contains(el); })) return null;
  var hides = function (el) {
    var r = el.getBoundingClientRect(), bg = getComputedStyle(el).backgroundColor;
    return r.left <= 1 && r.top <= 1 && r.right >= W - 1 && r.bottom >= H - 1 && !!bg && !/^rgba|\/|transparent/.test(bg) && shown(el);
  };
  if (!pool.length && top && (hides(top) || Array.prototype.some.call(all, function (el) { return top.contains(el) && hides(el); }))) return null;
  if (!pool.length) pool = cands;
  if (!pool.length) return null;
  pool.sort(function (x, y) { return y.area - x.area; });
  var t = pool[0];
  var before = t.page ? window.scrollY : t.el.scrollTop;
  if (t.page) window.scrollTo(0, page.scrollHeight); else t.el.scrollTop = t.el.scrollHeight;
  var after = t.page ? window.scrollY : t.el.scrollTop;
  return { what: t.page ? 'the page' : name(t.el), moved: Math.round(after - before) };
}

module.exports = { RUNAWAY_PX, CI_SCENARIOS, KNOWN, findingsOf, ciVerdict, contrastFindings, pageErrorsOf, keepErrors, axeFailures, scrollToBottom };
