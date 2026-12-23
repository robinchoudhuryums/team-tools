// ════════════════════════════════════════════════════════════════════════════
//  UMS TEAM TOOLS — 51_spanish.js
//  Spanish Inbox: the Gmail scan, claims, voicemails and auto-assign.
//
//  ONE Apps Script project, ONE global scope: these files are the SERVER, in
//  the load order `web-app/.clasp.json` filePushOrder declares. Batch F2 split
//  them out of Code.js as a MOVE — every declaration below is byte-identical to
//  the one it replaced, and the SPLIT-MANIFEST pin proves it.
// ════════════════════════════════════════════════════════════════════════════

// ── Spanish-inbox efficiency (Gmail) ────────────────────────────────────────
function getSpanishInboxAddress_() {
  try {
    const p = PropertiesService.getScriptProperties().getProperty('SPANISH_INBOX_ADDRESS');
    if (p && p.trim()) return p.trim().toLowerCase();
  } catch (e) {}
  return String(CONFIG.SPANISH_INBOX_ADDRESS || '').trim().toLowerCase();
}
/** Set of lowercased bilingual group-member emails (resolution = a reply from one). */
function getSpanishInboxMembers_() {
  let raw = '';
  try { raw = PropertiesService.getScriptProperties().getProperty('SPANISH_INBOX_MEMBERS') || ''; } catch (e) {}
  if (!raw) raw = String(CONFIG.SPANISH_INBOX_MEMBERS || '');
  const set = {};
  raw.split(',').forEach(function (s) { const e = s.trim().toLowerCase(); if (e) set[e] = true; });
  return set;
}
/** 8x8 voicemail-notification filter (operator 2026-08-25). Both halves must
 *  be non-empty for the voicemail fold to run — a half-configured filter would
 *  either match every 8x8 mail (no subject filter) or arbitrary senders (no
 *  sender filter), and either direction pulls unrelated mail into a
 *  PHI-adjacent surface. Fail direction: blank = no voicemails, never a
 *  wider scan. */
function getSpanishVmSender_() {
  let v = '';
  try { v = PropertiesService.getScriptProperties().getProperty('SPANISH_VM_SENDER'); } catch (e) {}
  if (v == null) v = CONFIG.SPANISH_VM_SENDER;
  return String(v == null ? '' : v).trim().toLowerCase();
}
function getSpanishVmFilter_() {
  let v = '';
  try { v = PropertiesService.getScriptProperties().getProperty('SPANISH_VM_SUBJECT_FILTER'); } catch (e) {}
  if (v == null) v = CONFIG.SPANISH_VM_SUBJECT_FILTER;
  return String(v == null ? '' : v).trim();
}
/** Pure: is this first message an A_Q_Spanish voicemail notification?
 *  EXACT sender address match + case-insensitive subject substring — both
 *  required (Node-pinned). */
function spanishVmMatch_(fromHeader, subject, sender, filter) {
  if (!sender || !filter) return false;
  if (emailAddrOnly_(fromHeader) !== String(sender).trim().toLowerCase()) return false;
  return String(subject || '').toLowerCase().indexOf(String(filter).toLowerCase()) >= 0;
}
/** Pure: caller name out of an 8x8 VM subject ("New voicemail from X via
 *  A_Q_Spanish" → "X"); '' when the shape doesn't match (the caller then
 *  falls back to the sender address). Node-pinned. */
function spanishVmCaller_(subject) {
  const m = String(subject || '').match(/^New voicemail from (.+?) via /i);
  return m ? m[1].trim() : '';
}
/** SP4 (operator 2026-09-16) — PURE (Node-pinned): seconds out of an 8x8
 *  notification body's `Duration: MM:SS`, or NULL when it is not there or will
 *  not parse.
 *
 *  PARSED RIGHT-TO-LEFT, and that is the load-bearing decision. The operator's
 *  two real samples are `00:01` and `00:18` — both under a minute, so neither
 *  reveals whether 8x8 renders 90 seconds as `01:30` (MM:SS) or `00:01:30`
 *  (HH:MM:SS). Taking the LAST group as seconds, the second-to-last as minutes
 *  and a third as hours is correct under either, so the parser does not depend
 *  on a sample nobody has. Capped at three groups; a fourth means this is not
 *  a duration and we say so by returning null.
 *
 *  NULL IS NOT ZERO. The caller must SHOW a card it cannot measure — see
 *  spanishVmTooShort_. A body is a VENDOR artifact: 8x8 can restyle it in a
 *  release note nobody here reads, and the failure that costs a patient a
 *  callback is the silent one. */
function spanishVmDurationSec_(body) {
  // The trailing lookahead rejects a following DIGIT as well as a colon, and
  // both halves are load-bearing. With `(?!\s*:)` alone, `00:00:00:01` matched
  // `00:00:0` — the seconds group backtracks to ONE digit, and the next
  // character then being a digit satisfies a colon-only lookahead. That read a
  // malformed duration as 0 seconds, i.e. SUPPRESSED the card, which is the one
  // direction this feature must never fail in. Found by the pin, not by reading.
  const m = String(body || '').match(/Duration:\s*((?:\d{1,3}:){1,2}\d{1,2})(?![\d:])/i);
  if (!m) return null;
  const parts = m[1].split(':').map(function (x) { return parseInt(x, 10); });
  if (parts.some(function (n) { return !isFinite(n); })) return null;
  let sec = 0;
  for (let i = 0; i < parts.length; i++) sec = sec * 60 + parts[i];   // right-to-left by construction
  return sec;
}

/** SP4 — PURE: should this voicemail be suppressed from the pending list?
 *
 *  Extracted rather than inlined so a pin can DRIVE it, message and all: a pin
 *  that asserts only the error text of an inline `if` stays green when the `if`
 *  is deleted (g116, B14). Returns one of 'show' | 'short' | 'unparsed', which
 *  is also why the caller can count the last two separately — a suppressed card
 *  is invisible, so "three hang-ups" and "the parser is dead" must never arrive
 *  as the same number.
 *
 *  `minSec <= 0` disables the gate outright (the operator's escape hatch if the
 *  vendor format moves and they want the noise back while it is fixed). */
function spanishVmTooShort_(durationSec, minSec) {
  const min = Number(minSec);
  if (!isFinite(min) || min <= 0) return 'show';
  if (durationSec === null || durationSec === undefined) return 'unparsed';
  const d = Number(durationSec);
  if (!isFinite(d)) return 'unparsed';
  return d < min ? 'short' : 'show';
}

/** SP5 (operator 2026-09-16) — PURE: the TRANSCRIPT out of an 8x8 body, or ''
 *  when there is none.
 *
 *  WHY: the 240-char snippet for a voicemail was almost entirely vendor chrome
 *  — the heading, "Your extension NNN just received…", "Received on: …",
 *  "Duration: …" — so a rep saw a handful of transcript words at most, which is
 *  the one part that says what the call is about. Not every voicemail is
 *  transcribed, so '' is a normal answer and the caller falls back to the old
 *  whole-body snippet: this can only ADD information, never remove it. */
function spanishVmTranscript_(body) {
  const txt = String(body || '');
  const m = txt.match(/\bTranscript\b\s*:?\s*/i);
  if (!m) return '';
  return txt.slice(m.index + m[0].length).replace(/\s+/g, ' ').trim();
}

/** SP4 — the suppression threshold in SECONDS. CONFIG seed, Script Property
 *  override (the SPANISH_VM_SENDER pattern); 0 or unparseable disables the
 *  gate, which is deliberate: the operator can turn it off without a redeploy. */
function getSpanishVmMinSeconds_() {
  let v = null;
  try { v = PropertiesService.getScriptProperties().getProperty('SPANISH_VM_MIN_SECONDS'); } catch (e) {}
  if (v == null || String(v).trim() === '') v = CONFIG.SPANISH_VM_MIN_SECONDS;
  const n = parseInt(v, 10);
  return isFinite(n) && n > 0 ? n : 0;
}

/** The VM Gmail query — sender + quoted subject filter over the same window
 *  the main scan uses. */
function spanishVmQuery_(sender, filter, days) {
  return 'from:' + sender + ' subject:"' + String(filter).replace(/"/g, '') + '" newer_than:' + days + 'd';
}
/** ONE scope predicate for the by-id Spanish endpoints (ThreadBody / resolve /
 *  claim): a thread is in scope when its FIRST message is addressed to the
 *  configured inbox (To or Cc, exact address match) OR is a configured 8x8
 *  voicemail notification. Factored from the three inline checks when the
 *  voicemail fold widened the definition (operator 2026-08-25) — three sites
 *  drifting on a security check is the parallel-source class. */
function spanishThreadInScope_(firstMsg, addr) {
  if (spanishAddrListIncludes_(String(firstMsg.getTo() || '') + ',' + String(firstMsg.getCc() || ''), addr)) return true;
  return spanishVmMatch_(firstMsg.getFrom(), firstMsg.getSubject(), getSpanishVmSender_(), getSpanishVmFilter_());
}
/** Spanish Inbox access predicate — managers OR a bilingual rep listed in
 *  SPANISH_INBOX_MEMBERS (the same roster used to detect "resolved by a member";
 *  the reps who actually action the inbox). INV-31 amendment: the four Spanish
 *  endpoints gate on THIS, not isManager. Reps get the FULL feature (pending
 *  list + bodies + stats) — they're the responders. Bodies stay live-read /
 *  never stored (the PHI-adjacent posture is unchanged). */
function canSeeSpanishInbox_(emp) {
  if (!emp) return false;
  if (emp.isManager) return true;
  var members = getSpanishInboxMembers_();
  return !!members[String(emp.email || '').trim().toLowerCase()];
}
/** Stable short hash of the inbox address + member set, used to scope the stats
 *  cache key so editing SPANISH_INBOX_ADDRESS / SPANISH_INBOX_MEMBERS isn't masked
 *  by a stale (wrong-resolution) aggregate for up to the 5-min TTL. Mirrors cdrRosterHash_. */
function spanishCacheHash_(addr, members, vm) {
  // M11 (cycle 22): the voicemail settings decide what the aggregate COUNTS
  // (the fold's sender + subject filter, the short-voicemail threshold), so
  // they scope the key too — editing SPANISH_VM_MIN_SECONDS used to keep
  // serving the old counts for the TTL.
  const basis = String(addr || '') + '|' + Object.keys(members || {}).sort().join(',') +
    (vm ? '|vm:' + String(vm.sender || '') + '|' + String(vm.filter || '') + '|' + String(vm.minSec == null ? '' : vm.minSec) : '');
  return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, basis)
    .map(function (b) { return (b < 0 ? b + 256 : b).toString(16).padStart(2, '0'); }).join('');
}
/** F(cycle-8): exact-address membership test for a To/Cc header list. The
 *  prior scope guards did a raw substring `indexOf(addr)`, so ANY recipient
 *  string merely CONTAINING the inbox address (xspanishcalls@…, the address
 *  inside a display name) passed. Splits on commas, extracts each bare
 *  address (the emailAddrOnly_ rules), compares exactly. Pure — Node-pinned. */
function spanishAddrListIncludes_(headerList, addr) {
  const want = String(addr || '').trim().toLowerCase();
  if (!want) return false;
  return String(headerList || '').split(',').some(function (part) {
    return emailAddrOnly_(part) === want;
  });
}
/** F(cycle-8): the Gmail scan query. `to:` matches the To header only, so a
 *  request where the group inbox was Cc'd (a rep looping the group into an
 *  existing thread) never entered stats/pending/resolved. Brace-OR covers
 *  both headers. */
function spanishSearchQuery_(addr, days) {
  return '{to:' + addr + ' cc:' + addr + '} newer_than:' + days + 'd';
}
/** SP-2 (cycle 23 Batch 13) — a thread's messages as ROLES, in thread order:
 *  'request' (the requester writing: the email requester, or an 8x8 voicemail),
 *  'resolver' (a member reply — any non-requester when no member list is set,
 *  the old fallback; a member's message answers even on a thread a member
 *  opened, exactly as the first-reply rule read it), or 'other' (a cc'd colleague, a non-member, or the
 *  requester's COURTESY reply — `spanishIsCourtesyOnly_`, operator 2026-10-05 — NEUTRAL: it neither
 *  answers nor reopens). The first message is always the request.
 *  `kind` is 'email' or 'vm'. Reads From/Subject/Date, and the body (and, F10,
 *  the auto-reply headers) of a requester's later message. */
function spanishThreadRoles_(msgs, kind, members, haveMembers, vmSender, vmFilter) {
  const requester = msgs.length ? emailAddrOnly_(msgs[0].getFrom()) : '';
  return msgs.map(function (m, i) {
    const from = emailAddrOnly_(m.getFrom());
    let role;
    if (i === 0) role = 'request';
    else if (kind === 'vm') role = spanishVmMatch_(m.getFrom(), m.getSubject(), vmSender, vmFilter) ? 'request'
      : ((haveMembers ? !!members[from] : !!from) ? 'resolver' : 'other');
    else if (haveMembers && members[from]) role = 'resolver';   // a member's message answers, as before — even on a thread a member opened
    else if (from && from === requester) {
      // A thank-you is not a request (operator 2026-10-05), and neither is the
      // app's own resolved reply (SP1) — on a thread the deployer's mailbox
      // opened, that reply comes from the requester's own address. F3 (cycle
      // 26): a follow-up that QUOTES that reply is a request — the helper
      // reads the reply's own opening, not the marker anywhere in the body.
      const body = m.getPlainBody();
      if (spanishIsCourtesyOnly_(body, spanishMemberNames_()) || spanishIsAppReply_(body) || spanishIsAppNotice_(body)) role = 'other';   // R2b: nor the app's assignment note; R8: "Gracias Ana" is a thank-you
      // F10 (cycle 26): the requester's out-of-office answers the app's
      // reply-all on the same thread, from the requester's address — it
      // reopened the request it was resolved on, unclaimed, every time. An
      // automatic message is NEUTRAL. Only when the request itself was not
      // one: a phone system or a form mailer marks ALL its mail automatic, and
      // its second message is as real as its first (g159 — a rule that hides
      // work fails toward a look).
      else role = (spanishMsgAutomatic_(m) && !spanishMsgAutomatic_(msgs[0])) ? 'other' : 'request';
    }
    else role = (!haveMembers && from) ? 'resolver' : 'other';
    // 26post R2b: the app's own assignment note on this thread comes from the
    // deploying mailbox — a member, or (with no member list) any sender — and
    // would read as the answer, closing the request the moment it was
    // assigned. It is neutral. The body is read only for a would-be answer.
    // Cycle 28 F21: and so is a member's AUTOMATIC message — see the helper.
    if (role === 'resolver' && i > 0 && spanishAnswerNeutral_(m)) role = 'other';
    return { ms: m.getDate().getTime(), role: role, from: from };
  });
}
/** Cycle 28 F20 + F21 — ONE rule for "this would-be ANSWER answers nothing",
 *  asked by the roles walk above AND by the voicemail fold (spanishVmFold_),
 *  so the list and the resolve walk cannot disagree about a thread:
 *   - the app's own assignment note (26post R2b) — it OPENS with the note's
 *     lead (spanishIsAppNotice_). F20: the voicemail fold had no such test, so
 *     with `spanishAssignOnThread` on, assigning a voicemail took it off the
 *     list while the resolve walk still called it open;
 *   - an AUTOMATIC message (F21): a member's out-of-office answering a
 *     reply-all, or — with no member list, where any other sender answers — a
 *     bounce. The automatic rule (spanishMsgAutomatic_, F10) was asked of the
 *     requester's messages only, so such a message closed the request it
 *     answered. A header that cannot be read is "not automatic", as there.
 *  Neutral, never a resolve: a rule that closes work fails toward "a person
 *  should look" (g159). Asked only of a message that would otherwise answer,
 *  body first — it is the read the note test already made. */
function spanishAnswerNeutral_(m) {
  if (spanishIsAppNotice_(m.getPlainBody())) return true;
  return spanishMsgAutomatic_(m);
}
/** PURE (Node-pinned; cycle 26 F10) — is this an AUTOMATIC message (an
 *  out-of-office, an auto-reply)? `h` = {subject, autoSubmitted, xAutoreply}.
 *  The Dept Request rule (drReplyIsAutomatic_) with two tests left out ON
 *  PURPOSE: the sender's address (here the sender is the requester, whose first
 *  message was already taken as a request — or, since Cycle 28 F21, a member
 *  whose message would otherwise answer one) and the Precedence header (mail
 *  delivered through the group inbox carries `Precedence: list`, so that test
 *  would call every follow-up automatic). Plus the Spanish subjects. */
function spanishIsAutomatic_(h) {
  const o = h || {};
  if (/^\s*(respuesta autom[aá]tica|fuera de (la )?oficina)\b/i.test(String(o.subject || ''))) return true;
  return drReplyIsAutomatic_({ fromAddr: '', subject: o.subject, autoSubmitted: o.autoSubmitted, xAutoreply: o.xAutoreply, precedence: '' });
}
/** F10 — spanishIsAutomatic_ over a Gmail message. A header that cannot be
 *  read is "not automatic": the message stays a request. */
function spanishMsgAutomatic_(m) {
  const read = function (fn) { try { return fn(); } catch (_) { return ''; } };
  return spanishIsAutomatic_({
    subject: read(function () { return m.getSubject(); }),
    autoSubmitted: read(function () { return m.getHeader('Auto-Submitted'); }),
    xAutoreply: read(function () { return m.getHeader('X-Autoreply'); }),
  });
}
/** SP-2 follow-up (operator 2026-10-05): the words a COURTESY reply is made
 *  of — English and Spanish, accents folded. A requester's message whose new
 *  text is built only from these (plus punctuation and a courtesy emoji) is a
 *  thank-you, not a request. A word outside the list — a name, a TRX, a new
 *  ask — makes it a request: a heuristic that hides work fails toward a look
 *  (g159). Function words ("que", "de", "it") are here only so the common
 *  phrases parse whole; on their own they carry nothing. */
const SPANISH_COURTESY_WORDS_ = [
  'thanks', 'thank', 'you', 'u', 'thx', 'ty', 'tysm', 'much', 'many', 'so', 'very', 'a', 'lot', 'appreciated', 'appreciate',
  'it', 'i', 'ok', 'okay', 'okey', 'k', 'kk', 'perfect', 'great', 'got', 'sounds', 'good', 'awesome', 'cool', 'noted',
  'have', 'nice', 'day', 'received', 'all', 'set', 'wonderful', 'excellent', 'best', 'regards',
  'gracias', 'muchas', 'muchisimas', 'mil', 'muy', 'amable', 'perfecto', 'perfecta', 'excelente', 'genial', 'listo', 'lista',
  'entendido', 'entendida', 'vale', 'de', 'acuerdo', 'bueno', 'buena', 'buenas', 'saludos', 'bendiciones', 'dios', 'le', 'te',
  'les', 'bendiga', 'igualmente', 'que', 'tenga', 'buen', 'dia', 'tarde', 'noche', 'recibido', 'recibida', 'ya', 'esta',
  'todo', 'bien', 'super', 'claro', 'se', 'lo', 'agradezco', 'agradecida', 'agradecido', 'mucho', 'feliz',
];
/** PURE (Node-pinned) — 26post R8 (operator 2026-12-03): the Spanish inbox
 *  members' FIRST NAMES, folded to lower case without accents, for the
 *  courtesy rule — "Gracias Ana" is a thank-you to a member, not a new ask.
 *  From each member's roster name (its first word), and from a member address
 *  written first.last (the part before the dot). Two letters or more. */
function spanishMemberNamesFrom_(members, roster) {
  const out = [];
  const add = function (w) {
    const f = String(w || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '');
    if (f.length >= 2 && out.indexOf(f) < 0 && SPANISH_COURTESY_WORDS_.indexOf(f) < 0) out.push(f);
  };
  const m = members || {};
  Object.keys(m).forEach(function (e) {
    const local = String(e).split('@')[0];
    if (/[._-]/.test(local)) add(local.split(/[._-]/)[0]);
  });
  (roster || []).forEach(function (r) {
    if (r && m[String(r.email || '').trim().toLowerCase()]) add(String(r.name || '').trim().split(/\s+/)[0]);
  });
  return out;
}
/** The members' first names for this execution — read once and kept (the
 *  roles walk runs per thread). A roster that cannot be read leaves the names
 *  the addresses give: a missing name only makes a thank-you a request again,
 *  the direction that costs one click (g159). */
