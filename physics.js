/* physics.js – פיזיקת הרכיבה של העולם הפתוח והסטורי.
   מנוע אחד, בצעד קבוע (H=1/240 שנ'). index.html (owSub/owLand) מטפל בשטח: קירות, מדרגות, המראה ונחיתה; כאן נמצא כל השאר:
   MTL = טבלת חומרי הקרקע היחידה, wheels = מה יש מתחת לכל גלגל, drive = צמיגים/הטיה/היגוי/בלימה/דיווש, susp = בולמים, rider = גוף הרוכב.
   יחידות: מטר, שנייה, וכוחות ליחידת מסה (מ'/שנ'²). מערכת הגוף: v קדימה, u ימינה, r = קצב סיבוב ימינה. */

/* mu = אחיזה, sl = כמה ממנה נשאר בהחלקה, rr = התנגדות גלגול (חלק מהמשקל), vd = שקיעה/גרר (1/שנ'), k = קשיחות הצמיג על המשטח (נמוך = בורח לאט ורך),
   loose = כמה קל לנעול גלגל, soft = בולע מכות, amp/wl = גובה (מ') וצפיפות הגבשושיות, wet = מכפיל אחיזה ברטוב, mud = כמה זה הופך לבוץ בגשם,
   dust = [כמות, צבע], snd = [רעש גלגול, חצץ, תדר חצץ, חריקה בהחלקה, תדר נחיתה] */
/* כיול האחיזה הכללי (בקשת המשתמש, 23.12.2026: יותר גריפ, ושאפשר יהיה לטפס בגשם). all = כל המשטחים, wet = איזה חלק מאיבוד האחיזה ברטוב נשאר,
   mud = כמה אחיזה בוץ מוריד, drag = איזה חלק מההתנגדות של הבוץ נשאר, drive = אחיזה נוספת לדיווש (הרוכב יושב על הגלגל האחורי והשיניים נכנסות לקרקע), slip = מה שנשאר כשהאחורי מסתחרר */
