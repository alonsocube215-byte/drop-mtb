/* dirt.js – לכלוך, מים וסימנים: מה הקרקע משאירה על האופניים, ומה האופניים משאירים על הקרקע.
   מקור אחד לכל דבר: החומר שמתחת לכל גלגל (o.cF.m / o.cR.m מ-physics.js), שלוליות (puddle) והמצב שכבר נצבר.
   מצב (state) לכל אופניים בנפרד:
     T  = הצמיגים. כל צמיג מחולק ל-16 גזרות, ובכל גזרה [אבק, חול, בוץ, מים] 0–1. רק הגזרה שבאמת נגעה בקרקע מתלכלכת או מתנקה.
     B  = מה שניתז על האופניים מכל גלגל: [אבק, בוץ, מים, לחות הבוץ]. השיידר מחלק את זה לפי מרחק מהגלגל, כיוון ההתזה וגובה.
     air / rain / grime = אבק כללי, רטיבות מגשם, ושומן שחור בהנעה.
   השיידר (wrap) נוסף לחומרים הקיימים של האופניים, בקואורדינטות מנוחה (aZ), ולכן הלכלוך מסתובב עם הגלגל ולא מחליק עליו.
   TAKE = מה כל קרקע נותנת, RATE = קצבי הצטברות וניקוי, CFG = כמה זמן סימנים נשארים וכמה חלקיקים. clean()/report() = בסיס לשטיפה ולטיפולים בעתיד. */

/* d אבק, s חול, m בוץ, g צמחייה, w מים, h = כמה המשטח משפשף ומנקה את הצמיג */
export const TAKE = {
  asphalt: { h: 1 }, cycle: { h: 1 }, pave: { h: .9 }, tpave: { h: .9 }, stairs: { h: .9 }, tstep: { h: .9 }, rubber: { h: .5 }, rubberR: { h: .5 }, turf: { h: .35, g: .1 }, path: { h: .55, d: .28 }, pump: { h: 1 }, pump2: { h: 1 },
  splash: { h: .8, w: 1 }, water: { h: .1, w: 1 }, pitch: { h: .15, g: .5, d: .06 }, grass: { h: .22, g: .8, d: .1 }, meadow: { h: .14, g: .9, d: .22 }, field: { g: .35, d: .7 }, scrub: { g: .4, d: .6 }, dirt: { d: .9 }, dry: { d: 1 },
  hard: { d: .62, h: .06 }, soil: { d: .85 }, forest: { d: .35, g: .5 }, gravel: { d: .55, h: .1 }, sand: { s: 1, d: .3 }, tsand: { s: 1, d: .3 }, mud: { m: 1, w: .75 }, rock: { d: .22, h: .3 }, roots: { d: .3, h: .25 },
};
/* לכל סיבוב גלגל על אותה גזרה (‎1.93 מ'): in = כמה מהר נצבר, off = כמה יורד על משטח קשה, wash = כמה מים מורידים, deep = קצב הניקוי של מה שנשאר בחריצים */
export const RATE = {
  d: { in: .055, off: .013, wash: .2 }, s: { in: .09, off: .03, wash: .16 }, m: { in: .2, off: .021, wash: .05, deep: .0026, keep: .2 }, g: { in: .012, off: .006, wash: .02 }, w: { in: .6, off: .03, dry: .016 },
};
export const CFG = {
  track: { on: 1, n: 4096, life: { press: 75, sand: 95, mud: 160, gravel: 60, grass: 26, wet: 15, print: 110, skid: 130 }, rain: 3 }, /* שניות. בגשם סימנים על אדמה נמחקים פי rain מהר יותר */
  spray: { n: 900, k: 1 }, save: 'drop-dirt-v1',
};
const KIND = ['press', 'sand', 'mud', 'gravel', 'grass', 'wet', 'print', 'skid'], KI = Object.fromEntries(KIND.map((k, i) => [k, i]));
const SN = 16, TAU = Math.PI * 2, SW = TAU / SN, WR = .31;