let _spanishMemberNames = null;
function spanishMemberNames_() {
  if (_spanishMemberNames) return _spanishMemberNames;
  const members = getSpanishInboxMembers_();
  const roster = [];
  try {
    const rows = getEmployeeRosterRows_();
    for (let i = 1; i < rows.length; i++) {
      const email = empRosterEmail_(rows[i]);
      if (email) roster.push({ email: email, name: String(rows[i][EMP.NAME] || '') });
    }
  } catch (e) { /* the addresses' names only */ }
  _spanishMemberNames = spanishMemberNamesFrom_(members, roster);
  return _spanishMemberNames;
}
/** PURE (Node-pinned; SP-2 follow-up, operator 2026-10-05) — is this message
 *  ONLY a courtesy reply ("Gracias!", "Thank you so much 🙏", "Ok, perfecto")?
 *  Reads the NEW text (`drReplyNewText_` — quoted history and the signature
 *  cut — then a "Sent from / Enviado desde" line dropped). True only when every
 *  word is a courtesy word, or there is no word and a courtesy emoji. A "?"
 *  or "¿", a digit, any other word, an empty new text or more than 200
 *  characters is a REQUEST — the direction that costs one click, never a
 *  hidden question. 26post R8: `names` (optional) are words that count as
 *  courtesy too — the members' first names, so "Gracias Ana" is a thank-you. */
function spanishIsCourtesyOnly_(body, names) {
  const t = drReplyNewText_(body).split('\n').filter(function (l) {
    return !/^\s*(enviado desde mi|sent from my|get outlook for|obtener outlook para)\b/i.test(l);
  }).join(' ').trim();
  if (!t || t.length > 200 || /[?¿0-9]/.test(t)) return false;
  const folded = t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const words = folded.split(/[^a-z]+/).filter(Boolean);
  if (!words.length) return /👍|🙏|🙂|😊|👌|❤/.test(t);
  const extra = names || [];
  return words.every(function (w) { return SPANISH_COURTESY_WORDS_.indexOf(w) >= 0 || extra.indexOf(w) >= 0; });
}
/** PURE (SP-2, cycle 23 Batch 13; Node-pinned) — a thread as a SEQUENCE of
 *  requests. M5 made every voicemail its own request; an email thread was one
 *  request for ever: the first member reply resolved it, so a requester's
 *  follow-up question after the answer never became pending, and a manual
 *  resolve hid the thread for good. Now, walking the messages in time order
 *  with the manual resolve placed AT its stamp:
 *   - a request message opens an episode, or joins the open one (a double-send
 *     is one request);
 *   - a resolver message closes the open episode (a second reply closes
 *     nothing — nor does a reply after a manual resolve: the first close wins);
 *   - the manual resolve closes the episode open at its stamp — a request after
 *     the click is new work. A legacy row with no stamp closes whatever is
 *     open at the end (nothing says when), as it always did.
 *  Returns { episodes: [{ firstIdx, lastIdx, reqMs, lastReqMs, resolveMs,
 *  resolverFrom, wasManual }], floorMs } — idx are message indexes. floorMs is
 *  when the thread last closed before the OPEN episode (a member reply, or a
 *  manual resolve): a claim older than it belonged to the request that was
 *  answered, so the reopened one comes back UNCLAIMED (operator 2026-10-05).
 *  0 when nothing closed before it, or nothing is open. */
function spanishEpisodes_(entries, manualRec) {
  const list = (entries || []).map(function (e, i) { return { role: e.role, ms: Number(e.ms) || 0, from: e.from || '', idx: i }; });
  // F13 (cycle 25): EVERY manual resolve is placed at its own stamp (oldest
  // first, so a later one lands after an earlier one). Only the latest was
  // kept, so a thread resolved twice read as one request resolved at the
  // second click, and the first resolve vanished.
  spanishManualStamps_(manualRec).forEach(function (m) {
    const mMs = Number(m.ms) || 0;
    let at = list.length;
    if (mMs) { at = 0; while (at < list.length && list[at].ms <= mMs) at++; }
    list.splice(at, 0, { role: 'manual', ms: mMs, from: String(m.by || ''), idx: -1 });
  });
  const eps = [];
  let cur = null, lastClose = 0;
  list.forEach(function (e) {
    if (e.role === 'request') {
      if (!cur) cur = { firstIdx: e.idx, lastIdx: e.idx, reqMs: e.ms, lastReqMs: e.ms, resolveMs: null, resolverFrom: '', wasManual: false, floorMs: lastClose };
      else { cur.lastIdx = e.idx; cur.lastReqMs = e.ms; }
    } else if (e.role === 'resolver') {
      if (!cur) return;
      cur.resolveMs = e.ms; cur.resolverFrom = e.from;
      eps.push(cur); cur = null; lastClose = e.ms;
    } else if (e.role === 'manual') {
      if (cur) {
        cur.resolveMs = Math.max(cur.reqMs, e.ms || cur.reqMs);
        cur.resolverFrom = e.from; cur.wasManual = true;
        eps.push(cur); cur = null;
      }
      if (e.ms > lastClose) lastClose = e.ms;
    }
  });
  const floorMs = cur ? cur.floorMs : 0;
  if (cur) eps.push(cur);
  eps.forEach(function (ep) { delete ep.floorMs; });
  return { episodes: eps, floorMs: floorMs };
}
/** SP-2 — the claim floor of one thread (email or voicemail), from its
 *  messages and its manual resolve. On a voicemail thread the episode walk
 *  opens on the same voicemails M5's per-voicemail rule leaves pending (a
 *  member reply after a voicemail, or a resolve stamped at or after it,
 *  closes it), so one rule serves both kinds. */
function spanishThreadFloorMs_(msgs, manualRec, members, haveMembers, vmSender, vmFilter) {
  if (!msgs || !msgs.length) return 0;
  const kind = (vmSender && vmFilter && spanishVmMatch_(msgs[0].getFrom(), msgs[0].getSubject(), vmSender, vmFilter)) ? 'vm' : 'email';
  return spanishEpisodes_(spanishThreadRoles_(msgs, kind, members, haveMembers, vmSender, vmFilter), manualRec).floorMs;
}
/** PURE (SP-2) — a claim, or null when it is older than the floor: it was on
 *  the request that was answered, not on the one that reopened. */
function spanishClaimLive_(claim, floorMs) {
  if (!claim || !claim.by) return null;
  return (Number(claim.atMs) || 0) >= (Number(floorMs) || 0) ? claim : null;
}

/** Spanish-inbox resolution stats (canSeeSpanishInbox_-gated — manager OR SPANISH_INBOX_MEMBERS, INV-31 amendment; read-only). Scans the
 *  DEPLOYER's Gmail for threads addressed to the group inbox over the last
 *  `days` and computes time-to-resolution (first inbound → first reply from a
 *  bilingual group member). PHI-free: returns counts + durations + requester
 *  email + age only — never the subject/body. 5-min cached. Requires the deploy
 *  account to be a member of the group (so it receives the threads). */
function getSpanishInboxStats(days) {
  try {
    const emp = getEmployeeInfo_();
    if (!canSeeSpanishInbox_(emp)) return { error: 'Spanish Inbox access required.' };
    let d = parseInt(days, 10); if (!d || d < 1) d = 30; if (d > 90) d = 90;
    const addr = getSpanishInboxAddress_();
    if (!addr) return { error: 'Spanish inbox not configured (set Script Property SPANISH_INBOX_ADDRESS).' };
    if (typeof GmailApp === 'undefined') return { error: 'Gmail is not available in this deployment.' };

    const cache = CacheService.getScriptCache();
    const members = getSpanishInboxMembers_();
    const haveMembers = Object.keys(members).length > 0;
    // Cache key is scoped by address + member set (not just `days`) so an operator
    // editing SPANISH_INBOX_ADDRESS / SPANISH_INBOX_MEMBERS isn't served a stale
    // aggregate computed under the old config for the TTL.
    const ckey = 'spanish_inbox_v6:' + d + ':' + spanishCacheHash_(addr, members,
      { sender: getSpanishVmSender_(), filter: getSpanishVmFilter_(), minSec: getSpanishVmMinSeconds_() });   // v2: manual resolves left the duration series (2026-09-10); v3: voicemails joined the counts (F-34, cycle 20); v4: an email thread counts each request episode (SP-2, cycle 23); v5: every manual resolve closes its own request (F13, cycle 25); v6: the per-member resolved counts (26post R2) — INV-85, a cached older aggregate must not keep serving the old numbers for the TTL
    // 26post R2: `self` rides beside the cached aggregate, never inside it —
    // the entry is shared by every caller.
    const me = String(emp.email || '').trim().toLowerCase();
    const hit = cache.get(ckey);
    if (hit) { try { const hr = JSON.parse(hit); hr.self = me; return hr; } catch (e) {} }

    const threads = GmailApp.search(spanishSearchQuery_(addr, d), 0, SPANISH_THREAD_SCAN_MAX);
    const manual = spanishManualResolvedMap_();
    const durations = [], bizDurations = [], pending = [];
    const byResolver = {};   // 26post R2 — {member: resolved}, the share chart's count rule (spanishResolverCount_)
    let resolvedCount = 0, manualCount = 0;
    const nowMs = Date.now();
    threads.forEach(function (th) {
      const msgs = th.getMessages();
      if (!msgs.length) return;
      const requester = emailAddrOnly_(msgs[0].getFrom());
      // SP-2 (cycle 23 Batch 13): a thread is a SEQUENCE of requests — each
      // answered episode is counted and timed, and an open one is pending.
      spanishEpisodes_(spanishThreadRoles_(msgs, 'email', members, haveMembers), manual[th.getId()]).episodes.forEach(function (ep) {
        if (ep.resolveMs != null) {
          resolvedCount++;
          spanishResolverCount_(byResolver, ep.resolverFrom);   // 26post R2 — a manual resolve counts, as on the chart
          // Operator 2026-09-10: a MANUAL mark-resolved counts as resolved but
          // NEVER as a response time — the stamp is when someone pressed the
          // button, not when the requester was answered. Counted separately so
          // the exclusion is visible (INV-187), and OUT of both series.
          if (ep.wasManual) { manualCount++; }
          else {
          durations.push(Math.max(0, Math.round((ep.resolveMs - ep.reqMs) / 60000)));   // wall-clock minutes
          // Operator 2026-08-31 — BUSINESS minutes are the headline: nobody
          // replies overnight or at the weekend, so a Friday-evening request
          // answered first thing Monday was counting as ~41 hours of "response
          // time". A null (corrupt stamp pair) is DROPPED from the business
          // series rather than substituted, so the two series can legitimately
          // differ in length — which is why each has its own count.
          const bizMin = businessMinutesBetween_(ep.reqMs, ep.resolveMs);
          if (bizMin != null) bizDurations.push(bizMin);
          }
        } else {
          pending.push({ requester: requester, ageHours: Math.round((nowMs - ep.reqMs) / 3600000) });
        }
      });
    });
    // F-34: the SAME voicemail fold the list runs. `seen` is the group-address
    // thread set, so a voicemail that also reached the group address is not
    // double-counted. A voicemail resolved by a member reply gets its duration
    // like any other request; a MANUAL resolve is counted and never timed, the
    // same exclusion the loop above applies (INV-187).
    const seenStats = {};
    threads.forEach(function (th) { seenStats[th.getId()] = true; });
    const vmFold = spanishVmFold_(d, manual, members, haveMembers, seenStats);
    vmFold.rows.forEach(function (r) {
      if (r.resolveMs == null) {
        pending.push({ requester: spanishVmCaller_(r.subject) || emailAddrOnly_(r.from),
                       ageHours: Math.round((nowMs - r.reqMs) / 3600000) });
        return;
      }
      resolvedCount++;
      spanishResolverCount_(byResolver, r.resolverFrom);   // 26post R2
      if (r.wasManual) { manualCount++; return; }
      durations.push(Math.max(0, Math.round((r.resolveMs - r.reqMs) / 60000)));
      const vmBizMin = businessMinutesBetween_(r.reqMs, r.resolveMs);
      if (vmBizMin != null) bizDurations.push(vmBizMin);
    });

    durations.sort(function (a, b) { return a - b; });
    bizDurations.sort(function (a, b) { return a - b; });
    const avg = durations.length ? Math.round(durations.reduce(function (s, x) { return s + x; }, 0) / durations.length) : null;
    const median = medianWhole_(durations);   // DR-3: a true median
    const bizAvg = bizDurations.length ? Math.round(bizDurations.reduce(function (s, x) { return s + x; }, 0) / bizDurations.length) : null;
    const bizMedian = medianWhole_(bizDurations);
    pending.sort(function (a, b) { return b.ageHours - a.ageHours; });
    const result = {
      address: addr, days: d,
      resolved: resolvedCount, pending: pending.length,
      manualCount: manualCount,   // marked resolved by hand — counted, never timed (operator 2026-09-10)
      avgMinutes: avg, medianMinutes: median,
      // Business-hours figures (weekends + US holidays excluded, counted only
      // within the business window). ADDITIVE — an older client keeps rendering
      // the wall-clock pair unchanged.
      avgBusinessMinutes: bizAvg, medianBusinessMinutes: bizMedian,
      businessCount: bizDurations.length,
      businessHours: businessHours_(),
      // Cycle-13 follow-on: `pendingList` / `pendingListCap` were REMOVED. The
      // list had NO client reader — both the Spanish tab and the Dashboard card
      // use the separate, uncapped, live-read `getSpanishInboxPending`, which is
      // richer (age, snippet, permalink) and deliberately never cached because
      // it carries request content. F18 correctly flagged the silent cap on this
      // field, but the honest fix for a capped list nobody renders is to stop
      // shipping it: it put PHI-adjacent subjects into the 5-minute CacheService
      // entry for no reader. `pending` (the COUNT) is unaffected and remains
      // authoritative.
      membersConfigured: Object.keys(members).length,
      // 26post R2 (operator 2026-12-01): resolved requests per member over the
      // window — the Dashboard card's "your share" against an even split. The
      // same count the Spanish tab's share chart takes from the resolved list
      // (one row per resolved request, a manual resolve included); the members
      // are shipped so a member with none is a zero, as on the chart.
      byResolver: byResolver, members: Object.keys(members),
      threadsScanned: threads.length,
      truncated: threads.length >= SPANISH_THREAD_SCAN_MAX || vmFold.truncated,
      // F-34 — the voicemail half of these figures, stated rather than folded
      // in silently. `vmOn` false means the fold is not configured (both
      // Script Properties unset), which is a different answer from "no
      // voicemails came in"; `vmSuppressed` / `vmUnparsed` are the same two
      // counters the pending list reports, on the same threshold.
      vmOn: vmFold.on, vmCounted: vmFold.rows.length,
      vmSuppressed: vmFold.suppressed, vmUnparsed: vmFold.unparsed,
      vmMinSeconds: vmFold.minSeconds,
    };
    cache.put(ckey, JSON.stringify(result), 300);
    result.self = me;
    return result;
  } catch (err) { return { error: 'Spanish inbox read failed: ' + err.message }; }
}
/** PURE (Node-pinned) — 26post R2: count one resolved request for its
 *  resolver. The share chart's rule (spanishResolverShares_): lowercased, and
 *  no resolver is "(unattributed)", never dropped. */
function spanishResolverCount_(map, resolver) {
  const k = String(resolver || '').trim().toLowerCase() || '(unattributed)';
  map[k] = (map[k] || 0) + 1;
}
/** ONE voicemail fold — the 8x8 A_Q_Spanish notifications, folded the same way
 *  for the LIST and for the STATS card (F-34, cycle 20).
 *
 *  Operator 2026-08-25 added the fold to `getSpanishInboxPending` only. 8x8
 *  mails each member's individual inbox rather than the group address, so a
 *  voicemail never matches `spanishSearchQuery_` and `getSpanishInboxStats`
 *  counted none of them: the Spanish tab listed the voicemails as pending work
 *  while the card above the list, computed from the same mailbox, said a
 *  smaller number. Nothing reconciled the two, and the card is what a manager
 *  quotes. Both surfaces now read this.
 *
 *  A voicemail has no reply-based resolution semantics of its own (nobody
 *  replies to no-reply@) — it leaves pending via the manual mark-resolved /
 *  claim machinery; a member reply on the notification thread also counts,
 *  mirroring the main loop. Both filter halves blank/unset → the fold is OFF
 *  (fail-quiet), and `on` says which, so a caller can tell "no voicemails" from
 *  "not configured" (INV-187).
 *
 *  The SP4 duration gate runs BEFORE the resolution check, deliberately: a
 *  hang-up is not work on either surface, so it is neither a pending card nor
 *  a resolved request, and `suppressed` counts every one the gate hid. It
 *  FAILS OPEN — an unreadable duration is shown and counted in `unparsed`
 *  instead, because the body is a vendor artifact and the silent failure costs
 *  a patient a callback.
 *
 *  SP-2 (cycle 23 Batch 13): each row also carries `resolverFrom` (the member
 *  whose reply resolved it, or whoever clicked) and its thread's `floorMs`
 *  (the claim floor — see spanishEpisodes_).
 *
 *  Returns the surviving threads with their resolution stamp; each caller
 *  builds its own shape from `thread`/`body` so neither pays for the other's
 *  fields (the list calls `getPermalink()`, the stats card does not). */
function spanishVmFold_(days, manual, members, haveMembers, seen) {
  const out = { rows: [], suppressed: 0, unparsed: 0, truncated: false,
                minSeconds: getSpanishVmMinSeconds_(), on: false };
  const vmSender = getSpanishVmSender_(), vmFilter = getSpanishVmFilter_();
  if (!vmSender || !vmFilter) return out;
  out.on = true;
  const vmThreads = GmailApp.search(spanishVmQuery_(vmSender, vmFilter, days), 0, SPANISH_THREAD_SCAN_MAX);
  out.truncated = vmThreads.length >= SPANISH_THREAD_SCAN_MAX;
  vmThreads.forEach(function (th) {
    const id = th.getId();
    if (seen && seen[id]) return;   // already folded in by the group-address pass
    const msgs = th.getMessages();
    if (!msgs.length) return;
    const req = msgs[0];
    // The query matches subject across the THREAD; re-check the first
    // message so a stray reply-match can't smuggle a foreign thread in.
    if (!spanishVmMatch_(req.getFrom(), req.getSubject(), vmSender, vmFilter)) return;
    // M5 (cycle 22): EVERY voicemail message in the thread is a request of its
    // own. Gmail threads same-subject mail, so a caller's repeat voicemails can
    // land in one conversation; only the FIRST was read, so once it was
    // answered (or marked resolved) every later voicemail vanished. Each is now
    // resolved only by a member reply AFTER it, or a manual resolve stamped at
    // or after it. A thread with one voicemail reads exactly as before.
    const replies = [];   // {idx, ms} of member replies, in thread order
    for (let i = 1; i < msgs.length; i++) {
      if (spanishVmMatch_(msgs[i].getFrom(), msgs[i].getSubject(), vmSender, vmFilter)) continue;
      const from = emailAddrOnly_(msgs[i].getFrom());
      // Cycle 28 F20 + F21: the roles walk's own rule — the app's assignment
      // note on this thread, or an automatic message, is not a call back.
      if ((haveMembers ? !!members[from] : !!from) && !spanishAnswerNeutral_(msgs[i])) replies.push({ idx: i, ms: msgs[i].getDate().getTime(), from: from });
    }
    // SP-2 (cycle 23 Batch 13): the claim floor — when the thread last closed
    // before its pending voicemails, so a claim on the answered one does not
    // ride the repeat voicemail (it comes back unclaimed).
    const floorMs = spanishThreadFloorMs_(msgs, manual && manual[id], members, haveMembers, vmSender, vmFilter);
    for (let k = 0; k < msgs.length; k++) {
      const m = msgs[k];
      if (k > 0 && !spanishVmMatch_(m.getFrom(), m.getSubject(), vmSender, vmFilter)) continue;
      // ONE getPlainBody(): the gate and the transcript read the same string.
      const body = String(m.getPlainBody() || '');
      const verdict = spanishVmTooShort_(spanishVmDurationSec_(body), out.minSeconds);
      if (verdict === 'short') { out.suppressed++; continue; }
      if (verdict === 'unparsed') out.unparsed++;
      const reqMs = m.getDate().getTime();
      const vm = spanishVmResolution_(k, reqMs, replies, manual && manual[id]);
      // SP-2 — who resolved it: the member whose reply did, or whoever clicked.
      let resolverFrom = '';
      if (vm.resolveMs != null) {
        if (vm.wasManual) resolverFrom = vm.by || '';   // F13 — the click that resolved THIS voicemail
        else for (let r = 0; r < replies.length; r++) { if (replies[r].idx > k) { resolverFrom = replies[r].from; break; } }
      }
      out.rows.push({ threadId: id, thread: th, from: m.getFrom(), subject: m.getSubject(), msgIndex: k,
                      reqMs: reqMs, resolveMs: vm.resolveMs, wasManual: vm.wasManual, body: body,
                      resolverFrom: resolverFrom, floorMs: floorMs });
    }
  });
  return out;
}
/** PURE (M5, cycle 22) — how voicemail message `idx` (received `reqMs`) was
 *  resolved: by the first member reply AFTER it, else by a manual resolve
 *  stamped at or after it. A manual row with no stamp (legacy, ms 0) resolves
 *  every voicemail in the thread, as it always did — nothing says when. */
