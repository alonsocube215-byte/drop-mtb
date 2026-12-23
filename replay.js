/* שידור חוזר ומצב צילום.
   הקלטה: מה שבאמת צויר (מיקום האופניים, 17 עצמות הרוכב, בולמים, גלגלים, כידון), ולא רק מסלול. לכן השחזור זהה למה שקרה.
   הכול נכתב לחוצצים קבועים שממוחזרים (rec), בלי הקצאות בזמן רכיבה.
   שחזור: לולאה משלו כשהמשחק עצור. לא מריץ פיזיקה, לא נוגע בהתקדמות, ולא שולח לרשת כלום חוץ מהנוכחות הרגילה שלי.
   replay-cam.js = מצלמות ובמאי · photo.js = עדשה, חשיפה וצילום · replay-ui.js = הממשק */
import camKit from './replay-cam.js';
import photoKit from './photo.js';
import videoKit from './video.js';
import uiKit from './replay-ui.js';

export default function replay(A, EVH, ENH, RPL) {
  const { THREE, clamp } = A, TAU = Math.PI * 2, abs = Math.abs, hyp = Math.hypot, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const weak = matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory || 8) <= 4;
  /* מקטע = 512KB. הטבעת מוגבלת: כשהיא מלאה, המקטע הישן ביותר ממוחזר */
  const SEG = 1 << 18, MAXS = weak ? 16 : 44, CLIPS = weak ? 6 : 12;
  const K_R = 1, K_P = 2, K_V = 3, K_S = 4, K_O = 5, RL = 156, HL = 18, EL = 16, PL = 92, SL = 50, OL = 16, VN = 16;
  const i16 = x => x > 32767 ? 32767 : x < -32767 ? -32767 : x !== x ? 0 : Math.round(x), QS = 32767, PS = 4000;

  /* ================= הקלטה ================= */
  const mk = () => { const b = new ArrayBuffer(SEG * 2); return { I: new Int16Array(b), F: new Float32Array(b), n: 0, t0: 0, t1: 0 }; };
  const R = { T: 0, fr: 0, ring: [], free: [], cur: null, W: null, ver: 0, ENT: [], env: [], hl: [], pend: [], mk: [], cap: 0, lf: 0, sl: 0, lm: -9, lr: -9, lp: -9, lv: -9, ls: -9, le: -9, me: -1, meR: null, meB: null, st: 0, ms: 0, nid: 1 };
  const room = n => { let s = R.cur; if (s && s.n + n <= SEG) return s; s = R.free.pop() || (R.ring.length >= MAXS ? R.ring.shift() : mk()); s.n = 0; s.t0 = s.t1 = R.T; R.ring.push(s); return R.cur = s; };
  /* העולם מתחלף: לא מחזיקים שום הפניה לישן */
  RPL.drop = W => { if (P.on) leave(true); if (P.W === W || !W) { P.W = P.live = P.ma = P.foc = null; P.mes = []; P.grp = null; if (P.used) P.used.clear(); if (P.still) P.still.clear(); } if (ACT.W === W) { ACT.W = null; ACT.m.clear(); } if (R.W === W) reset(null); };
  const reset = W => { while (R.ring.length) R.free.push(R.ring.pop()); R.cur = null; R.W = W; R.ver++; R.env.length = R.mk.length = R.pend.length = 0; R.me = -1; R.meR = null; D.air = null; D.last = null; D.run.length = 0; R.lm = R.lr = R.lp = R.lv = R.ls = R.le = -9; };
  const head = (s, kind, ent, len) => { const p = s.n; s.I[p] = kind | (len >> 1) << 3; s.I[p + 1] = ent; s.F[(p >> 1) + 1] = R.T - s.t0; s.n = p + len; s.t1 = R.T; return p; };
  const plain = o => { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return null; } };
  const ent = i => { i.i = R.ENT.length; R.ENT.push(i); return i.i; };
  /* מי זה: מספיק כדי לבנות אותו שוב, גם אחרי שיצא מהמשחק */
  const ghostInfo = (k, r, nm) => ({ k, nm: nm || '', b: A.BIKES.some(b => b.id === r.bm.id) ? r.bm.id : plain(r.bm.B), col: r.rd.src ? r.rd.src[0] : '#f2c230', lk: r.rd.src ? (r.rd.src[1] === 'old' ? 'old' : plain(r.rd.src[1])) : null });
  const near = n => { const D = new Float32Array(n), O = new Array(n), X = new Array(n), q = { n: 0, O, X, clear() { q.n = 0; }, add(d, o, x) { if (q.n === n && d >= D[n - 1]) return; let i = q.n < n ? q.n++ : n - 1; while (i > 0 && D[i - 1] > d) { D[i] = D[i - 1]; O[i] = O[i - 1]; X[i] = X[i - 1]; i--; } D[i] = d; O[i] = o; X[i] = x; } }; return q; };
  const NR = near(weak ? 6 : 10), NP = near(weak ? 8 : 14), NV = near(weak ? 16 : 34), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _w = new THREE.Vector3(), _u = new THREE.Quaternion();
  const SC = new Int16Array(119 + HL);
  const bonesTo = (I, p, rd) => { const B = rd.body && rd.body.bones; if (!B) return; for (let i = 0; i < 17; i++) { const b = B[i], a = b.position, q = b.quaternion; I[p++] = i16(a.x * PS); I[p++] = i16(a.y * PS); I[p++] = i16(a.z * PS); I[p++] = i16(q.x * QS); I[p++] = i16(q.y * QS); I[p++] = i16(q.z * QS); I[p++] = i16(q.w * QS); } };
  const handsTo = (I, p, rd) => { for (const h of rd.hands) { const a = h.position, q = h.quaternion, m = h.userData.m, t = m && m.morphTargetInfluences; I[p++] = i16(a.x * PS); I[p++] = i16(a.y * PS); I[p++] = i16(a.z * PS); I[p++] = i16(q.x * QS); I[p++] = i16(q.y * QS); I[p++] = i16(q.z * QS); I[p++] = i16(q.w * QS); I[p++] = t ? i16(t[0] * 1000) : 0; I[p++] = t ? i16(t[1] * 1000) : 0; } };
  const old = rd => !!(rd.hands && rd.src && rd.src[1] === 'old');
  /* מיקום בעולם של קבוצה c שיושבת בתוך g (או ישר בסצנה) */
  const world = (g, c) => { if (!g || c.parent !== g) { _v.copy(c.position); _q.copy(c.quaternion); } else { _v.copy(c.position).applyQuaternion(g.quaternion).add(g.position); _q.copy(g.quaternion).multiply(c.quaternion); } };
  const rider = (e, g, bm, rd, cap, ext) => {
    const h = old(rd), len = RL + (h ? HL : 0) + (ext ? EL : 0), s = room(len), p = head(s, K_R, e, len), I = s.I, F = s.F, f = p >> 1, st = bm.st || {}, C = st.C || {}, sp = st.spin || [0, 0];
    world(g, bm.group); F[f + 2] = _v.x; F[f + 3] = _v.y; F[f + 4] = _v.z; I[p + 22] = i16(_q.x * QS); I[p + 23] = i16(_q.y * QS); I[p + 24] = i16(_q.z * QS); I[p + 25] = i16(_q.w * QS);
    world(g, rd.group); F[f + 5] = _v.x; F[f + 6] = _v.y; F[f + 7] = _v.z; I[p + 26] = i16(_q.x * QS); I[p + 27] = i16(_q.y * QS); I[p + 28] = i16(_q.z * QS); I[p + 29] = i16(_q.w * QS);
    F[f + 8] = sp[0] || 0; F[f + 9] = sp[1] || 0; F[f + 10] = st.crank || 0; I[p + 30] = i16((st.whip || 0) * 5000); I[p + 31] = i16((st.sF || 0) * 1e5); I[p + 32] = i16((st.sR || 0) * 1e5); I[p + 33] = i16((st.steer || 0) * 4000); I[p + 34] = i16((st.brake || 0) * 1000);
    I[p + 35] = (st.fingers === false ? 0 : 1) | (C.flat ? 2 : 0) | (C.bent ? 4 : 0) | (C.derail ? 8 : 0) | (h ? 128 : 0) | (ext ? 256 | (ext.ground ? 16 : 0) | (ext.dead ? 32 : 0) : 0);
    if (cap) { I.set(SC.subarray(0, 119), p + 36); if (h) I.set(SC.subarray(119), p + RL); } else { bonesTo(I, p + 36, rd); if (h) handsTo(I, p + RL, rd); } I[p + 155] = 0;
    if (ext) { const o = ext, q = p + len - EL, rb = o.W.rig; I[q] = i16((o.ground ? o.v : o.vh || o.v) * 100); I[q + 1] = i16((o.vy || 0) * 100); I[q + 2] = i16((o.u || 0) * 100); I[q + 3] = i16((o.slip || 0) * 1000); I[q + 4] = i16((o.skid || 0) * 1000); I[q + 5] = i16((o.wsp || 0) * 1000); I[q + 6] = i16((o.rgh || 0) * 1000); I[q + 7] = i16((o.airT || 0) * 1000); I[q + 8] = i16(R.lf * 1000); I[q + 9] = MI.get(o.cF && o.cF.m) || 0; I[q + 10] = MI.get(o.cR && o.cR.m) || 0; I[q + 11] = o.trick ? 1 + A.TRICKS.findIndex(t => t === o.trick.d) : 0; I[q + 12] = i16(R.sl * 1000); I[q + 13] = i16((o.y - rb.position.y) * 1000); I[q + 14] = i16(Math.atan2(Math.sin(o.psi), Math.cos(o.psi)) * 1e4); I[q + 15] = 0; R.lf = R.sl = 0; }
  };
  let MK = [], MI = new Map(); const mats = () => { if (!MK.length && A.MTL) { MK = Object.keys(A.MTL); MK.forEach((k, i) => MI.set(A.MTL[k], i)); } };
  /* גוף ראשון: התנוחה המלאה נלכדת כל פריים שני */
  const cap = o => { bonesTo(SC, 0, o.rd); if (old(o.rd)) handsTo(SC, 119, o.rd); R.cap = 1; }; RPL.body = cap;
  const human = (e, h) => { const s = room(PL), p = head(s, K_P, e, PL), I = s.I, f = p >> 1, g = h.g, b = h.body, bn = h.bn; s.F[f + 2] = g.position.x; s.F[f + 3] = g.position.y; s.F[f + 4] = g.position.z; let k = p + 10; const Q = q => { I[k++] = i16(q.x * QS); I[k++] = i16(q.y * QS); I[k++] = i16(q.z * QS); I[k++] = i16(q.w * QS); }, P3 = v => { I[k++] = i16(v.x * PS); I[k++] = i16(v.y * PS); I[k++] = i16(v.z * PS); }; Q(g.quaternion); P3(b.position); Q(b.quaternion); P3(bn.pelvis.position); for (const n of A.HU.bones) Q(bn[n].quaternion); };
  const SF = ['t', 'v', 'a', 'phi', 'del', 'pth', 'wh', 'whv', 'cr', 'cv', 'ft', 'kk', 'look', 'sF', 'sR'];
  const scoot = (e, c) => { const s = room(SL), p = head(s, K_S, e, SL), F = s.F, f = p >> 1, g = c.g, S = c.S; F[f + 2] = g.position.x; F[f + 3] = g.position.y; F[f + 4] = g.position.z; s.I[p + 10] = i16(g.rotation.x * 1e4); s.I[p + 11] = i16(g.rotation.y * 1e4); s.I[p + 12] = i16(g.rotation.z * 1e4); s.I[p + 13] = 0; let k = f + 7; for (const n of SF) F[k++] = S[n] || 0; F[k++] = S.fp.x; F[k++] = S.fp.y; F[k++] = S.fp.h; };
  const cars = () => { const n = NV.n, len = 4 + n * VN, s = room(len), p = head(s, K_V, n, len), I = s.I, F = s.F, KT = A.TRAF().KT; /* סדר קבוע לפי מספר הרכב: דחיסה טובה יותר */for (let i = 1; i < n; i++) { const v = NV.O[i]; let j = i - 1; while (j >= 0 && NV.O[j].id > v.id) { NV.O[j + 1] = NV.O[j]; j--; } NV.O[j + 1] = v; }
    for (let i = 0; i < n; i++) { const v = NV.O[i], q = p + 4 + i * VN, f = q >> 1, P = v.g.position, bl = R.T % .8 < .42 ? 1 : 0, hz = v.wait > 0 && v.t === 'bus'; I[q] = v.id & 32767; I[q + 1] = KT.indexOf(v.t); I[q + 2] = v.ci; I[q + 3] = (v.blink === -1 || hz ? bl : 0) | (v.blink === 1 || hz ? bl : 0) << 1; F[f + 2] = P.x; F[f + 3] = P.y; F[f + 4] = P.z; I[q + 10] = i16((v.hd || 0) * 1e4); I[q + 11] = i16((v.pi || 0) * 1e4); I[q + 12] = i16((v.ln || 0) * 1e4); I[q + 13] = i16((v.st || 0) * 1e4); I[q + 14] = i16((v.spin % TAU) * 5000); I[q + 15] = i16((v.br || 0) * 1000); } };
  const oid = (o, mkI) => { if (o._rv !== R.ver) { o._rv = R.ver; o._re = ent(mkI()); } return o._re; };

  RPL.rec = (o, dt) => {
    if (RPL.open || RPL.off || !o.W || !o.rd || A.MAP.id !== 'city') return; const c0 = performance.now(); if (R.W !== o.W) reset(o.W); mats(); R.T += dt; R.fr++; const t = R.T, W = o.W, rig = W.rig;
    R.lf = Math.max(R.lf, o.landFx || 0); R.sl = Math.max(R.sl, o.slap || 0); watch(o, dt, t);
    /* אני: כל פריים */
    if (R.meR !== o.rd || R.meB !== o.bm) { R.meR = o.rd; R.meB = o.bm; R.me = ent(ghostInfo('me', o, A.inStory() ? 'נועם' : A.MP.name || '')); }
    const fp = A.camMode === 0 && !o.cr; if (fp) { if (R.cap && t - R.lm > 1 / 76) { rider(R.me, o.bm.group.parent === rig ? rig : null, o.bm, o.rd, 1, o); R.lm = t; } R.cap = 0; RPL.body = R.fr & 1 ? null : cap; } else { RPL.body = cap; if (t - R.lm > 1 / 76) { rider(R.me, o.bm.group.parent === rig ? rig : null, o.bm, o.rd, 0, o); R.lm = t; } }
    const story = A.inStory(), L = A.LIV.dbg && A.LIV.dbg.B, X = o.x, Z = o.z;
    /* רוכבים אחרים: חברים קודם, אחר כך החבורה ורוכבי העיר. 30 בשנייה */
    if (t - R.lr > 1 / 31) { R.lr = t; NR.clear();
      for (const g of A.MP.ghosts.values()) if (g.g.visible) { const d = hyp(g.x - X, g.z - Z); if (d < 260) NR.add(d - 1000, g, 1); }
      if (story && A.story) for (const r of A.story.bods()) if (r.g && r.g.visible) { const d = hyp(r.x - X, r.z - Z); if (r.bm && r.rd) { if (d < 160) NR.add(d - 500, r, 2); } else if (r.car && d < 200) { const s = room(OL), p = head(s, K_O, oid(r, () => ({ k: 'obj' })), OL), f = p >> 1, g = r.g, q = g.quaternion; s.F[f + 2] = g.position.x; s.F[f + 3] = g.position.y; s.F[f + 4] = g.position.z; s.I[p + 10] = i16(q.x * QS); s.I[p + 11] = i16(q.y * QS); s.I[p + 12] = i16(q.z * QS); s.I[p + 13] = i16(q.w * QS); s.F[f + 7] = r.spin || 0; } }
      if (L && L.W === W && !story) for (let i = 0; i < L.bk.length; i++) { const b = L.bk[i]; if (b.g.visible) { const d = hyp(b.g.position.x - X, b.g.position.z - Z); if (d < 120) NR.add(d, b, 3); } }
      for (let i = 0; i < W.riders.length; i++) { const b = W.riders[i]; if (!b.liv && b.bm && b.rd && b.g.visible) { const d = hyp(b.g.position.x - X, b.g.position.z - Z); if (d < 110) NR.add(d, b, 4 + i); } }
      for (let i = 0; i < NR.n; i++) { const b = NR.O[i], k = NR.X[i]; rider(oid(b, () => k === 1 ? ghostInfo('peer', b, b.nm) : k === 2 ? ghostInfo('gang', b, b.name || '') : k === 3 ? { k: 'ai', x: L.bk.indexOf(b) } : { k: 'pump', x: k - 4 }), b.g, b.bm, b.rd, 0, null); } }
    else if (t - R.lp > 1 / 16) { R.lp = t; NP.clear(); for (let i = 0; i < W.people.length; i++) { const h = W.people[i].p; if (!h.hu || !h.bn || !h.g.visible) continue; const d = hyp(h.g.position.x - X, h.g.position.z - Z); if (d < 75) NP.add(d, h, i); } for (let i = 0; i < NP.n; i++) human(oid(NP.O[i], () => ({ k: 'man', x: NP.X[i] })), NP.O[i]); }
    else if (t - R.lv > 1 / 12 && W.traffic && W.traffic.V) { R.lv = t; NV.clear(); for (const v of W.traffic.V) if (v.on && !v.rm) { const d = hyp(v.g.position.x - X, v.g.position.z - Z); if (d < 170) NV.add(d, v, 0); } if (NV.n) cars(); }
    else if (t - R.ls > 1 / 16 && W.scoots) { R.ls = t; for (let i = 0; i < W.scoots.length; i++) { const c = W.scoots[i]; if (c.S && c.g.visible && hyp(c.g.position.x - X, c.g.position.z - Z) < 80) scoot(oid(c, () => ({ k: 'scoot', x: i })), c); } }
    if (t - R.le > 2) { R.le = t; const s = ENH.state ? ENH.state() : null; R.env.push([t, ENH.now ? ENH.now() : 0, s ? s.wet : 0, s ? s.soil : 0, s ? s.pud : 0, story ? (A.story.night ? 2 : 1) : 0]); if (R.env.length > 900) R.env.shift(); R.ENT[R.me].dz = A.DIRT.code(A.DIRT.of(o.B.id)); }
    R.ms += (performance.now() - c0 - R.ms) * .05;
  };

  /* ================= רגעים מיוחדים: זיהוי תוך כדי רכיבה ================= */
  const D = { air: null, last: null, run: [], sp: 0, spT: -99, nm: -99, wh: 0, cr: 0 };
  const TYPE = { jump: 'קפיצה', trick: 'טריק', crash: 'התרסקות', hold: 'איזון', near: 'כמעט', speed: 'מהירות', flow: 'רצף' };
  const note = (type, a, b, pk, label, score) => { const q = { id: R.nid++, type, t0: a, t1: b, pk, label, score, ver: R.ver }; R.pend.push(q); return q; };
  const jlab = q => `${q.d.toFixed(q.d < 10 ? 1 : 0)} מ׳ · ${q.air.toFixed(1)} שנ׳ באוויר`;
  const watch = (o, dt, t) => {
    if (o.dead) { if (!D.cr) { D.cr = 1; const v = abs(o.crV ?? o.v ?? 0), L = D.last && t - D.last.t1 < 1.6 ? D.last : null, sc = 12 + v * 3 + (L ? L.score * .4 : 0); if (L) { R.pend = R.pend.filter(q => q !== L.q); } D.last = null; D.air = null; note('crash', (L ? L.t0 : t) - .3, t + 2, t + .15, `${Math.round(v * 3.6)} קמ״ש`, sc); } return; } D.cr = 0;
    if (!o.ground) { const a = D.air || (D.air = { t0: t, x: o.x, z: o.z, y: o.y, my: o.y, h: 0, v: abs(o.vh || o.v) }); a.my = Math.max(a.my, o.y); if (R.fr % 4 === 0) a.h = Math.max(a.h, o.y - A.owH(o.x, o.z)); }
    else if (D.air) { const a = D.air; D.air = null; const air = t - a.t0, d = hyp(o.x - a.x, o.z - a.z), dr = a.y - o.y; if (air > .3) { const sc = air * 24 + a.h * 9 + d * 1.4 + Math.max(0, dr) * 5; D.last = { t0: a.t0, t1: t, air, d, h: a.h, score: sc, q: null }; if (air > .62 || a.h > 1.15 || sc > 32) { const q = D.last; q.q = note('jump', a.t0 - .35, t + .5, a.t0 + air * .5, jlab(q), sc); q.q.a0 = a.t0; q.q.a1 = t; q.q.air = air; }
        /* הרבה קפיצות ברצף = קטע רכיבה */D.run.push(t); while (D.run.length && t - D.run[0] > 11) D.run.shift(); if (D.run.length >= 5) { note('flow', D.run[0] - .8, t + .4, (D.run[0] + t) / 2, `${D.run.length} קפיצות ברצף`, 30 + D.run.length * 3); D.run.length = 0; } } }
    const v = abs(o.v); if (o.ground && v > 12.2) { D.sp += dt; D.mx = Math.max(D.mx || 0, v); if (D.sp > 2.4 && t - D.spT > 45) { D.spT = t; note('speed', t - 2.4, t + .8, t, `${Math.round(D.mx * 3.6)} קמ״ש`, 18 + (D.mx - 12) * 5); D.mx = 0; } } else if (v < 10) { D.sp = 0; D.mx = 0; }
    /* כמעט: רכב נוסע ממש ליד, במהירות */if (R.fr % 5 === 0 && t - D.nm > 12 && v > 4 && o.W.traffic) for (const c of o.W.traffic.V) { if (!c.on || !(c.dd < 9) || c.spd < 3) continue; const P = c.g.position, dx = o.x - P.x, dz = o.z - P.z, al = dx * c.fx + dz * c.fz, la = abs(-dx * c.fz + dz * c.fx), H = c.T.len / 2 + .4; if (abs(al) < H && la < (c.big ? 2.1 : 1.6)) { D.nm = t; note('near', t - 1.6, t + 1, t, 'רכב עבר ממש קרוב', 34 + Math.min(14, v + c.spd)); break; } }
    /* סוגרים רגע שעבר: מעתיקים את הקטע שלו, כדי שלא ייעלם כשהטבעת מתמלאת */
    for (let i = R.pend.length - 1; i >= 0; i--) { const q = R.pend[i]; if (t > q.t1 + 1.9) { R.pend.splice(i, 1); keep(q); } }
  };
  RPL.mark = (k, m) => {
    if (RPL.open || !R.W) return; const t = R.T;
    if (k === 'score' && D.last && t - D.last.t1 < 2.2) { const L = D.last, sc = L.score + m.tot * .09 + m.n * 11; if (L.q) { L.q.type = 'trick'; L.q.label = m.txt; L.q.score = sc; } else { L.q = note('trick', L.t0 - .35, L.t1 + .5, (L.t0 + L.t1) / 2, m.txt, sc); L.q.a0 = L.t0; L.q.a1 = L.t1; L.q.air = L.air; } L.score = sc; }
    if (k === 'hold' && m.sec > 2.6) note('hold', t - Math.min(m.sec, 6), t + .4, t - Math.min(m.sec, 6) * .4, `${m.txt} ${m.sec.toFixed(1)} שנ׳`, 16 + m.sec * 4);
  };
  const keep = q => {
    /* שניים שחופפים = הטוב מביניהם */const o = R.hl.find(h => h.ver === q.ver && !h.fav && Math.min(h.t1, q.t1) - Math.max(h.t0, q.t0) > .4 * Math.min(h.t1 - h.t0, q.t1 - q.t0)); if (o) { if (o.score >= q.score) return; R.hl.splice(R.hl.indexOf(o), 1); }
    /* לכל היותר 3 התרסקויות ברשימה: הקפיצות והטריקים חשובים יותר */if (q.type === 'crash') { const c = R.hl.filter(h => !h.fav && h.type === 'crash'); if (c.length > 2) { const w = c.reduce((a, b) => (a.score < b.score ? a : b)); if (w.score > q.score) return; R.hl.splice(R.hl.indexOf(w), 1); } }
    const loose = R.hl.filter(h => !h.fav); if (loose.length >= CLIPS) { const w = loose.reduce((a, b) => (a.score < b.score ? a : b)); if (w.score >= q.score) return; R.hl.splice(R.hl.indexOf(w), 1); }
    q.take = cut(liveTake(), q.t0 - 2, q.t1 + 1.8); if (!q.take) return; q.take.hl = [q]; q.d = Date.now(); R.hl.push(q); if (q.score > 58 && ui.toast) ui.toast(q);
  };

  /* ================= קטעים ================= */
  const liveTake = () => { const r = R.ring; return { segs: r, ents: R.ENT, t0: r.length ? r[0].t0 : 0, t1: R.T, env: R.env, hl: null, live: 1, ver: R.ver }; };
  const each = (tk, a, b, f) => { for (const s of tk.segs) { if (s.t1 < a || s.t0 > b) continue; for (let p = 0; p < s.n;) { const w = s.I[p], len = (w >> 3) << 1, t = s.t0 + s.F[(p >> 1) + 1]; if (!len) break; if (t >= a && t <= b) f(s, p, w & 7, len, t); p += len; } } };
  function cut(tk, a, b) {
    a = Math.max(a, tk.t0); b = Math.min(b, tk.t1); if (b - a < .3) return null; let n = 0; const used = new Set(); each(tk, a, b, (s, p, k, len) => { n += len; if (k !== K_V) used.add(s.I[p + 1]); }); if (!n) return null;
    const buf = new ArrayBuffer(n * 2), I = new Int16Array(buf), F = new Float32Array(buf); let o = 0; each(tk, a, b, (s, p, k, len, t) => { I.set(s.I.subarray(p, p + len), o); F[(o >> 1) + 1] = t - a; o += len; });
    const ents = {}; for (const e of used) ents[e] = Object.assign({}, tk.ents[e]); const env = tk.env.filter((q, i) => q[0] <= b && !(tk.env[i + 1] && tk.env[i + 1][0] < a));
    return { segs: [{ I, F, n, t0: a, t1: b }], ents, t0: a, t1: b, env, hl: (tk.hl || R.hl).filter(q => q.ver === (tk.ver || q.ver) && q.pk > a && q.pk < b), ver: tk.ver };
  }
  /* אינדקס: לכל דמות, כל הזמנים והמיקום של כל דגימה */
  const index = tk => {
    if (tk.E && !tk.live) return tk.E; const C = new Map(), E = new Map(), K = (k, s, p) => k === K_V ? K_V * 65536 : k * 65536 + s.I[p + 1]; each(tk, -1e9, 1e9, (s, p, k) => { const q = K(k, s, p); C.set(q, (C.get(q) || 0) + 1); });
    for (const [q, n] of C) E.set(q, { k: q >> 16, e: q & 65535, n: 0, T: new Float64Array(n), S: new Uint16Array(n), P: new Uint32Array(n), i: 0 }); const si = new Map(tk.segs.map((s, i) => [s, i]));
    each(tk, -1e9, 1e9, (s, p, k, len, t) => { const e = E.get(K(k, s, p)); e.T[e.n] = t; e.S[e.n] = si.get(s); e.P[e.n++] = p; }); return tk.E = E;
  };
  const seek = (e, t) => { const T = e.T; let i = e.i; if (!(T[i] <= t && (i + 1 >= e.n || t < T[i + 1]))) { if (i + 2 < e.n && T[i + 1] <= t && t < T[i + 2]) i++; else { let a = 0, b = e.n - 1; while (a < b) { const m = a + b + 1 >> 1; if (T[m] <= t) a = m; else b = m - 1; } i = a; } } e.i = i; return i; };
  /* משקלי Catmull-Rom לזמנים לא אחידים. בלי לערבב מעבר לקפיצה במקום */
  const W4 = [0, 0, 0, 0], O4 = [null, null, null, null], P4 = [0, 0, 0, 0];
  const weigh = (tk, e, t, gap, far) => {
    const i = seek(e, t), T = e.T, n = e.n, at = (k, j) => { O4[k] = tk.segs[e.S[j]]; P4[k] = e.P[j]; }; if (t < T[0] - .15 || i === n - 1 && t > T[i] + Math.min(gap, .3)) return 0; const jump = (a, b) => { const A1 = tk.segs[e.S[a]].F, p = (e.P[a] >> 1) + 2, B1 = tk.segs[e.S[b]].F, q = (e.P[b] >> 1) + 2, d = hyp(A1[p] - B1[q], A1[p + 1] - B1[q + 1], A1[p + 2] - B1[q + 2]); return d > .8 && d / Math.max(.008, T[b] - T[a]) > far; };
    at(1, i); at(0, i); at(2, i); at(3, i); W4[0] = W4[2] = W4[3] = 0; W4[1] = 1; if (i + 1 >= n || t <= T[i]) return 1; const d = T[i + 1] - T[i]; if (d > gap) return t - T[i] < .12 ? 1 : 0; if (jump(i, i + 1)) return 2; at(2, i + 1);
    const u = (t - T[i]) / d, u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = 3 * u2 - 2 * u3, h11 = u3 - u2; W4[1] = h00; W4[2] = h01;
    if (i > 0 && T[i] - T[i - 1] < gap && !jump(i - 1, i)) { at(0, i - 1); const g = h10 * d / (T[i + 1] - T[i - 1]); W4[0] = -g; W4[2] += g; } else { W4[1] -= h10; W4[2] += h10; }
    if (i + 2 < n && T[i + 2] - T[i + 1] < gap && !jump(i + 1, i + 2)) { at(3, i + 2); const g = h11 * d / (T[i + 2] - T[i]); W4[3] = g; W4[1] -= g; } else { W4[2] += h11; W4[1] -= h11; } return 1;
  };
  const fl = j => { let s = 0; for (let k = 0; k < 4; k++) if (W4[k]) s += W4[k] * O4[k].F[(P4[k] >> 1) + j]; return s; };
  const il = j => { let s = 0; for (let k = 0; k < 4; k++) if (W4[k]) s += W4[k] * O4[k].I[P4[k] + j]; return s; };
  const nearest = j => O4[1].I[P4[1] + j];
  const ql = (j, q) => { const A1 = O4[1].I, a = P4[1] + j, ax = A1[a], ay = A1[a + 1], az = A1[a + 2], aw = A1[a + 3]; let x = 0, y = 0, z = 0, w = 0; for (let k = 0; k < 4; k++) { const W = W4[k]; if (!W) continue; const B = O4[k].I, b = P4[k] + j, s = ax * B[b] + ay * B[b + 1] + az * B[b + 2] + aw * B[b + 3] < 0 ? -W : W; x += s * B[b]; y += s * B[b + 1]; z += s * B[b + 2]; w += s * B[b + 3]; } const l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1); return q.set(x * l, y * l, z * l, w * l); };
  const angl = (j, k) => { const a = O4[1].I[P4[1] + j] / k; if (O4[2] === O4[1] && P4[2] === P4[1]) return a; let d = O4[2].I[P4[2] + j] / k - a; d = Math.atan2(Math.sin(d), Math.cos(d)); const w = clamp(W4[2] + W4[3], 0, 1); return a + d * w; };

  /* ================= שחזור ================= */
  const P = { on: 0, T: 0, play: 1, rate: 1, want: 1, slow: 1, mode: 'auto', names: 0, take: null, hour: null, wx: '', loop: 0, a: 0, b: 0 };
  const ACT = { W: null, m: new Map() }; /* רוכבים שנבנו לצפייה. נשארים בזיכרון עד שהעולם מתחלף */
  const bikeOf = b => typeof b === 'string' ? A.BIKES.find(x => x.id === b) || A.BIKES[0] : b;
  const build = i => { if (ACT.W !== P.W) { ACT.W = P.W; ACT.m.clear(); } const k = JSON.stringify([i.b, i.col, i.lk]) + (i.nm || ''); let a = ACT.m.get(k); if (!a) { const g = A.G; A.G = P.live; try { a = A.spawnGhost(bikeOf(i.b), i.col, i.k === 'me' ? null : i.nm || null, 0, i.lk || undefined); } finally { A.G = g; } a.g.visible = false; ACT.m.set(k, a); } return a; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const actor = e => {
    if (e.a !== undefined && e.aw === P.W) return e.a; e.aw = P.W; const i = P.take.ents[e.e], L = P.live, W = P.W; e.i_ = i; if (!i) return e.a = null; const B = A.LIV.dbg && A.LIV.dbg.B;
    if (i.k === 'me') { const m = ghostInfo('me', L, ''); if (same([i.b, i.col, i.lk], [m.b, m.col, m.lk])) return e.a = { me: 1, g: W.rig, bm: L.bm, rd: L.rd }; const a = build(i); if (i.dz && a.dz) { a.dz.seen = 0; a.dz.net = -1; A.DIRT.uncode(a.dz, i.dz); } return e.a = { ...a, own: 1 }; }
    if (i.k === 'peer') { for (const g of A.MP.ghosts.values()) if (P.take.live && g._re === e.e && g._rv === R.ver) return e.a = { ...g }; return e.a = { ...build(i), own: 1 }; }
    if (i.k === 'gang') { if (P.take.live && A.inStory() && A.story) for (const r of A.story.bods()) if (r._re === e.e && r._rv === R.ver && r.g.parent) return e.a = { ...r }; return e.a = { ...build(i), own: 1 }; }
    if (i.k === 'ai') return e.a = B && B.W === W && B.bk[i.x] ? { ...B.bk[i.x] } : null; if (i.k === 'pump') { const r = W.riders[i.x]; return e.a = r && r.bm ? { ...r } : null; }
    if (i.k === 'man') { const p = W.people[i.x]; return e.a = p && p.p.hu ? p.p : null; } if (i.k === 'scoot') return e.a = (W.scoots || [])[i.x] || null;
    if (i.k === 'obj') { if (A.inStory() && A.story) for (const r of A.story.bods()) if (r._re === e.e && r._rv === R.ver) return e.a = r; } return e.a = null;
  };
  const SP = [0, 0], CC = {}, stU = { spin: SP, C: CC }, bq = new THREE.Quaternion(), rq = new THREE.Quaternion(), bp = new THREE.Vector3(), rp = new THREE.Vector3(), iq = new THREE.Quaternion();
  const lod = (rd, d) => { const h = rd.body; if (!h) return; if (h.lv) h.lv(d < 14 ? 0 : d < 45 ? 1 : 2); else if (h.lod) { const g = h.lod[d < 40 ? 0 : 1]; if (g && h.mesh.geometry !== g) h.mesh.geometry = g; } };
  const poseRider = (a, d) => {
    bp.set(fl(2), fl(3), fl(4)); rp.set(fl(5), fl(6), fl(7)); ql(22, bq); ql(26, rq); const fg = nearest(35), g = a.g; g.position.copy(bp); g.quaternion.copy(bq); const bg = a.bm.group, rg = a.rd.group;
    if (a.me && bg.parent !== g) { bg.position.copy(bp); bg.quaternion.copy(bq); } else { bg.position.set(0, 0, 0); bg.quaternion.identity(); } if (a.me && rg.parent !== g) { rg.position.copy(rp); rg.quaternion.copy(rq); } else { iq.copy(bq).invert(); rg.position.copy(rp).sub(bp).applyQuaternion(iq); rg.quaternion.copy(iq).multiply(rq); }
    SP[0] = fl(8); SP[1] = fl(9); stU.crank = fl(10); stU.whip = angl(30, 5000); stU.sF = il(31) / 1e5; stU.sR = il(32) / 1e5; stU.steer = il(33) / 4000; stU.brake = clamp(il(34) / 1000, 0, 1); stU.fingers = !!(fg & 1); CC.flat = !!(fg & 2); CC.bent = !!(fg & 4); CC.derail = !!(fg & 8); a.bm.update(stU);
    const B = a.rd.body && a.rd.body.bones; if (B) { let j = 36; for (let i = 0; i < 17; i++, j += 7) { B[i].position.set(il(j) / PS, il(j + 1) / PS, il(j + 2) / PS); ql(j + 3, B[i].quaternion); } }
    if (fg & 128) { let j = RL; for (const h of a.rd.hands) { h.position.set(il(j) / PS, il(j + 1) / PS, il(j + 2) / PS); ql(j + 3, h.quaternion); const m = h.userData.m; if (m) { m.morphTargetInfluences[0] = il(j + 7) / 1000; m.morphTargetInfluences[1] = il(j + 8) / 1000; } j += 9; } }
    lod(a.rd, d); g.visible = true; bg.visible = rg.visible = true; if (a.me) a.rd.fp(false); if (a.tag) a.tag.visible = !!P.names; return fg;
  };
  const poseHuman = (h, d) => { h.g.position.set(fl(2), fl(3), fl(4)); ql(10, h.g.quaternion); h.g.quaternion.normalize(); h.body.position.set(il(14) / PS, il(15) / PS, il(16) / PS); ql(17, h.body.quaternion); h.bn.pelvis.position.set(il(21) / PS, il(22) / PS, il(23) / PS); let j = 24; for (const n of A.HU.bones) { ql(j, h.bn[n].quaternion); j += 4; } h.g.visible = h.g.matrixWorldAutoUpdate = true; const b = h.g.userData.baked, L = h.g.userData.lod; if (b) { b.castShadow = d < 34; if (L) { const q = L[d > 15 ? 1 : 0]; if (b.geometry !== q) b.geometry = q; } } };
  const poseScoot = (c, d) => { const S = c.S, g = c.g; g.position.set(fl(2), fl(3), fl(4)); g.rotation.set(angl(10, 1e4), angl(11, 1e4), angl(12, 1e4), 'YZX'); let k = 7; for (const n of SF) S[n] = n === 't' ? fl(k++) : fl(k++); S.fp.x = fl(k++); S.fp.y = fl(k++); S.fp.h = fl(k++); g.visible = g.matrixWorldAutoUpdate = true; c.apply(); c.pose(0); c.rig.lod(d < 13 ? 0 : 1); };
  /* רכבים: מתאימים לפי מספר בין שתי דגימות */
  const VL = [], VO = []; const posCars = (tk, e, t) => { VL.length = 0; if (!e) return; const i = seek(e, t); if (t < e.T[0] - .2 || t > e.T[i] + .6) return; const j = i + 1 < e.n && e.T[i + 1] - e.T[i] < .5 ? i + 1 : i, a = tk.segs[e.S[i]], pa = e.P[i], b = tk.segs[e.S[j]], pb = e.P[j], u = j > i ? clamp((t - e.T[i]) / (e.T[j] - e.T[i]), 0, 1) : 0, na = a.I[pa + 1], nb = b.I[pb + 1], KT = A.TRAF().KT, an = (x, y, k) => { let d = (y - x) / k; d = Math.atan2(Math.sin(d), Math.cos(d)); return x / k + d * u; };
    for (let k = 0, m = 0; k < na; k++) { const q = pa + 4 + k * VN, id = a.I[q]; while (m < nb && b.I[pb + 4 + m * VN] < id) m++; let r = m < nb && b.I[pb + 4 + m * VN] === id ? pb + 4 + m * VN : -1; const f = q >> 1; let B = b; if (r >= 0 && hyp(b.F[(r >> 1) + 2] - a.F[f + 2], b.F[(r >> 1) + 4] - a.F[f + 4]) > 12) r = -1; if (r < 0) { r = q; B = a; } const g = r >> 1, v = VO[k] || (VO[k] = {}), L = (x, y) => x + (y - x) * u; v.t = KT[a.I[q + 1]]; v.ci = a.I[q + 2]; v.bk = a.I[q + 3]; v.x = L(a.F[f + 2], B.F[g + 2]); v.y = L(a.F[f + 3], B.F[g + 3]); v.z = L(a.F[f + 4], B.F[g + 4]); v.yaw = an(a.I[q + 10], B.I[r + 10], 1e4); v.pi = L(a.I[q + 11], B.I[r + 11]) / 1e4; v.ln = L(a.I[q + 12], B.I[r + 12]) / 1e4; v.st = L(a.I[q + 13], B.I[r + 13]) / 1e4; v.sp = an(a.I[q + 14], B.I[r + 14], 5000); v.br = L(a.I[q + 15], B.I[r + 15]) / 1000; v.ac = 0; if (v.t) VL.push(v); } };

  /* המצב של הרוכב הראשי בזמן t (למצלמות ולציר הזמן) */
  const meE = () => { const L = []; for (const e of P.E.values()) if (e.k === K_R && P.take.ents[e.e] && P.take.ents[e.e].k === 'me') L.push(e); return L; };
  const main = t => { let b = null, bd = 1e9; for (const e of P.mes) { const d = t < e.T[0] ? e.T[0] - t : t > e.T[e.n - 1] ? t - e.T[e.n - 1] : 0; if (d < bd) { bd = d; b = e; } } return b; };
  /* out = [x,y,z אופניים, x,y,z אגן, yaw, באוויר, מרוסק, מהירות, y קרקע יחסי] */
  const sample = (t, o) => { const e = P.foc && P.foc.n ? P.foc : main(t); if (!e) return null; t = clamp(t, e.T[0], e.T[e.n - 1]); if (!weigh(P.take, e, t, .5, 45)) return null; bp.set(fl(2), fl(3), fl(4)); rp.set(fl(5), fl(6), fl(7)); ql(26, rq); ql(22, bq); _v.set(il(36) / PS, il(37) / PS, il(38) / PS).applyQuaternion(rq).add(rp); o[0] = bp.x; o[1] = bp.y; o[2] = bp.z; o[3] = _v.x; o[4] = _v.y; o[5] = _v.z; _w.set(1, 0, 0).applyQuaternion(bq); o[6] = _w.x; o[7] = _w.z; const f = nearest(35), ex = f & 256; o[8] = ex && !(f & 16) ? 1 : 0; o[9] = f & 32 ? 1 : 0; return o; };

  /* מסתירים את כל מה שזז בעולם החי, ומחזירים אותו בדיוק כמו שהיה ביציאה */
  const HID = [];
  const hide = g => { if (!g || g.userData._rh) return; g.userData._rh = 1; const r = g.rotation; HID.push([g, g.visible, g.matrixWorldAutoUpdate, g.position.clone(), r.x, r.y, r.z, r.order]); g.visible = false; };
  const hideAll = () => { for (const c of P.W.scene.children) if (c.userData.mark) hide(c); /* סימונים של המשחק (עמודי אור, חצים, רוחות) לא שייכים לצילום */
    const W = P.W, B = A.LIV.dbg && A.LIV.dbg.B, X = A.LIV.wild && A.LIV.wild.X; for (const g of A.MP.ghosts.values()) hide(g.g); if (A.inStory() && A.story) for (const r of A.story.bods()) hide(r.g); for (const p of W.people) hide(p.p.g); for (const r of W.riders) hide(r.g); for (const c of W.scoots || []) { hide(c.g); if (c.S) c._rs = JSON.stringify(c.S); }
    if (B && B.W === W) { for (const b of B.bk) hide(b.g); hide(B.um); hide(B.ls); if (B.ball) hide(B.ball.m || B.ball); } if (X && X.W === W && X.ok) { for (const c of [...X.cats, ...X.dogs, ...X.jk, ...X.gaz.L]) hide(c.q.G); hide(X.bm); hide(X.fm); hide(X.gn); }
  };
  const showAll = () => { for (const [g, v, a, p, x, y, z, o] of HID) { delete g.userData._rh; g.visible = v; g.matrixWorldAutoUpdate = a; g.position.copy(p); g.rotation.set(x, y, z, o); } HID.length = 0; for (const c of P.W.scoots || []) if (c._rs) { const q = JSON.parse(c._rs); Object.assign(c.S, q, { fp: Object.assign(c.S.fp, q.fp) }); c._rs = null; } for (const a of ACT.m.values()) a.g.visible = false; };

  const env = t => { const L = P.take.env; let q = null; for (const e of L) { if (e[0] <= t || !q) q = e; else break; } return q; };
  const EX = { landFx: 0, slap: 0 }, FX0 = {}; let lastE = null, lastI = 0;
  const pose = (T, fwd) => {
    const S = P.S, tk = P.take, cx = A.cam.position.x, cz = A.cam.position.z; let car = null; const used = P.used; used.clear(); P.nr = 0;
    for (const e of P.E.values()) {
      if (e.k === K_V) { car = e; continue; } if (T < e.T[0] - .2 || T > e.T[e.n - 1] + .4) { continue; } const a = actor(e); if (!a) continue; const gap = e.k === K_R ? .22 : .4; if (!weigh(tk, e, T, e.i_.k === 'me' ? .5 : gap, 45)) continue; const d = hyp(fl(2) - cx, fl(4) - cz);
      if (e.k === K_R) { const f = poseRider(a, d); used.add(a.g); P.nr++; if (e.i_.k === 'me') { P.ma = a; if (e === main(T)) live(S, e, f, T, fwd); } }
      else if (e.k === K_P) { if (d < 140) { poseHuman(a, d); used.add(a.g); } } else if (e.k === K_S) { poseScoot(a, d); used.add(a.g); }
      else if (e.k === K_O) { a.g.position.set(fl(2), fl(3), fl(4)); ql(10, a.g.quaternion); for (const w of a.car.w) w.rotation.z = -fl(7); a.g.visible = true; used.add(a.g); }
    }
    for (const h of HID) if (!used.has(h[0]) && !(P.frozen && P.still.has(h[0]))) h[0].visible = false; for (const a of ACT.m.values()) if (!used.has(a.g)) a.g.visible = false; if (P.frozen) for (const h of HID) if (P.still.has(h[0])) h[0].visible = h[1];
    if (P.S.W.traffic) { posCars(tk, car, T); A.TRAF().show(P.W, VL, A.cam, +A.TRX.night || 0); }
  };
  /* מה שהאפקטים צריכים לדעת על הרוכב: מהירות, חומר מתחת לגלגלים, החלקה, נחיתה */
  const live = (S, e, f, T, fwd) => {
    const len = (O4[1].I[P4[1]] >> 3) << 1, q = len - EL; if (!(f & 256)) return; S.v = il(q) / 100; S.vy = il(q + 1) / 100; S.vh = S.v; S.u = il(q + 2) / 100; S.slip = Math.max(0, il(q + 3) / 1000); S.skid = Math.max(0, il(q + 4) / 1000); S.wsp = Math.max(0, il(q + 5) / 1000); S.rgh = Math.max(0, il(q + 6) / 1000); S.airT = il(q + 7) / 1000; S.cF.m = A.MTL[MK[nearest(q + 9)]] || S.cF.m; S.cR.m = A.MTL[MK[nearest(q + 10)]] || S.cR.m; S.ground = !!(f & 16); S.dead = !!(f & 32); S.brk = stU.brake; if (T !== S.ckT) { const d = T - S.ckT; if (d > 0 && d < .2) S.pdl = Math.abs(stU.crank - S.ck) / d > .8; S.ck = stU.crank; S.ckT = T; } S.y = bp.y + il(q + 13) / 1000; S.psi = S.gh = angl(q + 14, 1e4); const c = Math.cos(S.psi), s = Math.sin(S.psi); S.x = P.mx = bp.x; S.z = P.mz = bp.z; P.my = bp.y;
    /* נחיתות וחבטות: כל דגימה שעברנו עליה בדיוק פעם אחת */if (lastE === e && fwd && e.i > lastI && e.i - lastI < 40) for (let k = lastI + 1; k <= e.i; k++) { const g = P.take.segs[e.S[k]], p = e.P[k] + q; if (g.I[p + 8] > 0) S.landFx = Math.max(S.landFx, g.I[p + 8] / 1000); if (g.I[p + 12] > 0) S.slap = Math.max(S.slap, g.I[p + 12] / 1000); } lastE = e; lastI = e.i;
  };

  /* ---------- כניסה ויציאה ---------- */
  const can = () => { const G = A.G; return !!(!P.on && G && G.W && G.ow && !G.done && A.owOpen() && A.MAP.id === 'city' && !A.BM.open && !document.body.classList.contains('shop3') && $('#play').classList.contains('on') && !$('#load').classList.contains('on') && !$('#ovStart').classList.contains('on') && !$('#ovEnd').classList.contains('on') && !(A.inStory() && A.story && (A.story.cut || A.story.foot || A.story.fight || A.story.fail)) && !$('#stFade.on')); };
  const $ = s => document.querySelector(s);
  /* טוען מיד את מה שסביב הרוכב ברגע הזה, אם הוא רחוק ממקום הרכיבה */
  const loadAt = T => { const s = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], W = P.W; if (!sample(T, s) || hyp(s[0] - P.live.x, s[2] - P.live.z) <= 60) return; if (W.gridNear) W.gridNear(s[0], s[2]); if (A.MAP.streamLots) A.MAP.streamLots(s[0], s[2], W.scene, true); P.moved = 1; };
  function enter(take, o = {}) {
    if (!can()) return false; take = take || liveTake(); const G = A.G; if (!take.segs.length || take.t1 - take.t0 < .4 || take.live && R.W !== G.W) return false; const W = G.W, c = A.cam;
    P.pau = $('#ovPause').classList.contains('on'); $('#ovPause').classList.remove('on'); A.playing = false; A.sndSet(0, false); for (const k in A.ctrl) A.ctrl[k] = 0; if (document.pointerLockElement) document.exitPointerLock();
    P.on = RPL.open = 1; P.live = G; P.W = W; P.take = take; P.S = Object.create(G); Object.assign(P.S, { sus: { F: { d: 0, s: 0, N: 0 }, R: { d: 0, s: 0, N: 0 } }, cF: { m: G.cF && G.cF.m, b: 0 }, cR: { m: G.cR && G.cR.m, b: 0 }, rb: {}, prv: {}, cr: null, trick: null, dead: false, ground: true, landFx: 0, slap: 0, tkP: 0, shake: 0, dustT: 0, combo: [], t: G.t, x: G.x, y: G.y, z: G.z, v: 0, vy: 0, vh: 0, u: 0, slip: 0, skid: 0, wsp: 0, rgh: 0, inv: 9, ow: true });
    P.cam0 = { p: c.position.clone(), q: c.quaternion.clone(), f: c.fov, n: c.near }; P.rig0 = { position: W.rig.position.clone(), rotation: { x: W.rig.rotation.x, y: W.rig.rotation.y, z: W.rig.rotation.z, o: W.rig.rotation.order } }; const bg = G.bm.group, rg = G.rd.group; P.grp = [bg, rg].map(g => [g, g.position.clone(), g.quaternion.clone()]);
    P.story = A.inStory(); P.used = new Set(); P.still = new Set(); P.ma = null; lastE = null; hideAll(); /* צילום של הרגע הנוכחי: גם חתולים, ציפורים ורכבים רחוקים נשארים במקום */const X = A.LIV.wild && A.LIV.wild.X; if (X && X.ok && X.W === W) for (const g of [...[...X.cats, ...X.dogs, ...X.jk, ...X.gaz.L].map(c => c.q.G), X.bm, X.fm, X.gn]) P.still.add(g); { const B = A.LIV.dbg && A.LIV.dbg.B; if (B) for (const g of [B.um, B.ls]) P.still.add(g); }
    index(take); P.E = take.E; for (const e of P.E.values()) { e.i = 0; if (take.live) e.a = undefined; } P.mes = meE(); P.foc = null; P.t0 = take.t0; P.t1 = Math.max(take.t0 + .1, ...P.mes.map(e => e.T[e.n - 1])); if (P.mes.length) P.t0 = Math.max(P.t0, Math.min(...P.mes.map(e => e.T[0])));
    if (!P.mes.length) { leave(); return false; } P.hl = (take.hl || R.hl.filter(q => q.ver === take.ver && q.t1 > P.t0).concat(R.pend)).filter(q => q.pk > P.t0 && q.pk <= P.t1).sort((a, b) => a.pk - b.pk); P.hour = null; P.wx = ''; P.slow = 1; P.want = 1; P.rate = 1; P.auto = 1; P.loop = 0;
    if (!P.story && ENH.hold) ENH.hold(true); document.body.classList.add('rplOn'); cam.open(); P.mode = 'auto'; P.photo = 0; P.play = 1; P.T = clamp(o.t ?? P.t1 - 10, P.t0, P.t1); P.a = o.a ?? P.T; P.b = o.b ?? P.t1; P.frozen = 0; P.moved = 0; loadAt(P.T);
    A.R.shadowMap.autoUpdate = true; ui.open(); if (o.photo) { P.T = o.t ?? P.t1; P.play = 0; photo.enter(!!o.live); } P.last = performance.now(); requestAnimationFrame(tick); return true;
  }
  function leave(q) {
    if (!P.on) return; const G = P.live, W = P.W, c = A.cam; video.cancel(); photo.leave(); P.on = RPL.open = 0; A.sndSet(0, false); showAll(); W.rig.position.copy(P.rig0.position); W.rig.rotation.set(P.rig0.rotation.x, P.rig0.rotation.y, P.rig0.rotation.z, P.rig0.rotation.o); for (const [g, p, q] of P.grp) { g.position.copy(p); g.quaternion.copy(q); g.visible = true; } W.rig.updateMatrixWorld(true);
    c.position.copy(P.cam0.p); c.quaternion.copy(P.cam0.q); c.fov = P.cam0.f; c.near = P.cam0.n; c.clearViewOffset(); c.updateProjectionMatrix(); A.G = G; if (!P.story && ENH.hold) ENH.hold(false); if (P.moved || hyp(P.S.x - G.x, P.S.z - G.z) > 60) { if (W.gridNear) W.gridNear(G.x, G.z); if (A.MAP.streamLots) A.MAP.streamLots(G.x, G.z, W.scene, true); }
    document.body.classList.remove('rplOn'); ui.close(); cam.close(); photo.free(); if (P.take.live) P.take.E = null; P.S = null; P.E = null; P.take = null; A.resize(); if (P.pau) { if (!q) { $('#ovPause').classList.add('on'); A.owRender(0); } } else if (!q) A.run();
  }

  /* ---------- כל פריים ---------- */
  const FO = { x: 0, z: 0 };
  /* אפקטים וצלילי הרכיבה לפי ההקלטה: דיווש ובלימה מתוך התנוחה, ובלי רעש רקע */
  const ride = (S, W, dT) => { const q = A.LIV.amb, o = q && q.on, c = A.ctrl; A.playing = true; c.gas = S.pdl ? 1 : 0; c.brake = S.brk > .15 ? 1 : 0; if (q) q.on = true; try { A.owFx(S, W, A.fw(S.psi), dT); } finally { A.playing = false; c.gas = c.brake = 0; if (q) q.on = o; } };
  function frame(dtR) {
    const S = P.S, W = P.W, J = P.job; let dT = 0; if (J) dT = J.dT; else ui.input(dtR);
    if (P.play && !J) { /* הקצב מתקרב בהדרגה למה שביקשו, ובעדינות גם בכניסה וביציאה מהילוך איטי אוטומטי */P.slow = P.auto && P.mode !== 'photo' ? cam.slow(P.T) : 1; const w = Math.max(.04, P.want * (1 + (P.slow - 1) * (P.want > .6 ? 1 : 0))); P.rate *= Math.exp(Math.log(w / P.rate) * (1 - Math.exp(-dtR / .16))); dT = dtR * P.rate; P.T += dT; const e = P.loop ? P.b : P.t1; if (P.T >= e) { if (P.loop) { P.T = P.a; dT = 0; lastE = null; } else { P.T = P.t1; P.play = 0; ui.state(); } } }
    A.G = S; try {
      RPL.sv = clamp(P.rate, .15, 1.4); S.t += dT; P.frozen = P.take.live && P.t1 - P.T < .02 && !P.play && !J ? 1 : 0; pose(P.T, dT > 0); W.rig.updateMatrixWorld(); cam.update(dtR, dT); if (J) video.lens(A.cam); const c = A.cam, dx = P.mx - c.position.x, dz = P.mz - c.position.z, d = hyp(dx, dz), k = ss(22, 46, d), l = d > 1 ? Math.min(d, 14) / d : 0; FO.x = P.mx + (c.position.x + dx * l - P.mx) * k; FO.z = P.mz + (c.position.z + dz * l - P.mz) * k;
      S.x = FO.x; S.z = FO.z; if (A.MAP.streamLots) A.MAP.streamLots(S.x, S.z, W.scene); A.owScene(S, dtR); A.owSit(S, dT); if (W.anims && dT) { W.t = (W.t || 0) + dT; for (const f of W.anims) f(dT); }
      if (!P.story && ENH.frame) { const q = env(P.T); ENH.ov = { s: q ? q[1] : ENH.now(), wet: q ? q[2] : 0, soil: q ? q[3] : 0, pud: q ? q[4] : 0, h: P.hour ?? (q && q[5] === 2 ? 22.5 : q && q[5] === 1 ? 13 : undefined), w: P.wx || (q && q[5] ? 'clear' : undefined) }; ENH.frame(dtR); } A.PP.rn = 0;
      A.owCull(S, W); _v.set(P.mx, P.my, P.mz); if (d > 60) _v.set(FO.x, P.my, FO.z); else _v.addScaledVector(_w.set(c.position.x - P.mx, 0, c.position.z - P.mz), .3); A.owLit(S, W, _v, dT ? dtR : 0); S.x = P.mx; S.z = P.mz;
      if (dT) { const go = () => ride(S, W, dT); if (J) A.sndIn(J.snd, go); else { go(); P.snd = 1; } } else if (P.snd) { P.snd = 0; A.sndSet(0, false); }
      photo.pre(dtR); S.x = FO.x; S.z = FO.z; if (W.fcull) A.fcullRun(W, c); S.x = P.mx; S.z = P.mz; photo.draw(W.scene, c, dtR); A.R.shadowMap.autoUpdate = true;
    } finally { A.G = P.live; }
    /* הנוכחות שלי ממשיכה כרגיל מהמקום שבו עצרתי: אף אחד לא רואה את השידור החוזר */
    if (A.MP.room) { const n = performance.now(); A.mpSend(P.live, P.rig0, J ? Math.min(.2, (n - (J.net || n)) / 1000) : dtR); if (J) J.net = n; } if (!J) ui.frame(dtR);
  }
  let ft = 0; function tick(now) { if (!P.on || now === ft) return; ft = now; if (P.job) { P.last = now; requestAnimationFrame(tick); return; } const dt = clamp((now - P.last) / 1000, 0, .05); P.last = now; try { frame(dt); } catch (e) { console.error('replay', e); if (++P.err > 4) { leave(); return; } P.err = P.err || 1; } if (P.on) requestAnimationFrame(tick); }

  /* ================= שמירה: IndexedDB, הפרשים בין דגימות ואז deflate ================= */
  const DB = { db: null, open: () => DB.db ? Promise.resolve(DB.db) : new Promise((ok, no) => { const q = indexedDB.open('drop-replays', 1); q.onupgradeneeded = () => { q.result.createObjectStore('meta', { keyPath: 'id' }); q.result.createObjectStore('data', { keyPath: 'id' }); }; q.onsuccess = () => ok(DB.db = q.result); q.onerror = () => no(q.error); }), tx: async (st, m, f) => { const d = await DB.open(); return new Promise((ok, no) => { const t = d.transaction(st, m), r = f(...[].concat(st).map(s => t.objectStore(s))); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }); } };
  const zip = async (u8, inflate) => { const C = inflate ? window.DecompressionStream : window.CompressionStream; if (!C) return null; return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new C('deflate-raw'))).arrayBuffer()); };
  /* הפרש מהדגימה הקודמת של אותה דמות (int16 שמתגלגל), ואז כל הבתים הנמוכים ואחריהם הגבוהים */
  const delta = (I, n, dec) => { const L = new Map(), O = dec ? I : new Int16Array(I.subarray(0, n)); for (let p = 0; p < n;) { const w = I[p], len = (w >> 3) << 1, k = (w & 7) * 65536 + ((w & 7) === K_V ? I[p + 1] : I[p + 1]), q = L.get(k); if (!len) break; if (q !== undefined && ((I[q] >> 3) << 1) === len) { if (dec) for (let j = 2; j < len; j++) I[p + j] = I[p + j] + I[q + j]; else for (let j = 2; j < len; j++) O[p + j] = I[p + j] - I[q + j]; } L.set(k, p); p += len; } return O; };
  const planes = I => { const n = I.length, u = new Uint8Array(I.buffer, I.byteOffset, n * 2), o = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { o[i] = u[i * 2]; o[n + i] = u[i * 2 + 1]; } return o; }, join = u => { const n = u.length >> 1, o = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { o[i * 2] = u[i]; o[i * 2 + 1] = u[n + i]; } return new Int16Array(o.buffer); };
  const encode = async tk => { const s = tk.segs[0], raw = planes(delta(s.I, s.n)), z = await zip(raw); return { z: !!z, b: (z || raw).buffer, n: s.n }; };
  const decode = async (m, d) => { let u = new Uint8Array(d.b); if (d.z) u = await zip(u, 1); if (!u || u.length !== d.n * 2) throw Error('קובץ פגום'); const I = join(u); delta(I, d.n, 1); return { segs: [{ I, F: new Float32Array(I.buffer), n: d.n, t0: 0, t1: m.dur }], ents: m.ents, t0: 0, t1: m.dur, env: m.env, hl: m.hl, ver: -m.id, saved: m.id }; };
  const ST = {
    max: 90, list: async () => { const L = await DB.tx('meta', 'readonly', s => s.getAll()); return (L || []).sort((a, b) => b.id - a.id); },
    save: async (tk, a, b, nm, thumb) => { const c = cut(tk, a, Math.min(b, a + ST.max)); if (!c) throw Error('הקטע קצר מדי'); const sh = c.t0, d = await encode(c), id = Date.now(), m = { id, nm: nm || 'רכיבה', dur: c.t1 - c.t0, ents: c.ents, env: c.env.map(q => [q[0] - sh, ...q.slice(1)]), hl: c.hl.map(q => ({ id: q.id, type: q.type, label: q.label, score: q.score, t0: q.t0 - sh, t1: q.t1 - sh, pk: q.pk - sh, a0: q.a0 === undefined ? undefined : q.a0 - sh, a1: q.a1 === undefined ? undefined : q.a1 - sh, air: q.air, ver: -id })), size: d.b.byteLength, raw: d.n * 2, thumb: thumb || '', v: 1, ppl: Object.values(c.ents).filter(e => e.k === 'peer').map(e => e.nm) }; await DB.tx(['meta', 'data'], 'readwrite', (x, y) => { x.put(m); y.put({ id, ...d }); }); return m; },
    load: async id => { const m = await DB.tx('meta', 'readonly', s => s.get(id)), d = await DB.tx('data', 'readonly', s => s.get(id)); if (!m || !d) throw Error('הקטע לא נמצא'); return decode(m, d); },
    del: id => DB.tx(['meta', 'data'], 'readwrite', (x, y) => { x.delete(id); y.delete(id); }), rename: async (id, nm) => { const m = await DB.tx('meta', 'readonly', s => s.get(id)); if (m) { m.nm = nm.slice(0, 40); await DB.tx('meta', 'readwrite', s => { s.put(m); }); } }
  };
  /* מעבר לקטע אחר בלי לצאת מהצפייה */
  const swap = (take, o) => { const p = P.pau; if (P.on) { leave(); A.playing = false; A.sndSet(0, false); $('#ovPause').classList.toggle('on', p); } const ok = enter(take, o); if (ok) P.pau = p; return ok; };

  const kit = { A, P, R, RPL, ST, TYPE, ss, sample, enter, leave, can, cut, liveTake, swap, env, main, frame, loadAt, weak, EVH, ENH };
  const cam = kit.cam = camKit(kit), photo = kit.photo = photoKit(kit), video = kit.video = videoKit(kit), ui = kit.ui = uiKit(kit);
  RPL.key = e => ui.key(e); RPL.near = 26; RPL.start = (o = {}) => enter(null, o); RPL.stop = leave; RPL.dbg = kit; Object.assign(kit, { index, poseAt: t => pose(t, false), encode, decode, delta, each, weigh, fl, il, ql, seek, MK: () => MK, ACT, HID });
  RPL.stat = () => ({ T: +R.T.toFixed(1), segs: R.ring.length, mb: +((R.ring.length * SEG * 2) / 1048576).toFixed(1), from: R.ring.length ? +(R.T - R.ring[0].t0).toFixed(1) : 0, ents: R.ENT.length, hl: R.hl.map(q => [q.type, q.label, Math.round(q.score), q.take.segs[0].n * 2 / 1024 | 0]), ms: +R.ms.toFixed(3) });
}
