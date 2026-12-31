// ════════════════════════════════════════════════════════════════════════════
//  UMS TEAM TOOLS — 70_kb.js
//  Reference / Knowledge Base: the article store, search, the drawer, the Drive
//  converters and the insurance-payor lookup.
//
//  ONE Apps Script project, ONE global scope: these files are the SERVER, in
//  the load order `web-app/.clasp.json` filePushOrder declares. Batch F2 split
//  them out of Code.js as a MOVE — every declaration below is byte-identical to
//  the one it replaced, and the SPLIT-MANIFEST pin proves it.
// ════════════════════════════════════════════════════════════════════════════

/** ADMIN-gated (Phase A) — `callerEmp.isAdmin`, not `isManager`; the doc
 *  claimed the wrong tier for a whole cycle while the code refused every
 *  manager who is not also an admin (F-26). KB AI settings: the daily
 *  org-wide spend cap (USD) + the vendor model. Persists Script Properties
 *  KB_AI_DAILY_CAP / KB_AI_MODEL; AdminConfigChange audit row (INV-57
 *  family; same single-property-write pattern as the sibling saves). The
 *  model must be a KB_AI_MODEL_PRICES key so the cap accounting always has
 *  real rates. The API key itself is NEVER set or returned through any
 *  endpoint — set Script Property KB_AI_API_KEY in the Apps Script editor. */
function saveKbAiSettings(settings, baseline) {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isAdmin) return { success: false, error: 'Admin access required.' };
    settings = settings || {};
    const cap = parseFloat(settings.dailyCap);
    if (!isFinite(cap) || cap < 0 || cap > 100) {
      return { success: false, error: 'Daily cap must be a number between 0 and 100 (USD).' };
    }
    const model = String(settings.model || '').trim();
    if (!KB_AI_MODEL_PRICES[model]) {
      return { success: false, error: 'Unknown model: ' + (model || '(blank)') + '. Pick one of: ' + Object.keys(KB_AI_MODEL_PRICES).join(', ') };
    }
    // F15 (Cycle 28): the cap and the model are merged by field, so one admin's
    // cap change does not put back the model another admin chose meanwhile.
    const w = adminCfgSave_('kbAi', { dailyCap: cap, model: model }, baseline, { merge: 'map',
      current: function () { const c = getKbAiConfig_(); return { dailyCap: c.dailyCap, model: c.model }; },
      write: function (v) {
        const props = PropertiesService.getScriptProperties();
        props.setProperty('KB_AI_DAILY_CAP', String(v.dailyCap));
        props.setProperty('KB_AI_MODEL', String(v.model));
      } });
    if (w.refusal) return w.refusal;
    writeAuditLog_(callerEmp, 'AdminConfigChange', '', '', false, 0,
      'Updated KB AI settings: dailyCap=$' + w.value.dailyCap + '; model=' + w.value.model, callerEmp.email);
    return { success: true, value: w.value, stamp: w.stamp, merged: w.merged };
  } catch (err) { return { success: false, error: err.message }; }
}
/** Pure (Node-pinned) — KB row tone: warn when the item is review-due (last
 *  review/edit age ≥ dueDays, or never reviewed/edited), else neutral. Mirrors
 *  the kbGetReviewDue staleness rule (INV-126). */
function adminKbReviewTone_(ageDays, dueDays) {
  if (ageDays == null) return 'warn';
  return ageDays >= dueDays ? 'warn' : '';
}
function kbRowStatus_(v) { return String(v || '').trim().toLowerCase() === KB_STATUS_DRAFT ? KB_STATUS_DRAFT : KB_STATUS_PUBLISHED; }
function getKbSS_() {
  if (typeof _TEST_OVERRIDE_KB_SS_ID !== 'undefined' && _TEST_OVERRIDE_KB_SS_ID) {
    return SpreadsheetApp.openById(_TEST_OVERRIDE_KB_SS_ID);
  }
  const id = PropertiesService.getScriptProperties().getProperty('KB_SS_ID') || CONFIG.KB.SS_ID;
  return SpreadsheetApp.openById(id);
}
function getOrCreateKbSheet_() {
  const ss = getKbSS_();
  let sheet = ss.getSheetByName(CONFIG.KB.TAB);
  if (!sheet) {
    sheet = ss.insertSheet(CONFIG.KB.TAB);
    sheet.appendRow(sheetSafeRow_(KB_HEADERS));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, KB_HEADERS.length).setFontWeight('bold');
  } else {
    // #4 back-compat — widen the header row if new trailing columns
    // (ReviewedAt/ReviewedBy) were appended to KB_HEADERS since this sheet was
    // provisioned. Code indexes by the KB enum so header names are decorative,
    // but this keeps the sheet self-documenting. One-time + self-healing (the
    // guard passes once migrated) — same "provision on first touch" pattern as
    // getCallNotesSheet_.
    const hdr = sheet.getRange(1, 1, 1, KB_HEADERS.length).getValues()[0];
    if (String(hdr[KB_HEADERS.length - 1]) !== KB_HEADERS[KB_HEADERS.length - 1]) {
      sheet.getRange(1, 1, 1, KB_HEADERS.length).setValues(sheetSafeRows_([KB_HEADERS])).setFontWeight('bold');
    }
  }
  return sheet;
}
function invalidateKbCache_() {
  try { CacheService.getScriptCache().remove(KB_CACHE_KEY); } catch (_) {}
  // Phase A — bump the AI-guidance generation salt so cached guidance built
  // on the pre-edit KB content stops being served (the cache key embeds it).
  try {
    const p = PropertiesService.getScriptProperties();
    const g = parseInt(p.getProperty(KB_AI_GEN_PROP) || '0', 10) || 0;
    p.setProperty(KB_AI_GEN_PROP, String(g + 1));
  } catch (_) {}
}
// Parse a Google Drive/Docs/Sheets share URL into { kind, fileId }. kind ∈
// doc | sheet | file. Returns null when no file id can be extracted.
function kbParseDriveUrl_(url) {
  const u = String(url || '').trim();
  if (!u) return null;
  let m;
  if ((m = u.match(/docs\.google\.com\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/))) return { kind: 'sheet', fileId: m[1] };
  if ((m = u.match(/docs\.google\.com\/document\/d\/([a-zA-Z0-9_-]+)/)))     return { kind: 'doc',   fileId: m[1] };
  if ((m = u.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/)))        return { kind: 'file',  fileId: m[1] };
  if ((m = u.match(/[?&]id=([a-zA-Z0-9_-]+)/)))                              return { kind: 'file',  fileId: m[1] };
  return null;
}
function kbEmbedUrl_(kind, fileId) {
  const id = encodeURIComponent(String(fileId || ''));
  if (kind === 'sheet') return 'https://docs.google.com/spreadsheets/d/' + id + '/preview';
  if (kind === 'file')  return 'https://drive.google.com/file/d/' + id + '/preview';
  return 'https://docs.google.com/document/d/' + id + '/preview';
}
function kbOpenUrl_(kind, fileId) {
  const id = encodeURIComponent(String(fileId || ''));
  if (kind === 'sheet') return 'https://docs.google.com/spreadsheets/d/' + id + '/edit';
  if (kind === 'file')  return 'https://drive.google.com/file/d/' + id + '/view';
  return 'https://docs.google.com/document/d/' + id + '/edit';
}
// ── Rep-callable reads (require an enrolled employee; read-only) ──────────
function getReferenceTree() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const cache = CacheService.getScriptCache();
    let cached = null;
    try { cached = cache.get(KB_CACHE_KEY); } catch (_) {}
    // The cache holds ALL items (incl. drafts, each tagged with status); the
    // draft filter is applied per-viewer below so one cache blob serves both.
    const filterForViewer = function (all) {
      return emp.isAdmin ? all : all.filter(function (it) { return it.status !== KB_STATUS_DRAFT; });
    };
    if (cached) {
      const o = JSON.parse(cached);
      return { items: filterForViewer(o.items || []), isManager: !!emp.isManager, isAdmin: !!emp.isAdmin };
    }
    const sheet = getOrCreateKbSheet_();
    const last = sheet.getLastRow();
    const items = [];
    if (last >= 2) {
      const rows = sheet.getRange(2, 1, last - 1, KB_HEADERS.length).getValues();
      rows.forEach(function (r) {
        if (!r[KB.ID]) return;
        items.push({
          id: String(r[KB.ID]), department: String(r[KB.DEPARTMENT] || 'General'),
          title: String(r[KB.TITLE] || '(untitled)'), type: String(r[KB.TYPE] || 'article'),
          driveKind: String(r[KB.DRIVE_KIND] || ''), sortOrder: Number(r[KB.SORT_ORDER] || 0),
          status: kbRowStatus_(r[KB.STATUS]),   // #4 — 'published' | 'draft'
        });
      });
    }
    items.sort(function (a, b) { return kbDeptCompare_(a.department, b.department) || (a.sortOrder - b.sortOrder) || kbNaturalCompare_(a.title, b.title); });
    try { cache.put(KB_CACHE_KEY, JSON.stringify({ items: items }), KB_CACHE_TTL); } catch (_) {}
    return { items: filterForViewer(items), isManager: !!emp.isManager, isAdmin: !!emp.isAdmin };
  } catch (err) { return { error: err.message }; }
}
function getReferenceItem(id) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    id = String(id || '').trim();
    const sheet = getOrCreateKbSheet_();
    const last = sheet.getLastRow();
    if (last < 2) return { error: 'Not found.' };
    // Cycle-9 L-22: id-column scan + ONE full-row fetch (the getWhatsNew /
    // kbMarkReviewed pattern) — this is the HOTTEST KB path (reader, drawer,
    // training reader, every search Open-¶ jump) and the old full-tab read
    // pulled all 13 columns of every row incl. every article's BodyMd, read
    // volume that grew with total KB body size × opens.
    const ids = sheet.getRange(2, KB.ID + 1, last - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) !== id) continue;
      const row = sheet.getRange(i + 2, 1, 1, KB_HEADERS.length).getValues()[0];
      // #4 — a draft is invisible to reps/non-admins (indistinguishable from
      // not-found so its existence doesn't leak).
      const status = kbRowStatus_(row[KB.STATUS]);
      if (status === KB_STATUS_DRAFT && !emp.isAdmin) return { error: 'Not found.' };
      const type = String(row[KB.TYPE] || 'article');
      const base = { id: id, title: String(row[KB.TITLE] || ''), department: String(row[KB.DEPARTMENT] || ''), status: status };
      if (type === 'embed') {
        const kind = String(row[KB.DRIVE_KIND] || 'doc');
        const fid = String(row[KB.DRIVE_FILE_ID] || '');
        base.type = 'embed'; base.driveKind = kind; base.embedUrl = kbEmbedUrl_(kind, fid); base.openUrl = kbOpenUrl_(kind, fid);
        return base;
      }
      base.type = 'article'; base.bodyMd = String(row[KB.BODY_MD] || '');
      return base;
    }
    return { error: 'Not found.' };
  } catch (err) { return { error: err.message }; }
}
/** Shared anchor slug — MUST stay identical to the client `kbSlug_` in
 *  kb/script_kb.html (kbMd_ stamps id="kb-h-<slug>" on headings; search
 *  results carry the server-computed anchor for the jump-to-section link).
 *  The entity de-escape keeps the two identical even though the client slugs
 *  ESCAPED source (kbMd_ escapes &/</> up front) while the server slugs raw
 *  markdown. Pinned by a Node parity test. */
function kbSlug_(text) {
  return String(text || '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
/** PURE: split article markdown into heading-delimited sections —
 *  [{heading, anchor, md}]. `md` EXCLUDES its heading line (chunk cards
 *  render the heading separately). The preamble before the first heading is
 *  a section with heading ''. Headings inside ``` fences don't split (kbMd_
 *  masks fences before its heading rule — same contract). Duplicate-heading
 *  anchors dedupe with -2/-3… in document order, matching kbMd_'s ids. */
function kbSplitSections_(bodyMd) {
  const lines = String(bodyMd || '').split(/\r?\n/);
  const sections = [];
  let cur = { heading: '', anchor: '', md: [] };
  let inFence = false;
  const seen = {};
  const push = function () {
    if (cur.heading || cur.md.join('\n').trim()) {
      sections.push({ heading: cur.heading, anchor: cur.anchor, md: cur.md.join('\n').trim() });
    }
  };
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (/^\s*```/.test(ln)) inFence = !inFence;
    const h = !inFence && ln.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      push();
      let anchor = kbSlug_(h[2]);
      if (anchor) {
        seen[anchor] = (seen[anchor] || 0) + 1;
        if (seen[anchor] > 1) anchor += '-' + seen[anchor];
      }
      cur = { heading: h[2].trim(), anchor: anchor, md: [] };
    } else {
      cur.md.push(ln);
    }
  }
  push();
  return sections;
}
/** PURE: cap a chunk at a paragraph boundary; repair an odd fence count so a
 *  truncated chunk never renders a runaway <pre>. */
function kbChunkTruncate_(md, cap) {
  md = String(md || '');
  cap = cap || KB_CHUNK_MAX_CHARS;
  if (md.length <= cap) return { md: md, truncated: false };
  let cut = md.lastIndexOf('\n\n', cap);
  if (cut < cap * 0.4) cut = cap;

  // A FENCED BLOCK IS ATOMIC. Cutting inside one used to leave an odd fence,
  // which was "repaired" by appending a closing ``` — turning a half block
  // into a SYNTACTICALLY VALID one. That is the worst outcome available: a
  // truncated ```roster rendered as a confident interactive directory missing
  // 4 of 14 teams (reported "40 people" for a 46-person roster), and a
  // truncated ```snippet would hand a rep a canned response to copy that
  // silently stops mid-sentence. Prose can be cut with a "continues in the
  // article" note; these cannot.
  const opens = [];
  const fenceRe = /^[ \t]*```/gm;
  let m;
  while ((m = fenceRe.exec(md)) !== null) opens.push(m.index);
  let inFence = -1;                       // index of the fence open we are inside
  for (let i = 0; i + 1 < opens.length; i += 2) {
    if (opens[i] < cut && cut <= opens[i + 1]) { inFence = i; break; }
  }
  if (inFence >= 0) {
    const closeIdx = opens[inFence + 1];
    const endOfFence = md.indexOf('\n', closeIdx);
    const whole = endOfFence < 0 ? md.length : endOfFence;
    // Prefer keeping the block WHOLE, bounded so one enormous fence cannot
    // blow the payload; otherwise stop before it started.
    cut = (whole <= cap * KB_CHUNK_FENCE_OVERAGE) ? whole : opens[inFence];
  }
  let out = md.substring(0, cut).trim();
  // DISTINCT CASE: a fence the SOURCE never closes. Truncation did not break
  // that — the article did — so the old repair still applies, and without it
  // the stray ``` renders as literal text.
  if ((out.match(/^[ \t]*```/gm) || []).length % 2 === 1) out += '\n```';
  return { md: out, truncated: cut < md.length };
}
/** PURE: weighted token score for one section. 0 unless the section's own
 *  text (heading or body) matches at least one token — a title-only match
 *  must NOT flood every section of that doc into the results (the caller
 *  emits a single doc-level hit for that case instead).
 *  Weights (operator 2026-08-17 rebalance — with a growing KB the old flat
 *  weights let every section of a title-matching doc outrank the one section
 *  actually ABOUT the query; a 2-token title bonus alone, +6 on each of its
 *  sections, tied or beat a section matching the whole query in its text):
 *   - per token, best location: heading +2, body +1 (unchanged)
 *   - DENSITY: extra body occurrences +1 each, capped +2 per token — a
 *     section about the topic outranks one mentioning it in passing
 *   - COVERAGE: (distinct section-matched tokens − 1) × 3 — matching MORE of
 *     the query dominates matching one word anywhere (deliberately counts
 *     matched tokens rather than requiring the full set, so synonym-expanded
 *     tokens the author never typed can't make full coverage unreachable)
 *   - title: +3 per matching token CAPPED at +4 total — a doc-level signal,
 *     not a per-section one (the uncapped form was the flooding mechanism;
 *     the doc-level title-only hit in searchReference stays uncapped, since
 *     "the doc named exactly this" belongs at the top)
 *   - exact phrase in heading/body: +3 (was +2 — a typed phrase appearing
 *     verbatim is the strongest content signal the scorer sees) */
function kbSearchScore_(tokens, q, titleLc, headLc, bodyLc) {
  let score = 0;
  let matched = 0;
  tokens.forEach(function (t) {
    // Bounded occurrence count in the body (cap 4 — density tops out below).
    // M5b: through kbTermCount_, so a stem counts when the word itself is absent.
    const cnt = kbTermCount_(t, bodyLc, 4);
    const headHit = kbTermCount_(t, headLc, 1) > 0;
    if (headHit) { score += 2; matched++; }
    else if (cnt > 0) { score += 1; matched++; }
    else return;
    // A heading-matched token's body occurrences are ALL extra signal; a
    // body-matched token's first occurrence already scored above.
    score += Math.min(headHit ? cnt : cnt - 1, 2);
  });
  if (!matched) return 0;
  score += (matched - 1) * 3;
  let title = 0;
  tokens.forEach(function (t) { if (kbTermCount_(t, titleLc, 1) > 0) title += 3; });
  score += Math.min(title, 4);
  if (q.length >= 4 && (headLc.indexOf(q) >= 0 || bodyLc.indexOf(q) >= 0)) score += 3;
  return score;
}
// ── Batch M5b — search that finds the words a rep actually types ────────────
// A query word still matches as a SUBSTRING (so "pap" finds "cpap", as it
// always has). When the word itself is absent, its STEM matches too — but only
// at the START of a word, so "rental" finds "rented" and never "current".
// The stemmer is deliberately light: it strips one common ending, never below
// four letters, and leaves anything with a digit (codes) or a space (glossary
// phrases) alone.
const KB_STEM_SUFFIXES = ['ations', 'ation', 'ings', 'ing', 'ies', 'ied', 'ers', 'er', 'ed', 'es', 'al', 'y', 's', 'e'];   // no '-ly': it read "supply" as "supp"
/** PURE (Node-pinned) — the stem a word shares with its forms: "delivered",
 *  "delivery", "deliveries" → "deliver"; "denied", "denial" → "deni". */
function kbStem_(t) {
  t = String(t || '');
  if (t.length <= 4 || /[^a-z]/.test(t)) return t;
  for (let i = 0; i < KB_STEM_SUFFIXES.length; i++) {
    const x = KB_STEM_SUFFIXES[i];
    if (t.length - x.length >= 4 && t.slice(-x.length) === x) return t.slice(0, -x.length);
  }
  return t;
}
/** PURE (Node-pinned) — how often a query term occurs in (lower-cased) text,
 *  capped: the term as a substring, or — only when that finds nothing — its
 *  stem at a word start. */
function kbTermCount_(t, text, cap) {
  let cnt = 0;
  // A WHOLE-WORD term ('=' + word — a glossary abbreviation the query's phrase
  // brought in): "par" for "prior authorization request" must not match "part".
  if (t.charAt(0) === '=') {
    const w = new RegExp('(?:^|[^a-z0-9])' + t.slice(1).replace(/[^a-z0-9]/g, '') + '(?![a-z0-9])', 'g');
    while (cnt < cap && w.exec(text)) cnt++;
    return cnt;
  }
  let at = text.indexOf(t);
  while (at >= 0 && cnt < cap) { cnt++; at = text.indexOf(t, at + t.length); }
  if (cnt) return cnt;
  const st = kbStem_(t);
  if (st === t) return 0;
  const re = new RegExp('(?:^|[^a-z0-9])' + st, 'g');
  while (cnt < cap && re.exec(text)) cnt++;
  return cnt;
}
/** PURE — the terms a result set was matched on, for the client's marks:
 *  every token (synonyms and phrases included) and each differing stem. */
function kbSearchTerms_(tokens) {
  const out = [];
  tokens.forEach(function (t) {
    t = t.charAt(0) === '=' ? t.slice(1) : t;
    if (out.indexOf(t) < 0) out.push(t);
    const st = kbStem_(t);
    if (st !== t && out.indexOf(st) < 0) out.push(st);
  });
  return out;
}

/** PURE (Node-pinned) — M5b: the glossary's abbreviations, matched as PHRASES.
 *  An abbreviation in the query brings in its expansion as ONE phrase token
 *  ("ABN" → "advance beneficiary notice" — never "notice" on its own); the
 *  expansion typed in the query brings in the abbreviation as a WHOLE WORD
 *  (three letters or more — a two-letter one is too common a fragment). A
 *  two-letter all-letter term ("ME", "PA") counts only when typed in its own
 *  capitals, so "call me back" is not about a Mobility Evaluation — the rule
 *  kbGlossaryAnnotate_ applies to acronyms. Capped at `max` tokens. */
function kbExpandGlossaryTokens_(tokens, rawQuery, pairs, max) {
  const raw = String(rawQuery || ''), q = raw.toLowerCase();
  (Array.isArray(pairs) ? pairs : []).forEach(function (p) {
    if (tokens.length >= max || !Array.isArray(p)) return;
    const term = String(p[0] || ''), t = term.toLowerCase(), exp = String(p[1] || '').toLowerCase().trim();
    if (!t || !exp) return;
    const typed = (term.length <= 2 && /^[A-Za-z]+$/.test(term))
      ? new RegExp('(?:^|[^A-Za-z0-9])' + term + '(?![A-Za-z0-9])').test(raw)
      : tokens.indexOf(t) >= 0;
    if (typed) { if (tokens.indexOf(exp) < 0) tokens.push(exp); return; }
    if (t.length >= 3 && q.indexOf(exp) >= 0 && tokens.indexOf(t) < 0 && tokens.indexOf('=' + t) < 0) tokens.push('=' + t);
  });
  return tokens;
}
/** PURE (Node-pinned) — M5b: the call router joins search. A router row
 *  whose CALLER PHRASE matches the query ("where is my equipment" → "Where is
 *  my equipment?") becomes a hit on each of its targets the caller can see
 *  (`visible` — id → {title, department, status}; a rep never gets a draft),
 *  headed "The caller said “…”", its answer as the chunk, landing on the
 *  target's anchor. A row counts only when most of the typed words
 *  (KB_ROUTER_MATCH_SHARE of `baseTokens`, the query before any synonym) are
 *  in its phrase or answer AND at least one is in the phrase itself — the
 *  router is curated for exactly this question, so a match ranks it
 *  KB_ROUTER_BONUS above the same words in an article. */
function kbRouterSearchHits_(router, tokens, baseTokens, q, visible) {
  const out = [];
  (Array.isArray(router) ? router : []).forEach(function (r) {
    if (!r || !Array.isArray(r.t)) return;
    const phrase = String(r.q || '').toLowerCase(), answer = String(r.a || '').toLowerCase();
    if (!phrase) return;
    let inPhrase = 0, inEither = 0;
    baseTokens.forEach(function (t) {
      const p = kbTermCount_(t, phrase, 1) > 0;
      if (p) inPhrase++;
      if (p || kbTermCount_(t, answer, 1) > 0) inEither++;
    });
    if (!inPhrase || inEither < Math.ceil(baseTokens.length * KB_ROUTER_MATCH_SHARE)) return;
    const score = kbSearchScore_(tokens, q, '', phrase, answer) + KB_ROUTER_BONUS;
    r.t.forEach(function (t) {
      const v = t && visible[t.id];
      if (!v) return;
      out.push({ id: t.id, title: v.title, department: v.department, type: 'article', status: v.status,
        heading: 'The caller said \u201c' + String(r.q) + '\u201d', anchor: String(t.anchor || ''),
        chunkMd: String(r.a || ''), truncated: false, score: score, snippet: String(r.a || '').substring(0, 120), router: true });
    });
  });
  return out;
}

// ── Batch M5b — the section index, cached ───────────────────────────────────
// Every search used to read the WHOLE KB tab (every body) and split every
// article into sections again. The index — each row's id, title, part, type,
// status and sections — is built once and cached in CacheService, in pieces
// (one cache value holds 100 KB), under a key made of:
//   · the KB GENERATION (KB_AI_GEN_PROP), which invalidateKbCache_ bumps and
//     EVERY writer of the KB tab calls — a derived net (M5b-I2) finds each
//     writer in the server source and fails the build on one that does not;
//   · a hash of the index builder's and splitter's own SOURCE, because the
//     script cache is shared by every deployment (g157): a deployment whose
//     code builds a different index can never read another's;
//   · and a short TTL (KB_INDEX_TTL), for an edit made by hand in the sheet,
//     which no writer sees.
// Drafts are in the index; the caller's visibility is applied per search.
/** The KB generation — bumped by invalidateKbCache_ on every KB-tab write. */
function kbGeneration_() {
  try { return String(PropertiesService.getScriptProperties().getProperty(KB_AI_GEN_PROP) || '0'); } catch (e) { return '0'; }
}
/** PURE (Node-pinned) — the KB rows as search reads them. */
function kbBuildSearchIndex_(rows) {
  const out = [];
  (rows || []).forEach(function (r) {
    if (!r[KB.ID]) return;
    const type = String(r[KB.TYPE] || 'article');
    out.push({ id: String(r[KB.ID]), title: String(r[KB.TITLE] || ''), department: String(r[KB.DEPARTMENT] || ''), type: type,
      status: kbRowStatus_(r[KB.STATUS]), sections: type === 'embed' ? [] : kbSplitSections_(String(r[KB.BODY_MD] || '')) });
  });
  return out;
}
/** PURE (Node-pinned) — a short, stable hash of a string (FNV-1a, hex). */
function kbHashStr_(s) {
  let h = 0x811c9dc5;
  s = String(s);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return ('0000000' + h.toString(16)).slice(-8);
}
/** The cache key prefix: the code that shapes the index, and the generation.
 *  Seams F18 (cycle 24): EVERY function the builder reaches, kbSlug_ included
 *  (kbSplitSections_ names each section's anchor with it) — a deploy that
 *  changed only the slug served the old anchors from cache. Pinned against the
 *  builder's call closure, so a new helper cannot be left out. */
function kbSearchIndexKey_() {
  return KB_INDEX_CACHE_PREFIX + kbHashStr_(String(kbBuildSearchIndex_) + String(kbSplitSections_) + String(kbRowStatus_) +
    String(kbSlug_)) + ':' + kbGeneration_() + ':';
}
/** The section index: from the cache when every piece is there, else built
 *  from the KB tab and cached. A cache failure only costs a sheet read. */
function kbSearchIndex_() {
  const cache = CacheService.getScriptCache();
  const base = kbSearchIndexKey_();
  try {
    const n = parseInt(cache.get(base + 'n') || '', 10);
    if (n > 0) {
      const keys = [];
      for (let i = 0; i < n; i++) keys.push(base + i);
      const got = cache.getAll(keys);
      if (keys.every(function (k) { return typeof got[k] === 'string'; })) return JSON.parse(keys.map(function (k) { return got[k]; }).join(''));
    }
  } catch (e) {}
  const sheet = getOrCreateKbSheet_();
  const last = sheet.getLastRow();
  const index = last < 2 ? [] : kbBuildSearchIndex_(sheet.getRange(2, 1, last - 1, KB_HEADERS.length).getValues());
  try {
    const json = JSON.stringify(index), put = {};
    let n = 0;
    for (let at = 0; at < json.length; at += KB_INDEX_CHUNK) put[base + (n++)] = json.substring(at, at + KB_INDEX_CHUNK);
    if (n <= KB_INDEX_MAX_CHUNKS) { put[base + 'n'] = String(n); cache.putAll(put, KB_INDEX_TTL); }
  } catch (e) {}
  return index;
}

/** The manual's meta, parsed ({} when there is none or it will not parse —
 *  search then simply runs without the manual's synonyms and router). */
function kbManualMetaObj_() {
  try { const raw = kbManualMetaCached_(); return raw ? (JSON.parse(raw) || {}) : {}; } catch (e) { return {}; }
}

function searchReference(query, opts) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    // F(M-12): publishedOnly forces the draft skip REGARDLESS of caller role.
    // Public-callable and narrowing-only, so it can't widen anyone's access.
    // Used by kbGetFacetGuidance — its result caches ORG-WIDE (no viewer role
    // in the key), so admin-triggered retrieval must never include drafts or
    // reps get guidance text + source titles derived from unpublished content.
    const publishedOnly = !!(opts && opts.publishedOnly);
    // F48 (cycle 26): manualOnly keeps handbook sections only — applied to the
    // ROWS, before anything is scored or the list is cut to its length. The
    // handbook app filtered the finished list instead, so twenty Reference
    // articles that outscored the handbook left it nothing to show. Narrowing
    // only, like publishedOnly: it cannot widen what a caller sees.
    const manualOnly = !!(opts && opts.manualOnly === true);
    const q = String(query || '').trim().toLowerCase();
    if (q.length < 2) return { results: [] };
    const tokens = [];
    (q.match(/[a-z0-9]{2,}/g) || []).forEach(function (t) { if (tokens.indexOf(t) < 0) tokens.push(t); });
    if (!tokens.length) return { results: [] };
    const baseTokens = tokens.slice();   // M5b — the words typed, before any synonym (the router's match share)
    kbExpandSynonymTokens_(tokens);   // #8 — pull in synonym-group siblings
    const manualMeta = kbManualMetaObj_();
    kbExpandGlossaryTokens_(tokens, query, manualMeta.synonyms, KB_SEARCH_TOKENS_MAX);   // M5b — the glossary, as phrases
    const index = kbSearchIndex_();   // M5b — cached; built from the KB tab when it is not
    if (!index.length) return { results: [] };
    const hits = [];
    const visible = {};   // M5b — id → what the router's hits need, for rows this caller may see
    const snippetOf = function (md) {
      return md.replace(/[#*`>|\[\]()!]/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 120);
    };
    for (let i = 0; i < index.length; i++) {
      const row = index[i];
      // #4 — drafts never surface in search to non-admins (nor to ANY caller
      // when publishedOnly is forced — the org-wide-cached AI retrieval path).
      // C17 batch-5: hits now CARRY the status — an admin's search showed a
      // draft chunk identically to a published one, inviting share/assign of
      // unpublished content believed live (rep responses only ever contain
      // 'published', so the field leaks nothing).
      const status = row.status;
      if (status === KB_STATUS_DRAFT && (publishedOnly || !emp.isAdmin)) continue;
      const id = row.id;
      if (manualOnly && !KB_MANUAL_ID_RE.test(id)) continue;   // F48
      const title = row.title;
      const dept = row.department;
      const type = row.type;
      const titleLc = title.toLowerCase();
      visible[id] = { title: title, department: dept, status: status };
      let titleScore = 0;
      tokens.forEach(function (t) { if (kbTermCount_(t, titleLc, 1) > 0) titleScore += 3; });
      if (type === 'embed') {
        // No stored content to chunk — title-only hit.
        if (titleScore > 0) {
          hits.push({ id: id, title: title, department: dept, type: 'embed', status: status,
            heading: '', anchor: '', chunkMd: '', truncated: false, score: titleScore, snippet: '' });
        }
        continue;
      }
      const sections = row.sections;
      const secHits = [];
      sections.forEach(function (s) {
        const score = kbSearchScore_(tokens, q, titleLc, s.heading.toLowerCase(), s.md.toLowerCase());
        if (score > 0) secHits.push({ section: s, score: score });
      });
      if (!secHits.length) {
        if (titleScore > 0) {
          hits.push({ id: id, title: title, department: dept, type: 'article', status: status,
            heading: '', anchor: '', chunkMd: '', truncated: false, score: titleScore, snippet: '' });
        }
        continue;
      }
      secHits.sort(function (a, b) { return b.score - a.score; });
      secHits.slice(0, KB_SEARCH_MAX_PER_ITEM).forEach(function (sh) {
        const cut = kbChunkTruncate_(sh.section.md, KB_CHUNK_MAX_CHARS);
        hits.push({ id: id, title: title, department: dept, type: 'article', status: status,
          heading: sh.section.heading, anchor: sh.section.anchor,
          chunkMd: cut.md, truncated: cut.truncated, score: sh.score,
          snippet: snippetOf(cut.md) });
      });
    }
    Array.prototype.push.apply(hits, kbRouterSearchHits_(manualMeta.router, tokens, baseTokens, q, visible));   // M5b
    hits.sort(function (a, b) { return b.score - a.score; });
    if (hits.length > KB_SEARCH_MAX_RESULTS) hits.length = KB_SEARCH_MAX_RESULTS;
    // E6 (cycle 25, G4): a TYPED search (the Reference box, the drawer) adds to
    // the search signal — only its admin-vocabulary terms. Never the AI
    // guidance (publishedOnly) or the Issue-field strip, which pass rep text.
    if (opts && opts.signal === true && !publishedOnly) kbRecordSearchSignal_(emp, query, hits.length === 0);
    return { results: hits, sectioned: true, terms: kbSearchTerms_(tokens) };
  } catch (err) { return { error: err.message }; }
}
// #8 — search synonym groups. Read the Script Property, sanitize to an array of
// ≥2-term lowercase groups (never throws — corrupt blob degrades to []).
function getKbSearchSynonyms_() {
  try {
    const raw = PropertiesService.getScriptProperties().getProperty(KB_SYNONYMS_PROP);
    if (!raw) return [];
    return kbSynonymGroups_(JSON.parse(raw));
  } catch (e) { return []; }
}
/** PURE — stored synonym groups, sanitised: ≥2 distinct lowercase terms a
 *  group; anything else dropped. HB1.4: the handbook app reads the mirror
 *  through this too. */
function kbSynonymGroups_(parsed) {
  try {
    if (!Array.isArray(parsed)) return [];
    const groups = [];
    parsed.forEach(function (g) {
      if (!Array.isArray(g)) return;
      const terms = [];
      g.forEach(function (t) {
        const s = String(t == null ? '' : t).trim().toLowerCase();
        if (s && terms.indexOf(s) < 0) terms.push(s);
      });
      if (terms.length >= 2) groups.push(terms);
    });
    return groups;
  } catch (e) { return []; }
}
/** #8 — expand a query's token set in place: if any token is in a synonym group,
 *  pull in the group's other tokens (multi-word terms split into alnum tokens),
 *  capped at KB_SEARCH_TOKENS_MAX. So "cpap" also matches "pap". */
function kbExpandSynonymTokens_(tokens) {
  const groups = getKbSearchSynonyms_();
  if (!groups.length) return tokens;
  const have = {}; tokens.forEach(function (t) { have[t] = 1; });
  groups.forEach(function (g) {
    const set = [];
    g.forEach(function (term) {
      (term.match(/[a-z0-9]{2,}/g) || []).forEach(function (tk) { if (set.indexOf(tk) < 0) set.push(tk); });
    });
    if (!set.some(function (tk) { return have[tk]; })) return;   // no query token in this group
    set.forEach(function (tk) {
      if (!have[tk] && tokens.length < KB_SEARCH_TOKENS_MAX) { tokens.push(tk); have[tk] = 1; }
    });
  });
  return tokens;
}
/** #8 — admin-gated read/write of the search synonym groups. */
function kbGetSearchConfig() {
  const emp = getEmployeeInfo_();
  if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
  return { synonyms: getKbSearchSynonyms_(), propBudget: propBudgetsFor_([KB_SYNONYMS_PROP]), propValueMax: PROP_VALUE_MAX };
}
function kbSaveSearchConfig(groups) {
  const emp = getEmployeeInfo_();
  if (!emp || !emp.isAdmin) return { success: false, error: 'Admin access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (!Array.isArray(groups)) return { success: false, error: 'Invalid synonyms.' };
    if (groups.length > KB_SYNONYM_GROUPS_MAX) return { success: false, error: 'Too many synonym groups (max ' + KB_SYNONYM_GROUPS_MAX + ').' };
    const clean = [];
    for (let i = 0; i < groups.length; i++) {
      if (!Array.isArray(groups[i])) continue;
      const terms = [];
      for (let j = 0; j < groups[i].length && terms.length < KB_SYNONYM_TERMS_MAX; j++) {
        const s = String(groups[i][j] == null ? '' : groups[i][j]).trim().toLowerCase().substring(0, KB_SYNONYM_TERM_MAXLEN);
        if (s && terms.indexOf(s) < 0) terms.push(s);
      }
      if (terms.length >= 2) clean.push(terms);   // a group needs ≥2 terms to be meaningful
    }
    propSetBounded_(KB_SYNONYMS_PROP, JSON.stringify(clean), { hint: 'remove a synonym group' });
    writeAuditLog_(emp, 'AdminConfigChange', '', '', false, 0, 'KB search synonyms: ' + clean.length + ' group(s)', emp.email);
    return { success: true, synonyms: clean, handbookMirrored: kbMirrorSearchConfig_() };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** HB1.4 — the handbook app reads the search synonyms and the auto-tag rules
 *  (its search-signal vocabulary) from the KB spreadsheet, because Script
 *  Properties are per project. Team Tools writes them to KbSearchConfig A2 as
 *  one JSON {synonyms, tags} whenever either is saved, and on every handbook
 *  import — only when it CHANGED, so a re-import still writes nothing (M1).
 *  Best-effort: false when the write failed, which the save says (the handbook
 *  keeps searching with the last mirror). */
function kbMirrorSearchConfig_() {
  try {
    // FO-26-49 (26post): the company holidays ride the same cell, for the
    // handbook's reminder run — it cannot read the CDR Report's tab.
    const json = JSON.stringify({ synonyms: getKbSearchSynonyms_(), tags: getAutoTagRules_(),
      holidays: kbHolidayMirror_(fmtDateTz_(new Date(), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE)) });
    const ss = getKbSS_();
    let sheet = ss.getSheetByName(KB_SEARCH_CONFIG_TAB);
    if (sheet && sheet.getLastRow() >= 2 && String(sheet.getRange(2, 1).getValue()) === json) return true;
    if (!sheet) {
      sheet = ss.insertSheet(KB_SEARCH_CONFIG_TAB);
      sheet.appendRow(sheetSafeRow_(KB_SEARCH_CONFIG_HEADERS));
    }
    const cell = sheet.getRange(2, 1);
    cell.setNumberFormat('@');
    cell.setValue(sheetText_(json));
    return true;
  } catch (e) {
    Logger.log('kbMirrorSearchConfig_ failed: ' + e.message);
    return false;
  }
}
/** FO-26-49 (26post, operator 2026-12-08) — the holidays the handbook app's
 *  reminders skip: this year's and next year's company holidays through the
 *  ONE accessor (g123), where they came from, and the day they were checked.
 *  `source` 'company' = the CDR Report's Company Holidays tab; 'federal' = its
 *  fallback (the tab is absent, empty or could not be read) — said, never
 *  passed off as the company's. `checked` lets the handbook tell a copy that
 *  stopped being refreshed (the nightly job, purgeOldDiagnostics).
 *  FO-28-67 (Cycle 28, operator 2026-12-17): 'unreadable' = the tab could not
 *  be read — F31's ONE test, `holidayCalendarUnreadable_`. Team Tools' routine
 *  mail reads that state as weekends only, so the copy carries no dates and the
 *  reason; the handbook reads it as "not known" and sends on weekdays, saying
 *  why. Copying the federal list there kept a federal-only holiday quiet in the
 *  handbook alone. */
function kbHolidayMirror_(todayIso) {
  const unreadable = holidayCalendarUnreadable_();
  if (unreadable) return { dates: [], source: 'unreadable', why: String(unreadable).slice(0, 200), checked: String(todayIso) };
  const y = parseInt(String(todayIso).slice(0, 4), 10);
  let src = null;
  try { src = getCdrCompanyHolidayRanges_(); } catch (e) { src = null; }
  const seen = {}, dates = [];
  getCompanyHolidays_(y).concat(getCompanyHolidays_(y + 1)).forEach(function (h) {
    if (h && h.date && !seen[h.date]) { seen[h.date] = true; dates.push(h.date); }
  });
  dates.sort();
  return { dates: dates, source: (src && src.source === 'sheet' && src.ranges && src.ranges.length) ? 'company' : 'federal', checked: String(todayIso) };
}
function getOrCreateKbViewsSheet_() {
  const ss = getKbSS_();
  let sheet = ss.getSheetByName(KB_VIEWS_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(KB_VIEWS_TAB);
    sheet.appendRow(sheetSafeRow_(KB_VIEWS_HEADERS));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, KB_VIEWS_HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}
/** Rep-callable, append-only, locked (INV-01). Records one view event —
 *  PHI-free by construction (itemId + repId + a sanitized context token).
 *  The client fires it best-effort; an error here never surfaces.
 *  Cycle 28 F12: the caller and the arguments are checked BEFORE the lock
 *  (g17 — a refused caller waited on it, then held it: the "user" lock is one
 *  lock for every rep, cycle 26 F42), and a person adds at most
 *  KB_VIEW_RATE_MAX_PER_HOUR rows an hour — counted in the cache, after the
 *  row is written, and an unreadable cache lets the row through. */
function kbRecordView(itemId, context) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { success: false, error: 'Not authorized.' };
    const id = String(itemId || '').trim().substring(0, 100);
    if (!id) return { success: false, error: 'Missing item id.' };
    const ctx = String(context || '').replace(/[^a-zA-Z0-9:_-]/g, '').substring(0, 40);
    const cache = CacheService.getScriptCache();
    // The key names its clock hour (the intake feedback limit's shape, FV2): a
    // count whose own write renewed its expiry would never end for a rep who
    // opens an article at least once an hour, and would stop a busy day.
    const rateKey = 'kb_view_rate:' + emp.id + ':' + Math.floor(Date.now() / 3600000);
    let n = 0, counted = true;
    try { n = parseInt(cache.get(rateKey), 10) || 0; } catch (_) { counted = false; }
    if (n >= KB_VIEW_RATE_MAX_PER_HOUR) return { success: false, limited: true };
    // Batch K (B) — USER lock, not the global script lock: an append-only
    // fire-and-forget usage log (KbViews) must never make punch/note writes
    // wait. Same rationale as recordClientError; appendRow is atomic, and the
    // lock is held for one append.
    const lock = LockService.getUserLock();
    lock.waitLock(15000);
    try {
      getOrCreateKbViewsSheet_().appendRow(sheetSafeRow_([
        fmtDate_(new Date()) + ' ' + fmtTime_(new Date()), id, emp.id, ctx,
      ]));
    } finally { lock.releaseLock(); }
    if (counted) { try { cache.put(rateKey, String(n + 1), 7200); } catch (_) {} }
    return { success: true };
  } catch (err) { return { success: false, error: err.message }; }
}
/** Manager-gated, read-only. Top KB_USAGE_TOP_N items by opens in the last
 *  KB_USAGE_WINDOW_DAYS, with the in-call (drawer) share broken out. Bounded
 *  tail scan of KbViews (the tab is append-only/chronological). Timestamp
 *  cells are Sheets-coerced Dates — recovered in the KB spreadsheet's OWN tz
 *  (the tz that coerced them; same discipline as normalizeAuditTs_). */
/** KbViews open-counts per item id over the last `windowDays`. Bounded tail
 *  scan (KB_VIEWS_MAX_SCAN). Returns { id: {count, drawerCount} } (empty map
 *  when the tab is missing/empty or on any failure). Shared by kbGetUsageStats
 *  and kbGetReviewDue (#4 prioritizes review-due items by usage). */
function kbUsageCounts_(windowDays) {
  const out = {};
  let unavailable = false;   // F-25: a failed read is NOT an empty map
  try {
    const ss = getKbSS_();
    const sheet = ss.getSheetByName(KB_VIEWS_TAB);
    if (!sheet || sheet.getLastRow() < 2) return { map: out, unavailable: false };
    const ssTz = ss.getSpreadsheetTimeZone();
    const lastRow = sheet.getLastRow();
    const startRow = Math.max(2, lastRow - KB_VIEWS_MAX_SCAN + 1);
    const data = sheet.getRange(startRow, 1, lastRow - startRow + 1, KB_VIEWS_HEADERS.length).getValues();
    const cutD = new Date();
    cutD.setDate(cutD.getDate() - windowDays);
    // L-5 — build the cutoff in the KB spreadsheet's OWN tz, the same tz the
    // coerced-Date row timestamps are recovered in below; mixing tzs here
    // could shift the 30-day boundary by a day for rows near the edge.
    const cutoff = fmtDateTz_(cutD, ssTz);
    for (let i = 0; i < data.length; i++) {
      const tsRaw = (data[i][0] instanceof Date)
        ? Utilities.formatDate(data[i][0], ssTz, 'yyyy-MM-dd')
        : String(data[i][0] || '').substring(0, 10);
      if (tsRaw < cutoff) continue;
      const id = String(data[i][1] || '').trim();
      if (!id) continue;
      if (!out[id]) out[id] = { count: 0, drawerCount: 0 };
      out[id].count++;
      if (String(data[i][3] || '').indexOf('drawer') === 0) out[id].drawerCount++;
    }
  } catch (e) { unavailable = true; }   // F-25: carried, never rendered as "none"
  return { map: out, unavailable: unavailable };
}
/** #7 PURE (Node-pinned) — "See also" from co-views. `events` is
 *  [{rep, day, id}] (KbViews rows). Two items are co-viewed when they appear in
 *  the same (rep, day) session; the score is the count of DISTINCT sessions that
 *  co-viewed them with `targetId`. Returns [{id, coviews}] with coviews ≥
 *  minCoviews, ranked desc, capped topN. Below the threshold it's silent, so
 *  thin data shows nothing rather than spurious links. */
function kbCoViewRelated_(events, targetId, minCoviews, topN) {
  minCoviews = minCoviews || 2; topN = topN || 5;
  targetId = String(targetId || '');
  const sessions = {};   // (rep|day) → { id: 1 }  (distinct ids per session)
  (events || []).forEach(function (e) {
    if (!e) return;
    const id = String(e.id || '');
    if (!id) return;
    const key = String(e.rep || '') + '|' + String(e.day || '');
    if (!sessions[key]) sessions[key] = {};
    sessions[key][id] = 1;
  });
  const counts = {};
  Object.keys(sessions).forEach(function (key) {
    const ids = sessions[key];
    if (!ids[targetId]) return;
    Object.keys(ids).forEach(function (id) {
      if (id === targetId) return;
      counts[id] = (counts[id] || 0) + 1;
    });
  });
  return Object.keys(counts)
    .filter(function (id) { return counts[id] >= minCoviews; })
    .map(function (id) { return { id: id, coviews: counts[id] }; })
    .sort(function (a, b) { return (b.coviews - a.coviews) || a.id.localeCompare(b.id); })
    .slice(0, topN);
}
/** #7 — "See also" for the reader. Rep-callable, read-only, bounded KbViews tail
 *  scan. Ranks co-viewed items via the pure kbCoViewRelated_, joins titles from
 *  the KB sheet, drops deleted items + (for non-admins) drafts. PHI-free. */
function kbGetRelated(itemId) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const targetId = String(itemId || '').trim();
    if (!targetId) return { items: [] };
    const ss = getKbSS_();
    const viewsSheet = ss.getSheetByName(KB_VIEWS_TAB);
    if (!viewsSheet || viewsSheet.getLastRow() < 2) return { items: [] };
    const ssTz = ss.getSpreadsheetTimeZone();
    const lastRow = viewsSheet.getLastRow();
    const startRow = Math.max(2, lastRow - KB_VIEWS_MAX_SCAN + 1);
    const data = viewsSheet.getRange(startRow, 1, lastRow - startRow + 1, KB_VIEWS_HEADERS.length).getValues();
    const events = [];
    for (let i = 0; i < data.length; i++) {
      const id = String(data[i][1] || '').trim();
      if (!id) continue;
      const day = (data[i][0] instanceof Date)
        ? Utilities.formatDate(data[i][0], ssTz, 'yyyy-MM-dd')
        : String(data[i][0] || '').substring(0, 10);
      events.push({ rep: String(data[i][2] || ''), day: day, id: id });
    }
    const related = kbCoViewRelated_(events, targetId, KB_RELATED_MIN_COVIEWS, KB_RELATED_TOP);
    if (!related.length) return { items: [] };
    const kbSheet = getOrCreateKbSheet_();
    const kbLast = kbSheet.getLastRow();
    const meta = {};
    if (kbLast >= 2) {
      // C9 (cycle 10): column-bound the title join (the L-16 projection
      // pattern) — this rep-callable path ran on EVERY reader open and pulled
      // the full KB width including every article's BodyMd, when it needs
      // only Id/Dept/Title/Type + Status. Two bounded reads, no body cells.
      const head = kbSheet.getRange(2, KB.ID + 1, kbLast - 1, KB.TYPE + 1).getValues();
      const statusCol = kbSheet.getRange(2, KB.STATUS + 1, kbLast - 1, 1).getValues();
      head.forEach(function (r, i) {
        const id = String(r[KB.ID] || '');
        if (!id) return;
        meta[id] = { title: String(r[KB.TITLE] || '(untitled)'), department: String(r[KB.DEPARTMENT] || ''),
          type: String(r[KB.TYPE] || 'article'), status: kbRowStatus_(statusCol[i][0]) };
      });
    }
    const items = [];
    related.forEach(function (rel) {
      const m = meta[rel.id];
      if (!m) return;   // deleted item drops out
      if (m.status === KB_STATUS_DRAFT && !emp.isAdmin) return;   // draft hidden from reps
      items.push({ id: rel.id, title: m.title, department: m.department, type: m.type, coviews: rel.coviews });
    });
    return { items: items };
  } catch (err) { return { error: err.message }; }
}
/** Pure (Node-pinned): score a payor name against query tokens. 0 = no
 *  match. Whole-query substring dominates, then all-tokens-present, then
 *  per-token hits; earlier match position breaks ties. */
function insPayorScore_(name, query) {
  const n = String(name || '').toLowerCase();
  const q = String(query || '').toLowerCase().trim();
  if (!n || !q) return 0;
  let score = 0;
  // 26post R7 (FO-26-9): text that opens with a word of two characters or
  // fewer is found only at the START of a word in the name — "in medicaid"
  // was found inside "Wisconsin Medicaid", and "in" inside every name with
  // the letters in it. A longer word is still found anywhere ("health" in
  // "UnitedHealthcare").
  const at = function (t) {
    if (!/^[a-z0-9&]{1,2}(\s|$)/.test(t)) return n.indexOf(t);
    let i = n.indexOf(t);
    while (i > 0 && /[a-z0-9&]/.test(n.charAt(i - 1))) i = n.indexOf(t, i + 1);
    return i;
  };
  const pos = at(q);
  if (pos >= 0) score += 100 - Math.min(50, pos);   // whole query as a substring
  const toks = q.split(/\s+/).filter(function (t) { return t.length >= 2; });
  if (!toks.length) return score;
  let hits = 0;
  toks.forEach(function (t) { if (at(t) >= 0) { hits++; score += 10; } });
  if (hits === toks.length) score += 30;            // every token present
  return score;
}
/** PURE (Node-pinned) — cycle 28 F2: how many single-key slips turn one word
 *  into another — a letter added, dropped or changed, or two neighbours
 *  swapped (each counts 1). Returns `max + 1` as soon as the answer is known
 *  to be past `max`. Its own function: `insEditDistance_` is the state-name
 *  reader's and counts a swap as two. */
function insTypoDistance_(a, b, max) {
  const s = String(a || ''), t = String(b || '');
  const lim = Math.max(0, Number(max) || 0);
  if (Math.abs(s.length - t.length) > lim) return lim + 1;
  let prev2 = null, prev = [];
  for (let j = 0; j <= t.length; j++) prev.push(j);
  for (let i = 1; i <= s.length; i++) {
    const cur = [i];
    let low = i;
    for (let j = 1; j <= t.length; j++) {
      const cost = s.charAt(i - 1) === t.charAt(j - 1) ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && i > 1 && j > 1 && s.charAt(i - 1) === t.charAt(j - 2) && s.charAt(i - 2) === t.charAt(j - 1)) {
        v = Math.min(v, prev2[j - 2] + 1);
      }
      cur.push(v);
      if (v < low) low = v;
    }
    if (low > lim) return lim + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[t.length] > lim ? lim + 1 : prev[t.length];
}
/** PURE (Node-pinned) — cycle 28 F2 (FO-26-12): the typed words a payor
 *  sheet's own word may be a MISSPELLING of. `texts` is every searched row's
 *  scored text (name, and a by-state table's State and Company), any case.
 *
 *  "humanna gold" shared no word with any row, so a plan the sheet lists as Not
 *  Accepted was answered "not listed → follow TRY". The matcher reads exact
 *  words only; this is the step before "not listed", and it is deliberately
 *  narrow, because what it finds is offered as a plan to check:
 *   - a typed word is a candidate only when it is LETTERS (a plan code or a
 *     number is never corrected), at least INS_PAYOR_NEAR_MIN_LEN long, not a
 *     state, not a term of a synonym group, and found in NO row — a word the
 *     sheets know is not a typo — and never INS_PAYOR_PROGRAM_WORDS, which are
 *     right as typed even when no table loaded says them (FO-28-2: with only
 *     the Medicaid table imported, "medicare" was read as "medicaid");
 *   - a sheet word is near it within ONE slip, or two for a word of
 *     INS_PAYOR_NEAR_LONG letters or more;
 *   - a sheet word with the SAME CONSONANTS is preferred, and then only those
 *     are read (FO-28-2: "medicade" is one letter from "medicare" and two from
 *     "medicaid", so the wrong program was offered first — it is Medicaid
 *     misspelled, m-d-c-d; "medicaire" is Medicare, m-d-c-r).
 *  Returns [{ typed, read: [sheet words, nearest first] }], lower case. */
function insPayorNearWords_(query, texts, groups) {
  const q = insStatesIn_(query, true);
  const rest = String(q.states.length ? q.rest : query).toLowerCase();
  const typed = [];
  rest.split(/[^a-z0-9&]+/).forEach(function (w) {
    if (!/^[a-z]+$/.test(w) || w.length < INS_PAYOR_NEAR_MIN_LEN || typed.indexOf(w) >= 0) return;
    typed.push(w);
  });
  if (!typed.length) return [];
  const inGroup = {};
  (groups || []).forEach(function (g) {
    (g || []).forEach(function (term) {
      String(term || '').toLowerCase().split(/[^a-z0-9&]+/).forEach(function (w) { if (w) inGroup[w] = true; });
    });
  });
  const lc = (texts || []).map(function (t) { return String(t == null ? '' : t).toLowerCase(); });
  const cands = typed.filter(function (w) {
    if (inGroup[w] || INS_PAYOR_PROGRAM_WORDS.indexOf(w) >= 0) return false;
    for (let i = 0; i < lc.length; i++) if (lc[i].indexOf(w) >= 0) return false;   // the sheets know the word
    return true;
  }).slice(0, INS_PAYOR_NEAR_MAX_WORDS);
  if (!cands.length) return [];
  const vocab = {};
  lc.forEach(function (t) {
    t.split(/[^a-z0-9&]+/).forEach(function (w) { if (/^[a-z]+$/.test(w) && w.length >= INS_PAYOR_NEAR_MIN_LEN - 1) vocab[w] = true; });
  });
  const words = Object.keys(vocab);
  const out = [];
  const consonants = function (x) { return x.replace(/[aeiouy]/g, '').replace(/(.)\1+/g, '$1'); };
  cands.forEach(function (w) {
    const allow = w.length >= INS_PAYOR_NEAR_LONG ? 2 : 1;
    let near = [];
    words.forEach(function (v) {
      const d = insTypoDistance_(w, v, allow);
      if (d >= 1 && d <= allow) near.push({ w: v, d: d });
    });
    if (!near.length) return;
    const same = near.filter(function (n) { return consonants(n.w) === consonants(w); });
    if (same.length) near = same;
    near.sort(function (a, b) { return a.d - b.d || (a.w < b.w ? -1 : a.w > b.w ? 1 : 0); });
    out.push({ typed: w, read: near.slice(0, INS_PAYOR_NEAR_MAX_READS).map(function (n) { return n.w; }) });
  });
  return out;
}
/** PURE (Node-pinned) — cycle 28 F2: one row against the near words. Returns
 *  null when the row holds none of the sheet words; otherwise the query AS THE
 *  ROW SPELLS IT (each typed word replaced, as a whole word, by the sheet word
 *  this row has) and the swaps made — the caller scores that query with the
 *  one matcher, so a near plan is ranked, state-checked and counted by the
 *  same rules as any other. */
function insPayorNearQuery_(query, text, nearWords) {
  const lc = ' ' + String(text == null ? '' : text).toLowerCase().replace(/[^a-z0-9&]+/g, ' ') + ' ';
  let out = String(query == null ? '' : query);
  const swaps = [];
  (nearWords || []).forEach(function (n) {
    const read = (n.read || []).filter(function (r) { return lc.indexOf(' ' + r + ' ') >= 0; })[0];
    if (!read) return;
    const re = new RegExp('(^|[^A-Za-z0-9&])' + n.typed + '(?![A-Za-z0-9&])', 'gi');
    const next = out.replace(re, function (m0, lead) { return lead + read; });
    if (next === out) return;
    out = next;
    swaps.push({ typed: n.typed, read: read });
  });
  return swaps.length ? { query: out, swaps: swaps } : null;
}
/** PURE (Node-pinned) — 26post Payor 2: the District of Columbia, however a
 *  sheet or a rep writes it — "District of Columbia", "D.C", "D.C.",
 *  "Washington DC", "Washington D.C", "Wshington District of Columbia" —
 *  rewritten as the code DC, PADDED with spaces to the length it had, so every
 *  offset into the text still holds. The state readers below split on words
 *  and tried one- and two-word names only: a State cell reading "District of
 *  Columbia" named nothing, and "Washington D.C Medicaid" named WASHINGTON —
 *  so a "dc medicaid" search ranked the District's own rows below every
 *  stateless plan, and a "washington medicaid" search listed them (measured on
 *  the operator's real tables). Idempotent. */
function insDcPad_(text) {
  const pad = function (m) { return 'DC' + new Array(Math.max(0, m.length - 2) + 1).join(' '); };
  return String(text == null ? '' : text)
    .replace(/\bw[a-z]{0,2}shington[\s,]+(?:d\.\s?c\b\.?|dc\b|district\s+of\s+columbia\b)/gi, pad)
    .replace(/\bdistrict\s+of\s+columbia\b/gi, pad)
    // a bare "D.C" only where no letter-and-dot runs into it ("M.D.C." is not the District)
    .replace(/(^|[^A-Za-z.])(d\.\s?c\b\.?)/gi, function (m, pre, dc) { return pre + pad(dc); });
}
/** PURE (Node-pinned) — D1 (operator 2026-10-27): the US states a text names,
 *  as codes, WHOLE WORDS only. A full name reads in any case ("Texas", "new
 *  york"); a two-letter code only in capitals in a payor NAME ("UHC TX"),
 *  because a name is prose ("in", "or"). In a typed QUERY a rep writes
 *  lower case, so a code reads in any case there — except the three that are
 *  everyday words in a query ("in", "or", "me"), which only count in capitals
 *  or as the whole search (26post R7, operator 2026-12-03: "in" alone is
 *  Indiana; "in medicaid" is the word "in").
 *  Returns { states: ['TX', …], rest, sure } — `rest` is the text with the
 *  states taken out.
 *
 *  26post Payor 2: `sure` are the states the text names for CERTAIN — a full
 *  name, or a code that is not also a word or another term on these sheets. A
 *  bare "PA" (prior auth), "MA" (Medicare Advantage), "ID" (member ID), "CO",
 *  "IN", "OR", "ME", "OK", "HI", "DE", "MD", "LA" or "PR" still reads as its
 *  state (a search for it finds the row), but is certain only in parentheses
 *  of its own — "(IN)" — and "(MA)" / "(PR)" not even there: the list is
 *  `insPlanStatesNamed_`'s. Only a certain state marks a plan as another
 *  state's (`insPayorMatch_`). Cycle 28 F8: in a NAME (not a query) a code of
 *  any kind is certain only in parentheses of its own or as the whole text. */
function insStatesIn_(text, isQuery) {
  const padded = insDcPad_(text);
  const words = padded.split(/[^A-Za-z0-9&]+/).filter(function (w) { return !!w; });
  const states = [], rest = [], sure = [];
  const LOOSE = { MA: 1, PA: 1, OR: 1, IN: 1, ME: 1, OK: 1, HI: 1, DE: 1, CO: 1, ID: 1, MD: 1, LA: 1, PR: 1 };
  const add = function (c, certain) {
    if (states.indexOf(c) < 0) states.push(c);
    if (certain && sure.indexOf(c) < 0) sure.push(c);
  };
  // Cycle 28 F8 (FO-26-13): in a plan NAME any two capitals are a state only
  // loosely — "Champus VA" (Veterans Affairs), "SD" for San Diego, a plan
  // code — and a certain state sends the plan behind every other in a state
  // search. A code in a name is certain only standing in parentheses of its
  // own, "(TX)", or as the whole cell (a State cell that reads "TX"). A full
  // state name stays certain. A query is not read for `sure`.
  const parened = function (c) { return new RegExp('\\(\\s*' + c + '\\s*\\)').test(padded); };
  const dcNamed = padded !== String(text == null ? '' : text);   // insDcPad_ wrote the District's NAME as DC — a full name, so certain
  const codeSure = function (c) {
    if (!isQuery) return words.length === 1 || (c === 'DC' && dcNamed) || (c !== 'MA' && c !== 'PR' && parened(c));
    if (!LOOSE[c]) return true;
    return c !== 'MA' && c !== 'PR' && parened(c);
  };
  for (let i = 0; i < words.length; i++) {
    const two = i + 1 < words.length ? (words[i] + ' ' + words[i + 1]).toLowerCase() : '';
    if (two && Object.prototype.hasOwnProperty.call(US_STATE_NAMES, two)) { add(US_STATE_NAMES[two], true); i++; continue; }
    const w = words[i], lc = w.toLowerCase();
    if (Object.prototype.hasOwnProperty.call(US_STATE_NAMES, lc)) { add(US_STATE_NAMES[lc], true); continue; }
    const up = w.toUpperCase();
    if (w.length === 2 && US_STATE_CODES.indexOf(up) >= 0 &&
        (w === up || (isQuery && (['in', 'or', 'me'].indexOf(lc) < 0 || words.length === 1)))) { add(up, codeSure(up)); continue; }
    rest.push(w);
  }
  return { states: states, rest: rest.join(' '), sure: sure };
}
/** PURE (Node-pinned) — cycle 26 F6: the states a text OPENS with — a list of
 *  states (code in capitals, or a full name) joined by "and", "or", commas and
 *  the like ("plans in", "members in"), read until the first word that is
 *  neither. Returns { states,
 *  end } — `end` is how far into the text the list runs (0 when it opens with
 *  something else). "TX and Oklahoma plans" → TX, OK; "Dual TX" → none. */
function insLeadingStates_(text) {
  const s = insDcPad_(text);   // same length, so `end` still indexes the caller's text
  const re = /[A-Za-z0-9]+/g;
  const words = [];
  let m;
  while ((m = re.exec(s))) words.push({ w: m[0], end: m.index + m[0].length });
  // Lead-in words may stand between the exclusion word and the FIRST state
  // ("excluding plans in TX"); once a state is read only "and" / "or" joins
  // the next — "except TX plans in Ohio" excludes Texas, and names Ohio.
  const leadIn = ['and', 'or', 'the', 'state', 'states', 'of', 'in', 'for', 'plan', 'plans', 'members', 'residents', 'patients'];
  const joins = ['and', 'or'];
  const states = [];
  let end = 0, i = 0;
  const add = function (c, at) { if (states.indexOf(c) < 0) states.push(c); end = at; };
  while (i < words.length) {
    const w = words[i].w, lc = w.toLowerCase();
    const two = i + 1 < words.length ? lc + ' ' + words[i + 1].w.toLowerCase() : '';
    if (two && Object.prototype.hasOwnProperty.call(US_STATE_NAMES, two)) { add(US_STATE_NAMES[two], words[i + 1].end); i += 2; continue; }
    if (Object.prototype.hasOwnProperty.call(US_STATE_NAMES, lc)) { add(US_STATE_NAMES[lc], words[i].end); i++; continue; }
    if (w.length === 2 && US_STATE_CODES.indexOf(w) >= 0) { add(w, words[i].end); i++; continue; }   // capitals only: the list holds none in lower case
    if ((states.length ? joins : leadIn).indexOf(lc) >= 0) { i++; continue; }
    break;
  }
  return { states: states, end: end };
}
/** PURE (Node-pinned) — D3: the states a payor NAME excludes ("UHC (all
 *  states other than TX)", "Aetna except Texas and Oklahoma"), and the states
 *  it names otherwise. Returns { excluded: [...], named: [...], sure: [...] }.
 *
 *  Cycle 26 F6: an exclusion word excludes only the states that DIRECTLY
 *  follow it (inside its bracket). It used to take every state from the word
 *  to the end of the text, so "UHC Community Plan Non-Dual" beside a State
 *  cell reading Texas — or "… Non-Dual TX" on its own — was shown as
 *  excluding the one state it is for. A word followed by anything else
 *  ("Non-Dual", "except where noted") excludes nothing and stays in the name. */
function insPayorNameStates_(name) {
  const n = insDcPad_(name);   // Payor 2: every slice below is of the one normalised text
  const re = /\b(?:other\s+than|except|excluding|excludes|excl|outside(?:\s+of)?|not\s+in|non)\b[\s.:-]*/gi;
  const excluded = [];
  let outside = '', from = 0, m;
  while ((m = re.exec(n))) {
    const start = m.index + m[0].length;
    const stop = n.indexOf(')', start);
    const lead = insLeadingStates_(n.slice(start, stop < 0 ? n.length : stop));
    if (!lead.states.length) continue;
    lead.states.forEach(function (c) { if (excluded.indexOf(c) < 0) excluded.push(c); });
    outside += n.slice(from, m.index) + ' ';
    from = start + lead.end;
    re.lastIndex = from;
  }
  outside += n.slice(from);
  const read = insStatesIn_(outside, false);
  return { excluded: excluded, named: read.states, sure: read.sure };   // Payor 2: `sure` — named for certain
}
/** PURE (Node-pinned) — 26post Payor 2: does a plan's text hold EVERY word of
 *  the query — each of two characters or more, read as letters and digits, so
 *  "h3447-024" is two words? The scorer above counts a row that shares ONE
 *  word, and on the real tables (about 2,900 plans) nearly every plan name a
 *  rep can type shares "health", "plan" or "care" with hundreds of rows — so
 *  the "plan not listed → TRY" answer, which waited for a search that matched
 *  nothing at all, was almost never given. False for a query with no such
 *  word. */
function insPayorHasAll_(name, query) {
  const n = String(name == null ? '' : name).toLowerCase();
  const toks = String(query == null ? '' : query).toLowerCase().split(/[^a-z0-9&]+/).filter(function (t) { return t.length >= 2; });
  if (!toks.length) return false;
  // 26post R7 (FO-26-9): a word of two characters counts only at the START of
  // a word in the name — "in" is not found inside "Wisconsin".
  return toks.every(function (t) {
    if (t.length > 2) return n.indexOf(t) >= 0;
    let i = n.indexOf(t);
    while (i > 0 && /[a-z0-9&]/.test(n.charAt(i - 1))) i = n.indexOf(t, i + 1);
    return i >= 0;
  });
}
/** PURE (Node-pinned) — 26post Payor 2: the CODE columns a plan's row leaves
 *  blank. `insPayorRowObj_` keeps only the cells that hold a value, so a code
 *  the sheet gives no answer for was simply missing from the card — and a rep
 *  looking for that code could not tell "blank on the sheet" from "this card
 *  does not show it" (about one code cell in six on the real tables). Returns
 *  { codes, blank: [{label, group?}] } — `codes` counts the code columns. */
function insPayorBlankCodes_(headers, row) {
  const blank = [];
  let codes = 0;
  for (let c = 1; c < (headers || []).length; c++) {
    const h = String(headers[c] == null ? '' : headers[c]).trim();
    if (!h) continue;
    const g = insCodeGroupSplit_(h);
    if (!hcpcsParse_(g.label).shaped) continue;   // a code column — never Network Status, a payor ID or a date
    codes++;
    if (String(row[c] == null ? '' : row[c]).trim()) continue;
    blank.push(g.group ? { label: g.label, group: g.group } : { label: g.label });
  }
  return { codes: codes, blank: blank };
}
/** PURE (Node-pinned) — D1–D3 (operator 2026-10-27): score a payor name for
 *  the payor lookup. The query's STATES are matched on their own — by code or
 *  full name, either way round ("uhc tx" finds "UnitedHealthcare Texas") — and
 *  the rest of the query through `insPayorScore_`, tried as typed and as each
 *  alias the Synonyms list gives it ("uhc" → "unitedhealthcare"). A plan
 *  naming the searched state ranks above one naming another; one whose name
 *  EXCLUDES it carries `excluded` and the caller ranks it last. Returns
 *  { score, excluded: 'TX' | '', all, other? }; 0 = no match. `all` (Payor 2)
 *  is true when the row holds every word asked for besides the states — as
 *  typed, or as an alias gives them; a state on its own asks for no word.
 *  `other` marks a plan that names, for certain, only states that were not
 *  searched.
 *
 *  Cycle 26 F6: `cells` are the row's OTHER scored cells (a by-state table's
 *  State and Company). They are scored with the name, and each is read for
 *  states ON ITS OWN — an exclusion word in the name never reaches into the
 *  State cell beside it. */
function insPayorMatch_(nameCell, query, groups, cells) {
  const q = insStatesIn_(query, true);
  const ns = insPayorNameStates_(nameCell);
  const others = (cells || []).filter(function (c) { return String(c == null ? '' : c).trim(); });
  others.forEach(function (c) {
    const cs = insPayorNameStates_(c);
    cs.excluded.forEach(function (x) { if (ns.excluded.indexOf(x) < 0) ns.excluded.push(x); });
    cs.named.forEach(function (x) { if (ns.named.indexOf(x) < 0) ns.named.push(x); });
    cs.sure.forEach(function (x) { if (ns.sure.indexOf(x) < 0) ns.sure.push(x); });
  });
  const name = others.length ? String(nameCell == null ? '' : nameCell) + ' ' + others.join(' ') : nameCell;
  let base;
  if (!q.states.length) base = insPayorScore_(name, query);
  else if (q.rest.trim()) base = insPayorScore_(name, q.rest);
  else base = ns.named.some(function (c) { return q.states.indexOf(c) >= 0; }) ? 40 : 0;   // a state alone
  // Aliases: every group with a term the rest of the query holds, as whole words.
  const restQ = q.states.length ? q.rest : query;
  const restLc = ' ' + String(restQ).toLowerCase().replace(/[^a-z0-9&]+/g, ' ').trim() + ' ';
  const asksWords = /[a-z0-9&]{2}/.test(restLc);
  let all = asksWords ? insPayorHasAll_(name, restQ) : true;
  (groups || []).forEach(function (g) {
    (g || []).forEach(function (term) {
      const t = String(term || '').toLowerCase().replace(/[^a-z0-9&]+/g, ' ').trim();
      if (!t || restLc.indexOf(' ' + t + ' ') < 0) return;
      g.forEach(function (alt) {
        const a = String(alt || '').toLowerCase().trim();
        if (!a || a === t) return;
        const variant = restLc.replace(' ' + t + ' ', ' ' + a + ' ').trim();
        base = Math.max(base, insPayorScore_(name, variant));
        if (!all && insPayorHasAll_(name, variant)) all = true;
      });
    });
  });
  if (!(base > 0)) return { score: 0, excluded: '', all: false };
  if (!q.states.length) return { score: base, excluded: '', all: all };
  const ex = q.states.filter(function (c) { return ns.excluded.indexOf(c) >= 0; })[0] || '';
  if (ex) return { score: base, excluded: ex, all: all };
  if (ns.named.some(function (c) { return q.states.indexOf(c) >= 0; })) return { score: base + 40, excluded: '', all: all };
  // A plan for another state. Payor 2: one that names another state for CERTAIN
  // carries `other`, and the caller ranks it after every plan that names the
  // searched state or none — on the real tables "bcbs arkansas medicaid" put a
  // Pennsylvania plan first, its name holding the words in the order typed.
  if (ns.named.length) return { score: Math.max(1, base - 20), excluded: '', all: all, other: ns.sure.length > 0 };
  return { score: base, excluded: '', all: all };
}
/** PURE (Node-pinned) — D2: the alias groups to OFFER from the payor names —
 *  each INS_PAYOR_ALIAS_FAMILIES family one of whose terms a name carries, and
 *  each "Long Name (ABC)" acronym the sheet spells out. A group with a term
 *  already in the admin's list is not offered again. */
function insPayorAliasSuggest_(names, existing) {
  const have = {};
  (existing || []).forEach(function (g) { (g || []).forEach(function (t) { have[String(t).toLowerCase().trim()] = 1; }); });
  const norm = function (s) { return ' ' + String(s || '').toLowerCase().replace(/[^a-z0-9&]+/g, ' ').trim() + ' '; };
  const all = (names || []).map(norm);
  const out = [];
  const offer = function (g) {
    if (g.length < 2 || g.some(function (t) { return have[t]; })) return;
    out.push(g); g.forEach(function (t) { have[t] = 1; });
  };
  INS_PAYOR_ALIAS_FAMILIES.forEach(function (fam) {
    const seen = fam.some(function (t) {
      const w = ' ' + t.replace(/[^a-z0-9&]+/g, ' ').trim() + ' ';
      return all.some(function (n) { return n.indexOf(w) >= 0; });
    });
    if (seen) offer(fam.slice());
  });
  (names || []).forEach(function (raw) {
    const m = String(raw || '').match(/^\s*([A-Za-z][A-Za-z .&'-]{5,38}?)\s*\(([A-Z]{2,6})\)/);
    if (!m || US_STATE_CODES.indexOf(m[2]) >= 0) return;
    const long = m[1].toLowerCase().replace(/[^a-z0-9& ]+/g, ' ').replace(/\s+/g, ' ').trim();
    const ab = m[2].toLowerCase();
    if (long && long !== ab) offer([ab, long]);
  });
  return out;
}
/** Admin-only, read-only — D2: alias groups offered from the InsurancePayors
 *  names, for the Synonyms editor to append for review. Nothing is saved. */
function kbSuggestPayorSynonyms() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    // PT1: every payor table's names.
    const ss = getKbSS_();
    let names = [], found = 0;
    insPayorTables_().forEach(function (t) {
      const sh = ss.getSheetByName(t.tab);
      if (!sh) return;
      found++;
      const last = Math.min(sh.getLastRow(), INS_PAYOR_MAX_ROWS + 1);
      if (last >= 2) names = names.concat(sh.getRange(2, 1, last - 1, 1).getDisplayValues().map(function (r) { return r[0]; }));
    });
    if (!found) return { error: 'There is no "' + INS_PAYOR_TAB + '" tab in the KB spreadsheet to read payor names from.' };
    return { groups: insPayorAliasSuggest_(names, getKbSearchSynonyms_()), payors: names.filter(function (n) { return String(n).trim(); }).length };
  } catch (err) { return { error: 'Could not read the payor names: ' + err.message }; }
}
/** PURE (Node-pinned): the ONE HCPCS tokenizer. Both operator tables name the
 *  same equipment in the same billing vocabulary — the payor sheet as COLUMN
 *  HEADERS (`K0800`, `K0801`), the pricing sheet as a code CELL (`K0800 (C/C)`)
 *  — and that shared vocabulary is the only join key the two tables have.
 *
 *  Returns `{ raw, shaped, certain, tokens }`.
 *
 *  **`tokens` is populated ONLY on the certain path**, which is the safety rule
 *  expressed as a shape rather than as a warning: a consumer cannot assert
 *  coverage from an uncertain parse, because there is nothing there to assert
 *  from.
 *
 *  **The shorthand is a CONFIRMED rule, in exactly one shape.** The operator
 *  writes `K0821/23/16`. Until 2026-09-22 this refused, because `23` and `16`
 *  were codes by no rule we could defend, and guessing would tell a rep a
 *  payor covers an item it may not (g41). The operator then confirmed the
 *  rule: it means K0821, K0823 and K0816 — each digit fragment replaces that
 *  many TRAILING digits of the code before it. That is now a rule we can
 *  defend, so it is applied — but only to the shape that was confirmed: ONE
 *  whole code, FIRST, with no modifier suffix, followed only by 1–3-digit
 *  fragments. Everything else still refuses — a fragment before any code, a
 *  fragment beside two whole codes (which code would it abbreviate?), a
 *  modifier-suffixed anchor, and a range like `K0800-K0803`. Widening any of
 *  those needs the operator's word the way this one got it, not a reading.
 *  An uncertain string still keeps its RAW text for the client to show.
 *
 *  `shaped` separates "a code column we would not parse" from "not a code
 *  column at all" (`Category`, `Comments`), so the client can say WHICH.
 *
 *  A parenthetical is a qualifier, never a code — `K0800 (C/C)` is one code.
 *
 *  SELF-CONTAINED on purpose: the whole rule, including the code shape, is
 *  inside this one function, so a pin that loads it alone really exercises the
 *  rule rather than a fragment of it. */
function hcpcsParse_(raw) {
  const text = String(raw == null ? '' : raw).trim();
  const out = { raw: text, shaped: false, certain: false, tokens: [] };
  const s = text.toUpperCase();
  if (!s) return out;
  out.shaped = /[A-Z]\d{4}/.test(s);
  if (!out.shaped) return out;
  let parts = s.replace(/\([^)]*\)/g, ' ').split(/[/,;&+\s]+/).filter(function (p) { return p; });
  if (!parts.length) return out;
  // The confirmed shorthand (operator, 2026-09-22): `K0821/23/16` is K0821,
  // K0823, K0816. Expanded ONLY in its confirmed shape — one bare whole code
  // first, then nothing but 1–3-digit fragments. Any other string carrying a
  // fragment refuses whole, exactly as before.
  if (parts.some(function (p) { return /^\d{1,3}$/.test(p); })) {
    const anchor = parts[0];
    if (!/^[A-Z]\d{4}$/.test(anchor)) return out;
    for (let j = 1; j < parts.length; j++) {
      if (!/^\d{1,3}$/.test(parts[j])) return out;
    }
    parts = [anchor].concat(parts.slice(1).map(function (f) {
      return anchor.slice(0, anchor.length - f.length) + f;
    }));
  }
  for (let i = 0; i < parts.length; i++) {
    // One unreadable fragment refuses the WHOLE string. Keeping the readable
    // ones would under-claim rather than over-claim, which sounds safer and is
    // not: the rep asked about an item and would be answered about a different
    // one, silently.
    if (!/^[A-Z]\d{4}[A-Z0-9]{0,2}$/.test(parts[i])) return out;
  }
  const seen = {};
  parts.forEach(function (p) { if (!seen[p]) { seen[p] = 1; out.tokens.push(p); } });
  out.certain = true;
  return out;
}

/** The code → item-name index over the pricing tab, for naming the payor
 *  sheet's bare code columns. Read live, like every other OopPricing read.
 *
 *  Built only when a payor result actually carries code-shaped columns, so a
 *  payor with none costs nothing.
 *
 *  A row whose code does not parse CERTAINLY never enters the index — the same
 *  refusal as `hcpcsParse_`, on the other side of the join. A token that names
 *  more than one item keeps BOTH names rather than picking one: the caller
 *  declines to name it and says how many, which is the honest answer to an
 *  ambiguity the spreadsheet allows and cannot resolve.
 *
 *  Returns `{ byToken, error }` — the error is PASSED THROUGH rather than
 *  swallowed, because a payor lookup whose join silently degraded to bare codes
 *  looks exactly like a payor sheet that has no item names to give (g53: a
 *  best-effort overlay whose ABSENCE is reassuring must announce itself). */
function oopCodeIndex_() {
  try {
    const sh = oopSheet_();
    const last = Math.min(sh.getLastRow(), OOP_MAX_ROWS + 1);
    if (last < 2) return { byToken: {}, error: '' };
    const width = sh.getLastColumn();
    const headers = sh.getRange(1, 1, 1, width).getDisplayValues()[0];
    const rows = sh.getRange(2, 1, last - 1, width).getDisplayValues();
    const byToken = {};
    for (let i = 0; i < rows.length; i++) {
      const o = oopRowObj_(headers, rows[i]);
      if (!o.name || !o.code) continue;
      const p = hcpcsParse_(o.code);
      if (!p.certain) continue;
      p.tokens.forEach(function (t) {
        if (!byToken[t]) byToken[t] = [];
        if (byToken[t].indexOf(o.name) < 0) byToken[t].push(o.name);
      });
    }
    return { byToken: byToken, error: '' };
  } catch (err) { return { byToken: {}, error: String(err.message || err) }; }
}

/** PURE (Node-pinned): name ONE payor detail entry from the code index.
 *
 *  Mutates and returns the entry, adding `code` (the parse) and, when the join
 *  is unambiguous, `item`. `itemCount` is always set so the client can tell
 *  "no item carries this code" from "two do" without re-deriving either. */
function insNameCodeDetail_(d, byToken) {
  const p = hcpcsParse_(d.label);
  d.code = { shaped: p.shaped, certain: p.certain, tokens: p.tokens };
  d.item = '';
  d.itemCount = 0;
  if (!p.certain) return d;
  const names = [];
  p.tokens.forEach(function (t) {
    (byToken[t] || []).forEach(function (n) { if (names.indexOf(n) < 0) names.push(n); });
  });
  d.itemCount = names.length;
  if (names.length === 1) d.item = names[0];
  return d;
}

/** Pure (Node-pinned): one payor row → the result object, columns resolved by
 *  header name. Unmatched non-empty headers become generic details entries,
 *  each with its `role` — `code` (a HCPCS-shaped header: an acceptance answer)
 *  or `info` (anything else on the sheet). */
function insPayorRowObj_(headers, row) {
  const out = { name: String(row[0] == null ? '' : row[0]).trim(), waystar: '', networkStatus: '', qualification: '', reimbursement: '', state: '', company: '', details: [] };
  // PT2: a catch-all row ("… If It's Not Listed Below", "Unlisted … Plans") covers
  // every plan of its state the sheet does not name; the card says so.
  out.catchAll = insPayorCatchAll_(out.name);
  for (let c = 1; c < headers.length; c++) {
    const h = String(headers[c] == null ? '' : headers[c]).trim();
    if (!h) continue;
    const v = String(row[c] == null ? '' : row[c]).trim();
    if (/^state$/i.test(h)) out.state = v;          // PT2: the converter's own columns
    else if (/^company$/i.test(h)) out.company = v;
    else if (/waystar/i.test(h)) out.waystar = v;
    else if (/network/i.test(h)) out.networkStatus = v;
    else if (/qualif/i.test(h)) out.qualification = v;   // the source header is misspelled "Qualifaction" — match the stem
    else if (/reimbur/i.test(h)) out.reimbursement = v;
    else if (v) {
      const g = insCodeGroupSplit_(h);   // PT4: "Walker: E0143" → the card groups by item
      const d = g.group ? { label: g.label, value: v, group: g.group } : { label: h, value: v };
      // Cycle 28 F1: what KIND of column this is, said here — the one place
      // that has the header. A code column's cell is an acceptance answer; any
      // other column's cell ("Plan Inserted Under Payor In UMS System?",
      // "Payor ID", "Last Update") is information ABOUT the plan, and its "No"
      // or "Y" is not the key's "Not Accepted" or "Accepted". The page tones
      // and explains `code` cells only. The rule is the one the blank-code
      // list and the upload's key reader already use (Payor 3).
      d.role = insPayorColRole_(h);
      out.details.push(d);
    }
  }
  return out;
}
/** PURE (Node-pinned) — FO-28-3: what a detail column IS, by its header alone:
 *  'code' (an item's acceptance answers — coloured and explained) or 'info'
 *  (a fact about the plan — shown as written). ONE rule for the lookup's cards
 *  and the import's preview, so the preview says what the cards will do. */
function insPayorColRole_(h) {
  return hcpcsParse_(insCodeGroupSplit_(h).label).shaped ? 'code' : 'info';
}
/** PURE (Node-pinned) — PT1a: which reader slot a header fills, by the SAME
 *  if-chain insPayorRowObj_ uses, or '' for a detail column. A second header
 *  in one slot silently replaces the first on every row (the source's "Network
 *  Last Update" would have blanked every Network Status), so the import
 *  preview names any slot taken twice. */
function insPayorSlotOf_(h) {
  const s = String(h == null ? '' : h).trim();
  if (!s) return '';
  if (/^state$/i.test(s)) return 'state';
  if (/^company$/i.test(s)) return 'company';
  if (/waystar/i.test(s)) return 'waystar';
  if (/network/i.test(s)) return 'network status';
  if (/qualif/i.test(s)) return 'qualification';
  if (/reimbur/i.test(s)) return 'reimbursement';
  return '';
}
/** PURE (Node-pinned) — PT1a: a code header the code parser cannot read as one
 *  code ("K0825 Up to 435 lbs", "K0827 (451- 600) No In HI", "K0843 (") becomes
 *  the code with its note in parentheses, so the item join can name it. A
 *  header that already parses, or that is still unreadable after the rewrite,
 *  is left exactly as it was. */
function insCodeHeaderClean_(h) {
  const raw = String(h == null ? '' : h).trim();
  if (hcpcsParse_(raw).certain) return raw;
  const m = /^([A-Za-z]\d{4}(?:\s*\/\s*\d{1,4})*)\s*(.*)$/.exec(raw);
  if (!m) return raw;
  const rest = m[2].replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[-–—:,\s]+/, '');
  // PT4: "K0006 w/ E1226 (K0007 BAV K0006)" names a SECOND chair — tucking it
  // into the note would price the column as K0006 alone. Another code of the
  // same family (K00xx beside K0006) keeps the header unreadable; an accessory
  // ("w/ E1226") does not.
  const base = m[1].replace(/\s+/g, '').toUpperCase().slice(0, 5);
  if ((rest.toUpperCase().match(/[A-Z]\d{4}/g) || []).some(function (c) { return c !== base && c.slice(0, 3) === base.slice(0, 3); })) return raw;
  const out = m[1].replace(/\s+/g, '').toUpperCase() + (rest ? ' (' + rest + ')' : '');
  return hcpcsParse_(out).certain ? out : raw;
}
/** PURE (Node-pinned) — PT1a (operator 2026-11-09): the source sheet's own
 *  export, converted to this tab's shape. Returns null when the grid is not
 *  the source shape — a file already in the tab's shape imports untouched.
 *
 *  THE SOURCE SHAPE: two header rows — the HCPCS codes on the SECOND, the other
 *  titles on the first — with column A's first cell holding a rule that applies
 *  to every plan, and a key ("X = Yes", "Z = Hawaii Only") as trailing column
 *  headers. Recognised by the codes: at least three code headers on row 2 and
 *  more there than on row 1 (in the tab's shape row 2 is data — X, NO, TRY).
 *
 *  WHAT IT DOES, each step listed in `changes` so the preview says it:
 *   - one header row: row 2's title where it has one, else row 1's; column A
 *     is "Insurance", and its row-1 text is the standing NOTE;
 *   - a header that would take a reader slot it does not mean is renamed —
 *     "Network Last Update" (network status), "OON reimbursement (% …)"
 *     (reimbursement) — and the ones that mean a slot get the slot's name
 *     ("Reimb. Status" was not read as reimbursement at all);
 *   - a code header the parser cannot read is cleaned (insCodeHeaderClean_);
 *   - key columns are dropped (their cells, if any, are a side list, not a
 *     plan's data) and so is every other column with no data;
 *   - a cell that is exactly a key letter other than X and NO — the sheet's
 *     yes and no, which every reader already reads — becomes "<meaning>
 *     (<letter>)", so "Z" reads "Hawaii Only (Z)";
 *   - a blank row, and a row with no plan name (no search can find it), is
 *     dropped, by source row number.
 *  Nothing else is changed: values the key does not define stay verbatim. */
function insPayorFromSource_(grid, opts) {
  if (!grid || grid.length < 3) return null;
  // PT4: a cell written over several lines reads as one ("E1038\n(Transport Chair)").
  const line = function (x) { return String(x == null ? '' : x).replace(/[ \t]*[\r\n]+[ \t]*/g, ' ').trim(); };
  const h1 = grid[0].map(line);
  const h2 = grid[1].map(line);
  const shaped = function (row) { return row.slice(1).filter(function (x) { return hcpcsParse_(x).shaped; }).length; };
  const c2 = shaped(h2);
  if (c2 < 3 || c2 <= shaped(h1)) return null;
  const width = Math.max(h1.length, h2.length);
  const body = grid.slice(2).map(function (r) {
    const out = [];
    for (let c = 0; c < width; c++) out.push(line(r[c]));
    return out;
  });
  const changes = [], key = {}, keep = [];
  const filled = function (c) {
    let n = 0;
    for (let r = 0; r < body.length; r++) if (body[r][c]) n++;
    return n;
  };
  // PT2: the plan name is column A — unless column A is mostly empty and B is
  // mostly filled (the BCBS tab: A names the insurer, or starts a state).
  const nameCol = (filled(0) * 2 < body.length && filled(1) * 2 > body.length) ? 1 : 0;
  const groupCol = nameCol === 1 ? 0 : -1;
  if (nameCol === 1) changes.push('The plan name is column B; column A names the insurer or starts a state section.');
  let note = insPayorNoteTidy_(nameCol === 1 && h1[1].length > h1[0].length ? h1[1] : h1[0]);
  // PT4: a TITLE in A1 ("Payor/HCPCS PTs primary ins") is not a rule for every
  // plan; what it says about the rows (the patient's PRIMARY insurance) is.
  if (nameCol === 0 && /^payors?\s*\/\s*hcpcs\b/i.test(h1[0])) {
    note = /primary\s+ins/i.test(h1[0]) ? 'Use the row for the patient\'s primary insurance.' : '';
    changes.push('A1 "' + h1[0] + '" is the sheet\'s title, not a rule' + (note ? ' — the note says to use the patient\'s primary insurance.' : '.'));
  }
  // PT4: a key written BELOW the table — "MO  -->  Medicaid Only" — is the
  // sheet's key (shown with its group, never written into the cells), and the
  // other cells of those rows (the delivery locations) are notes for every plan.
  const below = insPayorBelowKey_(body, nameCol);
  if (below.rows.length) {
    changes.push('The key below the table is the sheet\'s key: ' + Object.keys(below.key).map(function (k) { return k + ' = ' + below.key[k]; }).join('; ') + '.');
    if (below.notes.length) {
      const nt = insPayorValueTidy_(below.notes[0] + (below.notes.length > 1 ? ': ' + below.notes.slice(1).join('; ') : '')).text;
      note = (note ? note + ' ' : '') + nt + (/[.)]$/.test(nt) ? '' : '.');
      note = note.slice(0, INS_PAYOR_NOTE_MAX);
      changes.push('The notes below the table are part of the standing note: ' + nt);
    }
  }
  // PT4: row 1's item CATEGORIES over the code columns ("Walker" over E0143 …
  // E0135) are kept with each code — but only when they cover EVERY code
  // column: a heading that starts a column late would file codes under the
  // wrong item, and a partial set says nothing about the rest.
  const catOf = {};
  let cat = '', codeCols = 0, covered = 0;
  const cats = [];
  for (let c = 1; c < width; c++) {
    if (c === nameCol || c === groupCol) continue;
    if (!hcpcsParse_(h2[c]).shaped) { cat = ''; continue; }
    if (h1[c]) { cat = h1[c].replace(/:/g, ' -').replace(/\s+/g, ' ').trim(); if (cats.indexOf(cat) < 0) cats.push(cat); }
    codeCols++;
    if (cat) { covered++; catOf[c] = cat; }
  }
  const useCats = codeCols > 0 && covered === codeCols;
  if (useCats) changes.push('Row 1\'s item categories are kept with their codes: ' + cats.join(', ') + '.');
  else if (covered) changes.push('Row 1 names categories over only some code columns (' + cats.join(', ') + ') — not kept, so no code is filed under the wrong item.');
  keep.push({ c: nameCol, h: 'Insurance' });
  const untitled = [];
  for (let c = 0; c < width; c++) {
    if (c === nameCol || c === groupCol) continue;
    const orig = h2[c] || h1[c] || '';
    const n = filled(c);
    const km = /^([A-Za-z]{1,3})\s*=\s*(\S.*)$/.exec(orig);
    if (km) {
      key[km[1]] = km[2].trim();
      changes.push('Column "' + orig + '" is the key, not data — dropped' + (n ? ' with its ' + n + ' filled cell(s)' : '') + '.');
      continue;
    }
    if (!n) { if (orig) changes.push('Column "' + orig + '" has no data — dropped.'); continue; }
    // PT2: a column with no title is not a plan's data (the sheet's row-fill
    // spilling past the last code) — dropped and named, never kept unlabelled.
    // 26post (F39): one line for all of them — the real UHC tab has ten, and
    // ten lines hid the two that mattered.
    if (!orig) { untitled.push({ col: insColLetter_(c), n: n }); continue; }
    let h = orig, why = '';
    if (/network/i.test(orig) && /update/i.test(orig)) { h = 'Last Update'; why = 'it would have been read as the network status'; }
    else if (/reimb/i.test(orig) && /(oon|%|out[\s-]*of[\s-]*network)/i.test(orig)) { h = 'OON Rate (% of Medicare)'; why = 'it would have been read as the reimbursement status'; }
    else if (/reimb/i.test(orig)) { h = 'Reimbursement Status'; why = 'read as the reimbursement status'; }
    else if (/^(network(\s*status)?|(in|out)[\s-]*of[\s-]*network|in[\s-]*network)$/i.test(orig) && orig !== 'Network Status') { h = 'Network Status'; why = 'its cells are the network status'; }
    else if (/waystar/i.test(orig)) { h = 'Waystar Reference #'; }
    else if (/qualif/i.test(orig)) { h = 'Qualification Process'; }
    else if (/^(state|company)$/i.test(orig)) { h = orig + ' (sheet)'; why = 'the converter writes its own ' + orig.toLowerCase() + ' column'; }
    else if (hcpcsParse_(orig).shaped) {
      // PT4: a code the source sheet mistyped, corrected as the operator confirmed.
      let fixed = orig;
      if (/\bBAV\b/.test(fixed)) {   // PT4: the operator: BAV is "billed as"
        fixed = fixed.replace(/\bBAV\b/g, 'billed as');
        changes.push('Header "' + orig + '": "BAV" reads "billed as".');
      }
      Object.keys(INS_CODE_HEADER_FIXES).forEach(function (bad) {
        if (new RegExp('\\b' + bad + '\\b', 'i').test(fixed)) {
          fixed = fixed.replace(new RegExp('\\b' + bad + '\\b', 'ig'), INS_CODE_HEADER_FIXES[bad].to);
          changes.push('Header "' + orig + '" → "' + fixed + '" (' + INS_CODE_HEADER_FIXES[bad].why + ').');
        }
      });
      h = insCodeHeaderClean_(fixed);
      if (h !== fixed) why = 'so it reads as one code';
      if (useCats && catOf[c]) h = catOf[c] + ': ' + h;
      if (h !== orig && why) changes.push('Header "' + orig + '" → "' + h + '" (' + why + ').');
      keep.push({ c: c, h: h, code: true });   // 26post Payor 3: the key's letters are read in these columns only
      continue;
    }
    if (h !== orig && why) changes.push('Header "' + orig + '" → "' + h + '" (' + why + ').');
    keep.push({ c: c, h: h || orig });
  }
  if (untitled.length === 1) changes.push('Column ' + untitled[0].col + ' has no title — dropped with its ' + untitled[0].n + ' filled cell(s).');
  else if (untitled.length) changes.push(untitled.length + ' columns have no title — dropped with their filled cells, which belong to no item: ' +
    untitled.map(function (u) { return u.col + ' (' + u.n + ')'; }).join(', ') + '. Give a column a title in the sheet if it is an item.');
  // PT2: state sections. A section starts at a state name in column A (BCBS),
  // or at a "<State> … not listed below" / "Unlisted <State> …" row (UHC,
  // Medicaid) — reached back over the rows just above it that begin with the
  // same state ("Alabama Medicaid (Traditional Only)"). Three or more sections
  // make the sheet sectioned; every plan then carries its section's state.
  const live = [];
  const blankRows = [], unnamedRows = [];
  for (let r = 0; r < body.length; r++) {
    const cells = body[r];
    if (!cells.some(function (x) { return x; })) { blankRows.push(r + 3); continue; }
    if (below.rows.indexOf(r) >= 0) continue;   // PT4: the key and notes below the table
    if (!cells[nameCol]) { unnamedRows.push(r + 3); continue; }
    live.push(r);
  }
  const fuzzy = {}, starts = {};
  // 26post (F39): what the section reading GUESSES is said in the preview —
  // the rows a section reached back over, the rows filed by their own name
  // after the last section, and a state the sheet lists twice.
  const reached = [], allOther = {}, lateStarts = [], lateIdx = {};
  const leadOf = function (text) {
    const st = insStateLead_(text);
    if (st && st.read) fuzzy[st.read] = st.name;
    return st;
  };
  live.forEach(function (r, i) {
    const g = groupCol >= 0 ? body[r][groupCol] : '';
    if (g) {
      if (/^(not state specific|nationwide|all states|multi[\s-]*state)/i.test(g)) { starts[i] = 'Not state specific'; return; }
      const st = leadOf(g);
      if (st && st.whole) { starts[i] = st.name; return; }
    }
    const nm = body[r][nameCol];
    if (insPayorCatchAll_(nm)) {
      const st = leadOf(nm.replace(/^unlisted\s+/i, ''));
      if (st) {
        let j = i;
        while (j > 0 && starts[j - 1] === undefined) {
          const prev = insStateLead_(body[live[j - 1]][nameCol]);
          if (!prev || prev.name !== st.name) break;
          j--;
        }
        if (j < i) reached.push('"' + body[live[j]][nameCol].slice(0, 50) + '" (row ' + (live[j] + 3) + ')');
        starts[j] = st.name;
      }
    }
    // A row for every state the sheet does not list ("Traditional Medicaid in
    // ALL Other States") belongs to no state section, wherever it sits.
    if (starts[i] === undefined && /\ball\s+other\s+states\b/i.test(nm)) allOther[i] = true;
  });
  const sectionNames = [];
  Object.keys(starts).sort(function (a, b) { return a - b; }).forEach(function (i) {
    if (sectionNames.indexOf(starts[i]) < 0) sectionNames.push(starts[i]);
  });
  const sectioned = sectionNames.length >= 3;
  // 26post (F39): the LAST section has no next section to end it, so whatever
  // is added at the bottom of the sheet landed in it — on the real Medicaid
  // tab "Washington D.C MCOs", "Florida MCOs" and both "… in ALL Other States"
  // rows read as Wyoming. After the last section start, a plan whose name
  // BEGINS with another state starts that state (as a section's own first row
  // does). Only while a real state is in force: an explicit "Not state
  // specific" section at the bottom keeps what the sheet put in it. Mid-sheet
  // a plan naming another state is still SAID and never moved (PT3).
  if (sectioned) {
    const startIdx = Object.keys(starts).map(Number).sort(function (a, b) { return a - b; });
    const lastStart = startIdx[startIdx.length - 1];
    let cur = starts[lastStart];
    for (let i = lastStart + 1; i < live.length; i++) {
      if (allOther[i]) continue;
      if (!US_STATE_NAMES[String(cur).toLowerCase()]) break;
      // Cycle 28 F10(a): through leadOf, so a late row filed through a
      // misspelling ("Indian Health Service" → Indiana) is listed under the
      // names read through a misspelling, as a section's own start is.
      const st = leadOf(body[live[i]][nameCol]);
      if (st && st.name !== cur) {
        starts[i] = st.name; lateIdx[i] = true; cur = st.name;
        lateStarts.push('"' + body[live[i]][nameCol].slice(0, 50) + '" (row ' + (live[i] + 3) + ') → ' + st.name);
      }
    }
  }
  if (sectioned) keep.splice(1, 0, { derived: 'state', h: 'State' });
  const companies = groupCol >= 0 && live.some(function (r) {
    const g = body[r][groupCol];
    return g && !/^(not state specific|nationwide|all states|multi[\s-]*state)/i.test(g) && !(insStateLead_(g) || {}).whole;
  });
  if (companies) keep.splice(sectioned ? 2 : 1, 0, { derived: 'company', h: 'Company' });
  const letters = Object.keys(key).filter(function (k) { return k !== 'X' && k !== 'NO'; });
  const rewritten = {};
  const rows = [], emptyRows = [], before = [], elsewhere = [], held = {}, netFixed = {}, valFixed = {}, leftOut = [];
  // FO-26-2 (26post, operator 2026-12-08): on the BCBS / Anthem sheet the rows
  // above the first state section (Alabama, source row 137) are HIDDEN in the
  // sheet and are not plans the team uses — that table's spec says to leave
  // them out (`beforeSections: 'drop'`); every other table keeps them as
  // "Multi-state / other". The preview names how many and which rows.
  const dropBefore = !!(opts && opts.beforeSections === 'drop');
  let current = '';
  const runsOf = {}, otherRows = [];
  let runState = null, lastRun = { state: '', n: 0 };
  live.forEach(function (r, i) {
    if (starts[i] !== undefined) current = starts[i];
    // The state THIS row is filed under: its section's, or none for an
    // "all other states" row (which does not end the section around it).
    const rowState = (sectioned && allOther[i]) ? 'Not state specific' : current;
    if (dropBefore && sectioned && !rowState) { leftOut.push(r + 3); return; }   // FO-26-2
    const cells = body[r];
    const g = groupCol >= 0 ? cells[groupCol] : '';
    const company = (g && !/^(not state specific|nationwide|all states|multi[\s-]*state)/i.test(g) && !(insStateLead_(g) || {}).whole) ? g : '';
    let any = false;
    const row = keep.map(function (k) {
      if (k.derived === 'state') return rowState || 'Multi-state / other';
      if (k.derived === 'company') return company;
      let v = cells[k.c] || '';
      if (k.c !== nameCol && v) any = true;
      // PT3: the network status's obvious misspellings ("Out-f-Network",
      // "OON beneifts") are corrected and listed; anything else is kept as written.
      if (k.h === 'Network Status' && v) {
        const t = insNetworkTidy_(v);
        if (t !== v) { netFixed[v + '\u0001' + t] = (netFixed[v + '\u0001' + t] || 0) + 1; v = t; }
      }
      // PT4: a cell's obvious misspellings, and a person's exception named by role.
      if (k.c !== nameCol && v) {
        const vt = insPayorValueTidy_(v);
        if (vt.text !== v) { const fk = v + '\u0001' + vt.text + '\u0001' + vt.why; valFixed[fk] = (valFixed[fk] || 0) + 1; v = vt.text; }
      }
      // 26post Payor 3 (FO-26-5): the key defines its letters for the CODE
      // columns. The real Medicare / MA export has a "Plan Inserted Under Payor
      // In UMS System?" column of Yes / No / Y, where a Y is a plain yes — it
      // was rewritten to the key's "Yes, if Branch or Driver is located within
      // 100 miles", a condition that plan's row never stated.
      if (k.code && letters.indexOf(v) >= 0) { rewritten[v] = (rewritten[v] || 0) + 1; return key[v] + ' (' + v + ')'; }
      return v;
    });
    // A name with nothing recorded beside it is a reminder, not a rule — the
    // operator's sheet uses such rows as guides; they carry no acceptance.
    if (!any) { emptyRows.push(r + 3); return; }
    if (sectioned && allOther[i]) otherRows.push(r + 3);   // filed elsewhere; it does not split the group around it
    else {
      if (sectioned && rowState !== runState) {
        runState = rowState;
        if (rowState && rowState !== 'Not state specific') (runsOf[rowState] = runsOf[rowState] || []).push(r + 3);
        lastRun = { state: rowState, n: 0 };
      }
      lastRun.n++;
    }
    if (sectioned && !rowState) before.push(r + 3);
    // PT3: a plan whose name names ANOTHER state anywhere — "(NC)", "BCBS NC",
    // "AR-S001", "of Virginia" — and not its own is said, never moved.
    if (sectioned && rowState && rowState !== 'Not state specific') {
      const said = insPlanStatesNamed_(cells[nameCol]);
      const ownCode = US_STATE_NAMES[rowState.toLowerCase()];
      const other = said.named.filter(function (c) { return c !== ownCode; });
      if (other.length && said.named.indexOf(ownCode) < 0 && said.loose.indexOf(ownCode) < 0) {
        elsewhere.push('"' + cells[nameCol].slice(0, 60) + '" (row ' + (r + 3) + ', under ' + rowState + '; the name says ' + other.join(', ') + ')');
      }
    }
    if (rowState) held[rowState] = true;
    rows.push(row);
  });
  // A section is named only if a plan kept its state — a reminder row the
  // sheet opens a section with, and nothing after it, is no section.
  const sections = sectionNames.filter(function (n) { return held[n]; });
  if (sectioned) {
    changes.push('The plans are grouped by state in the sheet — each now carries its State: ' + sections.length + ' section(s) (' + sections.join(', ') + ').');
    const reads = Object.keys(fuzzy);
    if (reads.length) changes.push('State names read through a misspelling: ' + reads.map(function (k) { return '"' + k + '" → ' + fuzzy[k]; }).join(', ') + '.');
    if (before.length) changes.push(before.length + ' plan(s) come before the first state section — their State reads "Multi-state / other".');
    if (leftOut.length) changes.push(leftOut.length + ' row(s) above the first state section are left out (source rows ' + leftOut[0] + '–' + leftOut[leftOut.length - 1] +
      ') — they are hidden in this sheet and not plans the team uses. Show them in the sheet and tell the app\'s admin if that changes.');
    // 26post (F39): the three things the section reading decides without being told.
    if (reached.length) changes.push(reached.length + ' section(s) begin above their "not listed" row, on the row(s) that start with the same state — for example ' + reached.slice(0, 2).join(' and ') + '.');
    if (lateStarts.length) changes.push(lateStarts.length + ' plan(s) after the last state section begin with another state and are filed under it, not under the section above them: ' + lateStarts.slice(0, 12).join('; ') + (lateStarts.length > 12 ? '; …' : '') + '.');
    if (otherRows.length) changes.push(otherRows.length + ' "all other states" row(s) are filed as "Not state specific" — they are the rule for every state the sheet does not list (source row ' + otherRows.slice(0, 12).join(', ') + ').');
    const twice = Object.keys(runsOf).filter(function (st) { return runsOf[st].length > 1; });
    if (twice.length) changes.push(twice.map(function (st) { return st + ' has ' + runsOf[st].length + ' separate groups of rows (starting at row ' + runsOf[st].join(', ') + ')'; }).join('; ') + ' — each keeps the state; check that they do not give two different answers for the same plan.');
    if (lastRun.state && lastRun.state !== 'Not state specific' && lastRun.n > 0) changes.push('The last group, ' + lastRun.state + ', runs to the end of the sheet (' + lastRun.n + ' plan(s)) — a plan added below it takes that state unless its name begins with another state or it reads "all other states".');
    if (elsewhere.length) changes.push(elsewhere.length + ' plan(s) name a different state than the section they sit in and keep the section\'s state — move the row in the sheet if it is misfiled: ' + elsewhere.slice(0, 12).join('; ') + (elsewhere.length > 12 ? '; …' : '') + '.');
  }
  if (!sectioned && sectionNames.length) changes.push('Only ' + sectionNames.length + ' state section(s) could be read (' + sectionNames.join(', ') + ') — three are needed before the sheet is treated as grouped by state, so no plan carries a State.');
  if (companies) changes.push('Column A\'s insurer names are kept as the Company of their plan.');
  Object.keys(netFixed).forEach(function (k) {
    const p = k.split('\u0001');
    changes.push('Network Status "' + p[0] + '" → "' + p[1] + '" (a misspelling; ' + netFixed[k] + ' cell(s)).');
  });
  Object.keys(valFixed).forEach(function (k) {
    const p = k.split('\u0001');
    changes.push('"' + p[0] + '" → "' + p[1] + '" (' + p[2] + '; ' + valFixed[k] + ' cell(s)).');
  });
  Object.keys(rewritten).forEach(function (l) {
    changes.push(rewritten[l] + ' cell(s) reading "' + l + '" now read "' + key[l] + ' (' + l + ')", from the key.');
  });
  if (blankRows.length) changes.push(blankRows.length + ' blank row(s) dropped (source row ' + blankRows.slice(0, 12).join(', ') + (blankRows.length > 12 ? ', …' : '') + ').');
  if (unnamedRows.length) changes.push(unnamedRows.length + ' row(s) with no plan name dropped — no search could find them (source row ' + unnamedRows.slice(0, 12).join(', ') + (unnamedRows.length > 12 ? ', …' : '') + ').');
  if (emptyRows.length) changes.push(emptyRows.length + ' row(s) with a plan name and nothing recorded dropped — a reminder in the sheet, not an acceptance rule (source row ' + emptyRows.slice(0, 12).join(', ') + (emptyRows.length > 12 ? ', …' : '') + ').');
  return {
    grid: [keep.map(function (k) { return k.h; })].concat(rows),
    note: note, changes: changes, key: Object.assign({}, key, below.key),
    sourceRows: body.length, unnamedRows: unnamedRows.length, blankRows: blankRows.length, emptyRows: emptyRows.length,
    states: sectioned ? sections : [],
  };
}
/** PURE (Node-pinned) — PT4: a key written BELOW the table, one term per row:
 *  "MO  -->  Medicaid Only". The arrow cells find the term and meaning columns
 *  (the nearest filled cell either side); a row of the same two columns without
 *  an arrow ("MO/OOP  …  Not a Medicare covered item …") is an entry too. Only
 *  rows with no plan name count, and only when some row carries an arrow. The
 *  other cells of those rows are NOTES, in reading order (the delivery
 *  locations beside the key). Returns {key, notes, rows: body indexes}. */
function insPayorBelowKey_(body, nameCol) {
  const out = { key: {}, notes: [], rows: [] };
  const isArrow = function (x) { return /^-+>$/.test(String(x).trim()); };
  let termCol = -1, meanCol = -1;
  body.forEach(function (cells) {
    if (cells[nameCol] || termCol >= 0) return;
    const a = cells.findIndex(isArrow);
    if (a < 0) return;
    for (let c = a - 1; c >= 0; c--) if (cells[c]) { termCol = c; break; }
    for (let c = a + 1; c < cells.length; c++) if (cells[c]) { meanCol = c; break; }
  });
  if (termCol < 0 || meanCol < 0) return out;
  body.forEach(function (cells, r) {
    if (cells[nameCol] || !cells.some(function (x) { return x; })) return;
    const entry = cells[termCol] && cells[meanCol];
    const others = cells.filter(function (x, c) { return x && c !== termCol && c !== meanCol && !isArrow(x); });
    if (!entry && !others.length) return;
    if (!entry && !cells.some(isArrow) && !out.rows.length) return;   // nothing below the table yet
    if (entry) out.key[cells[termCol]] = cells[meanCol];
    others.forEach(function (x) { out.notes.push(x); });
    out.rows.push(r);
  });
  return out;
}
/** PURE (Node-pinned) — PT4: an acceptance cell with its obvious misspellings
 *  corrected ("Refferal", "faclity", "SanMarcos", "if patience asks") and a
 *  person's exception named by role ("Need Nikunj's Exception" → "Needs a
 *  supervisor exception" — the operator: the role, not the name). Returns
 *  {text, why}; anything else is written as it was. */
function insPayorValueTidy_(raw) {
  const v = String(raw == null ? '' : raw);
  let t = v.replace(/\bneeds?\s+[A-Z][a-z]+(?:'|\u2019)s\s+[Ee]xception\b/gi, 'Needs a supervisor exception');
  if (t !== v) return { text: t, why: 'named by role' };
  // 26post (operator 2026-12-07, FO-26-6): the Austin / San Antonio branch
  // note's "Must be a <name> Referral" is that branch's Field Ops Manager —
  // the role, not the person. Only on a line about Austin / San Antonio, and
  // never for a word that is not a name ("Must be a Priority Referral").
  let named = false;
  if (/austin\s*\/\s*san\s*antonio/i.test(v)) {
    t = v.replace(/\b[Mm]ust\s+be\s+an?\s+([A-Z][a-z]+)(?:'|\u2019)?s?\s+([Rr]ef+err?al)\b/g, function (m, who, word) {
      if (/^(priority|physician|doctor|facility|hospital|medicare|medicaid|direct|new)$/i.test(who)) return m;
      named = true;
      return 'Must be an Austin/San Antonio Field Ops Manager ' + word;
    });
  } else {
    t = v;
  }
  const base = t;
  t = base.replace(/\b(re)f?ferr?al\b/gi, function (w) { return /^R/.test(w) ? 'Referral' : 'referral'; })
    .replace(/\bfacl?it?y\b/gi, function (w) { return /^F/.test(w) ? 'Facility' : 'facility'; })
    .replace(/\bSanMarcos\b/g, 'San Marcos')
    .replace(/\bif patience asks\b/gi, 'if patient asks');
  return { text: t, why: named ? 'named by role' : (t !== v ? 'a misspelling' : '') };
}
/** PURE (Node-pinned) — PT4: a code column's header split into its item
 *  CATEGORY and its code label — "Walker: E0143 & E0156" → {group: 'Walker',
 *  label: 'E0143 & E0156'}. A header with no category is {group: '', label}. */
function insCodeGroupSplit_(h) {
  const t = String(h == null ? '' : h).trim();
  const m = /^([^:]{1,60}?):\s+(.+)$/.exec(t);
  if (m && /[A-Za-z]/.test(m[1]) && !/^[A-Za-z]\d{4}/.test(m[1]) && hcpcsParse_(m[2]).shaped) return { group: m[1].trim(), label: m[2].trim() };
  return { group: '', label: t };
}
/** PURE (Node-pinned) — PT3: the states a plan's NAME names, for the import
 *  preview's misfiled-row check. `named` are certain: a full state name
 *  anywhere ("of Virginia", the longest first so West Virginia is not
 *  Virginia), DC however written, a two-letter code in parentheses ("(NC)"),
 *  a bare upper-case code ("BCBS NC") or a plan code's prefix ("AR-S001").
 *  `loose` are the bare codes that are also words or other terms ("ME", "OR",
 *  "IN", "PA" = prior auth, "MA" = Medicare Advantage, "LA" = Los Angeles,
 *  "PR" = patient responsibility) — they never accuse a row, but a row whose
 *  own state is one of them is not accused either. "(MA)" and "(PR)" stay
 *  loose: on these sheets they mean Medicare Advantage and patient
 *  responsibility. */
function insPlanStatesNamed_(name) {
  const AMBIG = { MA: 1, PA: 1, OR: 1, IN: 1, ME: 1, OK: 1, HI: 1, DE: 1, CO: 1, ID: 1, AS: 1, MD: 1, LA: 1, PR: 1 };
  const known = {};
  Object.keys(US_STATE_NAMES).forEach(function (n) { known[US_STATE_NAMES[n]] = true; });
  const named = [], loose = [];
  const add = function (list, c) { if (known[c] && list.indexOf(c) < 0) list.push(c); };
  const s = String(name == null ? '' : name)
    .replace(/\bw[a-z]{0,2}shington\s*(d\.?\s*c\b\.?|district\s+of\s+columbia)/ig, ' DC ');
  const re = /(^|[\s(,\/])([A-Z]{2})(?=$|[\s\-),.\/:])/g;
  let m;
  while ((m = re.exec(s))) {
    const c = m[2];
    const paren = m[1] === '(' && s.charAt(m.index + m[0].length) === ')';
    if (paren ? (c === 'MA' || c === 'PR') : AMBIG[c]) add(loose, c); else add(named, c);
  }
  let low = ' ' + s.toLowerCase().replace(/[^a-z]+/g, ' ') + ' ';
  Object.keys(US_STATE_NAMES).sort(function (a, b) { return b.length - a.length; }).forEach(function (n) {
    if (low.indexOf(' ' + n + ' ') < 0) return;
    add(named, US_STATE_NAMES[n]);
    low = low.split(' ' + n + ' ').join(' # ');
  });
  const lead = insStateLead_(name);
  if (lead && !lead.read) add(named, lead.code);
  return { named: named, loose: loose };
}
/** PURE (Node-pinned) — PT3: a Network Status cell with its obvious
 *  misspellings corrected — "Out-f-Network" → "Out-of-Network", "outof" →
 *  "out of", and a word within two letters of "network" or "benefits"
 *  ("beneifts", "netwrok"). Case is kept; every other word stays as written. */
function insNetworkTidy_(raw) {
  let s = String(raw == null ? '' : raw);
  s = s.replace(/\b(out)([\s-]+)f([\s-]+)(?=netw)/ig, function (m, o, a, b) { return o + a + 'of' + b; });
  s = s.replace(/\b(out)(of)(?=[\s-]*net)/ig, '$1 $2');
  return s.replace(/[A-Za-z]{5,}/g, function (w) {
    const l = w.toLowerCase();
    const target = ['network', 'benefits'].filter(function (t) {
      return l !== t && l + 's' !== t && Math.abs(l.length - t.length) <= 2 && insEditDistance_(l, t) <= 2;
    })[0];
    if (!target) return w;
    if (w === w.toUpperCase()) return target.toUpperCase();
    return w.charAt(0) === w.charAt(0).toUpperCase() ? target.charAt(0).toUpperCase() + target.slice(1) : target;
  });
}
/** PURE (Node-pinned) — PT3: a plan name as a cross-table key — case and
 *  punctuation ignored, so "Anthem MediBlue (VA)" and "ANTHEM MEDIBLUE (VA) "
 *  are one plan. */
function insPayorNameKey_(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
/** PURE (Node-pinned) — PT3: where two listings of one plan, in two payor
 *  tables, give DIFFERENT answers on a code both fill. Codes are read by token
 *  (the column titles differ between sheets); a blank on either side is no
 *  answer, so never a disagreement; spacing and case are not differences.
 *  Codes with the same pair of answers are grouped: [{codes, here, there}]. */
function insPayorCrossDiff_(hA, rA, hB, rB) {
  const vals = function (h, r) {
    const m = {};
    (h || []).forEach(function (x, i) {
      const p = hcpcsParse_(insCodeGroupSplit_(x).label);
      if (!p.shaped || !p.certain) return;
      const v = String(r[i] == null ? '' : r[i]).trim();
      if (!v) return;
      p.tokens.forEach(function (t) { m[t] = m[t] || []; if (m[t].indexOf(v) < 0) m[t].push(v); });
    });
    return m;
  };
  const a = vals(hA, rA), b = vals(hB, rB);
  const groups = {}, order = [];
  const flat = function (x) { return x.toLowerCase().replace(/\s+/g, ''); };
  Object.keys(a).sort().forEach(function (t) {
    if (!b[t]) return;
    const here = a[t].join(' / '), there = b[t].join(' / ');
    if (flat(here) === flat(there)) return;
    const k = here + '\u0001' + there;
    if (!groups[k]) { groups[k] = { codes: [], here: here, there: there }; order.push(k); }
    groups[k].codes.push(t);
  });
  return order.map(function (k) { return groups[k]; });
}
/** PURE (Node-pinned) — PT2: the source's top-left note, tidied: an editor's
 *  "Added:" prefix and the quotes around it, and the "----Plan Name --" column
 *  title the BCBS tab runs into its note, removed; a bare title or number is
 *  no note. Capped at INS_PAYOR_NOTE_MAX. */
function insPayorNoteTidy_(raw) {
  let t = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
  t = t.replace(/^added:\s*/i, '').trim();
  if (/^".*"$/.test(t)) t = t.slice(1, -1).trim();
  t = t.replace(/\s*-{2,}\s*plan\s*name\s*-{2,}\s*/gi, '. ').replace(/\s+/g, ' ').trim();
  if (!t || /^\d+$/.test(t) || /^(insurance|payors?|plans?)( name)?$/i.test(t)) return '';
  return t.slice(0, INS_PAYOR_NOTE_MAX);
}
/** PURE (Node-pinned) — PT2: is this plan row a catch-all for plans the sheet
 *  does not list ("Alabama UHC HMO If It's Not Listed Below", "Unlisted Alaska
 *  BCBS (Blue) Plans", "Alaska Medicaid (Traditional and Unlisted MCOs)",
 *  "TEXAS-All TX UHC Plans unless the specific plan code is below")? */
function insPayorCatchAll_(name) {
  return /not\s+listed\s+below|\bunlisted\b|\bunless\b.*\bbelow\b/i.test(String(name == null ? '' : name));
}
/** PURE (Node-pinned) — PT2: the US state a text BEGINS with, by full name
 *  (never a two-letter code — "OK", "IN", "ME" are words). A name run into the
 *  next word ("WyomingHMO") is read; a misspelling within one letter (two for
 *  a name of eight letters or more) is read and reported as `read`. `whole` is
 *  true when the text is the state name and nothing else. Returns
 *  { code, name, whole, read } or null. */
function insStateLead_(text) {
  const raw = String(text == null ? '' : text);
  // "Washington D.C" and "Washington District of Columbia" are DC, never the state.
  const t = raw.toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^w[a-z]{0,2}shington (d c|dc|district of columbia)\b/, 'district of columbia');
  if (!t) return null;
  const names = Object.keys(US_STATE_NAMES).sort(function (a, b) { return b.length - a.length; });
  const disp = function (n) {
    return n.replace(/\b[a-z]/g, function (ch) { return ch.toUpperCase(); }).replace(/\bOf\b/g, 'of');
  };
  const canon = {};
  Object.keys(US_STATE_NAMES).forEach(function (n) { if (!canon[US_STATE_NAMES[n]]) canon[US_STATE_NAMES[n]] = n; });
  for (let i = 0; i < names.length; i++) {
    const n = names[i];
    if (t === n || t.indexOf(n + ' ') === 0 || (t.indexOf(n) === 0 && /^[a-z]/.test(t.slice(n.length)) && t.slice(n.length).length >= 2)) {
      const code = US_STATE_NAMES[n];
      return { code: code, name: disp(canon[code]), whole: t === n || t === n + ' state', read: '' };
    }
  }
  const words = t.split(' ');
  for (let i = 0; i < names.length; i++) {
    const n = names[i];
    const k = n.split(' ').length;
    const w = words.slice(0, k).join(' ');
    const allow = n.replace(/ /g, '').length >= 8 ? 2 : 1;
    if (n.length >= 6 && Math.abs(w.length - n.length) <= allow && insEditDistance_(w, n) <= allow) {
      const code = US_STATE_NAMES[n];
      return { code: code, name: disp(canon[code]), whole: words.length === k, read: raw.trim().split(/\s+/).slice(0, k).join(' ') };
    }
  }
  return null;
}
/** PURE — Levenshtein distance, for a state name's misspelling only. */
function insEditDistance_(a, b) {
  const m = a.length, n = b.length;
  let prev = [];
  for (let j = 0; j <= n; j++) prev.push(j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur.push(Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
    prev = cur;
  }
  return prev[n];
}
/** PURE — a spreadsheet column letter for a 0-based index. */
function insColLetter_(c) {
  let s = '', n = c + 1;
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
/** PT1: the payor tables the insurance lookup searches, in KB_DATA_TABLES
 *  order — every allowlisted table that names a `payorTable` label. */
function insPayorTables_() {
  return Object.keys(KB_DATA_TABLES).filter(function (k) { return KB_DATA_TABLES[k].payorTable; })
    .map(function (k) { return { key: k, tab: KB_DATA_TABLES[k].tab, label: KB_DATA_TABLES[k].payorTable }; });
}
/** PURE (Node-pinned) — PT1: the stored notes as a map {tableKey: {text, key,
 *  at, by}}. PT1a's single-table value ({text, at, by}) is InsurancePayors'. */
function insPayorNotesParse_(raw) {
  if (!raw) return {};
  const o = JSON.parse(raw);
  if (!o || typeof o !== 'object') return {};
  if (typeof o.text === 'string') return { InsurancePayors: { text: o.text, key: null, at: String(o.at || ''), by: String(o.by || '') } };
  const out = {};
  Object.keys(o).forEach(function (k) {
    const e = o[k];
    if (e && typeof e === 'object') out[k] = { text: String(e.text || ''), key: (e.key && typeof e.key === 'object') ? e.key : null, at: String(e.at || ''), by: String(e.by || ''),
      importedAt: String(e.importedAt || '') };   // FO-26-97: the table's last import, whatever its shape
  });
  return out;
}
/** Every payor table's standing note and source key — what the last source
 *  upload of each said. THROWS when the value cannot be read, so the caller
 *  can say so (a rule reps should see must not vanish silently, g53). */
function insPayorNotes_() {
  return insPayorNotesParse_(PropertiesService.getScriptProperties().getProperty(INS_PAYOR_NOTE_PROP));
}
// ════════════════════════════════════════════════════════════════════════════
//  OOP PRICING LOOKUP (operator 2026-09-16) — the NINTH store, read LIVE
// ════════════════════════════════════════════════════════════════════════════

/** The pricing table: a NAMED TAB in the KB store, the `InsurancePayors`
 *  pattern exactly (same store, same class, same maintainer, and the search
 *  below already reuses that lookup's scorer).
 *
 *  NAMED, not "the first sheet". The first version of this reader lived in a
 *  spreadsheet of its own and took `getSheets()[0]`, which was fine while the
 *  file existed for one purpose — and would have failed SILENTLY the moment it
 *  moved, because columns are discovered by header: it would have found the KB
 *  tab, matched no `price` header, and rendered every row blank rather than
 *  throwing. A missing tab says exactly what to create. */
function oopSheet_() {
  const sh = getKbSS_().getSheetByName(OOP_PRICING_TAB);
  if (!sh) {
    throw new Error('OOP pricing is not set up yet — create a tab named "' + OOP_PRICING_TAB +
      '" in the KB spreadsheet, with the item name in column A.');
  }
  return sh;
}

/** PURE (Node-pinned): what ROLE a header column plays, or '' for none.
 *
 *  Header-name discovery rather than fixed positions, because the operator owns
 *  the file and may reorder it — the same reason searchInsurancePayors matches
 *  `waystar|network|qualif|reimbur` on the stem rather than the exact string.
 *
 *  ORDER IS LOAD-BEARING IN THREE PLACES, none of them obvious:
 *
 *   1. `effective` before `price` — "Effective Price Date" contains both stems
 *      and the date reading is the safe one; mistaking a date column for the
 *      price would put a date in front of a customer as a dollar figure.
 *   2. `price` before `name` — "Item Price" contains the item stem, and reading
 *      a money column as the product name would make every row unsearchable
 *      AND put a price where the name belongs.
 *   3. `code` before `name` — a header like "Item Code" is the code.
 *
 *  `name` and `code` were added 2026-09-16 when the operator supplied their real
 *  header row. The reader had ASSUMED column A was the item name; theirs is
 *  `HCPCS`, with the item in column C — so every search by product name scored
 *  zero and the composer would have quoted a billing code to a customer. */
function oopHeaderRole_(header) {
  const h = String(header == null ? '' : header).trim();
  if (!h) return '';
  if (/effective|as[\s_-]*of/i.test(h)) return 'effective';
  if (/area|eligib|region|territor/i.test(h)) return 'eligibility';
  if (/price|cost|oop|amount|charge|\$/i.test(h)) return 'price';
  if (/hcpcs|\bcode\b|\bsku\b|catalog|part\s*(no|num|#)/i.test(h)) return 'code';
  if (/^\s*(item|product|equipment|device|name|description)\b/i.test(h)) return 'name';
  // An image column is RECOGNISED so it can be DROPPED. Left unrecognised it
  // rides along as a "detail" beside the price, and the first time the operator
  // fills it the rep sees a raw Drive URL in a price result.
  if (/^\s*(image|photo|picture|thumbnail|img)\b/i.test(h)) return 'image';
  return '';
}

/** PURE (Node-pinned): which column holds the item NAME.
 *
 *  Returns the index of the first `name`-role header, or 0 when there is none —
 *  the original contract (column A is the item) kept as the fallback, because a
 *  single-purpose sheet with a bare "Item" in A1 has no name header to find and
 *  must keep working.
 *
 *  Reported by the diagnostics. That is not decoration: against the operator's
 *  real sheet the diagnostics said `missing: []` and read CLEAN while every
 *  lookup returned nothing, because the one assumption that was wrong was the
 *  one it never showed. */
function oopNameCol_(headers) {
  for (let c = 0; c < (headers || []).length; c++) {
    if (oopHeaderRole_(headers[c]) === 'name') return c;
  }
  return 0;
}

/** PURE (Node-pinned): one pricing row → the result object.
 *
 *  `prices` is EVERY price-role column in sheet order, each with its header as
 *  the label, because the operator's sheet carries three customer-facing totals
 *  for one item — pick-up, with shipping, with tech delivery. Collapsing them to
 *  one number is not a simplification, it is a wrong quote: the base price is
 *  correct only for a customer collecting in person. `price` remains the FIRST
 *  of them, which is what a single-price sheet has and what the eligibility
 *  surface shows.
 *
 *  Anything unrecognised rides along in `details` VERBATIM — an unknown column
 *  is shown, never dropped and never guessed at (the payor-row discipline,
 *  INV-169's spirit). `image` is the one deliberate exception. */
function oopRowObj_(headers, row) {
  const nameCol = oopNameCol_(headers);
  const out = { name: String(row[nameCol] == null ? '' : row[nameCol]).trim(),
    code: '', price: '', prices: [], eligibility: '', effective: '', details: [] };
  for (let c = 0; c < headers.length; c++) {
    if (c === nameCol) continue;
    const h = String(headers[c] == null ? '' : headers[c]).trim();
    if (!h) continue;
    const v = String(row[c] == null ? '' : row[c]).trim();
    const role = oopHeaderRole_(h);
    if (role === 'image') continue;
    if (role === 'price') { if (v) out.prices.push({ label: h, value: v }); }
    else if (role === 'code' && !out.code) out.code = v;
    else if (role === 'eligibility' && !out.eligibility) out.eligibility = v;
    else if (role === 'effective' && !out.effective) out.effective = v;
    else if (v) out.details.push({ label: h, value: v });
  }
  out.price = out.prices.length ? out.prices[0].value : '';
  // The join key, parsed HERE so both OOP surfaces carry it from the ONE row
  // resolver — the g126 discipline that R-1 applied to the price list applies
  // to this for the same reason: a second parse is a second thing to drift.
  out.codes = hcpcsParse_(out.code);
  return out;
}

/** PURE (Node-pinned): the price entry a quote claims, by LABEL.
 *
 *  A quote names the column it came from, so re-verification compares the price
 *  the customer was actually shown rather than whichever column happens to be
 *  leftmost today. Without this, editing "W/ Shipping Cost" would not refuse a
 *  send quoting it, and editing the base price WOULD refuse one quoting
 *  shipping — both wrong, in opposite directions.
 *
 *  A blank label means a single-price sheet: the first entry. */
function oopPriceByLabel_(prices, label) {
  const list = prices || [];
  const l = String(label == null ? '' : label).trim();
  if (!l) return list.length ? list[0] : null;
  for (let i = 0; i < list.length; i++) {
    if (String(list[i].label).trim() === l) return list[i];
  }
  return null;
}

/** Rep-callable, read-only, no lock. Top-N item matches for a query.
 *
 *  Scores through `insPayorScore_` — the SAME scorer the payor lookup uses,
 *  reused rather than copied: two scorers for two lookups is two things to keep
 *  in step, and nobody would notice them diverging.
 *
 *  Scans the item NAME and the CODE, taking the better of the two, because a rep
 *  mid-call has whichever the customer gave them. Before 2026-09-16 it scanned
 *  column A only; against the operator's real sheet that is `HCPCS`, so a search
 *  for "Drive Scout" scored 0 and rendered the deliberate "not in the sheet"
 *  refusal about an item that was in the sheet.
 *
 *  FAILURE POSTURE, inherited deliberately: a wrong price is a billing error, so
 *  the failure mode is "no match" (visible) and never a confident wrong number.
 *  Ties and near-misses ride along so the REP judges ambiguity. */
/** PURE (Node-pinned): the ONE match score for an OopPricing row — the item
 *  NAME or the CODE, whichever scores higher. Both `searchOopPricing` and
 *  `checkOopEligibility` call this; before 2026-09-17 the eligibility check
 *  still scored `rows[i][0]` (the HCPCS column on the operator's sheet), so a
 *  filtered eligibility query returned "No item matched" for a listed item —
 *  the OOP-C defect again, on the second surface. Two readers of one operator
 *  sheet share ONE resolver (`oopRowObj_`) and ONE scorer (this). */
function oopMatchScore_(o, q) {
  if (!o) return 0;
  return Math.max(o.name ? insPayorScore_(o.name, q) : 0, o.code ? insPayorScore_(o.code, q) : 0);
}
/** 26post O2 + FO-26-112 — each listed item's picture KEY (never an address),
 *  from the index an admin press wrote. ONE helper for every endpoint that lists
 *  OopPricing items: no index is no pictures, and a failed index read never
 *  fails the answer it rides. */
function oopAttachImageKeys_(list) {
  let imgIdx = {};
  try { imgIdx = oopImageIndex_(); } catch (eI) { imgIdx = {}; }
  (list || []).forEach(function (m) { const e = imgIdx[m.name + '\u0001' + String(m.code || '').trim()]; if (e && e.key) m.imageKey = e.key; });
  return list;
}
function searchOopPricing(query) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const q = String(query || '').trim();
    if (q.length < 2) return { matches: [], total: 0 };
    const sh = oopSheet_();
    const last = Math.min(sh.getLastRow(), OOP_MAX_ROWS + 1);
    if (last < 2) return { matches: [], total: 0, notFound: true };
    const width = sh.getLastColumn();
    // getDisplayValues throughout — the operator's sheet formats a price the way
    // they mean it to read, and reinterpreting a foreign-authored cell is the
    // INV-64 mistake. A currency cell handed back as a raw float would show a
    // customer a different number than the sheet does.
    const headers = sh.getRange(1, 1, 1, width).getDisplayValues()[0];
    const rows = sh.getRange(2, 1, last - 1, width).getDisplayValues();
    const scored = [];
    for (let i = 0; i < rows.length; i++) {
      const o = oopRowObj_(headers, rows[i]);
      if (!o.name && !o.code) continue;                 // a blank row is not a miss
      const sc = oopMatchScore_(o, q);
      if (sc > 0) scored.push({ i: i, score: sc, o: o });
    }
    scored.sort(function (a, b) { return b.score - a.score; });
    const matches = scored.slice(0, OOP_TOP).map(function (t) { return t.o; });
    oopAttachImageKeys_(matches);   // 26post O2
    return { matches: matches, total: scored.length, notFound: scored.length === 0,
      cap: OOP_TOP, truncated: sh.getLastRow() > OOP_MAX_ROWS + 1 };
  } catch (err) { return { error: 'OOP pricing lookup failed: ' + err.message }; }
}

/** PURE (Node-pinned): the ONE canonical rendering of a quoted price, used by
 *  the composer picker to build the line it inserts AND by the send to rebuild
 *  that line from LIVE sheet data. The two must agree character for character —
 *  that is not a coincidence to preserve, it IS the verification: the send
 *  refuses unless the message still contains the line this function derives
 *  from the sheet as it reads right now.
 *
 *  The price is rendered VERBATIM as the sheet displays it. We do not add a
 *  currency symbol, pad decimals or reformat: the operator's cell is how they
 *  mean the number to read, and a price in front of a paying customer is the
 *  last place to improve on their formatting (the getDisplayValues discipline
 *  this whole reader is built on). */
function oopQuoteLine_(name, price, label) {
  const n = String(name == null ? '' : name).trim();
  const p = String(price == null ? '' : price).trim();
  const l = String(label == null ? '' : label).trim();
  if (!n || !p) return '';
  // The LABEL is the operator's own column header, VERBATIM, for the same
  // reason the price is: inventing friendlier wording for "W/ Tech Delivery
  // Cost" means guessing at what they meant, in an email a customer pays
  // against. A single-price sheet passes no label and reads exactly as before.
  // FO-28-78 (operator 2026-12-23): the sheet's effective date is not in the
  // line — the price is read again at the send, so it told the customer nothing.
  // A page opened before this still ends its line with the date; that line
  // CONTAINS this one, so its send goes through (oopBodyHasLine_).
  return n + (l ? ' (' + l + ')' : '') + ' \u2014 ' + p;
}

/** Re-verify every price line the composer says it inserted, against the sheet
 *  as it reads AT SEND TIME. Returns `{ error }` to refuse the send, or
 *  `{ quoted: [{name, price, effective, line}] }` on success.
 *
 *  WHY this exists, and why it refuses rather than warns: the operator's answer
 *  on 2026-09-16 was that a quoted price IS a commitment — the rep processes
 *  payment on the same call. So three things must be true of a number in a sent
 *  email, and none of them is true without this function:
 *
 *   1. It came from the sheet, not from a rep's typing. The picker inserts it,
 *      but a textarea is a textarea; nothing stops an edit afterwards.
 *   2. It is still the price. A lookup at 10:02 and a send at 10:40 can
 *      straddle an operator edit, and the failure — a rep collecting a
 *      superseded price — is discovered from the customer, never from the app.
 *   3. It is auditable. The sheet will have moved on by the time anyone
 *      disputes the charge, so the row this send writes is the ONLY
 *      reconstruction of what the customer was told.
 *
 *  FAIL DIRECTION (g41 — it is chosen, not inherited): CLOSED. An unreadable
 *  store, a vanished item, a changed price and an edited line all REFUSE, with
 *  a message saying which. The alternative — send anyway, note it in the audit —
 *  trades a blocked send for a wrong commitment, which is the trade this
 *  feature exists to refuse.
 *
 *  A quote whose line is NO LONGER IN THE MESSAGE at all and whose price is
 *  unchanged is not an error: the rep inserted it, thought better of it and
 *  deleted it. It is dropped from the audit, because nothing was quoted. */
/** PURE (Node-pinned) — KB2-7 (cycle 23): does `body` carry `line` as a WHOLE
 *  quote line? A bare substring test let "Scooter — $100" verify inside
 *  "Scooter — $1000", so the send went out and the audit row recorded "$100
 *  verified" while the customer was quoted ten times that. The line must not
 *  run on into more of a number (a digit, or "."/"," followed by a digit) and
 *  must not start in the middle of a word. */
function oopBodyHasLine_(body, line) {
  const b = String(body == null ? '' : body), l = String(line == null ? '' : line);
  if (!l) return false;
  for (let at = b.indexOf(l); at >= 0; at = b.indexOf(l, at + 1)) {
    const before = at > 0 ? b.charAt(at - 1) : '';
    const after = b.charAt(at + l.length), after2 = b.charAt(at + l.length + 1);
    if (before && /[A-Za-z0-9]/.test(before)) continue;
    if (/[0-9]/.test(after)) continue;
    if ((after === '.' || after === ',') && /[0-9]/.test(after2)) continue;
    return true;
  }
  return false;
}
function oopVerifyQuotes_(quotes, message) {
  const list = Array.isArray(quotes) ? quotes : [];
  if (!list.length) return { quoted: [] };
  if (list.length > OOP_QUOTE_MAX) {
    return { error: 'Too many price lines on one email (max ' + OOP_QUOTE_MAX + ').' };
  }
  const body = String(message == null ? '' : message);

  let sh, headers, rows, width;
  try {
    sh = oopSheet_();
    width = sh.getLastColumn();
    const last = Math.min(sh.getLastRow(), OOP_MAX_ROWS + 1);
    if (last < 2) return { error: 'The OOP pricing sheet is empty — the quoted price could not be verified.' };
    headers = sh.getRange(1, 1, 1, width).getDisplayValues()[0];
    rows = sh.getRange(2, 1, last - 1, width).getDisplayValues();
  } catch (err) {
    // Deliberately NOT a best-effort skip. An unreachable pricing store at send
    // time means the number in this email is unverified, and an unverified
    // commitment is the thing we refuse (g53's rule, applied to a price).
    return { error: 'The OOP pricing sheet could not be read, so the quoted price could not be verified: ' + err.message };
  }

  // Keyed by the header-discovered NAME column — the same column the picker's
  // `searchOopPricing` match carried as `name`. Until 2026-09-17 this keyed on
  // column A, which on the operator's real sheet is HCPCS, so `byName` held
  // billing codes and EVERY quoted send was refused with "no longer lists" for
  // an item that was listed. The fail direction was closed (no wrong price
  // shipped), but the feature was dead. Two readers of one operator sheet
  // share ONE column resolver: oopNameCol_.
  const nameCol = oopNameCol_(headers);
  // K7 (cycle 22): EVERY row carrying a name, not the first. Two rows can
  // share an item name (the same product under two HCPCS codes, or a pick-up
  // and a delivered SKU), and keying on the first meant a price the picker
  // offered from the second could never be sent: the send compared it with the
  // wrong row and refused it as "changed". The quote now names its code, and
  // a line is verified if ANY row that could have produced it still does.
  const byName = {};
  for (let i = 0; i < rows.length; i++) {
    const key = String(rows[i][nameCol] == null ? '' : rows[i][nameCol]).trim().toLowerCase();
    if (key) (byName[key] = byName[key] || []).push(rows[i]);
  }

  const out = [];
  for (let i = 0; i < list.length; i++) {
    const q = list[i] || {};
    const name = String(q.name == null ? '' : q.name).trim();
    if (!name) continue;
    let cands = (byName[name.toLowerCase()] || []).map(function (r) { return oopRowObj_(headers, r); });
    const code = String(q.code == null ? '' : q.code).trim().toLowerCase();
    if (code && cands.length) {
      cands = cands.filter(function (o) {
        // Cycle 28 F10(b): `o.codes` is hcpcsParse_'s object — its TOKENS are the
        // codes a multi-code cell holds ("[object Object]" was compared before).
        const codes = [String(o.code || '')].concat((o.codes && o.codes.tokens) || []).map(function (c) { return String(c || '').trim().toLowerCase(); });
        return codes.indexOf(code) >= 0;
      });
    }
    if (!cands.length) {
      return { error: 'The pricing sheet no longer lists "' + name + '"' + (code ? ' (' + q.code + ')' : '') +
        '. Re-check the price before sending.' };
    }
    // Resolve the price BY THE LABEL the quote names, not by whichever column is
    // leftmost today. A sheet with pick-up / shipped / tech-delivery totals has
    // several right answers per item, and comparing the wrong one refuses in
    // BOTH directions: an edit to the column actually quoted would sail
    // through, while an edit to a column nobody quoted would block an honest
    // send.
    const label = String(q.label == null ? '' : q.label).trim();
    const claimed = String(q.price == null ? '' : q.price).trim();
    const resolved = cands.map(function (o) {
      const e = oopPriceByLabel_(o.prices, label);
      return { live: o, entry: e, line: (e && e.value) ? oopQuoteLine_(o.name, e.value, label) : '' };
    });
    const hit = resolved.filter(function (x) { return x.line && oopBodyHasLine_(body, x.line); })[0];
    if (hit) {
      out.push({ name: hit.live.name, price: hit.entry.value, effective: hit.live.effective, label: label, line: hit.line });
      continue;
    }
    // No row still produces a line the message carries. Explain against the
    // row the claim most plausibly came from: one whose price still equals the
    // claim, else the first.
    const priced = resolved.filter(function (x) { return x.entry && x.entry.value; });
    if (!priced.length) {
      return label
        ? { error: 'The pricing sheet no longer has a "' + label + '" for "' + name + '". Remove the line and re-insert it.' }
        : { error: 'The pricing sheet has no price on file for "' + name + '" any more. Remove the line or check with a manager.' };
    }
    const best = priced.filter(function (x) { return x.entry.value === claimed; })[0] || priced[0];
    const entry = best.entry;
    // Not present as the sheet now renders it. Say WHICH of the two reasons.
    if (claimed && claimed !== entry.value) {
      return { error: 'The price for "' + name + '"' + (label ? ' (' + label + ')' : '') +
        ' changed since you looked it up (' + claimed +
        ' \u2192 ' + entry.value + '). Re-insert it and review the email before sending.' };
    }
    // The price is unchanged, so the line is not stale — it was either DELETED
    // or EDITED, and those end very differently. A deleted line leaves nothing
    // in the email; an edited one leaves a price-like figure that no longer
    // matches anything we can verify. Discriminate on the PRICE STRING: if it
    // still appears anywhere in the body, a number is being quoted that this
    // function cannot vouch for, and an unverifiable commitment refuses.
    //
    // THE BOUNDARY, stated rather than implied: a rep who overtypes the figure
    // with a DIFFERENT number defeats this, exactly as a rep who types a price
    // for an item they never picked does. The promise this feature makes is
    // that a price the PICKER inserted is server-sourced and current — not that
    // no wrong number can ever reach an email. Pretending otherwise would be
    // the more dangerous claim.
    if (body.indexOf(entry.value) >= 0 || (claimed && body.indexOf(claimed) >= 0)) {
      return { error: 'The inserted price line for "' + name + '" was edited. Prices must be inserted by the picker \u2014 remove the line and re-insert it.' };
    }
    // Nothing price-like left: the rep inserted it and thought better of it.
    // Nothing was quoted, so nothing is audited.
  }
  return { quoted: out };
}
// ── 26post O1 (operator 2026-12-09): the OOP Order tool ────────────────────
// The department email's OOP Order subform takes the item FROM the pricing
// sheet: the rep searches it, the delivery method is one of the item's own
// price columns (pick-up / with shipping / with tech delivery — each a total,
// the operator's), and a quantity. The price is a commitment (OOP-B), so the
// unit price is re-read from the sheet at Preview and again at Send — before
// the send takes the lock (g17) — and the totals are computed HERE from it,
// never from the page. A price that changed refuses with what it is now.
// "Enter a price by hand" stays for an item the sheet does not carry, and the
// email says so.

/** PURE (Node-pinned) — a sheet price as one number: "$1,234.50" → 1234.5;
 *  null when the cell is not a single amount ("Call for price", "$90-$120"). */
function oopMoney_(v) {
  const t = String(v == null ? '' : v).replace(/[$,\s]/g, '');
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : null;
}
/** PURE (Node-pinned) — the order's figures from a unit price: the subtotal
 *  (unit × quantity), the estimated tax when the oopSalesTax toggle is on and
 *  the order is not Rx-exempt, and the total — to the cent, as strings. */
function oopOrderTotals_(unit, qty, taxOn, rxYes, rate) {
  const sub = Math.round(unit * qty * 100) / 100;
  const tax = (!taxOn || rxYes) ? 0 : Math.round(sub * (Number(rate) || 0) * 100) / 100;
  return { subtotal: sub.toFixed(2), taxAmt: !taxOn ? '' : (rxYes ? '0.00 (Rx Exempt)' : tax.toFixed(2)),
    totalCost: (Math.round((sub + tax) * 100) / 100).toFixed(2) };
}
/** PURE (Node-pinned) — the delivery-area answer the order carries, cleaned:
 *  {verdict, why, near, confirmed, address}. An answer this app cannot name reads
 *  "unchecked" — never a "yes" nobody gave. */
function oopOrderElig_(e) {
  const o = (e && typeof e === 'object') ? e : {};
  const v = String(o.verdict == null ? '' : o.verdict).trim();
  return { verdict: OOP_ORDER_ELIG.indexOf(v) >= 0 ? v : 'unchecked',
    why: String(o.why == null ? '' : o.why).trim().slice(0, OOP_ORDER_WHY_MAX),
    near: v === 'yes' && o.near === true,
    confirmed: o.confirmed === true,
    address: String(o.address == null ? '' : o.address).trim().slice(0, KB_MAP_QUERY_MAX) };
}
/** PURE (Node-pinned) — cycle 28 F3: an address as two readings of it are
 *  compared — case and runs of spaces do not make a different address. The
 *  composer's twin is `cnOopAddrKey_` (a drift refuses a send, never passes
 *  one — pinned together). */
function oopAddrKey_(a) {
  return String(a == null ? '' : a).toLowerCase().replace(/\s+/g, ' ').trim();
}
/** PURE (Node-pinned) — 28post Batch 6: the items of an order picked from the
 *  sheet, whichever shape it has. An order made before one could hold several
 *  carries its one item's fields itself; it reads as a list of one. */
function oopOrderItems_(od) {
  if (!od || typeof od !== 'object') return [];
  if (Array.isArray(od.items)) return od.items.filter(function (it) { return it && typeof it === 'object' && !Array.isArray(it); });
  return String(od.item == null ? '' : od.item).trim() ? [od] : [];
}
/** PURE (Node-pinned) — an order picked from the sheet, checked against the
 *  sheet's rows as they read NOW. `od` is what the page sent: `items` (each
 *  item, code, method, unitPrice, qty, elig) and rxPresent; `ctx` = {taxOn,
 *  rate, address} — `address` the order's shipping address as the email will
 *  carry it. Returns {error} — the FIRST item that cannot be sent, by name — or
 *  {details}: every item as oopOrderLine_ read it, and one set of figures over
 *  them all. The tax is on the order's subtotal, rounded once. */
function oopOrderFromRows_(od, headers, rows, ctx) {
  const items = oopOrderItems_(od);
  if (!items.length) return { error: 'Pick the item from the pricing sheet (or choose "Enter a price by hand") before previewing.' };
  if (items.length > OOP_ORDER_ITEMS_MAX) {
    return { error: 'One order can hold ' + OOP_ORDER_ITEMS_MAX + ' items (this one has ' + items.length + ') — send the rest as a second order.' };
  }
  const lines = [];
  for (let i = 0; i < items.length; i++) {
    const v = oopOrderLine_(items[i], headers, rows, ctx);
    if (v.error) return v;
    lines.push(v.line);
  }
  const rxYes = String(od.rxPresent || '') === 'Yes';
  const sum = lines.reduce(function (n, l) { return n + Number(l.subtotal); }, 0);
  const t = oopOrderTotals_(sum, 1, !!(ctx && ctx.taxOn), rxYes, ctx && ctx.rate);
  return { details: { source: 'sheet', items: lines, subtotal: t.subtotal, taxAmt: t.taxAmt, totalCost: t.totalCost, rxPresent: rxYes ? 'Yes' : 'No' } };
}
/** PURE (Node-pinned) — ONE item of that order: {error} or {line}, the item,
 *  code and method the sheet still carries, the unit price VERBATIM as the
 *  sheet displays it (the getDisplayValues rule), the quantity, its subtotal
 *  computed from that price, and its own delivery-area answer. A row is the
 *  one with this name AND code (K7 — two rows can share a name). */
function oopOrderLine_(od, headers, rows, ctx) {
  const item = String(od.item == null ? '' : od.item).trim();
  const code = String(od.code == null ? '' : od.code).trim();
  const method = String(od.method == null ? '' : od.method).trim();
  if (!item) return { error: 'Pick the item from the pricing sheet (or choose "Enter a price by hand") before previewing.' };
  const qty = Number(od.qty);
  if (!(qty === Math.floor(qty) && qty >= 1 && qty <= OOP_ORDER_QTY_MAX)) {
    return { error: 'The quantity of ' + item + ' must be a whole number from 1 to ' + OOP_ORDER_QTY_MAX + '.' };
  }
  let row = null;
  for (let i = 0; i < (rows || []).length; i++) {
    const o = oopRowObj_(headers, rows[i]);
    if (o.name === item && String(o.code || '').trim() === code) { row = o; break; }
  }
  if (!row) return { error: item + (code ? ' (' + code + ')' : '') + ' is no longer in the OOP pricing sheet — search for the item again.' };
  const pr = oopPriceByLabel_(row.prices, method);
  if (!pr) return { error: item + ' no longer has a "' + (method || 'price') + '" price in the OOP pricing sheet — choose the delivery method again.' };
  const shown = String(od.unitPrice == null ? '' : od.unitPrice).trim();
  if (shown !== String(pr.value).trim()) {
    return { error: 'The price of ' + item + (method ? ' (' + method + ')' : '') + ' is now ' + pr.value +
      ' in the OOP pricing sheet (it read ' + (shown || 'nothing') + ' when you picked it) — choose the item again to quote the new price.' };
  }
  const unit = oopMoney_(pr.value);
  if (unit == null) return { error: 'The OOP pricing sheet lists ' + item + (method ? ' (' + method + ')' : '') + ' at "' + pr.value + '", which is not one amount — enter this order by hand, or ask a manager.' };
  const elig = oopOrderElig_(od.elig);
  // Cycle 28 F3: a delivery-area answer belongs to the ADDRESS it was checked
  // for. The page kept its answer when the shipping address was edited, and
  // this function printed it beside the new address — "Inside the delivery
  // area" for an address nobody had checked, or an "outside" confirmation for
  // one that may be inside. Any answer (inside, outside or undecided) for an
  // address other than the one the order ships to is refused, by name.
  if (elig.verdict !== 'unchecked' && oopAddrKey_(elig.address) !== oopAddrKey_(ctx && ctx.address)) {
    return { error: 'The shipping address changed after the delivery area was checked for ' + item +
      (elig.address ? ' (it was checked for "' + elig.address + '")' : '') +
      ' — press "Check the shipping address" under OOP Order again before previewing.' };
  }
  // FO-28-1 (operator 2026-12-11): an order from the sheet goes only with a
  // delivery-area ANSWER for its address — inside, could-not-be-decided (the
  // email says which), or outside with the rep's confirmation. "Not checked"
  // used to pass and the email said so; it is refused here, at the preview and
  // again at the send (both verify), and the page checks before it asks.
  if (elig.verdict === 'unchecked') {
    return { error: 'The delivery area has not been checked for ' + item + ' at this shipping address — press "Check the shipping address" under OOP Order, then preview again.' };
  }
  if (elig.verdict === 'no' && !elig.confirmed) {
    return { error: 'This address is outside the delivery area for ' + item + '. Tick the confirmation under OOP Order (the customer was told), or change the order.' };
  }
  return { line: { item: row.name, code: String(row.code || '').trim(), method: method, unitPrice: String(pr.value).trim(),
    qty: qty, subtotal: oopOrderTotals_(unit, qty, false, false, 0).subtotal, elig: elig } };
}
/** The OOP Order's details as the email may carry them. An OOP Order picked
 *  from the sheet is verified against the sheet as it reads now — the FAIL
 *  DIRECTION is closed (an unreadable sheet refuses, the oopVerifyQuotes_ rule);
 *  an order entered by hand passes as entered, marked `source: 'manual'`, and
 *  the email says it did not come from the pricing sheet. Not an OOP Order:
 *  no details at all (F11). Reads the sheet — callers run it BEFORE any lock (g17). */
function oopOrderVerify_(selections) {
  const sel = selections || {};
  const od = sel.oopDetails;
  // Cycle 28 F11: an update that is NOT an OOP order carries no OOP details.
  // The page sends none; what arrived here for another update type was passed
  // through untouched — unverified, never marked as entered by hand — and the
  // email drew it as an order's figures under the app's own heading.
  if (updateInfoToSubformKey_(sel.updateInfo) !== 'oop') return { details: null };
  if (!od) return { details: null };
  if (od.source !== 'sheet') return { details: Object.assign({}, od, { source: 'manual' }) };
  let headers, rows;
  try {
    const sh = oopSheet_();
    const width = sh.getLastColumn();
    const last = Math.min(sh.getLastRow(), OOP_MAX_ROWS + 1);
    if (last < 2) return { error: 'The OOP pricing sheet is empty — the price could not be verified.' };
    headers = sh.getRange(1, 1, 1, width).getDisplayValues()[0];
    rows = sh.getRange(2, 1, last - 1, width).getDisplayValues();
  } catch (err) {
    return { error: 'The OOP pricing sheet could not be read, so the price could not be verified: ' + err.message };
  }
  const state = sel.shippingDetails ? String(sel.shippingDetails.state || '').trim() : '';
  const rates = getStateTaxRates_() || {};
  // F3: the address the email's Shipping section carries — the one the
  // delivery-area answer must have been checked for.
  const shipTo = sel.shippingDetails ? String(sel.shippingDetails.verifiedAddrText || '') : '';
  const out = oopOrderFromRows_(od, headers, rows, { taxOn: !!getFlag_('oopSalesTax'), rate: rates[state] || 0, address: shipTo });
  // 28post Batch 7: each item's picture, by KEY — found here by name and code,
  // never taken from the page. No picture, or an index that cannot be read,
  // never stops an order.
  if (!out.error) {
    oopAttachImageKeys_(out.details.items.map(function (l) { return { name: l.item, code: l.code }; }))
      .forEach(function (t, i) { if (OOP_IMAGE_KEY_RE.test(t.imageKey || '')) out.details.items[i].imageKey = t.imageKey; });
  }
  return out;
}
/** PURE (Node-pinned) — 28post Batch 7: a picture's name inside an email. The
 *  preview's cnOopMailPictures_ reads the same shape back into the key. */
function oopPicCid_(key) { return String(key || '').replace('-', ''); }
/** PURE (Node-pinned) — a picture's row in the order's table. Its own marked
 *  row, so the send can take out one whose bytes could not be read. */
function oopPicRowHtml_(it) {
  const key = String((it && it.imageKey) || '');
  if (!OOP_IMAGE_KEY_RE.test(key)) return '';
  return `<tr data-oop-pic="${key}"><td colspan="2" style="padding:4px 8px 6px;">` +
    `<img src="cid:${oopPicCid_(key)}" alt="${esc_('Picture of ' + (it.item || 'the item'))}" width="220" ` +
    `style="display:block;width:220px;max-width:100%;height:auto;background:#ffffff;border:1px solid #e7bda3;border-radius:6px;"></td></tr>`;
}
/** The pictures an order's email carries: {inline: {cid: blob}, keys: {key: 1},
 *  missing: [item names]}. Never throws: an email is worth more than its
 *  pictures. Read BEFORE the lock (g17). */
function oopOrderPictures_(details) {
  const out = { inline: {}, keys: {}, missing: [] };
  if (!details || details.source !== 'sheet') return out;
  const want = oopOrderItems_(details).filter(function (it) { return OOP_IMAGE_KEY_RE.test(String(it.imageKey || '')); });
  if (!want.length) return out;
  let got = {};
  try { got = oopImagesServe_(want.map(function (it) { return it.imageKey; }), OOP_ORDER_ITEMS_MAX).images || {}; }
  catch (e) { console.warn('oopOrderPictures_: the pictures could not be read: ' + e.message); }
  let bytes = 0;
  want.forEach(function (it) {
    if (out.keys[it.imageKey]) return;
    // The prefix alone meets a pattern: one over the whole payload can overflow
    // the stack on a large picture (Cycle 28 F64), and that would stop the email.
    const url = String(got[it.imageKey] || ''), m = /^data:(image\/[a-z0-9.+-]+);base64,./.exec(url.slice(0, 80));
    const b64 = m ? url.slice(m[0].length - 1) : '', size = Math.floor(b64.length * 3 / 4);
    try {
      if (!m || bytes + size > OOP_EMAIL_PICS_MAX_BYTES) throw new Error(m ? 'too large for one email' : 'not read');
      const cid = oopPicCid_(it.imageKey);
      out.inline[cid] = Utilities.newBlob(Utilities.base64Decode(b64), m[1], cid);
      out.keys[it.imageKey] = 1;
      bytes += size;
    } catch (e) {
      console.warn('oopOrderPictures_: ' + it.imageKey + ' left out: ' + e.message);
      if (out.missing.indexOf(it.item) < 0) out.missing.push(it.item);
    }
  });
  return out;
}
/** PURE (Node-pinned) — the email's body as it goes out: a picture row whose
 *  picture is not travelling is taken out, never sent as a broken image. */
function oopDropPicRows_(html, keys) {
  return String(html).replace(/<tr data-oop-pic="(oopimg-[a-f0-9]{24})">[\s\S]*?<\/tr>/g, function (row, key) { return keys && keys[key] ? row : ''; });
}

/** PURE (Node-pinned): what ROLE a LocationAcceptance header plays, or ''.
 *
 *  Header-stem discovery, the oopHeaderRole_ discipline and for the same
 *  reason: the operator owns the tab and will reorder it. `accepts` is tested
 *  BEFORE `name`, because "Accepted Items" contains both stems and reading an
 *  item list as a place name would put a row in the warehouse vocabulary that
 *  no radius phrase can ever match. */
function locHeaderRole_(header) {
  const h = String(header == null ? '' : header).trim();
  if (!h) return '';
  if (/^type$|kind|category|row\s*type/i.test(h)) return 'type';
  if (/accept|item|deliver|product|equip/i.test(h)) return 'accepts';
  if (/address|street|location/i.test(h)) return 'address';
  if (/state|province|region/i.test(h)) return 'state';
  if (/name|warehouse|city|site|town/i.test(h)) return 'name';
  if (/note|comment/i.test(h)) return 'notes';
  return '';
}

/** PURE (Node-pinned): classify one LocationAcceptance row.
 *
 *  Returns 'warehouse' | 'city' | '' (unreadable). The `Type` column decides;
 *  when it is blank the row is classified by SHAPE — an address makes it a
 *  warehouse, because an address is the thing only a warehouse row carries and
 *  the thing the radius grammar cannot work without. A row with neither a
 *  usable type nor an address is NOT guessed at: it returns '' and the
 *  diagnostics list it, the same posture the eligibility grammar takes (g41). */
function locRowKind_(typeCell, hasAddress) {
  const t = String(typeCell == null ? '' : typeCell).trim().toLowerCase();
  if (/^(warehouse|wh|depot|hub|dc)\b/.test(t)) return 'warehouse';
  if (/^(city|town|metro|area)\b/.test(t)) return 'city';
  if (t) return '';                      // a type we do not recognise is not a guess
  return hasAddress ? 'warehouse' : '';
}

/** The delivery-reach table. Returns
 *  `{ warehouses: {name: address}, cities: [{name, state, accepts, notes}], unreadable: [...], error }`.
 *
 *  **NO SEED AND NO FALLBACK, deliberately.** The previous version was a Script
 *  Property that fell back to a CONFIG seed of bare city names when it failed to
 *  parse — and bare city names geocode to city CENTRES, so a warehouse twenty
 *  miles out of town silently made every near-boundary radius answer wrong by
 *  up to twenty miles. That is g114 exactly: a plausible substitute for a
 *  missing value, rendered as data. A missing tab now yields an EMPTY registry,
 *  which makes every radius rule parse as UNKNOWN (never as eligible) and shows
 *  up by name in the diagnostics.
 *
 *  A warehouse row with no address is dropped from the registry rather than
 *  registered unplaceable: its NAME is the vocabulary the grammar matches, so
 *  keeping it would turn "100 miles of X" from UNKNOWN (honest: we do not know
 *  that place) into a radius we can never measure. */
function getLocationAcceptance_() {
  const out = { warehouses: {}, warehouseExcludes: {}, cities: [], unreadable: [], noAddress: [], error: '' };
  let sh;
  try {
    sh = getKbSS_().getSheetByName(LOCATION_ACCEPTANCE_TAB);
  } catch (err) {
    out.error = 'The KB spreadsheet could not be read: ' + err.message;
    return out;
  }
  if (!sh) {
    out.error = 'Delivery reach is not set up yet — create a tab named "' + LOCATION_ACCEPTANCE_TAB +
      '" in the KB spreadsheet (Type / Name / Address / State / Accepts).';
    return out;
  }
  const last = Math.min(sh.getLastRow(), LOC_MAX_ROWS + 1);
  if (last < 2) { out.error = 'The "' + LOCATION_ACCEPTANCE_TAB + '" tab is empty.'; return out; }
  const width = sh.getLastColumn();
  const headers = sh.getRange(1, 1, 1, width).getDisplayValues()[0];
  out.headers = headers;                              // K12: the diagnostics show each header's role
  const col = {};
  for (let c = 0; c < width; c++) {
    const role = locHeaderRole_(headers[c]);
    if (role && col[role] === undefined) col[role] = c;
  }
  const at = function (row, role) {
    return col[role] === undefined ? '' : String(row[col[role]] == null ? '' : row[col[role]]).trim();
  };
  const rows = sh.getRange(2, 1, last - 1, width).getDisplayValues();
  let seen = 0;
  rows.forEach(function (row) {
    const name = at(row, 'name');
    const address = at(row, 'address');
    if (!name && !address) return;                 // a blank row is not a finding
    seen++;
    const kind = locRowKind_(at(row, 'type'), !!address);
    if (kind === 'warehouse') {
      if (!address) { out.noAddress.push(name); return; }
      if (name && !out.warehouses[name]) {
        out.warehouses[name] = address;
        // FO-26-106 (operator 2026-12-08): a warehouse row's Accepts cell may
        // say what it does NOT deliver — "No Scooter in HI or K0827" on the
        // Hawaii row. Those items do not count that warehouse in a radius.
        const ex = locWarehouseExcludes_(at(row, 'accepts'));
        if (ex) {
          out.warehouseExcludes[name] = ex;
          if (ex.unread.length) out.unreadable.push({ name: name, reason: 'its Accepts note "' + ex.raw +
            '" names something this check cannot match to an item (' + ex.unread.join(', ') +
            ') — only scooters and HCPCS codes are read, and an answer that rests on this warehouse says "cannot tell"' });
        }
      }
      else if (!name) out.unreadable.push({ name: '', reason: 'a warehouse row with no name' });
      // KB2-10 (cycle 23): a second row with the SAME name was dropped in
      // silence, and the first row's address won. Say so — the two rows may
      // disagree about where the warehouse is.
      else if (out.warehouses[name] !== address) out.unreadable.push({ name: name, reason: 'a second warehouse row with this name — only the first row\'s address is used' });
      return;
    }
    if (kind === 'city') {
      if (!name) { out.unreadable.push({ name: '', reason: 'a city row with no name' }); return; }
      // K4: the State cell as a CODE, whichever way the operator wrote it. One
      // that is neither a code nor a state name keeps its row (the city is
      // still listed) but is flagged, so the matcher can say "cannot tell"
      // rather than a confident no, and the diagnostics can name it.
      const stRaw = at(row, 'state');
      const stCode = locStateCode_(stRaw);
      if (stCode === null) out.unreadable.push({ name: name, reason: 'its State "' + stRaw + '" is not a US state or code' });
      // KB2-5 (cycle 23): a BLANK State is unreadable too. Since T7 a city row
      // DECIDES for an item whose Area Eligibility names the city list, and a
      // nameless state matched that city name in EVERY state — a "Dallas" row
      // with no State said yes to Dallas, Georgia. The city stays listed, the
      // row is named in the diagnostics, and the verdict there is "cannot tell".
      else if (stCode === '') out.unreadable.push({ name: name, reason: 'it has no State — a city name alone matches that name in every state' });
      out.cities.push({ name: name, state: stCode || '', stateRaw: stRaw, stateBad: !stCode,
        accepts: at(row, 'accepts'), notes: at(row, 'notes') });
      return;
    }
    out.unreadable.push({ name: name, reason: 'Type is "' + at(row, 'type') + '" and there is no address' });
  });
  // ── A tab that yielded NOTHING USABLE is a finding, not an empty registry ──
  // This silence cost the operator real data on 2026-09-22. Their tab had the
  // headers in row 2 and no Name column, so every row read as blank, the
  // registry came back empty with `error` unset, every radius rule fell to
  // `unknown`, and the rep-facing message blamed the pricing sheet's
  // eligibility column. They then rewrote good cells in that column to match
  // what the app appeared to be asking for. A degraded read that reports
  // nothing is indistinguishable from a working one (g02 / INV-175), and here
  // it actively pointed at the wrong file.
  if (!out.error) {
    if (col.name === undefined) {
      out.error = 'The "' + LOCATION_ACCEPTANCE_TAB + '" tab has no Name column, so nothing in it can be ' +
        'matched by a "100 miles of …" rule. The headers must be in ROW 1, and one of them must name the ' +
        'place (Name / Warehouse / City).';
    } else if (!seen) {
      out.error = 'The "' + LOCATION_ACCEPTANCE_TAB + '" tab has no rows with a Name or an Address — ' +
        'check the headers are in ROW 1.';
    } else if (!Object.keys(out.warehouses).length && !out.cities.length) {
      out.error = 'The "' + LOCATION_ACCEPTANCE_TAB + '" tab has ' + seen + ' row' + (seen === 1 ? '' : 's') +
        ', but none could be read as a warehouse or a city. A warehouse row needs a Name AND an Address; ' +
        'a city row needs a Name and Type "city".';
    }
  }
  out.truncated = sh.getLastRow() > LOC_MAX_ROWS + 1;
  return out;
}

/** PURE (Node-pinned) — 26post (operator 2026-12-08, the decision deferred
 *  since cycle 22): what a LocationAcceptance city row's Accepts cell says, read
 *  by TOKEN (g156). The operator: the column is about scooters — the items whose
 *  Area Eligibility names the city list — and a "No" must be answered as
 *  written. 'no' for any word of refusal ("No", "Not accepted", "No
 *  scooters", "None"); 'yes' for anything else — blank, "Yes", "Scooters
 *  only", and the real sheet's own description, "Exact City We Can Take
 *  Scooter". AMENDED the same day, from the operator's real values: a first
 *  cut read any text without a word of acceptance as "cannot tell", which
 *  would have turned every listed city on the real sheet into "cannot tell"
 *  (its cells DESCRIBE the row; they are not yes/no answers). */
/** FO-26-106 (operator 2026-12-08): what a WAREHOUSE row's Accepts note
 *  refuses. Null when the note refuses nothing ("With 100 Miles Of This
 *  Address"). Otherwise `{raw, scooter, codes, unread}`: scooters by the word
 *  (scooter / POV), HCPCS codes as written (K0827), state names and codes
 *  passed over (the warehouse is in its own state; "No Scooter in HI" on the
 *  Hawaii row means that warehouse), and every other word kept as `unread` —
 *  a parser that removes what it understood fails on what is left (g41). A
 *  bare refusal names the column's own subject, scooters. */
var LOC_NOTE_SCOOTER_ = { scooter: 1, scooters: 1, pov: 1, povs: 1 };
var LOC_NOTE_FILLER_ = { in: 1, or: 1, and: 1, from: 1, for: 1, to: 1, the: 1, a: 1, an: 1, any: 1, at: 1, of: 1,
  this: 1, here: 1, warehouse: 1, location: 1, deliver: 1, delivered: 1, delivery: 1, deliveries: 1, ship: 1,
  shipped: 1, item: 1, items: 1, code: 1, codes: 1, hcpcs: 1, accepted: 1, take: 1, can: 1, we: 1 };
function locWarehouseExcludes_(raw) {
  const text = String(raw == null ? '' : raw).trim();
  const toks = text.toLowerCase().replace(/['\u2019]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
  if (!toks.some(function (t) { return LOC_ACCEPTS_NO_[t]; })) return null;
  const out = { raw: text, scooter: false, codes: [], unread: [] };
  toks.forEach(function (t) {
    if (LOC_ACCEPTS_NO_[t] || LOC_NOTE_FILLER_[t]) return;
    if (LOC_NOTE_SCOOTER_[t]) { out.scooter = true; return; }
    if (/^[a-z]\d{4}$/.test(t)) { const c = t.toUpperCase(); if (out.codes.indexOf(c) < 0) out.codes.push(c); return; }
    if (t.length === 2 && US_STATE_CODES.indexOf(t.toUpperCase()) >= 0) return;
    if (US_STATE_NAMES[t]) return;
    if (out.unread.indexOf(t) < 0) out.unread.push(t);
  });
  if (!out.scooter && !out.codes.length && !out.unread.length) out.scooter = true;
  return out;
}

/** FO-26-106: for ONE item, the warehouses its notes take out of a radius
 *  (`skip`) and the ones whose note it cannot fully read (`unsure`), each
 *  name → the note. A scooter is one by its name (scooter / POV) or a POV code
 *  (K0800–K0812); a code matches on its five-character base. */
function locItemWarehouseSkips_(item, excludes) {
  const out = { skip: {}, unsure: {} };
  const name = String((item && item.name) || '');
  const codes = ((item && item.codes && item.codes.tokens) || []).map(function (c) { return String(c).slice(0, 5); });
  const scooter = /\b(scooters?|povs?)\b/i.test(name) || codes.some(function (c) { return /^K08(0\d|1[0-2])$/.test(c); });
  Object.keys(excludes || {}).forEach(function (wh) {
    const ex = excludes[wh];
    if (!ex) return;
    if ((ex.scooter && scooter) || codes.some(function (c) { return ex.codes.indexOf(c) >= 0; })) out.skip[wh] = ex.raw;
    else if (ex.unread.length) out.unsure[wh] = ex.raw;
  });
  return out;
}

var LOC_ACCEPTS_NO_ = { no: 1, not: 1, none: 1, n: 1, nope: 1, never: 1, cannot: 1, cant: 1, dont: 1, doesnt: 1, excluded: 1, unavailable: 1, refused: 1, declined: 1 };
/** Cycle 28 F5 — the CITY Accepts cell's own vocabulary (the warehouse note
 *  parser keeps LOC_ACCEPTS_NO_ as it is). A refusal adds the words a person
 *  writes for one that the list above missed ("Won't deliver", "Unable to
 *  service", "Closed", "FALSE"). A word that limits the city to a PART of it
 *  ("N. Dallas only", "Downtown", "Some zips"), takes something out ("Excludes
 *  PMD", "All except…") or says the answer is not known ("TBD", "Call to
 *  confirm") is neither yes nor no: 'unknown', which the answer NAMES. "No"
 *  before a word that says there is no limit ("No restrictions") is not a
 *  refusal. A single letter is read only as the whole cell: "N" is no, and
 *  "N." before a city is north. */
var LOC_CITY_REFUSE_ = Object.assign({}, LOC_ACCEPTS_NO_, { wont: 1, unable: 1, closed: 1, false: 1, refuse: 1,
  refuses: 1, decline: 1, declines: 1, denied: 1, deny: 1, rejected: 1, stopped: 1, discontinued: 1, suspended: 1, nobody: 1 });
var LOC_CITY_NO_LIMIT_ = { restriction: 1, restrictions: 1, limit: 1, limits: 1, limitation: 1, limitations: 1,
  exception: 1, exceptions: 1, problem: 1, problems: 1, issue: 1, issues: 1, charge: 1, fee: 1, minimum: 1 };
var LOC_CITY_PART_ = { north: 1, south: 1, east: 1, west: 1, northern: 1, southern: 1, eastern: 1, western: 1,
  ne: 1, nw: 1, se: 1, sw: 1, n: 1, s: 1, e: 1, w: 1, downtown: 1, central: 1, part: 1, parts: 1, partial: 1,
  partially: 1, portion: 1, portions: 1, some: 1, certain: 1, select: 1, selected: 1, limited: 1, side: 1,
  zip: 1, zips: 1, zipcode: 1, zipcodes: 1, except: 1, excluding: 1, excludes: 1, exclude: 1, but: 1 };
var LOC_CITY_UNSURE_ = { unsure: 1, unknown: 1, tbd: 1, maybe: 1, confirm: 1, verify: 1, pending: 1, ask: 1 };
function locCityAccepts_(raw) {
  const toks = String(raw == null ? '' : raw).toLowerCase().replace(/['\u2019]/g, '').split(/[^a-z]+/).filter(Boolean);
  if (toks.length === 1 && toks[0].length === 1) return toks[0] === 'n' ? 'no' : 'yes';
  const refuses = toks.some(function (t, i) {
    if (t.length === 1) return false;   // a letter inside a phrase is a direction or an initial, never "N" for no
    if (!LOC_CITY_REFUSE_[t]) return false;
    return !((t === 'no' || t === 'not' || t === 'none') && LOC_CITY_NO_LIMIT_[toks[i + 1]]);
  });
  if (refuses) return 'no';
  if (toks.some(function (t) { return LOC_CITY_PART_[t] || LOC_CITY_UNSURE_[t]; })) return 'unknown';
  return 'yes';
}
/** PURE (Node-pinned): the listed delivery cities that match a geocoded
 *  location. Returns the matching rows, which the caller SHOWS — it never
 *  changes a verdict (operator decision, 2026-09-16).
 *
 *  WHY IT ONLY SHOWS: a verdict that depended on two tables agreeing would let
 *  a stale row in one of them make an undeliverable item read as deliverable,
 *  and the rep would have no way to see which table said what. The Area
 *  Eligibility column stays the single source of the answer; this is the same
 *  reference material `InsurancePayors` is, surfaced at the moment it is
 *  useful.
 *
 *  The STATE is required — there is a Springfield in most of them. A row with
 *  no State (or one that could not be read) never matches; since KB2-5 (cycle
 *  23) it is reported by `locCityUnreadable_` as "cannot tell" instead. */
function locCityMatches_(cities, city, state) {
  const c = locCityNorm_(city);
  if (!c) return [];
  const st = locStateCode_(state) || '';
  return (cities || []).filter(function (r) {
    if (locCityNorm_(r.name) !== c) return false;
    // K4: a row whose State cell could not be read never matches — and never
    // counts as a mismatch either (`locCityUnreadable_` reports it).
    if (r.stateBad || !r.state) return false;
    if (st && r.state !== st) return false;
    return true;
  });
}

/** PURE (Node-pinned) — K4 (cycle 22): the listed rows that NAME this city but
 *  whose State cell could not be read. A city list that says "Dallas, Texs"
 *  has not said Dallas is NOT served; the verdict for it is "cannot tell". */
function locCityUnreadable_(cities, city) {
  const c = locCityNorm_(city);
  if (!c) return [];
  return (cities || []).filter(function (r) { return (r.stateBad || !r.state) && locCityNorm_(r.name) === c; });
}

/** PURE (Node-pinned) — K4 (cycle 22): a US state as its two-letter code, from
 *  a code ("TX", "tx", "T.X.") or a full name ("Texas"). '' for a blank cell,
 *  NULL for a value that is neither — the caller reads null as UNREADABLE, never
 *  as "a different state". */
function locStateCode_(s) {
  const raw = String(s == null ? '' : s).trim();
  if (!raw) return '';
  const code = raw.replace(/[.\s]/g, '').toUpperCase();
  if (code.length === 2 && US_STATE_CODES.indexOf(code) >= 0) return code;
  const name = raw.toLowerCase().replace(/[.,]/g, '').replace(/\s+/g, ' ').trim();
  return Object.prototype.hasOwnProperty.call(US_STATE_NAMES, name) ? US_STATE_NAMES[name] : null;
}

/** PURE (Node-pinned) — K4 (cycle 22): one spelling for a city name, applied
 *  to BOTH the listed row and the geocoded address. Case, punctuation and
 *  spacing are dropped, and the common abbreviations expand (Ft → Fort,
 *  St → Saint, Mt → Mount; a leading N/S/E/W → North/South/East/West), so
 *  "Ft. Worth" and "Fort Worth" are one city. An exact compare turned every such
 *  pair into a confident NO. */
function locCityNorm_(s) {
  const t = String(s == null ? '' : s).toLowerCase()
    .replace(/['\u2019.,]/g, '').replace(/[-\u2013\u2014]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  const ABBR = { ft: 'fort', st: 'saint', ste: 'sainte', mt: 'mount' };
  const DIR = { n: 'north', s: 'south', e: 'east', w: 'west' };
  const toks = t.split(' ');
  return toks.map(function (w, i) {
    if (ABBR[w]) return ABBR[w];
    if (i === 0 && toks.length > 1 && DIR[w]) return DIR[w];
    return w;
  }).join(' ');
}

/** PURE (Node-pinned) — the registry names (warehouses) named in `text`,
 *  WORD-BOUNDED, never as bare substrings: a short name is otherwise found
 *  inside the prose of the rule itself — a warehouse called "Ware" inside
 *  "warehouse", one called "Mi" inside "miles" — and every spurious hit
 *  BROADENS the rule to measure from a site it never named (g41). */
function oopRegistryNamesIn_(text, warehouseNames) {
  // KB2-4 (cycle 23): LONGEST name first, and a matched span is CONSUMED. With
  // both "Dallas North" and "Dallas" registered, "100 miles of Dallas North"
  // used to hit both — the word-bounded "Dallas" sits inside "Dallas North" —
  // so the radius was also measured from Dallas, and which answer you got
  // depended on the registry's row order. Each place in the text now names
  // ONE warehouse; the hits keep the registry's order.
  const names = [];
  (warehouseNames || []).forEach(function (n) {
    const name = String(n || '').trim();
    if (name && names.indexOf(name) < 0) names.push(name);
  });
  let rest = String(text || '');
  const found = {};
  names.slice().sort(function (a, b) { return b.length - a.length; }).forEach(function (name) {
    const re = new RegExp('\\b' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'ig');
    if (re.test(rest)) {
      found[name] = true;
      rest = rest.replace(re, function (m) { return new Array(m.length + 1).join(' '); });
    }
  });
  return names.filter(function (n) { return found[n]; });
}

/** PURE (Node-pinned) — ONE distance clause of an Area Eligibility value
 *  ("100 miles of Dallas or San Antonio warehouse"). Returns a radius rule, or
 *  `{ kind: 'unknown', raw[, noWarehouse] }`.
 *
 *  K3 (cycle 22): NOTHING in the clause is thrown away. Once the distance, the
 *  warehouse names (with their own state code) and the connective words are
 *  removed, any word left over is a restriction this grammar cannot evaluate —
 *  "100 miles of Dallas except Oklahoma", "…, weekdays only after 3pm" — and the
 *  clause is unknown. Before, only an uppercase state code left over was
 *  noticed; every other word was silently dropped, and a dropped restriction
 *  reads as a broader yes (g41). */
function oopRadiusClause_(text, warehouseNames) {
  const raw = String(text == null ? '' : text).trim();
  const lc = raw.toLowerCase();
  const m = lc.match(/(\d{1,4})\s*(?:miles|mile|mi)\b/);
  if (!m) return { kind: 'unknown', raw: raw };
  const miles = parseInt(m[1], 10);
  // ── ANY warehouse ──────────────────────────────────────────────────────
  // "100 miles of any warehouse" is a rule about the NETWORK, not about a
  // place, and the operator confirmed on 2026-09-22 that it is the common
  // case: most items reach 100 miles from ANY warehouse, and the ones naming
  // Dallas or San Antonio are the exceptions a technician has to build. It
  // resolves against whatever the registry holds AT CHECK TIME, so opening a
  // warehouse extends every item carrying it with no edit to the pricing sheet.
  const anyRe = /\b(?:any|all|our|each|every|a)\s+(?:of\s+)?(?:our\s+|the\s+)?warehouses?\b/i;
  const anyWh = anyRe.test(raw);
  const hits = anyWh ? [] : oopRegistryNamesIn_(raw, warehouseNames);
  if (!(miles > 0) || !(anyWh || hits.length)) {
    // A DISTANCE with no registry name is a different failure from a value we
    // cannot parse at all, and conflating them is what sent the operator to
    // edit good pricing data on 2026-09-22: the message named the eligibility
    // column when the delivery table was the thing that was empty. Flag it so
    // the verdict can name the right file (g02 / g142).
    return { kind: 'unknown', raw: raw, noWarehouse: true };
  }
  // Strip what was understood. The distance goes by POSITION (the match was on
  // the lower-cased text; the raw text may say "MILES").
  let rest = raw.slice(0, m.index) + ' ' + raw.slice(m.index + m[0].length);
  if (anyWh) rest = rest.replace(anyRe, ' ');
  // A warehouse name followed by its own state ("Dallas TX", "Dallas, TX") is
  // the warehouse's ADDRESS, not a second rule — strip the pair. Longest name
  // FIRST (KB2-4): stripping "Dallas" before "Dallas North" would leave a
  // stray "North" and turn a readable rule unknown.
  hits.slice().sort(function (a, b) { return b.length - a.length; }).forEach(function (n) {
    const nameRe = new RegExp('(' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(\\s*,?\\s*)([A-Za-z]{2})?\\b', 'ig');
    rest = rest.replace(nameRe, function (all, nm, gap, st) {
      // The adjacent token is the warehouse's state only when it is an
      // UPPERCASE state code (the name match itself is case-insensitive).
      const own = st && st === st.toUpperCase() && US_STATE_CODES.indexOf(st) >= 0;
      return own ? ' ' : (' ' + (gap || '') + (st || ''));
    });
  });
  const leftover = rest.split(/[\s,;/|&+()\u2013\u2014-]+/).filter(function (t) { return !!t; });
  // F-23 (2026-09-18): a value that ALSO names a state — "TX, 100 miles of
  // Dallas" — is two rules in one cell. Uppercase only: the operator's prose
  // carries "or", and OR is Oregon.
  const stateLeft = leftover.some(function (t) {
    const u = t.replace(/[^A-Za-z]/g, '');
    return u.length === 2 && u === u.toUpperCase() && US_STATE_CODES.indexOf(u) >= 0;
  });
  if (stateLeft) return { kind: 'unknown', raw: raw };
  // K3: the words a distance rule is written WITH. Anything else is content.
  const FILLER = ['of', 'from', 'the', 'a', 'an', 'our', 'or', 'and', 'plus', 'within', 'radius', 'around',
    'near', 'to', 'in', 'at', 'up', 'only', 'warehouse', 'warehouses', 'location', 'locations', 'site', 'sites',
    'facility', 'facilities', 'branch', 'branches', 'delivery', 'deliver', 'mi', 'mile', 'miles'];
  const unconsumed = leftover.map(function (t) { return t.replace(/[^A-Za-z0-9]/g, '').toLowerCase(); })
    .filter(function (t) { return t && FILLER.indexOf(t) < 0; });
  if (unconsumed.length) return { kind: 'unknown', raw: raw };
  return anyWh
    ? { kind: 'radius', miles: miles, warehouses: [], anyWarehouse: true }
    : { kind: 'radius', miles: miles, warehouses: hits };
}

/** PURE (Node-pinned) — D5 (operator 2026-10-27): a trailing "except <states>"
 *  clause ("Open (except Hawaii)", "TX, OK except Oklahoma City" is NOT one —
 *  every word after the keyword must be a state). Returns
 *  `{ states: ['HI', …], rest }` — the value with the clause removed — or null
 *  when there is no such clause or its tail is not purely states, which leaves
 *  the value to the grammar below (and to K3's "unknown" for anything else it
 *  says). A full name reads in any case; a two-letter code only in capitals,
 *  because "or", "in" and "me" are words (KB-1). */
function oopExceptStatesClause_(raw) {
  const text = String(raw == null ? '' : raw);
  const m = text.match(/[\s,;\u2013\u2014-]*(\(\s*)?\b(?:except|excluding|excludes|excl|other\s+than|not\s+in|but\s+not)\b\.?\s*(?:for\s+|in\s+)?([^()]*?)\s*\)?\s*\.?\s*$/i);
  if (!m || !m[2]) return null;
  // FO-26-14: the District's three-word name (and "D.C.") is written DC first.
  const words = insDcPad_(m[2]).split(/[\s,;/&+]+/).filter(function (w) { return !!w; })
    .filter(function (w) { return ['and', 'or', 'the', 'state', 'states', 'of'].indexOf(w.toLowerCase()) < 0; });
  if (!words.length) return null;
  const states = [];
  for (let i = 0; i < words.length; i++) {
    const two = i + 1 < words.length ? (words[i] + ' ' + words[i + 1]).toLowerCase().replace(/[.]/g, '') : '';
    if (two && Object.prototype.hasOwnProperty.call(US_STATE_NAMES, two)) {
      if (states.indexOf(US_STATE_NAMES[two]) < 0) states.push(US_STATE_NAMES[two]);
      i++; continue;
    }
    const one = words[i].replace(/[.]/g, '');
    const lc = one.toLowerCase();
    let code = Object.prototype.hasOwnProperty.call(US_STATE_NAMES, lc) ? US_STATE_NAMES[lc] : null;
    if (!code && one.length === 2 && one === one.toUpperCase() && US_STATE_CODES.indexOf(one) >= 0) code = one;
    if (!code) return null;
    if (states.indexOf(code) < 0) states.push(code);
  }
  let rest = text.slice(0, m.index);
  // "Open (anywhere in the US except Hawaii)": the clause took the closing
  // parenthesis with it, so the opening one is put back in step.
  if (!m[1] && (rest.match(/\(/g) || []).length > (rest.match(/\)/g) || []).length) rest += ')';
  return { states: states, rest: rest.trim() };
}

/** PURE (Node-pinned): parse one Area Eligibility cell into a RULE.
 *
 *  Returns one of:
 *    { kind: 'open'   }
 *    { kind: 'states', states: ['TX', …] }
 *    { kind: 'radius', miles: 100, warehouses: ['Dallas', …] }
 *    { kind: 'radius', miles: 100, warehouses: [], anyWarehouse: true }
 *    { kind: 'cities' }                       — the LocationAcceptance city rows
 *    { kind: 'any',    rules: [<rule>, …] }   — any ONE of them qualifies
 *    { kind: 'unknown', raw: '<the cell, verbatim>'[, noWarehouse: true] }
 *
 *  `cities` DELEGATES to the delivery table's city rows rather than listing
 *  them here (operator decision, 2026-09-22). That is the same shape the radius
 *  rule already has — this column states the RULE, the registry supplies its
 *  PARAMETER — and it is why it does not reopen the 2026-09-16 decision that
 *  kept city rows out of verdicts. What that ruled out was city rows acting as
 *  an INDEPENDENT overlay that could silently contradict this column; a value
 *  here that explicitly hands the question to the list is the opposite of a
 *  second opinion. One place to add a service city, and no edit to the pricing
 *  sheet when the list grows.
 *
 *  RADIUS IS TESTED FIRST, and the honest reason is defence against a future
 *  edit rather than a defect in today's code: the STATES branch below requires
 *  the WHOLE value to be state codes, which already rejects "100 miles of the
 *  Dallas TX warehouse". But relaxing that to "extract any state codes present"
 *  is a very plausible next change (someone will want "TX only" to work), and
 *  the moment it happens, a radius phrase containing a state code would parse
 *  as a state rule — confidently wrong, in the far more permissive direction.
 *  The order costs nothing and makes that edit safe.
 *
 *  Warehouse names are matched against the registry WORD-BOUNDED
 *  (`oopRegistryNamesIn_` — never as bare substrings) rather than parsed out of
 *  English. The operator writes "100 miles of Dallas or San
 *  Antonio warehouse"; a grammar that had to understand "or", "warehouse" and
 *  the word order would break on the next phrasing. The registry IS the
 *  vocabulary, so a name it does not contain is not recognised — which is the
 *  right failure: a radius around a warehouse we cannot place is UNKNOWN, not
 *  eligible.
 *
 *  Everything unrecognised is UNKNOWN (g41 — the fail direction on
 *  operator-maintained data is CHOSEN, and this column is one the operator is
 *  still filling in, so unreadable values are the expected case, not the
 *  exceptional one). */
function oopEligibilityParse_(text, warehouseNames) {
  const raw0 = String(text == null ? '' : text).trim();
  if (!raw0) return { kind: 'unknown', raw: '' };

  // ── D5 (operator 2026-10-27): "except <states>" is an INSURANCE exclusion ──
  // "Scooters may be available out of pocket in Hawaii, just not through
  // insurance." So the clause is read off first, the rest parsed on its own,
  // and the two kept apart: the check answers NO through insurance in an
  // excluded state, and `oopEligibilityForPayment_` lifts it out of pocket
  // (a state limit is WHO IS PAYING). An unreadable rest is still unknown —
  // the clause never rescues the value it is attached to (g41).
  const ex = oopExceptStatesClause_(raw0);
  if (ex) {
    if (!ex.rest) return { kind: 'unknown', raw: raw0 };
    const inner = oopEligibilityParse_(ex.rest, warehouseNames);
    if (inner.kind === 'unknown') {
      const u = { kind: 'unknown', raw: raw0 };
      if (inner.noWarehouse) u.noWarehouse = true;
      return u;
    }
    return { kind: 'except', states: ex.states, rule: inner, raw: raw0 };
  }

  // ── The CITY clause, detected and STRIPPED before anything else ─────────
  // A value may carry it BESIDE another rule ("100 miles of Dallas, or listed
  // cities"), and the operator's answer on 2026-09-22 was that either one
  // qualifies. So the clause is removed and the remainder parsed on its own,
  // then the two are combined. Reading one clause and dropping the other is
  // F-23's defect exactly, and here it would drop the MORE permissive half.
  const cityRe = /\b(?:listed|exact|service|serviceable|approved)\s+cit(?:y|ies)\b|\bcity\s+list\b/i;
  const hasCity = cityRe.test(raw0);
  let raw = raw0;
  if (hasCity) {
    raw = raw0.replace(cityRe, ' ')
      // the conjunction that joined the two clauses is now dangling
      .replace(/(^|[\s,;/|&+])(?:or|and|plus)(?=[\s,;/|&+]|$)/ig, '$1')
      .replace(/[\s,;/|&+]+/g, ' ')
      .trim();
    if (!raw) return { kind: 'cities' };
  }

  // Combine whatever the REMAINDER parsed to with the city clause. `open`
  // already covers every city, so it absorbs it. An unreadable remainder makes
  // the WHOLE value unknown — the readable half must never quietly become the
  // answer when the operator wrote two rules and we understood one (g41).
  const wrap = function (r) {
    if (!hasCity) return r;
    if (r.kind === 'unknown') return { kind: 'unknown', raw: raw0, noWarehouse: !!r.noWarehouse };
    if (r.kind === 'open') return r;
    // KB2-1 (cycle 23): a STATE beside the city clause is a union only when the
    // operator wrote the "or" ("TX or listed cities" — T7's shape, either one
    // qualifies). Without it — "listed cities, TX", "listed cities (TX)",
    // "listed cities in TX" — the state most plausibly QUALIFIES the list. Read
    // as a union, the state branch lifts to `open` out of pocket and takes the
    // whole union with it, so a scooter that reaches only listed Texas cities
    // answered "available anywhere in the US". Two readings that far apart are
    // a value we cannot read (g41).
    if (r.kind === 'states' && (!/(^|[^A-Za-z])or([^A-Za-z]|$)/.test(raw0) || /[()]/.test(raw0))) {
      return { kind: 'unknown', raw: raw0 };
    }
    // A multi-distance union (K1) takes the city clause as one more branch.
    const branches = r.kind === 'any' ? (r.rules || []).slice() : [r];
    return { kind: 'any', rules: branches.concat([{ kind: 'cities' }]), raw: raw0 };
  };

  const lc = raw.toLowerCase();

  // 1. RADIUS — a distance and at least one registry name.
  //
  // K1 (cycle 22): EVERY distance in the cell, each governing the names that
  // follow it. The first "N miles" used to apply to every name in the cell, so
  // "100 mi of Dallas, 50 mi of San Antonio" answered YES at 80 miles from San
  // Antonio. Each clause is now parsed on its own (`oopRadiusClause_`); equal
  // distances merge into one radius, and different ones become a union.
  const distRe = /(\d{1,4})\s*(?:miles|mile|mi)\b/g;
  const dists = [];
  let dm;
  while ((dm = distRe.exec(lc)) !== null) dists.push(dm.index);
  if (dists.length) {
    const clauses = dists.map(function (at, i) {
      return raw.slice(i === 0 ? 0 : at, i + 1 < dists.length ? dists[i + 1] : raw.length);
    });
    // With two or more distances, a place named BEFORE the first one cannot be
    // assigned to either ("Dallas 100 miles, San Antonio 50 miles"). Guessing
    // would broaden one rule or the other, so the value is unknown (g41).
    if (dists.length > 1 && oopRegistryNamesIn_(raw.slice(0, dists[0]), warehouseNames).length) {
      return wrap({ kind: 'unknown', raw: raw });
    }
    const parts = clauses.map(function (c) { return oopRadiusClause_(c, warehouseNames); });
    const bad = parts.filter(function (x) { return x.kind === 'unknown'; });
    if (bad.length) {
      const u = { kind: 'unknown', raw: raw };
      if (bad.every(function (x) { return !!x.noWarehouse; })) u.noWarehouse = true;
      return wrap(u);
    }
    // Merge clauses that share a distance and a form; one left is the old shape.
    const merged = [];
    parts.forEach(function (x) {
      const same = merged.filter(function (y) { return y.miles === x.miles && !!y.anyWarehouse === !!x.anyWarehouse; })[0];
      if (!same) { merged.push(x); return; }
      (x.warehouses || []).forEach(function (n) { if (same.warehouses.indexOf(n) < 0) same.warehouses.push(n); });
    });
    return wrap(merged.length === 1 ? merged[0] : { kind: 'any', rules: merged, raw: raw });
  }

  // 2. OPEN — the keyword, optionally followed by the operator's own
  //    parenthetical ("Open (anywhere in the US including Hawaii)").
  const bare = raw.replace(/\([^)]*\)/g, ' ').replace(/[.\s]+/g, ' ').trim();
  if (/^(open|all|us|usa|nationwide|anywhere|any|everywhere)$/i.test(bare)) {
    // K3 (cycle 22): the parenthetical is READ, not stripped. "Open (except
    // Hawaii and Alaska)" used to answer yes for Hawaii. One that restricts is
    // a rule this grammar cannot evaluate, so the value is unknown; one that
    // only elaborates ("including Hawaii", "no restrictions") stays open.
    const notes = (raw.match(/\(([^)]*)\)/g) || []).join(' ').toLowerCase()
      .replace(/\bno\s+(?:restrictions?|limits?|limitations?)\b/g, ' ');
    if (/\b(except|excluding|excludes?|excl|not|no|only|but|without|outside|other\s+than|minus|limited|restricted|restriction)\b/.test(notes)) {
      return wrap({ kind: 'unknown', raw: raw });
    }
    // KB2-2 (cycle 23): the deny-list above cannot be finished — "Open (lower
    // 48)", "(continental US)", "(mainland)", "(HI and AK extra charge)",
    // "(call to confirm)" all restrict without one of its words, and each read
    // as a plain YES for Hawaii. So the parenthetical is now read the other way
    // round too: every word must be one that only ELABORATES "anywhere in the
    // US", and naming Hawaii / Alaska / Puerto Rico counts as an elaboration
    // only beside an including-word ("including Hawaii"), never alone ("HI and
    // AK" may mean only those). Anything else is a rule this grammar cannot
    // evaluate (g41).
    const OPEN_NOTE_WORDS = ['anywhere', 'everywhere', 'nationwide', 'in', 'within', 'the', 'us', 'usa', 'u', 's',
      'united', 'states', 'state', 'all', '50', 'fifty', 'country', 'whole', 'entire', 'and', 'also',
      'including', 'includes', 'include', 'incl', 'inc', 'plus', 'hawaii', 'alaska', 'puerto', 'rico', 'hi', 'ak', 'pr'];
    const OPEN_NOTE_PLACES = ['hawaii', 'alaska', 'puerto', 'rico', 'hi', 'ak', 'pr'];
    const OPEN_NOTE_INCL = ['including', 'includes', 'include', 'incl', 'inc', 'also', 'plus', 'all', '50', 'fifty'];
    const noteWords = notes.split(/[^a-z0-9]+/).filter(function (w) { return !!w; });
    const elaborates = noteWords.every(function (w) { return OPEN_NOTE_WORDS.indexOf(w) >= 0; }) &&
      (!noteWords.some(function (w) { return OPEN_NOTE_PLACES.indexOf(w) >= 0; }) ||
        noteWords.some(function (w) { return OPEN_NOTE_INCL.indexOf(w) >= 0; }));
    if (!elaborates) return wrap({ kind: 'unknown', raw: raw });
    return wrap({ kind: 'open' });
  }

  // 3. STATES — the WHOLE value must be state codes. A value that is partly
  //    codes and partly prose is not a state rule; it is a value we cannot read.
  // KB-1 (cycle 23): the operator's prose CONNECTIVES are not codes. Every
  // token used to be upper-cased first, so "TX or OK" read as TX, OREGON and
  // OK, and "TX in OK" added Indiana — an insurance order to Portland got a
  // YES. A lowercase "or"/"and" is the connective and is skipped; any OTHER
  // lowercase token that is also an everyday English word ("in", "me", "hi",
  // "ok" …) is not trusted as a code, so the value cannot be read (g156 — a
  // word, by token). A lowercase code that is no English word ("tx") is still a
  // code; an UPPERCASE "OR" is still Oregon.
  const STATE_CONNECTIVES = ['or', 'and'];
  const STATE_WORDS = ['in', 'me', 'hi', 'ok', 'oh', 'de', 'la', 'pa', 'co', 'al', 'id', 'ma', 'ne', 'or', 'mo', 'wa'];
  const toks = raw.split(/[\s,;/|&+]+/).filter(function (t) { return !!t; })
    .filter(function (t) { return STATE_CONNECTIVES.indexOf(t) < 0; });
  if (toks.length) {
    const codes = [];
    let allCodes = true;
    for (let i = 0; i < toks.length; i++) {
      const lower = toks[i].replace(/[^A-Za-z]/g, '');
      if (lower && lower === lower.toLowerCase() && STATE_WORDS.indexOf(lower) >= 0) { allCodes = false; break; }
      const t = toks[i].toUpperCase().replace(/[^A-Z]/g, '');
      if (t.length !== 2 || US_STATE_CODES.indexOf(t) < 0) { allCodes = false; break; }
      if (codes.indexOf(t) < 0) codes.push(t);
    }
    if (allCodes && codes.length) return wrap({ kind: 'states', states: codes });
  }

  return wrap({ kind: 'unknown', raw: raw });
}

/** PURE (Node-pinned): the rule as it applies to a given PAYMENT METHOD.
 *
 *  The operator's clarification, 2026-09-16, and the whole reason this exists:
 *  the Area Eligibility column states the INSURANCE rule. `TX` means Texas
 *  through insurance and the entire US out of pocket; `100 miles of Dallas`
 *  means 100 miles either way.
 *
 *  ONE rule generalises it, so a value nobody has written yet still resolves:
 *  a restriction that exists because of WHO IS PAYING lifts when nobody is
 *  billing insurance; a restriction that exists because of HOW IT PHYSICALLY
 *  GETS THERE does not. A state limit is licensure and network. A radius is a
 *  delivery van.
 *
 *  UNKNOWN NEVER LIFTS, and that is the load-bearing line: a value we could not
 *  read might be a delivery constraint, and lifting it would be the one guess
 *  that puts an undeliverable order in the system. */
function oopEligibilityForPayment_(rule, payingOop) {
  const r = (rule && rule.kind) ? rule : { kind: 'unknown', raw: '' };
  if (!payingOop) return r;
  if (r.kind === 'states') return { kind: 'open', liftedFrom: (r.states || []).slice() };
  // D5: an "except <states>" exclusion is an insurance one, so out of pocket
  // the rule underneath is all that is left — and an `open` one says which
  // states the insurance rule left out.
  if (r.kind === 'except') {
    const under = oopEligibilityForPayment_(r.rule, true);
    if (under.kind !== 'open') return under;
    const o = { kind: 'open', liftedExcept: (r.states || []).slice() };
    if (under.liftedFrom) o.liftedFrom = under.liftedFrom;
    return o;
  }
  // `cities` does NOT lift, and it is the same test the rest of this function
  // applies rather than a special case: a service-city list is HOW IT GETS
  // THERE, not WHO IS PAYING. The operator confirmed it on 2026-09-22 — a
  // scooter in a listed city is available through insurance or out of pocket,
  // and outside one it is available neither way.
  if (r.kind === 'any') {
    const mapped = (r.rules || []).map(function (x) { return oopEligibilityForPayment_(x, true); });
    // One branch lifting to `open` makes the whole union open — nothing can be
    // MORE permissive than open, so the other branches cannot narrow it.
    for (let i = 0; i < mapped.length; i++) if (mapped[i].kind === 'open') return mapped[i];
    return { kind: 'any', rules: mapped, raw: r.raw };
  }
  return r;
}

/** PURE (Node-pinned) — a distance as the card shows it: at most one
 *  decimal ("12", "1,380.6"), with a thousands separator. */
function oopMilesFmt_(d) {
  const r = Math.round(Number(d) * 10) / 10;
  const parts = String(r).split('.');
  return parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (parts[1] ? '.' + parts[1] : '');
}
/** PURE (Node-pinned) — E2 (b): the largest radius any parsed rule names (0
 *  when none does) — the straight-line bound for which warehouses to drive. */
function oopMaxRadius_(rules) {
  let max = 0;
  const walk = function (r) {
    if (!r) return;
    if (r.kind === 'radius') max = Math.max(max, Number(r.miles) || 0);
    else if (r.kind === 'any') (r.rules || []).forEach(walk);
    else if (r.kind === 'except') walk(r.rule);
  };
  (rules || []).forEach(walk);
  return max;
}
/** PURE (Node-pinned) — an encoded route line as Google writes it, and
 *  nothing else (it is drawn on the static map). */
function oopPolylineOk_(p) {
  return typeof p === 'string' && p.length > 0 && p.length <= 12000 && /^[\x3f-\x7e]+$/.test(p);
}
/** PURE (Node-pinned) — E2 (b): Google's answer → the SHORTEST route it
 *  offered (the operator's rule: any route within the limit qualifies), the
 *  first (fastest) route's miles, and the chosen route's line. NO route is an
 *  answer ({noRoute}) — a different one from a lookup that failed ({error}),
 *  g128. */
function oopRoutePick_(res) {
  const st = res && res.status;
  if (st === 'ZERO_RESULTS' || st === 'NOT_FOUND') return { noRoute: true };
  if (st !== 'OK' || !Array.isArray(res.routes) || !res.routes.length) return { error: true };
  const meters = res.routes.map(function (r) {
    return (r && Array.isArray(r.legs) && r.legs.length) ? r.legs.reduce(function (a, l) { return a + (Number(l && l.distance && l.distance.value) || 0); }, 0) : 0;
  });
  let pick = -1;
  meters.forEach(function (m, i) { if (m > 0 && (pick < 0 || m < meters[pick])) pick = i; });
  if (pick < 0) return { error: true };
  const mi = function (m) { return Math.round(m / 1609.344 * 10) / 10; };
  const line = res.routes[pick].overview_polyline && res.routes[pick].overview_polyline.points;
  return { miles: mi(meters[pick]), fastest: mi(meters[0] > 0 ? meters[0] : meters[pick]),
    poly: oopPolylineOk_(line) ? line : '', alternatives: res.routes.length };
}
/** One drive, warehouse → address, alternatives on. Never throws, and a
 *  failure's own message is not kept (it can carry the coordinates). */
function oopDrivingRoute_(from, to) {
  try {
    const res = Maps.newDirectionFinder().setOrigin(from.lat, from.lng).setDestination(to.lat, to.lng)
      .setMode(Maps.DirectionFinder.Mode.DRIVING).setAlternatives(true).getDirections();
    return oopRoutePick_(res);
  } catch (e) { return { error: true }; }
}
/** PURE (Node-pinned) — the route-lookup counter: hourly buckets, keyed by
 *  hours since the epoch, kept for the last 24. Returns { buckets, used }. */
function routeLookupWindow_(raw, nowHour) {
  let b = {};
  try { const p = JSON.parse(raw || '{}'); if (p && typeof p === 'object' && !Array.isArray(p)) b = p; } catch (e) { b = {}; }
  const kept = {};
  let used = 0;
  Object.keys(b).forEach(function (k) {
    const h = parseInt(k, 10), n = Number(b[k]);
    if (h > nowHour - 24 && h <= nowHour && n > 0) { kept[h] = n; used += n; }
  });
  return { buckets: kept, used: used };
}
/** E2 (b) — reserve `k` route lookups against ROUTE_LOOKUP_CAP. { ok, used,
 *  cap } — `ok: false` past the cap; `error` when the count could not be
 *  read, which is refused too (an unknown count is not room). Unlocked: two
 *  checks at once can under-count by a lookup, which the 2,000 below Google's
 *  quota absorbs; a rep's check never waits on the project lock. */
function routeLookupReserve_(k) {
  try {
    const props = PropertiesService.getScriptProperties();
    const nowHour = Math.floor(Date.now() / 3600000);
    const w = routeLookupWindow_(props.getProperty(ROUTE_LOOKUP_PROP), nowHour);
    if (w.used + k > ROUTE_LOOKUP_CAP) return { ok: false, used: w.used, cap: ROUTE_LOOKUP_CAP };
    w.buckets[nowHour] = (w.buckets[nowHour] || 0) + k;
    propSetBounded_(ROUTE_LOOKUP_PROP, JSON.stringify(w.buckets), { hint: 'the route-lookup counter keeps 24 hourly counts' });
    return { ok: true, used: w.used + k, cap: ROUTE_LOOKUP_CAP };
  } catch (e) { return { ok: false, error: String(e.message || e), cap: ROUTE_LOOKUP_CAP }; }
}
/** E2 (b) — the count for Admin → System: { used, cap, hours: 24 } or with
 *  `error` (UNKNOWN, never read as fine). */
function routeLookupStatus_() {
  try {
    const w = routeLookupWindow_(PropertiesService.getScriptProperties().getProperty(ROUTE_LOOKUP_PROP), Math.floor(Date.now() / 3600000));
    return { used: w.used, cap: ROUTE_LOOKUP_CAP, hours: 24, error: '' };
  } catch (e) { return { used: null, cap: ROUTE_LOOKUP_CAP, hours: 24, error: String(e.message || e) }; }
}
/** E2 (b) — the drives for one check. `cands` = [{name, lat, lng, straight}]
 *  (already within the limit in a straight line); `hint` = this page's earlier
 *  answer for the same address, used for a warehouse only when its miles are
 *  a drive the geometry allows (never shorter than the straight line). A
 *  forged hint changes only the forger's own screen. */
function oopDriveForCheck_(dest, cands, hint) {
  const out = { miles: {}, fastest: {}, poly: {}, noRoute: [], unavailable: [], reason: '', looked: 0 };
  const h = (hint && typeof hint === 'object') ? hint : {};
  const need = [];
  (cands || []).forEach(function (c) {
    if (Array.isArray(h.noRoute) && h.noRoute.indexOf(c.name) >= 0) { out.noRoute.push(c.name); return; }
    const hm = Number(h.miles && h.miles[c.name]);
    if (isFinite(hm) && hm > 0 && hm >= c.straight - 0.5 && hm < 20000) {
      out.miles[c.name] = hm;
      const hf = Number(h.fastest && h.fastest[c.name]);
      out.fastest[c.name] = (isFinite(hf) && hf >= hm) ? hf : hm;
      if (oopPolylineOk_(h.poly && h.poly[c.name])) out.poly[c.name] = h.poly[c.name];
      return;
    }
    need.push(c);
  });
  if (!need.length) return out;
  const res = routeLookupReserve_(need.length);
  if (!res.ok) {
    need.forEach(function (c) { out.unavailable.push(c.name); });
    out.reason = res.error ? 'error' : 'cap';
    return out;
  }
  out.looked = need.length;
  need.forEach(function (c) {
    const r = oopDrivingRoute_(c, dest);
    if (r.noRoute) out.noRoute.push(c.name);
    else if (r.error || !(r.miles > 0)) { out.unavailable.push(c.name); out.reason = out.reason || 'error'; }
    else { out.miles[c.name] = r.miles; out.fastest[c.name] = r.fastest; if (r.poly) out.poly[c.name] = r.poly; }
  });
  return out;
}
/** PURE (Node-pinned) — B3: the short name a rule goes by on the card, one
 *  per branch of a union ("Distance", "City list"). */
function oopRuleLabel_(rule) {
  const k = rule && rule.kind;
  if (k === 'radius') return 'Distance';
  if (k === 'cities') return 'City list';
  if (k === 'states') return 'States';
  if (k === 'open') return 'Anywhere';
  if (k === 'except') return oopRuleLabel_(rule.rule);
  return 'Rule';
}
/** PURE (Node-pinned): does `rule` cover `loc`?
 *
 *  `loc` is { state: 'TX', miles: { '<warehouse name>': 87.2, … } }, where a
 *  missing or null distance means "we could not place that warehouse".
 *  Returns { verdict: 'yes' | 'no' | 'unknown', why, near, short }.
 *
 *  `short` (28post Batch 5, operator 2026-12-23) is the same answer for the OOP
 *  Order window and its email: the measured fact, then one line for anything the
 *  rep has to act on. What does not change the answer — a warehouse left out of
 *  a yes, the fastest route, which rule of several qualified — is only in `why`,
 *  which the Reference lookup still shows in full.
 *
 *  THE ASYMMETRY IN A RADIUS VERDICT is real and worth stating, because it is
 *  the opposite of what "straight-line is only an estimate" suggests. A
 *  straight line is never LONGER than the drive. So a straight-line distance
 *  over the limit means the drive is over the limit too — a radius NO is
 *  CERTAIN. A YES is the provisional one, and a YES close to the boundary says
 *  so rather than implying a precision the measurement does not have.
 *
 *  UNKNOWN is never folded into NO. "We cannot tell" and "not eligible" send a
 *  rep to two different next actions, and the first one is a phone call
 *  (INV-187 / g114 — a computed answer that could mean more than one thing has
 *  to say which). */
function oopEligibilityCheck_(rule, loc) {
  const r = (rule && rule.kind) ? rule : { kind: 'unknown', raw: '' };
  const where = loc || {};

  if (r.kind === 'open') {
    const ins = [];
    if (r.liftedFrom && r.liftedFrom.length) ins.push('limits insurance orders to ' + r.liftedFrom.join(', '));
    if (r.liftedExcept && r.liftedExcept.length) ins.push('excludes ' + r.liftedExcept.join(', ') + ' for insurance orders only');
    return { verdict: 'yes', near: false,
      why: ins.length
        ? 'Out of pocket there is no state restriction (the sheet ' + ins.join(' and ') + ').'
        : 'Available anywhere in the US.',
      short: ins.length ? 'No state limit when paying out of pocket' : 'Available anywhere in the US' };
  }

  // D5: the insurance exclusion. The rule underneath answers first — a NO
  // there is a NO whatever the state — and then the excluded states say no.
  if (r.kind === 'except') {
    const under = oopEligibilityCheck_(r.rule, where);
    if (under.verdict === 'no') return under;
    const list = (r.states || []).join(', ');
    const st = String(where.state || '').trim().toUpperCase();
    if (!st) {
      return { verdict: 'unknown', near: false,
        why: 'Could not determine the state for that address — the sheet excludes ' + list + ' for insurance orders.' };
    }
    if ((r.states || []).indexOf(st) >= 0) {
      return { verdict: 'no', near: false, why: 'Not through insurance in ' + st + ' (the sheet excludes ' + list + ').' };
    }
    return under;
  }

  if (r.kind === 'states') {
    const st = String(where.state || '').trim().toUpperCase();
    const list = (r.states || []).join(', ');
    if (!st) {
      return { verdict: 'unknown', near: false,
        why: 'Could not determine the state for that address — the sheet limits this to ' + list + '.',
        short: 'The address gives no state, and this item is only for ' + list };
    }
    if ((r.states || []).indexOf(st) >= 0) {
      return { verdict: 'yes', near: false, why: st + ' is covered (' + list + ').', short: st + ' is covered' };
    }
    return { verdict: 'no', near: false, why: st + ' is outside ' + list + '.', short: st + ' is not covered · only ' + list };
  }

  if (r.kind === 'radius') {
    const miles = Number(r.miles) || 0;
    // An ANY-warehouse rule names no places, so it resolves against the
    // registry AS IT IS AT CHECK TIME. That is the point of it: a warehouse
    // opened next month extends every item carrying this rule with no edit to
    // the pricing sheet.
    const names = r.anyWarehouse ? (where.warehouseNames || []) : (r.warehouses || []);
    // FO-26-106: a warehouse whose Accepts note refuses THIS item is not
    // counted, and says so; one whose note this check cannot fully read may
    // not decide a yes on its own. Measured again over the rest, with the
    // notes gone, so every branch below answers as it always has.
    const skip = where.skipWarehouses || {}, unsure = where.unsureWarehouses || {};
    const skipped = names.filter(function (n) { return skip[n]; });
    const doubt = names.filter(function (n) { return !skip[n] && unsure[n]; });
    if (skipped.length || doubt.length) {
      const plain = Object.assign({}, where, { skipWarehouses: null, unsureWarehouses: null });
      const rest = names.filter(function (n) { return !skip[n]; });
      const said = function (list, map) { return list.map(function (n) { return n + ' ("' + map[n] + '")'; }).join(', '); };
      const outShort = skipped.join(' and ') + (skipped.length === 1 ? ' does' : ' do') + ' not deliver this item';
      if (!rest.length) {
        return { verdict: 'no', near: false,
          why: 'Not delivered from ' + said(skipped, skip) + ' — its LocationAcceptance note excludes this item.', short: outShort };
      }
      const sub = function (list) { return oopEligibilityCheck_({ kind: 'radius', miles: r.miles, warehouses: list }, plain); };
      let res = sub(rest);
      if (doubt.length && res.verdict === 'yes') {
        const sure = rest.filter(function (n) { return !unsure[n]; });
        const alt = sure.length ? sub(sure) : null;
        if (!alt || alt.verdict !== 'yes') {
          res = { verdict: 'unknown', near: false, why: res.why + ' But that rests on ' + said(doubt, unsure) +
            ', whose LocationAcceptance note this check cannot fully read — check it before committing.',
            short: (res.short || '') + '\nThe delivery note for ' + said(doubt, unsure) + ' may rule this item out — check it before promising delivery' };
        } else res = alt;
      }
      if (skipped.length) res = Object.assign({}, res, { why: res.why + ' ' + said(skipped, skip) + ' not counted — its LocationAcceptance note excludes this item.',
        // A yes stands without it; any other answer may be about that very warehouse.
        short: res.verdict === 'yes' ? res.short : (res.short || '') + '\n' + outShort });
      return res;
    }
    if (r.anyWarehouse && !names.length) {
      return { verdict: 'unknown', near: false,
        why: 'This item reaches ' + miles + ' miles from any warehouse, but the delivery table has no warehouses in it.',
        short: 'The delivery table has no warehouses in it' };
    }
    const limit = ' · limit ' + miles + ' mi';
    const nearer = '\nAnother warehouse has no usable address and may be nearer — ask a manager';
    // E2 (b): a warehouse with a DRIVE on file is measured by it (the
    // shortest route Google offered — the operator's rule: any route within
    // the limit qualifies); one Google found no road from delivers nowhere by
    // van; every other is the straight line, as before.
    const drv = where.drive || null;
    let best = null, bestName = '', bestDrive = false;
    let anyUnplaced = false;
    const noRoad = [];
    names.forEach(function (n) {
      const d = (where.miles || {})[n];
      if (d == null || !isFinite(d)) { anyUnplaced = true; return; }
      if (drv && (drv.noRoute || []).indexOf(n) >= 0) { noRoad.push(n); return; }
      const dd = drv && drv.miles ? drv.miles[n] : null;
      const isDrive = dd != null && isFinite(dd);
      const use = isDrive ? dd : d;
      if (best === null || use < best) { best = use; bestName = n; bestDrive = isDrive; }
    });
    if (best === null) {
      if (noRoad.length && !anyUnplaced) {
        return { verdict: 'no', near: false, why: 'No driving route from ' + noRoad.join(' or ') + ' to this address.',
          short: 'No driving route from ' + noRoad.join(' or ') + ' to this address' };
      }
      return { verdict: 'unknown', near: false,
        why: 'Could not measure the distance to ' + names.join(' or ') + '.',
        short: 'The distance to ' + names.join(' or ') + ' could not be measured' };
    }
    if (bestDrive) {
      const shownD = oopMilesFmt_(best);
      const f = drv.fastest ? drv.fastest[bestName] : null;
      const shortD = shownD + ' mi from ' + bestName + limit;
      const via = (f != null && isFinite(f) && f - best >= 0.5) ? '; the fastest route is ' + oopMilesFmt_(f) + ' mi' : '';
      if (best <= miles) {
        return { verdict: 'yes', near: false, drive: true,
          why: shownD + ' mi drive from ' + bestName + ' (within ' + miles + ' mi' + via + ').' +
            (anyUnplaced ? ' One warehouse could not be placed.' : ''), short: shortD };
      }
      if (anyUnplaced) {
        return { verdict: 'unknown', near: false, drive: true,
          why: shownD + ' mi drive from ' + bestName + ' (>' + miles + ' mi), but a warehouse could not be ' +
            'placed and might be nearer. Fix its address in LocationAcceptance to get a firm answer.', short: shortD + nearer };
      }
      return { verdict: 'no', near: false, drive: true, why: shownD + ' mi drive from ' + bestName + ' (>' + miles + ' mi).', short: shortD };
    }
    // A straight line inside the limit with no drive behind it: the lookup
    // was not available (the daily cap, a failure) — SAID, never passed off
    // as a drive.
    const noDrive = (drv && best <= miles) ? ' Driving distance unavailable \u2014 straight line shown.' : '';
    // Operator 2026-10-27: the distance and the limit in one short phrase —
    // "1,380.6 mi from Dallas (>100 mi)". The header already says the
    // distances are straight-line; only a near-boundary yes repeats it, because
    // that is the one answer the straight line can get wrong.
    const shown = oopMilesFmt_(best);
    const straight = shown + ' mi from ' + bestName + ' in a straight line';
    if (best <= miles) {
      const near = best > miles * OOP_ELIG_NEAR_BAND;
      return { verdict: 'yes', near: near,
        why: shown + ' mi from ' + bestName + ' (within ' + miles + ' mi)' +
          (near ? ' — close to the limit, and the drive is longer than this straight line. Check before committing.' : '.') +
          (anyUnplaced ? ' One warehouse could not be placed.' : '') + noDrive,
        // A straight line is said to be one: the drive is always longer.
        short: near ? straight + limit + '\nThe drive is longer, so check before promising delivery'
          : straight + (noDrive ? ' (the drive could not be measured)' : '') + limit };
    }
    // Straight-line already exceeds the limit, so the drive does too — but
    // only for the warehouses we could PLACE. An unplaced one might be nearer,
    // and answering NO on that would be a verdict drawn from incomplete data on
    // a surface where it becomes a commitment (INV-187). It used to say NO with
    // the caveat appended, which reads as a decision with a footnote; an
    // ANY-warehouse rule spans the whole registry and makes it far likelier.
    if (anyUnplaced) {
      return { verdict: 'unknown', near: false,
        why: shown + ' mi from ' + bestName + ' (>' + miles + ' mi), but a warehouse could not be ' +
          'placed and might be nearer. Fix its address in LocationAcceptance to get a firm answer.', short: straight + limit + nearer };
    }
    return { verdict: 'no', near: false,
      why: shown + ' mi from ' + bestName + ' (>' + miles + ' mi).', short: straight + limit };
  }

  if (r.kind === 'cities') {
    if (!where.hasCityRows) {
      return { verdict: 'unknown', near: false,
        why: 'This item is limited to the listed service cities, but the delivery table has no city rows yet.',
        short: 'The delivery table lists no cities yet' };
    }
    const city = String(where.city || '').trim();
    if (!city) {
      return { verdict: 'unknown', near: false,
        why: 'Could not determine the city for that address, and this item is limited to specific cities.',
        short: 'The address gives no city, and this item is only for listed cities' };
    }
    // The MATCHES are handed in already computed, by the one matcher the
    // reference line also uses (`locCityMatches_`). Two matchers over one
    // operator table is g126, and here they would decide and display
    // differently for the same address.
    if ((where.cityMatches || []).length) {
      // 26post (operator 2026-12-08): the row's Accepts cell decides — a
      // listed city whose Accepts says "No…" is listed and NOT served. Two
      // rows for one city: any that serves answers yes.
      const reads = where.cityMatches.map(function (r) { return { r: r, a: locCityAccepts_(r.accepts) }; });
      if (reads.some(function (x) { return x.a === 'yes'; })) return { verdict: 'yes', near: false, why: city + ' is a listed service city.', short: city + ' is a listed delivery city' };
      // Cycle 28 F5: a cell that limits the city, takes something out or is
      // unsure is not a "no" — it is named, and the rep confirms (g41).
      const unsure = reads.filter(function (x) { return x.a === 'unknown'; });
      if (unsure.length) {
        return { verdict: 'unknown', near: false, acceptsUnread: true,
          why: city + ' is listed, but its Accepts cell says "' + String(unsure[0].r.accepts) + '" — this check cannot tell whether that covers this address and item. Confirm before answering.',
          short: city + ' is listed with the note "' + String(unsure[0].r.accepts) + '" — check it before promising delivery' };
      }
      return { verdict: 'no', near: false, why: city + ' is listed, but its Accepts cell says "' + String(reads[0].r.accepts) + '" — not served there.',
        short: city + ' is listed with the note "' + String(reads[0].r.accepts) + '"' };
    }
    // K4: listed, but under a State cell nobody can read — not a no.
    const bad = where.cityUnreadable || [];
    if (bad.length) {
      return { verdict: 'unknown', near: false,
        why: city + ' is listed, but its State cell ("' + (bad[0].stateRaw || '') + '") could not be read. ' +
          'Fix it in LocationAcceptance to get a firm answer.',
        short: city + ' is listed, but its state cannot be read — ask a manager' };
    }
    // B2: a borough or neighborhood standing in for a city Google did not give
    // is not a city the list could be expected to name ("Queens" for a list
    // that says "New York"), so its absence is not a NO.
    if (where.cityFrom) {
      return { verdict: 'unknown', near: false,
        why: 'Google gives no city for this address; its ' + where.cityFrom + ', ' + city + ', is not a listed service city — confirm the city before answering.',
        short: city + ' is not a listed delivery city, and the address gives no other — confirm the city' };
    }
    return { verdict: 'no', near: false, why: city + ' is not one of the listed service cities.', short: city + ' is not a listed delivery city' };
  }

  if (r.kind === 'any') {
    const subs = (r.rules || []).map(function (x) { return oopEligibilityCheck_(x, where); });
    if (!subs.length) return { verdict: 'unknown', near: false, why: 'No rule to check.' };
    const yes = subs.filter(function (s) { return s.verdict === 'yes'; });
    if (yes.length) {
      // The LEAST hedged yes is the headline. A near-boundary yes only keeps
      // its caution when every branch that said yes was near — otherwise the
      // rep would be warned about a boundary another rule already cleared.
      const solid = yes.filter(function (s) { return !s.near; });
      const pick = solid.length ? solid[0] : yes[0];
      const withCities = (r.rules || []).some(function (x) { return x && x.kind === 'cities'; });
      return { verdict: 'yes', near: pick.near,
        why: pick.why + (withCities
          ? ' (Either the distance rule or the city list qualifies this item.)'
          : ' (Any one of the listed distances qualifies this item.)'), short: pick.short };
    }
    // An UNKNOWN branch outranks a NO branch: one rule said no and another
    // could not be evaluated, so the item is not established as ineligible.
    // Folding that to NO is the collapse INV-187 exists to prevent.
    // EVERY branch speaks, whichever way it went. A rep told only "could not
    // measure the distance" does not know the city list was also checked and
    // came back empty, and would go chase the wrong half.
    const unk = subs.some(function (s) { return s.verdict === 'unknown'; });
    // B3 (operator 2026-10-27): `parts` keeps each branch's answer apart, so
    // the card draws one short line per rule; `why` stays the joined text for
    // every reader that has only ever read it.
    return { verdict: unk ? 'unknown' : 'no', near: false,
      why: subs.map(function (s) { return s.why; }).join(' '),
      short: subs.map(function (s) { return s.short || s.why; }).join('\n'),
      parts: subs.map(function (s, i) { return { rule: oopRuleLabel_(r.rules[i]), verdict: s.verdict, why: s.why }; }) };
  }

  if (r.noWarehouse) {
    const known = (where.warehouseNames || []);
    return { verdict: 'unknown', near: false,
      why: 'The eligibility column says "' + r.raw + '", which names a distance from a warehouse — but ' +
        (known.length
          ? 'no warehouse in the delivery table matches it (the table lists: ' + known.join(', ') + ').'
          : 'the delivery table has no warehouses in it.') +
        ' Fix the name in LocationAcceptance, not the pricing sheet.',
      short: 'The sheet\'s area rule names no warehouse in the delivery table — ask a manager' };
  }

  return { verdict: 'unknown', near: false,
    why: r.raw
      ? 'The eligibility column says "' + r.raw + '", which this check cannot read — confirm manually.'
      : 'No area eligibility on file for this item — confirm manually.',
    short: r.raw ? 'The sheet\'s area rule ("' + r.raw + '") cannot be read — check it before promising delivery'
      : 'No delivery area on file for this item — check before promising delivery' };
}

/** Rep-callable, read-only, no lock. Takes an address or ZIP and (optionally) a
 *  item search term, and returns each matching item with BOTH verdicts.
 *
 *  BOTH, labelled, rather than a payment-method toggle: the question a rep
 *  actually has mid-call is "can we deliver this, and does paying out of pocket
 *  change the answer?" A toggle makes them ask it twice.
 *
 *  Failure posture matches the rest of the OOP reader: an unreadable store or an
 *  ungeocodable address is an ERROR, never an empty eligible list. A list of
 *  zero eligible items and a lookup that did not run look identical on screen,
 *  and only one of them means "do not sell this here". */
function checkOopEligibility(address, query, opts) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const addr = String(address || '').trim();
    if (addr.length < 3 || addr.length > KB_MAP_QUERY_MAX) {
      return { error: 'Enter an address or ZIP code (3–' + KB_MAP_QUERY_MAX + ' characters).' };
    }
    const q = String(query || '').trim();

    const loc0 = getLocationAcceptance_();
    const wh = loc0.warehouses;
    const whNames = Object.keys(wh);

    // ── The pricing rows ──────────────────────────────────────────────
    let headers, rows;
    try {
      const sh = oopSheet_();
      const width = sh.getLastColumn();
      const last = Math.min(sh.getLastRow(), OOP_MAX_ROWS + 1);
      if (last < 2) return { error: 'The OOP pricing sheet is empty.' };
      headers = sh.getRange(1, 1, 1, width).getDisplayValues()[0];
      // K9 (cycle 22): a blank row is not an item. Unfiltered (the address-only
      // check), every empty row in the sheet came back as a nameless item.
      rows = sh.getRange(2, 1, last - 1, width).getDisplayValues().filter(function (r) { return !oopRowIsBlank_(r); });
    } catch (err) {
      return { error: 'OOP pricing could not be read: ' + err.message };
    }

    let picked = rows;
    if (q.length >= 2) {
      const scored = [];
      for (let i = 0; i < rows.length; i++) {
        const sc = oopMatchScore_(oopRowObj_(headers, rows[i]), q);   // name OR code — never column A (the OOP-C rule)
        if (sc > 0) scored.push({ i: i, score: sc });
      }
      scored.sort(function (a, b) { return b.score - a.score; });
      picked = scored.map(function (t) { return rows[t.i]; });
    }
    const total = picked.length;
    picked = picked.slice(0, OOP_ELIG_MAX_ITEMS);
    if (!total) return { success: true, notFound: true, items: [], total: 0, warehouses: [] };

    // ── The location ──────────────────────────────────────────────────
    // The customer's address is geocoded, used and returned — deliberately
    // never cached, the kbMapDistances rule. Only the WAREHOUSES are cached.
    const qGeo = kbGeocodeOne_(addr);
    if (qGeo && qGeo.unavailable) return { error: kbGeocodeUnavailableMsg_(qGeo) };   // F-15: the service, not the address
    if (qGeo && qGeo.partial) return { error: kbGeocodePartialMsg_(qGeo) };            // K5: a guess is not a location
    if (!qGeo) return { error: 'Could not find that location — try a 5-digit ZIP code.' };
    // KB2-3 (cycle 23): every rule here is a US rule. An `open` cell (and every
    // state rule, lifted out of pocket) answered "available anywhere in the US"
    // for a Canadian or Mexican address, and a radius said yes across the
    // border. Outside the US is not a verdict this table can give.
    if (kbGeoOutsideUs_(qGeo)) return { error: kbGeoOutsideUsMsg_() };

    // Warehouses are geocoded only when some picked row actually needs one, so
    // a state-only catalog never pays for a geocode round trip.
    const parsed = picked.map(function (row) { return oopEligibilityParse_(oopRowObj_(headers, row).eligibility, whNames); });
    // A radius nested inside a union still needs the warehouses geocoded.
    // Testing the TOP-LEVEL kind alone would have left every combined rule
    // measuring against an empty distance map — a silent `unknown` on the one
    // shape this batch exists to serve.
    const ruleNeedsRadius = function (r) {
      if (!r) return false;
      if (r.kind === 'radius') return true;
      if (r.kind === 'any') return (r.rules || []).some(ruleNeedsRadius);
      if (r.kind === 'except') return ruleNeedsRadius(r.rule);   // D5
      return false;
    };
    const needRadius = parsed.some(ruleNeedsRadius);
    const milesByName = {};
    const whOut = [];
    const whGeo = {};
    if (needRadius && whNames.length) {
      const geos = kbGeocodeCached_(whNames.map(function (n) { return wh[n]; }));
      whNames.forEach(function (n, i) {
        const g = geos[i];
        if (g) whGeo[n] = g;
        const d = g ? Math.round(kbHaversineMiles_(qGeo.lat, qGeo.lng, g.lat, g.lng) * 10) / 10 : null;
        if (d != null) milesByName[n] = d;
        whOut.push({ name: n, miles: d, address: wh[n] });   // C1: the driving-route link starts here
      });
    }
    // Listed delivery cities for this address, matched ONCE. They are shown as
    // reference on every lookup, and they DECIDE only for an item whose own
    // Area Eligibility delegates to them (`cities` / `any` — operator decision,
    // 2026-09-22). The 2026-09-16 rule still holds and is why this is one
    // match, not two: city rows are never an independent overlay that could
    // contradict the column, so nothing can be eligible by this list alone
    // unless the column said to ask it.
    const cityHits = locCityMatches_(loc0.cities, qGeo.city, qGeo.state);

    // E2 (b) (operator 2026-10-28): the DRIVE, for the warehouses a radius
    // rule could still accept — within the largest limit in a straight line,
    // nearest first. A straight line over the limit is already a certain no
    // (no road is shorter), so those cost nothing. `opts.drive` is this page's
    // earlier answer for the same address, reused rather than looked up again.
    let drive = null;
    if (needRadius && whNames.length) {
      const maxR = oopMaxRadius_(parsed);
      const cands = whNames.filter(function (n) { return whGeo[n] && milesByName[n] != null && milesByName[n] <= maxR; })
        .sort(function (a, b) { return milesByName[a] - milesByName[b]; }).slice(0, OOP_DRIVE_MAX_LOOKUPS)
        .map(function (n) { return { name: n, lat: whGeo[n].lat, lng: whGeo[n].lng, straight: milesByName[n] }; });
      drive = oopDriveForCheck_({ lat: qGeo.lat, lng: qGeo.lng }, cands, opts && opts.drive);
      whOut.forEach(function (w) { const m = drive.miles[w.name]; w.driveMiles = (m != null && isFinite(m)) ? m : null; });
    }

    const loc = { state: qGeo.state, miles: milesByName,
      city: qGeo.city, cityFrom: qGeo.cityFrom || '', cityMatches: cityHits, hasCityRows: loc0.cities.length > 0,
      cityUnreadable: locCityUnreadable_(loc0.cities, qGeo.city),
      warehouseNames: whNames, drive: drive };

    const items = picked.map(function (row, i) {
      const o = oopRowObj_(headers, row);
      const rule = parsed[i];
      // FO-26-106: the warehouses this item's notes take out of a radius.
      const sk = locItemWarehouseSkips_(o, loc0.warehouseExcludes);
      const iloc = Object.assign({}, loc, { skipWarehouses: sk.skip, unsureWarehouses: sk.unsure });
      // The WHOLE row object, not a hand-picked subset of it. `price` on its
      // own is `prices[0]` — the LEFTMOST price column — and on the operator's
      // real sheet that is the pick-up total: the one price that is wrong for
      // every delivery. This endpoint is ABOUT delivery, so shipping only that
      // field meant the delivery surface quoted the collect-in-person number
      // and silently dropped "W/ Shipping" and "W/ Tech Delivery".
      //
      // searchOopPricing already shipped `prices` and rendered them labelled.
      // Two readers of ONE operator tab, diverging because each picked its own
      // subset, is g126 exactly. Shipping the same shape from both lets ONE
      // client row renderer serve both, so they cannot drift apart by being
      // edited separately again.
      return {
        name: o.name, code: o.code, codes: o.codes, price: o.price, prices: o.prices,
        effective: o.effective, eligibility: o.eligibility, details: o.details,
        rule: rule.kind,
        insurance: oopEligibilityCheck_(oopEligibilityForPayment_(rule, false), iloc),
        oop: oopEligibilityCheck_(oopEligibilityForPayment_(rule, true), iloc),
      };
    });

    oopAttachImageKeys_(items);   // FO-26-112: the drawer's eligibility answer draws the same picture
    return { success: true, formatted: qGeo.formatted, state: qGeo.state, city: qGeo.city,
      cityFrom: qGeo.cityFrom || '',          // B2: '' = the city proper; else 'borough' / 'neighborhood'
      isAdmin: !!emp.isAdmin,                 // B1: an admin sees WHICH delivery-table rows are unusable
      warehouses: whOut, items: items, total: total,
      // E2 (b): the drives this answer used — miles (the shortest route Google
      // offered), the fastest route's miles, each route's line for the map,
      // the warehouses with no road route, and why any could not be driven
      // ('cap' | 'error'). The page sends it back for the same address.
      drive: drive ? { miles: drive.miles, fastest: drive.fastest, poly: drive.poly, noRoute: drive.noRoute,
        unavailable: drive.unavailable, reason: drive.reason, looked: drive.looked } : null,
      deliveryCities: cityHits.map(function (c) { return Object.assign({}, c, { served: locCityAccepts_(c.accepts) }); }),   // 26post: what its Accepts cell says
      // A registry that could not be read is SURFACED rather than silently
      // producing UNKNOWN radius verdicts that read like caution (g02): the
      // rep needs to know the difference between "we do not deliver there" and
      // "nobody has set up the delivery table".
      locationError: loc0.error || '',
      // Per-ROW registry problems, which until now reached only
      // getOopPricingDiagnostics — an endpoint with no caller anywhere in the
      // client, so in practice they reached nobody. A warehouse row that was
      // dropped is the difference between "we do not deliver there" and
      // "that warehouse never made it into the table".
      locationWarnings: (loc0.unreadable || []).map(function (u) {
        return (u.name ? '"' + u.name + '": ' : '') + u.reason;
      }).concat((loc0.noAddress || []).map(function (n) {
        return '"' + n + '" has no address, so no distance can be measured from it.';
      })),
      cap: OOP_ELIG_MAX_ITEMS, truncated: total > OOP_ELIG_MAX_ITEMS };
  } catch (err) { return { error: 'Eligibility check failed: ' + err.message }; }
}

// ── C1 (operator 2026-10-27): the eligibility map ─────────────────────────
// A STATIC picture drawn by Apps Script's built-in Maps service — no API key,
// no billing — and only when the rep opens it. It shows the address, the
// nearest warehouse with the network's 100-mile ring, and any other warehouse
// close enough to matter; a warehouse an ocean away (Honolulu, for a Dallas
// address) would zoom the picture out to nothing, so it is counted, not drawn.
const OOP_MAP_RING_MILES = 100;      // the network rule: "100 miles of any warehouse"
const OOP_MAP_NEARBY_MILES = 300;    // other warehouses drawn when this close to the address
const OOP_MAP_RING_POINTS = 36;
/** PURE (Node-pinned) — the ring: `n` points `miles` from (lat, lng), closed. */
function oopRingPoints_(lat, lng, miles, n) {
  const R = 3958.8, d = miles / R, p1 = lat * Math.PI / 180, l1 = lng * Math.PI / 180;
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = 2 * Math.PI * (i % n) / n;
    const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(t));
    const l2 = l1 + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
    out.push({ lat: Math.round(p2 * 180 / Math.PI * 1e5) / 1e5, lng: Math.round(((l2 * 180 / Math.PI + 540) % 360 - 180) * 1e5) / 1e5 });
  }
  return out;
}
/** PURE (Node-pinned) — what the map draws. `whs` is [{name, lat, lng, miles}]
 *  (miles from the address; an unplaced warehouse has no lat). The nearest is
 *  always drawn with its ring; another only within OOP_MAP_NEARBY_MILES. */
function oopMapPlan_(whs, ringMiles) {
  const placed = (whs || []).filter(function (w) { return w && isFinite(w.lat) && isFinite(w.lng) && isFinite(w.miles); })
    .slice().sort(function (a, b) { return a.miles - b.miles; });
  if (!placed.length) return null;
  const nearest = placed[0];
  const shown = placed.filter(function (w, i) { return i === 0 || w.miles <= OOP_MAP_NEARBY_MILES; });
  return { nearest: nearest, shown: shown, omitted: placed.length - shown.length,
    ring: oopRingPoints_(nearest.lat, nearest.lng, ringMiles, OOP_MAP_RING_POINTS) };
}
/** Rep-callable, read-only, no lock, never cached (the address is a patient's
 *  — the kbMapDistances rule). Returns { img: data URL, ringMiles, nearest,
 *  shown[], omitted } or { error }. An error never quotes the address (g146). */
function oopEligibilityMap(address, opts) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const addr = String(address || '').trim();
    if (addr.length < 3 || addr.length > KB_MAP_QUERY_MAX) {
      return { error: 'Enter an address or ZIP code (3–' + KB_MAP_QUERY_MAX + ' characters).' };
    }
    const qGeo = kbGeocodeOne_(addr);
    if (qGeo && qGeo.unavailable) return { error: kbGeocodeUnavailableMsg_(qGeo) };
    if (qGeo && qGeo.partial) return { error: kbGeocodePartialMsg_(qGeo) };
    if (!qGeo) return { error: 'Could not find that location — try a 5-digit ZIP code.' };
    if (kbGeoOutsideUs_(qGeo)) return { error: kbGeoOutsideUsMsg_() };
    const loc0 = getLocationAcceptance_();
    const names = Object.keys(loc0.warehouses || {});
    const geos = names.length ? kbGeocodeCached_(names.map(function (n) { return loc0.warehouses[n]; })) : [];
    const whs = names.map(function (n, i) {
      const g = geos[i];
      return g ? { name: n, lat: g.lat, lng: g.lng, miles: Math.round(kbHaversineMiles_(qGeo.lat, qGeo.lng, g.lat, g.lng) * 10) / 10 } : { name: n };
    });
    const plan = oopMapPlan_(whs, OOP_MAP_RING_MILES);
    if (!plan) return { error: 'No warehouse in the delivery table could be placed, so there is nothing to map.' };
    let bytes, drewRoute = false;
    try {
      const map = Maps.newStaticMap().setSize(640, 400).setMapType(Maps.StaticMap.Type.ROADMAP);
      map.setPathStyle(2, '0x2E7D32CC', '0x2E7D3226');
      map.beginPath();
      plan.ring.forEach(function (pt) { map.addPoint(pt.lat, pt.lng); });
      map.endPath();
      // E2 (b): the drive the verdict used, when the page sends its line —
      // drawn from what the check already looked up, never a lookup of its own.
      const route = opts && opts.route;
      drewRoute = !!(route && oopPolylineOk_(route.poly));
      if (drewRoute) { map.setPathStyle(4, '0x1565C0DD', null); map.addPath(route.poly); }
      map.setMarkerStyle(Maps.StaticMap.MarkerSize.MID, Maps.StaticMap.Color.BLUE, 'W');
      plan.shown.forEach(function (w) { map.addMarker(w.lat, w.lng); });
      map.setMarkerStyle(Maps.StaticMap.MarkerSize.MID, Maps.StaticMap.Color.RED, 'A');
      map.addMarker(qGeo.lat, qGeo.lng);
      bytes = map.getBlob().getBytes();
    } catch (e) {
      // The service's own message can carry the request URL, coordinates and all.
      return { error: 'The map service did not answer — try again, or use the driving-route link.' };
    }
    return { img: 'data:image/png;base64,' + Utilities.base64Encode(bytes), ringMiles: OOP_MAP_RING_MILES,
      nearest: { name: plan.nearest.name, miles: plan.nearest.miles },
      shown: plan.shown.map(function (w) { return w.name; }), omitted: plan.omitted,
      route: drewRoute ? String((opts.route && opts.route.name) || '') : '' };
  } catch (err) { return { error: 'Could not draw the map.' }; }
}

/** PURE (Node-pinned) — K9 (cycle 22): a row with nothing in any cell. It is
 *  not an item and not an unreadable one — it is the gap an operator leaves
 *  between sections. */
function oopRowIsBlank_(row) {
  return !(row || []).some(function (c) { return String(c == null ? '' : c).trim() !== ''; });
}

/** Admin-gated: what the reader actually MATCHED in the operator's sheet.
 *
 *  This exists because header discovery is invisible until it goes wrong. The
 *  operator edits the spreadsheet directly — rename "Price" to "Patient Cost"
 *  and the lookup keeps working; rename it to something the stem list misses
 *  and every result silently shows a blank price. Without this they would find
 *  out from a rep mid-call. It reports the tab it read, every header and the
 *  role assigned to it, and NAMES the roles it could not find — an absent price
 *  column is the finding, not an empty column.
 *
 *  Read-only, no lock, no row content beyond a couple of sample values. */
/** 26post O2 — the item-image index for the diagnostics panel: how many items
 *  have a picture, the last press, and the items whose picture failed (named). */
function oopImageIndexSummary_() {
  try {
    const sh = getKbSS_().getSheetByName(OOP_IMAGE_INDEX_TAB);
    if (!sh || sh.getLastRow() < 2) return { read: false };
    const rows = sh.getRange(2, 1, sh.getLastRow() - 1, OOP_IMAGE_INDEX_HEADERS.length).getDisplayValues();
    const by = function (st) { return rows.filter(function (r) { return r[3] === st; }); };
    return { read: true, items: rows.length, withImage: rows.filter(function (r) { return r[2]; }).length, readAt: rows[0][6] || '',
      later: by('later').length, failed: by('failed').map(function (r) { return { item: r[0], code: r[1], why: r[4] }; }).slice(0, 20) };
  } catch (e) { return { read: false, error: String(e.message || e) }; }
}
function getOopPricingDiagnostics() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    const sh = oopSheet_();
    const width = sh.getLastColumn();
    const rows = Math.max(0, sh.getLastRow() - 1);
    const headers = width ? sh.getRange(1, 1, 1, width).getDisplayValues()[0] : [];
    // THE NAME COLUMN IS REPORTED, and that is the finding this panel exists for.
    // Against the operator's real sheet the old version said `missing: []` and
    // read CLEAN while every lookup returned nothing — because the one
    // assumption that was wrong (column A is the item) was the one it never
    // showed. A diagnostic that cannot be wrong about itself is not a
    // diagnostic.
    const nameCol = oopNameCol_(headers);
    const cols = headers.map(function (h, i) {
      return { header: String(h || ''),
        role: i === nameCol ? 'name (the searched column)' : (oopHeaderRole_(h) || '—') };
    });
    const found = {};
    headers.forEach(function (h, i) { if (i !== nameCol) { const r = oopHeaderRole_(h); if (r) found[r] = true; } });
    const missing = ['price', 'eligibility', 'effective'].filter(function (r) { return !found[r]; });
    // An item column that was FOUND by header reads differently from one we fell
    // back to. A sheet whose column A is a billing code and which carries no
    // `Item` header is searchable only by code, and the operator needs to know
    // that rather than discover it from a rep.
    const nameByHeader = oopHeaderRole_(headers[nameCol]) === 'name';
    // ELIG: the eligibility GRAMMAR is invisible until it goes wrong in exactly
    // the same way the header matching is, and worse — an unrecognised value
    // renders "check manually", which reads like caution rather than like a
    // typo. Report the registry the radius form matches against, and how EVERY
    // eligibility value in the sheet parses, grouped. An operator who added
    // "100 mi of Houston" sees it sitting under `unknown` here rather than
    // finding out from a rep.
    const loc = getLocationAcceptance_();
    const wh = loc.warehouses;
    const whNames = Object.keys(wh);
    // Counted BY KIND, and the unknown total is counted rather than derived by
    // subtraction. The old shape enumerated exactly open/states/radius and
    // inferred the rest, so adding a kind made one counter NaN and silently
    // mis-stated the other — an enumerated set that drifts from what the parser
    // can actually return is the failure this project keeps meeting (g137).
    const elig = { open: 0, states: 0, radius: 0, cities: 0, any: 0, except: 0, unknown: [] };
    let unknownCount = 0;
    if (rows) {
      const all = sh.getRange(2, 1, rows, width).getDisplayValues();
      all.forEach(function (row) {
        if (oopRowIsBlank_(row)) return;             // K9: a gap between sections is not "Cannot read"
        const o = oopRowObj_(headers, row);
        const r = oopEligibilityParse_(o.eligibility, whNames);
        if (r.kind === 'unknown') {
          unknownCount++;
          if (elig.unknown.length < 12) elig.unknown.push({ item: o.name || o.code || '', value: r.raw });
        } else { elig[r.kind] = (elig[r.kind] || 0) + 1; }
      });
    }
    return { tab: sh.getName(), rows: rows, cols: cols, missing: missing,
      nameCol: String(headers[nameCol] || '(column A)'), nameByHeader: nameByHeader,
      truncated: rows > OOP_MAX_ROWS,
      warehouses: whNames.map(function (n) { return { name: n, address: wh[n] }; }),
      // The delivery-reach tab, reported in the SAME breath as the pricing one:
      // an operator who added "100 mi of Houston" and an operator who spelled a
      // warehouse differently in the two tabs both see it here, by name, rather
      // than finding out from a rep reading "cannot tell".
      locationTab: LOCATION_ACCEPTANCE_TAB,
      locationError: loc.error || '',
      // K12 (cycle 22): the ROLE read into every LocationAcceptance header, the
      // pricing tab's `cols` treatment. Header-stem discovery is invisible until
      // it goes wrong: "Delivery City" reads as the ACCEPTS column (it contains
      // "deliver"), and without this the operator could not see why their city
      // names were never matched.
      locCols: loc.headers ? loc.headers.map(function (h) { return { header: String(h || ''), role: locHeaderRole_(h) || '—' }; }) : [],
      cities: loc.cities.length,
      locUnreadable: loc.unreadable,
      locNoAddress: loc.noAddress,
      eligibility: { open: elig.open, states: elig.states, radius: elig.radius,
        cities: elig.cities, any: elig.any, except: elig.except,
        unknownCount: unknownCount, unknown: elig.unknown },
      sample: rows ? sh.getRange(2, 1, Math.min(3, rows), width).getDisplayValues() : [],
      images: oopImageIndexSummary_() };
  } catch (err) { return { error: String(err.message || err) }; }
}

/** Rep-callable, read-only, no lock. Returns the top-N payor matches for a
 *  query — never a single confident guess: ties and near-misses ride along so
 *  the REP judges ambiguity. A no-match result carries notFound:true (the
 *  client renders the operator's "plan not listed → follow the TRY criteria"
 *  guidance). Unconfigured (no tab) says exactly what to create. */
function searchInsurancePayors(query) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const q = String(query || '').trim();
    if (q.length < 2) return { matches: [], total: 0 };
    // PT1: every payor table (Medicare / MA, Primary Medicaid, …), one search.
    // Each table's standing note and source key ride the answer by table; a
    // value that cannot be read is SAID, never dropped (it is a rule reps act on).
    let notes = {}, noteError = '';
    try { notes = insPayorNotes_(); } catch (eN) { noteError = String(eN.message || eN); }
    const ss = getKbSS_();
    const tables = insPayorTables_().map(function (t) {
      const n = notes[t.key];
      return { key: t.key, tab: t.tab, label: t.label, sh: ss.getSheetByName(t.tab),
        note: n ? n.text : '', legend: n ? n.key : null, noteError: noteError,
        // FO-26-97: when the table was last imported — a source upload before
        // this change dated only its note, at the same moment. '' = not recorded.
        importedAt: n ? (n.importedAt || n.at || '') : '' };
    });
    if (!tables.some(function (t) { return t.sh; })) {
      return { error: 'Insurance lookup is not set up yet — import the payor CSV into a tab named "' + INS_PAYOR_TAB + '" in the KB spreadsheet.' };
    }
    // D1–D3: states matched by code or name, aliases from the Synonyms list,
    // and a plan that EXCLUDES the searched state ranked after every other.
    const groups = getKbSearchSynonyms_();
    const scored = [];
    tables.forEach(function (t, ti) {
      // Cycle 26 F5: a table that is not searched is SAID. A tab not imported
      // yet, or one with no rows, used to be skipped in silence — and the
      // answer then told the rep the plan "isn't in the payor sheet → follow
      // TRY" about a table nobody had read. Rows past the read cap are named
      // too (`unread`), never dropped.
      if (!t.sh) { t.state = 'missing'; return; }
      const total = Math.max(0, t.sh.getLastRow() - 1);
      if (!total) { t.state = 'empty'; return; }
      t.state = 'searched';
      t.rows = Math.min(total, INS_PAYOR_MAX_ROWS);
      t.unread = total - t.rows;
      const last = t.rows + 1;
      t.width = t.sh.getLastColumn();
      t.headers = t.sh.getRange(1, 1, 1, t.width).getDisplayValues()[0];
      // PT4: a table with no network status column (the Manual Mobility sheet)
      // draws no "status not recorded" pill on every card.
      t.hasStatus = t.headers.some(function (h) { return insPayorSlotOf_(h) === 'network status'; });
      // Name-column scan for scoring; full rows fetched only for the top N.
      // PT2: a sectioned table's State and Company columns (the converter puts
      // them right after the name) are scored with the name, so "silver
      // exchange alabama" finds a plan whose name never says Alabama.
      let scan = 1;
      for (let c = 1; c < Math.min(t.headers.length, 3); c++) if (/^(state|company)$/i.test(String(t.headers[c]).trim())) scan = c + 1;
      const names = t.sh.getRange(2, 1, last - 1, scan).getDisplayValues();
      t.keys = names.map(function (r) { return insPayorNameKey_(r[0]); });   // PT3: the cross-table check
      t.names = names;   // cycle 28 F2: kept for the near-spelling pass below
      for (let i = 0; i < names.length; i++) {
        const sc = insPayorMatch_(names[i][0], q, groups, names[i].slice(1));   // F6: each cell read for states on its own
        if (sc.score > 0) scored.push({ ti: ti, i: i, score: sc.score, excluded: sc.excluded, all: sc.all === true, other: sc.other === true });
      }
    });
    // Payor 2: how many plans hold EVERY word asked for. None is said — the
    // cards are then the nearest names, and the not-listed rule rides with
    // them; and the count a rep is told to narrow is of these, not of every
    // row that shares one word.
    const full = scored.filter(function (x) { return x.all; }).length;
    // Cycle 28 F2 (FO-26-12): BEFORE "not listed", a plan spelled nearly as
    // typed. Only when no plan holds every word — a search that found its plan
    // is not second-guessed — and only for a typed word no searched row
    // carries. A near plan is still `partial` (its name does not hold the words
    // as typed) and `full` stays 0, so the not-listed rule still rides the
    // answer; the plan is marked, ranked first and named in the notice.
    let nearCount = 0;
    const nearSaid = [];
    if (!full) {
      const texts = [];
      tables.forEach(function (t) { (t.names || []).forEach(function (r) { texts.push(r.join(' ')); }); });
      const nearWords = insPayorNearWords_(q, texts, groups);
      if (nearWords.length) {
        const at = {};
        scored.forEach(function (x) { at[x.ti + ':' + x.i] = x; });
        tables.forEach(function (t, ti) {
          (t.names || []).forEach(function (r, i) {
            const nq = insPayorNearQuery_(q, r.join(' '), nearWords);
            if (!nq) return;
            const sc = insPayorMatch_(r[0], nq.query, groups, r.slice(1));
            if (!(sc.score > 0)) return;
            let x = at[ti + ':' + i];
            if (!x) { x = { ti: ti, i: i, score: 0, excluded: sc.excluded, all: false, other: sc.other === true }; scored.push(x); }
            x.score = Math.max(x.score, sc.score);
            x.near = nq.swaps;
            x.nearAll = sc.all === true;
            nearCount++;
            nq.swaps.forEach(function (w) {
              if (!nearSaid.some(function (n) { return n.typed === w.typed && n.read === w.read; })) nearSaid.push(w);
            });
          });
        });
      }
    }
    // One ranking across the tables; a tie keeps the tables' configured order.
    // Payor 2: then a plan that is certainly another state's, after every plan
    // for the searched state or for none. F2: a plan that holds every word once
    // the near spelling is read leads its group.
    scored.sort(function (a, b) {
      return (a.excluded ? 1 : 0) - (b.excluded ? 1 : 0) || (a.other ? 1 : 0) - (b.other ? 1 : 0) ||
        (b.nearAll ? 1 : 0) - (a.nearAll ? 1 : 0) || b.score - a.score || a.ti - b.ti;
    });
    const top = scored.slice(0, INS_PAYOR_TOP);
    let alsoReads = 0;
    const matches = top.map(function (t) {
      const tb = tables[t.ti];
      // getDisplayValues — a foreign-authored sheet's formats are not ours to
      // reinterpret (the INV-64 discipline).
      const row = tb.sh.getRange(t.i + 2, 1, 1, tb.width).getDisplayValues()[0];
      const o = insPayorRowObj_(tb.headers, row);
      o.table = tb.key;
      o.tableLabel = tb.label;   // F8: the price row's cross-reference names the table
      if (t.excluded) o.excludedState = t.excluded;   // D3: the card says "TX excluded"
      if (!t.all) o.partial = true;                   // Payor 2: the name holds only some of the words
      if (t.other) o.otherState = true;               // Payor 2: certainly another state's plan
      if (t.near) { o.near = t.near; if (t.nearAll) o.nearAll = true; }   // F2: spelled nearly as typed
      // Payor 2: the codes this plan's row leaves blank are SAID, never just absent.
      const bl = insPayorBlankCodes_(tb.headers, row);
      o.codeCount = bl.codes;
      o.blank = bl.blank;
      // PT3: the same plan in ANOTHER payor table with a different answer on a
      // code both fill is said on the card — a rep never picks one silently.
      // Bounded: at most INS_PAYOR_ALSO_MAX other listings read per search —
      // and (cycle 26 F38) a card the bound stopped short of says so: "the
      // tables agree" and "the tables were not compared" look the same on a
      // card that carries no note.
      const key = tb.keys[t.i];
      tables.forEach(function (ob, oi) {
        if (oi === t.ti || !ob.keys || !key) return;
        for (let j = 0; j < ob.keys.length; j++) {
          if (ob.keys[j] !== key) continue;
          if (alsoReads >= INS_PAYOR_ALSO_MAX) { o.alsoUnchecked = true; break; }
          alsoReads++;
          const other = ob.sh.getRange(j + 2, 1, 1, ob.width).getDisplayValues()[0];
          const diff = insPayorCrossDiff_(tb.headers, row, ob.headers, other);
          if (!diff.length) continue;
          const oo = insPayorRowObj_(ob.headers, other);
          (o.alsoIn = o.alsoIn || []).push({ table: ob.key, label: ob.label, state: oo.state || '', differs: diff });
        }
      });
      return o;
    });
    // FO-26-11 (26post, operator 2026-12-08): a plan whose row leaves EVERY
    // code blank (the BCBS tab's bare "medicaid" rows — an insurer and a payer
    // ID, no answers) is drawn after the cards that have an answer in the SAME
    // tier — as good a match (every word, or some words) and as much the
    // searched state's (not another state's, not excluding it — Payor 2 and
    // D3): it never drops below a partial match or another state's plan, it
    // only stops leading its own tier. Its card still says each code is blank. The
    // ranking above reads names only (the bounded scan), so this orders the
    // cards it already read, keeping their rank within each group.
    const noAnswer = function (m) { return m.codeCount > 0 && (m.blank || []).length === m.codeCount; };
    const ordered = [];
    let run = [];
    const flush = function () {
      run.forEach(function (m) { if (!noAnswer(m)) ordered.push(m); });
      run.forEach(function (m) { if (noAnswer(m)) ordered.push(m); });
      run = [];
    };
    const tier = function (m) { return (m.partial ? 'p' : 'f') + (m.nearAll ? 'n' : '') + (m.otherState ? 'o' : '') + (m.excludedState ? 'x' : ''); };
    matches.forEach(function (m) { if (run.length && tier(run[0]) !== tier(m)) flush(); run.push(m); });
    flush();
    matches.splice.apply(matches, [0, matches.length].concat(ordered));
    // The JOIN (T3). The payor sheet says `K0802 — Not Accepted`, which is a
    // rule about an item the rep cannot name. The pricing tab knows what K0802
    // is, so name it here rather than leaving the rep to look it up separately
    // mid-call — the whole point of the two panels being one glance apart.
    //
    // Built ONLY when some result actually has code-shaped columns, so the
    // common payor with none costs no extra read at all.
    const wantsCodes = matches.some(function (m) {
      return (m.details || []).some(function (d) { return hcpcsParse_(d.label).shaped; });
    });
    const idx = wantsCodes ? oopCodeIndex_() : { byToken: {}, error: '' };
    if (wantsCodes) {
      matches.forEach(function (m) {
        (m.details || []).forEach(function (d) { insNameCodeDetail_(d, idx.byToken); });
      });
    }
    return { matches: matches, total: scored.length, full: full, notFound: scored.length === 0, cap: INS_PAYOR_TOP,
      // F2: how many plans are spelled nearly as typed, and the words read for
      // the typed ones (at most a handful — the notice names them).
      near: nearCount, nearWords: nearSaid.slice(0, INS_PAYOR_NEAR_MAX_WORDS * INS_PAYOR_NEAR_MAX_READS),
      staleDays: INS_PAYOR_STALE_DAYS,   // FO-26-97: an import this old is said to be old
      tables: tables.filter(function (t) { return t.sh; }).map(function (t) {
        return { key: t.key, label: t.label, note: t.note, legend: t.legend, noteError: t.noteError, hasStatus: t.hasStatus !== false,
          importedAt: noteError ? null : t.importedAt };   // FO-26-97; null = the stored map could not be read
      }),
      // F5: EVERY configured payor table and what became of it — searched (with
      // the rows read and any left unread), missing (no tab) or empty.
      coverage: tables.map(function (t) {
        return { key: t.key, label: t.label, state: t.state, rows: t.rows || 0, unread: t.unread || 0 };
      }),
      // NAMED, not inferred from empty `item` fields. A pricing tab that is
      // missing or unreadable produces exactly the same bare codes as a payor
      // sheet whose columns are not codes, and the rep must be able to tell
      // those apart — the second is the sheet working, the first is not.
      codeJoin: { attempted: wantsCodes, error: idx.error } };
  } catch (err) { return { error: 'Insurance lookup failed: ' + err.message }; }
}
/** Pure (Node-pinned) RFC4180-ish CSV parse. Handles quoted fields with
 *  embedded commas, quotes ("" escapes) and NEWLINES — the payor file has all
 *  three, and a naive split on ',' silently shifts every column after the
 *  first quoted comma, which is the failure mode this exists to prevent.
 *  Returns a rectangular grid padded to the widest row. */
function kbParseCsv_(text) {
  const src = String(text || '').replace(/^﻿/, '');   // strip a BOM — Excel writes one
  const rows = [];
  let row = [], field = '', inQ = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQ) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQ = false;
      } else field += ch;
      continue;
    }
    if (ch === '"') { inQ = true; continue; }
    if (ch === ',') { row.push(field); field = ''; continue; }
    if (ch === '\r') continue;                              // CRLF → LF
    if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; continue; }
    field += ch;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  // Drop trailing all-empty rows (a file ending in a newline yields one).
  while (rows.length && rows[rows.length - 1].every(function (c) { return String(c).trim() === ''; })) rows.pop();
  const width = rows.reduce(function (w, r) { return Math.max(w, r.length); }, 0);
  return rows.map(function (r) {
    const out = r.slice();
    while (out.length < width) out.push('');
    return out;
  });
}
/** Pure (Node-pinned): what the operator is about to overwrite, and anything
 *  worth knowing before they do. Facts only — a duplicate name or an odd
 *  header is REPORTED, never silently "fixed" (the operator decides; they
 *  already chose to keep the duplicate payor rows). */
function kbDataTableSummary_(grid, spec) {
  const headers = (grid[0] || []).map(function (h) { return String(h || '').trim(); });
  const dataRows = grid.length > 1 ? grid.length - 1 : 0;
  const warnings = [];
  let roles = null;
  if (!grid.length) warnings.push('The file has no rows.');
  if (headers.length < (spec.minCols || 2)) warnings.push('Only ' + headers.length + ' column(s) — this table expects at least ' + (spec.minCols || 2) + '.');
  if (spec.nameHeader && headers.length && !spec.nameHeader.test(headers[0])) {
    warnings.push('The first column is "' + (headers[0] || '(blank)') + '" — the lookup searches THAT column, so it should hold the payor/plan name.');
  }
  if (spec.sourceFormat === 'payorAcceptance') {
    // PT1a: two columns in one reader slot — the later silently replaces the
    // earlier on every row (insPayorRowObj_ assigns, it does not merge).
    const bySlot = {};
    headers.forEach(function (h, c) {
      if (!c) return;
      const sl = insPayorSlotOf_(h);
      if (sl) (bySlot[sl] = bySlot[sl] || []).push(h);
    });
    Object.keys(bySlot).forEach(function (sl) {
      if (bySlot[sl].length > 1) warnings.push('Columns ' + bySlot[sl].map(function (h) { return '"' + h + '"'; }).join(' and ') +
        ' would both be read as the ' + sl + ' — only the last one would show. Rename all but one in the file.');
    });
    // FO-28-3: how each remaining column will be SHOWN is decided by its header
    // and was never said here, so an item column whose code could not be read
    // became plain information and nobody was told. Both lists are in the
    // preview; a column whose cells are mostly item answers is also a warning.
    roles = { code: [], info: [] };
    headers.forEach(function (h, c) {
      if (!c || !h || insPayorSlotOf_(h)) return;
      const role = insPayorColRole_(h);
      roles[role].push(h);
      if (role !== 'info') return;
      let filled = 0, answers = 0;
      for (let r = 1; r < grid.length; r++) {
        const v = String(grid[r][c] == null ? '' : grid[r][c]).trim();
        if (!v) continue;
        filled++;
        if (/^(x|accepted|not accepted|need test|testing(\s*\(hold\))?)$/i.test(v)) answers++;
      }
      if (filled >= 3 && answers * 2 > filled) warnings.push('Column "' + h + '" holds item answers, but its header does not read as an item code — the lookup would show it as plain information, with no colour. If it is an item, correct the code in the sheet\u2019s header and export again.');
    });
  }
  const blankHeaders = headers.filter(function (h) { return !h; }).length;
  if (blankHeaders) warnings.push(blankHeaders + ' column(s) have no header — those attributes will render with a blank label.');
  // Duplicate + blank names in the searched column: the operator asked to be
  // TOLD about these rather than have them merged (2026-08-25).
  const seen = {}, dupes = [], blanks = [];
  for (let r = 1; r < grid.length; r++) {
    const nm = String(grid[r][0] || '').trim();
    if (!nm) { blanks.push(r + 1); continue; }
    const k = nm.toLowerCase();
    if (seen[k]) { if (dupes.length < 12) dupes.push(nm + ' (rows ' + seen[k] + ', ' + (r + 1) + ')'); }
    else seen[k] = r + 1;
  }
  return {
    headers: headers,
    rows: dataRows,
    cols: headers.length,
    sample: grid.slice(1, 4).map(function (r) { return r.slice(0, 6); }),
    duplicateNames: dupes,
    blankNameRows: blanks.slice(0, 12),
    blankNameCount: blanks.length,
    warnings: warnings,
    roles: roles,   // FO-28-3 — { code: [headers], info: [headers] } for a payor table, else null
  };
}
/** PURE given the hash (Node-pinned) — cycle 26 F37: what an import WOULD
 *  write, as one fingerprint: the table, every cell of the grid after
 *  conversion, and the note and key a source upload sets. The preview returns
 *  it and the write must be handed it back, so "Replace" writes exactly what
 *  the admin was shown — not what the same file reads as after a deploy
 *  changed the converter, and not a different file. */
function kbDataTableFingerprint_(tabKey, grid, conv) {
  return kbSha256Hex_(JSON.stringify([String(tabKey), grid, conv ? [conv.note || '', conv.key || null] : null]));
}
/** Upload a CSV into one ALLOWLISTED KB sheet tab. Admin-gated (INV-136 tier —
 *  it rewrites a store the whole team reads), locked (INV-01), audited.
 *  `dryRun` returns the summary WITHOUT writing, so the same parse drives the
 *  preview and the write — one code path, no client/server parser to drift
 *  (the two-stage email posture applied to a destructive import).
 *  The write REPLACES the tab's contents; Sheets' own File → Version history
 *  is the undo, which the client's confirm says out loud — and since ADM-05
 *  (cycle 23) a write that fails puts the previous table back itself. */
function kbImportDataTable(tabKey, csvBase64, opts) {
  const o = opts || {};
  const dryRun = o.dryRun !== false;          // default DRY — a bare call never writes
  const emp = getEmployeeInfo_();
  if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
  const lock = dryRun ? null : LockService.getScriptLock();
  if (lock) lock.waitLock(15000);
  try {
    const spec = Object.prototype.hasOwnProperty.call(KB_DATA_TABLES, String(tabKey)) ? KB_DATA_TABLES[String(tabKey)] : null;
    if (!spec) return { error: 'Unknown data table: ' + String(tabKey) };

    const b64 = String(csvBase64 || '');
    if (!b64) return { error: 'No file received.' };
    if (b64.length > KB_DATA_TABLE_MAX_CHARS) {
      return { error: 'That file is too large (limit ~' + Math.round(KB_DATA_TABLE_MAX_CHARS / 1400000) + 'MB). Split it or trim unused columns.' };
    }
    let text;
    try { text = Utilities.newBlob(Utilities.base64Decode(b64)).getDataAsString(); }
    catch (e) { return { error: 'Could not read that file as text — is it a .csv?' }; }

    let grid = kbParseCsv_(text);
    // PT1a: the source sheet's own export is converted here, before every
    // limit and the preview, so what the preview reports is what is written.
    const conv = spec.sourceFormat === 'payorAcceptance' ? insPayorFromSource_(grid, { beforeSections: spec.beforeSections }) : null;   // FO-26-2
    if (conv) grid = conv.grid;
    if (grid.length < 2) return { error: 'That file has no data rows (a header row plus at least one row is required).' };
    if (grid.length - 1 > KB_DATA_TABLE_MAX_ROWS) {
      return { error: grid.length - 1 + ' rows exceeds the ' + KB_DATA_TABLE_MAX_ROWS + '-row limit for this table.' };
    }
    if (grid[0].length > KB_DATA_TABLE_MAX_COLS) {
      return { error: grid[0].length + ' columns exceeds the ' + KB_DATA_TABLE_MAX_COLS + '-column limit for this table.' };
    }
    // ADM-05 (cycle 23): Sheets refuses a cell over 50,000 characters, and the
    // write below runs AFTER the live table is cleared. Refuse it here, where
    // the preview reports it too, rather than discover it mid-replace.
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (String(grid[r][c]).length > KB_DATA_TABLE_MAX_CELL_CHARS) {
          return { error: 'Row ' + (r + 1) + ', column ' + (c + 1) + ' holds ' + String(grid[r][c]).length +
            ' characters — a spreadsheet cell holds at most ' + KB_DATA_TABLE_MAX_CELL_CHARS + '. Trim it and import again.' };
        }
      }
    }
    const summary = kbDataTableSummary_(grid, spec);
    if (conv) {
      summary.converted = { from: 'source', sourceRows: conv.sourceRows, changes: conv.changes, note: conv.note };
    } else if (spec.sourceFormat === 'payorAcceptance') {
      // 26post (F39): a file that did not read as the source sheet's export is
      // written exactly as it stands — and the preview said so only while a
      // note happened to be stored. It always says so now.
      summary.notConverted = true;
    }
    // Cycle 28 F6: the fingerprint covers what is REPLACED as well as what is
    // written. Admin A previews; admin B imports a newer export; A's press
    // would have overwritten B's table with the older file under a fresh
    // "imported" date. The table on the tab is read here (display values,
    // what the readers see) — in the write, under the lock, so nothing can
    // change it between this read and the write.
    const ss = getKbSS_();
    const existing = ss.getSheetByName(spec.tab);
    const current = existing && existing.getLastRow() > 0 && existing.getLastColumn() > 0
      ? existing.getRange(1, 1, existing.getLastRow(), existing.getLastColumn()).getDisplayValues() : null;
    const fileFp = kbDataTableFingerprint_(tabKey, grid, conv);
    const tableFp = kbSha256Hex_(JSON.stringify(current || [])).substring(0, 16);
    summary.fingerprint = fileFp + ':' + tableFp;
    // F37: the write is bound to the preview that was approved. A page from
    // before this rule sends no fingerprint and is told to reload; a file that
    // no longer reads as it was previewed is refused before anything changes.
    if (!dryRun && String(o.expect || '') !== summary.fingerprint) {
      const want = String(o.expect || '');
      return { error: !want
        ? 'This page is from before an update and cannot confirm what it previewed. Nothing was changed. Reload the page, pick the file again and check the preview.'
        : want.split(':')[0] === fileFp
          ? 'The ' + spec.label + ' table was changed after your preview — another import, or an edit on the sheet. Nothing was changed. Pick the file again and check the new preview against the table as it is now.'
          : 'This file no longer reads the way the preview you approved did — the app was updated, or the file is not the same one. Nothing was changed. Pick the file again and check the new preview.' };
    }
    if (spec.sourceFormat === 'payorAcceptance') {
      // The note the lookup shows NOW, so the preview can say what changes.
      try { const cur = insPayorNotes_()[String(tabKey)]; summary.currentNote = cur ? cur.text : ''; }
      catch (eN) { summary.currentNote = ''; summary.currentNoteError = String(eN.message || eN); }
    }

    summary.tab = spec.tab;
    summary.label = spec.label;
    summary.replacingRows = existing ? Math.max(0, existing.getLastRow() - 1) : 0;
    if (dryRun) { summary.dryRun = true; return summary; }

    const sh = existing || ss.insertSheet(spec.tab);
    // ADM-05 (cycle 23) then Cycle 28 F7: the tab is written IN PLACE, header
    // and rows in ONE call (sheetReplaceBody_ — the old rows past the new ones,
    // and the columns past its width, written blank in the same call), every
    // cell formatted '@' first. It used to clear() and then write: a write
    // that threw put the old table back from a copy, but an execution KILLED
    // between the two left every payor or price lookup reading "not found"
    // until someone restored the spreadsheet's version history. Now the tab
    // holds the old table or the new one, never neither. The grid is grown
    // first (g145). Plain text: a payor named "Aetna 5-2024" or a code like
    // "1/2" is never coerced (INV-64), and the readers use getDisplayValues.
    try {
      sheetReplaceBody_(sh, grid[0].length, grid.slice(1), null, grid[0]);
      SpreadsheetApp.flush();
    } catch (writeErr) {
      return { error: 'Import failed: ' + writeErr.message + (current
        ? ' — the write is one step, so the previous ' + spec.label + ' table is still in place.'
        : '') };
    }

    try { sh.setFrozenRows(1); } catch (eF) {}   // cosmetic, after the replace: never reported as a failed import (g145)
    // F37: the table IS replaced from here. The note and the audit row are
    // separate steps, each inside its OWN catch and reported on the answer — a
    // throw in either used to reach the catch below as "Import failed", over a
    // live table that had just been replaced. Nothing after this line may
    // throw out of its step.
    summary.imported = true;
    // PT1a: a source upload sets the standing note to what its A1 says — an
    // empty A1 clears it; a file in the tab's shape carries no note and leaves
    // it alone. After the table write, so a failed write changes neither.
    // FO-26-97 (operator 2026-12-09): every payor table's import is DATED, in
    // the same map, so an answer can say how old its table is. A source upload
    // sets the note and the date; a file in the tab's own shape keeps the note
    // and dates the import — and, when the stored map cannot be read, skips
    // the date rather than start a map that would drop every other table's note.
    if (!conv && spec.sourceFormat === 'payorAcceptance') {
      try {
        const m0 = insPayorNotesParse_(PropertiesService.getScriptProperties().getProperty(INS_PAYOR_NOTE_PROP));
        const prev = m0[String(tabKey)] || { text: '', key: null, at: '', by: '' };
        m0[String(tabKey)] = Object.assign({}, prev, { importedAt: new Date().toISOString() });
        propSetBounded_(INS_PAYOR_NOTE_PROP, JSON.stringify(m0));
      } catch (eDate) {
        summary.importDateWarning = 'The table was replaced, but its import date could not be saved (' + String(eDate.message || eDate).substring(0, 200) +
          ') — insurance answers will show the date from before.';
      }
    }
    if (conv) {
      try {
        // PT1: one map for every payor table; this table's entry carries its note
        // and its source key. A map that cannot be read is started afresh rather
        // than blocking an import that has already been written (the other
        // tables' notes return with their next source upload) — and said.
        let map = {};
        try { map = insPayorNotesParse_(PropertiesService.getScriptProperties().getProperty(INS_PAYOR_NOTE_PROP)); }
        catch (eM) { summary.noteWarning = 'The stored notes could not be read (' + eM.message + ') — only this table\'s note was kept; re-upload the other payor tables\' source exports to restore theirs.'; }
        const nowIso = new Date().toISOString();
        map[String(tabKey)] = { text: conv.note, key: conv.key, at: nowIso, by: emp.email || '', importedAt: nowIso };   // FO-26-97
        // Bounded (Q-1): each note is capped at INS_PAYOR_NOTE_MAX characters, far under a value's limit.
        propSetBounded_(INS_PAYOR_NOTE_PROP, JSON.stringify(map));
      } catch (eNote) {
        summary.noteSaved = false;
        summary.noteWarning = 'The table was replaced, but its standing note could not be saved (' + String(eNote.message || eNote).substring(0, 200) +
          ') — insurance results still show the note from before. Upload the same file again to set it.';
      }
    }
    try {
      writeAuditLog_(emp, 'KbDataTableImport', '', '', false, 0,
        'tab=' + spec.tab + '; rows=' + summary.rows + '; cols=' + summary.cols + '; replaced=' + summary.replacingRows +
        (conv ? '; converted=source; note=' + (summary.noteSaved === false ? 'not saved' : (conv.note ? 'set' : 'cleared')) : ''));
    } catch (eAudit) {
      summary.auditWarning = 'The table was replaced, but the audit row could not be written (' + String(eAudit.message || eAudit).substring(0, 200) + ').';
    }
    return summary;
  } catch (err) {
    return { error: 'Import failed: ' + err.message };
  } finally {
    if (lock) lock.releaseLock();
  }
}
/** Read-only inventory for the Admin panel: every allowlisted table with what
 *  is in it now. A tab that does not exist yet reports rows 0 rather than an
 *  error — that is the pre-first-import state, not a fault. */
function getKbDataTables() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    const ss = getKbSS_();
    const tables = Object.keys(KB_DATA_TABLES).map(function (k) {
      const spec = KB_DATA_TABLES[k];
      const out = { key: k, tab: spec.tab, label: spec.label, describe: spec.describe, rows: 0, cols: 0, present: false };
      try {
        const sh = ss.getSheetByName(spec.tab);
        if (sh) {
          out.present = true;
          out.rows = Math.max(0, sh.getLastRow() - 1);
          out.cols = sh.getLastColumn();
        }
      } catch (e) { out.unreadable = true; }   // INV-187 — an unreadable tab is not an empty one
      if (spec.sourceFormat === 'payorAcceptance') {   // PT1a: the standing note the lookup shows
        try { const n = insPayorNotes_()[k]; out.note = n ? n.text : ''; out.noteAt = n ? n.at : ''; }
        catch (eN) { out.noteError = String(eN.message || eN); }
      }
      return out;
    });
    return { tables: tables };
  } catch (err) { return { error: err.message }; }
}
function kbGetUsageStats() {
  try {
    const callerEmp = getEmployeeInfo_();
    if (!callerEmp || !callerEmp.isManager) return { error: 'Manager access required.' };
    const countsRes = kbUsageCounts_(KB_USAGE_WINDOW_DAYS);
    const counts = countsRes.map;
    // F-25: which of the count reads FAILED — a failed read used to render as
    // "No opens recorded" / no feedback / no comments, the g48 shape.
    const unavailable = [];
    if (countsRes.unavailable) unavailable.push('views');
    const ids = Object.keys(counts);
    if (!ids.length) return { items: [], windowDays: KB_USAGE_WINDOW_DAYS, unavailable: unavailable };
    // Join titles from the KB sheet (small — one bounded read). Cycle-11 L-7:
    // read through the Status column and DROP drafts — this was the one usage
    // surface that missed the INV-140 pattern, leaking a draft's title (with
    // admin-preview view counts) into the manager "Most referenced" block.
    // Consistent with kbGetReviewDue: drafts aren't live content.
    const titles = {};
    const kbSheet = getOrCreateKbSheet_();
    const kbLast = kbSheet.getLastRow();
    if (kbLast >= 2) {
      // Two thin reads (Id..Title + the Status column) — a full-width read
      // would pull every article's BodyMd, the read-volume class cycle-9
      // batch 5 bounded.
      const rows = kbSheet.getRange(2, 1, kbLast - 1, 3).getValues();          // Id, Department, Title
      const statuses = kbSheet.getRange(2, KB.STATUS + 1, kbLast - 1, 1).getValues();
      rows.forEach(function (r, i) {
        if (!r[0]) return;
        if (kbRowStatus_(statuses[i][0]) === KB_STATUS_DRAFT) return;
        titles[String(r[0])] = String(r[2] || '(untitled)');
      });
    }
    const fbRes = kbFeedbackCounts_();   // #2 — surface rep helpful/notHelpful tallies
    const ccRes = kbCommentCounts_();    // round-3 FO — surface discussion volume
    if (fbRes.unavailable) unavailable.push('feedback');
    if (ccRes.unavailable) unavailable.push('comments');
    const fb = fbRes.map, cc = ccRes.map;
    const items = ids
      .filter(function (id) { return !!titles[id]; })   // deleted items drop out
      .map(function (id) {
        return {
          id: id, title: titles[id], count: counts[id].count, drawerCount: counts[id].drawerCount,
          helpful: (fb[id] && fb[id].helpful) || 0, notHelpful: (fb[id] && fb[id].notHelpful) || 0,
          comments: cc[id] || 0,
        };
      })
      .sort(function (a, b) { return b.count - a.count; })
      .slice(0, KB_USAGE_TOP_N);
    return { items: items, windowDays: KB_USAGE_WINDOW_DAYS, unavailable: unavailable, feedbackFrom: fbRes.cutFrom || '' };   // Cycle 28 F9
  } catch (err) { return { error: err.message }; }
}
/** Recovers a KB timestamp cell to a yyyy-MM-dd string. Sheets coerces the
 *  'yyyy-MM-dd HH:mm:ss' strings kbSaveItem writes into Date objects on read,
 *  so recover Dates in the KB SPREADSHEET's own tz (the tz that coerced them —
 *  the kbGetUsageStats / normalizeAuditTs_ discipline; NOT the ADP tz). */
function kbCellDateIso_(v, ssTz) {
  if (v instanceof Date) return Utilities.formatDate(v, ssTz, 'yyyy-MM-dd');
  return String(v == null ? '' : v).substring(0, 10);
}
/** Recover a KB timestamp cell to a full 'yyyy-MM-dd HH:mm:ss' string (Sheets
 *  coerces the stored string to a Date on read — recover in the KB sheet's own
 *  tz, the kbCellDateIso_ discipline). Datetime granularity is needed to compare
 *  a stale flag against an item's last-review time (#2 — a same-day review must
 *  clear a stale flag raised earlier that day; a date-only compare couldn't). */
function kbCellTs_(v, ssTz) {
  if (v instanceof Date) return Utilities.formatDate(v, ssTz, 'yyyy-MM-dd HH:mm:ss');
  return String(v == null ? '' : v);
}
/** #4 — manager "Mark reviewed": bumps ReviewedAt/ReviewedBy without touching
 *  content (the "still accurate, no edit needed" path). Manager-gated (INV-02),
 *  locked (INV-01), audited (KbItemReviewed). No cache invalidation needed —
 *  the tree cache doesn't carry review state and kbGetReviewDue reads live. */
function kbMarkReviewed(id) {
  const emp = getEmployeeInfo_();
  if (!emp || !emp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    id = String(id || '').trim();
    if (!id) return { success: false, error: 'Missing item id.' };
    const sheet = getOrCreateKbSheet_();
    const last = sheet.getLastRow();
    let found = -1;
    if (last >= 2) {
      const ids = sheet.getRange(2, 1, last - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) { if (String(ids[i][0]) === id) { found = i + 2; break; } }
    }
    if (found < 0) return { success: false, error: 'Item not found.' };
    const now = fmtDate_(new Date()) + ' ' + fmtTime_(new Date());
    sheet.getRange(found, KB.REVIEWED_AT + 1, 1, 2).setValues(sheetSafeRows_([[now, emp.email]]));
    writeAuditLog_(emp, 'KbItemReviewed', '', '', false, 0, 'id=' + id, emp.email);
    return { success: true, reviewedAt: now };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** #4 — manager review-due queue: KB items whose last review (or, for legacy
 *  rows with no ReviewedAt, last edit) is older than CONFIG.KB.REVIEW_DUE_DAYS,
 *  sorted by 30-day usage desc (polish the most-leaned-on stale guides first).
 *  Manager-gated (INV-02), read-only, PHI-free. */
function kbGetReviewDue() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { error: 'Manager access required.' };
    const dueDays = (CONFIG.KB && CONFIG.KB.REVIEW_DUE_DAYS) || 90;
    const ss = getKbSS_();
    const ssTz = ss.getSpreadsheetTimeZone();
    const sheet = getOrCreateKbSheet_();
    const last = sheet.getLastRow();
    if (last < 2) return { items: [], dueDays: dueDays };
    const rows = sheet.getRange(2, 1, last - 1, KB_HEADERS.length).getValues();
    const usageRes = kbUsageCounts_(KB_USAGE_WINDOW_DAYS);
    const usage = usageRes.map;
    const unavailable = [];   // F-25 — the count reads that failed, by name
    if (usageRes.unavailable) unavailable.push('views');
    // #2 — a rep "flag as out of date" surfaces the item here regardless of age
    // and sorts it to the top. Build the full-ts last-review map first so
    // kbStaleFlags_ can clear a flag that a later review superseded (the same
    // strictly-newer reset as INV-120, no status column to maintain).
    const reviewedTsByItem = {};
    rows.forEach(function (r) {
      const id = String(r[KB.ID] || '').trim();
      if (id) reviewedTsByItem[id] = kbCellTs_(r[KB.REVIEWED_AT], ssTz);
    });
    const staleRes = kbStaleFlags_(reviewedTsByItem);
    const fbRes = kbFeedbackCounts_();
    const ccRes = kbCommentCounts_();    // round-3 FO — discussion volume chip
    if (staleRes.unavailable) unavailable.push('stale flags');
    if (fbRes.unavailable) unavailable.push('feedback');
    if (ccRes.unavailable) unavailable.push('comments');
    const stale = staleRes.map, fb = fbRes.map, cc = ccRes.map;
    const todayNum = cnIsoToDayNum_(fmtDate_(new Date()));
    const items = [];
    rows.forEach(function (r) {
      const id = String(r[KB.ID] || '').trim();
      if (!id) return;
      if (kbRowStatus_(r[KB.STATUS]) === KB_STATUS_DRAFT) return;   // #4 — drafts aren't live content to review
      const reviewedIso = kbCellDateIso_(r[KB.REVIEWED_AT], ssTz);
      const updatedIso  = kbCellDateIso_(r[KB.UPDATED_AT], ssTz);
      const baseIso = reviewedIso || updatedIso;   // legacy rows fall back to last edit
      let ageDays = null;
      if (baseIso) { const n = cnIsoToDayNum_(baseIso); if (n != null && todayNum != null) ageDays = todayNum - n; }
      const ageDue = (ageDays == null) || (ageDays >= dueDays);
      const staleCount = (stale[id] && stale[id].count) || 0;
      const suggestCount = (stale[id] && stale[id].suggest) || 0;   // E3
      if (!ageDue && !staleCount && !suggestCount) return;
      items.push({
        id: id,
        title: String(r[KB.TITLE] || '(untitled)'),
        department: String(r[KB.DEPARTMENT] || ''),
        type: String(r[KB.TYPE] || 'article'),
        lastReviewedIso: reviewedIso || null,
        basedOnUpdate: !reviewedIso,     // true = never explicitly reviewed (age is since last edit)
        ageDays: ageDays,
        views: (usage[id] && usage[id].count) || 0,
        staleFlags: staleCount,          // #2 — open "out of date" flags from reps
        staleNote: (stale[id] && stale[id].lastNote) || '',
        suggestFlags: suggestCount,      // E3 — open suggested edits (handbook)
        suggestNote: (stale[id] && stale[id].lastSuggest) || '',
        helpful: (fb[id] && fb[id].helpful) || 0,
        notHelpful: (fb[id] && fb[id].notHelpful) || 0,
        comments: cc[id] || 0,
      });
    });
    items.sort(function (a, b) {
      // Rep-flagged first (then by open flags — out of date + suggested edits),
      // then most-used, then oldest.
      const fa = a.staleFlags + a.suggestFlags, fb2 = b.staleFlags + b.suggestFlags;
      return ((fb2 ? 1 : 0) - (fa ? 1 : 0)) || (fb2 - fa) ||
             (b.views - a.views) || ((b.ageDays || 0) - (a.ageDays || 0)) ||
             a.title.localeCompare(b.title);
    });
    // F18: report the pre-slice total so the manager panel can say "showing
    // N of M" — a 50-item cap with no signal reads as "only 50 are due".
    // Cycle 28 F9: the stale flags and the votes are read over one tail; when
    // it was cut, the queue names the first row it read.
    return { items: items.slice(0, KB_REVIEW_DUE_CAP), dueDays: dueDays, unavailable: unavailable,
             total: items.length, cap: KB_REVIEW_DUE_CAP, feedbackFrom: staleRes.cutFrom || fbRes.cutFrom || '' };
  } catch (err) { return { error: err.message }; }
}

// ── Self-improving-KB loop (#1 content-gap requests + #2 rep freshness) ─────
function getOrCreateKbFeedbackSheet_() {
  const ss = getKbSS_();
  let sheet = ss.getSheetByName(KB_FEEDBACK_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(KB_FEEDBACK_TAB);
    sheet.appendRow(sheetSafeRow_(KB_FEEDBACK_HEADERS));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, KB_FEEDBACK_HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}
function getOrCreateKbRequestsSheet_() {
  const ss = getKbSS_();
  let sheet = ss.getSheetByName(KB_REQUESTS_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(KB_REQUESTS_TAB);
    sheet.appendRow(sheetSafeRow_(KB_REQUESTS_HEADERS));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, KB_REQUESTS_HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}
/** #2 — open stale flags per item id. An item is "flagged stale" when it has a
 *  KbFeedback 'stale' row NEWER than its last review (reviewedTsByItem[id], a
 *  full 'yyyy-MM-dd HH:mm:ss' string; '' = never reviewed → any flag counts).
 *  This mirrors INV-120's strictly-newer completion-vs-assignment reset — a
 *  manager's kbMarkReviewed bumps ReviewedAt and the flag clears with NO status
 *  column to maintain. Bounded tail scan. Returns { id: {count, lastNote} }. */
function kbStaleFlags_(reviewedTsByItem) {
  const out = {};
  let unavailable = false;   // F-25: a failed read is NOT an empty map
  let cutFrom = '';
  try {
    const ss = getKbSS_();
    const sheet = ss.getSheetByName(KB_FEEDBACK_TAB);
    if (!sheet || sheet.getLastRow() < 2) return { map: out, unavailable: false };
    const ssTz = ss.getSpreadsheetTimeZone();
    const lastRow = sheet.getLastRow();
    const startRow = Math.max(2, lastRow - KB_FEEDBACK_MAX_SCAN + 1);
    const data = sheet.getRange(startRow, 1, lastRow - startRow + 1, KB_FEEDBACK_HEADERS.length).getValues();
    for (let i = 0; i < data.length; i++) {
      const kind = String(data[i][KBF.KIND] || '');
      if (!KB_FEEDBACK_NOTED[kind]) continue;
      const id = String(data[i][KBF.ITEM_ID] || '').trim();
      if (!id) continue;
      const flagTs = kbCellTs_(data[i][KBF.TS], ssTz);
      const reviewedTs = (reviewedTsByItem && reviewedTsByItem[id]) || '';
      if (reviewedTs && flagTs <= reviewedTs) continue;   // a later review cleared this flag
      if (!out[id]) out[id] = { count: 0, lastNote: '', suggest: 0, lastSuggest: '' };
      const note = String(data[i][KBF.NOTE] || '').trim();
      // E3: an "out of date" flag and a suggested edit are counted apart —
      // chronological append order, so the latest note of each kind wins.
      if (kind === 'suggest') { out[id].suggest++; if (note) out[id].lastSuggest = note; }
      else { out[id].count++; if (note) out[id].lastNote = note; }
    }
    // Cycle 28 F9: the tail is shared with every helpful vote from both apps —
    // when it was cut, a flag older than its first row is not seen, and the
    // queue says so (g152).
    if (startRow > 2 && data.length) cutFrom = kbCellTs_(data[0][KBF.TS], ssTz);
  } catch (e) { unavailable = true; }   // F-25: carried, never rendered as "none"
  return { map: out, unavailable: unavailable, cutFrom: cutFrom };
}
/** #2 — cumulative helpful/notHelpful tallies per item id over the bounded
 *  feedback tail (KB_FEEDBACK_MAX_SCAN — KbFeedback is low-volume, so an
 *  unwindowed count is the more useful cumulative signal, same tail as
 *  kbStaleFlags_). Returns { id: {helpful, notHelpful} }; empty on any failure.
 *  Folded into the manager Most-used + Review-due blocks. */
function kbFeedbackCounts_() {
  const out = {};
  let unavailable = false;   // F-25: a failed read is NOT an empty map
  let cutFrom = '';
  try {
    const ss = getKbSS_();
    const sheet = ss.getSheetByName(KB_FEEDBACK_TAB);
    if (!sheet || sheet.getLastRow() < 2) return { map: out, unavailable: false };
    const lastRow = sheet.getLastRow();
    const startRow = Math.max(2, lastRow - KB_FEEDBACK_MAX_SCAN + 1);
    const data = sheet.getRange(startRow, 1, lastRow - startRow + 1, KB_FEEDBACK_HEADERS.length).getValues();
    for (let i = 0; i < data.length; i++) {
      const kind = String(data[i][KBF.KIND] || '');
      if (kind !== 'helpful' && kind !== 'notHelpful') continue;
      const id = String(data[i][KBF.ITEM_ID] || '').trim();
      if (!id) continue;
      if (!out[id]) out[id] = { helpful: 0, notHelpful: 0 };
      if (kind === 'helpful') out[id].helpful++; else out[id].notHelpful++;
    }
    if (startRow > 2 && data.length) cutFrom = kbCellTs_(data[0][KBF.TS], ss.getSpreadsheetTimeZone());   // Cycle 28 F9
  } catch (e) { unavailable = true; }   // F-25: carried, never rendered as "none"
  return { map: out, unavailable: unavailable, cutFrom: cutFrom };
}
/** Round-3 FO — ACTIVE comment count per item over the bounded KbComments
 *  tail (the kbFeedbackCounts_ shape: best-effort, empty map on any failure).
 *  Folded into the SAME manager Most-used + Review-due rows rather than a new
 *  ranked block/endpoint — "which items generate discussion" rides the
 *  existing analytics surfaces, and kbFbCountHtml_ renders the chip. */
function kbCommentCounts_() {
  const out = {};
  let unavailable = false;   // F-25: a failed read is NOT an empty map
  try {
    const sheet = getKbSS_().getSheetByName(KB_COMMENTS_TAB);
    if (!sheet || sheet.getLastRow() < 2) return { map: out, unavailable: false };
    const last = sheet.getLastRow();
    const start = Math.max(2, last - KB_COMMENTS_SCAN + 1);
    const rows = sheet.getRange(start, 1, last - start + 1, KB_COMMENTS_HEADERS.length).getValues();
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][KBC.STATUS] || '').trim().toLowerCase() !== 'active') continue;
      const id = String(rows[i][KBC.ITEM_ID] || '').trim();
      if (!id) continue;
      out[id] = (out[id] || 0) + 1;
    }
  } catch (e) { unavailable = true; }   // F-25: carried, never rendered as "none"
  return { map: out, unavailable: unavailable };
}
/** #3 — probe KB embeds for Drive reachability (deleted/moved file or lost
 *  deployer access — a silently-broken embed that renders a dead /preview iframe
 *  with no error anywhere). Bounded (cap) + best-effort; PHI-free (KB is PHI-free
 *  by policy — returns title/department/kind/openUrl + a short reason, never
 *  content). Surfaced in the admin Storage Health panel (getStorageHealth), the
 *  established reachability-probe home. Uses DriveApp (already a project scope —
 *  KB images/converter), so no new OAuth scope. Returns
 *  { total, reachable, broken: [...], truncated }. */
function kbScanBrokenEmbeds_(cap) {
  const out = { total: 0, reachable: 0, probed: 0, broken: [], truncated: false };
  try {
    const sheet = getOrCreateKbSheet_();
    const last = sheet.getLastRow();
    if (last < 2) return out;
    const rows = sheet.getRange(2, 1, last - 1, KB_HEADERS.length).getValues();
    let probed = 0;
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][KB.TYPE] || 'article') !== 'embed') continue;
      const fid = String(rows[i][KB.DRIVE_FILE_ID] || '').trim();
      if (!fid) continue;
      out.total++;
      if (probed >= cap) { out.truncated = true; continue; }
      probed++;
      const kind = String(rows[i][KB.DRIVE_KIND] || 'doc');
      try {
        // getFileById is lazy — getName() forces the existence/access check.
        DriveApp.getFileById(fid).getName();
        out.reachable++;
      } catch (e) {
        // DRV-2 (cycle 23): a disabled Drive SERVICE fails every probe, and
        // the panel listed every embed as broken — a claim about each file
        // that the files cannot fix (g142). Stop probing and say what it is.
        if (driveDisabledError_(e && e.message)) {
          out.driveUnavailable = true;
          out.driveError = DRIVE_DISABLED_MSG;
          out.reachable = 0; out.broken = []; probed = 0;
          break;
        }
        out.broken.push({
          id: String(rows[i][KB.ID] || ''),
          title: String(rows[i][KB.TITLE] || '(untitled)'),
          department: String(rows[i][KB.DEPARTMENT] || ''),
          driveKind: kind,
          openUrl: kbOpenUrl_(kind, fid),
          reason: (e && e.message) ? String(e.message).substring(0, 140) : 'unreachable',
        });
      }
    }
    out.probed = probed;
  } catch (e) { /* best-effort — partial/empty result on any failure */ }
  return out;
}
/** #2 — rep freshness signal. kind ∈ helpful | notHelpful | stale. Rep-callable,
 *  append-only, locked (INV-01). PHI-free-by-policy (the KB store; a 'stale' note
 *  describes the doc, not a patient). A 'stale' flag surfaces the item at the top
 *  of the manager review-due queue (kbGetReviewDue) until a manager marks it
 *  reviewed. Only the actionable 'stale' kind writes an audit row (helpful /
 *  notHelpful are lightweight signal, un-audited like KbViews); the audit row is
 *  PHI-free (id only — the rep's note never enters the shared AuditLog). */
function kbFlagItem(itemId, kind, note) {
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Not authorized.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const fe = kbFeedbackEntry_(itemId, kind, note);
    if (fe.error) return { success: false, error: fe.error };
    getOrCreateKbFeedbackSheet_().appendRow(sheetSafeRow_([
      fmtDate_(new Date()) + ' ' + fmtTime_(new Date()), fe.id, emp.id, emp.name, fe.kind, fe.note,
    ]));
    if (KB_FEEDBACK_NOTED[fe.kind]) writeAuditLog_(emp, 'KbItemFlagged', '', '', false, 0, 'id=' + fe.id + (fe.kind === 'suggest' ? '; kind=suggest' : ''), emp.email);
    return { success: true };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** PURE (Node-pinned) — one feedback entry, checked: {id, kind, note} or
 *  {error}. HB1.4: the handbook app appends what this accepts to the same tab,
 *  so the two writers cannot accept different things (g126). */
function kbFeedbackEntry_(itemId, kind, note) {
  const id = String(itemId || '').trim().substring(0, 100);
  if (!id) return { error: 'Missing item id.' };
  const k = String(kind || '').trim();
  if (!KB_FEEDBACK_KINDS[k]) return { error: 'Unknown feedback kind.' };
  const raw = String(note || '').trim();
  if (k === 'suggest') {
    // E3: a suggested edit IS the rep's words — refused, never cut (the
    // kbAddComment posture), and only the handbook carries the button.
    if (!KB_MANUAL_ID_RE.test(id)) return { error: 'Suggested edits are for handbook sections.' };
    if (!raw) return { error: 'Write the change you suggest.' };
    if (raw.length > KB_FEEDBACK_NOTE_MAX) return { error: 'A suggestion can be at most ' + KB_FEEDBACK_NOTE_MAX + ' characters.' };
  }
  return { id: id, kind: k, note: KB_FEEDBACK_NOTED[k] ? raw.substring(0, KB_FEEDBACK_NOTE_MAX) : '' };
}
function getOrCreateKbCommentsSheet_() {
  const ss = getKbSS_();
  let sheet = ss.getSheetByName(KB_COMMENTS_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(KB_COMMENTS_TAB);
    sheet.appendRow(sheetSafeRow_(KB_COMMENTS_HEADERS));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, KB_COMMENTS_HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}
/** Existence + visibility check for a comment target — the getReferenceItem
 *  boundary applied here: a DRAFT item is indistinguishable from not-found
 *  for a non-admin, so commenting can't probe draft existence (INV-140/147).
 *  Bounded: id + status columns only, never BodyMd. */
function kbCommentTargetOk_(emp, itemId) {
  const sheet = getOrCreateKbSheet_();
  const last = sheet.getLastRow();
  if (last < 2) return false;
  const ids = sheet.getRange(2, KB.ID + 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) !== itemId) continue;
    const status = kbRowStatus_(sheet.getRange(i + 2, KB.STATUS + 1).getValue());
    return status !== KB_STATUS_DRAFT || !!emp.isAdmin;
  }
  return false;
}
/** Add a comment. Rep-callable, locked (INV-01 — the kbFlagItem posture).
 *  Over-cap REFUSES (a comment is the rep's words — never silently cut).
 *  Audit row is id-only: the comment TEXT lives in the KB store, never the
 *  shared AuditLog (the INV-32 discipline). */
function kbAddComment(itemId, text) {
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Not authorized.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const id = String(itemId || '').trim().substring(0, 100);
    if (!id) return { success: false, error: 'Missing item id.' };
    const t = String(text || '').trim();
    if (!t) return { success: false, error: 'Write a comment first.' };
    if (t.length > KB_COMMENT_MAX_CHARS) {
      return { success: false, error: 'Comments are capped at ' + KB_COMMENT_MAX_CHARS + ' characters (' + t.length + ') — trim it and post again.' };
    }
    if (!kbCommentTargetOk_(emp, id)) return { success: false, error: 'Not found.' };
    const commentId = Utilities.getUuid();
    getOrCreateKbCommentsSheet_().appendRow(sheetSafeRow_([
      commentId, id, emp.id, emp.name, t, Date.now(), 'active',   // AtMs: NUMBER cell — coercion-immune
    ]));
    writeAuditLog_(emp, 'KbCommentAdd', '', '', false, 0, 'id=' + id + '; commentId=' + commentId, emp.email);
    return { success: true, commentId: commentId };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** The item's ACTIVE comments, oldest-first — the NEWEST `KB_COMMENTS_LIST_CAP`
 *  of them past the cap (K13). Rep-callable, read-only, bounded tail;
 *  payload-capped with the pre-slice total (INV-169 — the client says "showing
 *  the newest N of M"). Draft targets read as empty for non-admins (no leak). */
function kbGetComments(itemId) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const id = String(itemId || '').trim();
    if (!id || !kbCommentTargetOk_(emp, id)) return { comments: [], total: 0, cap: KB_COMMENTS_LIST_CAP, canModerate: false };
    const sheet = getKbSS_().getSheetByName(KB_COMMENTS_TAB);
    if (!sheet || sheet.getLastRow() < 2) return { comments: [], total: 0, cap: KB_COMMENTS_LIST_CAP, canModerate: !!emp.isManager };
    const last = sheet.getLastRow();
    const start = Math.max(2, last - KB_COMMENTS_SCAN + 1);
    const rows = sheet.getRange(start, 1, last - start + 1, KB_COMMENTS_HEADERS.length).getValues();
    const all = [];
    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][KBC.ITEM_ID] || '') !== id) continue;
      if (String(rows[i][KBC.STATUS] || '').trim().toLowerCase() !== 'active') continue;
      all.push({
        commentId: String(rows[i][KBC.ID] || ''),
        empId: String(rows[i][KBC.EMP_ID] || ''),
        name: String(rows[i][KBC.EMP_NAME] || ''),
        text: String(rows[i][KBC.TEXT] || ''),
        atMs: Number(rows[i][KBC.AT_MS]) || 0,
        mine: String(rows[i][KBC.EMP_ID] || '') === String(emp.id),
      });
    }
    // K13 (cycle 22): past the cap, keep the NEWEST, still oldest-first. The
    // slice from the front hid every new comment once an article passed the
    // cap, so a reply posted today never appeared.
    return { comments: all.slice(-KB_COMMENTS_LIST_CAP), total: all.length, cap: KB_COMMENTS_LIST_CAP, canModerate: !!emp.isManager };
  } catch (err) { return { error: err.message }; }
}
/** Remove (soft-delete) a comment — its AUTHOR or a manager (moderation).
 *  The refusal is deliberately NOT the manager-gate string: this is a
 *  per-row ownership rule, not a gated endpoint. Locked; audit row id-only. */
function kbDeleteComment(commentId) {
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Not authorized.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const wanted = String(commentId || '').trim();
    if (!wanted) return { success: false, error: 'Missing comment id.' };
    const sheet = getKbSS_().getSheetByName(KB_COMMENTS_TAB);
    if (!sheet || sheet.getLastRow() < 2) return { success: false, error: 'Comment not found.' };
    const last = sheet.getLastRow();
    const start = Math.max(2, last - KB_COMMENTS_SCAN + 1);
    const ids = sheet.getRange(start, KBC.ID + 1, last - start + 1, 1).getValues();
    for (let i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0] || '') !== wanted) continue;
      const rowIdx = start + i;
      const row = sheet.getRange(rowIdx, 1, 1, KB_COMMENTS_HEADERS.length).getValues()[0];
      if (String(row[KBC.STATUS] || '').trim().toLowerCase() !== 'active') {
        return { success: true, already: true };
      }
      if (String(row[KBC.EMP_ID] || '') !== String(emp.id) && !emp.isManager) {
        return { success: false, error: 'You can only remove your own comments.' };
      }
      sheet.getRange(rowIdx, KBC.STATUS + 1).setValue(sheetSafe_('deleted'));
      writeAuditLog_(emp, 'KbCommentDelete', '', '', false, 0, 'commentId=' + wanted, emp.email);
      return { success: true };
    }
    return { success: false, error: 'Comment not found.' };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** Round-3 FO — edit a comment in place. AUTHOR-only, deliberately narrower
 *  than delete's author-or-manager: moderation is REMOVAL — a manager
 *  rewriting a rep's words under the rep's name is a worse surface than
 *  removing them. Active rows only (an edited-after-delete row reads as not
 *  found); over-cap REFUSES (the kbAddComment rule); the KbComments tab is a
 *  casual PHI-free discussion surface, NOT an attested record, so in-place
 *  Text mutation is acceptable (unlike FormSubmissions/DocSignatures —
 *  §164.312(c) does not reach it). Audit row id-only (INV-32). */
function kbEditComment(commentId, text) {
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Not authorized.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const wanted = String(commentId || '').trim();
    if (!wanted) return { success: false, error: 'Missing comment id.' };
    const t = String(text || '').trim();
    if (!t) return { success: false, error: 'Write a comment first.' };
    if (t.length > KB_COMMENT_MAX_CHARS) {
      return { success: false, error: 'Comments are capped at ' + KB_COMMENT_MAX_CHARS + ' characters (' + t.length + ') — trim it and save again.' };
    }
    const sheet = getKbSS_().getSheetByName(KB_COMMENTS_TAB);
    if (!sheet || sheet.getLastRow() < 2) return { success: false, error: 'Comment not found.' };
    const last = sheet.getLastRow();
    const start = Math.max(2, last - KB_COMMENTS_SCAN + 1);
    const ids = sheet.getRange(start, KBC.ID + 1, last - start + 1, 1).getValues();
    for (let i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0] || '') !== wanted) continue;
      const rowIdx = start + i;
      const row = sheet.getRange(rowIdx, 1, 1, KB_COMMENTS_HEADERS.length).getValues()[0];
      if (String(row[KBC.STATUS] || '').trim().toLowerCase() !== 'active') {
        return { success: false, error: 'Comment not found.' };
      }
      if (String(row[KBC.EMP_ID] || '') !== String(emp.id)) {
        return { success: false, error: 'You can only edit your own comments.' };
      }
      sheet.getRange(rowIdx, KBC.TEXT + 1).setValue(sheetSafe_(t));
      writeAuditLog_(emp, 'KbCommentEdit', '', '', false, 0, 'commentId=' + wanted, emp.email);
      return { success: true };
    }
    return { success: false, error: 'Comment not found.' };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** #1 — content-gap request. Rep-callable, append-only, locked (INV-01). A
 *  DELIBERATE "please write an article about X" (typically fired from a
 *  zero-result Reference search) — the deliberate rep action is what keeps it
 *  PHI-free-by-policy (the rep describes a topic, not patient specifics). Lands
 *  in the manager KbContentRequests queue. Audit row is PHI-free (reqId only —
 *  the topic/note text never enters the shared AuditLog). */
// F9 (cycle 25): the third argument — the raw search query — is IGNORED and
// never stored. The design chose the explicit topic over zero-result query
// logging precisely because a query typed mid-call can carry a pasted patient
// name (g146), yet the client sent the original query as a hidden third
// argument even after the rep rewrote the topic, and managers saw it. The
// parameter stays in the signature so an older cached client still succeeds;
// the KbContentRequests Query column is written blank (append-only schema).
function kbRequestArticle(topic, note, query) {
  const emp = getEmployeeInfo_();
  if (!emp) return { success: false, error: 'Not authorized.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const t = String(topic || '').trim().substring(0, KB_REQUEST_TOPIC_MAX);
    if (!t) return { success: false, error: 'Describe what you were looking for.' };
    const n = String(note || '').trim().substring(0, KB_REQUEST_NOTE_MAX);
    const reqId = Utilities.getUuid();
    getOrCreateKbRequestsSheet_().appendRow(sheetSafeRow_([
      fmtDate_(new Date()) + ' ' + fmtTime_(new Date()), reqId, emp.id, emp.name, t, n, '', 'open', '', '',
    ]));
    writeAuditLog_(emp, 'KbContentRequest', '', '', false, 0, 'reqId=' + reqId, emp.email);
    return { success: true, reqId: reqId };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** #1 — manager content-gap queue. Manager-gated (INV-02), read-only, bounded
 *  tail scan (KB_REQUESTS_MAX_SCAN). Returns open requests newest-first + a small
 *  recent-resolved tail for context. PHI-free-by-policy. */
function kbGetContentRequests() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { error: 'Manager access required.' };
    const ss = getKbSS_();
    const sheet = ss.getSheetByName(KB_REQUESTS_TAB);
    if (!sheet || sheet.getLastRow() < 2) return { open: [], resolved: [], openCount: 0 };
    const ssTz = ss.getSpreadsheetTimeZone();
    const lastRow = sheet.getLastRow();
    const startRow = Math.max(2, lastRow - KB_REQUESTS_MAX_SCAN + 1);
    const rows = sheet.getRange(startRow, 1, lastRow - startRow + 1, KB_REQUESTS_HEADERS.length).getValues();
    const todayNum = cnIsoToDayNum_(fmtDate_(new Date()));
    // E6 (cycle 25, G4): for an ADMIN, each open request carries a hint — the
    // vocabulary terms in its topic that people searched for (the operator's
    // replacement for the raw query F9 removed). The signal is admin-only, so a
    // manager gets the list without it. A failed read says so (`hintError`),
    // never reads as "nobody searched for this" (g53).
    let hint = null, hintError = '';
    if (emp.isAdmin) {
      try {
        const read = kbSearchSignalRows_();
        hint = { vocab: kbSignalVocabulary_().entries, report: kbSearchSignalReport_(read.rows, read.cutoff, KB_SEARCH_SIGNAL_MIN) };
      } catch (e) { hintError = String(e.message || e); }
    }
    const open = [], resolved = [];
    for (let i = rows.length - 1; i >= 0; i--) {   // newest-first
      const r = rows[i];
      const reqId = String(r[KBR.REQ_ID] || '').trim();
      if (!reqId) continue;
      const status = String(r[KBR.STATUS] || 'open').trim() || 'open';
      const iso = kbCellDateIso_(r[KBR.TS], ssTz);
      let ageDays = null;
      if (iso) { const nDay = cnIsoToDayNum_(iso); if (nDay != null && todayNum != null) ageDays = todayNum - nDay; }
      const item = {
        reqId: reqId, repName: String(r[KBR.REP_NAME] || ''),
        topic: String(r[KBR.TOPIC] || ''), note: String(r[KBR.NOTE] || ''),
        // F9 (cycle 25): rows written before the fix may hold a raw query —
        // it is never shipped to the client.
        createdIso: iso, ageDays: ageDays, status: status,
      };
      if (status === 'open') {
        if (hint) item.searchHint = kbSearchSignalHint_(item.topic, hint.vocab, hint.report, KB_SEARCH_SIGNAL_MIN, KB_SEARCH_SIGNAL_HINT_MAX);
        open.push(item);
      } else if (resolved.length < KB_REQUESTS_RESOLVED_TAIL) resolved.push(item);
    }
    const out = { open: open, resolved: resolved, openCount: open.length };
    if (hintError) out.hintError = hintError;
    // Cycle 28 F9: an open request older than the tail's first row is not
    // read at all — the list says where it starts (g152).
    if (startRow > 2 && rows.length) out.cutFrom = kbCellDateIso_(rows[0][KBR.TS], ssTz) || '';
    return out;
  } catch (err) { return { error: err.message }; }
}
/** #1 — manager resolve/dismiss a content request. Manager-gated (INV-02),
 *  locked (INV-01), audited (PHI-free — reqId + action only). Bounded
 *  ReqId-column scan → single-row status/resolution write. */
function kbResolveContentRequest(reqId, action) {
  const emp = getEmployeeInfo_();
  if (!emp || !emp.isManager) return { success: false, error: 'Manager access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    reqId = String(reqId || '').trim();
    if (!reqId) return { success: false, error: 'Missing request id.' };
    const act = (action === 'dismissed') ? 'dismissed' : 'resolved';
    const ss = getKbSS_();
    const sheet = ss.getSheetByName(KB_REQUESTS_TAB);
    const last = sheet ? sheet.getLastRow() : 0;
    if (last < 2) return { success: false, error: 'Request not found.' };
    const ids = sheet.getRange(2, KBR.REQ_ID + 1, last - 1, 1).getValues();
    let found = -1;
    for (let i = 0; i < ids.length; i++) { if (String(ids[i][0]).trim() === reqId) { found = i + 2; break; } }
    if (found < 0) return { success: false, error: 'Request not found.' };
    const now = fmtDate_(new Date()) + ' ' + fmtTime_(new Date());
    sheet.getRange(found, KBR.STATUS + 1, 1, 1).setValue(sheetSafe_(act));
    sheet.getRange(found, KBR.RESOLVED_AT + 1, 1, 2).setValues(sheetSafeRows_([[now, emp.email]]));
    writeAuditLog_(emp, 'KbContentRequestResolve', '', '', false, 0, 'reqId=' + reqId + '; action=' + act, emp.email);
    return { success: true, action: act };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}

// ── E6 (cycle 25, G4, operator 2026-10-14): the Reference search signal ──────
// See KB_SEARCH_SIGNAL_TAB. The rule that keeps it PHI-free is a SHAPE, not a
// filter: what is stored is a term the admin vocabulary already holds, so
// there is nothing of the query to leak. A word a rep typed that the vocabulary
// lacks never leaves kbSignalTermsOf_.

/** PURE (Node-pinned): lower case, every run of non-letters and non-digits one
 *  space — so "Oxygen-Concentrator!" and "oxygen concentrator" are one term. */
function kbSignalNorm_(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** PURE (Node-pinned): the vocabulary from its four admin-authored sources.
 *  `src` = { hcpcs: [code], glossary: [[abbr, expansion]], tags: [{tag, keywords}],
 *  headings: [heading] }. Returns [{ term, norm, source }], one per norm, the
 *  first source in KB_SEARCH_SIGNAL_SOURCES order winning, capped at
 *  KB_SEARCH_VOCAB_MAX. A two-character term is dropped (too common a
 *  fragment — the glossary's own rule), and so is a heading longer than
 *  KB_SEARCH_VOCAB_HEADING_WORDS words or one that is only its number. */
function kbSignalVocab_(src) {
  src = src || {};
  const out = [], seen = {};
  const add = function (display, source) {
    const norm = kbSignalNorm_(display);
    if (norm.length < 3 || seen[norm] || out.length >= KB_SEARCH_VOCAB_MAX) return;
    seen[norm] = 1;
    out.push({ term: String(display).replace(/\s+/g, ' ').trim(), norm: norm, source: source });
  };
  const by = {
    hcpcs: function () { (src.hcpcs || []).forEach(function (c) { add(String(c || '').toUpperCase(), 'hcpcs'); }); },
    glossary: function () {
      (src.glossary || []).forEach(function (p) {
        if (!Array.isArray(p)) return;
        add(String(p[0] || ''), 'glossary');
        add(String(p[1] || ''), 'glossary');
      });
    },
    tag: function () {
      (src.tags || []).forEach(function (r) {
        if (!r) return;
        add(String(r.tag || '').replace(/-/g, ' '), 'tag');
        (Array.isArray(r.keywords) ? r.keywords : []).forEach(function (k) { add(String(k || ''), 'tag'); });
      });
    },
    heading: function () {
      (src.headings || []).forEach(function (h) {
        // "5.1 Scope", "0.10.1 Trx Type" — the number is not the heading.
        const text = String(h || '').replace(/^\s*(?:[A-Z]?\d+(?:\.\d+)*\.?)\s+/, '').trim();
        if (!/[A-Za-z]/.test(text) || text.split(/\s+/).length > KB_SEARCH_VOCAB_HEADING_WORDS) return;   // a bare number is not a heading
        add(text, 'heading');
      });
    },
  };
  KB_SEARCH_SIGNAL_SOURCES.forEach(function (s) { by[s](); });
  return out;
}

/** PURE (Node-pinned): the vocabulary terms a query contains — each as a WHOLE
 *  run of words, never inside a longer word ("cane" is not in "canes", g156),
 *  and a term that
 *  sits inside a longer matched term is dropped ("oxygen" inside "oxygen
 *  concentrator"). Longest first, at most `max`. Nothing of the query that is
 *  not a vocabulary term can come out. */
function kbSignalTermsOf_(query, vocab, max) {
  const q = ' ' + kbSignalNorm_(query) + ' ';
  if (q.length < 5) return [];
  const hit = (vocab || []).filter(function (v) { return v && v.norm && q.indexOf(' ' + v.norm + ' ') >= 0; });
  hit.sort(function (a, b) { return b.norm.length - a.norm.length; });
  const kept = [];
  hit.forEach(function (v) {
    if (kept.some(function (k) { return (' ' + k.norm + ' ').indexOf(' ' + v.norm + ' ') >= 0; })) return;
    kept.push(v);
  });
  return kept.slice(0, Math.max(0, max || 0)).map(function (v) { return { term: v.term, norm: v.norm, source: v.source }; });
}

/** The vocabulary, cached KB_SEARCH_VOCAB_TTL under a key that hashes the code
 *  that shapes it and the KB generation (g157: a key that hashes code hashes ALL
 *  of it). Each source is read on its own; one that fails drops out and is
 *  NAMED in `failed`, and a vocabulary with a failed source is never cached
 *  (g129 — a failure is not a value). Returns { entries, counts, failed }. */
function kbSignalVocabKey_() {
  return KB_SEARCH_VOCAB_CACHE_PREFIX + kbHashStr_(String(kbSignalVocab_) + String(kbSignalNorm_) + String(hcpcsParse_) +
    String(kbSignalVocabSources_)) + ':' + kbGeneration_() + ':';
}
function kbSignalVocabSources_() {
  const src = { hcpcs: [], glossary: [], tags: [], headings: [] }, failed = [];
  try {
    const ci = oopCodeIndex_();
    if (ci.error) failed.push('hcpcs'); else src.hcpcs = Object.keys(ci.byToken || {});
  } catch (e) { failed.push('hcpcs'); }
  try { src.glossary = kbManualMetaObj_().synonyms || []; } catch (e) { failed.push('glossary'); }
  try { src.tags = getAutoTagRules_() || []; } catch (e) { failed.push('tag'); }
  try {
    kbSearchIndex_().forEach(function (row) {
      if (!KB_MANUAL_ID_RE.test(row.id) || row.status !== KB_STATUS_PUBLISHED) return;   // published handbook sections only
      src.headings.push(row.title);
      (row.sections || []).forEach(function (s) { if (s.heading) src.headings.push(s.heading); });
    });
  } catch (e) { failed.push('heading'); }
  return { src: src, failed: failed };
}
function kbSignalVocabulary_() {
  const cache = CacheService.getScriptCache();
  const base = kbSignalVocabKey_();
  try {
    const n = parseInt(cache.get(base + 'n') || '', 10);
    if (n > 0) {
      const keys = [];
      for (let i = 0; i < n; i++) keys.push(base + i);
      const got = cache.getAll(keys);
      if (keys.every(function (k) { return typeof got[k] === 'string'; })) return JSON.parse(keys.map(function (k) { return got[k]; }).join(''));
    }
  } catch (e) {}
  const read = kbSignalVocabSources_();
  const entries = kbSignalVocab_(read.src);
  const counts = {};
  KB_SEARCH_SIGNAL_SOURCES.forEach(function (s) { counts[s] = 0; });
  entries.forEach(function (v) { counts[v.source]++; });
  const out = { entries: entries, counts: counts, failed: read.failed };
  if (!read.failed.length) {
    try {
      const json = JSON.stringify(out), put = {};
      let n = 0;
      for (let at = 0; at < json.length; at += KB_INDEX_CHUNK) put[base + (n++)] = json.substring(at, at + KB_INDEX_CHUNK);
      if (n <= KB_INDEX_MAX_CHUNKS) { put[base + 'n'] = String(n); cache.putAll(put, KB_SEARCH_VOCAB_TTL); }
    } catch (e) {}
  }
  return out;
}

function getOrCreateKbSearchSignalSheet_() {
  const ss = getKbSS_();
  let sheet = ss.getSheetByName(KB_SEARCH_SIGNAL_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(KB_SEARCH_SIGNAL_TAB);
    sheet.appendRow(sheetSafeRow_(KB_SEARCH_SIGNAL_HEADERS));
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** Called by searchReference for a typed search. Best-effort end to end: a
 *  failure here never fails the search. A term is written once per person per
 *  KB_SEARCH_SIGNAL_DEDUPE_SECS as a `search`, and once more as a `zero` when a
 *  search with it found nothing. The dedupe key is a hash in the script cache
 *  that expires — the sheet holds no rep. The append takes the SCRIPT lock (it
 *  writes at getLastRow() + 1, and the nightly purge deletes rows under that
 *  lock) but only with a short tryLock: a busy lock SKIPS the write, so a rep's
 *  search never waits behind a punch or a note. Returns the rows written. */
function kbRecordSearchSignal_(emp, query, zero) {
  try {
    const fresh = kbSearchSignalPlan_(emp, query, zero);
    if (!fresh.length) return 0;
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(1000)) return 0;
    try {
      const ts = fmtDate_(new Date()) + ' ' + fmtTime_(new Date());
      const rows = fresh.map(function (f) { return [ts, f.term, f.source, f.ev]; });
      appendRowsTextSafe_(getOrCreateKbSearchSignalSheet_(), rows, KB_SEARCH_SIGNAL_TEXT_IDX);
    } finally { lock.releaseLock(); }
    kbSearchSignalSeen_(fresh);
    return fresh.length;
  } catch (err) {
    Logger.log('kbRecordSearchSignal_ failed: ' + err.message);
    return 0;
  }
}
/** What one search adds to the signal — [{term, source, ev, key}]: its
 *  vocabulary terms, each a 'search' event (and a 'zero' event when it found
 *  nothing), less what this person already recorded today (the cache). Reads
 *  only. HB1.4: the handbook app records through this too, into its own tab. */
function kbSearchSignalPlan_(emp, query, zero) {
  const terms = kbSignalTermsOf_(query, kbSignalVocabulary_().entries, KB_SEARCH_SIGNAL_TERMS_MAX);
  if (!terms.length) return [];
  const day = fmtDate_(new Date());
  const keyOf = function (t, ev) { return 'kb_signal_seen:' + kbHashStr_(String(emp.id) + '|' + day + '|' + t.norm + '|' + ev); };
  const want = [];
  terms.forEach(function (t) {
    want.push({ term: t.term, source: t.source, ev: 'search', key: keyOf(t, 'search') });
    if (zero) want.push({ term: t.term, source: t.source, ev: 'zero', key: keyOf(t, 'zero') });
  });
  const seen = CacheService.getScriptCache().getAll(want.map(function (w) { return w.key; })) || {};
  return want.filter(function (w) { return !seen[w.key]; });
}
/** Mark a plan's events recorded, so this person's repeats count once. */
function kbSearchSignalSeen_(fresh) {
  const put = {};
  fresh.forEach(function (f) { put[f.key] = '1'; });
  try { CacheService.getScriptCache().putAll(put, KB_SEARCH_SIGNAL_DEDUPE_SECS); } catch (e) {}
}

/** PURE (Node-pinned): the window's rows → per-term counts. `rows` are sheet
 *  rows with the timestamp already as 'yyyy-MM-dd HH:mm:ss' (cutoff in the same
 *  form, so the compare is chronological). A row whose event or source is not
 *  one of ours is ignored rather than counted. Returns { terms: [{term, source,
 *  searches, zero}] — only terms with searches >= min, those that found nothing
 *  most often first — , below: terms under min, total: searches in the window }. */
function kbSearchSignalReport_(rows, cutoff, min) {
  const by = {};
  let total = 0;
  (rows || []).forEach(function (r) {
    const ts = String(r[KBSS.TS] || '');
    if (!ts || ts < cutoff) return;
    const ev = String(r[KBSS.EVENT] || ''), src = String(r[KBSS.SOURCE] || '');
    if (KB_SEARCH_SIGNAL_EVENTS.indexOf(ev) < 0 || KB_SEARCH_SIGNAL_SOURCES.indexOf(src) < 0) return;
    const term = String(r[KBSS.TERM] || '').trim();
    const norm = kbSignalNorm_(term);
    if (!norm) return;
    if (!by[norm]) by[norm] = { term: term, source: src, searches: 0, zero: 0 };
    if (ev === 'search') { by[norm].searches++; total++; } else by[norm].zero++;
  });
  const all = Object.keys(by).map(function (k) { return by[k]; });
  const terms = all.filter(function (t) { return t.searches >= min; });
  terms.sort(function (a, b) { return (b.zero - a.zero) || (b.searches - a.searches) || (a.term < b.term ? -1 : 1); });
  return { terms: terms, below: all.length - terms.length, total: total };
}

/** The window's rows, read back from the tab's tail. `truncated` when the scan
 *  cap cut the window (g152: an absence past the cap is not evidence). */
function kbSearchSignalRows_() {
  const cutoff = fmtDate_(new Date(Date.now() - KB_SEARCH_SIGNAL_DAYS * 86400000)) + ' 00:00:00';
  const ss = getKbSS_();
  // HB1.4: the handbook app's searches are in their own tab (another project
  // cannot share this one's lock); both are one signal.
  const out = { rows: [], cutoff: cutoff, truncated: false, missing: true };
  [KB_SEARCH_SIGNAL_TAB, KB_SEARCH_SIGNAL_HB_TAB].forEach(function (name) {
    const sheet = ss.getSheetByName(name);
    if (!sheet) return;
    out.missing = false;
    const last = sheet.getLastRow();
    if (last < 2) return;
    const start = Math.max(2, last - KB_SEARCH_SIGNAL_SCAN_MAX + 1);
    const rows = sheet.getRange(start, 1, last - start + 1, KB_SEARCH_SIGNAL_HEADERS.length).getValues()
      .map(function (r) { const c = r.slice(); c[KBSS.TS] = normalizeAuditTs_(r[KBSS.TS]); return c; });
    if (start > 2 && !!rows.length && String(rows[0][KBSS.TS]) >= cutoff) out.truncated = true;
    Array.prototype.push.apply(out.rows, rows);
  });
  return out;
}

/** Admin-only: what reps searched for in the window, by vocabulary term. */
function kbGetSearchSignal() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    const read = kbSearchSignalRows_();
    const rep = kbSearchSignalReport_(read.rows, read.cutoff, KB_SEARCH_SIGNAL_MIN);
    const voc = kbSignalVocabulary_();
    return { terms: rep.terms.slice(0, KB_SEARCH_SIGNAL_SHOW), more: Math.max(0, rep.terms.length - KB_SEARCH_SIGNAL_SHOW),
             below: rep.below, total: rep.total, days: KB_SEARCH_SIGNAL_DAYS, min: KB_SEARCH_SIGNAL_MIN,
             truncated: read.truncated, missing: read.missing,
             vocab: { counts: voc.counts, size: voc.entries.length, failed: voc.failed } };
  } catch (err) { return { error: err.message }; }
}

/** PURE (Node-pinned): a content request's hint — the vocabulary terms in its
 *  TOPIC (the words the rep chose to send; F9 dropped the raw query) that people
 *  searched for at least `min` times, most searched first. */
function kbSearchSignalHint_(topic, vocab, report, min, max) {
  const counts = {};
  (report && report.terms || []).forEach(function (t) { counts[kbSignalNorm_(t.term)] = t; });
  return kbSignalTermsOf_(topic, vocab, KB_SEARCH_SIGNAL_TERMS_MAX)
    .map(function (t) { const c = counts[t.norm]; return c && c.searches >= min ? { term: c.term, searches: c.searches, zero: c.zero } : null; })
    .filter(Boolean)
    .sort(function (a, b) { return b.searches - a.searches; })
    .slice(0, max);
}
// ── Manager-gated writes (locked + audited) ──────────────────────────────
function kbSaveItem(payload) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { success: false, error: 'Admin access required.' };
    payload = payload || {};
    // Batch M2 — manual sections are read-only here; the manual source owns them.
    if (KB_MANUAL_ID_RE.test(String(payload.id || '').trim())) return { success: false, error: KB_MANUAL_READONLY_MSG };
    const department = String(payload.department || '').trim() || 'General';
    const title = String(payload.title || '').trim();
    const type = (payload.type === 'embed') ? 'embed' : 'article';
    if (!title) return { success: false, error: 'Title is required.' };
    let bodyMd = '', driveKind = '', driveFileId = '';
    let imagesExported = 0, imageWarnings = [];
    if (type === 'embed') {
      const parsed = kbParseDriveUrl_(payload.driveUrl);
      if (!parsed) return { success: false, error: 'Could not read that Drive link — paste a Google Doc, Sheet, or file share URL.' };
      driveKind = parsed.kind; driveFileId = parsed.fileId;
    } else {
      bodyMd = String(payload.body || '');
      // Phase 2b — resolve converter image tokens (kbdoc:<fileId>:<n>) to
      // KbImages keys (DRV-3, cycle 23 Batch 12 — no longer Drive files)
      // BEFORE acquiring the lock: the Doc re-walk can take seconds and must
      // not stall the global ScriptLock; the store takes it only for its one
      // append. `imagesExported` now counts images newly STORED. Length-check
      // the RESOLVED body — that's what the cell stores.
      if (bodyMd.indexOf('](kbdoc:') >= 0) {
        const resolved = kbResolveDocImages_(bodyMd);
        bodyMd = resolved.bodyMd;
        imagesExported = resolved.exported;
        imageWarnings = resolved.warnings;
      }
      if (bodyMd.length > KB_BODY_MAX) return { success: false, error: 'Article is too long (max ~49,000 chars). Split it into multiple articles.' };
    }
    // The editor sends no sortOrder, and this used to write 0 over every
    // edited row's order (Batch M1). An absent sortOrder now KEEPS the row's.
    const sentOrder = (payload.sortOrder === undefined || payload.sortOrder === null || payload.sortOrder === '')
      ? null : (Number(payload.sortOrder) || 0);
    // #4 — draft→publish. An explicit payload.status wins; on a plain re-save
    // (status absent) the existing row's status is PRESERVED (so editing a draft
    // doesn't silently publish it, and vice-versa). New items default published.
    const requestedStatus = payload.status
      ? (payload.status === KB_STATUS_DRAFT ? KB_STATUS_DRAFT : KB_STATUS_PUBLISHED)
      : null;
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const sheet = getOrCreateKbSheet_();
      const id = String(payload.id || '').trim() || Utilities.getUuid();
      const now = fmtDate_(new Date()) + ' ' + fmtTime_(new Date());
      const last = sheet.getLastRow();
      let found = -1, prior = null;
      if (last >= 2 && payload.id) {
        const ids = sheet.getRange(2, 1, last - 1, 1).getValues();
        for (let i = 0; i < ids.length; i++) { if (String(ids[i][0]) === id) { found = i + 2; break; } }
        if (found > 0) prior = sheet.getRange(found, 1, 1, KB_HEADERS.length).getValues()[0];
      }
      const status = requestedStatus || (prior ? kbRowStatus_(prior[KB.STATUS]) : KB_STATUS_PUBLISHED);
      const sortOrder = sentOrder !== null ? sentOrder : (prior ? (Number(prior[KB.SORT_ORDER]) || 0) : 0);
      // #4 — saving an item (new or edited) counts as reviewing it: stamp
      // ReviewedAt/ReviewedBy alongside UpdatedAt/UpdatedBy so a fresh edit
      // clears the staleness clock. A no-edit "still accurate" confirmation
      // goes through kbMarkReviewed instead.
      const rowVals = [id, department, title, type, bodyMd, driveKind, driveFileId, sortOrder, now, emp.email, now, emp.email, status];
      if (found > 0) {
        // #4 — snapshot the PRIOR content to the revision log before overwriting.
        kbAppendRevision_(prior, emp.email, 'edit');
        sheet.getRange(found, 1, 1, KB_HEADERS.length).setValues(sheetSafeRows_([rowVals]));
      } else {
        sheet.appendRow(sheetSafeRow_(rowVals));
      }
      invalidateKbCache_();
      writeAuditLog_(emp, 'KbItemSave', '', '', false, 0,
        'id=' + id + '; dept=' + department + '; type=' + type + '; status=' + status +
        (imagesExported ? '; imagesExported=' + imagesExported : '') +
        (imageWarnings.length ? '; imageWarnings=' + imageWarnings.length + ': ' +
          String(imageWarnings[0]).substring(0, 160) : ''), emp.email);
      return { success: true, id: id, status: status, imagesExported: imagesExported, imageWarnings: imageWarnings };
    } finally { lock.releaseLock(); }
  } catch (err) { return { success: false, error: err.message }; }
}
function kbDeleteItem(id) {
  const emp = getEmployeeInfo_();
  if (!emp || !emp.isAdmin) return { success: false, error: 'Admin access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    id = String(id || '').trim();
    if (KB_MANUAL_ID_RE.test(id)) return { success: false, error: KB_MANUAL_READONLY_MSG };
    const sheet = getOrCreateKbSheet_();
    const last = sheet.getLastRow();
    if (last >= 2) {
      const ids = sheet.getRange(2, 1, last - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) {
        if (String(ids[i][0]) === id) {
          // Cycle-9 L-20: snapshot the FINAL content to KbRevisions before the
          // row disappears — delete was the one content-destroying action with
          // no revision trail (a mistaken admin delete permanently lost the
          // article; kbRevertItem needs a live row, so even earlier snapshots
          // were unreachable). Best-effort (kbAppendRevision_ self-swallows) —
          // a revision-log failure never blocks the delete. Restoring is a
          // manual copy from KbRevisions today; an undelete endpoint is a
          // follow-on.
          const prior = sheet.getRange(i + 2, 1, 1, KB_HEADERS.length).getValues()[0];
          kbAppendRevision_(prior, emp.email, 'delete');
          sheet.deleteRow(i + 2);
          break;
        }
      }
    }
    invalidateKbCache_();
    writeAuditLog_(emp, 'KbItemDelete', '', '', false, 0, 'id=' + id, emp.email);
    return { success: true };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}

// ── #4 — article revision history + draft→publish ──────────────────────────
function getOrCreateKbRevisionsSheet_() {
  const ss = getKbSS_();
  let sheet = ss.getSheetByName(KB_REVISIONS_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(KB_REVISIONS_TAB);
    sheet.appendRow(sheetSafeRow_(KB_REVISIONS_HEADERS));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, KB_REVISIONS_HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}
/** #4 — append a snapshot of a PRIOR KB row's content to KbRevisions before it's
 *  overwritten. `prior` is a full KB row (KB_HEADERS-wide). Best-effort — a
 *  revision-log failure must NEVER fail the save/revert that triggered it. */
function kbAppendRevision_(prior, replacedBy, action) {
  try {
    if (!prior) return;
    const sheet = getOrCreateKbRevisionsSheet_();
    const ssTz = sheet.getParent().getSpreadsheetTimeZone();
    sheet.appendRow(sheetSafeRow_([
      fmtDate_(new Date()) + ' ' + fmtTime_(new Date()),
      Utilities.getUuid(),
      String(prior[KB.ID] || ''),
      String(prior[KB.TITLE] || ''),
      String(prior[KB.TYPE] || 'article'),
      String(prior[KB.BODY_MD] || ''),
      String(prior[KB.DRIVE_KIND] || ''),
      String(prior[KB.DRIVE_FILE_ID] || ''),
      kbCellTs_(prior[KB.UPDATED_AT], ssTz),   // coerced-Date safe
      String(prior[KB.UPDATED_BY] || ''),
      replacedBy,
      action,
    ]));
  } catch (e) { /* best-effort */ }
}
/** #4 — admin-gated, read-only. The revision history for one item, newest-first,
 *  bounded. PHI-free by policy (KB content). Each entry carries a preview + the
 *  prior author/timestamp; `revId` is the key kbRevertItem restores. */
function kbGetRevisions(id) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    id = String(id || '').trim();
    if (!id) return { error: 'Missing item id.' };
    const ss = getKbSS_();
    const sheet = ss.getSheetByName(KB_REVISIONS_TAB);
    if (!sheet || sheet.getLastRow() < 2) return { items: [] };
    const ssTz = ss.getSpreadsheetTimeZone();
    const lastRow = sheet.getLastRow();
    const startRow = Math.max(2, lastRow - KB_REVISIONS_MAX_SCAN + 1);
    const rows = sheet.getRange(startRow, 1, lastRow - startRow + 1, KB_REVISIONS_HEADERS.length).getValues();
    const items = [];
    for (let i = rows.length - 1; i >= 0; i--) {   // newest snapshot first
      if (String(rows[i][KBREV.ITEM_ID] || '').trim() !== id) continue;
      const type = String(rows[i][KBREV.TYPE] || 'article');
      const body = String(rows[i][KBREV.BODY_MD] || '');
      items.push({
        revId: String(rows[i][KBREV.REV_ID] || ''),
        capturedAt: kbCellTs_(rows[i][KBREV.CAPTURED_AT], ssTz),
        title: String(rows[i][KBREV.TITLE] || ''),
        type: type,
        priorUpdatedAt: kbCellTs_(rows[i][KBREV.PRIOR_UPDATED_AT], ssTz),
        priorUpdatedBy: String(rows[i][KBREV.PRIOR_UPDATED_BY] || ''),
        replacedBy: String(rows[i][KBREV.REPLACED_BY] || ''),
        action: String(rows[i][KBREV.ACTION] || 'edit'),
        preview: (type === 'embed')
          ? ('[embed] ' + String(rows[i][KBREV.DRIVE_KIND] || ''))
          : body.replace(/\s+/g, ' ').trim().substring(0, 160),
        chars: body.length,
      });
      if (items.length >= KB_REVISIONS_PER_ITEM) break;
    }
    return { items: items };
  } catch (err) { return { error: err.message }; }
}
/** #4 — admin-gated, locked, audited. Restore a prior revision's CONTENT
 *  (title/type/body/drive fields) into the live row; department, sortOrder,
 *  status, and id stay as they are now. The current content is snapshotted first
 *  (action='revert'), so a revert is itself reversible. */
function kbRevertItem(id, revId) {
  const emp = getEmployeeInfo_();
  if (!emp || !emp.isAdmin) return { success: false, error: 'Admin access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    id = String(id || '').trim(); revId = String(revId || '').trim();
    if (!id || !revId) return { success: false, error: 'Missing id.' };
    if (KB_MANUAL_ID_RE.test(id)) return { success: false, error: KB_MANUAL_READONLY_MSG };
    const ss = getKbSS_();
    const revSheet = ss.getSheetByName(KB_REVISIONS_TAB);
    if (!revSheet || revSheet.getLastRow() < 2) return { success: false, error: 'Revision not found.' };
    const revLast = revSheet.getLastRow();
    const revStart = Math.max(2, revLast - KB_REVISIONS_MAX_SCAN + 1);
    const revRows = revSheet.getRange(revStart, 1, revLast - revStart + 1, KB_REVISIONS_HEADERS.length).getValues();
    let snap = null;
    for (let i = revRows.length - 1; i >= 0; i--) {
      if (String(revRows[i][KBREV.REV_ID] || '').trim() === revId && String(revRows[i][KBREV.ITEM_ID] || '').trim() === id) { snap = revRows[i]; break; }
    }
    if (!snap) return { success: false, error: 'Revision not found.' };
    const kbSheet = getOrCreateKbSheet_();
    const last = kbSheet.getLastRow();
    let found = -1;
    if (last >= 2) {
      const ids = kbSheet.getRange(2, 1, last - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) { if (String(ids[i][0]) === id) { found = i + 2; break; } }
    }
    if (found < 0) return { success: false, error: 'Item not found.' };
    const cur = kbSheet.getRange(found, 1, 1, KB_HEADERS.length).getValues()[0];
    kbAppendRevision_(cur, emp.email, 'revert');   // current content is reversible too
    const now = fmtDate_(new Date()) + ' ' + fmtTime_(new Date());
    const restored = [
      id,
      String(cur[KB.DEPARTMENT] || 'General'),
      String(snap[KBREV.TITLE] || ''),
      String(snap[KBREV.TYPE] || 'article'),
      String(snap[KBREV.BODY_MD] || ''),
      String(snap[KBREV.DRIVE_KIND] || ''),
      String(snap[KBREV.DRIVE_FILE_ID] || ''),
      Number(cur[KB.SORT_ORDER] || 0) || 0,
      // KB2-10 (cycle 23): a revert is NOT a review. It used to stamp
      // ReviewedAt = now, so putting back OLD content cleared the article from
      // the review-due queue at the very moment it most needed a look. Updated
      // is now; the review clock keeps whatever it had (a save still counts as
      // a review — that is an edit someone read; a revert restores text nobody
      // re-checked).
      now, emp.email, cur[KB.REVIEWED_AT], cur[KB.REVIEWED_BY],
      kbRowStatus_(cur[KB.STATUS]),
    ];
    kbSheet.getRange(found, 1, 1, KB_HEADERS.length).setValues(sheetSafeRows_([restored]));
    invalidateKbCache_();
    writeAuditLog_(emp, 'KbItemRevert', '', '', false, 0, 'id=' + id + '; revId=' + revId, emp.email);
    return { success: true, id: id };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}
/** #4 — admin-gated, locked, audited. Flip a draft to published (the "Release"
 *  action, mirroring EmpDocs releaseDoc). No content change. */
function kbPublishItem(id) {
  const emp = getEmployeeInfo_();
  if (!emp || !emp.isAdmin) return { success: false, error: 'Admin access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    id = String(id || '').trim();
    if (!id) return { success: false, error: 'Missing item id.' };
    const sheet = getOrCreateKbSheet_();
    const last = sheet.getLastRow();
    let found = -1;
    if (last >= 2) {
      const ids = sheet.getRange(2, 1, last - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) { if (String(ids[i][0]) === id) { found = i + 2; break; } }
    }
    if (found < 0) return { success: false, error: 'Item not found.' };
    sheet.getRange(found, KB.STATUS + 1, 1, 1).setValue(sheetSafe_(KB_STATUS_PUBLISHED));
    invalidateKbCache_();
    writeAuditLog_(emp, 'KbItemPublish', '', '', false, 0, 'id=' + id, emp.email);
    return { success: true, id: id };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}

// ── Batch M1 — the CSR Procedures Manual import ────────────────────────────
// The manual lives in `manual/` and its build writes articles.json
// (manual/export_reference.py). An admin uploads that file to Drive and points
// kbImportManual at it. Nothing about the import is clever, on purpose:
//   - every article arrives as a DRAFT (admins see it; reps do not);
//   - an article is keyed by its stable `man-…` id, so a re-import UPDATES it;
//   - the ManualImport ledger holds, per id, the export's SourceHash and a hash
//     of the department/title/body the import WROTE (BodyHash). Unchanged
//     source → nothing written. A row that no longer hashes to its BodyHash was
//     edited in the app → skipped and REPORTED, never overwritten;
//   - a manual id with no ledger entry (typed in by hand) and a ledger entry
//     whose row is gone (deleted in the app) are skipped and reported too;
//   - a refused file (any article invalid) writes NOTHING.
// Reference content is PHI-free by policy, and the manual carries none.

/** Pure (Node-pinned) — natural order for department names, so "Part 2" sorts
 *  before "Part 10" (and the zero-padded "Part 02" still sorts where it
 *  should). Case-insensitive; digit runs compare by value. MIRRORED in
 *  kb/script_kb.html (`kbNaturalCompare_`) — the tree is re-sorted client-side,
 *  and the harness drives both over one grid. */
function kbNaturalCompare_(a, b) {
  const re = /(\d+)|(\D+)/g;
  const x = String(a == null ? '' : a).toLowerCase().match(re) || [];
  const y = String(b == null ? '' : b).toLowerCase().match(re) || [];
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const p = x[i], q = y[i];
    const pn = /^\d/.test(p), qn = /^\d/.test(q);
    if (pn && qn) { const d = parseInt(p, 10) - parseInt(q, 10); if (d) return d < 0 ? -1 : 1; continue; }
    if (p !== q) return p < q ? -1 : 1;
  }
  if (x.length !== y.length) return x.length < y.length ? -1 : 1;
  return 0;
}

/** Pure (Node-pinned) — the order departments are listed in: the manual's
 *  parts ("Part 00 — …" … "Part 10 — …"), then its appendices ("Appendix A —
 *  …"), then every other department, natural order within each (operator
 *  2026-09-29: the appendices belong after Part 10, where the printed manual
 *  puts them — plain natural order put "Appendix" before "Part"). The two
 *  shapes are exactly what manual/export_reference.py's department() writes,
 *  so an ordinary department named "Appendix …" is not pulled forward. A RANK,
 *  not a pairwise exception, so the order stays transitive. MIRRORED in
 *  kb/script_kb.html; the harness drives both over one grid. */
function kbDeptRank_(d) {
  const s = String(d == null ? '' : d);
  if (/^(?:Chapter|Part) \d+ \u2014 /.test(s)) return 0;
  if (/^Appendix [A-Z] \u2014 /.test(s)) return 1;
  return 2;
}
function kbDeptCompare_(a, b) {
  return (kbDeptRank_(a) - kbDeptRank_(b)) || kbNaturalCompare_(a, b);
}

/** Hex SHA-256 of a string (UTF-8). */
function kbSha256Hex_(s) {
  const buf = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s == null ? '' : s), Utilities.Charset.UTF_8);
  let out = '';
  for (let i = 0; i < buf.length; i++) {
    const b = buf[i] < 0 ? buf[i] + 256 : buf[i];
    out += (b < 16 ? '0' : '') + b.toString(16);
  }
  return out;
}

/** Pure (Node-pinned) — the text an in-app edit changes, NORMALIZED so a value
 *  that round-tripped through a cell hashes the same as the one written: the
 *  apostrophe sheetSafe_ puts before a leading =/+/-/@ (kept literally by a
 *  plain-text cell), CRLF, and trailing whitespace are not edits. */
function kbManualHashBasis_(department, title, body) {
  const norm = function (v) {
    return String(v == null ? '' : v).replace(/^'(?=[=+\-@])/, '').replace(/\r\n?/g, '\n').replace(/\s+$/, '');
  };
  return JSON.stringify([norm(department).trim(), norm(title).trim(), norm(body)]);
}

/** Pure (Node-pinned) — validate a parsed articles.json. Returns
 *  { items, errors }; ANY error refuses the whole file (nothing is written).
 *  Each item is normalized to { id, department, title, body, sortOrder,
 *  sourceHash }. */
function kbManualValidate_(data) {
  const errors = [];
  if (!Array.isArray(data)) return { items: [], errors: ['The file is not a list of articles — is this articles.json from the manual build?'] };
  if (!data.length) return { items: [], errors: ['The file holds no articles.'] };
  if (data.length > KB_MANUAL_MAX_ARTICLES) return { items: [], errors: ['The file holds ' + data.length + ' articles — more than ' + KB_MANUAL_MAX_ARTICLES + '; is this the handbook?'] };
  const seen = {};
  const items = [];
  data.forEach(function (a, i) {
    const where = 'Article ' + (i + 1);
    if (!a || typeof a !== 'object') { errors.push(where + ' is not an object.'); return; }
    const id = String(a.Id || '').trim();
    if (!KB_MANUAL_ID_RE.test(id)) { errors.push(where + ': id "' + id.substring(0, 40) + '" is not a manual id (man-…).'); return; }
    if (seen[id]) { errors.push(id + ' appears twice.'); return; }
    seen[id] = 1;
    const department = String(a.Department || '').trim();
    const title = String(a.Title || '').trim();
    const body = (typeof a.BodyMd === 'string') ? a.BodyMd : null;
    if (!department) errors.push(id + ': no department.');
    if (!title) errors.push(id + ': no title.');
    if (department.length > 120 || title.length > 200) errors.push(id + ': department or title is too long.');
    if (String(a.Type || 'article') !== 'article') errors.push(id + ': type "' + String(a.Type).substring(0, 20) + '" — the handbook imports articles only.');
    if (body == null) errors.push(id + ': no body.');
    else if (body.length > KB_BODY_MAX) errors.push(id + ': body is ' + body.length + ' characters (the limit is ' + KB_BODY_MAX + ').');
    const sortOrder = Number(a.SortOrder);
    if (!isFinite(sortOrder)) errors.push(id + ': SortOrder is not a number.');
    const sourceHash = String(a.SourceHash || '').trim();
    if (!/^[0-9a-f]{64}$/.test(sourceHash)) errors.push(id + ': SourceHash is missing or malformed.');
    items.push({ id: id, department: department, title: title, body: body || '', sortOrder: isFinite(sortOrder) ? sortOrder : 0, sourceHash: sourceHash });
  });
  return { items: items, errors: errors };
}

/** Pure (Node-pinned) — decide what an import does, per article.
 *  `rows`   : { id → { department, title, body, status } } — the live KB rows
 *  `ledger` : { id → { sourceHash, bodyHash } }
 *  `hashFn` : (department, title, body) → hash (kbManualHashBasis_ ∘ SHA-256)
 *  Returns { create[], update[], unchanged[], skipped[{id,title,reason}] }.
 *  Reasons: 'edited' (the row no longer hashes to what the import wrote),
 *  'deleted' (the ledger knows it, the KB does not), 'foreign' (a man- id the
 *  import never wrote). */
function kbManualPlan_(items, rows, ledger, hashFn) {
  const plan = { create: [], update: [], unchanged: [], skipped: [], repair: [] };
  items.forEach(function (it) {
    const row = rows[it.id], led = ledger[it.id];
    if (!row) {
      if (led) plan.skipped.push({ id: it.id, title: it.title, reason: 'deleted' });
      else plan.create.push(it);
      return;
    }
    // KB2-8 (cycle 23): the import writes the KB rows BEFORE its ledger, so an
    // import stopped partway (the 6-minute limit, a lost connection) left rows
    // with no ledger entry ("foreign") or a stale one ("edited"), and every
    // later Check refused them. A row that already holds EXACTLY this file's
    // text is the import's own work: it is a REPAIR — only the ledger is
    // written — never a refusal.
    const rowHash = hashFn(row.department, row.title, row.body);
    if ((!led || rowHash !== led.bodyHash) && rowHash === hashFn(it.department, it.title, it.body)) {
      plan.repair.push(it);
      return;
    }
    if (!led) { plan.skipped.push({ id: it.id, title: it.title, reason: 'foreign' }); return; }
    if (rowHash !== led.bodyHash) {
      plan.skipped.push({ id: it.id, title: row.title || it.title, reason: 'edited' });
      return;
    }
    if (led.sourceHash === it.sourceHash) plan.unchanged.push(it);
    else plan.update.push(it);
  });
  return plan;
}

/** Pure (Node-pinned) — review-date stagger for n articles over a dueDays
 *  window: day offsets 0 … dueDays-1, spread evenly in the given order, so the
 *  review queue fills a little every day instead of all at once. */
function kbReviewStaggerOffsets_(n, dueDays) {
  const out = [];
  const span = Math.max(1, Math.floor(Number(dueDays) || 1));
  for (let i = 0; i < n; i++) out.push(n <= 1 ? 0 : Math.floor(i * span / n));
  return out;
}


/** Pure (Node-pinned) — the uploaded file as {articles, meta} or {error}. The
 *  bundle is manual.json (Batch M2); a bare article list (M1's articles.json)
 *  is still accepted, with no meta. */
function kbManualBundle_(data) {
  if (Array.isArray(data)) return { articles: data, meta: null };
  if (!data || typeof data !== 'object') return { error: 'The file is not the manual export — upload manual.json from the manual build.' };
  if (data.format !== KB_MANUAL_FORMAT) return { error: 'The file\'s format is "' + String(data.format || 'none').substring(0, 40) + '"; this app reads ' + KB_MANUAL_FORMAT + ' — rebuild with the current manual/export_reference.py.' };
  if (!Array.isArray(data.articles)) return { error: 'The file holds no article list.' };
  return { articles: data.articles, meta: { version: data.version, built: data.built, router: data.router, changelog: data.changelog, synonyms: data.synonyms },
    images: data.images === undefined ? null : data.images,     // Batch M3 — an M2 file carries none
    quizzes: data.quizzes === undefined ? null : data.quizzes,   // HB3.1 — an older file carries none
    forms: data.forms === undefined ? null : data.forms };       // HB4.1 — an older file carries none
}

// ── Batch M3 — the manual's images ──────────────────────────────────────────
/** Pure (Node-pinned) — the bundle's images, validated, each with the SHA-256
 *  of its base64 (hashFn). `images` null (an M2 file) → items null: nothing to
 *  import. Any bad image, and any manimg: or peek: key an article cites that
 *  the file does not carry, refuses the WHOLE file like any other bad entry. */
function kbManualImagesValidate_(images, articles, hashFn) {
  if (images == null) return { items: null, errors: [] };
  if (typeof images !== 'object' || Array.isArray(images)) return { items: null, errors: ['The file\'s images are not a key → image map.'] };
  const errors = [], items = [], have = {};
  const keys = Object.keys(images).sort();
  if (keys.length > KB_MANUAL_IMAGES_MAX) errors.push('The file carries ' + keys.length + ' images; the handbook has far fewer than ' + KB_MANUAL_IMAGES_MAX + '.');
  keys.slice(0, KB_MANUAL_IMAGES_MAX).forEach(function (k) {
    const where = 'Image "' + String(k).substring(0, 60) + '"';
    const im = images[k];
    if (!KB_MANUAL_IMAGE_KEY_RE.test(k)) { errors.push(where + ': not a manual image key.'); return; }
    if (!im || typeof im !== 'object') { errors.push(where + ': not an image entry.'); return; }
    const prefix = k.split('-')[0];
    const kind = prefix === 'fig' ? 'figure' : prefix;
    if (im.kind !== kind) { errors.push(where + ': its kind does not match its key.'); return; }
    const p = kbParseImageDataUrl_(im.dataUri);
    if (!p || KB_MANUAL_IMAGE_TYPES.indexOf(p.contentType) < 0) { errors.push(where + ': not a PNG or JPEG data URI.'); return; }
    if (Math.floor(p.base64.length * 3 / 4) > KB_MANUAL_IMAGE_MAX_BYTES) { errors.push(where + ': larger than ' + KB_MANUAL_IMAGE_MAX_BYTES + ' bytes.'); return; }
    items.push({ key: k, kind: kind, alt: typeof im.alt === 'string' ? im.alt.substring(0, 300) : '',
      contentType: p.contentType, base64: p.base64, sha: hashFn(p.base64) });
    have[k] = 1;
  });
  const told = {};
  (articles || []).forEach(function (a) {
    const re = /\]\((?:manimg|peek):([^)\s]*)\)/g;   // an image shown, or one a named button shows on hover (25post)
    let m;
    while ((m = re.exec(String((a && a.body) || ''))) !== null) {
      if (!have[m[1]] && !told[m[1]] && !(m[1] in images)) {
        told[m[1]] = 1;
        errors.push('Article ' + a.id + ' shows image "' + m[1].substring(0, 60) + '", which the file does not carry.');
      }
    }
  });
  return { items: errors.length ? null : items, errors: errors };
}

/** Pure (Node-pinned) — which images a run stores: a key the tab does not
 *  hold, or whose bytes changed (another hash). The rest are unchanged. */
function kbManualImagesPlan_(items, ledger) {
  const plan = { upload: [], unchanged: [] };
  (items || []).forEach(function (it) {
    const led = ledger[it.key];
    if (led && led.sha === it.sha) plan.unchanged.push(it); else plan.upload.push(it);
  });
  return plan;
}

/** Pure (Node-pinned) — M4-FU3: the ManualImages rows for a set of images,
 *  sorted by key, each image's base64 split into pieces of at most
 *  KB_MANUAL_IMAGE_CELL_MAX characters (a Sheets cell holds 50,000):
 *  [key, sha, type, kind, part, piece, importedAt]. The pieces rejoin to
 *  exactly the base64 that was validated. */
function kbManualImagesRows_(items, now) {
  const rows = [];
  (items || []).slice().sort(function (a, b) { return a.key < b.key ? -1 : (a.key > b.key ? 1 : 0); }).forEach(function (it) {
    const b64 = String(it.base64 || '');
    const n = Math.max(1, Math.ceil(b64.length / KB_MANUAL_IMAGE_CELL_MAX));
    for (let p = 0; p < n; p++) {
      rows.push([it.key, it.sha, it.contentType, it.kind, p, b64.substring(p * KB_MANUAL_IMAGE_CELL_MAX, (p + 1) * KB_MANUAL_IMAGE_CELL_MAX), now]);
    }
  });
  return rows;
}

function getOrCreateManualImagesSheet_() {
  const ss = getKbSS_();
  let sheet = ss.getSheetByName(KB_MANUAL_IMAGES_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(KB_MANUAL_IMAGES_TAB);
    sheet.appendRow(sheetSafeRow_(KB_MANUAL_IMAGES_HEADERS));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, KB_MANUAL_IMAGES_HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}
/** Does the tab carry the current header? A tab from the Drive-backed layout
 *  (M3's Key/Sha/FileId/…) holds no image bytes, so it reads as EMPTY and the
 *  next import rewrites it. */
function kbManualImagesHeaderOk_(sheet) {
  return kbImageTabHeaderOk_(sheet, KB_MANUAL_IMAGES_HEADERS);
}
/** DRV-3 (cycle 23 Batch 12): the header check both image tabs share. */
function kbImageTabHeaderOk_(sheet, headers) {
  if (!sheet || sheet.getLastRow() < 1) return false;
  return sheet.getRange(1, 1, 1, headers.length).getValues()[0].map(String).join('|') === headers.join('|');
}
/** The images tab as { key → { sha, type, kind, rows: [sheetRow by part] } }
 *  — read WITHOUT the Data column. A key whose parts are not exactly
 *  0..n-1 is left out (it would rejoin to the wrong bytes), so it reads as
 *  not imported and the next import rewrites it. A missing tab, or one in the
 *  old layout, is an empty ledger. */
function kbManualImagesLedger_(sheet) {
  return kbImageTabLedger_(sheet, KB_MANUAL_IMAGES_HEADERS, KB_MANUAL_IMAGE_KEY_RE);
}
/** DRV-3 (cycle 23 Batch 12): the ledger both image tabs share (the
 *  ManualImages rule, parameterised by header and key charset). */
function kbImageTabLedger_(sheet, headers, keyRe) {
  const out = {};
  if (!kbImageTabHeaderOk_(sheet, headers)) return out;
  const last = sheet.getLastRow();
  if (last < 2) return out;
  const seen = {};
  sheet.getRange(2, 1, last - 1, KBMG.PART + 1).getValues().forEach(function (r, i) {
    const key = String(r[KBMG.KEY] || '').trim();
    if (!keyRe.test(key)) return;
    const e = seen[key] || (seen[key] = { sha: String(r[KBMG.SHA] || ''), type: String(r[KBMG.TYPE] || ''), kind: String(r[KBMG.KIND] || ''), rows: [], bad: false });
    const part = Number(r[KBMG.PART]);
    if (!(part >= 0 && part === Math.floor(part)) || e.rows[part] !== undefined || String(r[KBMG.SHA] || '') !== e.sha) e.bad = true;
    else e.rows[part] = i + 2;
  });
  Object.keys(seen).forEach(function (k) {
    const e = seen[k];
    let whole = !e.bad && e.rows.length > 0;
    for (let p = 0; whole && p < e.rows.length; p++) if (e.rows[p] === undefined) whole = false;
    if (whole) out[k] = { sha: e.sha, type: e.type, kind: e.kind, rows: e.rows };
  });
  return out;
}
/** Under the caller's lock: replace the tab's rows with `rows` (the header is
 *  rewritten too, so a tab in the old layout is migrated). Returns nothing;
 *  a failure throws to the caller, which reports it beside the sections. */
function kbManualImagesWrite_(rows) {
  const sheet = getOrCreateManualImagesSheet_();
  // F40 (cycle 26): the rows first, in ONE write over the old ones, then the
  // header — a tab is never left cleared by a write that then fails.
  sheetReplaceBody_(sheet, KB_MANUAL_IMAGES_HEADERS.length, rows, []);
  sheet.getRange(1, 1, 1, KB_MANUAL_IMAGES_HEADERS.length).setValues(sheetSafeRows_([KB_MANUAL_IMAGES_HEADERS]));
}

// ── HB3.1 — the handbook's official quizzes ─────────────────────────────────
/** PURE (Node-pinned) — the bundle's quizzes, checked again with the app's
 *  own quiz engine (manual/quizzes.py checked them at export): an id shaped
 *  like q-oxygen-basics, used once; a section that is one of THIS file's
 *  articles, for the quiz and for every question; an explanation on every
 *  question; the stored JSON within one cell. `quizzes` null (an older file)
 *  → items null: the stored quizzes are left as they are. Any bad quiz refuses
 *  the WHOLE file, like any other bad entry. */
function kbManualQuizzesValidate_(quizzes, articleIds) {
  if (quizzes == null) return { items: null, errors: [] };
  if (!Array.isArray(quizzes)) return { items: null, errors: ['The file\'s quizzes are not a list.'] };
  const errors = [], items = [], seen = {}, ids = {};
  (articleIds || []).forEach(function (id) { ids[id] = 1; });
  if (quizzes.length > KB_MANUAL_QUIZZES_MAX) errors.push('The file carries ' + quizzes.length + ' quizzes; at most ' + KB_MANUAL_QUIZZES_MAX + ' are stored.');
  quizzes.slice(0, KB_MANUAL_QUIZZES_MAX).forEach(function (qz, n) {
    qz = qz && typeof qz === 'object' ? qz : {};
    const id = String(qz.id || '');
    const where = 'Quiz "' + (id || (n + 1)).toString().substring(0, KB_MANUAL_QUIZ_ID_MAX) + '"';
    if (!KB_MANUAL_QUIZ_ID_RE.test(id) || id.length > KB_MANUAL_QUIZ_ID_MAX) { errors.push(where + ': not a quiz id (q-…).'); return; }
    if (seen[id]) { errors.push(where + ': its id is used twice.'); return; }
    seen[id] = 1;
    const section = String(qz.section || '');
    if (!ids[section]) { errors.push(where + ': its section is not a section of this file.'); return; }
    const v = quizValidate_(qz, { types: QUIZ_TYPES, sectionIds: ids });
    if (!v.ok) { errors.push(where + ': ' + v.error); return; }
    const noWhy = v.quiz.questions.map(function (q, i) { return q.explain ? 0 : i + 1; }).filter(Boolean);
    if (noWhy.length) { errors.push(where + ': question ' + noWhy[0] + ' has no explanation.'); return; }
    const json = JSON.stringify(v.quiz.questions);
    if (json.length > TRAIN_QUIZ_JSON_MAX) { errors.push(where + ': its questions are too large to store.'); return; }
    items.push({ id: id, title: v.quiz.title, section: section, anchor: String(qz.anchor || ''), passPct: v.quiz.passPct, questionsJson: json });
  });
  return { items: errors.length ? null : items, errors: errors };
}
/** PURE — the tab rows for the checked quizzes, in the file's order. */
function kbManualQuizzesRows_(items) {
  return (items || []).map(function (q) { return [q.id, q.title, q.section, q.anchor, q.passPct, q.questionsJson]; });
}
/** The stored rows, as kbManualQuizzesRows_ would write them ([] before the
 *  first import). A header that was edited throws — "could not read" is not
 *  "none stored" (g128), and an import must not plan against a guess. */
function kbManualQuizzesStored_(sheet) {
  if (!sheet || sheet.getLastRow() < 1) return [];
  const width = KB_MANUAL_QUIZZES_HEADERS.length;
  const vals = sheet.getRange(1, 1, sheet.getLastRow(), width).getValues();
  if (vals[0].map(function (h) { return String(h || '').trim(); }).join('|') !== KB_MANUAL_QUIZZES_HEADERS.join('|')) {
    throw new Error('The ' + KB_MANUAL_QUIZZES_TAB + ' tab\'s header row has been edited.');
  }
  return vals.slice(1).filter(function (r) { return String(r[0] || '').trim(); })
    .map(function (r) { return [String(r[0]), String(r[1]), String(r[2]), String(r[3]), Math.round(Number(r[4])) || 0, String(r[5])]; });
}
/** The whole tab, rewritten: the header, then every quiz the file carries, as
 *  text cells (a title or an anchor never coerces — g144). The caller holds
 *  the lock and writes only when the rows changed. */
function kbManualQuizzesWrite_(rows) {
  const ss = getKbSS_();
  let sheet = ss.getSheetByName(KB_MANUAL_QUIZZES_TAB);
  if (!sheet) { sheet = ss.insertSheet(KB_MANUAL_QUIZZES_TAB); sheet.setFrozenRows(1); }
  // F40 (cycle 26): written in place by the one helper — grid grown (g145),
  // text columns formatted, ONE write over the old rows; never clear-then-write.
  sheetReplaceBody_(sheet, KB_MANUAL_QUIZZES_HEADERS.length, rows, KB_MANUAL_QUIZZES_TEXT_IDX);
  sheet.getRange(1, 1, 1, KB_MANUAL_QUIZZES_HEADERS.length).setValues(sheetSafeRows_([KB_MANUAL_QUIZZES_HEADERS]));
}

// ── HB4.1 — the handbook's form library ─────────────────────────────────────
/** PURE (Node-pinned) — the bundle's forms, checked again (manual/forms.py
 *  checked them at export): a key shaped like form-eaa, used once; a title;
 *  1–KB_MANUAL_FORM_SECTIONS_MAX sections, each one of THIS file's articles;
 *  the PDF as a data URI whose bytes begin %PDF-, within the size cap; each
 *  with the SHA-256 of its base64 (hashFn). `forms` null (an older file) →
 *  items null: the stored forms are left as they are. Any bad form refuses the
 *  WHOLE file, like any other bad entry. */
function kbManualFormsValidate_(forms, articleIds, hashFn) {
  if (forms == null) return { items: null, errors: [] };
  if (!Array.isArray(forms)) return { items: null, errors: ['The file\'s forms are not a list.'] };
  const errors = [], items = [], seen = {}, ids = {};
  (articleIds || []).forEach(function (id) { ids[id] = 1; });
  if (forms.length > KB_MANUAL_FORMS_MAX) errors.push('The file carries ' + forms.length + ' forms; at most ' + KB_MANUAL_FORMS_MAX + ' are stored.');
  forms.slice(0, KB_MANUAL_FORMS_MAX).forEach(function (f, n) {
    f = f && typeof f === 'object' ? f : {};
    const key = String(f.key || '');
    const where = 'Form "' + (key || String(n + 1)).substring(0, KB_MANUAL_FORM_KEY_MAX) + '"';
    if (!KB_MANUAL_FORM_KEY_RE.test(key) || key.length > KB_MANUAL_FORM_KEY_MAX) { errors.push(where + ': not a form key (form-…).'); return; }
    if (seen[key]) { errors.push(where + ': its key is used twice.'); return; }
    seen[key] = 1;
    const title = typeof f.title === 'string' ? f.title.trim() : '';
    if (!title || title.length > KB_MANUAL_FORM_TITLE_MAX) { errors.push(where + ': it needs a title of at most ' + KB_MANUAL_FORM_TITLE_MAX + ' characters.'); return; }
    const summary = typeof f.summary === 'string' ? f.summary.trim() : '';
    if (summary.length > KB_MANUAL_FORM_SUMMARY_MAX) { errors.push(where + ': its summary is longer than ' + KB_MANUAL_FORM_SUMMARY_MAX + ' characters.'); return; }
    const secs = Array.isArray(f.sections) ? f.sections : [];
    if (!secs.length || secs.length > KB_MANUAL_FORM_SECTIONS_MAX) { errors.push(where + ': it needs 1–' + KB_MANUAL_FORM_SECTIONS_MAX + ' sections.'); return; }
    const sections = [];
    for (let i = 0; i < secs.length; i++) {
      const sc = secs[i] && typeof secs[i] === 'object' ? secs[i] : {};
      const id = String(sc.id || ''), anchor = String(sc.anchor || ''), num = String(sc.num || '');
      if (!ids[id] || anchor.length > 40 || num.length > 40) { errors.push(where + ': a section is not a section of this file.'); return; }
      sections.push({ id: id, anchor: anchor, num: num });
    }
    const m = /^data:application\/pdf;base64,([A-Za-z0-9+\/]+={0,2})$/.exec(String(f.dataUri || ''));
    if (!m || m[1].indexOf('JVBERi0') !== 0) { errors.push(where + ': its file is not a PDF.'); return; }
    if (Math.floor(m[1].length * 3 / 4) > KB_MANUAL_FORM_MAX_BYTES) { errors.push(where + ': its PDF is larger than ' + KB_MANUAL_FORM_MAX_BYTES + ' bytes.'); return; }
    items.push({ key: key, title: title, summary: summary, sections: sections, contentType: 'application/pdf', base64: m[1], sha: hashFn(m[1]) });
  });
  return { items: errors.length ? null : items, errors: errors };
}
/** PURE (Node-pinned) — the ManualFiles rows for the checked forms, in key
 *  order: the ManualImages row shape (each PDF's base64 in pieces of at most
 *  KB_MANUAL_IMAGE_CELL_MAX characters, by part), then the title, summary and
 *  sections JSON on every row. The pieces rejoin to exactly the base64 that
 *  was checked. */
function kbManualFormsRows_(items, now) {
  const rows = [];
  (items || []).slice().sort(function (a, b) { return a.key < b.key ? -1 : (a.key > b.key ? 1 : 0); }).forEach(function (it) {
    const b64 = String(it.base64 || '');
    const n = Math.max(1, Math.ceil(b64.length / KB_MANUAL_IMAGE_CELL_MAX));
    const secs = JSON.stringify(it.sections || []);
    for (let p = 0; p < n; p++) {
      rows.push([it.key, it.sha, it.contentType, 'form', p, b64.substring(p * KB_MANUAL_IMAGE_CELL_MAX, (p + 1) * KB_MANUAL_IMAGE_CELL_MAX), now, it.title, it.summary, secs]);
    }
  });
  return rows;
}
/** The stored forms, without their bytes: [{key, sha, title, summary,
 *  sections}] in key order, from part 0 of each form whose parts are whole
 *  (kbImageTabLedger_'s rule). A missing tab is none stored ([]); a header
 *  that was edited throws — "could not read" is not "none stored" (g128). */
function kbManualFormsCatalog_(sheet) {
  if (!sheet || sheet.getLastRow() < 1) return [];
  if (!kbImageTabHeaderOk_(sheet, KB_MANUAL_FILES_HEADERS)) throw new Error('The ' + KB_MANUAL_FILES_TAB + ' tab\'s header row has been edited.');
  const ledger = kbImageTabLedger_(sheet, KB_MANUAL_FILES_HEADERS, KB_MANUAL_FORM_KEY_RE);
  const keys = Object.keys(ledger).sort();
  if (!keys.length) return [];
  const last = sheet.getLastRow();
  const meta = sheet.getRange(2, KBMF.TITLE + 1, last - 1, 3).getValues();
  return keys.map(function (k) {
    const r = meta[ledger[k].rows[0] - 2];
    let sections = [];
    try { sections = JSON.parse(String(r[2] || '[]')); } catch (e) { sections = []; }
    return { key: k, sha: ledger[k].sha, title: String(r[0] || ''), summary: String(r[1] || ''),
      sections: Array.isArray(sections) ? sections : [] };
  });
}
/** PURE — the catalog a set of checked forms would store, for comparing with
 *  kbManualFormsCatalog_ (an import writes only when the two differ). */
function kbManualFormsCatalogOf_(items) {
  return (items || []).slice().sort(function (a, b) { return a.key < b.key ? -1 : (a.key > b.key ? 1 : 0); })
    .map(function (it) { return { key: it.key, sha: it.sha, title: it.title, summary: it.summary, sections: it.sections }; });
}
/** Under the caller's lock: the whole tab rewritten — the header, then every
 *  form the file carries, the text columns formatted first (g144), the grid
 *  grown first (g145). */
function kbManualFormsWrite_(rows) {
  const ss = getKbSS_();
  let sheet = ss.getSheetByName(KB_MANUAL_FILES_TAB);
  if (!sheet) { sheet = ss.insertSheet(KB_MANUAL_FILES_TAB); sheet.setFrozenRows(1); }
  sheetReplaceBody_(sheet, KB_MANUAL_FILES_HEADERS.length, rows, KB_MANUAL_FILES_TEXT_IDX);   // F40: in place, one write
  sheet.getRange(1, 1, 1, KB_MANUAL_FILES_HEADERS.length).setValues(sheetSafeRows_([KB_MANUAL_FILES_HEADERS]));
}
/** One form's PDF as a data URL, through the images' reader: "not stored"
 *  (missing) and "could not read" (failed) apart (g128), the bytes re-checked
 *  as a PDF within the cap, an edited header "could not read". Read-only —
 *  the handbook app serves it; Team Tools has no reader of its own. */
function kbManualFormServe_(key) {
  return kbImageTabServe_(getKbSS_().getSheetByName(KB_MANUAL_FILES_TAB), [key], {
    headers: KB_MANUAL_FILES_HEADERS, keyRe: KB_MANUAL_FORM_KEY_RE, batch: 1, types: KB_MANUAL_FORM_TYPES,
    maxBytes: KB_MANUAL_FORM_MAX_BYTES, cachePrefix: KB_MANUAL_FORM_CACHE_PREFIX, headerChangedFails: true });
}

/** Employee — the manual's images as data URLs, by key, in one call: a part
 *  page asks once for every image it shows. M4-FU3: the bytes come from the
 *  ManualImages tab only (no Drive — this domain disables it), rejoined from
 *  their pieces, and re-checked as PNG/JPEG base64 before they leave.
 *  "Not imported" (missing) and "could not read" (failed) are different
 *  answers and come back separately (g128). Served from ScriptCache by content
 *  hash when it fits — a hash names the bytes, not the code, so every
 *  deployment may share the entry (g157). No lock: read-only. */
function getManualImages(keys) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    return kbImageTabServe_(getKbSS_().getSheetByName(KB_MANUAL_IMAGES_TAB), keys, {
      headers: KB_MANUAL_IMAGES_HEADERS, keyRe: KB_MANUAL_IMAGE_KEY_RE, batch: KB_MANUAL_IMAGES_BATCH,
      types: KB_MANUAL_IMAGE_TYPES, maxBytes: KB_MANUAL_IMAGE_MAX_BYTES, cachePrefix: KB_MANUAL_IMAGE_CACHE_PREFIX });
  } catch (err) { return { error: err.message }; }
}
/** PURE (Node-pinned) — FO-28-84: one or more base64 characters, then at most
 *  two "=". Walked, never one pattern over the whole text: past 4,194,304
 *  characters (a 3 MB file) that can overflow the stack (Cycle 28 F64), and an
 *  employee document's PDF may be 4 MB. */
function kbIsB64_(s) {
  let n = s.length;
  for (let p = 0; p < 2 && n > 0 && s.charCodeAt(n - 1) === 61; p++) n--;
  for (let i = 0; i < n; i++) {
    const c = s.charCodeAt(i);
    if (!((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 47 && c <= 57) || c === 43)) return false;
  }
  return n > 0;
}
/** DRV-3 (cycle 23 Batch 12): the reader both image tabs share — the M4-FU3
 *  rule, parameterised. Valid keys only (spec.keyRe), at most spec.batch of
 *  them; "not stored" (missing) and "could not read" (failed) apart (g128);
 *  ONE read of the Data column for the rows the batch needs; every image
 *  re-checked against spec.types, base64 and spec.maxBytes before it leaves;
 *  cached by content hash when it fits one cache value. */
function kbImageTabServe_(sheet, keys, spec) {
  const want = [];
  (Array.isArray(keys) ? keys : []).slice(0, spec.batch).forEach(function (k) {
    k = String(k == null ? '' : k);
    if (spec.keyRe.test(k) && want.indexOf(k) < 0) want.push(k);
  });
  const res = { success: true, images: {}, missing: [], failed: [] };
  if (!want.length) return res;
  // Seams F20 (cycle 24): a tab that EXISTS with a changed header (someone
  // edited row 1) holds images this reader can no longer locate — "could not
  // read", never "not stored" (g128), which the store already says by name.
  // Opt-in per tab: the ManualImages tab's OLD (Drive-backed) layout reads as
  // not imported on purpose, so the next import rewrites it (M4-FU3).
  if (spec.headerChangedFails && sheet && sheet.getLastRow() >= 1 && !kbImageTabHeaderOk_(sheet, spec.headers)) {
    res.failed = want.slice();
    res.headerChanged = true;
    return res;
  }
  const ledger = kbImageTabLedger_(sheet, spec.headers, spec.keyRe);
  const cache = CacheService.getScriptCache();
  let hit = {};
  // Batch F: spec.noCache — an HR screenshot (CoachingImages) is never put in
  // the shared ScriptCache, whose entries outlive the gate that admitted them.
  if (!spec.noCache) {
    try { hit = cache.getAll(want.filter(function (k) { return ledger[k]; }).map(function (k) { return spec.cachePrefix + ledger[k].sha; })) || {}; }
    catch (e) { hit = {}; }
  }
  const need = [];
  want.forEach(function (k) {
    const led = ledger[k];
    if (!led) { res.missing.push(k); return; }
    const ck = spec.cachePrefix + led.sha;
    if (hit[ck]) res.images[k] = hit[ck]; else need.push(k);
  });
  if (!need.length) return res;
  // ONE read of the Data column across the rows this batch needs.
  let lo = Infinity, hi = 0;
  need.forEach(function (k) { ledger[k].rows.forEach(function (r) { lo = Math.min(lo, r); hi = Math.max(hi, r); }); });
  let data;
  try { data = sheet.getRange(lo, KBMG.DATA + 1, hi - lo + 1, 1).getValues(); }
  catch (e) { need.forEach(function (k) { res.failed.push(k); }); return res; }
  const put = {};
  need.forEach(function (k) {
    const led = ledger[k];
    const b64 = led.rows.map(function (r) { return String(data[r - lo][0] || ''); }).join('');
    const type = led.type.toLowerCase();
    if (spec.types.indexOf(type) < 0 || Math.floor(b64.length * 3 / 4) > spec.maxBytes || !kbIsB64_(b64)) {
      res.failed.push(k); return;
    }
    const url = 'data:' + type + ';base64,' + b64;
    res.images[k] = url;
    if (!spec.noCache && url.length <= 95000) put[spec.cachePrefix + led.sha] = url;   // one cache value holds 100 KB
  });
  if (Object.keys(put).length) { try { cache.putAll(put, 21600); } catch (e) {} }
  return res;
}

// ── 26post O2 (operator 2026-12-09): item images for the OOP Order tool ────
/** PURE (Node-pinned) — what an OopPricing image cell holds, as somewhere to
 *  fetch it from: an in-cell image (a CellImage — its Google-hosted content URL
 *  first, the address it was inserted from after), an =IMAGE("…") formula, or a
 *  bare https address. `sig` names the source for the next press; null when the
 *  cell holds no image. */
function oopImageSource_(value, formula) {
  if (value && typeof value === 'object' && typeof value.getContentUrl === 'function') {
    let src = '', cu = '';
    try { src = typeof value.getUrl === 'function' ? String(value.getUrl() || '') : ''; } catch (e) { src = ''; }
    try { cu = String(value.getContentUrl() || ''); } catch (e) { cu = ''; }
    if (!cu && !src) return null;
    return { kind: 'cell', url: cu || src, alt: (cu && src) ? src : '', sig: src || cu };
  }
  const m = /^=\s*IMAGE\(\s*"(https:\/\/[^"]+)"/i.exec(String(formula == null ? '' : formula).trim());
  if (m) return { kind: 'formula', url: m[1], alt: '', sig: m[1] };
  const t = String(value == null ? '' : value).trim();
  if (/^https:\/\/\S+$/i.test(t)) return { kind: 'url', url: t, alt: '', sig: t };
  return null;
}
/** PURE (Node-pinned) — a Google host: the only hosts a retry may send the
 *  script's own token to (a token sent to any other host is a token given away). */
function oopImageGoogleHost_(u) {
  return /^https:\/\/([a-z0-9-]+\.)*(googleusercontent\.com|ggpht\.com|google\.com)(\/|$)/i.test(String(u || ''));
}
/** PURE (Node-pinned) — the addresses to try, in order: a Google-hosted cell
 *  image asked for at OOP_IMAGE_THUMB_PX first (an item picture needs no more,
 *  and a full photo can pass the store's limit), then as it is, then the address
 *  it was inserted from. */
function oopImageTries_(src) {
  const out = [];
  if (!src || !src.url) return out;
  if (src.kind === 'cell' && oopImageGoogleHost_(src.url) && !/=[swh]\d+[^/]*$/.test(src.url)) out.push(src.url + '=s' + OOP_IMAGE_THUMB_PX);
  out.push(src.url);
  if (src.alt && out.indexOf(src.alt) < 0) out.push(src.alt);
  return out;
}
/** The retry WITH the script's token (Cycle 28 Batch 18, SF-9). The token goes
 *  only to a Google host, and a fetch that follows redirects on its own may carry
 *  the header wherever the redirect points — so this one follows none by itself:
 *  each redirect is read and followed by hand, with the token only while the
 *  next address is a Google host too, and without it once it is not (there is
 *  then nothing left to give away). At most four hops; past them the redirect
 *  itself is the answer. */
function oopImageTokenFetch_(u) {
  let url = String(u || '');
  let resp = null;
  for (let hop = 0; hop < 4; hop++) {
    const opts = { muteHttpExceptions: true, followRedirects: false };
    if (oopImageGoogleHost_(url)) opts.headers = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() };
    else return UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
    resp = UrlFetchApp.fetch(url, opts);
    const code = resp.getResponseCode();
    if (code < 300 || code >= 400) return resp;
    const next = oopImageRedirectTarget_(url, resp.getHeaders ? resp.getHeaders() : {});
    if (!next) return resp;
    url = next;
  }
  return resp;
}
/** PURE (Node-pinned) — where a redirect points: its Location header, by any
 *  letter case, made absolute against the address that answered; '' when there
 *  is none or it is not https. */
function oopImageRedirectTarget_(from, headers) {
  let loc = '';
  Object.keys(headers || {}).forEach(function (k) { if (String(k).toLowerCase() === 'location') loc = String(headers[k] || '').trim(); });
  if (!loc) return '';
  if (loc.charAt(0) === '/' && loc.charAt(1) !== '/') {
    const m = /^(https:\/\/[^/?#]+)/i.exec(String(from || ''));
    loc = m ? m[1] + loc : '';
  }
  return /^https:\/\/[^\s]+$/i.test(loc) ? loc : '';
}
/** Fetch one image's bytes. A failure says WHY in words that never quote the
 *  address — a cell image's content URL is the deployer's (the reason nothing
 *  of it leaves this function). {contentType, base64} or {error}. */
function oopImageFetch_(src) {
  let why = 'could not be fetched';
  const tries = oopImageTries_(src);
  for (let i = 0; i < tries.length; i++) {
    const u = tries[i];
    let resp = null;
    try { resp = UrlFetchApp.fetch(u, { muteHttpExceptions: true, followRedirects: true }); }
    catch (e) { why = 'could not be fetched (the address did not answer)'; continue; }
    let code = resp.getResponseCode();
    if ((code === 401 || code === 403) && oopImageGoogleHost_(u)) {
      try {
        resp = oopImageTokenFetch_(u);
        code = resp.getResponseCode();
      } catch (e2) { why = 'could not be fetched (the address did not answer)'; continue; }
    }
    if (code !== 200) { why = 'the image address answered ' + code; continue; }
    const blob = resp.getBlob();
    return { contentType: String(blob.getContentType() || '').split(';')[0].trim().toLowerCase(), base64: Utilities.base64Encode(blob.getBytes()) };
  }
  return { error: why };
}
/** PURE (Node-pinned) — the index's rows as {name|code → {key, sig}}. */
function oopImageIndexFrom_(rows) {
  const out = {};
  (rows || []).forEach(function (r) {
    const name = String(r[0] == null ? '' : r[0]).trim();
    if (!name) return;
    out[name + '\u0001' + String(r[1] == null ? '' : r[1]).trim()] = { key: String(r[2] || '').trim(), status: String(r[3] || '').trim(), sig: String(r[5] || '').trim() };
  });
  return out;
}
/** The index as {name|code → {key, …}}; no tab is no images. */
function oopImageIndex_() {
  const sh = getKbSS_().getSheetByName(OOP_IMAGE_INDEX_TAB);
  if (!sh || sh.getLastRow() < 2) return {};
  return oopImageIndexFrom_(sh.getRange(2, 1, sh.getLastRow() - 1, OOP_IMAGE_INDEX_HEADERS.length).getDisplayValues());
}
function getOrCreateOopImageTab_(name, headers) {
  const ss = getKbSS_();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(sheetSafeRow_(headers));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
  }
  return sheet;
}
/** PURE (Node-pinned) — one pass over the image column: for each item row, the
 *  source to fetch, or what to keep. `prior` is the last index; `stored` the
 *  OopImages keys held whole. An image whose source is unchanged and whose key
 *  is stored is KEPT without a fetch; at most `max` are fetched per press and
 *  the rest are "later". Returns {rows: [{name, code, status, key, detail, sig,
 *  src?}], fetch: count}. */
function oopImagePlan_(items, prior, stored, max, sigHash) {
  const out = [];
  let fetch = 0;
  (items || []).forEach(function (it) {
    const k = it.name + '\u0001' + it.code;
    const prev = (prior || {})[k] || null;
    if (!it.src) { out.push({ name: it.name, code: it.code, status: 'none', key: '', detail: '', sig: '' }); return; }
    const sig = sigHash(it.src.sig);
    if (prev && prev.sig === sig && prev.key && (stored || {})[prev.key]) {
      out.push({ name: it.name, code: it.code, status: 'kept', key: prev.key, detail: '', sig: sig }); return;
    }
    if (fetch >= max) {
      out.push({ name: it.name, code: it.code, status: 'later', key: prev && (stored || {})[prev.key] ? prev.key : '', detail: 'not read on this press — press again', sig: prev ? prev.sig : '' }); return;
    }
    fetch++;
    out.push({ name: it.name, code: it.code, status: 'fetch', key: '', detail: '', sig: sig, src: it.src, prevKey: prev && (stored || {})[prev.key] ? prev.key : '', prevSig: prev ? prev.sig : '' });
  });
  return { rows: out, fetch: fetch };
}
/** PURE (Node-pinned) — a planned fetch that failed. An image already stored
 *  for the item is kept, and said to be — but under the signature it was READ
 *  from (Cycle 28 F4): the new source's signature beside the old key would
 *  read "kept (unchanged)" on every later press, and the new picture would
 *  never be read. With nothing stored, no signature, so the next press
 *  fetches again. */
function oopImageFailRow_(r, why) {
  r.status = 'failed';
  r.key = r.prevKey || '';
  r.detail = why + (r.prevKey ? ' — the image read before is kept' : '');
  r.sig = r.prevKey ? (r.prevSig || '') : '';
  return r;
}
/** Admin — read the OopPricing image column into the OopImages tab and its
 *  index. The caller is checked first; every read and fetch runs BEFORE the
 *  lock (g17), the store and the index write under it. Each item's outcome is
 *  named: read, kept (unchanged), none, later, or failed — with why, in words
 *  that never quote the image address. A failed read keeps an image already
 *  stored for that item, and says so. */
function syncOopItemImages() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    const sh = oopSheet_();
    const width = sh.getLastColumn();
    const last = Math.min(sh.getLastRow(), OOP_MAX_ROWS + 1);
    if (last < 2) return { error: 'The OOP pricing sheet is empty.' };
    const headers = sh.getRange(1, 1, 1, width).getDisplayValues()[0];
    let imgCol = -1;
    headers.forEach(function (h, i) { if (imgCol < 0 && oopHeaderRole_(h) === 'image') imgCol = i; });
    if (imgCol < 0) {
      return { success: true, noImageColumn: true, tab: sh.getName(),
        message: 'The ' + sh.getName() + ' tab has no image column — add a column headed "Image" and put each item\'s picture in its cell.' };
    }
    const disp = sh.getRange(2, 1, last - 1, width).getDisplayValues();
    const cellRange = sh.getRange(2, imgCol + 1, last - 1, 1);
    const vals = cellRange.getValues(), forms = cellRange.getFormulas();
    const items = [];
    for (let i = 0; i < disp.length; i++) {
      const o = oopRowObj_(headers, disp[i]);
      if (!o.name && !o.code) continue;
      items.push({ name: o.name, code: String(o.code || '').trim(), src: oopImageSource_(vals[i][0], forms[i][0]) });
    }
    const imgTab = getKbSS_().getSheetByName(OOP_IMAGES_TAB);
    const stored = imgTab ? kbImageTabLedger_(imgTab, OOP_IMAGES_HEADERS, OOP_IMAGE_KEY_RE) : {};
    const plan = oopImagePlan_(items, oopImageIndex_(), stored, OOP_IMAGE_SYNC_MAX, function (x) { return kbSha256Hex_(String(x)).substring(0, 24); });
    const fresh = [];
    plan.rows.forEach(function (r) {
      if (r.status !== 'fetch') return;
      const got = oopImageFetch_(r.src);
      delete r.src;
      const it = got.error ? null : kbImageItem_(got.contentType, got.base64, 'oop', kbSha256Hex_);
      const why = got.error || (it && it.error) || '';
      if (why) {
        oopImageFailRow_(r, why);
      } else {
        r.key = 'oopimg-' + it.sha.substring(0, 24);
        r.status = 'read';
        fresh.push(Object.assign({}, it, { key: r.key }));
      }
      delete r.prevKey; delete r.prevSig;
    });
    const now = fmtDate_(new Date()) + ' ' + fmtTime_(new Date());
    let storedN = 0;
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      const tab = getOrCreateOopImageTab_(OOP_IMAGES_TAB, OOP_IMAGES_HEADERS);
      if (!kbImageTabHeaderOk_(tab, OOP_IMAGES_HEADERS)) throw new Error('the ' + OOP_IMAGES_TAB + ' tab\'s header row was changed — restore it to ' + OOP_IMAGES_HEADERS.join(', ') + ' (nothing was stored)');
      const ledger = kbImageTabLedger_(tab, OOP_IMAGES_HEADERS, OOP_IMAGE_KEY_RE);
      const add = [], seen = {};
      fresh.forEach(function (it) { if (!ledger[it.key] && !seen[it.key]) { seen[it.key] = 1; add.push(it); } });
      if (add.length) appendRowsSafe_(tab, kbManualImagesRows_(add, now));
      storedN = add.length;
      const idx = getOrCreateOopImageTab_(OOP_IMAGE_INDEX_TAB, OOP_IMAGE_INDEX_HEADERS);
      sheetReplaceBody_(idx, OOP_IMAGE_INDEX_HEADERS.length, plan.rows.map(function (r) {
        return [r.name, r.code, r.key, r.status, r.detail, r.sig, now];   // sheetReplaceBody_ writes columns 0, 1 and 4 as text ('@'), the rest through sheetSafe_
      }), [0, 1, 4]);
    } finally { lock.releaseLock(); }
    const count = function (st) { return plan.rows.filter(function (r) { return r.status === st; }).length; };
    const failed = plan.rows.filter(function (r) { return r.status === 'failed'; }).map(function (r) { return { item: r.name, code: r.code, why: r.detail }; });
    try { writeAuditLog_(emp, 'OopItemImagesSync', '', '', false, 0, 'items=' + plan.rows.length + ' read=' + count('read') + ' kept=' + count('kept') + ' stored=' + storedN + ' failed=' + failed.length + ' later=' + count('later'), emp.email || ''); } catch (e) {}
    return { success: true, tab: sh.getName(), column: headers[imgCol], items: plan.rows.length, withImage: plan.rows.length - count('none'),
      read: count('read'), kept: count('kept'), stored: storedN, later: count('later'), none: count('none'), failed: failed, readAt: now };
  } catch (err) { return { error: 'Reading the item images failed: ' + err.message }; }
}
/** Employee — item images as data URLs, by key, from the OopImages tab (the
 *  KbImages reader's rule: a key not stored is `missing`, one that cannot be
 *  read is `failed`). Read-only, no lock. */
function getOopItemImages(keys) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    return oopImagesServe_(keys, OOP_IMAGES_BATCH);
  } catch (err) { return { error: err.message }; }
}
/** The one read of the OopImages tab — a page's (getOopItemImages) and an
 *  order email's (oopOrderPictures_). */
function oopImagesServe_(keys, batch) {
  return kbImageTabServe_(getKbSS_().getSheetByName(OOP_IMAGES_TAB), keys, {
    headers: OOP_IMAGES_HEADERS, keyRe: OOP_IMAGE_KEY_RE, batch: batch,
    types: KB_IMG_UPLOAD_TYPES, maxBytes: KB_IMAGE_MAX_BYTES, cachePrefix: OOP_IMAGE_CACHE_PREFIX, headerChangedFails: true });
}

/** DRV-3 (cycle 23 Batch 12) — Employee: article images as data URLs, by key,
 *  from the KbImages tab (no Drive). The manual reader's rule exactly; a
 *  smaller batch, because an article image can be 1.5 MB. Read-only, no lock. */
function getKbImages(keys) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    return kbImageTabServe_(getKbSS_().getSheetByName(KB_IMAGES_TAB), keys, {
      headers: KB_IMAGES_HEADERS, keyRe: KB_IMAGE_KEY_RE, batch: KB_IMAGES_BATCH,
      types: KB_IMG_UPLOAD_TYPES, maxBytes: KB_IMAGE_MAX_BYTES, cachePrefix: KB_IMAGE_CACHE_PREFIX, headerChangedFails: true });
  } catch (err) { return { error: err.message }; }
}
/** PURE (DRV-3; Node-pinned) — one image as a KbImages item: the content
 *  hash names it, so the same bytes always get the same key. Refuses (returns
 *  `{ error }`) a type off the list or bytes over KB_IMAGE_MAX_BYTES. */
function kbImageItem_(contentType, base64, kind, hashFn) {
  const type = String(contentType || '').toLowerCase();
  const b64 = String(base64 || '').replace(/\s+/g, '');
  if (KB_IMG_UPLOAD_TYPES.indexOf(type) < 0) return { error: 'not a PNG, JPEG, GIF or WebP image' };
  if (!/^[A-Za-z0-9+\/]+={0,2}$/.test(b64)) return { error: 'not image data' };
  const bytes = Math.floor(b64.length * 3 / 4);
  if (bytes > KB_IMAGE_MAX_BYTES) return { error: (Math.round(bytes / 104857.6) / 10) + ' MB \u2014 over the ' + (KB_IMAGE_MAX_BYTES / 1048576) + ' MB limit', tooLarge: true };
  const sha = hashFn(b64);
  return { key: 'kbimg-' + sha.substring(0, 24), sha: sha, contentType: type, kind: kind, base64: b64, bytes: bytes };
}
function getOrCreateKbImagesSheet_() {
  const ss = getKbSS_();
  let sheet = ss.getSheetByName(KB_IMAGES_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(KB_IMAGES_TAB);
    sheet.appendRow(sheetSafeRow_(KB_IMAGES_HEADERS));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, KB_IMAGES_HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}
/** DRV-3 — store images in the KbImages tab, under the script lock (the tab is
 *  shared state, g17). APPEND-ONLY: a key already stored whole is reused, never
 *  rewritten. A tab whose header someone changed is REFUSED by name rather than
 *  appended to — its rows may be real images the next read could not find
 *  (g142). Returns { stored, reused }. */
function kbImagesStoreLocked_(items) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sheet = getOrCreateKbImagesSheet_();
    if (!kbImageTabHeaderOk_(sheet, KB_IMAGES_HEADERS)) {
      throw new Error('the ' + KB_IMAGES_TAB + ' tab\'s header row was changed \u2014 restore it to ' + KB_IMAGES_HEADERS.join(', ') + ' (nothing was stored)');
    }
    const ledger = kbImageTabLedger_(sheet, KB_IMAGES_HEADERS, KB_IMAGE_KEY_RE);
    const fresh = [], seen = {};
    let reused = 0;
    (items || []).forEach(function (it) {
      if (ledger[it.key] || seen[it.key]) { reused++; return; }
      seen[it.key] = 1;
      fresh.push(it);
    });
    if (fresh.length) appendRowsSafe_(sheet, kbManualImagesRows_(fresh, fmtDate_(new Date()) + ' ' + fmtTime_(new Date())));
    return { stored: fresh.length, reused: reused };
  } finally { lock.releaseLock(); }
}

// ── FO-26-98 (operator 2026-12-09) — unused article images ──────────────────
/** PURE (Node-pinned) — which stored article images no text names. `rows` is
 *  one entry per KbImages data row, {key, row, storedMs}; `referenced` a map of
 *  the keys some stored text names. A key is UNUSED when no text names it AND
 *  its NEWEST row was stored at least `graceDays` ago. A row whose date cannot
 *  be read keeps its key (never "old" — the parseRetentionDateMs_ fail-safe),
 *  and a row whose key is not an article-image key is never touched. */
function kbImageOrphans_(rows, referenced, nowMs, graceDays) {
  const by = {}, order = [];
  (rows || []).forEach(function (r) {
    const key = String(r && r.key || '');
    if (!KB_IMAGE_KEY_RE.test(key)) return;
    if (!by[key]) { by[key] = { key: key, rows: [], newest: -Infinity, undated: false }; order.push(key); }
    const e = by[key];
    e.rows.push(r.row);
    if (r.storedMs == null || !isFinite(r.storedMs)) e.undated = true;
    else if (r.storedMs > e.newest) e.newest = r.storedMs;
  });
  const cutoff = nowMs - graceDays * 86400000;
  const out = { stored: order.length, used: 0, recent: 0, undated: 0, orphans: [], orphanRows: 0 };
  order.forEach(function (k) {
    const e = by[k];
    if (referenced && referenced[k]) { out.used++; return; }
    if (e.undated) { out.undated++; return; }
    if (e.newest > cutoff) { out.recent++; return; }
    out.orphans.push({ key: k, rows: e.rows.slice(), storedMs: e.newest });
    out.orphanRows += e.rows.length;
  });
  return out;
}
/** PURE (Node-pinned) — every article-image key a piece of text names. */
function kbImageKeysIn_(text) {
  return String(text == null ? '' : text).match(/kbimg-[a-f0-9]{24}/g) || [];
}
/** FO-26-98 — every article-image key that any stored text names: every tab of
 *  the KB spreadsheet and of the HR spreadsheet (employee documents and their
 *  templates may embed one) but the image tabs themselves. A spreadsheet that
 *  cannot be read is an ERROR, never "nothing named" — an unread reference is
 *  not a missing one (g128). An HR store that is simply not set up has nothing
 *  to name. Returns {keys, error, hr: 'read'|'unset'}. */
function kbImageReferences_() {
  const out = { keys: {}, error: '', hr: 'read' };
  const scan = function (ss, label) {
    ss.getSheets().forEach(function (sh) {
      if (KB_IMAGE_REF_SKIP_TABS.indexOf(sh.getName()) >= 0) return;
      sh.createTextFinder('kbimg-[a-f0-9]{24}').useRegularExpression(true).findAll().forEach(function (rg) {
        kbImageKeysIn_(rg.getValue()).forEach(function (k) { out.keys[k] = 1; });
      });
    });
  };
  try { scan(getKbSS_(), 'KB'); }
  catch (e) { out.error = 'The KB spreadsheet could not be searched (' + String(e.message || e).substring(0, 160) + ')'; return out; }
  if (!hrDocsConfigured_()) { out.hr = 'unset'; return out; }
  try { scan(getHrDocsSS_(), 'HR'); }
  catch (e) { out.error = 'The employee documents spreadsheet could not be searched (' + String(e.message || e).substring(0, 160) + ')'; }
  return out;
}
/** FO-26-98 — the KbImages tab's rows as kbImageOrphans_ reads them (key, sheet
 *  row, stored time) — the Data column is never read. A changed header is a
 *  refusal by name (g142): its rows may be real images. */
function kbImageRows_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  if (!kbImageTabHeaderOk_(sheet, KB_IMAGES_HEADERS)) {
    throw new Error('the ' + KB_IMAGES_TAB + ' tab\'s header row was changed — restore it to ' + KB_IMAGES_HEADERS.join(', '));
  }
  const last = sheet.getLastRow();
  const keys = sheet.getRange(2, KBMG.KEY + 1, last - 1, 1).getValues();
  const at = sheet.getRange(2, KBMG.IMPORTED_AT + 1, last - 1, 1).getValues();
  return keys.map(function (r, i) { return { key: String(r[0] || '').trim(), row: i + 2, storedMs: diagTsMs_(at[i][0]) }; });
}
/** FO-26-98 — the unused-image report Storage Health shows: counts and the
 *  unused keys, or {error}. Read-only. */
function kbImageUsage_() {
  try {
    const refs = kbImageReferences_();
    if (refs.error) return { error: refs.error };
    const sh = getKbSS_().getSheetByName(KB_IMAGES_TAB);
    const res = kbImageOrphans_(kbImageRows_(sh), refs.keys, Date.now(), KB_IMAGE_ORPHAN_GRACE_DAYS);
    res.graceDays = KB_IMAGE_ORPHAN_GRACE_DAYS;
    res.hr = refs.hr;
    res.generation = kbGeneration_();
    return res;
  } catch (e) { return { error: String(e.message || e).substring(0, 240) }; }
}
/** FO-26-98 — an admin removes the unused images the Storage Health report
 *  listed. Only keys that report named (`keys`), and only those still unused
 *  when checked again: the references are searched again BEFORE the lock (a
 *  read — g17), and the removal is refused when the Reference changed between
 *  that search and the lock (an article saved meanwhile may now name one) —
 *  `generation`, as the report read it, must still be current. Under the lock
 *  the tab is re-read, so a row that moved is found by its key. Audited with
 *  counts. Never part of a job: images are removed only by a person's press. */
function kbRemoveUnusedImages(keys, generation) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    const want = {};
    (Array.isArray(keys) ? keys : []).slice(0, 5000).forEach(function (k) { if (KB_IMAGE_KEY_RE.test(String(k))) want[String(k)] = 1; });
    if (!Object.keys(want).length) return { error: 'No unused images were named — reload Storage Health and try again.' };
    if (String(generation || '') !== kbGeneration_()) return { error: 'The Reference changed since this list was made — reload Storage Health and check it again. Nothing was removed.' };
    const refs = kbImageReferences_();
    if (refs.error) return { error: refs.error + ' — nothing was removed.' };
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    let removedKeys = 0, removedRows = 0;
    try {
      if (String(generation || '') !== kbGeneration_()) return { error: 'The Reference changed while the images were being checked — reload Storage Health and try again. Nothing was removed.' };
      const sh = getKbSS_().getSheetByName(KB_IMAGES_TAB);
      const res = kbImageOrphans_(kbImageRows_(sh), refs.keys, Date.now(), KB_IMAGE_ORPHAN_GRACE_DAYS);
      const rows = [];
      res.orphans.forEach(function (o) { if (want[o.key]) { removedKeys++; o.rows.forEach(function (r) { rows.push(r); }); } });
      if (rows.length) {
        // g145: never delete every non-frozen row of the grid in one go.
        if (rows.length >= sh.getMaxRows() - 1) sh.insertRowAfter(sh.getMaxRows());
        contiguousRowRunsDesc_(rows).forEach(function (r) { sh.deleteRows(r.start, r.count); });
        removedRows = rows.length;
      }
    } finally { lock.releaseLock(); }
    try { writeAuditLog_(emp, 'KbImagesRemoveUnused', '', '', false, 0, 'images=' + removedKeys + '; rows=' + removedRows + '; asked=' + Object.keys(want).length); }
    catch (eA) { console.warn('KbImagesRemoveUnused audit failed: ' + eA.message); }
    return { success: true, removed: removedKeys, rows: removedRows, kept: Object.keys(want).length - removedKeys };
  } catch (e) { return { error: 'Could not remove the images: ' + String(e.message || e).substring(0, 200) }; }
}

/** Pure (Node-pinned) — validate and normalize the bundle's meta. Every target
 *  must name an article in THIS file; any bad entry refuses the import. */
function kbManualMetaValidate_(meta, ids) {
  const errors = [];
  const known = {};
  (ids || []).forEach(function (id) { known[id] = 1; });
  const str = function (v, max) { return (typeof v === 'string' && v.length <= max) ? v : null; };
  const target = function (t, where) {
    const id = t && str(t.id, 80), anchor = t && (t.anchor === '' || str(t.anchor, 20));
    if (!id || !known[id]) { errors.push(where + ': target "' + String(t && t.id).substring(0, 40) + '" is not an article in this file.'); return null; }
    if (anchor === null || anchor === false || !/^[0-9A-Za-z.]*$/.test(t.anchor || '')) { errors.push(where + ': bad anchor.'); return null; }
    return { id: id, anchor: t.anchor || '' };
  };
  const out = { version: str(meta.version, 40) || '', built: str(meta.built, 40) || '', router: [], changelog: [], synonyms: [] };
  const router = Array.isArray(meta.router) ? meta.router : [];
  const changelog = Array.isArray(meta.changelog) ? meta.changelog : [];
  if (router.length > 500 || changelog.length > 500) errors.push('The router or changelog is implausibly long.');
  router.slice(0, 500).forEach(function (r, i) {
    const where = 'Router row ' + (i + 1);
    const g = r && str(r.g, 120), q = r && str(r.q, 300), a = r && str(r.a, 600);
    if (g === null || !q || a === null) { errors.push(where + ': group, phrase or answer missing or too long.'); return; }
    const t = (Array.isArray(r.t) ? r.t : []).map(function (x) { return target(x, where); }).filter(Boolean);
    if (!t.length) { errors.push(where + ': no target.'); return; }
    out.router.push({ g: g, q: q, a: a, t: t });
  });
  changelog.slice(0, 500).forEach(function (c, i) {
    const where = 'Changelog row ' + (i + 1);
    if (!c || !/^\d{4}-\d\d-\d\d$/.test(String(c.date || '')) || !str(c.num, 20) || !str(c.summary, 500)) { errors.push(where + ': date, number or summary missing.'); return; }
    const t = target({ id: c.id, anchor: c.anchor || '' }, where);
    if (t) out.changelog.push({ date: c.date, num: c.num, id: t.id, anchor: t.anchor, summary: c.summary, retraining: c.retraining === true });
  });
  // Batch M5b — the glossary's abbreviations, [[term, expansion], ...]; a file
  // from before M5b carries none (an empty list, not an error).
  const synonyms = meta.synonyms === undefined ? [] : meta.synonyms;
  if (!Array.isArray(synonyms) || synonyms.length > KB_MANUAL_SYNONYMS_MAX) errors.push('The glossary synonyms are not a list of at most ' + KB_MANUAL_SYNONYMS_MAX + '.');
  else synonyms.forEach(function (p, i) {
    const term = Array.isArray(p) && str(p[0], 12), exp = Array.isArray(p) && str(p[1], 80);
    if (!term || !/^[A-Za-z][A-Za-z0-9&]{1,11}$/.test(term) || !exp || !exp.trim()) { errors.push('Glossary synonym ' + (i + 1) + ': a term (letters and digits) and its expansion (80 characters at most).'); return; }
    out.synonyms.push([term, exp.trim()]);
  });
  if (!errors.length && JSON.stringify(out).length > KB_MANUAL_META_MAX) errors.push('The router, changelog and synonyms together are too large to store (' + KB_MANUAL_META_MAX + ' characters).');
  return { meta: errors.length ? null : out, errors: errors };
}

/** Pure (Node-pinned) — sections the import wrote (in the ledger, still in the
 *  KB) that the file no longer carries. */
function kbManualOrphans_(items, rows, ledger) {
  const incoming = {};
  items.forEach(function (it) { incoming[it.id] = 1; });
  return Object.keys(ledger).filter(function (id) { return !incoming[id] && rows[id]; }).sort()
    .map(function (id) { return { id: id, title: String(rows[id].title || id) }; });
}

/** deleteRow that never removes a tab's last non-frozen row (Sheets throws on
 *  that — g145's purge half): a spare row is added first. */
function kbDeleteRowSafe_(sheet, r) {
  if (sheet.getMaxRows() <= sheet.getFrozenRows() + 1) sheet.insertRowsAfter(sheet.getMaxRows(), 1);
  sheet.deleteRow(r);
}

function getOrCreateManualMetaSheet_() {
  const ss = getKbSS_();
  let sheet = ss.getSheetByName(KB_MANUAL_META_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(KB_MANUAL_META_TAB);
    sheet.appendRow(sheetSafeRow_(['Json']));
    sheet.setFrozenRows(1);
  }
  return sheet;
}
/** The stored meta JSON string ('' when none). */
function kbManualMetaRead_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return '';
  return String(sheet.getRange(2, 1, 1, 1).getValues()[0][0] || '');
}

/** Employee — the manual's meta for the reader: {version, built, router,
 *  changelog}, or {none: true} before the first bundle import. Cached; the
 *  import clears it. The router's targets are filtered client-side to the
 *  sections the caller can see (a rep never receives drafts in the tree). */
function getManualMeta() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const raw = kbManualMetaCached_();
    if (!raw) return { none: true };
    return JSON.parse(raw);
  } catch (err) { return { error: err.message }; }
}
/** The meta JSON string through the script cache ('' when none). */
function kbManualMetaCached_() {
  const cache = CacheService.getScriptCache();
  let raw = null;
  try { raw = cache.get(KB_MANUAL_META_CACHE_KEY); } catch (_) {}
  if (raw == null) {
    const sheet = getKbSS_().getSheetByName(KB_MANUAL_META_TAB);
    raw = kbManualMetaRead_(sheet);
    try { cache.put(KB_MANUAL_META_CACHE_KEY, raw, KB_CACHE_TTL); } catch (_) {}
  }
  return raw;
}

/** PURE (Node-pinned) — the manual's "recently changed" list: the changelog
 *  entries dated within `days` of `todayIso` (a date that is not YYYY-MM-DD is
 *  dropped, never guessed), whose section is in `visible` (null = do not
 *  filter), newest first — entries of one date keep the changelog's order —
 *  capped at `max`. `total` is the uncapped count, so a capped list can say so. */
function kbManualRecent_(changelog, visible, todayIso, days, max) {
  const cutoff = Date.parse(String(todayIso) + 'T00:00:00Z') - days * 86400000;
  const all = [];
  (Array.isArray(changelog) ? changelog : []).forEach(function (c, i) {
    if (!c || typeof c !== 'object') return;
    const id = String(c.id || ''), date = String(c.date || '');
    if (!KB_MANUAL_ID_RE.test(id) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const t = Date.parse(date + 'T00:00:00Z');
    if (!isFinite(t) || t < cutoff) return;
    if (visible && !visible[id]) return;
    all.push({ i: i, date: date, num: String(c.num || ''), id: id, anchor: String(c.anchor || ''),
      summary: String(c.summary || ''), retraining: c.retraining === true });
  });
  all.sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : a.i - b.i); });
  return { items: all.slice(0, max).map(function (x) { delete x.i; return x; }), total: all.length };
}

/** Batch M4 — the manual's recent changes for getWhatsNew (the What's new
 *  panel AND the Reference landing read this one payload): only PUBLISHED
 *  sections, because both are broadcast surfaces (the getWhatsNew draft rule).
 *  null when no manual is imported or nothing changed in the window;
 *  {error: true} when the read failed, so the caller says so instead of
 *  showing a quiet "nothing changed" (g53). */
function kbManualRecentPayload_() {
  try {
    const raw = kbManualMetaCached_();
    if (!raw) return null;
    const meta = JSON.parse(raw) || {};
    const today = fmtDate_(new Date());
    // No entry in the window → no KB read at all (this runs on every page load).
    if (!kbManualRecent_(meta.changelog, null, today, KB_MANUAL_RECENT_DAYS, KB_MANUAL_RECENT_MAX).total) return null;
    const sheet = getOrCreateKbSheet_();
    const last = sheet.getLastRow();
    const visible = {};
    if (last >= 2) {
      const ids = sheet.getRange(2, KB.ID + 1, last - 1, 1).getValues();
      const sts = sheet.getRange(2, KB.STATUS + 1, last - 1, 1).getValues();
      ids.forEach(function (r, i) {
        const id = String(r[0] || '').trim();
        if (KB_MANUAL_ID_RE.test(id) && kbRowStatus_(sts[i][0]) !== KB_STATUS_DRAFT) visible[id] = true;
      });
    }
    const out = kbManualRecent_(meta.changelog, visible, today, KB_MANUAL_RECENT_DAYS, KB_MANUAL_RECENT_MAX);
    if (!out.total) return null;
    out.days = KB_MANUAL_RECENT_DAYS;
    out.version = String(meta.version || '');
    return out;
  } catch (err) { return { error: true }; }
}

/** Employee — every manual section of one part, in order, for the reader's
 *  continuous part view: [{id, title, status, bodyMd}]. Reads the id and
 *  department columns, then ONE block spanning the part's rows (an import
 *  appends a part's sections together). Drafts are admin-only, as everywhere. */
function getManualPart(department) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    department = String(department || '').trim();
    if (!department) return { error: 'Missing chapter.' };
    const sheet = getOrCreateKbSheet_();
    const last = sheet.getLastRow();
    if (last < 2) return { department: department, sections: [] };
    const keys = sheet.getRange(2, 1, last - 1, 2).getValues();
    const hits = [];
    keys.forEach(function (r, i) {
      if (KB_MANUAL_ID_RE.test(String(r[KB.ID] || '').trim()) && String(r[KB.DEPARTMENT] || '').trim() === department) hits.push(i);
    });
    if (!hits.length) return { department: department, sections: [] };
    const lo = hits[0], hi = hits[hits.length - 1];
    const block = sheet.getRange(lo + 2, 1, hi - lo + 1, KB_HEADERS.length).getValues();
    const sections = [];
    hits.forEach(function (i) {
      const r = block[i - lo];
      const status = kbRowStatus_(r[KB.STATUS]);
      if (status === KB_STATUS_DRAFT && !emp.isAdmin) return;
      sections.push({ id: String(r[KB.ID]).trim(), title: String(r[KB.TITLE] || ''), status: status,
        sortOrder: Number(r[KB.SORT_ORDER] || 0) || 0, bodyMd: String(r[KB.BODY_MD] || '') });
    });
    sections.sort(function (a, b) { return (a.sortOrder - b.sortOrder) || kbNaturalCompare_(a.title, b.title); });
    return { department: department, sections: sections, isAdmin: !!emp.isAdmin };
  } catch (err) { return { error: err.message }; }
}

/** Every chapter of the manual in ONE read (operator testing 2026-10-08: moving
 *  between chapters, and hovering a cross-reference into one, waited on a
 *  server call each time). The reader fetches this once per session and paints
 *  a chapter, or a preview, from it. Each part is exactly getManualPart's
 *  shape, by the same rules: manual ids only, drafts to admins only, sorted
 *  by SortOrder then title. */
function getManualParts() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    const sheet = getOrCreateKbSheet_();
    const last = sheet.getLastRow();
    if (last < 2) return { parts: [], isAdmin: !!emp.isAdmin };
    const keys = sheet.getRange(2, 1, last - 1, 2).getValues();
    const hits = [];
    keys.forEach(function (r, i) { if (KB_MANUAL_ID_RE.test(String(r[KB.ID] || '').trim())) hits.push(i); });
    if (!hits.length) return { parts: [], isAdmin: !!emp.isAdmin };
    const lo = hits[0], hi = hits[hits.length - 1];
    const block = sheet.getRange(lo + 2, 1, hi - lo + 1, KB_HEADERS.length).getValues();
    const by = {};
    hits.forEach(function (i) {
      const r = block[i - lo];
      const status = kbRowStatus_(r[KB.STATUS]);
      if (status === KB_STATUS_DRAFT && !emp.isAdmin) return;
      const dept = String(r[KB.DEPARTMENT] || '').trim();
      if (!dept) return;
      (by[dept] = by[dept] || []).push({ id: String(r[KB.ID]).trim(), title: String(r[KB.TITLE] || ''), status: status,
        sortOrder: Number(r[KB.SORT_ORDER] || 0) || 0, bodyMd: String(r[KB.BODY_MD] || '') });
    });
    const parts = Object.keys(by).map(function (dept) {
      const sections = by[dept];
      sections.sort(function (a, b) { return (a.sortOrder - b.sortOrder) || kbNaturalCompare_(a.title, b.title); });
      return { department: dept, sections: sections };
    });
    return { parts: parts, isAdmin: !!emp.isAdmin };
  } catch (err) { return { error: err.message }; }
}


function getOrCreateManualImportSheet_() {
  const ss = getKbSS_();
  let sheet = ss.getSheetByName(KB_MANUAL_IMPORT_TAB);
  if (!sheet) {
    sheet = ss.insertSheet(KB_MANUAL_IMPORT_TAB);
    sheet.appendRow(sheetSafeRow_(KB_MANUAL_IMPORT_HEADERS));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, KB_MANUAL_IMPORT_HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

/** The ledger as { id → { sourceHash, bodyHash, row } } (row = sheet row). */
function kbManualLedger_(sheet) {
  const out = {};
  const last = sheet.getLastRow();
  if (last < 2) return out;
  const vals = sheet.getRange(2, 1, last - 1, KB_MANUAL_IMPORT_HEADERS.length).getValues();
  vals.forEach(function (r, i) {
    const id = String(r[KBMI.ID] || '').trim();
    if (id) out[id] = { sourceHash: String(r[KBMI.SOURCE_HASH] || ''), bodyHash: String(r[KBMI.BODY_HASH] || ''), row: i + 2 };
  });
  return out;
}

/** Admin — import (or check) the manual from its articles.json on Drive.
 *  opts.dryRun → the plan, nothing written. The Drive read happens OUTSIDE the
 *  lock; the plan is re-derived under it from a fresh read, so an edit made
 *  between a check and an import is still seen. */
function kbImportManual(source, opts) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { success: false, error: 'Admin access required.' };
    opts = opts || {};
    // M4-FU3 (operator 2026-09-29): the file arrives as TEXT from the admin's
    // browser. It used to be read from a Drive link, and this domain's
    // administrator has disabled Apps Script's Drive service ("The feature you
    // are attempting to use has been disabled by your domain administrator").
    const text = source && typeof source === 'object' && typeof source.text === 'string' ? source.text : null;
    if (text === null || !text.trim()) return { success: false, error: 'Choose manual.json from the manual build first.' };
    if (text.length > KB_MANUAL_FILE_MAX) return { success: false, error: 'That file is too large to be the manual\'s manual.json.' };
    let data;
    try { data = JSON.parse(text); } catch (e) { return { success: false, error: 'That file is not JSON — upload manual.json from the manual build.' }; }
    const bundle = kbManualBundle_(data);
    if (bundle.error) return { success: false, error: bundle.error };
    const v = kbManualValidate_(bundle.articles);
    const mv = bundle.meta ? kbManualMetaValidate_(bundle.meta, v.items.map(function (it) { return it.id; })) : { meta: null, errors: [] };
    const iv = kbManualImagesValidate_(bundle.images, v.items, function (b64) { return kbSha256Hex_(b64); });
    const qv = kbManualQuizzesValidate_(bundle.quizzes, v.items.map(function (it) { return it.id; }));   // HB3.1
    const fv = kbManualFormsValidate_(bundle.forms, v.items.map(function (it) { return it.id; }), function (b64) { return kbSha256Hex_(b64); });   // HB4.1
    const problems = v.errors.concat(mv.errors, iv.errors, qv.errors, fv.errors);
    if (problems.length) return { success: false, error: 'The file was refused; nothing was imported.', problems: problems.slice(0, 20), problemCount: problems.length };
    const metaJson = mv.meta ? JSON.stringify(mv.meta) : '';
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    let result;
    try {
      const sheet = getOrCreateKbSheet_();
      const ledSheet = getOrCreateManualImportSheet_();
      const last = sheet.getLastRow();
      const all = last >= 2 ? sheet.getRange(2, 1, last - 1, KB_HEADERS.length).getValues() : [];
      const rows = {}, rowAt = {};
      all.forEach(function (r, i) {
        const id = String(r[KB.ID] || '').trim();
        if (!KB_MANUAL_ID_RE.test(id)) return;
        rows[id] = { department: r[KB.DEPARTMENT], title: r[KB.TITLE], body: r[KB.BODY_MD], status: kbRowStatus_(r[KB.STATUS]) };
        rowAt[id] = { sheetRow: i + 2, values: r };
      });
      const ledger = kbManualLedger_(ledSheet);
      const hashFn = function (d, t, b) { return kbSha256Hex_(kbManualHashBasis_(d, t, b)); };
      const plan = kbManualPlan_(v.items, rows, ledger, hashFn);
      // Sections the import wrote that the manual no longer has (renumbered or
      // removed). Reported on every run; removed only when the admin asks.
      const orphaned = kbManualOrphans_(v.items, rows, ledger);
      const metaSheet = metaJson ? getOrCreateManualMetaSheet_() : null;
      const metaChanged = !!metaJson && kbManualMetaRead_(metaSheet) !== metaJson;
      const summary = {
        total: v.items.length, created: plan.create.length, updated: plan.update.length,
        unchanged: plan.unchanged.length, skipped: plan.skipped,
        repaired: plan.repair.length,   // KB2-8: rows an unfinished import wrote; this run records them
        // E3: updates whose TEXT changes — each counts as its section's review.
        reviewed: plan.update.filter(function (it) { return kbManualReviewOnUpdate_(rowAt[it.id].values, it.body, '', '').changed; }).length,
        orphaned: orphaned, removed: 0, metaUpdated: metaChanged, hasMeta: !!metaJson,
        version: mv.meta ? mv.meta.version : '',
        images: null,
      };
      // Images (M4-FU3): planned against the ManualImages tab, read under the
      // lock; written below, and only when something changed.
      let imgPlan = null, imgRemoved = 0;
      if (iv.items) {
        const imLed = kbManualImagesLedger_(getKbSS_().getSheetByName(KB_MANUAL_IMAGES_TAB));
        imgPlan = kbManualImagesPlan_(iv.items, imLed);
        const inFile = {};
        iv.items.forEach(function (it) { inFile[it.key] = 1; });
        imgRemoved = Object.keys(imLed).filter(function (k) { return !inFile[k]; }).length;
        summary.images = { total: iv.items.length, unchanged: imgPlan.unchanged.length, toStore: imgPlan.upload.length, removed: imgRemoved };
      }
      // HB3.1 — the quizzes: compared with the tab under the lock; written
      // below only when they differ, so a re-import writes nothing.
      let quizRows = null;
      if (qv.items) {
        quizRows = kbManualQuizzesRows_(qv.items);
        const stored = kbManualQuizzesStored_(getKbSS_().getSheetByName(KB_MANUAL_QUIZZES_TAB));
        summary.quizzes = { total: quizRows.length, changed: JSON.stringify(stored) !== JSON.stringify(quizRows),
          questions: qv.items.reduce(function (n, q) { return n + JSON.parse(q.questionsJson).length; }, 0) };
      } else summary.quizzes = null;
      // HB4.1 — the forms: compared with the tab's catalog (bytes by hash, and
      // the title, summary and sections) under the lock; written below only
      // when they differ, so a re-import writes nothing.
      if (fv.items) {
        const storedForms = kbManualFormsCatalog_(getKbSS_().getSheetByName(KB_MANUAL_FILES_TAB));
        summary.forms = { total: fv.items.length, changed: JSON.stringify(storedForms) !== JSON.stringify(kbManualFormsCatalogOf_(fv.items)) };
      } else summary.forms = null;
      if (opts.dryRun) return Object.assign({ success: true, dryRun: true }, summary);

      const now = fmtDate_(new Date()) + ' ' + fmtTime_(new Date());
      const ledgerWrites = [];   // [id, sourceHash, bodyHash]
      // Updates: the prior row goes to KbRevisions first (revertible), and the
      // status is KEPT — re-importing an edited manual updates a live article
      // in place rather than pulling it back to draft.
      plan.update.forEach(function (it) {
        const at = rowAt[it.id];
        kbAppendRevision_(at.values, emp.email, 'manual-import');
        const rv = kbManualReviewOnUpdate_(at.values, it.body, now, emp.email);   // E3
        const vals = [it.id, it.department, it.title, 'article', it.body, '', '', it.sortOrder,
          now, emp.email, rv.at, rv.by, kbRowStatus_(at.values[KB.STATUS])];
        sheet.getRange(at.sheetRow, 1, 1, KB_HEADERS.length).setValues(sheetSafeRows_([vals]));
        ledgerWrites.push([it.id, it.sourceHash, hashFn(it.department, it.title, it.body)]);
      });
      // KB2-8: the rows are already this file's text — record them, write nothing else.
      plan.repair.forEach(function (it) { ledgerWrites.push([it.id, it.sourceHash, hashFn(it.department, it.title, it.body)]); });
      if (plan.create.length) {
        appendRowsSafe_(sheet, plan.create.map(function (it) {
          return [it.id, it.department, it.title, 'article', it.body, '', '', it.sortOrder,
            now, emp.email, now, emp.email, KB_STATUS_DRAFT];
        }));
        plan.create.forEach(function (it) { ledgerWrites.push([it.id, it.sourceHash, hashFn(it.department, it.title, it.body)]); });
      }
      // Ledger upsert: an existing id is rewritten in place, a new one appended.
      const ledAppend = [];
      ledgerWrites.forEach(function (w) {
        const row = [w[0], w[1], w[2], now, emp.email];
        if (ledger[w[0]]) ledSheet.getRange(ledger[w[0]].row, 1, 1, row.length).setValues(sheetSafeRows_([row]));
        else ledAppend.push(row);
      });
      if (ledAppend.length) appendRowsSafe_(ledSheet, ledAppend);
      // Removal, bottom-up so earlier row numbers stay valid; each removed row
      // is snapshotted to KbRevisions first (revertible by hand).
      if (opts.removeOrphans && orphaned.length) {
        const gone = {};
        orphaned.forEach(function (o) { gone[o.id] = 1; });
        orphaned.map(function (o) { return rowAt[o.id]; }).sort(function (a, b) { return b.sheetRow - a.sheetRow; })
          .forEach(function (at) { kbAppendRevision_(at.values, emp.email, 'manual-remove'); kbDeleteRowSafe_(sheet, at.sheetRow); });
        const ledNow = kbManualLedger_(ledSheet);
        Object.keys(ledNow).filter(function (id) { return gone[id]; }).map(function (id) { return ledNow[id].row; })
          .sort(function (a, b) { return b - a; }).forEach(function (r) { kbDeleteRowSafe_(ledSheet, r); });
        summary.removed = orphaned.length;
      }
      if (metaChanged) {
        metaSheet.getRange(2, 1, 1, 1).setValues(sheetSafeRows_([[metaJson]]));   // JSON of an object can never read as a formula
        try { CacheService.getScriptCache().remove(KB_MANUAL_META_CACHE_KEY); } catch (_) {}
      }
      if (imgPlan) {
        // The whole tab is rewritten when any image changed or was dropped —
        // one block write of every image the file carries, so the tab can never
        // hold a mix of two exports. An unchanged set writes NOTHING. A failed
        // write is reported beside the sections (which are already in), and
        // the next Import retries it: the tab still says what it held.
        const imgs = summary.images;
        imgs.stored = 0; imgs.error = '';
        if (imgPlan.upload.length || imgRemoved) {
          try {
            kbManualImagesWrite_(kbManualImagesRows_(iv.items, now));
            imgs.stored = imgPlan.upload.length;
          } catch (e) { imgs.error = String(e.message || e).substring(0, 200); }
        }
        delete imgs.toStore;
      }
      if (quizRows && summary.quizzes.changed) {
        // Like the images: a failed write is said beside the sections (which
        // are in), and the next Import retries it.
        summary.quizzes.error = '';
        try { kbManualQuizzesWrite_(quizRows); } catch (e) { summary.quizzes.error = String(e.message || e).substring(0, 200); }
      }
      if (fv.items && summary.forms.changed) {
        // Like the quizzes: a failed write is said beside the sections (which
        // are in), and the next Import retries it.
        summary.forms.error = '';
        try { kbManualFormsWrite_(kbManualFormsRows_(fv.items, now)); } catch (e) { summary.forms.error = String(e.message || e).substring(0, 200); }
      }
      if (ledgerWrites.length || summary.removed) invalidateKbCache_();
      const skipBy = {};
      plan.skipped.forEach(function (s) { skipBy[s.reason] = (skipBy[s.reason] || 0) + 1; });
      writeAuditLog_(emp, 'KbManualImport', '', '', false, 0,
        'total=' + summary.total + '; created=' + summary.created + '; updated=' + summary.updated +
        '; unchanged=' + summary.unchanged + '; skipped=' + plan.skipped.length + '; repaired=' + summary.repaired +
        '; reviewed=' + summary.reviewed +
        '; orphaned=' + orphaned.length + '; removed=' + summary.removed + '; meta=' + (metaChanged ? 'updated' : 'same') +
        (summary.images ? '; imagesStored=' + summary.images.stored + '; imagesRemoved=' + summary.images.removed +
          (summary.images.error ? '; imagesError=1' : '') : '') +
        (summary.quizzes ? '; quizzes=' + summary.quizzes.total + (summary.quizzes.changed ? (summary.quizzes.error ? ' (error)' : ' (stored)') : ' (same)') : '') +
        (summary.forms ? '; forms=' + summary.forms.total + (summary.forms.changed ? (summary.forms.error ? ' (error)' : ' (stored)') : ' (same)') : '') +
        Object.keys(skipBy).sort().map(function (k) { return '; ' + k + '=' + skipBy[k]; }).join(''), emp.email);
      // HB1.4: every import refreshes the handbook app's search mirror, so the
      // app follows a settings change without anyone re-saving it.
      result = Object.assign({ success: true, dryRun: false, handbookMirrored: kbMirrorSearchConfig_() }, summary);
    } finally { lock.releaseLock(); }
    return result;
  } catch (err) { return { success: false, error: err.message }; }
}

/** E3 (cycle 25, operator 2026-10-15) — the review an import writes onto a
 *  section it UPDATES. A section whose TEXT changed was edited in the repo, and
 *  that edit is its review: ReviewedAt/By become the import's, so every flag
 *  and suggestion raised before it closes (kbStaleFlags_'s strictly-newer
 *  rule). A title, chapter or order change alone keeps the old review. Pure. */
function kbManualReviewOnUpdate_(rowValues, newBody, now, email) {
  const changed = String(rowValues[KB.BODY_MD] || '') !== String(newBody || '');
  return changed ? { changed: true, at: now, by: email }
    : { changed: false, at: rowValues[KB.REVIEWED_AT], by: rowValues[KB.REVIEWED_BY] };
}

/** Admin — publish the imported manual's DRAFTS (all, or one department), and
 *  start their review clocks STAGGERED: ReviewedAt is back-dated 0…dueDays-1
 *  days in section order, so the review queue gains a few each day over the
 *  window rather than every article on one date (operator 2026-09-28). Only
 *  rows the import wrote (in the ledger) are touched; a hand-made or already
 *  published article is left alone. opts.dryRun → the count only. */
function kbPublishManual(opts) {
  const emp = getEmployeeInfo_();
  if (!emp || !emp.isAdmin) return { success: false, error: 'Admin access required.' };
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    opts = opts || {};
    const dept = String(opts.department || '').trim();
    const sheet = getOrCreateKbSheet_();
    const ledger = kbManualLedger_(getOrCreateManualImportSheet_());
    const last = sheet.getLastRow();
    const all = last >= 2 ? sheet.getRange(2, 1, last - 1, KB_HEADERS.length).getValues() : [];
    const picks = [];
    all.forEach(function (r, i) {
      const id = String(r[KB.ID] || '').trim();
      if (!ledger[id] || kbRowStatus_(r[KB.STATUS]) !== KB_STATUS_DRAFT) return;
      if (dept && String(r[KB.DEPARTMENT] || '').trim() !== dept) return;
      picks.push({ id: id, sheetRow: i + 2, department: String(r[KB.DEPARTMENT] || ''), sortOrder: Number(r[KB.SORT_ORDER] || 0) || 0 });
    });
    if (opts.dryRun) return { success: true, dryRun: true, count: picks.length };
    // Section order across the parts — the first section of every part comes
    // due first, the last ones at the end of the window.
    picks.sort(function (a, b) { return (a.sortOrder - b.sortOrder) || kbDeptCompare_(a.department, b.department); });
    const dueDays = (CONFIG.KB && CONFIG.KB.REVIEW_DUE_DAYS) || 90;
    const offsets = kbReviewStaggerOffsets_(picks.length, dueDays);
    const today = new Date();
    picks.forEach(function (p, i) {
      const d = new Date(today.getTime() - offsets[i] * 86400000);
      sheet.getRange(p.sheetRow, KB.REVIEWED_AT + 1, 1, 2)
        .setValues(sheetSafeRows_([[fmtDate_(d) + ' ' + fmtTime_(d), emp.email]]));
      sheet.getRange(p.sheetRow, KB.STATUS + 1, 1, 1).setValue(sheetSafe_(KB_STATUS_PUBLISHED));
    });
    if (picks.length) invalidateKbCache_();
    writeAuditLog_(emp, 'KbManualPublish', '', '', false, 0,
      'published=' + picks.length + (dept ? '; dept=' + dept : '') + '; reviewSpreadDays=' + dueDays, emp.email);
    return { success: true, dryRun: false, count: picks.length, reviewSpreadDays: dueDays };
  } catch (err) { return { success: false, error: err.message }; }
  finally { lock.releaseLock(); }
}

// ── E3 (cycle 25, G2, operator 2026-10-15): the handbook's feedback, exported
// for the people who edit its source in the repo. The app is read-only for
// handbook sections, so a suggestion is only useful once it reaches the file
// it is about — one row per section, keyed to `manual/src`, written to a new
// Google Sheet (the call-note / payroll export pattern), whose CSV
// `manual/feedback_report.py` turns into a worklist by source file.

/** Where a handbook article id lives in `manual/` — the inverse of
 *  export_reference.py's article_id(): man-5-9 → src/p5.md §5-9, man-10-a →
 *  src/p10.md §10-A, man-c-5 → src/appendix_c.md §C-5, man-a → the glossary,
 *  man-howto → build.py's HOWTO. Pure; '' for an id that is not the manual's. */
function kbManualSourceRef_(id) {
  id = String(id || '');
  if (!KB_MANUAL_ID_RE.test(id)) return '';
  if (id === 'man-howto') return 'build.py HOWTO';
  const parts = id.substring(4).split('-');
  const head = parts[0], rest = parts.slice(1).join('-').toUpperCase();
  if (/^[abc]$/.test(head)) return 'src/appendix_' + head + '.md' + (rest ? ' §' + head.toUpperCase() + '-' + rest : '');
  if (/^\d+$/.test(head)) return 'src/p' + head + '.md' + (rest ? ' §' + head + '-' + rest : '');
  return '';
}

/** The export's rows, from plain inputs (pure — the sheet reads stay in the
 *  endpoint). `sections` = [{id, title, department, sortOrder, reviewedTs}];
 *  `feedback` = [{ts, id, kind, note}] in append order; `comments` = {id: n}.
 *  Votes are cumulative over the rows read (kbFeedbackCounts_'s rule); a flag
 *  or suggestion is OPEN while it is strictly newer than the section's last
 *  review (kbStaleFlags_'s rule). No rep names — the worklist is about the
 *  text, and it may be committed beside the source. */
function kbHandbookFeedbackRows_(sections, feedback, comments) {
  const by = {};
  sections.forEach(function (s) {
    by[s.id] = { id: s.id, title: s.title, department: s.department, sortOrder: Number(s.sortOrder) || 0,
      source: kbManualSourceRef_(s.id), reviewedTs: s.reviewedTs || '',
      helpful: 0, notHelpful: 0, suggest: 0, stale: 0, comments: (comments && comments[s.id]) || 0, open: [] };
  });
  (feedback || []).forEach(function (f) {
    const r = by[f.id];
    if (!r) return;
    if (f.kind === 'helpful') { r.helpful++; return; }
    if (f.kind === 'notHelpful') { r.notHelpful++; return; }
    if (!KB_FEEDBACK_NOTED[f.kind]) return;
    if (r.reviewedTs && String(f.ts) <= r.reviewedTs) return;   // a later review closed it
    r[f.kind === 'suggest' ? 'suggest' : 'stale']++;
    r.open.push(String(f.ts).substring(0, 10) + ' · ' + (f.kind === 'suggest' ? 'suggested edit' : 'out of date') +
      ' · ' + (String(f.note || '').replace(/\s+/g, ' ').trim() || '(no note)'));
  });
  return Object.keys(by).map(function (k) { return by[k]; }).sort(function (a, b) {
    return String(a.department).localeCompare(String(b.department)) || (a.sortOrder - b.sortOrder) ||
      String(a.title).localeCompare(String(b.title));
  });
}

/** The export's reads (read-only — kept out of the export so the function
 *  that writes the new Sheet never holds the KB tab, M5b-I2): the handbook's
 *  sections from the KB tab, and the KbFeedback tail with where it starts. */
function kbHandbookFeedbackInputs_() {
  const ss = getKbSS_();
  const ssTz = ss.getSpreadsheetTimeZone();
  const kbSheet = getOrCreateKbSheet_();
  const last = kbSheet.getLastRow();
  const all = last >= 2 ? kbSheet.getRange(2, 1, last - 1, KB_HEADERS.length).getValues() : [];
  const sections = [];
  all.forEach(function (r) {
    const id = String(r[KB.ID] || '').trim();
    if (!KB_MANUAL_ID_RE.test(id)) return;
    sections.push({ id: id, title: String(r[KB.TITLE] || ''), department: String(r[KB.DEPARTMENT] || ''),
      sortOrder: r[KB.SORT_ORDER], reviewedTs: kbCellTs_(r[KB.REVIEWED_AT], ssTz) });
  });
  const fbSheet = ss.getSheetByName(KB_FEEDBACK_TAB);
  const feedback = [];
  let windowFrom = '', truncated = false;
  if (fbSheet && fbSheet.getLastRow() >= 2) {
    const fl = fbSheet.getLastRow();
    const start = Math.max(2, fl - KB_FEEDBACK_MAX_SCAN + 1);
    truncated = start > 2;
    const data = fbSheet.getRange(start, 1, fl - start + 1, KB_FEEDBACK_HEADERS.length).getValues();
    data.forEach(function (d, i) {
      const ts = kbCellTs_(d[KBF.TS], ssTz);
      if (i === 0) windowFrom = ts.substring(0, 10);
      feedback.push({ ts: ts, id: String(d[KBF.ITEM_ID] || '').trim(), kind: String(d[KBF.KIND] || ''), note: d[KBF.NOTE] });
    });
  }
  return { sections: sections, feedback: feedback, windowFrom: windowFrom, truncated: truncated };
}

const KB_HANDBOOK_FEEDBACK_HEADERS = ['Section', 'Chapter', 'Source', 'Id', 'Open suggestions', 'Open out of date',
  'Helpful', 'Not helpful', 'Comments', 'Last reviewed', 'Open items'];

/** Admin — export the handbook's feedback to a new Google Sheet, shared with
 *  the caller. Admin-gated before any read (the import's gate: whoever imports
 *  the handbook is whoever acts on what it says). Read-only on the stores; the
 *  audit row carries counts only. The feedback tab is read over its bounded
 *  tail, and the About tab says so when the tail did not reach its first row. */
function exportHandbookFeedback() {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    const inp = kbHandbookFeedbackInputs_();
    const sections = inp.sections, feedback = inp.feedback, windowFrom = inp.windowFrom, truncated = inp.truncated;
    if (!sections.length) return { error: 'The handbook has not been imported, so there is no feedback to export.' };
    // A read failure throws to the catch below — an {error}, never an export
    // that reads as "no feedback" (g53).
    const cc = kbCommentCounts_();
    if (cc.unavailable) return { error: 'Could not read the handbook comments, so the export would be incomplete. Try again.' };
    const rows = kbHandbookFeedbackRows_(sections, feedback, cc.map);
    const data = rows.map(function (r) {
      return [r.title, r.department, r.source, r.id, r.suggest, r.stale, r.helpful, r.notHelpful, r.comments,
        r.reviewedTs.substring(0, 10), r.open.join('\n')];
    });
    const openCount = rows.reduce(function (n, r) { return n + r.open.length; }, 0);
    const stamp = fmtDate_(new Date()).replace(/-/g, '') + '_' + fmtTime_(new Date()).replace(/:/g, '');
    const name = 'Handbook feedback (' + stamp + ')';
    const newSs = createPinnedSpreadsheet_(name);   // pins tz + locale (H-2/M-14)
    const sh = newSs.getActiveSheet();
    sh.setName('Feedback');
    const H = KB_HANDBOOK_FEEDBACK_HEADERS;
    if (data.length + 1 > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), data.length + 1 - sh.getMaxRows());   // g145: a new sheet is a fixed grid
    sh.getRange(1, 1, 1, H.length).setValues(sheetSafeRows_([H])).setFontWeight('bold');
    // The section title and the reps' notes are text: '@' cells, written raw (g144).
    const TEXT_IDX = [0, 1, 2, 3, 10];
    TEXT_IDX.forEach(function (c) { sh.getRange(2, c + 1, data.length, 1).setNumberFormat('@'); });
    sh.getRange(2, 1, data.length, H.length).setValues(sheetTextRows_(data, TEXT_IDX));
    sh.setFrozenRows(1);
    const about = newSs.insertSheet('About');
    const aboutRows = [
      ['Exported', fmtDate_(new Date()) + ' ' + fmtTime_(new Date())],
      ['Sections', String(rows.length)],
      ['Open items', String(openCount)],
      ['Feedback read from', truncated ? (windowFrom + ' — the newest ' + KB_FEEDBACK_MAX_SCAN + ' rows; older votes are not counted') : 'the first row'],
      ['Open', 'A suggestion or out-of-date flag raised after the section was last reviewed. Importing a section whose text changed counts as its review.'],
      ['Worklist', 'File → Download → CSV of the Feedback tab, then: python3 manual/feedback_report.py <file>.csv > feedback.md'],
    ];
    about.getRange(1, 1, aboutRows.length, 2).setNumberFormat('@').setValues(sheetTextRows_(aboutRows));
    SpreadsheetApp.flush();
    try {
      const owner = String(Session.getEffectiveUser().getEmail() || '').toLowerCase();
      if (emp.email && String(emp.email).toLowerCase() !== owner) newSs.addEditor(emp.email);
    } catch (shareErr) { console.warn('Handbook feedback export share failed: ' + shareErr.message); }
    writeAuditLog_(emp, 'KbHandbookFeedbackExport', '', '', false, 0,
      'sections=' + rows.length + '; open=' + openCount + (truncated ? '; truncated=1' : '') + ' → ' + newSs.getId(), emp.email);
    return { success: true, url: newSs.getUrl(), fileName: name, sections: rows.length, open: openCount,
      truncated: truncated, windowFrom: truncated ? windowFrom : '' };
  } catch (err) { return { error: err.message }; }
}

// ── KB Phase 2 — Google-Doc → markdown article converter ───────────────────
// Per-item, review-before-save migration off Drive embeds: kbConvertDriveDoc
// reads a Google Doc via DocumentApp and emits ONLY the markdown subset kbMd_
// renders (headings, bold/italic, links, ul/ol, hr, paragraphs). The result is
// returned to the editor for the manager to REVIEW (live preview) — nothing is
// saved until they press Save (the existing kbSaveItem path), and the Drive
// file is never modified. A blind "convert all embeds" batch was deliberately
// NOT built: unreviewed conversions could silently replace working embeds with
// degraded articles (images/tables don't survive).
//
// The walker compares String(getType()) / String(getHeading()) /
// String(getGlyphType()) against enum NAMES (DocumentApp enums stringify to
// their names) so the Node harness can drive it with plain-object stubs —
// see the "kb — Doc→markdown converter" tests in test/client/run.js.
/** PURE: unique {fileId, ord} refs from kbdoc image tokens in an article body. */
function kbExtractDocImageRefs_(bodyMd) {
  const out = [];
  const seen = {};
  const re = /!\[[^\]]*\]\(kbdoc:([a-zA-Z0-9_-]+):(\d+)\)/g;
  let m;
  while ((m = re.exec(String(bodyMd || ''))) !== null) {
    const key = m[1] + ':' + m[2];
    if (seen[key]) continue;
    seen[key] = true;
    out.push({ fileId: m[1], ord: parseInt(m[2], 10) });
  }
  return out;
}
/** PURE: swap each kbdoc image token via resolve(fileId, ord) → a URL (or a
 *  `kbimg:` key). null / a throwing resolver degrades that token to the italic
 *  placeholder; the caller reports `failed` as a warning. DRV-3 (cycle 23
 *  Batch 12): a resolver that returns `{ keep: true }` leaves the token AS IT
 *  IS (counted in `kept`) — a failure a later save can retry (the Doc did not
 *  open, the store failed, the image is over the size limit) must not throw
 *  away the only record of which Doc image belonged there (DRV-5's rule). */
function kbReplaceDocImageTokens_(bodyMd, resolve) {
  let failed = 0, kept = 0;
  const out = String(bodyMd || '').replace(
    /!\[([^\]]*)\]\(kbdoc:([a-zA-Z0-9_-]+):(\d+)\)/g,
    function (whole, alt, fileId, ordStr) {
      let url = null;
      try { url = resolve(fileId, parseInt(ordStr, 10)); } catch (e) { url = null; }
      if (url && typeof url === 'object' && url.keep) { kept++; return whole; }
      if (!url) { failed++; return '*[image — see the original Doc]*'; }
      return '![' + alt + '](' + url + ')';
    });
  return { bodyMd: out, failed: failed, kept: kept };
}
/** Collects a Doc body's INLINE_IMAGE blobs in the SAME walk order the
 *  converter assigns ordinals: paragraph children, document order. Drawings
 *  and images inside tables/list items are never tokenized, so they are not
 *  collected either — the two walks MUST stay mirrored or ordinals drift and
 *  the wrong image exports. 1-based ordinal ord reads blobs[ord-1]. */
function kbCollectDocInlineImages_(body, cap) {
  const blobs = [];
  const n = body.getNumChildren();
  for (let i = 0; i < n && blobs.length < cap; i++) {
    const el = body.getChild(i);
    if (String(el.getType()) !== 'PARAGRAPH') continue;
    const m = el.getNumChildren();
    for (let c = 0; c < m && blobs.length < cap; c++) {
      const child = el.getChild(c);
      if (String(child.getType()) !== 'INLINE_IMAGE') continue;
      blobs.push(child.getBlob());
    }
  }
  return blobs;
}
/** KB Images folder: Script Property first, else create + share domain-link-
 *  viewable (so <img> tags render for any signed-in rep) + store the id.
 *  Workspace policy may forbid link sharing — the create still succeeds with
 *  a console warning, and the readers recover on their own: a blocked
 *  thumbnail is refetched through kbGetImageData (scoped to this folder) and
 *  rendered as a data URL, so manual sharing is an optimization, not a
 *  requirement. */
function getOrCreateKbImagesFolder_() {
  const props = PropertiesService.getScriptProperties();
  const id = String(props.getProperty(KB_IMAGES_FOLDER_PROP) || '').trim();
  let openErr = '';
  if (id) {
    try { return DriveApp.getFolderById(id); }
    catch (e) {
      // Operator 2026-09-09: this catch swallowed the reason entirely, so the
      // caller's warning could only ever report the CREATE error — a trashed
      // folder, a revoked share and a missing Drive scope all read alike, and
      // the message said "open or create" while describing only the second
      // half. Carry the reason into the throw (INV-187).
      openErr = KB_IMAGES_FOLDER_PROP + ' is set to ' + id + ' but that folder could not be opened (' + e.message + ')';
      // DRV-4 (cycle 23): replace the folder ONLY when Drive says it is gone.
      // A disabled service, a timeout or a quota also landed here, and the
      // replacement (had the create succeeded) re-pointed the property and
      // stranded every image already in the real folder — the reader's
      // fallback is scoped to the folder the property names.
      if (driveDisabledError_(e.message)) throw new Error(openErr + ' \u2014 ' + DRIVE_DISABLED_MSG);
      if (!driveItemGoneError_(e.message)) {
        throw new Error(openErr + ' \u2014 not replaced: Drive did not say the folder is gone, so the property is left as it is. Try again shortly.' +
          (driveScopeError_(e.message) ? ' \u2014 ' + DRIVE_REAUTH_HINT : ''));
      }
      console.warn('KB Images: ' + openErr + ' — creating a replacement.');
    }
  }
  let folder;
  try { folder = DriveApp.createFolder('KB Images'); }
  catch (e) {
    const hint = driveDisabledError_(e.message) ? ' \u2014 ' + DRIVE_DISABLED_MSG
      : driveScopeError_(e.message) ? ' — ' + DRIVE_REAUTH_HINT : '';
    throw new Error((openErr
      ? openErr + '; creating a replacement also failed: ' + e.message
      : KB_IMAGES_FOLDER_PROP + ' is not set, and the folder could not be created: ' + e.message) + hint);
  }
  try { folder.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); }
  catch (e) { console.warn('KB Images folder sharing failed (' + e.message + ') — images may not render for reps until shared.'); }
  props.setProperty(KB_IMAGES_FOLDER_PROP, folder.getId());
  return folder;
}
/** Resolves kbdoc image tokens at SAVE time. DRV-3 (cycle 23 Batch 12): the
 *  images are STORED IN THE KbImages TAB (kbImagesStoreLocked_), not exported
 *  to a Drive folder — the domain disables Apps Script's Drive. The Doc is read
 *  through DocumentApp OUTSIDE any lock; the store takes the lock for its one
 *  append. A token becomes `kbimg:<key>`. What a later save can fix KEEPS its
 *  token (pending, named): the Doc did not open, the store failed, or the image
 *  is over KB_IMAGE_MAX_BYTES. Only an image the Doc does not have, or a type
 *  that can never be stored, becomes the placeholder. Never throws. */
function kbResolveDocImages_(bodyMd) {
  const refs = kbExtractDocImageRefs_(bodyMd);
  if (refs.length === 0) return { bodyMd: bodyMd, exported: 0, warnings: [] };
  const warnings = [];
  const blobsByDoc = {};   // fileId → blobs[] | null (Doc unreachable)
  const keyByRef = {}, keep = {}, items = [];
  refs.forEach(function (ref) {
    const rk = ref.fileId + ':' + ref.ord;
    if (!(ref.fileId in blobsByDoc)) {
      try {
        blobsByDoc[ref.fileId] = kbCollectDocInlineImages_(DocumentApp.openById(ref.fileId).getBody(), KB_DOC_IMAGE_CAP);
      } catch (e) {
        blobsByDoc[ref.fileId] = null;
        warnings.push('Could not open the source Doc to store its image(s): ' + e.message + ' \u2014 kept as pending; save again to retry.');
      }
    }
    const blobs = blobsByDoc[ref.fileId];
    if (!blobs) { keep[rk] = 1; return; }
    if (ref.ord < 1 || ref.ord > blobs.length) return;   // the Doc has no such image: placeholder
    let it;
    try {
      const blob = blobs[ref.ord - 1];
      it = kbImageItem_(blob.getContentType(), Utilities.base64Encode(blob.getBytes()), 'doc', kbSha256Hex_);
    } catch (e) { it = { error: e.message, retry: true }; }
    if (it.error) {
      if (it.tooLarge || it.retry) {
        keep[rk] = 1;
        warnings.push('Image ' + ref.ord + ' is ' + it.error + (it.tooLarge ? ' \u2014 shrink it in the Doc and save again' : ' \u2014 save again to retry') + ' (kept as pending).');
      } else {
        warnings.push('Image ' + ref.ord + ' is ' + it.error + ' \u2014 it cannot be stored; left as a placeholder.');
      }
      return;
    }
    keyByRef[rk] = it.key;
    items.push(it);
  });
  let stored = 0;
  if (items.length) {
    try { stored = kbImagesStoreLocked_(items).stored; }
    catch (e) {
      warnings.push('The image(s) could not be stored: ' + e.message + ' \u2014 kept as pending; save again to retry.');
      Object.keys(keyByRef).forEach(function (k) { keep[k] = 1; delete keyByRef[k]; });
    }
  }
  const r = kbReplaceDocImageTokens_(bodyMd, function (fileId, ord) {
    const rk = fileId + ':' + ord;
    if (keyByRef[rk]) return 'kbimg:' + keyByRef[rk];
    if (keep[rk]) return { keep: true };
    return null;
  });
  if (r.failed > 0) warnings.push(r.failed + ' image token(s) could not be resolved \u2014 left as placeholders.');
  const out = { bodyMd: r.bodyMd, exported: stored, warnings: warnings };
  if (r.kept) out.pending = r.kept;
  return out;
}
/** PURE: parse a data:image/…;base64,… URL → { contentType, base64 } or null.
 *  The whitelist check happens at the caller (this just shape-parses). */
function kbParseImageDataUrl_(dataUrl) {
  const m = String(dataUrl || '').match(/^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+\/=\s]+)$/i);
  if (!m) return null;
  return { contentType: m[1].toLowerCase(), base64: m[2].replace(/\s+/g, '') };
}
/** ADMIN-gated (`emp.isAdmin`) — the KB editor is admin-only in the code,
 *  whatever INV-02 says about the tier (F-26). DRV-3 (cycle 23 Batch 12):
 *  validates the data URL (type whitelist, the request cap, then the
 *  KB_IMAGE_MAX_BYTES store cap — the client downscales before it sends),
 *  stores it in the KbImages tab under the script lock (a shared tab now, not
 *  a Drive file — g17), audits a PHI-free KbImageUpload row, and returns the
 *  `kbimg:` token the editor inserts. The same bytes twice are one row set. */
function kbUploadImage(dataUrl) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { success: false, error: 'Admin access required.' };
    const raw = String(dataUrl || '');
    if (raw.length > KB_IMG_UPLOAD_MAX_CHARS) {
      return { success: false, error: 'Image too large (max ' + (KB_IMAGE_MAX_BYTES / 1048576) + ' MB) \u2014 crop or downscale the screenshot.' };
    }
    const parsed = kbParseImageDataUrl_(raw);
    if (!parsed || KB_IMG_UPLOAD_TYPES.indexOf(parsed.contentType) < 0) {
      return { success: false, error: 'Paste a PNG/JPEG/GIF/WebP image.' };
    }
    const it = kbImageItem_(parsed.contentType, parsed.base64, 'paste', kbSha256Hex_);
    if (it.error) return { success: false, error: 'Image is ' + it.error + ' \u2014 crop or downscale the screenshot.' };
    const r = kbImagesStoreLocked_([it]);
    writeAuditLog_(emp, 'KbImageUpload', '', '', false, 0,
      'key=' + it.key + '; type=' + it.contentType + '; bytes=' + it.bytes + (r.reused ? '; reused' : ''), emp.email);
    return { success: true, key: it.key, token: 'kbimg:' + it.key };
  } catch (err) { return { success: false, error: err.message }; }
}
/** Rep-callable, READ-ONLY, folder-scoped. Returns one KB image as a data URL.
 *  THE SCOPE CHECK IS THE SECURITY BOUNDARY: the file's parents must include
 *  the KB Images folder (Script Property KB_IMAGES_FOLDER_ID). Without it,
 *  this endpoint would let any signed-in employee read ANY Drive file the
 *  deployer's account can open, by id — so an unset property, a file outside
 *  the folder, or an unreadable file all return the same generic refusal
 *  (existence never leaks). No ScriptLock: a read-only Drive fetch must not
 *  queue punch/note writes (the kbUploadImage no-lock reasoning). Type
 *  whitelist + size cap mirror the upload path — anything legitimately in the
 *  folder passes; anything odd degrades to the alt text the reader already
 *  shows. */
function kbGetImageData(fileId) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    fileId = String(fileId || '').trim();
    if (!/^[a-zA-Z0-9_-]{10,}$/.test(fileId)) return { error: 'Not available.' };
    const folderId = PropertiesService.getScriptProperties().getProperty(KB_IMAGES_FOLDER_PROP);
    if (!folderId) return { error: 'Not available.' };
    let file;
    try { file = DriveApp.getFileById(fileId); }
    catch (e) { return { error: 'Not available.' }; }
    let inKbFolder = false;
    const parents = file.getParents();
    while (parents.hasNext()) {
      if (parents.next().getId() === folderId) { inKbFolder = true; break; }
    }
    if (!inKbFolder) return { error: 'Not available.' };
    const blob = file.getBlob();
    const contentType = String(blob.getContentType() || '').toLowerCase();
    if (KB_IMG_UPLOAD_TYPES.indexOf(contentType) < 0) return { error: 'Not available.' };
    const bytes = blob.getBytes();
    if (bytes.length > KB_IMG_FETCH_MAX_BYTES) return { error: 'Not available.' };
    return { success: true, dataUrl: 'data:' + contentType + ';base64,' + Utilities.base64Encode(bytes) };
  } catch (err) { return { error: 'Not available.' }; }
}
/** PURE: great-circle miles between two lat/lng points (haversine). */
function kbHaversineMiles_(lat1, lon1, lat2, lon2) {
  const R = 3958.8;                        // mean Earth radius, miles
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.sqrt(Math.min(1, a)));
}
/** One geocode through the free built-in service. null when nothing matched;
 *  `{ unavailable }` when the SERVICE failed (F-15); `{ partial, formatted }`
 *  when the only match is partial (K5 — the geocoder guessed); otherwise the
 *  place.
 *
 *  ELIG added `state`, and WHERE it comes from is the point: the geocoder's
 *  own `administrative_area_level_1` short name, never a string-parse of
 *  `formatted_address`. Reading "TX" out of "123 Main St, Dallas, TX 75201,
 *  USA" works until an address formats differently — a military address, a
 *  PO box, a territory — and then it fails SILENTLY, which for an eligibility
 *  check means a confident wrong answer. Absent components → state '' , which
 *  every caller must treat as "could not determine", not as "not eligible". */
function kbGeocodeOne_(addr) {
  try {
    const res = Maps.newGeocoder().setRegion('us').geocode(addr);
    // F-15 (2026-09-17): a non-OK status that is NOT "no such place" — the
    // daily quota (OVER_QUERY_LIMIT), REQUEST_DENIED, a service error, or a
    // throw ("Service invoked too many times") — used to collapse to null, and
    // every caller told the rep the ADDRESS was wrong. It was not. Report the
    // service failure as its own shape; callers treat `unavailable` as
    // "could not check", never as "not found" (g02/g114).
    const status = String((res && res.status) || 'NO_RESPONSE');
    if (status !== 'OK' && status !== 'ZERO_RESULTS') return { unavailable: true, status: status };
    if (status !== 'OK' || !res.results || !res.results.length) return null;
    const r = res.results[0];
    if (!r.geometry || !r.geometry.location) return null;
    // K5 (cycle 22): a PARTIAL match is the geocoder guessing. "500 Main St,
    // Irving TX 750" resolves to SOMEWHERE — often the city centre — and a
    // distance measured from there answers a different question than the one
    // asked. Not found and partly found are different answers (g128), so it
    // comes back as its own shape and the caller asks for a fuller address.
    if (r.partial_match) return { partial: true, formatted: String(r.formatted_address || '') };
    let state = '', city = '', country = '', borough = '', hood = '';
    const comps = r.address_components || [];
    for (let i = 0; i < comps.length; i++) {
      const types = comps[i].types || [];
      // KB2-3 (cycle 23): the COUNTRY, read rather than assumed — `setRegion('us')`
      // only BIASES the search. Additive: the map block's callers read lat/lng.
      if (!country && types.indexOf('country') >= 0) country = String(comps[i].short_name || '').trim().toUpperCase();
      if (!state && types.indexOf('administrative_area_level_1') >= 0) {
        state = String(comps[i].short_name || '').trim().toUpperCase();
      }
      // `locality` is the city proper. `postal_town` is its counterpart where
      // the geocoder does not emit one; a rural address may have neither, and
      // '' is then the honest answer — the caller must treat it as "could not
      // determine", never as "no match in the city list".
      if (!city && (types.indexOf('locality') >= 0 || types.indexOf('postal_town') >= 0)) {
        city = String(comps[i].long_name || '').trim();
      }
      // B2 (operator 2026-10-27): where there is NO city — every Queens and
      // Brooklyn address — the borough, else the neighborhood, stands in, and
      // `cityFrom` says which, so the matcher and the rep both know it is not
      // the city proper. A city proper always wins.
      if (!borough && types.indexOf('sublocality_level_1') >= 0) borough = String(comps[i].long_name || '').trim();
      if (!hood && types.indexOf('neighborhood') >= 0) hood = String(comps[i].long_name || '').trim();
    }
    let cityFrom = '';
    if (!city && borough) { city = borough; cityFrom = 'borough'; }
    else if (!city && hood) { city = hood; cityFrom = 'neighborhood'; }
    // I1: the match's own TYPES (street_address, premise, locality, …) ride
    // along, so a caller can tell a street address from an area — additive.
    return { lat: r.geometry.location.lat, lng: r.geometry.location.lng,
      formatted: String(r.formatted_address || ''), state: state, city: city, cityFrom: cityFrom, country: country,
      types: (r.types || []).slice(0, 8).map(String) };
  } catch (e) { return { unavailable: true, status: 'ERROR', message: String((e && e.message) || e) }; }
}
/** PURE (Node-pinned) — KB2-3 (cycle 23): a geocode whose COUNTRY is known and
 *  is neither the US nor Puerto Rico (the one territory US_STATE_CODES carries,
 *  which the geocoder reports as its own country). Named EXPLICITLY, never by
 *  looking the country up in US_STATE_CODES: Canada's ISO code is "CA", which
 *  is California there. A geocode with no country component is not called
 *  foreign — that is not evidence. */
const KB_GEO_US_COUNTRIES = ['US', 'PR'];
function kbGeoOutsideUs_(g) {
  const c = String((g && g.country) || '').trim().toUpperCase();
  return !!c && KB_GEO_US_COUNTRIES.indexOf(c) < 0;
}
/** KB2-3 — the ONE message for an address outside the US. It names no part of
 *  the address: this text can reach the shared error beacon (g146). */
function kbGeoOutsideUsMsg_() {
  return 'That address is outside the US — the delivery and pricing rules cover US addresses only. Check the address, or ask a manager.';
}
/** K5 (cycle 22) — the ONE message for a partial geocode: the address only
 *  partly matched, so no distance is measured from Google's guess. */
function kbGeocodePartialMsg_(g) {
  return 'That address only partly matched' + (g && g.formatted ? ' (the closest place found was "' + g.formatted + '")' : '') +
    ' — add the street number and city, or use a 5-digit ZIP code.';
}
/** F-15 — the ONE message for a geocoder service failure, shared by every
 *  caller so "the service is down" never reads as "your address is wrong". */
function kbGeocodeUnavailableMsg_(g) {
  return 'The address service could not be reached (' + String((g && g.status) || 'unavailable') +
    ') — this is not a problem with the address. Try again in a minute; if it persists, the daily lookup quota may be spent.';
}

/** Geocode a list of addresses through the permanent hashed-coordinate cache.
 *
 *  Extracted from kbMapDistances so ELIG's warehouse lookup shares ONE cache
 *  rather than opening a second one with its own hygiene rules — two caches of
 *  the same coordinates is two things to keep bounded, and the second would be
 *  the one nobody remembered to bound. Entries are keyed by an address HASH and
 *  hold lat/lng only; the CALLER'S query is never stored (kbMapDistances says
 *  why, and that stays true here).
 *
 *  Returns an array positionally matching `addrs`, with null where a geocode
 *  was unavailable. */
function kbGeocodeCached_(addrs) {
  const props = PropertiesService.getScriptProperties();
  let cache = {};
  try { cache = JSON.parse(props.getProperty(KB_MAP_GEOCODE_CACHE_PROP) || '{}') || {}; } catch (e) { cache = {}; }
  if (typeof cache !== 'object' || Array.isArray(cache)) cache = {};
  const fresh = {};
  let dirty = false;
  const out = addrs.map(function (a) {
    if (!a) return null;
    const key = kbMapCacheKey_(a);
    const hit = cache[key];
    if (hit && isFinite(hit.lat) && isFinite(hit.lng)) return hit;
    const geo = kbGeocodeOne_(a);
    if (geo && geo.unavailable) return null;   // F-15: a service failure is "not placed", never cached, never a coordinate
    if (geo && geo.partial) return null;       // K5: a warehouse the geocoder could only GUESS at is not placed either
    if (geo) { cache[key] = fresh[key] = { lat: geo.lat, lng: geo.lng }; dirty = true; }
    return geo;
  });
  if (dirty) {
    try {
      if (Object.keys(cache).length > KB_MAP_GEOCODE_CACHE_MAX) cache = fresh;
      // Q1 — and the cache self-resets on BYTES, not only on entry count: 200
      // entries of {lat,lng} keyed by hash sit on the order of the 9KB cap.
      // Over the cap it falls back to THIS run's addresses, then to nothing.
      const freshStr = JSON.stringify(fresh);
      propSetBounded_(KB_MAP_GEOCODE_CACHE_PROP, JSON.stringify(cache), { mode: 'degrade',
        shrink: function (str) { return str !== freshStr && Object.keys(fresh).length ? freshStr : null; } });
    } catch (e) { /* best-effort — a lost cache write only costs quota later */ }
  }
  return out;
}
function kbMapCacheKey_(addr) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(addr).toLowerCase()));
}
/** Rep-callable, read-only, bounded. `addresses` are the article's own wh|
 *  lines (client-supplied but only ever geocoded + measured — nothing is
 *  written per-address beyond the coordinate cache, which stores lat/lng
 *  keyed by an address HASH, never the query). No ScriptLock — read-only
 *  apart from the best-effort cache property write. */
function kbMapDistances(query, addresses) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    query = String(query || '').trim();
    if (query.length < 3 || query.length > KB_MAP_QUERY_MAX) {
      return { error: 'Enter a ZIP code or city (3–' + KB_MAP_QUERY_MAX + ' characters).' };
    }
    if (!Array.isArray(addresses) || !addresses.length) return { error: 'No warehouses to measure.' };
    const addrs = addresses.slice(0, KB_MAP_MAX_WH)
      .map(function (a) { return String(a || '').trim().substring(0, KB_MAP_QUERY_MAX); });
    // Warehouse geocodes: the permanent Script-Property cache, shared with the
    // ELIG radius check through kbGeocodeCached_.
    const whGeo = kbGeocodeCached_(addrs);
    // The QUERY geocode: computed, used, returned — deliberately never stored.
    const qGeo = kbGeocodeOne_(query);
    if (qGeo && qGeo.unavailable) return { error: kbGeocodeUnavailableMsg_(qGeo) };   // F-15: the service, not the address
    if (qGeo && qGeo.partial) return { error: kbGeocodePartialMsg_(qGeo) };            // K5
    if (!qGeo) return { error: 'Could not find that location — try a 5-digit ZIP code.' };
    const results = whGeo.map(function (g, i) {
      if (!g) return { i: i, miles: null };
      return { i: i, miles: Math.round(kbHaversineMiles_(qGeo.lat, qGeo.lng, g.lat, g.lng) * 10) / 10 };
    });
    return { success: true, formatted: qGeo.formatted, results: results };
  } catch (err) { return { error: 'Lookup failed — try again.' }; }
}
/** PURE: whitelist-validate raw client facets against the server-side
 *  vocabularies. Anything not in the vocab is DROPPED (never an error), so
 *  the result can only contain values the server already knows — the vendor
 *  payload is enum-only by construction (INV-119). Matching is
 *  case-insensitive; the canonical (vocab) casing is returned. Tags dedupe
 *  and cap at 8. */
function kbAiSanitizeFacets_(facets, vocab) {
  facets = facets || {}; vocab = vocab || {};
  const out = { department: '', updateType: '', flagType: '', tags: [] };
  const deptIn = String(facets.department || '').trim().toLowerCase();
  (vocab.departments || []).forEach(function (d) {
    if (deptIn && String(d).trim().toLowerCase() === deptIn) out.department = String(d);
  });
  const updIn = String(facets.updateType || '').trim().toLowerCase();
  (vocab.updateTypes || []).forEach(function (u) {
    if (updIn && String(u).trim().toLowerCase() === updIn) out.updateType = String(u);
  });
  const flagIn = String(facets.flagType || '').trim().toLowerCase();
  if ((vocab.flagTypes || []).indexOf(flagIn) >= 0) out.flagType = flagIn;
  const known = {};
  (vocab.tags || []).forEach(function (t) { known[String(t).trim().toLowerCase()] = true; });
  const seen = {};
  (Array.isArray(facets.tags) ? facets.tags : []).forEach(function (t) {
    const tag = String(t || '').trim().toLowerCase();
    if (tag && known[tag] && !seen[tag] && out.tags.length < 8) { seen[tag] = true; out.tags.push(tag); }
  });
  return out;
}
/** PURE: canonical, order-insensitive serialization of sanitized facets —
 *  the cache-key payload (and the client's collapse-after-seen key). Tags
 *  sort; casing lowers; empty facets are omitted. */
function kbAiCanonicalFacets_(clean) {
  clean = clean || {};
  const parts = [];
  if (clean.department) parts.push('dept=' + String(clean.department).toLowerCase());
  if (clean.updateType) parts.push('update=' + String(clean.updateType).toLowerCase());
  if (clean.flagType) parts.push('flag=' + String(clean.flagType).toLowerCase());
  const tags = (clean.tags || []).map(function (t) { return String(t).toLowerCase(); }).sort();
  if (tags.length) parts.push('tags=' + tags.join(','));
  return parts.join('|');
}
/** PURE (KB-2, cycle 23): what the AuditLog row says about the facets —
 *  how many of each kind, never a value. */
function kbAiFacetCounts_(clean) {
  clean = clean || {};
  return 'dept:' + (clean.department ? 1 : 0) + ',update:' + (clean.updateType ? 1 : 0) +
    ',flag:' + (clean.flagType ? 1 : 0) + ',tags:' + ((clean.tags || []).length);
}
/** PURE: search-query terms derived from sanitized facets — feeds the
 *  existing section search (kebab-case tags split into words). */
function kbAiQueryTerms_(clean) {
  clean = clean || {};
  const parts = [];
  if (clean.updateType) parts.push(String(clean.updateType));
  (clean.tags || []).forEach(function (t) { parts.push(String(t).replace(/-/g, ' ')); });
  if (clean.flagType) parts.push(String(clean.flagType));
  if (clean.department) parts.push(String(clean.department));
  return parts.join(' ').trim();
}
/** PURE: assemble the vendor prompt from sanitized facets + KB chunks ONLY.
 *  Deliberately takes no other inputs (INV-119) — there is no parameter
 *  through which free-typed note text could reach the payload. */
function kbAiBuildPrompt_(clean, chunks) {
  const facetLines = [];
  if (clean.department) facetLines.push('Department: ' + clean.department);
  if (clean.updateType) facetLines.push('Update type: ' + clean.updateType);
  if (clean.flagType) facetLines.push('Flag: ' + clean.flagType);
  if (clean.tags && clean.tags.length) facetLines.push('Tags: ' + clean.tags.join(', '));
  let excerpts = '';
  (chunks || []).forEach(function (c, i) {
    excerpts += '\n--- Excerpt ' + (i + 1) + ' — "' + c.title + '"' +
      (c.heading ? ' § "' + c.heading + '"' : '') + ' ---\n' + c.chunkMd + '\n';
  });
  return {
    system: 'You are a concise assistant for a medical-supply customer-service team’s internal knowledge base. ' +
      'You receive call attributes (enums only) and excerpts from the team’s own reference articles. ' +
      'Write 2-4 short sentences of practical guidance for the rep handling this kind of call, based ONLY on the excerpts. ' +
      'If the excerpts do not cover the situation, reply with exactly: NOT_COVERED. ' +
      'Plain text only — no markdown, no preamble.',
    user: 'Call attributes:\n' + facetLines.join('\n') + '\n\nReference excerpts:\n' + excerpts,
  };
}
/** Script-Property-backed runtime config. The API key is the only secret;
 *  model + daily cap are Admin-adjustable (saveKbAiSettings). */
function getKbAiConfig_() {
  const props = PropertiesService.getScriptProperties();
  const cap = parseFloat(props.getProperty('KB_AI_DAILY_CAP'));
  return {
    apiKey: props.getProperty('KB_AI_API_KEY') || '',
    model: String(props.getProperty('KB_AI_MODEL') || KB_AI_DEFAULT_MODEL),
    dailyCap: (isFinite(cap) && cap >= 0) ? cap : KB_AI_DEFAULT_DAILY_CAP,
  };
}
function kbAiGeneration_() {
  try { return PropertiesService.getScriptProperties().getProperty(KB_AI_GEN_PROP) || '0'; }
  catch (_) { return '0'; }
}
/** Today's org-wide vendor spend — {date, usd, calls}; resets on date roll. */
function kbAiReadSpend_() {
  const today = fmtDate_(new Date());
  try {
    const raw = PropertiesService.getScriptProperties().getProperty(KB_AI_SPEND_PROP);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && o.date === today) return { date: today, usd: Number(o.usd) || 0, calls: Number(o.calls) || 0 };
    }
  } catch (_) {}
  return { date: today, usd: 0, calls: 0 };
}
/** Atomically applies a spend delta under a brief lock: usdDelta (clamped so
 *  the counter never goes negative) and callDelta. Used for reconcile
 *  (actualCost − reserve, +1 call) and refund (−reserve, 0 calls). On lock
 *  contention the write still applies best-effort — the cap is a soft budget
 *  guard, and the vendor-console hard spend cap is the backstop (set one
 *  there too). */
function kbAiApplySpend_(usdDelta, callDelta) {
  const lock = LockService.getScriptLock();
  let locked = false;
  try { locked = lock.tryLock(3000); } catch (_) {}
  try {
    const s = kbAiReadSpend_();
    s.usd = Math.max(0, s.usd + usdDelta);
    s.calls += (callDelta || 0);
    propSetBounded_(KB_AI_SPEND_PROP, JSON.stringify(s), { mode: 'degrade', shrink: function () { return null; } });   // Q1 — a three-field counter; unreachable, so a reset is the only degrade
  } catch (e) {
    // F2 — surface the degradation: if this write fails the daily spend
    // counter freezes while real spend continues (the soft cap stops
    // counting). Best-effort by design — never block the caller — but log
    // it so the silent drift is visible. The Anthropic-console hard cap is
    // the true backstop.
    console.warn('kbAiApplySpend_ failed (spend counter not updated): ' + (e && e.message));
  }
  finally { if (locked) { try { lock.releaseLock(); } catch (_) {} } }
}
/** L-2 — atomic cap check + reservation. Reads today's spend and, in the SAME
 *  lock, reserves `reserve` USD if under the cap. Returns true if the caller
 *  may proceed (reservation applied), false if the cap is already reached.
 *  Doing the read+check+reserve atomically closes the lost-update window where
 *  several concurrent cache misses each read spend < cap and all call the
 *  vendor before any increment lands. The caller reconciles to the real cost
 *  (or refunds the reservation on a failed/empty call) via kbAiApplySpend_.
 *  On lock contention it fails OPEN (returns true) — matching the prior
 *  best-effort posture; the vendor-console hard cap remains the true backstop. */
function kbAiTryReserveSpend_(cap, reserve) {
  const lock = LockService.getScriptLock();
  let locked = false;
  try { locked = lock.tryLock(3000); } catch (_) {}
  try {
    const s = kbAiReadSpend_();
    if (s.usd >= cap) return false;
    s.usd += reserve;
    propSetBounded_(KB_AI_SPEND_PROP, JSON.stringify(s), { mode: 'degrade', shrink: function () { return null; } });
    return true;
  } catch (_) { return true; }
  finally { if (locked) { try { lock.releaseLock(); } catch (_) {} } }
}
/** Estimated cost (USD) of one call from the response's usage tokens.
 *  Unknown model → most expensive known rates (never undercounts the cap). */
function kbAiEstimateCostUsd_(model, usage) {
  let price = KB_AI_MODEL_PRICES[model];
  if (!price) {
    price = { input: 0, output: 0 };
    Object.keys(KB_AI_MODEL_PRICES).forEach(function (k) {
      price.input = Math.max(price.input, KB_AI_MODEL_PRICES[k].input);
      price.output = Math.max(price.output, KB_AI_MODEL_PRICES[k].output);
    });
  }
  const inTok = (usage && Number(usage.input_tokens)) || 0;
  const outTok = (usage && Number(usage.output_tokens)) || 0;
  return (inTok * price.input + outTok * price.output) / 1e6;
}
/** One UrlFetchApp POST to the Anthropic Messages API. Returns
 *  { text, usage } or null on any failure (the caller degrades to none). */
function kbAiCallVendor_(cfg, prompt) {
  const res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01' },
    payload: JSON.stringify({
      model: cfg.model,
      max_tokens: 400,
      system: prompt.system,
      messages: [{ role: 'user', content: prompt.user }],
    }),
    muteHttpExceptions: true,
  });
  if (res.getResponseCode() !== 200) {
    Logger.log('kbAiCallVendor_ HTTP ' + res.getResponseCode() + ': ' + String(res.getContentText()).substring(0, 300));
    return null;
  }
  const body = JSON.parse(res.getContentText());
  let text = '';
  (body.content || []).forEach(function (b) { if (b && b.type === 'text') text += b.text; });
  return { text: text.trim(), usage: body.usage || {} };
}
/** Rep-callable (requires an enrolled employee), gated by the kbAiGuidance
 *  feature flag (scope both — the server check here is the enforcement).
 *  See the section comment above for the full posture. Never throws to the
 *  client: every failure path returns { none: true, reason }. */
function kbGetFacetGuidance(facets) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp) return { error: 'Not authorized.' };
    if (!getFlag_('kbAiGuidance')) return { none: true, reason: 'disabled' };

    // Vocabularies: departments, update types AND tags are all org config.
    // KB-2 (cycle 23): tags used to be the CALLER's own established tags —
    // free text from the per-rep PHI store, so a tag that was once a patient's
    // surname or member id became "vocabulary" and went to the vendor and the
    // AuditLog. Tags are now the ADMIN's taxonomy only: the tags of the
    // auto-tag rules (Admin → Config → Auto-tag rules, `getAutoTagRules_`),
    // which an admin wrote on purpose and which no rep can add to.
    const updByDept = getUpdateSuggestions_() || {};
    const updateTypes = (CONFIG.CALL_NOTES.UPDATE_SUGGESTIONS_DEFAULT || []).slice();
    Object.keys(updByDept).forEach(function (d) {
      (updByDept[d] || []).forEach(function (u) { if (updateTypes.indexOf(u) < 0) updateTypes.push(u); });
    });
    let adminTags = [];
    try { adminTags = (getAutoTagRules_() || []).map(function (r) { return r.tag; }); } catch (_) {}
    const clean = kbAiSanitizeFacets_(facets, {
      departments: Object.keys(getDepartmentEmails_() || {}),
      updateTypes: updateTypes,
      flagTypes: CN_FLAG_TYPES.concat(['urgent']),
      tags: adminTags,
    });
    // Department alone is too generic to guide on — require a real signal.
    if (!clean.updateType && !clean.flagType && !clean.tags.length) {
      return { none: true, reason: 'no-facets' };
    }

    const canonical = kbAiCanonicalFacets_(clean);
    const cacheKey = KB_AI_CACHE_PREFIX + kbAiGeneration_() + ':' +
      Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, canonical)
        .map(function (b) { return ((b & 0xff) + 0x100).toString(16).substring(1); }).join('');
    const cache = CacheService.getScriptCache();
    try {
      const hit = cache.get(cacheKey);
      if (hit) { const o = JSON.parse(hit); o.cached = true; return o; }
    } catch (_) {}
    const noneOut = function (reason, cacheIt) {
      const o = { none: true, reason: reason, facetHash: canonical };
      if (cacheIt) { try { cache.put(cacheKey, JSON.stringify(o), KB_AI_CACHE_TTL); } catch (_) {} }
      return o;
    };

    // Retrieval over our own KB (the existing section search). A thin match
    // never reaches the vendor — the score floor keeps low-signal facet
    // combos free, and the none is cached so they STAY free. A search ERROR
    // (KB sheet unreachable) is NOT cached — transient outages shouldn't
    // pin a 6h none.
    // F(M-12): publishedOnly — guidance caches org-wide, so retrieval must
    // exclude drafts even when the triggering caller is an admin.
    const search = searchReference(kbAiQueryTerms_(clean), { publishedOnly: true });
    if (search && search.error) return noneOut('search-failed', false);
    const chunks = (((search && search.results) || [])
      .filter(function (r) { return r.type === 'article' && r.chunkMd; })
      .slice(0, KB_AI_MAX_CHUNKS));
    if (!chunks.length || chunks[0].score < KB_AI_SCORE_FLOOR) return noneOut('thin', true);

    const cfg = getKbAiConfig_();
    if (!cfg.apiKey) return noneOut('no-key', false);
    // Atomic cap check + reservation (L-2). Holding the lock across the slow
    // vendor fetch is deliberately avoided (the kbResolveDocImages_ lesson);
    // instead we reserve up front so concurrent misses see the bump, then
    // reconcile to the real cost / refund the reservation below.
    if (!kbAiTryReserveSpend_(cfg.dailyCap, KB_AI_CALL_RESERVE_USD)) return noneOut('cap', false);

    let vendor = null;
    try { vendor = kbAiCallVendor_(cfg, kbAiBuildPrompt_(clean, chunks)); }
    catch (e) { Logger.log('kbGetFacetGuidance vendor: ' + e.message); }
    if (!vendor) { kbAiApplySpend_(-KB_AI_CALL_RESERVE_USD, 0); return noneOut('vendor-failed', false); }

    const cost = kbAiEstimateCostUsd_(cfg.model, vendor.usage);
    kbAiApplySpend_(cost - KB_AI_CALL_RESERVE_USD, 1);
    // KB-2: the shared AuditLog carries COUNTS of facets, never their values —
    // the row records that a guidance call happened and what it cost, and
    // nothing a later vocabulary change could turn into note content.
    writeAuditLog_(emp, 'KbAiGuidance', '', '', false, 0,
      'facets=' + kbAiFacetCounts_(clean) + '; model=' + cfg.model + '; usd=' + cost.toFixed(4), emp.email);
    if (!vendor.text || vendor.text.indexOf('NOT_COVERED') >= 0) return noneOut('not-covered', true);

    const out = {
      guidance: vendor.text.substring(0, 2000),
      sources: chunks.map(function (c) { return { id: c.id, title: c.title, heading: c.heading, anchor: c.anchor }; }),
      facetHash: canonical,
    };
    try { cache.put(cacheKey, JSON.stringify(out), KB_AI_CACHE_TTL); } catch (_) {}
    return out;
  } catch (err) { return { none: true, reason: 'error', error: err.message }; }
}
/** Extracts formatting runs from a DocumentApp Text element:
 *  [{ text, bold, italic, link }]. */
function kbTextToRuns_(textEl) {
  const s = textEl.getText();
  if (!s) return [];
  const idx = textEl.getTextAttributeIndices();
  if (!idx || idx.length === 0) {
    return [{ text: s, bold: !!textEl.isBold(0), italic: !!textEl.isItalic(0),
              link: textEl.getLinkUrl(0) || '' }];
  }
  const runs = [];
  for (let i = 0; i < idx.length; i++) {
    const start = idx[i];
    const end = (i + 1 < idx.length) ? idx[i + 1] : s.length;
    runs.push({
      text: s.substring(start, end),
      bold: !!textEl.isBold(start),
      italic: !!textEl.isItalic(start),
      link: textEl.getLinkUrl(start) || '',
    });
  }
  return runs;
}
/** PURE: formats runs into inline markdown. Render-safe for kbMd_:
 *  bold+italic collapses to bold (kbMd_ has no *** handling); links are
 *  emitted only for http(s)/mailto, with `()`/whitespace percent-encoded in
 *  the URL (kbMd_'s link regex stops at `)` / whitespace) and `[]` stripped
 *  from the link text; Docs soft line-breaks (\r) become spaces. */
function kbRunsToMarkdown_(runs) {
  return (runs || []).map(function (r) {
    let t = String(r.text == null ? '' : r.text).replace(/\r/g, ' ');
    if (!t) return '';
    const m = t.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const pre = m[1], post = m[3];
    let core = m[2];
    if (!core) return t;   // whitespace-only run
    if (r.bold) core = '**' + core + '**';
    else if (r.italic) core = '*' + core + '*';
    const link = String(r.link || '');
    if (link && /^(https?:|mailto:)/i.test(link)) {
      const safeUrl = link.replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/\s/g, '%20');
      core = '[' + core.replace(/[\[\]]/g, '') + '](' + safeUrl + ')';
    }
    return pre + core + post;
  }).join('');
}
/** Walks a DocumentApp Body and returns { markdown, warnings }. Paragraphs,
 *  headings, bullet/numbered lists, horizontal rules, and tables convert
 *  faithfully (tables → GFM, row 0 as the header; cell formatting goes
 *  through the runs pipeline so bold/links survive); images become an
 *  italic placeholder — each lossy conversion adds a warning so the reviewing
 *  manager knows to keep the original Doc when visuals matter. */
function kbDocBodyToMarkdown_(body, docId) {
  const out = [];
  const warnings = [];
  let imageCount = 0;   // placeholder-degraded: drawings, over-cap, or no docId
  let imageTokens = 0;  // kbdoc:<docId>:<n> tokens emitted (exported on save)
  let imageOrd = 0;     // document-order INLINE_IMAGE ordinal — MUST match
                        // kbCollectDocInlineImages_'s walk (paragraphs only)
  let tableCellLineBreaks = false, nestedTables = false;
  const skippedTypes = {};
  let listBuf = [];
  const flushList = function () {
    if (listBuf.length) { out.push(listBuf.join('\n')); listBuf = []; }
  };
  const n = body.getNumChildren();
  for (let i = 0; i < n; i++) {
    const el = body.getChild(i);
    const t = String(el.getType());
    if (t === 'PARAGRAPH') {
      flushList();
      let isHr = false;
      let parImages = 0;        // → italic placeholder
      const parTokens = [];     // → kbdoc image tokens (Phase 2b)
      const m = el.getNumChildren();
      for (let c = 0; c < m; c++) {
        const ct = String(el.getChild(c).getType());
        if (ct === 'HORIZONTAL_RULE') isHr = true;
        else if (ct === 'INLINE_IMAGE') {
          // Phase 2b — emit an export token instead of a placeholder. The
          // token resolves to a Drive-hosted image when the manager SAVES
          // (kbSaveItem → kbResolveDocImages_); the converter stays
          // read-only. Drawings keep the placeholder (no blob API), as do
          // images past the per-doc cap or a docId-less call (Node stubs).
          imageOrd++;
          if (docId && imageOrd <= KB_DOC_IMAGE_CAP) parTokens.push(imageOrd);
          else parImages++;
        }
        else if (ct === 'INLINE_DRAWING') parImages++;
      }
      if (isHr) { out.push('---'); continue; }
      const text = kbRunsToMarkdown_(kbTextToRuns_(el.editAsText())).trim();
      const prefix = KB_DOC_HEADING_PREFIX[String(el.getHeading())] || '';
      let line = text ? prefix + text : '';
      if (parTokens.length > 0) {
        imageTokens += parTokens.length;
        line = (line ? line + ' ' : '') + parTokens.map(function (ord) {
          return '![Doc image ' + ord + '](kbdoc:' + docId + ':' + ord + ')';
        }).join(' ');
      }
      if (parImages > 0) {
        imageCount += parImages;
        line = (line ? line + ' ' : '') + '*[image — see the original Doc]*';
      }
      if (line) out.push(line);
    } else if (t === 'LIST_ITEM') {
      const glyph = String(el.getGlyphType());
      const ordered = glyph === 'NUMBER' || glyph.indexOf('LATIN') === 0 || glyph.indexOf('ROMAN') === 0;
      const indent = new Array(Math.max(0, el.getNestingLevel()) + 1).join('  ');
      const text = kbRunsToMarkdown_(kbTextToRuns_(el.editAsText())).trim();
      if (text) listBuf.push(indent + (ordered ? '1. ' : '- ') + text);
    } else if (t === 'TABLE') {
      flushList();
      // GFM table: row 0 = header (Docs tables have no header concept), then
      // the |---| separator, then body rows. Literal pipes in cells escape as
      // \| (kbMd_'s tableCells understands that); a cell's internal line
      // breaks join with spaces (GFM cells are single-line). Cell text goes
      // through the runs pipeline so bold/links convert too. Nested tables
      // flatten into the parent cell's text via editAsText() — warned.
      const rowsOut = [];
      let maxCols = 0;
      const numRows = el.getNumRows();
      for (let r = 0; r < numRows; r++) {
        const row = el.getRow(r);
        const cells = [];
        for (let c = 0; c < row.getNumCells(); c++) {
          const cell = row.getCell(c);
          try {
            const cn = cell.getNumChildren ? cell.getNumChildren() : 0;
            for (let k = 0; k < cn; k++) {
              if (String(cell.getChild(k).getType()) === 'TABLE') nestedTables = true;
            }
          } catch (e) {}
          let text = kbRunsToMarkdown_(kbTextToRuns_(cell.editAsText()));
          if (/\n/.test(text)) tableCellLineBreaks = true;
          text = text.replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|');
          cells.push(text);
        }
        rowsOut.push(cells);
        if (cells.length > maxCols) maxCols = cells.length;
      }
      const hasContent = rowsOut.some(function (cells) { return cells.join('') !== ''; });
      if (maxCols > 0 && hasContent) {
        const pad = function (cells) {
          const padded = cells.slice();
          while (padded.length < maxCols) padded.push('');
          return '| ' + padded.join(' | ') + ' |';
        };
        const lines = [pad(rowsOut[0])];
        lines.push('|' + new Array(maxCols + 1).join(' --- |'));
        for (let r2 = 1; r2 < rowsOut.length; r2++) lines.push(pad(rowsOut[r2]));
        out.push(lines.join('\n'));
      }
    } else {
      skippedTypes[t] = true;
    }
  }
  flushList();
  if (imageTokens > 0) {
    warnings.push(imageTokens + ' image(s) marked for export — they upload to the KB Images Drive folder when you press Save (the preview shows their alt text until then).');
  }
  if (imageCount > 0) {
    warnings.push(imageCount + ' image(s)/drawing(s) could not be converted — placeholders inserted; keep the original Doc if the visuals matter.');
  }
  if (nestedTables) {
    warnings.push('Nested table(s) flattened into their parent cell — review the converted table(s).');
  }
  if (tableCellLineBreaks) {
    warnings.push('Some table cell(s) had multiple lines — joined with spaces.');
  }
  const skipped = Object.keys(skippedTypes);
  if (skipped.length > 0) {
    warnings.push('Skipped unsupported element(s): ' + skipped.join(', ') + '.');
  }
  const markdown = out.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  return { markdown: markdown, warnings: warnings };
}
/** Converts one sheet tab to markdown.
 *
 *  Two shapes, chosen by what the sheet actually IS rather than by a setting:
 *
 *  (a) A plain table — a header row and data rows, no merges — becomes a GFM
 *      table, which `kbMd_` already renders.
 *  (b) A BANDED grid — the merged-cell layout people build by hand, where a
 *      full-width merge is a section and a partial merge is a sub-section —
 *      becomes headings + grouped member lines. A GFM table of that shape is a
 *      field of empty cells, which is why the shape is detected rather than
 *      assumed.
 *
 *  Takes a plain accessor object so the Node harness can drive it without a
 *  live spreadsheet (the kbDocBodyToMarkdown_ pattern):
 *    { name, values: string[][], merges: [{row, col, rows, cols}], backgrounds }
 *  Rows/cols are 1-indexed to match the Sheets API. */
function kbSheetGridToMarkdown_(grid) {
  const name = String((grid && grid.name) || '').trim();
  const values = (grid && grid.values) || [];
  const merges = (grid && grid.merges) || [];
  const backgrounds = (grid && grid.backgrounds) || null;
  const warnings = [];
  if (!values.length) return { markdown: '', warnings: ['Sheet "' + name + '" is empty — skipped.'] };

  // Width = the widest row that carries content, so trailing empty columns
  // don't stretch every heading test.
  let width = 0;
  values.forEach(function (r) {
    for (let c = r.length - 1; c >= 0; c--) {
      if (String(r[c] == null ? '' : r[c]).trim()) { if (c + 1 > width) width = c + 1; break; }
    }
  });
  if (!width) return { markdown: '', warnings: ['Sheet "' + name + '" is empty — skipped.'] };

  // Index merges by their anchor cell (Sheets reports the value on the anchor).
  const mergeAt = {};
  merges.forEach(function (m) {
    if (m && m.cols > 1) mergeAt[(m.row - 1) + ':' + (m.col - 1)] = m.cols;
  });

  // Highlighted cells carry meaning in hand-built sheets (a lead, a primary vs
  // a backup) that no text in the cell states. Dropping it silently loses real
  // information, and INVENTING a meaning would be worse — so a highlight is
  // preserved as emphasis and the operator is told to write the legend down.
  const tinted = {};
  const tintSeen = {};
  if (backgrounds) {
    for (let r = 0; r < backgrounds.length; r++) {
      for (let c = 0; c < (backgrounds[r] || []).length; c++) {
        const bg = String(backgrounds[r][c] || '').toLowerCase();
        if (bg && bg !== '#ffffff' && bg !== 'white' && bg !== '#fff') {
          tinted[r + ':' + c] = true;
          tintSeen[bg] = (tintSeen[bg] || 0) + 1;
        }
      }
    }
  }

  const esc = function (v) { return String(v == null ? '' : v).trim().replace(/\|/g, '\\|'); };
  const cellMd = function (r, c) {
    const raw = esc(values[r][c]);
    if (!raw) return '';
    return tinted[r + ':' + c] ? '**' + raw + '**' : raw;
  };

  const out = [];
  if (name) out.push('## ' + name);

  // Shape detection: a grid with NO multi-column merges and a non-empty first
  // row is an ordinary table.
  const hasBands = Object.keys(mergeAt).length > 0;
  if (!hasBands) {
    const head = [];
    for (let c = 0; c < width; c++) head.push(esc(values[0][c]) || ('Column ' + (c + 1)));
    out.push('', '| ' + head.join(' | ') + ' |', '|' + head.map(function () { return '---'; }).join('|') + '|');
    let emitted = 0;
    for (let r = 1; r < values.length; r++) {
      const cells = [];
      let any = false;
      for (let c = 0; c < width; c++) { const v = cellMd(r, c); cells.push(v); if (v) any = true; }
      if (!any) continue;
      out.push('| ' + cells.join(' | ') + ' |');
      emitted++;
    }
    if (!emitted) warnings.push('Sheet "' + name + '" had a header row but no data rows.');
  } else {
    // Banded grid. The load-bearing detail: these sheets partition by COLUMN,
    // not by row — two sub-teams sit side by side in the same rows. A row-wise
    // walk flattens them into one line and reads as though PPD's people cover
    // MDO, which for a call-routing map is worse than not converting at all.
    // So headers claim a COLUMN RANGE and members are collected per range.
    let groups = [];           // [{ title, from, to, members: [] }]
    const flush = function () {
      groups.forEach(function (g) {
        if (!g.members.length && !g.title) return;
        if (g.title) out.push('', '#### ' + g.title.replace(/\|/g, '\\|'));
        if (g.members.length) out.push(g.members.join(' · '));
      });
      groups = [];
    };
    // A BAND spans essentially the whole used width; a sub-team spans a slice
    // of it. A ratio test is too coarse — measured against a real roster, a
    // 3-column sub-team merge cleared a 60%-of-6-columns bar and every
    // sub-team was misread as a department.
    const bandWidth = Math.max(2, width);

    for (let r = 0; r < values.length; r++) {
      const rowVals = [];
      for (let c = 0; c < width; c++) rowVals.push(String(values[r][c] == null ? '' : values[r][c]).trim());
      if (!rowVals.some(function (v) { return v; })) continue;   // blank spacer

      // (1) BAND row — one wide merge carrying the department name.
      let band = '';
      for (let c = 0; c < width; c++) {
        const span = mergeAt[r + ':' + c];
        if (span && span >= bandWidth && rowVals[c]) { band = rowVals[c]; break; }
      }
      if (band) { flush(); out.push('', '### ' + band.replace(/\|/g, '\\|')); continue; }

      // (2) SUB-HEADER row — carries at least one multi-column merge. Every
      // content cell on such a row is a header; each claims the columns from
      // its own position up to the next header (or the end of the row), which
      // is what makes the side-by-side sub-teams separable.
      const headerCells = [];
      let sawMerge = false;
      for (let c = 0; c < width; c++) {
        if (!rowVals[c]) continue;
        const span = mergeAt[r + ':' + c] || 1;
        if (span > 1) sawMerge = true;
        headerCells.push({ title: rowVals[c], col: c });
      }
      if (sawMerge && headerCells.length) {
        flush();
        headerCells.forEach(function (h, i) {
          const next = headerCells[i + 1];
          groups.push({ title: h.title, from: h.col, to: next ? next.col : width, members: [] });
        });
        continue;
      }

      // (3) MEMBER row — each cell joins the group owning its column. Cells
      // outside every group (or a band with no sub-headers) fall to an
      // implicit full-width group so nothing is dropped.
      if (!groups.length) groups = [{ title: '', from: 0, to: width, members: [] }];
      for (let c = 0; c < width; c++) {
        const v = cellMd(r, c);
        if (!v) continue;
        let g = null;
        for (let gi = 0; gi < groups.length; gi++) {
          if (c >= groups[gi].from && c < groups[gi].to) { g = groups[gi]; break; }
        }
        if (!g) { g = { title: '', from: c, to: width, members: [] }; groups.push(g); }
        g.members.push(v);
      }
    }
    flush();
  }

  const tintCount = Object.keys(tintSeen).length;
  if (tintCount) {
    warnings.push('Sheet "' + name + '": ' + tintCount + ' highlight colour(s) were used. Highlighted cells are ' +
      'bolded, but what a colour MEANT is not written anywhere in the sheet — add a legend line to the article.');
  }
  return { markdown: out.join('\n').replace(/\n{3,}/g, '\n\n').trim(), warnings: warnings };
}
/** Re-emits a BANDED conversion as a ```roster fence — the interactive
 *  directory block — instead of static headings. Same information, but the
 *  reader gets filter-as-you-type, tag tooltips and click-to-copy, which is
 *  what a routing map is actually used for. Only the banded shape converts:
 *  a tabular sheet is a table, and forcing it into a roster would be a lie
 *  about what the data is. */
function kbRosterFromBanded_(markdown) {
  const lines = String(markdown || '').split('\n');
  const out = [];
  let dept = '', team = '', sub = '', pending = [];
  const flush = function () {
    if (!team || !pending.length) { pending = []; return; }
    out.push('team| ' + team + (sub ? ' > ' + sub : '') + ': ' + pending.join(', '));
    pending = [];
  };
  lines.forEach(function (ln) {
    const t = ln.trim();
    if (!t) return;
    let m = t.match(/^###\s+(.*)$/);
    if (m) {
      flush(); team = ''; sub = '';
      // "PAK (Mary)" → the owner is the parenthesised name.
      const dm = m[1].match(/^(.*?)\s*\(([^)]*)\)\s*$/);
      dept = dm ? dm[1].trim() : m[1].trim();
      out.push('dept| ' + dept + (dm ? ' — ' + dm[2].trim() : ''));
      return;
    }
    m = t.match(/^####\s+(.*)$/);
    if (m) {
      flush();
      const full = m[1].trim();
      const gi = full.indexOf('>');
      if (gi >= 0) { team = full.slice(0, gi).trim(); sub = full.slice(gi + 1).trim(); }
      else { team = full; sub = ''; }
      return;
    }
    if (t.charAt(0) === '#') return;                 // the sheet-name h2
    // A member line: "**Micheal** · Sandra · Selena". Bold marked a highlighted
    // cell, which the sheet used for leads — carried across as the *lead flag.
    t.split('·').map(function (x) { return x.trim(); }).filter(Boolean).forEach(function (cell) {
      const bold = /^\*\*(.*)\*\*$/.exec(cell);
      pending.push((bold ? bold[1].trim() : cell) + (bold ? '*lead' : ''));
    });
  });
  flush();
  return out.length ? '```roster\n' + out.join('\n') + '\n```' : '';
}
/** Admin-gated, strictly READ-ONLY (the INV-115 posture): it never writes the
 *  Sheet and never writes a KB row. The manager reviews the markdown in the
 *  editor and the normal kbSaveItem persists it — so re-converting after the
 *  sheet changes is a deliberate refresh, never a background overwrite of an
 *  article someone has since edited by hand. Uses SpreadsheetApp, already an
 *  authorized scope, so unlike the Doc converter this adds NO new OAuth scope. */
function kbConvertDriveSheet(payload) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    payload = payload || {};
    let fileId = '', title = '', department = '', status = '';
    if (payload.itemId) {
      const kb = getOrCreateKbSheet_();
      const last = kb.getLastRow();
      let row = null;
      if (last >= 2) {
        const ids = kb.getRange(2, 1, last - 1, 1).getValues();
        for (let i = 0; i < ids.length; i++) {
          if (String(ids[i][0]) === payload.itemId) {
            row = kb.getRange(i + 2, 1, 1, KB_HEADERS.length).getValues()[0];
            break;
          }
        }
      }
      if (!row) return { error: 'Item not found.' };
      if (String(row[KB.TYPE]) !== 'embed' || String(row[KB.DRIVE_KIND] || '') !== 'sheet') {
        return { error: 'Only embedded Google Sheets can be converted with this action.' };
      }
      fileId = String(row[KB.DRIVE_FILE_ID] || '');
      title = String(row[KB.TITLE] || '');
      department = String(row[KB.DEPARTMENT] || '');
      status = kbRowStatus_(row[KB.STATUS]);   // M-13: a draft must stay a draft
    } else {
      const parsed = kbParseDriveUrl_(payload.driveUrl);
      if (!parsed) return { error: 'Could not read that Drive link — paste a Google Sheet share URL.' };
      if (parsed.kind !== 'sheet') return { error: 'That link is not a Google Sheet.' };
      fileId = parsed.fileId;
    }
    if (!fileId) return { error: 'No Sheet id on this item.' };
    let ss;
    try { ss = SpreadsheetApp.openById(fileId); }
    catch (e) {
      return { error: 'Could not open the Sheet — the deploying account needs at least Viewer access. (' + e.message + ')' };
    }
    const parts = [], warnings = [];
    ss.getSheets().forEach(function (sh) {
      if (sh.isSheetHidden && sh.isSheetHidden()) return;
      const lastRow = Math.min(sh.getLastRow(), KB_SHEET_MAX_ROWS);
      const lastCol = Math.min(sh.getLastColumn(), KB_SHEET_MAX_COLS);
      if (lastRow < 1 || lastCol < 1) return;
      if (sh.getLastRow() > KB_SHEET_MAX_ROWS) {
        warnings.push('Tab "' + sh.getName() + '" has ' + sh.getLastRow() + ' rows — only the first ' +
          KB_SHEET_MAX_ROWS + ' were converted.');
      }
      if (sh.getLastColumn() > KB_SHEET_MAX_COLS) {
        warnings.push('Tab "' + sh.getName() + '" has ' + sh.getLastColumn() + ' columns — only the first ' +
          KB_SHEET_MAX_COLS + ' were converted.');
      }
      const range = sh.getRange(1, 1, lastRow, lastCol);
      // getDisplayValues: a roster carries dates/numbers that must read exactly
      // as the sheet shows them, and the CDR lesson (INV-64) applies to any
      // foreign spreadsheet whose timezone we do not control.
      const grid = {
        name: sh.getName(),
        values: range.getDisplayValues(),
        backgrounds: range.getBackgrounds(),
        merges: range.getMergedRanges().map(function (m) {
          return { row: m.getRow(), col: m.getColumn(), rows: m.getNumRows(), cols: m.getNumColumns() };
        }),
      };
      const res = kbSheetGridToMarkdown_(grid);
      if (res.markdown) parts.push(res.markdown);
      res.warnings.forEach(function (w) { warnings.push(w); });
    });
    if (!parts.length) return { error: 'That Sheet has no readable content.' };
    let markdown = parts.join('\n\n');
    // A banded roster becomes the INTERACTIVE block by default — that is the
    // shape this converter exists for, and a static rendering of it is the
    // thing the operator asked to improve on. `plain: true` opts out.
    if (!payload.plain) {
      const ros = kbRosterFromBanded_(markdown);
      if (ros) {
        markdown = ros;
        warnings.push('Converted to an interactive roster block: reps get filter-as-you-type, ' +
          'tag tooltips and click-to-copy. Add a `legend|` line so the tags explain themselves.');
      }
    }
    if (markdown.length > KB_BODY_MAX) {
      warnings.push('Converted article is over the ~49,000-character limit — trim it before saving, or split it across articles.');
    }
    return {
      success: true,
      markdown: markdown,
      warnings: warnings,
      docTitle: String(ss.getName() || ''),
      title: title,
      department: department,
      status: status,
    };
  } catch (err) { return { error: err.message }; }
}
/** Pure (Node-pinned): what to DO with a file, decided by its name alone.
 *  Kept separate from the I/O so the routing is testable — it is the part
 *  that decides whether a rep ends up with a searchable article or an
 *  iframe. */
function kbIngestPlan_(fileName) {
  const name = String(fileName || '').trim();
  if (!name) return { kind: 'reject', reason: 'The file has no name.' };
  if (KB_INGEST_TEXT_EXT.test(name)) return { kind: 'text' };
  if (KB_INGEST_CSV_EXT.test(name)) return { kind: 'csv' };
  const m = /\.([a-z0-9]+)$/i.exec(name);
  const ext = m ? m[1].toLowerCase() : '';
  if (Object.prototype.hasOwnProperty.call(KB_INGEST_CONVERT, ext)) {
    return { kind: 'convert', ext: ext, target: KB_INGEST_CONVERT[ext].mime, driveKind: KB_INGEST_CONVERT[ext].kind };
  }
  return { kind: 'embed', ext: ext };
}
/** Upload bytes to the KB folder, optionally asking Drive to CONVERT them to
 *  a native Google file. Returns {fileId, converted} or throws. Uses the
 *  script's own OAuth token via UrlFetchApp — no advanced service, no new
 *  declared scope (see the section note). */
function kbDriveUpload_(name, contentType, bytes, targetMime) {
  const folderId = getOrCreateKbImagesFolder_().getId();
  if (!targetMime) {
    const f = DriveApp.getFolderById(folderId).createFile(Utilities.newBlob(bytes, contentType, name));
    return { fileId: f.getId(), converted: false };
  }
  const boundary = 'kbingest' + Utilities.getUuid();
  const meta = { name: name, mimeType: targetMime, parents: [folderId] };
  const head = Utilities.newBlob(
    '--' + boundary + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' +
    JSON.stringify(meta) + '\r\n' +
    '--' + boundary + '\r\nContent-Type: ' + (contentType || 'application/octet-stream') + '\r\n\r\n').getBytes();
  const tail = Utilities.newBlob('\r\n--' + boundary + '--').getBytes();
  const res = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
    method: 'post',
    contentType: 'multipart/related; boundary=' + boundary,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    payload: head.concat(bytes).concat(tail),
    muteHttpExceptions: true,
  });
  const code = res.getResponseCode();
  if (code < 200 || code >= 300) throw new Error('Drive conversion refused (HTTP ' + code + ')');
  const body = JSON.parse(res.getContentText() || '{}');
  if (!body.id) throw new Error('Drive conversion returned no file id');
  return { fileId: body.id, converted: true };
}
/** Ingest one uploaded file for the KB editor. Admin-gated (INV-136 tier —
 *  KB content authoring, same as the converters it delegates to), READ-ONLY
 *  w.r.t. the KB sheet, no lock (the only write is a Drive file). */
function kbIngestFile(payload) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    const p = payload || {};
    const name = String(p.name || '').trim();
    const b64 = String(p.base64 || '');
    if (!b64) return { error: 'No file received.' };
    if (b64.length > KB_INGEST_MAX_CHARS) {
      return { error: 'That file is too large (limit ~' + Math.round(KB_INGEST_MAX_CHARS / 1400000) + 'MB).' };
    }
    const plan = kbIngestPlan_(name);
    if (plan.kind === 'reject') return { error: plan.reason };
    const titleGuess = name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim();

    if (plan.kind === 'text') {
      let text;
      try { text = Utilities.newBlob(Utilities.base64Decode(b64)).getDataAsString(); }
      catch (e) { return { error: 'Could not read that file as text.' }; }
      return { success: true, kind: 'article', markdown: text, title: titleGuess, warnings: [] };
    }

    if (plan.kind === 'csv') {
      let text;
      try { text = Utilities.newBlob(Utilities.base64Decode(b64)).getDataAsString(); }
      catch (e) { return { error: 'Could not read that file as text.' }; }
      const grid = kbParseCsv_(text);
      if (!grid.length) return { error: 'That CSV has no rows.' };
      // Reuse the PRODUCTION sheet converter — a CSV becomes the same GFM
      // table an imported Sheet would, with no second generator to drift.
      const conv = kbSheetGridToMarkdown_({ name: titleGuess, values: grid, merges: [], backgrounds: null });
      const warnings = (conv.warnings || []).slice();
      warnings.push('A CSV becomes a table for READING. If this is a lookup the app should QUERY (like the payor table), import it under Admin → Config → Reference data tables instead.');
      return { success: true, kind: 'article', markdown: conv.markdown, title: titleGuess, warnings: warnings };
    }

    // Everything else has to reach Drive.
    const bytes = Utilities.base64Decode(b64);
    const contentType = String(p.contentType || 'application/octet-stream');
    let up = null, convertNote = '';
    if (plan.kind === 'convert') {
      try { up = kbDriveUpload_(titleGuess || name, contentType, bytes, plan.target); }
      catch (e) {
        convertNote = 'This file could not be converted to a Google ' + (plan.driveKind === 'sheet' ? 'Sheet' : 'Doc') +
          ' (' + e.message + '), so it was attached as an embedded file instead — readable in the app, but only its TITLE is searchable.';
        up = null;
      }
    }
    if (!up) {
      try { up = kbDriveUpload_(name, contentType, bytes, null); }
      catch (e) { return { error: 'Could not upload that file to Drive: ' + e.message }; }
    }
    const fileId = up.fileId;
    if (up.converted) {
      // Hand the freshly-converted native file to the EXISTING converter, so
      // the ingest path and the paste-a-Drive-URL path produce byte-identical
      // articles from the same source.
      const url = plan.driveKind === 'sheet'
        ? 'https://docs.google.com/spreadsheets/d/' + fileId + '/edit'
        : 'https://docs.google.com/document/d/' + fileId + '/edit';
      const conv = plan.driveKind === 'sheet' ? kbConvertDriveSheet({ driveUrl: url }) : kbConvertDriveDoc({ driveUrl: url });
      if (conv && !conv.error) {
        return {
          success: true, kind: 'article', markdown: conv.markdown || '',
          title: titleGuess, warnings: (conv.warnings || []).slice(), converted: true,
        };
      }
      // Converted in Drive but the converter refused — the native file is
      // still better than the original, so embed THAT and say what happened.
      return {
        success: true, kind: 'embed', driveUrl: url, title: titleGuess,
        warnings: [(conv && conv.error) || 'The converted file could not be read as an article — embedded instead.'],
      };
    }
    return {
      success: true, kind: 'embed',
      driveUrl: 'https://drive.google.com/file/d/' + fileId + '/view',
      title: titleGuess,
      warnings: convertNote ? [convertNote]
        : ['Attached as an embedded file — readable in the app, but only its TITLE is searchable. Convert it to a Google Doc or Sheet in Drive and re-drop it to get a full article.'],
    };
  } catch (err) { return { error: err.message }; }
}
function kbConvertDriveDoc(payload) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { error: 'Admin access required.' };
    payload = payload || {};
    let fileId = '', title = '', department = '', status = '';
    const itemId = String(payload.itemId || '').trim();
    if (itemId) {
      const sheet = getOrCreateKbSheet_();
      const last = sheet.getLastRow();
      let row = null;
      if (last >= 2) {
        const ids = sheet.getRange(2, 1, last - 1, 1).getValues();
        for (let i = 0; i < ids.length; i++) {
          if (String(ids[i][0]) === itemId) {
            row = sheet.getRange(i + 2, 1, 1, KB_HEADERS.length).getValues()[0];
            break;
          }
        }
      }
      if (!row) return { error: 'Item not found.' };
      if (String(row[KB.TYPE]) !== 'embed' || String(row[KB.DRIVE_KIND] || 'doc') !== 'doc') {
        return { error: 'Only embedded Google Docs can be converted to articles.' };
      }
      fileId = String(row[KB.DRIVE_FILE_ID] || '');
      title = String(row[KB.TITLE] || '');
      department = String(row[KB.DEPARTMENT] || '');
      // F(M-13): carry the item's status so the editor's "Save as draft"
      // checkbox seeds correctly — converting a DRAFT embed then saving used
      // to silently flip it published (the editor always sends an explicit
      // status, which wins over the stored row).
      status = kbRowStatus_(row[KB.STATUS]);
    } else {
      const parsed = kbParseDriveUrl_(payload.driveUrl);
      if (!parsed) return { error: 'Could not read that Drive link — paste a Google Doc share URL.' };
      if (parsed.kind !== 'doc') return { error: 'Only Google Docs convert to articles — Sheets and files stay as embeds.' };
      fileId = parsed.fileId;
    }
    if (!fileId) return { error: 'No Doc id on this item.' };
    let doc;
    try { doc = DocumentApp.openById(fileId); }
    catch (e) {
      return { error: 'Could not open the Doc — the deploying account needs at least Viewer access. (' + e.message + ')' };
    }
    const res = kbDocBodyToMarkdown_(doc.getBody(), fileId);
    if (res.markdown.length > KB_BODY_MAX) {
      res.warnings.push('Converted article is over the ~49,000-character limit — trim it before saving, or split into multiple articles.');
    }
    return {
      success: true,
      markdown: res.markdown,
      warnings: res.warnings,
      docTitle: String(doc.getName() || ''),
      title: title,
      department: department,
      status: status,   // F(M-13): '' on the driveUrl (no-row) path
    };
  } catch (err) { return { error: err.message }; }
}
/** Bounded KB title join: id → {title, kbType}. */
function trainKbTitles_() {
  const sheet = getOrCreateKbSheet_();
  const last = sheet.getLastRow();
  const map = {};
  if (last < 2) return map;
  // F(L-9): read the full row width so `status` rides along — training must
  // not treat a DRAFT KB item like a published one (draft titles leaked to
  // reps via the checklist, and the item was unopenable for them anyway).
  const rows = sheet.getRange(2, 1, last - 1, KB_HEADERS.length).getValues();
  rows.forEach(function (r) {
    if (r[0]) map[String(r[0])] = {
      title: String(r[2] || '(untitled)'),
      kbType: String(r[3] || 'article'),
      status: kbRowStatus_(r[KB.STATUS]),
    };
  });
  return map;
}