function spanishVmResolution_(idx, reqMs, replies, manualRec) {
  for (let i = 0; i < (replies || []).length; i++) {
    if (replies[i].idx > idx) return { resolveMs: replies[i].ms, wasManual: false };
  }
  // F13 (cycle 25): the FIRST manual resolve at or after the voicemail — a
  // later one resolved a later voicemail, and stamping this one with it
  // stretched its time to the second click. `by` is whoever made that click.
  const stamps = spanishManualStamps_(manualRec);
  for (let j = 0; j < stamps.length; j++) {
    const mMs = Number(stamps[j].ms) || 0;
    if (!mMs || mMs >= reqMs) return { resolveMs: Math.max(reqMs, mMs || reqMs), wasManual: true, by: String(stamps[j].by || '') };
  }
  return { resolveMs: null, wasManual: false };
}
/** Pending (unresolved) Spanish-inbox requests as task cards — canSeeSpanishInbox_-gated (INV-31 amendment),
 *  live-read (NOT cached/stored, since it carries request content). Returns
 *  subject + a short snippet + an Open-in-Gmail permalink per open thread; the
 *  full body is fetched on demand via getSpanishInboxThreadBody. PHI note: the
 *  body may reference a patient/call — that's why it's gate-restricted + never
 *  persisted. */
function getSpanishInboxPending(days) {
  try {
    const emp = getEmployeeInfo_();
    if (!canSeeSpanishInbox_(emp)) return { error: 'Spanish Inbox access required.' };
    return spanishPendingCore_(days, emp);
  } catch (err) { return { error: 'Spanish inbox read failed: ' + err.message }; }
}
/** SP-4 (cycle 23): the pending read WITHOUT the caller gate, for a caller that
 *  has already passed its own — the scheduled auto-assign runs as the trigger's
 *  installer, who passes the trigger gate (a MANAGER_EMAILS address) but may
 *  not be a roster member or manager, so the gated endpoint refused every run.
 *  `emp` only names the caller (`self`); it may be the SYSTEM actor. */
function spanishPendingCore_(days, emp) {
  try {
    let d = parseInt(days, 10); if (!d || d < 1) d = 30; if (d > 90) d = 90;
    const addr = getSpanishInboxAddress_();
    if (!addr) return { error: 'Spanish inbox not configured (set Script Property SPANISH_INBOX_ADDRESS).' };
    if (typeof GmailApp === 'undefined') return { error: 'Gmail is not available in this deployment.' };
    const members = getSpanishInboxMembers_();
    const haveMembers = Object.keys(members).length > 0;
    const threads = GmailApp.search(spanishSearchQuery_(addr, d), 0, SPANISH_THREAD_SCAN_MAX);
    const manual = spanishManualResolvedMap_();   // SP-3: a failed read is the endpoint's error
    // pilot round 2 — advisory claim per thread. SP-3 (cycle 23): an unreadable
    // claims tab is NOT "nobody has claimed anything" — the list still renders
    // (the claims are advisory) but says so, and auto-assign refuses on it.
    let claims = {}, claimsUnavailable = '';
    try { claims = spanishClaimsMap_(); } catch (eC) { claimsUnavailable = String(eC.message || eC); }
    const deptIdx = spanishSenderDeptSafe_();   // Batch C — a failed read is said, never "Other"
    const out = [];
    const nowMs = Date.now();
    threads.forEach(function (th) {
      const msgs = th.getMessages();
      if (!msgs.length) return;
      const tid = th.getId();
      // SP-2 (cycle 23 Batch 13): a thread is a sequence of requests — the
      // card is its OPEN one, if any. A requester's follow-up after an answer
      // (or after a manual resolve) is pending again; its claim floor drops
      // the claim of the request that was answered (operator 2026-10-05: a
      // reopened request comes back UNCLAIMED).
      const epRes = spanishEpisodes_(spanishThreadRoles_(msgs, 'email', members, haveMembers), manual[tid]);
      const open = epRes.episodes.length ? epRes.episodes[epRes.episodes.length - 1] : null;
      if (!open || open.resolveMs != null) return;   // only pending
      const req = msgs[0];
      const requester = emailAddrOnly_(req.getFrom());
      const shown = msgs[open.lastIdx];   // the newest message of the open request
      const bodyRaw = String(shown.getPlainBody() || '').replace(/\s+/g, ' ').trim();
      out.push({
        threadId: tid,
        requester: requester,
        senderDept: deptIdx.index[requester.toLowerCase()] || '',   // Batch C — the grouping's department
        receivedMs: open.reqMs,                                     // Batch C — the card's received date
        shownMs: open.lastReqMs,                                    // Cycle 28 F22 — the newest request this card shows; a resolve sends it back
        ageHours: Math.round((nowMs - open.reqMs) / 3600000),
        escalated: spanishEscalated_(nowMs - open.reqMs),   // E4 (G5): 7+ calendar days
        subject: req.getSubject() || '(no subject)',
        snippet: bodyRaw.slice(0, 240),
        hasMore: bodyRaw.length > 240,
        permalink: th.getPermalink(),
        claim: spanishClaimLive_(claims[tid], epRes.floorMs),   // pilot round 2 — {by, assignedBy, atMs} | null
        followUp: epRes.episodes.length > 1,   // SP-2 — additive: an earlier request on this thread was answered
        claimFloorMs: epRes.floorMs,           // SP-2 — a claim older than this belongs to the answered request
      });
    });
    // ONE voicemail fold, shared with getSpanishInboxStats since F-34.
    // Cycle 28 F28: `seen` is EVERY thread the group-address walk read, as the
    // stats card's and the resolved list's are — not only the ones it found
    // pending. A voicemail thread that also reached the group address and was
    // answered there was left out of `seen`, so the fold read it again by the
    // voicemail rule and drew a card for a request the walk had closed.
    const seen = {};
    threads.forEach(function (th) { seen[th.getId()] = true; });
    const vmFold = spanishVmFold_(d, manual, members, haveMembers, seen);
    const vmTruncated = vmFold.truncated;
    const vmSuppressed = vmFold.suppressed, vmUnparsed = vmFold.unparsed;
    const vmMinSec = vmFold.minSeconds;
    // M5: a thread can now carry several pending voicemails. The card list is
    // keyed by THREAD (resolve / claim / body all act on the thread), so one
    // card per thread: its NEWEST pending voicemail, with `vmPending` saying
    // how many are waiting. The stats card counts each one.
    const vmPendingByThread = {};
    vmFold.rows.forEach(function (r) {
      if (r.resolveMs != null) return;
      const cur = vmPendingByThread[r.threadId];
      vmPendingByThread[r.threadId] = { row: (!cur || r.reqMs > cur.row.reqMs) ? r : cur.row, n: (cur ? cur.n : 0) + 1 };
    });
    Object.keys(vmPendingByThread).forEach(function (tid) {
      const r = vmPendingByThread[tid].row;
      // SP5 — the transcript is what the rep needs; the 8x8 chrome ahead of
      // it ate almost the whole 240-char snippet. No transcript (not every
      // voicemail is transcribed) falls back to the whole-body snippet, so
      // this can only ADD information.
      const vmText = spanishVmTranscript_(r.body) || r.body.replace(/\s+/g, ' ').trim();
      out.push({
        threadId: r.threadId,
        kind: 'voicemail',
        requester: spanishVmCaller_(r.subject) || emailAddrOnly_(r.from),
        receivedMs: r.reqMs,   // Batch C
        shownMs: r.reqMs,      // Cycle 28 F22 — the newest pending voicemail, the one this card shows
        ageHours: Math.round((nowMs - r.reqMs) / 3600000),
        escalated: spanishEscalated_(nowMs - r.reqMs),   // E4 (G5)
        subject: r.subject || '(no subject)',
        snippet: vmText.slice(0, 240),
        hasMore: vmText.length > 240,
        permalink: r.thread.getPermalink(),
        claim: spanishClaimLive_(claims[r.threadId], r.floorMs),   // SP-2 — a claim on an answered voicemail does not ride the repeat
        followUp: !!(r.floorMs),               // SP-2 — an earlier voicemail on this thread was answered
        claimFloorMs: r.floorMs || 0,
        vmPending: vmPendingByThread[tid].n,   // M5 — additive; 1 for an unthreaded voicemail
      });
    });
    out.sort(function (a, b) { return b.ageHours - a.ageHours; });
    const floors = {};
    out.forEach(function (x) { if (x.claimFloorMs) floors[x.threadId] = x.claimFloorMs; });
    spanishPendingIdsPut_(d, out.map(function (x) { return x.threadId; }), floors,
      out.filter(function (x) { return x.escalated; }).map(function (x) { return x.threadId; }));   // E4: + the escalated ids   // 22post C-8 — ids (and SP-2 claim floors) only, never content
    // Round 2 additive fields: `members` (the assign-select options — the same
    // internal team emails getSpanishInboxResolved already ships behind this
    // gate) and `self` (the caller's lowercased email, so the client can tell
    // "claimed by me" apart without a second identity source).
    return { address: addr, days: d, pending: out, escalateDays: SPANISH_ESCALATE_DAYS,   // E4 (G5): the client names the rule from here
      resolveOutcomes: SPANISH_RESOLVE_OUTCOMES, resolveNoteMax: SPANISH_RESOLVE_NOTE_MAX,   // SP1: the resolve dialog's choices come from here, never a client copy
      truncated: threads.length >= SPANISH_THREAD_SCAN_MAX || vmTruncated,
      // SP4 — what the gate HID, and the threshold it hid it at. A filter
      // nobody can see is a filter that can fail silently forever.
      vmSuppressed: vmSuppressed, vmUnparsed: vmUnparsed, vmMinSeconds: vmMinSec,
      members: Object.keys(members), self: String((emp && emp.email) || '').trim().toLowerCase(),
      claimsUnavailable: claimsUnavailable, deptUnavailable: deptIdx.unavailable };
  } catch (err) { return { error: 'Spanish inbox read failed: ' + err.message }; }
}
/** Resolved Spanish-inbox requests over the window (canSeeSpanishInbox_-gated, live-read,
 *  never stored — same posture as the pending list). For each resolved request
 *  (SP-2: a thread can carry several — one row each) returns who resolved it + how long it took, newest-resolved first. PHI-lean:
 *  subject only (no body snippet — the on-demand getSpanishInboxThreadBody expand
 *  is the body path if ever needed). */
function getSpanishInboxResolved(days) {
  try {
    const emp = getEmployeeInfo_();
    if (!canSeeSpanishInbox_(emp)) return { error: 'Spanish Inbox access required.' };
    let d = parseInt(days, 10); if (!d || d < 1) d = 30; if (d > 90) d = 90;
    const addr = getSpanishInboxAddress_();
    if (!addr) return { error: 'Spanish inbox not configured (set Script Property SPANISH_INBOX_ADDRESS).' };
    if (typeof GmailApp === 'undefined') return { error: 'Gmail is not available in this deployment.' };
    const members = getSpanishInboxMembers_();
    const haveMembers = Object.keys(members).length > 0;
    const threads = GmailApp.search(spanishSearchQuery_(addr, d), 0, SPANISH_THREAD_SCAN_MAX);
    const manual = spanishManualResolvedMap_();
    const deptIdx = spanishSenderDeptSafe_();   // Batch C
    const out = [];
    const seenR = {};
    threads.forEach(function (th) {
      seenR[th.getId()] = true;
      const msgs = th.getMessages();
      if (!msgs.length) return;
      const req = msgs[0];
      const requester = emailAddrOnly_(req.getFrom());
      // SP-2 (cycle 23 Batch 13): ONE row per answered REQUEST on the thread —
      // the first reply resolved the thread for ever, so a follow-up's answer
      // was never listed or attributed. When a reply and a manual resolve
      // both follow a request, whichever came FIRST closed it (a reply after
      // the click closes nothing; the old rule let a later reply win).
      spanishEpisodes_(spanishThreadRoles_(msgs, 'email', members, haveMembers), manual[th.getId()]).episodes.forEach(function (ep) {
        if (ep.resolveMs == null) return;   // only resolved
        out.push({
          threadId: th.getId(),
          requester: requester,
          senderDept: deptIdx.index[requester.toLowerCase()] || '',   // Batch C
          receivedMs: ep.reqMs,                                       // Batch C
          resolver: ep.resolverFrom,
          manual: ep.wasManual,
          // A manual mark-resolved has NO response time (the stamp is the click,
          // not the answer) — null, the voicemail shape, never a number (2026-09-10).
          resolveMinutes: ep.wasManual ? null : businessMinutesBetween_(ep.reqMs, ep.resolveMs),
          resolveWallMinutes: ep.wasManual ? null : Math.max(0, Math.round((ep.resolveMs - ep.reqMs) / 60000)),
          resolvedAtMs: ep.resolveMs,
          subject: req.getSubject() || '(no subject)',
          permalink: th.getPermalink(),
        });
      });
    });
    // Operator 2026-08-25: resolved VOICEMAILS join the resolved list (and
    // therefore the resolution-share chart, which attributes manual resolves
    // to whoever clicked). SP-2: from the SAME fold the stats card counts —
    // one row per resolved voicemail. A MANUAL resolve has no resolveMinutes
    // (the clock would measure "notification arrived → someone clicked
    // resolved", which is not a response time); a member REPLY is timed, as
    // the stats card has timed it since F-34. Group-address threads are the
    // loop above's (seenR), as on the stats card.
    const vmFoldR = spanishVmFold_(d, manual, members, haveMembers, seenR);
    vmFoldR.rows.forEach(function (r) {
      if (r.resolveMs == null) return;
      out.push({
        threadId: r.threadId,
        kind: 'voicemail',
        requester: spanishVmCaller_(r.subject) || emailAddrOnly_(r.from),
        receivedMs: r.reqMs,   // Batch C
        resolver: r.resolverFrom,
        manual: r.wasManual,
        resolveMinutes: r.wasManual ? null : businessMinutesBetween_(r.reqMs, r.resolveMs),
        resolveWallMinutes: r.wasManual ? null : Math.max(0, Math.round((r.resolveMs - r.reqMs) / 60000)),
        resolvedAtMs: r.resolveMs,
        subject: r.subject || '(no subject)',
        permalink: r.thread.getPermalink(),
      });
    });
    out.sort(function (a, b) { return b.resolvedAtMs - a.resolvedAtMs; });   // newest resolved first
    // FO-26-37 (operator 2026-12-02 — "should be for managers only"): another
    // member's reply time is a figure about THEM. A non-manager is sent their
    // own times and nobody else's — the counts, resolvers and dates stay.
    spanishResolvedTimesFor_(out, emp);
    // 26post R8 (FO-26-36): assignment → resolution, for managers only (the
    // operator: "that data should be manager-only") — computed for no one else.
    const assignUnavailable = spanishAssignTimes_(out, emp);
    // Resolution-share chart (operator 2026-08-17): ship the configured member
    // list so a member who resolved NOTHING renders as a zero bar — the
    // fairness check is exactly about them. Internal team emails, behind the
    // same canSeeSpanishInbox_ gate as everything else here.
    return { address: addr, days: d, resolved: out, members: Object.keys(members),
      truncated: threads.length >= SPANISH_THREAD_SCAN_MAX || vmFoldR.truncated,
      deptUnavailable: deptIdx.unavailable, assignUnavailable: assignUnavailable };
  } catch (err) { return { error: 'Spanish inbox read failed: ' + err.message }; }
}
/** PURE (Node-pinned) — FO-26-37: strip the reply times from every resolved
 *  row that is not the caller's own, unless the caller is a manager. The row
 *  says its time was withheld (`timeHidden`), so the page never reads the
 *  missing figure as a manual resolve or a lost one. Mutates and returns. */
function spanishResolvedTimesFor_(rows, emp) {
  if (emp && emp.isManager) return rows;
  const me = String((emp && emp.email) || '').trim().toLowerCase();
  (rows || []).forEach(function (r) {
    if (!r) return;
    // 26post R8 (FO-26-36): assignment times are for managers only — even a
    // member's own.
    ['assignedTo', 'assignedBy', 'assignedMs', 'assignMinutes', 'assignWallMinutes'].forEach(function (k) { delete r[k]; });
    if (r.manual || String(r.resolver || '').trim().toLowerCase() === me) return;
    r.resolveMinutes = null; r.resolveWallMinutes = null; r.timeHidden = true;
  });
  return rows;
}
/** PURE (M5 follow-up) — which message a thread's body is read from: on a
 *  voicemail thread (its FIRST message is an 8x8 notification) the NEWEST
 *  voicemail message, with the count of voicemails; otherwise the requester's
 *  NEWEST message that is not a courtesy reply (SP-2, cycle 23 Batch 13 — the pending card of a reopened
 *  thread shows the follow-up, so Expand must too; a thread with one request
 *  message reads exactly as before), vmCount 0. */
function spanishThreadBodyMessage_(msgs, vmSender, vmFilter) {
  const first = msgs[0];
  if (!spanishVmMatch_(first.getFrom(), first.getSubject(), vmSender, vmFilter)) {
    const requester = emailAddrOnly_(first.getFrom());
    let newestReq = first;
    msgs.forEach(function (m, k) {
      if (k > 0 && requester && emailAddrOnly_(m.getFrom()) === requester) {
        const b = m.getPlainBody();
        if (!spanishIsCourtesyOnly_(b, spanishMemberNames_()) && !spanishIsAppNotice_(b)) newestReq = m;   // a thank-you is not the request; nor (R2b) the app's note, on a thread the deployer opened
      }
    });
    return { msg: newestReq, vmCount: 0 };
  }
  let newest = first, n = 0;
  msgs.forEach(function (m, k) {
    if (k > 0 && !spanishVmMatch_(m.getFrom(), m.getSubject(), vmSender, vmFilter)) return;
    n++;
    newest = m;   // thread order is time order
  });
  return { msg: newest, vmCount: n };
}
/** Full body of one Spanish-inbox request thread (canSeeSpanishInbox_-gated, on-demand
 *  expand). Scope-guarded: only returns the body if the thread is actually
 *  addressed to the configured inbox, so a manager can't pull arbitrary thread
 *  bodies by id. Live-read, never stored. */