export const GRIP = { all: 1.12, wet: .4, mud: .08, drag: .4, drive: 1.35, slip: .93 };
export const MTL = {
  asphalt: { mu: .95, sl: .86, rr: .006, vd: .035, k: 9, loose: .1, soft: 0, amp: .0012, wl: 1.6, wet: .72, mud: 0, dust: null, snd: [.5, .45, 900, 1, 700] },
  cycle: { mu: .95, sl: .86, rr: .006, vd: .035, k: 9, loose: .1, soft: 0, amp: .001, wl: 1.6, wet: .72, mud: 0, dust: null, snd: [.5, .4, 900, 1, 700] },
  path: { mu: .78, sl: .82, rr: .01, vd: .05, k: 8, loose: .35, soft: .05, amp: .004, wl: 1.4, wet: .75, mud: .1, dust: [.4, '#b9a88c'], snd: [.6, .8, 800, .5, 650] },
  pave: { mu: .86, sl: .84, rr: .008, vd: .045, k: 9, loose: .15, soft: 0, amp: .0026, wl: 2.6, wet: .66, mud: 0, dust: null, snd: [.75, .55, 700, .8, 760] },
  tpave: { mu: .86, sl: .84, rr: .008, vd: .045, k: 9, loose: .15, soft: 0, amp: .0022, wl: 2.6, wet: .66, mud: 0, dust: null, snd: [.75, .5, 700, .8, 760] },
  stairs: { mu: .8, sl: .84, rr: .01, vd: .05, k: 9, loose: .2, soft: 0, amp: .002, wl: 2, wet: .66, mud: 0, dust: null, snd: [.8, .4, 700, .7, 800] },
  tstep: { mu: .8, sl: .84, rr: .01, vd: .05, k: 9, loose: .2, soft: 0, amp: .002, wl: 2, wet: .66, mud: 0, dust: null, snd: [.8, .4, 700, .7, 800] },
  rubber: { mu: .92, sl: .9, rr: .016, vd: .06, k: 8, loose: .08, soft: .35, amp: .001, wl: 1, wet: .82, mud: 0, dust: null, snd: [.4, .15, 600, .6, 380] },
  rubberR: { mu: .92, sl: .9, rr: .016, vd: .06, k: 8, loose: .08, soft: .35, amp: .001, wl: 1, wet: .82, mud: 0, dust: null, snd: [.4, .15, 600, .6, 380] },
  turf: { mu: .72, sl: .8, rr: .02, vd: .1, k: 7, loose: .35, soft: .25, amp: .002, wl: 1, wet: .75, mud: 0, dust: null, snd: [.35, .3, 1500, .15, 340] },
  pitch: { mu: .62, sl: .78, rr: .026, vd: .13, k: 6.5, loose: .5, soft: .3, amp: .004, wl: 1, wet: .68, mud: .25, dust: [.25, '#7d7a4e'], snd: [.4, .35, 1500, .1, 330] },
  grass: { mu: .56, sl: .76, rr: .036, vd: .2, k: 6, loose: .6, soft: .35, amp: .01, wl: 1, wet: .66, mud: .3, dust: [.35, '#7d7a4e'], snd: [.45, .4, 1500, .1, 320] },
  meadow: { mu: .54, sl: .76, rr: .038, vd: .2, k: 6, loose: .6, soft: .35, amp: .012, wl: 1, wet: .66, mud: .35, dust: [.4, '#8f8560'], snd: [.5, .5, 1400, .1, 330] },
  field: { mu: .54, sl: .78, rr: .034, vd: .17, k: 6, loose: .65, soft: .25, amp: .014, wl: 1.1, wet: .62, mud: .7, dust: [.9, '#b8a27c'], snd: [.6, .75, 1100, .12, 420] },
  scrub: { mu: .52, sl: .78, rr: .042, vd: .24, k: 6, loose: .65, soft: .25, amp: .02, wl: 1.1, wet: .64, mud: .6, dust: [.7, '#a8946e'], snd: [.65, .85, 1200, .12, 420] },
  dirt: { mu: .72, sl: .8, rr: .015, vd: .1, k: 6.8, loose: .55, soft: .12, amp: .008, wl: 1.2, wet: .62, mud: .75, dust: [1, '#bda584'], snd: [.7, .8, 850, .18, 480] },
  dry: { mu: .64, sl: .78, rr: .022, vd: .12, k: 6.4, loose: .65, soft: .12, amp: .011, wl: 1.3, wet: .62, mud: .7, dust: [1.2, '#c2ad8a'], snd: [.7, .95, 950, .16, 500] },
  gravel: { mu: .55, sl: .82, rr: .026, vd: .12, k: 5, loose: .9, soft: .2, amp: .007, wl: 3.2, wet: .88, mud: .15, dust: [.9, '#c4b89f'], snd: [.9, 1.5, 1300, .3, 900] },
  sand: { mu: .45, sl: .86, rr: .05, vd: .26, k: 4, loose: .6, soft: .6, amp: .005, wl: .8, wet: 1.15, mud: 0, dust: [1.1, '#d3bd92'], snd: [.35, .7, 1900, .08, 240] },
  tsand: { mu: .45, sl: .86, rr: .05, vd: .26, k: 4, loose: .6, soft: .6, amp: .005, wl: .8, wet: 1.15, mud: 0, dust: [1.1, '#d3bd92'], snd: [.35, .7, 1900, .08, 240] },
  mud: { mu: .34, sl: .74, rr: .07, vd: .36, k: 4, loose: .85, soft: .55, amp: .008, wl: 1, wet: .9, mud: 0, dust: [.5, '#5d4a34'], snd: [.5, .5, 420, .05, 210] },
  rock: { mu: .72, sl: .82, rr: .02, vd: .08, k: 8, loose: .3, soft: 0, amp: .02, wl: 1.7, wet: .55, mud: 0, dust: [.3, '#b5ab9a'], snd: [.9, .8, 800, .6, 900] },
  roots: { mu: .5, sl: .7, rr: .022, vd: .1, k: 7, loose: .5, soft: .1, amp: .006, wl: 1.2, wet: .45, mud: .2, dust: [.4, '#a08a68'], snd: [.8, .5, 600, .3, 460] },
  pump: { mu: .86, sl: .88, rr: .004, vd: .02, k: 9, loose: .1, soft: 0, amp: .0008, wl: 1.4, wet: .72, mud: 0, dust: null, snd: [.45, .3, 900, 1, 680] },
  pump2: { mu: .86, sl: .88, rr: .004, vd: .02, k: 9, loose: .1, soft: 0, amp: .0008, wl: 1.4, wet: .72, mud: 0, dust: null, snd: [.45, .3, 900, 1, 680] },
  hard: { mu: .78, sl: .82, rr: .011, vd: .075, k: 7.6, loose: .42, soft: .06, amp: .005, wl: 1.5, wet: .6, mud: .5, dust: [.6, '#c2a27c'], snd: [.62, .5, 780, .22, 520] },
  soil: { mu: .6, sl: .78, rr: .026, vd: .14, k: 6.2, loose: .62, soft: .22, amp: .012, wl: 1.2, wet: .6, mud: .85, dust: [.95, '#b08a62'], snd: [.6, .6, 720, .12, 400] },
  forest: { mu: .56, sl: .74, rr: .032, vd: .17, k: 5.6, loose: .7, soft: .42, amp: .01, wl: 1, wet: .7, mud: .35, dust: [.3, '#7d6549'], snd: [.42, .95, 2100, .05, 300] },
  water: { mu: .34, sl: .8, rr: .05, vd: 2.3, k: 5, loose: .5, soft: .5, amp: .003, wl: 1, wet: 1, mud: 0, dust: null, snd: [.3, .5, 2600, .05, 520] },
  splash: { mu: .6, sl: .82, rr: .01, vd: .08, k: 8, loose: .2, soft: 0, amp: .001, wl: 1.4, wet: .95, mud: 0, dust: null, snd: [.5, .6, 2400, .4, 760] },
};
/* המראה והחלקיקים של אותם חומרים (terrain.js בונה מזה את השיידר ואת מה שנזרק מהגלגלים). חומר קרקע טבעי = שורה אחת כאן ושורה אחת למעלה.
   col/col2 = צבע בסיס בשמש ושונות (ליניארי, עד ~0.45 – כלל הרוויה), rough = חספוס, nrm = עומק התבליט, uv = מטרים לחזרה של הטקסטורה,
   clod = [כמות, צבע, גודל במטרים, סוג] – גושים שנזרקים: dirt / stone / mud / leaf / grass */
