// ── VERBATIM copies from the SERVER source — DO NOT EDIT BY HAND ────────────
// A fixture that reimplements server logic drifts silently and produces a
// screenshot the server could not have produced (see README). These two are
// pinned byte-identical to the server by the F4 mirror test in test/client/run.js,
// which reads it through the harness's serverSource() — so Batch F2's split of
// Code.js into fourteen files left this mirror working untouched.
const CDR_QUEUE_UNGROUPED = 'Ungrouped';
const MOCK_CDR_QUEUE_GROUPS = {
    'Sales':            ['A_Q_Sales', 'A_Q_PAP', 'A_Q_Sales_MWC'],
    'Customer Success': ['A_Q_CSR', 'A_Q_Intake', 'Backup CSR', 'A_Q_Spanish'],
    'Field Operations': ['A_Q_FieldOps', 'A_Q_FieldOps_Power'],
    'Power':            ['A_Q_PowerChairs', 'A_Q_PAK', 'A_Q_BackUp_Power'],
};
function groupQueueRows_(queueRows, groups) {
  var rows = queueRows || [];
  var map = groups || {};
  var owner = {};
  Object.keys(map).forEach(function (g) {
    map[g].forEach(function (q) { if (!(q in owner)) owner[q] = g; });
  });
  var acc = {}, order = [];
  rows.forEach(function (r) {
    var g = owner[r.queue] || CDR_QUEUE_UNGROUPED;
    if (!acc[g]) { acc[g] = { group: g, transferred: 0, reps: 0, queues: [] }; order.push(g); }
    acc[g].transferred += (r.transferred || 0);
    acc[g].reps = Math.max(acc[g].reps, r.reps || 0);   // see below
    acc[g].queues.push({ queue: r.queue, transferred: r.transferred || 0, reps: r.reps || 0 });
  });
  // `reps` per queue is a COUNT, not a roster, so a true union is not
  // recoverable here — max() is the tightest correct LOWER bound (the group has
  // at least as many reps as its busiest queue). Labelled as such in the UI so
  // it is never read as a total.
  return order.map(function (g) {
    var e = acc[g];
    e.queues.sort(function (a, b) { return b.transferred - a.transferred; });
    return e;
  }).sort(function (a, b) {
    // Ungrouped always sorts last, whatever its volume — it is a gap to close,
    // not a department to compare against.
    if (a.group === CDR_QUEUE_UNGROUPED) return 1;
    if (b.group === CDR_QUEUE_UNGROUPED) return -1;
    return b.transferred - a.transferred;
  });
}
function cnNoteCoverage_(noteCount, answeredCalls, filler) {
  // FO-26-107: filler notes are not counted, and coverage never reads over 100%.
  if (!(answeredCalls && answeredCalls > 0)) return null;
  const counted = Math.max(0, (Number(noteCount) || 0) - (Number(filler) || 0));
  return Math.min(100, Math.round((counted / answeredCalls) * 100));
}
// seams-18 F3 (INV-185): the pay-statement fixture used to PARAPHRASE this
// function's monthly branch (getUTCMonth() - off) — one drift away from
// screenshots the server cannot produce. Verbatim copy; the derived F4 mirror
// pin holds it byte-identical to the server automatically.
function payPeriodRange_(cycle, currentBiweekly, todayStr, offset) {
  let off = parseInt(offset, 10);
  if (isNaN(off) || off < 0) off = 0;
  if (off > 6) off = 6;
  if (String(cycle || '').toLowerCase() === 'biweekly') {
    if (!currentBiweekly || !currentBiweekly.start || !currentBiweekly.end) return null;
    const shift = function (iso) {
      const d = new Date(iso + 'T12:00:00Z');
      d.setUTCDate(d.getUTCDate() - off * 14);
      return d.toISOString().substring(0, 10);
    };
    return { start: shift(currentBiweekly.start), end: shift(currentBiweekly.end), offset: off };
  }
  const y = parseInt(String(todayStr).substring(0, 4), 10);
  const m = parseInt(String(todayStr).substring(5, 7), 10);
  if (!y || !m) return null;
  const first = new Date(Date.UTC(y, m - 1 - off, 1, 12));
  const last  = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0, 12));
  return { start: first.toISOString().substring(0, 10), end: last.toISOString().substring(0, 10), offset: off };
}

// PR 3 (M2): the punctuality fixture's per-day states and weekly buckets are
// the SERVER's own rules, not a paraphrase (INV-185).
function punctDayState_(hasIn, lateMin, grace, holidayName, ptoType, isWeekend) {
  if (hasIn) return (lateMin > grace) ? 'late' : 'ontime';
  if (holidayName) return 'holiday';
  if (ptoType) return 'off';
  return isWeekend ? null : 'nopunch';
}
function punctWeeklyBuckets_(dayDetail, fromIso, toIso, addDays) {
  const out = [];
  for (let w = 3; w >= 0; w--) {
    const bTo = addDays(toIso, -(w * 7));
    let bFrom = addDays(bTo, -6);
    if (bFrom < fromIso) bFrom = fromIso;
    let days = 0, onTime = 0;
    (dayDetail || []).forEach(function (d) {
      if (d.date < bFrom || d.date > bTo) return;
      if (d.state === 'ontime') { days++; onTime++; }
      else if (d.state === 'late') { days++; }
    });
    out.push({ from: bFrom, to: bTo, days: days, onTime: onTime,
      onTimePct: days ? Math.round((onTime / days) * 100) : null });
  }
  return out;
}
// PR 5 (Q4): the QA fixture's audit periods + coverage rows come from the
// SERVER's own period arithmetic and coverage join, not a paraphrase
// (INV-185) — the fixture CALLS these over its recordings + cards.
// ED2 (operator 2026-11-06): a small FILLABLE PDF for the issue form's
// scenarios — a Letter page with four text fields and a checkbox, a Legal page
// of 5 pt text and a page stored rotated 90° (made with reportlab + pypdf).
const ED2_FORM_PDF_URI = 'data:application/pdf;base64,JVBERi0xLjMKJeLjz9MKMSAwIG9iago8PAovVHlwZSAvQ2F0YWxvZwovUGFnZXMgMiAwIFIKL0Fjcm9Gb3JtIDMyIDAgUgo+PgplbmRvYmoKMiAwIG9iago8PAovVHlwZSAvUGFnZXMKL0NvdW50IDMKL0tpZHMgWyAzIDAgUiAyOCAwIFIgMzAgMCBSIF0KPj4KZW5kb2JqCjMgMCBvYmoKPDwKL0Fubm90cyBbIDQgMCBSIDggMCBSIDExIDAgUiAxNCAwIFIgMjEgMCBSIF0KL0NvbnRlbnRzIDI0IDAgUgovTWVkaWFCb3ggWyAwIDAgNjEyIDc5MiBdCi9SZXNvdXJjZXMgPDwKL0ZvbnQgMjUgMCBSCi9Qcm9jU2V0IFsgL1BERiAvVGV4dCAvSW1hZ2VCIC9JbWFnZUMgL0ltYWdlSSBdCj4+Ci9Sb3RhdGUgMAovVHJhbnMgPDwKPj4KL1R5cGUgL1BhZ2UKL1BhcmVudCAyIDAgUgo+PgplbmRvYmoKNCAwIG9iago8PAovQVAgPDwKL04gNSAwIFIKPj4KL0JTIDw8Ci9TIC9TCi9XIDEKPj4KL0RBIChcMDU3SGVsdiAxMiBUZiBcMDU2MSBcMDU2MSBcMDU2MSByZykKL0RWICgpCi9GIDQKL0ZUIC9UeAovRmYgMAovTUsgPDwKL0JDIFsgMC4xIDAuMSAwLjEgXQovQkcgWyAwLjggMC44NDMgMSBdCj4+Ci9NYXhMZW4gMTAwCi9QIDMgMCBSCi9SZWN0IFsgMTYwIDY5NCAzODAgNzEyIF0KL1N1YnR5cGUgL1dpZGdldAovVCAoZW1wbG95ZWVcMTM3bmFtZSkKL1RVIChlbXBsb3llZVwxMzduYW1lKQovVHlwZSAvQW5ub3QKL1YgKCkKPj4KZW5kb2JqCjUgMCBvYmoKPDwKL0JCb3ggWyAwIDAgMjIwIDE4IF0KL0Zvcm1UeXBlIDEKL01hdHJpeCBbIDEgMCAwIDEgMCAwIF0KL1Jlc291cmNlcyA8PAovUHJvY1NldCBbIC9QREYgL1RleHQgXQovRm9udCA8PAovSGVsdiA2IDAgUgo+Pgo+PgovU3VidHlwZSAvRm9ybQovVHlwZSAvWE9iamVjdAovTGVuZ3RoIDEwOAo+PgpzdHJlYW0KLjggLjg0MyAxIHJnCjAgMCAyMjAgMTggcmUKZgouMSAuMSAuMSBSRwoxIHcKMC41IDAuNSAyMTkgMTcgcmUKcwovVHggQk1DIApxCjIgMiAyMTYgMTQgcmUKVwpuCjAgZwowIEcKUQpFTUMKCmVuZHN0cmVhbQplbmRvYmoKNiAwIG9iago8PAovQmFzZUZvbnQgL0hlbHZldGljYQovU3VidHlwZSAvVHlwZTEKL05hbWUgL0hlbHYKL1R5cGUgL0ZvbnQKL0VuY29kaW5nIDcgMCBSCj4+CmVuZG9iago3IDAgb2JqCjw8Ci9UeXBlIC9FbmNvZGluZwovRGlmZmVyZW5jZXMgWyAyNCAvYnJldmUgL2Nhcm9uIC9jaXJjdW1mbGV4IC9kb3RhY2NlbnQgL2h1bmdhcnVtbGF1dCAvb2dvbmVrIC9yaW5nIC90aWxkZSAzOSAvcXVvdGVzaW5nbGUgOTYgL2dyYXZlIDEyOCAvYnVsbGV0IC9kYWdnZXIgL2RhZ2dlcmRibCAvZWxsaXBzaXMgL2VtZGFzaCAvZW5kYXNoIC9mbG9yaW4gL2ZyYWN0aW9uIC9ndWlsc2luZ2xsZWZ0IC9ndWlsc2luZ2xyaWdodCAvbWludXMgL3BlcnRob3VzYW5kIC9xdW90ZWRibGJhc2UgL3F1b3RlZGJsbGVmdCAvcXVvdGVkYmxyaWdodCAvcXVvdGVsZWZ0IC9xdW90ZXJpZ2h0IC9xdW90ZXNpbmdsYmFzZSAvdHJhZGVtYXJrIC9maSAvZmwgL0xzbGFzaCAvT0UgL1NjYXJvbiAvWWRpZXJlc2lzIC9aY2Fyb24gL2RvdGxlc3NpIC9sc2xhc2ggL29lIC9zY2Fyb24gL3pjYXJvbiAxNjAgL0V1cm8gMTY0IC9jdXJyZW5jeSAxNjYgL2Jyb2tlbmJhciAxNjggL2RpZXJlc2lzIC9jb3B5cmlnaHQgL29yZGZlbWluaW5lIDE3MiAvbG9naWNhbG5vdCAvLm5vdGRlZiAvcmVnaXN0ZXJlZCAvbWFjcm9uIC9kZWdyZWUgL3BsdXNtaW51cyAvdHdvc3VwZXJpb3IgL3RocmVlc3VwZXJpb3IgL2FjdXRlIC9tdSAxODMgL3BlcmlvZGNlbnRlcmVkIC9jZWRpbGxhIC9vbmVzdXBlcmlvciAvb3JkbWFzY3VsaW5lIDE4OCAvb25lcXVhcnRlciAvb25laGFsZiAvdGhyZWVxdWFydGVycyAxOTIgL0FncmF2ZSAvQWFjdXRlIC9BY2lyY3VtZmxleCAvQXRpbGRlIC9BZGllcmVzaXMgL0FyaW5nIC9BRSAvQ2NlZGlsbGEgL0VncmF2ZSAvRWFjdXRlIC9FY2lyY3VtZmxleCAvRWRpZXJlc2lzIC9JZ3JhdmUgL0lhY3V0ZSAvSWNpcmN1bWZsZXggL0lkaWVyZXNpcyAvRXRoIC9OdGlsZGUgL09ncmF2ZSAvT2FjdXRlIC9PY2lyY3VtZmxleCAvT3RpbGRlIC9PZGllcmVzaXMgL211bHRpcGx5IC9Pc2xhc2ggL1VncmF2ZSAvVWFjdXRlIC9VY2lyY3VtZmxleCAvVWRpZXJlc2lzIC9ZYWN1dGUgL1Rob3JuIC9nZXJtYW5kYmxzIC9hZ3JhdmUgL2FhY3V0ZSAvYWNpcmN1bWZsZXggL2F0aWxkZSAvYWRpZXJlc2lzIC9hcmluZyAvYWUgL2NjZWRpbGxhIC9lZ3JhdmUgL2VhY3V0ZSAvZWNpcmN1bWZsZXggL2VkaWVyZXNpcyAvaWdyYXZlIC9pYWN1dGUgL2ljaXJjdW1mbGV4IC9pZGllcmVzaXMgL2V0aCAvbnRpbGRlIC9vZ3JhdmUgL29hY3V0ZSAvb2NpcmN1bWZsZXggL290aWxkZSAvb2RpZXJlc2lzIC9kaXZpZGUgL29zbGFzaCAvdWdyYXZlIC91YWN1dGUgL3VjaXJjdW1mbGV4IC91ZGllcmVzaXMgL3lhY3V0ZSAvdGhvcm4gL3lkaWVyZXNpcyBdCj4+CmVuZG9iago4IDAgb2JqCjw8Ci9BUCA8PAovTiA5IDAgUgo+PgovQlMgPDwKL1MgL1MKL1cgMQo+PgovREEgKFwwNTdIZWx2IDEyIFRmIFwwNTYxIFwwNTYxIFwwNTYxIHJnKQovRFYgKCkKL0YgNAovRlQgL1R4Ci9GZiAwCi9NSyA8PAovQkMgWyAwLjEgMC4xIDAuMSBdCi9CRyBbIDAuOCAwLjg0MyAxIF0KPj4KL01heExlbiAxMDAKL1AgMyAwIFIKL1JlY3QgWyAxNjAgNjY0IDI3MCA2ODIgXQovU3VidHlwZSAvV2lkZ2V0Ci9UIChzdGFydFwxMzdkYXRlKQovVHlwZSAvQW5ub3QKL1YgKCkKPj4KZW5kb2JqCjkgMCBvYmoKPDwKL0JCb3ggWyAwIDAgMTEwIDE4IF0KL0Zvcm1UeXBlIDEKL01hdHJpeCBbIDEgMCAwIDEgMCAwIF0KL1Jlc291cmNlcyA8PAovUHJvY1NldCBbIC9QREYgL1RleHQgXQovRm9udCA8PAovSGVsdiA2IDAgUgo+Pgo+PgovU3VidHlwZSAvRm9ybQovVHlwZSAvWE9iamVjdAovTGVuZ3RoIDEwOAo+PgpzdHJlYW0KLjggLjg0MyAxIHJnCjAgMCAxMTAgMTggcmUKZgouMSAuMSAuMSBSRwoxIHcKMC41IDAuNSAxMDkgMTcgcmUKcwovVHggQk1DIApxCjIgMiAxMDYgMTQgcmUKVwpuCjAgZwowIEcKUQpFTUMKCmVuZHN0cmVhbQplbmRvYmoKMTEgMCBvYmoKPDwKL0FQIDw8Ci9OIDEyIDAgUgo+PgovQlMgPDwKL1MgL1MKL1cgMQo+PgovREEgKFwwNTdIZWx2IDEyIFRmIFwwNTYxIFwwNTYxIFwwNTYxIHJnKQovRFYgKCkKL0YgNAovRlQgL1R4Ci9GZiA0MDk2Ci9NSyA8PAovQkMgWyAwLjEgMC4xIDAuMSBdCi9CRyBbIDAuOCAwLjg0MyAxIF0KPj4KL01heExlbiAxMDAKL1AgMyAwIFIKL1JlY3QgWyA2MCA1NjAgNTQwIDYzMCBdCi9TdWJ0eXBlIC9XaWRnZXQKL1QgKHdvcmtMb2NhdGlvbikKL1RVIChXb3JrIGxvY2F0aW9uIGFuZCBob3VycykKL1R5cGUgL0Fubm90Ci9WICgpCj4+CmVuZG9iagoxMiAwIG9iago8PAovQkJveCBbIDAgMCA0ODAgNzAgXQovRm9ybVR5cGUgMQovTWF0cml4IFsgMSAwIDAgMSAwIDAgXQovUmVzb3VyY2VzIDw8Ci9Qcm9jU2V0IFsgL1BERiAvVGV4dCBdCi9Gb250IDw8Ci9IZWx2IDYgMCBSCj4+Cj4+Ci9TdWJ0eXBlIC9Gb3JtCi9UeXBlIC9YT2JqZWN0Ci9MZW5ndGggMTA4Cj4+CnN0cmVhbQouOCAuODQzIDEgcmcKMCAwIDQ4MCA3MCByZQpmCi4xIC4xIC4xIFJHCjEgdwowLjUgMC41IDQ3OSA2OSByZQpzCi9UeCBCTUMgCnEKMiAyIDQ3NiA2NiByZQpXCm4KMCBnCjAgRwpRCkVNQwoKZW5kc3RyZWFtCmVuZG9iagoxNCAwIG9iago8PAovQVAgPDwKL0QgPDwKL09mZiAxNSAwIFIKL1llcyAxNiAwIFIKPj4KL04gPDwKL09mZiAxNyAwIFIKL1llcyAxOCAwIFIKPj4KL1IgPDwKL09mZiAxOSAwIFIKL1llcyAyMCAwIFIKPj4KPj4KL0FTIC9PZmYKL0JTIDw8Ci9TIC9TCi9XIDEKPj4KL0YgNAovRlQgL0J0bgovRmYgMgovSCAvTgovTUsgPDwKL0JDIFsgMC4xIDAuMSAwLjEgXQovQkcgWyAwLjggMC44NDMgMSBdCi9DQSAoNCkKPj4KL1AgMyAwIFIKL1JlY3QgWyAyMDAgNTI2IDIxNCA1NDAgXQovU3VidHlwZSAvV2lkZ2V0Ci9UIChhZ3JlZSkKL1R5cGUgL0Fubm90Ci9WIC9PZmYKPj4KZW5kb2JqCjE1IDAgb2JqCjw8Ci9CQm94IFsgMCAwIDE0IDE0IF0KL0Zvcm1UeXBlIDEKL01hdHJpeCBbIDEgMCAwIDEgMCAwIF0KL1Jlc291cmNlcyA8PAovUHJvY1NldCBbIC9QREYgXQo+PgovU3VidHlwZSAvRm9ybQovVHlwZSAvWE9iamVjdAovTGVuZ3RoIDgwCj4+CnN0cmVhbQpxCjEgZyAxIEcgLjcyIC43NTg3IC45IHJnIDAgMCAxNCAxNCByZSBmCi4wOSAuMDkgLjA5IFJHIDEgdyAwLjUgMC41IDEzIDEzIHJlIHMKUQplbmRzdHJlYW0KZW5kb2JqCjE2IDAgb2JqCjw8Ci9CQm94IFsgMCAwIDE0IDE0IF0KL0Zvcm1UeXBlIDEKL01hdHJpeCBbIDEgMCAwIDEgMCAwIF0KL1Jlc291cmNlcyA8PAovUHJvY1NldCBbIC9QREYgXQo+PgovU3VidHlwZSAvRm9ybQovVHlwZSAvWE9iamVjdAovTGVuZ3RoIDkwMQo+PgpzdHJlYW0KcQoxIGcgMSBHIC43MiAuNzU4NyAuOSByZyAwIDAgMTQgMTQgcmUgZgouMDkgLjA5IC4wOSBSRyAxIHcgMC41IDAuNSAxMyAxMyByZSBzClEKcSAuMDkgLjA5IC4wOSByZyAuMDkgLjA5IC4wOSBSRwo4LjI3MTAzMSA5Ljk5MzMxNSBtIDkuNDg5NDE1IDExLjQ4MjQ1IGwgMTAuMDMwOTIgMTIuMDg0MTIgMTEuMjQ5MyAxMi4zODQ5NiAxMi4wNjE1NiAxMi4zODQ5NiBjIDEyLjE2Njg1IDEyLjE0NDI5IGwgMTAuNzY3OTcgMTAuNDg5NjkgbCA3LjYzOTI3NiA2LjM1MzIwMyBsIDUuNDczMjU5IDIuOTk4ODg2IGwgNC45NDY3OTcgMi4wOTYzNzkgbCA0Ljg3MTU4OCAxLjk0NTk2MSA0Ljc4MTMzNyAxLjc2NTQ2IDQuNjMwOTE5IDEuNjc1MjA5IGMgNC40MzUzNzYgMS41ODQ5NTggMy45ODQxMjMgMS41ODQ5NTggMy43NzM1MzggMS41ODQ5NTggYyAzLjI5MjIwMSAxLjU4NDk1OCAzLjE4NjkwOCAxLjU4NDk1OCAzLjA4MTYxNiAxLjY2MDE2NyBjIDIuOTMxMTk4IDEuNzY1NDYgMi44NTU5ODkgMS45NzYwNDUgMi43NTA2OTYgMi4xODY2MyBjIDIuNDE5Nzc3IDIuODc4NTUyIDEuODMzMTQ4IDQuMzgyNzMgMS44MzMxNDggNS4xMzQ4MTkgYyAxLjgzMzE0OCA1LjM5MDUyOSAxLjk4MzU2NSA1LjUxMDg2NCAyLjE3OTEwOSA1LjY0NjI0IGMgMi40OTQ5ODYgNS44NzE4NjYgMi45NDYyNCA2LjEyNzU3NyAzLjMzNzMyNiA2LjEyNzU3NyBjIDMuNjM4MTYyIDYuMTI3NTc3IDMuNjY4MjQ1IDUuODcxODY2IDMuNzU4NDk2IDUuNjMxMTk4IGMgNC4wNTkzMzEgNC45MjQyMzQgbCA0LjEwNDQ1NyA0LjgwMzkgNC4yMzk4MzMgNC4zODI3MyA0LjQwNTI5MiA0LjM4MjczIGMgNC41NTU3MSA0LjM4MjczIDQuNzM2MjEyIDQuNzI4NjkxIDQuNzk2Mzc5IDQuODMzOTgzIGMgOC4yNzEwMzEgOS45OTMzMTUgbCBoIGYKUQplbmRzdHJlYW0KZW5kb2JqCjE3IDAgb2JqCjw8Ci9CQm94IFsgMCAwIDE0IDE0IF0KL0Zvcm1UeXBlIDEKL01hdHJpeCBbIDEgMCAwIDEgMCAwIF0KL1Jlc291cmNlcyA8PAovUHJvY1NldCBbIC9QREYgXQo+PgovU3VidHlwZSAvRm9ybQovVHlwZSAvWE9iamVjdAovTGVuZ3RoIDc0Cj4+CnN0cmVhbQpxCjEgZyAxIEcgLjggLjg0MyAxIHJnIDAgMCAxNCAxNCByZSBmCi4xIC4xIC4xIFJHIDEgdyAwLjUgMC41IDEzIDEzIHJlIHMKUQplbmRzdHJlYW0KZW5kb2JqCjE4IDAgb2JqCjw8Ci9CQm94IFsgMCAwIDE0IDE0IF0KL0Zvcm1UeXBlIDEKL01hdHJpeCBbIDEgMCAwIDEgMCAwIF0KL1Jlc291cmNlcyA8PAovUHJvY1NldCBbIC9QREYgXQo+PgovU3VidHlwZSAvRm9ybQovVHlwZSAvWE9iamVjdAovTGVuZ3RoIDg4OQo+PgpzdHJlYW0KcQoxIGcgMSBHIC44IC44NDMgMSByZyAwIDAgMTQgMTQgcmUgZgouMSAuMSAuMSBSRyAxIHcgMC41IDAuNSAxMyAxMyByZSBzClEKcSAuMSAuMSAuMSByZyAuMSAuMSAuMSBSRwo4LjI3MTAzMSA5Ljk5MzMxNSBtIDkuNDg5NDE1IDExLjQ4MjQ1IGwgMTAuMDMwOTIgMTIuMDg0MTIgMTEuMjQ5MyAxMi4zODQ5NiAxMi4wNjE1NiAxMi4zODQ5NiBjIDEyLjE2Njg1IDEyLjE0NDI5IGwgMTAuNzY3OTcgMTAuNDg5NjkgbCA3LjYzOTI3NiA2LjM1MzIwMyBsIDUuNDczMjU5IDIuOTk4ODg2IGwgNC45NDY3OTcgMi4wOTYzNzkgbCA0Ljg3MTU4OCAxLjk0NTk2MSA0Ljc4MTMzNyAxLjc2NTQ2IDQuNjMwOTE5IDEuNjc1MjA5IGMgNC40MzUzNzYgMS41ODQ5NTggMy45ODQxMjMgMS41ODQ5NTggMy43NzM1MzggMS41ODQ5NTggYyAzLjI5MjIwMSAxLjU4NDk1OCAzLjE4NjkwOCAxLjU4NDk1OCAzLjA4MTYxNiAxLjY2MDE2NyBjIDIuOTMxMTk4IDEuNzY1NDYgMi44NTU5ODkgMS45NzYwNDUgMi43NTA2OTYgMi4xODY2MyBjIDIuNDE5Nzc3IDIuODc4NTUyIDEuODMzMTQ4IDQuMzgyNzMgMS44MzMxNDggNS4xMzQ4MTkgYyAxLjgzMzE0OCA1LjM5MDUyOSAxLjk4MzU2NSA1LjUxMDg2NCAyLjE3OTEwOSA1LjY0NjI0IGMgMi40OTQ5ODYgNS44NzE4NjYgMi45NDYyNCA2LjEyNzU3NyAzLjMzNzMyNiA2LjEyNzU3NyBjIDMuNjM4MTYyIDYuMTI3NTc3IDMuNjY4MjQ1IDUuODcxODY2IDMuNzU4NDk2IDUuNjMxMTk4IGMgNC4wNTkzMzEgNC45MjQyMzQgbCA0LjEwNDQ1NyA0LjgwMzkgNC4yMzk4MzMgNC4zODI3MyA0LjQwNTI5MiA0LjM4MjczIGMgNC41NTU3MSA0LjM4MjczIDQuNzM2MjEyIDQuNzI4NjkxIDQuNzk2Mzc5IDQuODMzOTgzIGMgOC4yNzEwMzEgOS45OTMzMTUgbCBoIGYKUQplbmRzdHJlYW0KZW5kb2JqCjE5IDAgb2JqCjw8Ci9CQm94IFsgMCAwIDE0IDE0IF0KL0Zvcm1UeXBlIDEKL01hdHJpeCBbIDEgMCAwIDEgMCAwIF0KL1Jlc291cmNlcyA8PAovUHJvY1NldCBbIC9QREYgXQo+PgovU3VidHlwZSAvRm9ybQovVHlwZSAvWE9iamVjdAovTGVuZ3RoIDc5Cj4+CnN0cmVhbQpxCjEgZyAxIEcgLjgyIC44NTg3IDEgcmcgMCAwIDE0IDE0IHJlIGYKLjE5IC4xOSAuMTkgUkcgMSB3IDAuNSAwLjUgMTMgMTMgcmUgcwpRCmVuZHN0cmVhbQplbmRvYmoKMjAgMCBvYmoKPDwKL0JCb3ggWyAwIDAgMTQgMTQgXQovRm9ybVR5cGUgMQovTWF0cml4IFsgMSAwIDAgMSAwIDAgXQovUmVzb3VyY2VzIDw8Ci9Qcm9jU2V0IFsgL1BERiBdCj4+Ci9TdWJ0eXBlIC9Gb3JtCi9UeXBlIC9YT2JqZWN0Ci9MZW5ndGggOTAwCj4+CnN0cmVhbQpxCjEgZyAxIEcgLjgyIC44NTg3IDEgcmcgMCAwIDE0IDE0IHJlIGYKLjE5IC4xOSAuMTkgUkcgMSB3IDAuNSAwLjUgMTMgMTMgcmUgcwpRCnEgLjE5IC4xOSAuMTkgcmcgLjE5IC4xOSAuMTkgUkcKOC4yNzEwMzEgOS45OTMzMTUgbSA5LjQ4OTQxNSAxMS40ODI0NSBsIDEwLjAzMDkyIDEyLjA4NDEyIDExLjI0OTMgMTIuMzg0OTYgMTIuMDYxNTYgMTIuMzg0OTYgYyAxMi4xNjY4NSAxMi4xNDQyOSBsIDEwLjc2Nzk3IDEwLjQ4OTY5IGwgNy42MzkyNzYgNi4zNTMyMDMgbCA1LjQ3MzI1OSAyLjk5ODg4NiBsIDQuOTQ2Nzk3IDIuMDk2Mzc5IGwgNC44NzE1ODggMS45NDU5NjEgNC43ODEzMzcgMS43NjU0NiA0LjYzMDkxOSAxLjY3NTIwOSBjIDQuNDM1Mzc2IDEuNTg0OTU4IDMuOTg0MTIzIDEuNTg0OTU4IDMuNzczNTM4IDEuNTg0OTU4IGMgMy4yOTIyMDEgMS41ODQ5NTggMy4xODY5MDggMS41ODQ5NTggMy4wODE2MTYgMS42NjAxNjcgYyAyLjkzMTE5OCAxLjc2NTQ2IDIuODU1OTg5IDEuOTc2MDQ1IDIuNzUwNjk2IDIuMTg2NjMgYyAyLjQxOTc3NyAyLjg3ODU1MiAxLjgzMzE0OCA0LjM4MjczIDEuODMzMTQ4IDUuMTM0ODE5IGMgMS44MzMxNDggNS4zOTA1MjkgMS45ODM1NjUgNS41MTA4NjQgMi4xNzkxMDkgNS42NDYyNCBjIDIuNDk0OTg2IDUuODcxODY2IDIuOTQ2MjQgNi4xMjc1NzcgMy4zMzczMjYgNi4xMjc1NzcgYyAzLjYzODE2MiA2LjEyNzU3NyAzLjY2ODI0NSA1Ljg3MTg2NiAzLjc1ODQ5NiA1LjYzMTE5OCBjIDQuMDU5MzMxIDQuOTI0MjM0IGwgNC4xMDQ0NTcgNC44MDM5IDQuMjM5ODMzIDQuMzgyNzMgNC40MDUyOTIgNC4zODI3MyBjIDQuNTU1NzEgNC4zODI3MyA0LjczNjIxMiA0LjcyODY5MSA0Ljc5NjM3OSA0LjgzMzk4MyBjIDguMjcxMDMxIDkuOTkzMzE1IGwgaCBmClEKZW5kc3RyZWFtCmVuZG9iagoyMSAwIG9iago8PAovQVAgPDwKL04gMjIgMCBSCj4+Ci9CUyA8PAovUyAvUwovVyAxCj4+Ci9EQSAoXDA1N0hlbHYgMTIgVGYgXDA1NjEgXDA1NjEgXDA1NjEgcmcpCi9EViAoKQovRiA0Ci9GVCAvVHgKL0ZmIDAKL01LIDw8Ci9CQyBbIDAuMSAwLjEgMC4xIF0KL0JHIFsgMC44IDAuODQzIDEgXQo+PgovTWF4TGVuIDEwMAovUCAzIDAgUgovUmVjdCBbIDEyMCA0OTQgMTcwIDUxNCBdCi9TdWJ0eXBlIC9XaWRnZXQKL1QgKGVtcFwxMzdpbml0aWFscykKL1R5cGUgL0Fubm90Ci9WICgpCj4+CmVuZG9iagoyMiAwIG9iago8PAovQkJveCBbIDAgMCA1MCAyMCBdCi9Gb3JtVHlwZSAxCi9NYXRyaXggWyAxIDAgMCAxIDAgMCBdCi9SZXNvdXJjZXMgPDwKL1Byb2NTZXQgWyAvUERGIC9UZXh0IF0KL0ZvbnQgPDwKL0hlbHYgNiAwIFIKPj4KPj4KL1N1YnR5cGUgL0Zvcm0KL1R5cGUgL1hPYmplY3QKL0xlbmd0aCAxMDUKPj4Kc3RyZWFtCi44IC44NDMgMSByZwowIDAgNTAgMjAgcmUKZgouMSAuMSAuMSBSRwoxIHcKMC41IDAuNSA0OSAxOSByZQpzCi9UeCBCTUMgCnEKMiAyIDQ2IDE2IHJlClcKbgowIGcKMCBHClEKRU1DCgplbmRzdHJlYW0KZW5kb2JqCjI0IDAgb2JqCjw8Ci9GaWx0ZXIgL0ZsYXRlRGVjb2RlCi9MZW5ndGggMTk0Cj4+CnN0cmVhbQp4nH2PzQrCMBCE732KOaqH2tT+iDeFCoInDXgO7WqrTSIxCr69JS1qwcrCHoaZb2cZgmaY27kEVhzTNQMLwY9gkR+Bb5Fxz+khWOz0+UdlHSAJkEYBuMRoR1JbwkGbC5YnQyRJ2TH4GXzyZjU3mGPN/PA3LWhpmbzW+kkEJSQt+pgve5K29r0VxqIQ9p+3K+oa1joXttIKQhUo9d3choPxrA1uUIoHwZAoYEvCVddV/hyOda9sVGUrUfcOwHsBNK5fiwplbmRzdHJlYW0KZW5kb2JqCjI1IDAgb2JqCjw8Ci9GMSAyNiAwIFIKL0YyIDI3IDAgUgo+PgplbmRvYmoKMjYgMCBvYmoKPDwKL0Jhc2VGb250IC9IZWx2ZXRpY2EKL0VuY29kaW5nIC9XaW5BbnNpRW5jb2RpbmcKL05hbWUgL0YxCi9TdWJ0eXBlIC9UeXBlMQovVHlwZSAvRm9udAo+PgplbmRvYmoKMjcgMCBvYmoKPDwKL0Jhc2VGb250IC9IZWx2ZXRpY2EtQm9sZAovRW5jb2RpbmcgL1dpbkFuc2lFbmNvZGluZwovTmFtZSAvRjIKL1N1YnR5cGUgL1R5cGUxCi9UeXBlIC9Gb250Cj4+CmVuZG9iagoyOCAwIG9iago8PAovQ29udGVudHMgMjkgMCBSCi9NZWRpYUJveCBbIDAgMCA2MTIgMTAwOCBdCi9SZXNvdXJjZXMgPDwKL0ZvbnQgMjUgMCBSCi9Qcm9jU2V0IFsgL1BERiAvVGV4dCAvSW1hZ2VCIC9JbWFnZUMgL0ltYWdlSSBdCj4+Ci9Sb3RhdGUgMAovVHJhbnMgPDwKPj4KL1R5cGUgL1BhZ2UKL1BhcmVudCAyIDAgUgo+PgplbmRvYmoKMjkgMCBvYmoKPDwKL0ZpbHRlciAvRmxhdGVEZWNvZGUKL0xlbmd0aCA0MDQKPj4Kc3RyZWFtCnicxdi9TsMwFIbhnas4IzCUHNs5dlYkmNjIDZTU0EDzQ5MK9e5JUSX0Vcx8suzhyJbe6VEUlWJZ+nM2nch9LXePKuqkfhUNqyD1kzzUV+d5eRrb70zPz62Qatl1J9fPuZnboRddSb3NkrtxNxxzlvXbPudJ5kE+ch6lGbpx3R8lfx7ascv9LFNuDvvlXr85XdrncdjPshumSb7aedv2MvRZXg5T2+dltlkfVzdSv0t9+0dLqdDimC3BQYtntngPLYHZ4gK0lMwWLaHFmC2FQUsktqQqQktitqQELRWzJVZoXUGNuYCXKW8ylFeZ9KYS6VWmvSmgvcrEN3nEV5n6Jof6KpPfpMivUv0t0F9lAhwrBFiZAseEAjumwDGhwI4pcIwX375MgaOhwI4pcCxRYMcUOAYU2DEFjh4FdkyBo0OBHVPgqCiwowpcoMCOKbBVKLBnCmwVCuyZAltCgT1TYIsXvx+YApuhwJ4psJUosGcKbAEF9kyBzaPAnimwORTYMwU2RYE9VeACBQ7/K7BcfQNSEEKfCmVuZHN0cmVhbQplbmRvYmoKMzAgMCBvYmoKPDwKL0NvbnRlbnRzIDMxIDAgUgovTWVkaWFCb3ggWyAwIDAgNjEyIDc5MiBdCi9SZXNvdXJjZXMgPDwKL0ZvbnQgMjUgMCBSCi9Qcm9jU2V0IFsgL1BERiAvVGV4dCAvSW1hZ2VCIC9JbWFnZUMgL0ltYWdlSSBdCj4+Ci9Sb3RhdGUgOTAKL1RyYW5zIDw8Cj4+Ci9UeXBlIC9QYWdlCi9QYXJlbnQgMiAwIFIKPj4KZW5kb2JqCjMxIDAgb2JqCjw8Ci9GaWx0ZXIgL0ZsYXRlRGVjb2RlCi9MZW5ndGggMTE4Cj4+CnN0cmVhbQp4nEWMsQ6CQBAFe75iSrDAW7xob4KV5ZY0RE7FeILc+v8i0ZiXzEumGMHNk4WnCHtlfRCkQs+ILz16pNbs52Xxm7L6e/kmto6dd2gkr5+vfozhYdz7ZDS5XfvE2F4C8ycbptAxDdZa6JqiQG/o6pMjewN9iST7CmVuZHN0cmVhbQplbmRvYmoKMzIgMCBvYmoKbnVsbAplbmRvYmoKMzMgMCBvYmoKPDwKL1Byb2R1Y2VyIChweXBkZikKPj4KZW5kb2JqCnhyZWYKMCAzNAowMDAwMDAwMDEwIDY1NTM1IGYgCjAwMDAwMDAwMTUgMDAwMDAgbiAKMDAwMDAwMDA4MSAwMDAwMCBuIAowMDAwMDAwMTU0IDAwMDAwIG4gCjAwMDAwMDAzOTAgMDAwMDAgbiAKMDAwMDAwMDY5NyAwMDAwMCBuIAowMDAwMDAxMDA4IDAwMDAwIG4gCjAwMDAwMDExMDYgMDAwMDAgbiAKMDAwMDAwMjQzMiAwMDAwMCBuIAowMDAwMDAyNzEzIDAwMDAwIG4gCjAwMDAwMDAwMTMgMDAwMDEgZiAKMDAwMDAwMzAyNCAwMDAwMCBuIAowMDAwMDAzMzM4IDAwMDAwIG4gCjAwMDAwMDAwMjMgMDAwMDEgZiAKMDAwMDAwMzY1MCAwMDAwMCBuIAowMDAwMDAzOTc5IDAwMDAwIG4gCjAwMDAwMDQyMzEgMDAwMDAgbiAKMDAwMDAwNTMwNSAwMDAwMCBuIAowMDAwMDA1NTUxIDAwMDAwIG4gCjAwMDAwMDY2MTMgMDAwMDAgbiAKMDAwMDAwNjg2NCAwMDAwMCBuIAowMDAwMDA3OTM3IDAwMDAwIG4gCjAwMDAwMDgyMjIgMDAwMDAgbiAKMDAwMDAwMDAwMCAwMDAwMSBmIAowMDAwMDA4NTMwIDAwMDAwIG4gCjAwMDAwMDg3OTcgMDAwMDAgbiAKMDAwMDAwODg0MSAwMDAwMCBuIAowMDAwMDA4OTQ5IDAwMDAwIG4gCjAwMDAwMDkwNjIgMDAwMDAgbiAKMDAwMDAwOTI1NSAwMDAwMCBuIAowMDAwMDA5NzMyIDAwMDAwIG4gCjAwMDAwMDk5MjUgMDAwMDAgbiAKMDAwMDAxMDExNiAwMDAwMCBuIAowMDAwMDEwMTM3IDAwMDAwIG4gCnRyYWlsZXIKPDwKL1NpemUgMzQKL1Jvb3QgMSAwIFIKL0luZm8gMzMgMCBSCj4+CnN0YXJ0eHJlZgoxMDE3NwolJUVPRgo=';
const QA_EXEMPT_AVG_MIN = 4.5;
const QA_EXEMPT_CRIT_MIN = 4;
function qaPeriodValid_(key) {
  const k = String(key || '').trim();
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(k) || /^\d{4}-Q[1-4]$/.test(k);
}
function qaPeriodKeysForYmd_(ymd) {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(String(ymd || ''));
  if (!m) return null;
  const mo = Number(m[2]);
  if (!(mo >= 1 && mo <= 12)) return null;
  return { month: m[1] + '-' + m[2], quarter: m[1] + '-Q' + Math.ceil(mo / 3) };
}
function qaPeriodMatches_(ymd, key) {
  const ks = qaPeriodKeysForYmd_(ymd);
  if (!ks) return false;
  return ks.month === key || ks.quarter === key;
}
function qaPrevPeriod_(key) {
  const k = String(key || '').trim();
  let m = /^(\d{4})-(\d{2})$/.exec(k);
  if (m) {
    let y = Number(m[1]), mo = Number(m[2]) - 1;
    if (mo < 1) { mo = 12; y--; }
    return y + '-' + (mo < 10 ? '0' : '') + mo;
  }
  m = /^(\d{4})-Q([1-4])$/.exec(k);
  if (m) {
    let y = Number(m[1]), q = Number(m[2]) - 1;
    if (q < 1) { q = 4; y--; }
    return y + '-Q' + q;
  }
  return '';
}
function qaPeriodLabel_(key) {
  const k = String(key || '').trim();
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  let m = /^(\d{4})-(\d{2})$/.exec(k);
  if (m) return MON[Number(m[2]) - 1] + ' ' + m[1];
  m = /^(\d{4})-Q([1-4])$/.exec(k);
  if (m) return 'Q' + m[2] + ' ' + m[1];
  return k;
}
function qaPeriodBounds_(key) {
  const k = String(key || '').trim();
  let m = /^(\d{4})-(\d{2})$/.exec(k);
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]);
    const lastDay = new Date(Date.UTC(y, mo, 0)).getUTCDate();
    return { start: k + '-01', end: k + '-' + (lastDay < 10 ? '0' : '') + lastDay };
  }
  m = /^(\d{4})-Q([1-4])$/.exec(k);
  if (m) {
    const y = Number(m[1]), q = Number(m[2]);
    const mo1 = (q - 1) * 3 + 1, mo3 = mo1 + 2;
    const lastDay = new Date(Date.UTC(y, mo3, 0)).getUTCDate();
    const pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return { start: y + '-' + pad(mo1) + '-01', end: y + '-' + pad(mo3) + '-' + pad(lastDay) };
  }
  return null;
}
function qaPeriodOptions_(todayYmd) {
  const ks = qaPeriodKeysForYmd_(todayYmd) || { month: '', quarter: '' };
  const out = [];
  if (ks.month) out.push({ key: ks.month, label: qaPeriodLabel_(ks.month) });
  if (ks.quarter) {
    out.push({ key: ks.quarter, label: qaPeriodLabel_(ks.quarter) });
    const prev = qaPrevPeriod_(ks.quarter);
    if (prev) out.push({ key: prev, label: qaPeriodLabel_(prev) });
  }
  return out;
}
function qaCardStats_(card) {
  let sum = 0, n = 0, min = Infinity;
  Object.keys((card && card.ratings) || {}).forEach(function (k) {
    const v = Number(card.ratings[k]);
    if (v >= 1 && v <= 5) { sum += v; n++; if (v < min) min = v; }
  });
  return n ? { avg: sum / n, min: min, n: n } : null;
}
function qaExemptEligible_(row) {
  if (!row) return false;
  const target = Number(row.target) || 0;
  if (!(target > 0)) return false;   // an exempt (target 0) or targetless row is never re-eligible
  if (!(row.sampled >= target && row.prevSampled >= target)) return false;
  if (!(row.avg != null && row.prevAvg != null)) return false;
  if (!(row.avg >= QA_EXEMPT_AVG_MIN && row.prevAvg >= QA_EXEMPT_AVG_MIN)) return false;
  if (!(row.minCriterion != null && row.prevMinCriterion != null)) return false;
  return row.minCriterion >= QA_EXEMPT_CRIT_MIN && row.prevMinCriterion >= QA_EXEMPT_CRIT_MIN;
}
function qaNextPeriod_(key) {
  const k = String(key || '').trim();
  let m = /^(\d{4})-(\d{2})$/.exec(k);
  if (m) {
    let y = Number(m[1]), mo = Number(m[2]) + 1;
    if (mo > 12) { mo = 1; y++; }
    return y + '-' + (mo < 10 ? '0' : '') + mo;
  }
  m = /^(\d{4})-Q([1-4])$/.exec(k);
  if (m) {
    let y = Number(m[1]), q = Number(m[2]) + 1;
    if (q > 4) { q = 1; y++; }
    return y + '-Q' + q;
  }
  return '';
}
function qaExemptKeyFor_(exemptions, nameKey, period) {
  const ex = exemptions || {};
  if (ex[nameKey + '|' + period]) return String(period);
  const ks = /^\d{4}-\d{2}$/.test(String(period || '')) ? qaPeriodKeysForYmd_(period + '-01') : null;
  return (ks && ex[nameKey + '|' + ks.quarter]) ? ks.quarter : '';
}
function qaExemptFor_(exemptions, nameKey, period) {
  return !!qaExemptKeyFor_(exemptions, nameKey, period);
}
function qaCoverageRows_(recs, latestCards, rosterNames, period, target, exemptions, prevPeriod) {
  const cardsByFile = {};
  (latestCards || []).forEach(function (c) {
    const f = String((c && c.fileId) || '');
    if (f) (cardsByFile[f] = cardsByFile[f] || []).push(c);
  });
  const byName = {};
  (rosterNames || []).forEach(function (nm) {
    const n = String(nm || '').trim();
    if (!n) return;
    byName[n.toLowerCase()] = { name: n, cur: { sampled: 0, sum: 0, cards: 0, min: Infinity }, prev: { sampled: 0, sum: 0, cards: 0, min: Infinity }, lastReviewedMs: 0 };
  });
  (recs || []).forEach(function (r) {
    if (!r || r.status !== 'done') return;
    const row = byName[String(r.agent || '').trim().toLowerCase()];
    if (!row) return;
    if (Number(r.statusMs) > row.lastReviewedMs) row.lastReviewedMs = Number(r.statusMs);
    const bucket = qaPeriodMatches_(r.createdYmd, period) ? row.cur
      : (prevPeriod && qaPeriodMatches_(r.createdYmd, prevPeriod)) ? row.prev : null;
    if (!bucket) return;
    bucket.sampled++;
    (cardsByFile[r.fileId] || []).forEach(function (c) {
      const st = qaCardStats_(c);
      if (!st) return;
      bucket.sum += st.avg; bucket.cards++;
      if (st.min < bucket.min) bucket.min = st.min;
    });
  });
  const fin = function (b) {
    return { avg: b.cards ? Math.round((b.sum / b.cards) * 100) / 100 : null,
             min: b.cards ? b.min : null };
  };
  return Object.keys(byName).sort().map(function (k) {
    const row = byName[k];
    const cur = fin(row.cur), prev = fin(row.prev);
    // QA2-1 (cycle 23): an exemption EARNED in this period applies to the
    // NEXT one — granting it for the period that earned it saved no review —
    // and a quarter's exemption covers its months (qaExemptFor_).
    // Seams F1 (cycle 24): each flag ships the KEY that set it, which is
    // what a revoke must clear (a quarter's grant read in a month view).
    const exemptKey = qaExemptKeyFor_(exemptions, k, period);
    const exempt = !!exemptKey;
    const next = qaNextPeriod_(period);
    const exemptNextKey = next ? qaExemptKeyFor_(exemptions, k, next) : '';
    const exemptNext = !!exemptNextKey;
    const out = {
      name: row.name, sampled: row.cur.sampled, target: exempt ? 0 : (Number(target) || 0),
      cardCount: row.cur.cards, avg: cur.avg, minCriterion: cur.min,
      prevSampled: row.prev.sampled, prevCardCount: row.prev.cards, prevAvg: prev.avg, prevMinCriterion: prev.min,
      lastReviewedMs: row.lastReviewedMs, exempt: exempt, exemptUntil: exempt ? period : '',
      exemptNext: exemptNext, exemptKey: exemptKey, exemptNextKey: exemptNextKey,
    };
    out.eligible = !exempt && !exemptNext && qaExemptEligible_(out);
    return out;
  });
}
function qaLatestScorecards_(cards) {
  const latest = {};
  for (let i = 0; i < (cards || []).length; i++) {
    const c = cards[i] || {};
    const k = String(c.fileId || '') + '|' + String(c.empId || '');
    if (!latest[k] || Number(c.createdMs || 0) >= Number(latest[k].createdMs || 0)) latest[k] = c;
  }
  return Object.keys(latest).map(function (k) { return latest[k]; });
}
// Operator testing note 4 (2026-09-10) — the least-loaded auto-assign pick;
// the autoAssignSpanishThreads fixture below runs it over the pending fixture
// so the Spanish scenario's Auto-assign button acts exactly as the server does.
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
// Cycle 28 F29: the REP view of Team Metrics, verbatim — `?role=rep` serves the
// fixture through it, so the rep's page is photographed in the shape the
// server builds (the floor included), never a hand-made one. The floor is the
// server's own number, pinned equal by the F29 pin.
var TEAM_REP_COHORT_MIN = 3;
function teamCohortOk_(n) {
  if (n == null || n === '' || !isFinite(Number(n))) return false;
  var k = Number(n);
  return k === 0 || k >= TEAM_REP_COHORT_MIN;
}
function teamTotalsForRep_(tt) {
  if (!tt) return tt;
  var calls = teamCohortOk_(tt.callReps);
  var transfers = teamCohortOk_(tt.transferReps);
  var notes = teamCohortOk_(tt.noteReps);
  var out = {
    hasCallData: tt.hasCallData, callDataPending: tt.callDataPending, hasTransferData: tt.hasTransferData,
    cohortMin: TEAM_REP_COHORT_MIN,
    withheld: { calls: !calls, transfers: !transfers, notes: !notes },
    adjusted: null,
  };
  if (calls) {
    out.rung = tt.rung; out.answered = tt.answered; out.missed = tt.missed; out.pctAnswered = tt.pctAnswered;
    out.attFormatted = tt.attFormatted; out.tttFormatted = tt.tttFormatted;
    out.activeReps = tt.activeReps; out.recentReps = tt.recentReps;
    var a = tt.adjusted;
    if (a && a.attExIntakeSec != null && teamCohortOk_(tt.intakeReps)) {
      out.adjusted = { outbound: null, intakeTimed: a.intakeTimed, intakeAvgSec: a.intakeAvgSec, attSec: a.attSec, attFormatted: a.attFormatted,
        attExIntakeSec: a.attExIntakeSec, attExIntakeFormatted: a.attExIntakeFormatted };
    }
  }
  if (transfers) { out.transferred = tt.transferred; out.transferPct = tt.transferPct; }
  if (notes) {
    out.noteCount = tt.noteCount; out.noteCountPartial = tt.noteCountPartial;
    // Coverage is notes over answered: beside the note count it gives the
    // answered figure back, so it needs the call floor too.
    out.noteCoverage = calls ? tt.noteCoverage : null;
  }
  return out;
}
function teamTrendForRep_(trend) {
  if (!trend) return trend;
  return trend.map(function (p) {
    p = p || {};
    if (teamCohortOk_(p.reps)) return { date: p.date, pctAnswered: p.pctAnswered, rung: p.rung, answered: p.answered, missed: p.missed };
    return { date: p.date, pctAnswered: null, rung: null, answered: null, missed: null, withheld: true };
  });
}
function teamMetricsRepView_(full) {
  var tm = full.transferMeta;
  return {
    repView: true,
    from: full.from, to: full.to, date: full.date,
    teamTotals: teamTotalsForRep_(full.teamTotals),
    trend: teamTrendForRep_(full.trend),
    queueSplit: full.queueSplit ? { column: !!full.queueSplit.column, days: full.queueSplit.days, splitDays: full.queueSplit.splitDays, from: full.queueSplit.from } : null,
    // FO-28-41: `unread` (never the error's text) when the transfer report could
    // not be READ. A deployment without the tab has nothing to say.
    transferMeta: tm ? Object.assign({ available: !!tm.available }, tm.error && !tm.missing ? { unread: true } : null) : tm,
    rangeTooLarge: !!full.rangeTooLarge,   // FO-26-74: about the range, not about anyone
    // 26post (F36): no `outboundMeta` — a rep is sent nothing about the team's
    // outbound calls, so the tab's state has nothing to explain either.
    alertThreshold: full.alertThreshold,
    alertBand: full.alertBand,             // H2: the amber band rides with the target
    standardSource: full.standardSource,
  };
}
// ── end verbatim copies ─────────────────────────────────────────────────────

/** F84 (Cycle 28): the four days of a month that carry an inferred Clock In —
 *  the 7th, 14th, 21st and 28th, each moved forward to a weekday (or back, when
 *  forward leaves the month) and never onto the 10th or 12th, which carry the
 *  adjusted and PTO days. Returns { 'YYYY-MM-DD': true, list: [four dates] }. */
function infWeekdays_(ym) {
  var y = Number(ym.substring(0, 4)), m = Number(ym.substring(5, 7)) - 1;
  var out = { list: [] };
  [7, 14, 21, 28].forEach(function (d0) {
    var ok = function (d) { var t = new Date(Date.UTC(y, m, d)); var w = t.getUTCDay(); return t.getUTCMonth() === m && w !== 0 && w !== 6 && d !== 10 && d !== 12; };
    var d = d0;
    while (!ok(d) && d < d0 + 4) d++;
    if (!ok(d)) { d = d0; while (!ok(d)) d--; }
    var iso = ym + '-' + (d < 10 ? '0' : '') + d;
    out[iso] = true; out.list.push(iso);
  });
  return out;
}

// google.script.run mock + fixtures for the visual audit. Unknown endpoints
// resolve through the failure handler and are logged to window.__MISSING__.
(function () {
  var todayIso = new Date().toISOString().slice(0, 10);
  /** HB2.1 — the handbook app's people view, as hbGetMe answers it. */
function HB_PEOPLE_VIEW() {
  var RESP = 'Chapter 03 \u2014 Respiratory & Resupply', POWER = 'Chapter 05 \u2014 Power Mobility';
  var p = function (email, name, dept, mgr, mgrName, standing, isMgr) {
    return { email: email, name: name, department: dept, manager: mgr, managerName: mgrName, isManager: !!isMgr, standing: standing, requestedMs: 0, confirmedMs: 0 };
  };
  var me = p('dana.reyes@example.com', 'Dana Reyes', RESP, 'sam.ortiz@example.com', 'Sam Ortiz', 'confirmed', true);
  var team = [p('alex.kim@example.com', 'Alex Kim', RESP, me.email, 'Dana Reyes', 'pending'),
    p('jordan.lee@example.com', 'Jordan Lee', RESP, me.email, 'Dana Reyes', 'confirmed'),
    p('casey.nguyen@example.com', 'Casey Nguyen', POWER, me.email, 'Dana Reyes', 'confirmed')];
  var boss = p('sam.ortiz@example.com', 'Sam Ortiz', POWER, '', '', 'none', true);
  return { email: me.email, name: me.name, setUp: true, isAdmin: true, isManager: true, me: me,
    managers: [{ email: boss.email, name: boss.name }], team: team,
    everyone: [me, boss].concat(team, [p('riley.brooks@example.com', 'Riley Brooks', POWER, 'pat.gone@example.com', 'Pat Gone', 'gone')]) };
}
/** X3 — qaAudioEndsFor_'s shape: the last day a dropped-in recording's audio is kept. */
function audioEnds(left, days, from) { return { day: daysAgo(-left), daysLeft: left, days: days, from: from }; }
function daysAgo(n) { var d = new Date(); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); }
// Cycle 26 F2: a job's last-run record in the SHAPE the server ships
// (automationRunRecord_) — `timestampMgr` is a display string ("Nov 1, 6:02 PM"),
// never an ISO stamp, and `ym` is the run's month. The fixtures used to type an
// ISO string here, a format production never emits.
function runRecAgo(msAgo, notes) {
  var d = new Date(Date.now() - msAgo), h = d.getHours();
  var M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return { timestampMgr: M[d.getMonth()] + ' ' + d.getDate() + ', ' + (h % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'),
           ms: d.getTime(), ym: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'), notes: notes };
}
  function ts(dIso, hms) { return dIso + 'T' + hms; }
  function prefixDate(iso) { return String(iso || '').slice(0, 10); }

  function note(i, over) {
    return Object.assign({
      noteId: 'note-' + i, timestamp: ts(todayIso, String(9 + i).padStart(2, '0') + ':1' + i + ':00'),
      dateLocal: todayIso, callback: '(555) 123-456' + i, caller: ['Maria Lopez', 'John Carter', 'Priya Shah'][i % 3],
      relationship: ['Patient', 'Caregiver', 'Provider office'][i % 3],
      patientAndTrx: 'TRX-10' + i + ' · P. Sample', issue: 'Asking about resupply timing for CPAP masks and when the next shipment goes out.',
      transferredTo: i === 1 ? 'Billing' : '', resolution: 'Confirmed the order ships Friday; updated the callback number on file.',
      flagType: i === 0 ? 'action' : (i === 1 ? 'training' : ''), resolved: false,
      emailedAt: i === 2 ? ts(todayIso, '10:44:12') : '', emailDepartments: i === 2 ? 'Shipping' : '',
      subformData: Object.assign({ flags: i === 0 ? ['action'] : [], tags: i === 0 ? ['resupply'] : [], trainingQuestion: i === 1 ? 'Should we escalate mask-fit questions to clinical?' : '' },
        // FORM-3 (cycle 23): the emailed note carries two submitted forms — the server's list + its latest.
        i === 2 ? { formSubmissions: [{ token: 'tok-fx-1', formType: 'cmn' }, { token: 'tok-fx-2', formType: 'aob' }], formSubmission: { token: 'tok-fx-2', formType: 'aob' } } : {}),
    }, over || {});
  }

  // M1 (operator 2026-11-11): metricsAdjusted_'s rule, for the fixtures below
  // (keys mirror its return — INV-185): handled = answered + connected
  // outbound, talk incl. outbound, ATT without the timed intake calls.
  var mFmt = function (sec) { return Math.floor(sec / 3600) + ':' + String(Math.floor(sec % 3600 / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); };
  var adjOf = function (cdr, ob, it) {
    if (!(ob && ob.placed > 0) && !(it && it.timed > 0)) return null;
    var ans = cdr.totalAnswered, ttt = cdr.tttSeconds;
    var o = { handled: ans + (ob ? ob.connected : 0), talkSec: ttt + (ob ? ob.talkSec : 0),
      outbound: ob ? Object.assign({}, ob, { talkFormatted: mFmt(ob.talkSec) }) : null,
      intakeTimed: it ? it.timed : 0, intakeAvgSec: it && it.timed ? Math.round(it.seconds / it.timed) : null, attExIntakeSec: null };
    o.talkFormatted = mFmt(o.talkSec);
    o.attSec = ans > 0 ? Math.round(ttt / ans) : null;   // F34: the average the adjusted one is taken from, on the same sum
    o.attFormatted = o.attSec == null ? null : mFmt(o.attSec);
    if (it && it.timed > 0 && ans > it.timed && ttt > it.seconds && it.seconds * ans > ttt * it.timed) o.attExIntakeSec = Math.round((ttt - it.seconds) / (ans - it.timed));
    o.attExIntakeFormatted = o.attExIntakeSec == null ? null : mFmt(o.attExIntakeSec);
    return o;
  };
  var myOb = { placed: 6, connected: 4, talkSec: 1325 }, myIt = { timed: 3, seconds: 3240 };   // M1 — My Stats' own day
  // F35: the outbound export never holds a day after `outboundThrough` — a
  // fixture that placed six calls on such a day drew a state the server
  // cannot produce (INV-185), so the day asked for decides.
  var myObOn = function (date) { return String(date || todayIso) > daysAgo(1) ? { placed: 0, connected: 0, talkSec: 0 } : myOb; };
  var kpis = { totalRung: 46, totalAnswered: 41, totalMissed: 5, pctAnswered: 89, tttFormatted: '3:12:01', attFormatted: '0:04:41', tttSeconds: 11521, attSeconds: 281,
    // 26post S3: Avery is bilingual — the day's Queue Split carries Spanish legs (inside the totals above)
    spanish: { rung: 12, answered: 11, missed: 1, talkSec: 3300, attSec: 300, pctAnswered: 92 }, split: { days: 1, splitDays: 1, from: null } };   // F34: 41 calls × 281 s — the day's talk and its average agree, as the sheet's do
  // The server's trends walk WORKDAYS only (metricsWorkdayIsos_, 2026-09-04) —
  // the fixture mirrors that (INV-185): weekend dates are skipped, not gaps.
  function isWeekendIso(iso) { var dow = new Date(iso + 'T12:00:00Z').getUTCDay(); return dow === 0 || dow === 6; }
  function trend30(own) {
    var out = [];
    for (var i = 29; i >= 0; i--) { if (isWeekendIso(daysAgo(i))) continue; out.push({ date: daysAgo(i), pctAnswered: 80 + (i * 7) % 15, answered: 30 + (i * 3) % 12, missed: (i * 2) % 5, own: 80 + (i * 7) % 15, team: 84 + (i * 5) % 9, cohort: 6 }); }
    // M9 (cycle 22): the server ships a workday with no CDR row as NULLS (a
    // PTO day), never zeros — the fixture carries one so the sparklines are
    // photographed skipping it rather than diving to 0 (g136).
    var gap = out[out.length - 8];
    if (gap) { gap.pctAnswered = null; gap.answered = null; gap.missed = null; gap.own = null; }
    // Cycle 28 F29: how many reps took calls each day (the Team trend's own
    // field) — four, none on the no-data day, and ONE on a day a single
    // colleague worked, which the rep view withholds.
    out.forEach(function (p) { p.reps = p === gap ? 0 : 4; });
    if (out[out.length - 4]) out[out.length - 4].reps = 1;
    return out;
  }
  function kpiSeries() {
    var mk = function (base) { var s = []; for (var i = 29; i >= 0; i--) { if (isWeekendIso(daysAgo(i))) continue; s.push({ date: daysAgo(i), own: base + (i * 7) % 12, team: base + 2 + (i * 5) % 8, cohort: 6 }); } return s; };
    return { pctAnswered: mk(82), answered: mk(30), missed: mk(2), attSeconds: mk(240), transferPct: mk(9) };
  }

  // Batch M1/M2 — manual sections in the Markdown manual/export_reference.py
  // writes, shared by getReferenceItem and getManualPart so the two cannot
  // differ. Manual fixes E (2026-10-09): every section here is REAL, copied
  // verbatim from a built manual.json by test/visual/manual-fixtures.mjs (run it
  // again after a manual change — the hand-written 0.10 and 10.1 had kept the
  // pre-renumber numbers for a cycle). REAL_META carries the export's version,
  // build date, the router rows the scenarios use, their targets' titles, the
  // search hit and the changelog. 0.10 has the diagram, the icon tables and a
  // table inside a callout; 3.8 and 5.2 the operator-photographed tables and
  // thumbnails; 5.1 the Power diagram; 10.4 the cross-chapter jump's target;
  // 0.2 and 6.2 the router's targets (a row whose targets the reader cannot see
  // is not listed).
  // MANUAL-FIXTURES:BEGIN — generated by test/visual/manual-fixtures.mjs; do not hand-edit
  var REAL_MANUAL = {
 "man-0-2": {
  "id": "man-0-2",
  "title": "0.2 Status update for a DME order",
  "department": "Chapter 00 — CSR Core",
  "sortOrder": 2,
  "bodyMd": "Most inbound calls are status requests. Work this decision tree in order.\n\n## 0.2.1 Before anything else\n\nMatch the caller's patient to a file using **name and date of birth**.\n\nIf you can't find the patient, **search the caller's phone number**. A match on a **lead** means a Sales team member is already working with this caller — usually for a power mobility device, PAP or a manual wheelchair — even though no account exists yet. Get the caller to the Sales team member named in the lead notes, or the relevant Sales queue if they're unavailable — the Sales Q for power mobility, the PAP Q for PAP, the Sales MWC Q for manual wheelchairs. See [4.5 A caller interested in a PMD (Sales)](kb:man-4-5).\n\nIf the phone number finds nothing either, treat it as the first branch below rather than assuming an order exists.\n\n## 0.2.2 Decision tree\n\n```diagram status-tree\nStatus update decision tree\n```\n\n| What you find | What it means | What to do |\n|---|---|---|\n| **No patient in the system** | The referral was likely never received, or arrived too recently for an order to exist | Tell the caller we'll update them once the order is created. If the caller is the provider's office, ask them to resend the referral. |\n| **Order received recently, no updates** | Still in early review | Tell the caller the information is under review, and that we'll request any additional documentation once insurance verification is complete. |\n| **Additional documentation requested** | We're waiting on the provider | Open the [`Transaction`](peek:fig-nav-transaction-tab) tab and click **[Fax History](peek:fig-nav-fax-history-button)**. Compare the most recent documentation request against the most recent documents received. Tell the caller specifically what's outstanding. |\n| **Pending authorization** | Submitted; waiting on the insurance decision | Tell the caller we're awaiting insurance approval before delivery. Authorization questions go to the relevant intake team's authorization members — for Manual Mobility, [Manual Mobility Manager](kb:man-b-1). See [0.12.2 Transfer](kb:man-0-12#0.12.2). |\n| **Order needs to be re-opened** | Requires review before anyone can commit | Do **not** transfer. Email the department queue. The team reviews first and would tell the caller the same thing. |\n\n> **Watch-out** — When checking documentation status, confirm *how* the request was sent. Requests go out by fax, **email**, or through **Parachute/SutureSign** — on any order type — and a provider who says they never received anything may be looking in the wrong place.\n\n> **Note** — Power Mobility orders move through a different sequence and their status language differs. See [5.1.1 The Power process (Power Mobility)](kb:man-5-1#5.1.1) for the Power process overview.\n\n## 0.2.3 What not to say\n\n- Don't estimate a delivery date that isn't in the system\n- Don't promise a callback within a specific window unless you're the one making the call\n- Don't attribute a delay to the provider's office by name to the patient\n"
 },
 "man-0-10": {
  "id": "man-0-10",
  "title": "0.10 Anatomy of a transaction",
  "department": "Chapter 00 — CSR Core",
  "sortOrder": 10,
  "bodyMd": "The handbook refers to these tabs constantly. This is where each thing lives.\n\n```diagram transaction\nTransaction Workflow navigation\n```\n\n> **Watch-out — three that are easy to confuse.** `Eligibility` tells you which **department** has a PMD order. `Pat. Resp.` tells you what the patient owes **before delivery** — billed balances are under *[Edit Patient](peek:fig-nav-edit-patient-button) → Invoices* ([10.19.2 Opening invoices (Billing & Denials)](kb:man-10-19#10.19.2)). Neither gives you the delivery date — that's `Ticket`.\n\n> **Note — three things the handbook refers to constantly are not in the left navigation.**\n>\n> | You want | It's behind |\n> |---|---|\n> | **Notes** | the **[Messages](peek:fig-nav-messages-button)** button, along the bottom of the window, about a third of the way in from the left — it opens the Notes modal |\n> | **Fax History** | a button inside the **[Transaction](peek:fig-nav-transaction-tab)** tab |\n> | **Artifacts** — signed PRF, delivery photos | the **[Patient Artifacts](peek:fig-nav-patient-artifacts-button)** and **Order Artifacts** buttons at the bottom |\n>\n> All three are referenced throughout the handbook. See [0.11 Notes and email conventions](kb:man-0-11), [0.2.2 Decision tree](kb:man-0-2#0.2.2) and [6.6 Delivery documents (Field Operations)](kb:man-6-6).\n\n```gallery Finding Notes, Fax History and Artifacts\n![The Messages button along the bottom of the Transaction Workflow](manimg:fig-nav-messages-button) Notes — the Messages button\n![The Transaction tab in the left menu](manimg:fig-nav-transaction-tab) Fax History — open the Transaction tab…\n![The Fax History button inside the Transaction tab](manimg:fig-nav-fax-history-button) …then Fax History, on the right\n![The Patient Artifacts button along the bottom of the Transaction Workflow](manimg:fig-nav-patient-artifacts-button) Artifacts — the Patient Artifacts button\n```\n\n**Reading the Transactions page icons.** The Transactions page encodes most of what you need before you open anything. The five groups below show each icon and what it means.\n\n> **Watch-out — the columns are read left to right, not as a single status.** A transaction has a\n> **Trx Type**, a **Trx State**, an **Intake State** and a **Ticket State** at the same time, and\n> each says something different. \"Authorized with no truck symbol\" is a validated order that hasn't\n> been delivered — which is what [6.2 Is the order in Field Ops? (Field Operations)](kb:man-6-2) means by an order being in the Field Ops grid.\n\n## 0.10.1 Trx Type\n\n*What kind of transaction it is*\n\n| Icon | Name | What it means |\n|---|---|---|\n| ![New Order icon](manimg:icon-trx-type-new-order) | **New Order** | indicates a primary transaction that serves as the actual “order” for equipment. |\n| ![Unassigned icon](manimg:icon-trx-type-unassigned) | **Unassigned** | indicates information received/uploaded and “Assigned To” or relevant to a specific transaction (AKA an artifact). |\n| ![Service icon](manimg:icon-trx-type-service) | **Service** | indicates a service ticket, most commonly referring to servicing existing equipment, providing oxygen supplies, or an ATP ticket. |\n| ![Repair icon](manimg:icon-trx-type-repair) | **Repair** | indicates a repair ticket (created by our Service team) that likely includes the replacement of parts for equipment. |\n| ![Pick Up icon](manimg:icon-trx-type-pick-up) | **Pick Up** | indicates an order to pick up equipment, either by patient request or deemed necessary by our Denials team. |\n| ![Resupply icon](manimg:icon-trx-type-resupply) | **Resupply** | indicates an order to refill disposable items such as trach care items, catheters, or incontinence briefs. |\n\n## 0.10.2 Trx State\n\n*Where the transaction stands*\n\n| Icon | Name | What it means |\n|---|---|---|\n| ![Authorized icon](manimg:icon-trx-state-authorized) | **Authorized** | indicates the transaction has been validated & authorized by the intake team, and should now be in Field Ops. |\n| ![Unauthorized icon](manimg:icon-trx-state-unauthorized) | **Unauthorized** | indicates the order has not yet been validated i.e the intake process is incomplete. |\n| ![Open icon](manimg:icon-trx-state-open) | **Open** | indicates an order, that is likely very recent as no other status has been assigned. |\n| ![Life Cycle- Green icon](manimg:icon-trx-state-life-cycle-green) | **Life Cycle- Green** | indicates an order where billing is resolved. |\n| ![Junk icon](manimg:icon-trx-state-junk) | **Junk** | indicates a transaction to be ignored for one reason or another (irrelevant, duplicate, etc). |\n| ![Life Cycle- Yellow icon](manimg:icon-trx-state-life-cycle-yellow) | **Life Cycle- Yellow** | indicates an order where billing is pending. |\n| ![Life Cycle- Red icon](manimg:icon-trx-state-life-cycle-red) | **Life Cycle- Red** | indicates an order where billing is unresolved. |\n| ![Closed icon](manimg:icon-trx-state-closed) | **Closed** | indicates an order that was officially closed and is inactive. |\n| ![Follow Up icon](manimg:icon-trx-state-follow-up) | **Follow Up** | indicates that a transaction/artifact is in relation to an existing order. |\n\n## 0.10.3 Intake State\n\n*How far intake has got*\n\n| Icon | Name | What it means |\n|---|---|---|\n| ![Medical Necessity Complete icon](manimg:icon-intake-state-medical-necessity-complete) | **Medical Necessity Complete** | indicates all the information needed to submit to insurance for an order has been confirmed, and is likely either pending authorization or validation. |\n| ![Pending Close icon](manimg:icon-intake-state-pending-close) | **Pending Close** | signals an order that has been flagged to close. |\n| ![Eligibility Verification icon](manimg:icon-intake-state-eligibility-verification) | **Eligibility Verification** | indicates that the patient has not yet been confirmed to be eligible for an order, for reasons due to insurance or medical necessity. |\n| ![Validation Approved icon](manimg:icon-intake-state-validation-approved) | **Validation Approved** | indicates an order has been validated by the intake team. |\n| ![Medical Necessity Incomplete icon](manimg:icon-intake-state-medical-necessity-incomplete) | **Medical Necessity Incomplete** | indicates that information is confirmed to be missing for an order. |\n| ![Medical Necessity Requested icon](manimg:icon-intake-state-medical-necessity-requested) | **Medical Necessity Requested** | indicates a documentation request has been sent for additional information. |\n| ![Data Entry icon](manimg:icon-intake-state-data-entry) | **Data Entry** | default; no additional determinations yet made. |\n\n## 0.10.4 Ticket State\n\n*Delivery and service status*\n\n| Icon | Name | What it means |\n|---|---|---|\n| ![Delivered icon](manimg:icon-ticket-state-delivered) | **Delivered** | indicates an order was completed, either by delivering equipment or completing service. |\n| ![Scheduled icon](manimg:icon-ticket-state-scheduled) | **Scheduled** | indicates that an order has been scheduled for delivery or service. |\n| ![Assigned icon](manimg:icon-ticket-state-assigned) | **Assigned** | indicates the order has been assigned to a specific service provider, usually meaning it is set to be shipped, or needs to be scheduled for delivery. |\n| ![Blank - default icon](manimg:icon-ticket-state-blank-default) | **Blank** | No ticket state yet — the default. |\n\n## 0.10.5 Action Icons\n\n*The buttons on the right of the Transactions page*\n\n| Icon | Name | What it means |\n|---|---|---|\n| ![Work Flow icon](manimg:icon-action-icons-work-flow) | **Work Flow** | The most important and frequently used action; this open a transaction’s workflow and allows us to find or change information on a transaction. |\n| ![Artifact icon](manimg:icon-action-icons-artifact) | **Artifact** | If this transaction was generated by information that was received/uploaded (like a referral, clinical notes, or delivery ticket), we can view those documents with this action. |\n| ![Notes icon](manimg:icon-action-icons-notes) | **Notes** | This action opens a transaction’s notes (or ‘Messages’ as it appears along the bottom of a workflow window, about a third of the way in from the left), and displays all notes linked to that transaction. |\n| ![Transaction State icon](manimg:icon-action-icons-transaction-state) | **Transaction State** | Allows one to change the transaction state. Most employees have limited options based on positional need, and CSR should only need to use this to ‘junk’ a transaction. |\n| ![Follow Up icon](manimg:icon-action-icons-follow-up) | **Follow Up** | used to link an artifact to an existing order, by searching the existing transaction and choosing what kind of document it is. |\n\n> **Note — where these appear.** Trx Type, Trx State, Intake State, Presc. State, Request State and\n> Ticket State are the icon columns on the left of the Transactions grid. Action icons are on the\n> right, under **Actions**. Opening a transaction from there is the **Work Flow** action — see\n> [0.10 Anatomy of a transaction](kb:man-0-10).\n"
 },
 "man-3-8": {
  "id": "man-3-8",
  "title": "3.8 Incontinence and catheter",
  "department": "Chapter 03 — Respiratory & Resupply",
  "sortOrder": 8,
  "bodyMd": "## 3.8.1 Incontinence supplies\n\n> **Policy — Texas Medicaid only.** Incontinence supplies are not a Medicare benefit. They are covered by Texas Medicaid only, and allowances follow TMHP rather than Medicare. See [0.7.1 Coverage exceptions at a glance (CSR Core)](kb:man-0-7#0.7.1).\n\nRoutinely resupplied monthly — one month at a time, with eligibility checked before each shipment. See [3.3.2 A note on allowances](kb:man-3-3#3.3.2).\n\n| Model | HCPCS | Allowance | Sizing |\n|---|---|---|---|\n| ![Wipes](manimg:thumb-rr-image48) Wipes | A4335 | 2 packs / month | 100 wipes per package |\n| ![Disposable Underpads](manimg:thumb-rr-image11) Disposable Underpads | A4554 | 120 / month | 23\"×36\", 30\"×30\", 30\"×36\", 36\"×36\". Also called chux/chucks |\n| ![Briefs / Diapers](manimg:thumb-rr-image7) Briefs / Diapers | T4522 | 240 / month | S (22–36\"), M (32–44\"), L (45–58\"), XL (58–64\"), XXL (63–69\"). XXL is T4524 |\n| ![Pullups / Underwear](manimg:thumb-rr-image56) Pullups / Underwear | T4527 | 240 / month | Same size chart as briefs. XXL is T4544 |\n| ![Disposable Liners / Pads](manimg:thumb-rr-image47) Disposable Liners / Pads | T4535 | 240 / month | Size 5.5\" × 9\"–15\" |\n\nExtended sizes bill under different codes: briefs XXL is T4524, pullups XXL is T4544.\n\n## 3.8.2 Catheter supplies\n\n| Model | HCPCS | Allowance | Sizing |\n|---|---|---|---|\n| ![Insertion Tray (without bag or catheter)](manimg:thumb-rr-image60) Insertion Tray (without bag or catheter) | A4310 | As needed |  |\n| ![Male External Catheter](manimg:thumb-rr-image34) Male External Catheter | A4349 | 35 / month | S, M, L |\n| ![Straight Tip Urine Catheter (coated/uncoated)](manimg:thumb-rr-image45) Straight Tip Urine Catheter (coated/uncoated) | A4351 | 200 / month |  |\n| ![Coude Tip Urinary Catheter](manimg:thumb-rr-image53) Coude Tip Urinary Catheter | A4352 | 200 / month |  |\n| ![Intermittent Urinary Catheter Kit without Balloon](manimg:thumb-rr-image29) Intermittent Urinary Catheter Kit without Balloon | A4353 | 200 / month |  |\n| ![Bedside Drainage Bag 2,000ml](manimg:thumb-rr-image35) Bedside Drainage Bag 2,000ml | A4357 | 2 / month |  |\n| ![Urinary Leg / Abdomen Bag (500ml or 1,000ml)](manimg:thumb-rr-image30) Urinary Leg / Abdomen Bag (500ml or 1,000ml) | A4358 | 2 / month |  |\n\n> **Policy — no new external catheter orders.** We no longer process new orders for external catheters (male or female) or Purewick catheters. Only intermittent catheters are accepted for new orders.\n>\n> A small number of patients were receiving external catheter supplies before this change and may continue as an exception. Check the order history before telling a caller we can't supply them.\n"
 },
 "man-5-1": {
  "id": "man-5-1",
  "title": "5.1 Scope and process",
  "department": "Chapter 05 — Power Mobility",
  "sortOrder": 1,
  "bodyMd": "Power Mobility covers power wheelchairs (PWC) and power operated vehicles (POV, commonly called scooters). Manual wheelchairs are in [2.4 Manual wheelchairs (Manual Mobility & General DME)](kb:man-2-4).\n\nA past PMD patient who wants a **new** PMD — five years after the last one, or sooner with a significant change in condition — starts with Sales, not Power: see [4.5.1 A past PMD patient who wants a new one (Sales)](kb:man-4-5#4.5.1).\n\n## 5.1.1 The Power process\n\n**Sales → Power (PAK → Qualifications → PAR) → Field Ops-Power**\n\n```diagram power-process\nPower Order Process\n```\n\n| Phase | What happens | Sections |\n|---|---|---|\n| Sales and eligibility | Insurance confirmed, evaluation booked. Moves on at **Eligible** | [4.4 Insurance eligibility (Sales)](kb:man-4-4) |\n| 1 · Intake and education — PAK | PPD interview, Medical Assistant Education, appointment. Ends when the F2F and PAK are received | [5.2 PAK (Pre-Appointment Kit)](kb:man-5-2) |\n| 2 · Qualifications | Documents reviewed and requested — with PT and ATP evaluations **alongside, if needed** | [5.3 Qualifications](kb:man-5-3) · [5.4 PT Evaluation](kb:man-5-4) · [5.5 ATP Evaluation](kb:man-5-5) |\n| 3 · Verification & authorization | Order verification **any time before ordering**, then PAR packet prep and submission. Appeals if denied | [5.6 Prior Authorization](kb:man-5-6) · [5.7 Order Verification](kb:man-5-7) |\n| 4 · Delivery (Field Ops Power) | Manufacturer order, 2–3 weeks to the warehouse, scheduling, delivery | [5.8 Delivery and returns](kb:man-5-8) |\n\nAn order enters Power once Sales confirms insurance compatibility and an appointment with a qualified provider is set. It leaves Power once authorization approval is received and it is pushed to Field Ops-Power.\n\n## 5.1.2 Timeline expectations\n\nThe national average turnaround for a PWC is about 90 days, and UMS is typically faster. Actual times vary widely — under 30 days to over a year — depending on provider responsiveness, insurance type, and patient circumstances.\n\n> **Note — using the 90 days.** Quoting the 90-day national turnaround alongside our faster average can help set accurate expectations for a caller who expects the order to be done in a few days. Then give the current stage and what it's waiting on — a patient told \"90 days\" at day 200 has been given a number, not an answer.\n"
 },
 "man-5-2": {
  "id": "man-5-2",
  "title": "5.2 PAK (Pre-Appointment Kit)",
  "department": "Chapter 05 — Power Mobility",
  "sortOrder": 2,
  "bodyMd": "The PAK stage is about understanding the patient's mobility needs, preparing the packet of documents that is sent to the MDO before the upcoming Mobility Evaluation appointment, and making sure the MDO understands what needs to be done.\n\n## 5.2.1 PPD (Patient Provided Data)\n\nThe first stage of the Power process. Once eligibility is confirmed and an appointment set, Sales assigns the order to a PPD team member for a roughly 15-minute PPD Interview covering the patient's mobility issues, PMD options, and the process overall.\n\n```gallery The PPD notes\n![PPD in progress note](manimg:fig-pwr-ppd-in-progress) PPD in progress — waiting on the patient to call back for the interview: the appointment, the provider, the attempt number and what was tried (voicemail, text, email)\n![PPD completed note](manimg:fig-pwr-ppd-completed) PPD completed — the interview done and the PAK documents generated: the appointment and provider, the recommended equipment and the checklist, then the PPD notes\n```\n\nIf the order clears this step, the team member creates the PAK documents and sends them to the MDO for the appointment date. The Medical Assistant Education team then contacts the MDO to confirm the PAK was received, and to discuss those documents with the doctor, Medical Assistant, or Nurse.\n\nAfter the PPD, the PAK team sends the patient a link to an optional consent form and AOR form, used for an appeal if the order is later denied.\n\n> **Watch-out — the Seating Evaluation mistake.** The PAK includes a pre-filled SE watermarked \"Patient Provided Data\" as a reference guideline (based on the patient's PPD responses and insurance guidelines), followed by two blank SE pages for the provider to complete from their own assessment. MDOs frequently return the pre-filled pages instead of completing the blank ones, so it is worth clarifying how that is meant to be completed.\n\n## 5.2.2 Medical Assistant (MA) Education\n\nAfter the PAK documents are sent, the Medical Assistant Education team contacts the MDO's office — the doctor, medical assistant or nurse — about them — see [5.2.1 PPD (Patient Provided Data)](kb:man-5-2#5.2.1).\n\n![MA Education note](manimg:fig-pwr-ma-education)\n\n*MA Education — the days to the appointment (UPDATE: -2 Day), the provider and MA contact, whether the PAK was confirmed with the facility and gone over with the provider, and the attempt*\n\n**When the Medical Assistant Education team is unavailable**\n\n| Situation | Action |\n|---|---|\n| Several days until the appointment | Tell the MDO an associate will call back to go over the paperwork |\n| Appointment is same-day, no Medical Assistant Education available | Advise the MDO directly — see the five points below |\n\nFor a same-day appointment, tell the MDO:\n\n1. Complete the paperwork per the written instructions during the visit\n2. The purpose of the visit must be a **Power Mobility Device Evaluation**\n3. SE pages watermarked \"Patient Provided Data\" are reference only — complete the blank copies\n4. Complete and return the documents, or give us an update as soon as they are able\n5. If the provider decides to refer the patient to a PT/OT for this, that's fine — but we'll then need a **PT/OT Eval Rx** for the insurance. We can help the patient through that process with whichever PT/OT they're referred to or already use, or help them find an eligible local service. See [5.4 PT Evaluation](kb:man-5-4)\n\n## 5.2.3 New appointment\n\nInvolved only when the patient needs to reschedule the Mobility Evaluation. Common reasons:\n\n- The original appointment wasn't specifically for a PMD Evaluation\n- The F2F is over 6 months old\n- The provider says they or the patient don't qualify\n\nAsk whether the patient has made a new appointment. If yes, note the date, time, and provider. If no, explain why it's needed, and advise they schedule the appointment and call us back with the details. Contact one of the PAK Appointment Scheduling sub-team members — [PAK Appointment Scheduling](kb:man-b-1) — if further assistance is needed.\n\n## 5.2.4 Appointment passed\n\nWhen the Mobility Evaluation date has passed but the F2F and PAK documents haven't been returned, this sub-team contacts the MDO and the patient to confirm the appointment took place, and requests the pending paperwork if so.\n\n> **Note** — If the note reads \"Trying to Obtain After Visit Documents,\" confirm the visit was completed specifically for a PMD Evaluation. We are most likely requesting the F2F and the completed PAK documents. Confirm the fax number and re-fax if needed.\n\nOnce the PAK documents and F2F are confirmed received, the order is pushed to Qualifications.\n\n```gallery From the appointment to Qualifications\n![Appointment reminder note](manimg:fig-pwr-appt-reminder) The appointment reminder — the patient called the day before, and confirmed\n![F2F confirmation note](manimg:fig-pwr-me-confirmation) F2F confirmation — the MDO confirms the patient kept the appointment for the PMD ME\n![Pushed to Qualifications note](manimg:fig-pwr-pushed-to-qualifications) T2 Received — the F2F shows power mobility evidence (the pages noted), and the order is pushed to Qualifications\n```\n"
 },
 "man-6-2": {
  "id": "man-6-2",
  "title": "6.2 Is the order in Field Ops?",
  "department": "Chapter 06 — Field Operations",
  "sortOrder": 2,
  "bodyMd": "If a transaction is **validated** (![Authorized](manimg:icon-trx-state-authorized) under `Trx State`) but **not delivered** (no ![Delivered](manimg:icon-ticket-state-delivered) under `Ticket State`), it is likely in the Field Ops grid. Full icon legend at [0.10.1 Trx Type (CSR Core)](kb:man-0-10#0.10.1).\n\nTo confirm:\n\n| Check | Where |\n|---|---|\n| Delivery notes | `Notes` tab — look for delivery-related entries |\n| Delivery ticket artifact | `Artifacts` — has a delivery ticket been uploaded? |\n| Date scheduled | `Ticket` tab, top of page |\n| Route information | `Ticket` tab, bottom — Stop # / Total (helps narrow the expected delivery window) |\n| Tracking numbers | `Ticket` tab — double-check for multiple tracking numbers and shipper info; track each and advise on the ETA accordingly |\n"
 },
 "man-10-4": {
  "id": "man-10-4",
  "title": "10.4 Deductibles and cost-sharing",
  "department": "Chapter 10 — Billing & Denials",
  "sortOrder": 4,
  "bodyMd": "> **Short version.** The deductible resets January 1. Until it is met the patient owes 100% of approved charges — doctor visits count toward it too. Five steps to an estimate.\n\nUntil the patient has paid the full deductible in Medicare-approved charges for the year — from any Part B provider — they owe 100% of approved charges. After that the 80/20 split applies. Rental items apply the deductible month by month.\n\n```diagram cost-share\nDeductible, then the 80/20 split\n```\n\n## 10.4.1 Cost estimate in five steps\n\n1. **Payer type?** Traditional Medicare / Medicare Advantage / Medicaid-MCO only / commercial\n2. **Traditional Medicare — deductible met?** No → patient pays 100% until met. Yes → Medicare 80%, patient 20%\n3. **Secondary?** Medigap (most plans, e.g. Plan G) → covers the 20% — Plan G still owes the Part B deductible. Full Medicaid or QMB → patient owes $0, including the deductible. SLMB/QI or none → patient owes 20%\n4. **Add any upgrade fee** — [10.15 Upgrade fees and the waiver matrix](kb:man-10-15)\n5. **Quote as an estimate** using the language in [10.20.2 What you can and cannot promise](kb:man-10-20#10.20.2)\n\n## 10.4.2 Worked examples (2026 deductible $283)\n\n| Situation | Calculation |\n|---|---|\n| Walker in February, approved $120, no Part B services yet | Patient owes $120, all applied to the deductible. $163 of deductible remains |\n| Same patient starts a wheelchair rental, monthly approved $200 | Month 1: $163 finishes the deductible + 20% of the remaining $37 = $170.40. Later months: $40 |\n| Deductible already met, semi-electric bed at $250/month | 20% of $250 = $50/month. Medicare pays $200 |\n"
 },
 "man-c-5": {
  "id": "man-c-5",
  "title": "Card 5 — Power Mobility",
  "department": "Appendix C — Quick Reference Cards",
  "sortOrder": 6,
  "bodyMd": "```diagram power-process\nPower Order Process\n```\n\n### Process\n- Power **does not** follow the standard order process — Sales → PAK → Qualifications → PAR → Field Ops-Power\n- **90 days is the national average, and we're faster.** Say so to set expectations, then give the current stage and what it's waiting on\n- ATP scheduling noted as a **\"drive-by\"** → still transfer to Field Ops-Power\n\n### Insurance\n- An **MA plan is the primary**, not a secondary. Patients get this wrong constantly\n\n### Equipment\n- **POVs are not eligible for ROHO cushions**\n- **PWCs often cannot be returned** — custom-built, cannot be reissued; create the ticket anyway once the checks are done, and promise neither outcome\n\n### Delivery\n- PMDs are **not delivered to a hospital, rehab or SNF** — a nursing home that is the permanent residence is fine — and the patient must be present\n\n### Route\n- **Scheduling** — delivery, ATP, service visits → **Field Ops-Power Q (ext 344)**. A virtual ATP evaluation → Virtual ATP Scheduling\n- **Reporting a problem** with a PMD → **Service Q**\n\n**Never** — promise a PWC return or a write-off · call an MA plan a secondary · deliver a PMD to a hospital, rehab or SNF\n"
 }
};
  var REAL_META = {
 "version": "v3.0",
 "built": "10/26/2026",
 "router": [
  {
   "g": "Status and timing",
   "q": "Where is my equipment?",
   "a": "0.2, then 6.2 if it's scheduled",
   "t": [
    {
     "id": "man-0-2",
     "anchor": ""
    },
    {
     "id": "man-6-2",
     "anchor": ""
    }
   ]
  },
  {
   "g": "Status and timing",
   "q": "You're waiting on my doctor?",
   "a": "0.2.2 — check Fax History",
   "t": [
    {
     "id": "man-0-2",
     "anchor": "0.2.2"
    }
   ]
  },
  {
   "g": "Money",
   "q": "How much will this cost me?",
   "a": "10.4.1 — the five-step estimate",
   "t": [
    {
     "id": "man-10-4",
     "anchor": "10.4.1"
    }
   ]
  }
 ],
 "titles": {
  "man-0-2": {
   "title": "0.2 Status update for a DME order",
   "department": "Chapter 00 — CSR Core"
  },
  "man-6-2": {
   "title": "6.2 Is the order in Field Ops?",
   "department": "Chapter 06 — Field Operations"
  },
  "man-10-4": {
   "title": "10.4 Deductibles and cost-sharing",
   "department": "Chapter 10 — Billing & Denials"
  }
 },
 "search": {
  "id": "man-0-2",
  "title": "0.2 Status update for a DME order",
  "department": "Chapter 00 — CSR Core",
  "anchor": "0.2.2",
  "heading": "0.2.2 Decision tree",
  "chunkMd": "| What you find | What it means | What to do |\n|---|---|---|\n| **Additional documentation requested** | We're waiting on the provider | Open the [`Transaction`](peek:fig-nav-transaction-tab) tab and click **[Fax History](peek:fig-nav-fax-history-button)**. Compare the most recent documentation request against the most recent documents received. Tell the caller specifically what's outstanding. |"
 },
 "changelog": [
  {
   "date": "2026-10-23",
   "num": "5.2",
   "id": "man-5-2",
   "anchor": "",
   "summary": "Note-template screenshots for the PAK stage: the PPD in progress and completed, MA Education, the appointment reminder, the F2F confirmation, and the order pushed to Qualifications.",
   "retraining": false
  },
  {
   "date": "2026-10-23",
   "num": "0.10",
   "id": "man-0-10",
   "anchor": "",
   "summary": "Where the handbook names a CRM button or tab that has a screenshot — Edit Patient, Process Payment, Messages, the Transaction and Patient tabs, Fax History, Patient Artifacts — hovering, tabbing to or tapping the name shows where it is. An enlarged screenshot keeps its caption, and a slideshow's slide opens as the slideshow.",
   "retraining": false
  },
  {
   "date": "2026-10-22",
   "num": "0.10",
   "id": "man-0-10",
   "anchor": "",
   "summary": "Screenshots of where Notes (Messages), Fax History (Transaction tab) and Artifacts (Patient Artifacts) are, and of the Patient tab (0.3.1).",
   "retraining": false
  },
  {
   "date": "2026-10-19",
   "num": "0.10",
   "id": "man-0-10",
   "anchor": "",
   "summary": "The Messages button (which opens a transaction's notes) is along the bottom of the Transaction Workflow window, about a third of the way in from the left — not the bottom right. 0.10, its icon guide and 0.11.1 now say so.",
   "retraining": false
  },
  {
   "date": "2026-10-08",
   "num": "0.2.1",
   "id": "man-0-2",
   "anchor": "0.2.1",
   "summary": "A caller matching a lead can be after a manual wheelchair too: route them to the Sales MWC Q if the named Sales team member is unavailable.",
   "retraining": false
  },
  {
   "date": "2026-10-08",
   "num": "0.10",
   "id": "man-0-10",
   "anchor": "",
   "summary": "Pat. Resp. holds what the patient owes before delivery; billed balances are under Edit Patient → Invoices (0.10 and Card 0 now match 10.19.1).",
   "retraining": false
  },
  {
   "date": "2026-10-07",
   "num": "5.2.2",
   "id": "man-5-2",
   "anchor": "5.2.2",
   "summary": "MA Education is now written Medical Assistant Education; in the handbook, MA means only Medicare Advantage.",
   "retraining": false
  },
  {
   "date": "2026-10-07",
   "num": "0.11.3",
   "id": "man-0-11",
   "anchor": "0.11.3",
   "summary": "Any email carrying protected information outside the company must be sent with Virtru encryption enabled.",
   "retraining": true
  },
  {
   "date": "2024-10-02",
   "num": "3.8.2",
   "id": "man-3-8",
   "anchor": "3.8.2",
   "summary": "No new orders for external or Purewick catheters; intermittent only. Existing patients may continue as an exception.",
   "retraining": true
  },
  {
   "date": "2024-09-13",
   "num": "5.2.1",
   "id": "man-5-2",
   "anchor": "5.2.1",
   "summary": "After the PPD interview, send the AOR consent form link to the patient.",
   "retraining": true
  }
 ],
 "recent": [
  {
   "date": "2026-10-26",
   "num": "9.1",
   "id": "man-9-1",
   "anchor": "",
   "summary": "Who covers after hours: the on-call duty is assigned to one person, who is given the on-call cell phone. The directory names who holds it now.",
   "retraining": false
  },
  {
   "date": "2026-10-26",
   "num": "4.6",
   "id": "man-4-6",
   "anchor": "",
   "summary": "The Lead Resolutions Update Tutorial is in 4.6 as three screenshots: open the lead from the search, press New Note in Lead View, write the note in the standard template and Submit.",
   "retraining": false
  },
  {
   "date": "2026-10-23",
   "num": "5.3",
   "id": "man-5-3",
   "anchor": "",
   "summary": "Note-template screenshots through the Power process: Qualifications (documents requested, Master Rx pending, a Qualified Lead moving to Power), the ATP visit scheduled, the Prior Authorization notes (final packet, PAR submitted, dual submission, PAR approved), the completed verification, the manufacturer order and the delivery scheduled.",
   "retraining": false
  }
 ]
};
  // MANUAL-FIXTURES:END
  // The drafts the admin Manual dialog publishes (the rest are published).
  var MANUAL_DRAFTS = { 'man-0-10': true, 'man-0-11': true, 'man-10-4': true };
  function manualMeta(id) {
    if (REAL_MANUAL[id]) return { department: REAL_MANUAL[id].department, sortOrder: REAL_MANUAL[id].sortOrder };
    return { department: 'Chapter 00 — CSR Core', sortOrder: 11 };   // the 0.11 feature fixture
  }
  function manualSection(id) {
    if (REAL_MANUAL[id]) return { id: id, title: REAL_MANUAL[id].title, bodyMd: REAL_MANUAL[id].bodyMd };
    if (id === 'man-0-11') {
      // The one hand-written section, kept on purpose: it carries what no real
      // section has together — HCPCS codes, a nested list with a wrapped item, a
      // Critical callout, a Script snippet, a figure, an equipment photo, an
      // image the import has not carried, an anchored and an anchorless link to
      // 0.10, and a link into another chapter. Its title and headings are the
      // real 0.11's, and every link names its real target.
      return { id: 'man-0-11', title: '0.11 Notes and email conventions', bodyMd:
        'Every call gets a note. A useful note answers three questions:\n\n1. **Who called**\n2. **What they wanted**\n3. **What you did or committed to**\n\n' +
        'Name the item by its code when you have it: a CPAP is **E0601**; oxygen rentals include the regulator (E1353) and the conserver (A9900).\n\n' +
        '## 0.11.1 Notating a call\n\nUse the shorthand in [A.2 Note-taking shorthand](kb:man-a#A.2); the order\'s state is in [0.10.2 Trx State](kb:man-0-10#0.10.2).\n\n' +
        '1. Check the **Trx State**\n2. Check the **Ticket State** — the truck symbol means it has shipped, and a delivered\n   order with items missing still reads as delivered\n   - a partial delivery is noted on the ticket\n   - a split shipment carries two tracking numbers\n3. Then write the note\n\n' +
        '> **Critical — emergencies come first.** Advise the caller to **hang up and dial 9-1-1** if the patient is in immediate physical distress.\n\n' +
        '```snippet: Script — caller can\'t be verified\nI want to help, but I\'m not able to go over the order without confirming a few details first.\n```\n\n' +
        '## 0.11.2 Email subject format\n\n> **Watch-out — never paste a patient\'s name into a department email subject.** Use the TRX number.\n\n' +
        '## 0.11.3 What to include in the body\n\n![Standard oxygen regulator on a cylinder](manimg:fig-o2-regulator)\n\n*Standard regulator · E1353 · included in the rental*\n\n' +
        '| Photo | Item |\n|---|---|\n| ![Medline MDR107002E Semi-Electric Hospital Bed](manimg:thumb-mm-image43) | Semi-electric bed |\n| ![Retired chair icon](manimg:icon-retired-chair) | an image this import has not carried yet |\n\n' +
        // Batch M5a — links whose ROW says which part of the target they are
        // about: the fax row previews 0.10's "not in the left navigation"
        // callout, the deductible row 10.4's deductible answer (another
        // chapter: the click leaves the "Back to 0.11" chip).
        '## 0.11.4 Fax numbers\n\n| Caller asks | See |\n|---|---|\n| Where is the fax history? | [0.10 Anatomy of a transaction](kb:man-0-10) |\n| Why do I owe a deductible first? | [10.4 Deductibles and cost-sharing (Billing & Denials)](kb:man-10-4) |\n' };
    }
    return manualSection('man-0-10');
  }

  var FIXTURES = {
    getEmployeeState: {
      id: 'E-1042', name: 'Avery Blake', email: 'avery@umsupply.com',
      today: todayIso,
      punches: [{ type: 'ClockIn', time: '08:04:00', direction: 'IN' }, { type: 'LunchOut', time: '12:30:00', direction: 'OUT' }, { type: 'LunchIn', time: '13:02:00', direction: 'IN' }],
      nextActions: ['ClockOut', 'LunchOut'],
      adjustWindowDays: 30, adjustReasonThresholdDays: 7, selfUndoWindowSeconds: 300,
      payCycle: 'biweekly', payAnchor: daysAgo(12), clockRemindersOff: false,   // 26post R1
      isManager: true, isAdmin: true, canSeeSpanish: true, canSeeQa: true, departments: ['Billing'],
      // 22post E — the layout defaults (getEmployeeState.dashLayouts): none saved,
      // so the base layout renders, as on a fresh deploy.
      dashLayouts: { team: null, own: null, teamBy: '' },
      timezone: 'Asia/Kolkata', timezoneAbbr: 'IST',
      schedule: { startMin: 480, lengthMin: 540, breaks: [{ label: 'B1', startMin: 630, lenMin: 15 }, { label: 'Lunch', startMin: 750, lenMin: 30 }, { label: 'B2', startMin: 900, lenMin: 15 }], breakReminderMin: 5 },
      // F2 (cycle 18) — the reminder ticker's day-off gate. Mirrors the server
      // field (INV-185); false = a normal working day, the scenario's intent.
      offToday: false,
      halfDayOff: null,   // T5 (cycle 22) — a half day is not a day off; the reminder plan changes instead
      kpiBands: { transfer: [25, 29, 32, 35], coverage: [90, 75, 60, 50] },   // 28post Batch 1 — CONFIG.KPI_BANDS
      halfDayMinHours: 4, // T5 rework — CONFIG.PTO_HOURS_PER_DAY / 2
      // Operator 2026-08-31 — today's PENDING punch-adjustment requests. EMPTY
      // is the common case (and what every existing scenario should show); the
      // `?pendingadj=1` hook below seeds one so the Clock chip is shootable
      // without putting a rare state in every clock screenshot.
      pendingAdjustments: [],
      ptoEnabled: true, annualLeaveBalance: 11.5, sickLeaveBalance: 10, annualLeaveMax: 15,
      flags: { showTeammateStatus: true, showTeammateType: true, enablePtoTracking: true },
      instanceLabel: '',
    },
    getWhatsNew: { none: true },
    // Design handoff PR 6 — "Needs you". Shape mirrors getMyPendingTasks'
    // return block (INV-185): {items[], total, cap, overdue, unavailable[],
    // notConfigured[], todayIso, prevWorkday}; item keys mirror the server's
    // push literals (kind/title/detail/dueIso/overdue/action/route). All six
    // kinds + one overdue-in-words row + one PAST-due row are on camera;
    // `unavailable` carries one source so the "couldn't check" line renders
    // too. `notConfigured` is a source whose STORE is unset — F2: it must
    // render nothing at all, so this fixture proves the silence.
    // 26post R19: the manager's Team half of Needs-you — a FUNCTION of the part
    // (the client asks for 'fast' then 'slow'); keys mirror getTeamPendingTasks'
    // item literal (INV-185). The slow part names one source it could not read.
    getTeamPendingTasks: function (part) {
      if (part === 'slow') return { part: 'slow', unavailable: ['teamAction'], items: [
        { kind: 'teamTrainingQ', count: 2, title: '2 training questions with no answer', detail: 'last 30 days · Team Notes → Training', action: 'Open', route: { tool: 'callNotes', tab: 'callNotesManage' }, overdue: false },
        { kind: 'teamInferred', count: 3, title: '3 times from app activity to confirm', detail: 'before the pay period closes · Manage Time → Periodic', action: 'Open', route: { tool: 'manage', tab: 'manage' }, overdue: false }] };
      var esc = new URLSearchParams(location.search).get('esc') === '1' ? [{ kind: 'teamEscalated', count: 4, title: '4 call notes escalated to you', detail: 'At the top of your Call Notes log until resolved', action: 'Open', route: { tool: 'callNotes', tab: 'callNotes' }, overdue: false }] : [];
      return { part: 'fast', unavailable: [], items: esc.concat([
        { kind: 'teamTimeOff', count: 1, title: '1 time-off request to decide', detail: 'Manage Time → Time off', action: 'Open', route: { tool: 'manage', tab: 'manage' }, overdue: false },
        { kind: 'teamMissed', count: 2, title: '2 reps with a missed clock-out', detail: 'last 7 days · Leo Kim, Sam Ortiz', action: 'Open', route: { tool: 'manage', tab: 'manage' }, overdue: true }]) };
    },
    getMyPendingTasks: {
      items: [
        { kind: 'coaching', title: 'Coaching note to acknowledge', detail: 'Moderate · logged ' + daysAgo(9) + ' by Robin Choudhury', dueIso: '', overdue: true, action: 'Open', route: { tool: 'develop', tab: 'coaching' } },
        { kind: 'docs', title: 'Annual Performance Review', detail: 'review · needs your signature · due ' + daysAgo(1), dueIso: daysAgo(1), overdue: true, action: 'Sign', route: { tool: 'develop', tab: 'myDocs' } },
        { kind: 'sched', title: 'Call back — J. Rivera · insurance question', detail: 'Call-back at 9:30 AM', dueIso: todayIso, overdue: true, action: 'Open', route: { tool: 'callNotes', tab: 'callNotes' } },
        { kind: 'notes', title: '3 calls without a note', detail: 'Answered ' + daysAgo(1) + ' · notes at 84%', dueIso: daysAgo(1), overdue: false, action: 'File', route: { tool: 'callNotes', tab: 'callNotes', hint: { date: daysAgo(1), missingCount: 3 } } },
        { kind: 'training', title: 'HIPAA refresher', detail: 'Training module · due ' + daysAgo(-6), dueIso: daysAgo(-6), overdue: false, action: 'Start', route: { tool: 'develop', tab: 'trainingHome' } },
        // E1 (operator 2026-10-27): the ONE manager item — departments with ≥25% of their open requests past SLA and more than three.
        { kind: 'requests', title: 'Department replies running late', detail: 'Billing 5 of 12 past SLA \u00b7 Power 4 of 14 past SLA', dueIso: '', overdue: true, action: 'Open', route: { tool: 'callNotes', tab: 'metricsDeptReq' } },
        // 22post C-8 — the Spanish Inbox requests the rep owns (getMyPendingTasks' spanish producer shape).
        // P1 (operator 2026-11-05): the pay-week timesheet check, with its Done button.
        { kind: 'payWeek', title: 'Check your timesheet', detail: 'Pay period Nov 1 \u2013 Nov 30 \u00b7 request any edits by Mon Nov 30', dueIso: daysAgo(-6), overdue: false, action: 'Review', periodKey: 'Monthly:2026-11-01', route: { tool: 'timeClock', tab: 'timeoff' } },
        { kind: 'spanish', title: '2 Spanish Inbox requests to work', detail: '1 assigned to you · oldest since Sep 27, 9:40 AM', dueIso: '', overdue: false, action: 'Open', route: { tool: 'timeClock', tab: 'metricsSpanish' } },
      ],
      total: 8, cap: 30, overdue: 4, unavailable: ['sched'], notConfigured: ['docs'], todayIso: todayIso, prevWorkday: daysAgo(1),
    },
    getCallNotesAmbient: { enrolled: true, unresolvedActionCount: 1, staleActionCount: 1, todayTotal: 7, weekTotal: 32, flagCounts: { all: 7, action: 1, training: 1, review: 0, unresolved: 1, qa: 1 }, staleFlagHours: 6, flagsVersion: 'v1' },
    getMetricsAmbient: { badge: null },
    // 28post Batch 9 — awardsViewFor_'s shape. Default: the usual state, two
    // team badges and no note; `?awards=news` seeds all three of the holder's notes (`one`, a single one) and a
    // full shelf, `?awards=none` a team with no badges at all.
    getTeamBadges: function () {
      var how = new URLSearchParams(location.search).get('awards') || '', ym = todayIso.slice(0, 7);
      var pm = daysAgo(+todayIso.slice(8) + 1).slice(0, 7);
      var none = { minCalls: 30, todayIso: todayIso, mine: { day100: { total: 0, items: [], thisMonth: 0 }, monthTop: { total: 0, items: [] }, review: { total: 0, items: [] } }, team: [], past: [], notes: [] };
      if (how === 'none') return none;
      var out = JSON.parse(JSON.stringify(none));
      out.team = [{ name: 'Sam Ortiz', isSelf: false, kind: 'monthTop', month: pm }, { name: 'Avery Blake', isSelf: true, kind: 'review', month: ym, times: 2 }, { name: 'Nina Patel', isSelf: false, kind: 'review', month: ym }];
      out.mine.review = { total: 2, items: [{ period: todayIso }, { period: ym + '-01' }] };
      // Batch 10: one winner, a tie, and a winner who has left.
      out.past = [{ month: '2026-08', names: ['Maria Gonzalez-Hernandez', 'Nina Patel'], left: 0 }, { month: '2026-07', names: ['Sam Ortiz'], left: 0 }, { month: '2026-06', names: [], left: 1 }];
      if (how === 'news' || how === 'one') {
        out.notes = [{ kind: 'day100', period: daysAgo(1), at: Date.now(), count: 34, nth: 3 }];
        if (how === 'news') out.notes.push({ kind: 'monthTop', period: '2026-09', at: Date.now(), count: 1812 }, { kind: 'review', period: todayIso, at: Date.now() }, { kind: 'review', period: ym + '-01', at: Date.now() });
        out.mine.day100 = { total: 11, thisMonth: 3, items: [1, 14, 20, 41, 48, 55, 62, 70, 77, 84, 91].map(function (n, i) { return { period: daysAgo(n), count: 34 + i }; }) };
        out.mine.monthTop = { total: 1, items: [{ period: '2026-09', count: 1812 }] };
      }
      return out;
    },
    // Batch 10 — awardsSummaryFor_'s shape; `?awards=none` is nobody yet.
    getTeamBadgeSummary: function (from, to) {
      var row = function (name, d, dt, m, mt, r, rt) { return { name: name, n: d + m + r, all: dt + mt + rt, day100: { n: d, total: dt }, monthTop: { n: m, total: mt }, review: { n: r, total: rt } }; };
      if (new URLSearchParams(location.search).get('awards') === 'none') return { from: from, to: to, rows: [], left: 0 };
      return { from: from, to: to, left: 1, rows: [row('Avery Blake', 3, 11, 0, 1, 2, 2), row('Sam Ortiz', 1, 128, 1, 4, 0, 0), row('Maria Gonzalez-Hernandez', 0, 6, 0, 1, 0, 3)] };
    },
    getAutomationHealthBadge: { failing: false, count: 0 },
    getCallNotesDepartments: {
      departments: ['Billing', 'Shipping', 'Resupply', 'Intake', 'Other'],
      suggestionsByDept: { Billing: ['Close Order', 'OOP Order'], Shipping: ['Verified Shipping'] },
      defaultSuggestions: ['Close Order', 'Verified Shipping', 'Repeat Resupply'],
      closeReasons: ['Changing suppliers', 'Dissatisfied with services', 'Due to cost', 'Patient deceased', 'Insurance change', 'No longer needed', 'Patient request'],   // operator 2026-09-27
      flags: {}, emailTemplates: [], externalLinks: [], voiceInputEnabled: false,
      stateTaxRates: {}, stateAbbrToName: {}, deleteWindowSeconds: 300, autoCopyFormat: '',
    },
    getMyCallNotes: { notes: [note(0), note(1), note(2)], autoCopyFormat: '', timezone: 'Asia/Kolkata' },
    // F35 (cycle 25): History is photographed now (its preset row gained Last 90 Days).
    getMyCallNotesRange: { notes: [note(0), note(1, { dateLocal: daysAgo(1), timestamp: ts(daysAgo(1), '11:20:00') }),
      note(2, { dateLocal: daysAgo(3), timestamp: ts(daysAgo(3), '09:05:00'), flagType: 'action' })], archivedBefore: '' },
    getMyPinnedCallNotes: { notes: [note(9, { subformData: { pinned: true, pinnedAt: ts(daysAgo(2), '15:00:00'), flags: [], tags: ['complex-case'] }, dateLocal: daysAgo(2), timestamp: ts(daysAgo(2), '14:58:00'), flagType: '' })] },
    getMyTrainingQA: { items: [], notes: [] },
    // 28post Batch 4 — escalated notes (getMyEscalations). None by default, the
    // usual state; `?esc=1` seeds the caller's own, two from their team, one whose
    // Sheet did not open and one deleted since (every state the server ships).
    getMyEscalations: function () {
      if (new URLSearchParams(location.search).get('esc') !== '1') return { items: [], total: 0, cap: 30 };
      var esc = function (i, over) { return note(i, Object.assign({ noteId: 'esc-' + i, flagType: '',
        subformData: { flags: ['escalation'], tags: [], escalation: { at: ts(todayIso, '09:12:00'), by: 'Rep' } } }, over || {})); };
      var h = 3600000;
      return { cap: 30, total: 5, items: [
        { noteId: 'esc-1', repId: 'UMS-002', repName: 'Nina Patel', mine: false, openedMs: Date.now() - h, dateLocal: todayIso, state: 'ok',
          note: esc(1, { issue: 'Patient says the replacement cushion has been promised **three times** and wants a manager to call back today.' }) },
        { noteId: 'esc-0', repId: 'UMS-001', repName: 'Avery Blake', mine: true, openedMs: Date.now() - 2 * h, dateLocal: todayIso, state: 'ok', note: esc(0) },
        { noteId: 'esc-2', repId: 'UMS-003', repName: 'Leo Kim', mine: false, openedMs: Date.now() - 26 * h, dateLocal: daysAgo(1), state: 'ok',
          note: esc(2, { dateLocal: daysAgo(1), timestamp: ts(daysAgo(1), '15:05:00'), flagType: 'action' }) },
        { noteId: 'esc-7', repId: 'UMS-004', repName: 'Sam Ortiz', mine: false, openedMs: Date.now() - 30 * h, dateLocal: daysAgo(1), state: 'unread', note: null },
        { noteId: 'esc-8', repId: 'UMS-002', repName: 'Nina Patel', mine: false, openedMs: Date.now() - 50 * h, dateLocal: daysAgo(2), state: 'missing', note: null }] };
    },
    getMyEscalationCount: function () {   // FO-28-79 — the same five
      return new URLSearchParams(location.search).get('esc') === '1' ? { count: 5, team: 4 } : { count: 0, team: 0 };
    },
    setCallNoteEscalation: function (id, state) {
      return Object.assign({ success: true, note: note(0, { noteId: id, subformData: { flags: state === 'open' ? ['escalation'] : [], tags: [],
        escalation: state === 'clear' ? undefined : Object.assign({ at: ts(todayIso, '09:12:00'), by: 'Rep' }, state === 'resolved' ? { resolvedAt: ts(todayIso, '10:02:00'), resolvedBy: 'Rep' } : {}) } }) },
        state === 'open' ? { escalation: { text: 'Escalated — Avery Blake sees it at the top of their Call Notes log and was emailed.', warn: false } } : {});
    },
    managerResolveEscalation: { success: true },
    // The editor file-drop: a FUNCTION, because the response shape depends on
    // the file it was handed (text -> article, other -> embed) and the client
    // branches on `kind`.
    kbIngestFile: function (p) {
      var name = (p && p.name) || 'file';
      var title = name.replace(/\.[a-z0-9]+$/i, '');
      if (/\.(md|markdown|txt|text)$/i.test(name)) {
        return { success: true, kind: 'article', title: title, warnings: [],
          markdown: '# ' + title + '\n\nIngested from an uploaded file.' };
      }
      if (/\.csv$/i.test(name)) {
        return { success: true, kind: 'article', title: title,
          warnings: ['A CSV becomes a table for READING. If this is a lookup the app should QUERY (like the payor table), import it under Admin → Config → Reference data tables instead.'],
          markdown: '| Payor | Status |\n| --- | --- |\n| Aetna | In-Network |' };
      }
      if (/\.docx$/i.test(name)) {
        return { success: true, kind: 'article', title: title, converted: true,
          warnings: ['2 image(s) marked for export'], markdown: '# ' + title + '\n\nConverted from a Word document.' };
      }
      return { success: true, kind: 'embed', title: title,
        driveUrl: 'https://drive.google.com/file/d/mock-upload/view',
        warnings: ['Attached as an embedded file — readable in the app, but only its TITLE is searchable. Convert it to a Google Doc or Sheet in Drive and re-drop it to get a full article.'] };
    },
    // Operator 2026-08-25 — Reference data tables (Admin → Config). Shapes
    // mirror getKbDataTables / kbImportDataTable's dryRun summary exactly.
    getKbDataTables: { tables: [{ key: 'InsurancePayors', tab: 'InsurancePayors',
      label: 'Insurance payor acceptance', describe: 'Payor / plan rows behind the Reference insurance lookup',
      rows: 1035, cols: 25, present: true, note: 'Traditional Medicare or MA: no power orders in OR, WA, ID, ND, SD, WY or MT.', noteAt: '2026-11-09T15:00:00.000Z' },
      { key: 'MedicaidPayors', tab: 'MedicaidPayors', label: 'Primary Medicaid acceptance',
        describe: 'Primary Medicaid payor / plan rows behind the Reference insurance lookup', rows: 0, cols: 0, present: false, note: '' },
      // PT2: the two tabs grouped by state.
      { key: 'UhcPayors', tab: 'UhcPayors', label: 'UHC by state acceptance',
        describe: 'UnitedHealthcare plans by state behind the Reference insurance lookup', rows: 562, cols: 30, present: true,
        note: 'United Healthcare by state — no power orders in OR. (Hospice okay.)', noteAt: '2026-11-10T15:00:00.000Z' },
      { key: 'BcbsPayors', tab: 'BcbsPayors', label: 'BCBS / Anthem acceptance',
        describe: 'Blue Cross Blue Shield and Anthem plans by state behind the Reference insurance lookup', rows: 0, cols: 0, present: false, note: '' },
      // PT4: the non-PMD sheet, a row per payor.
      { key: 'ManualMobilityPayors', tab: 'ManualMobilityPayors', label: 'Manual mobility acceptance',
        describe: 'Manual mobility and other non-PMD items by payor behind the Reference insurance lookup', rows: 26, cols: 56, present: true,
        note: "Use the row for the patient's primary insurance. Branch to Delivery Locations: Dallas-Fort Worth, TX (Irving, Texas); Austin/San Antonio; O'ahu Island, HI.", noteAt: '2026-11-10T18:00:00.000Z' }] },
    kbImportDataTable: function (key, b64, opts) {
      var dry = !opts || opts.dryRun !== false;
      var base = { tab: 'InsurancePayors', label: 'Insurance payor acceptance', rows: 1035, cols: 25,
        headers: ['Payor / Plan', 'Waystar Payor ID', 'Network Status', 'Qualifaction', 'Reimbursement'],
        sample: [], duplicateNames: ['Wellcare (rows 656, 858)'], blankNameRows: [587], blankNameCount: 2,
        fingerprint: 'c0ffee' + new Array(59).join('0'), warnings: ['Column "Scooters" holds item answers, but its header does not read as an item code — the lookup would show it as plain information, with no colour. If it is an item, correct the code in the sheet\u2019s header and export again.'], replacingRows: 1035, currentNote: 'Traditional Medicare or MA: no power orders in OR, WA, ID, ND, SD, WY or MT.',
        // FO-28-3: how each column will be shown, and an item column whose header reads as no code.
        roles: { code: ['K0823 (Up to 300 lbs)', 'K0825 (Up to 435 lbs)', 'K0861', 'K0816/K0823', 'E1390', 'E0601', 'L0650', 'E2402'], info: ['Payor ID', 'Qualifaction', 'Reimbursement', 'Scooters', 'Last Update'] },
        // PT1a: a source-sheet export is converted, each step listed.
        converted: { from: 'source', sourceRows: 1147, note: 'Traditional Medicare or MA: no power orders in OR, WA, ID, ND, SD, WY or MT.',
          changes: ['Header "Network Last Update" → "Last Update" (it would have been read as the network status).',
            'Header "K0825 Up to 435 lbs" → "K0825 (Up to 435 lbs)" (so it reads as one code).',
            'Column "Z = Hawaii Only" is the key, not data — dropped.',
            '18 cell(s) reading "Z" now read "Hawaii Only (Z)", from the key.',
            '3 row(s) with no plan name dropped — no search could find them (source row 324, 645, 648).'] } };
      return dry ? Object.assign(base, { dryRun: true }) : Object.assign(base, { imported: true });
    },
    // Operator 2026-08-25 — the composer's editable Note Reference + the
    // Preview loader. BOTH are FUNCTIONS of their arguments (the F14 rule):
    // updateCallNote's response ECHOES the edited fields (the client re-points
    // its held note at it), and previewCallNoteEmail's body is built FROM the
    // note as edited, so a frozen object would render a preview the server
    // could not produce.
    updateCallNote: function (noteId, payload) {
      return { success: true, note: Object.assign(note(0), { noteId: noteId }, payload || {}) };
    },
    previewCallNoteEmail: function (noteId, sel) {
      var s = sel || {};
      return {
        from: 'Avery Blake <teamtools@umsupply.com>',
        to: (s.departments || []).join(', ') || 'shipping@umsupply.com',
        cc: 'csr@umsupply.com',
        subject: (s.urgent ? '[URGENT] ' : '') + (s.updateInfo || 'Update') + ' — TRX-100 · P. Sample',   // 28post Batch 3
        bodyHash: 'a'.repeat(64),
        htmlBody: '<div style="font-family:Arial,sans-serif;font-size:13px;color:#2b2620;background:#fffdf8;padding:12px">' +
          (s.urgent ? '<div style="background:#c13030;color:#ffffff;padding:12px 16px;border-radius:6px;margin:0 0 16px;"><div style="font-size:16px;font-weight:700;letter-spacing:.06em;">URGENT</div><div style="font-size:13px;margin-top:2px;">Please handle this request first.</div></div>' : '') +
          '<div style="background:#223b5d;color:#fff;padding:8px 12px;font-weight:600">Call Details</div>' +
          '<table style="width:100%;border-collapse:collapse">' +
          '<tr style="background:#e6f2ff"><td style="padding:6px 10px;width:130px"><b>Update</b></td><td style="padding:6px 10px">' + (s.updateInfo || '') + '</td></tr>' +
          '<tr><td style="padding:6px 10px"><b>Patient &amp; TRX</b></td><td style="padding:6px 10px">TRX-100 · P. Sample</td></tr>' +
          '<tr style="background:#e6f2ff"><td style="padding:6px 10px"><b>Issue</b></td><td style="padding:6px 10px">Asking about resupply timing.</td></tr>' +
          '</table>' +
          // 28post Batch 7: an OOP Order's items, each with its picture's row as renderOopSheetOrderHtml_ writes it.
          (s.oopDetails && s.oopDetails.items ? '<div style="background:#fbeee2;border:1px solid #e7bda3;padding:14px;border-radius:8px;margin:14px 0;border-left:3px solid #c2702f;">' +
            '<h3 style="margin:0 0 8px;font-size:15px;color:#7a4214;font-weight:600;">OOP Order — ' + s.oopDetails.items.length + ' items</h3>' +
            '<table style="width:100%;border-collapse:collapse;font-size:13px;color:#2b2620;">' + s.oopDetails.items.map(function (it, i) {
              var hex = i ? '000000000000000000000000' : '3f9c2a7b1d4e8f6a0c5b9d21';
              return '<tr><td colspan="2" style="padding:9px 8px 3px;font-weight:700;">' + (i + 1) + '. ' + it.item + ' (' + it.code + ')</td></tr>' +
                '<tr data-oop-pic="oopimg-' + hex + '"><td colspan="2" style="padding:4px 8px 6px;"><img src="cid:oopimg' + hex + '" alt="Picture of ' + it.item + '" width="220" style="display:block;width:220px;max-width:100%;height:auto;background:#ffffff;border:1px solid #e7bda3;border-radius:6px;"></td></tr>' +
                '<tr><td style="padding:5px 8px;font-weight:600;color:#6f6558;width:38%;">Delivery method</td><td style="padding:5px 8px;">' + it.method + '</td></tr>' +
                '<tr><td style="padding:5px 8px;font-weight:600;color:#6f6558;">Unit price</td><td style="padding:5px 8px;">' + it.unitPrice + '</td></tr>';
            }).join('') + '</table></div>' : '') +
          '</div>',
      };
    },
    getCallNoteTagSuggestions: { tags: ['resupply', 'billing', 'mask-fit'] },
    getMyNoteHourBuckets: [0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 1, 0, 2, 3, 2, 1, 1, 0, 0, 0, 0, 0, 0],
    // V-14 (cycle 12): these three MUST agree with the server's own arithmetic —
    // cnNoteCoverage_(noteCount, totalAnswered) = round(35/41*100) = 85, and the
    // Clock strip's `missing` is answered - noteCount = 6 (the server's
    // noteMissing since Cycle 28 Batch 18 SF-6; no filler here). The old fixture
    // said 7 notes / 41 answered / 85% (the real ratio is 17%) and missingCount
    // 3, so every screenshot rendered "85% logged · File 34 missing" — data the
    // server cannot produce. The harness README's first rule is that fixtures
    // mirror the real server contract; two prior violations produced convincing
    // FAKE defects, so this is a correctness issue for the harness itself.
    // Operator #4/#5 (2026-08-06): alertThreshold mirrors the server's
    // published-standard ship (H2: read from the CDR Report's Dashboard
    // Standards tab, alertBand riding with it); `transfer` is the own-day scalar
    // ({transferred, transferPct}, null = absent — INV-180 zero-vs-absence).
    // F14 (cycle 18) — a FUNCTION, because this endpoint's response ECHOES the
    // date it was asked for and the client's hero kicker branches on it
    // ("Today" vs "Yesterday" vs the bare date). A static `date: todayIso`
    // ignored the argument, so the default shot rendered "TODAY · % ANSWERED"
    // beneath a pressed "YESTERDAY" chip — a combination the server cannot
    // produce (the client's label logic is correct; the FIXTURE was lying).
    // Fifth instance of the INV-185 drift class, so: a fixture whose response
    // shape depends on its arguments must BE a function of them.
    getMyMetrics: function (date) {
      return { date: date || todayIso, repName: 'Avery Blake', cdr: Object.assign({}, kpis, { split: { days: 1, splitDays: 1, from: date || todayIso } }), queueSplit: { column: true }, trend: trend30(), series: kpiSeries(), kpiMinCohort: 3, noteCount: 35, noteCoverage: 85, noteMissing: 6, intakeNotes: 3,
        outbound: myObOn(date), outboundThrough: daysAgo(1), outboundUnavailable: null, intakeTimed: myIt, adjusted: adjOf(kpis, myObOn(date), myIt),   // M1
        transfer: { transferred: 4, transferPct: 9.8 }, alertThreshold: 85, standardSource: 'sheet' };   // F-08: the source rides every Metrics payload
    },
    // Batch 8 — the Catalog browse tab. Mirrors intakeListOfferings exactly:
    // named string fields (the server String()+trim()s every cell), the
    // pre-slice `total` + `cap` (INV-169), and rows sorted by HCPCS as the
    // server sorts them. One row DELIBERATELY has a blank weightCapacity —
    // that is the F9 fail-closed state the card must render as "capacity not
    // recorded" rather than as a value, and it is unshootable without it.
    intakeListOfferings: {
      offerings: [
        { hcpcs: 'K0821', features: 'Standard power wheelchair, captain seat, 18" width', weightCapacity: '300', seatType: 'Captain', pdfLink: 'https://example.com/k0821.pdf', imageUrl: '' },
        { hcpcs: 'K0823', features: 'Group 2 standard, captain seat, sealed batteries', weightCapacity: '300-450', seatType: 'Captain', pdfLink: 'https://example.com/k0823.pdf', imageUrl: '' },
        { hcpcs: 'K0856', features: 'Group 3 single power option, solid seat pan', weightCapacity: '300', seatType: 'Solid', pdfLink: 'https://example.com/k0856.pdf', imageUrl: '' },
        { hcpcs: 'K0861', features: 'Group 3 multiple power option, solid seat, tilt-capable', weightCapacity: '300-600', seatType: 'Solid', pdfLink: 'https://example.com/k0861.pdf', imageUrl: '' },
        { hcpcs: 'K0864', features: 'Group 3 heavy duty, multiple power options', weightCapacity: '', seatType: 'Solid', pdfLink: '', imageUrl: '' },
      ],
      total: 5, cap: 200,
    },
    // V-14: the range endpoint returns its OWN cdr totals for the span, so the
    // fixture needs weekly-scale numbers — reusing the single-day `kpis` made
    // "31 notes / 41 answered / 81%" (the real ratio is 76%). 7 weekdays at the
    // single-day volume: 254 answered, 218 notes -> round(218/254*100) = 86.
    getMyMetricsRange: { from: daysAgo(6), to: todayIso, repName: 'Avery Blake',
      cdr: { totalRung: 287, totalAnswered: 254, totalMissed: 33, pctAnswered: 89,
             tttFormatted: '19:54:20', attFormatted: '0:04:42', tttSeconds: 71660, attSeconds: 282,
             // 26post S3: three of the five days carry a split — the first two are named "before per-queue detail"
             spanish: { rung: 38, answered: 35, missed: 3, talkSec: 10500, attSec: 300, pctAnswered: 92 },
             split: { days: 5, splitDays: 3, from: daysAgo(2) } },
      queueSplit: { column: true },
      noteCount: 218, noteCoverage: 86, intakeNotes: 17, trend: trend30(), partialDays: [],   // FQ8
      outbound: { placed: 21, connected: 16, talkSec: 5100 }, outboundThrough: daysAgo(1), outboundUnavailable: null,   // M1
      intakeTimed: { timed: 15, seconds: 15300 },
      adjusted: adjOf({ totalAnswered: 254, tttSeconds: 71660 }, { placed: 21, connected: 16, talkSec: 5100 }, { timed: 15, seconds: 15300 }),
      transfer: { transferred: 23, transferPct: 9.1 }, alertThreshold: 85, standardSource: 'sheet' },
    // Cycle-14 Phase 2 — Team Metrics with the per-queue transfer split. The
    // shape mirrors getTeamMetrics exactly, INCLUDING the INV-180 contract:
    // queueTotal is the SUM of `queues` and queueUnattributed is the remainder
    // against `transferred`, never a free-floating number. Getting that wrong
    // is how V-14 produced a screenshot the server could not have produced.
    // Batch 6 (operator 2026-08-25): the Team Metrics intake-volume block.
    getIntakeVolumeStats: { months: [
      { month: '2026-08', ppd: 14, pmd: 6, pap: 4, total: 24 },
      { month: '2026-07', ppd: 18, pmd: 9, pap: 5, total: 32 },
      { month: '2026-06', ppd: 11, pmd: 7, pap: 3, total: 21 },
      { month: '2026-05', ppd: 16, pmd: 4, pap: 6, total: 26 },
      { month: '2026-04', ppd: 9, pmd: 8, pap: 2, total: 19 },
      { month: '2026-03', ppd: 13, pmd: 5, pap: 4, total: 22 },
    ], failedTypes: [] },
    // X3 (cycle 22): a FUNCTION of the requested range. The call-data report
    // is a day behind, so a range ending TODAY has no call data at all: every
    // rep is listed only through their notes, with no rate (M1 — "—", never a
    // red 0%). This fixture used to hand Today a full table of rates, which is
    // why the "no call data" state was never photographed. A past range (the
    // `?teamrange=7d` scenarios) gets the populated table, including one
    // roster rep with no call data (Jo Tran, already in rosterWithNoCdr).
    getTeamMetrics: function (from, to) {
      var populated = TEAM_METRICS_POPULATED_();
      // Cycle 28 F29: `?role=rep` is sent the REP view — the server's own
      // builder over the same payload; `?teamcohort=2` makes the window one
      // that two colleagues' calls, transfers and notes fill.
      var asRep = /[?&]role=rep\b/.test(window.location.search);
      var out_ = function (full) { return asRep ? teamMetricsRepView_(full) : full; };
      if (/[?&]teamcohort=2\b/.test(window.location.search)) {
        populated.teamTotals.callReps = 2; populated.teamTotals.transferReps = 2; populated.teamTotals.noteReps = 2; populated.teamTotals.activeReps = 2;
        // The window's own days are two-rep days too (a day's reps are a subset of the window's).
        if (populated.trend) populated.trend = populated.trend.map(function (p, i, all) { return i >= all.length - 7 ? Object.assign({}, p, { reps: Math.min(2, p.reps || 0) }) : p; });
      }
      // 28post Batch 9: one past day — a 100% day, and a rep who missed none on too few calls.
      populated.badgeMinCalls = 30;
      if (from && from === to) {
        [[34, 0], [22, 0]].forEach(function (d, i) { var r = populated.reps[i]; r.totalRung = d[0]; r.totalAnswered = d[0]; r.totalMissed = d[1]; r.pctAnswered = 100; r.day100 = d[0] >= 30; r.spanish = null; });
      }
      if (String(to || '') < todayIso) return out_(Object.assign({}, populated, { from: from || populated.from, to: to || populated.to, date: to || populated.date }));
      var noCdr = function (r) {
        return Object.assign({}, r, { totalRung: 0, totalAnswered: 0, totalMissed: 0, pctAnswered: null,
          tttFormatted: '0:00:00', attFormatted: '0:00:00', tttSeconds: 0, attSeconds: 0,
          noteCoverage: null, hasCdrData: false, transferred: 0, transferPct: null,
          queues: {}, queueTotal: 0, queueUnattributed: 0, hasTransferData: false,
          outbound: { placed: 0, connected: 0, talkSec: 0 }, intakeTimed: { timed: 0, seconds: 0 }, adjusted: null, spanish: null, split: null });   // M1: today's outbound is not exported yet; 26post S3: no call data, no split
      };
      var reps = populated.reps.map(noCdr);
      return out_(Object.assign({}, populated, {
        from: todayIso, to: todayIso, date: todayIso, reps: reps,
        teamTotals: { rung: 0, answered: 0, missed: 0, tttSeconds: 0, noteCount: populated.teamTotals.noteCount,
          transferred: 0, queueTotal: 0, transferCalls: 0, pctAnswered: null, attFormatted: null, attSeconds: null,
          activeReps: 0, recentReps: 4,   // 26post S1: nobody's call data is in for today; four took calls in the 30 days
          callReps: 0, transferReps: 0, noteReps: populated.teamTotals.noteReps, intakeReps: 0,   // Cycle 28 F29
          tttFormatted: '0:00:00', noteCoverage: null, transferPct: null,
          outboundPlaced: 0, outboundConnected: 0, outboundTalkSec: 0, adjusted: null,
          hasCallData: false, callDataPending: true, hasTransferData: false },   // F35: today's call data is not in yet; FQ3
        outboundMeta: { available: true, error: null, through: daysAgo(1), likelyMismatches: [] },   // M1; FQ7
        unmatchedAgents: [], rosterWithNoCdr: reps.map(function (r) { return r.repName; }), likelyMismatches: [],
        queueRows: [], groupRows: [],
        transferMeta: { available: true, error: null, queueColumns: [] },
      }));
    },
    // (the populated payload the function above serves for a past range)
    _teamMetricsPopulated: (function () {
      var mk = function (id, name, rung, ans, missed, att, notes, cov, transferred, queues, ob, it) {
        var qt = 0; Object.keys(queues).forEach(function (q) { qt += queues[q]; });
        ob = ob || { placed: 0, connected: 0, talkSec: 0 }; it = it || { timed: 0, seconds: 0 };   // M1
        var adj = adjOf({ totalAnswered: ans, tttSeconds: 11564 }, ob, it);
        return { outbound: ob, intakeTimed: it, adjusted: adj,
          handledPerDay: Math.round(((adj ? adj.handled : ans) / 5) * 10) / 10,   // DT1: Handled (adj.) per credited day
          repId: id, repName: name, totalRung: rung, totalAnswered: ans,
          totalMissed: missed, pctAnswered: Math.round((ans / (ans + missed)) * 100),
          tttFormatted: '3:12:44', attFormatted: att, tttSeconds: 11564, attSeconds: 281,
          noteCount: notes, noteCoverage: cov, noteCountUnavailable: false, intakeNotes: Math.max(0, Math.round(notes / 9) - (rung % 2)), hasCdrData: true,
          transferred: transferred, transferPct: Math.round((transferred / ans) * 1000) / 10,
          queues: queues, queueTotal: qt, queueUnattributed: Math.max(0, transferred - qt),
          hasTransferData: true, partialDays: [],   // DQ1: a manager's row carries the rep's partial days
          spanish: { rung: 0, answered: 0, missed: 0, talkSec: 0, attSec: null, pctAnswered: null }, split: { days: 5, splitDays: 3, from: daysAgo(3) },   // 26post S3
          daysActive: 5, creditedDays: 5, answeredPerDay: Math.round((ans / 5) * 10) / 10,   // DS2: answered per credited day
          noteFiller: id === 'E-1077' ? 3 : 0 };   // FO-26-107: notes not counted toward coverage (manager rows only)
      };
      var reps = [
        mk('E-1042', 'Avery Blake', 46, 41, 5, '0:04:41', 35, 85, 14, { A_Q_Sales: 6, A_Q_PAP: 3 }, { placed: 6, connected: 4, talkSec: 1325 }, { timed: 3, seconds: 3240 }),
        mk('E-1077', 'Sam Ortiz', 38, 36, 2, '0:05:02', 30, 83, 9, { A_Q_PowerChairs: 5, A_Q_FieldOps: 2, A_Q_Spanish: 1 }),
        mk('E-1091', 'Nina Patel', 52, 44, 8, '0:03:58', 41, 93, 21, { A_Q_CSR: 12, A_Q_Legacy_Unmapped: 4 }, { placed: 11, connected: 9, talkSec: 2410 }, { timed: 2, seconds: 1980 }),
        mk('E-1104', 'Leo Kim', 29, 27, 2, '0:04:20', 18, 67, 3, {}),
      ];
      // X3 / M1: a roster rep with notes and NO call-data row in the range —
      // the server lists them (notes > 0) with no rate. Totals skip nothing:
      // the server sums their zeros, as below.
      reps.push({ repId: 'E-1120', repName: 'Jo Tran', totalRung: 0, totalAnswered: 0, totalMissed: 0,
        pctAnswered: null, tttFormatted: '0:00:00', attFormatted: '0:00:00', tttSeconds: 0, attSeconds: 0,
        noteCount: 6, noteCoverage: null, noteCountUnavailable: false, intakeNotes: 0, hasCdrData: false,
        transferred: 0, transferPct: null, queues: {}, queueTotal: 0, queueUnattributed: 0, hasTransferData: false,
        outbound: { placed: 0, connected: 0, talkSec: 0 }, intakeTimed: { timed: 0, seconds: 0 }, adjusted: null, partialDays: [],
        daysActive: 0, creditedDays: 0, answeredPerDay: null, handledPerDay: null });
      // 26post S3: two bilingual reps carry Spanish legs; Jo Tran (no call data) none at all.
      reps[0].spanish = { rung: 38, answered: 35, missed: 3, talkSec: 10500, attSec: 300, pctAnswered: 92 };
      reps[2].spanish = { rung: 9, answered: 8, missed: 1, talkSec: 2160, attSec: 270, pctAnswered: 89 };
      reps[4].spanish = null; reps[4].split = null;
      // DQ1 (cycle 26): one rep with two partial days in the window — the chip beside the name and the line under the table.
      reps[2].partialDays = [{ date: daysAgo(2), credit: 0.5 }, { date: daysAgo(4), credit: 0 }];
      reps[2].creditedDays = 3.5; reps[2].answeredPerDay = Math.round((reps[2].totalAnswered / 3.5) * 10) / 10;   // DS2: 5 days with calls, 1.5 not credited
      reps[2].handledPerDay = Math.round((reps[2].adjusted.handled / 3.5) * 10) / 10;   // DT1: over the same credited days
      var tq = {};
      reps.forEach(function (r) {
        Object.keys(r.queues).forEach(function (q) {
          if (!tq[q]) tq[q] = { queue: q, transferred: 0, reps: {} };
          tq[q].transferred += r.queues[q]; tq[q].reps[r.repName] = true;
        });
      });
      var totals = { rung: 0, answered: 0, missed: 0, tttSeconds: 0, noteCount: 0, transferred: 0, queueTotal: 0, transferCalls: 0 };
      reps.forEach(function (r) {
        totals.rung += r.totalRung; totals.answered += r.totalAnswered; totals.missed += r.totalMissed;
        totals.tttSeconds += r.tttSeconds; totals.noteCount += r.noteCount;
        totals.transferred += r.transferred; totals.queueTotal += r.queueTotal;
        // #5 — the Transfer sheet's own Total Calls denominator (the fixture
        // approximates it with answered, which is what the mk() pct used).
        totals.transferCalls += r.totalAnswered;
      });
      totals.outboundPlaced = 0; totals.outboundConnected = 0; totals.outboundTalkSec = 0;   // M1
      var tIt = { timed: 0, seconds: 0 };
      reps.forEach(function (r) { totals.outboundPlaced += r.outbound.placed; totals.outboundConnected += r.outbound.connected; totals.outboundTalkSec += r.outbound.talkSec;
        tIt.timed += r.intakeTimed.timed; tIt.seconds += r.intakeTimed.seconds; });
      totals.adjusted = adjOf({ totalAnswered: totals.answered, tttSeconds: totals.tttSeconds },
        { placed: totals.outboundPlaced, connected: totals.outboundConnected, talkSec: totals.outboundTalkSec }, tIt);
      totals.pctAnswered = Math.round((totals.answered / totals.rung) * 1000) / 10;
      totals.hasCallData = true; totals.callDataPending = false; totals.hasTransferData = true;   // F35; FQ3
      totals.attFormatted = '0:04:30'; totals.attSeconds = 270; totals.tttFormatted = '12:50:56';
      // 26post S1 + S3: reps with call data (no 30-day denominator for a range), and the team's Spanish part
      totals.activeReps = reps.filter(function (r) { return r.hasCdrData; }).length; totals.recentReps = null;
      // Cycle 28 F29: who made each figure, as the server counts them.
      totals.callReps = reps.filter(function (r) { return r.totalRung > 0; }).length;
      totals.transferReps = reps.filter(function (r) { return r.hasTransferData && r.totalAnswered > 0; }).length;
      totals.noteReps = reps.filter(function (r) { return r.noteCount > 0; }).length;
      totals.intakeReps = reps.filter(function (r) { return r.intakeTimed && r.intakeTimed.timed > 0; }).length;
      totals.spanish = { rung: 0, answered: 0, missed: 0, talkSec: 0, reps: 0 };
      reps.forEach(function (r) { if (!r.spanish) return; ['rung', 'answered', 'missed', 'talkSec'].forEach(function (k) { totals.spanish[k] += r.spanish[k]; }); if (r.spanish.rung > 0) totals.spanish.reps++; });
      totals.spanish.pctAnswered = Math.round((totals.spanish.answered / (totals.spanish.answered + totals.spanish.missed)) * 100);   // cdrAnswerPct_: a whole percent
      totals.noteFiller = reps.reduce(function (n, r) { return n + (r.noteFiller || 0); }, 0);   // FO-26-107: as the server sums it
      totals.noteCoverage = cnNoteCoverage_(totals.noteCount, totals.answered, totals.noteFiller);
      // #5 — mirrors the server: null unless the Transfer read succeeded AND
      // its own denominator is positive.
      totals.transferPct = totals.transferCalls > 0
        ? Math.round((totals.transferred / totals.transferCalls) * 1000) / 10 : null;
      var qRows = Object.keys(tq).map(function (q) {
        return { queue: q, transferred: tq[q].transferred, reps: Object.keys(tq[q].reps).length };
      }).sort(function (a, b) { return b.transferred - a.transferred; });
      return {
        from: daysAgo(7), to: daysAgo(1), date: daysAgo(1), reps: reps, teamTotals: totals,
        // Name-match diagnostics. On a shared CDR feed BOTH raw lists are
        // normally non-empty (other departments; non-phone staff / PTO), so an
        // all-empty fixture would never show the states a real manager sees.
        // `likelyMismatches` is the DERIVED intersection — exactly what
        // cdrLikelyNameMismatches_ returns for the two lists below: only
        // "Smith, Bob" ↔ "Bob Smith" share 2 name tokens. "Jo Tran" shares
        // just a surname with "Ada Tran" and must NOT pair.
        unmatchedAgents: ['Ada Tran', 'Casey Lund', 'Dana Wu', 'Smith, Bob'],
        rosterWithNoCdr: ['Bob Smith', 'Jo Tran', 'Robin Choudhury'],
        likelyMismatches: [{ roster: 'Bob Smith', cdr: 'Smith, Bob' }],
        trend: trend30(),
        queueSplit: { column: true, days: 5, splitDays: 3, from: daysAgo(3) },   // 26post S3: the window's first split day
        transferMeta: { available: true, error: null, queueColumns: Object.keys(tq) },
        // FQ7: one PAIRED outbound name — Jo Tran placed no outbound call under her roster name.
        outboundMeta: { available: true, error: null, through: daysAgo(1), likelyMismatches: [{ roster: 'Jo Tran', cdr: 'Tran, Jo' }] },   // M1; FQ7
        partialDaysUnavailable: false,   // DQ1 — the marks were read
        queueRows: qRows,
        alertThreshold: 85,   // #4 / H2 — mirrors the published Dashboard Standards target
        alertBand: 5,         // H2 — the amber band that rides with it
        standardSource: 'sheet',   // F-08 — where the standard came from (rendered beside the target)
        // F4 (cycle 15): this fixture used to REIMPLEMENT the grouping fold by
        // hand, and had already drifted — it omitted the per-group queues.sort()
        // the server does, so the screenshot showed a group's queues in the
        // wrong order. It now calls a VERBATIM copy of groupQueueRows_ (pinned
        // byte-identical by the F4 mirror test), fed by the real CONFIG seed.
        groupRows: groupQueueRows_(qRows, MOCK_CDR_QUEUE_GROUPS),
        meta: { rowsScanned: 900, rowsMatched: 120, columnWarning: null, computeMs: 84 },
      };
    })(),
    // The dashboard payload mirrors the server contract, INCLUDING the
    // 2026-08-12 additions (prev / alertThreshold) — a fixture
    // that omits them makes the banded + delta render unshootable (INV-185).
    // Values are chosen to put a GOOD card beside a WARN/CRIT one in one shot.
    getDashboardMetrics: function (period) {
      var mtd = (period === 'mtd');
      return { period: period, periodKey: period, label: period === 'yesterday' ? 'Yesterday' : (mtd ? 'Month to date' : 'Year to date'),
        own: { answered: 41, missed: 5, pctAnswered: 89, attSeconds: 281, attFormatted: '4:41', noteCount: 35, noteCoverage: 85, transferPct: 8.2 },   // V-14: 35/41 = 85%
        team: { answered: 388, missed: 41, pctAnswered: 78.4, attSeconds: 252, attFormatted: '4:12', transferPct: 24.1 },
        // MTD compares against the prior month's SAME elapsed days.
        prev: mtd ? { from: daysAgo(53), to: daysAgo(31), label: 'Jul 1–23',
          own: { answered: 36, missed: 8, pctAnswered: 81.8, attSeconds: 295, transferPct: 9.4 },
          team: { answered: 402, missed: 33, pctAnswered: 82.1, attSeconds: 248, transferPct: 21.7 } } : null,
        prevUnavailable: false, alertThreshold: 85,
        cohort: 8, kpiMinCohort: 1, from: daysAgo(period === 'ytd' ? 200 : (mtd ? 23 : 1)),
        // M8 (cycle 22): MTD/YTD run to TODAY and carry dataThrough (the last
        // day the CDR holds) — the projection's denominator; yesterday is one day.
        to: period === 'yesterday' ? daysAgo(1) : todayIso,
        // F12 (cycle 25): the workday basis; Batch PD (cycle 26): the rep's
        // partial days — null here, a marked rep under `?partial=1` below.
        workdays: period === 'yesterday' ? null : (mtd ? { elapsed: 16, total: 21 } : { elapsed: 143, total: 261 }),
        partial: null,
        dataThrough: period === 'yesterday' ? undefined : daysAgo(1) };   // kpiMinCohort mirrors the operator-2026-08-06 MIN_COHORT=1
    },
    // activeNotIn (note 10, 2026-09-10): the server's ONE presence boolean —
    // Leo is using the app with no clock-in today, so the card shows the chip
    // on camera; the others are false, the shape every row now carries.
    getTeammateStatus: { enabled: true, teammates: [
      { name: 'Avery Blake', status: 'clocked_in', isSelf: true, activeNotIn: false },
      { name: 'Sam Ortiz', status: 'on_lunch', isSelf: false, activeNotIn: false },
      { name: 'Nina Patel', status: 'clocked_in', isSelf: false, activeNotIn: false },
      { name: 'Leo Kim', status: 'not_in', isSelf: false, activeNotIn: true }] },
    // A FUNCTION fixture (the dispatcher supports them). Shape mirrors
    // resolveDeptRequest's own return ({success, already}) AND its write:
    // the server flips the row and bumps the DR cache generation
    // (drBumpCacheGen_ in markDeptRequestResolved_), so the next
    // getDeptRequests read reflects it — resolved stays in `mine`, and leaves
    // `incoming`/`allOpen`, which are OPEN-only lists. A static {success:true}
    // would hand the manager reconcile an OPEN row back and visibly revert the
    // card: a fixture artifact that reads exactly like a product bug (INV-185
    // — a fixture must mirror the server, not merely satisfy the caller).
    // 28post Batch 3 — an urgent request without a comment is refused, as the
    // server's drResolveRowLocked_ refuses it: nothing changes.
    resolveDeptRequest: function (id, comment) {
      const dr = FIXTURES.getDeptRequests;
      const urgent = [].concat(dr.mine || [], dr.incoming || [], dr.allOpen || []).some(function (r) { return String(r.requestId) === String(id) && r.urgent && r.status !== 'resolved'; });
      if (urgent && !/[A-Za-z0-9]|[^\x00-\x7F]/.test(String(comment || ''))) {
        return { success: false, needsComment: true, error: 'This request is urgent, so it needs a comment saying how it was resolved. It is still open — add the comment and mark it resolved again.' };
      }
      (dr.mine || []).forEach(function (r) {
        if (String(r.requestId) === String(id)) { r.status = 'resolved'; r.resolvedBy = 'avery@umsupply.com'; }
      });
      ['incoming', 'allOpen'].forEach(function (k) {
        if (dr[k]) dr[k] = dr[k].filter(function (r) { return String(r.requestId) !== String(id); });
      });
      // 28post Batch 2 — the comment is kept, and the request's detail read shows it.
      const said = String(comment || '').trim();
      const row = said ? { text: said, by: 'avery@umsupply.com', at: 'Dec 22, 2026 10:05 AM CST' } : null;
      if (row) { FIXTURES._drComments = FIXTURES._drComments || {}; FIXTURES._drComments[id] = [row].concat(FIXTURES._drComments[id] || []); }
      return { success: true, already: false, reply: { sent: true }, comment: row, commentLost: false,
        replyNote: 'A reply saying so was sent on the email thread.' + (row ? ' It includes your comment.' : '') };
    },
    // 28post Batch A — previewOldDeptRequests / closeOldDeptRequests's returns;
    // two presses' worth, as the server's chunks answer.
    previewOldDeptRequests: function (days) {
      return { days: Number(days) || 30, count: 412, byDept: [{ dept: 'Billing', n: 233 }, { dept: 'Shipping', n: 141 }, { dept: 'Resupply', n: 38 }], urgent: 3, waiting: 2 };
    },
    closeOldDeptRequests: { success: true, closed: 412, left: 0 },
    saveDeptAutoClose: function (days) { return { success: true, days: Number(days) || 0, stamp: 'd14b' }; },
    // 26post DR — resolveDeptRequests's return ({success, resolved, already,
    // failed, replies}) AND its write: each id goes through the single
    // resolve's fixture, so the next getDeptRequests read says what the
    // server's would. The reply tally reads "sent" for each (the toggle on).
    resolveDeptRequests: function (ids) {
      const resolved = [], failed = [];
      (ids || []).forEach(function (id) {
        if (FIXTURES.resolveDeptRequest(id).success) resolved.push(id);
        else failed.push({ requestId: id, error: 'It is urgent — resolve it on its own, with a comment saying how it was resolved.' });   // Batch 3
      });
      return { success: true, resolved: resolved, already: [], failed: failed, replies: { sent: resolved.length, off: false, notSent: {} } };
    },
    // 22post D — reopenDeptRequest's return AND its write: the row turns open,
    // leaves Recently resolved, and (addressed to a desk the fixture caller
    // staffs) rejoins Incoming, as the server's next read would say.
    // 22post E — saveTeamDashboardLayout's return ({success, layout}): the
    // saved (sanitized) layout, or null for a clear; the next state read
    // carries it as dashLayouts.own, as the server's would.
    saveTeamDashboardLayout: function (layout) {
      const clean = layout && Array.isArray(layout.items) ? { items: layout.items.map(function (x) { return { id: x.id, show: x.show !== false, width: x.width === 'full' ? 'full' : 'half' }; }) } : null;
      if (FIXTURES.getEmployeeState && typeof FIXTURES.getEmployeeState === 'object') {
        FIXTURES.getEmployeeState.dashLayouts = Object.assign({}, FIXTURES.getEmployeeState.dashLayouts || {}, { own: clean });
      }
      return { success: true, layout: clean };
    },
    reopenDeptRequest: function (id) {
      const dr = FIXTURES.getDeptRequests;
      let moved = null;
      (dr.mine || []).forEach(function (r) {
        if (String(r.requestId) === String(id)) { r.status = 'open'; r.resolvedVia = ''; r.resolvedBy = ''; r.reopenedAt = daysAgo(0) + ' 11:05'; }
      });
      dr.recentResolved = (dr.recentResolved || []).filter(function (r) {
        if (String(r.requestId) !== String(id)) return true;
        moved = Object.assign({}, r, { status: 'open', resolvedVia: '', resolvedBy: '', replyVerdict: '', reopenedAt: daysAgo(0) + ' 11:05', slaStatus: 'ontime' });
        return false;
      });
      if (moved && (dr.myDepts || []).indexOf(moved.toDept) >= 0) dr.incoming = [moved].concat(dr.incoming || []);
      return { success: true, already: false };
    },
    // 25post A1 (operator 2026-10-27): the Intake Sent tab — a list of one
    // PPD and its detail, whose recommendations carry their REASONS (and the
    // A2 weight reason on the heavy-duty chair). Fictional patient.
    intakeListMySubmissions: function () {
      return { submissions: [
        { formType: 'PPD', submissionId: 'PPD-1', timestamp: '2026-10-27 10:12', repId: 'E-1001', repName: 'Avery Blake', patientInfo: 'Sample Patient \u00b7 TRX 000000', language: 'EN', recipient: 'power@example.com', amendsId: '', supersededBy: null }],
        isManager: false, total: 1, cap: 100, failedTypes: [] };
    },
    intakeGetSubmission: function (formType, id) {
      return { formType: 'PPD', submissionId: id, isOwn: true, amendsId: '', supersededBy: null, feedback: [], feedbackUnavailable: false,
        timestamp: '2026-10-27 10:12', repId: 'E-1001', repName: 'Avery Blake', patientInfo: 'Sample Patient \u00b7 TRX 000000', language: 'EN',
        answers: { '38': '320 lbs', '35': 'Yes' }, recipient: 'power@example.com',
        recommendations: {
          complex: [{ hcpcs: 'K0843 (substitute K0862)', justification: 'MPO - <span style="text-decoration: underline;">Provide <strong>K0862</strong> as free upgrade</span>' }],
          standard: [{ hcpcs: 'K0824', justification: 'Solid Seat indicated for: Spinal Curvature | Weight 320 lbs \u2014 within this model\u2019s 301\u2013450 lbs range' },
            { hcpcs: 'K0822', justification: 'Solid Seat indicated for: Spinal Curvature' }] },
        selections: { 'K0824': { preferred: true, status: 'accepted' } },
        factors: [{ label: 'Weight', value: '320 lbs' }, { label: 'Spinal curvature (Q35)', value: 'Yes' }] };
    },
    // Operator testing note 6 (2026-09-10): the Expand detail — the SOURCE
    // NOTE's fields, keyed by the request the button names (a FUNCTION of the
    // id, the F14 rule). r6 is a LEGACY row with no NoteId, so the server
    // returns note:null + a named reason — that state is on camera too.
    // DR-3 (operator 2026-10-27): the department reply a request's status was
    // decided on, read live — Gmail's plain text with the request quoted under
    // it, the shape the card's conversation renderer cleans.
    getDeptRequestReply: function (id) {
      const rows = [].concat(FIXTURES.getDeptRequests.mine || [], FIXTURES.getDeptRequests.incoming || [], FIXTURES.getDeptRequests.allOpen || [], FIXTURES.getDeptRequests.recentResolved || []);
      const r = rows.filter(function (x) { return String(x.requestId) === String(id); })[0];
      if (!r) return { error: 'Request not found.' };
      if (!(r.repliedAt || r.replyVerdict || r.resolvedVia === 'reply')) return { requestId: r.requestId, reply: null, reason: 'No reply from the department in the thread yet.' };
      return { requestId: r.requestId, reply: { from: r.resolvedBy || 'Priya Raman', at: r.repliedAt || 'Oct 27, 2026 10:15 AM', verdict: r.replyVerdict || 'resolved',
        body: ['Is this the patient with the order from the 2nd, or the one from last month? The account shows two', 'open orders and I want to close the right one.', '',
          'Thanks,', 'Priya Raman', 'Billing Specialist', 'UniversalMed Supply', '*P:* 972-555-0100 Ext. 210 <(972)%20555-0100>', '',
          'On Mon, Oct 27, 2026 at 8:30 AM ' + (r.byName || 'Nina Patel') + ' <', 'agent@example.com> wrote:', '',
          '> ' + (r.label || 'Close Order') + ' · ' + (r.patientTrx || ''), '>', '> Please close the order and confirm.', '>',
          '> The documents accompanying this transmission contain confidential', '> information belonging to the sender.'].join('\n') } };
    },
    getDeptRequestDetail: function (id) {
      const rows = [].concat(FIXTURES.getDeptRequests.mine || [], FIXTURES.getDeptRequests.incoming || [], FIXTURES.getDeptRequests.allOpen || [], FIXTURES.getDeptRequests.recentResolved || []);
      const r = rows.filter(function (x) { return String(x.requestId) === String(id); })[0];
      if (!r) return { error: 'Request not found.' };
      const base = { requestId: r.requestId, label: r.label, patientTrx: r.patientTrx || '', byName: r.byName, toDept: r.toDept, note: null, reason: '', status: r.status, comments: (FIXTURES._drComments || {})[id] || [] };
      if (!r.patientTrx) { base.reason = 'This request predates note linking — open the sender\'s notes for the date instead.'; return base; }
      base.note = { callback: '(555) 201-4477', caller: 'Rosa Delgado', relationship: 'Daughter',
        patientAndTrx: r.patientTrx, issue: 'Patient has not received the replacement cushion ordered on the 2nd; tracking shows delivered.',
        transferredTo: '', resolution: 'Asked ' + r.toDept + ' to confirm the carrier scan and **re-ship if not located by Friday**.',
        dateLocal: daysAgo(1) };
      return base;
    },
    // DR1 (operator 2026-11-09): the manager's audit list — a function of the
    // range (the server's default when it is blank), every request in it with
    // its CRM mark; and the CRM mark's write, which the next read reflects
    // (INV-185 — a fixture mirrors the server). Fictional patients.
    getDeptRequestAudit: function (opts) {
      const o = opts || {};
      const to = o.to || daysAgo(0), from = o.from || daysAgo(29);
      if (!FIXTURES._drAuditRows) {
        const mk = function (id, d, hm, type, dept, trx, by, status, extra) {
          const iso = daysAgo(d) + ' ' + hm;
          return Object.assign({ requestId: id, createdMs: new Date(daysAgo(d) + 'T' + hm + ':00').getTime(), createdIso: iso,
            createdAt: iso, type: type, toDept: dept, byName: by, patientTrx: trx, status: status, resolvedMs: null, resolvedAt: '', resolvedIso: '',
            resolvedBy: '', resolvedVia: '', threadTracked: true, crmChecked: false, crmBy: '', crmAtMs: null, urgent: id === 'a1' || id === 'a4' }, extra || {});
        };
        FIXTURES._drAuditRows = [
          mk('a1', 0, '09:12', 'Close Order', 'Eligibility MM&R', 'Maria Delgado · TRX 48211', 'Avery Blake', 'open'),
          mk('a2', 1, '15:40', 'Close Order', 'Eligibility MM&R', 'J. Rivera · TRX 47790', 'Nina Patel', 'resolved',
            { resolvedAt: daysAgo(1) + ' 16:05', resolvedIso: daysAgo(1) + ' 16:05', resolvedBy: 'priya@umsupply.com', resolvedVia: 'email', crmChecked: true, crmBy: 'avery@umsupply.com', crmAtMs: Date.now() - 3600000 }),
          mk('a3', 2, '10:02', 'Verified Shipping', 'Shipping', 'K. Osei · TRX 48044', 'Sam Ortiz', 'resolved',
            { resolvedAt: daysAgo(2) + ' 13:30', resolvedIso: daysAgo(2) + ' 13:30', resolvedBy: 'Shipping desk', resolvedVia: 'reply' }),
          mk('a4', 4, '11:20', 'OOP Order', 'Billing, Shipping', 'L. Chen · TRX 47502', 'Avery Blake', 'open'),
          mk('a5', 6, '14:45', 'Close Order', 'Eligibility MM&R', 'R. Haddad · TRX 46610', 'Leo Kim', 'resolved',
            { resolvedAt: daysAgo(5) + ' 09:10', resolvedIso: daysAgo(5) + ' 09:10', resolvedBy: 'nina@umsupply.com', resolvedVia: 'app', threadTracked: false }),
        ];
      }
      const rows = FIXTURES._drAuditRows.filter(function (r) { return r.createdIso.slice(0, 10) >= from && r.createdIso.slice(0, 10) <= to; });
      const types = {}, depts = {};
      rows.forEach(function (r) { types[r.type] = 1; String(r.toDept).split(',').forEach(function (d) { depts[d.trim()] = 1; }); });
      return { from: from, to: to, rows: rows, types: Object.keys(types).sort(), departments: Object.keys(depts).sort(),
        truncated: false, max: 2000, crmTruncated: false };
    },
    setDeptRequestCrmCheck: function (id, checked) {
      const r = (FIXTURES._drAuditRows || []).filter(function (x) { return x.requestId === id; })[0];
      if (!r) return { success: false, error: 'Request not found.' };
      r.crmChecked = checked === true; r.crmBy = 'avery@umsupply.com'; r.crmAtMs = Date.now();
      return { success: true, requestId: id, checked: r.crmChecked, by: r.crmBy, atMs: r.crmAtMs };
    },
    getDeptRequests: { isManager: true, myDepts: ['Billing'],
      mine: [
        { requestId: 'r1', toDept: 'Shipping', label: 'Verified Shipping', patientTrx: 'Maria Delgado · TRX 48211', createdAt: daysAgo(0) + ' 09:12', createdMs: new Date(daysAgo(0) + 'T09:12:00').getTime(), byName: 'Avery Blake', status: 'open', urgent: true, elapsedMin: 72, elapsedWallMin: 190, slaBusiness: true, slaStatus: 'ontime', slaDays: 2 },
        { requestId: 'r2', toDept: 'Billing', label: 'Close Order', patientTrx: 'J. Rivera · TRX 47790', createdAt: daysAgo(2) + ' 10:40', createdMs: new Date(daysAgo(2) + 'T10:40:00').getTime(), byName: 'Avery Blake', status: 'open', elapsedMin: 1102, elapsedWallMin: 2900, slaBusiness: true, slaStatus: 'overdue', slaDays: 1 },
        { requestId: 'r3', toDept: 'Resupply', label: 'Repeat Resupply', patientTrx: 'K. Osei · TRX 48044', createdAt: daysAgo(1) + ' 14:05', createdMs: new Date(daysAgo(1) + 'T14:05:00').getTime(), byName: 'Avery Blake', status: 'open', elapsedMin: 551, elapsedWallMin: 1450, slaBusiness: true, slaStatus: 'atrisk', slaDays: 2 },
        { requestId: 'r4', toDept: 'Billing', label: 'OOP Order', patientTrx: 'L. Chen · TRX 47502', createdAt: daysAgo(3) + ' 11:20', createdMs: new Date(daysAgo(3) + 'T11:20:00').getTime(), byName: 'Avery Blake', status: 'resolved', elapsedMin: 84, elapsedWallMin: 220, slaBusiness: true, resolvedBy: 'sam@umsupply.com', resolvedVia: 'email' },
        // Note #3 (2026-09-10): an in-app "Mark resolved" is NOT a timed reply —
        // the server ships null minutes + resolvedVia:'app' so the card reads
        // "marked in app" and the KPI median skips it. On camera in deptreq-*.
        { requestId: 'r7', toDept: 'Shipping', label: 'Verified Shipping', patientTrx: 'P. Nguyen · TRX 47311', createdAt: daysAgo(5) + ' 15:02', createdMs: new Date(daysAgo(5) + 'T15:02:00').getTime(), byName: 'Avery Blake', status: 'resolved', elapsedMin: null, elapsedWallMin: null, slaBusiness: true, resolvedBy: 'avery@umsupply.com', resolvedVia: 'app' },
        // 22post D: resolved by the department's own REPLY — timed, credited to the replier.
        { requestId: 'r8', toDept: 'Resupply', label: 'Repeat Resupply', patientTrx: 'D. Park · TRX 48102', createdAt: daysAgo(1) + ' 09:40', createdMs: new Date(daysAgo(1) + 'T09:40:00').getTime(), byName: 'Avery Blake', status: 'resolved', elapsedMin: 185, elapsedWallMin: 185, slaBusiness: true, resolvedBy: 'Dana Whitfield', resolvedVia: 'reply', threadTracked: true, replyVerdict: 'resolved', repliedAt: daysAgo(1) + ' 12:45', resolvedMs: new Date(daysAgo(1) + 'T12:45:00').getTime() }],
      incoming: [
        { requestId: 'r5', toDept: 'Billing', label: 'Close Order', patientTrx: 'S. Alvarez · TRX 48230', createdAt: daysAgo(0) + ' 08:30', createdMs: new Date(daysAgo(0) + 'T08:30:00').getTime(), byName: 'Nina Patel', status: 'open', elapsedMin: 122, elapsedWallMin: 320, slaBusiness: true, slaStatus: 'ontime', slaDays: 1,
          // 22post D: the department replied with a question — still open, flagged for a look.
          threadTracked: true, replyVerdict: 'needs-look', repliedAt: daysAgo(0) + ' 10:15', repliedMs: new Date(daysAgo(0) + 'T10:15:00').getTime(),
          // E4 (cycle 25, ST1): WHY the check held it back — the server's label, never the reply.
          replyReason: 'question', replyReasonLabel: 'the reply asks a question' }],
      // 22post D: requests the caller may reopen (not their own), resolved in the last reopenDays.
      recentResolved: [
        { requestId: 'r9', toDept: 'Billing', label: 'OOP Order', patientTrx: 'T. Okafor · TRX 48170', createdAt: daysAgo(1) + ' 13:10', createdMs: new Date(daysAgo(1) + 'T13:10:00').getTime(), byName: 'Sam Ortiz', status: 'resolved', elapsedMin: 95, elapsedWallMin: 95, slaBusiness: true, resolvedBy: 'Priya Raman', resolvedVia: 'reply', threadTracked: true, replyVerdict: 'resolved', repliedAt: daysAgo(1) + ' 14:45', resolvedMs: new Date(daysAgo(1) + 'T14:45:00').getTime(), slaDays: 1 }],
      recentResolvedTotal: 1, reopenDays: 7,
      // 28post Batch A: days before an unanswered request closes, and the caller's own closed lately.
      autoCloseDays: 30, closedMineTotal: 1, closedMine: [
        { requestId: 'rc1', toDept: 'Shipping', label: 'Verified Shipping', patientTrx: 'R. Banks · TRX 46810', createdAt: daysAgo(33) + ' 09:30', createdMs: new Date(daysAgo(33) + 'T09:30:00').getTime(), byName: 'Avery Blake', status: 'resolved',
          elapsedMin: null, elapsedWallMin: null, slaBusiness: true, resolvedVia: 'expired', resolvedBy: 'Team Tools (automatic)', resolvedAt: daysAgo(2) + ' 02:05', resolvedMs: new Date(daysAgo(2) + 'T02:05:00').getTime(), threadTracked: true, closesInDays: null }],
      allOpen: [
        // r6 is a LEGACY row (no patientTrx) — the subject renders the label alone.
        { requestId: 'r6', toDept: 'Resupply', label: 'Repeat Resupply', createdAt: daysAgo(4) + ' 09:00', createdMs: new Date(daysAgo(4) + 'T09:00:00').getTime(), byName: 'Leo Kim', status: 'open', closesInDays: 3, elapsedMin: 2204, elapsedWallMin: 5800, slaBusiness: true, slaStatus: 'overdue', slaDays: 2 }],
      truncated: false, mineTotal: 6, incomingTotal: 1, allOpenTotal: 1, listCap: 100,
      // 22post A-7: a manager's summary cards are team-wide (drTeamKpis_'s shape).
      teamKpis: { open: 5, overdue: 2, resolved: 16, total: 23, unanswered: 2, medianMin: 220, manualCount: 3 },
      deptStats: [{ dept: 'Billing', open: 2, resolved: 14, overdueOpen: 1, unanswered: 2, slaDays: 1, avgMinutes: 340, medianMinutes: 220, manualResolved: 3, untrackedResolved: 2, timed: 9 }] },
    // E4 (cycle 25, ST1): drReplyReviewReport_'s rows — a rule people mostly
    // override (amber), one they back, and one with no answers yet.
    getDeptReplyReviewStats: { days: 90, flagOn: true, rows: [
      { reason: 'ack', label: 'the reply only acknowledges the email', waiting: 1, resolved: 6, open: 2, answered: 8, overridePct: 75 },
      { reason: 'question', label: 'the reply asks a question', waiting: 2, resolved: 1, open: 9, answered: 10, overridePct: 10 },
      { reason: 'unattributed', label: 'the thread is shared with another request and the reply does not name this one', waiting: 1, resolved: 0, open: 0, answered: 0, overridePct: null }] },
    // FW6 (cycle 26): Team Training (Training → Team Training). The view had no
    // fixture for any of its three reads, so it was never photographed. Shapes
    // are the server's own — a pin drives getTrainingDashboard, getQuizzes and
    // trainQuizAnalytics_ and compares their keys with these (INV-185).
    // On camera: a done, a pending and an overdue cell; a quiz with attempts;
    // a rep waiting out the retry limit; an analytics row with no attempts yet.
    getTrainingDashboard: {
      items: [
        { key: 'kb:kb-1', itemType: 'kb', itemId: 'kb-1', title: 'HIPAA refresher', assigned: 3, done: 1, overdue: 1 },
        { key: 'quiz:quiz-1', itemType: 'quiz', itemId: 'quiz-1', title: 'CPAP resupply quiz', assigned: 3, done: 1, overdue: 0 }],
      reps: [
        { id: 'E-1002', name: 'Avery Blake', items: { 'kb:kb-1': 'done', 'quiz:quiz-1': 'done' }, attempts: { 'quiz:quiz-1': 2 } },
        { id: 'E-1104', name: 'Leo Kim', items: { 'kb:kb-1': 'overdue', 'quiz:quiz-1': 'pending' }, attempts: { 'quiz:quiz-1': 3 } },
        { id: 'E-1077', name: 'Sam Ortiz', items: { 'kb:kb-1': 'pending', 'quiz:quiz-1': 'pending' }, attempts: {} }],
      assignments: [
        { assignId: 'as-2', itemType: 'quiz', itemId: 'quiz-1', title: 'CPAP resupply quiz', empId: '*', empLabel: 'All employees', assignedBy: 'manager@example.com', assignedAt: ts(daysAgo(3), '09:05:00'), dueDate: daysAgo(-6) },
        { assignId: 'as-1', itemType: 'kb', itemId: 'kb-1', title: 'HIPAA refresher', empId: '*', empLabel: 'All employees', assignedBy: 'manager@example.com', assignedAt: ts(daysAgo(9), '09:00:00'), dueDate: daysAgo(2) }],
      locked: [{ empId: 'E-1104', empName: 'Leo Kim', quizId: 'quiz-1', title: 'CPAP resupply quiz', retryAtMs: Date.now() + 5 * 3600000, retryLabel: 'tomorrow, 9:15 AM' }],
      maxAttempts: 3, lockHours: 24 },
    getQuizzes: { quizzes: [
      { quizId: 'quiz-1', title: 'CPAP resupply quiz', kbItemId: 'kb-1', passPct: 80, questionCount: 2, questions: [
        { q: 'How often is a CPAP mask cushion resupplied?', options: ['Every month', 'Every three months', 'Once a year'], correct: [0] },
        { q: 'Which of these needs a new prescription?', options: ['A filter', 'A pressure change'], correct: [1] }] },
      { quizId: 'quiz-2', title: 'Wheelchair intake quiz', kbItemId: '', passPct: 70, questionCount: 1, questions: [
        { q: 'A power chair order starts with…', options: ['A mobility evaluation', 'A delivery date'], correct: [0] }] }] },
    getQuizAnalytics: { quizzes: [
      { quizId: 'quiz-1', title: 'CPAP resupply quiz', passPct: 80, attemptCount: 5, repsAttempted: 2, repsPassed: 1, passRate: 50, avgScore: 68, avgAttemptsPerRep: 2.5 },
      { quizId: 'quiz-2', title: 'Wheelchair intake quiz', passPct: 70, attemptCount: 0, repsAttempted: 0, repsPassed: 0, passRate: null, avgScore: null, avgAttemptsPerRep: null }] },
    getMyTraining: { items: [
      { itemId: 'kb-1', title: 'HIPAA refresher', type: 'article', itemType: 'kb', status: 'pending', dueDate: daysAgo(-6), assignedAt: ts(daysAgo(3), '09:00:00'), attempts: 0 },
      { itemId: 'quiz-1', title: 'CPAP resupply quiz', type: 'quiz', itemType: 'quiz', status: 'done', quiz: { questionCount: 5, passPct: 80 }, attempts: 2, completedAt: ts(daysAgo(1), '11:00:00') }] },
    // Pilot round 2 — the pending payload carries `claim` per item (shape
    // {by, assignedBy, atMs} — Code.js getSpanishInboxPending) + `members` +
    // `self`. All THREE claim states are on camera: unclaimed (Claim button),
    // claimed-by-other (name pill + manager Release/Assign), claimed-by-you
    // ("you" pill). The fixture predating these fields was the round-2 block's
    // named INV-185 gap.
    // QA module Phase 1 (2026-08-27). Shape mirrors getQaQueue's return block
    // (INV-185): base {members, self, isManager, folderConfigured} +
    // {recordings, total, cap}. All three status tones + an assigned-to-you
    // and an assigned-to-other pill are on camera; one card carries a
    // comment count.
    getQaQueue: (function () {
      // PR 5 — the queue is coverage-first: the period arithmetic and the
      // coverage join are the VERBATIM server copies above (INV-185); the
      // fixture supplies recordings + cards and lets the join produce rows.
      // Deliberate variety: a rep at target in two periods at 4.5+ (eligible
      // for exemption), an EXEMPT rep, a zero-sampled rep (not started), a
      // short rep whose only card is low (short · low), a SKIPPED recording
      // with its reason, an UNATTRIBUTED recording, and an in-review one.
      var opts = qaPeriodOptions_(todayIso);
      var period = opts[0].key, prev = qaPrevPeriod_(period);
      var prevYmd = qaPeriodBounds_(prev).end;
      var ms = function (ymd, h) { return new Date(ymd + 'T' + (h || '15') + ':00:00Z').getTime(); };
      var criteria = [
        { key: 'greeting',      label: 'Greeting & opening' },
        { key: 'communication', label: 'Communication & tone' },
        { key: 'accuracy',      label: 'Accuracy & process' },
        { key: 'resolution',    label: 'Resolution & next steps' },
        { key: 'compliance',    label: 'Compliance (verification, disclosures)' },
      ];
      var self = 'teamtools@umsupply.com';
      var recs = [], cards = [];
      var rec = function (id, name, ymd, status, assignee, agent, agentEmpId, extra) {
        var r = { fileId: id, name: name, sizeBytes: 6291456, mime: 'audio/mpeg', createdMs: ms(ymd), createdYmd: ymd,
          status: status, statusMs: status === 'done' ? ms(ymd, '18') : 0, assignee: assignee || '',
          url: 'https://drive.google.com/file/d/' + id + '/view', agent: agent || '', agentEmpId: agentEmpId || '',
          sharedMs: 0, durationSec: 0, skipReason: '', comments: 0, manual: false, uploaded: false,
          label: '', audioRemovedMs: 0, audioEnds: null, deletedMs: 0 };   // 26post QA-R2; deletedMs R6 (a deleted one never reaches the list)
        Object.keys(extra || {}).forEach(function (k) { r[k] = extra[k]; });
        recs.push(r); return r;
      };
      var card = function (fileId, empId, name, ratings, ymd) {
        cards.push({ scorecardId: 'sc-' + cards.length, fileId: fileId, empId: empId, name: name, ratings: ratings, notes: '', createdMs: ms(ymd, '19') });
      };
      // David — 3 done this period + 3 done last period, all 4.5+ (eligible).
      for (var i = 0; i < 3; i++) {
        var a = rec('qaFileDavid' + i + 'now', prefixDate(todayIso) + ' inbound 555-020' + i + '.mp3', todayIso, 'done', 'qa.reviewer@umsupply.com', 'David Dhruv Mishra', 'E-1093', { durationSec: 420 + i * 95 });
        card(a.fileId, 'E-1002', 'QA Reviewer', { greeting: 5, communication: 5, accuracy: 4, resolution: 5, compliance: 5 }, todayIso);
        var b = rec('qaFileDavid' + i + 'prev', prefixDate(prevYmd) + ' inbound 555-030' + i + '.mp3', prevYmd, 'done', 'qa.reviewer@umsupply.com', 'David Dhruv Mishra', 'E-1093', { durationSec: 380 + i * 60 });
        card(b.fileId, 'E-1002', 'QA Reviewer', { greeting: 5, communication: 4, accuracy: 5, resolution: 5, compliance: 5 }, prevYmd);
      }
      // Maria — 1 of 3 done this period, and it scored low (short · low).
      var mc = rec('qaFileCccccccc3', prefixDate(todayIso) + ' close order review.wav', todayIso, 'done', 'qa.reviewer@umsupply.com', 'Maria Garcia', 'E-1091', { mime: 'audio/wav', sizeBytes: 28311552, comments: 5, sharedMs: Date.now() - 86400000, durationSec: 611 });
      card(mc.fileId, 'E-1002', 'QA Reviewer', { greeting: 3, communication: 3, accuracy: 3, resolution: 4, compliance: 3 }, todayIso);
      // Ana — in review only (not started this period); the open detail scenario.
      rec('qaFileBbbbbbbb2', prefixDate(todayIso) + ' resupply follow-up.mp3', todayIso, 'in_review', self, 'Ana Reyes', 'E-1088', { sizeBytes: 11534336, comments: 3, durationSec: 542 });
      // Unattributed + new (the Unattributed warn cell); skipped with a reason.
      rec('qaFileAaaaaaaa1', prefixDate(todayIso) + ' inbound 555-0141.mp3', todayIso, 'new', '', '', '');
      rec('qaFileEeeeeeee5', prefixDate(todayIso) + ' inbound 555-0199.mp3', todayIso, 'skipped', self, '', '', { skipReason: 'Test call from the internal extension — no patient on the line.' });
      recs.sort(function (x, y) { return y.createdMs - x.createdMs; });
      var agentOptions = ['Ana Reyes', 'David Dhruv Mishra', 'Maria Garcia', 'Sofia Nguyen'];
      var exemptions = {}; exemptions['sofia nguyen|' + period] = true;
      var coverage = qaCoverageRows_(recs, qaLatestScorecards_(cards), agentOptions, period, 3, exemptions, prev);
      // 26post QA-R2 — three dropped-in recordings on an extension two people
      // have held (invented names and numbers): two the call report settles,
      // one it does not, each shown under its built name; and one whose audio
      // the clean-up has removed.
      var upName = function (n) { return 'ipbx.example.callrecording.users.412.179563822823' + n + '-1793168132600-+1555010012' + n + '-x412u1_E-99' + n; };
      var who = ['Ana Reyes', 'Jordan Blake'];
      // X3 — the day each one's audio goes: far off, in its last week, tonight.
      var up0 = rec('upl-00000000000000000000000000000001', upName(1), todayIso, 'new', '', '', '', { uploaded: true, url: '', durationSec: 734,
        label: 'Nov 25, 2026 \u00b7 2:23 PM \u2014 extension 412 \u00b7 (555) 010-0121 \u00b7 12 min', audioEnds: audioEnds(41, 90, 'added'), choices: { ext: '412', names: who, suggested: 'Ana Reyes', basis: 'calls' } });
      var up1 = rec('upl-00000000000000000000000000000002', upName(2), todayIso, 'new', '', '', '', { uploaded: true, url: '', durationSec: 301,
        label: 'Nov 25, 2026 \u00b7 3:05 PM \u2014 extension 412 \u00b7 (555) 010-0122 \u00b7 5 min', audioEnds: audioEnds(4, 90, 'added'), choices: { ext: '412', names: who, suggested: 'Ana Reyes', basis: 'calls' } });
      var up2 = rec('upl-00000000000000000000000000000003', upName(3), prevYmd, 'new', '', '', '', { uploaded: true, url: '',
        label: 'Oct 28, 2026 \u00b7 10:41 AM \u2014 extension 412 \u00b7 (555) 010-0123', audioEnds: audioEnds(0, 90, 'added'), choices: { ext: '412', names: who, suggested: '', basis: '', why: 'several', outbound: true } });
      rec('upl-00000000000000000000000000000004', upName(4), prevYmd, 'done', 'qa.reviewer@umsupply.com', 'Ana Reyes', 'E-1041', { uploaded: true, url: '', durationSec: 512,
        label: 'Oct 2, 2026 \u00b7 9:12 AM \u2014 Ana Reyes (x412) \u00b7 (555) 010-0124 \u00b7 9 min', audioRemovedMs: Date.now() - 3 * 86400000 });
      return {
        members: ['qa.reviewer@umsupply.com', self],
        self: self, isManager: true, folderConfigured: true, driveSync: 'ok',
        upload: { partBytes: 3145728, maxBytes: 41943040 },   // 26post QA-R1
        keep: { reviewed: 30, unreviewed: 90 },               // 26post QA-R2
        attribution: { note: '', groups: [
          { ext: '412', names: who, suggested: 'Ana Reyes', basis: 'calls', fileIds: [up0.fileId, up1.fileId], total: 2, fromMs: up0.createdMs, toMs: up1.createdMs, why: {}, outbound: true },
          // Cycle 28 F52: a group nobody is suggested for says why (here: both took calls that day).
          { ext: '412', names: who, suggested: '', basis: '', fileIds: [up2.fileId], total: 1, fromMs: up2.createdMs, toMs: up2.createdMs, why: { several: 1 }, outbound: true } ] },
        agentOptions: agentOptions, criteria: criteria,
        period: period, periodOptions: opts, target: 3, todayYmd: todayIso,
        periodEnd: qaPeriodBounds_(period).end,
        nextPeriod: qaNextPeriod_(period), nextPeriodLabel: qaPeriodLabel_(qaNextPeriod_(period)),
        recordings: recs, total: recs.length, cap: 200,
        coverage: coverage,
      };
    })(),
    // QA Phase 2 — per-agent stats (shape mirrors getQaStats' return block:
    // agents rows from qaStatsAggregate_ incl. the visible '(unassigned)'
    // bucket and a null per-criterion average rendering as an em dash).
    getQaStats: {
      agents: [
        { agent: 'Maria Garcia', recordings: 4, reviewed: 3, scorecards: 3, avgScore: 4.3,
          perCriterion: { greeting: 4.7, communication: 4.3, accuracy: 4, resolution: 4.3, compliance: 4.5 } },
        { agent: 'Ana Reyes', recordings: 3, reviewed: 1, scorecards: 1, avgScore: 3.8,
          perCriterion: { greeting: 4, communication: 3.5, accuracy: 4, resolution: null, compliance: 3.5 } },
        { agent: '(unassigned)', recordings: 2, reviewed: 0, scorecards: 0, avgScore: null,
          perCriterion: { greeting: null, communication: null, accuracy: null, resolution: null, compliance: null } },
      ],
      criteria: [
        { key: 'greeting',      label: 'Greeting & opening' },
        { key: 'communication', label: 'Communication & tone' },
        { key: 'accuracy',      label: 'Accuracy & process' },
        { key: 'resolution',    label: 'Resolution & next steps' },
        { key: 'compliance',    label: 'Compliance (verification, disclosures)' },
        // Rubric types (2026-09-04): a Yes/No check and a dropdown ride the
        // same list; `type` is present ONLY when not scale (the server's
        // canonical shape), `options` only for choice.
        { key: 'verified-id',   label: 'Verified two identifiers', type: 'check' },
        { key: 'outcome',       label: 'Call outcome', type: 'choice', options: ['Resolved', 'Escalated', 'Callback scheduled'] },
      ],
      totalRecordings: 9, totalScorecards: 4, older: null,
      // Phase 3 — calibration rows (qaCalibration_ shape: recordings scored by
      // 2+ reviewers, spread desc, per-reviewer means + widest criterion gap).
      calibration: [
        { fileId: 'qaFileCccccccc3', name: '2026-08-22 close order review.wav',
          reviewers: [{ name: 'QA Reviewer', avg: 4.6 }, { name: 'Team Tools', avg: 3.4 }],
          spread: 1.2, maxCritSpread: 2, maxCritKey: 'compliance' },
        { fileId: 'qaFileBbbbbbbb2', name: '2026-08-25 resupply follow-up.mp3',
          reviewers: [{ name: 'QA Reviewer', avg: 4 }, { name: 'Team Tools', avg: 3.8 }],
          spread: 0.2, maxCritSpread: 1, maxCritKey: 'communication' },
      ],
    },
    // QA detail fixtures (follow-on 2026-08-28 — the standing "detail needs
    // chunked audio the mock cannot serve" gap, closed): ONE chunk of a real
    // 1-second 8 kHz 8-bit WAV (generated tone with a fade, so Chromium
    // decodes it and the Phase-2 waveform renders real shape). Shapes mirror
    // the server return blocks (INV-185): qaGetAudioChunk {success, b64,
    // chunkIndex, chunks, size, mime}; qaListComments {comments[],
    // canModerate}; qaListScorecards {scorecards[], criteria, selfEmpId}.
    qaGetAudioChunk: { success: true, b64: 'UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAB/f39/f39/f39/fn5+fn5+fn5+f39/f39/f39/fn5+fX19fn5+f3+AgICAgH9/fn59fX19fX1+f4CAgYGBgIB/fn19fHx8fH1+f4CBgYKBgYB/fn18fHt7fHx9f4CBgoKCgoGAfn18e3p6e3x9foCBgoODg4KAf318e3p6ent8foCBg4OEg4KBf318enl5eXp8foCBg4SEhIOCgH58enl4eXp7fX+Bg4WFhYSCgH58enh4eHl6fX+Bg4WGhoWDgX58eXh3d3h6fH+BhIWGhoaEgn98eXd2dnd5e36BhIaHh4aFgn98eXd2dXZ4en2BhIaHiIeGg4B9end1dXV3eX2Ag4aIiYiHhIF9end1dHR2eXyAg4aIiYmIhYJ+end1c3R1eHt/g4aJioqJhoJ/e3d0c3N0d3p+goaJiouJh4N/e3d0cnJzdXl9goaJi4uKiISAfHd0cnFydHh8gYWJi4yLiYaBfHh0cXBxc3d7gIWJjI2MioeCfXh0cXBwcnZ6f4SJjI2Ni4iDfnl0cW9vcXV5f4SJjI6OjImEf3p1cW9ucHN4fYOIjI6PjYqGgHp1cW5ub3J3fIKIjI+Qj4uHgXt2cW5tbnF1e4GHjI+QkI2Ignx2cW5sbXB0eoCGjI+RkY6KhH13cm5sbG5zeX+Gi4+Sko+LhX54cm5ra21xd36Fi4+SkpCMh4B5c25ramxwdn2Eio+Sk5KOiIF6c25qaWtvdHuCiY+TlJOPiYN7dG5qaWptc3qBiI+TlZSQi4R8dW9qaGlscXiAiI6TlZWSjYZ+dm9qaGhrcHd+ho2TlpaTjod/d3BqZ2dpbnV9hY2SlpeUkImBeHFrZ2ZobXN7hIySlpeWkYuCenJrZ2Vna3J6gouSlpiXk4yEe3NsZ2VmaXB4gYqRlpmYlI6GfXRsZ2RkaG52f4iQlpmZlpCIfnVtZ2RkZ2x0foePlpmal5GKgHduZ2NjZWtzfIaOlZqbmZOLgnhvaGNiZGlxeoSNlZqcmpWNhHpwaWNhY2dveIKMlJqcm5ePhnxyaWNhYWZtdoCLk5qdnJiRiH5zamRgYGRrdH+JkpmdnZqTin91a2RgX2Jpcn2HkZmdnpuVjIJ3bWVgXmFncHqGkJidn52XjoR4bmVgXmBlbniEjpedoJ6ZkIZ6b2ZgXV5jbHaCjZadoJ+akoh8cWdgXV1ianSAi5WdoaCclYp+c2hhXFxgZ3J9iZScoaGel4yBdWphXFteZW97h5OboaKfmY+Dd2tiXFpdY215hZGboaOhm5GFeW1jXFpbYWt2g4+ZoaSinZOIe29kXVlaX2h0gY2YoKSjnpaKfXFlXVlZXmZyf4uXoKSkoJiNgHNnXllYXGRvfImVn6SlopqPgnVoX1lXWmJteoeUnqSmo5yShXdqYFlWWWBqd4WSnaSnpZ6Uh3lsYVlWV11odIKQm6SnpqGXinxuYlpVVlxlcoCOmqOop6KZjX5wZFpVVVpjb32MmKKoqaScj4FzZVtVVFhgbHqJl6GoqaaekoR1Z1xVU1ZeaniHlaCoqqiglYd4aV5WU1VcZ3WEk5+nq6mil4p6bF9WUlNaZHKBkJ2mq6qkmox9bmFXUlJYYm9+jpumq6ymnY+AcGJYUlFWX2x8i5qlq6yon5KDc2RZUlBUXWl5iZijq62qopWGdmdaUk9SWmZ2hpWiq66spJiJeWlcU09RWGRzg5Ogqq6tppuMe2tdU05PVmFwgJCfqa+uqJ6Pf25fVE5OVF5sfY6dqK+vqqCSgnFhVU5NUltpeoubp66wrKOVhXRkV09MUFlmd4iYpa6xrqaYiHdmWE9MTlZjc4WWpK2ysKibi3ppWlBLTVRgcIKToq2ysaqej31rXFFLS1JdbX+QoKyysqyhkoBuXlJLSk9aanuNnqqys6+klYRxYVNLSU5YZniKm6mxtLCnmId0Y1VMSUxVY3SHmaextbKpnIp4ZldNSEpSYHGElqWwtbSsn457aVlNSElQXW2Ak6OvtbWuopF+bFtPSEdOWmp9kKGutbawpZWCb11QSEZMV2Z5jZ6stbeyqJiGcmBSSEZKVGN2iZyrtLi0q5yJdmNTSUVIUWByhpmps7i2rZ+NeWZWSkVGTlxugpamsri3sKKRfWlYS0VFTFlrf5Kksbi5sqaUgGxaTUVESlZne4+hsLi6tKmYhHBdTkVDSFNjd4yfrri7tqybiHNgUEZCRlBgc4icrLe7uK6fjHdjUkdCRE1cb4SZqra7urGjkHtmVEhCQktZa4CVp7W7u7Smk35qV0lCQUhVaH2SpbO7vLapl4JtWktCQEZSZHmOorG7vbism4ZxXU1CP0RPYHWKn6+6vrqvn4p1YE9DP0JMXHGHnK25vryyo454Y1FEP0BJWW2DmKu4v761ppJ8Z1RGPz9HVWl/lai2vr+4qpaBalZHPz5EUmV6kaW1vsC6rZqFblpJPz1CTmF2jaKzvcG8sJ6Jcl1LQDxAS11yiZ+wvMG+s6KNdmBOQTw+SFluhZuuu8HAtqaRemRQQjw9RVVqgZerusHBuaqVfmdTRDw7Q1FlfJSouMHCu62ag2tWRjw6QE5heJCltsHDvrGeh29aSD05PktddIuitMDEwLSijHRdSj45PEdZb4eesb/EwremkHhhTT85O0VVa4Oar73Ew7qqlHxlUEE5OUJRZ3+WrLvExL2tmYFpU0M5OD9OYnqSqLnExr+xnYVtVkU6Nz1KXnaOpbfDxsG0oYpxWkc7NjtHWnGKobXCx8O4pY51Xko8NjlEVmyFnbLAx8W7qZN6Yk09NjdBUmiBma+/x8e+rZd+ZlA/NjY+TmN8lay9x8jAsZyDalNBNzU7Sl94kai7xsnDtaCIbldEODQ5R1tzjKW4xcnFuKWNc1pGOTQ3Q1ZuiKG1xMrHu6mRd15JOjM1QFJpg52ywsrIvq2WfGNMPDQ0PU5lf5ivwMnKwbGbgWdQPjQzOkpgepSrvsnLxLWfhmtTQDUyOEZcdY+ou8jMxriki3BXQzYxNkNXcIukucfMyLyoj3VbRjcxNEBTa4agtsXMyr+slHpfSTkxMjxPZoGbssPMzMKxmX5kTDsxMTpKYnyXr8HLzcW1noNoUD0yMDdHXXeSq7/Lzse4o4htVEAzLzVDWHKNp7zJzsq8p41yWEM0LzI/VG2Jo7nIzsu/rJJ3XEY2LjE8T2iEnrbGzs3DsJd8YUk4Ly85S2N+mrLEzs/GtJyBZU06Ly42R155la7CzdDIuKGGalE8MC00Q1l0kKq/zNDLvKaLb1U/MSwxP1Vvi6a8y9HNwKuQdFlCMywvPFBqhqK5ydHPw6+WeV5GNSwuOUxlgZ21x9HQxrObfmJJNy0sNkdgfJiyxdDRybighGdNOS4rM0Nbd5Ouws/Sy7yliWxSPC8rMD9WcY6pv87Tzr+pjnFWPzAqLjxRbImlvMzT0MOulHdaQzIqLDhNZ4SgucrT0cazmXxfRjQqKzVIYn6btcjS08m3noFkSjYrKjJEXHmWscXS1My7o4dpTjksKTBAV3SRrcLQ1c+/qIxuUzwtKC08U26MqL/P1dHDrZF0Vz8vKCs4TmmHo7zN1dPGspd5XEMxKCo1SWSBn7jL1dTKtpx/YUczKSgyRV58mrTI1NXMuqGEZks2KicvQFl2lLDG09bPv6aKa085KyctPFRxj6vC0dfRwquPcVQ8LCYqOU9riqe/0NfUxrCVdllALiYpNUpmhKK7ztfVyrWafF5EMScnMkZgf523y9bXzbqfgWNIMycmL0FbeZezydXY0L6lh2hMNiglLD1Wc5KvxdTY0sKqjW5ROSolKjlRbo2qwtLZ1MavknNWPSwkKDVMaIelvtDZ1sm0mHlbQS4lJjJHYoGgus7Y2M24nX9gRTAlJS9CXXybtsvX2dC9o4RlSTMmJCw+WHaVssjW2tLBqIprTjYoIyk6UnCQrcXV2tXFrZBwUjopIyc2TWqKqMHT2tfJspV2Vz0rIyUySGWEo77R2tjMt5t8XUEuIyQvRF9/nrnO2drQvKGBYkYwJCMsP1p5mLXL2NvSwKaHZ0ozJSIpO1Rzk7DI19vVxKuNbU83JyEnN09tjavE1dzXyLCTc1Q6KSElM0pnh6bB09zZzLWZeVk+KyIjL0VigaG80dvbz7qefl9DLiIiLEBcfJy4ztrc0r+khGRHMSMhKTxWdpazy9nd1cOpimpMNCUgJzhRcJCvx9fd18evkHBROCcgJTRMaoqpxNXd2cu0lnZWOykgIzBHZISkv9Pd28+5nHxcQCshIS1CXn+fu9Dc3NK9ooFhRC4iICo9WXmZt83b3dXCp4dnSTEjHyc5U3OTssrZ3tfGrY1tTjUkHyQ1Tm2NrcbY3trKspNyUzknHyIxSWeIp8LV3tvOt5l4WD0pHyEtRGGCor7T3t3RvJ9+XkEsIB8qP1t7nLrQ3d7UwaWFZEYvIR4nOlV1l7XN29/XxaqLaUsyIx4lNlBvkbDJ2t/aybCRb1A2JB4iMktpi6rF19/czbWXdVU6Jx4hLkVjhaXB1d/d0bqde1s+KR8fK0Fef5+80t7f1L+igmBDLB8eKDxYeJq4z93g18OoiGZIMCEdJTdScpSzzNvg2ciujmxNMyMdIzNNbI6uyNng28yzlHJSNyUdIS9IZoioxNfg3c+4mnhYOycdHyxCYIKjv9Tf39O9oH9dQCoeHik+Wnudu9He4NbCpoVjRS0fHSY5VXWXts7d4dnGq4tpSjEhHCM1T2+Rscrb4dvKsZFvTzUjHCExSmmLq8bZ4d3Otpd1VTklHB8tRWOFpsLW4N/Su517Wj0oHR4qQF1/oL3U4ODVwKOCYEIrHhwmO1d4mrnQ3uHYxKmIZkcuHxwkNlJylLTN3eHbya6ObEwyIRshMkxsjq7J2+LdzbSUclE2JBwfLkdmiKnF2OHf0bmaeFc7JhweK0JggqPA1eHg1L6gfl0/KR0cJz1ae5270t/h18OmhWNELB4cJThUdZe2z97i2sesi2lJMCAbIjRPb5Gxy9zi3MuxkW9PNCIbIDBJaYusx9ri3s+2l3VUOCQbHixEY4Wmw9fh4NO8nXtaPSccHSk/XX+gvtTg4dbAo4JgQSodHCY6V3iaudHf4tnFqYhmRi4fGyM2UXKUtM3d4tvJr45sTDIhGyEyTGyOr8nb4t3NtJRyUTYjGx8uRmaIqcXZ4t/RuZp4VzolGx0qQWCCo8HW4eHVvqB+XT8oHBwnPFp7nbzT4OLYw6aFY0QsHhskOFR1l7fP3uLax6yLaUkwHxsiNE5vkbHM3eLdzLGRb04zIhsfL0lpi6zH2uLfz7eXdVQ4JBseLERjhabD2OLg07yde1o8JxwcKD9df6C+1eHh1sGjgmBBKh0bJTpXeJq50d/i2cWpiGZGLh4bIzZRcpS0zt7i28qvjmxMMSAbIDFMbI6vydvi3s20lHJRNiMbHy5GZoipxdni39G5mnhXOiUbHSpBYIKjwdbh4dW+oH5dPygcHCc8WnudvNPg4tjDpoVjRCweGyQ4VHWXt8/e4trHrItpSTAgGyI0Tm+Rscvc4tzLsZFvTjQiGyAwSWmLrMfa4t7Pt5d1VDgkGx4sRGOFpsPX4eDTvJ17Wj0nHB0pP11/oL7U4OHWwKOCYEEqHRwmOld4mrnR3+LZxamIZkcuHxsjNlFylLTN3eLbya6ObEwyIRshMkxsjq7J2+LdzbSUclE2IxsfLkdmiKnF2OHf0bmaeFc6JhweK0JggqPA1uHg1L6gfl0/KR0cKD1ae5270t/h18KmhWNELB4cJThUdZe2z97h2cesi2lJMCAbIjRPb5Gxy9zi3MuxkW9PNCIcIDBJaYurx9nh3s+2l3VUOSUcHy1EY4Wmwtfh39K7nXtaPSgdHSlAXX+gvdPf4NXAo4JgQiseHSc7V3iauNDe4djEqIhmRy8gHCQ3UnKUs8zc4drIro5sTDMiHCIzTGyOrsja4dzMs5RyUjckHCAvR2aIqMTX4N7QuJp4VzsnHR8sQmCCo7/U39/TvaB+XUAqHh4pPlp7nbvR3uDWwqWFY0UuIB0mOVV1l7XO3ODYxquLaUoxIh0kNU9vkbDK2uDayrCRb081JB0iMUppi6vG2ODczbWXdVU6Jh0gLkVjhaXB1d/e0bqde1s+KR4fK0Fef5+80t7e1L+igmBDLCAeKDxYeJq4z9zf1sOoiGZIMCEeJjhTcpSyy9vf2cetjmxNNCMeIzRNbI6tx9jf2suylHJTOCYeIjBIZoiow9bf3M63mXhYPCkfIC1DYYKivtPe3dG8n39eQSwgHyo/W3ucudDc3tTApYVkRi8iHyg7VnWWtMzb3tbEqotqSzMjHyU3UHCQr8jZ3tnIr5BwUDcmHyQzS2qKqsTW3trMtJZ2VjsoICIwRmSEpMDT3dvPuZx8W0ArISEtQl5+n7vQ3NzSvaGBYUQuIiAqPll5mbbN2t3UwqeHZ0kyJCAoOVRzk7HJ2N3WxayNbU42JiAmNk5tjazF1t3YybGTc1Q6KCAkMkpnh6fB1NzazLaZeVk+KyEjL0VhgaG90dvbz7qef19DLiIiLEFcfJu4ztrb0r+khGRIMSQhKjxXdpazytjc1MOpimpNNSYhKDlScJCuxtbc1saukHBSOSgiJjVNaoqpwtTb2MqzlnZXPSsiJTJIZYSjvtHa2c23m3xcQS0jJC9EX3+euc7Z2s+8oIFiRjElIyw/WnmYtcvY2tLApodoSzQmIyo8VXOTsMfW2tTDq41tUDgoIyg4UG2Nq8PU2tXHr5JzVTwrIyc1S2iHpb/R2dfKtJh5WkAtJCYyR2KBoLvO2NjNuJ1/YEUwJSUvQ118m7bL19jPvKKEZUk0JyQtP1h2lbHI1dnRwKeKa043KSQrO1Nwj6zE09jTxKyPcFM7KyUpOE5riqfA0djVx7GVdlg/LSUoNEpmhKK8ztfWyrWafF5DMCYnMkZgfp23y9bWzLmfgWNIMygmL0JbeZezyNTXz72kh2hNNykmLT5Wc5KuxNPX0cGpjG5SOywmLDtSboypwdDW0sSuknNXPi4nKjdNaYekvc7W08eyl3lcQzEoKTVJY4GfuMvV1Mq2nH9hRzMpKDJFXnyZtMjT1cy6oYRmSzcqKDBBWnaUr8XS1c6+polsUDosKC4+VXGPqsHQ1dDBqo9xVT4uKC07UGyJpr3N1NHEr5R2WkIxKSs4TGeEobnL09LHs5l8X0Y0Kis1SGJ+m7XI0tPJt56BZEo3LCozRF15lrDF0dPLuqOGaU86LSoxQVh0kazBz9PNvqeMb1Q+LyovPlRvjKe+zdLOwauRdFhBMisuO09qhqK6ytLPxLCWeV1FNCwtOEtlgZ22x9HQxrSbfmJKNy0sNkhgfJixxM/RyLefhGdOOi4sNERbd5Otwc7RyrukiW1SPTAsMkFXco6ovszRzL6ojnJXQTItMT5TbYmkusnQzcGsk3dcRTUtMDtPaISftsfPzsOwmHxhSTcuLzlLY3+assTOzsW0nIFmTTowLzdHX3mVrsHMz8e3oYZrUT4yLzVEWnSQqb7Lzsm6pYtwVkEzLzRBVnCLpbrIzsq9qZB1WkU2LzI+UmuGoLbGzcvArZV6X0g4MDI8TmaBm7PDzMzCsZl/ZEw7MTE6S2J8l67By8zEtJ6DaVE+MzE4R113kqq9yczGt6KIblVBNTE2RFlyjaa6x8zHuqaNcllFNzE1QlVuiKG3xcvIvaqSd15IOTI0P1Jpg52zw8rJv62WfGJMPDM0PU5lfpivwMnJwbGagWdQPzUzO0tgepSrvcjKw7SfhmxUQjYzOUhcdY+nusbJxLejinBYRTg0OEVYcYqitsTJxbmmj3VdSDo0N0JVbIWes8LIxryqk3phTD01NkBRaIGar7/Hx76tl35mUD82Nj5OZHyVq7zGx8Cwm4NqVEI4Nj1LYHiRp7nEx8Gzn4hvWEU6NjtIXHOMo7bCx8K2o4xzXEk8NzpGWG+Hn7PAxsO4p5B4YEw+NzlEVWuDm6++xcS6qpR8ZFBAOTlCUWd/lqy7xMS8rZiBaVNDOjlATmN6kqi4wsS+sJyFbVdGOzk+TF92jqS2wcS/s6CJcVtJPTk9SVtyiaCyv8TAtaOOdl9MPzo8R1hthZyvvcPBt6eSemNQQjs8RVVpgZisusLBuaqWf2hTRDw8Q1JmfJOouMDBu62Zg2xXRz08Qk9ieI+ktb/BvK+dh3BbSj88QU1edIugsr3BvbKgi3RfTUE8QEpbcIecr7vAvrSjj3hjUEM9P0hYbIOYq7m/vrank3xnU0U+P0dVaH+UqLa+vreploFrV0g/PkVSZXqQpLS9vrmsmoVvWktBP0RQYXaMobG7vrqunYhzXk5DP0NOXnOIna65vruwoIx3YlFFQEJMW2+Emau3vbuyo5B7ZlRHQUJKWGuAlai1vLu0ppN+aldJQkJIVmh9kqSyu7u1qZeCbVpMQ0JHU2R5jqGwubu2q5qGcV5PRUJGUWF1ip2tt7u3rZ2KdWJRR0JFT15xhpqqtbq4r6CNeWVUSUNFTVxugpans7m4sKORfWlXS0RFTFlrf5Kksbi4sqWUgGxbTUZFS1dne4+hr7e4s6eXhHBeUEdFSlRkd4udrLW4tKqah3RhUklFSVJhdIeaqbO3taudi3dlVUtGSFFfcISXprG3ta2gjntoWE1HSE9cbYCTo6+2ta6ikX5sW09ISE5aan2QoK20tbCklIJvXlFJSE1YZ3mMnauztbCml4VzYVRLSExWZHaJmqixtLGomol2ZVZNSUxUYnOFl6WvtLKqnIx5aFlOSktTX3CCk6Ous7Krn499a1xRS0tRXW1/kKCrsrKsoZKAbl9TTEtQW2p7jZ2psLKto5SDcmJVTUtQWWd4ipqnr7GupZeGdWVXT0xPWGV1hpekrbGuppmJeGhaUU1PVmJyg5Siq7CvqJyMe2tdU05OVWBvgJGfqa+vqZ6Pfm5fVU9OVF5tfY2cp66vqqCSgnFiV1BPU11qeoqZpayuqqGUhHRlWVFPUltod4eXo6uuq6OWh3doW1NQUlpldISUoKmtq6SZinprXlVRUlhjcoGRnqesq6WbjX1uYFdRUldib3+Om6Wrq6acj4BxY1lTUldgbXyLmaOqq6eekYNzZltUUlZeanmIlqGoqqeflIV2aF1VU1VdaHaFk5+nqqihloh5a19XVFVcZnSDkZ2lqaiimIp8bmFZVFVbZXGAjpqjqKijmY1+cGRbVlVaY299i5ihp6ijm4+Bc2ZcV1ZZYm17iZWgpqeknJGEdmlfWFZZYGt4hpOdpKeknZOGeGthWldZX2l2g5Cbo6aknpWIe25jW1hZXmh0gY6ZoaWkn5aKfXBlXVlZXWZyfouXn6SkoJiMgHNnX1pZXWVwfImVnqOkoJmOgnVqYFtZXGRueoeSnKKjoZqQhHhsYlxaXGJseISQmqCjoZuShnpuZF5bXGJqdoKOmJ+ioZyTiHxxZl9cXGFpdICLlp2hoZyVin5zaGFdXGBocn2Jk5ugoJ2WjIF1a2NeXWBncHuHkZqfoJ2XjoN3bWRfXWBmb3mFj5idn52Yj4V5b2ZgXmBlbXeDjZacn52YkIZ7cWhiX2BkbHaAi5Sbnp2Zkoh+c2pjYGBka3R/iZKZnZ2Zk4p/dWxlYWBjanJ9h5CXnJyalIuBd25mYmFjaXF7hY6WmpyalI2DeXBoY2FjaHB5g4yUmZualY6Fe3JqZGJjaG93gYqSmJqalo+GfXNsZmNkZ252f4mRlpmZlpCIfnVtZ2RkZ211foePlZmZlpGJgHdvaWVkZ2xzfIWNlJeYlpGKgnlxamZlZ2tye4OLkpaYlpKLg3tybGdmZ2txeYKKkJWXlpKMhXx0bWlmZ2tweICIj5SWlpONhn52b2pnZ2pwd3+GjZKVlZOOh393cGtoaGpvdX2FjJGUlZOOiIF5cm1paGpudXyDipCTlJOPiYJ6dG5qaWpudHuCiY6SlJOPioN8dW9ramtuc3mAh42Rk5KPioR9dnFta2tucnh/hoyQkpKPi4V+eHJua2tucnd+hIqPkZGPi4aAeXNvbGxucXd9g4mNkJGPjIeBe3VwbW1ucXZ8goiMj5CPjIeCfHZybm1ucXV7gYaLjo+PjIiDfXdzcG5vcXV6gIWKjY+OjIiDfnl0cW9vcXR5f4SIjI6OjImEf3p1cnBwcXR5foOHi42NjImFgHt2c3FwcXR4fYKGioyNjImFgXx3dHJxcnR4fIGFiYuMi4mGgX15dXNycnR3e4CEiIqLi4mGgn56dnRyc3R3e3+DhomKiomGgn57d3Rzc3R3en6ChYiJioiGg397eHV0dHV3en2BhIeJiYiGg4B8eXZ1dHV3en2AhIaIiIiGg4B9end2dXZ3eXyAg4WHiIeGhIF+e3h3dnZ3eXx/goSGh4eGhIF+e3l3d3d4eXx/gYOFhoaFhIF/fHp4d3d4enx+gIOEhYWFg4F/fXt5eHh4enx+gIKDhIWEg4F/fXt6eXl5enx9f4GDhISEg4GAfnx7enl6enx9f4GCg4ODgoGAfn17enp6e3x9f4CBgoODgoGAfn18e3t7e3x9foCBgYKCgYGAf359fHx7fHx9fn+AgYGBgYCAf359fXx8fH19fn+AgICAgIB/f35+fX19fX1+fn9/f4CAgH9/f35+fn5+fn5+fn9/f39/f39/f35+fn5+fn5+fg==', chunkIndex: 0, chunks: 1, size: 8044, mime: 'audio/wav' },
    qaListComments: {
      comments: [
        { commentId: 'qc-1', empId: 'E-201', name: 'QA Reviewer', atSec: 12, text: 'Verified both identifiers unprompted — strong opening.', createdMs: Date.now() - 172800000, mine: false },
        { commentId: 'qc-2', empId: 'E-100', name: 'Team Tools', atSec: 41, text: 'Recap went by fast here; the patient asked for the tracking number twice.', createdMs: Date.now() - 86400000, mine: true },
      ],
      canModerate: true,
    },
    // QA Log (operator 2026-09-04) — shape mirrors getQaLog's return block +
    // qaLogEntries_'s push literal (INV-185). Two days, a manual (recording-
    // less) entry, a Yes/No + dropdown answer, an unindexed recording.
    getQaLog: (function () {
      var C = [
        { key: 'greeting',      label: 'Greeting & opening' },
        { key: 'communication', label: 'Communication & tone' },
        { key: 'accuracy',      label: 'Accuracy & process' },
        { key: 'resolution',    label: 'Resolution & next steps' },
        { key: 'compliance',    label: 'Compliance (verification, disclosures)' },
        { key: 'verified-id',   label: 'Verified two identifiers', type: 'check' },
        { key: 'outcome',       label: 'Call outcome', type: 'choice', options: ['Resolved', 'Escalated', 'Callback scheduled'] },
      ];
      var mk = function (o) {
        return Object.assign({ scorecardId: 'sc-' + o.fileId, agentEmpId: '', recordingLabel: '', recordingStatus: 'done', recordingCreatedMs: o.createdMs - 3600000,
          manual: false, deleted: false, indexed: true, reviewerEmpId: 'E-100', reviewerName: 'Team Tools', notes: '', comments: 0 }, o);
      };
      var t = Date.now();
      return {
        self: 'E-100', selfName: 'Team Tools', isManager: true, reviewer: '', from: daysAgo(29), to: todayIso, todayYmd: todayIso,
        criteria: C, agentOptions: ['Ana Reyes', 'Sam Ortiz', 'Jo Tran'],
        reviewers: [{ empId: 'E-201', name: 'QA Reviewer' }, { empId: 'E-100', name: 'Team Tools' }],
        pending: [{ fileId: 'qaFileAaaaaaaa1', name: '2026-09-01 resupply call.mp3', label: '', agent: 'Ana Reyes', status: 'in_review', manual: false }],
        total: 5, cap: 300,
        entries: [
          mk({ fileId: 'qaFileBbbbbbbb2', recordingName: 'resupply follow-up.mp3', agent: 'Ana Reyes', agentEmpId: 'E-1088', createdMs: t - 3600000, day: todayIso,
               ratings: { greeting: 5, communication: 4, accuracy: 5, resolution: 4, compliance: 5, 'verified-id': 'yes', outcome: 'Resolved' }, avg: 4.6, comments: 2,
               notes: 'Great verification discipline — slow the shipping recap down.' }),
          mk({ fileId: 'manual-0f3a', recordingName: 'Live-monitored call — Sep 4, 2:15 PM', agent: 'Sam Ortiz', createdMs: t - 7200000, day: todayIso, manual: true,
               recordingStatus: 'in_review', ratings: { greeting: 3, accuracy: 2, 'verified-id': 'no', outcome: 'Escalated' }, avg: 2.5,
               notes: 'Skipped the second identifier; escalated correctly once the caller pushed back.' }),
          mk({ fileId: 'qaFileCccccccc3', recordingName: '2026-08-22 close order review.wav', agent: 'Jo Tran', createdMs: t - 90000000, day: daysAgo(1),
               reviewerEmpId: 'E-201', reviewerName: 'QA Reviewer', ratings: { greeting: 4, communication: 4, accuracy: 4, resolution: 5, compliance: 4, outcome: 'Callback scheduled' }, avg: 4.2, comments: 1 }),
          // Cycle 28 F48 — an audit whose recording a manager has since deleted from the queue: marked, and still opens (F46).
          mk({ fileId: 'qaFileOlderDel9', recordingName: '2026-06-03 wrong agent call.mp3', agent: 'Jordan Blake', deleted: true, createdMs: t - 95000000, day: daysAgo(1),
               ratings: { greeting: 4, accuracy: 4 }, avg: 4 }),
          mk({ fileId: 'qaFileGone', recordingName: '', agent: '', indexed: false, recordingStatus: '', recordingCreatedMs: 0, createdMs: t - 100000000, day: daysAgo(1),
               ratings: { 'verified-id': 'no' }, avg: null, notes: 'Recording was removed from Drive after the audit.' }),
        ],
      };
    })(),
    qaCreateManualRecording: { success: true, fileId: 'manual-new' },
    qaListScorecards: {
      scorecards: [
        { fileId: 'qaFileBbbbbbbb2', empId: 'E-201', name: 'QA Reviewer', createdMs: Date.now() - 86400000,
          notes: 'Great verification discipline — slow the shipping recap down.',
          ratings: { greeting: 5, communication: 4, accuracy: 5, resolution: 4, compliance: 5, 'verified-id': 'yes', outcome: 'Resolved' } },
      ],
      criteria: [
        { key: 'greeting',      label: 'Greeting & opening' },
        { key: 'communication', label: 'Communication & tone' },
        { key: 'accuracy',      label: 'Accuracy & process' },
        { key: 'resolution',    label: 'Resolution & next steps' },
        { key: 'compliance',    label: 'Compliance (verification, disclosures)' },
        // Rubric types (2026-09-04): a Yes/No check and a dropdown ride the
        // same list; `type` is present ONLY when not scale (the server's
        // canonical shape), `options` only for choice.
        { key: 'verified-id',   label: 'Verified two identifiers', type: 'check' },
        { key: 'outcome',       label: 'Call outcome', type: 'choice', options: ['Resolved', 'Escalated', 'Callback scheduled'] },
      ],
      selfEmpId: 'E-100',
    },
    // QA Phase 3 — the agent-facing My Reviews tab (shape mirrors
    // getMyQaReviews' return block: shared+name-scoped recordings with folded
    // latest scorecards + active comments, plus the live criteria).
    getMyQaReviews: {
      recordings: [
        { fileId: 'qaFileCccccccc3', name: '2026-08-22 close order review.wav', label: '', audioRemovedMs: 0, audioEnds: null,
          createdMs: Date.now() - 432000000, sharedMs: Date.now() - 86400000, manual: false,
          scorecards: [
            { name: 'QA Reviewer', createdMs: Date.now() - 172800000, notes: 'Great verification discipline — slow down on the shipping recap so the patient can write the tracking number down.',
              ratings: { greeting: 5, communication: 4, accuracy: 5, resolution: 4, compliance: 5 } },
          ],
          comments: [
            { atSec: 42, text: 'Strong opening — verified both identifiers unprompted.', name: 'QA Reviewer' },
            { atSec: 305, text: 'Recap went by fast here; the patient asked for the tracking number twice.', name: 'QA Reviewer' },
          ] },
        { fileId: 'upl-00000000000000000000000000000005', name: '2026-08-18 intake call.mp3', audioEnds: audioEnds(23, 30, 'done'),   // X3
          createdMs: Date.now() - 777600000, sharedMs: Date.now() - 604800000,
          scorecards: [], comments: [] },
        // Cycle 28 F48 — a shared review whose recording a manager has since deleted: marked, no playback.
        { fileId: 'qaFileEeeeeeee5', name: '2026-08-02 warranty call.mp3', label: '', audioRemovedMs: 0, audioEnds: null, deletedMs: Date.now() - 20 * 86400000,
          createdMs: Date.now() - 40 * 86400000, sharedMs: Date.now() - 30 * 86400000, manual: false,
          scorecards: [], comments: [] },
      ],
      criteria: [
        { key: 'greeting',      label: 'Greeting & opening' },
        { key: 'communication', label: 'Communication & tone' },
        { key: 'accuracy',      label: 'Accuracy & process' },
        { key: 'resolution',    label: 'Resolution & next steps' },
        { key: 'compliance',    label: 'Compliance (verification, disclosures)' },
        // Rubric types (2026-09-04): a Yes/No check and a dropdown ride the
        // same list; `type` is present ONLY when not scale (the server's
        // canonical shape), `options` only for choice.
        { key: 'verified-id',   label: 'Verified two identifiers', type: 'check' },
        { key: 'outcome',       label: 'Call outcome', type: 'choice', options: ['Resolved', 'Escalated', 'Callback scheduled'] },
      ],
    },
    getSpanishInboxPending: { pending: [
      // Oldest-first (the tab's own sort) — and the CLAIMED item leads, so the
      // Dashboard Spanish card's slide 1 (index 0) carries the pill on camera.
      // E4 (cycle 25, G5): it has waited 9 days — escalated (the server's flag), so the pill and stripe are on camera on the tab and the Dashboard card.
      { threadId: 't2', requester: 'mgarcia@umsupply.com', senderDept: 'Intake', receivedMs: Date.now() - (9 * 24 + 5) * 3600000, shownMs: Date.now() - (9 * 24 + 5) * 3600000, ageHours: 9 * 24 + 5, escalated: true, subject: 'Ayuda con formulario de admisión', snippet: 'El paciente necesita ayuda para completar el formulario…', hasMore: true, permalink: 'https://mail.google.com/mail/u/0/#inbox/t2', claim: { by: 'sam@umsupply.com', assignedBy: 'avery@umsupply.com', atMs: Date.now() - 3600000 } },
      { threadId: 't1', requester: 'jrivera@umsupply.com', senderDept: 'Billing', receivedMs: Date.now() - 3.2 * 3600000, shownMs: Date.now() - 3.2 * 3600000, ageHours: 3.2, subject: 'Paciente pregunta por su pedido', snippet: 'La paciente llama para preguntar cuándo llega…', permalink: 'https://mail.google.com/mail/u/0/#inbox/t1', claim: null, followUp: true, claimFloorMs: Date.now() - 4 * 3600000 },   // SP-2 — a reopened request, back unclaimed (the follow-up pill on camera)
      { threadId: 't5', requester: 'lchen@umsupply.com', senderDept: '', receivedMs: Date.now() - 1.1 * 3600000, shownMs: Date.now() - 1.1 * 3600000, ageHours: 1.1, subject: 'Verificación de seguro', snippet: 'El paciente quiere verificar la cobertura antes de la cita…', permalink: 'https://mail.google.com/mail/u/0/#inbox/t5', claim: { by: 'avery@umsupply.com', atMs: Date.now() - 600000 } },
      // Operator 2026-08-25: an 8x8 voicemail item (kind:'voicemail' — the
      // sender+subject fold) so the VM pill is on camera.
      { threadId: 't7', kind: 'voicemail', requester: 'David Dhruv Mishra', receivedMs: Date.now() - 0.6 * 3600000, shownMs: Date.now() - 0.6 * 3600000, ageHours: 0.6, subject: 'New voicemail from David Dhruv Mishra via A_Q_Spanish', snippet: 'You have a new voicemail. Duration: 1:42…', hasMore: true, permalink: 'https://mail.google.com/mail/u/0/#inbox/t7', claim: null, vmPending: 2 }],   // M5 follow-up — a repeat caller's two waiting voicemails
      medianMinutes: 45, truncated: false, escalateDays: 7,
      members: ['avery@umsupply.com', 'sam@umsupply.com', 'ines@umsupply.com'],
      deptUnavailable: '', resolveOutcomes: { reached: 'Reached the patient', voicemail: 'Left a voicemail', noanswer: 'No answer', wrong: 'Wrong number' }, resolveNoteMax: 500, self: 'avery@umsupply.com' },   // SP1: the dialog's outcomes ride the pending read
    // Pilot round 2 — scheduled-call reminders. One upcoming item + one 2h
    // overdue (PAST the 30-min schedTick_ fire window, so the sched-modal
    // scenario shows the overdue tone WITHOUT a sticky toast covering the
    // shot). Shape mirrors getMyScheduledCalls' return map (pinned).
    getMyScheduledCalls: { calls: [
      { id: 'sc-2', whenMs: Date.now() - 2 * 3600000, leadMin: 5, label: 'Call back — J. Rivera · insurance question', status: 'active' },
      { id: 'sc-1', whenMs: Date.now() + 3600000, leadMin: 5, label: 'Translated call — Maria G · TRX 12345', status: 'active' }] },
    // Pilot round 3 — scratchpad + Reference comments (shapes mirror the
    // server returns; pinned like the sched fixture above).
    scratchpadPageOp: { success: true, pages: [{ id: 'main', name: 'Notes', updatedAtMs: Date.now() - 5400000 }, { id: 'p2', name: 'Escalations', updatedAtMs: Date.now() - 86400000 }], pageId: 'p2' },
    getMyScratchpad: { content: 'Ext for Dr. Alvarez: x4102\nPAR escalations → Sam\nSpanish glossary doc — bookmark', updatedAtMs: Date.now() - 5400000, maxChars: 40000, format: 'text',
      pageId: 'main', pages: [{ id: 'main', name: 'Notes', updatedAtMs: Date.now() - 5400000 }, { id: 'p2', name: 'Escalations', updatedAtMs: Date.now() - 86400000 }], maxPages: 10, missing: false },
    // The reader scenario opens this article via the post hook — shape
    // mirrors getReferenceItem's article return (id/title/department/status/
    // type/bodyMd; INV-185).
    getReferenceItem: function (id) {
      // Batch M1 — a manual article, in the Markdown manual/export_reference.py
      // writes: label-toned callouts (one holding a table), a nested list with
      // a wrapped item, a Script snippet, a diagram and an icon awaiting the
      // images import, and kb: cross-references (plain text until Phase 2).
      if (REAL_MANUAL[id] || id === 'man-0-11') {
        return Object.assign({ department: manualMeta(id).department, status: MANUAL_DRAFTS[id] ? 'draft' : 'published', type: 'article' }, manualSection(id));
      }
      return { id: 'kb-1', title: 'HIPAA refresher', department: 'Billing', status: 'published', type: 'article',
        bodyMd: '# HIPAA refresher\n\nMinimum-necessary rule: share only what the task needs.\n\n- Verify the caller before any PHI\n- Fax cover sheets on every outbound fax' };
    },
    // Batch M1 — kbImportManual's return ({success, dryRun, total, created,
    // updated, unchanged, skipped:[{id,title,reason}]}) and kbPublishManual's
    // ({success, count, reviewSpreadDays}) AND its write: the drafts it names
    // turn published in the tree fixture (INV-185).
    // Batch M2 — the Manual reader's two reads. getManualPart mirrors the
    // server's {department, sections:[{id,title,status,sortOrder,bodyMd}]};
    // getManualMeta its {version, built, router, changelog} (INV-185). One
    // changelog entry is recent, so the "Updated" badge is photographed.
    getManualPart: function (dept) {
      var ids = Object.keys(REAL_MANUAL).concat(['man-0-11']).filter(function (k) { return manualMeta(k).department === dept; })
        .sort(function (a, b) { return manualMeta(a).sortOrder - manualMeta(b).sortOrder; });
      if (!ids.length) return { department: dept, sections: [], isAdmin: true };
      return { department: dept, isAdmin: true, sections: ids.map(function (k) {
        var m = manualSection(k); return { id: k, title: m.title, status: MANUAL_DRAFTS[k] ? 'draft' : 'published', sortOrder: manualMeta(k).sortOrder, bodyMd: m.bodyMd };
      }) };
    },
    // Operator testing 2026-10-08 — getManualParts: the whole manual in ONE read,
    // {parts:[{department, sections}], isAdmin} like the server — each part is
    // exactly what this mock's getManualPart returns for it (INV-185).
    getManualParts: function () {
      var depts = Object.keys(REAL_MANUAL).map(function (k) { return REAL_MANUAL[k].department; })
        .filter(function (d, i, a) { return a.indexOf(d) === i; }).sort();
      return { isAdmin: true, parts: depts.map(function (d) {
        var p = FIXTURES.getManualPart(d); return { department: d, sections: p.sections };
      }) };
    },
    // Batch M3 — {images, missing, failed} like the server; the images are real
    // ones from the manual export (manual-images.json, injected by build.mjs),
    // and any other key is "not imported", so the missing state is shot too.
    getManualImages: function (keys) {
      var have = (typeof window !== 'undefined' && window.__MANUAL_IMAGES__) || {};
      var res = { success: true, images: {}, missing: [], failed: [] };
      (keys || []).forEach(function (k) { if (have[k]) res.images[k] = have[k]; else res.missing.push(k); });
      return res;
    },
    // DRV-3 (cycle 23 Batch 12) — getKbImages: {images, missing, failed} like the
    // server. Any key reads as a small grey PNG except one ending in zeros,
    // which is "not stored", so both states can be photographed.
    getKbImages: function (keys) {
      var png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      var res = { success: true, images: {}, missing: [], failed: [] };
      (keys || []).forEach(function (k) { if (/0{6}$/.test(k)) res.missing.push(k); else res.images[k] = png; });
      return res;
    },
    // Batch M5b — searchReference: {results:[{id,title,department,type,status,
    // heading,anchor,chunkMd,truncated,score,snippet[,router]}], sectioned,
    // terms} like the server (INV-185) — a call-router hit first, a manual
    // section found by a STEM, a hand-written article, and the matched terms
    // the client marks.
    searchReference: function (q) {
      var rt = REAL_META.router[1], tg = rt.t[0], tt = REAL_META.titles[tg.id], s = REAL_META.search;
      return { sectioned: true, terms: ['waiting', 'wait', 'fax history'], results: [
        { id: tg.id, title: tt.title, department: tt.department, type: 'article', status: 'published', router: true,
          heading: 'The caller said \u201c' + rt.q + '\u201d', anchor: tg.anchor, chunkMd: rt.a, truncated: false, score: 20, snippet: '' },
        { id: s.id, title: s.title, department: s.department, type: 'article', status: 'published',
          heading: s.heading, anchor: s.anchor, chunkMd: s.chunkMd, truncated: true, score: 12, snippet: '' },
        { id: 'kb-1', title: 'HIPAA refresher', department: 'Billing', type: 'article', status: 'published',
          heading: '', anchor: '', chunkMd: 'Wait for the caller to verify before any PHI.', truncated: false, score: 4, snippet: '' }] };
    },
    // One changelog entry (the real one for 0.11) is re-dated recent, so the
    // "Updated" badge is photographed whatever day the matrix runs.
    getManualMeta: function () {
      return { version: REAL_META.version, built: REAL_META.built, router: REAL_META.router,
        changelog: REAL_META.changelog.filter(function (c) { return c.id === 'man-0-11'; }).slice(0, 1)
          .map(function (c) { return Object.assign({}, c, { date: daysAgo(40) }); }) };
    },
    // HB1.4 — the handbook app's own calls (page-handbook.html): the stamp its
    // browser copy is checked against (a fixed one: every scenario starts with an
    // empty browser, so the chapters are read in full), and section feedback
    // like the server's {success}.
    getManualStamp: { stamp: 'MOCK-STAMP' },
    kbFlagItem: { success: true },
    // 26post QA-R1 — recordings dropped into the app (the three upload steps).
    qaUploadBegin: { success: true, fileId: 'upl-0123456789abcdef0123456789abcdef', parts: 1, partBytes: 3145728, have: [] },
    qaUploadPart: { success: true },
    qaUploadFinish: { success: true, fileId: 'upl-0123456789abcdef0123456789abcdef', agent: 'Ana Reyes', agentMatched: true, agentNote: '', candidates: ['Ana Reyes'], callMs: 0 },
    // 26post QA-R2 — one agent set on a group; Take next with nothing left to take.
    qaSetRecordingsAgent: { success: true, set: 2, own: 0, missing: 0, unshared: 0, agent: 'Ana Reyes', agentEmpId: 'E-1041' },
    qaTakeNext: { success: false, empty: true, error: 'Nothing to take \u2014 3 recordings are waiting for an agent to be set.' },
    // 26post R6 — a manager deletes a recording; its stored audio went with it.
    qaDeleteRecording: { success: true, audio: 'removed' },
    // Cycle 28 F46 + F48 — ONE recording by id, in qaQueueItem_'s shape: an
    // older call the capped list does not hold, which a manager deleted after
    // its review was shared (the detail's reduced, withdraw-only state).
    qaGetRecording: { success: true, recording: {
      fileId: 'qaFileOlderDel9', name: '2026-06-03 wrong agent call.mp3', label: '', sizeBytes: 2400000, mime: 'audio/mpeg',
      createdMs: Date.now() - 190 * 86400000, createdYmd: daysAgo(190), status: 'done', statusMs: Date.now() - 185 * 86400000,
      assignee: 'qa.reviewer@umsupply.com', url: '', agent: 'Jordan Blake', agentEmpId: 'E-1042', sharedMs: Date.now() - 184 * 86400000,
      durationSec: 412, skipReason: '', comments: 0, manual: false, uploaded: false, audioRemovedMs: 0, audioEnds: null, deletedMs: Date.now() - 20 * 86400000 } },
    // HB2.1 — the handbook app's people: a reader who manages a team and is the
    // admin (so the profile, "Your team" and the admin's lists all draw), with
    // one request waiting. Each action answers with the same view, as the
    // server does. Invented names; nothing here is a real person.
    hbGetMe: function () { return HB_PEOPLE_VIEW(); },
    hbSaveProfile: function () { return { success: true, changed: true, view: HB_PEOPLE_VIEW() }; },
    hbConfirmPerson: function () { return { success: true, view: HB_PEOPLE_VIEW() }; },
    hbSetManager: function () { return { success: true, changed: true, view: HB_PEOPLE_VIEW() }; },
    hbRemovePerson: function () { return { success: true, changed: true, view: HB_PEOPLE_VIEW() }; },
    // HB3.2 — taking a quiz: two quizzes (one passed, one locked) and a third
    // untaken, on real sections of the mock manual; a sitting; a result with
    // one answer to go over; one person locked out on the manager's team.
    // HB4.1 — the form library: the two forms the handbook carries, offered on
    // two real sections of the mock manual; the bytes are the repo's own PDFs
    // (build.mjs inlines them as window.__FORM_PDFS__).
    hbListForms: function () {
      return { forms: [
        { key: 'form-eaa', title: 'Economic Assistance Application (EAA)', summary: 'The blank application a patient fills in to apply for economic assistance. Billing processes it; it does not apply to an out-of-pocket order.',
          sections: [{ id: 'man-0-11', anchor: '', num: '0.11', title: '0.11 Notes and email conventions' }] },
        { key: 'form-pt-ot-rx', title: 'PT/OT Evaluation Rx (sample)', summary: 'A sample PT/OT prescription, for a provider who refers a power mobility patient to a physical or occupational therapist for the evaluation.',
          sections: [{ id: 'man-0-10', anchor: '', num: '0.10', title: '0.10 Anatomy of a transaction' }, { id: 'man-0-2', anchor: '', num: '0.2', title: '0.2 Status update for a DME order' }] }] };
    },
    hbGetForm: function (key) {
      var b64 = (window.__FORM_PDFS__ || {})[key];
      return b64 ? { success: true, dataUri: 'data:application/pdf;base64,' + b64 } : { error: 'That form is not in the library.' };
    },
    hbListQuizzes: function () {
      var me = function (o) { return Object.assign({ locked: false, retryAtMs: null, attemptsLeft: 3, maxAttempts: 3, attempts: 0, best: null, passed: false }, o || {}); };
      return { setUp: true, unreadable: 0, quizzes: [
        { id: 'q-core-calls', title: 'Taking a call', section: 'man-0-11', anchor: '', passPct: 80, count: 4, me: me() },
        { id: 'q-core-status', title: 'Order statuses', section: 'man-0-10', anchor: '', passPct: 80, count: 6, me: me({ attempts: 2, passed: true, best: 100, lastMs: Date.now() - 4 * 86400000 }) },
        { id: 'tq-00000000000b', title: 'Resupply refresher', section: 'man-3-8', anchor: '', passPct: 80, count: 6, team: true, authorName: 'Dana Reyes', me: me({ attempts: 1, attemptsLeft: 2, best: 67, lastMs: Date.now() - 3600000 }) },
        { id: 'q-field-pickup', title: 'Pick-up procedures', section: 'man-5-9', anchor: '', passPct: 75, count: 5, me: me({ locked: true, retryAtMs: Date.now() + 5 * 3600000, attemptsLeft: 0, attempts: 3, best: 60, lastMs: Date.now() - 7200000 }) }] };
    },
    hbGetQuiz: function () {
      return { quiz: { id: 'q-core-calls', title: 'Taking a call', section: 'man-0-11', anchor: '', passPct: 80, count: 4, questions: [
        { q: 'What do you confirm before discussing an order?', options: ['The caller\'s identity (two identifiers)', 'The caller\'s insurance plan', 'The delivery address only'] },
        { q: 'Which of these go in the call note?', options: ['Who called', 'What was asked', 'Your opinion of the caller', 'What happens next'], type: 'multi' },
        { q: 'You may leave patient details in a voicemail.', options: ['True', 'False'], type: 'truefalse' },
        { q: 'A caller asks for a supervisor. You…', options: ['Transfer per the escalation directory', 'Ask them to call back', 'End the call'] }] },
        me: { locked: false, retryAtMs: null, attemptsLeft: 2, maxAttempts: 3, attempts: 1, best: 50, passed: false } };
    },
    hbSubmitQuiz: function () {
      return { success: true, scorePct: 75, right: 3, total: 4, passed: false, passPct: 80, perQuestion: [true, false, true, true],
        review: [{ i: 1, explain: 'A call note records who called, what they asked and what happens next — never an opinion of the caller.', section: 'man-0-11', anchor: '' }],
        me: { locked: false, retryAtMs: null, attemptsLeft: 1, maxAttempts: 3, attempts: 2, best: 75, passed: false } };
    },
    hbTeamQuizLocks: function () { return { locks: [{ email: 'alex.kim@example.com', name: 'Alex Kim', quizId: 'q-field-pickup', title: 'Pick-up procedures', retryAtMs: Date.now() + 5 * 3600000 }] }; },
    hbResetQuiz: { success: true },
    // HB3.3 — training: two plans for the reader (one overdue, one finished),
    // and the manager's team training (a plan, an archived plan, a quiz).
    hbMyTraining: function () {
      var me = function (o) { return Object.assign({ locked: false, retryAtMs: null, attemptsLeft: 3, maxAttempts: 3, attempts: 0, best: null, passed: false }, o || {}); };
      return { setUp: true, plans: [
        // Cycle 26 F50: one item can no longer be done (its quiz was archived) — shown, said, not counted.
        { id: 'pl-000000000001', title: 'New starter: first week', authorName: 'Dana Reyes', due: daysAgo(3), overdue: true, done: 2, total: 4, missing: 1, items: [
          { kind: 'quiz', id: 'tq-00000000000z', key: 'quiz:tq-00000000000z', title: 'Last year\'s intake checks', done: false, missing: true, quiz: me() },
          { kind: 'section', id: 'man-0-11', key: 'section:man-0-11', done: true },
          { kind: 'section', id: 'man-0-10', key: 'section:man-0-10', done: true },
          { kind: 'chapter', id: 'Chapter 03 \u2014 Respiratory & Resupply', key: 'chapter:x', done: false, sign: { state: 'resign', signedMs: Date.now() - 40 * 86400000, changed: true } },
          { kind: 'quiz', id: 'q-core-calls', key: 'quiz:q-core-calls', title: 'Taking a call', done: false, quiz: me({ attempts: 1, attemptsLeft: 2, best: 50 }) }] },
        { id: 'pl-000000000002', title: 'Pick-up refresher', authorName: 'Sam Ortiz', due: '', overdue: false, done: 1, total: 1, items: [
          { kind: 'quiz', id: 'tq-00000000000a', key: 'quiz:tq-00000000000a', title: 'Pick-up checks', done: true, quiz: me({ attempts: 1, passed: true, best: 100 }) }] }] };
    },
    hbTeamTraining: function () {
      return { isAdmin: false, unreadable: 0,
        quizzes: [{ id: 'tq-00000000000a', author: 'dana.reyes@example.com', authorName: 'Dana Reyes', live: true, updatedMs: 0, quiz: { title: 'Pick-up checks', passPct: 80, questions: [
          { type: 'single', q: 'What do you confirm before a pick-up?', options: ['The address and the equipment', 'The weather'], correct: 0, explain: 'The ticket must match what is collected.', section: 'man-0-11', anchor: '' },
          { type: 'multi', q: 'Which go on the ticket?', options: ['Serial number', 'Condition', 'Your opinion'], correct: [0, 1], explain: '', section: '', anchor: '' },
          { type: 'truefalse', q: 'A pick-up can be closed without a signature.', options: ['True', 'False'], correct: 1, explain: '', section: '', anchor: '' }] } }],
        plans: [{ id: 'pl-000000000001', author: 'dana.reyes@example.com', authorName: 'Dana Reyes', live: true, reaches: 3, missing: 1, plan: { title: 'New starter: first week', due: daysAgo(-7),
          items: [{ kind: 'section', id: 'man-0-11' }, { kind: 'quiz', id: 'q-core-calls' }], assign: { people: ['alex.kim@example.com'], departments: ['Chapter 03 \u2014 Respiratory & Resupply'] } } },
          { id: 'pl-000000000003', author: 'dana.reyes@example.com', authorName: 'Dana Reyes', live: false, reaches: 0, plan: { title: 'Last quarter\'s refresher', due: '', items: [{ kind: 'section', id: 'man-0-10' }], assign: { people: [], departments: ['Chapter 05 \u2014 Power Mobility'] } } }],
        team: [{ email: 'alex.kim@example.com', name: 'Alex Kim', department: 'Chapter 03 \u2014 Respiratory & Resupply' }, { email: 'jordan.lee@example.com', name: 'Jordan Lee', department: 'Chapter 03 \u2014 Respiratory & Resupply' }, { email: 'casey.nguyen@example.com', name: 'Casey Nguyen', department: 'Chapter 05 \u2014 Power Mobility' }],
        official: [{ id: 'q-core-calls', title: 'Taking a call' }, { id: 'q-core-status', title: 'Order statuses' }] };
    },
    hbMarkRead: { success: true },
    hbRequestTopic: { success: true, reqId: 'mock-req' },   // HBR2: Didn't find it? → Suggest a topic
    // HBR1 — home's shelf: the team's lookups on calls per chapter (this 30 days
    // and the 30 before), each chapter's most-opened section, on the mock manual's chapters.
    hbGetShelf: { since: daysAgo(29), days: 30, floor: 50, truncated: false, total: 1214, prevTotal: 1102, chapters: {
      0: { n: 286, prev: 241, top: 'man-0-2', topN: 61 }, 3: { n: 352, prev: 330, top: 'man-3-8', topN: 140 }, 5: { n: 148, prev: 160, top: 'man-5-9', topN: 52 },
      6: { n: 271, prev: 229, top: 'man-6-9', topN: 98 }, 10: { n: 157, prev: 142, top: 'man-10-19', topN: 40 } } },
    // HB2.2 — the reader's bookmarks (their account) and notes (synced only when on).
    hbMyBookmarks: { setUp: true, bookmarks: [{ id: 'man-0-11', title: '0.11 Notes and email conventions' }, { id: 'man-0-10', title: '0.10 Anatomy of a transaction' }, { id: 'man-gone-1', title: '4.7 Retired forms' }] },
    hbToggleBookmark: { success: true, bookmarks: [{ id: 'man-0-11', title: '0.11 Notes and email conventions' }] },
    hbSyncNotes: function (m) { return { success: true, notes: m || {}, written: 0, refused: 0 }; },
    hbForgetNotes: { success: true, removed: 2 },
    // HB3.4 — the reader's sign-offs (0.11 changed for retraining since it was
    // read; 0.10 signed) and the manager's per-person progress.
    hbMySignOffs: function () {
      return { setUp: true, signoffs: {
        'section:man-0-11': { state: 'resign', signedMs: Date.now() - 40 * 86400000, changed: true },
        'section:man-0-10': { state: 'signed', signedMs: Date.now() - 6 * 86400000, changed: false } } };
    },
    hbTeamProgress: function () {
      var R = 'Chapter 03 \u2014 Respiratory & Resupply', P = 'Chapter 05 \u2014 Power Mobility';
      // Cycle 26 F54: reminders on, and what the last run did.
      return { remindersOn: true, reminderRunMaxMs: 420000, reminders: { at: Date.now() - 5 * 3600000, status: 'partial', sent: 1, failed: 1, overdue: 2, error: 'Service invoked too many times for one day: email.', alert: 'sent' }, people: [
        { email: 'alex.kim@example.com', name: 'Alex Kim', department: R, overdue: 1, signed: 6, resign: 1,
          plans: [{ id: 'pl-000000000001', title: 'New starter: first week', due: daysAgo(3), done: 2, total: 4, overdue: true }],
          quizzes: [{ id: 'q-core-calls', title: 'Taking a call', best: 50, attempts: 1, passed: false, locked: false },
            { id: 'q-field-pickup', title: 'Pick-up procedures', best: 40, attempts: 3, passed: false, locked: true }] },
        { email: 'jordan.lee@example.com', name: 'Jordan Lee', department: R, overdue: 0, signed: 12, resign: 0,
          plans: [{ id: 'pl-000000000001', title: 'New starter: first week', due: daysAgo(3), done: 4, total: 4, overdue: false }],
          quizzes: [{ id: 'q-core-calls', title: 'Taking a call', best: 100, attempts: 1, passed: true, locked: false }] },
        { email: 'casey.nguyen@example.com', name: 'Casey Nguyen', department: P, overdue: 0, signed: 0, resign: 0, plans: [], quizzes: [] }] };
    },
    hbSaveTeamQuiz: { success: true, id: 'tq-00000000000b' },
    hbSavePlan: { success: true, id: 'pl-000000000004', reaches: 2 },
    hbArchiveTraining: { success: true, inPlans: ['New starter: first week'] },   // F50: the live plans that still list an archived quiz
    // Cycle 25 E3 (G2): the handbook feedback export — a window that did not reach the tab's first row.
    exportHandbookFeedback: { success: true, url: 'https://docs.google.com/spreadsheets/d/MOCKFEEDBACK/edit', fileName: 'Handbook feedback (20261015_101500)',
      sections: 160, open: 7, truncated: true, windowFrom: daysAgo(200) },
    kbImportManual: function (source, opts) {   // M4-FU3: source is {text} — the file, not a Drive link
      return { success: true, dryRun: !!(opts && opts.dryRun), total: 160, created: 2, updated: 3, unchanged: 153, reviewed: 2,
        skipped: [{ id: 'man-5-9', title: '5.9 Equipment guide', reason: 'edited' }, { id: 'man-1-4', title: '1.4 Difficult calls', reason: 'deleted' }],
        images: (opts && opts.dryRun) ? { total: 160, unchanged: 0, toStore: 160, removed: 0 }
          : { total: 160, unchanged: 0, stored: 160, removed: 0, error: '' },
        quizzes: (opts && opts.dryRun) ? { total: 4, questions: 38, changed: true } : { total: 4, questions: 38, changed: true, error: '' } };   // HB3.1
    },
    kbPublishManual: function (opts) {
      const dept = (opts && opts.department) || '';
      let n = 0;
      FIXTURES.getReferenceTree.items.forEach(function (it) {
        if (/^man-/.test(it.id) && it.status === 'draft' && (!dept || it.department === dept)) { it.status = 'published'; n++; }
      });
      return { success: true, dryRun: false, count: n, reviewSpreadDays: 90 };
    },
    kbGetComments: { comments: [
      { commentId: 'c-1', empId: 'E-1090', name: 'Leo Kim', text: 'The PAR fax number changed last month — worth updating the table.', atMs: Date.now() - 86400000, mine: false },
      { commentId: 'c-2', empId: 'E-1042', name: 'Avery Blake', text: 'Updated — thanks for flagging.', atMs: Date.now() - 3600000, mine: true }],
      total: 2, cap: 100, canModerate: true },
    kbAddComment: { success: true, commentId: 'c-new' },
    kbDeleteComment: { success: true },
    kbEditComment: { success: true },
    // Expand on a pending card (operator 2026-09-10 — Expand ⇄ Collapse): the
    // live thread body, keyed by the thread the button names.
    getSpanishInboxThreadBody: function (threadId) {
      // A reply with the thread quoted under it, the way Gmail's plain body
      // carries one (operator 2026-10-27): the card draws the newest message,
      // folds the rest and hides the signature, disclaimer and group footer.
      return { threadId: threadId, body: ['Hola,', '', 'El paciente Sr. Delgado necesita ayuda para completar el formulario de admisión. No tiene acceso a una',
        'impresora y pregunta si puede firmarlo por teléfono o si alguien puede llamarlo mañana por la mañana.', '',
        'Gracias,', 'María', 'Customer Service Representative', 'UniversalMed Supply', '*P:* 972-555-0100 Ext. 140 <(972)%20555-0100>', '',
        'On Mon, Oct 26, 2026 at 3:14 PM Pat Example <', 'pat.example@example.com> wrote:', '',
        '>>>> Can the Spanish team call Sr. Delgado about his intake form? He', '>>>> prefers mornings.', '>>>>',
        '>>>> Thanks and regards', '>>>>', '>>>> *Pat Example*', '>>>> *Account Coordinator*',
        '>>>> The documents accompanying this transmission contain confidential', '>>>> information belonging to the sender.',
        '>>>> --', '>>>> You received this message because you are subscribed to the Google', '>>>> Groups "Spanish Calls" group.'].join('\n') };
    },
    // Operator testing note 4 (2026-09-10) — the manager Auto-assign button.
    // Shape mirrors spanishAutoAssignCore_'s return ({success, unclaimed,
    // assigned:[{threadId, claim}]}) AND its write: the pick is the VERBATIM
    // server fold above (INV-185), run over this fixture's pending list with
    // the live claims as load, and the fixture's claims are updated so the
    // next pending read reflects it.
    autoAssignSpanishThreads: function () {
      const pd = FIXTURES.getSpanishInboxPending;
      const unclaimed = (pd.pending || []).filter(function (p) { return !(p.claim && p.claim.by); });
      const load = {};
      (pd.pending || []).forEach(function (p) { if (p.claim && p.claim.by) load[p.claim.by] = (load[p.claim.by] || 0) + 1; });
      const picks = spanishAutoAssignPick_(unclaimed, pd.members || [], load);
      const now = Date.now();
      const assigned = picks.map(function (pk) {
        const claim = { by: pk.by, assignedBy: pd.self, atMs: now };
        (pd.pending || []).forEach(function (p) { if (p.threadId === pk.threadId) p.claim = claim; });
        return { threadId: pk.threadId, claim: claim };
      });
      return { success: true, unclaimed: unclaimed.length, assigned: assigned };
    },
    // Batch C (operator 2026-11-02) — the assignee badge's read: the caller's
    // open requests (Code.js getMySpanishAssignments — ids, times, the
    // assigner; never content). t5 is avery's own claim, so the badge reads 1
    // and, being self-claimed, never toasts.
    getMySpanishAssignments: { configured: true, items: [{ threadId: 't5', atMs: Date.now() - 600000, assignedBy: '' }], count: 1, self: 'avery@umsupply.com' },
    // Batch C — Resolve selected. Shape mirrors resolveSpanishThreads'
    // ({success, resolved, already, failed}) AND its write: the resolved
    // requests leave the pending fixture.
    resolveSpanishThreads: function (ids) {
      const pd = FIXTURES.getSpanishInboxPending;
      const want = {};
      (ids || []).forEach(function (t) { want[t] = true; });
      const picked = (pd.pending || []).filter(function (p) { return want[p.threadId]; });
      const resolved = picked.map(function (p) { return p.threadId; });
      pd.pending = (pd.pending || []).filter(function (p) { return !want[p.threadId]; });
      // SP1: one reply per resolved email thread; a voicemail gets none.
      const vm = picked.filter(function (p) { return p.kind === 'voicemail'; }).length;
      return { success: true, resolved: resolved, already: [], failed: [], replies: { sent: resolved.length - vm, voicemail: vm, outside: 0, failed: [], off: false } };
    },
    // 26post R2 — Assign / Claim selected. Shape mirrors assignSpanishThreads'
    // ({success, assigned: [{threadId, claim}], already, failed, gone, notified}) AND
    // its write: each request takes the claim in the pending fixture.
    assignSpanishThreads: function (ids, assignee) {
      const pd = FIXTURES.getSpanishInboxPending;
      const by = String(assignee || '').toLowerCase() || 'avery@umsupply.com';
      const want = {};
      (ids || []).forEach(function (t) { want[t] = true; });
      const now = Date.now();
      const assigned = [];
      (pd.pending || []).forEach(function (p) {
        if (!want[p.threadId]) return;
        p.claim = { by: by, assignedBy: by === 'avery@umsupply.com' ? '' : 'avery@umsupply.com', atMs: now };
        assigned.push({ threadId: p.threadId, claim: p.claim });
      });
      return { success: true, assigned: assigned, already: [], failed: [], gone: [], notified: by === 'avery@umsupply.com' ? 0 : 1 };   // Cycle 28 F24: `gone` — resolved since the list was loaded
    },
    getSpanishInboxResolved: { resolved: [
      { threadId: 't3', requester: 'jrivera@umsupply.com', senderDept: 'Billing', receivedMs: Date.now() - 2 * 86400000, resolver: 'avery@umsupply.com', manual: false, resolveMinutes: 45, resolveWallMinutes: 1180, resolvedAtMs: Date.now() - 7200000, subject: 'Pregunta sobre facturación', permalink: 'https://mail.google.com/mail/u/0/#inbox/t3' },
      // Note #3 (2026-09-10): a MANUAL mark-resolve carries null minutes — the
      // server never invents a reply time for a request handled outside the thread.
      { threadId: 't4', requester: 'lchen@umsupply.com', senderDept: '', receivedMs: Date.now() - 3 * 86400000, resolver: 'sam@umsupply.com', manual: true, resolveMinutes: null, resolveWallMinutes: null, resolvedAtMs: Date.now() - 86400000, subject: 'Cita de seguimiento', permalink: 'https://mail.google.com/mail/u/0/#inbox/t4' }],
      // Resolution-share chart (2026-08-17): members incl. one who resolved
      // nothing, so the zero-bar row is on camera.
      members: ['avery@umsupply.com', 'sam@umsupply.com', 'ines@umsupply.com'],
      truncated: false },
    // F-34 (cycle 20): `pending` is 4, not 3 — the voicemail in the list below
    // is one of them. The fixture carried the DEFECT: the stats card said 3
    // while the list it sits above rendered 4 cards, and every Spanish
    // screenshot for a month showed the two disagreeing with nobody reading it
    // as a bug. The vm* fields are what the card now states about its own
    // figures; `vmOn: false` is a different screenshot (the fold unconfigured)
    // and the note says so rather than rendering a zero (INV-185/187).
    getSpanishInboxStats: { address: 'spanishcalls@universalmedsupply.com', days: 30, pending: 4, resolved: 12, avgMinutes: 78, medianMinutes: 45,
      // Business-hours figures (operator 2026-08-31) — deliberately SMALLER
      // than the wall-clock pair beside them, which is the whole point of the
      // change and the thing a screenshot must show.
      avgBusinessMinutes: 52, medianBusinessMinutes: 31, businessCount: 11, manualCount: 1,
      businessHours: { startMin: 480, endMin: 1020, weekdaysOnly: true },
      membersConfigured: 3, threadsScanned: 15, truncated: false,
      // 26post R2 — resolved per member over the window (12 in all, so the
      // Dashboard card's "your share" line has a share to state), the members
      // (one resolved nothing — a zero) and the caller.
      byResolver: { 'avery@umsupply.com': 3, 'sam@umsupply.com': 9 }, members: ['avery@umsupply.com', 'sam@umsupply.com', 'ines@umsupply.com'], self: 'avery@umsupply.com',
      vmOn: true, vmCounted: 2, vmSuppressed: 2, vmUnparsed: 0, vmMinSeconds: 5 },
    getPatientTimeline: { events: [], partial: false, failedSources: [], truncatedSources: [] },
    cnPing: { ok: true },
    getCalendarData: function (year, month) {
      var m2 = String(month).padStart(2, '0');
      var hours = {}; var worked = [];
      for (var d = 1; d <= 24; d++) { var ds = year + '-' + m2 + '-' + String(d).padStart(2, '0');
        var dow = new Date(year, month - 1, d).getDay();
        if (dow > 0 && dow < 6) { hours[ds] = 8.5 + (d % 3) * 0.25; worked.push(ds); } }
      var todayLocal = year + '-' + m2 + '-24';
      var monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
      var firstDow = new Date(year, month - 1, 1).getDay();
      var lastDay = new Date(year, month, 0).getDate();
      // INV-185: the client reads `workedHoursByDate` (the server's field name)
      // — this fixture shipped as `hoursByDate` and the calendar's corner hour
      // badges silently never rendered in any timeoff screenshot.
      return { year: year, month: month, monthName: monthNames[month - 1] + ' ' + year, firstDayOfWeek: firstDow, lastDay: lastDay, today: todayLocal, workedHoursByDate: hours, workedDates: worked,
        timeOffRequests: [{ date: year + '-' + m2 + '-28', type: 'Full Day', status: 'Approved', submittedAt: todayLocal + ' 09:00:00', notes: 'Family visit' },
                          { date: year + '-' + m2 + '-30', type: 'Half Day - Morning', status: 'Pending', submittedAt: todayLocal + ' 10:00:00', notes: '' }],
        allRequests: [{ date: year + '-' + m2 + '-28', type: 'Full Day', status: 'Approved', submittedAt: todayLocal + ' 09:00:00' },
                      { date: year + '-' + m2 + '-30', type: 'Half Day - Morning', status: 'Pending', submittedAt: todayLocal + ' 10:00:00' }],
        teammates: [], holidays: [], annualLeave: 11.5, sickLeave: 10, ptoEnabled: true, annualLeaveMax: 15,
        // Accrual variant on camera (operator 2026-08-19): a positive column-Q
        // rate flips the tile to the accruing framing — the rate in its real
        // terms plus the server-computed month-to-date earning. Field names
        // mirror the server payload exactly (INV-185); the legacy
        // fixed-allotment tile is source-pinned (blank Q = byte-identical).
        ptoAccrualPer80: 3.08, ptoAccrualBasisHours: 80, ptoHoursPerDay: 8,
        ptoAccrualMtd: { hours: 96, days: 0.46 },
        // P1 (operator 2026-11-05): the pay-week banner — the fixture's "today"
        // is the 24th, inside the month's final week.
        payWeek: { cycle: 'Monthly', start: year + '-' + m2 + '-01', end: year + '-' + m2 + '-' + String(lastDay).padStart(2, '0'),
          remindOn: year + '-' + m2 + '-23', active: true, periodKey: 'Monthly:' + year + '-' + m2 + '-01' } };
    },
    // Pay-period side-rail block (always-on since the 2026-08-18 Time/PTO
    // consolidation). Shape mirrors buildTimesheetForEmployee_'s return:
    // {startDate, endDate, days[{date, dayLabel, isWeekend, isToday, isFuture,
    // hasData, clockIn/adjClockIn, lunchOut/adjLunchOut, lunchIn/adjLunchIn,
    // clockOut/adjClockOut, hoursWorked, isIncomplete, inProgress}],
    // totalHours, daysWorked, incompleteCount, payCycle, payAnchor, timezone}.
    getTimesheetData: function (startDate, endDate) {
      var days = []; var total = 0; var worked = 0; var incomplete = 0;
      var infDays = {};   // F84 (Cycle 28): the inferred Clock Ins, on weekdays whatever the month (infWeekdays_)
      var DAY_ABBR = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      var MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      var cur = new Date(startDate + 'T00:00:00Z');
      var end = new Date(endDate + 'T00:00:00Z');
      while (cur <= end) {
        var ds = cur.toISOString().slice(0, 10);
        var dow = cur.getUTCDay(); var wk = dow === 0 || dow === 6;
        var future = ds > todayIso; var isToday = ds === todayIso;
        var has = !wk && !future && !isToday;
        var inc = has && cur.getUTCDate() % 9 === 0;   // one incomplete day on camera
        var hrs = (has && !inc) ? 8.5 : null;
        if (hrs != null) { total += hrs; worked++; }
        if (inc) incomplete++;
        days.push({ date: ds, dayLabel: DAY_ABBR[dow] + ', ' + MN[cur.getUTCMonth()] + ' ' + cur.getUTCDate(),
          isWeekend: wk, isToday: isToday, isFuture: future, hasData: has,
          clockIn: has ? '08:02:00' : null, adjClockIn: false,
          // E2: an inferred Clock In on camera. F84 (Cycle 28): it was `date % 7 === 0` — the 7th, 14th, 21st
          // and 28th, every one a SATURDAY in November 2026, so the pay statement shot for that month showed no
          // inferred time and no Confirm button. Each is moved to the nearest weekday of its month.
          infClockIn: has && !!(infDays[ds.substring(0, 7)] || (infDays[ds.substring(0, 7)] = infWeekdays_(ds.substring(0, 7))))[ds],
          lunchOut: has ? '12:00:00' : null, adjLunchOut: false,
          lunchIn: has ? '12:30:00' : null, adjLunchIn: false,
          clockOut: (has && !inc) ? '17:02:00' : null, adjClockOut: false, infClockOut: false,
          // Every break pair, mirroring buildTimesheetForEmployee_ (INV-185).
          breaks: has ? [{ out: '12:00:00', in: '12:30:00' }] : [],
          hoursWorked: hrs, isIncomplete: inc, inProgress: false });
        cur.setUTCDate(cur.getUTCDate() + 1);
      }
      return { startDate: startDate, endDate: endDate, days: days, totalHours: total, daysWorked: worked,
        incompleteCount: incomplete, payCycle: 'Monthly', payAnchor: '', timezone: 'America/Chicago' };
    },
    // Pay statement (cycle-18 batch 8 — the manager branch finally has a UI, and
    // the statement had never had a fixture at all, so it was unmeasurable).
    // A FUNCTION of BOTH arguments per the F14 rule (INV-185): the period
    // shifts with `offset` and `viewingOther` appears only when a repEmpId is
    // passed — a static object would render "current" under a pressed "2 back"
    // and would make the manager view unshootable. Shape mirrors
    // getMyPayStatement's return exactly; days come from the getTimesheetData
    // fixture so there is ONE day-row generator, not two that can disagree.
    getMyPayStatement: function (offset, repEmpId) {
      // seams-18 F3: the period comes from the VERBATIM payPeriodRange_ copy
      // above — never a hand-rolled month arithmetic (INV-185).
      var range = payPeriodRange_('Monthly', null, todayIso, offset);
      var ts = FIXTURES.getTimesheetData(range.start, range.end);
      var rate = 18.5;
      var rid = String(repEmpId || '').trim();
      // 26post P1: the server's adjReasons (column K) on two adjusted days — the 5th's repeats its
      // approved request's reason (said once), the 10th's is a manager's Day Edit reason; the 3rd is a
      // company holiday with no punches (the office closed, never "request an edit"), the 2nd one worked.
      var mon = range.start.substring(0, 8);
      var days = ts.days.map(function (x) {
        var y = Object.assign({}, x);
        if (x.date === mon + '05' && x.hasData) { y.adjClockOut = true; y.adjReasons = [{ type: 'ClockOut', reason: 'Forgot to clock out after the last call' }]; }
        else if (x.date === mon + '10' && x.hasData) { y.adjClockIn = true; y.adjReasons = [{ type: 'ClockIn', reason: 'Badge reader down — time taken from the call log' }]; }
        else if (x.date === mon + '03') { y.hasData = false; y.clockIn = y.clockOut = y.lunchOut = y.lunchIn = null; y.hoursWorked = null; y.isIncomplete = false; y.infClockIn = false; y.adjReasons = []; }
        else y.adjReasons = [];
        // 26post P2 (the server's keys): the 2nd is a holiday worked — all overtime; the 3rd credits 8 h;
        // the 6th passes 40 worked hours in its week; the 10th a manager marked (a weekday: the half hour past 8).
        y.overtime = 0; y.otWhy = []; y.otMarked = false; y.holidayCredit = 0;
        if (x.date === mon + '02' && y.hasData) { y.overtime = y.hoursWorked; y.otWhy = ['holiday']; }
        if (x.date === mon + '03') y.holidayCredit = 8;
        if (x.date === mon + '06' && y.hasData) { y.overtime = 2.5; y.otWhy = ['week']; }
        if (x.date === mon + '10' && y.hasData) { y.overtime = 0.5; y.otWhy = ['marked']; y.otMarked = true; }
        return y;
      });
      var otTotal = days.reduce(function (s, x) { return s + (x.overtime || 0); }, 0);
      var holidays = {}; holidays[mon + '02'] = 'Floating holiday'; holidays[mon + '03'] = 'Company holiday';
      return {
        period: { start: ts.startDate, end: ts.endDate, cycle: 'Monthly', offset: range.offset },
        holidays: holidays,
        days: days, totalHours: ts.totalHours, daysWorked: ts.daysWorked,
        incompleteCount: ts.incompleteCount, timezone: ts.timezone,
        pto: [{ date: range.start.substring(0, 8) + '12', type: 'Full Day', days: 1 }],
        rate: rate, estGross: Math.round((ts.totalHours + 8) * rate * 100) / 100,
        holidayHours: 8, overtimeHours: otTotal, otError: '', holidayError: '', boundsError: '',   // 26post P2 / Cycle 27 A5 / Cycle 28 F43
        archiveNote: false,
        // 25post B4 — a day's adjustment requests with the rep's reason and status.
        adjustments: (function () { var o = {}; o[range.start.substring(0, 8) + '05'] = [
          { punchType: 'ClockOut', time: '17:05', endTime: '', action: 'set', reason: 'Forgot to clock out after the last call', status: 'Approved', submittedAt: '' },
          { punchType: 'LunchIn', time: '13:00', endTime: '', action: 'set', reason: 'Break ran over — callback', status: 'Pending', submittedAt: '' }];
          // DS1 (cycle 26): the 28th's inferred Clock In has a confirm request waiting — no button there, its line under the day.
          // F84: the fourth inferred day, wherever infWeekdays_ put it (it was the 28th — a Saturday in the month shot).
          o[infWeekdays_(range.start.substring(0, 7)).list[3]] = [{ punchType: 'ClockIn', time: '08:02', endTime: '', action: 'confirm', reason: '', status: 'Pending', submittedAt: '' }];
          return o; })(),
        adjError: '',
        maxOffset: 6,
        viewingOther: rid ? { id: rid, name: 'Priya Raman' } : null,
      };
    },
    getManagerDashboard: (function () {
      function spark(n, base) { var a = []; for (var i = n; i >= 1; i--) a.push({ date: daysAgo(i), count: (i * base) % 4 }); return a; }
      // Operator 2026-09-03: the server's punchTrend / recentHours / missedTrend
      // walk WORKDAYS (mgrWorkdaysEnding_) — the fixture mirrors that so a
      // screenshot never shows a weekend bar the server cannot produce (INV-185).
      function workdaysEnding(n, endOffset) { var out = []; for (var off = endOffset; out.length < n; off++) { var d = new Date(); d.setDate(d.getDate() - off); if (d.getDay() === 0 || d.getDay() === 6) continue; out.unshift(d.toISOString().slice(0, 10)); } return out; }
      function wspark(n, base, endOffset) { return workdaysEnding(n, endOffset).map(function (ds, i) { return { date: ds, count: ((n - i) * base) % 4 }; }); }
      // F-48 (cycle 20): index 5 is NULL on purpose — an UNMEASURABLE day (the
      // rep was still clocked in, or a stamp would not parse). The server ships
      // null for it and the bar is hatched, not the V-10 dim zero at index 4.
      // A fixture that never produces null cannot photograph the difference,
      // which is how the `|| 0` collapse survived (INV-185).
      function rh() { return workdaysEnding(7, 1).map(function (ds, i) { return { date: ds, hours: [4, 8.5, 9, 8.75, 0, null, 8.5][i] }; }); }
      // The server's liveStatus rows carry `id`, NOT `empId` (getManagerDashboard's
      // return block) — the drift made every Day-Edit button in every manager
      // screenshot render data-emp-id="undefined", and surfaced only when the
      // batch-8 pay-statement button was clicked in a real browser. INV-185.
      // 22post C-3: `status` is the DISPLAY status; `punchStatus` the punch-derived
      // one; activityIn / activeNotIn / lastSeenMgr are app activity (the server's
      // presenceDisplay_). Ravi is IN by activity (no punch); Leo is the amber flag.
      function ls(name, status, t, tz, abbr, act) { act = act || {}; return { id: 'E-' + name.length + '0' + t, name: name, status: status,
        punchStatus: act.punchStatus || status, activityIn: !!act.activityIn, activeNotIn: !!act.activeNotIn, lastSeenMgr: act.lastSeenMgr || null,
        idleMin: act.idleMin != null ? act.idleMin : null,   // 25post B8 — Nina is idle 42 min
        lastPunchType: t, lastPunchTime: '08:0' + (name.length % 6) + ':00', lastPunchTimeMgr: '21:3' + (name.length % 6) + ':00',
        timezone: tz, tzAbbr: abbr, empTzAbbr: abbr, mgrTzAbbr: 'CST', recentHours: rh(), recentTotal: 47.75, recentDays: 6 }; }
      return {
        today: todayIso,
        liveStatus: [ls('Avery Blake', 'clocked_in', 'LunchIn', 'Asia/Kolkata', 'IST'),
                     ls('Sam Ortiz', 'on_lunch', 'LunchOut', 'Asia/Manila', 'PHT'),
                     ls('Nina Patel', 'clocked_in', 'ClockIn', 'America/Chicago', 'CST', { idleMin: 42 }),
                     ls('Ravi Menon', 'clocked_in', null, 'America/Chicago', 'CST', { punchStatus: 'not_in', activityIn: true, lastSeenMgr: '9:42 AM' }),
                     ls('Leo Kim', 'not_in', 'ClockOut', 'America/Chicago', 'CST', { activeNotIn: true, lastSeenMgr: '9:15 AM' })],
        pending: [{ empId: 'E-1088', empName: 'Sam Ortiz', name: 'Sam Ortiz', date: daysAgo(-4), type: 'Full Day', notes: 'Wedding',
                    submittedAt: daysAgo(1) + ' 10:12:00', conflictsOff: [{ name: 'Nina Patel', status: 'Approved', type: 'Full Day' }],
                    holidayName: null, balanceAfter: 7.5, ptoEnabled: true, annualLeave: 8.5, tzAbbr: 'PHT' }],
        missedPunches: [{ empId: 'E-1090', empName: 'Leo Kim', date: daysAgo(2) }],
        recentPunches: [{ empId: 'E-1042', empName: 'Avery Blake', date: todayIso, time: '08:04:00', type: 'ClockIn', isAdjustment: false, empTzAbbr: 'IST', canDelete: true },
                        { empId: 'E-1088', empName: 'Sam Ortiz', date: daysAgo(1), time: '17:02:00', type: 'ClockOut', isAdjustment: true, empTzAbbr: 'PHT', canDelete: true }],
        recentAudits: [{ timestamp: daysAgo(0) + ' 08:04:12', empName: 'Avery Blake', action: 'PunchIn', actor: '', notes: '', punchDate: todayIso, punchTime: '08:04:00', isAdjustment: false },
                       { timestamp: daysAgo(1) + ' 17:03:40', empName: 'Sam Ortiz', action: 'TimeOffStatusChange', actor: 'mgr@umsupply.com', notes: 'Pending->Approved (Full Day)', punchDate: daysAgo(-4), punchTime: '', isAdjustment: false }],
        missedLookbackDays: 7, mgrDeleteWindowDays: 7, adjustWindowDays: 30, ptoEnabled: true, mgrTzAbbr: 'CST', idleCheckFailed: false, idleAlertMin: 30,
        punchTrend: wspark(8, 3, 0).map(function (x) { return { date: x.date, count: 10 + x.count * 3 }; }),
        toSummary: { approved: 6, pending: 1, denied: 1 },
        pendingTrend: spark(14, 1), missedTrend: wspark(14, 2, 1),
      };
    })(),
    getPtoReconciliation: { reps: [] },
    // G1 + F19 (cycle 25 E2): the pay-period close checklist — an ended period
    // with an OFFBOARDED rep's open day (editable) and one past the edit window,
    // pending requests, a current period that is ready, and an orphan request.
    getPayPeriodClose: {
      todayIso: todayIso, adjustWindowDays: 30, graceDays: 2, tzAbbr: 'CST', tzMixed: false,   // F31: the roster's own zone, never CONFIG.TIMEZONE
      flagsError: '',   // FO-26-61: the flags were read
      payError: '', holidayCreditHours: 8,   // FO-26-108
      actError: '', actUncondensed: 1,   // FO-26-62: the activity half read; yesterday not condensed yet
      periods: [
        { cycle: 'Monthly', which: 'previous', start: daysAgo(44), end: daysAgo(14), checkedThrough: daysAgo(14),
          counts: { openDays: 3, pendingTimeOff: 1, pendingAdjust: 1, inferred: 2, inferredRequested: 1, flagged: 0, noLunch: 0 }, ready: false, flagged: [],
          // FR1 (cycle 26): two times set from app activity that nobody has confirmed — one inside the edit window, one past it.
          // FS1: the rep has asked for the second to be confirmed (the pending adjustment counted above).
          inferred: [{ id: 'E-1007', name: 'Avery Blake', timezone: 'Asia/Kolkata', date: daysAgo(40), type: 'ClockOut', time: '17:06', editable: false, requested: false },
            { id: 'E-1077', name: 'Nina Patel', timezone: 'Asia/Kolkata', date: daysAgo(18), type: 'ClockIn', time: '07:56', editable: true, requested: true }],
          reps: [
            { id: 'E-1042', name: 'Jordan Reyes', offboarded: true, timezone: 'Asia/Kolkata',
              openDays: [{ date: daysAgo(20), kind: 'no clock-out', editable: true }, { date: daysAgo(36), kind: 'clock-out with no clock-in', editable: false }],
              pendingTimeOff: [], pendingAdjust: [{ date: daysAgo(20), label: 'ClockOut' }] },
            { id: 'E-1007', name: 'Avery Blake', offboarded: false, timezone: 'Asia/Kolkata',
              openDays: [{ date: daysAgo(16), kind: 'no clock-out', editable: true }], pendingTimeOff: [{ date: daysAgo(15), label: 'Full Day' }], pendingAdjust: [] },
          ] },
        { cycle: 'Monthly', which: 'current', start: daysAgo(13), end: daysAgo(-17), checkedThrough: daysAgo(2),
          counts: { openDays: 0, pendingTimeOff: 0, pendingAdjust: 0, inferred: 1, inferredRequested: 0, flagged: 0, noLunch: 0 }, ready: true, reps: [], flagged: [],
          pay: [{ id: 'E-1007', name: 'Avery Blake', overtime: 2.5, holiday: 8 }, { id: 'E-1077', name: 'Nina Patel', overtime: 0, holiday: 8 }],   // FO-26-108
          payUndated: ['Jordan Lee'],   // Cycle 27 A1 — off the roster, no end date: named, not credited
          inferred: [{ id: 'E-1077', name: 'Nina Patel', timezone: 'Asia/Kolkata', date: daysAgo(3), type: 'ClockIn', time: '08:02', editable: true, requested: false }] },
        { cycle: 'Biweekly', which: 'previous', start: daysAgo(20), end: daysAgo(7), checkedThrough: daysAgo(7),
          counts: { openDays: 0, pendingTimeOff: 0, pendingAdjust: 0, inferred: 0, inferredRequested: 0, flagged: 2, noLunch: 1 }, ready: true, reps: [], inferred: [],
          // FO-26-61 (26post): two Philippines days R17's rule flags — one with no lunch punched, one past the edit window.
          flagged: [{ id: 'E-1088', name: 'Sam Ortiz', timezone: 'Asia/Manila', date: daysAgo(9), texts: ['No lunch punched — 9.1 h', '64 min over the scheduled 8.0 h'], noLunch: true, editable: true },
            { id: 'E-1088', name: 'Sam Ortiz', timezone: 'Asia/Manila', date: daysAgo(12), texts: ['In 22 min late (scheduled 7:30 AM)'], noLunch: false, editable: true }] },
        { cycle: 'Biweekly', which: 'current', start: daysAgo(6), end: daysAgo(-7), checkedThrough: daysAgo(2),
          counts: { openDays: 1, pendingTimeOff: 0, pendingAdjust: 0, inferred: 0, inferredRequested: 0, flagged: 0, noLunch: 0 }, ready: false, inferred: [], flagged: [],
          reps: [{ id: 'E-1088', name: 'Sam Ortiz', offboarded: false, timezone: 'Asia/Manila',
            openDays: [{ date: daysAgo(4), kind: 'no clock-out', editable: true }], pendingTimeOff: [], pendingAdjust: [] }] },
      ],
      orphans: [{ id: 'E-0999', name: 'Former Rep', date: daysAgo(18), kind: 'timeOff', label: 'Full Day' }],
    },
    // Punctuality (operator 2026-08-18 width round — the tab had never been
    // shot). Shape mirrors getPunctualityReport's return block: {from, to,
    // grace, reps[{id,name,tz,startMin,days,onTime,late,onTimePct,avgLate,
    // worst,lunchOnTimePct}]}, least punctual first.
    // Punctuality (operator 2026-08-18 width round — the tab had never been
    // shot; design handoff PR 3 made it a FUNCTION of the range, the F14 rule).
    // Shape mirrors getPunctualityReport's return block: {from, to, grace,
    // reps[{…, dayDetail[], weekly[], prevOnTimePct}], prevFrom, prevTo,
    // ptoUnavailable}, least punctual first. dayDetail rows are classified by
    // the SERVER's punctDayState_ / punctWeeklyBuckets_ (verbatim above), and
    // Leo Kim carries a holiday AND an approved-PTO day in range — the two
    // states easiest to get wrong, so they are always on camera.
    getPunctualityReport: function (from, to) {
      var addIso = function (iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
      var span = Math.round((Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10)) - Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10))) / 86400000) + 1;
      var grace = 5;
      // T5 rework: `half` = { k, hours } puts a HALF day on camera — graded on
      // hours worked against the server's minimum (4 = PTO_HOURS_PER_DAY / 2),
      // never on a start. The first weekday at or after k carries it.
      var mk = function (id, name, tz, startMin, lateEvery, lateMins, lunch, offOn, holOn, half) {
        var dd = [], days = 0, on = 0, late = 0, tot = 0, worst = 0, worstDate = null, halfDays = 0, halfShort = 0, halfK = null;
        if (half) { for (var hk = half.k; hk < span; hk++) { var hd = new Date(addIso(from, hk) + 'T12:00:00Z').getUTCDay(); if (hd !== 0 && hd !== 6 && hk !== holOn && hk !== offOn) { halfK = hk; break; } } }
        for (var k = 0; k < span; k++) {
          var iso = addIso(from, k), dow = new Date(iso + 'T12:00:00Z').getUTCDay();
          if (k === halfK) {
            var hst = half.hours == null ? 'halfopen' : (half.hours >= 4 ? 'half' : 'halfshort');
            halfDays++; if (hst === 'halfshort') halfShort++;
            dd.push({ date: iso, schedStartMin: null, actualMin: null, lateMin: null, state: hst, workedHours: half.hours, minHours: 4,
              ptoType: 'Half Day - Morning', holidayName: null });
            continue;
          }
          var isHol = holOn != null && k === holOn, pto = (offOn != null && k === offOn) ? 'Full Day' : null;
          var hasIn = !(dow === 0 || dow === 6) && !isHol && !pto;
          var lateMin = hasIn ? ((k % lateEvery === 0) ? lateMins[(k / lateEvery) % lateMins.length] : 2) : null;
          var st = punctDayState_(hasIn, lateMin, grace, isHol ? 'Labor Day' : null, pto, dow === 0 || dow === 6);
          if (!st) continue;
          if (hasIn) { days++; if (lateMin > grace) { late++; tot += lateMin; if (lateMin > worst) { worst = lateMin; worstDate = iso; } } else on++; }
          dd.push({ date: iso, schedStartMin: startMin, actualMin: hasIn ? startMin + lateMin : null,
            lateMin: hasIn ? (lateMin > grace ? lateMin : 0) : null, state: st, ptoType: pto, holidayName: isHol ? 'Labor Day' : null });
        }
        var pct = days ? Math.round((on / days) * 100) : 0;
        return { id: id, name: name, tz: tz, startMin: startMin, days: days, onTime: on, late: late, onTimePct: pct,
          avgLate: late ? Math.round(tot / late) : 0, worst: worst, lunchOnTimePct: lunch, worstDate: worstDate,
          prevDays: days, prevOnTime: Math.max(0, on - 2), prevOnTimePct: days ? Math.round((Math.max(0, on - 2) / days) * 100) : null,
          halfDays: halfDays, halfShort: halfShort,
          weekly: punctWeeklyBuckets_(dd, from, to, addIso), dayDetail: dd };
      };
      var reps = [
        mk('E-1090', 'Leo Kim',     'America/Chicago', 480, 3, [41, 18, 9], 88, 4, 6, { k: 1, hours: 3.25 }),
        mk('E-1088', 'Sam Ortiz',   'Asia/Manila',     510, 7, [12, 8],     95, null, 6, { k: 2, hours: 4.5 }),
        mk('E-1042', 'Avery Blake', 'Asia/Kolkata',    480, 15, [4],        null, null, 6),
        mk('E-1077', 'Nina Patel',  'America/Chicago', 480, 99, [0],        100, null, 6),
      ].sort(function (a, b) { return a.onTimePct - b.onTimePct || b.late - a.late; });
      return { from: from, to: to, grace: grace, reps: reps, prevFrom: addIso(from, -span), prevTo: addIso(from, -1), ptoUnavailable: false };
    },
    // Coverage (design handoff PR 3, M6 — the tab had NO fixture and no
    // scenario). A FUNCTION of the range (F14); keys mirror getCoveragePlan's
    // return block + its days[].reps[] push literal (INV-185, pinned). One
    // weekend, one holiday, one rep off, one tentative, one cross-tz shift.
    // getBreakCoverage (operator 2026-09-03) — a FUNCTION of the payload
    // (F14): the demand layer rides only when `withVolume` is asked for, as
    // on the server. Keys mirror getBreakCoverage's return literal + the
    // breakCoverageSlots_ slot shape + getCdrInboundVolume_'s clean-round
    // object (INV-185). 36 quarter-hour slots 8:00–17:00 in the CST frame;
    // the lunch hour dips below the fixture's minStaff so all three tones
    // and the away list are on camera.
    getBreakCoverage: function (payload) {
      var slotMin = 15, startHour = 8, endHour = 17;
      var names = ['Avery Blake', 'Sam Ortiz', 'Leo Kim', 'Nina Patel', 'Jordan Lee', 'Priya Nair', 'Casey Morgan', 'Rae Quinn'];
      var ids = ['E-1042', 'E-1077', 'E-1090', 'E-1055', 'E-1061', 'E-1063', 'E-1070', 'E-1081'];
      var breaks = [ [615, 15, 'Morning break'], [720, 60, 'Lunch'], [915, 15, 'Afternoon break'] ];
      var slots = [];
      for (var t = startHour * 60; t < endHour * 60; t += slotMin) {
        var away = [];
        names.forEach(function (n, i) {
          var off = (i % 4) * 15;                           // staggered by 15 min per group of four
          for (var b = 0; b < breaks.length; b++) {
            var bs = breaks[b][0] + off, be = bs + breaks[b][1];
            if (bs < t + slotMin && be > t) { away.push({ id: ids[i], name: n, label: breaks[b][2] }); break; }
          }
        });
        slots.push({ startMin: t, onShift: names.length, onDesk: names.length - away.length, away: away });
      }
      var vol = null;
      if (payload && payload.withVolume) {
        var vs = [];
        for (var i = 0; i < slots.length; i++) {
          var h = (slots[i].startMin - startHour * 60) / 60;            // 0..9
          vs.push(Math.round((6 + 9 * Math.exp(-Math.pow(h - 2.5, 2) / 3) + 5 * Math.exp(-Math.pow(h - 6.5, 2) / 4)) * 10) / 10);
        }
        vol = { slots: vs, weekdays: 20, counted: 4210, from: '2026-08-06', to: '2026-09-03', through: '2026-09-02',
                queues: ['A_Q_CSR', 'A_Q_Intake', 'Backup CSR', 'A_Q_Spanish'], truncated: false, slotMin: slotMin, startHour: startHour, endHour: endHour };
      }
      return { workAnchorTz: 'America/Chicago', date: '2026-09-03', slotMin: slotMin, startHour: startHour, endHour: endHour,
               minStaff: 6, goodStaff: 7, draft: !!(payload && payload.draft), agents: names.length, perEmployee: 2,
               skipped: [], slots: slots, volume: vol };
    },
    getCoveragePlan: function (from, to) {
      var addIso = function (iso, n) { var d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
      var n = Math.min(14, Math.round((Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10)) - Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10))) / 86400000) + 1);
      var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      var days = [];
      for (var d = 0; d < n; d++) {
        var iso = addIso(from, d), dow = new Date(iso + 'T12:00:00Z').getUTCDay(), closed = dow === 0 || dow === 6 || d === 5;   // TC2-8: the holiday (d === 5) is closed too
        var reps = [
          { name: 'Avery Blake', tz: 'America/Chicago', status: (d === 2) ? 'off' : 'working', ptoType: (d === 2) ? 'Full Day' : null, startMgr: '8:00 AM', endMgr: '5:00 PM', startsPrevDay: false },
          { name: 'Sam Ortiz', tz: 'America/Chicago', status: (d === 3) ? 'half' : (d === 4 ? 'tentative' : 'working'), ptoType: (d === 3) ? 'Half day' : (d === 4 ? 'Pending' : null), startMgr: '8:30 AM', endMgr: '5:00 PM', startsPrevDay: false },
          { name: 'Nina Patel', tz: 'America/Chicago', status: 'working', ptoType: null, startMgr: '8:00 AM', endMgr: '5:00 PM', startsPrevDay: false },
          { name: 'Leo Kim', tz: 'Asia/Kolkata', status: 'working', ptoType: null, startMgr: '9:30 PM', endMgr: '6:30 AM', startsPrevDay: true },
        ];
        var hours = [];
        for (var h = 0; h < 24; h++) {
          var c = 0, t = 0;
          if (!closed) {
            if (h >= 8 && h < 17) c += reps.filter(function (r, i) { return i < 3 && r.status === 'working' && !(i === 1 && h < 9); }).length;
            if (h >= 8 && h < 17 && (reps[1].status === 'tentative' || reps[1].status === 'half') && h >= 9) t++;   // TC2-3: a half day is a tentative presence
            if (h < 7 || h >= 21) c++;   // Leo's cross-tz shift
          }
          hours.push({ hour: h, confirmed: c, tentative: t });
        }
        days.push({ date: iso, weekday: DOW[dow], holidayName: (d === 5) ? 'Labor Day' : null, closed: closed, reps: reps, hours: hours });
      }
      return { from: from, to: addIso(from, n - 1), managerTz: 'America/Chicago', minStaff: 2, goodStaff: 3, days: days,
        businessStartHour: 8, businessEndHour: 17, weekdaysOnly: true, ptoUnavailable: false };
    },
    // Day Edit's prefill read (A4, 2026-09-01). It had NO fixture, so the
    // modal was unshootable and the four-slot → N-pair rebuild would have gone
    // on camera empty. A FUNCTION of the date arguments per the F14 rule, and
    // the day shape mirrors buildTimesheetForEmployee_'s own push literal —
    // scalars for the legacy readers PLUS the `breaks` list (INV-185).
    // Deliberately a TWO-break day: that is the case the old modal collapsed.
    getEmployeeTimesheetForManager: function (empId, start, end) {
      // FO-26-61 (26post): `?ph=1` — a Philippines rep's day with no lunch punched,
      // carrying the day's flags (keys mirror the server's punchFlags literal — INV-185).
      if (/[?&]ph=1\b/.test(window.location.search)) {
        return {
          days: [{ date: start, dayName: 'Tue', clockIn: '07:31:00', clockOut: '17:05:00', infClockIn: false, infClockOut: false,
            lunchOut: null, lunchIn: null, breaks: [], openBreak: null, strayBreaks: { outs: [], ins: [] },
            hours: 9.57, incomplete: false, isAdjustment: false, timeOff: null }],
          totalHours: 9.57, daysWorked: 1,
          punchFlags: { ph: true, flagRules: { earlyLateMin: 15, longLunchGraceMin: 5, dayDiffMin: 60, noLunchHours: 8.5, activityGapMin: 30, suggestLunchMin: 30 },
            schedLunchMin: 750, skip: {}, byDate: { [start]: [{ kind: 'noLunch', text: 'No lunch punched — 9.6 h' }, { kind: 'longDay', text: '94 min over the scheduled 8.0 h' }] } },
        };
      }
      return {
        days: [{
          date: start, dayName: 'Tue',
          // `?inferred=1` (DQ3, cycle 26): the Clock In was SAVED as inferred — the Confirm as is button's case.
          clockIn: '08:00:00', clockOut: '21:00:00', infClockIn: /[?&]inferred=1\b/.test(window.location.search), infClockOut: false,
          lunchOut: '12:00:00', lunchIn: '12:30:00',
          breaks: [{ out: '12:00:00', in: '12:30:00' }, { out: '17:00:00', in: '19:00:00' }],
          openBreak: null,   // T1: a closed day — the leave-with-no-return field is null
          strayBreaks: { outs: [], ins: [] },   // F5: no damaged break stamps
          hours: 11.5, incomplete: false, isAdjustment: false, timeOff: null,
        }],
        totalHours: 11.5, daysWorked: 1,
        // 26post P2: the day's overtime mark (the server's overtimeMarks literal — INV-185); `?ot=1` marks it.
        overtimeMarks: /[?&]ot=1\b/.test(window.location.search) ? { [start]: true } : {},
      };
    },
    // Operator 2026-09-03: the queue sits beside Pending Time Off, so the
    // Manage shots carry two rows (keys mirror managerGetPendingAdjustments'
    // own push literal — INV-185).
    // E2 (operator 2026-10-28): Day Edit's app-activity read — a FUNCTION of
    // the date (F14). Keys mirror managerGetDayActivity's return (INV-185):
    // pings every ten minutes from 7:56 to 17:06 with a lunch gap.
    // AC1 (operator 2026-11-11): with each block's clicks + keystrokes — a
    // busier morning, the lunch gap empty, a quiet stretch mid-afternoon.
    managerGetDayActivity: function (empId, date) {
      var blocks = [], level = [], clicks = 0, keys = 0;
      for (var b = 0; b < 144; b++) {
        var on = (b >= 47 && b <= 102 && (b < 72 || b > 75));
        blocks.push(on ? 1 : 0);
        var c = on && (b < 88 || b > 92) ? 6 + (b * 7) % 23 : 0, k = on && (b < 88 || b > 92) ? (b < 72 ? 40 + (b * 13) % 60 : 15 + (b * 11) % 35) : 0;
        level.push(c + k); clicks += c; keys += k;
      }
      return { date: date, timezone: 'America/Chicago', blockMin: 10, gapMin: 10, retentionDays: 14, keptFrom: '2026-09-01',
        pings: blocks.filter(function (x) { return x; }).length, first: '07:56', last: '17:06', blocks: blocks,
        hasCounts: true, level: level, clicks: clicks, keys: keys, activeMin: blocks.filter(function (x) { return x; }).length * 10,
        // Cycle 26 Batch 9: `kept` is the reader's own list (not drawn); nothing ignored (F27), no lost rows (F30).
        kept: [], ignored: 0, logFails: null };
    },
    // AC1: the team day table's read — keys mirror activityHourly_'s return
    // (INV-185). Three reps active (one only on/off, a day before levels),
    // Leo Kim with nothing.
    managerGetTeamActivity: function (date) {
      var hrs = function (from, to, base) { var h = []; for (var i = 0; i < 24; i++) h.push(i >= from && i < to && i !== 12 ? base + (i * 37) % 90 : 0); return h; };
      return { date: date, blockMin: 10, keptFrom: '2026-09-01', logFails: null, reps: {
        'E-1042': { hours: hrs(8, 17, 120), hasCounts: true, clicks: 640, keys: 2210, activeMin: 470, pings: 48, first: '08:01', last: '16:58' },
        'E-1077': { hours: hrs(8, 17, 60), hasCounts: true, clicks: 410, keys: 980, activeMin: 430, pings: 44, first: '07:57', last: '16:55' },
        'E-1088': { hours: [0, 0, 0, 0, 0, 0, 0, 0, 3, 6, 6, 5, 0, 4, 6, 6, 2, 0, 0, 0, 0, 0, 0, 0], hasCounts: false, clicks: 0, keys: 0, activeMin: 440, pings: 40, first: '08:31', last: '16:20' },
        'E-1090': { hours: new Array(24).fill(0), hasCounts: false, clicks: 0, keys: 0, activeMin: 0, pings: 0, first: '', last: '' },
      } };
    },
    managerGetPendingAdjustments: { requests: [
      { reqId: 'req-1', empId: 'E-1090', empName: 'Leo Kim', date: daysAgo(2), punchType: 'ClockOut', time: '17:02', reason: 'Forgot to clock out', action: 'set', endTime: '', breakIntent: { mode: '', target: '' }, submittedAt: daysAgo(1) + ' 08:10:00' },
      { reqId: 'req-2', empId: 'E-1088', empName: 'Sam Ortiz', date: daysAgo(1), punchType: 'ClockOut', time: '19:00', reason: '', action: 'resume', endTime: '21:15', breakIntent: { mode: '', target: '' }, submittedAt: daysAgo(1) + ' 17:40:00' },   // T3: a filed finish
    ] },
    // TC-02 (cycle 23): the Adjust modal's "which break" read — one break on
    // every day, so a Lunch Out adjustment shows the add / correct choice.
    getMyDayBreaks: function (date) { return { date: date, LunchOut: ['12:30'], LunchIn: ['13:00'] }; },
    // The modal's "Awaiting approval" list (keys mirror getMyPunchAdjustRequests'
    // push literal — INV-185); one pending break add, so its intent text shows.
    getMyPunchAdjustRequests: { requests: [
      { reqId: 'req-9', date: daysAgo(1), punchType: 'LunchOut', time: '15:05', reason: 'Second break, forgot to punch', action: 'set',
        breakIntent: { mode: 'add', target: '' }, status: 'Pending', submittedAt: daysAgo(0) + ' 09:12:00' },
    ] },
    // Team punches calendar (operator 2026-08-31). A FUNCTION of the month
    // argument (the F14 rule — the client asks for whatever month is on
    // screen, and a static object would only ever cover one). Rep-row keys
    // mirror getTeamCalendar's own repRows.push literal (INV-185; pinned).
    // Weekdays get the same three punched rows (Leo Kim stays absent so the
    // muted "no punches" merge row is on camera); every 5th day lists him off.
    getTeamCalendar: function (month) {
      var y = parseInt(month.slice(0, 4), 10), m = parseInt(month.slice(5, 7), 10);
      var reps = [
        { sugLunch: false, id: 'E-1042', name: 'Avery Blake', clockIn: '08:02:00', adjClockIn: false, lunchOut: '12:00:00', adjLunchOut: false, lunchIn: '12:30:00', adjLunchIn: false, clockOut: '17:01:00', adjClockOut: false, infClockIn: true, infClockOut: false, breaks: [{ out: '12:00:00', in: '12:30:00' }], hours: 8.48, incomplete: false, inProgress: false, punchCount: 4, overtime: 0.48, otWhy: ['marked'] },   // FO-26-108
        { sugLunch: false, id: 'E-1077', name: 'Nina Patel', clockIn: '07:58:00', adjClockIn: false, lunchOut: '11:45:00', adjLunchOut: false, lunchIn: '12:15:00', adjLunchIn: false, clockOut: '16:59:00', adjClockOut: true, infClockIn: false, infClockOut: false, breaks: [{ out: '11:45:00', in: '12:15:00' }, { out: '15:00:00', in: '15:10:00' }], hours: 8.35, incomplete: false, inProgress: false, punchCount: 6 },
        { sugLunch: false, id: 'E-1088', name: 'Sam Ortiz', clockIn: '08:31:00', adjClockIn: false, lunchOut: null, adjLunchOut: false, lunchIn: null, adjLunchIn: false, clockOut: null, adjClockOut: false, infClockIn: false, infClockOut: false, breaks: [], hours: null, incomplete: true, inProgress: false, punchCount: 1 },
      ];
      var days = {}, last = new Date(y, m, 0).getDate();
      for (var d = 1; d <= last; d++) {
        var dow = new Date(y, m - 1, d).getDay();
        if (dow === 0 || dow === 6) continue;
        // Most days are complete (green); only every 7th carries the
        // incomplete rep, so the amber tint reads as the EXCEPTION it is
        // rather than painting the whole month.
        var r = JSON.parse(JSON.stringify(reps));
        if (d % 7 !== 0) { r[2].clockOut = '17:04:00'; r[2].hours = 8.55; r[2].incomplete = false; r[2].punchCount = 2; }
        // 26post R17: Sam Ortiz is on the Philippines team (ph); a day with no
        // lunch punched past 8.5 h carries the server's flag, and every third
        // day a late clock-in too.
        r[2].ph = true; r[2].schedLunchMin = 720;   // 26post R18: where Day Edit places a suggested lunch
        if (d % 7 === 1) { r[1].sugLunch = true; }   // a lunch a manager added from the suggestion
        if (d % 7 !== 0) r[2].flags = [{ kind: 'noLunch', text: 'No lunch punched — 8.6 h' }];
        if (d % 3 === 0) r[2].flags = (r[2].flags || []).concat([{ kind: 'lateIn', text: 'In 31 min late (scheduled 8:00 AM)' }]);
        days[month + '-' + ('0' + d).slice(-2)] = {
          reps: r,
          off: (d % 5 === 0) ? [{ name: 'Leo Kim', type: 'Full Day', status: (d % 10 === 0) ? 'pending' : 'approved' }] : [],
        };
      }
      return { month: month, days: days, holidays: {}, rosterCount: 4, adjustWindowDays: 30, archiveNote: false,
        otError: '', holidayCreditHours: 8, holidayNotCredited: {}, holidayCredit: {},   // FO-26-108 / FO-26-109 / Cycle 27 A4
        flagRules: { earlyLateMin: 15, longLunchGraceMin: 5, dayDiffMin: 60, noLunchHours: 8.5, activityGapMin: 30 } };
    },
    getTimesheetDoctor: { duplicates: [], inverted: [], unpaired: [], totalUnpaired: 0, windowDays: 92 },
    getReferenceTree: { isManager: true, isAdmin: true, items: [
      { id: 'kb-1', department: 'Billing', title: 'HIPAA refresher', type: 'article', status: 'published', sortOrder: 1 },
      { id: 'kb-2', department: 'Billing', title: 'OOP payment policy', type: 'article', status: 'published', sortOrder: 2 },
      { id: 'kb-3', department: 'Shipping', title: 'Carrier escalation matrix', type: 'embed', driveKind: 'doc', status: 'published', sortOrder: 1 },
      { id: 'kb-4', department: 'Resupply', title: 'CPAP mask sizing guide', type: 'article', status: 'draft', sortOrder: 1 },
      // Batch M1 — imported manual drafts (ids man-…, zero-padded parts), so
      // the Manual dialog has parts to publish and the tree shows the order.
    ].concat(Object.keys(REAL_MANUAL).concat(['man-0-11']).map(function (k) {
      var m = manualSection(k), mm = manualMeta(k);
      return { id: k, department: mm.department, title: m.title, type: 'article', status: MANUAL_DRAFTS[k] ? 'draft' : 'published', sortOrder: mm.sortOrder };
    })) },
    // C17 batch-3 (INV-185): FIELD NAMES mirror the server return sites —
    // `views` (a prior fixture key had drifted to a name the client never
    // reads), plus total/cap/dueDays so the F18 cap-note path is renderable;
    // contentRequests uses the real {open, resolved, openCount} shape; the
    // coaching rows carry the server's exact TRX field casing (the drifted
    // lowercase form meant no screenshot could ever render the TRX chip).
    kbGetReviewDue: { items: [
      // Cycle 25 E3: a handbook section with a rep's suggested edit, labelled apart from "out of date".
      { id: 'man-5-2', title: '5.2 PAK (Pre-Appointment Kit)', department: 'Chapter 05 — Power Mobility', ageDays: 12, views: 31, staleFlags: 0, suggestFlags: 2, suggestNote: 'The PAK now goes out with the delivery ticket, not a day before', comments: 1 },
      { id: 'kb-2', title: 'OOP payment policy', department: 'Billing', ageDays: 120, views: 14, staleFlags: 1, staleNote: 'Rates changed in July', suggestFlags: 0, comments: 2 }], total: 2, cap: 40, dueDays: 90 },
    kbGetUsageStats: { items: [{ id: 'kb-1', title: 'HIPAA refresher', count: 22, drawerCount: 9, helpful: 4, notHelpful: 0, comments: 2 }], windowDays: 30 },
    // Cycle 21 (operator report 2026-09-21): the three LOOKUP endpoints had no
    // fixture at all, so no scenario could ever render a RESULT — only empty
    // boxes. Both defects the operator hit live in the results (the drawer's
    // row-of-uppercase-mono layout, and price/eligibility rows with no
    // separation), and both were unshootable. Field names mirror the server
    // return sites (INV-185); the OOP rows carry MULTIPLE priced columns,
    // because a single-price item is exactly the shape that hid the prices[0]
    // defect from the operator's own post-deploy check.
    // PT1a: the source sheet's standing note rides every answer.
    // PT1: one search across the payor tables, each with its note and its sheet's key.
    // 26post Payor 2: `full` (plans holding every word), one card that holds only
    // some of them, one that leaves two codes blank and one whose every code is blank.
    searchInsurancePayors: { total: 8, full: 7, cap: 8, staleDays: 90,
      tables: [
        { key: 'InsurancePayors', label: 'Medicare / MA', noteError: '', importedAt: '2026-12-01T15:00:00.000Z',
          note: 'Traditional Medicare or MA: no power orders regardless of insurance in OR, WA, ID, ND, SD, WY or MT. (If Medicare or a commercial plan, no rehab, nursing or other skilled nursing facility.) (Hospice okay if the mobility diagnosis differs from the hospice diagnosis — get documentation from the facility.)',
          legend: { X: 'Yes', NO: 'No', Y: 'Yes, if Branch or Driver is located within 100 miles', Z: 'Hawaii Only' } },
        { key: 'MedicaidPayors', label: 'Primary Medicaid', noteError: '', importedAt: '2026-08-20T15:00:00.000Z',
          note: 'Medicaid primary acceptance (test nursing home patients): no power orders regardless of insurance in OR, WA, ID, ND, SD, WY or MT. Can accept patients in facilities.',
          legend: { X: 'Yes', NO: 'No', Try: 'Create account and insurance team will verify' } },
        { key: 'UhcPayors', label: 'UHC by state', noteError: '', importedAt: '',
          note: 'United Healthcare by state — no power orders in OR. (Hospice okay.)',
          legend: { X: 'Yes', NO: 'No', Try: 'Create account and insurance team will verify' } },
        { key: 'BcbsPayors', label: 'BCBS / Anthem', noteError: '', note: '', legend: { X: 'Yes', NO: 'No' } },
        { key: 'ManualMobilityPayors', label: 'Manual Mobility items', noteError: '', hasStatus: false,
          note: "Use the row for the patient's primary insurance. Branch to Delivery Locations (Can deliver beyond an hour for priority referrals): Dallas-Fort Worth, TX (Irving, Texas); Austin/San Antonio; O'ahu Island, HI (Honolulu, HI).",
          legend: { MO: 'Medicaid Only', Yes: 'We can process', No: 'Do not process', OOP: 'OOP Only', 'Yes - Delivery Only': 'Based on several factors including shipping cost and profitability' } }],
      matches: [
      { table: 'InsurancePayors', tableLabel: 'Medicare / MA', name: 'AETNA NETWORK GOLD S Plan Number 000001-EXTX0107', codeCount: 20, blank: [{ label: 'K0816' }, { label: 'E1161' }], networkStatus: 'status not recorded',
        waystar: '60054', qualification: 'Standard', reimbursement: '',
        details: [
          // T3: the server names each code column from the pricing tab. K0800
          // resolves to one item, K0802 to none (the pricing tab does not carry
          // it), K0814 to two, and the last is the shorthand that REFUSES.
          { label: 'K0800', value: 'Location-based ( Up To 285) & SI/PR',
            role: 'code', code: { shaped: true, certain: true, tokens: ['K0800'] }, item: 'Drive Scout 3 Wheel', itemCount: 1 },
          { label: 'K0801', value: 'Location-based ( 285-325 lb) SI/PR',
            role: 'code', code: { shaped: true, certain: true, tokens: ['K0801'] }, item: '', itemCount: 0 },
          { label: 'K0802', value: 'Not Accepted',
            role: 'code', code: { shaped: true, certain: true, tokens: ['K0802'] }, item: '', itemCount: 0 },
          { label: 'K0814', value: 'SI/PR',
            role: 'code', code: { shaped: true, certain: true, tokens: ['K0814'] }, item: '', itemCount: 2 },
          { label: 'K0821/23/16', value: 'TRY',
            role: 'code', code: { shaped: true, certain: false, tokens: [] }, item: '', itemCount: 0 },
          // Cycle 28 F1: a column that is not a code — information about the
          // plan, drawn plain (its "No" is not the key's "Not Accepted").
          { label: 'Plan Inserted Under Payor In UMS System?', value: 'No',
            role: 'info', code: { shaped: false, certain: false, tokens: [] }, item: '', itemCount: 0 }] },
      { table: 'InsurancePayors', tableLabel: 'Medicare / MA', name: 'MDX HAWAII (UHC AND HUMANA — MEDICARE ADVANTAGE PLANS)', codeCount: 2, blank: [{ label: 'K0800' }, { label: 'K0801' }], networkStatus: 'in-network',
        waystar: 'MDXHI', qualification: 'Yes', reimbursement: 'Yes', details: [] },
      { table: 'InsurancePayors', tableLabel: 'Medicare / MA', name: 'PACIFICARE (UHC)', partial: true, networkStatus: 'Accepted except HI', waystar: 'MULTIPLE', qualification: '', reimbursement: 'No', details: [] },
      { table: 'MedicaidPayors', tableLabel: 'Primary Medicaid', name: 'Aetna Better Health of Texas (MCO)', networkStatus: 'OON W/ PA', waystar: '128TX', qualification: 'X',
        reimbursement: 'Testing', alsoUnchecked: true,   // F38: the bounded cross-table check stopped before this card
        details: [{ label: 'K0814', value: 'TRY', role: 'code', code: { shaped: true, certain: true, tokens: ['K0814'] }, item: '', itemCount: 0 }] },
      // D3 (operator 2026-10-27): a plan whose name excludes the searched state ranks last, named.
      { table: 'InsurancePayors', tableLabel: 'Medicare / MA', name: 'UHC (ALL STATES OTHER THAN TX)', networkStatus: 'in-network', waystar: '87726', qualification: 'Yes',
        reimbursement: 'Yes', details: [], excludedState: 'TX' },
      // PT2: a sheet grouped by state — the plan's state chip, its insurer, and a
      // catch-all row that covers any plan of its state the sheet does not list.
      { table: 'UhcPayors', tableLabel: 'UHC by state', name: 'TEXAS-All TX UHC Plans unless the specific plan code is below TRY it', state: 'Texas', catchAll: true,
        networkStatus: 'In-Network', waystar: '87726', qualification: '', reimbursement: '',
        details: [{ label: 'K0821/K0823 (Up to 285 lbs)', value: 'L ( Up To 285) & SI/PR', role: 'code', code: { shaped: true, certain: true, tokens: ['K0821', 'K0823'] }, item: '', itemCount: 0 }] },
      { table: 'BcbsPayors', tableLabel: 'BCBS / Anthem', name: 'Anthem Blue Cross MediBlue Plus (HMO)', state: 'Ohio', company: 'Anthem',
        networkStatus: 'INN', waystar: '', qualification: '', reimbursement: '',
        details: [{ label: 'K0800', value: 'SI', role: 'code', code: { shaped: true, certain: true, tokens: ['K0800'] }, item: 'Drive Scout 3 Wheel', itemCount: 1 }],
        // PT3: the same plan answered differently on the Medicare / MA sheet.
        alsoIn: [{ table: 'InsurancePayors', label: 'Medicare / MA', state: '',
          differs: [{ codes: ['K0800', 'K0816', 'K0821', 'K0825'], here: 'SI', there: 'X' }] }] },
      // PT4: a row per payor, its codes under their item; no network status.
      { table: 'ManualMobilityPayors', tableLabel: 'Manual Mobility items', name: 'Aetna', networkStatus: '', waystar: '', qualification: '', reimbursement: '',
        details: [
          { label: 'K0001', value: 'Yes', group: 'Wheelchair', role: 'code', code: { shaped: true, certain: true, tokens: ['K0001'] }, item: '', itemCount: 0 },
          { label: 'K0006 w/ E1226 (22") (K0007 billed as K0006)', value: 'Yes - DFW, SA, Austin', group: 'Wheelchair', role: 'code', code: { shaped: true, certain: false, tokens: [] }, item: '', itemCount: 0 },
          { label: 'E0260', value: 'Priority Referral Only', group: 'Hospital Bed', role: 'code', code: { shaped: true, certain: true, tokens: ['E0260'] }, item: '', itemCount: 0 },
          { label: 'E0143 & E0156', value: 'Yes - Delivery Only', group: 'Walker', role: 'code', code: { shaped: true, certain: true, tokens: ['E0143', 'E0156'] }, item: '', itemCount: 0 },
          { label: 'E0149', value: 'MO', group: 'Walker', role: 'code', code: { shaped: true, certain: true, tokens: ['E0149'] }, item: '', itemCount: 0 },
          { label: 'A4670', value: 'OOP Only', group: 'BPM', role: 'code', code: { shaped: true, certain: true, tokens: ['A4670'] }, item: '', itemCount: 0 },
          { label: 'Any singular supply code - i.e. A7003, A7004, A7013, A7015', value: 'Needs a supervisor exception', group: 'Nebulizer Supplies Only', role: 'code', code: { shaped: true, certain: false, tokens: [] }, item: '', itemCount: 0 }] }],
      // Cycle 26 F5: what became of every configured payor table (all searched here).
      coverage: [
        { key: 'InsurancePayors', label: 'Medicare / MA', state: 'searched', rows: 1035, unread: 0 },
        { key: 'MedicaidPayors', label: 'Primary Medicaid', state: 'searched', rows: 212, unread: 0 },
        { key: 'UhcPayors', label: 'UHC by state', state: 'searched', rows: 562, unread: 0 },
        { key: 'BcbsPayors', label: 'BCBS / Anthem', state: 'searched', rows: 318, unread: 0 },
        { key: 'ManualMobilityPayors', label: 'Manual Mobility items', state: 'searched', rows: 26, unread: 0 }],
      codeJoin: { attempted: true, error: '' } },
    // D2: the Synonyms editor's "Suggest payor aliases" (kbSuggestPayorSynonyms).
    kbSuggestPayorSynonyms: { payors: 212, groups: [['uhc', 'unitedhealthcare', 'united healthcare', 'united health care'],
      ['hcsc', 'health care service corporation']] },
    searchOopPricing: { total: 2, cap: 8, matches: [
      { name: 'Drive Scout 3 Wheel', code: 'K0800 (C/C)', effective: '09/16/2026', eligibility: 'Open', imageKey: 'oopimg-3f9c2a7b1d4e8f6a0c5b9d21',   // 26post O2: its picture's key
        codes: { raw: 'K0800 (C/C)', shaped: true, certain: true, tokens: ['K0800'] },
        price: '$920.00',
        prices: [{ label: 'OOP Price - pick-up', value: '$920.00' },
                 { label: 'W/ Shipping Cost', value: '$1,070.00' },
                 { label: 'W/ Tech Delivery Cost', value: '$1,220.00' }],
        details: [{ label: 'Category', value: 'POV/Scooter' }, { label: 'Shipping', value: '$150.00' }, { label: 'Comments', value: 'Red, Blue' }] },
      // The shorthand, on the ITEM side: shown, never matched to a payor rule.
      { name: 'Bariatric Transfer Bench', code: 'K0821/23/16', effective: '', eligibility: 'TX, OK',
        codes: { raw: 'K0821/23/16', shaped: true, certain: false, tokens: [] },
        price: '', prices: [], details: [] }] },
    // 25post C1: the eligibility map — a placeholder picture (the real one is
    // drawn by Apps Script's Maps service), the ring round the nearest, one
    // farther warehouse counted rather than drawn.
    oopEligibilityMap: { img: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAoAAAAGQBAMAAADM3cwWAAAAMFBMVEX9+/z6+vro7uTv6/LW6NbV4PXW3tLj0NqvxOy5pcFnj9oufTLTUlLIKCgwZ8weWsibAWkPAAAJzUlEQVR42u2dsWscRxTG3w4nlkEQzpA6GFKmEaQOiODUucYEp4pd+Aik2G7/hsNFpr2/wAQVOpLSDqhJmZAiZUiZ9oRBXhbLuRQnn3TidNrbmXnvzdz3FVII673bH9837+1oZ7Z4Tgp1QgcjSkODy7NuBx7zHnf5WuZzdz7OEOQlAMwS4JAWAAgHQgAIgAAIgCIqANBb5wCICEMACIAACIAiSmc2AQ4EQAAEQACEABAA11QkM5sABwIgAAIgAELZARwCoK8WAIgIQwAIgAAIgCJKZjYBDgRAAARAAIQAEABvKZWHO+BAAARAAARAKD+ABQB66xwAEWEIAAEQAAFQRInMJsCBAAiAAAiAEAAC4G0l8nAHHAiAAAiAAAj11kDbF7Lu+r+/AcD+8IiIfiKilwDYk96VnjyhMQDugK+9wbFe/ppqRjjQhK+9ZcLJB4iKEQ7U4Gs3R3iyZKgWoQKA0y34rhjWRDRtKgC8y37b8K0Q2ukYADfa7z58K4QaTWjk+U1cp0Mn7s5WR1KF5PtEDkbd7HezrTnRBvDZWbcDI7yvw7rd+C0Jjtm+n/Yx0Lplp7eDJmVFykqJSYnf0rBTALzi1052/2ftRBlBKYB2tOPwd/PWZAqA1vXlp42gSY6fMoIyAL34EU2I3F4DnPoCcHruSYwMv4nfGVo9BAUAWm9+S4L7CtA6av3P0mopJPwAPQuItkJi+APchrnwiY4QG/4Au2BWnu4hwCAD4GoYdHsHMFiA1YTYpBpgLSE2qQZYS4hNsgFWEmLDa0Cn/oyaAdqwAV6G2O4PQBvDLuJ1xHAGeBL+pK10iE3KAdYQYsNoQJfUebUBjGRAcQua1A0obUGTugGlLWiSN6CwBU3yBhS2oEnfgLIWNOkbUNaCfGNgumdXANC1cc/fyiE0PAmOfX3OZg2Qwx6jjAFGLiGyZcSwGNBl8RlyEW6z+AgxgJbFHFJlxHAkOIdWUw6g5YmXVBkx2Vgj2yLimMZ3obsREz/BbLJZAnSMRcRlGWG2Dk2mFTTRY8VnC5FW0ETPFadchhFmDFabYYSZQ2UzdKDLO8GxATrWWEn00iavSNnsIowqnNgFucwcyNxZtJk50LIbgv9mBNsgawbo2CPF38jAgYoBWokqbOFAOFBuCBQYBOFAvQCtyOwI9yAIB+oF6IQuyWXjQJEp9pYQYURYsIawVxE4UC1AJ3ZNLhMHCj112xIijAgL1hDuKgIHAqCsor1P5HErFWGq3834PmxwedbtwF3fw/FY0BWXr8NdByKc6BhoJRtpmwFAOBACwKQBulbumlj/MgcH+vaBQNBfcwD0gxcxwlZ0S7rYjeB8Pp8jwp7OA8AA8ADQE14xjDYGSraB4RvBm2PeCt6DBw+GcGB/5yHCAeAB4BaddoAHgB7OA8AA8OLdiVjhNwT0vBXZVm0xmRDYeQAYAB4AboHX9c+aA8Dr57y9BxgC3t4CDAVvLwGeBoQXrw+UnYy5czqmT58HB0aI7d4BjAVPL8BXdDFKAJ5agK+IDmcj/fC0Ajxc/RC8w5Ctwn6avaAn9GLmdY5F6GqbkAMP6ZPFe/rrMNwZi2G8b6tyDPzi8oiKBOApjfCMPvrv05MjmvnDixRb7WMgHZx/SQ8TgKcWIP368T/HupOrG6D5pfh9SGlIJcDBz/Q5AWBfjai4oFruPV05jIEJSSHAi7VfANgnw9c/AbCvBS8Q4f76isLNB0bvGEgpQRQRVGFIDmBVyl5VSRUciAgDIASAAAiAAAgJAGz4+rDNfWgDB6aidB5vm1JT7U2Eo/Aj6wCwt+zqBwD2kqPFEZHbG4Chp2Ms0bsfO1uQcTImThGZR9nM+bP96ANPNywlCJFgejMkjRkehHVeRP3x97fDnB24vojlbfhR6N/v/1R4IxIG4DxKbNe1eFhobAP9I8yxlICI6P0RfZ1dEYmx9uyOUNJgSE9JeI4iKMC74I3iNIK7iLMN7Bdhrtheq1n7lbQD+WJ7K8PXP9MtIvzOW7egQgN2d+Dpbs4LPic9ps7zgZxtYDcHCjpvjaDKPnDwaPsBJxv+38Foyz94pOCiHgX4fh2P2/o+kTud1+F9Hb+J3TeU9APd//3uk/fGOypim4AGgBe4Ct9zh7FD3yHVtLEW4XUHwnkeAMPDE7obLgUiHOX2TO62i/WTB6eIbdgiEmxiQKqK8NaQ9SIC53kAjABPpIqUEhGONQ2/BzWEBoitpwNH0U4tU0WYawieUNUMUOIvcyW37eFAxQAlBkHuIRAOVA2QfxBkHwLhQNUA+QdB9iEwtgNL7gTn5UCJKpyZA5kvqMrNgewjUpMZQOZGphSwoMkpVQIJjg2wyT3B8R1YciY4PweiCqd0M1I1GTqQMVgyj5IwVOGKLb9VjgAZY9Vk6UC2XrqU+UO0YclWrl00C8CGZ3QvhZbhmHysUeUKkKcVrJpcI8zToYmtruUpIlUWnyEGkKGMlGIrOVkizGGOWc4A45eRSmwpMc8f1mPfjZRyiyq4nkyoEj67AoCRy0gpuBmA4TJglezZVQCMakFJAzKOgVWWBmQDGNGCogbkez4wnk1EDcgHMJoFZQ3I+IRqLKPIGpARYCQLChuQ8xnpiuoI/IQNyAmwiXGtlfSWUJxP6UcIcSm+oxvrMofwFqzEtxRkBdhQGfZ6a/ktBXkX2lRhQ1wq2NOSF2DgOlIp2FSQealX0BDXGvYE5V4rFzDEpYpNabkBBgxxpWJXUPbVmsFCXOvY1Jd/uWsVhmCtZFdpfoBNkGGw1LKtr8CC64b8ZxXKSsuu3BIr1sfeBMtKzVv6RJb8j33HLz38hPZM8CwktaLXEsgAbLwI1pr2hRfatcOHoCp+YtueNLO+BHXxk9s3pqmo7FGLS2X8BDfeaaoe3UxZaXsvhuDORU1FVO8W41odPyqeC374wYiodTsNfxvfbyIK8NlZtwOPoxw3JaLJDvF9+3TI+v3ul/A71sdTorqbCWsievtdocyA4i+pH1tHZQeENRHReE7qJL79XTMmovKeYlLXyyOHtIADN5pwqwvrDzMQGqUAIDVXCDdW5KtWUSk+HQA/IKSyXm9rVn22WnxaAK4Q0qb7O8X49AAkasZkN0T45RkRAO5QkW9CHBPR8VrbD4Dd2potOh+iD8xKAAiAAAiAAJiM9M0mwIEACIAACIAQAAJgJxVE5wAIB0IACIAACIAiGgKgrxYAiAhDAAiAAAiAIlI3mwAHAiAAAiAAQgAIgB2l7eEOOBAAARAAARDaH4AFAHrrHAARYQgAARAAAVBEymYT4EAABEAABEAIAAGwq5Q93AEHAiAAAiAAQvsEcAiAvloAICIMASAAAiAAikjXbAIcCICy+h/inkwDP6mTsgAAAABJRU5ErkJggg==', ringMiles: 100,
      nearest: { name: 'Dallas', miles: 12.4 }, shown: ['Dallas', 'Houston', 'San Antonio'], omitted: 1, route: 'Dallas' },   // E2 (b): the drive was drawn
    checkOopEligibility: { success: true, formatted: 'Irving, TX 75038, USA', state: 'TX', city: 'Irving',
      total: 4, cap: 12, warehouses: [{ name: 'Dallas', miles: 12.4, driveMiles: 15.8, address: '1329 W Walnut Hill Ln, Irving, TX 75038' }, { name: 'Houston', miles: 225.0, driveMiles: null }, { name: 'San Antonio', miles: 254.1, driveMiles: null }, { name: 'Honolulu', miles: 3770.2, driveMiles: null }],
      // Round 12 E2 (b): the drives this answer used (checkOopEligibility's `drive`).
      drive: { miles: { Dallas: 15.8 }, fastest: { Dallas: 17.2 }, poly: { Dallas: '_p~iF~ps|U_ulLnnqC_mqNvxq`@' }, noRoute: [], unavailable: [], reason: '', looked: 1 },
      deliveryCities: [{ name: 'Irving', state: 'TX', accepts: 'POV, scooter', served: 'yes' }],   // 26post: what its Accepts cell says
      // 25post B1: a rep sees the COUNT of unusable delivery-table rows on one line.
      locationWarnings: ['a warehouse row with no name'], isAdmin: false, cityFrom: '',
      items: [
        { name: 'Drive Scout 3 Wheel', code: 'K0800 (C/C)', effective: '09/16/2026', eligibility: 'Open', rule: 'open',
          codes: { raw: 'K0800 (C/C)', shaped: true, certain: true, tokens: ['K0800'] },
          price: '$920.00',
          prices: [{ label: 'OOP Price - pick-up', value: '$920.00' },
                   { label: 'W/ Shipping Cost', value: '$1,070.00' },
                   { label: 'W/ Tech Delivery Cost', value: '$1,220.00' }],
          details: [{ label: 'Category', value: 'POV/Scooter' }],
          insurance: { verdict: 'yes', near: false, why: 'Available anywhere in the US.' },
          oop: { verdict: 'yes', near: false, why: 'Available anywhere in the US.', short: 'Available anywhere in the US' } },
        { name: 'Portable Oxygen Concentrator', code: 'E1392', effective: '06/01/2026', eligibility: 'FL, GA, NC', rule: 'states',
          price: '$2,150.00', prices: [{ label: '', value: '$2,150.00' }], details: [],
          insurance: { verdict: 'no', near: false, why: 'TX is not a listed state.' },
          oop: { verdict: 'yes', near: false, why: 'Out of pocket there is no state restriction (the sheet limits insurance orders to FL, GA, NC).' } },
        // Round 12 E2 (b): a radius rule judged on the drive.
        { name: 'Bariatric Power Chair', code: 'K0861', effective: '09/16/2026', eligibility: '100 miles of Dallas warehouse', rule: 'radius',
          price: '$3,980.00', prices: [{ label: '', value: '$3,980.00' }], details: [{ label: 'Category', value: 'Power chair' }],
          insurance: { verdict: 'yes', near: false, drive: true, why: '15.8 mi drive from Dallas (within 100 mi; the fastest route is 17.2 mi).' },
          oop: { verdict: 'yes', near: false, drive: true, why: '15.8 mi drive from Dallas (within 100 mi; the fastest route is 17.2 mi).', short: '15.8 mi from Dallas · limit 100 mi' } },
        // 25post B3: a union that is neither a yes nor a no — one short line per rule.
        { name: 'Island Scooter Program', code: 'K0827', effective: '09/16/2026', eligibility: '100 miles of Honolulu warehouse, or listed cities', rule: 'any',
          price: '$1,480.00', prices: [{ label: '', value: '$1,480.00' }], details: [{ label: 'Category', value: 'POV/Scooter' }],
          insurance: { verdict: 'unknown', near: false, why: '3,770.2 mi from Honolulu (>100 mi). Irving is listed, but its State cell ("Texs") could not be read. Fix it in LocationAcceptance to get a firm answer.',
            parts: [{ rule: 'Distance', verdict: 'no', why: '3,770.2 mi from Honolulu (>100 mi).' },
              { rule: 'City list', verdict: 'unknown', why: 'Irving is listed, but its State cell ("Texs") could not be read. Fix it in LocationAcceptance to get a firm answer.' }] },
          oop: { verdict: 'unknown', near: false, why: '3,770.2 mi from Honolulu (>100 mi). Irving is listed, but its State cell ("Texs") could not be read. Fix it in LocationAcceptance to get a firm answer.',
            parts: [{ rule: 'Distance', verdict: 'no', why: '3,770.2 mi from Honolulu (>100 mi).' },
              { rule: 'City list', verdict: 'unknown', why: 'Irving is listed, but its State cell ("Texs") could not be read. Fix it in LocationAcceptance to get a firm answer.' }] } }] },
    // E6 (cycle 25, G4): an admin's request carries the search hint (the
    // vocabulary terms in its topic that people searched for).
    kbGetContentRequests: { open: [
      { reqId: 'req-1', repName: 'Ana Ruiz', topic: 'Oxygen concentrator cleaning steps', note: '', createdIso: '2026-10-13', ageDays: 2, status: 'open',
        searchHint: [{ term: 'oxygen concentrator', searches: 6, zero: 2 }] }], resolved: [], openCount: 1 },
    // E6 (cycle 25, G4): kbSearchSignalReport_'s shape — the terms that found
    // nothing lead; team-level counts only; one vocabulary source unread.
    kbGetSearchSignal: { days: 90, min: 2, total: 41, more: 0, below: 7, truncated: false, missing: false,
      vocab: { counts: { hcpcs: 38, glossary: 64, tag: 22, heading: 412 }, size: 536, failed: [] },
      terms: [
        { term: 'E0431', source: 'hcpcs', searches: 5, zero: 3 },
        { term: 'oxygen concentrator', source: 'glossary', searches: 6, zero: 2 },
        { term: 'Prior authorization', source: 'heading', searches: 9, zero: 0 },
        { term: 'resupply', source: 'tag', searches: 4, zero: 0 }] },
    kbGetRelated: { items: [] },
    kbRecordView: { ok: true },
    // Pre-pilot observability (operator 2026-08-13) — fire-and-forget beacons
    // + the Admin Overview usage aggregate (INV-185: field names mirror the
    // server's viewUsageAggregate_ / getViewUsageStats shapes).
    recordClientError: { success: true },
    recordViewEnter: { success: true },
    recordPresence: { success: true, logged: true },   // note 10 — the shell's gesture beacon; F30: the row was written
    recordActivityCounts: { success: true, logged: true },   // AC1 — the pause flush
    getViewUsageStats: { url: '', truncated: false, stats: {
      views: [
        { view: 'callNotes', n7: 61, n30: 240, reps30: 7 },
        { view: 'clock', n7: 44, n30: 180, reps30: 8 },
        { view: 'metricsMyStats', n7: 12, n30: 55, reps30: 6 },
        { view: 'timeoff', n7: 8, n30: 31, reps30: 5 },
      ],
      reps: [
        { empId: 'E-101', n30: 88, topView: 'callNotes' },
        { empId: 'E-102', n30: 64, topView: 'clock' },
      ],
      totals: { n7: 125, n30: 506, reps7: 8, reps30: 8 },
      boot: { n7: 41, shell: { n: 41, median: 3120, p90: 5400 }, state: { n: 41, median: 1480, p90: 2600 }, view: { n: 37, median: 5210, p90: 8900 } },
    } },
    // Design handoff PR 4 (K12): the manager fixture carries a critical, an
    // overdue (business-day age past the window), a praise, a replied item and
    // a voided-with-reason row; the rep fixture is POPULATED for the first time
    // (the view had never been shot). Field names mirror coachRowToObj_ +
    // getCoachingDashboard's additive fields (INV-185).
    getCoachingDashboard: { items: [
      { coachId: 'c1', empId: 'E-1088', empName: 'Sam Ortiz', patientTRX: 'TRX-208', severity: 'minor', status: 'open',
        whatHappened: 'Quoted the wrong resupply window to the caller.', whatShould: 'Confirm the 90-day window in the CRM before quoting.',
        createdBy: 'avery@umsupply.com', createdAt: daysAgo(3) + ' 10:00:00', acknowledgedAt: '', ackBy: '',
        voidReason: '', repResponse: '', followUpAt: '', nudgedAt: '', noteId: 'n-4471', noteDate: daysAgo(3), qaFileId: '', imageKey: 'coachimg-0123456789abcdef01234567', handbook: [{ id: 'man-0-2', anchor: '0.2.1', title: '0.2.1 Before anything else' }, { id: 'man-10-15', anchor: '', title: '10.15 Upgrade fees and the waiver matrix' }], audioKey: 'cau-11111111111111111111111111111111', audioRemovedMs: 0, voidedMs: 0, audio: { days: 90, waiting: true, day: '', daysLeft: null },
        ageDays: 2.4, overdueUnacked: false, followUpDue: false, nudgedToday: false },
      { coachId: 'c2', empId: 'E-1090', empName: 'Leo Kim', patientTRX: 'TRX-311', severity: 'praise', badge: true, status: 'open',
        whatHappened: 'Great de-escalation on a billing dispute.', whatShould: '', createdBy: 'avery@umsupply.com',
        createdAt: daysAgo(6) + ' 15:20:00', acknowledgedAt: '', ackBy: '',
        voidReason: '', repResponse: '', followUpAt: '', nudgedAt: '', noteId: '', noteDate: '', qaFileId: '', imageKey: '', handbook: [], audioKey: 'cau-22222222222222222222222222222222', audioRemovedMs: 0, voidedMs: 0, audio: { days: 90, waiting: false, day: daysAgo(-84), daysLeft: 84 },
        ageDays: 4.1, overdueUnacked: false, followUpDue: false, nudgedToday: false },
      { coachId: 'c3', empId: 'E-1088', empName: 'Sam Ortiz', patientTRX: 'TRX-190', severity: 'critical', status: 'open',
        whatHappened: 'Released a shipment without insurance verification; the claim was denied.', whatShould: 'Verification is a hard gate — never release before the auth is on file.',
        createdBy: 'avery@umsupply.com', createdAt: daysAgo(12) + ' 09:10:00', acknowledgedAt: '', ackBy: '',
        voidReason: '', repResponse: '', followUpAt: daysAgo(-2), nudgedAt: daysAgo(1) + ' 08:30:00', noteId: 'n-4402', noteDate: daysAgo(12), qaFileId: 'qa-file-1', imageKey: '', handbook: [], audioKey: '', audioRemovedMs: 0, voidedMs: 0, audio: null,
        ageDays: 8.0, overdueUnacked: true, followUpDue: false, nudgedToday: false },
      { coachId: 'c4', empId: 'E-1042', empName: 'Avery Blake', patientTRX: '', severity: 'major', status: 'acknowledged',
        whatHappened: 'Put a caller on hold for nine minutes without a check-in.', whatShould: 'Check back every two minutes; offer a call-back past five.',
        createdBy: 'avery@umsupply.com', createdAt: daysAgo(9) + ' 13:45:00', acknowledgedAt: daysAgo(7) + ' 09:00:00', ackBy: 'avery@umsupply.com',
        voidReason: '', repResponse: 'Understood — I will set a two-minute timer on holds.', followUpAt: '', nudgedAt: '', noteId: '', noteDate: '', qaFileId: '', imageKey: '', handbook: [], audioKey: 'cau-44444444444444444444444444444444', audioRemovedMs: 0, voidedMs: 0, audio: { days: 90, waiting: false, day: daysAgo(-5), daysLeft: 5 },
        ageDays: 6.3, overdueUnacked: false, followUpDue: false, nudgedToday: false }],
      voided: [
      { coachId: 'c5', empId: 'E-1090', empName: 'Leo Kim', patientTRX: 'TRX-300', severity: 'minor', status: 'void',
        whatHappened: 'Logged against the wrong patient.', whatShould: '', createdBy: 'avery@umsupply.com',
        createdAt: daysAgo(14) + ' 11:00:00', acknowledgedAt: '', ackBy: '',
        voidReason: 'Wrong patient — re-logged as a separate item.', repResponse: '', followUpAt: '', nudgedAt: '', noteId: '', noteDate: '', qaFileId: '', imageKey: '', handbook: [], audioKey: 'cau-55555555555555555555555555555555', audioRemovedMs: 0, voidedMs: Date.now() - 14 * 86400000, audio: { days: 90, waiting: false, day: daysAgo(-16), daysLeft: 16 } }],
      voidedTotal: 1,
      counts: { open: 2, acknowledged: 1, overdueUnacked: 1, praise: 1 },
      reminderDays: 7, businessDayMinutes: 540, todayIso: todayIso,
      // Batch F: the 1-on-1 board — one rep past due, one with none on record,
      // one not due yet (coachOneOnOneFor_'s shape).
      oneOnOne: { cadenceDays: 14, cadenceSet: true, defaultDays: 14, maxDays: 90, todayIso: todayIso,
        reps: [
          { empId: 'E-1042', empName: 'Avery Blake', last: daysAgo(20), count: 3, nextDue: daysAgo(6), due: true, daysOver: 6 },
          { empId: 'E-1088', empName: 'Sam Ortiz', last: '', count: 0, nextDue: '', due: true, daysOver: null },
          { empId: 'E-1090', empName: 'Leo Kim', last: daysAgo(5), count: 1, nextDue: daysAgo(-9), due: false, daysOver: null }],
        history: {
          'E-1042': [{ id: 'oo-1', date: daysAgo(20), byName: 'Robin Choudhury', note: 'Hold times and the callback habit; check in again in two weeks.', mine: true },
                     { id: 'oo-2', date: daysAgo(36), byName: 'Robin Choudhury', note: '', mine: true }],
          'E-1090': [{ id: 'oo-3', date: daysAgo(5), byName: 'Robin Choudhury', note: 'First 1-on-1 — goals for the quarter.', mine: true }] } },
      analytics: { total: 4, acknowledged: 1, ackRatePct: 33, medianDaysToAck: 1.6, overdueUnacked: 1,
        bySeverity: { praise: 1, minor: 1, major: 1, critical: 1 },
        perRep: [
          { empId: 'E-1088', empName: 'Sam Ortiz', total: 2, acknowledged: 0, overdue: 1, ackRatePct: 0, medianDaysToAck: null },   // D2: nothing acked → no median
          { empId: 'E-1042', empName: 'Avery Blake', total: 1, acknowledged: 1, overdue: 0, ackRatePct: 100, medianDaysToAck: 1.6 },
          { empId: 'E-1090', empName: 'Leo Kim', total: 1, acknowledged: 0, overdue: 0, ackRatePct: 0, medianDaysToAck: null }] } },
    getMyCoaching: { items: [
      { coachId: 'm1', empId: 'E-1042', empName: 'Avery Blake', patientTRX: 'TRX-508', severity: 'major', status: 'open',
        whatHappened: 'Quoted a delivery date the warehouse could not meet.', whatShould: 'Check the carrier ETA in the CRM before committing to a date.',
        createdBy: 'robin@umsupply.com', createdByName: 'Robin Choudhury', createdAt: daysAgo(2) + ' 14:05:00', acknowledgedAt: '', ackBy: '',
        voidReason: '', repResponse: '', followUpAt: daysAgo(-5), nudgedAt: '', noteId: 'n-4510', noteDate: daysAgo(2), qaFileId: '', imageKey: '', handbook: [{ id: 'man-6-5', anchor: '', title: '6.5 What happens on an in-person delivery' }], audioKey: 'cau-11111111111111111111111111111111', audioRemovedMs: 0, voidedMs: 0, audio: { days: 90, waiting: true, day: '', daysLeft: null }, ageDays: 1.2 },
      { coachId: 'm2', empId: 'E-1042', empName: 'Avery Blake', patientTRX: 'TRX-471', severity: 'praise', badge: true, status: 'open',
        whatHappened: 'Walked a nervous first-time CPAP user through mask fitting with real patience — the follow-up survey called you out by name.', whatShould: '',
        createdBy: 'robin@umsupply.com', createdByName: 'Robin Choudhury', createdAt: daysAgo(5) + ' 16:40:00', acknowledgedAt: '', ackBy: '',
        voidReason: '', repResponse: '', followUpAt: '', nudgedAt: '', noteId: '', noteDate: '', qaFileId: '', imageKey: '', handbook: [], audioKey: 'cau-22222222222222222222222222222222', audioRemovedMs: 0, voidedMs: 0, audio: { days: 90, waiting: false, day: daysAgo(-85), daysLeft: 85 }, ageDays: 3.5 },
      { coachId: 'm3', empId: 'E-1042', empName: 'Avery Blake', patientTRX: '', severity: 'minor', status: 'acknowledged',
        whatHappened: 'Missed the callback-number field on two notes in a row.', whatShould: 'The callback number is the first field for a reason — fill it before the narrative.',
        createdBy: 'robin@umsupply.com', createdByName: 'Robin Choudhury', createdAt: daysAgo(40) + ' 09:12:00', acknowledgedAt: daysAgo(39) + ' 10:00:00', ackBy: 'avery@umsupply.com',
        voidReason: '', repResponse: 'Got it — I moved the number to the top of my template.', followUpAt: '', nudgedAt: '', noteId: '', noteDate: '', qaFileId: '', imageKey: '', handbook: [], audioKey: 'cau-33333333333333333333333333333333', audioRemovedMs: Date.now() - 3 * 86400000, voidedMs: 0, audio: { removed: daysAgo(3) }, ageDays: 28 }],
      businessDayMinutes: 540 },
    // ── Batch-7 (cycle 17): the Admin panel scenario. Field names mirror the
    // server return sites (INV-185): getAdminConfig's config bag, the
    // computeAutomationHealth_ report (syncFails/automationLastRuns/digests/
    // cdr/detectors/clientErrors/witnessFails/selfTest/intakeCatalog), the
    // getStorageHealth probe rows, deployReadinessItems_'s {items, summary},
    // getRetentionConfig's {value, source} pairs, and the taxonomy/trends/
    // audit-log walk outcomes (skippedReps — cycle-17 batch 2).
    getAdminConfig: {
      departmentEmails: { Billing: 'billing@umsupply.com', Shipping: 'shipping@umsupply.com', Resupply: 'resupply@umsupply.com' },
      stateTaxRates: { TX: 0.0825, OK: 0.045 },
      updateSuggestions: { Billing: ['Close Order', 'OOP Order'] },
      defaultSuggestions: ['Close Order', 'Verified Shipping', 'Repeat Resupply'],
      emailTemplates: [{ name: 'Win-Back Survey', recipientType: 'customer', body: 'Hi {name}, we would love your feedback.' }],
      externalLinks: [{ label: 'Google review', url: 'https://g.page/r/example', category: 'review' }],
      deptAutoClose: { seed: 30, min: 30, max: 365, days: 30, source: 'default', unreadable: false },   // 28post Batch A
      deptSla: { defaultDays: 2, targets: { Billing: 1 }, legacy: false, businessDayHours: 9, departments: ['Billing', 'Shipping', 'Resupply'] },   // M6: working days
      // F15 (Cycle 28): adminCfgStamps_'s shape — a digest per card, sent back by its save.
      cfgStamps: { departmentEmails: 'd1', stateTaxRates: 'd2', updateSuggestions: 'd3', emailTemplates: 'd4', externalLinks: 'd5', autoTagRules: 'd6',
        spanishMembers: 'd7', qaMembers: 'd8', breakSchedules: 'd9', qaCriteria: 'd10', deptSla: 'd11', kbAi: 'd12', kpiBands: 'd13', deptAutoClose: 'd14' },
      kpiBands: { live: { transfer: [25, 29, 32, 35], coverage: [90, 75, 60, 50] }, seed: { transfer: [25, 29, 32, 35], coverage: [90, 75, 60, 50] }, unreadable: [] },   // 28post Batch 1
      // Batch Q — propBudgetsFor_(ADMIN_PROP_KEYS_)'s shape (INV-185): every
      // editor shows the STORED value's size. One key deliberately past 80%
      // so the warn tone is on camera, the rest comfortable.
      propValueMax: 9000,
      propBudget: (function () {
        var b = {}, sizes = { CN_DEPARTMENT_EMAILS: 180, CN_STATE_TAX_RATES: 64, CN_UPDATE_SUGGESTIONS: 120,
          CN_EMAIL_TEMPLATES: 7620, CN_EXTERNAL_LINKS: 96, CN_AUTO_TAG_RULES: 310, DR_SLA_TARGETS: 28, KPI_BANDS: 56,
          SPANISH_INBOX_MEMBERS: 44, SHIFT_BREAK_SCHEDULES: 640, QA_SCORECARD_CRITERIA: 410,
          QA_MEMBERS: 22, CN_FEATURE_FLAGS: 58, CN_ARCHIVED_TAGS: 0 };
        Object.keys(sizes).forEach(function (k) {
          b[k] = { key: k, bytes: sizes[k], max: 9000, pct: Math.round(sizes[k] * 100 / 9000), set: sizes[k] > 0 };
        });
        return b;
      })(),
      // QA reviewers editor (operator testing note 8, 2026-09-10) — the sorted
      // QA_MEMBERS list getAdminConfig ships; one non-manager reviewer on camera.
      qaMembers: ['ines@umsupply.com'],
      // Break-schedule editor (operator 2026-08-27) — shape mirrors
      // breakSchedulesAdminView_'s return (INV-185): DEFAULT first, one
      // CUSTOM per-tz section (editable rows on camera) + one inherited.
      breakSchedules: {
        schedules: [
          { key: 'DEFAULT', custom: false, breaks: [
            { label: 'Morning break', start: '10:30', len: 15 },
            { label: 'Lunch', start: '12:30', len: 60 },
            { label: 'Afternoon break', start: '15:00', len: 15 }] },
          { key: 'Asia/Manila', custom: true, breaks: [
            { label: 'Merienda', start: '15:30', len: 20 },
            { label: 'Lunch', start: '12:00', len: 45 }] },
        ],
        // Per-agent layer (operator 2026-09-02) — shape mirrors the server's
        // `employees` / `roster` / `workAnchorTz` fields (INV-185): one agent
        // on the work anchor, one whose roster row still says Kolkata (the
        // warn pill on camera), and a picker roster of the fixture reps.
        employees: [
          { id: 'E-1042', name: 'Avery Blake', onRoster: true, timezone: 'Asia/Kolkata', tzMismatch: true, breaks: [
            { label: 'Morning break', start: '10:15', len: 15 },
            { label: 'Lunch', start: '12:00', len: 60 },
            { label: 'Afternoon break', start: '15:15', len: 15 }] },
          { id: 'E-1077', name: 'Sam Ortiz', onRoster: true, timezone: 'America/Chicago', tzMismatch: false, breaks: [
            { label: 'Morning break', start: '10:45', len: 15 },
            { label: 'Lunch', start: '13:00', len: 60 },
            { label: 'Afternoon break', start: '15:45', len: 15 }] },
        ],
        roster: [
          { id: 'E-1042', name: 'Avery Blake', timezone: 'Asia/Kolkata', tzMismatch: true },
          { id: 'E-1090', name: 'Leo Kim', timezone: 'Asia/Manila', tzMismatch: true },
          { id: 'E-1055', name: 'Nina Patel', timezone: 'America/Chicago', tzMismatch: false },
          { id: 'E-1077', name: 'Sam Ortiz', timezone: 'America/Chicago', tzMismatch: false },
        ],
        workAnchorTz: 'America/Chicago',
        reminderMin: 10, configReminderMin: 10,
        rosterTimezones: ['America/Chicago', 'Asia/Kolkata', 'Asia/Manila'],
      },
      featureFlags: {
        registry: [
          { key: 'showTeammateStatus', label: 'Teammate status card', description: 'Show the teammate status card on the Clock page.', default: true, scope: 'both' },
          { key: 'voiceInput', label: 'Voice dictation (Call Notes)', description: 'Mic-to-text on the Issue / Resolution fields.', default: false, scope: 'client', danger: 'Routes audio outside the BAA boundary.' },
          { key: 'managerDailyBrief', label: 'Manager daily brief', description: 'One consolidated morning email per manager.', default: false, scope: 'server' }],
        values: { showTeammateStatus: true, voiceInput: false, managerDailyBrief: false },
      },
      kbAi: { dailyCap: 3, model: 'claude-haiku-4-5', models: ['claude-haiku-4-5', 'claude-sonnet-5'], hasKey: false, spend: { date: todayIso, usd: 0, calls: 0 } },
    },
    // Team Notes (callNotesManage) — the manager surface, never shot until
    // 2026-08-31. Item keys MIRROR callNoteRowToObject_'s return plus the two
    // fields managerAggregateFlagged_ attaches (repId/repName) — INV-185: a
    // paraphrase here drifts and the screenshot then lies with confidence.
    managerGetTrainingQueue: { flagType: 'training', skippedReps: [], results: [
      { noteId: 'n-tq1', timestamp: daysAgo(0) + 'T09:14:00', dateLocal: daysAgo(0),
        callback: '(555) 123-4567', caller: 'Dana Reyes', relationship: 'Patient',
        patientAndTrx: 'M. Alvarez · TRX-88421', issue: 'Asked whether a replacement cushion needs a new order.',
        transferredTo: '', resolution: 'Told them I would check and call back.',
        flagType: 'training', emailedAt: '', emailDepartments: '',
        subform: { trainingQuestion: 'Does a cushion swap need a new order, or can it ride the existing one?' },
        rowIndex: 12, repId: 'E-1042', repName: 'Avery Blake' },
      { noteId: 'n-tq2', timestamp: daysAgo(1) + 'T15:02:00', dateLocal: daysAgo(1),
        callback: '(555) 998-2010', caller: 'Priya Nair', relationship: 'Caregiver',
        patientAndTrx: 'R. Okafor · TRX-90117', issue: 'Insurance changed mid-cycle.',
        transferredTo: 'Billing', resolution: 'Escalated to Billing.',
        flagType: 'training', emailedAt: daysAgo(1) + 'T15:20:00', emailDepartments: 'Billing',
        subform: { trainingQuestion: 'Which team owns a mid-cycle payor change?',
          trainingReply: 'Billing owns it — log the note and transfer.',
          trainingReplyBy: 'robin@umsupply.com', trainingReplyAt: daysAgo(0) + 'T08:40:00' },
        rowIndex: 31, repId: 'E-1088', repName: 'Sam Ortiz' }] },
    managerGetReviewCandidates: { flagType: 'review', skippedReps: [], results: [
      { noteId: 'n-rv1', timestamp: daysAgo(2) + 'T11:33:00', dateLocal: daysAgo(2),
        callback: '(555) 771-0044', caller: 'Marcus Webb', relationship: 'Patient',
        patientAndTrx: 'M. Webb · TRX-77310', issue: 'Long call — patient upset about a delayed shipment.',
        transferredTo: '', resolution: 'Apologised, confirmed the new ship date.',
        flagType: 'review', emailedAt: '', emailDepartments: '',
        subform: { reviewComment: 'Not sure I handled the escalation well — worth a listen.' },
        rowIndex: 44, repId: 'E-1090', repName: 'Leo Kim' }] },
    getEnrolledCallNotesReps: { reps: [
      { id: 'E-1042', name: 'Avery Blake' }, { id: 'E-1088', name: 'Sam Ortiz' }, { id: 'E-1090', name: 'Leo Kim' }] },
    // The Per-Rep view (operator 2026-09-10 — the Coach button had never been
    // on camera, which is how it shipped unstyled). A FUNCTION of (repId, date):
    // the server echoes both and names the rep (INV-185 F14).
    managerGetCallNotes: function (repId, date) {
      var names = { 'E-1042': 'Avery Blake', 'E-1088': 'Sam Ortiz', 'E-1090': 'Leo Kim' };
      return { date: date, filter: '', notes: [note(0), note(1), note(2)], repName: names[repId] || 'Rep', repId: repId, timezone: 'Asia/Kolkata' };
    },
    // 26post R3 — Team Notes' All view (the default tab): every rep's notes for
    // a day, each carrying repId/repName as managerGetTeamCallNotes attaches
    // them (INV-185), newest first, with the server's count fields.
    managerGetTeamCallNotes: function (date) {
      var reps = [['E-1042', 'Avery Blake'], ['E-1088', 'Sam Ortiz'], ['E-1090', 'Leo Kim']];
      var notes = [0, 1, 2, 3, 4].map(function (i) {
        var n = note(i % 3), r = reps[i % 3];
        return Object.assign({}, n, { noteId: n.noteId + '-' + r[0], repId: r[0], repName: r[1] });
      });
      notes.sort(function (a, b) { return String(b.timestamp).localeCompare(String(a.timestamp)); });   // the server's order
      return { date: date, notes: notes, total: notes.length, truncated: false, reps: 3, skippedReps: [], archivedBefore: '' };
    },
    getCallNotesTagTaxonomy: {
      tags: [
        { tag: 'resupply', count: 41, lastSeen: daysAgo(0), archived: false },
        { tag: 'billing', count: 26, lastSeen: daysAgo(1), archived: false },
        { tag: 'mask-fit', count: 12, lastSeen: daysAgo(4), archived: false }],
      archivedOnlyTags: [{ tag: 'legacy-tag', count: 0, lastSeen: '', archived: true }],
      // F-12 — the server has always returned totalNotes (every enrolled rep's
      // notes); the fixture omitted it, so the Admin strip's team-wide Notes
      // cell shot as a dash (INV-185: a fixture mirrors the real contract).
      totalNotes: 1284, repsScanned: 3, skippedReps: [],
    },
    getCallNotesTagTrends: (function () {
      var mk = function (tag, base) {
        var c = []; for (var i = 0; i < 12; i++) c.push((i * base + tag.length) % 7);
        var total = 0; c.forEach(function (x) { total += x; });
        return { tag: tag, counts: c, total: total, delta: c[11] - c[10] };
      };
      return { weekStarts: [], series: [mk('resupply', 3), mk('billing', 2), mk('mask-fit', 1)], weeks: 12, skippedReps: [] };
    })(),
    getCallNotesAuditLog: {
      rows: [
        { timestamp: daysAgo(0) + ' 10:44:12', timestampMgr: daysAgo(0) + ' 00:14:12', repId: 'E-1042', repName: 'Avery Blake', actorEmail: 'avery@umsupply.com', action: 'CallNoteEmail', noteId: 'note-2', dateLocal: daysAgo(0) },
        { timestamp: daysAgo(1) + ' 16:02:40', timestampMgr: daysAgo(1) + ' 05:32:40', repId: 'E-1088', repName: 'Sam Ortiz', actorEmail: 'mgr@umsupply.com', action: 'CallNoteTrainingReply', noteId: 'note-9', dateLocal: daysAgo(1) }],
      truncated: false,
    },
    // Admin -> Sheets (2026-09-01 follow-on): the sub-tab had NO fixture at any
    // viewport, so its scenario rendered a loader and its "0 overflow" meant
    // nothing. A FUNCTION of viewKey, not a frozen object (INV-185's F14 rule):
    // the key decides label/columns/rows/legend, so a static fixture would show
    // the AuditLog rows under whichever label the picker last selected. Field
    // names mirror adminSheetView_auditLog_ / adminSheetViewBuild_'s return
    // sites; the rows cover all four row tones plus the neutral default.
    getAdminSheetView: function (viewKey) {
      var url = 'https://docs.google.com/spreadsheets/d/FIXTURE/edit#gid=0';
      var row = function (n, tone, cells) {
        return { cells: cells, tone: tone, rowUrl: url + '&range=A' + n };
      };
      if (viewKey === 'kb') {
        return {
          ok: true, viewKey: 'kb', label: 'Knowledge Base \u00b7 KB', storeUrl: url,
          columns: [
            { key: 'title', label: 'Title' }, { key: 'dept', label: 'Department' },
            { key: 'type', label: 'Type' }, { key: 'updated', label: 'Updated' },
            { key: 'reviewed', label: 'Reviewed' }],
          rows: [
            row(14, '', { title: 'Shipping escalation path', dept: 'Shipping', type: 'article', updated: daysAgo(3), reviewed: daysAgo(3) }),
            row(13, 'warn', { title: 'PAP resupply eligibility', dept: 'Resupply', type: 'article', updated: daysAgo(140), reviewed: '' }),
            row(12, '', { title: 'Payor acceptance legend', dept: 'Billing', type: 'embed', updated: daysAgo(9), reviewed: daysAgo(9) })],
          truncated: false,
          legend: [{ tone: 'warn', label: 'review due (90d+)' }],
        };
      }
      if (viewKey === 'trainingAssign' || viewKey === 'trainingComplete') {
        var isAssign = viewKey === 'trainingAssign';
        return {
          ok: true, viewKey: viewKey, storeUrl: url,
          label: isAssign ? 'Training \u00b7 Assignments' : 'Training \u00b7 Completions',
          columns: isAssign
            ? [{ key: 'item', label: 'Item' }, { key: 'target', label: 'Assigned to' },
               { key: 'assignedAt', label: 'Assigned' }, { key: 'due', label: 'Due' },
               { key: 'revoked', label: 'Revoked' }]
            : [{ key: 'item', label: 'Item' }, { key: 'emp', label: 'Employee' },
               { key: 'completedAt', label: 'Completed' }, { key: 'via', label: 'Via' }],
          rows: isAssign
            ? [row(8, '', { item: 'kb:kb-1', target: '*', assignedAt: daysAgo(6), due: daysAgo(-8), revoked: '' }),
               row(7, 'muted', { item: 'kb:kb-2', target: 'E-1088', assignedAt: daysAgo(30), due: daysAgo(-1), revoked: daysAgo(4) })]
            : [row(5, '', { item: 'kb:kb-1', emp: 'Avery Blake', completedAt: daysAgo(2), via: 'read' }),
               row(4, '', { item: 'quiz:q-1', emp: 'Sam Ortiz', completedAt: daysAgo(5), via: 'quiz' })],
          truncated: false,
          legend: isAssign ? [{ tone: 'muted', label: 'revoked' }] : [],
        };
      }
      return {
        ok: true, viewKey: 'auditLog', label: 'AuditLog \u00b7 ADP', storeUrl: url,
        mgrTzAbbr: 'CST',
        columns: [
          { key: 'ts', label: 'Time' }, { key: 'action', label: 'Action' },
          { key: 'rep', label: 'Employee' }, { key: 'actor', label: 'Actor' },
          { key: 'notes', label: 'Detail' }],
        rows: [
          row(982, 'danger', { ts: daysAgo(0) + ' 04:12:00', action: 'PunchDelete', rep: 'Sam Ortiz',
            actor: 'robin@umsupply.com', notes: 'duplicate collapsed (sheet doctor)' }),
          row(981, 'warn', { ts: daysAgo(0) + ' 03:58:41', action: 'PersonalSheetSyncFail', rep: 'Leo Kim',
            actor: 'system', notes: 'ClockIn: personal Sheet unreachable' }),
          row(980, 'info', { ts: daysAgo(0) + ' 02:00:07', action: 'CallNotesArchive', rep: '', actor: 'system',
            actorEmail: '', notes: 'rowsArchived=412; reps=7' }),
          row(979, '', { ts: daysAgo(1) + ' 17:44:19', action: 'TimeOffStatusChange', rep: 'Avery Blake',
            actor: 'robin@umsupply.com', notes: 'Pending -> Approved; annual -1.0' }),
          row(978, '', { ts: daysAgo(1) + ' 16:02:40', action: 'CallNoteTrainingReply', rep: 'Sam Ortiz',
            actor: 'robin@umsupply.com', notes: 'noteId=note-9' })],
        truncated: true,
        legend: [
          { tone: 'danger', label: 'destructive' },
          { tone: 'warn', label: 'degradation' },
          { tone: 'info', label: 'automation' }],
      };
    },
    getRetentionConfig: {
      archiveDays: { value: 0, source: 'default' },
      retentionDays: { value: 0, source: 'default' },
      archiveRetentionDays: { value: 0, source: 'default' },
      // Cycle-18 F11 follow-on — the two diagnostics windows (field names
      // mirror getRetentionConfig's return site, INV-185).
      viewUsageDays: { value: 0, source: 'default' },
      clientErrDays: { value: 0, source: 'default' },
      warnings: [], archiveTab: 'NotesArchive',
    },
    getCallNotesEnrollment: { enrolled: [
      { id: 'E-1042', name: 'Avery Blake' }, { id: 'E-1088', name: 'Sam Ortiz' }],
      unenrolled: [{ id: 'E-1090', name: 'Leo Kim' }] },
    // Team-member onboarding (2026-08-07) — field names mirror
    // getOnboardingPanel's return site (INV-185). Covers every roster
    // readiness state: fully-ready, needs-provisioning, blank manager, and
    // unknown manager email. CDR readiness rides the sibling fixture below.
    getOnboardingPanel: {
      reps: [
        { id: 'E-1042', name: 'Avery Blake', email: 'avery@example.invalid', timezone: 'Asia/Kolkata',
          tzValid: true, enrolled: true, managerEmail: 'robin@example.invalid', managerEmailKnown: true,
          isManager: true, startDate: '2025-03-03', endDate: '' },   // FO-26-109
        { id: 'E-1090', name: 'Leo Kim', email: 'leo@example.invalid', timezone: 'Asia/Manila',
          tzValid: true, enrolled: false, managerEmail: 'robin@example.invalid', managerEmailKnown: true,
          isManager: false },
        { id: 'E-1091', name: 'Nina Patel', email: 'nina@example.invalid', timezone: 'America/Chicago',
          tzValid: true, enrolled: true, managerEmail: '', managerEmailKnown: false,
          isManager: false },
        { id: 'E-1088', name: 'Sam Ortiz', email: 'sam@example.invalid', timezone: 'America/Chicago',
          tzValid: true, enrolled: true, managerEmail: 'ghost@example.invalid', managerEmailKnown: false,
          isManager: false },
      ],
      // {id,name,incomplete} since 2026-08-08 — an offboarded row (kept its
      // roster data) vs a hand-stubbed one (ID reserved, never usable).
      offboarded: [{ id: 'E-1099', name: 'Jo Tran', incomplete: false, startDate: '', endDate: '2026-10-31' },   // FO-26-109
                   { id: 'E-1120', name: 'Pat Rivera', incomplete: true, startDate: '', endDate: '' }],
      managers: ['robin@example.invalid'],
      departments: ['Billing', 'Shipping', 'Resupply', 'Intake'],
      timezones: ['America/Chicago', 'Asia/Kolkata', 'Asia/Manila'],
      hasBiweeklyAnchor: true, anchorOwner: 'Avery Blake',
      // The panel no longer carries CDR readiness — it is a second-stage read
      // (getOnboardingCdrReadiness) so the roster panel paints immediately.
      cdr: { deferred: true },
      callerEmail: 'avery@example.invalid',
    },
    // Mirrors getOnboardingCdrReadiness's return site (INV-185): seen names +
    // an alias suggestion for the one the phone system spells differently.
    getOnboardingCdrReadiness: {
      ok: true, from: daysAgo(6), to: todayIso,
      seen: { 'Avery Blake': true, 'Sam Ortiz': true },
      alias: { 'Leo Kim': 'Kim, Leo' },
    },
    managerGetUnresolvedActionCount: { count: 1, partial: false },
    getDeployReadiness: {
      items: [
        { key: 'managers', label: 'Manager emails configured', status: 'ok', detail: '2 configured' },
        { key: 'ADP_SS_ID', label: 'Time Clock / ADP', status: 'ok', detail: 'Reachable · tz matches' },
        { key: 'KB_SS_ID', label: 'Knowledge Base + Training', status: 'ok', detail: 'Reachable · tz matches' },
        { key: 'INTAKE_SS_ID', label: 'Intake (PHI)', status: 'ok', detail: 'Reachable · tz matches' },
        { key: 'FORMS_SS_ID', label: 'Forms (PHI)', status: 'warn', detail: 'Optional — unset (falls back to the ADP sheet)' },
        { key: 'DEPT_REQUESTS_SS_ID', label: 'Dept Requests (PHI-adjacent)', status: 'warn', detail: 'Optional — unset (falls back to the ADP sheet)' },
        { key: 'QA_SS_ID', label: 'QA (recordings)', status: 'warn', detail: 'Optional — unset (no fallback store, by design — INV-196)' },
        { key: 'digests', label: 'Digest heartbeats', status: 'warn', detail: 'No heartbeat recorded yet (fresh deploy)' },
        // ADM-09 (cycle 23): the row built from the health dot's own problem list.
        // ADM-09: the SAME problem list getAutomationHealth's fixture carries (one open-punch line), so the
        // Overview and the System tab cannot disagree in the shots.
        { key: 'health', label: 'Automation health (what the health dot counts)', status: 'warn', detail: '1 issue(s): Open punches: 2 day(s) across 1 rep(s) have no usable clock-in/clock-out pair — Jordan Reyes (2). Those days earn no hours and no PTO until they are fixed (checked 2026-08-16…2026-09-13).' }],
      summary: { ok: 4, warn: 4, fail: 0 },
      configTimezone: 'Asia/Kolkata',
    },
    // X1 (cycle 22): the Reference-lookups diagnostics (T8). It had NO fixture,
    // so all 16 Admin scenarios logged it missing and the panel was only ever
    // photographed as "no fixture". The shape is getOopPricingDiagnostics'
    // own: the operator's real column order (HCPCS in A, the item in C), a
    // delivery table with its header ROLES (K12 — "Delivery City" reads as the
    // accepts column, which is the surprise the panel exists to show), and one
    // Area Eligibility value the grammar cannot read, so the warn renders.
    getOopPricingDiagnostics: {
      tab: 'OopPricing', rows: 42, nameCol: 'Item', nameByHeader: true, truncated: false, missing: [],
      cols: [{ header: 'HCPCS', role: 'code' }, { header: 'Category', role: '\u2014' }, { header: 'Item', role: 'name (the searched column)' },
        { header: 'Pick-Up Price', role: 'price' }, { header: 'W/ Shipping Cost', role: 'price' }, { header: 'Area Eligibility', role: 'eligibility' },
        { header: 'Effective', role: 'effective' }],
      warehouses: [{ name: 'Dallas', address: '2150 Irving Blvd, Dallas, TX 75207' }, { name: 'San Antonio', address: '8910 Broadway, San Antonio, TX 78217' }],
      locationTab: 'LocationAcceptance', locationError: '',
      locCols: [{ header: 'Type', role: 'type' }, { header: 'Name', role: 'name' }, { header: 'Address', role: 'address' },
        { header: 'State', role: 'state' }, { header: 'Delivery City', role: 'accepts' }],
      cities: 6, locNoAddress: [], locUnreadable: [{ name: 'Waco', reason: 'its State "Texs" is not a US state or code' }],
      eligibility: { open: 18, states: 9, radius: 11, cities: 1, any: 2, unknownCount: 1,
        unknown: [{ item: 'Drive Scout 4', value: '100 miles of Dallas except weekends' }] },
      sample: [],
      // 26post O2: the item-picture index (oopImageIndexSummary_'s shape) — one picture that failed.
      images: { read: true, items: 42, withImage: 37, readAt: daysAgo(1) + ' 09:12:04', later: 0,
        failed: [{ item: 'Bariatric Transfer Bench', code: 'K0821/23/16', why: 'the image address answered 404' }] },
    },
    // FO-26-112: the external composer's form catalog — getFormCatalog's {forms}
    // shape (CONFIG.CALL_NOTES.FORM_CATALOG's ids, names and categories).
    getFormCatalog: { forms: [
      { id: 'eaa', name: 'Economic Assistance Application', category: 'customer', interactive: true },
      { id: 'pt-ot-rx', name: 'PT/OT Prescription', category: 'provider', interactive: false },
      { id: 'seating-eval', name: 'Seating Evaluation Form', category: 'provider', interactive: false },
    ] },
    // FO-26-107: the notes a rep's coverage did not count — managerGetThinNotes' shape.
    managerGetThinNotes: function (repId, from, to) {
      return { rep: 'Sam Ortiz', from: from, to: to, filler: 3, bursts: 5, truncated: false, items: [
        { noteId: 'n-1', date: from, time: '09:12', reasons: ['empty'] },
        { noteId: 'n-2', date: from, time: '10:40', reasons: ['placeholder'] },
        { noteId: 'n-3', date: from, time: '10:41', reasons: ['copy', 'burst'] },
        { noteId: 'n-4', date: from, time: '10:41', reasons: ['burst'] }] };
    },
    // 26post N: the signed-in person's email settings — getMyNotifyPrefs' shape
    // (the registry's labels, as a manager who is also a Spanish member sees them).
    getMyNotifyPrefs: {
      types: [
        { key: 'adjustDecision', group: 'all', on: true, label: 'Your punch adjustment was approved or denied', inApp: 'Time / PTO — your adjustment requests' },
        { key: 'timeOffDecision', group: 'all', on: true, label: 'Your time-off request was decided', inApp: 'Time / PTO — your requests' },
        { key: 'missedPunchRep', group: 'all', on: true, label: 'You did not clock out yesterday', inApp: 'the Dashboard and Time / PTO' },
        { key: 'payWeek', group: 'all', on: false, label: 'Check your timesheet before the pay week closes', inApp: 'Time / PTO — the pay statement' },
        { key: 'trainingAssigned', group: 'all', on: true, label: 'New training assigned to you', inApp: 'Training — My Training' },
        { key: 'formSubmission', group: 'all', on: true, label: 'A form you sent was filled in', inApp: 'Call Notes — Sent Forms' },
        { key: 'eod', group: 'all', on: false, label: 'End of day: your action notes still open', inApp: 'Call Notes — Log and History' },
        { key: 'spanishAssigned', group: 'spanish', on: true, label: 'Spanish Inbox requests assigned to you', inApp: 'the Spanish Inbox and Needs you' },
        { key: 'adjustRequests', group: 'manager', on: true, label: 'A rep asked for a punch adjustment (and the older-date alert)', inApp: 'Manage Time — Needs you' },
        { key: 'missedPunch', group: 'manager', on: true, viaBrief: true, label: 'Missed clock-outs, the morning summary', inApp: 'Manage Time — Missed clock-outs' },
        { key: 'trainingQuestion', group: 'manager', on: true, label: 'A rep asked a training question', inApp: 'Team Notes' },
        { key: 'flagDigests', group: 'manager', on: true, viaBrief: true, label: 'The urgent-note digest and the weekly training and review digests', inApp: 'Team Notes' },
        { key: 'trainingOverdue', group: 'manager', on: true, viaBrief: true, label: 'Your team\'s overdue training, documents, coaching and 1-on-1s', inApp: 'Training — Team Training, Issue Docs and Coaching' },
        { key: 'deptReqReminder', group: 'manager', on: true, viaBrief: true, label: 'Department requests past their target', inApp: 'Dept Requests' },
        { key: 'spanishEscalation', group: 'manager', on: true, label: 'Spanish Inbox requests past the escalation age', inApp: 'the Spanish Inbox' },
        { key: 'managerBrief', group: 'manager', on: true, label: 'The manager daily brief', inApp: 'the Dashboard — Needs you' },
      ],
      always: [
        { key: 'docs', label: 'Documents to sign, and their reminders', why: 'Always emailed — an HR document waits for your signature.' },
        { key: 'coaching', label: 'Coaching items, acknowledgements and the weekly recap', why: 'Always emailed — coaching is part of your record.' },
        { key: 'formFailed', label: 'A form someone filled in could not be saved', why: 'Always emailed — what they typed is lost unless you send the form again.' },
        { key: 'system', label: 'The app\'s own alarms — automation health, the self-test, error spikes, the payroll export', why: 'Always emailed — they say the app itself needs a look.' },
      ],
      briefOn: true,
      briefKey: 'managerBrief',   // F30 (Cycle 28): the four `viaBrief` rows above ride it
    },
    // 26post N: one switch pressed — the server's {success, on} answer.
    saveMyNotifyPrefs: function (changes) {
      var on = {};
      Object.keys(changes || {}).forEach(function (k) { on[k] = !!changes[k]; });
      return { success: true, on: on };
    },
    // 26post O2: the admin press — syncOopItemImages' own answer.
    syncOopItemImages: { success: true, tab: 'OopPricing', column: 'Image', items: 42, withImage: 37, read: 4, kept: 32, stored: 3, later: 0, none: 5,
      failed: [{ item: 'Bariatric Transfer Bench', code: 'K0821/23/16', why: 'the image address answered 404' }], readAt: daysAgo(0) + ' 10:02:11' },
    // 26post O2: item pictures by key — getOopItemImages' {images, missing, failed}, the getKbImages shape.
    getOopItemImages: function (keys) {
      var png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAIAAADYYG7QAAAAe0lEQVR42u3YMQ6AQAhEUU5ibW3tSTyiJ/FW2NnomgUCWc2fUE9eO4gOFgEECBAgQIAAAWrnWJfWVYNeKEGW5Gl8JknVOEySrbGapEBjMn0WFNT0mwABAgRIdd72ygMECBCg8UFXpqc4VoqpB9CvQPcu92Lv7+EdAyiaE5yTx+yBwOjDAAAAAElFTkSuQmCC';   // a 48px scooter-ish drawing, so the shot shows a picture
      var res = { success: true, images: {}, missing: [], failed: [] };
      (keys || []).forEach(function (k) { if (/0{6}$/.test(k)) res.missing.push(k); else res.images[k] = png; });
      return res;
    },
    getAutomationHealth: {
      syncFails: { count: 0, recent: [], windowDays: 30 },
      automationLastRuns: [
        { action: 'CallNotesReconcile', last: runRecAgo(3600000, 'rowsBackfilled=0') },
        { action: 'AdpExportAuto', last: null },
        { action: 'FormDataPurge', last: null },
        { action: 'CallNotesPurge', last: null },
        { action: 'CallNotesArchive', last: null },
        { action: 'CallNotesArchivePurge', last: null },
        { action: 'TimesheetArchive', last: null },
        { action: 'PtoAccrualCredit', last: runRecAgo(7200000, 'credited=2') }],
      // F4: stamped last-errors for jobs that catch their own failure. Empty on
      // a healthy deployment — the shape, not a fault, is what the panel reads.
      automationErrors: {},
      digests: [
        { key: 'eod', last: daysAgo(0) + ' 17:00:04', stale: false },
        { key: 'urgent', last: daysAgo(0) + ' 08:00:11', stale: false },
        { key: 'weekly', last: daysAgo(3) + ' 08:00:09', stale: false, skipped: 'company holiday' },   // Cycle 28 F17: a run that sent nothing on purpose
        { key: 'trainingOverdue', last: daysAgo(0) + ' 07:00:08', stale: false },
        { key: 'deptReqReminder', last: daysAgo(0) + ' 10:00:14', stale: false },
        { key: 'managerBrief', last: null, stale: false },
        { key: 'selfTest', last: daysAgo(0) + ' 01:00:21', stale: false },
        { key: 'coachingRecap', last: daysAgo(3) + ' 08:00:15', stale: false },
        { key: 'spanishAutoAssign', last: daysAgo(0) + ' 09:00:12', stale: false },
        // F-20 — the three heartbeat-only daily jobs.
        { key: 'missedPunch', last: daysAgo(0) + ' 08:00:06', stale: false },
        { key: 'exportCheck', last: daysAgo(0) + ' 12:00:03', stale: false },
        { key: 'automationHealth', last: daysAgo(0) + ' 09:00:20', stale: false }],
      cdr: {
        ok: true, from: daysAgo(7), to: todayIso, rowsMatched: 96, columnWarning: null,
        transferColumnWarning: null,
        unmatchedAgents: ['Ada Tran', 'Casey Lund', 'Smith, Bob'],
        rosterWithNoCdr: ['Bob Smith', 'Robin Choudhury'],
        likelyMismatches: [{ roster: 'Bob Smith', cdr: 'Smith, Bob' }],
        queueInventory: {
          ok: true, from: daysAgo(7), to: todayIso,
          queues: [{ queue: '103,108', rows: 44, agents: 6 }, { queue: '108,103', rows: 31, agents: 5 }],
          sentinels: [{ name: 'A_Q_Sales', rows: 6 }, { name: 'Backup CSR', rows: 2 }],
          transferCols: [{ name: 'A_Q_Sales', nonEmpty: 34 }, { name: 'A_Q_PAP', nonEmpty: 18 }],
          rowsScanned: 900, rowsInWindow: 120,
          agentDateRows: { max: 1, multiCount: 0, sampleMulti: [] },
          truncated: false, error: null,
        },
      },
      detectors: [
        { key: 'coachingOverdue', label: 'Coaching overdue stamp round-trip', ok: true, detail: '' },
        { key: 'auditStaleness', label: 'Audit staleness stamp round-trip', ok: true, detail: '' },
        { key: 'drSla', label: 'DeptRequests SLA stamp round-trip', ok: true, detail: '' },
        { key: 'cnTimestamp', label: 'CN timestamp boundary round-trip', ok: true, detail: '' },
        { key: 'formTokenCells', label: 'Form-token cell shapes', ok: true, detail: '' },
        { key: 'briefConfig', label: 'Manager-brief config coherence', ok: true, detail: '' },
        { key: 'managerSource', label: 'MANAGER_EMAILS ↔ roster drift', ok: true, detail: '' },
        { key: 'triggerOwner', label: 'The automation triggers\' installer is still on the team', ok: true, detail: '' },
        { key: 'triggerRunsAs', label: 'The automation triggers run as the deploying account', ok: true, detail: '' },   // INV-478
        { key: 'rosterEndDate', label: 'Nobody on the roster carries an end date that has passed', ok: true, detail: '' },   // Cycle 27 A6
        { key: 'cdrOffRoster', label: 'CDR off-roster diagnostic channel present', ok: true, detail: '' }],
      clientErrors: { count: 0, last24h: 0, recent: [], windowDays: 7, url: '' },
      witnessFails: { count: 0, lastAt: null, lastAction: '', recent: false },
      activityLogFails: null,   // F30 (cycle 26): no ActivityLog row failed to write lately
      deliveryLogFails: null,   // F34 (Cycle 28): no delivery-log row failed to write lately
      holidayCalendar: null,    // F31 (Cycle 28): the Company Holidays tab was read
      // The last PTO accrual reconcile pass (operator 2026-09-15). A CLEAN
      // pass: nothing topped up, and nothing the pass deliberately declined to
      // fix — but the shapes automationProblems_ reads must still be present,
      // or the Admin scenario renders a shape the server does not ship.
      accrualReconcile: { at: Date.now(), window: [], toppedUp: 0, days: 0,
        shortfalls: [], skipped: [], incomplete: [], truncated: false },
      // The last open-punch scan (operator 2026-09-15). A CLEAN board: zero
      // days, so automationProblems_ emits nothing — but every shape it reads
      // is present, which is what INV-185 is checking.
      // A2 (cycle 22): the populated fixture carries ONE open-punch finding —
      // a kind the System tab only renders because it now reads the dot's own
      // list — so the Admin scenarios photograph it. `problems` below is what
      // automationProblems_ emits for exactly this openPunches shape.
      openPunches: { at: Date.now(), reps: 1, days: 2, expiring: 0, detail: [{ name: 'Jordan Reyes', count: 2 }],
        window: { start: '2026-08-16', end: '2026-09-13', adjustWindowDays: 30 } },
      selfTest: { date: daysAgo(0), mode: 'smoke', pass: 74, fail: 0, skip: 0, error: '', note: '', running: false, startedAt: null, stuck: false },
      intakeCatalog: { ok: true, totalRows: 22, errors: [], warnings: [] },
      auditScanComplete: false,
      // A1 (cycle 22) — the window "no audit row" is measured against. A
      // TRUNCATED window, as on a busy production AuditLog, so the "last seen"
      // rows with no run on record say they cannot confirm.
      auditWindow: { complete: false, startMgr: daysAgo(9) + ' 08:12:40', startMs: Date.now() - 9 * 86400000, rows: 4000 },
      watchSince: { CallNotesReconcile: { ms: Date.now() - 20 * 86400000, ym: '2026-08' } },
      jobRanAt: {},
      problems: [{ kind: 'openPunch', key: 'days', text: 'Open punches: 2 day(s) across 1 rep(s) have no usable clock-in/clock-out pair — Jordan Reyes (2). Those days earn no hours and no PTO until they are fixed (checked 2026-08-16…2026-09-13).' }],
      managerTzAbbr: 'CST',
      auditLogUrl: 'https://docs.google.com/spreadsheets/d/example#gid=3',
    },
    // G3 (cycle 25 E1) — the digest delivery log: every status, a long send
    // error (the reason column must wrap, not widen the page), a blank count.
    getDigestDeliveries: {
      days: 14, retentionDays: 90, truncated: false, missing: false,
      // E1 follow-ups: the labels ride the payload; a lost row is named.
      labels: { weekly: 'Weekly training/review digests', urgent: 'Urgent-flag digest', managerBrief: 'Manager daily brief',
        trainingOverdue: 'Training-overdue digest', automationHealth: 'Automation-health failure digest',
        eod: 'End-of-day flag reminder (to the rep)', missedPunchRep: 'Missed clock-out reminder (to the rep)' },
      writeFailures: { count: 2, lastMs: Date.now() - 3600000, lastError: 'Service Spreadsheets timed out while accessing document' },
      rows: [
        { at: daysAgo(0) + ' 17:00:05', digest: 'eod', recipient: 'jordan.reyes@umsupply.com', status: 'sent', items: 2, reason: '' },
        { at: daysAgo(0) + ' 09:30:02', digest: 'missedPunchRep', recipient: 'ana.cruz@umsupply.com', status: 'failed', items: 1, reason: 'Invalid email: ana.cruz@umsupply' },
        { at: daysAgo(0) + ' 09:00:14', digest: 'automationHealth', recipient: 'ops.manager@umsupply.com', status: 'sent', items: 1, reason: '' },
        { at: daysAgo(0) + ' 08:00:31', digest: 'managerBrief', recipient: 'ops.manager@umsupply.com', status: 'sent', items: 6, reason: 'incomplete — could not read urgent notes (1 rep Sheet(s) unreadable)' },
        { at: daysAgo(0) + ' 08:00:30', digest: 'managerBrief', recipient: 'floor.lead@umsupply.com', status: 'failed', items: 4, reason: 'Service invoked too many times for one day: email. Try again tomorrow or reduce the number of recipients on this script.' },
        { at: daysAgo(0) + ' 08:00:09', digest: 'urgent', recipient: 'ops.manager@umsupply.com', status: 'suppressed', items: null, reason: 'rode the daily brief' },
        { at: daysAgo(0) + ' 08:00:09', digest: 'urgent', recipient: 'floor.lead@umsupply.com', status: 'suppressed', items: null, reason: 'rode the daily brief' },
        { at: daysAgo(1) + ' 07:00:02', digest: 'trainingOverdue', recipient: 'ops.manager@umsupply.com', status: 'empty', items: 0, reason: 'nothing overdue' },
        { at: daysAgo(4) + ' 08:00:20', digest: 'weekly', recipient: 'ops.manager@umsupply.com', status: 'sent', items: 3, reason: 'Training Queue' },
      ],
    },
    kbRemoveUnusedImages: { success: true, removed: 2, rows: 3, kept: 0 },   // FO-26-98
    getStorageHealth: (function () {
      var store = function (label, role, cls, retention, prop, over) {
        return Object.assign({
          label: label, role: role, cls: cls, retention: retention, prop: prop,
          source: 'Script Property', note: '', configured: true, reachable: true,
          name: label + ' (live)', tz: 'Asia/Kolkata', tzMatch: true,
          locale: 'en_US', url: 'https://docs.google.com/spreadsheets/d/example',
        }, over || {});
      };
      return {
        configTimezone: 'Asia/Kolkata', adpLocale: 'en_US',
        stores: [
          store('Time Clock / ADP', 'Roster, Timesheet, TimeOffRequests, shared AuditLog, punch-adjust', 'Payroll', 'Kept · diagnostics tabs — ViewUsage kept · ClientErrors kept', 'ADP_SS_ID'),
          store('CDR Report', 'DQE + CSR Transfer + Agent Alias Overrides + Company Holidays + Dashboard Standards (read-only)', 'External', 'n/a — owned by call-data-reporting', 'CDR_SS_ID',
            // F-08 / F-09 — cdrStandardProbe_ / cdrHolidayProbe_'s shapes: the
            // published, all-clear state (the System tab still reads clean).
            { standard: { dept: 'CSR', target: 92, band: 2, source: 'sheet', error: '' },
              holidays: { source: 'sheet', ranges: 9, thisYear: 9, year: '2026', error: '' },
              partialDays: { source: 'sheet', rows: 7, marks: 6, agents: 3, offRoster: 1, likely: [], error: '' } }),   // Batch PD; FQ9
          store('Intake (PHI)', 'Offerings + PPD/PMD/PAP submissions + IntakeFeedback', 'PHI', 'Kept — no purge exists', 'INTAKE_SS_ID'),
          store('Forms (PHI)', 'FormTokens + FormSubmissions', 'PHI', '90-day purge (if enabled)', 'FORMS_SS_ID',
            // ADM-04 (cycle 23): the shape the server now ships for an unset
            // fallback store — NOT configured, but the fallback opened.
            { configured: false, reachable: true, source: 'ADP fallback', name: 'Time Clock / ADP (live)',
              note: 'Unset → form PHI is co-located with the ADP/payroll sheet. Recommend setting FORMS_SS_ID to the Intake spreadsheet.' }),
          // F-11 — the Dept Requests row, in the SAME unset-fallback state as Forms.
          store('Dept Requests (PHI-adjacent)', 'DeptRequests (inter-department request tracker; PatientTrx names a patient)', 'PHI-adjacent', 'Kept', 'DEPT_REQUESTS_SS_ID',
            { configured: false, reachable: true, source: 'ADP fallback', name: 'Time Clock / ADP (live)',
              note: 'Unset → DeptRequests rows (each names a patient + TRX) are co-located with the ADP/payroll sheet. Recommend setting DEPT_REQUESTS_SS_ID to the Intake spreadsheet.' }),
          store('Knowledge Base + Training', 'KB, KbViews, Training/Quiz tabs', 'PHI-free', 'Kept', 'KB_SS_ID'),
          store('Employee Docs (HR)', 'EmpDocs + DocSignatures', 'HR — keep-forever', 'Never purged', 'HR_DOCS_SS_ID'),
          store('QA (recordings)', 'QaRecordings index + QaComments + QaScorecards', 'QA/HR-adjacent',
            'Review-record purge disabled (QA_REVIEW_RETENTION_DAYS unset/0) — review records kept', 'QA_SS_ID'),
          {
            label: 'Call Notes (per-rep)', role: '2 enrolled rep Sheet(s)', cls: 'PHI', retention: 'Optional purge',
            prop: 'Employees col L (CallNotesSheetId)', source: 'roster', note: '', configured: true, reachable: true,
            name: '', tz: '', tzMatch: null, url: '',
            perRep: { enrolled: 2, reachable: 2, tzMismatch: 0, problems: [] },
          }],
        drive: {
          scope: 'https://www.googleapis.com/auth/drive', granted: true, error: '',
          reauthHint: 'the DEPLOYING account must re-authorize — open the Apps Script editor, run any function, and accept the Drive permission (a clasp push + New version never re-prompts). If Google refuses the consent screen, the scope is blocked by Workspace admin policy.',
          folderProp: 'KB_IMAGES_FOLDER_ID', folderId: '', folderOk: null, folderError: '',
          // DRV-1 (cycle 23) — the service probe + the QA recordings folder probe.
          service: 'ok', serviceError: '', disabledMsg: 'Apps Script\u2019s Drive service is disabled for this domain (a Workspace admin setting) \u2014 nothing about this app\u2019s folder ids or permissions can fix it. Ask IT to allow Drive for Apps Script.',
          qaFolderProp: 'QA_RECORDINGS_FOLDER_ID', qaFolderId: '1QaRecFolderXyZ0123456789ab', qaFolderOk: true, qaFolderError: '',
        },
        // F3 — mailBccStatus_'s shape (INV-185). Set-and-internal is the warn
        // state, which is what the Admin System scenarios put on camera.
        // Batch Q — scriptPropertiesStatus_'s shape. A comfortable store is the
        // ok FACT the System tab needs to still reach "Nothing needs attention".
        propStore: { valueMax: 9000, storeMax: 512000, warnPct: 80, count: 14, bytes: 21480,
                     largestKey: 'CN_EMAIL_TEMPLATES', largestBytes: 4120, error: '' },
        mailBcc: { prop: 'MAIL_BCC_ALL', enabled: true, addresses: ['robin@umsupply.com'],
                   external: [], ownDomain: 'umsupply.com' },
        // 25post — mailQuotaStatus_'s shape; a busy afternoon, the warn tone.
        mailQuota: { remaining: 240, warnAt: 300, bccPerSend: 1, error: '' },
        // Round 12 E2 (b) — routeLookupStatus_'s shape; a busy day, the warn tone.
        routeLookups: { used: 6720, cap: 8000, hours: 24, error: '' },
        kbEmbeds: { total: 1, probed: 1, reachable: 1, broken: [], truncated: false },
        kbImages: { stored: 14, used: 11, recent: 1, undated: 0, orphanRows: 3, graceDays: 30, hr: 'read', generation: '42', orphans: [{ key: 'kbimg-0123456789abcdef01234567', rows: [5], storedMs: 1760000000000 }, { key: 'kbimg-89abcdef0123456789abcdef', rows: [9, 10], storedMs: 1758000000000 }] },
      };
    })(),
    // Batch H (operator 2026-11-02): Employee Docs — a PIP issued as a PDF with
    // two highlighted boxes (a date, a paragraph) and one listed field, plus a
    // signed policy; the PDFs are tiny hand-built files (one page of text).
    getMyDocs: { docs: [
      { docId: 'd-pdf', docType: 'pip', title: 'Performance Improvement Plan', status: 'issued', requiresSignature: true,
        issuedAt: daysAgo(1) + ' 09:00:00', dueAt: daysAgo(-6), signedAt: '', fieldCount: 3, needsAction: true, hasPdf: true },
      { docId: 'd-signed', docType: 'policy', title: 'Phone etiquette policy', status: 'signed', requiresSignature: true,
        issuedAt: daysAgo(20) + ' 09:00:00', dueAt: '', signedAt: daysAgo(18) + ' 10:12:00', fieldCount: 0, needsAction: false, hasPdf: false }] },
    getMyDoc: function (id) {
      var sha = 'bd9eb7e92d79bf00a6aaa5c3bc7ea6d191a3cd0ad476b6cbb99aa4e55a165b66';
      // ED1: the same PIP once signed — the drawings in their boxes, and a
      // comment longer than its box (marked, and listed in full below).
      if (id === 'd-pdf-signed') {
        var signed = FIXTURES.getMyDoc('d-pdf');
        signed.docId = 'd-pdf-signed'; signed.status = 'signed'; signed.signedAt = daysAgo(0) + ' 10:12:00';
        signed.record = 'ok';   // cycle 26 F14: the signature record's state rides a finished document
        delete signed.canComplete; delete signed.ackText; delete signed.ackVersion;
        signed.responses = { 'review-date': daysAgo(-14), 'anything-else': 'No.',
          'employee-comments': 'I understand the goals. I will answer within three rings and write a note on every call, and I would like a check-in after the first week to make sure I am on track with both. I also want to note that the queue was short-staffed during two of the weeks this plan covers, which affected my numbers on those days. Two of the calls listed in the review were transfers from the Spanish queue that reached me after a long hold, and I do not think they reflect how I answer my own queue. I have already started keeping a short note template open during calls so that every call gets a note before the next one rings, and I have asked Robin for a few minutes in our next one-on-one to go through the transfers together. I would also like the plan to name who I should go to when the queue is short-staffed again, and to say how the review date can move if that happens.' };
        signed.signatureImage = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAABACAYAAACgPErgAAACBklEQVR42u3bTU7EMAwG0DkCCxbc/6IgdiMEZfLX2M57UjWIBYya5ovjto8HAAAAAAAAAAAAAAAAAAAAAAAAAAAAANm8vX98Pn/+/BkgRDh9f14dwgvYFlKjh7MJLA2r2YeqC9gSVL9tE1urMme7v+q9Ou9Xv4PyQdV78au6YlW8V4EHZcJqVlUgvNacNz3GONWuBSFxUI1uOY3LvYdJ9no4WQwCTYgo1YNqas6Wr/dvq2zdJT+yqhqZrJVX/R0TorVSOKXqWrn9ljpFgirz94yy5dNj3DsWIXtY2QcpWwhUDK3ZK3iECXzKWIQJotYBFFS2iSsCoHXyRJrU0cdi5JWydHM+86pSaVXMGrxV+iDZHgY++iZD1uqk2oBkuthmVVMRxyzaFmr0cYOSTfHs/Z9K4xC14nr1u1VZ7XdUMTMeNygbUtlC67RbqlEuyqw9qp1b37/6RDOfIUvfj6ocCic//7EjBFobuKf0T+58lcizT0m3XQZsbV+l90HL0yfWSG/Jy9zFguK/W/4nj8lIX2XWqywqgPkV2PHbu9WhteqkmgRr+iqzGriCqj28XulhcdPEyPZ/rOr9WznjQ4ngWtU3sQKt7av09EgEFSVX895JZCKsDbEZi4DxQQ9FUAGZQssZBUL1TXr7XgC3hJhwAgAAAAAAAAAAAAAAAAAAAAAAAACACb4AeenYjKoA5AMAAAAASUVORK5CYII=';
        signed.initialsImage = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAG4AAAAwCAYAAADw3098AAABDUlEQVR42u2ZOQ7DMAwE/YQUKfz/jyZVWis81ga1M4A7g4BndVDycQAAAAAAAAAAAAAY8Hqfn9+DjYGhEd7g0KaGZzPgrkKbJMFqtViFNkXCLqtFeZROEmAf2lVwGRFqeTvty617QjU0pURCW3xwRohapm1o/+5hFTEKmbt0v+l9JfLRGTl3h7bVLOp6NypKIdYmtMgsUg6Iqtitl8ao4KwAZW3rBiTTJWZC657NdI3Bc1m1xVeEZrM0ZoLJiljVroq2PputZka33K6mxD606P1jV+2OhoefuIf2V01XXQITylXNEkJ7aBmq1CW0guC7b2rUV2KWZzv1TY3qkA4PDigsAAAAAAAAAAAAjOULTnojrgUB7rkAAAAASUVORK5CYII=';
        return signed;
      }
      // Cycle 26 F14: the same policy with a signature record that no longer
      // verifies — the reader says so, and makes no copy from it.
      if (id === 'd-altered') {
        var alt = FIXTURES.getMyDoc('d-signed');
        alt.docId = 'd-altered'; alt.record = 'altered'; alt.isOwner = false;
        return alt;
      }
      if (id === 'd-signed') {
        // ED4: on its letterhead, with a centred heading, a page break and a
        // signature block filled by the drawing.
        var lh = FIXTURES.getEmpDocLetterheads().letterheads[0];
        return { docId: 'd-signed', empId: 'E-1042', docType: 'policy', title: 'Phone etiquette policy', status: 'signed', requiresSignature: true,
          bodyMd: ':::center\n**Customer Service Department**\n:::\n\nAnswer within three rings, name the company, and confirm the caller\'s identity before discussing an order.\n\n- Smile while you speak\n- Never place a caller on hold for more than two minutes\n\n[page break]\n\nI have read and will follow this policy.\n\n[signature]',
          issuedAt: daysAgo(20) + ' 09:00:00', empName: 'Avery Blake',
          dueAt: '', signedAt: daysAgo(18) + ' 10:12:00', voidReason: '', isOwner: true, fields: [], responses: {}, integrity: 'ok', record: 'ok', pdf: null,
          letterhead: { id: lh.id, name: lh.name, address: lh.address, footer: lh.footer, logo: lh.logo },
          signatureImage: FIXTURES.getMyDoc('d-pdf-signed').signatureImage };
      }
      return { docId: 'd-pdf', empId: 'E-1042', docType: 'pip', title: 'Performance Improvement Plan', status: 'issued', requiresSignature: true,
        bodyMd: 'Please read the plan, fill in the highlighted boxes, and sign below.\n\nPDF document "PIP - Sam Ortiz.pdf" \u00b7 SHA-256 ' + sha,
        issuedAt: daysAgo(1) + ' 09:00:00', dueAt: daysAgo(-6), signedAt: '', voidReason: '', isOwner: true, integrity: 'ok',
        pdf: { name: 'PIP - Sam Ortiz.pdf', sha: sha },
        fields: [
          { id: 'review-date', label: 'Review date', type: 'date', required: true, box: { page: 1, x: 0.215, y: 0.163, w: 0.25, h: 0.03 } },
          { id: 'employee-comments', label: 'Employee comments', type: 'textarea', required: false, box: { page: 1, x: 0.098, y: 0.226, w: 0.8, h: 0.075 } },
          { id: 'anything-else', label: 'Anything else you want on record?', type: 'text', required: false },
          // ED1: a signature box beside the manager's line, and an initials box.
          { id: 'employee-signature', label: 'Employee signature', type: 'signature', required: true, box: { page: 1, x: 0.098, y: 0.335, w: 0.294, h: 0.05 } },
          { id: 'initials', label: 'Initials', type: 'initials', required: true, box: { page: 1, x: 0.8, y: 0.335, w: 0.09, h: 0.035 } }],
        responses: {}, canComplete: true, ackText: 'I acknowledge that I have read and understood this document. I understand this electronic acknowledgment has the same effect as a handwritten signature.', ackVersion: 1 };
    },
    getEmpDocPdf: { success: true, dataUri: 'data:application/pdf;base64,JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA2MTIgNzkyXSAvQ29udGVudHMgNCAwIFIgL1Jlc291cmNlcyA8PCAvRm9udCA8PCAvRjEgNSAwIFIgPj4gPj4gPj4KZW5kb2JqCjQgMCBvYmoKPDwgL0xlbmd0aCA0MTggPj4Kc3RyZWFtCkJUIC9GMSAxNCBUZiA2MCA3NDAgVGQgKFBJUCAtIFNhbSBPcnRpeikgVGogRVQKQlQgL0YxIDExIFRmIDYwIDcwMCBUZCAoUGVyZm9ybWFuY2UgSW1wcm92ZW1lbnQgUGxhbikgVGogRVQKQlQgL0YxIDExIFRmIDYwIDY3NCBUZCAoR29hbHM6IGFuc3dlciB3aXRoaW4gMyByaW5nczsgbm90ZXMgb24gZXZlcnkgY2FsbC4pIFRqIEVUCkJUIC9GMSAxMSBUZiA2MCA2NDggVGQgKFJldmlldyBkYXRlOiBfX19fX19fX19fX19fXykgVGogRVQKQlQgL0YxIDExIFRmIDYwIDYyMiBUZCAoRW1wbG95ZWUgY29tbWVudHM6KSBUaiBFVApCVCAvRjEgMTEgVGYgNjAgNTk2IFRkICgpIFRqIEVUCkJUIC9GMSAxMSBUZiA2MCA1NzAgVGQgKCkgVGogRVQKQlQgL0YxIDExIFRmIDYwIDU0NCBUZCAoTWFuYWdlcjogUm9iaW4gQ2hvdWRodXJ5KSBUaiBFVAplbmRzdHJlYW0KZW5kb2JqCjUgMCBvYmoKPDwgL1R5cGUgL0ZvbnQgL1N1YnR5cGUgL1R5cGUxIC9CYXNlRm9udCAvSGVsdmV0aWNhID4+CmVuZG9iagp4cmVmCjAgNgowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMDkgMDAwMDAgbiAKMDAwMDAwMDA1OCAwMDAwMCBuIAowMDAwMDAwMTE1IDAwMDAwIG4gCjAwMDAwMDAyNDEgMDAwMDAgbiAKMDAwMDAwMDcwOSAwMDAwMCBuIAp0cmFpbGVyCjw8IC9TaXplIDYgL1Jvb3QgMSAwIFIgPj4Kc3RhcnR4cmVmCjc3OQolJUVPRgo=', sha: 'bd9eb7e92d79bf00a6aaa5c3bc7ea6d191a3cd0ad476b6cbb99aa4e55a165b66', name: 'PIP - Sam Ortiz.pdf' },
    // ED4 (operator 2026-11-09): the letterheads — the two companies, one
    // with a small logo and an address; the roster's Company picks Infimed
    // for the India rep.
    getEmpDocLetterheads: function () {
      var logo = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAA/UlEQVR42u3a0Q3CMAwE0NuDTZil+69RkJD4aCG48TmyzUX9bO17f40T7MUXBBBAANq63bfnw3ptHeAV6P3Q3w8EHKLMAZwMEKN7ANMMcNM7ARMGEKNTAFcZ4KZnAewGcNMTAUYDuOm5AEs1cPvRAT8LgtssAjCu2Row0SkIMCgLbps4wLfKTQHTPUIBH4t3BHgaRAPO9QXIBnBWXwA4tGgH0FxIAAEEEEAAAQRwAPQzl+BnThsaAZwAjVUSADRaTAAoP53WAUcOQPkzsg6nlFe7riy1/9FJvb33miKuHVnh2yqWEKHfkvfEhW9sDQLR3183lah6a1FzIQFKrwfN2p5OeNE+GAAAAABJRU5ErkJggg==';   // a real 64 × 64 PNG (a pdf-lib embed of a made-up one never returns)
      return { letterheads: [
        { id: 'ums', name: 'UniversalMed Supply', address: '1200 Commerce Dr, Suite 400\nPlano, TX 75093\n(800) 555-0142', footer: 'UniversalMed Supply · Confidential employee record', logoKey: 'lhlogo-' + 'a'.repeat(24), logo: logo },
        { id: 'infimed', name: 'Infimed Solutions', address: 'Unit 7, Tech Park\nPune 411057, India', footer: '', logoKey: '', logo: '' }],
        forEmp: { 'E-1088': 'ums', 'E-1042': 'ums', 'E-2001': 'infimed' }, canEdit: true, stored: true };
    },
    saveEmpDocLetterhead: { success: true, id: 'ums', letterheads: [] },
    deleteEmpDocLetterhead: { success: true, letterheads: [] },
    setEmpDocLetterheadLogo: { success: true, logoKey: '' },
    // ED3 (operator 2026-11-06): a finished copy emailed — the preview the
    // server builds (empDocCopyRecipients_ / empDocCopyEmailParts_'s shape),
    // then a send.
    emailEmpDocCopy: function (docId, opts) {
      opts = opts || {};
      var to = ['sam.ortiz@universalmedsupply.com'], cc = opts.managers ? ['avery.blake@universalmedsupply.com', 'dana.reyes@universalmedsupply.com'] : [], outside = [];
      (opts.extra || []).forEach(function (a) { a = String(a).toLowerCase(); cc.push(a); if (!/@(universalmedsupply|umsupply)\.com$/.test(a)) outside.push(a); });
      if (opts.preview) {
        return { success: true, preview: true, to: to, cc: cc, outside: outside, subject: 'Copy: Performance Improvement Plan (signed ' + daysAgo(0) + ')',
          // cycle 26 F15: the document's issuer has since left the manager role — left out, and named.
          notIncluded: opts.managers ? ['jordan.pike@universalmedsupply.com'] : [], notIncludedWhy: opts.managers ? 'no longer a manager on the team roster' : '',
          html: '<p style="margin:0 0 12px;">Avery Blake sent you a copy of <b>Performance Improvement Plan</b>, signed by Sam Ortiz on ' + daysAgo(0) + '.</p>' +
            (opts.note ? '<p style="margin:0 0 12px;white-space:pre-wrap;"><i>Avery Blake wrote:</i> ' + String(opts.note).replace(/[&<>"]/g, '') + '</p>' : '') +
            '<p style="margin:0 0 8px;">Attached: <b>Performance Improvement Plan (copy).pdf</b> — a copy made from the signed original. The certificate on its last pages is the record; the HR record holds the original.</p>' +
            '<p style="margin:0 0 4px;color:#555;font-size:12px;">This copy was put together on Avery Blake\'s computer; Team Tools did not produce the attachment. The record is the certificate held in Team Tools (Training &amp; Employee Docs).</p>',
          fileName: 'Performance Improvement Plan (copy).pdf', maxBytes: 10485760 };
      }
      return { success: true, sent: to.length + cc.length, to: to, cc: cc };
    },
    getEmpDocCertificate: { success: true, dataUri: 'data:application/pdf;base64,JVBERi0xLjQKMSAwIG9iago8PCAvVHlwZSAvQ2F0YWxvZyAvUGFnZXMgMiAwIFIgPj4KZW5kb2JqCjIgMCBvYmoKPDwgL1R5cGUgL1BhZ2VzIC9LaWRzIFszIDAgUl0gL0NvdW50IDEgPj4KZW5kb2JqCjMgMCBvYmoKPDwgL1R5cGUgL1BhZ2UgL1BhcmVudCAyIDAgUiAvTWVkaWFCb3ggWzAgMCA2MTIgNzkyXSAvQ29udGVudHMgNCAwIFIgL1Jlc291cmNlcyA8PCAvRm9udCA8PCAvRjEgNSAwIFIgPj4gPj4gPj4KZW5kb2JqCjQgMCBvYmoKPDwgL0xlbmd0aCAzOTggPj4Kc3RyZWFtCkJUIC9GMSAxNCBUZiA2MCA3NDAgVGQgKFVNUyBUZWFtIFRvb2xzKSBUaiBFVApCVCAvRjEgMTEgVGYgNjAgNzAwIFRkIChDZXJ0aWZpY2F0ZSBvZiBzaWduYXR1cmUpIFRqIEVUCkJUIC9GMSAxMSBUZiA2MCA2NzQgVGQgKERvY3VtZW50OiBQZXJmb3JtYW5jZSBJbXByb3ZlbWVudCBQbGFuKSBUaiBFVApCVCAvRjEgMTEgVGYgNjAgNjQ4IFRkIChFbXBsb3llZTogU2FtIE9ydGl6IChFLTEwODgpKSBUaiBFVApCVCAvRjEgMTEgVGYgNjAgNjIyIFRkIChTaWduZWQ6IDIwMjYtMTEtMDQgMTA6MTI6MDApIFRqIEVUCkJUIC9GMSAxMSBUZiA2MCA1OTYgVGQgKFBERiBTSEEtMjU2OiAzZjJhLi4uKSBUaiBFVApCVCAvRjEgMTEgVGYgNjAgNTcwIFRkIChTaWduYXR1cmUgaGFzaDogOWIxYy4uLikgVGogRVQKZW5kc3RyZWFtCmVuZG9iago1IDAgb2JqCjw8IC9UeXBlIC9Gb250IC9TdWJ0eXBlIC9UeXBlMSAvQmFzZUZvbnQgL0hlbHZldGljYSA+PgplbmRvYmoKeHJlZgowIDYKMDAwMDAwMDAwMCA2NTUzNSBmIAowMDAwMDAwMDA5IDAwMDAwIG4gCjAwMDAwMDAwNTggMDAwMDAgbiAKMDAwMDAwMDExNSAwMDAwMCBuIAowMDAwMDAwMjQxIDAwMDAwIG4gCjAwMDAwMDA2ODkgMDAwMDAgbiAKdHJhaWxlcgo8PCAvU2l6ZSA2IC9Sb290IDEgMCBSID4+CnN0YXJ0eHJlZgo3NTkKJSVFT0YK', fileName: 'Phone etiquette policy - certificate.pdf' , verified: true, tampered: false, verdict: 'Verified ' + daysAgo(0) + ' 09:00:00 CST: the content hash and the signature hash were recomputed from the HR record when this certificate was made, and match.' },
    getDocsDashboard: { docs: [
      { docId: 'd-pdf', empId: 'E-1088', empName: 'Sam Ortiz', docType: 'pip', title: 'Performance Improvement Plan', status: 'issued', requiresSignature: true,
        issuedBy: 'robin@umsupply.com', issuedAt: daysAgo(1) + ' 09:00:00', dueAt: daysAgo(-6), signedAt: '', fieldCount: 3, hasPdf: true, overdue: false }],
      ackVersion: 1 },
    getEmpDocTemplates: { templates: [] },
    // I1 (operator 2026-11-05/06): the intake address check — an address with
    // "Elm" in it is found (Google's spelling differs, so Use this shows), one
    // with "Nowhere" is not found, and anything else is found only as an area.
    checkIntakeAddress: function (addr) {
      var a = String(addr || '');
      if (/nowhere/i.test(a)) return { status: 'notFound' };
      if (/elm/i.test(a)) return { status: 'found', formatted: '123 Elm St, Dallas, TX 75201' };
      return { status: 'area', formatted: 'Dallas, TX' };
    },
    // Batch F: the screenshot reader and the three 1-on-1 writes.
    // F84 (Cycle 28): a screenshot the viewer can be judged on — 480×270, a page with a field boxed in red.
    // It was a 1×1 PNG, so coaching-shot drew an empty frame and the viewer's sizing was never on camera.
    getCoachingImage: { success: true, dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAeAAAAEOCAMAAABmRDRVAAAAElBMVEX09fcuQFf////L0NgfilzWRUFsmKsCAAACGElEQVR42u3c2w2AMAwEQZ79t4wogSQysTNbAvODzohtV+k2jwCwAAuwAAuwAAswYBUFPgbm4QIWYAEWYMCAAQMGDBiwAAuwAAswYMDVgAVYgAVYgAVYgAELsABrVmBJkiRJkiRJkiRJ0jodShlgwIABC7AAC7AACzBgwIAFWIAFWIAFGDBgwAIswMoDfCokwIABAwYMGDBgARZgzQEsS5YAC7AACzBgwIAFWIAFWIAFWIABOxf+ffIDDBgwYMCAAQMWYMCAARs6BFiAAQMGLMDKBXyrK8CAAQMGDLgH2OtLW4ABAwYMGPAIYEfA773PLvL8CBgwYMACLMCAAQMGDNjQYegADBgVYAEGDBjwP8DyTZYAAwYMOB5YeQIMGDBg1QT2SxXAgAEDBgwYMGDAgAEDBrwSsAALsAALsAADBgxYgAVYgAVYgAUYsHNh5vMjYMCAAQuwAAMGDBgwYEOHoQMwYAEWYAEWYAEGDBiwAAuwAAuwIoCd+eb/RQtgwIABCzBgwIABAwYM2NBh6AAMWIAFWIAFWIABAwYswAIswAKsCOArIMfHvvMjYMCAAQMGDBgwYMCAAQPOBWyqKD50IAIswIABAwYMGDBgwIABAxZgAQbsozvAKgzsRAcYMGDAgAEDBgwYMGDAgA0dAizAAizAAgwYMGABFmABFmABBgwYsAALsAArBliSJEmSJEmSJEmSJEmS1NQDzj5tJvcDmpUAAAAASUVORK5CYII=' },
    // 28post Batch D — sending a coaching recording, and playing one (the QA tone).
    coachAudioBegin: { success: true, fileId: 'cau-0123456789abcdef0123456789abcdef', parts: 5, partBytes: 3145728, have: [] },
    coachAudioPart: { success: true },
    logOneOnOne: { success: true, id: 'oo-new', date: todayIso },
    voidOneOnOne: { success: true },
    setOneOnOneCadence: { success: true, cadenceDays: 14 },
    getEmployeesList: { employees: [
      { id: 'E-1042', name: 'Avery Blake', timezone: 'Asia/Kolkata', tzAbbr: 'IST' },
      { id: 'E-1088', name: 'Sam Ortiz', timezone: 'Asia/Manila', tzAbbr: 'PHT' },
      { id: 'E-1090', name: 'Leo Kim', timezone: 'America/Chicago', tzAbbr: 'CST' }] },
  };
  // Cycle 26 F5: the payor lookup answers for its QUERY. "molina" is the plan
  // nobody lists while one payor table has never been imported and another is
  // only partly read — the no-match that must not say "plan not listed".
  var INS_PAYORS_FOUND = FIXTURES.searchInsurancePayors;
  FIXTURES.searchInsurancePayors = function (q) {
    // Cycle 28 F2: "humanna" is spelled nearly as a plan the sheet has — no plan
    // holds the words as typed, one is marked near spelling, one only shares a
    // word. Its card also carries a column that is not a code (F1).
    if (/humanna/i.test(String(q || ''))) {
      return { total: 14, full: 0, near: 1, nearWords: [{ typed: 'humanna', read: 'humana' }], cap: 8, staleDays: 90, codeJoin: { attempted: true, error: '' },
        tables: INS_PAYORS_FOUND.tables.slice(0, 1),
        coverage: [{ key: 'InsurancePayors', label: 'Medicare / MA', state: 'searched', rows: 1150, unread: 0 }],
        matches: [
          { table: 'InsurancePayors', tableLabel: 'Medicare / MA', name: 'Humana Gold Plus (HMO) H1036-077', partial: true, nearAll: true, near: [{ typed: 'humanna', read: 'humana' }],
            networkStatus: 'Out-of-Network', waystar: '61101', qualification: '', reimbursement: 'No', codeCount: 3, blank: [{ label: 'K0814' }],
            details: [
              { label: 'K0800', value: 'Not Accepted', role: 'code', code: { shaped: true, certain: true, tokens: ['K0800'] }, item: 'Drive Scout 3 Wheel', itemCount: 1 },
              { label: 'K0802', value: 'No', role: 'code', code: { shaped: true, certain: true, tokens: ['K0802'] }, item: '', itemCount: 0 },
              { label: 'Plan Inserted Under Payor In UMS System?', value: 'No', role: 'info', code: { shaped: false, certain: false, tokens: [] }, item: '', itemCount: 0 },
              { label: 'Last Update', value: '1/12/22', role: 'info', code: { shaped: false, certain: false, tokens: [] }, item: '', itemCount: 0 }] },
          { table: 'InsurancePayors', tableLabel: 'Medicare / MA', name: 'AETNA NETWORK GOLD S Plan Number 000001-EXTX0107', partial: true,
            networkStatus: 'in-network', waystar: '60054', qualification: 'Standard', reimbursement: '', codeCount: 0, blank: [], details: [] }] };
    }
    if (!/molina/i.test(String(q || ''))) return INS_PAYORS_FOUND;
    return { matches: [], total: 0, notFound: true, cap: 8, staleDays: 90, codeJoin: { attempted: false, error: '' },
      tables: INS_PAYORS_FOUND.tables.slice(0, 2),
      coverage: [
        { key: 'InsurancePayors', label: 'Medicare / MA', state: 'searched', rows: 5000, unread: 35 },
        { key: 'MedicaidPayors', label: 'Primary Medicaid', state: 'searched', rows: 212, unread: 0 },
        { key: 'UhcPayors', label: 'UHC by state', state: 'missing', rows: 0, unread: 0 },
        { key: 'BcbsPayors', label: 'BCBS / Anthem', state: 'empty', rows: 0, unread: 0 },
        { key: 'ManualMobilityPayors', label: 'Manual Mobility items', state: 'searched', rows: 26, unread: 0 }] };
  };
  // The agent-facing scoped audio endpoint serves the SAME chunk shape as the
  // reviewer one (both delegate to qaAudioChunkFor_ server-side — INV-185),
  // so the fixture is an alias of the real WAV chunk above.
  FIXTURES.getMyQaReviewAudioChunk = FIXTURES.qaGetAudioChunk;
  FIXTURES.getCoachingAudioChunk = FIXTURES.qaGetAudioChunk;   // 28post Batch D
  // X3 — the populated Team Metrics payload lives beside FIXTURES, not in it
  // (it is not an RPC); getTeamMetrics serves a copy of it for a past range.
  var TEAM_METRICS_POP_ = FIXTURES._teamMetricsPopulated;
  delete FIXTURES._teamMetricsPopulated;
  function TEAM_METRICS_POPULATED_() { return JSON.parse(JSON.stringify(TEAM_METRICS_POP_)); }
  // `?teamrange=7d` (X3) — preset Team Metrics to the last seven COMPLETE days,
  // the range the call-data report actually covers, so the populated table
  // (rates, the queue split) stays on camera now that Today has no call data.
  try {
    if (/[?&]teamrange=day\b/.test(window.location.search)) {   // 28post Batch 9: one past day
      window.addEventListener('load', function () {
        if (window.M_STATE) { window.M_STATE.teamFrom = daysAgo(1); window.M_STATE.teamTo = daysAgo(1); }
      });
    }
    if (/[?&]teamrange=7d\b/.test(window.location.search)) {
      window.addEventListener('load', function () {
        if (window.M_STATE) { window.M_STATE.teamFrom = daysAgo(7); window.M_STATE.teamTo = daysAgo(1); }
      });
    }
  } catch (e) {}

  // `?whatsnew=manual` (Batch M4) — getWhatsNew carrying the procedures
  // manual's recent changes (no article), so the What's new panel's manual
  // list and the Reference landing's "Manual — recently changed" block are
  // shootable. Shape mirrors getWhatsNew's (INV-185): manualRecent items as
  // kbManualRecent_ builds them, the uncapped total, the window, the version.
  try {
    if (/[?&]whatsnew=manual\b/.test(window.location.search)) {
      FIXTURES.getWhatsNew = { id: '', title: "What's new", bodyMd: '', stamp: '|manual:' + daysAgo(1) + ':11',
        manualRecentTotal: 11, manualRecentDays: 90, manualVersion: 'v3.0',
        // the export's three newest changelog entries, re-dated so they stay recent
        manualRecent: REAL_META.recent.map(function (c, i) { return Object.assign({}, c, { date: daysAgo([1, 6, 12][i]) }); }) };
    }
  } catch (e) {}

  // `?pendingadj=1` — seeds a pending punch-adjustment request so the Clock
  // view's awaiting-approval chip renders on camera (the state the operator
  // reported as invisible). Not a missing fixture; a deliberate variant.
  // `?partial=1` (Batch PD, cycle 26) — a rep with two partial days this
  // month: the Dashboard card's credited days and scaled deltas, and the My
  // Stats count trends' ring and note. The shapes are the server's: `partial`
  // {uncredited, credited, days newest first}, `prev.ownScale`, and a
  // `partial` credit on the rep's own Answered / Missed points.
  try {
    if (/[?&]partial=1\b/.test(window.location.search)) {
      var pdWork = [];
      for (var pdi = 2; pdi <= 14 && pdWork.length < 2; pdi++) { if (!isWeekendIso(daysAgo(pdi))) pdWork.push(daysAgo(pdi)); }
      var pdDash = FIXTURES.getDashboardMetrics;
      FIXTURES.getDashboardMetrics = function (period) {
        var r = pdDash(period);
        if (r.workdays) {
          r.partial = { uncredited: 0.75, credited: Math.round((r.workdays.elapsed - 0.75) * 100) / 100,
            days: [{ date: pdWork[0], credit: 0.5 }, { date: pdWork[1], credit: 0.75 }] };
          if (r.prev) r.prev.ownScale = Math.round(((r.workdays.elapsed - 0.75) / r.workdays.elapsed) * 10000) / 10000;
        }
        return r;
      };
      // FQ8: the same two days on the range view.
      FIXTURES.getMyMetricsRange.partialDays = [{ date: pdWork[0], credit: 0.5 }, { date: pdWork[1], credit: 0.75 }];
      var pdMy = FIXTURES.getMyMetrics;
      FIXTURES.getMyMetrics = function (date) {
        var r = pdMy(date);
        ['answered', 'missed'].forEach(function (k) {
          (r.series[k] || []).forEach(function (pt) { if (pt.date === pdWork[0]) pt.partial = 0.5; if (pt.date === pdWork[1]) pt.partial = 0.75; });
        });
        return r;
      };
    }
  } catch (e) {}
  try {
    if (/[?&]pendingadj=1/.test(window.location.search)) {
      FIXTURES.getEmployeeState.pendingAdjustments = [{ punchType: 'ClockIn', time: '08:30' }];
      FIXTURES.getEmployeeState.punches = [];
      FIXTURES.getEmployeeState.nextActions = ['ClockIn', 'Adjust'];
    }
    // `?tz=<IANA>` (operator 2026-09-02) — override the ROSTER timezone the
    // fixture rep carries, independent of the BROWSER timezone the harness
    // gives the page (Playwright `timezoneId`). The two differ for every
    // offshore agent under the ALL-CST policy (roster America/Chicago, browser
    // Asia/Manila), and a client site that reads the browser clock instead of
    // `isoDateTz(empTz())` shows up only when they disagree — the class behind
    // the PHT-midnight report. The abbreviation mirrors the server's TZ_ABBR
    // for the zones the scenarios use (INV-185: a fixture never invents one).
    var tzm = /[?&]tz=([^&]+)/.exec(window.location.search);
    if (tzm) {
      var tzId = decodeURIComponent(tzm[1]);
      var TZ_ABBR_FIX = { 'America/Chicago': 'CST', 'Asia/Kolkata': 'IST', 'Asia/Manila': 'PHT' };
      FIXTURES.getEmployeeState.timezone = tzId;
      FIXTURES.getEmployeeState.timezoneAbbr = TZ_ABBR_FIX[tzId] || tzId;
    }
    // `?role=rep` (design handoff PR 4) — shoot a view AS A REP: every role
    // flag off, so rep-only chrome (the Coaching search field, the rep My
    // Coaching view with its reply boxes) renders instead of the manager's.
    if (/[?&]role=rep\b/.test(window.location.search)) {
      FIXTURES.getEmployeeState.isManager = false;
      FIXTURES.getEmployeeState.isAdmin = false;
      FIXTURES.getEmployeeState.canSeeSpanish = false;
      FIXTURES.getEmployeeState.canSeeQa = false;
    }
    // `?drive=denied` (operator 2026-09-09) — shoot the state the operator
    // actually hit: the deploying account's token is missing /auth/drive, so
    // every Drive-backed surface fails while every Sheets store still reads
    // OK. The longest string the line can carry (the full re-auth hint), so
    // it is where wrapping breaks first.
    if (/[?&]drive=denied\b/.test(window.location.search)) {
      FIXTURES.getStorageHealth.drive.granted = false;
    }
    // `?drive=disabled` (DRV-1, cycle 23) — the state this domain is ACTUALLY
    // in (M4-FU3): the scope is granted, the Drive SERVICE is off. The line
    // read green here; the folders go unprobed and the embed scan stops.
    if (/[?&]drive=disabled\b/.test(window.location.search)) {
      var dd = FIXTURES.getStorageHealth.drive;
      dd.service = 'disabled';
      dd.serviceError = 'The feature you are attempting to use has been disabled by your domain administrator.';
      dd.folderOk = null; dd.qaFolderOk = null;
      FIXTURES.getStorageHealth.kbEmbeds = { total: 1, probed: 0, reachable: 0, broken: [], truncated: false,
        driveUnavailable: true, driveError: dd.disabledMsg };
    }
  } catch (e) {}

  window.__MISSING__ = [];
  window.__RPC_LOG__ = [];
  // Batch-7 (cycle 17) — forced-failure hook for ERROR-STATE scenarios:
  // `?failrpc=name1,name2` makes those RPCs invoke the FAILURE handler
  // instead of resolving, so the errorStateHtml_ paths (A12/INV-175) become
  // shootable. A forced-fail RPC is NOT a missing fixture.
  var FAIL_RPCS = (function () {
    try {
      var m = /[?&]failrpc=([^&]+)/.exec(window.location.search);
      return m ? decodeURIComponent(m[1]).split(',') : [];
    } catch (e) { return []; }
  })();
  // Cycle 28 FO-28-26 (Batch 16): `?hangrpc=name1,name2` makes those RPCs
  // never answer, so a loading state that a 30 ms answer hides is shootable
  // (Coaching's "Loading employees…" picker). A hung RPC is not a missing one.
  var HANG_RPCS = (function () {
    try {
      var m = /[?&]hangrpc=([^&]+)/.exec(window.location.search);
      return m ? decodeURIComponent(m[1]).split(',') : [];
    } catch (e) { return []; }
  })();
  // Design handoff C7 (2026-09-02) — the populated-AND-empty fixture rule:
  // `?fixture=empty` makes every RPC that has an entry in EMPTY_FIXTURES
  // return that (its genuinely-empty shape) instead of the populated fixture,
  // so a block's empty state is shootable without a second fixture object per
  // RPC. An RPC with NO empty entry keeps its populated fixture — so the mode
  // is additive and a scenario never turns into a loader. Entries land with
  // the block that owns them (Coaching / Needs-you / Admin all-clear …); a
  // Node pin lists the blocks that owe one. The rule exists because the same
  // gap surfaced three times (getMyCoaching `{items:[]}`, the Admin all-clear
  // path, the Needs-you empty state) — see the Visual Audit Stage, which
  // moved to `.cycle/config.md` in Batch D1 (CLAUDE.md's Doc map is the index).
  var FIXTURE_MODE = (function () {
    try {
      var m = /[?&]fixture=([^&]+)/.exec(window.location.search);
      return m ? decodeURIComponent(m[1]) : '';
    } catch (e) { return ''; }
  })();
  var EMPTY_FIXTURES = {
    // getCoachingDashboard / getMyCoaching / getMyPendingTasks join here with
    // their blocks (PRs 3-4). PR 2 (Admin): the two health payloads in their
    // ALL-CLEAR shape — every count zero, every store configured + reachable +
    // tz-matched, no likely name mismatches — so the System tab's "Nothing
    // needs attention" state is shootable. The populated fixtures above carry
    // one warning per area on purpose (a likely mismatch, an unset FORMS_SS_ID).
    // PR 4 (Coaching): both coaching payloads in their genuinely-empty shape.
    getCoachingDashboard: { items: [], voided: [], voidedTotal: 0, counts: { open: 0, acknowledged: 0, overdueUnacked: 0, praise: 0 },
      reminderDays: 7, businessDayMinutes: 540, todayIso: todayIso,
      oneOnOne: { cadenceDays: 14, cadenceSet: false, defaultDays: 14, maxDays: 90, todayIso: todayIso, reps: [], history: {} },
      analytics: { total: 0, acknowledged: 0, ackRatePct: 0, medianDaysToAck: null, overdueUnacked: 0, bySeverity: { praise: 0, minor: 0, major: 0, critical: 0 }, perRep: [] } },
    getMyCoaching: { items: [], businessDayMinutes: 540 },
    // PR 6 (Time Clock): a CLEAN, empty round — the block renders NOTHING
    // (the design's "render nothing when the list is empty"), which is what
    // changes most under this design and a populated fixture never shows.
    getMyPendingTasks: { items: [], total: 0, cap: 30, overdue: 0, unavailable: [], notConfigured: [], todayIso: todayIso, prevWorkday: daysAgo(1) },
    // QA Log (2026-09-04): nothing audited in the window.
    getQaLog: { self: 'E-100', selfName: 'Team Tools', isManager: true, reviewer: '', from: daysAgo(29), to: todayIso, todayYmd: todayIso,
      criteria: [], agentOptions: [], reviewers: [{ empId: 'E-100', name: 'Team Tools' }], pending: [], entries: [], total: 0, cap: 300 },
    // PR 5 (QA): a configured store with nothing indexed and no roster rows —
    // the coverage block's own empty state + the recordings empty state.
    getQaQueue: (function () {
      var opts = qaPeriodOptions_(todayIso);
      return { members: [], self: 'teamtools@umsupply.com', isManager: true, folderConfigured: true, driveSync: 'ok',
        agentOptions: [], criteria: [], period: opts[0].key, periodOptions: opts, target: 3, todayYmd: todayIso,
        periodEnd: qaPeriodBounds_(opts[0].key).end, recordings: [], total: 0, cap: 200, coverage: [] };
    })(),
    getAutomationHealth: {
      syncFails: { count: 0, recent: [], windowDays: 30 },
      automationLastRuns: [{ action: 'CallNotesReconcile', last: runRecAgo(3600000, 'rowsBackfilled=0') }],
      automationErrors: {},
      digests: [
        { key: 'eod', last: daysAgo(0) + ' 17:00:04', stale: false },
        { key: 'urgent', last: daysAgo(0) + ' 08:00:11', stale: false },
        { key: 'weekly', last: daysAgo(3) + ' 08:00:09', stale: false },
        { key: 'trainingOverdue', last: daysAgo(0) + ' 07:00:08', stale: false },
        { key: 'deptReqReminder', last: daysAgo(0) + ' 10:00:14', stale: false },
        { key: 'managerBrief', last: daysAgo(0) + ' 08:00:02', stale: false },
        { key: 'selfTest', last: daysAgo(0) + ' 01:00:21', stale: false },
        { key: 'coachingRecap', last: daysAgo(3) + ' 08:00:15', stale: false },
        { key: 'spanishAutoAssign', last: daysAgo(0) + ' 09:00:12', stale: false },
        // F-20 — the three heartbeat-only daily jobs.
        { key: 'missedPunch', last: daysAgo(0) + ' 08:00:06', stale: false },
        { key: 'exportCheck', last: daysAgo(0) + ' 12:00:03', stale: false },
        { key: 'automationHealth', last: daysAgo(0) + ' 09:00:20', stale: false }],
      cdr: { ok: true, from: daysAgo(7), to: todayIso, rowsMatched: 96, columnWarning: null, transferColumnWarning: null,
        unmatchedAgents: ['Ada Tran', 'Casey Lund'], rosterWithNoCdr: ['Robin Choudhury'], likelyMismatches: [],
        queueInventory: { ok: true, from: daysAgo(7), to: todayIso, queues: [], sentinels: [], transferCols: [], rowsScanned: 900, rowsInWindow: 120,
          agentDateRows: { max: 1, multiCount: 0, sampleMulti: [] }, truncated: false, error: null } },
      detectors: [{ key: 'cnTimestamp', label: 'CN timestamp boundary round-trip', ok: true, detail: '' }],
      clientErrors: { count: 0, last24h: 0, recent: [], windowDays: 7, url: '' },
      witnessFails: { count: 0, lastAt: null, lastAction: '', recent: false },
      activityLogFails: null,   // F30 (cycle 26): no ActivityLog row failed to write lately
      deliveryLogFails: null,   // F34 (Cycle 28): no delivery-log row failed to write lately
      holidayCalendar: null,    // F31 (Cycle 28): the Company Holidays tab was read
      // The last PTO accrual reconcile pass (operator 2026-09-15). A CLEAN
      // pass: nothing topped up, and nothing the pass deliberately declined to
      // fix — but the shapes automationProblems_ reads must still be present,
      // or the Admin scenario renders a shape the server does not ship.
      accrualReconcile: { at: Date.now(), window: [], toppedUp: 0, days: 0,
        shortfalls: [], skipped: [], incomplete: [], truncated: false },
      // The last open-punch scan (operator 2026-09-15). A CLEAN board: zero
      // days, so automationProblems_ emits nothing — but every shape it reads
      // is present, which is what INV-185 is checking.
      openPunches: { at: Date.now(), reps: 0, days: 0, expiring: 0, detail: [],
        window: { start: '2026-08-16', end: '2026-09-13', adjustWindowDays: 30 } },
      selfTest: { date: daysAgo(0), mode: 'smoke', pass: 74, fail: 0, skip: 0, error: '', note: '', running: false, startedAt: null, stuck: false },
      intakeCatalog: { ok: true, totalRows: 22, errors: [], warnings: [] },
      auditScanComplete: true, auditWindow: { complete: true, startMgr: '', startMs: null, rows: 4000 }, watchSince: {}, jobRanAt: {}, problems: [],
      managerTzAbbr: 'CST', auditLogUrl: 'https://docs.google.com/spreadsheets/d/example#gid=3',
    },
    // G3 (cycle 25 E1): a fresh deploy — no digest has written a row yet.
    getDigestDeliveries: { days: 14, retentionDays: 90, truncated: false, missing: true, rows: [], labels: {}, writeFailures: null },
    // ADM-07 (cycle 23): the Reference-lookups diagnostics now reach "Needs
    // attention", so the all-clear shot needs their CLEAN shape too — every
    // column found, a registry, no unreadable row or value.
    getOopPricingDiagnostics: {
      tab: 'OopPricing', rows: 42, nameCol: 'Item', nameByHeader: true, truncated: false, missing: [],
      cols: [{ header: 'HCPCS', role: 'code' }, { header: 'Item', role: 'name (the searched column)' }, { header: 'Pick-Up Price', role: 'price' },
        { header: 'Area Eligibility', role: 'eligibility' }],
      warehouses: [{ name: 'Dallas', address: '2150 Irving Blvd, Dallas, TX 75207' }],
      locationTab: 'LocationAcceptance', locationError: '',
      locCols: [{ header: 'Type', role: 'type' }, { header: 'Name', role: 'name' }, { header: 'Address', role: 'address' }, { header: 'State', role: 'state' }],
      cities: 6, locNoAddress: [], locUnreadable: [],
      eligibility: { open: 18, states: 9, radius: 11, cities: 1, any: 2, unknownCount: 0, unknown: [] },
      sample: [],
    },
    getStorageHealth: {
      configTimezone: 'Asia/Kolkata', adpLocale: 'en_US',
      stores: [
        { label: 'Time Clock / ADP', role: 'Roster, Timesheet, TimeOffRequests, shared AuditLog', cls: 'Payroll', retention: 'Kept · diagnostics tabs — ViewUsage kept · ClientErrors kept', prop: 'ADP_SS_ID',
          source: 'Script Property', note: '', configured: true, reachable: true, name: 'ADP (live)', tz: 'Asia/Kolkata', tzMatch: true, locale: 'en_US', url: 'https://docs.google.com/spreadsheets/d/example' },
        { label: 'Knowledge Base + Training', role: 'KB, KbViews, Training/Quiz tabs', cls: 'PHI-free', retention: 'Kept', prop: 'KB_SS_ID',
          source: 'Script Property', note: '', configured: true, reachable: true, name: 'KB (live)', tz: 'Asia/Kolkata', tzMatch: true, locale: 'en_US', url: 'https://docs.google.com/spreadsheets/d/example' },
        { label: 'Call Notes (per-rep)', role: '2 enrolled rep Sheet(s)', cls: 'PHI', retention: 'Optional purge', prop: 'Employees col L (CallNotesSheetId)',
          source: 'roster', note: '', configured: true, reachable: true, name: '', tz: '', tzMatch: null, url: '', perRep: { enrolled: 2, reachable: 2, tzMismatch: 0, problems: [] } }],
      drive: {
        scope: 'https://www.googleapis.com/auth/drive', granted: true, error: '',
        reauthHint: 'the DEPLOYING account must re-authorize — open the Apps Script editor, run any function, and accept the Drive permission (a clasp push + New version never re-prompts). If Google refuses the consent screen, the scope is blocked by Workspace admin policy.',
        folderProp: 'KB_IMAGES_FOLDER_ID', folderId: '1AbCdEfGhIjKlMnOpQrStUvWxYz', folderOk: true, folderError: '',
        service: 'ok', serviceError: '', disabledMsg: 'Apps Script\u2019s Drive service is disabled for this domain (a Workspace admin setting) \u2014 nothing about this app\u2019s folder ids or permissions can fix it. Ask IT to allow Drive for Apps Script.',
        qaFolderProp: 'QA_RECORDINGS_FOLDER_ID', qaFolderId: '', qaFolderOk: null, qaFolderError: '',
      },
      mailBcc: { prop: 'MAIL_BCC_ALL', enabled: false, addresses: [], external: null, ownDomain: '' },
      propStore: { valueMax: 9000, storeMax: 512000, warnPct: 80, count: 9, bytes: 8200,
                   largestKey: 'CN_EMAIL_TEMPLATES', largestBytes: 2100, error: '' },
      mailQuota: { remaining: 1320, warnAt: 300, bccPerSend: 0, error: '' },
      routeLookups: { used: 412, cap: 8000, hours: 24, error: '' },
      kbEmbeds: { total: 1, probed: 1, reachable: 1, broken: [], truncated: false },
      kbImages: { stored: 14, used: 11, recent: 1, undated: 0, orphanRows: 3, graceDays: 30, hr: 'read', generation: '42', orphans: [{ key: 'kbimg-0123456789abcdef01234567', rows: [5], storedMs: 1760000000000 }, { key: 'kbimg-89abcdef0123456789abcdef', rows: [9, 10], storedMs: 1758000000000 }] },
    },
  };
  // Cycle 28 FO-28-21 + FO-28-26 (Batch 16): NAMED variants — `?fixture=<name>`
  // swaps the listed RPCs' fixtures for the shape a failure ships, the way
  // `empty` swaps in the empty shapes. Each variant is a FUNCTION of the
  // populated fixture, so it differs from it only in what it is about.
  var VARIANT_FIXTURES = {
    // audiobad (28post X5): a dropped-in recording with a piece gone from the
    // mailbox — qaUploadChunkFor_'s answer, QA_AUDIO_REPLACE_NOTE included.
    audiobad: {
      qaGetAudioChunk: function () { return { error: 'This recording\'s audio could not be read from the mailbox (piece 2 of 3): Invalid argument: 18f2ab90c4d1e7a3. It may have been deleted there. ' +
        'If it still does not play when you open it again, a manager can replace it: \u201cPut the audio back\u2026\u201d, on the open recording in QA \u2192 Recordings, takes the same file. The review stays as it is.', damaged: true }; },
    },
    // jobfail: a heartbeat whose last run FAILED, one that ran only IN PART,
    // and delivery-log rows that could not be written — the three states the
    // populated fixture is clean in. Keys are the server's own (INV-185):
    // `errorKey` from computeAutomationHealth_'s digest rows, the stamp from
    // AUTOMATION_LAST_ERRORS, the finding text automationProblems_ writes.
    jobfail: {
      getAutomationHealth: function (base) {
        var keys = { eod: 'CallNotesEodDigest', urgent: 'CallNotesUrgentDigest', weekly: 'CallNotesWeeklyDigests', trainingOverdue: 'TrainingOverdueDigest',
          deptReqReminder: 'DeptRequestReminderDigest', managerBrief: 'ManagerDailyBrief', coachingRecap: 'CoachingRecapDigest',
          spanishAutoAssign: 'SpanishAutoAssign', missedPunch: 'MissedPunchAlerts', exportCheck: 'DailyExportCheck', automationHealth: 'AutomationHealthDigest' };
        base.digests.forEach(function (d) { d.errorKey = keys[d.key] || ''; });
        base.automationErrors = {
          CallNotesEodDigest: { at: daysAgo(0) + ' 17:00:41', message: '2 of 9 rep Sheets could not be read — Ana Reyes, Jo Tran', status: 'partial',
            skipped: ['Ana Reyes', 'Jo Tran'], label: 'End-of-day unresolved-flag reminders' },
          CallNotesUrgentDigest: { at: daysAgo(0) + ' 08:00:13', message: 'Service invoked too many times for one day: email.', label: 'Urgent-flag digest' } };
        base.deliveryLogFails = { count: 3, lastMs: Date.now() - 3600000, lastError: 'Service Spreadsheets timed out while accessing document', lastMgr: daysAgo(0) + ' 08:00' };
        base.problems = base.problems.concat([
          { kind: 'jobError', key: 'CallNotesEodDigest', text: 'The End-of-day unresolved-flag reminders (CallNotesEodDigest) job ran only in part on ' + daysAgo(0) + ' 17:00:41: 2 of 9 rep Sheets could not be read — Ana Reyes, Jo Tran' },
          { kind: 'jobError', key: 'CallNotesUrgentDigest', text: 'The Urgent-flag digest (CallNotesUrgentDigest) job FAILED on ' + daysAgo(0) + ' 08:00:13: Service invoked too many times for one day: email.' },
          { kind: 'deliveryLog', key: '', text: 'The email delivery log could not be written 3 time(s), most recently ' + daysAgo(0) + ' 08:00 (Service Spreadsheets timed out while accessing document) — Admin → System → Email deliveries may show no row for an email that was sent, refused or turned off.' }]);
        return base;
      },
    },
    // rosterfail: getEmployeesList answers `{error}` — the shape it ships when
    // its read fails — so Issue Docs and Coaching draw their F77 warnings.
    rosterfail: {
      getEmployeesList: function () { return { error: 'Service Spreadsheets timed out while accessing document' }; },
    },
  };
  function makeChain(succ, fail) {
    return new Proxy(function () {}, {
      get: function (_t, prop) {
        if (prop === 'withSuccessHandler') return function (f) { return makeChain(f, fail); };
        if (prop === 'withFailureHandler') return function (f) { return makeChain(succ, f); };
        if (prop === 'withUserObject') return function () { return makeChain(succ, fail); };
        return function () {
          var args = Array.prototype.slice.call(arguments);
          var name = String(prop);
          window.__RPC_LOG__.push(name);
          setTimeout(function () {
            if (FAIL_RPCS.indexOf(name) >= 0) {
              if (fail) { try { fail(new Error('[visual-mock] forced failure: ' + name)); } catch (e) {} }
              return;
            }
            if (HANG_RPCS.indexOf(name) >= 0) return;   // FO-28-26: never answers
            var variant = VARIANT_FIXTURES[FIXTURE_MODE];
            var fx = (FIXTURE_MODE === 'empty' && Object.prototype.hasOwnProperty.call(EMPTY_FIXTURES, name))
              ? EMPTY_FIXTURES[name] : FIXTURES[name];
            if (variant && Object.prototype.hasOwnProperty.call(variant, name)) {
              var made = variant[name];
              fx = (function (base) { return function () { return made(JSON.parse(JSON.stringify(base === undefined ? null : base))); }; })(fx);
            }
            if (fx === undefined) {
              window.__MISSING__.push(name);
              if (fail) { try { fail(new Error('[visual-mock] no fixture: ' + name)); } catch (e) {} }
              return;
            }
            var val;
            try { val = (typeof fx === 'function') ? fx.apply(null, args) : JSON.parse(JSON.stringify(fx)); }
            catch (e) { if (fail) fail(e); return; }
            if (succ) { try { succ(val); } catch (e) { console.error('[visual-mock] success handler threw for ' + name + ': ' + (e && e.message)); } }
          }, 30);
        };
      },
    });
  }
  window.google = { script: { get run() { return makeChain(null, null); }, host: { close: function () {} }, history: { push: function () {}, replace: function () {}, setChangeHandler: function () {} } } };
})();