function getSpanishInboxThreadBody(threadId) {
  try {
    const emp = getEmployeeInfo_();
    if (!canSeeSpanishInbox_(emp)) return { error: 'Spanish Inbox access required.' };
    if (typeof GmailApp === 'undefined') return { error: 'Gmail is not available.' };
    const addr = getSpanishInboxAddress_();
    // Fail closed: without a configured inbox there's no scope to guard against,
    // so refuse rather than letting an arbitrary thread id be read by id.
    if (!addr) return { error: 'Spanish inbox not configured.' };
    const th = GmailApp.getThreadById(String(threadId || ''));
    if (!th) return { error: 'Thread not found.' };
    const msgs = th.getMessages();
    if (!msgs.length) return { error: 'Empty thread.' };
    const first = msgs[0];
    // ONE scope predicate (inbox-addressed OR a configured 8x8 VM notification
    // — operator 2026-08-25); exact address match per F(cycle-8).
    if (!spanishThreadInScope_(first, addr))
      return { error: 'Not a Spanish-inbox thread.' };
    // M5 follow-up (cycle 22): a repeat caller's voicemails share a thread,
    // and the pending card shows the NEWEST one — the first message is the
    // oldest, so Expand showed a different voicemail from the snippet above
    // it. On a voicemail thread the body is the newest voicemail (the one a
    // pending card names: a reply after it would have resolved every one).
    const pick = spanishThreadBodyMessage_(msgs, getSpanishVmSender_(), getSpanishVmFilter_());
    return {
      threadId: String(threadId),
      subject: pick.msg.getSubject() || '(no subject)',
      body: String(pick.msg.getPlainBody() || '').trim().slice(0, 8000),
      vmCount: pick.vmCount,   // additive; 0 for an email request thread
      permalink: th.getPermalink(),
    };
  } catch (err) { return { error: 'Read failed: ' + err.message }; }
}
function getOrCreateSpanishResolvedSheet_() {
  const ss = getAdpSS_();
  let sh = ss.getSheetByName(SPANISH_RESOLVED_TAB);
  if (!sh) {
    sh = ss.insertSheet(SPANISH_RESOLVED_TAB);
    sh.appendRow(sheetSafeRow_([`Timestamp (${tzAbbr_(CONFIG.TIMEZONE)})`, 'ThreadId', 'ResolvedBy', 'ResolvedAtMs', 'Outcome', 'EnteredBy']));
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < 6) {
    // SP1: the trailing Outcome column; 26post R2: EnteredBy — the manager who
    // marked it resolved FOR the member in ResolvedBy (blank: they did it
    // themselves). The header self-heals once; older rows read both blank.
    // The readers take four columns — the credit is ResolvedBy's.
    if (sh.getLastColumn() < 5) sh.getRange(1, 5).setValue(sheetSafe_('Outcome'));
    sh.getRange(1, 6).setValue(sheetSafe_('EnteredBy'));
  }
  return sh;
}
/** SP-3 (cycle 23) — the first row of an append-only Spanish state tab worth
 *  reading: the row after the LAST one stamped (column `msCol`, an epoch-ms
 *  NUMBER) before `cutoffMs`. A legacy row with no stamp sits ABOVE every
 *  stamped row, so it falls before such a row too; with no row before the
 *  cutoff the whole tab is read. One column read, then the caller reads the
 *  span. PURE over `msCells` (a getValues() column). */
function spanishSpanStartRow_(msCells, cutoffMs) {
  let lastOld = -1;
  for (let i = 0; i < (msCells || []).length; i++) {
    const ms = Number(msCells[i] && msCells[i][0]);
    if (ms > 0 && ms < cutoffMs) lastOld = i;
  }
  return 2 + lastOld + 1;   // data starts at row 2
}
function spanishSpanRows_(sh, msCol, width) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  const cutoff = Date.now() - SPANISH_STATE_SPAN_DAYS * 86400000;
  const start = spanishSpanStartRow_(sh.getRange(2, msCol, last - 1, 1).getValues(), cutoff);
  if (start > last) return [];
  return sh.getRange(start, 1, last - start + 1, width).getValues();
}
/** PURE (Node-pinned) — fold SpanishManualResolved rows (oldest → newest) into
 *  { threadId: { by, ms, all: [{by, ms}] } }. SP-1 (cycle 23): the LATEST stamped row wins. The
 *  first-wins fold froze a thread at its first resolve, so a repeat voicemail
 *  that arrived after it could never be resolved (the endpoint answered
 *  "already") and stayed pending, counted and assignable for the whole window.
 *  A legacy row with no stamp (ms 0) resolved EVERY voicemail in the thread and
 *  is kept as such — nothing says when it happened. */
function spanishManualResolvedFold_(rows) {
  const out = {};
  (rows || []).forEach(function (r) {
    const tid = String((r && r[1]) || '').trim();
    if (!tid) return;
    const ms = Number(r[3]) || 0;
    if (out[tid] && !out[tid].ms) return;   // a legacy resolve-all stands
    // F13 (cycle 25): `by`/`ms` are the LATEST (the "already" check reads
    // them); `all` keeps EVERY resolve, oldest first — each closed the request
    // open at its own stamp, and folding them to one merged two requests.
    const rec = out[tid] || (out[tid] = { by: '', ms: 0, all: [] });
    rec.by = String(r[2] || ''); rec.ms = ms;
    rec.all.push({ by: rec.by, ms: ms });
  });
  return out;
}
/** PURE (F13, cycle 25) — a manual-resolve record's stamps, oldest first: the
 *  fold's `all`, or the record itself (a `{by, ms}` from an older caller). */
function spanishManualStamps_(rec) {
  if (!rec) return [];
  return (Array.isArray(rec.all) && rec.all.length) ? rec.all : [rec];
}
/** Manually-resolved threads over the state span: { threadId: { by, ms } }.
 *  No tab yet (nothing ever marked) reads as empty; SP-3: a FAILED read
 *  throws — every caller either refuses or names the failure, because "no
 *  resolves" would put every resolved request back on the pending list. */
function spanishManualResolvedMap_() {
  const sh = getAdpSS_().getSheetByName(SPANISH_RESOLVED_TAB);
  if (!sh) return {};
  return spanishManualResolvedFold_(spanishSpanRows_(sh, 4, 4));
}
/** SP-1 — the newest message's time in a thread (a repeat voicemail, or any
 *  later mail), against which an existing manual resolve is judged. */
function spanishThreadLatestMs_(msgs, selfAddrs) {
  let m = 0;
  (msgs || []).forEach(function (x) {
    // SP1: the app's own resolved reply is not new work — counting it made a
    // second click after the reply resolve (and reply) again.
    if (selfAddrs && selfAddrs[emailAddrOnly_(x.getFrom())]) {
      const b = x.getPlainBody();
      if (spanishIsAppReply_(b) || spanishIsAppNotice_(b)) return;   // 26post R2b: nor is its assignment note
    }
    const t = x.getDate().getTime(); if (t > m) m = t;
  });
  return m;
}
// ── SP1 (operator 2026-11-09): resolve with an outcome, and a reply ────────
/** PURE (Node-pinned) — the resolve's outcome and note: a known outcome key or
 *  none (an older page sends none — the resolve still works, the reply simply
 *  names no outcome); a note trimmed, its line breaks kept, capped at
 *  SPANISH_RESOLVE_NOTE_MAX. An unknown key is refused. */
function spanishResolveInput_(outcome, note) {
  const k = String(outcome == null ? '' : outcome).trim();
  if (k && !Object.prototype.hasOwnProperty.call(SPANISH_RESOLVE_OUTCOMES, k)) return { error: 'Choose how the request ended.' };
  const n = String(note == null ? '' : note).replace(/\r\n?/g, '\n').trim().slice(0, SPANISH_RESOLVE_NOTE_MAX);
  return { outcome: k, outcomeLabel: k ? SPANISH_RESOLVE_OUTCOMES[k] : '', note: n };
}
/** PURE (Node-pinned) — is this message body the app's own resolved reply?
 *  F3 (cycle 26): it OPENS with the reply's lead and carries the marker. The
 *  marker anywhere was the old test, and a requester's follow-up quotes the
 *  app's reply — marker and all — so "that didn't work, please call again"
 *  was read as the app talking and never became a request. A message that
 *  quotes the reply opens with the person's words or a quote header, never
 *  with the lead; a note inside the real reply cannot change how it opens. */
function spanishIsAppReply_(body) {
  const t = String(body == null ? '' : body).replace(/^\s+/, '');
  return t.indexOf(SPANISH_APP_REPLY_LEAD) === 0 && t.indexOf(SPANISH_APP_REPLY_MARKER) > 0;
}
/** PURE (Node-pinned) — 26post R2b: is this message body the app's own
 *  assignment note? It OPENS with the lead and carries the marker — the
 *  spanishIsAppReply_ rule (F3): a member's answer that quotes the note opens
 *  with their own words, so it is still an answer. */
function spanishIsAppNotice_(body) {
  const t = String(body == null ? '' : body).replace(/^\s+/, '');
  return t.indexOf(SPANISH_ASSIGN_NOTICE_LEAD) === 0 && t.indexOf(SPANISH_ASSIGN_NOTICE_MARKER) > 0;
}
/** PURE (Node-pinned) — 26post R2b: the note's words. `o` = { assignee (a
 *  label), actor (a label, '' for the scheduled run), kind ('email' | 'vm') }.
 *  It opens with the lead (spanishIsAppNotice_), says how the request is
 *  answered — Reply all, which reaches the requester and the Spanish inbox and
 *  resolves it; for a voicemail a call back and the app — and ends with the
 *  marker. Every value esc_'d in the HTML. */
function spanishThreadNoticeParts_(o) {
  const x = o || {};
  const P = CN_EMAIL_PALETTE;
  const head = SPANISH_ASSIGN_NOTICE_LEAD + String(x.assignee || 'you') + (x.actor ? ' by ' + x.actor : '') + '.';
  const how = x.kind === 'vm'
    ? 'This is a voicemail: call the caller back, then mark it resolved in the Spanish Inbox in Team Tools.'
    : 'To answer it, Reply all on this conversation — your reply goes to the requester and the Spanish inbox, and Team Tools marks the request resolved when it arrives. Replying to this note works too: it is addressed back to them.';
  const text = head + '\n\n' + how + '\n\n' + SPANISH_ASSIGN_NOTICE_MARKER;
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:' + P.ink + ';line-height:1.5;">' +
      '<p style="margin:0 0 8px;"><b>' + esc_(head) + '</b></p>' +
      '<p style="margin:0 0 8px;">' + esc_(how) + '</p>' +
      '<p style="margin:10px 0 0;font-size:11px;color:' + P.muted + ';">' + esc_(SPANISH_ASSIGN_NOTICE_MARKER) + '</p>' +
    '</div>';
  return { text: text, html: html };
}
/** PURE (Node-pinned) — RFC 2047 for a header value: as is when it is plain
 *  ASCII, else one UTF-8 base64 word. `b64` encodes a string's UTF-8 bytes. */
function spanishMimeWord_(v, b64) {
  const s = String(v == null ? '' : v).replace(/[\r\n]+/g, ' ');
  return /^[\x20-\x7e]*$/.test(s) ? s : '=?UTF-8?B?' + b64(s) + '?=';
}
/** PURE (Node-pinned) — 26post R2b: the note as an RFC 2822 message. `o` =
 *  { from, fromName, to, replyTo: [addr], bcc: [addr], subject, inReplyTo,
 *  references, text, html, boundary, b64 }. The subject keeps the request's
 *  (with "Re: ") and In-Reply-To / References name the request, so the
 *  assignee's mailbox files the note in the conversation they already have.
 *  A header value never carries a line break (no header injection). */
function spanishThreadNoticeRaw_(o) {
  const clean = function (v) { return String(v == null ? '' : v).replace(/[\r\n]+/g, ' ').trim(); };
  const subj = clean(o.subject);
  const bd = clean(o.boundary) || 'tt_notice';
  const lines = [
    'From: ' + spanishMimeWord_(o.fromName || 'UMS Team Tools', o.b64) + ' <' + clean(o.from) + '>',
    'To: ' + clean(o.to),
  ];
  if ((o.replyTo || []).length) lines.push('Reply-To: ' + o.replyTo.map(clean).join(', '));
  if ((o.bcc || []).length) lines.push('Bcc: ' + o.bcc.map(clean).join(', '));
  lines.push('Subject: ' + spanishMimeWord_(/^re:/i.test(subj) ? subj : 'Re: ' + subj, o.b64));
  if (clean(o.inReplyTo)) lines.push('In-Reply-To: ' + clean(o.inReplyTo));
  const refs = (clean(o.references) + ' ' + clean(o.inReplyTo)).trim();
  if (refs) lines.push('References: ' + refs);
  lines.push('MIME-Version: 1.0', 'Content-Type: multipart/alternative; boundary="' + bd + '"', '',
    '--' + bd, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', o.b64(String(o.text || '')).replace(/(.{76})/g, '$1\r\n'),
    '--' + bd, 'Content-Type: text/html; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', o.b64(String(o.html || '')).replace(/(.{76})/g, '$1\r\n'),
    '--' + bd + '--', '');
  return lines.join('\r\n');
}
/** 26post R2b — put the assignment note on the request's own thread, in the
 *  mailbox this execution runs as, through Gmail's web API (the QA-R1 route:
 *  UrlFetchApp with the script's own token). The message it answers is the
 *  one a reply answers — the latest request, or the newest voicemail.
 *  Never throws. Returns { sent: true } or { sent: false, reason } —
 *  'nomsgid' (nothing to thread to), 'refused' (the API said no: a thread
 *  in another account's mailbox, the API off), 'failed'. */
function spanishSendAssignOnThread_(th, msgs, assignee, actorEmp, names) {
  try {
    if (!th || !msgs || !msgs.length) return { sent: false, reason: 'nomsgid' };
    const vmSender = getSpanishVmSender_(), vmFilter = getSpanishVmFilter_();
    const vm = !!(vmSender && vmFilter && spanishVmMatch_(msgs[0].getFrom(), msgs[0].getSubject(), vmSender, vmFilter));
    let target;
    if (vm) target = spanishThreadBodyMessage_(msgs, vmSender, vmFilter).msg;
    else {
      const members = getSpanishInboxMembers_();
      target = msgs[spanishReplyTargetIdx_(spanishThreadRoles_(msgs, 'email', members, Object.keys(members).length > 0))] || msgs[0];
    }
    const msgId = String(target.getHeader('Message-ID') || '').trim();
    if (!msgId) return { sent: false, reason: 'nomsgid' };
    const to = String(assignee || '').trim().toLowerCase();
    const replyTo = vm ? [] : mailHeaderAddrs_([target.getReplyTo() || target.getFrom()]).concat([getSpanishInboxAddress_()])
      .filter(function (a, i, arr) { return a && a !== to && arr.indexOf(a) === i; });
    const label = function (e) { const n = String(((names || {})[e]) || '').trim(); return n ? n + ' (' + e + ')' : e; };
    const parts = spanishThreadNoticeParts_({ assignee: label(to), kind: vm ? 'vm' : 'email',
      actor: (actorEmp && actorEmp !== _SYSTEM_AUDIT_EMP_ && actorEmp.name) ? String(actorEmp.name) : '' });
    const raw = spanishThreadNoticeRaw_({
      from: repSenderFrom_() || Session.getEffectiveUser().getEmail(), fromName: 'UMS Team Tools', to: to,
      replyTo: replyTo, bcc: mailBccAll_().filter(function (b) { return String(b).toLowerCase() !== to; }),
      subject: msgs[0].getSubject(), inReplyTo: msgId, references: String(target.getHeader('References') || ''),
      text: parts.text, html: parts.html, boundary: 'tt_notice_' + th.getId(),
      b64: function (v) { return Utilities.base64Encode(v, Utilities.Charset.UTF_8); } });
    const resp = UrlFetchApp.fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ raw: Utilities.base64EncodeWebSafe(raw, Utilities.Charset.UTF_8), threadId: th.getId() }),
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
    const code = resp.getResponseCode();
    if (code < 200 || code >= 300) {
      console.warn('spanishSendAssignOnThread_: ' + code + ' — ' + String(resp.getContentText()).slice(0, 200));
      return { sent: false, reason: 'refused', code: code };
    }
    return { sent: true };
  } catch (e) {
    console.warn('spanishSendAssignOnThread_ failed: ' + (e && e.message));
    return { sent: false, reason: 'failed' };
  }
}
/** 26post R2b — tell assignees, by note on the request's thread where the
 *  `spanishAssignOnThread` toggle is on, and by the summary email
 *  (spanishNotifyAssignees_) for everything else: the toggle off, a voicemail
 *  or email that could not take a note, an assignee outside the org (who is
 *  sent the count, as before). FO-26-42 (operator 2026-12-02 — "notes for
 *  single assigns only and one email for bulk"): a note goes only to an
 *  assignee handed exactly ONE request by this action; one handed several gets
 *  the one email that lists them. `threadsById` ({threadId: {th, msgs}}) is
 *  what the caller already read; anything else is fetched. Best-effort, after
 *  the lock (g34). Returns { notified, onThread, summary }. */
function spanishNotifyAll_(picks, actorEmp, detailsById, threadsById) {
  let onThread = 0;
  let rest = picks || [];
  try {
    if (getFlag_('spanishAssignOnThread')) {
      const actor = String((actorEmp && actorEmp.email) || '').trim().toLowerCase();
      const names = spanishRosterNames_();
      const per = {};   // FO-26-42 — how many requests each assignee is handed by this action
      (picks || []).forEach(function (p) { const k = String((p && p.by) || '').trim().toLowerCase(); if (k) per[k] = (per[k] || 0) + 1; });
      rest = [];
      (picks || []).forEach(function (p) {
        const to = String((p && p.by) || '').trim().toLowerCase();
        if (!to || to === actor || !p.threadId || !isOrgEmail_(to) || per[to] !== 1) { rest.push(p); return; }
        // Cycle 28 Batch 18 (SF-1): the note is an email to the assignee like the
        // summary one, so it asks the same choice. One who turned assignment mail
        // off is handed to the summary path, which asks again and sends nothing.
        if (!notifyEmailWanted_(to, 'spanishAssigned')) { rest.push(p); return; }
        let t = threadsById && threadsById[p.threadId];
        if (!t) {
          try { const th = GmailApp.getThreadById(p.threadId); t = th ? { th: th, msgs: th.getMessages() } : null; } catch (e) { t = null; }
        }
        const r = t ? spanishSendAssignOnThread_(t.th, t.msgs, to, actorEmp, names) : { sent: false };
        if (r.sent) onThread++; else rest.push(p);
      });
    }
  } catch (e) { Logger.log('spanishNotifyAll_: on-thread notes skipped — ' + e.message); rest = picks || []; onThread = 0; }
  const summary = rest.length ? spanishNotifyAssignees_(rest, actorEmp, detailsById) : 0;
  return { notified: onThread + summary, onThread: onThread, summary: summary };
}
/** PURE (Node-pinned) — the message a reply answers: the LATEST request in the
 *  thread (a requester's follow-up is the request being resolved), else the
 *  first message. `roles` is spanishThreadRoles_'s list. */
function spanishReplyTargetIdx_(roles) {
  for (let i = (roles || []).length - 1; i >= 0; i--) if (roles[i] && roles[i].role === 'request') return i;
  return 0;
}
/** PURE (Node-pinned) — the reply's text and HTML: who resolved it, the
 *  outcome, the note (escaped, its lines kept), and the marker line that keeps
 *  it from ever reading as a follow-up. */
function spanishResolveReplyParts_(info) {
  const o = info || {};
  const P = CN_EMAIL_PALETTE;
  const by = String(o.by || 'someone');
  const head = SPANISH_APP_REPLY_LEAD + by + (o.at ? ' on ' + o.at : '') + '.';   // F3: the lead spanishIsAppReply_ reads
  const lines = [head];
  if (o.outcomeLabel) lines.push('Outcome: ' + o.outcomeLabel + '.');
  if (o.note) lines.push('Note: ' + o.note);
  const text = lines.join('\n') + '\n\n' + SPANISH_APP_REPLY_MARKER;
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;color:' + P.ink + ';line-height:1.5;">' +
      '<p style="margin:0 0 8px;"><span style="color:' + P.accent + ';font-weight:700;">&#10003;</span> ' + esc_(head) + '</p>' +
      (o.outcomeLabel ? '<p style="margin:0 0 8px;"><b>Outcome:</b> ' + esc_(o.outcomeLabel) + '</p>' : '') +
      (o.note ? '<p style="margin:0 0 8px;"><b>Note:</b> ' + cnNlBr_(esc_(o.note)) + '</p>' : '') +
      '<p style="margin:10px 0 0;font-size:11px;color:' + P.muted + ';">' + esc_(SPANISH_APP_REPLY_MARKER) + '</p>' +
    '</div>';
  return { text: text, html: html };
}
/** PURE (Node-pinned) — what the person who resolved is told about the reply;
 *  '' when none was tried (already resolved, or the toggle is off). */
