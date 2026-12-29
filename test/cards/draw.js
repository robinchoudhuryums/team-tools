/* Made-up insurance cards and photos of them, drawn in the browser (28post Batch C, C1).
 *
 * Every name, number and plan below is invented for this test, or is the sample
 * number its publisher prints for the purpose (CMS's 1EG4-TE5-MK72). This
 * repository is public: NEVER add a real card here, not even one blanked out.
 *
 * CARDS[name] = { w, h, draw(ctx), want } — `want` is what a perfect read gives.
 * SCENES[name] = { w, h, bg, cards: [{ card, at, rot, scale, tilt }], fx } — a photo.
 */
(function (root) {
  'use strict';
  var F = '"Liberation Sans", Arial, sans-serif', SERIF = '"Liberation Serif", "Times New Roman", serif';
  function rr(x, l, t, w, h, r) { x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }
  // t(text, x, y, size, colour, weight, family) from a list.
  function put(x, list) { list.forEach(function (a) { x.font = (a[5] || '') + ' ' + a[3] + 'px ' + (a[6] || F); x.fillStyle = a[4] || '#1b2430'; x.textBaseline = 'alphabetic'; x.fillText(a[0], a[1], a[2]); }); }
  function face(x, w, h, c) { x.fillStyle = c; rr(x, 0, 0, w, h, 34); x.fill(); x.save(); rr(x, 0, 0, w, h, 34); x.clip(); }
  function band(x, l, t, w, h, c) { x.fillStyle = c; x.fillRect(l, t, w, h); }
  var W = 1012, H = 638;
  var CARDS = {
    // The standard red, white and blue card: the wording and places are the same on every one.
    medicare: { w: W, h: H, want: { payer: /^medicare$/i, mbi: '1EG4TE5MK72' }, draw: function (x) {
      face(x, W, H, '#ffffff'); band(x, 0, 0, W, 118, '#1d3f77'); band(x, 0, 118, W, 14, '#b3282d'); band(x, 0, H - 40, W, 40, '#b3282d');
      put(x, [['MEDICARE HEALTH INSURANCE', 150, 78, 44, '#fff', 'bold'], ['Name/Nombre', 60, 190, 24, '#33415c'], ['JOHN L SMITH', 60, 232, 38, '#111', 'bold'],
        ['Medicare Number/Número de Medicare', 60, 302, 24, '#33415c'], ['1EG4-TE5-MK72', 60, 346, 42, '#111', 'bold'],
        ['Entitled to/Con derecho a', 60, 416, 24, '#33415c'], ['HOSPITAL   (PART A)', 60, 458, 34, '#111', 'bold'], ['MEDICAL     (PART B)', 60, 502, 34, '#111', 'bold'],
        ['Coverage starts/Cobertura empieza', 580, 416, 24, '#33415c'], ['03-01-2016', 640, 458, 34, '#111', 'bold'], ['03-01-2016', 640, 502, 34, '#111', 'bold']]);
      x.restore(); } },
    uhcdual: { w: W, h: H, want: { payer: /unitedhealthcare/i, plan: /dual complete/i, memberId: '914258306', group: '98231' }, draw: function (x) {
      face(x, W, H, '#f7f9fc'); band(x, 0, 0, W, 16, '#003da1');
      put(x, [['UnitedHealthcare', 60, 92, 46, '#003da1', 'bold'], ['UHC Dual Complete TX-S014 (HMO-POS D-SNP)', 60, 152, 27, '#1b2430', 'bold'],
        ['Health Plan (80840):  911-87726-04', 60, 212, 22, '#41506a'], ['Member ID:', 60, 262, 26, '#41506a'], ['914258306-00', 210, 262, 30, '#111', 'bold'],
        ['Group Number:', 600, 262, 26, '#41506a'], ['98231', 800, 262, 30, '#111', 'bold'], ['Member:', 60, 322, 26, '#41506a'], ['MARIA T LOPEZ', 60, 362, 32, '#111', 'bold'],
        ['PCP Name: DR. SAMPLE', 60, 422, 24], ['Payer ID: 87726', 600, 322, 24], ['Rx Bin: 610097', 600, 422, 24], ['Rx PCN: 9999', 600, 458, 24], ['Rx Grp: COS', 600, 494, 24],
        ['Copay: PCP $0   Spec $0   ER $0', 60, 494, 24], ['H4527 PBP# 003', 60, 580, 22, '#41506a']]);
      x.restore(); } },
    uhcchoice: { w: W, h: H, want: { payer: /unitedhealthcare/i, plan: /choice plus/i, memberId: '902114478', group: '755870' }, draw: function (x) {
      face(x, W, H, '#ffffff'); band(x, 0, H - 26, W, 26, '#ff612b');
      put(x, [['UnitedHealthcare', 60, 86, 44, '#003da1', 'bold'], ['Health Plan (80840) 911-87726-04', 540, 86, 22, '#41506a'],
        ['Member ID: 902114478', 60, 170, 32, '#111', 'bold'], ['Group Number:  755870', 580, 170, 28, '#111', 'bold'], ['Member:', 60, 226, 24, '#41506a'], ['DANIEL R HAYES', 60, 262, 28],
        ['Dependents', 60, 312, 24, '#41506a'], ['ELLA HAYES', 60, 346, 26], ['Payer ID 87726', 580, 226, 24], ['Office: $25  ER: $300', 60, 430, 24], ['UrgCare: $50  Spec: $50', 60, 466, 24],
        ['UnitedHealthcare Choice Plus', 560, 470, 30, '#111', 'bold'], ['Underwritten by Sample Employer Group', 560, 506, 20, '#41506a'], ['OptumRx', 700, 330, 34, '#e8762d', 'bold'], ['Rx Bin: 610279', 700, 370, 22]]);
      x.restore(); } },
    humana: { w: W, h: H, want: { payer: /humana/i, plan: /gold plus/i, memberId: 'H62840917' }, draw: function (x) {
      face(x, W, H, '#fbfdf8'); band(x, 0, 0, 26, H, '#4c8c1f');
      put(x, [['Humana.', 70, 96, 56, '#4c8c1f', 'bold'], ['HUMANA GOLD PLUS (HMO)', 480, 84, 30, '#1b2430', 'bold'], ['A Medicare Health Plan with Prescription Drug Coverage', 480, 118, 19, '#41506a'],
        ['CARD ISSUED: 01/01/2026', 480, 150, 18, '#41506a'], ['ROBERT A KING', 70, 220, 34, '#111', 'bold'], ['Member ID: H62840917', 70, 268, 32, '#111', 'bold'],
        ['Plan (80840) 9140461101', 70, 330, 22, '#41506a'], ['RxBIN: 015581', 70, 390, 24], ['RxPCN: 03200000', 70, 424, 24], ['PCP: SAMPLE CLINIC', 70, 480, 24], ['PCP Phone: (555) 010-0142', 70, 514, 24], ['CMS H0028 030', 700, 580, 24]]);
      x.restore(); } },
    aetna: { w: W, h: H, want: { payer: /aetna/i, plan: /premier plus/i, memberId: '101384620800' }, draw: function (x) {
      face(x, W, H, '#ffffff'); x.fillStyle = '#7d3f98'; x.fillRect(0, 0, W, 140);
      put(x, [['aetna', 60, 96, 66, '#fff', 'bold'], ['Aetna Medicare Premier Plus (PPO)', 420, 92, 32, '#fff', 'bold'], ['ID', 60, 214, 26, '#7d3f98', 'bold'], ['101384620800', 110, 214, 34, '#111', 'bold'],
        ['NAME', 60, 270, 24, '#7d3f98', 'bold'], ['GRACE N OWENS', 150, 270, 32, '#111', 'bold'], ['RxBIN', 60, 340, 24], ['610502', 170, 340, 24], ['RxPCN', 60, 376, 24], ['MEDDAET', 170, 376, 24], ['RxGRP', 60, 412, 24], ['RXAETD', 170, 412, 24],
        ['PCP $0   Specialist $30', 540, 340, 24], ['CMS H5521 217', 60, 590, 24]]);
      x.restore(); } },
    bcbs: { w: W, h: H, want: { payer: /blue\s*cross/i, plan: /blue advantage/i, memberId: 'ZGP813552907', group: '0482951' }, draw: function (x) {
      face(x, W, H, '#ffffff'); band(x, 0, 120, W, 8, '#0072ce');
      put(x, [['BlueCross BlueShield', 170, 62, 44, '#0072ce', 'bold'], ['of Texas', 170, 102, 32, '#0072ce'], ['Subscriber Name:', 60, 190, 24, '#41506a'], ['KEVIN J MOORE', 60, 226, 32, '#111', 'bold'],
        ['Identification Number:', 60, 288, 24, '#41506a'], ['ZGP813552907', 60, 326, 34, '#111', 'bold'], ['Group Number:', 60, 392, 24, '#41506a'], ['0482951', 60, 430, 32, '#111', 'bold'],
        ['Blue Advantage HMO', 580, 200, 34, '#0072ce', 'bold'], ['PCP: $30', 580, 288, 26], ['Specialist: $60', 580, 324, 26], ['RxBIN: 011552', 580, 392, 24], ['RxPCN: ILDR', 580, 428, 24], ['Coverage Date: 01-01-2026', 60, 560, 24]]);
      x.fillStyle = '#0072ce'; x.fillRect(60, 24, 40, 80); x.fillRect(40, 44, 80, 40); x.fillStyle = '#005a9c'; rr(x, 128, 26, 30, 76, 8); x.fill();
      x.restore(); } },
    cigna: { w: W, h: H, want: { payer: /cigna/i, plan: /open access plus/i, memberId: 'U47308165', group: '3341209' }, draw: function (x) {
      face(x, W, H, '#ffffff');
      put(x, [['cigna', 60, 100, 70, '#0a7a3b', 'bold'], ['healthcare', 236, 100, 30, '#0a7a3b'], ['Open Access Plus', 620, 90, 34, '#1b2430', 'bold'], ['Coverage Effective Date: 01/01/2026', 60, 170, 22, '#41506a'],
        ['Group: 3341209', 60, 212, 28, '#111', 'bold'], ['Issuer (80840)', 60, 250, 22, '#41506a'], ['ID: U47308165 01', 60, 300, 34, '#111', 'bold'], ['Name: ANITA B COLE', 60, 350, 30, '#111', 'bold'],
        ['PCP Visit $25', 620, 212, 24], ['Specialist $45', 620, 248, 24], ['RxBIN 017010', 60, 430, 24], ['RxPCN 0215COMM', 60, 466, 24], ['Sample Employer Inc', 620, 350, 26]]);
      x.restore(); } },
    medicaid: { w: W, h: H, want: { payer: /medicaid|superior/i, memberId: '527904116' }, draw: function (x) {
      face(x, W, H, '#ffffff'); band(x, 0, 0, W, 90, '#1f4e79');
      put(x, [['Superior HealthPlan', 60, 62, 42, '#fff', 'bold'], ['STAR+PLUS Medicaid', 620, 60, 32, '#fff', 'bold'], ['Name:', 60, 160, 24, '#41506a'], ['LINDA M GARZA', 160, 160, 30, '#111', 'bold'],
        ['Medicaid ID #:', 60, 220, 26, '#41506a'], ['527904116', 250, 220, 32, '#111', 'bold'], ['PCP: DR. EXAMPLE', 60, 290, 24], ['PCP Phone: 555-010-0177', 60, 326, 24], ['Effective Date: 02/01/2026', 60, 386, 24],
        ['RXBIN: 003858', 620, 290, 24], ['RXPCN: MA', 620, 326, 24], ['RXGROUP: 2FFA', 620, 362, 24], ['Member Services 1-800-555-0123', 60, 560, 24]]);
      x.restore(); } },
    // A supplement (Medigap) plan: its own number is a policy number.
    supplement: { w: W, h: H, want: { payer: /mutual\s*of\s*omaha/i, plan: /medicare supplement/i, memberId: '40817265' }, draw: function (x) {
      face(x, W, H, '#fffdf6'); band(x, 0, H - 60, W, 60, '#8a1538');
      put(x, [['Mutual of Omaha', 60, 100, 48, '#8a1538', 'bold', SERIF], ['Medicare Supplement Insurance - Plan G', 60, 156, 30, '#1b2430', 'bold'], ['Insured:', 60, 230, 24, '#41506a'], ['WILLIAM P DEAN', 180, 230, 32, '#111', 'bold'],
        ['Policy Number:', 60, 290, 26, '#41506a'], ['40817265', 270, 290, 34, '#111', 'bold'], ['Effective Date: 06/01/2025', 60, 350, 24], ['Customer Service: 1-800-555-0199', 60, 430, 24]]);
      x.restore(); } },
    marketplace: { w: W, h: H, want: { payer: /ambetter/i, plan: /silver/i, memberId: 'U90455127702' }, draw: function (x) {
      face(x, W, H, '#ffffff'); band(x, 0, 0, W, 12, '#d0006f');
      put(x, [['ambetter.', 60, 100, 62, '#d0006f', 'bold'], ['from Superior HealthPlan', 60, 138, 22, '#41506a'], ['Subscriber:', 60, 210, 24, '#41506a'], ['TARA S BOYD', 200, 210, 28, '#111', 'bold'], ['Member ID #:', 60, 300, 24, '#41506a'], ['U9045512770-2', 220, 300, 30, '#111', 'bold'],
        ['Plan:', 60, 350, 24, '#41506a'], ['Clear Silver 201 with Select Providers', 140, 350, 28, '#111', 'bold'], ['Effective Date:', 620, 210, 24], ['01/01/2026', 800, 210, 24], ['RXBIN: 003858', 620, 300, 24], ['RXPCN: A4', 620, 410, 24], ['PCP: $30 copay', 60, 430, 24]]);
      x.restore(); } },
    // Printed tall: some plans issue the card this way round.
    kaiser: { w: H, h: W, want: { payer: /kaiser/i, memberId: '18842207' }, draw: function (x) {
      face(x, H, W, '#ffffff'); band(x, 0, 0, H, 160, '#006ba6');
      put(x, [['KAISER', 60, 74, 48, '#fff', 'bold'], ['PERMANENTE', 60, 124, 40, '#fff'], ['Medical Record Number', 60, 250, 26, '#41506a'], ['Member ID', 60, 330, 26, '#41506a'], ['18842207', 60, 374, 40, '#111', 'bold'],
        ['Name', 60, 450, 26, '#41506a'], ['PETER Q LANG', 60, 492, 36, '#111', 'bold'], ['Region: Northwest', 60, 580, 28], ['Appointments & advice', 60, 700, 26], ['1-800-555-0110', 60, 738, 30]]);
      x.restore(); } },
    // ── the second set: drawn after the reader was tuned on the cards above, to see what it does with a layout it was not made for ──
    wellcare: { w: W, h: H, want: { payer: /wellcare/i, plan: /giveback/i, memberId: '32087714' }, draw: function (x) {
      face(x, W, H, '#fcfcff'); band(x, 0, 0, W, 100, '#00539b');
      put(x, [['Wellcare', 56, 68, 52, '#fff', 'bold'], ['Wellcare Giveback Open (PPO)', 470, 64, 30, '#fff', 'bold'], ['MEMBER ID#', 56, 160, 22, '#41506a'], ['32087714', 56, 198, 36, '#111', 'bold'], ['MEMBER', 380, 160, 22, '#41506a'], ['OLIVIA K STONE', 380, 198, 32, '#111', 'bold'],
        ['EFFECTIVE DATE', 760, 160, 22, '#41506a'], ['01/01/2026', 760, 198, 28], ['PLAN #', 56, 270, 22, '#41506a'], ['H7518-004', 56, 304, 28], ['RXBIN: 610014', 380, 270, 22], ['RXPCN: MEDDPRIME', 380, 302, 22], ['RXGRP: 2FFA', 380, 334, 22], ['PCP: DR. TESTER  (555) 010-0121', 56, 420, 24]]);
      x.restore(); } },
    molina: { w: W, h: H, want: { payer: /molina\s*health/i, memberId: '7734021958' }, draw: function (x) {
      face(x, W, H, '#ffffff'); band(x, 0, H - 80, W, 80, '#009aa6');
      put(x, [['MOLINA', 60, 84, 54, '#009aa6', 'bold'], ['HEALTHCARE', 60, 124, 30, '#009aa6'], ['Molina Healthcare of Texas', 560, 80, 28, '#1b2430', 'bold'], ['Member: MARIA MOLINA', 60, 210, 30, '#111', 'bold'], ['Identification #: 7734021958', 60, 262, 30, '#111', 'bold'], ['Date of Birth: 04/12/1950', 60, 314, 24], ['Primary Care Provider: SAMPLE CLINIC', 60, 366, 24], ['BIN: 004336  PCN: ADV  GRP: RX0651', 60, 418, 24]]);
      x.restore(); } },
    umr: { w: W, h: H, want: { payer: /umr/i, memberId: '15820476', group: '76-411902' }, draw: function (x) {
      face(x, W, H, '#ffffff');
      put(x, [['UMR', 60, 110, 84, '#1f3c88', 'bold'], ['A UnitedHealthcare Company', 290, 104, 24, '#41506a'], ['MEMBER', 60, 190, 22, '#41506a'], ['FRANK D ELLIS', 220, 190, 28, '#111', 'bold'], ['MEMBER ID', 60, 236, 22, '#41506a'], ['15820476', 220, 236, 28, '#111', 'bold'], ['GROUP NO.', 60, 282, 22, '#41506a'], ['76-411902', 220, 282, 28, '#111', 'bold'], ['Sample Manufacturing Co.', 60, 350, 28],
        ['UnitedHealthcare Options PPO', 600, 200, 26, '#1f3c88', 'bold'], ['Deductible $1,500', 600, 260, 22], ['RxBIN 610011', 600, 320, 22]]);
      x.restore(); } },
    aarp: { w: W, h: H, want: { payer: /aarp/i, plan: /supplement/i, memberId: '31872640511' }, draw: function (x) {
      face(x, W, H, '#ffffff'); band(x, 0, 118, W, 6, '#e31837');
      put(x, [['AARP', 60, 92, 70, '#e31837', 'bold', SERIF], ['MEDICARE SUPPLEMENT INSURANCE', 380, 60, 28, '#1b2430', 'bold'], ['insured by UnitedHealthcare Insurance Company', 380, 94, 20, '#41506a'], ['CAROL J PRICE', 60, 200, 34, '#111', 'bold'], ['Membership Number', 60, 262, 24, '#41506a'], ['318726405-11', 60, 300, 34, '#111', 'bold'], ['Effective Date', 420, 262, 24, '#41506a'], ['07-01-2024', 420, 300, 30], ['PLAN G', 740, 300, 34, '#111', 'bold']]);
      x.restore(); } },
    anthem: { w: W, h: H, want: { payer: /anthem/i, plan: /bronze pathway/i, memberId: 'XDP482M73915', group: '28DE' }, draw: function (x) {
      face(x, W, H, '#ffffff'); band(x, 0, 0, 14, H, '#0079c2');
      put(x, [['Anthem Blue Cross and Blue Shield', 60, 80, 36, '#0079c2', 'bold'], ['Member Name', 60, 150, 22, '#41506a'], ['HENRY T NOLAN', 60, 186, 30, '#111', 'bold'], ['Member ID', 60, 244, 22, '#41506a'], ['XDP482M73915', 60, 282, 34, '#111', 'bold'], ['Group No.', 60, 350, 22, '#41506a'], ['28DE', 230, 350, 26], ['Plan Code', 60, 390, 22, '#41506a'], ['040', 230, 390, 26],
        ['Anthem Bronze Pathway HMO 6500', 520, 186, 28, '#1b2430', 'bold'], ['Office Visit: $40', 520, 290, 24], ['Emergency Room: 40%', 520, 326, 24]]);
      x.restore(); } },
    devoted: { w: W, h: H, want: { payer: /devoted/i, plan: /core/i, memberId: 'D7K294X' }, draw: function (x) {
      face(x, W, H, '#fff4ec');
      put(x, [['Devoted Health', 60, 96, 52, '#ff5c35', 'bold'], ['DEVOTED CORE Texas (HMO)', 560, 90, 28, '#1b2430', 'bold'], ['RUTH E VARGAS', 60, 200, 34, '#111', 'bold'], ['Member ID: D7K294X', 60, 252, 30, '#111', 'bold'], ['Medical copays', 60, 330, 24, '#41506a'], ['PCP $0 / Specialist $20', 60, 366, 26], ['RxBIN 015581', 620, 330, 22], ['RxPCN 03200004', 620, 362, 22]]);
      x.restore(); } },
    // A back: nothing on it says whose card it is.
    back: { w: W, h: H, want: null, draw: function (x) {
      face(x, W, H, '#f1f3f6'); band(x, 0, 50, W, 70, '#2b2f36');
      put(x, [['For members: call the number on this card before a hospital stay.', 50, 190, 22], ['Customer Service: 1-800-555-0130', 50, 240, 26], ['Providers: 1-800-555-0131', 50, 280, 26], ['Claims: P.O. Box 00000, Sample City, TX 00000', 50, 330, 22],
        ['This card does not guarantee coverage.', 50, 400, 22], ['Pharmacists: 1-800-555-0132', 50, 440, 22]]);
      x.restore(); } },
  };

  /** Numbers in [0,1) from a seed, so a scene is drawn the same every time. */
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  /** The table, cloth or paper under the cards. */
  function background(x, w, h, kind, r) {
    if (kind === 'none') { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); return; }   // a scan or a photocopy: white around white
    if (kind === 'wood') {
      x.fillStyle = '#8a5a34'; x.fillRect(0, 0, w, h);
      for (var i = 0; i < h; i += 3) { x.fillStyle = 'rgba(' + (r() > .5 ? '50,26,8,' : '205,150,95,') + (r() * .22) + ')'; x.fillRect(0, i + Math.sin(i / 40) * 4, w, 1 + r() * 4); }
      for (var k = 1; k < 4; k++) { x.fillStyle = 'rgba(40,20,8,.55)'; x.fillRect(0, h * k / 4, w, 3); }
    } else if (kind === 'desk') { x.fillStyle = '#d9d4cb'; x.fillRect(0, 0, w, h); }
    else if (kind === 'dark') { x.fillStyle = '#23262c'; x.fillRect(0, 0, w, h); }
    else if (kind === 'cloth') { x.fillStyle = '#5a6f8f'; x.fillRect(0, 0, w, h); for (var j = 0; j < w * h / 90; j++) { x.fillStyle = 'rgba(' + (r() > .5 ? '255,255,255,' : '0,0,0,') + (r() * .16) + ')'; x.fillRect(r() * w, r() * h, 3, 3); } }
    var g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.18)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  }
  /** The 3×3 that maps the unit square's corners onto four points (for a card seen at an angle). */
  function homography(p) {
    var dx1 = p[1].x - p[2].x, dx2 = p[3].x - p[2].x, dx3 = p[0].x - p[1].x + p[2].x - p[3].x;
    var dy1 = p[1].y - p[2].y, dy2 = p[3].y - p[2].y, dy3 = p[0].y - p[1].y + p[2].y - p[3].y;
    var d = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / d, h = (dx1 * dy3 - dx3 * dy1) / d;
    return [p[1].x - p[0].x + g * p[1].x, p[3].x - p[0].x + h * p[3].x, p[0].x, p[1].y - p[0].y + g * p[1].y, p[3].y - p[0].y + h * p[3].y, p[0].y, g, h];
  }
  /** Lay a drawn card onto the photo with its corners at `p` (clockwise from its own top left). */
  function lay(x, W2, H2, src, p) {
    var m = homography(p), a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7];
    var A = e - f * h, B = c * h - b, C = b * f - c * e, D = f * g - d, E = a - c * g, Fm = c * d - a * f, G = d * h - e * g, H1 = b * g - a * h, I = a * e - b * d;
    var s = src.getContext('2d').getImageData(0, 0, src.width, src.height).data, sw = src.width, sh = src.height;
    var im = x.getImageData(0, 0, W2, H2), o = im.data;
    var x0 = Math.max(0, Math.floor(Math.min(p[0].x, p[1].x, p[2].x, p[3].x))), x1 = Math.min(W2 - 1, Math.ceil(Math.max(p[0].x, p[1].x, p[2].x, p[3].x)));
    var y0 = Math.max(0, Math.floor(Math.min(p[0].y, p[1].y, p[2].y, p[3].y))), y1 = Math.min(H2 - 1, Math.ceil(Math.max(p[0].y, p[1].y, p[2].y, p[3].y)));
    // 2×2 samples a pixel, so small print is averaged as a lens does it, not skipped.
    for (var y = y0; y <= y1; y++) for (var xx = x0; xx <= x1; xx++) {
      var R = 0, Gn = 0, Bl = 0, Al = 0;
      for (var q = 0; q < 4; q++) {
        var px = xx + (q & 1 ? .75 : .25), py = y + (q & 2 ? .75 : .25), z = G * px + H1 * py + I, u = (A * px + B * py + C) / z, v = (D * px + E * py + Fm) / z;
        if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
        var ix = ((v * sh) | 0) * sw + ((u * sw) | 0), al = s[ix * 4 + 3] / 255;
        R += s[ix * 4] * al; Gn += s[ix * 4 + 1] * al; Bl += s[ix * 4 + 2] * al; Al += al;
      }
      if (!Al) continue;
      var n = (y * W2 + xx) * 4, k = Al / 4;
      o[n] = o[n] * (1 - k) + R / 4; o[n + 1] = o[n + 1] * (1 - k) + Gn / 4; o[n + 2] = o[n + 2] * (1 - k) + Bl / 4;
    }
    x.putImageData(im, 0, 0);
  }
  function corners(cx, cy, w, h, deg, tilt) {
    var t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t), k = tilt || 0;
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (v) {
      var sx = v[0] * w / 2 * (v[1] < 0 ? 1 - k : 1 + k), sy = v[1] * h / 2 * (1 - k * .6);   // the far edge shorter: a phone held at an angle
      return { x: cx + sx * c - sy * s, y: cy + sx * s + sy * c };
    });
  }
  /** Draw a scene to a data URL, as a phone or a scanner would hand it over. */
  function photo(name) {
    var S = SCENES[name], r = rng(name.length * 7919 + name.charCodeAt(0) * 31 + name.charCodeAt(name.length - 1)), fx = S.fx || {};
    var c = canvas(S.w, S.h), x = c.getContext('2d');
    background(x, S.w, S.h, S.bg, r);
    S.cards.forEach(function (p) {
      var K = CARDS[p.card], src = canvas(K.w, K.h); K.draw(src.getContext('2d'));
      var pts = corners(p.at[0] * S.w, p.at[1] * S.h, p.width * S.w, p.width * S.w * K.h / K.w, p.rot || 0, p.tilt);
      if (S.bg !== 'none') { x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = S.w / 70; x.shadowOffsetY = S.w / 200; x.fillStyle = '#444'; x.beginPath(); pts.forEach(function (q, i) { x[i ? 'lineTo' : 'moveTo'](q.x, q.y); }); x.closePath(); x.globalAlpha = .5; x.fill(); x.restore(); }
      lay(x, S.w, S.h, src, pts);
    });
    if (fx.expose) { x.fillStyle = 'rgba(0,0,0,' + (1 - fx.expose) + ')'; x.fillRect(0, 0, S.w, S.h); }   // indoors a white card is not pure white
    (fx.glare || []).forEach(function (g) { var q = x.createRadialGradient(g[0] * S.w, g[1] * S.h, 0, g[0] * S.w, g[1] * S.h, g[2] * S.w); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.45, 'rgba(255,255,255,.93)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, S.w, S.h); });
    if (fx.blur) { var b = canvas(S.w, S.h), bx = b.getContext('2d'); bx.filter = 'blur(' + fx.blur + 'px)'; bx.drawImage(c, 0, 0); c = b; x = bx; bx.filter = 'none'; }
    if (fx.dark || fx.noise || fx.shade) {
      var im = x.getImageData(0, 0, S.w, S.h), d = im.data;
      for (var i = 0; i < d.length; i += 4) {
        var k = fx.dark || 1; if (fx.shade) { var px = (i / 4) % S.w / S.w; k *= 1 - fx.shade * Math.min(1, Math.max(0, (px - .3) * 2.2)); }   // a hand's shadow over the right side
        var n = fx.noise ? (r() - .5) * fx.noise : 0;
        d[i] = d[i] * k + n; d[i + 1] = d[i + 1] * k + n; d[i + 2] = d[i + 2] * k + n;
      }
      x.putImageData(im, 0, 0);
    }
    if (S.save) { var o = canvas(S.save, Math.round(S.h * S.save / S.w)), ox = o.getContext('2d'); ox.imageSmoothingQuality = 'high'; ox.drawImage(c, 0, 0, o.width, o.height); c = o; }
    return fx.jpeg ? c.toDataURL('image/jpeg', fx.jpeg) : c.toDataURL('image/png');
  }

  var one = function (card, bg, extra, fx, size) { var K = CARDS[card], tall = K.h > K.w, s = size || (tall ? [1200, 1600] : [1600, 1200]);
    return { w: s[0], h: s[1], bg: bg, cards: [Object.assign({ card: card, at: [.5, .5], width: tall ? .62 : .78 }, extra || {})], fx: Object.assign({ jpeg: .85, expose: .9 }, fx || {}) }; };
  var SCENES = {
    // The second set (see the cards): one photo each, two in pairs, one sideways.
    'new-wellcare': one('wellcare', 'cloth', { rot: -2 }), 'new-molina': one('molina', 'desk', { rot: 3 }), 'new-umr': one('umr', 'dark'), 'new-aarp': one('aarp', 'wood', { tilt: .08 }), 'new-anthem': one('anthem', 'desk'), 'new-devoted': one('devoted', 'cloth', { rot: -5 }),
    'new-side-wellcare': one('wellcare', 'desk', { rot: -88, width: .92 }, {}, [1200, 1600]), 'new-two-aarp': { w: 1200, h: 1600, bg: 'wood', cards: [{ card: 'medicare', at: [.5, .26], width: .8, rot: -2 }, { card: 'aarp', at: [.5, .74], width: .8, rot: 2 }], fx: { jpeg: .85, expose: .88 } },
    'new-two-paper': { w: 1240, h: 1600, bg: 'none', cards: [{ card: 'devoted', at: [.5, .25], width: .7 }, { card: 'anthem', at: [.5, .7], width: .7 }], fx: { jpeg: .85 } }, 'new-over-umr': one('umr', 'wood', { rot: 181 }),
    // One card, straight on, on a desk: what already worked has to keep working.
    'one-uhcdual': one('uhcdual', 'desk'), 'one-uhcchoice': one('uhcchoice', 'wood'), 'one-humana': one('humana', 'dark', { rot: 3 }), 'one-aetna': one('aetna', 'desk', { rot: -4 }), 'one-bcbs': one('bcbs', 'wood', { rot: 2 }),
    'one-cigna': one('cigna', 'cloth'), 'one-medicaid': one('medicaid', 'desk'), 'one-supplement': one('supplement', 'dark'), 'one-marketplace': one('marketplace', 'wood', { rot: -3 }), 'one-medicare': one('medicare', 'cloth', { rot: 4 }),
    'scan-uhcdual': { w: 1012, h: 638, bg: 'none', cards: [{ card: 'uhcdual', at: [.5, .5], width: 1 }] }, 'scan-medicare': { w: 1012, h: 638, bg: 'none', cards: [{ card: 'medicare', at: [.5, .5], width: 1 }] },
    // The card turned: sideways either way, upside down, and one printed tall.
    'side-right-uhcdual': one('uhcdual', 'wood', { rot: 90, width: .92 }, {}, [1200, 1600]), 'side-left-humana': one('humana', 'desk', { rot: -90, width: .92 }, {}, [1200, 1600]), 'side-right-medicare': one('medicare', 'dark', { rot: 93, width: .92 }, {}, [1200, 1600]),
    'side-scan-aetna': { w: 638, h: 1012, bg: 'none', cards: [{ card: 'aetna', at: [.5, .5], width: 1012 / 638, rot: 90 }] },
    'over-bcbs': one('bcbs', 'desk', { rot: 180 }), 'over-medicaid': one('medicaid', 'cloth', { rot: 176 }), 'over-medicare': one('medicare', 'wood', { rot: 183 }),
    'tall-kaiser': one('kaiser', 'desk'), 'tall-kaiser-side': one('kaiser', 'wood', { rot: 90, width: .45 }, {}, [1600, 1200]),
    // Several cards in one photo.
    'two-beside': { w: 1600, h: 900, bg: 'wood', cards: [{ card: 'medicare', at: [.26, .5], width: .45, rot: 2 }, { card: 'supplement', at: [.75, .5], width: .45, rot: -3 }], fx: { jpeg: .85 } },
    'two-stacked': { w: 1200, h: 1600, bg: 'desk', cards: [{ card: 'medicare', at: [.5, .27], width: .8 }, { card: 'uhcdual', at: [.5, .73], width: .8, rot: 3 }], fx: { jpeg: .85 } },
    'two-close': { w: 1200, h: 1600, bg: 'cloth', cards: [{ card: 'humana', at: [.5, .272], width: .82 }, { card: 'medicaid', at: [.5, .718], width: .82 }], fx: { jpeg: .85 } },
    'two-paper': { w: 1240, h: 1600, bg: 'none', cards: [{ card: 'uhcchoice', at: [.5, .25], width: .72 }, { card: 'aetna', at: [.5, .68], width: .72 }], fx: { jpeg: .85 } },
    'two-paper-beside': { w: 1600, h: 640, bg: 'none', cards: [{ card: 'cigna', at: [.25, .5], width: .47 }, { card: 'bcbs', at: [.75, .5], width: .47 }], fx: { jpeg: .85 } },
    'two-mixed': { w: 1600, h: 1200, bg: 'dark', cards: [{ card: 'aetna', at: [.3, .5], width: .55, rot: 0 }, { card: 'medicare', at: [.8, .5], width: .55, rot: 90 }], fx: { jpeg: .85 } },
    'four-frontback': { w: 1600, h: 1200, bg: 'desk', cards: [{ card: 'uhcdual', at: [.26, .27], width: .44 }, { card: 'back', at: [.74, .27], width: .44 }, { card: 'medicare', at: [.26, .73], width: .44, rot: 2 }, { card: 'back', at: [.74, .73], width: .44 }], fx: { jpeg: .85 } },
    'three-fan': { w: 1600, h: 1600, bg: 'wood', cards: [{ card: 'medicare', at: [.42, .18], width: .5, rot: -6 }, { card: 'humana', at: [.55, .5], width: .5, rot: 5 }, { card: 'medicaid', at: [.42, .82], width: .5, rot: -4 }], fx: { jpeg: .85 } },
    // Poor photos.
    'angle-uhcdual': one('uhcdual', 'wood', { tilt: .12, rot: 7 }), 'angle-bcbs': one('bcbs', 'dark', { tilt: .16, rot: -8 }), 'angle-medicare': one('medicare', 'desk', { tilt: .16, rot: 12 }),
    'dark-aetna': one('aetna', 'wood', {}, { dark: .22, noise: 14 }), 'dark-humana': one('humana', 'desk', {}, { dark: .14, noise: 12 }), 'shade-cigna': one('cigna', 'desk', {}, { shade: .8, noise: 8 }),
    'soft-uhcchoice': one('uhcchoice', 'desk', {}, { blur: 2.4 }), 'blur-marketplace': one('marketplace', 'wood', {}, { blur: 5 }), 'blur-medicare': one('medicare', 'desk', {}, { blur: 7 }),
    'glare-uhcdual': one('uhcdual', 'dark', {}, { glare: [[.30, .47, .15]] }), 'glare-medicare': one('medicare', 'wood', {}, { glare: [[.28, .52, .16]] }), 'glare-over-uhcchoice': one('uhcchoice', 'dark', {}, { glare: [[.24, .43, .2], [.2, .43, .2]] }), 'glare-aside-bcbs': one('bcbs', 'wood', {}, { glare: [[.74, .7, .13]] }),
    'small-humana': Object.assign(one('humana', 'desk'), { save: 480 }), 'small-medicaid': Object.assign(one('medicaid', 'wood', { width: .5 }), { save: 420 }), 'far-uhcchoice': one('uhcchoice', 'wood', { width: .34, at: [.4, .45] }),
  };
  root.CARD_BENCH = { CARDS: CARDS, SCENES: SCENES, photo: photo };
})(typeof window === 'undefined' ? module.exports : window);
