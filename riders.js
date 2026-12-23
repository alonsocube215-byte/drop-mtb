/* המוח של הדיירים (living.js): אופי, לוח זמנים, קבוצות, עקיבה, והרכיבה עצמה.
   מה שמשותף לכל השחקנים = לוח הזמנים והסדר בקבוצה (מחושבים מהשעון המשותף). מה שמקומי = תגובות: בלימה, עקיפה, התחמקות, קפיצה.
   הגוף אף פעם לא "מודבק" ללוח: הוא רודף אחריו עם תאוצה ובלימה אמיתיות (track), ולכן עצירות ועיקופים נראים טבעיים.
   אופי חדש = שורה ב-STY. */
export default (A, LIV, X) => {
  const { THREE, clamp } = A, { h3, ss, lerp, wrap, psiTo, stand, now, PL, ACT } = X, abs = Math.abs, hyp = Math.hypot, sin = Math.sin, cos = Math.cos, PI = Math.PI, TAU = PI * 2;

  /* ---------- אופי ----------
     v = מהירות, up/dn = עלייה/ירידה, lat = תאוצה צידית בעיקול, acc/brk = תאוצה ובלימה, sk = מיומנות, jump/trick = כמה קופץ ועושה טריקים, rest = כמה עוצר, wob = כמה הקו רועד */
  const STY = {
    new: { v: .78, up: .75, dn: 1.05, lat: 1.8, acc: .55, brk: 1.5, sk: .12, jump: 0, trick: 0, rest: .6, wob: 1.6 },
    chill: { v: .88, up: .9, dn: 1.15, lat: 2.4, acc: .7, brk: 1.9, sk: .4, jump: 0, trick: 0, rest: .6, wob: 1.1 },
    xc: { v: 1.14, up: 1.35, dn: 1.35, lat: 3.4, acc: 1.25, brk: 2.6, sk: .66, jump: .55, trick: .08, rest: .15, wob: .6 },
    trail: { v: 1.02, up: 1, dn: 1.5, lat: 3.7, acc: 1.05, brk: 2.8, sk: .74, jump: .9, trick: .5, rest: .35, wob: .6 },
    grav: { v: 1, up: .78, dn: 1.75, lat: 4.4, acc: 1.15, brk: 3.3, sk: .92, jump: 1, trick: .85, rest: .4, wob: .5 },
    race: { v: 1.06, up: 1.2, dn: 1.35, lat: 3.2, acc: 1.1, brk: 2.8, sk: .8, jump: 0, trick: 0, rest: .05, wob: .4 },
    club: { v: .95, up: 1, dn: 1.2, lat: 2.6, acc: .85, brk: 2.3, sk: .6, jump: 0, trick: 0, rest: .15, wob: .6 },
    fast: { v: 1.12, up: 1.1, dn: 1.2, lat: 2.7, acc: 1, brk: 2.5, sk: .6, jump: 0, trick: 0, rest: .05, wob: .6 },
    ease: { v: .92, up: .85, dn: 1.08, lat: 2, acc: .65, brk: 1.8, sk: .35, jump: 0, trick: 0, rest: .2, wob: 1.2 }
  };
  const pick = (h, L) => { for (let i = 0; i < L.length; i += 2) if ((h -= L[i + 1]) < 0) return L[i]; return L[0]; };
  const WALKST = { walk: [.5, 6, 18], pair: [.55, 8, 22], trio: [.6, 10, 26], elder: [1.3, 14, 34], parent: [.45, 6, 14], dog: [1.7, 4, 10], jog: [.18, 12, 24] };
  const pers = (sd, k, kind) => { const h = h3(sd, k, 501), n = /^mtb/.test(kind) ? pick(h, ['new', .13, 'chill', .19, 'xc', .24, 'trail', .24, 'grav', .2]) : /^road/.test(kind) ? h < .5 ? 'race' : 'club' : h < .45 ? 'fast' : 'ease', s = STY[n]; return { ...s, n, k, sk: clamp(s.sk + (h3(sd, k, 502) - .5) * .16, 0, 1), j: h3(sd, k, 503), soc: h3(sd, k, 504) }; };

  /* ---------- מכשולים לאורך המסלול: הקפיצות, הדרופים והגלים האמיתיים של terrain.js ---------- */
  const feats = function* (R) {
    const T = A.TER, out = []; if (!T || !T.near || !T.feat) return out; const M = new Map(); let ls = null, lT = null;
    for (let i = 0; i < R.n; i++) { if ((i & 15) === 15) yield; if (!(R.F[i] & 4)) { lT = null; continue; } const q = T.near(R.X[i], R.Z[i], .5); if (!q) { lT = null; continue; } const t = q.T, s = q.s; if (lT === t && ls !== null && s !== ls) { const sg = s > ls ? 1 : -1; for (let j = Math.max(0, Math.floor((s - 45) / 62)), e = j + 2; j <= e; j++) { const f = T.feat(t, j); if (!f) continue; const d = abs(f.s - s); if (d > 1.4) continue; const k = t.id + ':' + j, o = M.get(k); if (!o || o.e > d) M.set(k, { i: i + clamp((f.s - s) * sg / 2, -.7, .7), e: d, k: f.k, h: f.h, d: f.dir * sg > 0 ? 1 : -1, hw: t.hw, id: t.id * 512 + j }); } } lT = t; ls = s; }
    for (const f of M.values()) out.push(f); return out.sort((a, b) => a.i - b.i);
  };
  /* מה הרוכב הזה עושה מול המכשול: קופץ, מאט וגולש מעליו, או עוקף מהצד */
  const decide = (P, f, sd, wet) => { const h = h3(sd, P.k, f.id); if (f.k === 'roll') return P.sk > .55 ? 'pump' : 'slow'; if (P.sk < .3) return h < .65 ? 'avoid' : 'slow'; if (P.sk < .55) return f.k === 'kick' && h < .3 ? 'avoid' : 'slow'; return h < P.jump * (wet > .45 ? .55 : 1) ? 'jump' : 'slow'; };

  /* ---------- לוח זמנים ----------
     מהירות בכל נקודה לפי שיפוע, עיקול, מדרגות, מכשולים ועצירות, ואז מעבר קדימה ואחורה כדי שכל האצה ובלימה יהיו אפשריות */
  const plan = function* (R, kind, K, sd, n0) {
    const n = R.n, { X: x, Z: z, H, F, W } = R, bike = !!K.bike, P = bike ? pers(sd, 0, kind) : null, v0 = lerp(K.v[0], K.v[1], h3(sd, 9)) * (P ? P.v : 1), D = R.D = new Float32Array(n), C = R.C = new Float32Array(n), acc = P ? P.acc : .7, brk = P ? P.brk * .6 : .8, vE = bike ? 1.5 : .8;
    for (let i = 0; i < n - 1; i++) D[i] = hyp(x[i + 1] - x[i], z[i + 1] - z[i]) || .1; D[n - 1] = D[n - 2]; let sum = 0; for (let i = 0; i < n - 1; i++) sum += D[i]; R.len = sum; R.ds = sum / (n - 1); R.P = P;
    for (let i = 2; i < n - 2; i++) C[i] = wrap(psiTo(x[i + 2] - x[i], z[i + 2] - z[i]) - psiTo(x[i] - x[i - 2], z[i] - z[i - 2])) / ((D[i - 2] + D[i - 1] + D[i] + D[i + 1]) / 2 || 1);
    yield; R.ft = bike && K.net === 'mtb' ? yield* feats(R) : []; yield;
    /* עצירות באמצע: תצפית בראש עלייה, מנוחה, שיחה, הסתכלות. לא על כביש, לא ליד מכשול ולא בסיבוב */
    const stops = (dir, q0) => {
      const rest = P ? P.rest * sum / 620 : (WALKST[kind] || WALKST.walk)[0] * sum / 330, dur = P ? n0 > 1 ? [20, 42] : [9, 30] : (WALKST[kind] || WALKST.walk).slice(1), S = [], m = Math.min(4, Math.floor(rest + h3(sd, 401 + dir)));
      for (let c = 0; c < m; c++) { let b = -1, bs = -1e9; for (let t = 0; t < 7; t++) { const j = 14 + Math.floor(h3(sd, 410 + c * 9 + t, dir) * (n - 34)); if (j < 14 || j > n - 20) continue; const i = dir > 0 ? j : n - 1 - j; if (F[i] & 3 || abs(C[i]) > .06 || S.some(s => abs(s - j) < 22) || R.ft.some(f => abs(f.i - i) < 9)) continue; const sc = (H[i] - (H[Math.max(0, i - 12)] + H[Math.min(n - 1, i + 12)]) / 2) * (bike ? 1 : .3) + W[i] * 1.5 + h3(sd, t, c) * .8 - abs(H[Math.min(n - 1, i + 1)] - H[i]) * 6; if (sc > bs) { bs = sc; b = j; } } if (b > 0) S.push(b); }
      S.sort((a, b) => a - b); const L = S.map((j, c) => [j, lerp(dur[0], dur[1], h3(sd, 440 + c, dir))]); { const e = n - 3 - Math.floor(h3(sd, q0 + 40) * Math.min(12, n * .12)); if (!S.length || S[S.length - 1] < e - 8) L.push([e, (n0 > 1 && bike ? 18 : 8) + (bike ? 20 : 34) * h3(sd, q0)]); } return L;
    };
    const leg = (dir, S) => {
      const V = new Float32Array(n), T = new Float32Array(n), I = j => dir > 0 ? j : n - 1 - j, dd = j => D[dir > 0 ? j : n - 2 - j];
      for (let j = 0; j < n; j++) { const i = I(j), a = clamp(i - 2, 0, n - 1), b = clamp(i + 2, 0, n - 1), s = (H[b] - H[a]) / ((b - a) * R.ds || 1) * dir; let v = v0; if (F[i] & 2) v *= bike ? .4 : .62; else if (bike) v *= s > 0 ? 1 / (1 + 7 * s / P.up) : Math.min(P.dn, 1 - s * 3.2 * (P.dn > 1.2 ? 1.2 : .8)); else v *= 1 - Math.min(.35, abs(s) * 1.6); if (F[i] & 1 && !bike) v *= 1.14; if (bike) { const k = abs(C[i]); if (k > .015) v = Math.min(v, Math.sqrt(P.lat / k)); } V[j] = Math.max(v, bike ? 1.3 : .35); }
      for (const f of R.ft) if (f.d === dir) { const j0 = Math.round(dir > 0 ? f.i : n - 1 - f.i), q = decide(P, f, sd, 0); if (q === 'jump') { const vj = lerp(4.9, 7.1, P.sk); for (let j = Math.max(0, j0 - 8); j < Math.min(n, j0 + 3); j++) V[j] = Math.max(V[j], vj); } else if (q !== 'pump') { const vj = q === 'avoid' ? 2.6 : lerp(1.9, 3.4, P.sk); for (let j = Math.max(0, j0 - 2); j < Math.min(n, j0 + 2); j++) V[j] = Math.min(V[j], vj); } }
      V[0] = V[n - 1] = vE; for (const [j] of S) V[j] = 0; for (let j = 1; j < n; j++) V[j] = Math.min(V[j], Math.sqrt(V[j - 1] ** 2 + 2 * acc * dd(j - 1))); for (let j = n - 2; j >= 0; j--) V[j] = Math.min(V[j], Math.sqrt(V[j + 1] ** 2 + 2 * brk * dd(j)));
      for (let j = 0; j < n - 1; j++) T[j + 1] = T[j] + 2 * dd(j) / Math.max(.12, V[j] + V[j + 1]); return [T, V, S.map(([j, d]) => [T[j], d, j])];
    };
    [R.tF, R.VF, R.SF] = leg(1, stops(1, 11)); yield; [R.tB, R.VB, R.SB] = leg(-1, stops(-1, 12)); const dS = S => S.reduce((s, q) => s + q[1], 0); R.eF = R.tF[n - 1] + dS(R.SF); R.T = R.eF + R.tB[n - 1] + dS(R.SB); R.v0 = v0; R.sd = sd; R.L = 2 * (n - 1); return R;
  };
  /* איפה הלוח בזמן u של המחזור. c = מקום על המסלול הפתוח (הלוך 0..n-1, חזור n-1..2n-2), v = מהירות, st = עומד, ns = כמה שניות מעצירה, sa = כמה זמן כבר עומד, sl = אורך העצירה, ls = כמה זמן מאז העצירה האחרונה */
  const whenU = (R, u, q) => {
    const B = u >= R.eF; let w = B ? u - R.eF : u; const S = B ? R.SB : R.SF, T = B ? R.tB : R.tF, V = B ? R.VB : R.VF, n = R.n; q.st = 0; q.ns = 1e9; q.sa = 0; q.sl = 0; q.ls = 1e9;
    for (const s of S) { if (w < s[0]) { q.ns = Math.min(q.ns, s[0] - w); break; } if (w < s[0] + s[1]) { q.st = 1; q.ns = 0; q.sa = w - s[0]; q.sl = s[1]; w = s[0]; break; } w -= s[1]; q.ls = q.ns = w - s[0]; }
    if (q.ls > 1e8) q.ls = w + 8; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; T[m] <= w ? a = m : b = m; } const du = T[a + 1] - T[a] || 1, t = clamp(w - T[a], 0, du), ac = (V[a + 1] - V[a]) / du, l = (V[a] + V[a + 1]) * du / 2 || 1, x = clamp((V[a] * t + .5 * ac * t * t) / l, 0, 1); q.v = q.st ? 0 : V[a] + ac * t; q.c = a + x + (B ? n - 1 : 0); q.i = B ? R.L - q.c : q.c; q.d = B ? -1 : 1; return q;
  };
  const uOf = (R, t) => ((t + R.sd * .37) % R.T + R.T) % R.T, when = (R, t, q) => whenU(R, uOf(R, t), q);

  /* ---------- קבוצה ----------
     הסדר משתנה כל כמה עשרות שניות (רק במקום רחב), המרווחים נושמים, החלשים נפתחים מאחור ומתחברים שוב בעצירה הבאה */
  const _g = {}, EP = 27, NZ = (t, k, s) => .5 * sin(t * .071 + k * 2.4 + s) + .3 * sin(t * .173 + k * 5.1 + s * 2) + .2 * sin(t * .39 + k * 1.3), gsty = (sd, kind) => { const h = h3(sd, 620); return /^road/.test(kind) ? { gap: .5, two: h < .35 ? 1 : 0, str: 1.6, sw: .8, rot: 1 } : /^mtb/.test(kind) ? h < .4 ? { gap: 1.15, two: 0, str: 3.5, sw: .5 } : h < .75 ? { gap: 1.5, two: 1, str: 6, sw: .6, sp: 1 } : { gap: 1.9, two: 0, str: 9, sw: .45, sp: 1 } : kind === 'jog' ? { gap: .75, two: 1, str: 3.5, sw: .7 } : { gap: 1.25, two: 1, str: 5, sw: .6, sp: 1 }; };
  const wideAt = (R, i) => { let s = 0, m = 0; for (let k = -2; k <= 6; k += 2) { const j = clamp(Math.round(i) + k, 0, R.n - 1); s += R.W[j] * (R.F[j] & 2 ? .5 : 1); m++; } return s / m; };
  const group = (a, R, t) => {
    const o = _g, n = a.gn || 1, k = a.gk || 0; o.back = o.slot = o.lat = 0; o.two = 0; if (n < 2) return o; const S = a.gs || (a.gs = gsty(a.sd, a.kind)), u = uOf(R, t), e = Math.floor(u / EP), G = R.gp || (R.gp = [Array.from({ length: n }, (_, i) => i)]);
    while (G.length <= e) { const i = G.length, p = G[i - 1].slice(), q = whenU(R, Math.min(i * EP + 3, R.T - 1), {}); if (!q.st && q.ns > 7 && h3(a.sd, i, 631) < S.sw) { if (S.rot) p.push(p.shift()); else if (wideAt(R, q.i) > (a.K.bike ? .5 : .6)) { const j = Math.floor(h3(a.sd, i, 632) * (n - 1)); [p[j], p[j + 1]] = [p[j + 1], p[j]]; } } G.push(p); }
    const x = ss(0, 8, u - e * EP), s1 = G[e].indexOf(k), s0 = e ? G[e - 1].indexOf(k) : s1, slot = lerp(s0, s1, x), q = whenU(R, u, _w), w = S.two ? ss(.62, .95, wideAt(R, q.i)) * (q.st ? 0 : 1) : 0, row = lerp(slot, Math.floor(slot / 2 + 1e-6), w);
    /* פתיחה מאחור: גדלה מאז העצירה האחרונה, ונסגרת כשהמובילים מחכים */ let str = q.st ? (q.sa < q.sl * .5 ? 1 : 1 - ss(q.sl * .5, q.sl * .92, q.sa)) : ss(4, 95, q.ls); str *= S.str * slot / (n - 1) * (.55 + .45 * NZ(t * .6, 7, a.sd % 97)); if (S.sp && h3(a.sd, 640) < .4 && slot >= n / 2) str *= 1.8;
    o.slot = row; o.s = s1; o.back = row * S.gap * (1 + .24 * NZ(t, k, a.sd % 53)) + Math.max(0, str); o.two = w; o.lat = w ? (s1 % 2 ? .5 : -.5) * w : 0; return o;
  }, _w = {};

  /* ---------- מיקום ----------
     בקצה המסלול פונים פניית פרסה בקשת אמיתית, לא מסתובבים במקום */
  const pt = (R, i, o) => { i = clamp(i, 0, R.n - 1.001); const a = i | 0, f = i - a; o.x = R.X[a] + (R.X[a + 1] - R.X[a]) * f; o.z = R.Z[a] + (R.Z[a + 1] - R.Z[a]) * f; o.h = R.H[a] + (R.H[a + 1] - R.H[a]) * f; o.w = R.W[a]; o.f = R.F[a]; return o; };
  const _a = {}, _b = {}, HS = [.55, .95];
  const place = (R, c, lat, o, bike) => {
    const L = R.L, N = R.n - 1, h = HS[bike ? 1 : 0]; c = (c % L + L) % L; o.c = c; let e = null; if (abs(c - N) < h) e = [N - h, (c - N + h) / (2 * h), 1]; else if (c < h || c > L - h) e = [h, ((c > L / 2 ? c - L : c) + h) / (2 * h), -1];
    const i = c < N ? c : L - c, d = c < N ? 1 : -1; o.i = i; o.d = d; o.ut = 0;
    if (e) { const [ei, u, ed] = e; pt(R, ei + .8, _a); pt(R, ei - .8, _b); let ux = (_a.x - _b.x) * ed, uz = (_a.z - _b.z) * ed; const l = hyp(ux, uz) || 1; ux /= l; uz /= l; pt(R, ei, o); const f = u * PI, r = bike ? 1.15 : .5, x = r * sin(f), y = lat * cos(f), tx = r * cos(f), ty = -lat * sin(f) - .02, tl = hyp(tx, ty) || 1; o.x += ux * x - uz * y; o.z += uz * x + ux * y; o.dx = (ux * tx - uz * ty) / tl; o.dz = (uz * tx + ux * ty) / tl; o.ut = 1; return o; }
    const g = bike ? 1.05 : .55; pt(R, i + d * g, _a); pt(R, i - d * g, _b); let dx = _a.x - _b.x, dz = _a.z - _b.z; const l = hyp(dx, dz) || 1; dx /= l; dz /= l; pt(R, i, o); o.x -= dz * lat; o.z += dx * lat; o.dx = dx; o.dz = dz; return o;
  };
  /* הגוף רודף אחרי המקום שלו בלוח. cap = מהירות מותרת בגלל מה שמסביב */
  const track = (b, R, ct, vt, dt, P, cap) => {
    const L = R.L; let e = ((ct - b.c) % L + L * 1.5) % L - L / 2, m = e * R.ds; b.err = m; const up = vt > .4 ? vt * P.cu + .45 : Math.min(P.vm, Math.sqrt(Math.max(0, 1.5 * m))); let vd = vt + clamp(m * .42, -(vt * .55 + .4), up); if (vt < .05 && abs(m) < .3 || vd < .06) vd = 0; vd = Math.min(vd, cap);
    const ac = clamp((vd - b.sv) * 2.6, vd < b.sv - 1.2 && cap <= vd + .01 ? -P.eb : -P.brk, P.acc); b.sv = Math.max(0, b.sv + ac * dt); if (vd === 0 && b.sv < .05) b.sv = 0; b.ac = ac; const i = b.c % (R.n - 1); b.c = (b.c + b.sv * dt / (R.D[(b.c < R.n - 1 ? i : R.n - 2 - i) | 0] || R.ds) + L) % L;
  };
  const latStep = (b, want, dt, lim) => { b.lv = clamp((b.lv || 0) + ((want - b.lat) * 7 - (b.lv || 0) * 5.2) * dt, -lim, lim); b.lat += b.lv * dt; };
  /* מקום פנוי לזוז אליו הצידה? */
  const okLat = (b, p, w, bike) => { if (abs(w) <= p.w + .05) return true; const X = p.x - p.dz * (w - b.lat) + p.dx * .8, Z = p.z + p.dx * (w - b.lat) + p.dz * .8; return stand(X, Z, b.y, p.f & 2, .28) !== null && (bike || !A.MAP.onRd(X, Z, -.1)); };

  /* ---------- מה הרוכב רואה ---------- */
  const _s = [], sameG = (a, q) => a && q && (a.gid !== undefined && a.gid === q.gid);
  const sense = (b, a, R, p, P, dt) => {
    const dx = p.dx, dz = p.dz, rx = -dz, rz = dx, v = b.sv, near = b.D < 60; let cap = 99, dw = null, dt0 = 9, tech = 0; b.wch = null;
    const see = (ex, ez, qx, qz, need, kind, q) => {
      const al = ex * dx + ez * dz, la = ex * rx + ez * rz; if (al < .15 || al > 5 + v * 2.6) return; const qs = qx * dx + qz * dz, ql = qx * rx + qz * rz, cl = v - qs, tt = al / Math.max(cl, .25), lm = la + ql * Math.min(tt, 2); if (cl < .15 && al > 2.6 || abs(lm) >= need || tt > 4.5) return;
      const on = qs < -.5, L = b.lat + lm - need - .08, Rg = b.lat + lm + need + .08; let c = null; for (const w of on ? lm > .3 ? [L, Rg] : [Rg, L] : [L, Rg]) if (abs(w) < p.w + (on ? .75 : 1.15) && okLat(b, p, w, 1)) { c = w; break; }
      if (c !== null) { if (tt < dt0) { dt0 = tt; dw = c; } if (tt < 1.4 && abs(lm) < need - .3) cap = Math.min(cap, Math.max(.7, Math.max(0, qs) + (al - 1.7) * 1.2)); if (kind === 'w') cap = Math.min(cap, 4.2 - P.sk * -1.2); }
      else if (on) { const yld = kind !== 'p' && ((b.sl || 0) < -.03 ? 1 : a.h < .5); dw = p.w; dt0 = 0; cap = Math.min(cap, yld ? Math.max(0, (al - 3) * .5) : 2.2); }
      else cap = Math.min(cap, Math.max(0, qs) + (al - 2) * .8);
      if (kind !== 'b' && !on && tt < 3.2 && al > 4 && b.D < 45 && !(b.bell > 0)) { b.bell = 8; if (LIV.snd) LIV.snd('bell', b.x, b.y + 1, b.z); }
    };
    for (const q of ACT) {
      if (q === b || !q.a || q.fresh || abs(q.x - b.x) + abs(q.z - b.z) > 26) continue; const ex = q.x - b.x, ez = q.z - b.z;
      if (q.t && sameG(a, q.a) && q.c !== undefined) { /* החבורה שלי: שומרים מרחק ממי שלפניי, ועוקפים משמאל אם הסדר השתנה */ const L = R.L, g = (((q.c - b.c) % L + L * 1.5) % L - L / 2) * R.ds, sep = abs(q.lat - b.lat); if (g <= 0 || g > 14) continue; if (sep > .78 && b.gw) continue; if ((b.gs || 0) < (q.gs || 0) && q.sv > .8 && g < 7) { const w = Math.min(q.lat, .3) - 1; if (okLat(b, p, w, 1)) { dw = w; dt0 = 0; if (sep > .62) continue; } } cap = Math.min(cap, q.sv + (g - 2.05 - .1 * v) * (g < 2 ? 1.6 : .9)); continue; }
      const s = sin(q.psi) * (q.v || 0), c = -cos(q.psi) * (q.v || 0); see(ex, ez, s, c, q.t ? .98 : .9, q.t ? 'b' : 'w', q);
      /* שני רוכבים שנפגשים: נוד או יד */ if (q.t && near && !(b.gr > now())) { const d = hyp(ex, ez), al = ex * dx + ez * dz; if (d < 11 && al > 3 && sin(q.psi) * dx - cos(q.psi) * dz < -.5 && q.v > 1) { b.gr = now() + 14; b.wch = q; b.wt = 1.5; if (P.soc > .55 && v < 7 && !b.air) a.wv = .9; } }
    }
    { const ex = PL.x - b.x, ez = PL.z - b.z; if (abs(ex) + abs(ez) < 30 && abs(PL.y - b.y) < 2.4) { see(ex, ez, PL.vx, PL.vz, 1.12, 'p', null); /* השחקן בא מאחור מהר: מפנים לו */ const al = ex * dx + ez * dz, la = ex * rx + ez * rz, ps = PL.vx * dx + PL.vz * dz; if (al < -1 && ps > v + 1.2 && -al / (ps - v) < 2.7 && abs(la) < 1.6) { const w = la > .4 ? -p.w : Math.max(p.w, .7); if (dt0 > .5) { dw = clamp(w, -p.w - .3, okLat(b, p, p.w + .45, 1) ? p.w + .45 : p.w); dt0 = .5; } if (!a.look && P.soc > .3) a.look = 1.1; if (P.sk > .7 && P.soc > .6 && !(b.spr > now() - 40)) b.spr = now() + 6; } if (A.G && A.G.dead && hyp(ex, ez) < 13) { a.look = 1.4; if (al > 0) cap = Math.min(cap, 2.4); } } }
    for (const q of X.peers()) { const ex = q.x - b.x, ez = q.z - b.z; if (abs(ex) + abs(ez) < 30 && abs(q.y - .556 - b.y) < 2.4) see(ex, ez, q.vx, q.vz, 1.1, 'p', null); }
    /* רכבים: מי שיחתוך אותי בשנייה וחצי הקרובה, ומי שלפניי בנתיב */
    for (const c of X.cars()) { if (!c.on) continue; const g = c.g.position, ex = g.x - b.x, ez = g.z - b.z; if (abs(ex) + abs(ez) > 34) continue; const hl = c.T.len / 2, hw = c.T.wid / 2, vx = c.fx * c.spd, vz = c.fz * c.spd, wx = vx - dx * v, wz = vz - dz * v, al = ex * dx + ez * dz, la = ex * rx + ez * rz, dot = c.fx * dx + c.fz * dz; if (al < -hl - 1) continue;
      if (dot > .6) { if (al > 0 && al < hl + 4 + v * 1.8 && abs(la) < hw + .42) { const gp = al - hl - 1.1; cap = Math.min(cap, Math.max(0, c.spd + (gp - .8) * .8)); if (c.spd < v - 2 && la > -.2 && okLat(b, p, b.lat + la + hw + .8, 1) && c.spd < 1) { dw = b.lat + la + hw + .8; dt0 = 0; } } continue; }
      const w2 = wx * wx + wz * wz; if (w2 < .5 || c.spd < .8) { if (al > 0 && al < 3 + v * 1.4 && abs(la) < hw + hl * (1 - abs(dot)) + .3) cap = Math.min(cap, Math.max(0, (al - hw - hl * abs(dot) - 1.8) * .9)); continue; } const t = clamp(-(ex * wx + ez * wz) / w2, 0, 2.8), mx = ex + wx * t, mz = ez + wz * t; if (t < .05) continue; const fl = abs(mx * c.fx + mz * c.fz), sd = abs(-mx * c.fz + mz * c.fx); if (fl < hl + 1.4 && sd < hw + 1 && al > 0) cap = Math.min(cap, Math.max(0, (al - hw - 2.2) * .7)); }
    /* חפץ שמישהו השאיר בדרך: עוקפים, ואם אין מקום מאטים */
    if (b.D < 60 && A.IA && A.IA.obst && v > .8) for (const q of A.IA.obst(b.x + dx * 3, b.z + dz * 3, 5 + v * .5, _ob)) { const ex = q.x - b.x, ez = q.z - b.z, al = ex * dx + ez * dz, la = ex * rx + ez * rz, w = q.rw + .42; if (al < .4 || al > 2.4 + v || abs(la) > w || abs(q.y - b.y) > 1.4) continue; const w0 = b.lat + la, s = la > 0 ? [w0 - w, w0 + w] : [w0 + w, w0 - w], g = s.find(k => okLat(b, p, k, 1)); if (g !== undefined) { if (dt0 > .4) { dw = g; dt0 = .4; } } else cap = Math.min(cap, Math.max(.9, (al - 1) * 1.1)); }
    if (b.t === 1 && X.red) { const d = X.red(b.x, b.z, dx, dz); if (d !== null) cap = Math.min(cap, Math.sqrt(Math.max(0, 2 * 1.7 * (d - .8)))); }
    /* אבנים על הקו: מי שיודע מקפיץ מעליהן, והשאר מזיזים את הקו */
    if (b.t === 2 && b.D < 46 && A.TER && A.TER.stones && v > 1) { let nr = 9, st = null; for (const k of [1.6 + v * .3, 3.2 + v * .45]) { _s.length = 0; A.TER.stones(b.x + dx * k, b.z + dz * k, _s); for (const q of _s) { const al = (q.x - b.x) * dx + (q.z - b.z) * dz, la = (q.x - b.x) * rx + (q.z - b.z) * rz; if (al > .5 && al < nr && abs(la) < .24 + (q.a || .15) * .6 && (q.h || .1) > .055) { nr = al; st = la; } } } if (st !== null) { tech = 1; if (P.sk > .7 && v > 3.4 && P.j > .35 && !b.hopT) b.hopT = nr; else if (dt0 > .8) { const w = b.lat + st + (st > 0 ? -1 : 1) * .46; dw = clamp(w, -p.w - .12, p.w + .12); dt0 = .8; } } }
    b.cap = cap; b.dw = dw; b.tech = tech;
  };
  /* המכשול הבא בכיוון הנסיעה */
  const nextF = (b, R, p, P) => { let f = null, u = 99; for (const q of R.ft) { if (q.d !== p.d) continue; const e = (q.i - p.i) * p.d * R.ds; if (e > -3.4 && e < 17 && e < u) { u = e; f = q; } } b.fe = f; b.fu = u; if (f && b.fd !== f.id) { b.fd = f.id; const E = A.ENH.state ? A.ENH.state() : {}; b.fq = decide(P, f, b.a.sd, E.soil || 0); } };

  /* ---------- צעד של רוכב ---------- */
  const _p = {}, _q = {}, TP = {}, _ob = [];
  const target = (a, R, b) => { const t = now(), g = group(a, R, t); when(R, t - g.back, _q); _q.c -= g.slot * (a.K.bike ? .95 : .5); const N = a.net; if (N && t - N.t < 3) { _q.c = N.c + N.v * (t - N.t) / R.ds; _q.v = N.v; if (!N.v) _q.st = 1; } if (b) { b.gs = g.s ?? 0; b.gw = g.two > .5; b.gl = g.lat; } return _q; };
  const step = (b, dt) => {
    const a = b.a, R = a.R, P = a.P || (a.P = pers(a.sd, a.gk || 0, a.kind)), q = target(a, R, b); let ct = q.c, vt = q.v; const st = q.st, ns = q.ns;
    if (b.fresh) { b.c = ((ct % R.L) + R.L) % R.L; b.sv = vt; b.lat = 0; b.lv = 0; b.tS = 0; b.cap = 99; b.dw = null; b.tech = 0; b.fe = null; b.fd = -1; b.err = 0; b.gr = 0; b.spr = 0; b.hopT = 0; b.wh = 0; b.tr = null; b.air = 0; }
    place(R, b.c, b.lat, _p, 1); const p = _p, first = b.fresh; if (b.fresh) { b.x = p.x; b.z = p.z; b.y = p.h; b.psi = psiTo(p.dx, p.dz); b.v = vt; b.ps = 0; b.D = hyp(PL.x - b.x, PL.z - b.z); }
    /* צד האופניים של השחקן: מתאים קצב לזמן מה */ const ex = PL.x - b.x, ez = PL.z - b.z, D = hyp(ex, ez); b.D = D; let bud = 0; { const al = ex * p.dx + ez * p.dz, sm = PL.fx * p.dx + PL.fz * p.dz > .72; if (!st && sm && D < 13 && PL.v > 2 && P.soc > .35 && (a.bud || 0) < 40) { a.bud = (a.bud || 0) + dt; bud = 1; vt = clamp(PL.v * (1 + clamp((al + (a.h - .4) * 6) * .05, -.25, .22)), R.v0 * .5, R.v0 * (1.15 + P.sk * .4)); ct = b.c; if (D < 7 && !a.look && now() > (a.lk || 0)) { a.look = 1.3; a.lk = now() + 5 + a.h * 7; } } else if (D > 25) a.bud = Math.max(0, (a.bud || 0) - dt * .3); }
    if ((b.tS -= dt) <= 0) { b.tS = D < 45 ? .1 : D < 90 ? .2 : .4; sense(b, a, R, p, P, dt); nextF(b, R, p, P); }
    let cap = b.cap; const f = b.fe, u = b.fu; if (b.fe) b.fu -= b.sv * dt; if (b.spr > now() && !st) vt *= 1.22;
    const C = R.C, ci = k => { const j = clamp(Math.round(p.i + k * p.d), 0, R.n - 1); return C[j] * p.d; }, k2 = ci(2), k6 = ci(6);
    if (E().wet > .4 && abs(k2) > .05) cap = Math.min(cap, Math.sqrt(P.lat * .62 / abs(k2)));
    let want = p.f & 4 ? p.w * clamp(8 * k2 - 5 * k6, -1, 1) * P.sk + p.w * .25 : Math.min(p.w, .12), dodge = 0; if (b.gl) want = b.gl * Math.max(p.w, .5) / .5 * .8; want += .13 * P.wob * NZ(now() * 7, a.gk || 0, a.sd % 71) * Math.min(1, p.w * 2);
    /* לפני עצירה זזים לצד השביל, ובפניית פרסה פותחים קשת */ if (ns < 3.4) want = okLat(b, p, p.w + .35, 1) ? p.w + .35 - (a.gk % 2 ? .75 : 0) - (a.gn > 1 ? 0 : a.h * .5) : p.w; if (first && st) b.lat = want; const N = R.n - 1, eu = Math.min(abs(b.c - N), b.c, R.L - b.c); if (eu < 3.2) { want = okLat(b, p, 1.1, 1) ? 1.1 : Math.max(p.w, .5); if (eu < 1.5) cap = Math.min(cap, 1.7); }
    if (f) { if (b.fq === 'avoid' && u < 9 && u > -2.6) { const w = f.hw + .55, s = okLat(b, p, w, 1) ? w : okLat(b, p, -w, 1) ? -w : null; if (s === null) b.fq = 'slow'; else { want = s; dodge = 1; if (u < 5) cap = Math.min(cap, 2.8); } } else if (b.fq === 'slow' && u < 5 && u > -1) cap = Math.min(cap, lerp(2, 3.6, P.sk)); else if (b.fq === 'jump' && u < 12) { want *= .3; if (u < 9 && b.sv < 5.6) vt = Math.max(vt, lerp(4.9, 7.1, P.sk)); } if (u < 6 && u > -3) b.tech = 1; }
    if (b.dw !== null && !(dodge && abs(b.dw) < .5)) { want = b.dw; dodge = 1; }
    TP.cu = .14 + P.sk * .1; TP.vm = 3.6; TP.brk = P.brk; TP.eb = 5.6; TP.acc = P.acc * (b.spr > now() ? 1.7 : 1) * (vt > b.sv && f && b.fq === 'jump' ? 1.5 : 1); if (b.air > .05) { cap = Math.max(cap, b.sv); vt = b.sv; TP.brk = .1; }
    const c0 = b.c; track(b, R, ct, vt, dt, TP, cap); if (bud) b.err = 0; latStep(b, clamp(want, -1.9, 1.9), dt, b.air > .05 ? .1 : Math.min(dodge ? 1.7 : .9, .34 * b.sv + (b.sv > .25 ? .06 : 0)));
    place(R, b.c, b.lat, _p, 1); b.x = p.x; b.z = p.z; b.v = b.sv; b.st = st && b.sv < .12 ? 1 : 0; b.sa = q.sa; b.sl_ = q.sl; b.hd = [p.dx, p.dz]; if (b.sv > .25) { const h = p.ut ? psiTo(p.dx, p.dz) : psiTo(p.dx * b.sv - p.dz * b.lv, p.dz * b.sv + p.dx * b.lv), e = wrap(h - b.psi), mx = (b.sv < 2 ? 2.4 : 2.9) * dt; const dp = clamp(e * Math.min(1, dt * 11), -mx, mx); b.psi += dp; b.yr = (b.yr || 0) + (dp / Math.max(dt, .001) - (b.yr || 0)) * Math.min(1, dt * 7); } else b.yr = (b.yr || 0) * (1 - Math.min(1, dt * 6));
    a.look = Math.max(0, (a.look || 0) - dt); if (b.wt > 0) b.wt -= dt; if (b.bell > 0) b.bell -= dt; b.fresh = 0; void c0;
  };
  const E = () => A.ENH.state ? A.ENH.state() : { wet: 0 };

  /* ---------- הגוף: קפיצה, נחיתה, טריק, וילי, ותנוחה ---------- */
  const TRK = [['nofoot', .5, .5], ['whip', .42, .1], ['cancan', .56, .6], ['nohand', .72, .75], ['whip', .42, .1], ['superman', .9, .88], ['360', .98, .84]];
  const airTime = (b, vy, y0) => { const f0 = sin(b.psi), f1 = -cos(b.psi); let t = .1; for (; t < 1.7; t += .06) if (y0 + vy * t - 4.9 * t * t < A.owH(b.x + f0 * b.sv * t, b.z + f1 * b.sv * t)) break; return t; };
  const HANDS = {
    wave: p => { p.hL.set(.16, 1.24 + sin(now() * 9) * .02, -.44 + sin(now() * 9) * .06); }, gog: p => { p.hR.set(p.hd.x + .1, p.hd.y + .02, .1); }, hip: p => { p.hR.set(p.hip.x + .02, p.hip.y + .1, .25); }, thumb: p => { p.hL.set(.1, 1.05, -.42); }, rest: p => { p.hR.set(p.hip.x + .28, p.hip.y + .02, .17); }, shake: p => { p.hR.set(-.02 + sin(now() * 11) * .04, .5 + sin(now() * 13) * .05, .44); } };
  const ride = (b, dt, vis) => {
    const a = b.a, P = a.P, g = b.g, dst = b.D, fx = sin(b.psi), fz = -cos(b.psi), t = now();
    const hF = A.owH(b.x + fx * .6, b.z + fz * .6), hR = A.owH(b.x - fx * .6, b.z - fz * .6), y = (hF + hR) / 2, th = clamp(Math.atan2(hF - hR, 1.2), -.65, .65); b.sl = (b.sl || 0) + (th - (b.sl || 0)) * Math.min(1, dt * 2);
    if (b.yy === undefined || dt <= 0) { b.yy = b.gyy = y; b.gv = b.jd = b.ld = b.cel = 0; b.vy = 0; b.th = th; b.cm = 0; b.cv = 0; b.gy = 0; b.air = 0; }
    /* המראה: הגוף עף כשהקרקע בורחת מהר מנפילה חופשית. מי שמחליט לקפוץ מתכווץ לפני השפה ונפתח עליה */
    const f = b.fe, u = b.fu, jp = f && b.fq === 'jump' && b.v > 3.6; let pre = 0; if (jp && !b.air) { if (u < 3.4 && u > .55) pre = ss(3.4, 1.4, u); } if (b.hopT > 0) { b.hopT -= b.v * dt; if (b.hopT < 1.6) pre = Math.max(pre, .8); }
    const y0 = b.yy; b.vy -= 9.8 * dt; let ny = b.yy + b.vy * dt, up = 0; const gv = clamp((y - (b.gyy ?? y)) / Math.max(dt, .001), -5, 4.2); b.gyy = y;
    if (!b.air && b.t === 2 && dt > 0) { if (jp && !b.jd && u < .45 && u > -1.6) { b.jd = f.id + 1; up = .55 + P.sk * (f.k === 'kick' ? 1.35 : .9); } else if (b.hopT < 0) { up = 1.35 + P.sk * .5; b.hopT = 0; } } if (!f || b.jd && f.id + 1 !== b.jd) b.jd = 0;
    if (up) { b.vy = Math.max(0, Math.max(gv, b.sv * sin(Math.max(0, b.pth || 0)) * .95)) + up; ny = y + b.vy * dt + .012; b.cv -= 2.6; const T = airTime(b, b.vy, y); b.at = T; if (T > .4 && P.sk > .5 && h3(a.sd, a.gk || 0, Math.floor(t)) < P.trick) { const L = TRK.filter(q => T >= q[1] && P.sk >= q[2]); if (L.length) { const q = L[Math.floor(h3(a.sd, Math.floor(t), 9) * L.length)]; b.tr = { id: q[0], t: 0, T: T * .92, d: h3(a.sd, Math.floor(t), 3) < .5 ? 1 : -1 }; } } }
    if (!up && (ny <= y + .012 || b.v < 2.5 || b.t === 1)) { /* על הקרקע */ if (b.air > .07) { const hit = clamp(gv - b.vy, 0, 6); b.cv += hit * 2.5; b.ld = .35; if (b.tr) { b.tr = null; if (hit < 4 && P.soc > .5 && P.trick > .4 && a.h < .5) b.cel = 1.2; } } ny = y; const k = b.t === 2 ? 1 : .25; if (dt > 0) b.cv += clamp((gv - (b.gv || 0)) * .5 * k, -.9, .9); b.vy = b.t === 2 ? clamp(gv, -4, 3.6) : Math.min(0, gv); b.air = 0; } else b.air += dt; b.gv = gv; b.pth = th;
    b.yy = b.t === 2 ? ny : y0 + (y - y0) * Math.min(1, dt * 14); b.y = y; if (b.ld > 0) b.ld -= dt; const fly = b.air > .07 ? 1 : 0;
    /* קפיץ-בולם של הרוכב והמזלג */ if (dt > 0) { const h = Math.min(dt, .033); b.cv += (-b.cm * 95 - b.cv * 11) * h; b.cm = clamp(b.cm + b.cv * h, -.6, 1.1); }
    /* וילי קצר בישורת, למי שיודע */ if (b.wh > 0) { b.wh -= dt; if (b.v < 2 || b.cap < b.v + .5 || b.tech || abs(b.yr) > .5) b.wh = Math.min(b.wh, .25); } else if (b.t === 2 && P.trick > .4 && dst < 70 && !fly && b.v > 3 && b.v < 6.4 && b.sl > -.02 && b.sl < .07 && abs(b.yr) < .15 && !b.tech && !f && b.cap > 50 && h3(a.sd, a.gk || 0, Math.floor(t * 2)) < .012 * P.trick) b.wh = 1.6 + 2.6 * P.j; b.wk = (b.wk || 0) + ((b.wh > .3 ? .42 + .05 * sin(t * 5.3) : 0) - (b.wk || 0)) * Math.min(1, dt * (b.wh > .3 ? 5 : 4));
    b.th += ((fly ? clamp(b.vy * .075, -.34, .3) : th) - b.th) * Math.min(1, dt * (fly ? 5 : 13));
    g.visible = g.matrixWorldAutoUpdate = vis; if (!vis) return;
    let id = '', prog = 0, wy = 0, trk = 0; if (b.tr) { const q = b.tr; q.t += dt; prog = clamp(q.t / q.T, 0, 1); trk = sin(prog * PI); if (q.id === '360') wy = q.d * TAU * ss(.04, .93, prog); else { id = q.id; if (q.id === 'whip') wy = q.d * .62 * trk; } if (prog >= 1) b.tr = null; }
    const yaw = b.yr * Math.min(1, b.v / 1.5), ln = clamp(b.v * yaw / 9.8 * 1.05, -.62, .62) + (id === 'whip' ? wy * .5 : 0); b.ln = (b.ln || 0) + (ln - (b.ln || 0)) * Math.min(1, dt * 6); b.foot = (b.foot || 0) + ((b.v < .45 ? 1 : 0) - (b.foot || 0)) * Math.min(1, dt * (b.v < .45 ? 4 : 6)); b.spin = (b.spin || 0) + b.v / .35 * dt;
    const uph = Math.max(0, b.sl), coast = fly || pre > .2 || b.tech && b.v > 3 || b.sl < -.045 || b.ac < -.35 || b.v > (a.R.v0 || 5) * 1.22; if (!coast && b.v > .4) { const cd = clamp(b.v * (1.35 + uph * 5), 3.2, 10.5) * Math.min(1, .35 + b.v * .5); b.cr = (b.cr || 0) + cd * dt; } else { const o = abs(b.ln) > .2 ? (b.ln > 0 ? PI / 2 : -PI / 2) : 0, q = Math.round(((b.cr || 0) - o) / (abs(b.ln) > .2 ? TAU : PI)) * (abs(b.ln) > .2 ? TAU : PI) + o; b.cr = (b.cr || 0) + clamp(q - (b.cr || 0), -7 * dt, 7 * dt); }
    const sw = b.v < 1.6 ? sin(t * 2.4 + b.ix) * .035 * (1 - b.foot) : coast ? 0 : sin(b.cr) * .024 * (1 + uph * 7 + (b.ac > .8 ? 1.2 : 0)), wh = b.wk || 0;
    X.lift(b, dt); const pi = b.th + wh; g.position.set(b.x, b.yy + b.lf + .556 * cos(b.ln) + sin(wh) * .46, b.z); g.rotation.set(b.ln + sw - b.foot * .1, PI / 2 - b.psi - wy, pi, 'YZX');
    const fr = (b.fr = (b.fr || 0) + 1), far = dst > 55; if (far && fr % 2) return; const steer = clamp(yaw * lerp(.42, .1, ss(1.5, 7, b.v)) + (id === 'whip' ? -wy * .6 : 0), -.6, .6) + b.foot * .12 + (b.v < 1.6 ? sin(t * 2.4 + b.ix + 1) * .05 * (1 - b.foot) : 0), brake = b.ac < -.5 && !fly ? clamp(-b.ac / 3.4, .25, 1) : 0, cm = b.cm || 0;
    b.bm.update({ sF: fly ? 0 : clamp(.02 + abs(b.sl) * .04 + cm * .09 + brake * .025 - wh * .05, 0, .15), sR: fly ? 0 : clamp(.02 + cm * .08 + wh * .05, 0, .14), spin: [b.spin, b.spin], crank: b.cr || 0, whip: 0, C: {}, steer, brake });
    /* לאן מסתכלים: פנייה קרובה, מי שמולי, השחקן, או סתם מסביב כשעומדים */
    let hy = 0, post = null; const face = (x, z) => -clamp(wrap(psiTo(x - b.x, z - b.z) - b.psi), -1.15, 1.15); if (a.look > 0) hy = face(PL.x, PL.z); else if (b.wt > 0 && b.wch && b.wch.a) hy = face(b.wch.x, b.wch.z); else if (b.st) hy = sin(t * .5 + b.ix * 1.7) * .75; else if (a.gk === 0 && a.gn > 1 && h3(a.sd, Math.floor(t / 11)) < .3 && t % 11 < 1.3 && !b.tech && b.v < 6.5) hy = 1.05; if (wy && id !== '') hy += wy * .7; b.hy = (b.hy || 0) + (hy - (b.hy || 0)) * Math.min(1, dt * 5);
    if (b.cel > 0) { b.cel -= dt; post = HANDS.thumb; } if (a.wv > 0) { a.wv -= dt; post = HANDS.wave; } else if (a.look > 1.0 && a.h < .35 && dst < 10 && !fly && b.v < 7 && !(a.cd > t)) { a.wv = 1; a.cd = t + 60; }
    if (b.st && b.foot > .8 && !post) { const q = Math.floor(t / 6 + b.ix * .37), r = h3(a.sd, a.gk || 0, q); post = r < .16 ? HANDS.gog : r < .38 ? HANDS.hip : r < .62 ? HANDS.rest : r < .72 ? HANDS.shake : null; if (post) { const x = ss(0, .5, t / 6 + b.ix * .37 - q > .5 ? (1 - (t / 6 + b.ix * .37 - q)) * 6 : (t / 6 + b.ix * .37 - q) * 6), h = post; post = p => { const r0 = p.hR.clone(), l0 = p.hL.clone(); h(p); p.hR.lerpVectors(r0, p.hR.clone(), x); p.hL.lerpVectors(l0, p.hL.clone(), x); }; } }
    const pump = clamp(cm * 1.15 + pre * .95 - (up ? .5 : 0) + (fly ? .28 * ss(.05, .25, b.air) : 0) + (b.tech ? .12 : 0), -.7, 1.15);
    if (A.HU && A.HU.ready) A.rideSet(b.rd, b.bm, { id, prog, trick: trk && id && id !== 'whip' ? trk : wy ? trk * .4 : 0, crank: b.cr || 0, v: b.v, th: b.th, ln: b.ln, air: fly, brake, steer, foot: b.foot, pump, tech: b.tech || pre > .1 || b.ld > 0 ? 1 : 0, lean: wh ? -wh * 1.1 : 0, road: b.t === 1 ? (b.road ? 1 : -1) : 0, hy: b.hy, post }, far ? dt * 2 : dt, dst > 60);
    else if (b.t === 2) { const ps = A.riderPose(id, prog, b.cr || 0, clamp(uph * 2.2 - (coast ? .35 : 0), -.6, .6), b.foot, brake); ps.hip.y -= pump * .1; ps.sh.y -= pump * .07; b.bm.grip && b.bm.grip(ps, 0); b.rd.set(ps, b.hy); }
    else X.seat(b, b.cr || 0, { low: /^road/.test(a.kind) ? 1 : .1, st: uph > .09 && b.v > 1.5 ? 1 : 0, foot: b.foot, hy: b.hy, gx: b.gx, gy: b.gy, wave: a.wv > 0 ? 1 : 0 });
  };
  return { STY, pers, plan, when, whenU, group, place, track, latStep, okLat, pt, step, ride, target, sense, decide, airTime };
};