function spanishResolveReplyNote_(reply) {
  if (!reply) return '';
  if (reply.sent) return 'A reply saying so was sent on the email thread.';
  if (reply.reason === 'voicemail') return 'A voicemail request has no email to reply to, so no reply was sent.';
  // FO-26-101 (operator 2026-12-09): nobody outside the org is involved — the
  // reply is withheld, and the resolver is not sent to tell them by hand.
  if (reply.reason === 'outside') return 'No reply was sent: it would have gone to an address outside the company, and the app never replies outside it.';
  if (reply.reason === 'failed') return 'The reply on the email thread could not be sent — the request is still resolved.';
  return '';
}
/** The mailbox addresses the app sends as (the deployer, and the Send-mail-as
 *  alias when one is set) — the only senders of its own replies. */
function spanishSelfAddrs_() {
  const out = {};
  try { const e = String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase(); if (e) out[e] = true; } catch (_) {}
  try { const a = String(repSenderFrom_() || '').trim().toLowerCase(); if (a) out[a] = true; } catch (_) {}
  return out;
}
/** 26post R2 — the roster's names by lowercased address. Best-effort: an
 *  unreadable roster is {} (a name is a label; the address still says who). */
function spanishRosterNames_() {
  const names = {};
  try {
    const roster = getEmployeeRosterRows_();
    for (let i = 1; i < roster.length; i++) {
      const em = empRosterEmail_(roster[i]);
      if (em) names[em.toLowerCase()] = String(roster[i][EMP.NAME] || '').trim();
    }
  } catch (_) {}
  return names;
}
/** PURE (Node-pinned) — 26post R2 (operator 2026-12-01: "mark it as resolved
 *  by another team member rather than myself (manager-gated)"). Who a resolve
 *  is CREDITED to: the caller, or — a manager only — a configured member named
 *  in `forWho`. The member is recorded as ResolvedBy (the share chart, the
 *  stats and the reply name them) and the manager as EnteredBy. Naming
 *  yourself is an ordinary resolve. Refuses rather than guessing: a
 *  non-manager, or someone who is not a member, is an error.
 *  Returns { email, name, enteredBy } or { error }. */
function spanishResolveActor_(emp, forWho, members, names) {
  const self = String((emp && emp.email) || '').trim().toLowerCase();
  const want = String(forWho == null ? '' : forWho).trim().toLowerCase();
  if (!want || want === self) return { email: self, name: String((emp && emp.name) || ''), enteredBy: '' };
  if (!(emp && emp.isManager)) return { error: 'Only a manager can mark a request resolved for someone else.' };
  if (!(members || {})[want]) return { error: 'Resolved for: choose a configured Spanish Inbox member.' };
  return { email: want, name: String((names || {})[want] || ''), enteredBy: self };
}
/** 'vm' when the thread is the phone system's voicemail mail, else 'email'. */
function spanishThreadKind_(msgs) {
  const vmSender = getSpanishVmSender_(), vmFilter = getSpanishVmFilter_();
  return (msgs && msgs.length && vmSender && vmFilter && spanishVmMatch_(msgs[0].getFrom(), msgs[0].getSubject(), vmSender, vmFilter)) ? 'vm' : 'email';
}
/** PURE (Node-pinned; cycle 26 F12) — would a reply to these addresses leave
 *  the company? True when ANY of them is outside the org's domains — and when
 *  there is none to judge (an unreadable header is not "inside"). */
function spanishReplyLeavesOrg_(addrs) {
  const list = addrs || [];
  return !list.length || list.some(function (a) { return !isOrgEmail_(a); });
}
/** SP1 — reply on a freshly resolved request's thread. Called AFTER the
 *  resolve's lock is released (g34) and never throws — the resolve stands.
 *  Replies-all to the latest request message, as "UMS Team Tools", through
 *  appReplyAll_ (F33 — MAIL_BCC_ALL rides it). F12 (cycle 26): a reply-all
 *  goes to EVERYONE on that message, and it carries the resolver's free-text
 *  note — so when any address it can reach is outside the org's domains
 *  (CONFIG.ORG_EMAIL_DOMAINS), nothing is sent and the resolver is told.
 *  Returns { sent: true } or { sent: false, reason } — 'off', 'voicemail',
 *  'outside', 'failed'. */
function spanishSendResolveReply_(msgs, kind, emp, input) {
  try {
    if (!getFlag_('spanishResolveReply')) return { sent: false, reason: 'off' };
    if (kind === 'vm') return { sent: false, reason: 'voicemail' };
    const members = getSpanishInboxMembers_();
    const roles = spanishThreadRoles_(msgs, 'email', members, Object.keys(members).length > 0);
    const target = msgs[spanishReplyTargetIdx_(roles)] || msgs[0];
    if (spanishReplyLeavesOrg_(mailReplyAudience_(target))) return { sent: false, reason: 'outside' };   // F12
    const parts = spanishResolveReplyParts_({ by: drResolverLabel_(emp && emp.name, emp && emp.email),
      at: mailStampNow_(),   // operator 2026-12-08: the managers' timezone, not IST
      outcomeLabel: input && input.outcomeLabel, note: input && input.note });
    appReplyAll_(target, parts.text, parts.html);
    return { sent: true };
  } catch (e) {
    console.warn('spanishSendResolveReply_ failed: ' + e.message);
    return { sent: false, reason: 'failed' };
  }
}
/** F11 (cycle 26) — what the roles walk needs besides the messages, read ONCE
 *  per resolve call: the member list and the voicemail sender / filter. */
function spanishRolesCtx_() {
  const members = getSpanishInboxMembers_();
  return { members: members, haveMembers: Object.keys(members).length > 0,
           vmSender: getSpanishVmSender_(), vmFilter: getSpanishVmFilter_() };
}
/** F11 — a thread's roles under EVERY walk the pending list could have shown
 *  it by: the email walk (the list's group-address pass walks every thread it
 *  finds as email), and for a voicemail thread the voicemail walk as well (the
 *  voicemail fold's rule). Reads Gmail, so a resolve calls it BEFORE its lock. */
function spanishThreadWalks_(msgs, ctx) {
  const walks = [spanishThreadRoles_(msgs, 'email', ctx.members, ctx.haveMembers)];
  if (msgs && msgs.length && ctx.vmSender && ctx.vmFilter &&
      spanishVmMatch_(msgs[0].getFrom(), msgs[0].getSubject(), ctx.vmSender, ctx.vmFilter)) {
    walks.push(spanishThreadRoles_(msgs, 'vm', ctx.members, ctx.haveMembers, ctx.vmSender, ctx.vmFilter));
  }
  return walks;
}
/** PURE (Node-pinned; cycle 26 F11) — does the thread still hold an OPEN
 *  request? The pending list's own rule (spanishEpisodes_: the last episode
 *  has no resolve). The resolve endpoints asked only "is there a manual
 *  resolve at least as new as the newest message" — so a card left on screen
 *  after a MEMBER answered by email (no manual row at all), or after a
 *  thank-you arrived, still wrote a resolve row and sent a second "this
 *  request was resolved" reply on a thread with nothing open. */
function spanishRolesOpen_(roles, manualRec) {
  const eps = spanishEpisodes_(roles, manualRec).episodes;
  return !!eps.length && eps[eps.length - 1].resolveMs == null;
}
/** PURE (Node-pinned; F11) — open under ANY of the thread's walks. The rule
 *  refuses a resolve, so it errs toward allowing one: a card the list shows —
 *  by either walk — must stay resolvable, or it could never be cleared. */
function spanishWalksOpen_(walks, manualRec) {
  return (walks || []).some(function (r) { return spanishRolesOpen_(r, manualRec); });
}
// ── Cycle 28 F22 — a resolve acts on the request the card SHOWED ───────────
// The page sent the thread id alone, and the resolve stamps "now" over
// everything open on the thread. A card painted at 9:00 and pressed at 9:40
// closed the second voicemail (or the requester's follow-up) that arrived at
// 9:20 — one nobody had read. The pending card now carries `shownMs`, the
// time of the newest request it shows; the page sends it back, and the
// resolve is refused (SPANISH_STALE_CARD_MSG, `stale: true`) while the thread
// holds a request newer than that. An answer belongs to the input it was
// computed for (g147). An older page sends none and resolves as before.
/** PURE (Node-pinned) — the newest 'request' in one roles walk (0 for none). */
function spanishNewestRequestMs_(roles) {
  let out = 0;
  (roles || []).forEach(function (r) { if (r && r.role === 'request' && Number(r.ms) > out) out = Number(r.ms); });
  return out;
}
/** The newest voicemail of a voicemail thread that the list would SHOW — the
 *  fold's own rule (spanishVmFold_): every message of the voicemail sender,
 *  less the ones the SP4 duration gate hides. A hang-up that arrived after the
 *  card was painted is not a request nobody saw; counting it would refuse a
 *  card that no refresh could ever change. Reads bodies — before the lock. */
function spanishVmNewestShownMs_(msgs, ctx) {
  const minSec = getSpanishVmMinSeconds_();
  let out = 0;
  (msgs || []).forEach(function (m, k) {
    if (k > 0 && !spanishVmMatch_(m.getFrom(), m.getSubject(), ctx.vmSender, ctx.vmFilter)) return;
    if (spanishVmTooShort_(spanishVmDurationSec_(String(m.getPlainBody() || '')), minSec) === 'short') return;
    const t = m.getDate().getTime();
    if (t > out) out = t;
  });
  return out;
}
/** The newest request under each walk the list could have shown the thread by
 *  (spanishThreadWalks_'s order: the email walk, then the voicemail walk). */
function spanishNewestByWalk_(msgs, walks, ctx) {
  const out = [spanishNewestRequestMs_((walks || [])[0])];
  if ((walks || []).length > 1) out.push(spanishVmNewestShownMs_(msgs, ctx));
  return out;
}
/** PURE (Node-pinned) — is the card stale: does EVERY walk hold a request newer
 *  than the one the card showed? Every, not any — the rule refuses a resolve,
 *  so like spanishWalksOpen_ it errs toward allowing one: a card the list
 *  shows by either walk must stay resolvable. No `seenMs` (an older page, or a
 *  card painted by an older server) is never stale. */
function spanishCardStale_(seenMs, newestByWalk) {
  const s = Number(seenMs) || 0;
  if (!(s > 0)) return false;
  const list = newestByWalk || [];
  return list.length > 0 && list.every(function (n) { return Number(n) > s; });
}
/** PURE (Node-pinned) — one thread's `seenMs` out of the bulk resolve's
 *  {threadId: shownMs} map: an own key holding a positive number, else 0. */
function spanishSeenOf_(seen, tid) {
  if (!seen || typeof seen !== 'object' || !Object.prototype.hasOwnProperty.call(seen, tid)) return 0;
  const n = Number(seen[tid]);
  return n > 0 ? n : 0;
}
/** Manual resolve — gated on canSeeSpanishInbox_ (the members who action the
 *  inbox + managers), SCOPE-GUARDED like getSpanishInboxThreadBody (the thread
 *  must be addressed to the configured inbox, so an arbitrary Gmail thread id
 *  can't be probed), locked (INV-01 — it appends), and idempotent. The pending
 *  list drops the thread immediately (live-read); the cached stats aggregate
 *  reflects it within its 5-min TTL (the INV-43 posture). PHI-free audit row
 *  (threadId only). Cycle 28 F22: `seenMs` is the card's `shownMs`; while the
 *  thread holds a newer request the resolve is refused with `stale: true`. */
function resolveSpanishThread(threadId, outcome, note, forWho, seenMs) {
  try {
    const emp = getEmployeeInfo_();
    if (!canSeeSpanishInbox_(emp)) return { error: 'Spanish Inbox access required.' };
    const input = spanishResolveInput_(outcome, note);   // SP1
    if (input.error) return { error: input.error };
    const who = spanishResolveActor_(emp, forWho, forWho ? getSpanishInboxMembers_() : {}, forWho ? spanishRosterNames_() : {});   // 26post R2
    if (who.error) return { error: who.error };
    if (typeof GmailApp === 'undefined') return { error: 'Gmail is not available.' };
    const addr = getSpanishInboxAddress_();
    if (!addr) return { error: 'Spanish inbox not configured.' };
    const tid = String(threadId || '').trim();
    if (!tid) return { error: 'Missing thread id.' };
    const th = GmailApp.getThreadById(tid);
    if (!th) return { error: 'Thread not found.' };
    const msgs = th.getMessages();
    if (!msgs.length) return { error: 'Empty thread.' };
    if (!spanishThreadInScope_(msgs[0], addr))
      return { error: 'Not a Spanish-inbox thread.' };   // F(cycle-8): exact address match, not substring
    const rolesCtx = spanishRolesCtx_();
    const walks = spanishThreadWalks_(msgs, rolesCtx);   // F11 — Gmail reads, so before the lock
    // Cycle 28 F22: has a request arrived that the card did not show?
    const stale = spanishCardStale_(seenMs, Number(seenMs) > 0 ? spanishNewestByWalk_(msgs, walks, rolesCtx) : []);
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    try {
      // SP-1 (cycle 23): "already" when the existing resolve covers the
      // thread's NEWEST message — a voicemail that arrived after it is new
      // work, and resolving it appends a later row (the fold keeps the latest).
      // F11 (cycle 26): and "already" when NO request is open on the thread —
      // a member answered by email, or the newer mail was only a thank-you.
      const prior = spanishManualResolvedMap_()[tid];
      if (spanishResolveCovered_(prior, spanishThreadLatestMs_(msgs, spanishSelfAddrs_())) || !spanishWalksOpen_(walks, prior)) return { success: true, already: true };
      // F22: something is open, and it is not what the card showed — refuse,
      // write nothing, and say so; the page reloads the list.
      if (stale) return { error: SPANISH_STALE_CARD_MSG, stale: true };
      getOrCreateSpanishResolvedSheet_().appendRow(sheetSafeRow_([
        fmtDate_(new Date()) + ' ' + fmtTime_(new Date()), tid, who.email, Date.now(), input.outcome, who.enteredBy,
      ]));
    } finally { lock.releaseLock(); }
    // SP1: the reply on the thread, outside the lock; a voicemail gets none.
    // 26post R2: it names the member it is credited to.
    const reply = spanishSendResolveReply_(msgs, spanishThreadKind_(msgs), { name: who.name, email: who.email }, input);
    writeAuditLog_(emp, 'SpanishInboxResolve', '', '', false, 0, 'threadId=' + tid +
      (input.outcome ? '; outcome=' + input.outcome : '') + (who.enteredBy ? '; for=' + who.email : '') + '; reply=' + (reply.sent ? 'sent' : reply.reason));
    spanishPendingIdsDrop_(tid);   // SP-1
    // 22post C-8: a resolved request leaves its owner's Needs-you list.
    try { const c = spanishClaimsMap_()[tid]; if (c) spanishBustClaimants_([c.by]); } catch (_) {}
    return { success: true, reply: reply, replyNote: spanishResolveReplyNote_(reply) };
  } catch (err) { return { error: 'Resolve failed: ' + err.message }; }
}
/** PURE (Node-pinned) — SP-1: an existing manual resolve covers the thread
 *  only when it is at least as new as the thread's NEWEST message (a later
 *  voicemail or follow-up is new work). One rule for the single and the
 *  bulk resolve. prior: the fold's {by, ms} | undefined. */
function spanishResolveCovered_(prior, latestMs) {
  return !!(prior && (!prior.ms || prior.ms >= Number(latestMs || 0)));
}
/** PURE (Node-pinned) — Batch C (operator 2026-11-02): the thread ids a bulk
 *  resolve acts on — trimmed, de-duplicated, in the order given, non-strings
 *  and blanks dropped. Over `max` → null (the caller refuses rather than
 *  resolving a silent prefix). */
function spanishBulkIds_(ids, max) {
  if (!Array.isArray(ids)) return [];
  const out = [], seen = {};
  ids.forEach(function (x) {
    if (typeof x !== 'string') return;
    const t = x.trim();
    if (!t || seen[t]) return;
    seen[t] = true; out.push(t);
  });
  return out.length > max ? null : out;
}
/** Batch C (operator 2026-11-02 — "multi-select manual resolve"): resolve
 *  several pending requests in ONE call. The single resolve's rules, each
 *  thread judged on its own: the caller gate first (cycle 25 F58 — before any
 *  read or the lock), every thread fetched and SCOPE-GUARDED outside the lock
 *  (Gmail reads never hold it), then ONE lock, ONE read of the resolve fold
 *  and ONE write of the rows not already covered (g145 — appendRowsSafe_).
 *  A thread that cannot be resolved is NAMED in `failed`, never dropped;
 *  `already` is the idempotent half — covered by a resolve, or (F11) with no
 *  request open. Cycle 28 F22: `seen` is {threadId: shownMs} — what each
 *  request's card showed; a thread holding a newer request is named in
 *  `failed` with `stale: true`. PHI-free audit row (counts + ids). */
function resolveSpanishThreads(threadIds, outcome, note, forWho, seen) {
  try {
    const emp = getEmployeeInfo_();
    if (!canSeeSpanishInbox_(emp)) return { error: 'Spanish Inbox access required.' };
    const input = spanishResolveInput_(outcome, note);   // SP1 — one outcome and note for every selected request
    if (input.error) return { error: input.error };
    const who = spanishResolveActor_(emp, forWho, forWho ? getSpanishInboxMembers_() : {}, forWho ? spanishRosterNames_() : {});   // 26post R2 — one member for the whole selection
    if (who.error) return { error: who.error };
    if (typeof GmailApp === 'undefined') return { error: 'Gmail is not available.' };
    const addr = getSpanishInboxAddress_();
    if (!addr) return { error: 'Spanish inbox not configured.' };
    const ids = spanishBulkIds_(threadIds, SPANISH_BULK_RESOLVE_MAX);
    if (ids === null) return { error: 'Select at most ' + SPANISH_BULK_RESOLVE_MAX + ' requests at a time.' };
    if (!ids.length) return { error: 'No requests selected.' };
    const failed = [], ok = [];
    const self = spanishSelfAddrs_();
    const rolesCtx = spanishRolesCtx_();   // F11
    ids.forEach(function (tid) {
      try {
        const th = GmailApp.getThreadById(tid);
        if (!th) { failed.push({ threadId: tid, error: 'Thread not found.' }); return; }
        const msgs = th.getMessages();
        if (!msgs.length) { failed.push({ threadId: tid, error: 'Empty thread.' }); return; }
        if (!spanishThreadInScope_(msgs[0], addr)) { failed.push({ threadId: tid, error: 'Not a Spanish-inbox thread.' }); return; }
        const walks = spanishThreadWalks_(msgs, rolesCtx);
        const seenMs = spanishSeenOf_(seen, tid);   // Cycle 28 F22 — what this request's card showed
        ok.push({ threadId: tid, latestMs: spanishThreadLatestMs_(msgs, self), msgs: msgs, walks: walks,
          stale: spanishCardStale_(seenMs, seenMs ? spanishNewestByWalk_(msgs, walks, rolesCtx) : []) });
      } catch (eT) { failed.push({ threadId: tid, error: String((eT && eT.message) || eT) }); }
    });
    const resolved = [], already = [];
    if (ok.length) {
      const lock = LockService.getScriptLock();
      lock.waitLock(15000);
      try {
        const manual = spanishManualResolvedMap_();
        const now = new Date();
        const stamp = fmtDate_(now) + ' ' + fmtTime_(now);
        const rows = [];
        ok.forEach(function (o) {
          // F11: the single resolve's rule — covered, or nothing open on the thread.
          if (spanishResolveCovered_(manual[o.threadId], o.latestMs) || !spanishWalksOpen_(o.walks, manual[o.threadId])) { already.push(o.threadId); return; }
          // F22: a newer request than its card showed — named, never resolved unseen.
          if (o.stale) { failed.push({ threadId: o.threadId, error: SPANISH_STALE_CARD_MSG, stale: true }); return; }
          rows.push([stamp, o.threadId, who.email, now.getTime(), input.outcome, who.enteredBy]);
          resolved.push(o.threadId);
        });
        if (rows.length) appendRowsSafe_(getOrCreateSpanishResolvedSheet_(), rows);
      } finally { lock.releaseLock(); }
    }
    // SP1: ONE reply per resolved thread, after the lock; a voicemail gets none.
    const replies = { sent: 0, voicemail: 0, outside: 0, failed: [], off: false };   // F12: `outside` — not sent, on purpose
    const byId = {};
    ok.forEach(function (o) { byId[o.threadId] = o; });
    resolved.forEach(function (tid) {
      const msgs = byId[tid].msgs;
      const r = spanishSendResolveReply_(msgs, spanishThreadKind_(msgs), { name: who.name, email: who.email }, input);
      if (r.sent) replies.sent++;
      else if (r.reason === 'voicemail') replies.voicemail++;
      else if (r.reason === 'outside') replies.outside++;
      else if (r.reason === 'off') replies.off = true;
      else replies.failed.push(tid);
    });
    if (resolved.length) {
      writeAuditLog_(emp, 'SpanishInboxResolveBulk', '', '', false, 0,
        'resolved=' + resolved.length + ' already=' + already.length + ' failed=' + failed.length +
        (input.outcome ? ' outcome=' + input.outcome : '') + (who.enteredBy ? ' for=' + who.email : '') + ' replies=' + replies.sent + ' threadIds=' + resolved.join(','));
    }
    resolved.forEach(spanishPendingIdsDrop_);
    try {
      const cm = spanishClaimsMap_();
      spanishBustClaimants_(resolved.map(function (t) { return cm[t] && cm[t].by; }).filter(Boolean));
    } catch (_) {}
    return { success: true, resolved: resolved, already: already, failed: failed, replies: replies };
  } catch (err) { return { error: 'Resolve failed: ' + err.message }; }
}
/** PURE (Node-pinned) — Batch C: which department a request came from, as an
 *  index {address: department}. A department's own mailbox (the department
 *  map, Admin → Config) wins over a person who belongs to it; a roster member
 *  (column N) counts for the FIRST of their departments in the map's order.
 *  deptMap: {Dept: "a@x, b@x"}; roster: [{email, depts: [Dept, …]}]. Never a
 *  domain match — one company domain is every department. */
