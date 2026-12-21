/* מודלים של רכבים. x קדימה, y למעלה, ראשית הצירים באמצע בין הסרנים.
   uv.x = סוג החלק: 0 רגיל, 1 פח (צבע הרכב), 2 פנס ברקס, 3 איתות שמאל, 4 איתות ימין, 5 פנס קדמי, 6 זכוכית, 7 הרוכב */
export function models({ THREE, mergeGeo, smoothN, PEO, riderBody }) {
  const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), K = '#0d0e0f', CHR = '#8d9195', GL = '#10161b';
  const tint = (g, col, flag = 0) => { if (g.index) g = g.toNonIndexed(); const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3), u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; u[i * 2] = flag; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g; };
  const box = (L, w, h, d, c, x, y, z, f, rz = 0) => L.push(tint(new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z), c, f));
  const rbox = (L, w, h, d, r, c, x, y, z, f, rz = 0) => {
    const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -h / 2); s.lineTo(a, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -b); s.lineTo(w / 2, b); s.quadraticCurveTo(w / 2, h / 2, a, h / 2); s.lineTo(-a, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, b); s.lineTo(-w / 2, -b); s.quadraticCurveTo(-w / 2, -h / 2, -a, -h / 2);
    const q = r * .6, g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * q, bevelEnabled: true, bevelThickness: q, bevelSize: q * .7, bevelOffset: -q * .7, bevelSegments: 2, curveSegments: 3 }); g.translate(0, 0, -(d - 2 * q) / 2); L.push(tint(smoothN(g.index ? g.toNonIndexed() : g, .6).rotateZ(rz).translate(x, y, z), c, f));
  };
  const ell = (L, sx, sy, sz, c, x, y, z, f, rz = 0) => L.push(tint(new THREE.SphereGeometry(1, 16, 10).scale(sx, sy, sz).rotateZ(rz).translate(x, y, z), c, f));
  const tube = (L, a, b, r, c, f, r2 = r, n = 8) => { const p = V(...a), q = V(...b), d = q.clone().sub(p), g = new THREE.CylinderGeometry(r2, r, d.length(), n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); p.add(q).multiplyScalar(.5); L.push(tint(g.translate(p.x, p.y, p.z), c, f)); };
  const disc = (L, r, w, c, x, y, z, n = 20) => L.push(tint(new THREE.CylinderGeometry(r, r, w, n).rotateX(Math.PI / 2).translate(x, y, z), c));
  const wheelG = (r, w, n, thin) => {
    const L = [];
    if (!thin) {
      const h = w / 2; L.push(tint(new THREE.LatheGeometry([[r * .66, -h], [r * .93, -h], [r, -h * .72], [r, h * .72], [r * .93, h], [r * .66, h]].map(p => new THREE.Vector2(...p)), 24).rotateX(Math.PI / 2), '#101112')); disc(L, r * .67, w * .7, '#17191b', 0, 0, 0);
      for (const s of [-1, 1]) { L.push(tint(new THREE.TorusGeometry(r * .63, r * .035, 5, 22).translate(0, 0, s * w * .44), CHR)); for (let i = 0; i < n; i++) L.push(tint(new THREE.BoxGeometry(r * .13, r * .6, w * .12).translate(0, r * .32, s * w * .4).rotateZ(i / n * TAU), '#7d8185')); disc(L, r * .15, w * .14, '#6b6f73', 0, 0, s * w * .42, 10); }
    } else {
      L.push(tint(new THREE.TorusGeometry(r - w * .42, w * .42, 8, 26), '#101112'), tint(new THREE.TorusGeometry(r - w * .8, w * .14, 6, 24), '#5b5f63')); for (let i = 0; i < n; i++) L.push(tint(new THREE.BoxGeometry(w * .2, r - w * .8, w * .22).translate(0, (r - w * .8) / 2, 0).rotateZ(i / n * TAU), '#34373a')); disc(L, w * .42, w * 1.1, '#3a3d40', 0, 0, 0, 12); disc(L, r * .42, .008, '#777c80', 0, 0, w * .62);
    }
    return mergeGeo(L);
  };
  /* מכונית: פרופיל צד באקסטרוזיה, שמשות נפרדות, קורות, קווי דלתות, פנסים ומראות */
  const carBody = o => {
    const { L: len, W, hood, belt, f, r, roof, wb, R, sus = 0 } = o, L = [], hl = len / 2, ax = wb / 2, yb = .3 + sus;
    const shape = (x, y) => (y > belt - .05 ? 1 - (y - belt + .05) * .3 : 1 - .07 * ((y - .7) / .45) ** 2) * (1 - .055 * Math.abs(x / hl) ** 4);
    const ext = (P, w, be, seg) => { const c = new THREE.CatmullRomCurve3(P.map(([x, y]) => V(x, y, 0)), true, 'catmullrom', .25).getPoints(P.length * 3), s = new THREE.Shape(); c.forEach((q, i) => i ? s.lineTo(q.x, q.y) : s.moveTo(q.x, q.y)); const g = new THREE.ExtrudeGeometry(s, { depth: w - 2 * be, bevelEnabled: true, bevelThickness: be, bevelSize: be * .6, bevelOffset: -be * .3, bevelSegments: seg, curveSegments: 2 }); g.translate(0, 0, -(w - 2 * be) / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * shape(p.getX(i), p.getY(i))); return smoothN(g.index ? g.toNonIndexed() : g, .55); };
    const arch = x => { const a = []; for (let i = 0; i <= 6; i++) { const t = Math.PI * (1 - i / 6); a.push([x + Math.cos(t) * (R + .07), yb + Math.sin(t) * (R * 2 + .05 - yb)]); } return a; };
    L.push(tint(ext([[-hl + .06, yb + .03], [-hl, .6 + sus], ...(o.bed ? [[-hl + .03, .74 + sus], [r[0] - .2, .76 + sus], [r[0] - .1, belt - .06]] : [[-hl + .03, belt - .12], [r[0] - .05, belt - .02]]), [-.3, belt], [f[0] - .15, belt - .02], [f[0] + .35, hood], [hl - .28, hood - .12], [hl - .03, .68 + sus], [hl - .03, yb + .06], ...arch(ax).reverse(), ...arch(-ax).reverse()], W, .13, 3), '#fff', 1));
    const gw = W * .965, md = (r[1] + f[1]) / 2; L.push(tint(ext([[r[0], belt - .04], [r[1] - .02, roof - .07], [md, roof - .035], [f[1] + .02, roof - .08], [f[0] + .03, belt - .04]], gw, .05, 2), GL, 6));
    L.push(tint(ext([[r[1] - .1, roof - .1], [r[1] + .05, roof - .015], [md, roof + .02], [f[1] - .12, roof - .02], [f[1] + .05, roof - .095], [md, roof - .07]], gw * 1.005, .07, 2), '#fff', 1));
    const zs = (x, y, w = W) => w / 2 * shape(x, y) + .006;
    const strip = (x0, y0, x1, y1, w, c, fl, base = W, up = .004) => { for (const s of [-1, 1]) { const P = [], n = 4; for (let i = 0; i < n; i++) for (const [t, e] of s > 0 ? [[i, -1], [i, 1], [i + 1, 1], [i, -1], [i + 1, 1], [i + 1, -1]] : [[i, -1], [i + 1, 1], [i, 1], [i, -1], [i + 1, -1], [i + 1, 1]]) { const k = t / n, x = x0 + (x1 - x0) * k + e * w / 2, y = y0 + (y1 - y0) * k; P.push(x, y, s * (zs(x, y, base) + up)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); L.push(tint(g, c, fl)); } };
    /* קורות, קווי דלתות, ידיות וסף */
    strip(f[0] - .02, belt - .03, f[1] - .03, roof - .07, .075, '#fff', 1, gw, .006); strip(r[0] + .06, belt - .03, r[1] + .05, roof - .07, o.c || .16, '#fff', 1, gw, .006); strip(o.bp, belt - .03, o.bp - .06, roof - .07, .07, K, 0, gw, .006); strip(o.bp2, belt - .03, o.bp2, roof - .07, .06, K, 0, gw, .006);
    for (const x of [f[0] - .12, o.bp, o.bp2]) strip(x, yb + .16, x, belt - .04, .012, '#08090a', 0); for (const x of [o.bp + .16, o.bp2 + .16]) for (const s of [-1, 1]) box(L, .16, .025, .03, '#fff', x, belt - .15, s * (zs(x, belt - .15) + .006), 1);
    box(L, wb - R * 2 - .2, .1, W * .97, K, 0, yb + .02, 0); box(L, len * .9, .14, W * .78, '#08090a', 0, yb + .04, 0);
    for (const s of [-1, 1]) {
      rbox(L, .13, .13, .2, .04, '#fff', f[0] - .06, belt + .06, s * (W / 2 + .06), 1); box(L, .012, .1, .16, '#2a3238', f[0] - .13, belt + .06, s * (W / 2 + .06), 6);
      ell(L, .16, .075, .23, '#b9bfc4', hl - .17, .72 + sus, s * (W / 2 - .3), 5); ell(L, .07, .05, .06, '#8a4a0c', hl - .24, .64 + sus, s * (W / 2 - .1), s < 0 ? 3 : 4);
      rbox(L, .08, o.th || .16, .3, .03, '#4c0d0a', -hl + .045, o.ty + sus, s * (W / 2 - .24), 2); box(L, .05, .06, .12, '#7a3d0a', -hl + .03, o.ty + sus - .12, s * (W / 2 - .22), s < 0 ? 3 : 4);
      for (const x of [ax, -ax]) disc(L, R + .06, .22, '#060707', x, R, s * (W / 2 - .17), 18);
    }
    box(L, .05, .17, W * .56, '#0a0b0c', hl - .035, .53 + sus, 0); box(L, .05, .07, W * .42, '#1b1d1f', hl - .05, .7 + sus, 0); box(L, .035, .11, .52, '#b79a1c', hl - .01, .45 + sus, 0); box(L, .035, .11, .52, '#b79a1c', -hl, o.py || .62, 0); box(L, .05, .14, W * .7, '#131415', -hl + .05, yb + .1, 0); box(L, .05, .035, .3, '#4c0d0a', r[1] - .02, roof - .04, 0, 2);
    /* ארגז פתוח של טנדר: דפנות, דלת אחורית, רצפה כהה וקשת מאחורי התא */
    if (o.bed) { const x0 = -hl + .04, x1 = r[0] - .08, yl = .74 + sus, h = belt - yl - .02, l = x1 - x0; box(L, l - .06, .03, W - .16, '#1b1c1d', (x0 + x1) / 2, yl + .05, 0); for (const s of [-1, 1]) { rbox(L, l, h, .09, .03, '#fff', (x0 + x1) / 2, yl + h / 2, s * (W / 2 - .09), 1); box(L, l, .035, .12, '#17181a', (x0 + x1) / 2, yl + h + .01, s * (W / 2 - .09)); tube(L, [x1 + .0, yl + h, s * (W / 2 - .12)], [x1 + .05, roof - .02, s * (W / 2 - .3)], .035, '#17181a'); } rbox(L, .08, h + .02, W - .12, .03, '#fff', x0 + .02, yl + h / 2, 0, 1); box(L, .02, .06, .3, '#17181a', x0 - .025, yl + h - .1, 0); tube(L, [x1 + .05, roof - .02, -W / 2 + .3], [x1 + .05, roof - .02, W / 2 - .3], .035, '#17181a'); }
    if (o.rails) for (const s of [-1, 1]) tube(L, [r[1] + .15, roof + .05, s * W * .37], [f[1] - .25, roof + .05, s * W * .37], .018, '#2b2d30');
    return { geo: mergeGeo(L), len, wid: W, wb, R, wz: W / 2 - .13, ww: .22 };
  };
  /* ---------- מרכב מעוגל: טבעות חתך לאורך הרכב, והפרטים (שמשות, מרווחי דלתות, פנסים, שבכה) מצוירים בטקסטורה לפי הטלה מהצד/מלפנים/מאחור/מלמעלה ---------- */
  const mono = P => { const n = P.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0])); m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]); return x => { if (x <= P[0][0]) return P[0][1]; for (let i = 0; i < n - 1; i++) if (x <= P[i + 1][0]) { const h = P[i + 1][0] - P[i][0], s = (x - P[i][0]) / h, a = s * s, b = a * s; return P[i][1] * (2 * b - 3 * a + 1) + h * m[i] * (b - 2 * a + s) + P[i + 1][1] * (3 * a - 2 * b) + h * m[i + 1] * (b - a); } return P[n - 1][1]; }; };
  const SPEC = [];
  const shell = o => {
    const { L: len, W, hood, belt, f, r, roof, wb, R, sus = 0 } = o, hl = len / 2, ax = wb / 2, y0 = .23 + sus, Ra = R + .05, md = (r[1] + f[1]) / 2, H = W / 2, ty = SPEC.length;
    const nk = r[0] + hl > .5; /* תא מטען בולט (סדאן) */
    const top = mono([[-hl, .7 + sus], [-hl + .02, .8 + sus], ...(nk ? [[-hl + .07, belt - .07], [-hl + .2, belt - .015], [r[0] - .04, belt + .01]] : [[-hl + .05, belt - .05]]), [r[0] + (nk ? .06 : .03), belt + .04], [r[1] - .02, roof - .085], [r[1] + .22, roof - .022], [md, roof], [f[1] - .16, roof - .022], [f[1] + .02, roof - .085], [f[0] - .02, belt + .0], [f[0] + .12, hood + .015], [f[0] + (hl - f[0]) * .5, hood - .03], [hl - .3, hood - .1], [hl - .12, hood - .2], [hl - .035, hood - .32], [hl, .54 + sus]].filter((p, i, a) => !i || p[0] > a[i - 1][0] + .004));
    const bot = x => { for (const c of [ax, -ax]) { const d = Math.abs(x - c); if (d < Ra) return R + Math.sqrt(Ra * Ra - d * d); } return x > hl - .25 ? y0 + .02 : y0; };
    const plan = x => { const t = x / hl; return t > .55 ? 1 - .17 * ((t - .55) / .45) ** 2.7 : t < -.6 ? 1 - .1 * ((-t - .6) / .4) ** 2.6 : 1; };
    const hw = (x, y) => { let k; if (y < .64 + sus) k = 1 - .06 * ((.64 + sus - y) / .4) ** 2; else if (y <= belt) k = 1 - .035 * ((y - .64 - sus) / (belt - .64 - sus)) ** 2; else k = .965 - .012 - (y - belt) / (roof - belt) * .2 * (o.box || 1); let z = H * k * plan(x); for (const c of [ax, -ax]) z += .02 * Math.exp(-(((x - c) / (Ra * 1.1)) ** 2) * 1.2 - ((y - R * 1.5) / .3) ** 2); return z; };
    const X = new Set(); for (let i = 0; i <= 44; i++) X.add(+(-hl * Math.cos(i / 44 * Math.PI) * .45 + (-hl + len * i / 44) * .55).toFixed(3)); for (const c of [ax, -ax]) for (let i = 0; i <= 8; i++) X.add(+(c - Ra * Math.cos(i / 8 * Math.PI) * (i % 8 ? 1 : 1.004)).toFixed(3)); for (const x of [f[0], f[1], r[0], r[1]]) X.add(+x.toFixed(3));
    const xs = [...X].sort((a, b) => a - b).filter((x, i, a) => !i || x - a[i - 1] > .012), P = [], I = [], half = 19, M = half * 2 - 1;
    for (const x of xs) {
      const yt = top(x), yb = Math.min(bot(x), yt - .06), rc = Math.min(.075, (yt - yb) * .3), ys = yt - rc, yl = Math.min(belt, ys), S = [];
      for (let i = 0; i <= 6; i++) { const y = yb + (yl - yb) * i / 6; S.push([y, hw(x, y)]); }
      for (let i = 1; i <= 5; i++) { const y = yl + (ys - yl) * i / 5; S.push([y, hw(x, y)]); }
      const ze = hw(x, ys); for (const a of [.45, .95, 1.35]) S.push([ys + Math.sin(a) * rc, ze - (1 - Math.cos(a)) * rc * 1.3]);
      const zc = ze - rc * 1.35; for (const q of [.75, .5, .25, 0]) S.push([yt + (yt > belt + .1 ? .035 : .03) * (1 - q * q) * plan(x), zc * q]);
      for (let j = 0; j < M; j++) { const k = j < half ? j : M - 1 - j, s = S[k]; P.push(x, s[0], j < half ? s[1] : -s[1]); }
    }
    const N = xs.length; for (let i = 0; i < N - 1; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; I.push(a, b, a + 1, b, b + 1, a + 1); }
    for (const e of [0, N - 1]) for (let j = 0; j < half - 1; j++) { const a = e * M + j, b = e * M + M - 1 - j; if (e) I.push(a, b, a + 1, b, b - 1, a + 1); else I.push(a, a + 1, b, b, a + 1, b - 1); }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); g = g.toNonIndexed(); tint(g, '#fff', 8); { const u = g.attributes.uv.array; for (let i = 1; i < u.length; i += 2) u[i] = ty; }
    SPEC.push(Object.assign({ hl, H, ax, y0, Ra, nk, md, top, hw }, o));
    const L = [g], zs = (x, y) => hw(x, y);
    for (const s of [-1, 1]) {
      const mx = f[0] - .12, mz = zs(mx, belt + .05); rbox(L, .15, .135, .2, .05, '#fff', mx, belt + .1, s * (mz + .15), 1); box(L, .012, .1, .16, '#2a3238', mx - .078, belt + .1, s * (mz + .15), 6); box(L, .05, .03, .12, K, mx + .01, belt + .045, s * (mz + .04));
      for (const x of [ax, -ax]) disc(L, R + .045, .24, '#050606', x, R, s * (H - .19), 18);
      for (const x of [o.bp + .17, o.bp2 + .17]) rbox(L, .19, .028, .03, .012, o.kh ? '#1a1b1c' : '#fff', x, belt - .13, s * (zs(x, belt - .13) + .012), o.kh ? 0 : 1);
    }
    box(L, len * .88, .12, W * .74, '#070808', 0, y0 + .07, 0);
    box(L, .02, .11, .52, '#b79a1c', hl + .012, .43 + sus, 0); box(L, .02, .11, .52, '#b79a1c', -hl - (nk ? .01 : .012), nk ? .74 : .72 + sus, 0);
    if (o.rails) for (const s of [-1, 1]) { tube(L, [r[1] + .2, roof + .045, s * W * .34], [f[1] - .3, roof + .045, s * W * .34], .016, '#2b2d30'); for (const x of [r[1] + .22, f[1] - .32]) box(L, .08, .05, .03, '#2b2d30', x, roof + .02, s * W * .34); }
    rbox(L, .12, .05, .03, .012, K, r[1] + .28, roof + .055, 0, 0);
    if (!nk) rbox(L, .2, .03, W * .62, .012, '#fff', r[1] - .03, roof - .045, 0, 1);
    return { geo: mergeGeo(L), len, wid: W, wb, R, wz: H - .135, ww: .22 };
  };
  /* ציור הפרטים. ערוצים: R=צבע הרכב, G=בהירות, B=זכוכית, A=פנס (בהירות מעל .8 בפנס = איתות) */
  let CARTX = null; const carTex = () => {
    if (CARTX) return CARTX; const w = 1024, h = 512, n = SPEC.length, out = new Uint8Array(w * h * 4 * n * 3), mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', { willReadFrequently: true }); }, x = mk(), q = mk();
    const PNT = v => `rgb(255,${v},0)`, BLK = v => `rgb(0,${v},0)`, GLS = v => `rgb(0,${v},255)`;
    const poly = (c, P, fill, st, lw, rd = .03) => { c.beginPath(); const m = P.length; for (let i = 0; i < m; i++) { const a = P[i], b = P[(i + 1) % m], z = P[(i + m - 1) % m]; const l1 = Math.hypot(a[0] - z[0], a[1] - z[1]), l2 = Math.hypot(b[0] - a[0], b[1] - a[1]), r1 = Math.min(rd, l1 * .45), r2 = Math.min(rd, l2 * .45), s = [a[0] + (z[0] - a[0]) / l1 * r1, a[1] + (z[1] - a[1]) / l1 * r1], e = [a[0] + (b[0] - a[0]) / l2 * r2, a[1] + (b[1] - a[1]) / l2 * r2]; i ? c.lineTo(...s) : c.moveTo(...s); c.quadraticCurveTo(a[0], a[1], ...e); } c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (st) { c.strokeStyle = st; c.lineWidth = lw; c.stroke(); } };
    const line = (P, st, lw) => { x.strokeStyle = st; x.lineWidth = lw; x.lineJoin = 'round'; x.beginPath(); P.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.stroke(); };
    const gap = P => { line(P, PNT(120), .022); line(P, BLK(10), .009); line(P.map(([a, b]) => [a + .009, b]), PNT(255), .004); };
    const lens = P => { poly(x, P, BLK(150), BLK(18), .014, .035); poly(q, P, '#fff', 0, 0, .035); };
    const amb = P => { poly(x, P, BLK(235), 0, 0, .012); poly(q, P, '#fff', 0, 0, .012); };
    const view = (l, sx, ox, sy, f) => { for (const c of [x, q]) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = c === x ? PNT(225) : '#000'; c.fillRect(0, 0, w, h); c.setTransform(sx, 0, 0, sy, ox, 0); } f(); const a = x.getImageData(0, 0, w, h).data, b = q.getImageData(0, 0, w, h).data, o = l * w * h * 4; for (let i = 0; i < a.length; i += 4) { out[o + i] = a[i]; out[o + i + 1] = a[i + 1]; out[o + i + 2] = a[i + 2]; out[o + i + 3] = b[i]; } };
    SPEC.forEach((o, k) => {
      const { hl, H, hood, belt, f, r, roof, ax, R, y0, Ra, nk, md, sus = 0, bp, bp2, rails, top, van } = o, SY = h / 2, SX = w / (2 * hl + .1);
      const shadeV = () => { const g = x.createLinearGradient(0, y0, 0, belt); g.addColorStop(0, PNT(120)); g.addColorStop(.25, PNT(200)); g.addColorStop(1, PNT(232)); x.fillStyle = g; x.fillRect(-4, 0, 8, belt); };
      const speck = (n, y1) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(110,130,0,${.05 + Math.random() * .1})`; x.fillRect((Math.random() - .5) * 2 * hl, y0 + Math.random() ** 2 * (y1 - y0), .01 + Math.random() * .03, .006); } };
      /* צד */
      view(k * 3, SX, w / 2, SY, () => {
        shadeV(); const lo = y0 + (rails ? .17 : .09); x.fillStyle = BLK(26); x.fillRect(-hl, 0, 2 * hl, lo); if (rails) for (const c of [ax, -ax]) { x.strokeStyle = BLK(26); x.lineWidth = .1; x.beginPath(); x.arc(c, R, Ra + .035, 0, 7); x.stroke(); } for (const c of [ax, -ax]) { x.strokeStyle = BLK(8); x.lineWidth = .022; x.beginPath(); x.arc(c, R, Ra + .006, 0, 7); x.stroke(); x.strokeStyle = PNT(255); x.lineWidth = .008; if (!rails) { x.beginPath(); x.arc(c, R, Ra + .024, 0, 7); x.stroke(); } }
        const cl = belt - .17, g = x.createLinearGradient(0, cl - .1, 0, cl + .012); g.addColorStop(0, 'rgba(255,120,0,0)'); g.addColorStop(.9, 'rgba(255,120,0,.55)'); g.addColorStop(1, 'rgba(255,255,0,.7)'); x.fillStyle = g; x.beginPath(); x.moveTo(-hl + .2, cl + .02); x.lineTo(f[0] + .5, cl - .06); x.lineTo(f[0] + .5, cl - .16); x.lineTo(-hl + .2, cl - .1); x.fill();
        const tl = roof - .1, D = [[f[0] - .16, belt + .03], [f[1] - .04, tl - .02], [md, tl + .02], [r[1] + .12, tl], [r[0] + (nk ? .42 : .3), belt + .045]]; poly(x, D, GLS(14), BLK(9), .035, .05);
        x.save(); poly(x, D, 0, 0, 0, .05); x.clip(); for (const c of [bp + .24, bp2 + .3]) { x.fillStyle = GLS(34); x.beginPath(); x.ellipse(c, belt + .19, .1, .085, 0, 0, 7); x.fill(); x.fillRect(c - .16, belt - .1, .28, .2); } const sg = x.createLinearGradient(0, belt, 0, roof); sg.addColorStop(0, 'rgba(0,60,255,.18)'); sg.addColorStop(1, 'rgba(0,0,255,.3)'); x.fillStyle = sg; x.fillRect(-hl, belt, 2 * hl, 1); x.fillStyle = BLK(9); x.fillRect(bp - .05, belt, .1, 1); x.fillRect(bp2 - .035, belt, .06, 1); if (van) { x.fillStyle = PNT(225); x.fillRect(-hl, belt, bp2 + hl - .04, 1); } x.restore();
        const db = y0 + .13, re = Math.max(-ax + Ra + .02, bp2 - .05); gap([[f[0] - .1, belt + .02], [f[0] - .08, belt - .22], [f[0] - .13, db]]); gap([[bp, belt + .02], [bp, db]]); gap([[bp2 - .02, belt + .02], [bp2 - .01, belt - .16], [re, R + Ra * .9], [re + .02, db]]); gap([[f[0] - .13, db], [re + .02, db]]); if (van) line([[bp2, belt - .2], [-hl + .1, belt - .2]], BLK(14), .018);
        gap([[f[0] + .02, hood - .05], [hl - .34, hood - .2]]); gap([[hl - .3, hood - .26], [hl - .32, R + Ra * .6]]); gap([[-hl + .34, belt - .3], [-hl + .3, R + Ra * .6]]); x.strokeStyle = PNT(110); x.lineWidth = .008; x.beginPath(); x.arc(-ax - .02, belt - .2, .075, 0, 7); x.stroke();
        lens([[hl + .1, hood - .37], [hl + .1, hood - .2], [hl - .24, hood - .17], [hl - .4, hood - .19], [hl - .2, hood - .32]]); amb([[hl - .36, hood - .2], [hl - .3, hood - .19], [hl - .2, hood - .29], [hl - .25, hood - .28]]);
        const ta = o.tall ? [[-hl - .1, .86 + sus], [-hl - .1, belt + .28], [-hl + .12, belt + .26], [-hl + .17, .88 + sus]] : [[-hl - .1, belt - .26], [-hl - .1, belt - .06], [-hl + .3, belt - .08], [-hl + .22, belt - .22]]; lens(ta); speck(160, .7);
      });
      /* חזית (שמאל) ואחור (ימין) */
      view(k * 3 + 1, w / 2 / (2 * H + .1), w / 4, SY, () => {
        const half = (off, fn) => { for (const c of [x, q]) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(off * w / 2, 0, w / 2, h); c.clip(); c.setTransform(w / 2 / (2 * H + .1), 0, 0, SY, w / 4 + off * w / 2, 0); } fn(); x.restore(); q.restore(); };
        half(0, () => {
          shadeV(); const gy = .5 + sus, gt = hood - .24;
          poly(x, [[-.6 * H, gy - .02], [-.66 * H, gt - .04], [-.4 * H, gt + .02], [.4 * H, gt + .02], [.66 * H, gt - .04], [.6 * H, gy - .02]], BLK(9), BLK(70), .014, .05); x.save(); poly(x, [[-.6 * H, gy - .02], [-.66 * H, gt - .04], [-.4 * H, gt + .02], [.4 * H, gt + .02], [.66 * H, gt - .04], [.6 * H, gy - .02]], 0, 0, 0, .05); x.clip(); for (let y = gy; y < gt; y += .032) { x.fillStyle = BLK(38); x.fillRect(-H, y, 2 * H, .01); } x.restore(); x.fillStyle = BLK(190); x.beginPath(); x.arc(0, (gy + gt) / 2 + .04, .05, 0, 7); x.fill(); x.fillStyle = BLK(40); x.beginPath(); x.arc(0, (gy + gt) / 2 + .04, .034, 0, 7); x.fill(); x.fillStyle = BLK(190); x.fillRect(-.036, (gy + gt) / 2 + .034, .072, .012);
          x.fillStyle = BLK(24); x.fillRect(-2, 0, 4, y0 + .08); poly(x, [[-.72 * H, y0 + .04], [-.62 * H, y0 + .19], [.62 * H, y0 + .19], [.72 * H, y0 + .04]], BLK(7), BLK(30), .012, .03);
          for (const s of [-1, 1]) { lens([[s * .5 * H, hood - .33], [s * .52 * H, hood - .23], [s * .8 * H, hood - .17], [s * 1.1 * H, hood - .16], [s * 1.1 * H, hood - .34], [s * .8 * H, hood - .37]]); for (const c of [.64, .8]) { x.fillStyle = BLK(40); x.beginPath(); x.arc(s * c * H, hood - .272, .062, 0, 7); x.fill(); x.fillStyle = BLK(200); x.beginPath(); x.arc(s * c * H, hood - .272, .042, 0, 7); x.fill(); } x.fillStyle = BLK(12); poly(x, [[s * .74 * H, y0 + .1], [s * .7 * H, y0 + .24], [s * .92 * H, y0 + .26], [s * .92 * H, y0 + .1]], BLK(12), 0, 0, .03); x.fillStyle = BLK(170); x.beginPath(); x.arc(s * .82 * H, y0 + .17, .035, 0, 7); x.fill(); }
          gap([[-H, hood - .14], [-.5 * H, hood - .2], [.5 * H, hood - .2], [H, hood - .14]]); poly(x, [[-.8 * H, belt + .02], [-.7 * H, roof - .1], [.7 * H, roof - .1], [.8 * H, belt + .02]], GLS(12), BLK(8), .03, .08);
        });
        half(1, () => {
          shadeV(); x.fillStyle = BLK(24); x.fillRect(-2, 0, 4, y0 + .2); poly(x, [[-.34 * H, y0 + .02], [-.38 * H, y0 + .13], [.38 * H, y0 + .13], [.34 * H, y0 + .02]], BLK(8), 0, 0, .02); gap([[-H, .62 + sus], [H, .62 + sus]]); poly(x, [[-.4 * H, (nk ? .66 : .64) + sus], [-.42 * H, .84 + sus], [.42 * H, .84 + sus], [.4 * H, (nk ? .66 : .64) + sus]], PNT(150), 0, 0, .04); x.fillStyle = BLK(150); x.fillRect(-.3, .845 + sus, .6, .016);
          poly(x, [[-.76 * H, belt + .05], [-.64 * H, roof - .13], [.64 * H, roof - .13], [.76 * H, belt + .05]], GLS(12), BLK(8), .04, .08); if (!nk) line([[-.02, belt + .07], [.3, belt + .1]], BLK(30), .014); x.fillStyle = BLK(185); x.beginPath(); x.arc(0, belt - .06, .04, 0, 7); x.fill(); if (van) gap([[0, y0 + .2], [0, roof - .08]]);
          for (const s of [-1, 1]) { if (o.tall) { lens([[s * .82 * H, .86 + sus], [s * .8 * H, belt + .3], [s * 1.1 * H, belt + .3], [s * 1.1 * H, .86 + sus]]); amb([[s * .84 * H, belt + .0], [s * .84 * H, belt + .08], [s * .97 * H, belt + .08], [s * .97 * H, belt]]); } else { lens([[s * (nk ? .44 : .56) * H, belt - .23], [s * (nk ? .46 : .54) * H, belt - .08], [s * 1.1 * H, belt - .05], [s * 1.1 * H, belt - .28], [s * .8 * H, belt - .26]]); amb([[s * .64 * H, belt - .21], [s * .64 * H, belt - .17], [s * .8 * H, belt - .17], [s * .8 * H, belt - .21]]); } gap([[s * .9 * H, .62 + sus], [s * .87 * H, belt - .3]]); x.fillStyle = BLK(60); x.fillRect(s * .78 * H - .08, y0 + .23, .16, .03); }
          gap([[-.8 * H, belt + .0], [.8 * H, belt + .0]].map(([a, b]) => [a, nk ? b - .02 : roof - .06]));
        });
      });
      /* מלמעלה (y = רוחב) */
      view(k * 3 + 2, SX, w / 2, h / (2 * H + .1), () => {
        for (const c of [x, q]) c.setTransform(SX, 0, 0, h / (2 * H + .1), w / 2, h / 2); x.fillStyle = PNT(235); x.fillRect(-3, -2, 6, 4);
        poly(x, [[f[0] + .02, -.84 * H], [f[1], -.68 * H], [f[1], .68 * H], [f[0] + .02, .84 * H]], GLS(12), BLK(8), .035, .06); poly(x, [[r[0] - .02, -.8 * H], [r[1] - .02, -.64 * H], [r[1] - .02, .64 * H], [r[0] - .02, .8 * H]], GLS(12), BLK(8), .035, .06); x.fillStyle = BLK(12); x.fillRect(f[0] - .0, -.84 * H, .12, 1.68 * H); line([[f[0] + .06, -.6 * H], [f[0] - .1, .05]], BLK(6), .02); line([[f[0] + .06, .02], [f[0] - .1, .6 * H]], BLK(6), .02);
        for (const s of [-1, 1]) { gap([[f[0] + .14, s * .8 * H], [hl - .4, s * .7 * H], [hl - .16, s * .5 * H]]); line([[f[1] - .05, s * .63 * H], [r[1] + .05, s * .63 * H]], PNT(120), .012); lens([[hl - .42, s * .84 * H], [hl - .16, s * .5 * H], [hl + .1, s * .5 * H], [hl + .1, s * 1.1 * H], [hl - .3, s * 1.1 * H]]); line([[f[0] + .25, s * .35 * H], [hl - .3, s * .28 * H]], PNT(255), .02); } gap([[hl - .13, -.5 * H], [hl - .13, .5 * H]]); if (nk) { gap([[r[0] - .06, -.72 * H], [r[0] - .06, .72 * H]]); for (const s of [-1, 1]) gap([[r[0] - .06, s * .72 * H], [-hl + .06, s * .68 * H]]); }
      });
    });
    const t = new THREE.DataArrayTexture(out, w, h, n * 3); t.format = THREE.RGBAFormat; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; t.userData.keep = true; return CARTX = { t, n };
  };
  const bus = () => {
    const L = [], len = 12, W = 2.55, H = 3.05, hl = 6; rbox(L, len, H - .38, W, .2, '#fff', 0, (H + .38) / 2, 0, 1);
    for (const s of [-1, 1]) {
      box(L, len - .5, 1.02, .03, GL, 0, 2.02, s * (W / 2 + .004), 6); for (let i = 0; i < 8; i++) box(L, .05, 1.02, .02, '#05070a', -5 + i * 1.43, 2.02, s * (W / 2 + .016)); box(L, len - .3, .16, .02, '#2c6b46', 0, 1.28, s * (W / 2 + .008)); box(L, len - .2, .1, .02, '#15181a', 0, .46, s * (W / 2 + .006));
      ell(L, .06, .1, .2, '#b9bfc4', hl - .01, .82, s * .95, 5); box(L, .05, .34, .16, '#4c0d0a', -hl - .005, 1.1, s * 1.08, 2); box(L, .05, .1, .16, '#7a3d0a', -hl - .005, .82, s * 1.08, s < 0 ? 3 : 4); ell(L, .05, .05, .08, '#8a4a0c', hl - .02, .64, s * 1.05, s < 0 ? 3 : 4); rbox(L, .1, .42, .22, .04, '#131415', hl + .16, 2.35, s * 1.42, 0); tube(L, [hl - .05, 2.75, s * 1.15], [hl + .16, 2.55, s * 1.42], .02, '#131415');
      for (const x of [3.35, -2.55]) disc(L, .6, .12, '#060707', x, .5, s * (W / 2 - .045));
    }
    for (const x of [4.75, -.6]) { box(L, 1.25, 2.15, .03, '#0b0e11', x, 1.52, W / 2 + .02, 6); for (const d of [-.62, 0, .62]) box(L, .05, 2.15, .03, '#2d3134', x + d, 1.52, W / 2 + .036); }
    box(L, .04, 1.35, W * .9, GL, hl + .002, 1.95, 0, 6); box(L, .05, .3, 1.5, '#0c0c0c', hl + .006, 2.83, 0); box(L, .03, .17, .9, '#a8701a', hl + .03, 2.83, 0, 5); box(L, .05, .8, W * .78, GL, -hl - .002, 2.2, 0, 6); box(L, .06, .22, W * .96, '#1a1c1e', hl, .5, 0); box(L, .06, .12, .52, '#b79a1c', hl + .02, .5, 0); box(L, .06, .12, .52, '#b79a1c', -hl - .02, .6, 0); rbox(L, 2.4, .26, 1.7, .08, '#b9bab6', -1.4, H + .1, 0, 1);
    return { geo: mergeGeo(L), len, wid: W, wb: 5.9, ox: .4, R: .5, wz: W / 2 - .16, ww: .3, big: 1 };
  };
  const truck = () => {
    const L = [], len = 7.6, W = 2.3, hl = len / 2; rbox(L, 1.75, 1.85, 2.1, .22, '#fff', hl - .95, 1.6, 0, 1); box(L, .06, .78, 1.84, GL, hl - .07, 2.02, 0, 6, .06);
    for (const s of [-1, 1]) {
      box(L, .86, .62, .03, GL, hl - .86, 2.02, s * 1.055, 6); box(L, .012, 1.3, .02, '#08090a', hl - 1.36, 1.6, s * 1.06); box(L, .14, .03, .03, '#111', hl - 1.2, 1.55, s * 1.07); ell(L, .07, .1, .17, '#b9bfc4', hl - .06, 1.0, s * .82, 5); ell(L, .05, .05, .07, '#8a4a0c', hl - .07, .8, s * .9, s < 0 ? 3 : 4); rbox(L, .1, .38, .2, .04, '#131415', hl - .1, 2.05, s * 1.3, 0); tube(L, [hl - .15, 2.3, s * 1.05], [hl - .1, 2.2, s * 1.3], .015, '#131415');
      box(L, .05, .14, .3, '#4c0d0a', -hl - .01, .78, s * .9, 2); box(L, .05, .14, .12, '#7a3d0a', -hl - .01, .78, s * .66, s < 0 ? 3 : 4); box(L, .03, 2.15, 1.08, '#989a97', -hl - .01, 2.08, s * .56); tube(L, [-hl - .04, 1.05, s * .18], [-hl - .04, 3.1, s * .18], .015, '#55585b'); box(L, 2.1, .4, .04, '#4a4d50', -.1, .72, s * 1.05); for (let i = 0; i < 10; i++) box(L, .035, 2.2, .02, '#8f918e', -hl + .35 + i * .54, 2.08, s * (W / 2 + .006));
    }
    box(L, .07, .36, 1.5, '#111315', hl - .06, 1.25, 0); box(L, .16, .26, 2.15, '#2d3033', hl - .06, .62, 0); box(L, .05, .12, .52, '#b79a1c', hl + .03, .62, 0); rbox(L, 5.55, 2.35, W, .05, '#a9aba8', -hl + 2.78, 2.08, 0, 0); box(L, 6.9, .2, .9, '#17191b', -.2, .74, 0); box(L, .1, .12, 2.1, '#2d3033', -hl + .05, .55, 0); box(L, .05, .12, .52, '#b79a1c', -hl - .02, .6, 0);
    return { geo: mergeGeo(L), len, wid: W, wb: 4.3, ox: .45, R: .45, wz: W / 2 - .17, ww: .28, big: 1 };
  };
  const moto = () => {
    const L = [], r = .31, a = .71;
    for (const s of [-1, 1]) {
      tube(L, [a, r, s * .085], [a - .27, .98, s * .085], .024, CHR); tube(L, [-a, r, s * .1], [-.22, .42, s * .1], .026, '#1c1e20'); tube(L, [-.5, .42, s * .12], [-.36, .74, s * .1], .022, '#8a1f1a'); tube(L, [.36, .93, s * .04], [-.12, .52, s * .13], .022, '#1a1b1d'); tube(L, [-.12, .74, s * .1], [-.78, .86, s * .07], .016, '#1a1b1d');
      tube(L, [.42, 1.06, s * .1], [.34, 1.1, s * .37], .013, '#15161a'); tube(L, [.345, 1.1, s * .26], [.325, 1.105, s * .39], .019, '#0b0b0c'); tube(L, [.36, 1.1, s * .25], [.33, 1.27, s * .33], .007, '#15161a'); ell(L, .02, .045, .07, '#1a1d20', .33, 1.3, s * .35, 6); ell(L, .03, .022, .022, '#8a4a0c', .5, .9, s * .17, s < 0 ? 3 : 4); ell(L, .03, .02, .02, '#8a4a0c', -.82, .78, s * .13, s < 0 ? 3 : 4); tube(L, [-.02, .33, s * .12], [-.02, .33, s * .24], .014, '#55585b');
    }
    rbox(L, .44, .28, .3, .07, '#2b2d30', -.02, .4, 0, 0); ell(L, .12, .12, .17, '#3b3e42', .06, .4, 0); for (let i = 0; i < 6; i++) box(L, .2, .014, .24, '#54585c', .09 + i * .012, .56 + i * .032, 0, 0, -.35); rbox(L, .22, .09, .24, .03, '#1d1f21', .17, .77, 0, 0, -.35);
    box(L, .035, .22, .24, '#141517', .34, .62, 0, 0, -.3); tube(L, [.28, .6, .06], [.2, .27, .1], .02, '#8b7a63'); tube(L, [.2, .27, .1], [-.3, .3, .15], .022, '#8b7a63'); tube(L, [-.3, .32, .16], [-.72, .5, .19], .05, '#3c3f42', 0, .055, 12);
    ell(L, .27, .145, .155, '#fff', .13, .88, 0, 1, -.1); ell(L, .2, .09, .13, '#fff', -.04, .83, 0, 1, .1); rbox(L, .46, .075, .23, .03, '#101112', -.3, .83, 0, 0, .04); rbox(L, .28, .08, .17, .03, '#101112', -.6, .9, 0, 0, -.14); rbox(L, .34, .09, .15, .035, '#fff', -.68, .84, 0, 1, -.16); box(L, .03, .05, .11, '#4c0d0a', -.86, .88, 0, 2); tube(L, [-.78, .8, 0], [-.93, .55, 0], .012, K); box(L, .01, .12, .17, '#b79a1c', -.94, .55, 0, 0, -.2);
    ell(L, .075, .09, .09, '#1a1b1d', .5, .95, 0); ell(L, .03, .075, .075, '#c5cacd', .56, .95, 0, 5); rbox(L, .05, .07, .13, .015, '#0b0c0d', .42, 1.1, 0);
    const fen = (x, R, a0, a1) => { for (let i = 0; i < 7; i++) { const t = a0 + (a1 - a0) * (i + .5) / 7; box(L, .022, R * Math.abs(a1 - a0) / 7 * 1.12, .13, '#15171a', x + Math.cos(t) * R, r + Math.sin(t) * R, 0, 0, t); } }; fen(a, r + .035, .6, 2.6); fen(-a, r + .05, .9, 2.3);
    return { geo: mergeGeo(L), len: 2.1, wid: .78, wb: a * 2, R: r, wz: 0, ww: .13, two: 1 };
  };
  const scoot = () => {
    const L = [], r = .235, a = .64; rbox(L, .085, .62, .42, .04, '#fff', .43, .63, 0, 1, .22); ell(L, .13, .2, .15, '#fff', .5, .62, 0, 1, .22); rbox(L, .1, .4, .13, .04, '#17181a', .35, .72, 0, 0, .22); rbox(L, .5, .07, .36, .03, '#1b1d1f', .1, .3, 0); box(L, .46, .09, .3, '#fff', .1, .235, 0, 1);
    rbox(L, .72, .34, .34, .12, '#fff', -.45, .58, 0, 1, -.1); ell(L, .3, .15, .19, '#fff', -.68, .66, 0, 1, -.18); rbox(L, .66, .1, .29, .045, '#121314', -.42, .81, 0, 0, -.05); rbox(L, .26, .28, .28, .05, '#1b1d1f', -.16, .48, 0); rbox(L, .34, .2, .2, .05, '#3b3e42', -.5, .3, 0); tube(L, [-.4, .26, .15], [-.78, .34, .17], .045, '#2d3033', 0, .05, 12); rbox(L, .17, .13, .26, .05, '#fff', .34, 1.0, 0, 1); ell(L, .035, .055, .1, '#c5cacd', .425, 1.0, 0, 5);
    for (const s of [-1, 1]) { tube(L, [.32, 1.02, s * .1], [.27, 1.03, s * .34], .014, '#15161a'); tube(L, [.285, 1.03, s * .22], [.265, 1.03, s * .36], .019, '#0b0b0c'); tube(L, [.3, 1.04, s * .2], [.29, 1.24, s * .3], .007, '#15161a'); ell(L, .02, .05, .065, '#1a1d20', .29, 1.27, s * .32, 6); ell(L, .03, .03, .05, '#8a4a0c', .53, .74, s * .14, s < 0 ? 3 : 4); ell(L, .03, .03, .05, '#8a4a0c', -.92, .68, s * .13, s < 0 ? 3 : 4); tube(L, [a, r, s * .07], [.52, .52, s * .06], .018, CHR); }
    box(L, .03, .06, .14, '#4c0d0a', -.955, .72, 0, 2); box(L, .012, .12, .17, '#b79a1c', -.96, .5, 0, 0, -.15); rbox(L, .4, .035, .15, .015, '#fff', a, r * 2 + .045, 0, 1, -.05); rbox(L, .3, .03, .14, .012, '#17181a', -.74, r * 2 + .035, 0, 0, .1); rbox(L, .36, .32, .4, .05, '#1c1e20', -.86, 1.02, 0);
    return { geo: mergeGeo(L), len: 1.9, wid: .72, wb: a * 2, R: r, wz: 0, ww: .12, two: 1 };
  };
  /* הרוכב על האופנוע: אותה דמות אנושית, בתנוחת ישיבה, אפויה לרשת אחת */
  const rider = (col, p) => {
    const g = new THREE.Group(), b = riderBody(g, col); b.set(p); g.updateMatrixWorld(true); const s = b.mesh; s.skeleton.update(); const G = b.lod[1], I = G.index, n = I.count, P = new Float32Array(n * 3), C = new Float32Array(n * 3), U = new Float32Array(n * 2), v = V(0, 0, 0), m = new Map(), ca = G.attributes.color;
    for (let i = 0; i < n; i++) { const k = I.getX(i); let q = m.get(k); if (!q) { s.getVertexPosition(k, v); v.applyMatrix4(s.matrixWorld); m.set(k, q = [v.x, v.y, v.z]); } P.set(q, i * 3); C[i * 3] = ca.getX(k); C[i * 3 + 1] = ca.getY(k); C[i * 3 + 2] = ca.getZ(k); U[i * 2] = 7; }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.setAttribute('uv', new THREE.BufferAttribute(U, 2)); return smoothN(o, .1);
  };
  /* צי ישראלי: רובו לבן, אפור וכסוף */
  const PAL = ['#b4b6b6', '#b4b6b6', '#b4b6b6', '#b4b6b6', '#8f9396', '#8f9396', '#8a8d90', '#54585c', '#54585c', '#3c4045', '#17181a', '#17181a', '#1d2c44', '#2b4a72', '#6e1b18', '#857a68'], MP = ['#17181a', '#17181a', '#7a1b16', '#1f3f6e', '#8a8d90', '#2c2f33', '#b4b6b6'];
  let T = null, MAT = null;
  const types = () => {
    if (T) return T; const t = {
      hatch: { ...shell({ L: 4.02, W: 1.76, hood: .93, belt: .98, roof: 1.48, f: [1.02, .3], r: [-1.82, -1.38], bp: -.12, bp2: -1.02, wb: 2.52, R: .315, c: .2, ty: .9 }), p: .27 },
      sedan: { ...shell({ L: 4.6, W: 1.8, hood: .93, belt: .97, roof: 1.45, f: [1.1, .42], r: [-1.72, -.98], bp: -.1, bp2: -1.06, wb: 2.68, R: .325, c: .15, ty: .86 }), p: .24 },
      suv: { ...shell({ L: 4.5, W: 1.86, hood: 1.06, belt: 1.1, roof: 1.67, f: [1.12, .5], r: [-2.02, -1.66], bp: .02, bp2: -.96, wb: 2.66, R: .36, c: .2, sus: .07, ty: .95, rails: 1, py: .76 }), p: .25 },
      van: { ...shell({ van: 1, tall: 1, box: .75, kh: 1, L: 4.85, W: 1.9, hood: 1.16, belt: 1.15, roof: 1.93, f: [1.55, .92], r: [-2.3, -2.16], bp: .42, bp2: -.78, wb: 3.0, R: .335, c: .12, sus: .03, ty: 1.0, th: .34, py: .7 }), p: .07 },
      truck: { ...truck(), p: .04 }, bus: { ...bus(), p: .05 } };
    if (PEO.ready && PEO.c.rider) {
      t.moto = { ...moto(), p: .04, rider: rider('#2b2f35', { hip: V(-.3, .95, 0), sh: V(-.06, 1.42, 0), wR: V(.3, 1.12, .33), wL: V(.3, 1.12, -.33), fR: V(0, .35, .19), fL: V(0, .35, -.19) }) };
      t.scoot = { ...scoot(), p: .05, rider: rider('#3d4650', { hip: V(-.36, .95, 0), sh: V(-.27, 1.45, 0), wR: V(.23, 1.06, .3), wL: V(.23, 1.06, -.3), fR: V(.2, .36, .13), fL: V(.2, .36, -.13) }) };
    }
    for (const k in t) { const q = t[k]; q.wheel = wheelG(q.R, q.ww, q.big ? 8 : 5, q.two); q.geo.userData.keep = q.wheel.userData.keep = true; } if (t.moto) T = t; return t;
  };
  const mats = () => {
    if (MAT) return MAT; types(); const b = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, metalness: .1, clearcoat: .85, clearcoatRoughness: .1 });
    b.onBeforeCompile = s => { const ct = carTex(); s.uniforms.uCar = { value: ct.t }; s.uniforms.uCS = { value: SPEC.map(q => new THREE.Vector4(q.hl, q.H, 0, 0)) };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFx;varying vec4 vFx;varying float vFl;varying vec3 vLp,vLn;varying float vTy;').replace('#include <color_vertex>', 'vColor=vec3(color);vFl=uv.x;vFx=aFx;vLp=position;vLn=normal;vTy=uv.y;\n#ifdef USE_INSTANCING_COLOR\nif((uv.x>.5&&uv.x<1.5)||uv.x>6.5)vColor*=instanceColor;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vFx;varying float vFl;varying vec3 vLp,vLn;varying float vTy;precision highp sampler2DArray;uniform sampler2DArray uCar;uniform vec4 uCS[${SPEC.length}];float tF,pM,gM,lM,aM;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
 tF=floor(vFl+.5);pM=tF>.5&&tF<1.5?1.:0.;gM=tF>5.5&&tF<6.5?1.:0.;lM=0.;aM=0.;
 if(tF>7.5){int ty=int(vTy+.5);vec4 S=uCS[ty];vec3 n=normalize(vLn);vec2 u;float l;float hx=S.x*2.+.1,hz=S.y*2.+.1;
  if(abs(n.z)>.6){u=vec2(.5+vLp.x/hx,vLp.y*.5);l=0.;}else if(n.x>.4){u=vec2(.25+vLp.z/hz*.5,vLp.y*.5);l=1.;}else if(n.x<-.4){u=vec2(.75+vLp.z/hz*.5,vLp.y*.5);l=1.;}else{u=vec2(.5+vLp.x/hx,.5+vLp.z/hz);l=2.;}
  vec4 c=texture(uCar,vec3(u,float(ty)*3.+l));float k=c.g*1.1;pM=c.r;gM=c.b*(1.-c.r);lM=c.a;aM=lM*step(.86,c.g);
  vec3 lc=vLp.x>0.?mix(vec3(c.g*.75),vec3(.55,.24,.03),aM):mix(vec3(.3,.012,.01)*(.5+c.g),vec3(.5,.17,.02),aM);diffuseColor.rgb=mix(mix(vec3(c.g*c.g*.8),diffuseColor.rgb*k,pM),lc,lM);diffuseColor.rgb*=mix(1.,.82+.18*smoothstep(.2,.7,vLp.y),pM);}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness;if(tF>7.5)roughnessFactor=mix(mix(.5,.3,pM),.05,max(gM,lM));else if(tF>5.5&&tF<6.5)roughnessFactor=.06;else if(tF>6.5)roughnessFactor=.8;else if(tF<.5)roughnessFactor=.55;')
        .replace('#include <emissivemap_fragment>', 'if(tF>7.5){if(lM>.3){if(aM>.3)totalEmissiveRadiance+=vec3(1.,.36,.02)*(vLp.z<0.?vFx.y:vFx.z)*2.;else if(vLp.x>0.)totalEmissiveRadiance+=vec3(1.,.95,.82)*(.06+vFx.w*2.5);else totalEmissiveRadiance+=vec3(1.,.04,.02)*(.04+vFx.x*2.2);}}else if(tF>1.5&&tF<2.5)totalEmissiveRadiance+=vec3(1.,.04,.02)*(.1+vFx.x*2.2);else if(tF>2.5&&tF<3.5)totalEmissiveRadiance+=vec3(1.,.36,.02)*vFx.y*2.;else if(tF>3.5&&tF<4.5)totalEmissiveRadiance+=vec3(1.,.36,.02)*vFx.z*2.;else if(tF>4.5&&tF<5.5)totalEmissiveRadiance+=vec3(1.,.95,.82)*(.3+vFx.w*2.5);')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nif(tF>7.5)material.clearcoat*=max(pM,max(gM,lM));else if(tF<.5||tF>6.5)material.clearcoat=0.;\n#endif')
        /* השתקפות אופק בצבע ובזכוכית: שמיים למעלה, קרקע כהה למטה, קו אופק בהיר; פרנל; לפי עוצמת השמש (בלילה כמעט כלום) */
        .replace('#include <opaque_fragment>', `{float tR=tF>7.5?(gM>.5?6.:1.):tF;if(max(pM,max(gM,lM))>.4){vec3 Vv=normalize(vViewPosition);vec3 Rw=inverseTransformDirection(reflect(-Vv,normal),viewMatrix);float fr=.04+.96*pow(1.-clamp(dot(normal,Vv),0.,1.),5.);
 vec3 env=mix(vec3(.05,.05,.048),vec3(.62,.68,.78),smoothstep(-.02,.06,Rw.y))+vec3(.5,.48,.44)*exp(-pow((Rw.y-.01)/.035,2.));float sk=.15;
 #if NUM_DIR_LIGHTS>0
 sk=clamp(dot(directionalLights[0].color,vec3(.3,.59,.11))/5.5,.03,1.1);
 #endif
 float k=(tR<1.5?.55:.85)*sk;outgoingLight=mix(outgoingLight,env*sk*2.2,clamp(fr*k,0.,.85));}}
#include <opaque_fragment>`);
    };
    b.customProgramCacheKey = () => 'traffic3'; const w = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .15 }); b.userData.keep = w.userData.keep = true; return MAT = { b, w };
  };
  /* טנדר דאבל-קבינה. לא נוסע בתנועה הרגילה, רק בסטורי מוד */
  let PK = null; const pickup = () => { if (PK) return PK; const q = carBody({ L: 5.25, W: 1.86, hood: 1.12, belt: 1.16, roof: 1.79, f: [1.42, .74], r: [-.74, -.6], bp: .3, bp2: -.5, wb: 3.12, R: .37, c: .12, sus: .13, ty: .83, th: .2, py: .56, bed: 1 }); q.wheel = wheelG(q.R, q.ww, 6); return PK = q; };
  return { types, mats, PAL, MP, pickup };
}