const LOOK = {
  hard: { col: [.33, .236, .134], col2: [.31, .182, .09], rough: .95, nrm: .9, uv: 1.9, clod: [.35, '#8a6240', .022, 'dirt'] },
  soil: { col: [.24, .17, .098], col2: [.232, .132, .066], rough: .97, nrm: 1.1, uv: 2.3, clod: [.8, '#7a5233', .034, 'dirt'] },
  dirt: { col: [.29, .21, .124], col2: [.275, .163, .083], rough: .97, nrm: 1.1, uv: 2.3, clod: [.7, '#805a3a', .03, 'dirt'] },
  dry: { col: [.3, .22, .145], col2: [.28, .17, .1], rough: .97, nrm: 1.1, uv: 2.3, clod: [.7, '#8d6a48', .03, 'dirt'] },
  gravel: { col: [.3, .245, .185], col2: [.27, .19, .135], rough: .95, nrm: 1.2, uv: 1.15, clod: [1.1, '#a59a86', .026, 'stone'] },
  sand: { col: [.4, .3, .185], col2: [.38, .26, .15], rough: .97, nrm: .5, uv: 1.2, clod: [.9, '#c9a873', .012, 'dirt'] },
  tsand: { clod: [.9, '#c9a873', .012, 'dirt'] },
  mud: { col: [.105, .07, .043], col2: [.09, .058, .036], rough: .5, nrm: .8, uv: 2.3, clod: [1.5, '#3f2c1c', .032, 'mud'] },
  field: { col: [.34, .255, .128], col2: [.25, .19, .1], rough: .96, nrm: 1, uv: 1.5, clod: [.45, '#a98a50', .03, 'grass'] },
  scrub: { col: [.31, .235, .122], col2: [.23, .175, .095], rough: .96, nrm: 1, uv: 1.5, clod: [.5, '#8d6f45', .03, 'dirt'] },
  forest: { col: [.165, .112, .07], col2: [.13, .095, .062], rough: .97, nrm: 1, uv: 1.4, clod: [.7, '#6e4e30', .036, 'leaf'] },
  grass: { clod: [.4, '#5f6b35', .03, 'grass'] }, meadow: { clod: [.4, '#7a7440', .03, 'grass'] }, pitch: { clod: [.25, '#55642f', .026, 'grass'] },
  rock: { col: [.33, .29, .235], col2: [.27, .225, .175], rough: .92, nrm: 1.2, uv: 2.6, clod: [.15, '#a59a86', .012, 'stone'] }, roots: { clod: [.3, '#6b4c31', .024, 'dirt'] },
};
for (const k in LOOK) Object.assign(MTL[k], LOOK[k]);
/* שמות שמופיעים במפה ואין להם רשומה משלהם */
const ALIAS = { med: 'gravel', rail: 'gravel', border: 'pave', yard: 'pave', plaza: 'pave', sidewalk: 'pave', concrete: 'pave' };
const NUM = ['mu', 'sl', 'rr', 'vd', 'k', 'loose', 'soft', 'amp', 'wl'];

/* צורת שורש (יחידות: חלק מהאורך): קו האמצע, הרדיוס, וכמה הוא שקוע באדמה */
export const rootC = s => .07 * Math.sin(4.2 * s), rootR = s => .034 * (1 - .72 * s), ROOT_SINK = .35;

export const H = 1 / 240;
const WB = 1.2, HW = .6, HC = .92, IZ = .3, WR = .31, KG = .018;