function spanishSenderDeptIndexFrom_(deptMap, roster) {
  const keys = Object.keys(deptMap || {});
  const order = {};
  keys.forEach(function (k, i) { order[k] = i; });
  const out = {};
  keys.forEach(function (k) {
    String((deptMap || {})[k] || '').split(/[,;\s]+/).forEach(function (a) {
      const lc = a.trim().toLowerCase();
      if (lc.indexOf('@') > 0 && !out[lc]) out[lc] = k;
    });
  });
  (roster || []).forEach(function (p) {
    const lc = String((p && p.email) || '').trim().toLowerCase();
    if (!lc || out[lc]) return;
    const ds = ((p && p.depts) || []).filter(function (d) { return order[d] != null; })
      .sort(function (a, b) { return order[a] - order[b]; });
    if (ds.length) out[lc] = ds[0];
  });
  return out;
}
/** The sender-department index over the live department map and roster.
 *  Throws on an unreadable roster — the caller names it (deptUnavailable). */
function spanishSenderDeptIndex_() {
  const deptMap = getDepartmentEmails_() || {};
  const keys = Object.keys(deptMap);
  const rows = getEmployeeRosterRows_();
  const roster = [];
  for (let i = 1; i < rows.length; i++) {
    const email = empRosterEmail_(rows[i]);
    if (!email) continue;
    roster.push({ email: email, depts: drParseDepartments_(String(rows[i][EMP.DEPARTMENTS] || ''), keys) });
  }
  return spanishSenderDeptIndexFrom_(deptMap, roster);
}
/** Batch C — the index, or {index: {}, unavailable: message}. A department
 *  that could not be read is said beside the list, never shown as "Other". */
function spanishSenderDeptSafe_() {
  try { return { index: spanishSenderDeptIndex_(), unavailable: '' }; }
  catch (e) { return { index: {}, unavailable: String((e && e.message) || e) }; }
}
/** The caller's own open Spanish requests (claimed, or assigned by a manager
 *  or the auto-assign) — ONE reader for Needs-you and the assignee badge
 *  (g126). claims: spanishClaimsMap_() (throws on an unreadable tab). The
 *  pending ids come from the cache getSpanishInboxPending keeps; a miss reads
 *  the inbox once, and only when the caller owns a claim. Throws on a failed
 *  read — "nothing assigned" must never stand in for "could not look".
 *  Returns {open: [{threadId, atMs, assignedBy}], escalated: {threadId: true}}. */
function spanishMyOpen_(emp, claims) {
  const me = String((emp && emp.email) || '').trim().toLowerCase();
  const anyMine = Object.keys(claims || {}).some(function (t) { return claims[t].by === me; });
  if (!anyMine) return { open: [], escalated: {} };
  let ids = spanishPendingIdsGet_(SPANISH_PENDING_WINDOW_DAYS);
  let floors = spanishPendingFloorsGet_(SPANISH_PENDING_WINDOW_DAYS);   // SP-2 — a reopened request comes back unclaimed
  let esc = spanishPendingEscalatedGet_(SPANISH_PENDING_WINDOW_DAYS);   // E4 (G5)
  if (!ids) {
    const res = spanishPendingCore_(SPANISH_PENDING_WINDOW_DAYS, emp);
    if (!res || res.error) throw new Error((res && res.error) || 'unreadable');
    ids = (res.pending || []).map(function (p) { return p.threadId; });
    floors = {}; esc = {};
    (res.pending || []).forEach(function (p) {
      if (p.claimFloorMs) floors[p.threadId] = p.claimFloorMs;
      if (p.escalated) esc[p.threadId] = true;
    });
  }
  return { open: spanishMyOpenClaims_(claims, me, ids, floors), escalated: esc };
}
/** Batch C (operator 2026-11-02 — "in-app notification for auto-assigned to
 *  assigned agent"): the caller's open Spanish requests, for the badge and the
 *  new-assignment toast. Light: the claims tab + the cached pending ids. Ids,
 *  times and the assigner only — never subject or body. `{error}` on a failed
 *  read, which the client treats as unknown (it keeps the last badge). */
function getMySpanishAssignments() {
  try {
    const emp = getEmployeeInfo_();
    if (!canSeeSpanishInbox_(emp)) return { error: 'Spanish Inbox access required.' };
    if (!getSpanishInboxAddress_()) return { configured: false, items: [], count: 0 };
    const mine = spanishMyOpen_(emp, spanishClaimsMap_());
    return { configured: true, items: mine.open, count: mine.open.length,
      self: String(emp.email || '').trim().toLowerCase() };
  } catch (err) { return { error: 'Spanish assignments read failed: ' + err.message }; }
}
function getOrCreateSpanishClaimsSheet_() {
  const ss = getAdpSS_();
  let sh = ss.getSheetByName(SPANISH_CLAIMS_TAB);
  if (!sh) {
    sh = ss.insertSheet(SPANISH_CLAIMS_TAB);
    sh.appendRow(sheetSafeRow_([`Timestamp (${tzAbbr_(CONFIG.TIMEZONE)})`, 'ThreadId', 'Action', 'Claimant', 'Actor', 'AtMs']));
    sh.setFrozenRows(1);
  }
  return sh;
}
/** PURE (Node-pinned) — fold the append-only claim rows (OLDEST→NEWEST within
 *  the scanned span) into { threadId: {by, assignedBy, atMs} }. The LATEST row
 *  per thread wins (claims genuinely change hands — and since SP-1 the resolve
 *  fold keeps its latest row too); a 'release' row clears the claim; junk rows
 *  are skipped.
 *  rows = [[threadId, action, claimant, actor, atMs], …]. */
function spanishClaimsFold_(rows) {
  const out = {};
  (rows || []).forEach(function (r) {
    const tid = String((r && r[0]) || '').trim();
    if (!tid) return;
    const action = String((r && r[1]) || '').trim().toLowerCase();
    if (action === 'release') { delete out[tid]; return; }
    if (action !== 'claim') return;
    const by = String((r && r[2]) || '').trim().toLowerCase();
    if (!by) return;
    const actor = String((r && r[3]) || '').trim().toLowerCase();
    out[tid] = { by: by, assignedBy: (actor && actor !== by) ? actor : '', atMs: Number(r[4]) || 0 };
  });
  return out;
}
/** PURE (Node-pinned) — 26post R8 (operator 2026-12-03, FO-26-36): the claim
 *  rows as each thread's HISTORY, oldest first — { threadId: [{atMs, by,
 *  assignedBy, release}] }. `assignedBy` is set when someone other than the
 *  claimant made the claim (a manager's assignment). Same rows and same junk
 *  rule as spanishClaimsFold_, which keeps only the latest. */
function spanishClaimEvents_(rows) {
  const out = {};
  (rows || []).forEach(function (r) {
    const tid = String((r && r[0]) || '').trim();
    if (!tid) return;
    const action = String((r && r[1]) || '').trim().toLowerCase();
    const atMs = Number(r[4]) || 0;
    if (action === 'release') { (out[tid] = out[tid] || []).push({ atMs: atMs, by: '', assignedBy: '', release: true }); return; }
    if (action !== 'claim') return;
    const by = String((r && r[2]) || '').trim().toLowerCase();
    if (!by) return;
    const actor = String((r && r[3]) || '').trim().toLowerCase();
    (out[tid] = out[tid] || []).push({ atMs: atMs, by: by, assignedBy: (actor && actor !== by) ? actor : '', release: false });
  });
  return out;
}
/** PURE (Node-pinned) — FO-26-36: the assignment an ANSWERED request carried —
 *  the latest assignment made between the request and its resolve that still
 *  stood at the resolve: a release ends it, and so does another person's
 *  claim; the assignee claiming it themselves keeps it. {atMs, to, by} or
 *  null (never assigned, or a member claimed it themselves). */
function spanishEpisodeAssignment_(events, reqMs, resolveMs) {
  let cur = null;
  (events || []).forEach(function (e) {
    if (!(e.atMs >= reqMs && e.atMs <= resolveMs)) return;
    if (e.release) { cur = null; return; }
    if (e.assignedBy) cur = e;
    else if (cur && cur.by !== e.by) cur = null;
  });
  return cur ? { atMs: cur.atMs, to: cur.by, by: cur.assignedBy } : null;
}
/** Each thread's claim history over the state span (FO-26-36). No tab yet is
 *  no history; a failed read THROWS — the caller says the times are unknown. */
function spanishClaimEventsMap_() {
  const sh = getAdpSS_().getSheetByName(SPANISH_CLAIMS_TAB);
  if (!sh) return {};
  return spanishClaimEvents_(spanishSpanRows_(sh, 6, 6).map(function (r) { return r.slice(1); }));
}
/** FO-26-36 — for a MANAGER, each resolved row that was assigned gets who
 *  assigned it to whom, when, and the business minutes from the assignment to
 *  the resolve (null for a resolve marked by hand — the click is not the
 *  answer, the rule reply times follow). Mutates the rows; returns '' or the
 *  reason the claim history could not be read. */
function spanishAssignTimes_(rows, emp) {
  if (!emp || !emp.isManager) return '';
  let ev;
  try { ev = spanishClaimEventsMap_(); } catch (e) { return String((e && e.message) || e); }
  (rows || []).forEach(function (r) {
    const a = spanishEpisodeAssignment_(ev[r.threadId], Number(r.receivedMs) || 0, Number(r.resolvedAtMs) || 0);
    if (!a) return;
    r.assignedTo = a.to; r.assignedBy = a.by; r.assignedMs = a.atMs;
    r.assignMinutes = r.manual ? null : businessMinutesBetween_(a.atMs, r.resolvedAtMs);
    r.assignWallMinutes = r.manual ? null : Math.max(0, Math.round((r.resolvedAtMs - a.atMs) / 60000));
  });
  return '';
}
/** The claim map over the state span. No tab yet reads as no claims; SP-3: a
 *  FAILED read throws. "No claims" let the steal guard pass and auto-assign
 *  treat every request as unclaimed — so a claim, a release and an
 *  auto-assign REFUSE on it, and the pending list says the claims are unknown. */
function spanishClaimsMap_() {
  const sh = getAdpSS_().getSheetByName(SPANISH_CLAIMS_TAB);
  if (!sh) return {};
  return spanishClaimsFold_(spanishSpanRows_(sh, 6, 6).map(function (r) { return r.slice(1); }));
}
/** Claim a pending request (self), or — manager only — ASSIGN it to a
 *  configured member. Gated on canSeeSpanishInbox_ and SCOPE-GUARDED like
 *  resolveSpanishThread (the thread must be addressed to the configured inbox).
 *  A non-manager can claim only an UNCLAIMED thread (or re-claim their own);
 *  a manager can always reassign. Locked (INV-01 — it appends); PHI-free
 *  audit row (threadId + claimant email — internal identities, never
 *  subject/body). */
function claimSpanishThread(threadId, assigneeEmail) {
  try {
    const emp = getEmployeeInfo_();
    if (!canSeeSpanishInbox_(emp)) return { error: 'Spanish Inbox access required.' };
    if (typeof GmailApp === 'undefined') return { error: 'Gmail is not available.' };
    const addr = getSpanishInboxAddress_();
    if (!addr) return { error: 'Spanish inbox not configured.' };
    const tid = String(threadId || '').trim();
    if (!tid) return { error: 'Missing thread id.' };
    const self = String(emp.email || '').trim().toLowerCase();
    const claimant = String(assigneeEmail || '').trim().toLowerCase() || self;
    if (claimant !== self) {
      if (!emp.isManager) return { error: 'Only a manager can assign a request to someone else.' };
      if (!getSpanishInboxMembers_()[claimant]) {
        return { error: 'Assignee must be a configured Spanish Inbox member (Manage → Admin → Config → Spanish bilingual members).' };
      }
    }
    const th = GmailApp.getThreadById(tid);
    if (!th) return { error: 'Thread not found.' };
    const msgs = th.getMessages();
    if (!msgs.length) return { error: 'Empty thread.' };
    if (!spanishThreadInScope_(msgs[0], addr))
      return { error: 'Not a Spanish-inbox thread.' };
    // SP-2 (cycle 23 Batch 13): a claim older than the thread's reopen was on
    // the request that was answered — it neither blocks a teammate nor counts
    // as "already" (re-claiming stamps it on the reopened request).
    const membersC = getSpanishInboxMembers_();
    const vmSenderC = getSpanishVmSender_(), vmFilterC = getSpanishVmFilter_();
    const manualC = spanishManualResolvedMap_()[tid];
    // Cycle 28 F24: the resolve's own rule (F11) — a request a member has
    // since answered, or someone resolved, is not claimed from a list that
    // still shows it. Refused before the lock; the page drops the card.
    if (!spanishWalksOpen_(spanishThreadWalks_(msgs, { members: membersC, haveMembers: Object.keys(membersC).length > 0,
      vmSender: vmSenderC, vmFilter: vmFilterC }), manualC)) return { error: SPANISH_GONE_CARD_MSG, gone: true };
    const floorMs = spanishThreadFloorMs_(msgs, manualC, membersC,
      Object.keys(membersC).length > 0, vmSenderC, vmFilterC);
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    let prev = '';
    try {
      const cur = spanishClaimLive_(spanishClaimsMap_()[tid], floorMs);
      if (cur && cur.by === claimant) return { success: true, already: true, claim: cur };
      prev = cur ? cur.by : '';
      // Advisory, but not a free-for-all: only a manager reassigns over
      // someone ELSE's live claim (the point of claiming is that teammates
      // back off — a silent steal defeats it).
      if (cur && cur.by !== claimant && !emp.isManager) {
        return { error: 'Already claimed by ' + cur.by + ' — ask them (or a manager) to release it first.' };
      }
      getOrCreateSpanishClaimsSheet_().appendRow(sheetSafeRow_([
        fmtDate_(new Date()) + ' ' + fmtTime_(new Date()), tid, 'claim', claimant, self, Date.now(),
      ]));
    } finally { lock.releaseLock(); }
    writeAuditLog_(emp, 'SpanishInboxClaim', '', '', false, 0,
      'threadId=' + tid + '; claim=' + claimant + (claimant !== self ? '; assigned' : ''));
    // 22post C-8 (operator 2026-09-27): the new owner's Needs-you list (and the
    // previous owner's) refresh; an ASSIGNEE is told by email. After the lock,
    // best-effort (g34) — a failed email never fails the assignment.
    spanishBustClaimants_([claimant, prev]);
    // 26post R2: the email describes the request (read before the lock).
    // R2b: on the request's own thread where that is switched on (the thread
    // read above is handed over), else the summary email.
    const told = (claimant !== self)
      ? spanishNotifyAll_([{ by: claimant, threadId: tid }], emp, { [tid]: spanishRequestDetail_(th, msgs, vmSenderC, vmFilterC) }, { [tid]: { th: th, msgs: msgs } })
      : { notified: 0, onThread: 0 };
    return { success: true, notified: told.notified, onThread: told.onThread, claim: { by: claimant, assignedBy: claimant !== self ? self : '', atMs: Date.now() } };
  } catch (err) { return { error: 'Claim failed: ' + err.message }; }
}
/** 26post R2 (operator 2026-12-01 — "bulk-assigning should be possible …
 *  consolidated into 1 email"): claim or assign SEVERAL pending requests in
 *  ONE call, under the single claim's rules, each request judged on its own.
 *  The caller is checked first (cycle 25 F58); assigning to someone else is a
 *  manager's, to a configured member. Every thread is fetched, scope-guarded,
 *  given its claim floor and described OUTSIDE the lock (Gmail reads never
 *  hold it); then ONE lock, ONE read of the claims and ONE write of the rows
 *  (appendRowsSafe_, g145). A request already the assignee's is `already`; one
 *  a teammate holds is refused for a non-manager and named in `failed`, never
 *  dropped. The assignee gets ONE email for the lot (spanishNotifyAssignees_).
 *  Cycle 28 F24: a request already resolved is listed in `gone` and neither
 *  claimed nor emailed about. PHI-free audit row (counts + ids). */
function assignSpanishThreads(threadIds, assigneeEmail) {
  try {
    const emp = getEmployeeInfo_();
    if (!canSeeSpanishInbox_(emp)) return { error: 'Spanish Inbox access required.' };
    if (typeof GmailApp === 'undefined') return { error: 'Gmail is not available.' };
    const addr = getSpanishInboxAddress_();
    if (!addr) return { error: 'Spanish inbox not configured.' };
    const self = String(emp.email || '').trim().toLowerCase();
    const claimant = String(assigneeEmail || '').trim().toLowerCase() || self;
    const members = getSpanishInboxMembers_();
    if (claimant !== self) {
      if (!emp.isManager) return { error: 'Only a manager can assign a request to someone else.' };
      if (!members[claimant]) return { error: 'Assignee must be a configured Spanish Inbox member (Manage → Admin → Config → Spanish bilingual members).' };
    }
    const ids = spanishBulkIds_(threadIds, SPANISH_BULK_RESOLVE_MAX);
    if (ids === null) return { error: 'Select at most ' + SPANISH_BULK_RESOLVE_MAX + ' requests at a time.' };
    if (!ids.length) return { error: 'No requests selected.' };
    const vmSender = getSpanishVmSender_(), vmFilter = getSpanishVmFilter_();
    const haveMembers = Object.keys(members).length > 0;
    const manual = spanishManualResolvedMap_();
    const failed = [], ok = [], gone = [], details = {}, threads = {};
    const rolesCtx = { members: members, haveMembers: haveMembers, vmSender: vmSender, vmFilter: vmFilter };
    ids.forEach(function (tid) {
      try {
        const th = GmailApp.getThreadById(tid);
        if (!th) { failed.push({ threadId: tid, error: 'Thread not found.' }); return; }
        const msgs = th.getMessages();
        if (!msgs.length) { failed.push({ threadId: tid, error: 'Empty thread.' }); return; }
        if (!spanishThreadInScope_(msgs[0], addr)) { failed.push({ threadId: tid, error: 'Not a Spanish-inbox thread.' }); return; }
        // Cycle 28 F24: already resolved (the resolve's rule, F11) — `gone`,
        // not `failed`: there is nothing to try again, and no email about it.
        if (!spanishWalksOpen_(spanishThreadWalks_(msgs, rolesCtx), manual[tid])) { gone.push(tid); return; }
        ok.push({ threadId: tid, floorMs: spanishThreadFloorMs_(msgs, manual[tid], members, haveMembers, vmSender, vmFilter) });
        details[tid] = spanishRequestDetail_(th, msgs, vmSender, vmFilter);
        threads[tid] = { th: th, msgs: msgs };   // R2b — the note goes on this thread
      } catch (eT) { failed.push({ threadId: tid, error: String((eT && eT.message) || eT) }); }
    });
    const assigned = [], already = [], prevs = [];
    const nowMs = Date.now();
    if (ok.length) {
      const lock = LockService.getScriptLock();
      lock.waitLock(15000);
      try {
        const live = spanishClaimsMap_();
        const stamp = fmtDate_(new Date()) + ' ' + fmtTime_(new Date());
        const rows = [];
        ok.forEach(function (o) {
          const cur = spanishClaimLive_(live[o.threadId], o.floorMs);
          if (cur && cur.by === claimant) { already.push(o.threadId); return; }
          if (cur && !emp.isManager) { failed.push({ threadId: o.threadId, error: 'Already claimed by ' + cur.by + '.' }); return; }
          if (cur) prevs.push(cur.by);
          rows.push([stamp, o.threadId, 'claim', claimant, self, nowMs]);
          assigned.push(o.threadId);
        });
        if (rows.length) appendRowsSafe_(getOrCreateSpanishClaimsSheet_(), rows);
      } finally { lock.releaseLock(); }
    }
    if (assigned.length) {
      writeAuditLog_(emp, 'SpanishInboxClaimBulk', '', '', false, 0,
        'claim=' + claimant + (claimant !== self ? '; assigned' : '') + '; n=' + assigned.length +
        '; already=' + already.length + '; failed=' + failed.length + (gone.length ? '; gone=' + gone.length : '') + '; threadIds=' + assigned.join(','));
    }
    spanishBustClaimants_([claimant].concat(prevs));
    const told = (claimant !== self && assigned.length)
      ? spanishNotifyAll_(assigned.map(function (t) { return { by: claimant, threadId: t }; }), emp, details, threads) : { notified: 0, onThread: 0 };
    return { success: true, notified: told.notified, onThread: told.onThread, already: already, failed: failed, gone: gone,
      assigned: assigned.map(function (t) { return { threadId: t, claim: { by: claimant, assignedBy: claimant !== self ? self : '', atMs: nowMs } }; }) };
  } catch (err) { return { error: 'Assign failed: ' + err.message }; }
}
/** Release a claim — the claimant themself, or a manager. No Gmail scope
 *  guard needed here: a release only ever CLEARS an existing claim row (it
 *  can't seed junk for arbitrary thread ids), and requiring one would cost a
 *  Gmail read to remove a chip. Locked; idempotent; PHI-free audit row. */
