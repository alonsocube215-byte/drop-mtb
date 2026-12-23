/* קורקינטים חשמליים: הדגם, הרוכב והנסיעה.
   הדגם = Xiaomi Mi Electric Scooter Pro 2, לפי מידות היצרן (1130×430×1180 מ"מ, גלגלים 8.5") ומדידה מצילום צד.
   צירים: x קדימה, y למעלה, z ימינה; ראשית = הקרקע מתחת לציר האחורי; מטרים. בלי לוגואים. */
export default A => {
  const { THREE } = A, TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const WB = .861, WR = .108, TH = .3002, SX = .785, SY = .39, AX = -.0108, AY = -.2919, DECK = .1612, BAR = .775, GRIP = .155;
  const ESC = { A };

  /* ---------- בניית הגאומטריה: מש אחד עם 4 עצמות (שלדה, כידון, גלגל קדמי, גלגל אחורי) ---------- */
  const V = (x, y, z) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4();
  const MS = M4().makeRotationZ(TH).setPosition(SX, SY, 0), MF = MS.clone().multiply(M4().makeTranslation(AX, AY, 0)), MR = M4().makeTranslation(0, WR, 0), ID = M4();
  /* צינור לאורך עקומה, חתך סופר-אליפסה. rad = [חצי עובי במישור הצד, חצי רוחב] או פונקציה של t */
  const sweep = (P, rad, o = {}) => {
    const cv = new THREE.CatmullRomCurve3(P.map(p => V(...p)), false, 'centripetal'), S = o.s || 12, R = o.r || 12, n = o.n || 2, Z = V(...(o.up || [0, 0, 1])), pw = c => Math.sign(c) * Math.pow(Math.abs(c), 2 / n), L = cv.getLength(), p = [], u = [], ix = [];
    for (let k = 0; k <= S; k++) { const t = k / S, c = cv.getPointAt(t), T = cv.getTangentAt(t), B = Z.clone().addScaledVector(T, -Z.dot(T)).normalize(), N = B.clone().cross(T), [a, b] = typeof rad === 'function' ? rad(t) : rad; for (let j = 0; j <= R; j++) { const q = j / R * TAU, x = pw(Math.cos(q)) * a, y = pw(Math.sin(q)) * b; p.push(c.x + N.x * x + B.x * y, c.y + N.y * x + B.y * y, c.z + N.z * x + B.z * y); u.push(t * L, q * (a + b) / 2); } }
    for (let k = 0; k < S; k++) for (let j = 0; j < R; j++) { const a = k * (R + 1) + j, b = a + R + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
    if (!o.open) for (const k of [0, S]) { const c = p.length / 3, q = cv.getPointAt(k / S); for (let j = 0; j <= R; j++) { const a = (k * (R + 1) + j) * 3; p.push(p[a], p[a + 1], p[a + 2]); u.push(0, 0); } p.push(q.x, q.y, q.z); u.push(0, 0); for (let j = 0; j < R; j++) k ? ix.push(c + j, c + j + 1, c + R + 1) : ix.push(c + j + 1, c + j, c + R + 1); }
    return geo(p, u, ix);
  };
  const geo = (p, u, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
  /* גוף סיבוב סביב z: פרופיל [רדיוס, z]; uv = [אורך ההיקף, z] */
  const lathe = (pr, seg) => { const g = new THREE.LatheGeometry(pr.map(([r, z]) => new THREE.Vector2(r, z)), seg).rotateX(Math.PI / 2), q = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < q.count; i++) u.setXY(i, u.getX(i) * TAU * .108, q.getZ(i)); return g; };
  const rrect = (w, h, r) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; r = Math.min(r, a, b); s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5); return s; };
  const slab = (shape, d, bv, cs = 6) => { const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-4, d - 2 * bv), bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: 2, curveSegments: cs }); g.translate(0, 0, -(d - 2 * bv) / 2); return g; };
  const rbox = (w, h, d, r, bv = .002, cs = 3) => slab(rrect(w, h, r), d, bv, cs), at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); if (rx) g.rotateX(rx); return g.translate(x, y, z); };
  const flat = (g, y) => g.rotateX(-Math.PI / 2).translate(0, y, 0);
  const cylZ = (r, len, seg, z = 0) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2).translate(0, 0, z);
  const cylY = (r0, r1, y0, y1, seg) => new THREE.CylinderGeometry(r1, r0, y1 - y0, seg).translate(0, (y0 + y1) / 2, 0);
  /* כנף: קשת סביב הציר, חתך מעוגל כלפי מטה */
  const fender = (a0, a1, r0, r1, w0, w1, S, C) => {
    const p = [], u = [], ix = [], n = (C + 1) * 2; for (let i = 0; i <= S; i++) { const t = i / S, a = lerp(a0, a1, t), r = lerp(r0, r1, t * t), w = lerp(w0, w1, t) * (1 - .35 * Math.pow(Math.abs(t * 2 - 1), 14)); for (const s of [1, 0]) for (let j = 0; j <= C; j++) { const k = s ? j / C : 1 - j / C, z = (k - .5) * w, d = Math.pow(Math.abs(k - .5) * 2, 3.2) * .017, q = r - d - (s ? 0 : .003); p.push(Math.cos(a) * q, Math.sin(a) * q, z); u.push(t, k); } }
    for (let i = 0; i < S; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; ix.push(a, a + n, b, b, a + n, b + n); } return geo(p, u, ix);
  };
  const COLS = ['body', 'dark', 'stem', 'acc', 'grip', 'mat', 'tyre', 'steel', 'glass', 'amber', 'yel', 'red', 'plate', 'cal'];
  /* סוגי משטח (k): 0 רגיל, 1 גומי עם נקודות, 2 גריפ, 3 צמיג, 4 דיסק (אטלס), 5 צג, 6 פנס, 7 פנס אחורי, 8 מחזיר אור */
  function build(lo) {
    const L = [], q = (a, b) => lo ? b : a, put = (g, c, o = {}) => { if (o.M) g.applyMatrix4(o.M); L.push({ g, c: COLS.indexOf(c), r: o.r ?? .55, m: o.m || 0, k: o.k || 0, b: o.b || 0, w: o.w }); }, S = (g, c, o = {}) => put(g, c, { b: 1, M: MS, ...o });
    /* ---- משטח הדריכה: סוללה, מסגרת, גומי עם נקודות ולוחית סגלגלה בכניסת הצוואר */
    const top = (e, x0 = .098) => { const s = new THREE.Shape(), w = .0775 - e, wr = .058 - e; s.moveTo(x0 + e, -wr); s.bezierCurveTo(.135, -wr, .135, -w, .175, -w); s.lineTo(.64, -w); s.absellipse(.64, 0, .081 - e, w, -Math.PI / 2, Math.PI / 2); s.lineTo(.175, w); s.bezierCurveTo(.135, w, .135, wr, x0 + e, wr); s.lineTo(x0 + e, -wr); return s; };
    put(flat(slab(top(0), .064, .006, q(14, 6)), .123), 'body', { r: .58, m: .25 });
    { const g = flat(slab(top(.007, .118), .0042, .0012, q(14, 6)), .1565), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), p.getZ(i)); put(g, 'mat', { r: .86, k: 1 }); }
    { const s = new THREE.Shape(); s.absellipse(0, 0, .062, .046, 0, TAU); put(flat(slab(s, .006, .002, q(18, 7)), 0).translate(.647, .158, 0), 'plate', { r: .5, m: .3 }); }
    /* פס בהיר דק בצד, ופקק השקע (סגלגל, בצבע ההדגשה) */
    for (const z of [-1, 1]) put(at(rbox(.31, .013, .0012, .003, .0003, 1), .37, .121, z * .0778), 'plate', { r: .4 });
    put(at(rbox(.031, .017, .003, .0085, .001, 4), .606, .118, -.0782), 'acc', { r: .45 });
    /* ---- הצוואר: צינור עבה מהמשטח אל הראש */
    put(sweep([[.622, .143, 0], [.655, .19, 0], [.715, .264, 0], [.77, .327, 0], [.806, .362, 0]], t => { const f = 1 - ss(0, .16, t); return [.0285 + f * .013 + .002 * t, .034 + f * .008 - .004 * t]; }, { s: q(18, 6), r: q(18, 8), n: 2.7 }), 'body', { r: .55, m: .3 });
    put(cylY(.031, .0325, -.118, -.003, q(24, 9)), 'body', { M: MS, r: .55, m: .3 });
    /* ---- זרועות אחוריות, מחזירי אור כתומים, כנף אחורית עם פנס ותומך */
    for (const z of [-1, 1]) {
      const s = new THREE.Shape(); s.moveTo(.15, .0955); s.lineTo(.02, .091); s.absarc(0, WR, .0178, -1.3, 1.65, true); s.lineTo(.09, .1285); s.lineTo(.15, .148); s.lineTo(.15, .0955); put(slab(s, .011, .002, q(6, 3)).translate(0, 0, z * .0465), 'body', { r: .55, m: .3 });
      put(at(rbox(.082, .0135, .004, .0065, .001, 4), .014, .1035, z * .0535, 0, 0, .04), 'amber', { r: .22, k: 8 });
      if (!lo) put(sweep([[-.004, .121, z * .0445], [-.05, .168, z * .042], [-.098, .197, z * .031]], [.0042, .0036], { s: 8, r: 6 }), 'dark', { r: .5 });
    }
    put(at(rbox(.03, .034, .09, .006), .137, .121, 0), 'body', { r: .55, m: .3 });
    put(fender(.33, 2.66, .134, .147, .07, .056, q(26, 9), q(8, 4)), 'body', { M: MR, r: .6, m: .1 });
    put(flat(slab(rrect(.052, .078, .016), .005, .0015, 3), 0).translate(.146, .1595, 0), 'body', { r: .6, m: .1 });
    put(at(rbox(.010, .024, .042, .004, .0015), -.1325, .1765, 0, 0, 0, .52), 'red', { r: .18, k: 7 });
    if (!lo) {
      /* רגלית מקופלת לאורך השלדה, בצד שמאל */
      put(at(rbox(.036, .02, .016, .005), .208, .088, -.066), 'dark', { r: .45, m: .5 }); put(sweep([[.206, .084, -.074], [.15, .083, -.0775], [.075, .086, -.0765], [.045, .084, -.077]], t => [.0058, t > .9 ? .009 : .0055], { s: 12, r: 8 }), 'dark', { r: .42, m: .5 });
      /* קליפר וכבל הבלם האחורי */
      put(at(rbox(.036, .03, .018, .005), -.022, .152, -.033, 0, 0, .3), 'dark', { r: .4, m: .6 }); put(at(rbox(.016, .02, .021, .004), -.03, .158, -.034, 0, 0, .3), 'steel', { r: .35, m: .8 });
      put(sweep([[.125, .134, -.036], [.088, .147, -.0365], [.05, .176, -.037], [.012, .176, -.0375], [-.012, .160, -.0365]], [.0026, .0026], { s: 16, r: 6 }), 'acc', { r: .5 });
      for (const z of [-1, 1]) { put(at(cylZ(.0088, .008, 6), 0, WR, z * .055), 'steel', { r: .35, m: .85 }); for (const x of [.17, .56]) put(at(cylZ(.0032, .002, 8), x, .104, z * .0778), 'steel', { r: .4, m: .8 }); }
    }
    /* ---- גלגל אחורי: צמיג, חישוק, חישורים ודיסק מחורר בצד שמאל */
    const tyre = M => { put(lathe([[.083, .019], [.0885, .0228], [.096, .0238], [.1025, .0205], [.1065, .0125], [.108, 0], [.1065, -.0125], [.1025, -.0205], [.096, -.0238], [.0885, -.0228], [.083, -.019]], q(64, 20)), 'tyre', { r: .88, k: 3, b: M === MF ? 2 : 3, M }); };
    tyre(MR); tyre(MF);
    put(lathe([[.0845, .0185], [.0845, .0225], [.079, .0225], [.074, .015], [.071, 0], [.074, -.015], [.079, -.0225], [.0845, -.0225], [.0845, -.0185]], q(48, 18)), 'dark', { r: .45, m: .4, b: 3, M: MR });
    put(lathe([[0, .0225], [.017, .0225], [.021, .017], [.021, -.017], [.017, -.0225], [0, -.0225]], q(20, 8)), 'dark', { r: .4, m: .5, b: 3, M: MR });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; put(sweep([[Math.cos(a) * .018, Math.sin(a) * .018, 0], [Math.cos(a + .16) * .046, Math.sin(a + .16) * .046, 0], [Math.cos(a + .2) * .075, Math.sin(a + .2) * .075, 0]], t => [.0085 - .002 * t, .013], { s: q(4, 1), r: q(8, 4), n: 3, open: 1 }), 'dark', { r: .45, m: .4, b: 3, M: MR }); }
    { const g = new THREE.PlaneGeometry(.122, .122), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * .5, .5 + u.getY(i) * .5); put(g.translate(0, 0, -.0285), 'steel', { r: .3, m: .9, k: 4, b: 3, M: MR }); }
    /* ---- גלגל קדמי: מנוע בתוך הנאבה, דסקה חלקה וטבעת בצבע ההדגשה */
    for (const z of [-1, 1]) {
      put(lathe([[0, z * .0265], [.030, z * .0265], [.033, z * .0252], [.062, z * .0247], [.0735, z * .0225], [.0765, z * .0198]], q(48, 18)), 'body', { r: .5, m: .35, b: 2, M: MF });
      put(lathe([[.0765, z * .0198], [.0775, z * .0232], [.0835, z * .0234], [.085, z * .021]], q(48, 18)), 'acc', { r: .4, m: .1, b: 2, M: MF });
      if (!lo) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .2; put(cylZ(.0036, .0026, 8, z * .0252).translate(Math.cos(a) * .056, Math.sin(a) * .056, 0), 'steel', { r: .4, m: .8, b: 2, M: MF }); /* צלעות מוטבעות */put(at(rbox(.03, .0032, .0016, .0015, .0004, 1), Math.cos(a + .52) * .052, Math.sin(a + .52) * .052, z * .0248, 0, 0, a + .52 + .5), 'dark', { r: .55, b: 2, M: MF }); }
    }
    /* ---- מזלג: כתר ושתי רגליים שטוחות, פסים צהובים, כנף קדמית */
    for (const z of [-1, 1]) {
      S(sweep([[.0, -.098, z * .010], [.0, -.135, z * .027], [-.002, -.175, z * .0385], [-.006, -.235, z * .0405], [AX, AY, z * .0405]], t => [lerp(.0285, .0225, ss(0, .6, t)), lerp(.0215, .0075, ss(0, .45, t))], { s: q(16, 6), r: q(14, 6), n: 2.8 }), 'body', { r: .55, m: .3 });
      S(at(cylZ(.0265, .013, q(24, 10)), AX, AY, z * .0405), 'body', { r: .55, m: .3 }); S(at(rbox(.0125, .068, .003, .006, .001, 4), AX + .002, AY + .024, z * .0482, 0, 0, .05), 'yel', { r: .25, k: 8 });
    }
    put(fender(.62, 2.86, .1235, .136, .064, .072, q(26, 9), q(8, 4)), 'body', { b: 1, M: MF, r: .6, m: .1 });
    /* ---- מנגנון הקיפול: צווארון, מנוף ובורג */
    S(cylY(.0335, .0335, -.001, .007, q(24, 9)), 'steel', { r: .35, m: .8 }); S(sweep([[-.002, .006, 0], [-.002, .045, 0], [0, .088, 0]], t => [.0355 - .008 * ss(.55, 1, t), .031 - .006 * ss(.55, 1, t)], { s: q(8, 3), r: q(20, 8), n: 3.2 }), 'dark', { r: .42, m: .55 });
    S(sweep([[-.03, .018, 0], [-.047, .04, 0], [-.05, .085, 0], [-.043, .112, 0], [-.062, .13, 0]], t => [.0062 - .002 * t, .0135 - .002 * t], { s: q(14, 4), r: q(10, 5), n: 2.8 }), 'dark', { r: .38, m: .6 });
    if (!lo) for (const z of [-1, 1]) { S(cylZ(.0062, .003, 10, z * .0318).translate(.012, .026, 0), 'steel', { r: .35, m: .85 }); S(cylZ(.0046, .003, 10, z * .0312).translate(-.014, .062, 0), 'steel', { r: .35, m: .85 }); }
    /* ---- עמוד ההיגוי, ראש T עם צג ופנס, כידון */
    S(cylY(.0215, .0208, .075, .768, q(24, 9)), 'stem', { r: .4, m: .35 }); if (!lo) { S(cylY(.0228, .0228, .088, .097, 24), 'dark', { r: .5, m: .4 }); S(at(rbox(.012, .012, .0012, .002, .0003, 2), .0208, .69, 0, 0, Math.PI / 2, 0), 'cal', { r: .5 }); }
    S(at(rbox(.142, .036, .054, .015, .004, q(6, 2)), .014, BAR + .007, 0), 'dark', { r: .32, m: .1 });
    { const g = slab(rrect(.118, .043, .012), .0016, .0005, q(6, 2)), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, .5 + (.5 - p.getY(i) / .043) * .25, 1 - (.5 - p.getX(i) / .118) * .5); /* לוח שוכב: אורך לאורך הכידון, הכתב כלפי הרוכב */S(flat(g, 0).translate(.012, BAR + .0258, 0), 'glass', { r: .08, k: 5 }); }
    S(new THREE.SphereGeometry(.0175, q(18, 8), q(10, 5), 0, TAU, 0, 1.15).rotateZ(-Math.PI / 2).scale(.62, 1, 1.25).translate(.0795, BAR + .006, 0), 'glass', { r: .12, k: 6 });
    S(cylZ(.0156, .21, q(20, 8)).translate(0, BAR, 0), 'stem', { r: .4, m: .35 });
    for (const z of [-1, 1]) {
      const g = lathe([[.0158, z * .095], [.0172, z * .098], [.0157, z * .108], [.0155, z * .195], [.0174, z * .207], [.0162, z * .2145], [0, z * .215]], q(24, 9)), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) / 6); S(g.translate(0, BAR, 0), 'grip', { r: .84, k: 2 });
    }
    /* ימין: טבעת גז עם מנוף אגודל. שמאל: בלם, פעמון */
    S(cylZ(.0205, .02, q(20, 8)).translate(0, BAR, .083), 'dark', { r: .45 }); S(sweep([[-.012, BAR - .014, .083], [-.024, BAR - .027, .088], [-.028, BAR - .038, .102]], t => [.0046 - .002 * ss(.8, 1, t), (.0075 + .003 * t) * (1 - .45 * ss(.75, 1, t))], { s: q(8, 3), r: q(10, 5), n: 2.6 }), 'acc', { r: .5 });
    S(cylZ(.0196, .02, q(20, 8)).translate(0, BAR, -.079), 'dark', { r: .45 }); S(at(rbox(.026, .02, .026, .006), .022, BAR - .002, -.080), 'dark', { r: .4, m: .5 });
    S(sweep([[.026, BAR - .002, -.082], [.047, BAR - .004, -.104], [.052, BAR - .006, -.15], [.049, BAR - .008, -.192], [.044, BAR - .008, -.203]], t => [.0042, .0076 - .002 * t], { s: q(14, 4), r: q(10, 5), n: 2.6, up: [0, 1, 0] }), 'dark', { r: .3, m: .75 });
    if (!lo) {
      S(lathe([[0, .0165], [.008, .0155], [.0132, .0105], [.0148, .003], [.0148, 0], [0, 0]], 20).rotateX(-Math.PI / 2).translate(-.002, BAR + .017, -.057), 'steel', { r: .22, m: .9 }); S(sweep([[.012, BAR + .022, -.057], [.026, BAR + .024, -.062]], [.002, .004], { s: 3, r: 6 }), 'dark', { r: .4 });
      /* כבל הבלם: מהידית אל תוך העמוד */S(sweep([[.034, BAR - .003, -.078], [.062, BAR - .022, -.066], [.068, BAR - .066, -.043], [.047, BAR - .118, -.018], [.0195, BAR - .148, -.006]], [.0028, .0028], { s: 22, r: 7 }), 'acc', { r: .5 }); S(at(rbox(.008, .012, .01, .003), .0205, BAR - .148, -.005), 'dark', { r: .6 });
      /* הכבל השני עוקף את מפרק הקיפול: למעלה זז עם הכידון, למטה מחובר לשלדה */put(sweep([[.7365, .515, -.0215], [.739, .462, -.036], [.7485, .39, -.0445], [.7535, .325, -.043], [.744, .272, -.0305]], [.0029, .0029], { s: 22, r: 7 }), 'acc', { r: .5, w: y => ss(.3, .47, y) });
    } else { S(sweep([[.034, BAR - .003, -.078], [.066, BAR - .05, -.05], [.0195, BAR - .148, -.006]], [.003, .003], { s: 5, r: 3 }), 'acc', { r: .5 }); put(sweep([[.7365, .515, -.0215], [.7485, .39, -.0445], [.744, .272, -.0305]], [.003, .003], { s: 4, r: 3 }), 'acc', { r: .5, w: y => ss(.3, .47, y) }); }
    /* איחוד */
    let nv = 0, ni = 0; for (const e of L) { nv += e.g.attributes.position.count; ni += e.g.index ? e.g.index.count : e.g.attributes.position.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), K = new Float32Array(nv * 3), C = new Uint8Array(nv), SI = new Uint8Array(nv * 4), SW = new Float32Array(nv * 4), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let o = 0, k = 0;
    for (const e of L) { const g = e.g, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = p.count; for (let i = 0; i < c; i++) { const j = o + i; P[j * 3] = p.getX(i); P[j * 3 + 1] = p.getY(i); P[j * 3 + 2] = p.getZ(i); N[j * 3] = n.getX(i); N[j * 3 + 1] = n.getY(i); N[j * 3 + 2] = n.getZ(i); U[j * 2] = u.getX(i); U[j * 2 + 1] = u.getY(i); K[j * 3] = e.r; K[j * 3 + 1] = e.m; K[j * 3 + 2] = e.k; C[j] = e.c; if (e.w) { const w = e.w(p.getY(i)); SI[j * 4] = 1; SW[j * 4] = w; SI[j * 4 + 1] = 0; SW[j * 4 + 1] = 1 - w; } else { SI[j * 4] = e.b; SW[j * 4] = 1; } } if (g.index) for (let i = 0; i < g.index.count; i++) I[k++] = o + g.index.getX(i); else for (let i = 0; i < c; i++) I[k++] = o + i; o += c; g.dispose(); }
    return { P: new THREE.BufferAttribute(P, 3), N: new THREE.BufferAttribute(N, 3), U: new THREE.BufferAttribute(U, 2), K: new THREE.BufferAttribute(K, 3), C, SI: new THREE.BufferAttribute(SI, 4), SW: new THREE.BufferAttribute(SW, 4), I: new THREE.BufferAttribute(I, 1), tri: ni / 3 };
  }
  /* צבעים: Pro 2 שחור-אדום, ואותו מבנה באפור-כחול ובלבן-כתום (Mi 3) */
  const BASE = { dark: '#17181a', stem: '#131416', mat: '#1e1f21', tyre: '#131314', steel: '#a3a6aa', glass: '#08090a', amber: '#d2701a', yel: '#d9a21e', red: '#8e0d10', cal: '#c65a1c' };
  const PAL = { pro2: { body: '#303236', plate: '#3c3f43', acc: '#b5161b', grip: '#3a3c3f' }, mi3g: { body: '#6d7176', plate: '#7e8287', acc: '#1d3cae', grip: '#4a4d51' }, mi3w: { body: '#b0afa9', plate: '#a3a19a', acc: '#cf4f1a', grip: '#9c9a93', mat: '#59574f' } };
  const GEO = {}, RAW = []; const geoOf = (v, lo) => { const id = v + lo; if (GEO[id]) return GEO[id]; const r = RAW[lo] || (RAW[lo] = build(lo)), pal = { ...BASE, ...PAL[v] }, cs = COLS.map(n => new THREE.Color(pal[n])), C = new Float32Array(r.C.length * 3); for (let i = 0; i < r.C.length; i++) { const c = cs[r.C[i]]; C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b; } const g = GEO[id] = new THREE.BufferGeometry(); g.setAttribute('position', r.P); g.setAttribute('normal', r.N); g.setAttribute('uv', r.U); g.setAttribute('aK', r.K); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('skinIndex', r.SI); g.setAttribute('skinWeight', r.SW); g.setIndex(r.I); g.boundingSphere = new THREE.Sphere(V(.43, .55, 0), .95); g.boundingBox = new THREE.Box3(V(-.3, -.1, -.4), V(1.1, 1.3, .4)); g.userData.keep = 1; return g; };
  ESC.tri = () => RAW.map(r => r && r.tri);

  /* ---------- חומר אחד לכל הקורקינט ---------- */
  function atlas() {
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.clearRect(0, 0, 512, 512);
    /* דיסק 120 מ"מ מחורר (רבע שמאלי-עליון) */
    const D = 128, disc = (cx, cy, r) => { x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); }; x.fillStyle = '#c9ccd0'; disc(D, D, 125); x.strokeStyle = 'rgba(70,72,76,.35)'; x.lineWidth = 1; for (let r = 84; r < 124; r += 3) { x.beginPath(); x.arc(D, D, r, 0, TAU); x.stroke(); } x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 18; i++) for (const [r, o, q] of [[114, 0, 5], [102, .12, 5], [91, .24, 4.5]]) { const a = i / 18 * TAU + o; disc(D + Math.cos(a) * r, D + Math.sin(a) * r, q); } disc(D, D, 80); x.globalCompositeOperation = 'source-over'; x.strokeStyle = '#8f9296'; x.lineWidth = 15; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; x.beginPath(); x.moveTo(D + Math.cos(a) * 30, D + Math.sin(a) * 30); x.lineTo(D + Math.cos(a + .25) * 88, D + Math.sin(a + .25) * 88); x.stroke(); } x.fillStyle = '#8f9296'; disc(D, D, 40);
    /* צג: 128×256 ב-(256,0): מהירות, מצב נסיעה, סוללה, לחצן */
    x.fillStyle = '#030405'; x.fillRect(256, 0, 128, 256); x.textAlign = 'center'; x.fillStyle = '#efeaff'; x.font = '700 64px Rubik,Arial'; x.fillText('18', 320, 122); x.font = '500 17px Rubik,Arial'; x.fillText('km/h', 320, 146); x.fillStyle = '#ff4b3a'; x.font = '800 26px Rubik,Arial'; x.fillText('S', 320, 54); for (let i = 0; i < 5; i++) { x.fillStyle = i < 4 ? '#efeaff' : '#24262c'; x.fillRect(290 + i * 13, 166, 9, 13); } x.strokeStyle = '#8d8f98'; x.lineWidth = 3; x.beginPath(); x.arc(320, 218, 13, -1.05, 4.2); x.stroke(); x.beginPath(); x.moveTo(320, 199); x.lineTo(320, 214); x.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.keep = true; return t;
  }
  let MAT = null; const mat = () => {
    if (MAT) return MAT; const m = MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide }), U = A.ENVU, T = { value: atlas() }; m.userData.keep = true;
    m.onBeforeCompile = sh => {
      sh.uniforms.uAt = T; sh.uniforms.uNight = U.uNight; sh.uniforms.uWet = U.uWet;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aK;varying vec3 vK;varying vec2 vE;varying vec3 vP0;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=aK;vE=uv;vP0=position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uAt;uniform float uNight,uWet;varying vec3 vK;varying vec2 vE;varying vec3 vP0;float eR,eM,eB;vec3 eE;float eh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5453);}float en(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(eh(i),eh(i+vec2(1.,0.)),f.x),mix(eh(i+vec2(0.,1.)),eh(i+1.),f.x),f.y);}float dots(vec2 p,float s,out float fd){vec2 g=p/s;g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g)-.5;fd=1.-smoothstep(.22,.75,length(fwidth(p))/s);return smoothstep(.36,.2,length(f));}')
        .replace('#include <color_fragment>', `{vec3 c=vColor;float k=floor(vK.z+.5),fd;eR=vK.x;eM=vK.y;eB=0.;eE=vec3(0.);
 if(k==1.){float h=dots(vE,.0095,fd);eB=h*.0010*fd;c*=mix(1.,.74+.5*h,fd);}
 else if(k==2.){float h=dots(vec2(vE.x*1.05,vE.y),.0062,fd);eB=h*.0007*fd;c*=mix(1.,.78+.42*h,fd);}
 else if(k==3.){float s=abs(vE.y),q=fract((vE.x+s*.8)/.0226),f1=1.-smoothstep(.1,.5,length(fwidth(vE))/.0226);float gr=max(smoothstep(.07,.03,abs(q-.5))*step(s,.0185)*step(.004,s),smoothstep(.0016,.0007,s));eB=-gr*.0016*f1;c*=1.-.55*gr*f1;c=mix(c,vec3(.10,.092,.08),.38*smoothstep(.021,.012,s)*(.6+.4*en(vE*90.)));}
 else if(k==4.){vec4 t=texture2D(uAt,vE);if(t.a<.5)discard;c*=t.rgb;}
 else if(k==5.){vec3 t=texture2D(uAt,vE).rgb;eE=t*t*(.75-.35*uNight);}
 else if(k==6.){c=vec3(.62);eE=vec3(1.,.97,.9)*(.12+3.2*uNight);}
 else if(k==7.){eE=vec3(1.,.03,.02)*(.10+1.5*uNight);}
 else if(k==8.){vec2 q=vP0.xy*700.;c*=.72+.5*eh(floor(vec2(q.x+q.y,q.x-q.y)));eE=c*(.10+.22*uNight);}
 else{/* צבע אבקתי: גרעין דק */float n=en(vP0.xy*900.+vP0.z*500.);eR*=.93+.14*n;c*=.96+.08*n;}
 if(k<4.&&k!=2.){/* אבק מהכביש בחלק התחתון */float d=smoothstep(.24,.05,vP0.y)*(.35+.65*en(vP0.xy*38.+vP0.z*51.))*(k==3.?0.:k==1.?.14:.24);c=mix(c,vec3(.20,.18,.15),d*(1.-uWet));eR=mix(eR,.9,d);eM*=1.-d;}
 if(k<5.){c*=1.-.22*uWet;eR=mix(eR,eR*.42,uWet*.75);}
 diffuseColor.rgb=c;}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=eR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=eM;')
        .replace('#include <normal_fragment_maps>', '{vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition);float hx=dFdx(eB),hy=dFdy(eB);vec3 r1=cross(b,normal),r2=cross(normal,a);float dt=dot(a,r1);normal=normalize(abs(dt)*normal-sign(dt)*(hx*r1+hy*r2));}')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=eE;');
    };
    m.customProgramCacheKey = () => 'escoot1'; return m;
  };

  /* ---------- שלד הקורקינט ---------- */
  function rig(v) {
    const g = new THREE.Group(), tilt = new THREE.Group(), inner = new THREE.Group(), st = new THREE.Group(), fw = new THREE.Group(), rw = new THREE.Group(); g.rotation.order = 'YZX'; tilt.position.set(-WB / 2, WR, 0); inner.position.set(0, -WR, 0); g.add(tilt); tilt.add(inner); st.rotation.order = 'ZYX'; st.position.set(SX, SY, 0); st.rotation.z = TH; inner.add(st); fw.position.set(AX, AY, 0); st.add(fw); rw.position.set(0, WR, 0); inner.add(rw);
    /* הגאומטריה נבנתה בקואורדינטות השלדה: בתנוחת המנוחה הגלגל הקדמי מוטה עם הכידון */
    const sm = new THREE.SkinnedMesh(geoOf(v, 0), mat()); sm.castShadow = sm.receiveShadow = true; sm.boundingSphere = sm.geometry.boundingSphere.clone(); sm.boundingBox = sm.geometry.boundingBox.clone(); inner.add(sm); g.updateMatrixWorld(true); sm.bind(new THREE.Skeleton([inner, st, fw, rw]), sm.matrixWorld.clone());
    return { g, tilt, inner, st, fw, rw, sm, v, lod(l) { const q = geoOf(v, l); if (sm.geometry !== q) sm.geometry = q; }, set(del, sF, sR) { st.rotation.y = del; fw.rotation.z = -sF; rw.rotation.z = -sR; } };
  }
  ESC.rig = rig; ESC.PAL = PAL;

  /* ---------- תנוחת הגוף: כל העצמות נקבעות לפי נקודות המגע (סוליות על המשטח, כפות על הגריפים) ---------- */
  const Q = () => new THREE.Quaternion(), v0 = V(), v1 = V(), v2 = V(), v3 = V(), v4 = V(), v5 = V(), bx = V(), by = V(), bz = V(), m1 = M4(), m2 = M4(), E = new THREE.Euler(), RZ = V(0, 0, 1), RY = V(0, 1, 0), UPV = V(0, 1, 0);
  const qB = { pelvis: Q(), spine: Q(), chest: Q(), neck: Q(), head: Q() }, pB = { pelvis: V(), spine: V(), chest: V(), neck: V(), head: V() }, CH = [['spine', 'pelvis'], ['chest', 'spine'], ['neck', 'chest'], ['head', 'neck']], q0 = Q(), q1 = Q(), q2 = Q(), q3 = Q();
  const basis = (M, d, f) => { by.copy(d).normalize().negate(); bz.copy(f).addScaledVector(by, -f.dot(by)).normalize(); bx.crossVectors(by, bz); return M.makeBasis(bx, by, bz); };
  const orient = (q, d0, f0, d1, f1) => { basis(m1, d0, f0); basis(m2, d1, f1); return q.setFromRotationMatrix(m2.multiply(m1.transpose())); };
  /* שתי עצמות: a = שורש, t = יעד, מחזיר את המפרק ב-J ואת הקצה בפועל ב-T1 */
  const J1 = V(), T1 = V(), PP = V(); const two = (a, t, l1, l2, pole) => { v0.subVectors(t, a); let d = v0.length(); v0.divideScalar(d || 1); d = Math.min(d, (l1 + l2) * .9985); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); PP.copy(pole).addScaledVector(v0, -pole.dot(v0)).normalize(); J1.copy(a).addScaledVector(v0, x).addScaledVector(PP, h); T1.copy(a).addScaledVector(v0, d); };
  /* T: hip [x,y,z] · pel/sp/ch/nk/hd = [כיפוף קדימה, סיבוב, הטיה] מוחלטים · f.L/R = [x,y,z,סיבוב,הרמת עקב] · h.L/R = {p:[x,y,z], a:[ציר הגריפ], d:[כיוון האצבעות]} */
  function solve(p, T) {
    const bn = p.bn, m = p.m, s = p.g.scale.y, loc = (o, a) => o.set(-a[2] / s, a[1] / s, a[0] / s), dir = (o, a) => o.set(-a[2], a[1], a[0]), hy = m.rest.ftL[1], bl = Math.max(.06, m.rest.toL[2] - m.rest.ftL[2] - .015);
    p.body.rotation.set(0, 0, 0); const eu = (q, a) => q.setFromEuler(E.set(a[0], a[1], a[2], 'YXZ')); eu(qB.pelvis, T.pel); eu(qB.spine, T.sp); eu(qB.chest, T.ch); eu(qB.neck, T.nk); eu(qB.head, T.hd);
    const hip = loc(pB.pelvis, T.hip), A2 = {}, lg = {};
    /* קרסוליים, ומגבלת גובה: אף רגל לא נמתחת מעבר לאורך שלה */
    for (const c of ['L', 'R']) { const f = T.f[c], yw = f[3], P = loc(v1, f), q = lg[c] = q0.clone().setFromEuler(E.set(f[4] || 0, yw, 0, 'YXZ')); A2[c] = V(P.x + Math.sin(yw) * bl, P.y, P.z + Math.cos(yw) * bl).add(v2.set(0, hy, -bl).applyQuaternion(q)); }
    const l1 = bn.snL.position.length(), l2 = bn.ftL.position.length(), mx = (l1 + l2) * (T.str || .985); let lim = 9; for (const c of ['L', 'R']) { if (T.air && T.air === c) continue; v3.copy(bn['th' + c].position).applyQuaternion(qB.pelvis); const dx = A2[c].x - hip.x - v3.x, dz = A2[c].z - hip.z - v3.z, h = Math.sqrt(Math.max(.01, mx * mx - dx * dx - dz * dz)); lim = Math.min(lim, A2[c].y + h - v3.y); } T.over = hip.y - lim; if (hip.y > lim) hip.y = lim;
    p.body.position.copy(hip).sub(bn.pelvis.position); bn.pelvis.quaternion.copy(qB.pelvis); for (const [c, a] of CH) { bn[c].quaternion.copy(qB[a]).conjugate().multiply(qB[c]); pB[c].copy(bn[c].position).applyQuaternion(qB[a]).add(pB[a]); }
    for (const c of ['L', 'R']) {
      const z = c === 'R' ? -1 : 1, th = bn['th' + c], sn = bn['sn' + c], ft = bn['ft' + c], a = v3.copy(th.position).applyQuaternion(qB.pelvis).add(hip), yw = T.f[c][3]; v4.set(Math.sin(yw * .7) + z * (T.ko || .12), .1, Math.cos(yw * .7)); two(a, A2[c], l1, l2, v4); const J = v5.copy(J1), pole = PP;
      orient(q1, sn.position, RZ, v1.subVectors(J, a), pole); th.quaternion.copy(qB.pelvis).conjugate().multiply(q1); orient(q2, ft.position, RZ, v1.subVectors(T1, J), pole); sn.quaternion.copy(q1).conjugate().multiply(q2); ft.quaternion.copy(q2).conjugate().multiply(lg[c]);
    }
    const HD = m.hand; for (const c of ['L', 'R']) {
      const H = T.h && T.h[c]; if (!H) continue; const z = c === 'R' ? -1 : 1, ua = bn['ua' + c], fa = bn['fa' + c], hd = bn['hd' + c], a = v3; if (!ua.userData.z0) ua.userData.z0 = ua.position.clone(); /* שכמות קדימה */ua.position.copy(ua.userData.z0); ua.position.z += .012; a.copy(ua.position).applyQuaternion(qB.chest).add(pB.chest); const w = loc(v4, H.p).clone(), h = HD && HD[c]; let hq = null;
      if (h && h.c && H.a) { orient(q3, v1.set(...h.d), v2.set(...h.a), dir(v5, H.d), dir(J1, H.a)); hq = q3; w.sub(v1.set(...h.c).applyQuaternion(q3)); }
      const e = H.e ?? .5; two(a, w, fa.position.length(), hd.position.length(), v5.set(z * (.45 + .7 * e), -.75 + .4 * e, -.55)); const f1 = PP.negate(); orient(q1, fa.position, RZ, v1.subVectors(J1, a), f1); orient(q2, hd.position, RZ, v2.subVectors(T1, J1), f1);
      if (hq) { /* האמה מתפתלת בעקבות כף היד */v2.normalize(); v0.set(0, 0, 1).applyQuaternion(q2); v0.addScaledVector(v2, -v0.dot(v2)).normalize(); v1.set(0, 0, 1).applyQuaternion(hq); v1.addScaledVector(v2, -v1.dot(v2)).normalize(); let an = Math.acos(clamp(v0.dot(v1), -1, 1)); if (v5.crossVectors(v0, v1).dot(v2) < 0) an = -an; q2.premultiply(q0.setFromAxisAngle(v2, an * .55)); } else hq = q2;
      ua.quaternion.copy(qB.chest).conjugate().multiply(q1); fa.quaternion.copy(q1).conjugate().multiply(q2); hd.quaternion.copy(q2).conjugate().multiply(hq);
    }
  }
  /* נקודת גריפ בקואורדינטות השלדה, לפי זווית הכידון. z = ±1 */
  const ct = Math.cos(TH), st_ = Math.sin(TH); const barP = (u, vv, w, del) => { const c = Math.cos(del), s = Math.sin(del), x = u * c + w * s, z = -u * s + w * c; return [SX + x * ct - vv * st_, SY + x * st_ + vv * ct, z]; }, barD = (u, vv, w, del) => { const c = Math.cos(del), s = Math.sin(del), x = u * c + w * s, z = -u * s + w * c; return [x * ct - vv * st_, x * st_ + vv * ct, z]; };

  /* מצב גוף של רוכב: מחושב מהנסיעה (תאוצה, בלימה, הטיה, היגוי, מהמורות, דחיפת רגל, עצירה) */
  const body0 = (R1, i) => ({ sd: R1() < .3 ? -1 : 1, up: .5 + R1() * .5, sl: R1() * .5, ph: R1() * 9, lk: 0, lkT: 0, i });
  function poseRider(p, b, S, i, n) {
    const m = p.m, s = p.g.scale.y, leg = m.leg * s, k = b.sd, F = k > 0 ? 'L' : 'R', B = k > 0 ? 'R' : 'L', t = S.t + b.ph, tau = S.pth + S.wh, ac = clamp(S.a, -3, 2), W = ss(.05, .3, S.wh), idle = 1 - ss(.2, 1.2, S.v), cr = S.cr;
    /* ---- רגליים: קדמית לאורך המשטח, אחורית מאחוריה באלכסון */
    const tight = n > 1; let fx = i ? .165 : tight ? .415 : .37, rx = i ? .075 : tight ? .305 : .172; const ff = [fx, DECK, -.022 * k, .10 * k, 0], rf = [rx, DECK, .012 * k, -(tight ? .38 : .58) * k, 0]; let down = 0, kick = 0;
    if (S.ft > 0 && i === (n > 1 ? 1 : 0)) { /* הרגל האחורית יורדת לקרקע: עמידה או דחיפה */
      const w = S.ft, G = S.fp, zg = (.205 + .02 * i) * k, gy = Math.sin(S.phi) * zg - Math.sin(S.pth) * 0; down = w; kick = S.kk; const X = lerp(rx, G.x + (i ? -.16 : 0), w), Z = lerp(rf[2], zg, w), Y = lerp(DECK, gy + G.y, w) + Math.sin(w * Math.PI) * .05; rf[0] = X; rf[1] = Y; rf[2] = Z; rf[3] = lerp(rf[3], -.12 * k, w); rf[4] = G.h * w; }
    const mid = (ff[0] + rf[0] * (1 - down)) / (2 - down), sw = Math.sin(t * .9) * .006 + Math.sin(t * 1.7) * .004;
    /* ---- אגן: מעל כפות הרגליים, ביחס לכובד ולא למשטח (עלייה, ירידה, וילי) */
    let dx = (tight ? -.02 : -.062) - .022 * ac - W * (.2 + (i ? -.05 : 0)) + sw * .4 + (tight ? (i ? -.012 : .03) : 0), h = leg * (.965 - .02 * b.sl) + m.rest.ftL[1] * s - .055 * cr - .018 * clamp(S.v - 3, 0, 3) / 3 - W * .05 - .02 * Math.max(0, -ac); h -= kick * .035;
    const co = Math.cos(tau), si = Math.sin(tau), hip = [mid + dx * co + h * si, DECK - dx * si + h * co, sw * .8 + down * .022 * k * (1 - kick) - S.phi * .10]; hip[1] += (m.rest.pelvis[1] - m.rest.thL[1]) * s;
    /* ---- גב: מעט קדימה, יותר בתאוצה ובדחיפה, אחורה בבלימה; הכתפיים פונות עם הכידון */
    const sp = .05 + .028 * ac + .05 * clamp((S.v - 2.5) / 3.5, 0, 1) + kick * .16 + cr * .10 - W * .04 + (b.sl - .25) * .10, yw = -.26 * k * (tight ? .5 : 1), ty = S.del * .45, rl = S.phi * .18, pit = .04 + sp * .5 + tau;
    const lkY = clamp(S.look * .8 + b.lk * (idle * .8 + .12), -.95, .95), T = { hip, pel: [pit - .03, yw + ty * .3, rl * .4], sp: [.015 + sp * .8 + tau, yw * .55 + ty * .6, rl * .8], ch: [.055 + sp * 1.1 + tau, yw * .15 + ty, rl], nk: [.12 + sp * .6 + tau, lkY * .5, -S.phi * .35], hd: [.02 - .02 * W + tau * .7 + idle * b.dn, lkY, -S.phi * .8], f: { [F]: ff, [B]: rf }, h: {}, ko: .10, str: down > .5 ? .992 : .982 };
    if (!i) { /* ידיים על הגריפים, עם הכידון. ידית הבלם בשמאל */for (const c of ['L', 'R']) { const z = c === 'R' ? 1 : -1; T.h[c] = { p: barP(.0035, BAR, z * (GRIP - .008), S.del), a: barD(-.10, 0, z, S.del), d: barD(.86, -.42, .04 * z, S.del), e: .30 + .25 * b.up + cr * .15 }; } }
    else { const D = S.drv; for (const c of ['L', 'R']) { const z = c === 'R' ? 1 : -1; T.h[c] = { p: [D[0] - .015, D[1] + .135, D[2] + z * .165], e: .75 }; } }
    solve(p, T); return hip;
  }
  ESC.solve = solve; ESC.poseRider = poseRider; ESC.body0 = body0;

  /* ---------- קורקינט שלם עם רוכבים ---------- */
  let made = 0; ESC.make = (R1, n, who, v) => {
    const r = rig(v || ['pro2', 'pro2', 'mi3g', 'pro2', 'pro2', 'mi3w', 'pro2'][made++ % 7]), riders = [], bd = []; for (let i = 0; i < n; i++) { const p = who(R1, i ? 'relax' : 'bar', i); p.g.rotation.y = Math.PI / 2; if (!p.hu) { p.g.scale.setScalar(.95); p.g.position.set(i ? .13 : .36, DECK, 0); p.arms.forEach(a => { a.rotation.x = -(i ? .7 : .78); }); } r.inner.add(p.g); riders.push(p); const b = body0(R1, i); b.dn = R1() * .22; bd.push(b); }
    const S = { t: 0, v: 0, a: 0, phi: 0, del: 0, pth: 0, wh: 0, whv: 0, cr: 0, cv: 0, ft: 0, fp: { x: .22, y: 0, h: 0 }, kk: 0, look: 0, sF: 0, sR: 0, drv: [0, 0, 0] };
    const s2 = { g: r.g, tilt: r.tilt, rig: r, riders, bd, S, n };
    s2.pose = dt => { for (let i = 0; i < n; i++) { const p = riders[i]; if (!p.hu) continue; const h = poseRider(p, bd[i], S, i, n); if (!i) S.drv = h; if (dt) { p.clip.ti += dt; p.face(dt); } } };
    s2.apply = () => { r.set(S.del, S.sF, S.sR); r.tilt.rotation.z = S.wh; };
    s2.apply(); s2.pose(0); return s2;
  };

  /* ---------- מסלול: קו חלק בלי עמודים, ספסלים וערוגות; מהירות מותרת לפי העיקול ---------- */
  const DS = .5; function path(L, W) {
    let P = []; const push = (x, z) => P.push([x, z]);
    if (L.length === 2) { /* הלוך ושוב: שני נתיבים, ופניית פרסה בקצוות */const [a, b] = L, d = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / d, tz = (b[1] - a[1]) / d, w = .95; for (const [p, sx] of [[a, 1], [b, -1]]) { for (let q = 0; q < d; q += DS) push(p[0] + tx * sx * q - tz * sx * w, p[1] + tz * sx * q + tx * sx * w); for (let k = 1; k < 6; k++) { const g = k / 6 * Math.PI, c = p === a ? b : a; push(c[0] + tx * sx * Math.sin(g) * w - tz * sx * w * Math.cos(g), c[1] + tz * sx * Math.sin(g) * w + tx * sx * w * Math.cos(g)); } } }
    else for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / DS)); for (let k = 0; k < n; k++) push(lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)); }
    const N = P.length, O = P.map(p => p.slice()), bad = (x, z, h) => { const b = A.inBed(x, z, .75); if (b) return 2; const g = A.stand; return g && g(x, z, h) === null ? 1 : 0; }, H = P.map(([x, z]) => A.ground(x, z)), smooth = n => { for (let it = 0; it < n; it++) P = P.map((p, i) => { const a = P[(i + N - 1) % N], b = P[(i + 1) % N]; return [p[0] * .5 + (a[0] + b[0]) * .25, p[1] * .5 + (a[1] + b[1]) * .25]; }); };
    smooth(L.length === 2 ? 3 : 46); let left = 0;
    for (let r = 0; r < 12; r++) { left = 0; const sh = new Float32Array(N); for (let i = 0; i < N; i++) { const [x, z] = P[i]; if (!bad(x, z, H[i])) continue; left++; const a = P[(i + N - 1) % N], b = P[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l; for (const o of [.4, -.4, .8, -.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, 3, -3, 4, -4, 5.5, -5.5, 7, -7, 9, -9]) if (!bad(x + nx * o, z + nz * o, A.ground(x + nx * o, z + nz * o))) { sh[i] = o * (1.12 + r * .06); break; } }
      if (!left) break; /* מזיזים קטע שלם בהדרגה לפני ואחרי המכשול */const sp = 9, Q2 = P.map((p, i) => { let m = 0; for (let k = -sp; k <= sp; k++) { const v = sh[(i + k + N) % N] * (1 - ss(1, sp + 1, Math.abs(k))); if (Math.abs(v) > Math.abs(m)) m = v; } if (!m) return p; const a = P[(i + N - 1) % N], b = P[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / l * m, p[1] + (b[0] - a[0]) / l * m]; }); P = Q2; smooth(4); }
    /* דגימה מחדש במרווח אחיד */
    const S = [0]; for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % N]; S.push(S[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const len = S[N], n = Math.max(8, Math.round(len / DS)), ds = len / n, X = new Float32Array(n), Z = new Float32Array(n), K = new Float32Array(n), VM = new Float32Array(n); for (let i = 0, j = 0; i < n; i++) { const s = i * ds; while (S[j + 1] < s) j++; const k = (s - S[j]) / (S[j + 1] - S[j] || 1), a = P[j % N], b = P[(j + 1) % N]; X[i] = lerp(a[0], b[0], k); Z[i] = lerp(a[1], b[1], k); }
    for (let i = 0; i < n; i++) { const w = 2, a = (i + n - w) % n, b = (i + w) % n, h0 = Math.atan2(Z[i] - Z[a], X[i] - X[a]), h1 = Math.atan2(Z[b] - Z[i], X[b] - X[i]); K[i] = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)) / (w * ds); VM[i] = Math.min(9, Math.sqrt(1.9 / Math.max(.005, Math.abs(K[i])))); } for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) VM[i] = Math.min(VM[i], Math.sqrt(VM[(i + 1) % n] ** 2 + 2 * 1.3 * ds));
    return { X, Z, K, VM, n, ds, len, left, two: L.length === 2 };
  }
  ESC.path = path; ESC.gy = (x, z) => A.ground(x, z); const PATH = new WeakMap();
  const smp = (T, s, o) => { const u = ((s / T.ds) % T.n + T.n) % T.n, i = Math.floor(u) % T.n, k = u - Math.floor(u), j = (i + 1) % T.n, l = (i + 2) % T.n, dx0 = T.X[j] - T.X[i], dz0 = T.Z[j] - T.Z[i], dx1 = T.X[l] - T.X[j], dz1 = T.Z[l] - T.Z[j]; o.x = T.X[i] + dx0 * k; o.z = T.Z[i] + dz0 * k; let tx = dx0 + (dx1 - dx0) * k, tz = dz0 + (dz1 - dz0) * k; const q = Math.hypot(tx, tz) || 1; o.tx = tx / q; o.tz = tz / q; o.k = T.K[i] + (T.K[j] - T.K[i]) * k; o.v = Math.min(T.VM[i], T.VM[j]); return o; };
  const o1 = {}, o2 = {};

  /* ---------- צעד אחד לכל הקורקינטים. C = {W, o: השחקן, seen, day, crash} ---------- */
  ESC.frame = (C, dt) => {
    const { W, o } = C, list = W.scoots; if (!list || !list.length) return; ESC.tick = (ESC.tick || 0) + 1; let built = 0; const h0 = Math.min(dt, .05);
    for (const s2 of list) {
      const S = s2.S, r = s2.rig; if (C.day && (s2._hh = s2._hh ?? Math.random()) > C.day.scoot) { s2.g.visible = s2.g.matrixWorldAutoUpdate = false; continue; }
      const near = Math.hypot(o.x - s2.x, o.z - s2.z); if (near > 260 && !C.all) { s2.g.visible = s2.g.matrixWorldAutoUpdate = false; continue; }
      let T = PATH.get(s2.L); if (!T) { if (built++) { s2.g.visible = false; continue; } T = path(s2.L, W); PATH.set(s2.L, T); } s2.T = T; if (s2.s === undefined) { s2.s = (s2.wi / s2.L.length + .07 * list.indexOf(s2)) * T.len; S.v = s2.spd * .8; s2.off = s2.offV = 0; s2.hold = 0; s2.sn = 0; }
      S.t += dt; smp(T, s2.s, o1); const vis = near < 150 && C.seen(s2.x, s2.z, near), full = vis && near < 42;
      /* ---- מה יש לפניי: אנשים, רוכבים, קורקינט אחר והשחקן → סטייה הצידה או האטה */
      if ((s2.sn -= dt) <= 0) {
        s2.sn = .12; let go = 9, want = 0, score = 0; const see = (x, z, vx, vz, rad, me) => { const dx = x - s2.x, dz = z - s2.z, ah = dx * o1.tx + dz * o1.tz; if (ah < -.4 || ah > 3 + S.v * 1.7) return; const va = vx * o1.tx + vz * o1.tz, tc = Math.min(2.2, Math.max(0, ah - .8) / Math.max(.6, S.v - va)), px = x + vx * tc, pz = z + vz * tc; smp(T, s2.s + Math.max(0, (px - s2.x) * o1.tx + (pz - s2.z) * o1.tz), o2); const la = -(px - o2.x) * o2.tz + (pz - o2.z) * o2.tx, d = la - s2.off; if (Math.abs(d) > rad + .55) return; /* עוקפים בצד הפנוי, ומאטים אם צר */const side = la > 0 ? -1 : 1, w = clamp(la + side * (rad + .75), -1.5, 1.5), im = 1 / (ah + 1); if (im > score) { score = im; want = w; } const tight = Math.abs(d) < rad + .25, gv = Math.max(0, va) + Math.max(0, ah - .9 - rad) * (tight ? .75 : 1.5); if (s2.ig > 0 && gv < 1.7) return void (go = Math.min(go, 1.7)); if (gv < go) go = gv; };
        for (const p of W.people || []) if (p.p.g.visible) see(p.x, p.z, 0, 0, .3); const L2 = A.live && A.live(); if (L2) for (const b of L2) if (b.a && b.x !== undefined) { const v = b.v || 0; see(b.x, b.z, Math.sin(b.psi || 0) * v, -Math.cos(b.psi || 0) * v, b.t ? .45 : .3); }
        for (const q of list) if (q !== s2 && q.s !== undefined && q.g.visible && !(s2.ig > 0)) see(q.x, q.z, q.vx || 0, q.vz || 0, .3); { const f = Math.abs(o.v) > .3 ? 1 : 0, sy = Math.sin(o.psi), cy = Math.cos(o.psi); if (!o.dead) see(o.x, o.z, f * sy * o.v, -f * cy * o.v, .5, 1); }
        /* לא סוטים לתוך עמוד, ספסל או ערוגה */if (want) { const fr = w => { for (const d of [.6, 1.8, 3.2]) { smp(T, s2.s + d, o2); const px = o2.x - o2.tz * w, pz = o2.z + o2.tx * w; if (A.inBed(px, pz, .3) || A.stand && A.stand(px, pz, A.ground(px, pz)) === null) return false; } return true; }; if (!fr(want)) { if (fr(-want)) want = -want; else { want = 0; go = Math.min(go, 1.6); } } }
        s2.go = go; s2.want = want; }
      /* נתקענו אחד מול השני: אחרי רגע מישהו יוצא ראשון ועוקף לאט */if (s2.ig > 0) s2.ig -= dt; else if (S.v < .2 && !s2.hold && !s2.slow && !S.k) { if ((s2.jam = (s2.jam || 0) + dt) > 1.3 + list.indexOf(s2) * .45) { s2.ig = 3.5; s2.jam = s2.sn = 0; } } else s2.jam = 0;
      const offA = clamp((s2.want - s2.off) * 2.2, -.9, .9) * Math.min(1, S.v / 1.5); s2.offV += (offA - s2.offV) * Math.min(1, dt * 3.5); s2.off += s2.offV * dt;
      /* ---- מהירות: מנוע (אחרי דחיפת רגל), בלימה, עצירה בקצה המסלול */
      let vt = Math.min(s2.spd * (S.wh > .1 ? .85 : 1), o1.v, s2.go ?? 9); if (T.two && !s2.hold) { const u = ((s2.s % T.len) + T.len) % T.len, e = T.len / 2 - (u % (T.len / 2)); if (e < 14 && e > 3.2 && s2.end !== Math.floor(s2.s / (T.len / 2))) { s2.end = Math.floor(s2.s / (T.len / 2)); s2.stp = Math.random() < .55; } if (s2.stp && e < 9) { vt = Math.min(vt, Math.max(0, (e - 3.4) * .9)); if (S.v < .12) { s2.hold = 2.5 + Math.random() * 5; s2.stp = false; } } }
      if (!s2.hold && (s2.rest = s2.rest ?? 12 + Math.random() * 40) > 0 && (s2.rest -= dt) <= 0) { if (Math.abs(o1.k) < .12 && !S.k && s2.wa === 0) s2.slow = 1; else s2.rest = 2; } if (s2.slow) { vt = Math.max(0, S.v * .55 - .25); if (S.v < .15) { s2.slow = 0; s2.hold = 2.5 + Math.random() * 6; s2.rest = 25 + Math.random() * 50; } }
      if (s2.hold > 0) { s2.hold -= dt; vt = 0; if (s2.hold <= 0) s2.hold = 0; } if (vt < .35) vt = 0;
      const stop = S.v < .12 && vt === 0; let ac = 0; if (S.k) { const K = S.k, F = S.fp; K.t += dt; if (K.p === 0) { /* הרגל יורדת קדימה */const u = clamp(K.t / .26, 0, 1); S.ft = Math.max(S.ft, ss(0, 1, u)); F.x += (.34 - F.x) * Math.min(1, dt * 14); F.y = .05 * (1 - u); F.h += (-.1 - F.h) * Math.min(1, dt * 12); if (u >= 1) { K.p = 1; K.t = 0; } ac = -.1; } else if (K.p === 1) { /* דחיפה: הכף נשארת במקום על הקרקע */F.x -= Math.max(.5, S.v) * dt; F.y = 0; F.h = ss(.05, -.26, F.x) * .75; S.kk += (1 - S.kk) * Math.min(1, dt * 9); ac = 2.6; if (F.x < -.2 || K.t > .75) { K.p = 2; K.t = 0; } } else { /* חזרה למשטח */const u = clamp(K.t / .42, 0, 1); S.kk *= 1 - Math.min(1, dt * 6); F.x += (.12 - F.x) * Math.min(1, dt * 6); F.y = Math.sin(u * Math.PI) * .13; F.h *= 1 - Math.min(1, dt * 7); S.ft = 1 - ss(.25, 1, u); ac = S.v > 1.1 ? .8 : -.15; if (u >= 1) { S.ft = 0; S.k = S.v < 1.35 && vt > 1 ? { p: 0, t: 0 } : null; } } if (vt < S.v - .4) ac = Math.max(-2.4, (vt - S.v) * 2); }
      else if (stop || S.v < .45 && vt === 0) { S.ft += (1 - S.ft) * Math.min(1, dt * 7); if (S.ft > .985) S.ft = 1; S.fp.x += (.27 - S.fp.x) * Math.min(1, dt * 8); S.fp.y = 0; S.fp.h *= 1 - Math.min(1, dt * 8); ac = -S.v * 4; }
      else if (S.v < 1.15 && vt > S.v + .3) { S.k = { p: 0, t: 0 }; }
      else { if (S.ft > 0) { S.ft = Math.max(0, S.ft - dt * 3); S.fp.y = Math.sin(S.ft * Math.PI) * .08; } ac = vt > S.v ? Math.min(1.15, (vt - S.v) * 1.1) : Math.max(-2.8, (vt - S.v) * 1.9); }
      const vo = S.v; S.v = Math.max(0, S.v + ac * dt); if (S.v < .02 && ac <= 0) S.v = 0; S.a += ((dt > 0 ? (S.v - vo) / dt : 0) - S.a) * Math.min(1, dt * 6); s2.s += S.v * dt;
      /* ---- מקום וכיוון: לאורך המסלול + הסטייה */
      smp(T, s2.s, o1); const nx = -o1.tz, nz = o1.tx, x = o1.x + nx * s2.off, z = o1.z + nz * s2.off; s2.vx = o1.tx * S.v; s2.vz = o1.tz * S.v; s2.x = x; s2.z = z; const sl = Math.atan2(s2.offV, Math.max(1.2, S.v)), yaw = -Math.atan2(o1.tz, o1.tx) - sl; let dy = Math.atan2(Math.sin(yaw - (s2.yaw ?? yaw)), Math.cos(yaw - (s2.yaw ?? yaw))); s2.yaw = (s2.yaw ?? yaw) + dy * Math.min(1, dt * 14);
      const kp = -o1.k /* שמאלה = חיובי */, wob = (1 - ss(.6, 2.6, S.v)) * (S.v > .1 ? 1 : 0) * Math.sin(S.t * 4.3 + s2.spd * 9) * .05, lat = S.v * S.v * kp; const pT = clamp(-Math.atan(lat / 9.81) + s2.offV * .06, -.34, .34) + (S.ft > .5 && !S.k ? .055 * s2.bd[n1(s2)].sd : 0); S.phi += (pT - S.phi) * Math.min(1, dt * 5); const dT = clamp(Math.atan(WB * kp) * 1.15 + wob - s2.offV * .05, -.6, .6); S.del += (dT - S.del) * Math.min(1, dt * 9);
      smp(T, s2.s + 2.2 + S.v * .8, o2); { const a = -Math.atan2(o2.z - z, o2.x - x) - s2.yaw; S.look += (clamp(Math.atan2(Math.sin(a), Math.cos(a)), -.8, .8) - S.look) * Math.min(1, dt * 4); }
      for (const b of s2.bd) { if ((b.lkT -= dt) < 0) { b.lkT = 1 + Math.random() * 3.5; b.lw = (Math.random() - .5) * 1.7; } b.lk += ((b.lw || 0) - b.lk) * Math.min(1, dt * 3); }
      S.sF += S.v * dt / WR; S.sR += S.v * dt / WR;
      /* ---- וילי מדי פעם: רק בקטע ישר ופנוי */
      s2.wt -= dt; if (s2.wt < 0 && s2.wa === 0) { if (S.v > 2.6 && Math.abs(o1.k) < .09 && !S.k && (s2.go ?? 9) > 6 && near > 3) { s2.wa = 1.2 + Math.random() * 1.6; } s2.wt = 12 + Math.random() * 22; } if (s2.wa > 0) { s2.wa = Math.max(0, s2.wa - dt); if ((s2.go ?? 9) < 3) s2.wa = 0; } { const w = s2.wa > 0 ? .29 + Math.sin(S.t * 3.1) * .035 : 0; S.whv += ((w - S.wh) * (w ? 34 : 60) - S.whv * (w ? 9 : 11)) * h0; S.wh += S.whv * h0; if (S.wh < 0) { if (S.whv < -.5) S.cv += 1.6; S.wh = 0; S.whv = 0; } }
      s2.g.visible = s2.g.matrixWorldAutoUpdate = vis;
      if (vis) {
        /* ---- קרקע מתחת לשני הגלגלים: גובה, שיפוע ומהמורות לברכיים */
        const c = Math.cos(s2.yaw), sn = -Math.sin(s2.yaw), hw = WB / 2, yF = A.ground(x + c * hw, z + sn * hw), yR = A.ground(x - c * hw, z - sn * hw), y = (yF + yR) / 2 + (s2.L.y || 0), pt = clamp(Math.atan2(yF - yR, WB), -.5, .5), k1 = s2.yy === undefined || Math.abs(y - s2.yy) > .6 ? 1 : Math.min(1, dt * 22), vy = s2.yy === undefined || !dt ? 0 : (y - s2.yy) / dt; s2.yy = s2.yy === undefined ? y : s2.yy + (y - s2.yy) * k1; S.pth += (pt - S.pth) * Math.min(1, dt * 16);
        const jolt = clamp((vy - (s2.vy || 0)) * .5, -3, 3) + (Math.random() - .5) * Math.min(1, S.v / 5) * 1.1; s2.vy = vy; S.cv += jolt * .5 + (-S.cr * 150 - S.cv * 13) * h0; S.cr = clamp(S.cr + S.cv * h0, -.35, 1);
        s2.g.position.set(x, s2.yy, z); s2.g.rotation.set(S.phi, s2.yaw, S.pth, 'YZX'); s2.apply(); r.lod(near < 13 ? 0 : 1); r.sm.castShadow = near < 45;
        if (full || !s2.once) { s2.once = 1; s2.pose(dt); } for (const p of s2.riders) if (p.hu) { const q = p.L.get(near < 12 ? 0 : near < 45 ? 1 : 2), b = p.g.userData.baked; if (b.geometry !== q) b.geometry = q; b.castShadow = near < 45; }
      }
      if (near < .8 && o.ground && Math.abs(o.v) > 2.5 && !o.dead) { C.crash('התנגשת בקורקינט!', .5); s2.hold = 2 + Math.random() * 2; }
    }
  };
  const n1 = s2 => s2.n > 1 ? 1 : 0;
  return ESC;
};
