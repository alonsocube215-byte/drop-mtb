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
      hatch: { ...carBody({ L: 4.02, W: 1.76, hood: .93, belt: .98, roof: 1.48, f: [1.02, .3], r: [-1.82, -1.38], bp: -.12, bp2: -1.02, wb: 2.52, R: .315, c: .2, ty: .9 }), p: .27 },
      sedan: { ...carBody({ L: 4.6, W: 1.8, hood: .93, belt: .97, roof: 1.45, f: [1.1, .42], r: [-1.72, -.98], bp: -.1, bp2: -1.06, wb: 2.68, R: .325, c: .15, ty: .86 }), p: .24 },
      suv: { ...carBody({ L: 4.5, W: 1.86, hood: 1.06, belt: 1.1, roof: 1.67, f: [1.12, .5], r: [-2.02, -1.66], bp: .02, bp2: -.96, wb: 2.66, R: .36, c: .2, sus: .07, ty: .95, rails: 1, py: .76 }), p: .25 },
      van: { ...carBody({ L: 4.85, W: 1.9, hood: 1.16, belt: 1.15, roof: 1.93, f: [1.55, .92], r: [-2.3, -2.16], bp: .42, bp2: -.78, wb: 3.0, R: .335, c: .12, sus: .03, ty: 1.0, th: .34, py: .7 }), p: .07 },
      truck: { ...truck(), p: .04 }, bus: { ...bus(), p: .05 } };
    if (PEO.ready && PEO.c.rider) {
      t.moto = { ...moto(), p: .04, rider: rider('#2b2f35', { hip: V(-.3, .95, 0), sh: V(-.06, 1.42, 0), wR: V(.3, 1.12, .33), wL: V(.3, 1.12, -.33), fR: V(0, .35, .19), fL: V(0, .35, -.19) }) };
      t.scoot = { ...scoot(), p: .05, rider: rider('#3d4650', { hip: V(-.36, .95, 0), sh: V(-.27, 1.45, 0), wR: V(.23, 1.06, .3), wL: V(.23, 1.06, -.3), fR: V(.2, .36, .13), fL: V(.2, .36, -.13) }) };
    }
    for (const k in t) { const q = t[k]; q.wheel = wheelG(q.R, q.ww, q.big ? 8 : 5, q.two); q.geo.userData.keep = q.wheel.userData.keep = true; } if (t.moto) T = t; return t;
  };
  const mats = () => {
    if (MAT) return MAT; const b = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, metalness: .1, clearcoat: .85, clearcoatRoughness: .1 });
    b.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFx;varying vec4 vFx;varying float vFl;').replace('#include <color_vertex>', 'vColor=vec3(color);vFl=uv.x;vFx=aFx;\n#ifdef USE_INSTANCING_COLOR\nif((uv.x>.5&&uv.x<1.5)||uv.x>6.5)vColor*=instanceColor;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vFx;varying float vFl;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness;float tF=floor(vFl+.5);if(tF>5.5&&tF<6.5)roughnessFactor=.06;else if(tF>6.5)roughnessFactor=.8;else if(tF<.5)roughnessFactor=.55;')
        .replace('#include <emissivemap_fragment>', 'if(tF>1.5&&tF<2.5)totalEmissiveRadiance+=vec3(1.,.04,.02)*(.1+vFx.x*2.2);else if(tF>2.5&&tF<3.5)totalEmissiveRadiance+=vec3(1.,.36,.02)*vFx.y*2.;else if(tF>3.5&&tF<4.5)totalEmissiveRadiance+=vec3(1.,.36,.02)*vFx.z*2.;else if(tF>4.5&&tF<5.5)totalEmissiveRadiance+=vec3(1.,.95,.82)*(.3+vFx.w*2.5);')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nif(tF<.5||tF>6.5)material.clearcoat=0.;\n#endif')
        /* השתקפות אופק בצבע ובזכוכית: שמיים למעלה, קרקע כהה למטה, קו אופק בהיר; פרנל; לפי עוצמת השמש (בלילה כמעט כלום) */
        .replace('#include <opaque_fragment>', `{float tR=floor(vFl+.5);if((tR>.5&&tR<1.5)||(tR>5.5&&tR<6.5)){vec3 Vv=normalize(vViewPosition);vec3 Rw=inverseTransformDirection(reflect(-Vv,normal),viewMatrix);float fr=.04+.96*pow(1.-clamp(dot(normal,Vv),0.,1.),5.);
 vec3 env=mix(vec3(.05,.05,.048),vec3(.62,.68,.78),smoothstep(-.02,.06,Rw.y))+vec3(.5,.48,.44)*exp(-pow((Rw.y-.01)/.035,2.));float sk=.15;
 #if NUM_DIR_LIGHTS>0
 sk=clamp(dot(directionalLights[0].color,vec3(.3,.59,.11))/3.2,.05,1.2);
 #endif
 float k=(tR<1.5?.55:.85)*sk;outgoingLight=mix(outgoingLight,env*sk*2.2,clamp(fr*k,0.,.85));}}
#include <opaque_fragment>`);
    };
    b.customProgramCacheKey = () => 'traffic2'; const w = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: .15 }); b.userData.keep = w.userData.keep = true; return MAT = { b, w };
  };
  /* טנדר דאבל-קבינה. לא נוסע בתנועה הרגילה, רק בסטורי מוד */
  let PK = null; const pickup = () => { if (PK) return PK; const q = carBody({ L: 5.25, W: 1.86, hood: 1.12, belt: 1.16, roof: 1.79, f: [1.42, .74], r: [-.74, -.6], bp: .3, bp2: -.5, wb: 3.12, R: .37, c: .12, sus: .13, ty: .83, th: .2, py: .56, bed: 1 }); q.wheel = wheelG(q.R, q.ww, 6); return PK = q; };
  return { types, mats, PAL, MP, pickup };
}
