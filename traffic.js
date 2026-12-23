/* תנועה: גרף כבישים עם צמתים אמיתיים (גם באמצע כביש), נתיבים מוחלקים, זכות קדימה, רמזורים, ורכבים שנוצרים סביב הרוכב.
   כל סוג רכב הוא InstancedMesh אחד, ולכן מספר הרכבים כמעט לא משפיע על קריאות הציור. */
import { models } from './traffic-models.js';
export default function (A) {
  const { THREE } = A, TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const { types, mats, PAL, MP, pickup } = models(A);
  /* צבעי תא של משאיות */ const TC = ['#b4b6b6', '#b4b6b6', '#b4b6b6', '#8f9396', '#1d4a86', '#6e1b18', '#9a7418'];

  /* ---------- גרף ---------- */
  const RANK = { trunk: 5, trunk_link: 4, primary: 5, primary_link: 4, secondary: 4, secondary_link: 3, tertiary: 3, tertiary_link: 2, unclassified: 2, road: 2, residential: 1, living_street: 0 };
  const VMAX = { trunk: 18, trunk_link: 12, primary: 16, primary_link: 11, secondary: 13.5, secondary_link: 10, tertiary: 11.5, tertiary_link: 9, unclassified: 10, road: 8, residential: 8.2, living_street: 5 };
  const resample = (P, ds = 1.5) => {
    const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = S[S.length - 1], n = Math.max(1, Math.round(L / ds)), X = [], Z = []; let k = 0;
    for (let i = 0; i <= n; i++) { const s = L * i / n; while (k < P.length - 2 && S[k + 1] < s) k++; const t = (s - S[k]) / (S[k + 1] - S[k] || 1); X.push(P[k][0] + (P[k + 1][0] - P[k][0]) * t); Z.push(P[k][1] + (P[k + 1][1] - P[k][1]) * t); }
    return { X, Z, L, ds: L / n || .01, n };
  };
  const chaikin = P => { const Q = [P[0]]; for (let i = 0; i < P.length - 1; i++) { const [a, b] = P[i], [c, d] = P[i + 1]; Q.push([a * .75 + c * .25, b * .75 + d * .25], [a * .25 + c * .75, b * .25 + d * .75]); } Q.push(P[P.length - 1]); return Q; };
  const dirAt = (q, i) => { i = clamp(i, 0, q.n - 1); const x = q.X[i + 1] - q.X[i], z = q.Z[i + 1] - q.Z[i], l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
  /* מהירות מותרת בכל נקודה לפי העיקול */
  const speeds = (q, cap) => {
    q.V = new Float32Array(q.n + 1).fill(cap);
    for (let i = 1; i < q.n; i++) { const a = Math.max(0, i - 2), b = Math.min(q.n, i + 2), x1 = q.X[i] - q.X[a], z1 = q.Z[i] - q.Z[a], x2 = q.X[b] - q.X[i], z2 = q.Z[b] - q.Z[i], an = Math.abs(Math.atan2(x1 * z2 - z1 * x2, x1 * x2 + z1 * z2)), k = an / (Math.hypot(x1, z1) / 2 + Math.hypot(x2, z2) / 2 || 1); q.V[i] = clamp(Math.min(Math.sqrt(2.1 / (k + 1e-4)), .85 / (k + 1e-4)), 1.1, cap); }
    return q;
  };
  const graph = M => {
    const C = M.C, R = M.carRoads, cnt = new Map(), N = new Map(), lanes = [], pieces = [];
    for (const r of R) r.ids.forEach(i => cnt.set(i, (cnt.get(i) || 0) + 1));
    const node = (id, p) => { let n = N.get(id); if (!n) N.set(id, n = { id, x: p[0], z: p[1], out: [], inn: [], deg: 0, w: 0, occ: new Map(), app: new Set(), sig: null }); return n; };
    const ring = r => r.ow && (C.rb || []).some(([x, z, q]) => r.p.every(p => Math.abs(Math.hypot(p[0] - x, p[1] - z) - q) < 4));
    /* כל כביש נחתך בכל צומת, גם כשרחוב צדדי מתחבר באמצע שלו. רחוב צר מדי לשני כיוונים נשאר בלי תנועה */
    for (const r of R) {
      const ef = r.w - 2 * (r.pk || 0); if (!r.ow && ef < 4.5 || r.ow && ef < 2.9) continue; let a = 0; const rb = ring(r);
      for (let i = 1; i < r.ids.length; i++) if (i === r.ids.length - 1 || cnt.get(r.ids[i]) > 1) { const na = node(r.ids[a], r.p[a]), nb = node(r.ids[i], r.p[i]); na.deg++; nb.deg++; na.w = Math.max(na.w, r.w); nb.w = Math.max(nb.w, r.w); pieces.push({ r, P: r.p.slice(a, i + 1), na, nb, ef, rb }); a = i; }
    }
    for (const { r, P, na, nb, ef, rb } of pieces) {
      let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (len < .5) continue;
      const trim = n => n.deg >= 3 ? Math.min(n.w / 2 + 1.8, len * .36) : n.deg === 2 ? Math.min(3, len * .3) : 0, dirs = r.ow ? [[1, ef >= 7 && !rb ? [-.25, .25] : [0]]] : [[1, [1]], [-1, [1]]], made = [];
      for (const [d, off] of dirs) for (const of of off) {
        const c = resample(d > 0 ? P : [...P].reverse(), 2), o = r.ow ? of * ef : Math.max(ef * .25, 1.12), a = d > 0 ? na : nb, b = d > 0 ? nb : na, T = [];
        for (let i = 0; i <= c.n; i++) { const u = Math.max(0, i - 1), v = Math.min(c.n, i + 1), dx = c.X[v] - c.X[u], dz = c.Z[v] - c.Z[u], l = Math.hypot(dx, dz) || 1; T.push([c.X[i] - dz / l * o, c.Z[i] + dx / l * o]); }
        const full = resample(chaikin(chaikin(T)), 1), s0 = trim(a), s1 = full.L - trim(b), cut = [];
        for (let i = 0; i <= full.n; i++) { const s = i * full.ds; if (s >= s0 && s <= s1) cut.push([full.X[i], full.Z[i]]); }
        if (cut.length < 2) { const k = clamp(full.n >> 1, 0, full.n - 1); cut.length = 0; cut.push([full.X[k], full.Z[k]], [full.X[k + 1], full.Z[k + 1]]); }
        const q = speeds(resample(cut), VMAX[r.t] || 8);
        Object.assign(q, { id: lanes.length, r, a, b, rank: rb ? 9 : RANK[r.t] || 0, off: of, t: r.t, rb, t0: dirAt(q, 0), t1: dirAt(q, q.n - 1), next: [], live: true }); lanes.push(q); made.push(q); a.out.push(q); b.inn.push(q);
      }
      for (const m of made) m.sib = made;
    }
    /* חיבורים בצומת: בלי פרסות ובלי חזרה לאותו כביש */
    for (const n of N.values()) for (const f of n.inn) for (const t of n.out) {
      if (f.sib.includes(t)) continue; const dot = f.t1[0] * t.t0[0] + f.t1[1] * t.t0[1]; if (dot < -.75) continue;
      const two = f.r.ow && f.sib.length > 1; if (t.r.ow && t.sib.length > 1) { if (two) { if (t.off !== f.off && dot > .7) continue; } else if (dot < .8) { const right = f.t1[0] * t.t0[1] - f.t1[1] * t.t0[0] > 0; if (right ? t.off < 0 : t.off > 0) continue; } }
      f.next.push({ to: t, c: null, f });
    }
    /* נתיב שמוביל רק למבוי סתום לא משתתף (כבישים ראשיים שיוצאים מהעיר כן) */
    const edge = l => l.rank >= 4 && l.b.deg === 1; let ch = true;
    while (ch) { ch = false; for (const l of lanes) if (l.live) { l.next = l.next.filter(x => x.to.live); if (!l.next.length && !edge(l)) { l.live = false; ch = true; } } }
    /* צמתים צמודים (כביש עם אי, משולש) מתואמים ביניהם */
    { const J = [...N.values()].filter(n => n.deg >= 3); for (const n of N.values()) n.nb = n.deg >= 3 ? J.filter(m => m !== n && Math.hypot(m.x - n.x, m.z - n.z) < 13) : []; }
    /* רמזורים: אשכולות, שני מופעים לפי כיוון */
    const CL = []; for (const [x, z] of C.signals || []) { let c = CL.find(q => q.P.some(p => Math.hypot(p[0] - x, p[1] - z) < 42)); if (!c) CL.push(c = { P: [], t: CL.length * 17.3 % 38, ax: 0 }); c.P.push([x, z]); }
    for (const c of CL) { let best = -1; for (const n of N.values()) if (n.deg >= 3 && c.P.some(p => Math.hypot(p[0] - n.x, p[1] - n.z) < 20)) { n.sig = c; for (const l of n.inn) if (l.rank > best && !l.rb) { best = l.rank; c.ax = Math.atan2(l.t1[1], l.t1[0]); } } }
    return { N, lanes: lanes.filter(l => l.live), byId: lanes, all: lanes.length, CL };
  };
  const phase = (c, t) => { const u = (t + c.t) % 38; return u < 16 ? [2, 0] : u < 18.5 ? [1, 0] : u < 20 ? [0, 0] : u < 33.5 ? [0, 2] : u < 36 ? [0, 1] : [0, 0]; };
  const axis = (c, dx, dz) => Math.abs(Math.cos(Math.atan2(dz, dx) - c.ax)) > .707 ? 0 : 1;
  /* עקומה חלקה בתוך הצומת */
  const connect = x => {
    if (x.c) return x.c; const { f, to } = x, p = [f.X[f.n], f.Z[f.n]], q = [to.X[0], to.Z[0]], d = Math.hypot(q[0] - p[0], q[1] - p[1]), dt = f.t1[0] * to.t0[0] + f.t1[1] * to.t0[1], k = d * (.36 + .1 * (1 - dt)), a = [p[0] + f.t1[0] * k, p[1] + f.t1[1] * k], b = [q[0] - to.t0[0] * k, q[1] - to.t0[1] * k], P = [], n = Math.max(2, Math.ceil(d));
    for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; P.push([0, 1].map(j => u * u * u * p[j] + 3 * u * u * t * a[j] + 3 * u * t * t * b[j] + t * t * t * q[j])); }
    const c = speeds(resample(P, 1), Math.min(VMAX[f.t] || 8, VMAX[to.t] || 8)), cr = f.t1[0] * to.t0[1] - f.t1[1] * to.t0[0];
    return x.c = Object.assign(c, { conn: true, node: f.b, f, to, turn: to.rb ? 0 : f.rb ? 1 : dt > .85 ? 0 : cr > 0 ? 1 : -1, conf: new Map() });
  };
  const conflict = (a, b) => { if (a === b || a.f === b.f) return false; let r = a.conf.get(b); if (r !== undefined) return r; r = false; for (let i = 0; i <= a.n && !r; i++) for (let j = 0; j <= b.n; j++) if ((a.X[i] - b.X[j]) ** 2 + (a.Z[i] - b.Z[j]) ** 2 < 5) { r = true; break; } a.conf.set(b, r); b.conf.set(a, r); return r; };

  /* ---------- העולם ---------- */
  const build = (W, sc, M) => {
    const T = types(), m = mats(), G = graph(M), D = { G, V: [], im: {}, t: 0, near: [], nw: 0, nt: 0, want: 0, M };
    const im = (g, mt, n, col) => { const q = new THREE.InstancedMesh(g, mt, n); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); q.frustumCulled = false; q.castShadow = q.receiveShadow = true; q.count = 0; q.userData.dyn = true; if (col) { q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); const f = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); f.setUsage(THREE.DynamicDrawUsage); q.userData.fx = f; } sc.add(q); return q; };
    const cl = g => { const c = new THREE.BufferGeometry(); for (const a in g.attributes) c.setAttribute(a, g.attributes[a]); c.setIndex(g.index); return c; };
    for (const k in T) { const t = T[k], n = t.big ? 14 : t.two ? 16 : 60, g = cl(t.geo), I = D.im[k] = { b: im(g, m.b, n, 1), w: im(t.wheel, m.w, n * (t.two ? 2 : 4)), n }; g.setAttribute('aFx', I.b.userData.fx); if (t.rider) { const r = cl(t.rider); I.r = im(r, m.b, n, 1); r.setAttribute('aFx', I.r.userData.fx); } }
    /* פנסי הרמזורים מתחלפים באמת */
    if (M.sigL && M.sigL.length) {
      const L = M.sigL, q = D.lamp = im(new THREE.CircleGeometry(.095, 14), new THREE.MeshBasicMaterial({ color: '#fff' }), L.length * 3, 1), o = new THREE.Object3D(); q.castShadow = false; q.count = L.length * 3;
      D.sig = L.map((p, i) => { let c = null, bd = 60; for (const x of G.CL) for (const s of x.P) { const d = Math.hypot(s[0] - p.x, s[1] - p.z); if (d < bd) { bd = d; c = x; } } const fx = Math.sin(p.ry), fz = Math.cos(p.ry); for (let j = 0; j < 3; j++) { o.position.set(p.x + fx * .232, p.y + 3.6 - j * .3, p.z + fz * .232); o.rotation.set(0, p.ry, 0); o.updateMatrix(); q.setMatrixAt(i * 3 + j, o.matrix); } return { c, a: c ? axis(c, fx, fz) : 0, s: -1 }; }); q.instanceMatrix.needsUpdate = true;
    }
    W.traffic = D; W.vehicles = D.V; return D;
  };
  const pick = (D, big) => { const T = types(), n = {}; for (const v of D.V) if (v.on) n[v.t] = (n[v.t] || 0) + 1; const K = Object.keys(T).filter(k => (big || !T[k].big) && (n[k] || 0) < D.im[k].n); let s = 0; for (const k of K) s += T[k].p; let u = Math.random() * s; for (const k of K) if ((u -= T[k].p) < 0) return k; return 'hatch'; };
  const choose = (v, l) => { if (!l.next.length) return null; let s = 0; const w = l.next.map(x => { let q = .25 + Math.min(5, x.to.rank); if (v.big && x.to.rank < 2) q = .02; if (x.to.shut) q = 1e-6; if (l.t1[0] * x.to.t0[0] + l.t1[1] * x.to.t0[1] > .8) q *= 1.7; s += q; return q; }); let u = Math.random() * s; for (let i = 0; i < w.length; i++) if ((u -= w[i]) < 0) return l.next[i]; return l.next[0]; };
  const extend = v => { let l = v.q[v.q.length - 1]; while (v.q.length < 7) { const x = choose(v, l); if (!x) { v.end = true; break; } v.q.push(connect(x), x.to); l = x.to; } };
  /* נקודה על המסלול, s נמדד מתחילת q[0] */
  let MB = () => 0; const p1 = { x: 0, z: 0, y: 0 }, p2 = { x: 0, z: 0, y: 0 }, p3 = { x: 0, z: 0 }, p4 = { x: 0, z: 0 };
  const at = (v, s, o) => {
    let i = 0; const Q = v.q; while (i < Q.length - 1 && s > Q[i].L) { s -= Q[i].L; i++; } const q = Q[i], k = clamp(s / q.ds, 0, q.n), a = Math.min(q.n - 1, k | 0), t = k - a;
    o.x = q.X[a] + (q.X[a + 1] - q.X[a]) * t; o.z = q.Z[a] + (q.Z[a + 1] - q.Z[a]) * t; if (s < 0) { const d = dirAt(q, 0); o.x += d[0] * s; o.z += d[1] * s; }
    if (o.y !== undefined) { if (!q.Y) q.Y = new Float32Array(q.n + 1).fill(NaN); for (const j of [a, a + 1]) if (q.Y[j] !== q.Y[j]) q.Y[j] = MB(q.X[j], q.Z[j]); o.y = q.Y[a] + (q.Y[a + 1] - q.Y[a]) * t; } return o;
  };
  const free = v => { for (const n of v.res) n.occ.delete(v); v.res.clear(); if (v.ap) { v.ap.app.delete(v); v.ap = null; } }, gone = v => { free(v); v.on = false; v.g.position.set(1e6, 0, 1e6); };
  const paint = v => { const c = v.ci, L = v.T.two ? MP : v.t === 'truck' ? TC : v.big ? ['#b4b6b6'] : PAL; v.col = new THREE.Color(L[c % L.length]); v.rc = new THREE.Color(PAL[4 + (c * 7 % 991) % (PAL.length - 4)]).multiplyScalar(1.5).lerp(new THREE.Color('#fff'), .45); };
  const reset = { end: false, wait: 0, pat: 0, last: -1, br: 0, ln: 0, spin: 0, st: 0, hd: undefined, tgt: undefined, block: null, blink: 0, lo: 0, lb: 0, loT: 0, yl: 0, ds: 0, rm: null, hk: 0 };
  const place = (D, v, px, pz, fx, fz, close) => {
    free(v);
    for (let k = 0; k < 14; k++) {
      if (!D.near.length) return false; let u = Math.random() * D.nw, l = D.near[0]; for (const q of D.near) if ((u -= q.w) < 0) { l = q; break; } l = l.l;
      const s = Math.random() * l.L, i = clamp(s / l.ds | 0, 0, l.n), x = l.X[i], z = l.Z[i], dx = x - px, dz = z - pz, d = Math.hypot(dx, dz); if (d < (close ? 28 : 95) || d > 400) continue; if (D.zone && Math.hypot(x - D.zone[0], z - D.zone[1]) < D.zone[2]) continue; if (!close && d < 210 && (dx * fx + dz * fz) / d > .35) continue;
      const t = pick(D, l.rank >= 3), T = types()[t]; if (l.L < T.len * .5) continue; let ok = true; for (const o of D.V) if (o !== v && o.on && Math.hypot(o.g.position.x - x, o.g.position.z - z) < (o.T.len + T.len) / 2 + 7) { ok = false; break; } if (!ok) continue;
      Object.assign(v, reset, { on: true, t, T, big: !!T.big, q: [l], s, lane: l, ls: s });
      v.vf = .86 + Math.random() * .26; v.acc = v.big ? 1.1 : T.two ? 2.6 : 1.9; v.ci = Math.random() * 1000 | 0; paint(v);
      extend(v); v.spd = Math.min(l.V[i], 8) * .7; v.g.position.set(x, MB(x, z), z); const w = dirAt(l, i); v.fx = w[0]; v.fz = w[1]; return true;
    }
    return false;
  };

  /* כמה תנועה בכל סוג שכונה. באזור התעשייה לפי שעות העבודה */ const AREA = { old: 1.15, new: 1, towers: 1.15, villa: .55, ind: 1 };
  /* החלטת מהירות (כ-15 פעם בשנייה לכל רכב) */
  const think = (D, v, av) => {
    const T = v.T, half = T.len / 2, B = v.big ? 1.8 : 2.4, brk = v.spd * v.spd / (2 * B), look = brk + 9 + v.spd * .5; let tgt = 30, i = 0, s = v.s; while (i < v.q.length - 1 && s > v.q[i].L) { s -= v.q[i].L; i++; }
    /* עיקולים קדימה */
    { let d = -s, j = i; while (j < v.q.length && d < look) { const q = v.q[j]; for (let k = Math.max(0, Math.ceil(-d / q.ds)); k <= q.n; k++) { const e = d + k * q.ds; if (e > look) break; const l = Math.sqrt((q.V[k] * v.vf) ** 2 + 2 * B * .8 * Math.max(0, e)); if (l < tgt) tgt = l; } d += q.L; j++; } }
    const stop = e => { const l = e <= .25 ? 0 : Math.sqrt(2 * B * .75 * (e - .25)); if (l < tgt) tgt = l; }; v.blink = v.q[i].conn ? v.q[i].turn : 0;
    /* צמתים: תופסים מקום לפני שנכנסים. רמזור, זכות קדימה לפי סוג הכביש, וכיכר קודמת לכולם */
    let d = -s, seen = 0;
    for (let j = i; j < v.q.length && d < look + half + 4; j++) {
      const q = v.q[j];
      if (q.conn) {
        const n = q.node, e = d - half;
        if (n.deg >= 3 && !n.occ.has(v) && e > -1.5) {
          if (e < 32 && !seen && q.turn) v.blink = q.turn; if (!seen++) { if (v.ap !== n) { if (v.ap) v.ap.app.delete(v); v.ap = n; n.app.add(v); } v.eta = e / Math.max(2, v.spd); v.apc = q; }
          let ok = !(n.shut && Math.hypot(n.x - D.lx, n.z - D.lz) < 60); const inner = q.f.L < 26 && q.f.a.sig && q.f.a.sig === n.sig; if (n.sig && !inner) { const ph = phase(n.sig, D.ck)[axis(n.sig, q.f.t1[0], q.f.t1[1])]; if (ph === 0 || ph === 1 && e > brk) ok = false; }
          if (ok) for (const [, c] of n.occ) if (conflict(c, q)) { ok = false; break; }
          if (ok && v.pat < 2.5) for (const m of n.nb) { for (const [u, c] of m.occ) if (u !== v && u.spd > .6 && conflict(c, q)) { ok = false; break; } if (!ok) break; }
          const pr = c => c.f.rank * 2 + (c.turn === -1 ? 0 : 1), my = pr(q);
          if (ok && v.pat < 9) for (const u of n.app) { if (u === v || !u.apc || u.apc.node !== n || u.eta > 3.6) continue; const ur = pr(u.apc); if ((ur > my || ur === my && u.pat > v.pat + .5) && conflict(u.apc, q)) { if (n.sig && phase(n.sig, D.ck)[axis(n.sig, u.apc.f.t1[0], u.apc.f.t1[1])] === 0) continue; ok = false; break; } }
          /* לא נכנסים לצומת אם אין מקום לצאת ממנו */
          if (ok && v.pat < 7 && !q.to.rb) for (const u of D.V) if (u !== v && u.on && u.spd < 1.2 && u.lane === q.to && u.ls - u.T.len / 2 < T.len + 2.5) { ok = false; break; }
          if (ok) { if (e < brk + 7) { n.occ.set(v, q); v.res.add(n); if (v.ap === n) { n.app.delete(v); v.ap = null; } } } else { stop(e - .6); break; }
        }
      }
      d += q.L;
    }
    /* מי לפניי על המסלול שלי */
    const X = v.g.position.x, Z = v.g.position.z, reach = Math.min(36, look + half + 3), N = [];
    for (const u of D.V) { if (u === v || !u.on) continue; const dx = u.g.position.x - X, dz = u.g.position.z - Z, r = reach + u.T.len / 2; if (dx * dx + dz * dz > r * r || dx * v.fx + dz * v.fz < -1) continue; const dot = u.fx * v.fx + u.fz * v.fz; if (dot < -.6) continue; const e = Math.max(0, u.T.len / 2 - u.T.wid / 2); for (const k of u.big ? [-1, -.5, 0, .5, 1] : [-1, 0, 1]) N.push([u.g.position.x + u.fx * e * k, u.g.position.z + u.fz * e * k, u.T.wid / 2, Math.max(0, u.spd * dot), u, dot, 0]); }
    /* רוכב אופניים לפניי: אם הדרך ממול פנויה עוקפים ברווח בטוח, ואם לא נשארים מאחוריו */
    let lt = 0; if (!T.two && !v.q[i].conn && !v.q[i].rb) { const ln = v.q[i], ef = ln.r.w - 2 * (ln.r.pk || 0), mx = (ln.r.ow ? ln.off * ef + ef / 2 : ef * .75) - T.wid / 2 - .15; let al = 0, la = 0, bd = 1e9; for (const a of av) { if (!a.bk || a.vx * v.fx + a.vz * v.fz < .9) continue; const dx = a.x - X, dz = a.z - Z, l1 = dx * v.fx + dz * v.fz, l2 = -dx * v.fz + dz * v.fx; if (l1 < -half - 2.4 || l1 > 32 || Math.abs(l2 - v.lo) > 7 || l1 > bd) continue; /* המרחק הצידי נמדד מהנתיב ולא מהרכב, אחרת הסטייה של הרכב עצמו מבלבלת אותו */ at(v, v.s + l1, p3); at(v, v.s + l1 + 1, p4); const ux = p4.x - p3.x, uz = p4.z - p3.z, ul = Math.hypot(ux, uz) || 1, q = (-(a.x - p3.x) * uz + (a.z - p3.z) * ux) / ul; if (Math.abs(q) > 3.2) continue; bd = al = l1; la = q; }
      if (bd < 1e8) { const nd = T.wid / 2 + 1.4 - la, bes = al < half + 2.5 && v.lo > .5, go = !bes && v.lo > .4 && v.loT > .4; let ok = nd > .05 && nd <= mx && (bes || ln.L - s > al + (go ? 9 : 20) && v.spd > 1.5); if (ok) for (const u of D.V) { if (u === v || !u.on) continue; const dx = u.g.position.x - X, dz = u.g.position.z - Z, l1 = dx * v.fx + dz * v.fz, l2 = -dx * v.fz + dz * v.fx; if (Math.abs(l2) > 6) continue; const dt1 = u.fx * v.fx + u.fz * v.fz; if (dt1 < -.5 ? l1 > -3 && l1 < (bes ? 16 : go ? 18 : 28) + (v.spd + u.spd) * (bes ? 1 : go ? 1.7 : 3) : l2 < -1 && l1 > -11 && l1 < 9 || !bes && l1 > al && l1 < al + 9 && Math.abs(l2) < 2) { ok = false; break; } } if (ok) lt = nd; } } v.loT = lt;
    for (const a of av) { const dx = a.x - X, dz = a.z - Z; if (dx * dx + dz * dz > reach * reach) continue; const l1 = dx * v.fx + dz * v.fz; if (a.yl) { /* הולך רגל שמחכה לחצות */ if (l1 < 1 || (v.id * 37 + a.yl) % 10 > 7 || v.yl !== a.yl && l1 < v.spd * v.spd / 4.4 + half + 2.5) continue; v.yl = a.yl; N.push([a.x, a.z, a.r, 0, null, 1, 1]); continue; } if (l1 > 0) N.push([a.x, a.z, a.r, Math.max(0, (a.vx || 0) * v.fx + (a.vz || 0) * v.fz), null, 1, a.soft]); }
    v.block = null;
    if (N.length) {
      let g = 1e9, b = null;
      for (let d = half; d < reach && g > 1e8; d += 1) { at(v, v.s + d, p3); if (v.lo || lt) { const l = v.lo + (lt - v.lo) * Math.min(1, d / 10); p3.x += v.fz * l; p3.z -= v.fx * l; } for (const n of N) { if (n[6] && v.pat > 7) continue; const r = T.wid / 2 + n[2] + .22; if ((n[0] - p3.x) ** 2 + (n[1] - p3.z) ** 2 < r * r) { /* שני רכבים שחוסמים זה את זה: אחד מהם ממשיך */if (n[4] && n[4].block === v && n[5] < .5 && v.id < n[4].id) continue; g = d - half; b = n; break; } } }
      if (b) { v.block = b[4]; const e = g - (T.two ? 1.2 : 1.9) - v.spd * .35, l = Math.sqrt(b[3] * b[3] + 2 * B * .7 * Math.max(0, e)); tgt = Math.min(tgt, e <= 0 ? b[3] * .8 : l); }
    }
    v.tgt = tgt;
  };

  const mt = new THREE.Matrix4(), mw = new THREE.Matrix4(), mr = new THREE.Matrix4(), eu = new THREE.Euler(), FR = new THREE.Frustum(), FM = new THREE.Matrix4(), sp = new THREE.Sphere(V(0, 0, 0), 4), cc = ['#ff2a1a', '#ffb020', '#25e07a', '#0b0b0c'].map(c => new THREE.Color(c));
  const step = (W, dt, o, X) => {
    const D = W.traffic; if (!D) return; MB = (x, z) => D.M.base(x, z, true); dt = Math.min(dt, .05); D.t += dt; D.ck = X.clk ? X.clk % 38e4 : D.t; const cam = X.cam; cam.updateMatrixWorld();
    const e = cam.matrixWorld.elements, cl = Math.hypot(e[8], e[10]) || 1, fx = -e[8] / cl, fz = -e[10] / cl, px = o.x, pz = o.z;
    /* מרוץ: הדרך סגורה לתנועה, ורכבים רק חוצים אותה בצמתים */
    if ((X.shut || null) !== (D.shut || null)) { D.shut = X.shut || null; D.nt = 0; for (const l of D.G.lanes) l.shut = false; if (D.shut) { const P = D.shut.P; for (const l of D.G.lanes) { let k = 0, n = 0; for (let i = 0; i <= l.n; i += 3) { n++; for (let j = 0; j < P.length; j += 2) if (Math.abs(P[j][0] - l.X[i]) < 7 && Math.hypot(P[j][0] - l.X[i], P[j][1] - l.Z[i]) < 7) { k++; break; } } l.shut = k / n > .5 || l.L * k / n > 40; } for (const v of D.V) if (v.on && v.q.some(q => q.shut)) gone(v); } for (const n of D.G.N.values()) { n.shut = false; if (D.shut) for (const p of D.shut.P) if (Math.abs(p[0] - n.x) < 9 && Math.abs(p[1] - n.z) < 9) { n.shut = true; break; } } }
    /* קפיצה למקום אחר (שיגור, תחילת משימה): מציבים תנועה גם קרוב */
    if (X.clear) { for (const v of D.V) if (v.on && Math.hypot(v.g.position.x - X.clear.x, v.g.position.z - X.clear.z) < X.clear.r) gone(v); X.clear = null; }
    const jump = D.lx === undefined || Math.hypot(px - D.lx, pz - D.lz) > 60; D.lx = px; D.lz = pz; D.nt -= dt;
    if (jump || D.nt <= 0) { D.nt = 1; const L = []; let w = 0, tot = 0; for (const l of D.G.lanes) { if (l.shut) continue; const m = l.n >> 1, d = Math.hypot(l.X[m] - px, l.Z[m] - pz) - l.L / 2; if (d > 390) continue; if (l.ar === undefined) l.ar = A.area ? A.area(l.X[m], l.Z[m]) : 'new'; const af = l.ar === 'ind' ? X.ind ?? 1 : AREA[l.ar] ?? 1, k = l.L * (.35 + Math.min(5, l.rank) * .42) * (l.rb ? .3 : 1) * af; L.push({ l, w: k }); w += k; tot += l.L * Math.min(1, .3 + l.rank * .25) * (l.rank > 2 ? Math.max(af, .8) : af); } D.near = L; D.nw = w; D.want = Math.round(clamp(tot / 60, 0, X.max) * X.dens); }
    if (jump) for (const v of D.V) if (v.on && Math.hypot(v.g.position.x - px, v.g.position.z - pz) > 420) gone(v);
    while (D.V.length < D.want) D.V.push({ id: D.V.length, g: new THREE.Object3D(), on: false, res: new Set(), spd: 0, pat: 0, k: D.V.length % 4 });
    let on = 0, tries = jump ? 400 : 2; for (const v of D.V) if (v.on) on++; for (const v of D.V) { if (v.on || on >= D.want || !tries) continue; tries--; if (place(D, v, px, pz, fx, fz, jump)) on++; else gone(v); }
    /* התנועה דלילה יותר עכשיו (לילה): מי שרחוק ומאחור יורד מהכביש */if (on > D.want + 3 && (D.tk = (D.tk || 0) + 1) % 8 === 0) for (const v of D.V) { if (!v.on) continue; const p = v.g.position, dx = p.x - px, dz = p.z - pz, d = Math.hypot(dx, dz); if (d > 260 || d > 110 && dx * fx + dz * fz < -20) { gone(v); on--; break; } } D.on = on;
    D.f = (D.f || 0) + 1; FM.copy(cam.matrixWorld).invert().premultiply(cam.projectionMatrix); FR.setFromProjectionMatrix(FM); const I = D.im; for (const k in I) { I[k].i = 0; I[k].j = 0; } const bl = D.t % .8 < .42 ? 1 : 0;
    if (D.zone && D.t - D.zt > 4) release(W);
    for (const v of D.V) {
      if (!v.on) continue; if (D.zone) { if (v.rm) { if (D.t - v.rt > 2.5) { v.rm = null; } } else if ((D.f + v.k) % 8 === 0) { const p = v.g.position, a = p.x - px, b = p.z - pz, d = Math.hypot(a, b); if (Math.hypot(p.x - D.zone[0], p.z - D.zone[1]) < D.zone[2] && (d > 130 || (a * fx + b * fz) / (d || 1) < .3 && d > 14)) { gone(v); continue; } } } const T = v.T, P = v.g.position; if ((D.f + v.id) % (v.dd > 160 ? 8 : 4) === 0 || v.tgt === undefined) think(D, v, X.avoid); let tgt = v.tgt; if (v.yq > .75) tgt = Math.min(tgt, Math.max(1, v.spd * .75 / v.yq)); if (v.wait > 0) { v.wait -= dt; tgt = 0; } if (v.pat > 3.2 && v.pat < 20 && !v.block && !v.ap && D.t > (v.hk || 0) && X.horn) { const p = v.g.position, a = (px - p.x) * v.fx + (pz - p.z) * v.fz; if (a > 0 && a < 9 && Math.abs(-(px - p.x) * v.fz + (pz - p.z) * v.fx) < 1.7) X.horn(p.x, p.y + 1, p.z); v.hk = D.t + 5 + v.id % 5; }
      /* אוטובוס עוצר בתחנות */
      if (v.t === 'bus' && v.wait <= 0 && D.M.stops) for (let i = 0; i < D.M.stops.length; i++) { const st = D.M.stops[i]; if (i !== v.last && Math.abs(st.x - P.x) < 11 && Math.abs(st.z - P.z) < 11 && Math.hypot(st.x - P.x - v.fx * 4, st.z - P.z - v.fz * 4) < 6) { tgt = 0; if (v.spd < .2) { v.wait = 5; v.last = i; } break; } }
      const ac = tgt > v.spd ? Math.min(v.acc * (1 - v.spd / 24), (tgt - v.spd) / (dt || 1)) : Math.max(tgt < .1 && v.spd > 5 ? -6.5 : -4.5, (tgt - v.spd) / (dt || 1));
      v.spd = Math.max(0, v.spd + ac * dt); v.br += ((ac < -.7 || v.spd < .25 ? 1 : 0) - v.br) * Math.min(1, dt * 12); v.s += v.spd * dt; v.spin -= v.spd / T.R * dt; v.pat = v.spd < .3 && v.wait <= 0 ? v.pat + dt : Math.max(0, v.pat - dt * 4); const d = v.dd = Math.hypot(P.x - px, P.z - pz);
      while (v.q.length > 3 && v.s > v.q[0].L + T.len + 3) v.s -= v.q.shift().L; if (v.q.length < 5 && !v.end) extend(v);
      /* משחררים את הצומת רק אחרי שהזנב יצא ממנו */
      if (v.res.size) { let acc = 0; const keep = new Set(); for (const q of v.q) { if (q.conn && v.s - T.len / 2 < acc + q.L + .5) keep.add(q.node); acc += q.L; } for (const n of v.res) if (!keep.has(n)) { n.occ.delete(v); v.res.delete(n); } }
      { let s = v.s, i = 0; while (i < v.q.length - 1 && s > v.q[i].L) { s -= v.q[i].L; i++; } v.lane = v.q[i]; v.ls = s; if (v.end && i === v.q.length - 1 && s > v.q[i].L - 1) { gone(v); continue; } }
      const seen = d < 240 && ((P.x - px) * fx + (P.z - pz) * fz) / (d || 1) > .2; if (d > 450 || v.pat > 45 && d > 60 && !seen || v.pat > 22 && d > 150 && !(v.ap && v.ap.sig)) { gone(v); continue; }
      /* מיקום לפי שני הסרנים: הכיוון משתנה ברצף, כמו רכב אמיתי */
      if (v.ds) { const k = v.ds * Math.min(1, dt * 1.6); v.s = Math.max(0, v.s + k); v.ds = Math.abs(v.ds) < .05 ? 0 : v.ds - k; } { const m = 1.25 * dt * Math.min(1, v.spd / 4); v.lo += clamp((v.loT || 0) - v.lo, -m, m); v.lb += (v.lo - v.lb) * Math.min(1, dt * v.spd / T.wb); } at(v, v.s + T.wb / 2, p1); at(v, v.s - T.wb / 2, p2); if (v.lo || v.lb) { p1.x += v.fz * v.lo; p1.z -= v.fx * v.lo; p2.x += v.fz * v.lb; p2.z -= v.fx * v.lb; } const dx = p1.x - p2.x, dz = p1.z - p2.z, l = Math.hypot(dx, dz) || 1; v.fx = dx / l; v.fz = dz / l; let yaw = -Math.atan2(dz, dx), yr = v.hd === undefined ? 0 : yaw - v.hd; if (yr > Math.PI) yr -= TAU; if (yr < -Math.PI) yr += TAU; if (v.hd !== undefined) { yr = clamp(yr, -1.25 * dt, 1.25 * dt); yaw = v.hd + yr; if (yaw > Math.PI) yaw -= TAU; if (yaw < -Math.PI) yaw += TAU; } v.hd = yaw; v.fx = Math.cos(yaw); v.fz = -Math.sin(yaw); yr = dt > 0 ? yr / dt : 0; v.yr = yr; v.yq = Math.abs(yr);
      const ox = T.ox || 0; P.set((p1.x + p2.x) / 2 - v.fx * ox, (p1.y + p2.y) / 2 + .05, (p1.z + p2.z) / 2 - v.fz * ox); v.ln += ((T.two ? clamp(-Math.atan(v.spd * yr / 9.8), -.6, .6) : clamp(v.spd * yr * .006, -.035, .035)) - v.ln) * Math.min(1, dt * 5); v.st += (clamp(v.spd > .4 ? yr * T.wb / v.spd : v.st, -.55, .55) - v.st) * Math.min(1, dt * 8);
      /* מסלול סגור: רכב שנתקע על הדרך לפני הרוכב מפנה אותה כל עוד הוא רחוק */
      if (D.shut && v.spd < 2.5 && d > 38 && d < 140 && (D.f + v.k) % 16 === 0 && D.shut.P.some(p => Math.abs(p[0] - P.x) < 4.5 && Math.abs(p[1] - P.z) < 4.5)) { gone(v); continue; }
      X.hit(v, P, v.fx, v.fz);
      /* ציור: רק מה שבטווח ובשדה הראייה (קרוב תמיד, בשביל הצל) */
      if (d > X.far) continue; sp.center.set(P.x, P.y + 1, P.z); sp.radius = T.len * .6 + 1; if (d > 24 && !FR.intersectsSphere(sp)) continue; const q = I[v.t]; if (q.i >= q.n) continue; const ii = q.i++;
      v.pi = Math.atan2(p1.y - p2.y, l); v.ac0 = clamp(ac * .004, -.02, .012); v.fr = D.f; eu.set(v.ln, yaw, v.pi, 'YZX'); mt.makeRotationFromEuler(eu); mt.setPosition(P.x, P.y, P.z); if (T.two) mr.copy(mt); else { eu.set(0, 0, clamp(ac * .004, -.02, .012), 'YZX'); mw.makeRotationFromEuler(eu); mr.multiplyMatrices(mt, mw); }
      mr.toArray(q.b.instanceMatrix.array, ii * 16); v.col.toArray(q.b.instanceColor.array, ii * 3); const F = q.b.userData.fx.array, hz = v.wait > 0 && v.t === 'bus'; F[ii * 4] = v.br; F[ii * 4 + 1] = v.blink === -1 || hz ? bl : 0; F[ii * 4 + 2] = v.blink === 1 || hz ? bl : 0; F[ii * 4 + 3] = +X.night || 0; if (q.r) { mr.toArray(q.r.instanceMatrix.array, ii * 16); v.rc.toArray(q.r.instanceColor.array, ii * 3); }
      if (d < 170) for (let a = 0; a < 2; a++) for (const sd of T.two ? [0] : [-1, 1]) { eu.set(0, a ? 0 : v.st, v.spin % TAU, 'YZX'); mw.makeRotationFromEuler(eu); mw.setPosition((a ? -1 : 1) * T.wb / 2 + ox, T.R, sd * T.wz); mr.multiplyMatrices(mt, mw); mr.toArray(q.w.instanceMatrix.array, q.j++ * 16); }
    }
    for (const k in I) { const q = I[k]; for (const m of [q.b, q.r]) if (m) { m.count = q.i; m.visible = q.i > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.userData.fx.needsUpdate = true; } q.w.count = q.j; q.w.visible = q.j > 0; q.w.instanceMatrix.needsUpdate = true; }
    if (D.sig) { let ch = false; D.sig.forEach((s, i) => { const p = s.c ? phase(s.c, D.ck)[s.a] : 2, j2 = 2 - p; if (p === s.s) return; s.s = p; ch = true; for (let j = 0; j < 3; j++) cc[j === (p === 0 ? 0 : p === 1 ? 1 : 2) ? j : 3].toArray(D.lamp.instanceColor.array, (i * 3 + j) * 3); }); if (ch) D.lamp.instanceColor.needsUpdate = true; }
  };
  /* שידור חוזר (replay.js): מציירים רכבים מהקלטה, באותם מאגרים. L = [{t, ci, x, y, z, yaw, pi (עלרוד), ln, st, sp (סיבוב גלגל), br, bk, ac}] */
  const SHV = new Map(), show = (W, L, cam, night) => {
    const D = W.traffic; if (!D || !D.im) return; const I = D.im, TT = types(); for (const k in I) { I[k].i = 0; I[k].j = 0; } cam.updateMatrixWorld(); FM.copy(cam.matrixWorld).invert().premultiply(cam.projectionMatrix); FR.setFromProjectionMatrix(FM);
    for (const v of L) {
      const T = TT[v.t], q = I[v.t]; if (!T || !q || q.i >= q.n) continue; const d = Math.hypot(v.x - cam.position.x, v.z - cam.position.z); sp.center.set(v.x, v.y + 1, v.z); sp.radius = T.len * .6 + 1; if (d > 24 && !FR.intersectsSphere(sp)) continue;
      const ck = v.t + v.ci; let P = SHV.get(ck); if (!P) SHV.set(ck, P = { t: v.t, ci: v.ci, T, big: !!T.big }), paint(P); const ii = q.i++;
      eu.set(v.ln, v.yaw, v.pi, 'YZX'); mt.makeRotationFromEuler(eu); mt.setPosition(v.x, v.y, v.z); if (T.two) mr.copy(mt); else { eu.set(0, 0, v.ac, 'YZX'); mw.makeRotationFromEuler(eu); mr.multiplyMatrices(mt, mw); }
      mr.toArray(q.b.instanceMatrix.array, ii * 16); P.col.toArray(q.b.instanceColor.array, ii * 3); const F = q.b.userData.fx.array; F[ii * 4] = v.br; F[ii * 4 + 1] = v.bk & 1; F[ii * 4 + 2] = v.bk >> 1 & 1; F[ii * 4 + 3] = night; if (q.r) { mr.toArray(q.r.instanceMatrix.array, ii * 16); P.rc.toArray(q.r.instanceColor.array, ii * 3); }
      for (let a = 0; a < 2; a++) for (const sd of T.two ? [0] : [-1, 1]) { eu.set(0, a ? 0 : v.st, v.sp % TAU, 'YZX'); mw.makeRotationFromEuler(eu); mw.setPosition((a ? -1 : 1) * T.wb / 2 + (T.ox || 0), T.R, sd * T.wz); mr.multiplyMatrices(mt, mw); mr.toArray(q.w.instanceMatrix.array, q.j++ * 16); }
    }
    for (const k in I) { const q = I[k]; for (const m of [q.b, q.r]) if (m) { m.count = q.i; m.visible = q.i > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.userData.fx.needsUpdate = true; } q.w.count = q.j; q.w.visible = q.j > 0; q.w.instanceMatrix.needsUpdate = true; }
  };
  /* רמזור אדום לפני רוכב אופניים: מרחק עד קו העצירה, או null */
  const red = (D, x, z, dx, dz) => { if (!D.sN) D.sN = [...D.G.N.values()].filter(n => n.sig); for (const n of D.sN) { const ex = n.x - x, ez = n.z - z; if (Math.abs(ex) + Math.abs(ez) > 34) continue; const al = ex * dx + ez * dz, d = al - n.w / 2 - 2.6; if (d < 0 || al > 27 || Math.abs(-ex * dz + ez * dx) > 9) continue; if (phase(n.sig, D.ck || D.t)[axis(n.sig, dx, dz)] === 0) return d; } return null; };
  /* ---------- אותם רכבים אצל חברים קרובים (aisync.js) ----------
     רכב = 9 מספרים: מזהה, סוג, צבע, נתיב, מקום בנתיב, מהירות, ושלושת הנתיבים הבאים */
  const KT = Object.keys(types()), pack = (W, x, z, r, mx) => { const D = W.traffic, o = []; if (!D) return o; const L = D.V.filter(v => v.on && !v.rm).map(v => [Math.hypot(v.g.position.x - x, v.g.position.z - z), v]).filter(q => q[0] < r).sort((a, b) => a[0] - b[0]).slice(0, mx); for (const [, v] of L) { let s = v.s, i = 0; while (i < v.q.length - 1 && s > v.q[i].L) { s -= v.q[i].L; i++; } if (v.q[i].conn) { i--; if (i < 0) continue; s += v.q[i].L; } const n = [i + 2, i + 4, i + 6].map(j => v.q[j] ? v.q[j].id : -1); o.push(v.id, KT.indexOf(v.t), v.ci, v.q[i].id, Math.round(s * 10), Math.round(v.spd * 10), ...n); } return o; };
  const link = (l, id) => { const x = l.next.find(n => n.to.id === id); return x ? [connect(x), x.to] : null; };
  const apply = (W, a, sid, hx, hz, r) => {
    const D = W.traffic; if (!D || !D.im) return; const T = types(), t = D.t; D.zone = [hx, hz, r - 25]; D.zt = t; const M = D.rmm || (D.rmm = new Map());
    for (let i = 0; i + 8 < a.length; i += 9) {
      const [id, ti, ci, li, s0, sp0, ...nx] = a.slice(i, i + 9), l = D.G.byId[li], k = KT[ti]; if (!l || !l.live || !k || !T[k]) continue; const key = sid + ':' + id, s = clamp(s0 / 10, 0, l.L + 60), sp = clamp(sp0 / 10, 0, 30); let v = M.get(key); if (v && v.rm !== key) v = null;
      const ls = [l]; for (const n of nx) { if (n < 0) break; const c = link(ls[ls.length - 1], n); if (!c) break; ls.push(...c); }
      if (v && v.on && v.t === k) { let j = v.q.indexOf(l), acc = 0; for (let m = 0; m < j; m++) acc += v.q[m].L; const e = j < 0 ? 1e9 : acc + s + sp * .1 - v.s; if (Math.abs(e) < 45) { v.ds = Math.abs(e) < .4 ? 0 : e; v.spd += (sp - v.spd) * .4; v.rt = t; let s1 = v.s, c = 0; while (c < v.q.length - 1 && s1 > v.q[c].L) { s1 -= v.q[c].L; c++; } for (let m = 1; m < ls.length; m++) if (v.q[j + m] !== ls[m]) { if (j + m > c + 1 && ls[m].conn) { v.q.length = j + m; v.q.push(...ls.slice(m)); v.end = false; free(v); } break; } continue; } }
      if (!v) { let n = 0; for (const u of D.V) if (u.on && u.t === k) n++; if (n >= D.im[k].n) continue; v = D.V.find(u => !u.on); if (!v) { if (D.V.length > 170) continue; D.V.push(v = { id: D.V.length, g: new THREE.Object3D(), on: false, res: new Set(), spd: 0, pat: 0, k: D.V.length % 4 }); } }
      free(v); Object.assign(v, reset, { on: true, t: k, T: T[k], big: !!T[k].big, q: ls, s, lane: l, ls: s, dd: 0, rm: key, rt: t, ci, spd: sp, vf: 1, acc: T[k].big ? 1.1 : T[k].two ? 2.6 : 1.9 }); paint(v); extend(v); at(v, s, p1); v.g.position.set(p1.x, p1.y, p1.z); const w = dirAt(l, s / l.ds | 0); v.fx = w[0]; v.fz = w[1]; M.set(key, v);
    }
  };
  const release = W => { const D = W && W.traffic; if (D) { D.zone = null; for (const v of D.V) v.rm = null; if (D.rmm) D.rmm.clear(); } };
  return { build, step, types, mats, graph, pickup, red, pack, apply, release, show, KT };
}