function releaseSpanishThread(threadId) {
  try {
    const emp = getEmployeeInfo_();
    if (!canSeeSpanishInbox_(emp)) return { error: 'Spanish Inbox access required.' };
    const tid = String(threadId || '').trim();
    if (!tid) return { error: 'Missing thread id.' };
    const self = String(emp.email || '').trim().toLowerCase();
    const lock = LockService.getScriptLock();
    lock.waitLock(15000);
    let releasedFrom = '';
    try {
      const cur = spanishClaimsMap_()[tid];
      if (!cur) return { success: true, already: true };
      releasedFrom = cur.by;
      if (cur.by !== self && !emp.isManager) {
        return { error: 'Only the claimant or a manager can release this claim.' };
      }
      getOrCreateSpanishClaimsSheet_().appendRow(sheetSafeRow_([
        fmtDate_(new Date()) + ' ' + fmtTime_(new Date()), tid, 'release', cur.by, self, Date.now(),
      ]));
    } finally { lock.releaseLock(); }
    writeAuditLog_(emp, 'SpanishInboxClaim', '', '', false, 0, 'threadId=' + tid + '; release');
    spanishBustClaimants_([releasedFrom]);   // 22post C-8: it leaves their Needs-you list
    return { success: true };
  } catch (err) { return { error: 'Release failed: ' + err.message }; }
}

// ── 22post C-8 (operator 2026-09-27): assignment notifications ─────────────
// "If I assign a pending task, is that rep notified?" — they were not, by any
// channel. Now BOTH: a PHI-free email (who assigned how many, and a link — no
// caller, subject or body) and a `spanish` item on the Dashboard's Needs-you
// list. A self-claim notifies nobody (the claimant knows).
/** PURE (Node-pinned) — group assignments into one notice per assignee,
 *  skipping the actor's own claims. picks: [{by, threadId}]. Returns
 *  [{email, count, threadIds}] — threadIds in the order given (26post R2). */
function spanishAssignNotices_(picks, actorEmail) {
  const actor = String(actorEmail || '').trim().toLowerCase();
  const by = {}, order = [];
  (picks || []).forEach(function (p) {
    const to = String((p && p.by) || '').trim().toLowerCase();
    if (!to || to === actor) return;
    if (!by[to]) { by[to] = { email: to, count: 0, threadIds: [] }; order.push(to); }
    by[to].count++;
    const tid = String((p && p.threadId) || '').trim();
    if (tid) by[to].threadIds.push(tid);
  });
  return order.map(function (e) { return by[e]; });
}
/** PURE (Node-pinned) — 26post R2: what an assignment email says about ONE
 *  request, from the pending list's card (the auto-assign has it already).
 *  The same shape spanishRequestDetail_ builds from a thread. */
function spanishDetailFromPending_(p) {
  if (!p || !p.threadId) return null;
  return { threadId: p.threadId, kind: p.kind === 'voicemail' ? 'vm' : 'email', requester: String(p.requester || ''),
    subject: String(p.subject || ''), snippet: String(p.snippet || '') + (p.hasMore ? '…' : ''),
    receivedMs: Number(p.receivedMs) || 0, permalink: String(p.permalink || '') };
}
/** 26post R2 — the same detail read from a thread (a claim or assign from the
 *  list, where only the id arrives): the message the card shows
 *  (spanishThreadBodyMessage_ — the newest voicemail, or the requester's
 *  newest request), its sender (the caller's number for a voicemail), the
 *  thread's subject, the start of its text and the Gmail link. Never throws:
 *  a detail that cannot be read is null, and the email lists the others. */
function spanishRequestDetail_(th, msgs, vmSender, vmFilter) {
  try {
    if (!msgs || !msgs.length) return null;
    const first = msgs[0];
    const vm = !!(vmSender && vmFilter && spanishVmMatch_(first.getFrom(), first.getSubject(), vmSender, vmFilter));
    const pick = spanishThreadBodyMessage_(msgs, vm ? vmSender : '', vm ? vmFilter : '').msg || first;
    const body = String(pick.getPlainBody() || '');
    const text = (vm ? (spanishVmTranscript_(body) || body) : body).replace(/\s+/g, ' ').trim();
    return { threadId: th.getId(), kind: vm ? 'vm' : 'email',
      requester: vm ? (spanishVmCaller_(first.getSubject()) || emailAddrOnly_(first.getFrom())) : emailAddrOnly_(first.getFrom()),
      subject: String(first.getSubject() || ''),
      snippet: text.length > SPANISH_ASSIGN_SNIPPET_CHARS ? text.slice(0, SPANISH_ASSIGN_SNIPPET_CHARS) + '…' : text,
      receivedMs: pick.getDate().getTime(), permalink: th.getPermalink() };
  } catch (e) { return null; }
}
/** PURE (Node-pinned) — the assignment email: subject + html + text. The
 *  subject is a count and never names a request. 26post R2 (operator
 *  2026-12-01, reversing 22post C-8): the body lists each request — who it is
 *  from, when it came, its subject, the start of its text and its Gmail link —
 *  at most SPANISH_ASSIGN_DETAIL_MAX of them, then how many more are in the
 *  Spanish Inbox. `details` empty (an address outside the org, or none could
 *  be read) is the count-only email it always was. Every value is esc_'d;
 *  `fmtWhen(ms)` formats a received time. */
function spanishAssignEmail_(count, actorName, url, details, fmtWhen) {
  const n = Number(count) || 0;
  const what = n === 1 ? 'a Spanish Inbox request' : n + ' Spanish Inbox requests';
  const who = String(actorName || '').trim();
  const lead = who ? esc_(who) + ' assigned you ' + what + '.' : 'You were assigned ' + what + '.';
  const list = (details || []).filter(Boolean).slice(0, SPANISH_ASSIGN_DETAIL_MAX);
  const more = Math.max(0, n - list.length);
  const when = function (ms) { try { return ms && fmtWhen ? String(fmtWhen(ms)) : ''; } catch (e) { return ''; } };
  const P = CN_EMAIL_PALETTE;
  let itemsHtml = '', itemsText = '';
  list.forEach(function (d, i) {
    const head = (d.kind === 'vm' ? 'Voicemail from ' : 'From ') + (d.requester || 'unknown') + (when(d.receivedMs) ? ' · ' + when(d.receivedMs) : '');
    itemsHtml += '<div style="margin:0 0 12px;padding:10px 12px;border:1px solid ' + P.line + ';border-radius:8px;">' +
      '<div style="font-size:12px;color:' + P.muted + ';margin:0 0 4px;">' + esc_(head) + '</div>' +
      (d.subject ? '<div style="font-weight:700;margin:0 0 4px;">' + esc_(d.subject) + '</div>' : '') +
      (d.snippet ? '<div style="margin:0 0 6px;">' + esc_(d.snippet) + '</div>' : '') +
      (d.permalink ? '<a href="' + esc_(d.permalink) + '" style="color:' + P.accent + ';">Open in Gmail</a>' : '') +
    '</div>';
    itemsText += '\n' + (i + 1) + '. ' + head + (d.subject ? '\n   ' + d.subject : '') + (d.snippet ? '\n   ' + d.snippet : '') + (d.permalink ? '\n   ' + d.permalink : '') + '\n';
  });
  const tail = list.length
    ? (more ? (more === 1 ? '1 more is' : more + ' more are') + ' in the Spanish Inbox in Team Tools. ' : '') +
      (n === 1 ? 'It is' : 'They are') + ' also on your Dashboard under Needs you.'
    : 'Open the Spanish Inbox in Team Tools to see ' + (n === 1 ? 'it' : 'them') + ' — ' + (n === 1 ? 'it is' : 'they are') + ' also on your Dashboard under Needs you.';
  // 26post R2b (operator 2026-12-01): how a request is answered, so the app
  // sees it — a Reply all on the request's own email reaches the requester and
  // the Spanish inbox, and a member's reply there resolves it.
  const anyVm = list.some(function (d) { return d.kind === 'vm'; }), anyEmail = !list.length || list.some(function (d) { return d.kind !== 'vm'; });
  const how = (anyEmail ? 'To answer an email request, Reply all on its original email — your reply reaches the requester and the Spanish inbox, and Team Tools marks it resolved when it arrives.' : '') +
    (anyVm ? (anyEmail ? ' ' : '') + 'A voicemail is called back, then marked resolved in the Spanish Inbox.' : '');
  const bodyHtml = '<p style="margin:0 0 12px;">' + lead + '</p>' + itemsHtml + '<p style="margin:0 0 12px;">' + esc_(how) + '</p><p style="margin:0;">' + esc_(tail) + '</p>';
  return {
    subject: 'Assigned to you: ' + what,
    html: buildBrandedEmailHtml_('Assigned to you: ' + what, bodyHtml,
      { tone: 'info', subLabel: 'Spanish Inbox', statusLabel: 'Assigned', ctaUrl: url || '', ctaLabel: 'Open the Spanish Inbox' }),
    text: (who ? who + ' assigned you ' : 'You were assigned ') + what + '.\n' + itemsText + '\n' + how + '\n\n' + tail +
      (url ? '\nOpen the Spanish Inbox: ' + url : ''),
  };
}
/** Send the notices — ONE email per assignee, however many requests the
 *  action handed them. Best-effort per recipient; returns how many went out.
 *  26post R2: `detailsById` ({threadId: spanishRequestDetail_ shape}) fills
 *  the body — only for an assignee inside the org's domains (the request may
 *  name a patient); anyone else is sent the count. */
function spanishNotifyAssignees_(picks, actorEmp, detailsById) {
  let sent = 0;
  try {
    const notices = spanishAssignNotices_(picks, actorEmp && actorEmp.email);
    if (!notices.length) return 0;
    let url = '';
    try { url = getWebAppExecUrl_() + '?tool=metricsSpanish'; } catch (_) {}
    const actorName = (actorEmp && actorEmp !== _SYSTEM_AUDIT_EMP_ && actorEmp.name) ? actorEmp.name : '';
    const fmtWhen = function (ms) { return Utilities.formatDate(new Date(ms), CONFIG.MANAGER_TIMEZONE || CONFIG.TIMEZONE, 'MMM d, h:mm a z'); };
    notices.forEach(function (n) {
      if (!notifyEmailWanted_(n.email, 'spanishAssigned')) return;   // 26post N — Needs you and the inbox still show it
      try {
        const details = (detailsById && isOrgEmail_(n.email))
          ? n.threadIds.map(function (t) { return detailsById[t]; }).filter(Boolean) : [];
        const m = spanishAssignEmail_(n.count, actorName, url, details, fmtWhen);
        appSendMail_({ to: n.email, subject: m.subject, htmlBody: m.html, body: m.text, name: 'UMS Team Tools' });
        sent++;
      } catch (e) { Logger.log('spanishNotifyAssignees_: ' + n.email + ' — ' + e.message); }
    });
  } catch (e) { Logger.log('spanishNotifyAssignees_ skipped: ' + e.message); }
  return sent;
}
/** Drop the Needs-you cache of every rep behind these emails (claim owners). */
function spanishBustClaimants_(emails) {
  try {
    const want = {};
    (emails || []).forEach(function (e) { const k = String(e || '').trim().toLowerCase(); if (k) want[k] = true; });
    if (!Object.keys(want).length) return;
    const rows = getEmployeeRosterRows_();
    for (let i = 1; i < rows.length; i++) {
      if (want[empRosterEmail_(rows[i]).toLowerCase()]) pendingTasksBust_(String(rows[i][EMP.ID] || '').trim());
    }
  } catch (e) {}
}
/** SP-2 (cycle 23 Batch 13): `floors` ({threadId: ms}) rides beside the ids —
 *  the claim floor of every reopened request, so Needs-you drops the claim of
 *  the request that was answered exactly as the list does. Timestamps only. */
function spanishPendingIdsPut_(days, ids, floors, escalated) {
  try {
    CacheService.getScriptCache().put(SPANISH_PENDING_IDS_PREFIX + days,
      JSON.stringify({ atMs: Date.now(), ids: ids || [], floors: floors || {}, escalated: escalated || [] }), SPANISH_PENDING_IDS_TTL);
  } catch (e) {}
}
/** E4 (G5) — the escalated thread ids cached beside the ids ({} when none, or unread). */
function spanishPendingEscalatedGet_(days) {
  try {
    const hit = CacheService.getScriptCache().get(SPANISH_PENDING_IDS_PREFIX + days);
    const v = hit ? JSON.parse(hit) : null;
    const out = {};
    ((v && Array.isArray(v.escalated)) ? v.escalated : []).forEach(function (t) { out[t] = true; });
    return out;
  } catch (e) { return {}; }
}
/** PURE (Node-pinned) — E4 (cycle 25, G5): a pending request is escalated once
 *  it has waited SPANISH_ESCALATE_DAYS calendar days (wall clock, the tab's own
 *  age measure). `waitedMs` = now − the request's time. */
function spanishEscalated_(waitedMs) {
  return Number(waitedMs) >= SPANISH_ESCALATE_DAYS * 86400000;
}
/** SP-1 (cycle 23): a resolved thread leaves the cached id list Needs-you
 *  reads at once, rather than at the TTL — the list is that view's ONLY
 *  authority on pending-ness now (a once-resolved thread can be pending again).
 *  Best-effort, like the put. */
function spanishPendingIdsDrop_(threadId) {
  try {
    const cache = CacheService.getScriptCache();
    const key = SPANISH_PENDING_IDS_PREFIX + SPANISH_PENDING_WINDOW_DAYS;
    const v = JSON.parse(cache.get(key) || 'null');
    if (!v || !Array.isArray(v.ids) || v.ids.indexOf(threadId) < 0) return;
    v.ids = v.ids.filter(function (t) { return t !== threadId; });
    cache.put(key, JSON.stringify(v), SPANISH_PENDING_IDS_TTL);
  } catch (e) {}
}
function spanishPendingIdsGet_(days) {
  try {
    const hit = CacheService.getScriptCache().get(SPANISH_PENDING_IDS_PREFIX + days);
    const v = hit ? JSON.parse(hit) : null;
    return (v && Array.isArray(v.ids)) ? v.ids : null;
  } catch (e) { return null; }
}
/** SP-2 — the claim floors cached beside the ids ({} when none, or unread). */
function spanishPendingFloorsGet_(days) {
  try {
    const hit = CacheService.getScriptCache().get(SPANISH_PENDING_IDS_PREFIX + days);
    const v = hit ? JSON.parse(hit) : null;
    return (v && v.floors && typeof v.floors === 'object') ? v.floors : {};
  } catch (e) { return {}; }
}
/** PURE (Node-pinned) — the rep's claims that are still PENDING. claims:
 *  spanishClaimsMap_(); pendingIds: [threadId] — the ONE authority. SP-1
 *  (cycle 23): it used to drop any thread with a manual resolve as well, which
 *  hid a repeat voicemail on a once-resolved thread; a resolve now leaves the
 *  cached ids directly (spanishPendingIdsDrop_). SP-2 (cycle 23 Batch 13):
 *  `floors` ({threadId: ms}, optional) drops a claim older than its request's
 *  reopen — the reopened request comes back unclaimed.
 *  Returns [{threadId, atMs, assignedBy}] oldest claim first. */
function spanishMyOpenClaims_(claims, email, pendingIds, floors) {
  const me = String(email || '').trim().toLowerCase();
  const pend = {};
  (pendingIds || []).forEach(function (t) { pend[t] = true; });
  return Object.keys(claims || {}).filter(function (tid) {
    const c = spanishClaimLive_(claims[tid], (floors || {})[tid]);   // SP-2 — a claim on the answered request is not the reopened one's
    return c && c.by === me && pend[tid];
  }).map(function (tid) {
    return { threadId: tid, atMs: Number(claims[tid].atMs) || 0, assignedBy: claims[tid].assignedBy || '' };
  }).sort(function (a, b) { return a.atMs - b.atMs; });
}

// ── Spanish inbox — auto-assign (operator testing note 4, 2026-09-10) ───────
// "Auto-assign for equal distribution" — the operator asked for the BUTTON
// first; a scheduled trigger may follow. The pick is a pure, Node-pinned
// least-loaded fold so a trigger can reuse spanishAutoAssignCore_ unchanged:
// every UNCLAIMED pending request (voicemails included — they are worked the
// same way) goes to the configured member with the fewest live claims,
// oldest request first, alphabetical tie-break so two runs over the same
// state pick the same member. Existing claims on still-PENDING requests are
// RESPECTED as load (M4 — a claim on a resolved request is history, not load)
// and never reassigned (a manager's deliberate Assign is not undone by a button).
// Writes are ONE lock + ONE batched setValues over the claims tab; the audit
// row is counts-only (thread ids and emails are internal, but the row need
// carry neither).
/** PURE (Node-pinned) — least-loaded distribution.
 *  unclaimed: [{threadId}] in the order to assign (oldest first);
 *  members:   [email, …] (any order; deduped/lowercased by the caller);
 *  load:      {email: liveClaimCount} — existing claims count toward balance.
 *  Returns [{threadId, by}]; an empty member list assigns nothing. */
function spanishAutoAssignPick_(unclaimed, members, load) {
  const ms = (members || []).slice().sort();
  if (!ms.length) return [];
  const cur = {};
  ms.forEach(function (m) { cur[m] = Number((load || {})[m]) || 0; });
  const out = [];
  (unclaimed || []).forEach(function (u) {
    const tid = String((u && u.threadId) || '').trim();
    if (!tid) return;
    let best = ms[0];
    ms.forEach(function (m) { if (cur[m] < cur[best]) best = m; });
    cur[best]++;
    out.push({ threadId: tid, by: best });
  });
  return out;
}
/** PURE (Node-pinned) — M4 (cycle 22): the LOAD a member carries is their
 *  claims on requests that are still PENDING. A claim is never released when
 *  its request is resolved (resolve writes its own tab; the claim row stays),
 *  so counting every claim in the map counted a member's whole history. The
 *  member who had worked the most requests looked the busiest for ever, and a
 *  new member received nearly every assignment until their total caught up.
 *  liveMap: spanishClaimsMap_() ({threadId: {by, …}}); pendingIds: {threadId:
 *  true} for every request still pending; floors (SP-2, optional): {threadId:
 *  ms} — a claim older than its request's reopen is not load. Returns
 *  {email: count}. */