export default A => {
  const { clamp, ss, g } = A, abs = Math.abs, TAU = Math.PI * 2;
  const wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;

  /* ---------- חומרים ---------- */
  const EFF = new Map(), mudOf = MTL.mud;
  const mat = name => {
    let n = MTL[name] ? name : ALIAS[name] || 'asphalt'; const wet = Math.round(clamp(MTL[n].mud > .05 && A.soil ? A.soil() : A.wet(), 0, 1) * 10)/* אדמה מתייבשת לאט מהאספלט */, key = n + wet; let e = EFF.get(key); if (e) return e;
    const m = MTL[n], w = wet / 10, k = m.mud * w; e = { ...m, name: k > .5 ? 'mud' : n, base: n }; for (const q of NUM) e[q] = m[q] + (mudOf[q] - m[q]) * k * (q === 'rr' || q === 'vd' ? GRIP.drag : 1); e.mu = m.mu * GRIP.all * (1 + (m.wet - 1) * (m.wet < 1 ? GRIP.wet : 1) * w) * (1 - k * GRIP.mud); if (w > .4) e.dust = k > .4 ? mudOf.dust : null; if (k > .4) e.clod = mudOf.clod; EFF.set(key, e); return e;
  };
  const noise = (x, z) => Math.sin(x * 7.3 + z * 2.1) * .5 + Math.sin(x * 3.1 - z * 8.7) * .35 + Math.sin(x * 13.7 + z * 11.3) * .15;

  /* מה יש מתחת לכל גלגל, שיפוע צד, ואבנים ושורשים קרובים: פעם אחת בפריים */
  const wheels = (o, dt) => {
    const f = A.fw(o.psi), rx = -f.z, rz = f.x;
    o.near = A.near(o.x, o.z);
    for (const [c, s] of [[o.cF, HW], [o.cR, -HW]]) { c.g = mat(A.surf(o.x + f.x * s, o.z + f.z * s)); if (!c.hit) c.m = c.g; }
    let b = 0; if (o.ground) { const y = o.y, a1 = (A.H(o.x + rx * .35, o.z + rz * .35) - y) / .35, a2 = (y - A.H(o.x - rx * .35, o.z - rz * .35)) / .35; if (a1 * a2 > 0) b = Math.atan(clamp(abs(a1) < abs(a2) ? a1 : a2, -.9, .9)); }
    o.bank += (b - o.bank) * Math.min(1, dt * 16);
  };
  /* גובה הגבשושית מתחת לגלגל; הרדיוס של הגלגל מרכך את העלייה (אי אפשר לטפס בזווית חדה מ-42°) */
  const bump = (o, c, x, z, d) => {
    let t = c.g.amp * noise(x * c.g.wl, z * c.g.wl), k = null; const L = o.near;
    if (L) for (let i = 0; i < L.length; i++) {
      const q = L[i], dx = x - q.x, dz = z - q.z; let h = 0;
      if (q.k === 'rock') { const u = (dx * q.c - dz * q.s) / q.a, w = (dx * q.s + dz * q.c) / q.r, n = u * u + w * w; if (n >= 1) continue; h = Math.min(.2, q.h * Math.sqrt(1 - n * n * n)); }
      else { /* שורש: קו מתפתל שנעשה דק, אותה צורה בדיוק כמו המודל (rootGeo) */ const s = (dx * q.cx + dz * q.cz) / q.L; if (s <= 0 || s >= 1) continue; const l = (-dx * q.cz + dz * q.cx) - q.sg * q.L * rootC(s), r = q.L * rootR(s); if (abs(l) >= r) continue; h = Math.sqrt(r * r - l * l) - r * ROOT_SINK; }
      if (h > t + .004) { t = h; k = q.k; }
    }
    if (k && c.hit !== k && d > .004) A.tick(o, k, Math.min(1, t * 9) * Math.min(1, d * 34)); c.hit = k; c.m = k ? mat(k === 'root' ? 'roots' : 'rock') : c.g;
    const lim = Math.max(.0015, d * .9); c.b += clamp(t - c.b, -lim, lim); return c.b;
  };

  /* ---------- מצב התחלתי ---------- */
  const wheelSus = (mm, sag, rig) => ({ T: rig ? .022 : mm / 1000, sag: rig ? .006 : mm / 1000 * sag, z: rig ? .16 : .34, rig, s: rig ? .006 : mm / 1000 * sag, v: 0, yb: null, vb: 0, hp: null, d: 0, N: g / 2, w: 0, hit: 0, dis: 0 });
  const init = o => { const t = A.SUSP[o.B.id] || [120, 0]; o.sus = { F: wheelSus(t[0], .22, !t[0]), R: wheelSus(t[1], .28, !t[1]) }; };
  const reset = o => {
    o.u = 0; o.r = 0; o.ph = 0; o.pv = 0; o.del = 0; o.sIn = 0; o.bk = 0; o.fx = 0; o.bal = 1; o.wob = 0; o.kA = 0; o.kV = 0; o.abs = 0; o.cpN = g; o.thV = 0; o.rgh = 0; o.offT = 0; o.slap = 0; o.clipT = 0; o.bY = o.y; o.bV = 0; o.vc = 0; o.hs = o.psi; o.slip = 0; o.skid = 0; o.wsp = 0; o.bank = 0; o.ay = 0; o.saveT = 0; o.dm = 0; o.acc = 0; o.yr = 0; o.ld = null; o.wF = o.wR = 0; o.px = undefined;
    o.cF = { m: mat('asphalt'), g: null, b: 0, hit: null }; o.cR = { m: mat('asphalt'), g: null, b: 0, hit: null };
    o.rb = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, pv: 0, pvb: 0 }; o.sus = null; init(o);
  };

  /* ---------- צמיג: כוח צד לפי זווית החלקה. עולה, מגיע לשיא ב-~14°, ואז נשאר sl ממנו ---------- */
  const tire = (al, cap, m) => { const x = m.k * al, s = Math.sin(1.45 * Math.atan(x)), over = ss(2.2, 7, abs(x)); return cap * (s * (1 - over) + Math.sign(al) * m.sl * over); };

  /* ---------- צעד רכיבה על הקרקע: מעדכן v,u,r,psi, הטיה, גלגלים ואיזון ---------- */
  const drive = (o, h, c, M, st, th, top, bst) => {
    const B = o.B, S = o.sus, F = o.cF.m, R = o.cR.m, v = o.v, av = abs(v), V = Math.hypot(v, o.u), ct = Math.cos(th), sn = Math.sin(th);
    const tw = o.C.tire < 25 ? .85 : 1, muF = F.mu * tw * (o.cF.tg || 1), muR = R.mu * tw * (o.cR.tg || 1),/* tg = מה שיש על הצמיג עצמו (בוץ, מים, חול) על משטח קשה, dirt.js */ up = o.wa > .02, rUp = o.wa < -.02;
    /* מרכז המסה: הרוכב הוא רוב המשקל, אז תזוזה שלו מעבירה עומס בין הגלגלים */
    const cx = o.rb.x + o.leanS * .13, lr = clamp(HW + cx * .8, .38, .82), lf = WB - lr, hc = HC + o.rb.y * .7;
    let gF = clamp((g * ct * lr - o.fx * hc) / WB, 0, g * 1.6), gR = Math.max(0, g * ct - gF); if (up) { gF = 0; gR = g * ct; } else if (rUp) { gR = 0; gF = g * ct; }
    S.F.g = gF; S.R.g = gR;
    const cb = Math.max(.5, Math.cos(o.ph + o.bank)), ab = o.abs || 0, ln = ab / Math.max(.5, Math.cos(o.ph)), nF = S.F.N * (1 - ab) + gF * ln, nR = S.R.N * (1 - ab) + gR * ln,/* abs = הרוכב בולע את הגלים בידיים וברגליים (פאמפ), אז הגלגלים נשארים צמודים */ NF = up ? 0 : nF * cb, NR = rUp ? 0 : nR * cb, gl = -g * Math.sin(o.bank) * ct;

    /* היגוי: המקש מבקש עקמומיות, הרוכב מטה את האופניים, ומההטיה נובעת זווית הכידון. ככל שמהיר יותר – ההטיה קובעת יותר והכידון פחות */
    o.sIn += (st - o.sIn) * Math.min(1, h * (st ? 26 : 26));
    const tm = 1.9 / (1 + av * .07) * Math.min(1, av / 1.2) * (up || rUp ? .75 : 1), kc = o.sIn * tm / Math.max(av, .6) + o.kA; o.cpN += ((muF * nF + muR * nR) * cb - o.cpN) * Math.min(1, h * 9); const room = Math.max(3, o.cpN + Math.sign(kc) * gl);
    const want = v * v * kc, aw = clamp(want, -room * 1.06, room * 1.06); o.dm = abs(want) / room;
    const pt = Math.atan(aw / g), om = 25 / (1 + av * .012); o.pv += ((pt - o.ph) * om * om - 1.9 * om * o.pv) * h; o.ph += o.pv * h;
    const bl = ss(1.6, 4, av); const kd = clamp(kc, -room * 1.3 / Math.max(v * v, 1), room * 1.3 / Math.max(v * v, 1)), k = kc * (1 - bl) + bl * (kd * .3 + .7 * g * Math.tan(clamp(o.ph, -1, 1)) / Math.max(v * v, 1));
    let dt = Math.atan(WB * k);
    /* איזון של אופניים: אם הסיבוב לא תואם להטיה הם נופלים לצד הזה, והרוכב מתקן בכידון. זה גם מה שמחזיק אותם ישר בלי קלט */
    const be = v > .5 ? Math.atan2(o.u, v) : 0; if (bl > 0 && !up && !rUp) dt += bl * clamp((v * k - o.r) * .24, -.18, .18);
    if (av > .2 && av < 2.2 && !up && !rUp) dt += (Math.sin(o.t * 3.1) * .03 + Math.sin(o.t * 5.3 + 1) * .02) * (1 - ss(.6, 2.2, av));/* לאט = צריך לאזן */
    /* כשהאחורי בורח הגלגל הקדמי נמשך לכיוון התנועה (קסטר) והרוכב עוזר לו – חלקית בלבד */
    const bx = be - Math.atan(lr * k); const bd0 = .05 + abs(gl) * .035; if (o.saveT <= 0 && abs(bx) > bd0 && V > 2.5) dt += clamp((bx - Math.sign(bx) * bd0) * .6, -.4, .4);
    /* במדרון צד הרוכב מחזיק את הקו: כידון קל למעלה המדרון, לפי הכיוון שבו שחרר את החץ. האופניים עדיין זזים מעט הצידה (זווית החלקה) */
    if (abs(o.sIn) > .03 || o.kA || o.saveT > 0 || up || rUp || !(abs(wrap(o.hs - o.psi)) < .25)) o.hs = o.psi; else if (abs(gl) > .4) dt += clamp(wrap(o.hs - o.psi) * 1.6, -.14, .14) * Math.min(1, abs(gl) * .5) * bl;
    /* רעד בכידון אחרי נחיתה עקומה או בשטח קופצני */
    if (o.wob > .002) dt += Math.sin(o.t * 21 + o.x) * o.wob * .09;
    /* הרוכב מרגיש כשהקדמי מתחיל לברוח ולא מסובב את הכידון הרבה מעבר לשיא האחיזה */
    if (V > 2.2 && o.saveT <= 0) { const a0 = Math.atan2(o.u + lf * o.r, Math.max(av, 1)), aM = 2.1 / F.k; dt = dt > 0 ? Math.min(dt, Math.max(a0 + aM, .1)) : Math.max(dt, Math.min(a0 - aM, -.1)); }
    o.del += clamp(clamp(dt, -.6, .6) - o.del, -8 * h, 8 * h);
    const de = o.del;

    /* דיווש: כוח גדול במהירות נמוכה שיורד לקראת המהירות המרבית, בפעימות קטנות. מוגבל באחיזה של הגלגל האחורי */
    let aG = 0, spin = 0; if (c.gas && v < top * 1.02) { aG = B.accel * KG * .52 * .7 * M.acc * (1 + 1.15 * bst) * Math.max(0, 1 - Math.pow(Math.max(0, v) / (top * 1.1), 2.4)) * (1 + .1 * Math.sin(o.crank * 2)); aG *= 1 - .75 * ss(.42, .8, abs(o.ph));/* בהטיה גדולה הפדל כמעט נוגע ברצפה, אז לא מדוושים חזק */ if (th > .12 && v < 2.2) aG = Math.max(aG, (g * sn * .96 + 1.4 * M.acc) * clamp((2.2 - v) * 1.6, 0, 1));/* הילוך קל: בעלייה תלולה מטפסים לאט, בקצב הליכה, כל עוד לגלגל האחורי יש אחיזה */ if (o.kA && o.kV) aG *= clamp((o.kV - v) * 1.4, 0, 1);/* בעוזר ההיגוי של הפאמפ: לפני עיקול חד מפסיקים לדווש ומאטים בעדינות, כמו רוכב אמיתי */ const lim = muR * NR * GRIP.drive; if (aG > lim) { spin = Math.min(1, (aG - lim) / 3); aG = lim * GRIP.slip; } } o.wsp += (spin - o.wsp) * Math.min(1, h * 12);

    const ez = o.kA && o.kV && v > o.kV ? Math.min(3.4, (v - o.kV) * 4) : 0;
    /* בלימה: לכל גלגל בנפרד. העומס עובר קדימה, האחורי נהיה קל וננעל קל יותר, והגבול הקדמי הוא הרמת הגלגל האחורי */
    o.bk += ((c.brake ? 1 : 0) - o.bk) * Math.min(1, h * (c.brake ? 16 : 26)); let ff = 0, fr = 0, lock = 0;
    if (o.bk > .02 && v > .2) {
      const bd = B.brake * KG * .5 * M.brk * o.bk, flip = Math.max(2, g * ct * lf / hc), tot = Math.min(bd, flip * (o.leanS > .3 ? 1.12 : .94)),/* הרוכב בולם ממש לפני שהאחורי מתרומם; עם ↑ הוא עובר את זה (סטופי) */ sh = Math.sqrt(1 - (.72 * o.sIn) ** 2), lF = muF * NF * .97 * sh, lR = muR * NR;
      const dR = Math.max(bd * .34, Math.min(tot - lF, lR * 1.06)); fr = Math.min(dR, lR); lock = clamp((dR - lR) / dR, 0, 1) * (.15 + .85 * R.loose) * ss(1.2, 3.5, v); if (lock > .3) fr *= 1 - (1 - R.sl) * lock; ff = Math.min(Math.max(0, tot - fr), lF);
      if (ff + fr > flip && v > 4 && o.wa <= 0) o.waV -= (ff + fr - flip) * 2.6 * h;
    }
    /* אין רוורס (בקשת המשתמש): הברקס רק בולם. בעמידה, ובגלגול אחורה בעלייה, הוא עוצר ומחזיק במקום */
    const hold = c.brake && v <= .2 ? Math.max(Math.min(B.brake * KG * .5 * M.brk, muF * NF + muR * NR), g * abs(sn) + aG + 2.5) * o.bk : 0;
    o.skid += (Math.max(lock, spin * .7) - o.skid) * Math.min(1, h * 16);

    /* כוחות צד, עם מעגל החיכוך: מה שהולך לבלימה או לדיווש לא זמין לפנייה */
    const cF = Math.sqrt(Math.max(0, (muF * NF) ** 2 - ff * ff)), cR = Math.sqrt(Math.max(0, (muR * NR) ** 2 - Math.max(fr, aG / GRIP.drive) ** 2)) * (1 - .55 * lock);
    const dyn = v > 0 && !up && !rUp ? ss(1.3, 2.6, V) : 0;
    const Vd = Math.max(av, 1), aF = de - Math.atan2(o.u + lf * o.r, Vd), aR = -Math.atan2(o.u - lr * o.r, Vd), yF = tire(aF, cF, F), yR = tire(aR, cR, R); o.yF = yF * dyn; o.yR = yR * dyn;
    const rs = (F.rr * NF + R.rr * NR) * (o.C.flat ? 3 : 1) + hold, dg = ((F.vd + R.vd) * .5 + ((o.cF.pw || 0) + (o.cR.pw || 0)) * .14) * v +/* pw = שלולית: המים מתנגדים */ .011 * v * av + Math.min(3, (S.F.dis + S.R.dis) * .22 / Math.max(av, 2));
    let ax = aG - ez - (ff + fr) - g * sn * .96 - dg - yF * Math.sin(de) * dyn; if (o.leanS > .25 && th < -.03 && abs(o.wa) < .1) ax += g * .55 * abs(sn) * o.leanS;/* פאמפינג */
    if (av < .08 && abs(ax) < rs) { o.v = 0; ax = 0; } else ax -= Math.sign(v) * Math.min(rs, av / h);
    o.fx = aG - ff - fr;
    const du = yF * Math.cos(de) + yR + gl - v * o.r, dr = (lf * yF * Math.cos(de) - lr * yR) / IZ * (o.saveT > 0 ? .12 : 1);
    o.v += (ax + o.u * o.r * dyn) * h; o.u += du * h * dyn; o.r += dr * h * dyn;
    const rk = v * Math.tan(de) / WB; o.r += (rk - o.r) * (o.saveT > 0 ? Math.max(1 - dyn, .45) : 1 - dyn) * Math.min(1, h * 28);/* אחרי נחיתה באלכסון: ממשיכים לכיוון שנחתו, והצמיגים מגרדים את המהירות הצידית */ o.u *= 1 - (1 - dyn) * Math.min(1, h * 14);
    /* אין רוורס, אז כדי לא להיתקע מול קיר: בעמידה, רגל על הרצפה, החצים מסובבים את האופניים במקום */
    if (av < .9 && !o.kA && !up && !rUp) o.psi += o.sIn * 1.7 * (1 - ss(.35, .9, av)) * h;
    o.ay = v * o.r; o.psi += o.r * h;

    /* כמה הצמיגים מחליקים (0–1), ואיזון: פנייה מעבר לאחיזה, החלקה גדולה ושטח קופצני שוחקים אותו; רכיבה נקייה מחזירה */
    const sa = Math.max(abs(aF), abs(aR)), sk = dyn * clamp((sa - .2) / .3, 0, 1) * ss(1.5, 3.5, V); o.slip += (sk - o.slip) * Math.min(1, h * 22);
    if (o.saveT > 0) o.saveT -= h;
    const over = Math.max(0, o.dm - 1.3) * .8 * ss(6, 10, V) + (o.saveT > 0 ? 0 : Math.max(0, abs(be) - .55) * 2.4 * ss(5, 9, V)); o.bal = clamp(o.bal + (over > 0 ? -over : .55) * h, 0, 1);
    o.wob = Math.max(0, o.wob - (o.wob * 1.6 + .12) * h);

    /* סיבוב הגלגלים: נעול = עומד, בזבוז אחיזה = מסתובב מהר מהקרקע */
    const w0 = v / WR; o.wR += (w0 * (1 - lock) + o.wsp * 14 - o.wR) * Math.min(1, h * 40); if (up) o.wF *= 1 - h * .25; else o.wF += (w0 - o.wF) * Math.min(1, h * 60);
    o.spin[0] += o.wR * h; o.spin[1] += o.wF * h;
  };

  /* ---------- באוויר: רק כוח הכבידה, התנגדות אוויר, וגוף הרוכב ---------- */
  const fly = (o, h, c, M, st) => {
    const B = o.B; o.vh *= 1 - .006 * abs(o.vh) * h; o.u *= 1 - .02 * h;
    /* גלגלים כג'ירוסקופ: ברקס באוויר עוצר אותם והאף יורד, דיווש מרים אותו מעט */
    const rT = c.brake ? 0 : c.gas ? Math.max(o.wR, abs(o.vh) / WR * 1.25) : o.wR * (1 - .2 * h), fT = c.brake ? 0 : o.wF * (1 - .2 * h), kR = Math.min(1, h * (c.brake ? 14 : 4)), kF = Math.min(1, h * (c.brake ? 14 : 4)), d1 = (rT - o.wR) * kR, d2 = (fT - o.wF) * kF; o.wR += d1; o.wF += d2; if (!o.dead) o.w += (d1 + d2) * .013;
    o.spin[0] += o.wR * h; o.spin[1] += o.wF * h;
    const wc = B.spin * .85, an = wrap(o.a);
    if (o.clr && o.leanS < -.2 && o.airT < 1.5) o.w += ((.2 - an) * 9 - o.w * 3.5) * h; else o.w += -o.leanS * B.spin * 1.6 * h;
    o.w = clamp(o.w, -wc, wc);
    /* בלי קלט: הרוכב מיישר בעדינות לכיוון השיפוע שבו הוא עומד לנחות, לא "מדביק" */
    if (abs(o.leanS) < .05) { o.w *= 1 - 2.5 * h; const t = o.ld ? clamp(o.ld.th * .85, -.6, .45) : 0; if (abs(an) < 1.3) o.w += clamp(t - an, -1, 1) * 2.6 * h; }
    o.a += o.w * h; o.airRot += o.w * h; o.airT += h;
    /* סיבוב הצידה: הגוף פותח אותו, ויש לו תאוצה והתמדה */
    let yw = o.airT > .18 && !o.dead ? st * (o.kick ? 2 : 8.6) : 0;
    /* אין זמן להשלים 360 עד הנחיתה? אז זה וויפ: עד ~50 מעלות, שאפשר לנחות ממנו. מי שכבר עבר את זה ממשיך להסתובב */
    if (yw && !o.kick) { const y = o.yawB * Math.sign(yw), t = o.ld ? o.ld.t : 9; if (y > -.2 && y < 1.15 && y + 10.5 * (t - .12) < 6.15) yw = Math.sign(yw) * clamp((.85 - y) * 7, -2, 8.6); else if (y > -.2 && y < 5.3 && t < 9) yw = Math.sign(yw) * clamp((6.2 - y) / Math.max(.1, t - .05), 8.6, 11);/* צפוף בזמן? הסיבוב מהיר יותר */ }
    o.yr += (yw - o.yr) * Math.min(1, h * (st ? 9 : 7)); if (!o.dead) o.yawB += o.yr * h;
    o.ph += (clamp(o.yr * .05, -.35, .35) - o.ph) * Math.min(1, h * 4); o.pv = 0; o.slip *= 1 - 8 * h; o.skid *= 1 - 8 * h; o.fx = 0; o.r = 0;
  };
  /* איפה ומתי ננחת: מסלול בליסטי מול השטח (כל פריים שלישי) */
  const predict = o => { o.ldN = (o.ldN || 0) + 1; if (o.ld && o.ldN % 3) { o.ld.t -= 1 / 60; return; } const f = A.fw(o.psi), rx = -f.z, rz = f.x, vx = f.x * o.vh + rx * o.u, vz = f.z * o.vh + rz * o.u; for (let t = .07; t < 1.4; t += .1) { const y = o.y + o.vy * t - .5 * g * t * t, x = o.x + vx * t, z = o.z + vz * t; if (y <= A.H(x, z) + .01) { const a = A.H(x + f.x * .6, z + f.z * .6), b = A.H(x - f.x * .6, z - f.z * .6); o.ld = { t, th: abs(a - b) > .9 ? 0 : Math.atan2(a - b, 1.2), x, z }; return; } } o.ld = null; };

  /* ---------- בולמים: גוף על קפיץ ובולם לכל צד. הכוח שיוצא הוא העומס של הצמיג (N) ---------- */
  const susp = (o, h, hF, hR, lip) => {
    const S = o.sus, f = A.fw(o.psi), wear = .45 + .55 * o.C.susp / 100, crn = o.ground ? 1 / Math.max(.5, Math.cos(o.ph)) : 1, d = abs(o.v) * h;
    for (const e of ['F', 'R']) {
      const q = S[e], c = e === 'F' ? o.cF : o.cR, sg = e === 'F' ? HW : -HW, inAir = !o.ground || (e === 'F' ? o.wa > .02 || lip : o.wa < -.02) || o.dead;
      if (inAir) { /* גלגל באוויר: הקפיץ נפתח עד הסוף, לפי בולם ההחזרה */ const v = -q.s * 26 * wear; q.v = v; q.s = Math.max(0, q.s + v * h); q.d = q.s; q.yb = null; q.N *= 1 - Math.min(1, h * 60); q.dis = 0; c.b *= 1 - Math.min(1, h * 12); continue; }
      const wx = o.x + f.x * sg, wz = o.z + f.z * sg, hw = (e === 'F' ? hF : hR) + bump(o, c, wx, wz, d), L = .35;
      if (q.hp !== null && abs(hw - q.hp) > .5) q.yb = null;
      if (q.yb === null || q.hp === null) { q.yb = hw + L - q.s; q.vb = (o.vy || 0) - (q.hit || 0); q.hp = hw; q.hit = 0; }
      else if (q.hit) { q.vb -= q.hit; q.hit = 0; }
      const n = 2, hh = h / n, hwd = (hw - q.hp) / h, soft = 1 - c.m.soft * .35, w2 = g / q.sag, cc = 2 * q.z * Math.sqrt(w2) * wear, ext = g - 2 * (q.g === undefined ? g / 2 : q.g) * crn - (o.hopP > 0 ? 22 : 0) - (o.pumpK || 0); let Fs = 0, dis = 0;
      for (let i = 0; i < n; i++) {
        const gy = q.hp + (hw - q.hp) * (i + 1) / n, s = gy + L - q.yb, sd = (hwd - q.vb) * soft; let fo = 0;
        if (s > 0) {
          const r = s / q.T, sp = w2 * s * (1 + (q.rig ? 0 : 2.4 * r * r * r * r));
          /* בולם: רך במכות מהירות (blow-off), קשה בהחזרה, ויותר ככל שההחזרה מהירה – אחרי נחיתה הבולם חוזר לאט ולא מקפיץ */ const dv = sd > 0 ? cc * .85 * (sd < .8 ? sd : .8 + (sd - .8) * .55) : cc * (1.6 + 3.3 * -sd) * sd;
          fo = Math.max(0, sp + dv); dis += abs(dv * sd);
        }
        q.vb += (fo - g + ext) * hh; q.yb += q.vb * hh; Fs += fo;
        const s2 = gy + L - q.yb; if (s2 > q.T) { const u = hwd - q.vb; q.yb = gy + L - q.T; q.vb = hwd; Fs += u * 40; if (u > .8 && !o.dead) A.bottom(o, q, u); }
        if (s2 < -.12) { q.yb = gy + L + .12; q.vb = Math.min(q.vb, hwd); }
      }
      q.hp = hw; const s1 = clamp(hw + L - q.yb, 0, q.T); q.v = (s1 - q.s) / h; q.s = s1; q.d = s1; q.N += (Math.min(g * 2.2, Fs / n * .5) - q.N) * Math.min(1, h * 70); q.dis = q.dis * .9 + dis / n * .1;
      /* גבשושיות שהבולם לא הספיק לבלוע מטלטלות את הכידון */ if (e === 'F') o.rgh += (Math.min(1, abs(hwd - (o.vy || 0)) * .5) - o.rgh) * Math.min(1, h * 9); if (e === 'F' && abs(hwd) > .6 && d > .01) { const kick = Math.min(.05, (abs(hwd) - .6) * .02) * (q.rig ? 1.4 : 1.15 - q.T * 3); if (kick > 0) o.wob = Math.min(1, o.wob + kick); }
    }
  };

  /* ---------- גוף הרוכב: מסה על קפיצים. הוא נדחף קדימה בבלימה, נזרק לצד, נלחץ בנחיתה, וגם בוחר תנוחה לפי מה שקורה ---------- */
  const rider = (o, dt, c) => {
    const b = o.rb, S = o.sus; if (!dt) return; const v = o.ground ? o.v : o.vh, ax = clamp((v - b.pv) / dt, -16, 16); b.pv = v; const vb = o.ground ? (S.F.vb + S.R.vb) / 2 : o.vy, av = clamp((vb - b.pvb) / dt, -60, 280); b.pvb = vb;
    const dn = ss(.1, .55, -o.slope), upk = ss(.08, .32, o.slope), sp = abs(v), ph = o.ph; let tx, ty, tz = -ph * .13;
    if (o.ground) {
      tx = -dn * .2 + upk * .1 - o.bk * .125 * ss(1, 4, sp) + (c.gas && sp < 4 ? .03 : 0) + abs(ph) * .07;/* בפנייה מעמיסים את הקדמי */
      ty = -dn * .07 - o.bk * .05 - abs(ph) * .09 - (c.gas ? 0 : .03 * ss(4, 9, sp)) - (o.hopP > 0 ? .16 : 0) - (o.pumpK ? -.05 : 0) - Math.min(.05, (o.cF.m.amp + o.cR.m.amp) * 1.6 * ss(2, 6, sp));
    } else { const lt = o.ld ? o.ld.t : 9; tx = clamp(-(o.a || 0) * .12, -.1, .1); ty = lt < .28 ? .05 : o.airT < .22 ? .05 : -.07; tz = clamp(-o.yr * .012, -.08, .08); }
    if (o.dead) { b.x = b.y = b.z = b.vx = b.vy = b.vz = 0; return; }
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let i = 0; i < n; i++) {
      b.vx += ((tx - b.x) * 95 - b.vx * 15 - ax * .42) * h; b.x += b.vx * h;
      b.vy += ((ty - b.y) * 130 - b.vy * 17 - clamp(av, -40, 280) * .6) * h; b.y += b.vy * h;
      b.vz += ((tz - b.z) * 110 - b.vz * 17) * h; b.z += b.vz * h;
    }
    b.x = clamp(b.x, -.24, .16); b.y = clamp(b.y, -.24, .08); b.z = clamp(b.z, -.13, .13); if (b.y <= -.24 && b.vy < 0) b.vy = 0;
  };
  /* מזיז את התנוחה של הרוכב לפי הגוף הפיזיקלי. הידיים והרגליים נשארות על הכידון והפדלים (IK) */
  const pose = (p, o, k) => {
    const b = o.rb; if (!b || k <= 0) return p; const x = b.x * k, y = b.y * k, z = b.z * k;
    p.hip.x += x; p.hip.y += y; p.hip.z += z; p.sh.x += x * .55 - y * .18; p.sh.y += y * .85; p.sh.z += z * .85; p.hd.x += x * .45 - y * .2; p.hd.y += y * .72; p.hd.z += z * .6;
    /* הזרועות לא נמתחות: הכתפיים לא מתרחקות מהכידון יותר מאורך היד */
    for (const h of [p.hR, p.hL]) { if (!h) continue; const dx = h.x - p.sh.x, dy = h.y - p.sh.y, l = Math.hypot(dx, dy), m = .47; if (l > m) { const q = (l - m) / l; p.sh.x += dx * q; p.sh.y += dy * q; p.hd.x += dx * q; p.hd.y += dy * q; } }
    return p;
  };

  return { A, MTL, mat, H, wheels, init, reset, drive, fly, predict, susp, rider, pose, wrap, WB, HW, HC };
};