export default A => {
  const { THREE, clamp, ss } = A, abs = Math.abs, lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
  const mix3 = (a, b, k) => { a[0] += (b[0] - a[0]) * k; a[1] += (b[1] - a[1]) * k; a[2] += (b[2] - a[2]) * k; };

  /* ---------- מצב של זוג אופניים אחד ---------- */
  const DUST = lin('#a48e6c'), MUD = [.105, .07, .043];
  function make(id) {
    const s = { id, T: new Float32Array(SN * 8), A: [[0, 0, 0, 0], [0, 0, 0, 0]], B: [[0, 0, 0, 0], [0, 0, 0, 0]], air: 0, rain: 0, grime: .16, g: [0, 0], tp: [0, 0], cd: [DUST.slice(), DUST.slice()], cm: [MUD.slice(), MUD.slice()], bd: DUST.slice(), bm: MUD.slice(), last: [null, null], lf: [0, 0], sp: [null, null], acc: [0, 0], pd: [0, 0], mats: [] };
    const v4 = n => new Float32Array(n * 4), v3 = n => new Float32Array(n * 3);
    s.u = { uZT: { value: s.T }, uZA: { value: v4(2) }, uZB: { value: v4(2) }, uZK: { value: v4(1) }, uZG: { value: v4(1) }, uZC: { value: v3(4) }, uZD: { value: v3(2) }, uZM: { value: new Float32Array(2) } }; push(s, 0, 0); return s;
  }
  const push = (s, vF, vR) => {
    const u = s.u; for (let e = 0; e < 2; e++) { for (let i = 0; i < 4; i++) { u.uZA.value[e * 4 + i] = s.A[e][i]; u.uZB.value[e * 4 + i] = s.B[e][i]; } for (let i = 0; i < 3; i++) { u.uZC.value[e * 3 + i] = s.cd[e][i]; u.uZC.value[6 + e * 3 + i] = s.cm[e][i]; } }
    const k = u.uZK.value, g = u.uZG.value; k[0] = s.tp[0]; k[1] = s.tp[1]; k[2] = s.g[0]; k[3] = s.g[1]; g[0] = s.air; g[1] = s.rain; g[2] = s.grime; for (let i = 0; i < 3; i++) { u.uZD.value[i] = s.bd[i]; u.uZD.value[3 + i] = s.bm[i]; } u.uZM.value[0] = vF; u.uZM.value[1] = vR;
  };
  /* האופניים של השחקן זוכרים את הלכלוך גם בין כניסות למשחק (יבש) */
  const OWN = new Map(); let SV = null; const store = () => { if (SV) return SV; try { SV = JSON.parse(localStorage.getItem(CFG.save) || '{}') || {}; } catch (e) { SV = {}; } return SV; };
  const of = id => {
    let s = OWN.get(id); if (s) return s; s = make(id); OWN.set(id, s); const q = store()[id];
    if (q && Array.isArray(q.a) && q.a.length === 10 && q.a.every(Number.isFinite)) { const a = q.a.map(v => clamp(v, 0, 1)); for (let e = 0; e < 2; e++) { for (let i = 0; i < SN; i++) { s.T[(e * SN + i) * 4] = a[e * 3]; s.T[(e * SN + i) * 4 + 1] = a[e * 3 + 1]; s.T[(e * SN + i) * 4 + 2] = a[e * 3 + 2]; } } s.B[0][0] = s.B[1][0] = a[6]; s.B[0][1] = a[7] * .9; s.B[1][1] = a[7]; s.air = a[8]; s.grime = a[9]; avg(s); push(s, 0, 0); } return s;
  };
  const save = () => { const o = store(), r = v => Math.round(v * 100) / 100; for (const [id, s] of OWN) o[id] = { a: [...s.A[0], ...s.A[1], (s.B[0][0] + s.B[1][0]) / 2, (s.B[0][1] + s.B[1][1]) / 2, s.air, s.grime].map(r) }; try { localStorage.setItem(CFG.save, JSON.stringify(o)); } catch (e) { } };
  const avg = s => { for (let e = 0; e < 2; e++) for (let c = 0; c < 4; c++) { let t = 0; for (let i = 0; i < SN; i++)t += s.T[(e * SN + i) * 4 + c]; s.A[e][c] = t / SN; } };

  /* ---------- שלוליות: בדיוק איפה שהשיידר מצייר אותן (dn1 בכבישים, tn באדמה), ורק כשרטוב ---------- */
  const fr = x => x - Math.floor(x), dh = (x, y) => { x = fr(x * .1031); y = fr(y * .1030); const d = x * (y + 33.33) + y * (x + 33.33); x += d; y += d; return fr((x + y) * x); };
  const dn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = dh(i, j), b = dh(i + 1, j), c = dh(i, j + 1), d = dh(i + 1, j + 1); return (a + (b - a) * f) * (1 - g) + (c + (d - c) * f) * g; };
  const puddle = (x, z, M) => { const w = A.pud(); if (w < .06 || M.soft > .3 && M.name !== 'mud') return 0; const k = ss(.06, .35, w), q = 1 - w; /* אותם ספים כמו בשיידר: השלולית מתכווצת כשהיא מתייבשת */ return k * (M.mud > .05 ? ss(.58 + .24 * q, .68 + .19 * q, A.tn(x * .33 + 80, z * .33 + 80)) : ss(.55 + .27 * q, .66 + .19 * q, dn(x * .11, z * .11))); };

  /* ---------- מה הקרקע נותנת לגלגל ברגע הזה ---------- */
  const NONE = {}, HEX = new Map(), hexc = h => { let c = HEX.get(h); if (!c) HEX.set(h, c = lin(h)); return c; };
  const give = (M, pd, G) => {
    const t = TAKE[M.base] || NONE, earth = (t.d || 0) > .15 ? 1 : 0, w = clamp(earth ? Math.max(A.soil(), A.wet() * .6) : A.wet(), 0, 1);
    G.d = (t.d || 0) * (1 - Math.min(1, w * 1.6)); G.s = t.s || 0; G.g = t.g || 0; G.h = (t.h || 0); G.m = Math.max(t.m || 0, M.name === 'mud' ? .85 : (M.mud || 0) * w * .9, earth * pd * .5); G.w = Math.max(t.w || 0, w * .8, pd); G.film = t.h > .5 ? Math.max(w, pd) : 0; G.pd = Math.max(pd, M.base === 'water' ? 1 : M.base === 'splash' ? .55 : 0);
    G.cd = M.dust ? hexc(M.dust[1]) : M.base === 'mud' ? MUD : DUST; const c = M.base === 'mud' ? MUD : MUDS[M.base] || MUD; G.cm = c; return G;
  };
  /* בוץ בצבע של האדמה שממנה הוא בא */
  const MUDS = {}; for (const k in A.MTL) { const c = A.MTL[k].col; if (c && k !== 'mud' && k !== 'sand') MUDS[k] = [MUD[0] * .45 + c[0] * .24, MUD[1] * .45 + c[1] * .24, MUD[2] * .45 + c[2] * .24]; }

  /* גזרה אחת נגעה בקרקע. f = כמה מעברים (1 = גלגול מלא על הגזרה), sl = החלקה */
  function touch(s, e, k, f, G, load, sl) {
    const T = s.T, i = (e * SN + k) * 4, R = RATE, r = (q, m) => 1 - Math.exp(-q * f * (m === undefined ? 1 : m)); let d = T[i], q = T[i + 1], m = T[i + 2], w = T[i + 3]; const lk = .6 + .5 * load, wt = Math.min(1, w * 1.4);
    if (G.h > 0) { const h = G.h * (1 + sl * 2.5); d -= d * r(R.d.off, h); q -= q * r(R.s.off, h); const u = Math.max(0, m - R.m.keep); m -= u * r(R.m.off, h * (.7 + .6 * w)) + (m - u) * r(R.m.deep, h); }
    if (G.w > .05) { d -= d * r(R.d.wash, G.w * (1 - G.d)); if (!G.s) q -= q * r(R.s.wash, G.w); if (G.m < .3) { const u = Math.max(0, m - R.m.keep * .7); m -= u * r(R.m.wash, G.w) + (m - u) * r(.006, G.w); } }
    if (G.d > 0) { const t = G.d * (1 - .7 * wt); if (d < t) d += (t - d) * r(R.d.in, lk * (1 + sl)); /* צמיג רטוב על אדמה יבשה: האבק נדבק והופך לשכבת בוץ */ const t2 = .5 * G.d * wt; if (m < t2) { m += (t2 - m) * r(.09, lk); mix3(s.cm[e], G.cm, .02 * f); } }
    if (G.s > 0) { const t = G.s * (.42 + .53 * wt); if (q < t) q += (t - q) * r(R.s.in, lk * (1 + 1.6 * wt)); }
    if (G.m > .03) { const t = Math.min(1, G.m * (.8 + .25 * load)); if (m < t) m += (t - m) * r(R.m.in, lk * (1 + sl)); d -= d * r(.15, G.m); q -= q * r(.1, G.m); }
    if (G.w > w) w += (G.w - w) * r(R.w.in); else w -= w * r(G.d > .1 || G.s ? .08 : R.w.off, 1 - G.w);
    T[i] = clamp(d, 0, 1); T[i + 1] = clamp(q, 0, 1); T[i + 2] = clamp(m, 0, 1); T[i + 3] = clamp(w, 0, 1);
  }
  /* הגלגל התגלגל dth רדיאנים מזווית th: עוברים על כל הגזרות שנגעו */
  function roll(s, e, th, dth, slide, G, load, sl) {
    const n = Math.min(abs(dth), TAU) / SW, st = Math.max(1, Math.ceil(n)), f = n / st, L = v => ((Math.floor(v / SW) % SN) + SN) % SN;
    for (let i = 0; i < st; i++) touch(s, e, L(th + dth * (i + .5) / st), f, G, load, sl); if (slide > 0) touch(s, e, L(th + dth), Math.min(3, slide / (WR * SW)), G, load, 1);
    const k = 1 - Math.exp(-n * SW * WR * (G.m > .1 ? .5 : .06)); if (G.d > .05) mix3(s.cd[e], G.cd, k); if (G.m > .1) mix3(s.cm[e], G.cm, k);
    const x = n * SW * WR; s.tp[e] += ((G.h > .3 ? 1 : G.h > 0 ? .25 : 0) - s.tp[e]) * (1 - Math.exp(-x * (G.h > .3 ? .16 * G.h : .4))); const r = RATE.g; if (G.g) s.g[e] += (G.g - s.g[e]) * (1 - Math.exp(-r.in * n * (1 + G.w))); s.g[e] -= s.g[e] * (1 - Math.exp(-n * (r.off * G.h + r.wash * G.w * (G.g ? 0 : 1))));
  }

  /* ---------- הצעד: צמיגים, התזה על האופניים, ייבוש ----------
     q = {v, psi, pitch, spin:[אחורי,קדמי], on:[קדמי,אחורי], M:[קדמי,אחורי], pd, slip:[..], load:[..], ws:[מהירות גלגל..]} */
  const GG = [{}, {}];
  function step(s, dt, q) {
    const rain = clamp(A.rain() * 1.4, 0, 1), dry = 1 - rain, va = abs(q.v), pr = s.sp;
    for (let e = 0; e < 2; e++) {
      const G = give(q.M[e], q.on[e] ? q.pd[e] : 0, GG[e]), sp = q.spin[1 - e], th = -Math.PI / 2 - q.pitch + sp, d = pr[e] === null || abs(sp - pr[e]) > 6 ? 0 : sp - pr[e]; pr[e] = sp; G.on = q.on[e];
      if (q.on[e]) roll(s, e, th - d, d, Math.max(0, va * dt - abs(d) * WR) * (q.slip[e] > .1 ? 1 : 0), G, q.load[e], q.slip[e]);
      /* כוח צנטריפוגלי זורק בוץ רטוב, המים מתאדים, וגשם מרטיב */const ws = abs(q.ws[e]) * WR, fl = dt * .055 * ss(4, 11, ws), ev = dt * (.011 + .0035 * ws) * dry, T = s.T; for (let i = e * SN * 4, n = i + SN * 4; i < n; i += 4) { const w = T[i + 3], m = T[i + 2]; if (m > .3) T[i + 2] = m - (m - .3) * fl * (.2 + w); T[i + 3] = rain ? w + (rain * .6 - w) * Math.min(1, dt * (w < rain * .6 ? .2 : .02)) : Math.max(0, w - ev); if (rain) T[i] -= T[i] * dt * .03 * rain; }
    }
    avg(s);
    let wf = 0; for (let e = 0; e < 2; e++) {
      const G = GG[e], T = s.A[e], B = s.B[e], ws = abs(q.ws[e]) * WR, on = q.on[e] ? 1 : 0, sl = 1 + 1.4 * q.slip[e];
      /* בוץ: מהקרקע ומהצמיג. אבק: רק מקרקע יבשה. מים: משלולית, מכביש רטוב ומהצמיג. סרט אפור דק של כביש רטוב */
      const qm = (on * G.m * .15 * ss(1.4, 6, ws) + T[2] * (.15 + .85 * T[3]) * .06 * ss(3, 10, ws) + on * G.film * .006 * ss(2, 8, ws)) * sl, qd = on * G.d * .017 * ss(1.4, 8, ws) * sl + T[0] * .0012 * ss(4, 10, ws), qw = (on * (G.pd * 1.1 + G.w * .35) + T[3] * .16) * ss(1.2, 7, ws); wf = Math.max(wf, qw);
      B[1] += (1 - B[1]) * (1 - Math.exp(-qm * dt)); B[3] += (1 - B[3]) * (1 - Math.exp(-qm * 3 * dt)); if (qm > .002) mix3(s.bm, T[2] > .1 || G.m > .1 ? s.cm[e] : ROAD, 1 - Math.exp(-qm * 2 * dt));
      if (B[0] < .95) B[0] += (1 - B[0]) * (1 - Math.exp(-qd * dt)); if (qd > .001) { mix3(s.bd, s.cd[e], 1 - Math.exp(-qd * 3 * dt)); s.air += (1 - s.air) * (1 - Math.exp(-qd * .3 * dt)); }
      B[2] += (1 - B[2]) * (1 - Math.exp(-qw * dt)); /* מים שוטפים: אבק מהר, בוץ לאט ורק אם המים נקיים */const wa = (qw * .22 + rain * .012) * dt; B[0] -= B[0] * Math.min(1, wa); B[1] -= B[1] * Math.min(1, wa * (G.m > .2 ? 0 : .16)); B[2] = Math.max(rain * .85 * Math.min(1, s.rain + .1), B[2] - dt * (.016 + .0028 * va) * dry); B[3] = Math.max(rain * .75, B[3] - dt * .017 * dry);
    }
    s.rain += (rain - s.rain) * (rain > s.rain ? 1 - Math.exp(-dt * .12) : 1 - Math.exp(-dt * (.022 + .003 * va))); s.air -= s.air * dt * (.0006 * ss(4, 12, va) + .015 * rain + .03 * wf);
    /* שרשרת: שומן שנצבר עם המרחק, ומהר יותר כשיש עליה אבק או בוץ */s.grime = Math.min(1, s.grime + va * dt * (5e-6 + 6e-5 * s.B[1][0] + 1.6e-4 * s.B[1][1])); push(s, ss(.03, .13, abs(q.ws[0]) * WR * dt), ss(.03, .13, abs(q.ws[1]) * WR * dt));
  }
  const ROAD = [.045, .042, .038];

  /* ---------- חיבור לאופניים ----------
     aZ = [מיקום מנוחה, קוד חלק]. בגלגלים המיקום הוא יחסית לציר, במערכת שמסתובבת איתו */
  function attach(bm, s) {
    if (!bm || !bm.zw || bm.group.userData.dz) return s; const { wF, wR, cranks, der, metal, cass } = bm.zw, sf = wF.userData.spin, sr = wR.userData.spin; bm.group.userData.dz = s; bm.dz = s;
    bm.group.traverse(o => { if (!o.isMesh) return; let k = 0, fr = null, tire = false, dr = false; for (let p = o; p && p !== bm.group; p = p.parent) { if (p === wF.userData.tire || p === wR.userData.tire) tire = true; if (p === sf) { fr = sf; k = 2; } if (p === sr) { fr = sr; k = 1; } if (p === der || p === cranks && o.material === metal) dr = true; }
      if (fr) { if (!tire) { const z = o.position.z; k = o.material === cass || o.material === metal && z > 0 ? 8 : o.material === metal ? k + 5 : k + 2; } } else if (dr || o.material === metal || o.userData.chain) k = 5; o.userData.z = [k, fr]; });
    return s;
  }
  function attr(g, parts) {
    let n = g.attributes.position.count, P = g.attributes.position, Z = new Float32Array(n * 4), o = 0; const v = new THREE.Vector3(), I = new THREE.Matrix4();
    for (const { mesh } of parts) { const c = mesh.geometry.attributes.position, z = mesh.userData.z, fr = z && z[1]; if (fr) I.copy(fr.matrixWorld).invert().multiply(mesh.matrixWorld); for (let i = 0; i < c.count; i++) { const k = (o + i) * 4; if (fr) { v.fromBufferAttribute(c, i).applyMatrix4(I); Z[k] = v.x; Z[k + 1] = v.y; Z[k + 2] = v.z; } else { Z[k] = P.getX(o + i); Z[k + 1] = P.getY(o + i); Z[k + 2] = P.getZ(o + i); } Z[k + 3] = z ? z[0] : -1; } o += c.count; }
    g.setAttribute('aZ', new THREE.BufferAttribute(Z, 4));
  }

  /* ---------- השיידר ---------- */
  const NOISE = `
  float zh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
  float zn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(zh(i),zh(i+vec3(1,0,0)),f.x),mix(zh(i+vec3(0,1,0)),zh(i+vec3(1,1,0)),f.x),f.y),mix(mix(zh(i+vec3(0,0,1)),zh(i+vec3(1,0,1)),f.x),mix(zh(i+vec3(0,1,1)),zh(i+vec3(1,1,1)),f.x),f.y),f.z);}
  /* טיפה אחת בכל תא (c = בכמה מהתאים יש): רוב הטיפות קטנות, מעטות גדולות */
  float zs(vec3 p,float c){vec3 i=floor(p),f=p-i;float h=zh(i+.5),a=zh(i+7.31),b=zh(i+3.77);float r=.09+.38*a*a;vec3 o=mix(vec3(r),vec3(1.-r),vec3(b,fract(b*7.13),fract(b*17.7)));float d=length(f-o);return step(h,c)*(1.-smoothstep(r*.45,r,d));}
  vec3 zbp(vec3 vp,vec3 N,float h,float s){vec3 a=dFdx(vp),b=dFdy(vp),r1=cross(b,N),r2=cross(N,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*N-s*g);}
`;
  const VH = 'attribute vec4 aZ;varying vec4 vZ;varying vec3 vZn;\n', VB = '#include <begin_vertex>\nvZ=aZ;vZn=normal;';
  const FH = 'varying vec4 vZ;varying vec3 vZn;uniform vec4 uZT[32];uniform vec4 uZA[2];uniform vec4 uZB[2];uniform vec4 uZK;uniform vec4 uZG;uniform vec3 uZC[4];uniform vec3 uZD[2];uniform vec2 uZM;' + NOISE;
  const FB = `#include <normal_fragment_maps>
  float zC=0.;
  if(vZ.w>-.5){vec3 zp=vZ.xyz,zN=normalize(vZn);float zw=length(fwidth(zp)),zl=1.-smoothstep(.0025,.011,zw),zq=floor(vZ.w+.5),zHt=0.,zW=0.,zMo=0.,zD=0.,zS=0.,zMu=0.,zG=0.,zO=0.,n1=.5,n2=.5,n3=.5,fb=.5,gn=.5;vec3 cD=uZD[0],cM=uZD[1];
   if(zq>.5&&zq<4.5){/* גלגל: 1 צמיג אחורי, 2 צמיג קדמי, 3/4 חישוק, חישורים ונאבה */
    bool fr=zq==2.||zq==4.;int e=fr?0:1;float r=length(zp.xy),t=fract(atan(zp.y,zp.x)/6.2831853)*16.+15.5;int i0=int(t)%16,i1=(i0+1)%16;float mb=fr?uZM.x:uZM.y;
    vec4 L=mix(mix(uZT[e*16+i0],uZT[e*16+i1],fract(t)),uZA[e],smoothstep(.3,1.,mb));cD=uZC[e];cM=uZC[2+e];
    float sharp=zl*(1.-mb);n2=mix(zn(zp*34.),zn(vec3(r*40.,3.,zp.z*40.)),mb);n1=mix(.5,zn(zp*98.),sharp);n3=mix(.5,zn(zp*245.+4.),sharp);fb=n2*.46+n1*.32+n3*.22;gn=mix(.5,zh(floor(zp*800.)),sharp);
    if(zq<2.5){/* kh = גובה מעל גוף הצמיג: 0 בחריץ, 1 בראש הקובייה */
     float az=abs(zp.z),q=az/.0175,q2=q*q,q8=q2*q2*q2*q2,kh=clamp((r-.3045+.0026*q2+.00019*q8)/.0058,0.,1.);kh=mix(kh,.45,mb*.75);
     float sw=smoothstep(.256,.297,r),gr=1.-smoothstep(.1,.72,kh),tp=(fr?uZK.x:uZK.y)*(1.-gr)*smoothstep(.024,.0125,az);
     zD=clamp(L.x*mix(.26,1.,sw)*(.1+1.05*fb+.3*gr)-tp*(.3+.35*L.x),0.,1.)*.86;
     zS=clamp(L.y*1.7*mix(.2,1.,sw)*(.15+.75*gr+1.1*(fb-.35))-tp*.6,0.,1.)*smoothstep(-.25,.75,gn+L.y-.3);
     /* בוץ: גושים בין הקוביות, שכבה דקה ומרוחה על הדופן. מה שנשאר אחרי ניקוי יושב בחריצים */
     float mh=L.z*1.32*mix(.42,1.,sw)+(fb-.5)*1.7+gr*.5*min(1.,L.z*3.)-.52-tp*.95*(1.25-.5*L.z),fm=L.z*(1.-sw)*(.25+.9*zn(vec3(zp.xy*62.,zp.z*20.)));zMu=max(smoothstep(0.,.16,mh),clamp(fm,0.,.72))*smoothstep(.01,.05,L.z);
     zHt=zMu*(.3+clamp(mh,0.,1.)*.75+(n1-.5)*.5+(n3-.5)*.3)+zS*.2*gn;
     float gv=fr?uZK.z:uZK.w;zG=step(1.-gv*.3*sharp,zh(floor(vec3(zp.x*170.,zp.y*170.,zp.z*420.))))*mix(.4,1.,gr)*(1.-tp);
     zW=L.w*mix(.75,1.,sw);zMo=L.w;zHt+=zs(zp*vec3(150.),zW*.5*(1.-sw))*sharp*.25;
    }else{/* חישוק: הלכלוך יורד מהצמיג אליו. חישורים ונאבה: כתמים */float nr=smoothstep(.205,.25,r),c=L.z*(.42+.4*nr);zD=L.x*(.2+.4*nr)*(.25+1.2*fb);zMu=max(max(zs(zp*64.,c*.9),zs(zp*150.+3.,c*1.2)*.9)*sharp,smoothstep(.5,.9,c*.95+(fb-.5)*1.3)*.92);zMu=max(zMu,c*.35*fb);zHt=zMu*(.3+.6*n1);zS=clamp(L.y*nr*(fb-.2),0.,.6);zW=L.w*.6;zMo=L.w;}
   }else{/* שלדה, מזלג, קראנק, הנעה ודיסקים: כמה מגיע מכל גלגל לפי מרחק, מישור הגלגל, הכיוון שהחלק פונה אליו והגובה */
    bool dv=zq==5.||zq==8.,ds=zq==6.||zq==7.;vec3 rp=zq>5.5?vec3(zp.xy+(zq==7.?vec2(.61,-.25):vec2(-.61,-.25)),zp.z):zp;vec2 qF=rp.xy-vec2(.61,-.25),qR=rp.xy-vec2(-.61,-.25);float lF=length(qF),lR=length(qR),dF=max(lF-.3,0.),dR=max(lR-.3,0.),az=abs(rp.z);
    float fF=.3+.7*clamp(dot(zN.xy,-qF)/max(lF,.01)*.9+.25,0.,1.),fR=.3+.7*clamp(dot(zN.xy,-qR)/max(lR,.01)*.9+.25,0.,1.);
    /* מתחת לקו הגלגל ומול הכיוון שממנו נזרק: הצינור התחתון והגב של צינור המושב. בצד – רק מה שגולש מהצד */
    float eF=exp(-dF/.2)*(.3+.7*exp(-pow(az/(.045+.4*dF),2.)))*mix(.62,fF,smoothstep(0.,.03,dF)),eR=exp(-dR/.19)*(.3+.7*exp(-pow(az/(.045+.4*dR),2.)))*mix(.62,fR,smoothstep(0.,.03,dR));
    float lo=smoothstep(.12,-.34,rp.y);eF*=.45+.75*lo+.35*smoothstep(.05,.3,rp.x)*(1.-lo);eR*=.45+.75*lo+.3*(1.-lo);eF+=.16*lo;eR+=.13*lo*smoothstep(.2,-.3,rp.x);eF=min(eF*1.75,1.3);eR=min(eR*1.75,1.3);
    vec4 F=uZB[0],K=uZB[1];float s=eF+eR+.001;zMo=(eF*F.w+eR*K.w)/s;float m=min(1.15,(eF*F.y+eR*K.y)*1.45),up=clamp(zN.y,0.,1.);
    n2=zn(zp*26.);n1=mix(.5,zn(zp*92.),zl);n3=mix(.5,zn(zp*240.+4.),zl);fb=n2*.46+n1*.32+n3*.22;gn=mix(.5,zh(floor(zp*900.)),zl);
    zD=clamp((eF*F.x+eR*K.x)*.85+uZG.x*(.16+.62*up)*(.6+.4*lo),0.,1.)*(.2+1.15*fb);
    /* כתמי התזה בארבעה גדלים, ומעליהם שכבה עבה במקום שנזרק הרבה. הטיפות הגדולות נמתחות למטה */
    float a=zs(zp*vec3(30.,21.,30.),m*.62),b=zs(zp*vec3(62.,50.,62.)+5.,m*.85),c=zs(zp*128.+11.,m*1.05)*zl,d2=zs(zp*250.+17.,m*1.15)*zl,k=smoothstep(.5,.78,m*.92+(fb-.5)*1.35);zMu=max(max(max(a,b),max(c,d2*.9)),k);zMu=max(zMu,clamp(m*1.15*fb*fb*1.6,0.,.62));zHt=max(max(a*.6,b*.38),max(c*.2,k*(.35+.4*n1+.35*n3)));
    zW=clamp(eF*F.z+eR*K.z+uZG.y*(.55+.45*up),0.,1.);
    if(dv){zO=clamp(uZG.z*1.5*(.4+1.*fb)+.12*n1,0.,1.);/* הנעה: בוץ נדחס בין השיניים והחוליות */zMu=max(zMu*.85,clamp(m*1.3*(fb-.16),0.,.8));zD*=1.15;}
    if(ds){/* הרפידות מנגבות את הדיסק */zD*=.25;zMu*=.12;zW*=.5;}
   }
   vec3 k=diffuseColor.rgb;
   k=mix(k,vec3(.013,.011,.009)*(1.+gn*.6),zO*.86);metalnessFactor*=1.-zO*.7;roughnessFactor=mix(roughnessFactor,.46,zO);
   zD=clamp(zD,0.,.92)*(1.-.45*zW);k=mix(k,cD*(.5+.5*fb)*(1.-.42*zW),zD);
   k=mix(k,vec3(.36,.265,.155)*(.72+.45*gn)*(1.-.45*zW),zS);k=mix(k,mix(vec3(.085,.115,.03),vec3(.2,.17,.07),gn),zG*.85);
   zMo=clamp(zMo,0.,1.);k=mix(k,mix(cM*1.75+vec3(.018,.014,.01),cM*.82,smoothstep(.1,.7,zMo))*(.5+1.*fb+.12*(gn-.5)),zMu);
   zC=1.-(1.-zD*.85)*(1.-zS)*(1.-zMu)*(1.-zG);roughnessFactor=mix(roughnessFactor,.96,zC);roughnessFactor=mix(roughnessFactor,mix(.94,.4+.2*n1,smoothstep(.15,.85,zMo)),zMu);metalnessFactor*=1.-zC;
   /* מים: סרט דק שמכהה, וטיפות עומדות על משטח חלק */
   float bd=zW>.02?max(zs(zp*115.+2.,zW*.55),zs(zp*260.+9.,zW*.8)*.6)*zl*(1.-zMu)*step(zq,.5):0.;k*=1.-zW*(.12+.2*zC);roughnessFactor=mix(roughnessFactor,max(.2,roughnessFactor*.5),zW*(.55-.25*zC));roughnessFactor=mix(roughnessFactor,.07,bd);zHt+=bd*.2;zC*=1.-bd;
   diffuseColor.rgb=k;if(zHt>.002)normal=zbp(-vViewPosition,normal,zHt*zl,.0026);
  }`;
  const CC = '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat*=1.-zC;\n#endif';
  /* חומר קיים + לכלוך. לכל אופניים עותק משלו (אותה תוכנית בכרטיס המסך, רק ערכים אחרים) */
  function wrap(m, s, actor) {
    const c = m.clone(); c.userData = { ...m.userData }; c._src = m; c._act = actor; const p = c.type === 'MeshPhysicalMaterial' ? 'p' : 's', old = actor ? m.onBeforeCompile : null;
    c.onBeforeCompile = (sh, r) => { if (old) old.call(m, sh, r); Object.assign(sh.uniforms, s.u); sh.vertexShader = VH + sh.vertexShader.replace('#include <begin_vertex>', VB); sh.fragmentShader = FH + sh.fragmentShader.replace('#include <normal_fragment_maps>', FB).replace('#include <lights_physical_fragment>', CC); };
    c.customProgramCacheKey = () => 'dz1' + p + (actor ? 'a' : ''); s.mats.push(c); return c;
  }
  const drop = s => { if (s) { for (const m of s.mats) m.dispose(); s.mats.length = 0; } };

  /* ---------- סימני צמיגים: סרט אחד במאגר מעגלי, לכל הגלגלים של כולם ---------- */
  const TRF = `
  /* הדוגמה של הצמיג הזה: זוג קוביות וקובייה באמצע לסירוגין, כתף וקצה. x לרוחב, s לאורך (מטרים) */
  float zbx(vec2 d,vec2 h,float e){vec2 q=smoothstep(h+e,h-e,abs(d));return q.x*q.y;}
  float ztr(float x,float s,float e){float p=.0643,a=(fract(s/p)-.5)*p,b=(fract(s/p+.5)-.5)*p,c=(fract(s/p*2.+.25)-.5)*p*.5,ax=abs(x);return min(1.,zbx(vec2(ax-.0062,a),vec2(.0044,.0068),e)+zbx(vec2(x,b),vec2(.0064,.0058),e)+zbx(vec2(ax-.0165,c),vec2(.0038,.0062),e)+zbx(vec2(ax-.0262,c+.005),vec2(.0036,.0074),e));}
`;
  function tracks(W) {
    const N = CFG.track.n, g = new THREE.BufferGeometry(), P = new Float32Array(N * 12).fill(-999), NM = new Float32Array(N * 12), U = new Float32Array(N * 16), C = new Float32Array(N * 16), I = new Uint32Array(N * 6); for (let i = 0; i < N; i++) { NM[i * 12 + 1] = NM[i * 12 + 4] = NM[i * 12 + 7] = NM[i * 12 + 10] = 1; I.set([i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3], i * 6); }
    for (const [n, a, k] of [['position', P, 3], ['normal', NM, 3], ['aTu', U, 4], ['aTc', C, 4]]) { const b = new THREE.BufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); } g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .95, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); const u = { uTt: { value: 0 }, uTl: { value: new Float32Array(8) } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u); sh.vertexShader = 'attribute vec4 aTu;attribute vec4 aTc;varying vec4 vTu;varying vec4 vTc;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTu=aTu;vTc=aTc;')
        /* הסימן נמשך כמה ס"מ לכיוון המצלמה (בלי לזוז על המסך), כדי שתבליט הקרקע לא יבלע אותו */.replace('#include <project_vertex>', '#include <project_vertex>\n{float vl=length(mvPosition.xyz);gl_Position=projectionMatrix*vec4(mvPosition.xyz*(1.-min(.07,vl*.03)/max(vl,.05)),1.);}');
      sh.fragmentShader = 'varying vec4 vTu;varying vec4 vTc;uniform float uTt;uniform float uTl[8];' + NOISE + TRF + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  {int kd=int(vTu.w+.5);float sl=clamp((fract(vTu.w+.5)-.5)/.49,0.,1.),x=vTu.x,s=vTu.y,life=uTl[kd],age=(uTt-vTu.z)/life;if(age>=1.)discard;float e=max(fwidth(x),fwidth(s)),fd=1.-smoothstep(.0035,.013,e),ax=abs(x),hw=.031+sl*.012;
   float n=zn(vec3(x*95.,s*(95.-70.*sl),2.)),n2=zn(vec3(x*14.,s*9.,5.)),ed=1.-smoothstep(hw*.72,hw,ax+(n-.5)*.012);
   float tr=mix(.42,ztr(x,s,max(e*.6,.0008)),fd),ln=mix(.5,smoothstep(.3,.7,zn(vec3(x*260.,s*3.,1.))),fd);tr=mix(tr,ln,sl);float a=vTc.a,h=0.;vec3 c=vTc.rgb;
   if(kd==0){/* אדמה יבשה: הקוביות מהדקות וחורצות, והשוליים נדחפים */a*=ed*(.38+.62*tr)*(.6+.7*n2);h=-tr*.5;c*=.9+.25*n;}
   else if(kd==1){float rim=smoothstep(hw*.55,hw*.85,ax)*(1.-smoothstep(hw*.9,hw*1.25,ax));a*=max(ed,rim)*(.5+.5*mix(tr,1.,.35))*(.75+.4*n2);h=-ed*.9-tr*.35+rim*1.1;c*=mix(.82,1.18,rim)*(.9+.2*n);}
   else if(kd==2){float rim=smoothstep(hw*.6,hw*.88,ax)*(1.-smoothstep(hw*.95,hw*1.3,ax));a*=max(ed,rim)*(.72+.28*tr);h=-ed*1.1-tr*.9+rim*1.5+(n-.5)*.5;c*=.72+.45*n+rim*.2-tr*.16;roughnessFactor=mix(.42,.8,age);}
   else if(kd==3){/* חצץ: האבנים זזות הצידה ומתגלה האדמה הכהה שמתחת */float rm=smoothstep(hw*.5,hw*.95,ax);float gb=zn(vec3(x*48.,s*44.,7.));a*=(1.-smoothstep(hw*.6,hw*1.35,ax+(gb-.5)*.045))*(.2+1.05*smoothstep(.28,.62,gb*.6+n*.4))*(.65+.6*n2);c*=mix(.85,1.6,rm*n);h=-(1.-rm)*1.2+n*.8;}
   else if(kd==4){a*=ed*(.55+.7*n2)*(.7+.5*n);}
   else if(kd==5){/* מים: רצועה כהה שמתייבשת מהשוליים פנימה */float w=hw*(1.-.45*age);a*=(1.-smoothstep(w*.6,w,ax+(n-.5)*.014))*mix(1.,.45+.55*tr,.6)*(.75+.4*n2);roughnessFactor=mix(.3,.9,smoothstep(.1,.8,age));}
   else if(kd==6){/* בוץ או אבק שהצמיג מדפיס: רק הקוביות נוגעות, ולא תמיד */float cov=smoothstep(1.-a*1.15,1.22-a*1.15,n*.55+n2*.45+.12);a=min(.92,.35+a)*tr*cov*ed;h=tr*cov*.6;c*=.8+.4*n;}
   else{a*=ed*mix(.55+.45*tr,.35+.65*ln,sl)*(.7+.5*n2);roughnessFactor=.72;}
   a*=(1.-smoothstep(.5,1.,age))*vTc.a/max(vTc.a,.001);if(a<.004)discard;diffuseColor=vec4(c,min(a,.95));if(h!=0.)normal=zbp(-vViewPosition,normal,h*fd,.0035);}`);
    }; m.customProgramCacheKey = () => 'dztr2';
    const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.receiveShadow = true; q.userData.dyn = 2; g.userData.keep = 1; q.renderOrder = 2; q.visible = false; W.scene.add(q); return { m: q, u, P, NM, U, C, N, k: 0, t: 0, dirty: [], at: g.attributes, hot: -99 };
  }
  /* נקודה חדשה בקו של גלגל. L = הנקודה הקודמת של אותו גלגל */
  function mark(D, holder, e, x, z, kind, sl, str, col, w, step) {
    let L = holder[e]; if (kind < 0 || str < .02) { holder[e] = null; return; } if (!L || L.k !== kind) { const o = L; L = holder[e] = { x, z, k: kind, a: null, s: o ? o.s : 0, r: str }; if (!o) return; if (Math.hypot(x - o.x, z - o.z) < 1.2) { L.x = o.x; L.z = o.z; L.a = o.a; L.y = o.y; L.r = .02; } else return; }
    const dx = x - L.x, dz = z - L.z, l = Math.hypot(dx, dz); if (l < step) return; if (l > 1.7) { holder[e] = { x, z, k: kind, a: null, s: L.s, r: str }; return; }
    const nx = -dz / l * w, nz = dx / l * w, H = (X, Z) => A.H(X, Z) + A.lift(X, Z) + .011, a = [x + nx, H(x + nx, z + nz), z + nz, x - nx, H(x - nx, z - nz), z - nz], b = L.a || [L.x + nx, H(L.x + nx, L.z + nz), L.z + nz, L.x - nx, H(L.x - nx, L.z - nz), L.z - nz], k = D.k++ % D.N, i = k * 12, j = k * 16, s1 = L.s + l;
    D.P.set(b, i); D.P.set(a, i + 6); /* נורמל לפי הקרקע שמתחת */const ux = b[0] - b[3], uy = b[1] - b[4], uz = b[2] - b[5], vx = (a[0] + a[3] - b[0] - b[3]) / 2, vy = (a[1] + a[4] - b[1] - b[4]) / 2, vz = (a[2] + a[5] - b[2] - b[5]) / 2; let X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Z = ux * vy - uy * vx; const q = (Y < 0 ? -1 : 1) / (Math.hypot(X, Y, Z) || 1); X *= q; Y *= q; Z *= q; for (let n = 0; n < 4; n++) { D.NM[i + n * 3] = X; D.NM[i + n * 3 + 1] = Y; D.NM[i + n * 3 + 2] = Z; }
    const kd = kind + clamp(sl, 0, .95) * .49, U = D.U, C = D.C; for (let n = 0; n < 4; n++) { const o = j + n * 4; U[o] = n % 2 ? -w : w; U[o + 1] = n < 2 ? L.s : s1; U[o + 2] = D.t; U[o + 3] = kd; C[o] = col[0]; C[o + 1] = col[1]; C[o + 2] = col[2]; C[o + 3] = n < 2 ? L.r : str; }
    L.x = x; L.z = z; L.a = a; L.s = s1 % 965; L.r = str; D.dirty.push(k); D.hot = D.t; D.m.visible = true;
  }
  /* איזה סימן: לפי הקרקע, ולפי מה שיש על הצמיג כשהקרקע קשה */
  const _tc = [0, 0, 0], sc = (c, k) => { _tc[0] = c[0] * k; _tc[1] = c[1] * k; _tc[2] = c[2] * k; return _tc; }, BLK = [.012, .012, .013], WTR = [.02, .02, .021], GRS = [.03, .042, .012];
  const PRESS = { hard: .16, dirt: .34, dry: .36, soil: .42, field: .26, scrub: .24, forest: .2, path: .08, roots: 0, rock: .05 };
  function which(M, G, T, s, e, q, slip, brk, load) {
    const b = M.base, w = clamp(A.wet(), 0, 1), k = .75 + .35 * Math.min(1.6, load) + brk * .35; if (b === 'water' || b === 'splash' && slip < .3) return -1;
    if (G.m > .35) { _tc[3] = Math.min(.9, .62 * k + slip * .3); sc(G.cm, .8); return KI.mud; }
    if (b === 'sand' || b === 'tsand') { _tc[3] = Math.min(.9, .55 * k + slip * .35); sc(A.MTL.sand.col, .7 - .3 * w); return KI.sand; }
    if (b === 'gravel') { _tc[3] = Math.min(.8, .3 * k + slip * .5); sc(M.col, .5 - .2 * w); return KI.gravel; }
    if (PRESS[b] !== undefined) { _tc[3] = Math.min(.82, PRESS[b] * k + slip * .6); sc(M.col || G.cd, .46 + .1 * slip - .16 * w); return KI.press; }
    if (b === 'grass' || b === 'meadow' || b === 'pitch' || b === 'turf') { _tc[3] = Math.min(.55, (b === 'turf' ? .05 : .34) * k + slip * .4); sc(GRS, 1); return KI.grass; }
    /* משטח קשה: סתם אספלט יבש וצמיג נקי = אין סימן */
    const md = T[2] * .95 * (1 - s.tp[e] * .35), ds = Math.max(T[0] * .42, T[1] * .75) * (1 - s.tp[e] * .55), wt = T[3] * (1 - Math.min(1, w * 2.2)) * (1 - G.pd), sk = w < .5 ? clamp((slip - .1) * 4.2, 0, .8) * (.72 + .28 * Math.min(1, load)) : 0;
    if (sk > .06 && sk > md * .6) { _tc[3] = sk; sc(BLK, 1); return KI.skid; } if (md > .16 && md > wt * .5) { _tc[3] = md * (1 - w * .5); sc(s.cm[e], 1.25 - .4 * T[3]); return KI.print; } if (wt > .1) { _tc[3] = Math.min(.6, wt * .75); sc(WTR, 1); return KI.wet; } if (ds > .2 && w < .3) { _tc[3] = ds * .8; sc(T[1] > T[0] ? A.MTL.sand.col : s.cd[e], .85); return KI.print; } return -1;
  }
  /* three מנקה את הטווחים אחרי ההעלאה. אם עברו כמה צעדים בלי ציור הם מצטברים (לא נמחקים!), ואם הצטברו יותר מדי מעלים הכול */
  const rng = (b, from, n) => { if (b.updateRanges.length > 48) { b.clearUpdateRanges(); from = 0; n = b.array.length; } b.addUpdateRange(from, n); b.needsUpdate = true; };
  function flush(D, dt) {
    D.t += dt; D.u.uTt.value = D.t; const w = clamp(A.wet(), 0, 1), L = CFG.track.life, r = 1 + (CFG.track.rain - 1) * w; for (let i = 0; i < 8; i++)D.u.uTl.value[i] = L[KIND[i]] / (i === 5 || i === 7 ? 1 : r) * (i === 5 ? 1 + w * 2 : 1);
    if (D.m.visible && D.t - D.hot > 170) D.m.visible = false; if (!D.dirty.length) return; const T = [[D.at.position, 12], [D.at.normal, 12], [D.at.aTu, 16], [D.at.aTc, 16]]; let a = D.dirty[0], b = a; const R = []; for (let i = 1; i < D.dirty.length; i++) { const k = D.dirty[i]; if (k === b + 1) b = k; else { R.push([a, b]); a = b = k; } } R.push([a, b]); for (const [q, n] of T) for (const [x, y] of R) rng(q, x * n, (y - x + 1) * n); D.dirty.length = 0;
  }

  /* ---------- התזות: טיפות מים ובוץ. התנועה מחושבת בכרטיס המסך, המעבד רק מוליד אותן ---------- */
  function sprays(W) {
    const N = CFG.spray.n, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]), 3)); g.setIndex([0, 1, 2, 1, 3, 2]); g.instanceCount = N;
    const mk = () => { const b = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); b.setUsage(THREE.DynamicDrawUsage); return b; }, P = mk(), V = mk(), S = mk(), C = mk(); P.array.fill(-99); g.setAttribute('aP', P); g.setAttribute('aV', V); g.setAttribute('aS', S); g.setAttribute('aC', C);
    const u = { uT: { value: 0 }, uL: { value: 1 }, uSk: A.sky }; const m = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec4 aP;attribute vec4 aV;attribute vec4 aS;attribute vec4 aC;uniform float uT;varying vec2 vQ;varying vec4 vC;varying vec2 vK;
  void main(){float t=uT-aP.w;vec3 p=aP.xyz,v=aV.xyz;float dr=aS.y>1.5?3.2:.55;float e=exp(-dr*t);p+=v*(1.-e)/dr;p.y-=(aS.y>1.5?1.6:4.9)*t*t;v=v*e;v.y-=(aS.y>1.5?3.2:9.8)*t;float al=step(0.,t)*step(t,aV.w);if(aS.y<1.5&&p.y<aS.w)al=0.;
   vec4 mv=viewMatrix*vec4(p,1.);vec3 vv=(viewMatrix*vec4(v,0.)).xyz;float sp=length(vv.xy);vec2 d=sp>.05?vv.xy/sp:vec2(0.,1.);float sz=aS.x*(aS.y>1.5?1.+t*5.:1.);sz=max(sz,-mv.z*.00105);float ln=aS.y>1.5?sz:sz+min(min(.045,-mv.z*.05),sp*(aS.y<.5?.0062:.0035));
   mv.xy+=(d*position.y*ln+vec2(-d.y,d.x)*position.x*sz)*al;vQ=position.xy;float f=clamp(t/aV.w,0.,1.);vC=vec4(aC.rgb,aC.a*al*(1.-f*f)*smoothstep(.35,.95,-mv.z));vK=vec2(aS.y,aS.z);gl_Position=al>0.?projectionMatrix*mv:vec4(2.,2.,2.,1.);}`,
      fragmentShader: `uniform float uL;uniform vec3 uSk;varying vec2 vQ;varying vec4 vC;varying vec2 vK;
  void main(){float r=dot(vQ,vQ);if(r>1.)discard;if(vK.x<.5){/* מים: קצה מחזיר שמיים, נקודת אור למעלה */float hi=1.-smoothstep(0.,.5,length((vQ-vec2(-.2,.15))*vec2(1.,.55))),b=1.-smoothstep(.3,1.,r);gl_FragColor=vec4(uSk*uL*mix(.62,1.05,vQ.x*-.5+.5)+hi*uL*.75,vC.a*b*(.6+.4*hi));}
   else if(vK.x<1.5){float a=atan(vQ.y,vQ.x),q=sqrt(r)+.14*sin(a*3.+vK.y*9.)+.08*sin(a*5.+vK.y*31.);if(q>.86)discard;gl_FragColor=vec4(vC.rgb*uL*(.75+.45*vQ.y),vC.a);}
   else{float s=(1.-r)*(1.-r);gl_FragColor=vec4(mix(vC.rgb,uSk,.5)*uL,vC.a*s);}}`});
    const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.userData.dyn = 2; g.userData.keep = 1; q.renderOrder = 6; q.visible = false; W.scene.add(q); let k = 0, end = -1, lo = 1e9, hi = -1, tm = 0;
    return {
      m: q, get t() { return tm; }, add(x, y, z, vx, vy, vz, size, kind, col, al, life, y0) { const i = k++ % N, j = i * 4; P.array[j] = x; P.array[j + 1] = y; P.array[j + 2] = z; P.array[j + 3] = tm; V.array[j] = vx; V.array[j + 1] = vy; V.array[j + 2] = vz; V.array[j + 3] = life; S.array[j] = size; S.array[j + 1] = kind; S.array[j + 2] = Math.random(); S.array[j + 3] = y0; C.array[j] = col[0]; C.array[j + 1] = col[1]; C.array[j + 2] = col[2]; C.array[j + 3] = al; lo = Math.min(lo, i); hi = Math.max(hi, i); end = Math.max(end, tm + life); },
      frame(dt, L) { tm += dt; u.uT.value = tm; u.uL.value = L; q.visible = tm < end; if (hi >= 0) { for (const b of [P, V, S, C]) rng(b, lo * 4, (hi - lo + 1) * 4); lo = 1e9; hi = -1; } }
    };
  }
  const WT = [.5, .55, .6], rd = Math.random;
  /* גלגל אחד. rx,rz = ימינה, f = קדימה, ws = מהירות היקף הצמיג (0 כשנעול) */
  function throwUp(S, x, y, z, f, v, ws, G, T, cm, slip, K, st, e, dt) {
    const va = abs(v), rx = -f.z, rz = f.x, dir = v < 0 ? -1 : 1, pool = G.on ? G.pd : 0, wet = G.on ? Math.max(G.w * .28, pool) : 0, mud = G.on ? G.m : 0; let n;
    /* 1. מה שנדבק לצמיג ונזרק ממנו במשיק: בנקודה שעלתה בזווית a מהקרקע המהירות היא v(1-cos a) קדימה ו-v·sin a למעלה */
    const wt = Math.max(wet, T[3] * .22), tan = (kind, size, col, al) => { const a = .35 + rd() * rd() * 2.1, c = Math.cos(a), s = Math.sin(a), r = WR - .005, h = (rd() - .5) * .05, fw = va * dir - ws * c * dir * .92, up = ws * s * .8, sd = (rd() - .5) * (.5 + ws * .07); S.add(x - f.x * s * r * dir + rx * h, y + r - c * r, z - f.z * s * r * dir + rz * h, f.x * fw + rx * sd, up, f.z * fw + rz * sd, size, kind, col, al, .35 + rd() * .5, y); };
    st[0] = Math.min(14, (st[0] || 0) + dt * wt * 260 * ss(1.6, 8, ws) * K); for (n = Math.floor(st[0]); n > 0; n--) { st[0]--; tan(0, .0018 + rd() * rd() * .0036, WT, .9); }
    const mt = Math.max(mud * .8 * (.4 + .6 * G.w), T[2] * T[3] * .35 * ss(4, 9, ws)); st[1] = Math.min(7, (st[1] || 0) + dt * mt * 60 * ss(1.4, 8, ws) * (1 + slip) * K); for (n = Math.floor(st[1]); n > 0; n--) { st[1]--; tan(1, .003 + rd() * rd() * .0095, sc(cm, 1.1 + rd() * .7), 1); }
    /* 2. מה שהגלגל דוחף הצידה מהשלולית או מהבוץ: שתי כנפיים נמוכות, לפי המהירות */
    const plow = Math.max(pool, mud * .4) * ss(1, 7, va) * (e ? .8 : 1); st[2] = Math.min(12, (st[2] || 0) + dt * plow * (150 + 200 * slip) * K); for (n = Math.floor(st[2]); n > 0; n--) { st[2]--; const sd = rd() < .5 ? -1 : 1, q = .35 + rd() * .65, l = sd * (.35 + va * .24) * q, up = (.45 + va * .2) * (.35 + rd() * .8), fo = v * (.25 + .4 * rd()), m = rd() < (pool > .1 ? mud * .5 : 1); S.add(x + rx * sd * .03, y + .015, z + rz * sd * .03, f.x * fo + rx * l, up, f.z * fo + rz * l, m ? .003 + rd() * rd() * .011 : .003 + rd() * rd() * .009, m ? 1 : 0, m ? sc(cm, .75 + rd() * .5) : WT, m ? 1 : .8, .3 + rd() * .5, y); }
    /* 3. רסס דק: רק במהירות ובמים */
    st[3] = Math.min(4, (st[3] || 0) + dt * wt * 120 * ss(3, 10, ws) * K); for (n = Math.floor(st[3]); n > 0; n--) { st[3]--; S.add(x - f.x * .22 * dir, y + .05 + rd() * .26, z - f.z * .22 * dir, f.x * v * .55 + (rd() - .5) * .7, .5 + rd() * 1.1, f.z * v * .55 + (rd() - .5) * .7, .03 + rd() * .05, 2, WT, .13, .5 + rd() * .3, y); }
  }
  const burst = (S, x, y, z, f, v, k, mud, cm) => { const n = Math.round(10 + 26 * k); for (let i = 0; i < n; i++) { const a = rd() * TAU, r = (.5 + 2.2 * k) * (.4 + rd() * .7), m = rd() < mud; S.add(x + Math.cos(a) * .06, y + .02, z + Math.sin(a) * .06, f.x * v * .35 + Math.cos(a) * r, 1 + rd() * 2.2 * k, f.z * v * .35 + Math.sin(a) * r, .003 + rd() * rd() * .011, m ? 1 : 0, m ? sc(cm, .75 + rd() * .5) : WT, .85, .35 + rd() * .5, y); } };

  /* ---------- השחקן ---------- */
  const Q = { v: 0, psi: 0, pitch: 0, spin: null, on: [0, 0], M: [null, null], pd: [0, 0], slip: [0, 0], load: [1, 1], ws: [0, 0] }; let svT = 0, own = null;
  const world = W => W.dz || (W.dz = { T: tracks(W), S: sprays(W) });
  function tick(o, dt, f, P) {
    const W = o.W; if (!W || !o.cF.m || !dt) return; const D = world(W), s = own = o.bm && o.bm.dz || of(o.B.id), on = o.ground && !o.dead, g = 9.8;
    Q.v = o.ground ? o.v : o.vh; Q.psi = o.psi; Q.pitch = o.pSus || 0; Q.spin = o.spin; Q.ws[0] = o.wF; Q.ws[1] = o.wR; Q.on[0] = on && o.wa <= .02; Q.on[1] = on && o.wa >= -.02; Q.M[0] = o.cF.m; Q.M[1] = o.cR.m; Q.slip[0] = o.slip; Q.slip[1] = Math.max(o.skid, o.slip, o.wsp); Q.load[0] = clamp(o.sus.F.N / (g / 2), .2, 2); Q.load[1] = clamp(o.sus.R.N / (g / 2), .2, 2);
    const xy = [[o.x + f.x * .6, o.z + f.z * .6], [o.x - f.x * .6, o.z - f.z * .6]]; for (let e = 0; e < 2; e++) { const p = Q.on[e] ? puddle(xy[e][0], xy[e][1], Q.M[e]) : 0; Q.pd[e] = p; }
    if (!o.dead) step(s, dt, Q); else for (let e = 0; e < 2; e++) s.sp[e] = null;
    /* התרסקות על אדמה או בבוץ: כל האופניים מתלכלכים, לא רק מהגלגלים */if (o.dead && !s.cr) { s.cr = 1; const G = give(o.cR.m, 0, GG[1]); s.air = Math.min(1, s.air + .3 * G.d); for (const B of s.B) { B[1] = Math.min(1, B[1] + .35 * G.m); B[3] = Math.max(B[3], G.m); } push(s, 0, 0); } else if (!o.dead) s.cr = 0;
    const L = A.light(W), K = P * CFG.spray.k, av = abs(Q.v); s.ss = s.ss || [[], []]; s.rp = s.rp || [0, 0];
    for (let e = 0; e < 2; e++) {
      const G = GG[e], [x, z] = xy[e], y = Q.on[e] ? A.H(x, z) + A.lift(x, z) : o.y; if (!o.dead && (Q.on[e] || s.A[e][3] > .1)) throwUp(D.S, x, Q.on[e] ? y : o.y - .02, z, f, Q.v, abs(Q.ws[e]) * WR, G, s.A[e], s.cm[e], Q.slip[e], K, s.ss[e], e, dt);
      /* כניסה לשלולית: מכה אחת + צליל */const p = Q.on[e] ? G.pd : 0; /* אדוות: הגלגל משאיר אחריו סדרה של טבעות */if (p > .3 && av > .25 && A.rip && (s.rp[e] = (s.rp[e] || 0) + av * dt) > .42) { s.rp[e] = 0; A.rip(x, z, .22 + .6 * ss(.3, 7, av)); } if (p > .45 && s.pd[e] < .2 && av > 1.2) { burst(D.S, x, y, z, f, Q.v, ss(1, 9, av) * .7 * K, G.m * .4, s.cm[e]); if (A.rip) A.rip(x, z, .35 + .9 * ss(.5, 9, av)); A.splash(ss(1, 9, av) * (e ? .55 : 1)); } s.pd[e] += (p - s.pd[e]) * Math.min(1, dt * (p > s.pd[e] ? 30 : 6));
      if (CFG.track.on) { const k = Q.on[e] && av > .15 ? which(Q.M[e], G, s.A[e], s, e, Q, Q.slip[e], (o.bk || 0) * (e ? .8 : 1), Q.load[e]) : -1, sb = av > .5 ? Math.min(1, abs(o.u) / av) : 0; mark(D.T, s.last, e, x, z, k, Math.max(Q.slip[e] > .25 ? Q.slip[e] : 0, sb), k < 0 ? 0 : _tc[3] * (e || Q.slip[0] > .25 ? 1 : .6), _tc, .042 + sb * .035, clamp(av * .028, .08, .2)); }
      /* אחיזה: צמיג עם בוץ או מים על משטח קשה מחליק קצת יותר, עד שהוא מתנקה. באדמה זה כבר חלק מהחומר עצמו */
      const c = e ? o.cR : o.cF, T = s.A[e], H = G.h > .3 ? G.h : 0; c.tg = 1 - H * Math.min(.08, .07 * T[2] * (1 - .5 * s.tp[e]) + .035 * T[1] + .025 * T[3] * (1 - clamp(A.wet(), 0, 1))) - .06 * p * (Q.M[e].base === 'water' ? 0 : 1); c.pw = p * (Q.M[e].base === 'water' ? 0 : 1);
    }
    /* נחיתה: כל גלגל מתיז מנקודת המגע שלו, ורק כשהוא באמת נוגע (אחרי הופ האחורי נוחת קודם). במים – כתר גבוה יותר, בבוץ – גושים */
    if (o.landFx > .3 && on) s.lf[0] = s.lf[1] = Math.min(1.5, o.landFx); if (!on) s.lf[0] = s.lf[1] = 0;
    for (let e = 0; e < 2; e++) if (s.lf[e] && Q.on[e]) {
      const G = GG[e], w = Math.max(G.pd, G.m), k = s.lf[e], [x, z] = xy[e]; s.lf[e] = 0; if (w <= .25) continue;
      burst(D.S, x, A.H(x, z) + A.lift(x, z), z, f, Q.v, Math.min(1.5, .35 + k * (G.pd > G.m ? 1.25 : .8)) * w * K, G.m > G.pd ? 1 : .12, s.cm[e]); if (G.pd > .3 && A.rip) { A.rip(x, z, Math.min(1.4, .6 + k)); A.rip(x + .25, z + .2, .5); }
      s.B[0][1] += (1 - s.B[0][1]) * .06 * G.m; s.B[1][1] += (1 - s.B[1][1]) * .07 * G.m; if (G.pd > .3) A.splash(e ? 1 : .7);
    }
    flush(D.T, dt); D.S.frame(dt, L); svT += dt; if (svT > 12) { svT = 0; save(); }
  }
  /* צליל: גלגלים רטובים מוסיפים שריקת מים, ובוץ על הצמיג עמום. מחזיר את מערך הצליל של החומר, או עותק שלו עם התוספת */
  const _sn = [0, 0, 0, 0, 0]; const snd = (o, a) => { const s = own; if (!s || !a) return a; const w = Math.max(s.pd[0], s.pd[1], s.A[1][3] * .45), m = s.A[1][2]; if (w < .08 && m < .15) return a; const h = GG[1].h > .3 ? 1 : 0; _sn[0] = a[0] * (1 - .2 * m * h) + .1 * m * h; _sn[1] = a[1] + w * 1.1 + m * h * .5; _sn[2] = a[2] + (Math.max(2300, a[2]) - a[2]) * Math.min(1, w * 1.3); _sn[3] = a[3] * (1 - .5 * Math.max(w, m)); _sn[4] = a[4]; return _sn; };

  /* ---------- שחקנים אחרים: כל מחשב מחשב לבד מה יש על האופניים שלהם, לפי הקרקע שהם באמת רוכבים עליה.
     code() = סיכום של 24 ביט שנשלח עם המיקום, כדי שמי שהתחבר באמצע יראה אופניים מלוכלכים ולא נקיים ---------- */
  const code = s => { s = s || own; if (!s) return 0; const q = v => Math.round(clamp(v, 0, 1) * 15), b = (s.B[0][0] + s.B[1][0]) / 2; return q(Math.max(b, s.air)) | q((s.B[0][1] + s.B[1][1]) / 2) << 4 | q(Math.max(s.rain, (s.B[0][2] + s.B[1][2]) / 2)) << 8 | q(s.A[0][2]) << 12 | q(s.A[1][2]) << 16 | q(Math.max(s.A[1][0], s.A[1][1])) << 20; };
  const uncode = (s, n) => { if (!Number.isInteger(n) || n < 0 || n >= 1 << 24 || s.net === n) return; s.net = n; const v = i => (n >> i * 4 & 15) / 15, to = (a, i, x) => { if (abs(a[i] - x) > .2) a[i] += (x - a[i]) * (s.seen ? .35 : 1); }; for (let e = 0; e < 2; e++) { to(s.B[e], 0, v(0)); to(s.B[e], 1, v(1)); to(s.B[e], 2, v(2)); for (let i = 0; i < SN; i++) { to(s.T, (e * SN + i) * 4 + 2, v(3 + e)); to(s.T, (e * SN + i) * 4, v(5)); } } to(s, 'air', v(0) * .5); s.seen = 1; avg(s); };
  const g2 = { v: 0, psi: 0, pitch: 0, spin: null, on: [0, 0], M: [null, null], pd: [0, 0], slip: [0, 0], load: [1, 1], ws: [0, 0] };
  /* r = {x,y,z,v,psi,pitch,spin} */
  function other(s, W, r, dt, near, P) {
    if (!dt || !s) return; const f = A.fw(r.psi), D = W.dz; s.q = (s.q || 0) - dt; const p = [[r.x + f.x * .6, r.z + f.z * .6], [r.x - f.x * .6, r.z - f.z * .6]];
    if (s.q <= 0 || !s.M) { s.q = near < 40 ? .1 : .25; s.M = [A.mat(A.surf(p[0][0], p[0][1])), A.mat(A.surf(p[1][0], p[1][1]))]; s.on = r.y - A.H(r.x, r.z) < .75; for (let e = 0; e < 2; e++) s.pd[e] = s.on ? puddle(p[e][0], p[e][1], s.M[e]) : 0; }
    g2.v = r.v; g2.psi = r.psi; g2.pitch = r.pitch || 0; g2.spin = r.spin; g2.M = s.M; g2.on[0] = g2.on[1] = s.on; g2.pd = s.pd; g2.ws[0] = g2.ws[1] = r.v / WR; step(s, dt, g2);
    if (!D || near > 45 || !s.on) { s.last[0] = s.last[1] = null; return; } s.ss = s.ss || [[], []];
    for (let e = 0; e < 2; e++) { const [x, z] = p[e], k = r.v > .3 && CFG.track.on ? which(s.M[e], GG[e], s.A[e], s, e, g2, 0, 0, 1) : -1; mark(D.T, s.last, e, x, z, k, 0, k < 0 ? 0 : _tc[3], _tc, .042, r.st || .2); if (near < 32 && GG[e].pd > .3 && r.v > .25 && A.rip) { s.rp = s.rp || [0, 0]; if ((s.rp[e] += r.v * dt) > .5) { s.rp[e] = 0; A.rip(x, z, .2 + .5 * ss(.3, 7, r.v)); } } if (near < 25) throwUp(D.S, x, A.H(x, z) + .03, z, f, r.v, r.v, GG[e], s.A[e], s.cm[e], 0, P * .5, s.ss[e], e, dt); }
  }

  /* ---------- טיפול ותחזוקה (בסיס) ----------
     clean(id, 'wash'|'drivetrain'|'wipe'|'all', k) – k = כמה יסודי. report(id) – מצב כל אזור, 0 נקי עד 1 */
  function clean(id, how = 'all', k = 1) {
    const s = typeof id === 'object' ? id : of(id), q = 1 - clamp(k, 0, 1); if (how === 'wash' || how === 'all') { for (let i = 0; i < SN * 8; i++)s.T[i] = i % 4 === 3 ? .7 * k : s.T[i] * q; for (const B of s.B) { B[0] *= q; B[1] *= q; B[2] = .8 * k; B[3] *= q; } s.air *= q; s.g[0] *= q; s.g[1] *= q; s.rain = Math.max(s.rain, .7 * k); }
    if (how === 'wipe') { for (const B of s.B) { B[0] *= q; B[1] *= .4 + .6 * q; } s.air *= q; } if (how === 'drivetrain' || how === 'all') s.grime = .06 + (s.grime - .06) * q; if (how === 'all') { for (let i = 3; i < SN * 8; i += 4)s.T[i] = 0; s.B[0][2] = s.B[1][2] = s.rain = 0; } avg(s); push(s, 0, 0); save(); return report(s);
  }
  const report = id => { const s = typeof id === 'object' ? id : of(id), r = v => Math.round(v * 100) / 100, t = e => ({ dust: r(s.A[e][0]), sand: r(s.A[e][1]), mud: r(s.A[e][2]), wet: r(s.A[e][3]), grass: r(s.g[e]) }), z = e => ({ dust: r(s.B[e][0]), mud: r(s.B[e][1]), wet: r(s.B[e][2]) }); return { front: t(0), rear: t(1), fork: z(0), rearEnd: z(1), frame: r(Math.max(s.air, (s.B[0][1] + s.B[1][1]) / 2)), drivetrain: r(s.grime) }; };
  /* שטיפה הדרגתית (החנות של יואל): x = איפה הסילון פוגע לאורך האופניים, במטרים, קדימה חיובי. רק מה שנפגע מתנקה ונרטב. מחזיר כמה לכלוך יורד משם עכשיו */
  function rinse(s, x, dt) {
    let out = 0; for (let e = 0; e < 2; e++) {
      const k = Math.exp(-Math.pow((x - (e ? -.55 : .55)) / .42, 2)), a = 1 - Math.exp(-dt * k * 5), B = s.B[e]; out = Math.max(out, k * Math.max(s.A[e][2], B[1], s.A[e][1] * .6, B[0] * .5));
      for (let i = e * SN * 4, n = i + SN * 4; i < n; i += 4) { for (let j = 0; j < 3; j++) s.T[i + j] *= 1 - a; s.T[i + 3] += (.8 - s.T[i + 3]) * Math.min(1, a * 2); }
      B[0] *= 1 - a; B[1] *= 1 - a; B[2] += (.85 - B[2]) * Math.min(1, a * 2); B[3] += (.9 - B[3]) * a; s.g[e] *= 1 - a; if (e) s.grime = .06 + (s.grime - .06) * (1 - a);
    }
    s.air *= Math.exp(-dt * 1.4); s.rain += (.7 - s.rain) * Math.min(1, dt * 1.2); avg(s); push(s, 0, 0); return out;
  }
  if (typeof addEventListener === 'function') addEventListener('pagehide', save);

  return { A, attach, attr, world, wrap, drop, make, of, tick, other, snd, code, uncode, clean, rinse, spray: scene => sprays({ scene }), report, puddle, give, step, save, CFG, TAKE, RATE, dbg: { OWN, GG, push, avg, get own() { return own; } } };
};