function spanishOpenLoad_(liveMap, pendingIds, floors) {
  const load = {};
  Object.keys(liveMap || {}).forEach(function (tid) {
    if (!(pendingIds || {})[tid]) return;
    const live = spanishClaimLive_(liveMap[tid], (floors || {})[tid]);   // SP-2 — a claim on the answered request is history
    const by = live && live.by;
    if (by) load[by] = (load[by] || 0) + 1;
  });
  return load;
}
/** PURE (Node-pinned; SP1) — the members working now: those whose LAST punch
 *  today (in their own roster timezone — `todayFor(tz)`) is a Clock In or a
 *  Lunch In. Not on the roster, no punch today, on lunch or clocked out → not
 *  working. `roster` and `tsRows` are the Employees and Timesheet values (the
 *  Timesheet's data starts at its third row, as getTeammateStatus reads it);
 *  rows are in append order, so the latest TIME wins, never the last row.
 *  Cycle 28 F27: and the live views' presence rule (22post C-3,
 *  `presenceDisplay_`) — a member who is NOT on the Philippines team and is
 *  active in the app with no punch today counts as working, as the live
 *  views show them IN; the India team punches in ADP, not here, so by punches
 *  alone they were never given a request. `presentById` ({empId: true}, the
 *  presence stamps) is optional — without it the rule is punches alone.
 *  Activity never overrides lunch or a clock-out. */
function spanishWorkingMembers_(members, roster, tsRows, todayFor, presentById) {
  const byEmail = {};
  for (let i = 1; i < (roster || []).length; i++) {
    const em = empRosterEmail_(roster[i]).toLowerCase();
    if (!em) continue;
    const tz = String(roster[i][EMP.TIMEZONE] == null ? '' : roster[i][EMP.TIMEZONE]).trim() || CONFIG.TIMEZONE;
    byEmail[em] = { id: String(roster[i][EMP.ID]).trim(), tz: tz, isPh: empIsPhTeam_(roster[i]) };
  }
  const slots = {};
  (members || []).forEach(function (m) {
    const r = byEmail[String(m).toLowerCase()];
    if (r && r.id) slots[r.id] = { today: todayFor(r.tz), last: null };
  });
  for (let i = 2; i < (tsRows || []).length; i++) {
    const slot = slots[String(tsRows[i][ADP.EMP_ID]).trim()];
    if (!slot || normalizeDate_(tsRows[i][ADP.DATE]) !== slot.today) continue;
    const time = normalizeTime_(tsRows[i][ADP.TIME]);
    if (!slot.last || time > slot.last.time) slot.last = { time: time, type: normalizeType_(String(tsRows[i][ADP.COMMENTS])) };
  }
  return (members || []).filter(function (m) {
    const r = byEmail[String(m).toLowerCase()];
    const slot = r && slots[r.id];
    if (!slot) return false;
    const t = slot.last && slot.last.type;
    const status = !t ? 'not_in' : (t === 'ClockIn' || t === 'LunchIn') ? 'clocked_in' : t === 'LunchOut' ? 'on_lunch' : 'clocked_out';
    return presenceDisplay_(status, !!(presentById && presentById[r.id]), r.isPh, false).status === 'clocked_in';
  });
}
/** SP1 — the Spanish members clocked in now (one roster read, one Timesheet
 *  read). Throws when either cannot be read — the caller refuses by name.
 *  Cycle 28 F27: the presence stamps too, best-effort as on the live views —
 *  an unreadable cache is no one active, so the rule falls back to punches. */
function spanishMembersOnShift_(members) {
  const roster = getEmployeeRosterRows_();
  const ts = getAdpSS_().getSheetByName(CONFIG.ADP_TAB).getDataRange().getValues();
  const want = {};
  (members || []).forEach(function (m) { want[String(m).toLowerCase()] = true; });
  const ids = [];
  for (let i = 1; i < roster.length; i++) {
    if (want[empRosterEmail_(roster[i]).toLowerCase()]) ids.push(String(roster[i][EMP.ID]).trim());
  }
  return spanishWorkingMembers_(members, roster, ts, function (tz) { return fmtDateTz_(new Date(), tz); }, presenceMap_(ids));
}
/** The reusable body — takes the ALREADY-GATED caller so a scheduled trigger
 *  (INV-44 gate) and the button (manager gate) share one implementation.
 *  Returns { success, unclaimed, assigned: [{threadId, claim}] }. */
function spanishAutoAssignCore_(emp, days) {
  const allMembers = Object.keys(getSpanishInboxMembers_());
  if (!allMembers.length) return { success: false, error: 'No Spanish Inbox members are configured (Manage → Admin → Config → Spanish bilingual members).' };
  // SP1 (operator 2026-11-09): only members who are clocked in now (their last
  // punch today a Clock In or Lunch In — not on lunch, not out) are given
  // requests; since Cycle 28 F27 also a member outside the Philippines team who
  // is active in the app with no punch today, as the live views show them IN. A Timesheet that cannot be read assigns nothing, by name: a
  // request handed to someone who is not working waits unseen.
  let members;
  try { members = spanishMembersOnShift_(allMembers); }
  catch (e) { return { success: false, error: 'Could not tell who is clocked in (' + e.message + ') — nothing was assigned.' }; }
  if (!members.length) return { success: true, unclaimed: 0, assigned: [], noneOnShift: true, offShift: allMembers.length };
  const pendingRes = spanishPendingCore_(days, emp);   // SP-4 — the caller is already gated
  if (!pendingRes || pendingRes.error) return { success: false, error: (pendingRes && pendingRes.error) || 'Pending read failed.' };
  // SP-3: with the claims unreadable every request would look unclaimed and be
  // handed out again over its owner. Refuse by name; nothing is assigned.
  if (pendingRes.claimsUnavailable) return { success: false, error: 'The claims could not be read (' + pendingRes.claimsUnavailable + ') — nothing was assigned.' };
  const unclaimed = (pendingRes.pending || []).filter(function (p) { return !(p && p.claim && p.claim.by); });
  const pendingIds = {}, floors = {};
  (pendingRes.pending || []).forEach(function (p) {
    if (p && p.threadId) { pendingIds[p.threadId] = true; if (p.claimFloorMs) floors[p.threadId] = p.claimFloorMs; }
  });
  if (!unclaimed.length) return { success: true, unclaimed: 0, assigned: [] };
  const self = String(emp.email || '').trim().toLowerCase();
  const nowMs = Date.now();
  const stamp = fmtDate_(new Date()) + ' ' + fmtTime_(new Date());
  let picks = [];
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    // Load + the unclaimed set are re-derived from the LIVE claim map inside
    // the lock, so a claim that landed between the read and the lock is
    // respected rather than overwritten.
    const live = spanishClaimsMap_();
    const load = spanishOpenLoad_(live, pendingIds, floors);   // M4 — open requests only, never the history
    // SP-2: a claim older than the request's reopen is not a claim on it.
    const stillUnclaimed = unclaimed.filter(function (p) { return !spanishClaimLive_(live[p.threadId], floors[p.threadId]); });
    picks = spanishAutoAssignPick_(stillUnclaimed, members, load);
    if (picks.length) {
      const rows = picks.map(function (pk) { return [stamp, pk.threadId, 'claim', pk.by, self, nowMs]; });
      // appendRowsSafe_ grows the grid first: a positional write past the last
      // grid row throws, so once SpanishClaims outgrew its 1000-row default
      // every auto-assign run would have failed (the cycle-22 C1 class).
      appendRowsSafe_(getOrCreateSpanishClaimsSheet_(), rows);
    }
  } finally { lock.releaseLock(); }
  writeAuditLog_(emp, 'SpanishInboxAutoAssign', '', '', false, 0,
    'assigned=' + picks.length + '; members=' + members.length + '; offShift=' + (allMembers.length - members.length));
  // 22post C-8: ONE summary email per assignee per run, never one per request;
  // their Needs-you lists refresh. After the lock, best-effort (g34).
  let notified = 0;
  if (picks.length) {
    spanishBustClaimants_(picks.map(function (pk) { return pk.by; }));
    const detailsById = {};   // 26post R2 — the cards it picked from carry what the email describes
    unclaimed.forEach(function (p) { const d = spanishDetailFromPending_(p); if (d) detailsById[d.threadId] = d; });
    notified = spanishNotifyAll_(picks, emp, detailsById).notified;   // R2b: on each request's thread where switched on
  }
  return {
    success: true,
    notified: notified,
    onShift: members.length, offShift: allMembers.length - members.length,   // SP1
    unclaimed: unclaimed.length,
    assigned: picks.map(function (pk) { return { threadId: pk.threadId, claim: { by: pk.by, assignedBy: self, atMs: nowMs } }; }),
  };
}
/** The button. MANAGER-gated (a distribution decision, like Assign — not the
 *  canSeeSpanishInbox_ tier: a member auto-assigning the whole queue to their
 *  teammates is the thing claims exist to prevent). Writer shape. */
function autoAssignSpanishThreads(days) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isManager) return { success: false, error: 'Manager access required.' };
    return spanishAutoAssignCore_(emp, days);
  } catch (err) { return { success: false, error: 'Auto-assign failed: ' + err.message }; }
}
// ── E4 (cycle 25, G5, operator 2026-10-15): the Spanish escalation digest ──
// Every morning at 8am (runDailyChecks — count-neutral, no trigger of its own),
// the managers get the pending Spanish requests that have waited
// SPANISH_ESCALATE_DAYS+ days: age, kind, who has it, and the Gmail link. No
// subject, snippet or requester — the request's content stays behind the
// inbox's own gate. Logged as a digest delivery (G3); a morning with none
// heartbeats and logs 'empty', never sends.

/** PURE (Node-pinned) — the digest's rows from a pending read: escalated only,
 *  oldest first; the claimant's roster name when known, else the address;
 *  never the subject, snippet or requester. */
function spanishEscalationRows_(pending, names) {
  return (pending || []).filter(function (p) { return p && p.escalated; })
    .sort(function (a, b) { return Number(b.ageHours) - Number(a.ageHours); })
    .map(function (p) {
      const by = p.claim && p.claim.by ? String(p.claim.by).toLowerCase() : '';
      return { ageDays: Math.floor(Number(p.ageHours) / 24), kind: p.kind === 'voicemail' ? 'Voicemail' : 'Email',
        claimant: by ? ((names && names[by]) || by) : '', link: String(p.permalink || '') };
    });
}
/** PURE (Node-pinned) — the digest body (HTML + text) from its rows. */
function spanishEscalationBody_(rows, opts) {
  opts = opts || {};
  const n = rows.length;
  const lead = n + ' Spanish Inbox request' + (n === 1 ? ' has' : 's have') + ' waited ' + SPANISH_ESCALATE_DAYS +
    ' days or more without an answer. Open Dashboard → Spanish Inbox to work or reassign ' + (n === 1 ? 'it' : 'them') + '.';
  const tail = opts.truncated ? ' The inbox read stopped at its cap, so older requests may be missing from this list.' : '';
  let html = '<p style="margin:0 0 10px;">' + esc_(lead + tail) + '</p><ul style="margin:0;padding-left:18px;">';
  rows.slice(0, 50).forEach(function (r) {
    html += '<li style="margin:3px 0;">' + esc_(r.ageDays + ' days · ' + r.kind + ' · ' + (r.claimant ? 'with ' + r.claimant : 'unclaimed')) +
      (r.link ? ' — <a href="' + esc_(r.link) + '">open in Gmail</a>' : '') + '</li>';
  });
  html += '</ul>' + (n > 50 ? '<p style="margin:8px 0 0;">… and ' + (n - 50) + ' more in the inbox.</p>' : '');
  const text = lead + tail + '\n\n' + rows.slice(0, 50).map(function (r) {
    return '  • ' + r.ageDays + ' days · ' + r.kind + ' · ' + (r.claimant ? 'with ' + r.claimant : 'unclaimed') + (r.link ? ' — ' + r.link : '');
  }).join('\n') + (n > 50 ? '\n  … and ' + (n - 50) + ' more.' : '');
  return { html: html, text: text };
}
function sendSpanishEscalationDigest() {
  assertManagerCaller_('sendSpanishEscalationDigest');  // see sendDailyMissedPunchAlerts note
  return runAutomationJob_('SpanishEscalationDigest', function () {
    stampDigestLastRun_('spanishEscalation');   // the trigger ran — a dead one stays detectable
    // 26post R1: not on a weekend or a company holiday; a request waiting then is still waiting on the next workday.
    const day = mailRunToday_();
    if (!day.send) { stampDigestLastRun_('spanishEscalation', null, day.why); return mailSkippedOutcome_('sendSpanishEscalationDigest', day); }   // F17: re-stamped as a skip
    if (!getSpanishInboxAddress_()) { Logger.log('Spanish inbox not configured — no escalation digest.'); return { outcome: automationOutcome_('idle') }; }
    const mgrEmails = getManagerEmails_();
    if (!mgrEmails.length) { Logger.log('No manager emails — skipping the Spanish escalation digest.'); return { outcome: automationOutcome_('idle') }; }
    // The trigger runs as its installer, who passes the trigger gate but may
    // not be an inbox member: the UNGATED core (SP-4).
    const res = spanishPendingCore_(SPANISH_ESCALATE_READ_DAYS, getEmployeeInfo_() || _SYSTEM_AUDIT_EMP_);
    if (!res || res.error) throw new Error((res && res.error) || 'the Spanish inbox could not be read');   // never "nothing escalated" (g53)
    const names = {};
    const roster = getEmployeeRosterRows_();
    for (let i = 1; i < roster.length; i++) {
      const em = empRosterEmail_(roster[i]);
      if (em) names[em.toLowerCase()] = String(roster[i][EMP.NAME] || '').trim();
    }
    const rows = spanishEscalationRows_(res.pending, names);
    if (!rows.length) {
      logDigestDelivery_('spanishEscalation', mgrEmails, 'empty', 0, res.truncated ? 'none escalated in what was read (the read hit its cap)' : 'nothing waiting ' + SPANISH_ESCALATE_DAYS + '+ days');
      return { outcome: res.truncated ? automationOutcome_('partial', 'the Spanish inbox read hit its cap — older requests were not read') : automationOutcome_('ok') };
    }
    const to = notifyKeep_(mgrEmails, 'spanishEscalation', 'spanishEscalation', rows.length);   // 26post N
    if (!to.length) return { outcome: res.truncated ? automationOutcome_('partial', 'the Spanish inbox read hit its cap — older requests were not read') : automationOutcome_('ok') };
    const body = spanishEscalationBody_(rows, { truncated: res.truncated });
    try {
      appSendMail_({
        to: to.join(','),
        subject: 'Team Tools — ' + rows.length + ' Spanish Inbox request' + (rows.length === 1 ? '' : 's') + ' waiting ' + SPANISH_ESCALATE_DAYS + '+ days',
        body: body.text,
        htmlBody: buildBrandedEmailHtml_('Spanish Inbox — escalated requests', body.html, { tone: 'warn', subLabel: 'Spanish Inbox' }),
      });
    } catch (mailErr) {
      logDigestDelivery_('spanishEscalation', to, 'failed', rows.length, mailErr.message);
      return { outcome: automationOutcome_('failed', rows.length + ' escalated request(s) found but the digest could not be sent: ' + mailErr.message) };
    }
    logDigestDelivery_('spanishEscalation', to, 'sent', rows.length, res.truncated ? 'the inbox read hit its cap' : '');
    return { outcome: res.truncated ? automationOutcome_('partial', 'sent, but the Spanish inbox read hit its cap — older requests were not read') : automationOutcome_('ok') };
  });
}

function autoAssignSpanishThreadsScheduled() {
  assertManagerCaller_('autoAssignSpanishThreadsScheduled');  // see sendDailyMissedPunchAlerts note
  return runAutomationJob_('SpanishAutoAssign', function () {
    stampDigestLastRun_('spanishAutoAssign');
    if (!getFlag_('spanishAutoAssign')) { Logger.log('spanishAutoAssign flag is off — nothing assigned.'); return { outcome: automationOutcome_('ok') }; }
    const nowMs = Date.now();
    // Inside the business window iff the next minute counts as a business
    // minute — the same helper that times every request, so "working hour"
    // has exactly one meaning. null (unusable input) reads as NOT inside.
    const bizMin = businessMinutesBetween_(nowMs, nowMs + 60000);
    // ST2 (cycle 25 E1): an out-of-hours run proves nothing — `idle`, so a
    // failure from the afternoon survives to the morning failure digest.
    if (!(bizMin > 0)) { Logger.log('spanishAutoAssign: outside business hours — nothing assigned.'); return { outcome: automationOutcome_('idle') }; }
    const emp = getEmployeeInfo_() || _SYSTEM_AUDIT_EMP_;
    const r = spanishAutoAssignCore_(emp, SPANISH_PENDING_WINDOW_DAYS);
    if (!r || !r.success) {
      const why = (r && r.error) || 'auto-assign failed';
      Logger.log('spanishAutoAssign: ' + why);
      return { outcome: automationOutcome_('failed', why) };
    }
    if (r.noneOnShift) { Logger.log('spanishAutoAssign: no Spanish member is clocked in — nothing assigned.'); return { outcome: automationOutcome_('idle') }; }   // SP1
    Logger.log('spanishAutoAssign: ' + (r.assigned || []).length + ' assigned of ' + (r.unclaimed || 0) + ' unclaimed (' + (r.onShift || 0) + ' clocked in, ' + (r.offShift || 0) + ' not).');
    return { outcome: automationOutcome_('ok') };
  });
}
/** Admin-gated (INV-136 / INV-57 family): persist the Spanish bilingual member
 *  list to Script Property SPANISH_INBOX_MEMBERS (operator 2026-08-18 — the
 *  in-app replacement for editing the property by hand). The list does DOUBLE
 *  duty, which is why an Admin edit takes effect everywhere at once: a reply
 *  from a member counts a thread resolved + attributes it on the
 *  Resolution-share chart (idle members render zero bars), AND membership
 *  gates the Spanish Inbox tab / Dashboard card via canSeeSpanishInbox_
 *  (INV-31 amendment). An EMPTY list is valid — "any reply resolves" +
 *  managers-only access, today's unset behavior. Validation: email shape,
 *  lowercased + deduped, cap 30. No cache flush needed — the stats cache key
 *  already hashes the member set (spanishCacheHash_), so a save naturally
 *  misses the stale entry. Writes an AdminConfigChange audit row. */
function saveSpanishInboxMembers(emails, baseline) {
  try {
    const emp = getEmployeeInfo_();
    if (!emp || !emp.isAdmin) return { success: false, error: 'Admin access required.' };
    if (!Array.isArray(emails)) return { success: false, error: 'Expected a list of member emails.' };
    if (emails.length > 30) return { success: false, error: 'Too many members (max 30).' };
    const seen = {};
    const clean = [];
    for (let i = 0; i < emails.length; i++) {
      const e = String(emails[i] || '').trim().toLowerCase();
      if (!e) continue;
      if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(e)) {
        return { success: false, error: 'Not a valid email: "' + e + '"' };
      }
      if (!seen[e]) { seen[e] = true; clean.push(e); }
    }
    const w = adminCfgSave_('spanishMembers', clean, baseline, { merge: 'set', current: function () { return Object.keys(getSpanishInboxMembers_()).sort(); },
      write: function (v) { propSetBounded_('SPANISH_INBOX_MEMBERS', v.join(','), { hint: 'remove a member' }); } });   // F15 (Cycle 28)
    if (w.refusal) return w.refusal;
    writeAuditLog_(emp, 'AdminConfigChange', '', '', false, 0,
      'Updated Spanish inbox members (' + w.value.length + (w.merged ? ', merged with a change saved meanwhile' : '') + ')', emp.email);
    return { success: true, members: w.value, stamp: w.stamp, merged: w.merged };
  } catch (err) { return { success: false, error: err.message }; }
}
