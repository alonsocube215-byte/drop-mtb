/* ליבת הדמויות (בלי Three.js, רצה גם ב-Worker): קוראת את human.bin, מתאימה גוף ופנים, מלבישה בגדים וציוד ומחזירה מערכים מוכנים לגאומטריה אחת.
   נבנה ב-tools/build_human.mjs (MakeHuman CC0 + CMU Mocap). יחידות פנימיות: דצימטר בתנוחת A; הפלט במטרים, סוליה ב-0. */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/* אצבעות: זוויות כיפוף (מעלות) לשלושת המפרקים, אגודל ראשון */
const HANDP = {
  open: [[4, 4, 4], [5, 6, 4], [5, 7, 4], [7, 9, 5], [9, 10, 6]],
  relax: [[8, 10, 14], [20, 26, 16], [27, 32, 18], [32, 36, 20], [36, 38, 22]],
  grip: [[24, 26, 36], [62, 78, 46], [66, 82, 48], [68, 82, 48], [66, 78, 46]],
  bar: [[6, 10, 14], [62, 78, 46], [66, 82, 48], [68, 82, 48], [66, 78, 46]], /* כידון של קורקינט: האגודל על ידית הגז */
  hoods: [[14, 16, 20], [34, 52, 34], [56, 74, 42], [60, 76, 44], [62, 74, 42]],
  brake: [[22, 26, 34], [12, 34, 24], [66, 82, 48], [68, 82, 48], [66, 78, 46]],
  fist: [[34, 38, 48], [82, 94, 58], [84, 96, 58], [84, 94, 58], [82, 90, 56]],
  hold: [[20, 18, 24], [36, 46, 28], [42, 52, 30], [46, 54, 32], [48, 52, 30]],
};
export function humanCore(ab) {
  const dv = new DataView(ab); if (dv.getUint32(0, true) !== 0x4e4d5548) throw new Error('human.bin format');
  const n = dv.getUint32(4, true), M = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 8, n))), B0 = 8 + n, NU = M.NU, Q = M.Q;
  const i16 = (o, l) => new Int16Array(ab, B0 + o, l), u16 = (o, l) => new Uint16Array(ab, B0 + o, l), u8 = (o, l) => new Uint8Array(ab, B0 + o, l), i8 = (o, l) => new Int8Array(ab, B0 + o, l), f32 = (o, l) => new Float32Array(ab, B0 + o, l);
  const body = {}; for (const k of M.names) body[k] = i16(M.bodies[k], NU * 3);
  const NJ = M.joints.length, JB = f32(M.jb, M.names.length * NJ * 3), JI = Object.fromEntries(M.joints.map((j, i) => [j, i])), SRT = f32(M.srt, M.names.length * M.srl * 3), FI = Object.fromEntries(M.feats.map((f, i) => [f.n, i]));
  const AS = {}; for (const a of M.assets) { const q = AS[a.n] = { n: a.n, l: a.l, np: a.np, nv: a.nv, R: u16(a.R, a.np * 3), W: i16(a.W, a.np * 2), O: i16(a.O, a.np * 3), SI: u8(a.SI, a.np * 4), SW: u8(a.SW, a.np * 4), VP: u16(a.VP, a.nv), UV: u16(a.UV, a.nv * 2), PC: u8(a.PC, a.nv * 4), LC: i16(a.LC, a.nv * 4), rigid: a.rigid, sc: a.sc, sr: a.sr }; if (a.I) q.I = a.I.map(([l, o]) => u16(o, l)); else q.G = a.G.map(g => g.map(([l, o]) => u16(o, l))); if (a.del !== undefined) q.del = u8(a.del, 0) && a.del; }
  const BP = AS.body.np, DB = Math.ceil(BP / 8); for (const a of M.assets) if (a.del !== undefined) AS[a.n].del = u8(a.del, DB);
  const HN = M.hand[0], HP = u16(M.hand[1], HN), HW = u8(M.hand[2], HN * 4);
  const clips = M.clips.map(c => ({ n: c.n, k: c.k, t: c.t, N: c.N, len: c.len, st: c.st, q: i16(c.q, c.N * M.cb.length * 4), m: f32(c.m, c.N * 3) }));

  /* גוף: k = {שם גוף: משקל הדלתא}, f = {תו פנים: ‎-1..1} */
  function fit(k, f) {
    const P = new Float32Array(NU * 3), m = body.m, q = 1 / Q; for (let i = 0; i < P.length; i++) P[i] = m[i] * q;
    for (const b in k) { const w = k[b] * q, d = body[b]; if (!w || !d || b === 'm') continue; for (let i = 0; i < P.length; i++) P[i] += d[i] * w; }
    for (const t in f || {}) { const w = f[t], F = M.feats[FI[t]]; if (!w || !F) continue; const s = w < 0 && F.a ? F.a : F.b; if (!s) continue; const [l, mx, oi, od] = s, I = u16(oi, l), D = i8(od, l * 3), g = (F.a ? Math.abs(w) : w) * mx / 127; for (let i = 0, v = 0; i < l; i++) { v += I[i]; P[v] += D[i] * g; P[NU + v] += D[l + i] * g; P[2 * NU + v] += D[2 * l + i] * g; } }
    const J = {}; for (const j in JI) { const i = JI[j], v = [0, 0, 0]; for (let c = 0; c < 3; c++) { const b0 = JB[i * 3 + c]; v[c] = b0; M.names.forEach((nm, b) => { if (b && k[nm]) v[c] += k[nm] * (JB[(b * NJ + i) * 3 + c] - b0); }); } J[j] = v; }
    const avg = l => [0, 1, 2].map(c => l.reduce((s, i) => s + P[c * NU + i], 0) / l.length); J.eyL = avg(M.eyeC[0]); J.eyR = avg(M.eyeC[1]); J.mouth = avg(M.mouC);
    const at = i => [P[i], P[NU + i], P[2 * NU + i]], h = M.hm, eY = (J.eyL[1] + J.eyR[1]) / 2, fz = at(h.face)[2], bz = at(h.back)[2];
    const E = [0, eY, (fz - .24 + bz) / 2], hs = [Math.abs(at(h.side)[0]) / M.hs[0], (at(h.top)[1] - eY) / M.hs[1], (fz - bz) / M.hs[2]], u = clamp((hs[0] + hs[1] + hs[2]) / 3, .8, 1.14), hk = hs.map(x => clamp(u + (x - u) * .6, .8, 1.16));
    const srt = (a, c) => { const b0 = SRT[a * 3 + c]; let v = b0; M.names.forEach((nm, b) => { if (b && k[nm]) v += k[nm] * (SRT[(b * M.srl + a) * 3 + c] - b0); }); return v; };
    return { P, J, E, hk, top: at(h.top)[1], face: fz, torso: (J.uaL[1] - J.pelvis[1]) / (JB[JI.uaL * 3 + 1] - JB[JI.pelvis * 3 + 1]), srt };
  }
  /* נקודות של נכס על הגוף הנתון (SoA) */
  function points(A, F) {
    const np = A.np, o = new Float32Array(np * 3), P = F.P, R = A.R, W = A.W, O = A.O, q = 1 / Q;
    if (A.rigid) { const hd = A.rigid === 'head', g = hd ? F.E : [0, F.J.chest[1] + .5 * F.torso, F.J.chest[2] + .55 * F.torso], s = hd ? F.hk : [F.torso, F.torso, F.torso]; for (let c = 0; c < 3; c++) for (let i = 0; i < np; i++) o[c * np + i] = g[c] + O[c * np + i] * q * s[c]; return o; }
    const s = A.sr ? A.sr.map((z, c) => z ? Math.abs(F.srt(z[0], c) - F.srt(z[1], c)) / Math.abs(1e-9 + SRT[z[0] * 3 + c] - SRT[z[1] * 3 + c]) * A.sc[c] : 1) : [1, 1, 1];
    for (let c = 0; c < 3; c++) { const b = c * NU; for (let i = 0; i < np; i++) { const wa = W[i] / 8000, wb = W[np + i] / 8000; o[c * np + i] = wa * P[b + R[i]] + wb * P[b + R[np + i]] + (1 - wa - wb) * P[b + R[2 * np + i]] + O[c * np + i] * q * s[c]; } }
    return o;
  }
  /* כיפוף אצבעות: לכל אצבע שרשרת של 3 מפרקים סביב ציר שמאונך לאצבע ולכף היד */
  function chains(J, pose) {
    const MT = []; for (const s of ['l', 'r']) {
      const j = (f, k) => J[`${s}-finger-${f}-${k}`], w = J[s === 'l' ? 'hdL' : 'hdR'], pn = nrm(cross(nrm(sub(j(2, 1), w)), nrm(sub(j(5, 1), w)))); let sg = 0; for (let f = 2; f <= 5; f++) sg += dot(sub(nrm(sub(j(f, 4), j(f, 3))), nrm(sub(j(f, 2), j(f, 1)))), pn); const palm = sg < 0 ? pn.map(x => -x) : pn, mid = nrm(sub(j(5, 1), j(2, 1)));
      for (let f = 1; f <= 5; f++) {
        let m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]; const d = nrm(sub(j(f, 4), j(f, 1))), to = f === 1 ? nrm([0, 1, 2].map(i => palm[i] * .75 + mid[i] * .85)) : palm, ax = nrm(cross(d, to));
        for (let k = 0; k < 3; k++) { const a = pose[f - 1][k] * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), t = 1 - c, [x, y, z] = ax, p = j(f, k + 1), r = [t * x * x + c, t * x * y - n * z, t * x * z + n * y, t * x * y + n * z, t * y * y + c, t * y * z - n * x, t * x * z - n * y, t * y * z + n * x, t * z * z + c], T = [p[0] - (r[0] * p[0] + r[1] * p[1] + r[2] * p[2]), p[1] - (r[3] * p[0] + r[4] * p[1] + r[5] * p[2]), p[2] - (r[6] * p[0] + r[7] * p[1] + r[8] * p[2])], q = new Array(12);
          for (let i = 0; i < 3; i++) { const A = m[i * 4], B = m[i * 4 + 1], C = m[i * 4 + 2]; q[i * 4] = A * r[0] + B * r[3] + C * r[6]; q[i * 4 + 1] = A * r[1] + B * r[4] + C * r[7]; q[i * 4 + 2] = A * r[2] + B * r[5] + C * r[8]; q[i * 4 + 3] = A * T[0] + B * T[1] + C * T[2] + m[i * 4 + 3]; } m = q; MT.push(m); }
      }
    }
    return MT;
  }
  function curl(o, np, J, pose) {
    const MT = chains(J, pose);
    for (let h = 0; h < HN; h++) { const i = HP[h], x = o[i], y = o[np + i], z = o[2 * np + i], w1 = HW[h * 4 + 1] / 255, w2 = HW[h * 4 + 3] / 255, a = MT[HW[h * 4]], b = MT[HW[h * 4 + 2]], w0 = Math.max(0, 1 - w1 - w2); for (let c = 0; c < 3; c++) o[c * np + i] = w0 * (c === 0 ? x : c === 1 ? y : z) + w1 * (a[c * 4] * x + a[c * 4 + 1] * y + a[c * 4 + 2] * z + a[c * 4 + 3]) + w2 * (b[c * 4] * x + b[c * 4 + 1] * y + b[c * 4 + 2] * z + b[c * 4 + 3]); }
  }
  /* כף היד: כיוון האצבעות, הציר לרוחב ומרכז האחיזה (התאמת גליל למפרקים המכופפים) יחסית לשורש כף היד, בתנוחת A */
  function handOf(J, pose) {
    const MT = chains(J, pose), out = {}, tr = (m, p) => [0, 1, 2].map(i => m[i * 4] * p[0] + m[i * 4 + 1] * p[1] + m[i * 4 + 2] * p[2] + m[i * 4 + 3]);
    ['l', 'r'].forEach((s, si) => {
      const j = (f, k) => J[`${s}-finger-${f}-${k}`], w = J[s === 'l' ? 'hdL' : 'hdR'], P = []; for (let f = 2; f <= 5; f++) { const b = si * 15 + (f - 1) * 3; P.push([j(f, 1), tr(MT[b], j(f, 2)), tr(MT[b + 1], j(f, 3)), tr(MT[b + 2], j(f, 4))]); }
      const avg = l => [0, 1, 2].map(c => l.reduce((a, p) => a + p[c], 0) / l.length), kn = avg(P.map(p => p[0])), a = nrm(sub(j(5, 1), j(2, 1))), d0 = nrm(sub(kn, w)), d = nrm([0, 1, 2].map(i => d0[i] - a[i] * dot(d0, a))), n = cross(d, a);
      let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0, sz = 0, N = 0; const use = pose === HANDP.brake ? P.slice(1) : P; for (const q of use) for (const p of q) { const v = sub(p, w), x = dot(v, d), y = dot(v, n), z = x * x + y * y; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; sxz += x * z; syz += y * z; sz += z; N++; }
      const A = [[sxx, sxy, sx], [sxy, syy, sy], [sx, sy, N]], B = [sxz, syz, sz], det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]), D = det(A) || 1, sol = i => det(A.map((r, k) => r.map((v, c) => c === i ? B[k] : v))) / D, cx = sol(0) / 2, cy = sol(1) / 2, along = dot(sub(avg(P.flat()), w), a);
      out[s === 'l' ? 'L' : 'R'] = { c: [0, 1, 2].map(i => d[i] * cx + n[i] * cy + a[i] * along), d, a, r: Math.sqrt(Math.max(0, sol(2) + cx * cx + cy * cy)) * .1 };
    }); return out;
  }
  /* שיער מתחת לקסדה/כובע נדחס פנימה */
  const HATS = { trail: [.0885, .115, .121, .01, -.004, (z) => .052 - .05 * ss(.115, .01, z) - .05 * ss(0, -.12, z)], road: [.0865, .112, .119, .01, -.004, (z) => .05 - .036 * ss(.12, 0, z) - .02 * ss(-.02, -.13, z)], cap: [.084, .108, .116, .006, -.002, (z) => .055 - .03 * ss(.1, -.05, z)] };
  function press(o, np, F, hat) { const H = HATS[hat]; if (!H) return; const [a, b, c, cy, cz, rim] = H, s = F.hk; for (let i = 0; i < np; i++) { const x = o[i] / 10 / s[0], y = (o[np + i] - F.E[1]) / 10 / s[1], z = (o[2 * np + i] - F.E[2]) / 10 / s[2], k = ss(rim(z) - .034, rim(z) - .006, y); if (k <= 0) continue; const e = Math.hypot(x / a, (y - cy) / b, (z - cz) / c); if (e <= 1) continue; const t = 1 + (1 / e - 1) * k; o[i] = x * t * s[0] * 10; o[np + i] = F.E[1] + (cy + (y - cy) * t) * s[1] * 10; o[2 * np + i] = F.E[2] + (cz + (z - cz) * t) * s[2] * 10; } }
  function normalsOf(A, o, I, N) { const np = A.np, V = A.VP; for (let t = 0; t < I.length; t += 3) { const a = V[I[t]], b = V[I[t + 1]], c = V[I[t + 2]], ux = o[b] - o[a], uy = o[np + b] - o[np + a], uz = o[2 * np + b] - o[2 * np + a], vx = o[c] - o[a], vy = o[np + c] - o[np + a], vz = o[2 * np + c] - o[2 * np + a], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; N[a] += x; N[b] += x; N[c] += x; N[np + a] += y; N[np + b] += y; N[np + c] += y; N[2 * np + a] += z; N[2 * np + b] += z; N[2 * np + c] += z; } return N; }

  /* מידות ושלד: J בתנוחת A (מטרים), R = סיבוב למנוחה, rest = מיקום המפרק במנוחה (זרועות למטה) */
  function skel(F, ground, hand) {
    const J = {}, m = p => [p[0] * .1, (p[1] - ground) * .1, p[2] * .1]; for (const b of M.bones.slice(0, 17)) J[b] = m(F.J[b]); for (const b of ['jaw', 'eyL', 'eyR', 'mouth', 'toL', 'toR']) J[b] = m(F.J[b]);
    const rot = (f, t) => { f = nrm(f); t = nrm(t); const v = cross(f, t), c = dot(f, t), l = Math.hypot(v[0], v[1], v[2], 1 + c); return [v[0] / l, v[1] / l, v[2] / l, (1 + c) / l]; }, ap = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; }, mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const R = {}, r = {}; for (const b in J) { R[b] = [0, 0, 0, 1]; r[b] = J[b].slice(); }
    for (const s of ['L', 'R']) {
      const g = s === 'L' ? 1 : -1, S = J['ua' + s], E = J['fa' + s], H = J['hd' + s], q1 = rot(sub(E, S), [g * .13, -1, -.02]), e2 = add(add(S, [-g * .008, -.014, 0]), ap(q1, sub(E, S))), h1 = ap(q1, sub(H, E)), q2 = mul(rot(h1, [g * .05, -1, .13]), q1); R['ua' + s] = q1; r['ua' + s] = add(S, [-g * .008, -.014, 0]); R['fa' + s] = R['hd' + s] = q2; r['fa' + s] = e2; r['hd' + s] = add(e2, ap(q2, sub(H, E)));
      const T = J['th' + s], K = J['sn' + s], A = J['ft' + s], l = rot(sub(A, T), [g * .018, -1, (A[2] - T[2]) / Math.abs(A[1] - T[1])]); R['th' + s] = R['sn' + s] = l; r['sn' + s] = add(T, ap(l, sub(K, T))); r['ft' + s] = add(T, ap(l, sub(A, T))); r['to' + s] = add(r['ft' + s], sub(J['to' + s], A));
    }
    const HM = {}; if (hand && HANDP[hand]) { const h = handOf(F.J, HANDP[hand]); for (const s of ['L', 'R']) { const q = R['hd' + s]; HM[s] = { c: ap(q, h[s].c.map(x => x * .1)), d: ap(q, h[s].d), a: ap(q, h[s].a), r: h[s].r }; } }
    return { J, R, rest: r, hand: HM, H: (F.top - ground) * .1, E: [(F.E[1] - ground) * .1, F.E[2] * .1], hk: F.hk, face: F.face * .1, leg: r.thL[1] - r.ftL[1] };
  }
  /* כיפה: מורמת לגובה התסרוקת, והשיער שמתחתיה נדחס (אחרת היא שוקעת בשיער ונראית כמו כתמים) */
  const isHair = a => a === 'buzz' || a === 'curls' || a.startsWith('hair_');
  function kipFit(s, F) {
    const kp = s.parts.find(p => p.a === 'kippa'), hp = s.parts.find(p => isHair(p.a)) || { a: 'none' }; if (!kp || !AS.kippa) return null; const C = [0, F.E[1] + .1, F.E[2]], pol = (o, n) => { const q = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const x = o[i] - C[0], y = o[n + i] - C[1], z = o[2 * n + i] - C[2], r = Math.hypot(x, y, z) || 1; q[i * 4] = x / r; q[i * 4 + 1] = y / r; q[i * 4 + 2] = z / r; q[i * 4 + 3] = r; } return q; };
    const kn = AS.kippa.np, K = pol(points(AS.kippa, F), kn), hn = AS[hp.a] ? AS[hp.a].np : 0, H = hn ? pol(points(AS[hp.a], F), hn) : null, df = []; for (let i = 0; i < kn; i++) { let m = 0; for (let j = 0; j < hn; j++) if (H[j * 4 + 3] > m && K[i * 4] * H[j * 4] + K[i * 4 + 1] * H[j * 4 + 1] + K[i * 4 + 2] * H[j * 4 + 2] > .9955) m = H[j * 4 + 3]; df.push(m ? m - K[i * 4 + 3] : 0); }
    /* השוליים: כל מה שמעבר לרדיוס 6.8 ס"מ נאסף לעיגול נקי (המש המקורי חתוך לפי משולשים) */
    const A0 = nrm([0, F.E[1] + 1.02 * F.hk[1] - C[1], F.E[2] - .42 * F.hk[2] - C[2]]), TM = .6, ex = new Uint8Array(kn), K0 = K.slice(); for (let i = 0; i < kn; i++) { const q = [K0[i * 4], K0[i * 4 + 1], K0[i * 4 + 2]], d = clamp(dot(q, A0), -1, 1), th = Math.acos(d); ex[i] = Math.round(clamp(th / TM, 0, 1) * 255); if (th <= TM) continue; const s1 = nrm([0, 1, 2].map(c => q[c] - A0[c] * d)), u = [0, 1, 2].map(c => A0[c] * Math.cos(TM) + s1[c] * Math.sin(TM)); let b = -1, m = -1; for (let j = 0; j < kn; j++) { const e = K0[j * 4] * u[0] + K0[j * 4 + 1] * u[1] + K0[j * 4 + 2] * u[2]; if (e > m) { m = e; b = j; } } for (let c = 0; c < 3; c++) K[i * 4 + c] = u[c]; K[i * 4 + 3] = K0[b * 4 + 3]; }
    df.sort((a, b) => a - b); const up = clamp(df[kn * .85 | 0], 0, .5) + .02, put = (o, n, i, q, r) => { for (let c = 0; c < 3; c++) o[c * n + i] = C[c] + q[i * 4 + c] * r; };
    return { ex, kippa(o, n) { for (let i = 0; i < n; i++) put(o, n, i, K, K[i * 4 + 3] + up); }, hair(o, n) { const Q = pol(o, n); for (let i = 0; i < n; i++) { if (Q[i * 4 + 1] < 0) continue; let b = -1, m = .994; for (let j = 0; j < kn; j++) { const d = K[j * 4] * Q[i * 4] + K[j * 4 + 1] * Q[i * 4 + 1] + K[j * 4 + 2] * Q[i * 4 + 2]; if (d > m) { m = d; b = j; } } if (b >= 0 && Q[i * 4 + 3] > K[b * 4 + 3] + up - .045) put(o, n, i, Q, K[b * 4 + 3] + up - .045); } } };
  }
  /* s = מפרט: {k,f,hand,hat,parts:[{a,c1,c2,de,l,ex,loose,skip,lods}]}; lod 0..2. מחזיר מערכים */
  function build(s, lod) {
    const F = fit(s.k, s.f), use = s.parts.filter(p => AS[p.a] && !(p.min !== undefined && lod > p.min) && !(p.from !== undefined && lod < p.from)), del = new Uint8Array(DB); for (const p of s.parts) { const d = AS[p.a] && AS[p.a].del; if (d) for (let i = 0; i < DB; i++) del[i] |= d[i]; }
    let nv = 0, ni = 0; const L = [], kf = kipFit(s, F);
    for (const p of use) {
      const A = AS[p.a], np = A.np, o = points(A, F), N = new Float32Array(np * 3); let I;
      if (A.G) { if (s.hand && s.hand !== 'none') curl(o, np, F.J, HANDP[s.hand] || HANDP.relax); const l = []; A.G.forEach((g, gi) => { normalsOf(A, o, g[lod], N); if (p.skip && p.skip.includes(gi)) return; const G = g[lod], V = A.VP; for (let t = 0; t < G.length; t += 3) { const a = V[G[t]], b = V[G[t + 1]], c = V[G[t + 2]], h = (del[a >> 3] >> (a & 7) & 1) + (del[b >> 3] >> (b & 7) & 1) + (del[c >> 3] >> (c & 7) & 1); if (h > (lod === 2 ? 1 : 2)) continue; if (p.mask === 'goggles') { const y = (o[np + a] - F.E[1]) / F.hk[1], z = (o[2 * np + a] - F.E[2]) / F.hk[2]; if (gi === 0 && (y > .5 || (z < .45 && y > -1.05))) continue; } l.push(G[t], G[t + 1], G[t + 2]); } }); I = l; }
      else { I = A.I[lod]; if (s.hat && p.a.startsWith('hair_')) press(o, np, F, s.hat); if (kf) { if (p.a === 'kippa') kf.kippa(o, np); else if (isHair(p.a)) kf.hair(o, np); } normalsOf(A, o, I, N); }
      for (let i = 0; i < np; i++) { const l = Math.hypot(N[i], N[np + i], N[2 * np + i]) || 1; N[i] /= l; N[np + i] /= l; N[2 * np + i] /= l; }
      if (p.loose) { const w = new Float32Array(np), V = A.VP; for (let v = 0; v < A.nv; v++) { const y = A.LC[v * 4 + 1] / 32767, a = A.LC[v * 4 + 3] / 16384; w[V[v]] = a > 0 ? ss(0, .25, a) * (1 - ss(1.75, 1.95, a)) * .7 : 1 - ss(.8, .95, y); } for (let i = 0; i < np; i++) for (let c = 0; c < 3; c++) o[c * np + i] += N[c * np + i] * p.loose * w[i]; }
      if (p.push) for (let i = 0; i < np * 3; i++) o[i] += N[i] * p.push;
      /* רק קודקודים שבשימוש */const mp = new Int32Array(A.nv).fill(-1), list = []; for (let i = 0; i < I.length; i++) if (mp[I[i]] < 0) { mp[I[i]] = list.length; list.push(I[i]); }
      L.push({ p, A, o, N, I, mp, list, b: nv }); nv += list.length; ni += I.length;
    }
    let ground = 1e9; { const sh = use.find(p => /^shoe/.test(p.a)), q = L.find(l => l.p === (sh || use.find(p => p.a === 'body'))); if (sh && lod === 0 && q) for (let i = 0; i < q.A.np; i++) ground = Math.min(ground, q.o[q.A.np + i]); else { const nm = s.parts.find(p => /^shoe/.test(p.a)) || { a: 'body' }, A = AS[nm.a], o = points(A, F); for (let i = 0; i < A.np; i++) ground = Math.min(ground, o[A.np + i]); } }
    const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), aA = new Uint8Array(nv * 4), c1 = new Uint8Array(nv * 4), c2 = new Uint8Array(nv * 4), aL = new Int16Array(nv * 4), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), ix = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let t = 0; const enc = c => (c || [.5, .5, .5]).map(x => Math.round(Math.sqrt(clamp(x, 0, 1)) * 255));
    for (const { p, A, o, N, I, mp, list, b } of L) {
      const np = A.np, k1 = enc(p.c1), k2 = enc(p.c2), kg = p.gl && enc(p.gl), ly = p.l ?? A.l, de = p.de || 0; for (let i = 0; i < I.length; i++) ix[t++] = mp[I[i]] + b;
      for (let j = 0; j < list.length; j++) { const v = list[j], q = A.VP[v], n = b + j, t = A.PC[v * 4]; pos[n * 3] = o[q] * .1; pos[n * 3 + 1] = (o[np + q] - ground) * .1; pos[n * 3 + 2] = o[2 * np + q] * .1; for (let c = 0; c < 3; c++) { nor[n * 4 + c] = Math.round(N[c * np + q] * 127); c1[n * 4 + c] = kg && A.PC[v * 4 + 1] === 3 ? kg[c] : k1[c]; c2[n * 4 + c] = k2[c]; } uv[n * 2] = A.UV[v * 2]; uv[n * 2 + 1] = A.UV[v * 2 + 1]; aA[n * 4] = p.t !== undefined && t !== 8 && !(p.a === 'body' && p.t === 18 && A.PC[v * 4 + 1] !== 3) ? p.t : t; aA[n * 4 + 1] = ly; aA[n * 4 + 2] = A.PC[v * 4 + 1]; aA[n * 4 + 3] = de; c1[n * 4 + 3] = A.PC[v * 4 + 3]; c2[n * 4 + 3] = kf && p.a === 'kippa' ? kf.ex[q] : A.PC[v * 4 + 2]; for (let c = 0; c < 4; c++) { aL[n * 4 + c] = A.LC[v * 4 + c]; si[n * 4 + c] = A.SI[q * 4 + c]; sw[n * 4 + c] = A.SW[q * 4 + c]; } }
    }
    return { nv, ni, pos, nor, uv, aA, c1, c2, aL, si, sw, ix, m: skel(F, ground, s.hand) };
  }
  return { M, AS, FI, clips, fit, build, bones: M.bones, cb: M.cb, soleL: M.soleL, sole: M.sole };
}
