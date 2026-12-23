/* עולם חי: מי נמצא בעיר, לאן הוא הולך ואיך הוא מתנהג.
   כל "דייר" (הולך רגל, רץ, רוכב) נקבע לפי מספר קבוע של התא במפה ולפי השעון המשותף (ENH.now), ולכן שני שחקנים רואים בערך אותם אנשים
   באותם מקומות בלי לשלוח כלום ברשת. התגובות לשחקן (הצידה, מבט, עצירה) מקומיות בלבד ונעלמות אחרי כמה שניות.
   הגופים עצמם = מאגר קטן: רק מי שקרוב לרוכב מקבל גוף.
   סוג חדש = שורה ב-KIND. אירוע חדש = LIV.addEvent({...}). */
import brain from './riders.js';
import syncKit from './aisync.js';
export default (A, EVH, ENH, LIV) => {
  const { THREE, clamp } = A, BR = {}, SYN = {}, TAU = Math.PI * 2, abs = Math.abs, hyp = Math.hypot;
  const ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k, wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, psiTo = (dx, dz) => Math.atan2(dx, -dz);
  const h3 = (a, b = 0, c = 0) => { let n = Math.imul(a | 0, 374761393) ^ Math.imul((b | 0) + 0x9e37, 668265263) ^ Math.imul((c | 0) + 0x79b9, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); n ^= n >>> 16; return (n >>> 0) / 4294967296; };
  const now = () => ENH.now ? ENH.now() : Date.now() / 1000, day = () => ENH.dbg ? ENH.dbg.CFG.day : 2880;
  const curve = (T, h) => { h = (h % 24 + 24) % 24; const i = Math.floor(h), f = h - i; return lerp(T[i], T[(i + 1) % 24], f); };

  /* ---------- מי מסתובב ומתי ----------
     v = טווח מהירות (מ'/שנ'), c = כמה פעילים בכל שעה (0–23), wet = כמה נשארים בגשם, net = על איזו רשת הולכים, len = אורך המסלול, n = כמה ביחד */
  const C24 = (...p) => { const o = new Array(24).fill(0); for (let i = 0; i < p.length; i += 2) { const a = p[i], b = p[i + 2] ?? p[0] + 24, x = p[i + 1], y = p[i + 3] ?? p[1]; for (let h = Math.ceil(a); h < b; h++) o[h % 24] = lerp(x, y, (h - a) / (b - a)); } return o; };
  const KIND = {
    walk: { v: [1.05, 1.5], c: C24(0, .05, 5, .04, 7, .62, 10, .45, 13, .6, 16, .72, 19, .9, 21, .55, 23, .16), wet: .55, net: 'walk', len: 320, n: 1, w: 34 },
    pair: { v: [1, 1.25], c: C24(0, .03, 6, .03, 9, .35, 13, .4, 17, .75, 20, .9, 22, .4), wet: .3, net: 'walk', len: 300, n: 2, w: 17 },
    trio: { v: [.95, 1.2], c: C24(0, .03, 7, .15, 12, .4, 17, .7, 20, .9, 23, .1), wet: .2, net: 'walk', len: 300, n: 3, w: 11 },
    elder: { v: [.72, .92], c: C24(0, 0, 4, 0, 6, .25, 8, .6, 11, .5, 14, .2, 17, .65, 19, .35, 21, 0), wet: .1, net: 'walk', len: 260, n: 1, id: 'm4', w: 8 },
    parent: { v: [.95, 1.15], c: C24(0, 0, 5, 0, 6, .1, 7, .8, 9, .25, 13, .75, 15, .5, 17, .85, 19, .5, 21, 0), wet: .35, net: 'walk', len: 320, n: 2, kid: 1, w: 13 },
    jog: { v: [2.5, 3.3], c: C24(0, .02, 4, .02, 5, .4, 7, .8, 9, .2, 15, .15, 18, .75, 20, .85, 22, .2), wet: .35, net: 'walk', len: 640, n: 1, w: 12 },
    dog: { v: [.95, 1.25], c: C24(0, .06, 4, .03, 5, .3, 7, .85, 9, .3, 12, .2, 16, .5, 19, .9, 22, .4), wet: .4, net: 'walk', len: 380, n: 1, dog: 1, w: 16 },
    chat: { v: [1, 1], c: C24(0, .04, 7, .25, 10, .5, 13, .4, 17, .85, 20, .95, 22, .45), wet: .05, net: 'walk', stay: 1, len: 110, n: 3, w: 15 },
    city: { v: [4.2, 5.6], c: C24(0, .05, 4, .03, 6, .35, 8, .8, 10, .4, 15, .5, 17, .85, 20, .4, 22, .1), wet: .25, net: 'bike', len: 1500, bike: 1, n: 1, w: 40 },
    road: { v: [7.6, 9.2], c: C24(0, 0, 4, 0, 5, .5, 7, .95, 9, .5, 11, .15, 16, .5, 18, .4, 20, 0), wet: .1, net: 'bike', len: 3200, bike: 1, n: 1, w: 26 },
    mtb: { v: [4.4, 6], c: C24(0, .01, 4, 0, 5, .3, 7, .9, 10, .7, 12, .4, 15, .8, 17, .95, 19, .3, 21, .03), wet: .3, net: 'mtb', len: 1500, bike: 2, n: 1, w: 44 },
    road2: { v: [7, 8.4], c: C24(0, 0, 4, 0, 5, .5, 7, .9, 9, .5, 11, .1, 16, .5, 18, .4, 20, 0), wet: .1, net: 'bike', len: 3000, bike: 1, n: 2, w: 10 },
    mtb3: { v: [4.3, 5.7], c: C24(0, 0, 5, 0, 6, .4, 8, .9, 11, .5, 15, .8, 17, .9, 19, .1, 20, 0), wet: .15, net: 'mtb', len: 1500, bike: 2, n: 3, w: 12 },
    mtb2: { v: [4.2, 5.4], c: C24(0, 0, 5, 0, 6, .5, 8, .9, 11, .4, 15, .8, 17, .8, 19, .1, 20, 0), wet: .2, net: 'mtb', len: 1500, bike: 2, n: 2, w: 18 }
  };
  LIV.KIND = KIND;
  const CS = 130, CB = 420; /* גודל תא להולכי רגל / לרוכבים */

  /* ---------- רשת ההליכה והרכיבה: מהכבישים והשבילים האמיתיים ---------- */
  const WT = {
    walk: { footway: 3, pedestrian: 3.5, path: 1.1, steps: .9, living_street: 1.6, residential: 1.1, tertiary: 1, secondary: .7, cycleway: .12, unclassified: .3, track: .12 },
    bike: { cycleway: 4, tertiary: 1.5, residential: 1, secondary: 1, living_street: .8, unclassified: 1, footway: .14, path: .1, pedestrian: .1 },
    mtb: { path: 4, track: 4, footway: .25, residential: .3, cycleway: .7, living_street: .3, unclassified: .6, service: .3, tertiary: .15 }
  };
  const CAR = /^(primary|secondary|tertiary|residential|unclassified|living_street|service|trunk)(_link)?$/;
  let NET = null, POST = null;
  const nets = () => {
    const M = A.MAP, C = M.C; if (NET && NET.C === C) return NET; NET = { C };
    for (const k in WT) {
      const id = new Map(), P = [], E = [], w = WT[k], get = p => { const q = p[0] + ',' + p[1]; let i = id.get(q); if (i === undefined) { i = P.length; id.set(q, i); P.push(p); E.push([]); } return i; };
      for (const r of C.roads) { const q = w[r.t]; if (!q || r.p.length < 2 || r.sty === 'turf') continue; if (k === 'bike' && r.ow) continue; for (let i = 1; i < r.p.length; i++) { const a = get(r.p[i - 1]), b = get(r.p[i]); if (a !== b) { E[a].push([b, r, q]); E[b].push([a, r, q]); } } }
      /* קצה של רחוב שנגמר כמה מטרים לפני הצומת (הכבישים נחתכו): מחברים לנקודה הקרובה ברחוב השני, אחרת המסלול מסתובב באמצע שום מקום */
      { const GC = new Map(), ck = (x, z) => Math.floor(x / 16) * 65537 + Math.floor(z / 16); P.forEach((p, i) => { const q = ck(p[0], p[1]); let L = GC.get(q); if (!L) GC.set(q, L = []); L.push(i); }); const LK = { t: 'link', w: 3, p: [[0, 0]] }; for (let i = 0; i < P.length; i++) { if (E[i].length !== 1) continue; const p = P[i], b0 = E[i][0][0]; let bj = -1, bd = 16; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of GC.get(ck(p[0] + a * 16, p[1] + b * 16)) || []) { if (j === i || j === b0 || E[j].some(q => q[0] === i)) continue; const d = hyp(P[j][0] - p[0], P[j][1] - p[1]); if (d < bd) { const q = P[b0], l = hyp(q[0] - p[0], q[1] - p[1]) || 1; if (d > 1 && ((q[0] - p[0]) * (P[j][0] - p[0]) + (q[1] - p[1]) * (P[j][1] - p[1])) / l / d > .5) continue; bd = d; bj = j; } } if (bj >= 0) { E[i].push([bj, LK, E[i][0][2]]); E[bj].push([i, LK, E[i][0][2]]); } } }
      /* נקודות פתיחה לפי תא. במסלולי הרים מתחילים רק על שביל עפר, וברגל לא מתחילים על דרך עפר */
      const S = k === 'walk' ? CS : CB, G = new Map(); P.forEach((p, i) => { const ok = k === 'mtb' ? E[i].some(e => e[1].t === 'path' || e[1].t === 'track') : k === 'walk' ? E[i].some(e => e[2] > .5) : E[i].some(e => e[2] > .9); if (!ok || M.shW && k !== 'walk' && M.shW(p[0], p[1]) > .5) return; const q = Math.floor(p[0] / S) + ':' + Math.floor(p[1] / S); let L = G.get(q); if (!L) G.set(q, L = []); L.push(i); });
      NET[k] = { P, E, G, S };
    }
    return NET;
  };
  /* עמודים, עצים ופחים לפי תאים של 3 מ', כדי שמסלולים יעברו לידם ולא דרכם */
  const posts = () => { if (POST && POST.nb === A.OWB.length) return POST.m; const m = new Map(), put = (x, z, r) => { const k = Math.floor(x / 3) * 65537 + Math.floor(z / 3); let L = m.get(k); if (!L) m.set(k, L = []); L.push(x, z, r); }; for (const b of A.OWB) if (A.isPost(b)) put((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, Math.min(.7, (b.x1 - b.x0) / 2)); for (const c of A.OWC) if (c.r < 1.6) put(c.x, c.z, c.r); POST = { m, nb: A.OWB.length }; return m; };
  const postHit = (x, z, r) => { const m = posts(), i = Math.floor(x / 3), j = Math.floor(z / 3); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const L = m.get((i + a) * 65537 + j + b); if (L) for (let k = 0; k < L.length; k += 3) if (hyp(L[k] - x, L[k + 1] - z) < L[k + 2] + r) return true; } return false; };
  /* גובה הקרקע אם אפשר לעמוד שם, אחרת null. hp = הגובה בנקודה הקודמת */
  const stand = (x, z, hp, steps, r) => { if (A.MAP.blocked(x, z) !== null) return null; const h = A.owH(x, z); if (hp === null) { if (abs(h - A.MAP.base(x, z)) > .6 || A.owNear(x, z, r, h)) return null; } else if (abs(h - hp) > (steps ? 1.5 : .42)) return null; return postHit(x, z, r) ? null : h; };

  /* ---------- מסלול של דייר: נבנה בהדרגה, נשמר במטמון ---------- */
  const RT = new Map(); let job = null; const queue = [];
  function* build(a) {
    const K = a.K, N = nets()[K.net], bike = !!K.bike, sd = a.sd; let L = 0; const used = new Set(), D0 = a.dir0;
    /* כמה נשאר עד סוף רחוב ללא מוצא (או 1e9 אם יש לאן להמשיך) */ const dead = (p, c) => { let l = 0; for (let i = 0; i < 12; i++) { const e = N.E[c]; l += hyp(N.P[c][0] - N.P[p][0], N.P[c][1] - N.P[p][1]); if (e.length < 2) return l; if (e.length > 2) return 1e9; const n = e[0][0] === p ? e[1][0] : e[0][0]; p = c; c = n; } return 1e9; };
    const go = (cur, no) => { let prev = no, dx = 0, dz = 0; const nodes = [N.P[cur]], rs = []; nodes.i1 = -1; for (let k = 0; L < K.len && k < 500; k++) {
      let best = null, bw = 0; const p = N.P[cur]; for (const e of N.E[cur]) { if (e[0] === prev || e[0] === no) continue; const q = N.P[e[0]], l = hyp(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / l, uz = (q[1] - p[1]) / l, c = k ? ux * dx + uz * dz : D0 ? ux * D0[0] + uz * D0[1] : 1; let w = e[2] * (c > .3 ? 1 + 1.6 * c : c > -.35 ? .5 : .03) * (.25 + h3(sd, k >> 1, e[1].p.length * 31 + (e[1].p[0][0] | 0))); if (used.has(Math.min(cur, e[0]) * 1e6 + Math.max(cur, e[0]))) w *= .02; else if (N.E[cur].length > 2 && L + dead(cur, e[0]) < K.len * .7) w *= .06; if (w > bw) { bw = w; best = [e, ux, uz, l]; } }
      if (!best || bw < .012) break; const [e, ux, uz, l] = best; used.add(Math.min(cur, e[0]) * 1e6 + Math.max(cur, e[0])); prev = cur; cur = e[0]; if (!k) nodes.i1 = cur; nodes.push(N.P[cur]); rs.push(e[1]); dx = ux; dz = uz; L += l;
    } return [nodes, rs]; };
    let [nodes, rs] = go(a.nid, -1); /* נגמר מוקדם? ממשיכים גם לצד השני של נקודת ההתחלה */ if (L < K.len * .75 && !K.stay && N.E[a.nid].length > 1) { const [n2, r2] = go(a.nid, nodes.i1); if (n2.length > 1) { nodes = n2.slice(1).reverse().concat(nodes); rs = r2.reverse().concat(rs); } }
    if (L < 60) return null; yield;
    /* דגימה כל 2 מ': מקום על המדרכה או בצד השביל, בלי קירות, עמודים ורכבים חונים */
    const X = [], Z = [], H = [], W = [], F = [], M = A.MAP; let hp = null, side = h3(sd, 5) < .5 ? 1 : -1, last = null, n = 0, bad = 0, carry = 0, noSw = 0;
    out: for (let i = 1; i < nodes.length; i++) {
      const [ax, az] = nodes[i - 1], [bx, bz] = nodes[i], r = rs[i - 1], l = hyp(bx - ax, bz - az) || 1, ux = (bx - ax) / l, uz = (bz - az) / l, car = CAR.test(r.t), steps = r.t === 'steps';
      for (let d = carry; ; d += 2) {
        if (d >= l) { carry = d - l; break; } if ((++n & 3) === 0) yield; const cx = ax + ux * d, cz = az + uz * d, at = o => [cx - uz * o, cz + ux * o]; let c, hw;
        if (bike) { if (car) { const e = r.w / 2 - (r.pk || 0) - .75; c = [e, e - .6, e - 1.2, 0]; hw = .35; } else { c = r.t === 'path' || r.t === 'track' ? [0, .4, -.4] : [Math.min(.7, r.w * .22), 0, -.4]; hw = clamp(r.w / 2 - .5, .2, .9); } }
        else if (car && r.t !== 'living_street') { const e = r.w / 2, cb = s => { const q = at(s * (e + 1.3)); return (M.curb(q[0], q[1]) || 0) > .05; }; if (!cb(side) && cb(-side)) side = -side; const ok = cb(side) || cb(-side); c = ok ? [side * (e + 1.3), side * (e + 1.9), side * (e + .8), side * (e + 2.6), -side * (e + 1.3), side * (e - .5)] : M.onRd(...at(0), 0) && /residential|unclassified/.test(r.t) ? [side * (e - .5), side * (e + .6), -side * (e - .5)] : n > 6 ? [side * (e + 1.3), side * (e + .9), 0] : []; hw = .42; if (!ok && ++noSw > 14) break out; }
        else if (r.t === 'living_street') { c = [side * (r.w / 2 - .7), side * (r.w / 2 - 1.3), side * (r.w / 2 + .5), 0]; hw = .5; }
        else { c = [0, .6, -.6, 1.2, -1.2]; hw = clamp(r.w / 2 - .35, .15, 1.3); }
        let got = null; if (last !== null) c = c.map(v => [v, abs(v - c[0]) + .45 * abs(v - last)]).sort((p, q) => p[1] - q[1]).map(v => v[0]); for (const o of c) { const q = at(o), h = stand(q[0], q[1], hp, steps || F[F.length - 1] & 2, bike ? .5 : .36); if (h !== null) { got = [q, h, o]; break; } }
        if (!got) { if (++bad > 1) break out; continue; } bad = 0; last = got[2]; hp = got[1]; X.push(got[0][0]); Z.push(got[0][1]); H.push(hp); W.push(hw); F.push((!bike && (M.onRd(got[0][0], got[0][1], -.2) && r.t !== 'living_street') ? 1 : 0) | (steps ? 2 : 0) | (r.t === 'path' || r.t === 'track' ? 4 : 0));
      }
    }
    const m = X.length; if (m < (K.stay ? 4 : 24)) return null; yield;
    for (let k = 0; k < (bike ? 5 : 3); k++) { let x0 = X[0], z0 = Z[0]; for (let i = 1; i < m - 1; i++) { const x = (x0 + 2 * X[i] + X[i + 1]) / 4, z = (z0 + 2 * Z[i] + Z[i + 1]) / 4; x0 = X[i]; z0 = Z[i]; X[i] = x; Z[i] = z; } }
    /* מהירויות, עצירות ולוח זמנים: riders.js */ return yield* BR.plan({ X, Z, H, W, F, n: m }, a.kind, K, sd, a.gn || K.n || 1);
  }
  const work = () => { const t0 = performance.now(), lim = LIV.cold ? 7 : queue.length > 60 ? 1.2 : .7; do { if (!job) { if (!queue.length) return; let m = 0; for (let i = 1; i < queue.length; i++) if ((queue[i].x - PL.x) ** 2 + (queue[i].z - PL.z) ** 2 < (queue[m].x - PL.x) ** 2 + (queue[m].z - PL.z) ** 2) m = i; const a = queue.splice(m, 1)[0]; if (RT.has(a.key) && RT.get(a.key) !== 1) continue; job = { a, it: build(a) }; } let r; do r = job.it.next(); while (!r.done && performance.now() - t0 < lim); if (!r.done) return; RT.set(job.a.key, r.value || 0); if (RT.size > 800) { let k = 0; for (const q of RT.keys()) { if (++k > 160) break; if (!LIVEKEY.has(q)) RT.delete(q); } } job = null; } while (performance.now() - t0 < lim); };
  const LIVEKEY = new Set(); let PL;
  const route = a => { const r = RT.get(a.key); if (r === undefined) { RT.set(a.key, 1); queue.push(a); return null; } return r === 1 ? null : r || false; };

  /* ---------- מי פעיל עכשיו ליד הרוכב ---------- */
  const HOT = [[0, 0, 170, 1.5], [-420, 90, 130, 1.3], [-250, 30, 160, 1.3], [-1905, -266, 260, 1.35], [-1709, 153, 130, 1.4], [-1100, 540, 260, 1.15]]; /* מרכזי פעילות: שפיר, גולדה, תדהר, שבזי ושילה, הפאמפ, פארק אפק */
  const act = (x, z) => { let k = .8; for (const [X, Z, r, v] of HOT) { const d = hyp(x - X, z - Z); if (d < r * 1.4) k = Math.max(k, lerp(v, .8, ss(r * .6, r * 1.4, d))); } return k; };
  const WK = Object.keys(KIND).filter(k => KIND[k].net === 'walk'), WS = WK.reduce((s, k) => s + KIND[k].w, 0), BK = Object.keys(KIND).filter(k => KIND[k].bike), pick = (L, S, r) => { r *= S; for (const k of L) { r -= KIND[k].w; if (r < 0) return k; } return L[0]; };
  const AG = new Map(); /* כל מי שנמצא כרגע ברשימה (עם או בלי גוף) */
  const mk = (key, kind, sd, nid, x, z, ex) => { let a = AG.get(key); if (!a) { a = Object.assign({ key, kind, K: KIND[kind], sd, nid, x, z, body: null, look: 0, fl: 0, h: h3(sd, 77 + (ex && ex.gk || 0)) }, ex); if (a.K.bike && a.K.n > 1) { a.gk = 0; a.gn = a.K.n; a.gid = key; } AG.set(key, a); } a.seen = tick; return a; };
  let tick = 0;
  const wxK = K => { const s = E; return lerp(1, K.wet, ss(.03, .3, s.rain)) * lerp(1, .35, ss(.4, .95, s.rain)) * lerp(1, .75, s.fog) * lerp(1, .6, ss(.6, .95, s.wind)); };
  let E = { h: 12, rain: 0, fog: 0, wind: .2, night: 0 }, DW = 0;
  const scan = o => {
    tick++; const N = nets(), h = E.h; DW = Math.floor(now() / day()) % 7; const we = DW === 6 ? { walk: 1.1, bike: 1.35 } : DW === 5 ? { walk: 1.1, bike: 1.2 } : { walk: 1, bike: 1 };
    for (const [net, S, R, L, n] of [['walk', CS, 1, WK, 14], ['b', CB, 1, BK, 24]]) {
      const ci = Math.floor(o.x / S), cj = Math.floor(o.z / S);
      for (let i = ci - R - (net === 'walk' ? 1 : 0); i <= ci + R + (net === 'walk' ? 1 : 0); i++) for (let j = cj - R - (net === 'walk' ? 1 : 0); j <= cj + R + (net === 'walk' ? 1 : 0); j++) for (let k = 0; k < n; k++) {
        const sd = 1 + Math.floor(h3(i * 7919 + k, j * 104729, net === 'walk' ? 3 : 4) * 1e9), kind = net === 'walk' ? pick(L, WS, h3(sd, 1)) : pick(L, L.reduce((s, q) => s + KIND[q].w, 0), h3(sd, 1)), K = KIND[kind], G = N[K.net].G.get(i + ':' + j); if (!G || net === 'walk' && G.length < 3 + k) continue;
        const nid = G[Math.floor(h3(sd, 2) * G.length)], p = N[K.net].P[nid], pd = hyp(p[0] - o.x, p[1] - o.z); if (pd > (net === 'walk' ? 130 + K.len * .62 : 190 + K.len * .6)) continue; const c = curve(K.c, h + (h3(sd, 3) - .5) * .8) * wxK(K) * act(p[0], p[1]) * (K.bike ? we.bike : we.walk); if (h3(sd, 4) > c) continue; mk(net + i + ':' + j + ':' + k, kind, sd, nid, p[0], p[1]);
      }
    }
    evScan(o); for (const [k, a] of AG) if (a.seen !== tick && !a.body) { AG.delete(k); LIVEKEY.delete(k); }
  };

  /* ---------- אירועים שקורים מעצמם ----------
     every = אורך חלון בשניות, p = סיכוי בחלון, c = לפי שעה, mk(slot, sd) = מי משתתף. אותו לוח אצל כל השחקנים. נכון להיום הם רק חלק מהנוף; משימות יכולות לקרוא ל-LIV.events() */
  const EVT = []; LIV.addEvent = d => { EVT.push(d); return d; };
  const areas = t => (A.MAP.C.areas || []).filter(a => a.t === t).map(a => { let x = 0, z = 0; for (const p of a.p) { x += p[0]; z += p[1]; } return { x: x / a.p.length, z: z / a.p.length, p: a.p }; });
  const nodesOf = (net, f) => { const N = nets()[net], o = []; N.E.forEach((e, i) => { if (e.length > 1 && e.some(q => f(q[1]))) o.push(i); }); return o; };
  let NCACHE = {}; const evNode = (id, net, f, sd) => { const C = NCACHE[id] || (NCACHE[id] = nodesOf(net, f)); return C.length ? C[Math.floor(h3(sd, 21) * C.length)] : -1; };
  const grp = (net, kind, n, gap, f) => (s, sd, id) => { const nid = evNode(id, net, f, sd); if (nid < 0) return null; const p = nets()[net].P[nid]; return { x: p[0], z: p[1], r: 500, L: Array.from({ length: n }, (_, k) => ({ kind, nid, sd, k, gap })) }; };
  LIV.addEvent({ id: 'mtbRide', n: 'רכיבת קבוצה בשבילים', every: 420, p: .75, sites: 5, c: C24(0, 0, 5, 0, 6, .7, 8, 1, 11, .4, 15, .9, 18, .6, 19, 0), mk: grp('mtb', 'mtb', 4, 1.7, r => r.t === 'path' || r.t === 'track') });
  LIV.addEvent({ id: 'peloton', n: 'קבוצת רוכבי כביש', every: 480, p: .7, sites: 3, c: C24(0, 0, 4, 0, 5, .8, 7, 1, 10, .2, 16, .5, 19, 0), mk: grp('bike', 'road', 3, .55, r => /secondary|tertiary|cycleway/.test(r.t)) });
  LIV.addEvent({ id: 'hike', n: 'קבוצת מטיילים', every: 600, p: .6, sites: 4, c: C24(0, 0, 6, 0, 7, .5, 9, 1, 13, .5, 16, .8, 18, 0), mk: grp('walk', 'walk', 6, 1.15, r => r.t === 'path' || r.t === 'footway' && !r.sty) });
  LIV.addEvent({ id: 'run', n: 'קבוצת ריצה', every: 420, p: .7, sites: 4, c: C24(0, 0, 4, 0, 5, .5, 7, .8, 9, 0, 17, .5, 19, 1, 21, .3, 22, 0), mk: grp('walk', 'jog', 5, .62, r => r.t === 'footway' || r.t === 'pedestrian') });
  LIV.addEvent({ id: 'ball', n: 'כדורגל במגרש', every: 600, p: .85, sites: 0, c: C24(0, 0, 8, 0, 9, .2, 13, .5, 15, .9, 19, .9, 21, .4, 22, 0), area: 'pitch', dry: 1 });
  KIND.watch = { v: [1, 1], c: C24(0, 1), wet: 1, net: 'walk', stay: 1, len: 1, n: 3, w: 0 };
  LIV.addEvent({ id: 'dogs', n: 'מפגש כלבים', every: 600, p: .9, sites: 0, c: C24(0, 0, 5, 0, 6, .7, 8, .8, 10, .2, 17, .9, 20, .8, 22, .1), area: 'dog_park', dry: 1 });
  let EVL = [], evT = 0;
  /* מה קורה עכשיו בעיר: [{id, n, x, z, L}] */
  const evNow = () => { const s = now(), out = []; for (const d of EVT) { const w = Math.floor(s / d.every), u = s - w * d.every, c = curve(d.c, E.h) * (d.dry ? 1 - ss(.02, .15, E.rain) : lerp(1, .25, ss(.1, .5, E.rain))); const put = (k, q) => { const sd = 1 + Math.floor(h3(w, k * 31 + d.id.length * 977 + d.id.charCodeAt(0), 9) * 1e9); if (h3(sd, 30) > d.p * c) return; const e = q || d.mk(w, sd, d.id); if (e) out.push(Object.assign({ id: d.id, n: d.n, key: d.id + w + ':' + k, sd, u, left: d.every - u }, e)); }; if (d.area) areaL(d.area).forEach((a, k) => put(k, { x: a.x, z: a.z, r: 60, p: a.p, L: [] })); else for (let k = 0; k < d.sites; k++) put(k); } return out; };
  let ARC = {}; const areaL = t => ARC[t] || (ARC[t] = areas(t));
  LIV.events = () => EVL;
  const evScan = o => { if (!(evT++ % 6)) { const N = evNow(), old = new Map(EVL.map(e => [e.key, e])); EVL = N.map(e => old.has(e.key) ? Object.assign(old.get(e.key), { u: e.u, left: e.left }) : e); } for (const e of EVL) { if (hyp(e.x - o.x, e.z - o.z) > e.r + 260) continue; if (e.id === 'dogs' && hyp(e.x - o.x, e.z - o.z) < 150) { if (e.sp === undefined) { const L = []; for (let k = 0; k < 24 && L.length < 3; k++) { const an = k * 2.4, r = 1.1 + k * .22, x = e.x + Math.cos(an) * r, z = e.z + Math.sin(an) * r; if (!A.pip(e.p, x, z) || L.some(q => hyp(q.x - x, q.z - z) < .8)) continue; const y = stand(x, z, null, 0, .35); if (y !== null) L.push({ x, z, y, h: y, psi: psiTo(e.x - x, e.z - z) + (h3(k, 3) - .5) }); } e.sp = L.length > 1 ? L : 0; } if (e.sp) { const a = mk(e.key, 'watch', e.sd, 0, e.x, e.z); if (!a.R) { a.R = 1; a.spots = e.sp; a.spot = e.sp[0]; } } } for (const q of e.L) mk(e.key + '.' + q.k, q.kind, e.sd, q.nid, e.x, e.z, { ev: e.key, rk: e.key, gid: e.key, gk: q.k, gn: e.L.length }); } };
  /* קבוצה חולקת מסלול אחד: רק הראשון בונה אותו */
  const routeOf = a => { if (!a.rk) return route(a); const l = { key: a.rk, kind: a.kind, gn: a.gn, K: a.K, sd: a.sd, nid: a.nid, x: a.x, z: a.z }; return route(l); };

  /* ---------- גופים ---------- */
  let B = null; const _p = {}, _q = {}, _c = {}, _f = {}, M4 = new THREE.Matrix4(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), EU = new THREE.Euler();
  const POOL = [[28, 6, 5], [23, 5, 4], [16, 3, 3], [10, 2, 2], [30, 7, 5]]; /* הולכי רגל, רוכבי הרים, רוכבי עיר – לפי רמת האיכות */
  const pool = () => POOL[A.QUAL.ultra ? 4 : clamp(A.QUAL.lvl | 0, 0, 3)];
  const JC = ['#c8552c', '#2f6f9f', '#7d8a3a', '#8a3f6b', '#3b3f46', '#c9a23a', '#2f7d5c'], MB = ['trance', 'capra', 'fox', 'meta', 'process', 'spectral', 'nomad'], CB4 = ['talon', 'kaktus', 'spark', 'avalanche', 'kaktus'];
  /* הקמה: פעם אחת בכל בניית עולם, אחרי ההקפאה ולפני קומפילציית השיידרים */
  let first = 1, on = false;
  LIV.attach = async (W, LD) => {
    B = null; on = false; if (!A.PEO || !A.PEO.c || A.MAP.id !== 'city' || A.inStory() || LIV.dis) return; const sc = W.scene, t0 = performance.now(), w = [], bk = []; RT.clear(); AG.clear(); LIVEKEY.clear(); queue.length = 0; job = null; POST = null; NCACHE = {}; ARC = {}; evT = 0; EVL = [];
    /* הולכי הרגל שהיו פזורים בכל העיר (loop 'f…') הופכים למאגר סביב הרוכב. בסטורי הם חוזרים למסלול הישן */
    for (const p of W.people) if (/^f\d/.test(p.route) && !p.kid) { p.liv = 1; p.ox = p.x; p.oz = p.z; w.push({ p, h: p.p, kid: 0, a: null }); }
    const R1 = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4711); if (LD) await LD();
    for (let i = 0; i < 5; i++) { const h = A.makeHuman(R1, true); h.g.userData.dyn = 1; h.g.visible = false; sc.add(h.g); const p = { p: h, route: 'k', x: 1e6, z: 1e6, liv: 1, wi: i }; W.people.push(p); w.push({ p, h, kid: 1, a: null }); } if (LD) await LD();
    const HR = A.HU && A.HU.ready; for (let i = 0; i < 7; i++) { const lk = HR ? A.LK.mtb(i * 13 + 5, JC[i]) : null, g = A.spawnGhost(A.BIKES.find(q => q.id === MB[i]) || A.BIKES[3], JC[i], null, sc, lk); bk.push({ t: 2, g: g.g, bm: g.bm, rd: g.rd, dz: g.dz, a: null }); g.g.visible = false; if (LD) await LD(); }
    for (let i = 0; i < 5; i++) { if (HR) { const rd = i % 2, lk = rd ? A.LK.road(i * 7 + 2) : A.LK.full(i * 11 + 4), g = A.spawnGhost(rd ? A.LK.roadBike(i >> 1) : A.BIKES.find(q => q.id === CB4[i]) || A.BIKES[0], lk.jc || '#8b8d8a', null, sc, lk); g.g.visible = false; bk.push({ t: 1, g: g.g, bm: g.bm, rd: g.rd, dz: g.dz, a: null, road: rd }); } else if (i < 4) bk.push(cyc(A.BIKES.find(q => q.id === CB4[i]) || A.BIKES[0], R1, i, sc)); if (LD) await LD(); }
    for (const b of bk) { b.g.userData.dyn = 1; b.rec = { g: b.g, mute: 1, liv: 1 }; b.g.position.set(1e6, 0, 1e6); W.riders.push(b.rec); }
    B = { W, sc, w, bk, um: umbrellas(sc), ls: leashes(sc) }; if (LIV.wild) await LIV.wild.attach(W, LD); LIV.ms = Math.round(performance.now() - t0); first = 1;
  };
  /* רוכב עיר/כביש: דמות רגילה עם קסדת אופניים, יושבת על אופניים אמיתיים */
  let HELM = null; const helm = () => { if (HELM) return HELM; const g = new THREE.SphereGeometry(1, 18, 10, 0, TAU, 0, Math.PI * .56), P = g.attributes.position, C = []; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const rib = abs(x) < .16 || abs(abs(x) - .55) < .13 ? 1 : .9; z *= 1 + .12 * (z < 0 ? 1 : .4); P.setXYZ(i, x * .098 * rib, y * .105 * (rib * .3 + .7) + .012 * (z > 0 ? 1 : -.4), z * .128); const d = rib < 1 && y > .15 ? .22 : 1; C.push(d, d, d); } g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); g.userData.keep = 1; return HELM = g; };
  const cyc = (BK_, R1, i, sc) => {
    const g = new THREE.Group(), bm = A.makeBike(BK_), h = A.makeHuman(R1, false, { id: ['m2', 'f1', 'm5', 'f3'][i], track: 0, sh: ['#2f6fa8', '#c23f52', '#d8d4c8', '#3c8a5a'][i], pa: ['#17181b', '#17181b', '#2b3140', '#17181b'][i], so: '#d5d3cc' }); for (const q of h.g.userData.lod) { const n = h.gripA || (h.gripA = A.handCurl(A.PEO.c[['m2', 'f1', 'm5', 'f3'][i]], 2.5, 1)); q.setAttribute('position', n.position); q.setAttribute('normal', n.normal); } g.add(bm.group); const root = new THREE.Group(); root.rotation.y = Math.PI / 2; root.add(h.g); h.g.scale.setScalar(1); g.add(root); sc.add(g);
    const each = new Set(); bm.group.traverse(o => { if (o.isMesh && o.geometry.type === 'TorusGeometry') each.add(o); }); const dz = bm.group.userData.dz = A.DIRT.attach(bm, A.DIRT.make('npc_' + i)); A.bakeActor(bm.group, each);
    const hm = new THREE.Mesh(helm(), new THREE.MeshStandardMaterial({ color: ['#b9bcc0', '#c23f52', '#2c3036', '#cfa23a'][i], roughness: .35, vertexColors: true })); hm.position.set(0, .115, .018); hm.rotation.x = -.06; hm.castShadow = true; h.bn.head.add(hm); g.visible = false;
    const J = n => h.bn[n].position; const L = { th: J('snR').length(), sn: J('ftR').length(), ua: J('faR').length(), fa: J('hdR').length(), hip: J('thR').clone(), pel: J('pelvis').clone(), sh: J('spine').y + J('chest').y + J('uaR').y, shz: J('uaR').z };
    const gp = A.riderPose('', 0, 0, 0).hR; return { t: 1, g, bm, h, dz, L, a: null, road: i % 2, gx: gp.x, gy: gp.y };
  };
  /* הרצועות מצוירות כמה ס"מ מעל הפיזיקה, ולכן גם הדיירים מורמים */
  const lift = (b, dt) => { const n = b.lfn = (b.lfn || 0) + 1; if (b.lft === undefined || n % 9 === 0) b.lft = A.vLift ? A.vLift(b.x, b.z) : 0; b.lf = b.lf === undefined || abs(b.lft - b.lf) > .3 ? b.lft : b.lf + (b.lft - b.lf) * Math.min(1, dt * 8); };
  /* ישיבה על האופניים: שתי זרועות IK במישור (קדימה, למעלה). חיובי בברך = כיפוף */
  const seat = (b, crank, o) => {
    const h = b.h, L = b.L, bn = h.bn, low = o.low, hx = -.262 + (o.st ? .09 : 0), hy = .475 + (o.st ? .1 : 0), ln = lerp(.62, .95, low) - (o.st ? .1 : 0); h.g.position.set(0, 0, 0); h.g.rotation.set(0, 0, 0);
    h.body.position.set(0, hy - L.pel.y, hx - L.pel.z); h.body.rotation.set(0, 0, 0); bn.pelvis.rotation.set(ln * .45, 0, 0); bn.spine.rotation.set(ln * .35, 0, 0); bn.chest.rotation.set(ln * .2, 0, 0); bn.neck.rotation.x = -ln * .3; bn.head.rotation.set(-ln * .55 + (o.hx || 0), o.hy || 0, 0);
    const leg = (l, px, py, ft) => { const y0 = L.hip.y, z0 = L.hip.z, c = Math.cos(ln * .45), s = Math.sin(ln * .45), HY = hy + y0 * c - z0 * s, HX = hx + y0 * s + z0 * c, dx = px - .085 - HX, dy = py + .1 - HY; let D = clamp(hyp(dx, dy), .2, (L.th + L.sn) * .995); const f = Math.atan2(dx, -dy), a = Math.acos(clamp((L.th * L.th + D * D - L.sn * L.sn) / (2 * L.th * D), -1, 1)), k = Math.PI - Math.acos(clamp((L.th * L.th + L.sn * L.sn - D * D) / (2 * L.th * L.sn), -1, 1)), t = -(f + a); l.rotation.set(t - ln * .45, 0, ft); l.userData.knee.rotation.set(k, 0, 0); l.userData.foot.rotation.set(-(t + k) + .12, 0, 0); };
    const c = Math.cos(crank) * .17, d = -Math.sin(crank) * .17, F = o.foot || 0; leg(h.legs[0], -.04 + c, -.22 + d, 0); leg(h.legs[1], lerp(-.04 - c, .06, F), lerp(-.22 - d, -.53, F), F * .32);
    /* ידיים: IK תלת-ממדי עד לגריפ. הגו מתכופף רק קדימה, לכן מיקום הכתף מחושב בסיבובים במישור */
    let py = hy, pz = hx, an = 0; for (const [n, k] of [['spine', .45], ['chest', .35], [null, .2]]) { an += ln * k; if (n) { const q = bn[n].position, c1 = Math.cos(an), s1 = Math.sin(an); py += q.y * c1 - q.z * s1; pz += q.y * s1 + q.z * c1; } }
    const c1 = Math.cos(ln), s1 = Math.sin(ln); for (const [i, a] of h.arms.entries()) { const up = i === 0 ? o.wave || 0 : 0, u = a.position, SY = py + u.y * c1 - u.z * s1, SZ = pz + u.y * s1 + u.z * c1, sg = Math.sign(u.x) || 1; let X = sg * (o.gz || .322) - u.x, Y = o.gy + .055 - SY, Z = o.gx - .06 - SZ; let D = Math.hypot(X, Y, Z); const mx = (L.ua + L.fa) * .985; if (D > mx) { X *= mx / D; Y *= mx / D; Z *= mx / D; D = mx; }
      const p1 = a.userData.el.position, p2 = (i ? bn.hdL : bn.hdR).position; let lo = 0, hi = 2.9, k = 0; for (let n = 0; n < 9; n++) { k = (lo + hi) / 2; const c = Math.cos(k), s = Math.sin(k); V.set(p1.x + p2.x, p1.y + p2.y * c + p2.z * s, p1.z - p2.y * s + p2.z * c); if (V.length() > D) lo = k; else hi = k; } V.normalize(); V2.set(X, Y * c1 + Z * s1, -Y * s1 + Z * c1).normalize(); Q1.setFromUnitVectors(V, V2); Q2.setFromAxisAngle(V2, sg * (o.tw === undefined ? -.5 : o.tw)); a.quaternion.copy(Q2.multiply(Q1)); a.userData.el.rotation.set(-k, -sg * .6, 0); (i ? bn.hdL : bn.hdR).rotation.set(o.hr || 0, -sg * .75, 0); if (up) { a.rotation.set(-2.7, 0, -sg * .25); a.userData.el.rotation.set(-.35, 0, 0); } }
  };
  LIV.seat = seat;
  /* מקום כף היד עכשיו, לפי שרשרת העצמות עצמה (מטריצת העולם היא מהציור הקודם) */
  const _h = [0, 0, 0], _hv = new THREE.Vector3(); const hand = LIV.hand = (b, n) => { _hv.set(0, -.08, 0); for (let q = b.h.bn[n]; q; q = q.parent) { _hv.multiply(q.scale).applyQuaternion(q.quaternion).add(q.position); if (q === b.h.g) break; } _h[0] = _hv.x; _h[1] = _hv.y; _h[2] = _hv.z; return _h; };

  const umbrellas = sc => { const g = new THREE.SphereGeometry(.56, 16, 5, 0, TAU, 0, Math.PI * .36).translate(0, -.42, 0), s = new THREE.CylinderGeometry(.008, .008, .86, 5).translate(0, -.36, 0), q = A.mergeGeo([g, s]), P = q.attributes.position, C = []; for (let i = 0; i < P.count; i++) { const st = i >= g.attributes.position.count; C.push(...(st ? [.12, .12, .13] : [1, 1, 1])); } q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const m = new THREE.InstancedMesh(q, new THREE.MeshStandardMaterial({ roughness: .6, vertexColors: true, side: THREE.DoubleSide }), 28); m.frustumCulled = false; m.castShadow = true; m.count = 0; m.visible = false; m.userData.dyn = 1; const c = new THREE.Color(); ['#20242c', '#7a1f2c', '#23415f', '#2b2b2e', '#b58a2c', '#3f6a55', '#8a3f6b'].forEach((k, i) => { for (let j = i; j < 28; j += 7) m.setColorAt(j, c.set(k)); }); sc.add(m); return m; };
  const leashes = sc => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 6 * 3), 3).setUsage(THREE.DynamicDrawUsage)); const m = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#2a2a2c' })); m.frustumCulled = false; m.visible = false; m.userData.dyn = 1; sc.add(m); return m; };

  /* ---------- מקום לדייר, תגובה לשחקן, ותנועה ---------- */
  PL = { x: 0, z: 0, vx: 0, vz: 0, v: 0, fx: 0, fz: 1, y: 0 };
  /* מכונית שתגיע למעבר בקרוב? */
  const carNear = (x, z) => { for (const v of B.W.vehicles || []) { if (!v.on) continue; const p = v.g.position, dx = x - p.x, dz = z - p.z, d = hyp(dx, dz); if (d > 44 || v.spd < 1.2) continue; const fx = v.fx, fz = v.fz, al = dx * fx + dz * fz; if (al > 1 && abs(-dx * fz + dz * fx) < 3 && al / v.spd < 4.4) return true; } return false; };
  /* מהלך של הולך רגל: רודף אחרי המקום שלו בלוח, מתאים צעד לחבר שלו, עוצר בשפת הכביש, וזז הצידה מכל מה שבא מולו */
  const WP = { cu: .3, vm: 1.9, brk: 1.7, eb: 3.2, acc: 1.1 }, JP = { cu: .15, vm: 3, brk: 2.2, eb: 3.6, acc: 1.4 };
  /* מישהו רוכב לכיוון שלי? [זמן עד המפגש, מרחק, צד] */
  const threat = (b, ex, ez, wx, wz, lim, rad) => { const v2 = wx * wx + wz * wz; if (v2 < 1) return null; const tc = -(ex * wx + ez * wz) / v2; if (tc < .02 || tc > lim) return null; const mx = ex + wx * tc, mz = ez + wz * tc, dm = hyp(mx, mz); return dm < rad ? [tc, dm, mx, mz] : null; };
  const senseW = (a, b, p) => {
    const dx = p.dx, dz = p.dz, rx = -dz, rz = dx, vx = dx * b.sv, vz = dz * b.sv; let cap = 99, dw = 0, hot = 0, who = null; const al0 = a.h < .16 ? 1.25 : b.kid ? 1.5 : a.kind === 'elder' ? 1.7 : 2.3; /* כמה הוא ער */
    for (const q of ACT) { if (q === b || !q.a || q.fresh || q.a === a || q.mg === b.mg) continue; const ex = q.x - b.x, ez = q.z - b.z; if (abs(ex) + abs(ez) > 20) continue; if (q.t) { if (q.v < 1.6) { /* רוכב שעומד מולי ורוצה לעבור */ const l = hyp(ex, ez), s = Math.sin(q.psi), c = -Math.cos(q.psi); if (q.st || l > 3.4 || (-ex * s - ez * c) / (l || 1) < .8) continue; hot = hot || 2; dw = dw || ((ex * rx + ez * rz) > 0 ? -1 : 1) * 1.1; who = q; continue; } const f = threat(b, ex, ez, Math.sin(q.psi) * q.v - vx, -Math.cos(q.psi) * q.v - vz, al0, 1.15); if (f && f[0] < (hot || 9)) { hot = f[0]; dw = (f[2] * rx + f[3] * rz) > 0 ? -.9 : .9; who = q; if (f[0] < .9) cap = .4; } continue; }
      if (a.ev && q.a.ev === a.ev) { const al = ex * dx + ez * dz, la = abs(ex * rx + ez * rz); if (al > .1 && al < 1.15 && la < .45) cap = Math.min(cap, Math.max(.2, q.v * .85)); continue; } const al = ex * dx + ez * dz, la = ex * rx + ez * rz; if (al < .1 || al > 3.4 || abs(la) > .72) continue; if (!hot) dw = la > .05 || abs(la) <= .05 && a.h > .5 ? -.7 : .7; if (al < .8) cap = Math.min(cap, .25); }
    /* רכב שעומד בדרך: עוקפים מלפנים או מאחור. רכב שזז: מחכים */
    for (const c of B.W.vehicles || []) { if (!c.on) continue; const g = c.g.position, ex = g.x - b.x, ez = g.z - b.z; if (abs(ex) + abs(ez) > 11) continue; const al = ex * dx + ez * dz, la = ex * rx + ez * rz, d1 = abs(c.fx * dx + c.fz * dz), d2 = Math.sqrt(Math.max(0, 1 - d1 * d1)), hl = c.T.len / 2, hw = c.T.wid / 2, ea = d1 * hl + d2 * hw, el = d2 * hl + d1 * hw + .4; if (al < -ea || al - ea > 1.5 + (c.spd > .4 ? 1 : 0) || abs(la) > el) continue; if (c.spd > .4) { if (al - ea > .1) cap = 0; continue; } const w0 = b.lat + la, L = w0 - el - .1, Rg = w0 + el + .1, s = abs(L - b.lat) < abs(Rg - b.lat) ? [L, Rg] : [Rg, L]; const w = s.find(q => abs(q) < 3.4 && BR.okLat(b, p, q, 1)); if (w !== undefined) { b.go = [w, now() + .8]; if (al - ea < .7) cap = Math.min(cap, .35); } else if (al - ea > .1) cap = 0; }
    cap = objW(b, p, dx, dz, rx, rz, cap);
    for (const q of SYN.peers()) { const ex = q.x - b.x, ez = q.z - b.z; if (abs(ex) + abs(ez) > 26 || abs(q.y - .556 - b.y) > 2.2) continue; const f = threat(b, ex, ez, q.vx - vx, q.vz - vz, al0, 1.3); if (f && f[0] < (hot || 9)) { hot = f[0]; dw = (f[2] * rx + f[3] * rz) > 0 ? -1.1 : 1.1; who = q; if (f[0] < 1) cap = .3; } }
    b.cap = cap; b.dw = dw; b.hot = hot; b.who = who;
  };
  /* רעש או התרסקות קרובה: מי ששומע מסתובב להסתכל, מי שממש ליד נבהל, וציפורים בורחות. k = כמה חזק (0–1) */
  let alT = -9; LIV.alarm = (x, z, r, k) => { const t = now(); if (!on || k < .8 && t - alT < 1.2) return; alT = t;
    for (const b of ACT) { if (!b.a || b.fresh) continue; const d = hyp(b.x - x, b.z - z); if (d > r * (b.t ? .7 : 1)) continue; const a = b.a, q = k * (1 - d / r); if (h3(a.sd, Math.floor(t)) > .35 + q * 1.4) continue; a.look = Math.max(a.look || 0, 1 + 1.8 * q + a.h * .6); if (!b.t && q > .55 && d < 6 && !(a.fl > 0) && a.h < .8) a.fl = 1; }
    if (LIV.wild && LIV.wild.scareAt) LIV.wild.scareAt(x, z, r * (.5 + .5 * k)); };
  const _ob = []; /* חפץ גדול על המדרכה (פח, קרטון, קונוס): עוקפים מהצד הקרוב */
  const objW = (b, p, dx, dz, rx, rz, cap) => { if (!A.IA || !A.IA.obst || b.D > 45) return cap; for (const q of A.IA.obst(b.x, b.z, 3, _ob)) { const ex = q.x - b.x, ez = q.z - b.z, al = ex * dx + ez * dz, la = ex * rx + ez * rz, w = q.rw + .32; if (al < .05 || al > 2.7 || abs(la) > w || abs(q.y - b.y) > 1.4) continue; const w0 = b.lat + la, L = w0 - w - .04, Rg = w0 + w + .04, s = abs(L - b.lat) < abs(Rg - b.lat) ? [L, Rg] : [Rg, L], g = s.find(v => abs(v) < 2.6 && BR.okLat(b, p, v, 1)); if (g !== undefined) { b.go = [g, now() + .7]; if (al < q.rw + .5) cap = Math.min(cap, .5); } } return cap; };
  const stepWalk = (a, b, dt) => {
    const R = a.R, K = a.K, ld = b.mate0, q = BR.target(a, R, b), n = R.n - 1; let ct = q.c, vt = q.v, st = q.st; const ns = q.ns;
    if (b.fresh) { b.pw = undefined; b.c = ((ct % R.L) + R.L) % R.L; b.sv = vt; b.lat = 0; b.lv = 0; b.cap = 99; b.dw = b.hot = 0; b.who = null; b.sn = 0; b.err = 0; b.ang = 0; b.nm = 0; }
    if (ld && ld.c !== undefined && ld !== b) { { const w = 1 - ss(.24, .5, b.pw ?? R.W[clamp(q.i | 0, 0, n)]); b.nar = b.fresh ? w : (b.nar || 0) + (w - (b.nar || 0)) * Math.min(1, dt * 1.5); } ct = ld.c - (b.a.gk > 1 ? .5 : 0) - b.nar * .52 * b.a.gk; vt = ld.sv; st = ld.st; }
    BR.place(R, b.c, b.lat, _p, 0); const p = _p, wm = b.pw = p.w; if (b.fresh) { if (ld && ld !== b) { b.c = ((ct % R.L) + R.L) % R.L; BR.place(R, b.c, b.lat, _p, 0); } b.x = p.x; b.z = p.z; b.y = p.h; b.psi = psiTo(p.dx, p.dz); b.v = vt; } const rx = -p.dz, rz = p.dx, ex = PL.x - b.x, ez = PL.z - b.z, D = b.D = hyp(ex, ez);
    if ((b.sn -= dt) <= 0) { b.sn = D < 40 ? .1 : .3; senseW(a, b, p); }
    let cap = b.cap, dodge = b.dw, rate = b.hot ? 1.5 : .8, near = 0;
    /* השחקן מתקרב: זזים מהקו שלו ומסתכלים. מי שבטלפון שם לב מאוחר */
    if (D < 28 && PL.v > 1.4 && abs(PL.y - b.y) < 2.2) { const f = threat(b, ex, ez, PL.vx - p.dx * b.sv, PL.vz - p.dz * b.sv, a.h < .16 ? 1.35 : a.kind === 'elder' ? 1.8 : 2.2, 1.5); if (f) { near = 1; const [tc, dm, mx, mz] = f, side = (mx * rx + mz * rz) > 0 ? -1 : 1; if (!b.ds) b.ds = side; dodge = b.ds * 1.2; rate = 2.1; a.look = 1.6; if (tc < 1.1) cap = Math.min(cap, .3); if (tc < .5 && dm < 1 && PL.v > 4.5 && !a.fl && a.h < .75) a.fl = 1; if (D < 1.9 && PL.v > 5) b.nm = 1; } else if (!a.look && D < 11 && PL.v > 3 && h3(a.sd, Math.floor(now() / 9)) < .45) a.look = 1.4; }
    if (!near) { b.ds = 0; /* עברו לו קרוב מדי: מסתובב ומעיר */ if (b.nm && D > 2.5) { b.nm = 0; if (a.h > .3 && a.h < .8 && !b.kid) { b.ang = 2.6; a.look = 2.6; } } } if (b.ang > 0) { b.ang -= dt; cap = 0; }
    if (A.G && A.G.dead && D < 16) { a.look = 1.2; if (D < 9) cap = Math.min(cap, .3); }
    /* ממתינים לחבר שנשאר מאחור */ if (!ld && b.mates) for (const m of b.mates) if (m !== b && m.a && m.err > .9) cap = Math.min(cap, vt * .55);
    /* חציית כביש */
    b.wait = 0; if (!st && !(p.f & 1)) { BR.pt(R, p.i + p.d * .9, _c); if (_c.f & 1) { if ((b.cx = (b.cx || 0) + dt) < 11 && (ld ? ld.wait : carNear(_c.x + p.dx * 2, _c.z + p.dz * 2))) { cap = 0; b.wait = 1; b.wx = _c.x + p.dx * 1.8; b.wz = _c.z + p.dz * 1.8; } } else b.cx = 0; }
    if (a.fl > 0) { a.fl = Math.max(.0001, a.fl - dt / 1.1); cap = 0; if (a.fl < .01) a.fl = 0; } a.look = Math.max(0, (a.look || 0) - dt);
    /* צד: ימינה לכיוון ההליכה, זוג זה לצד זה, ובעצירה יוצאים מהדרך */
    const keep = K.stay ? 0 : Math.min(wm, .55) * (wm > .5 ? 1 : .2); let want = b.a.off ? b.a.off * Math.min(1, wm / .5) + keep * .3 : a.gn > 1 ? b.gl || (a.gk % 2 ? -.3 : .3) * Math.min(1, wm) : keep + (a.h - .5) * .3; if (ns < 2.2) want = wm * (h3(a.sd, 71) < .5 ? -1 : 1) * .95 + (b.a.off || 0) * .8; if (dodge) want = want * .3 + dodge;
    if (abs(want) > wm + .05) { if ((b.n = (b.n || 0) + 1) % 4 === 1 || b.lw !== Math.sign(want)) { b.lw = Math.sign(want); b.lok = BR.okLat(b, p, want, 0); if (!b.lok && near) b.ds = -b.ds; } if (!b.lok) want = clamp(want, -wm, wm); } want = clamp(want, -1.6, 1.6); if (b.go) { if (b.go[1] > now()) { want = b.go[0]; rate = 1.3; } else b.go = null; }
    BR.track(b, R, ct, vt, dt, a.kind === 'jog' ? JP : WP, cap); BR.latStep(b, want, dt, rate); BR.place(R, b.c, b.lat, p, 0); b.x = p.x; b.z = p.z; const vx = p.dx * b.sv - p.dz * b.lv, vz = p.dz * b.sv + p.dx * b.lv, v = hyp(vx, vz); b.v += (v - b.v) * Math.min(1, dt * 9); b.st = st && b.sv < .1 ? 1 : 0; b.hd = [p.dx, p.dz];
    /* לאן פונים: כיוון ההליכה; בעצירה אל החבר, ומי שנבהל או כועס אל השחקן */
    let ps = b.v > .3 && !(b.hot && b.sv < .4) ? psiTo(vx, vz) : b.st ? psiTo(p.dx, p.dz) + (a.h - .5) * 2.4 : b.psi; if (b.st && b.mates) { let mx = 0, mz = 0, k = 0; for (const m of b.mates) if (m !== b) { mx += m.x; mz += m.z; k++; } if (k) ps = psiTo(mx / k - b.x, mz / k - b.z); } if (a.fl > 0 && a.fl < .75 || b.ang > 0 && b.v < .5) ps = psiTo(ex, ez); const e = wrap(ps - b.psi); b.psi += clamp(e * Math.min(1, dt * (b.st ? 2.6 : 6)), -4.2 * dt, 4.2 * dt); b.fresh = 0; return near;
  };
  const walker = (b, dt, seen) => {
    const a = b.a, h = b.h, p = b.p, K = a.K; if (K.stay) { b.v = 0; const c = a.spot; b.x = c.x; b.z = c.z; b.D = hyp(PL.x - b.x, PL.z - b.z); if (b.D < 9 && PL.v > 2.5 && !a.look && h3(a.sd, b.ix, Math.floor(now() / 7)) < .4) a.look = 2; a.look = Math.max(0, a.look - dt); b.y = c.y; b.psi = c.psi; } else stepWalk(a, b, dt);
    p.x = b.x; p.z = b.z; const vis = seen(b.x, b.z, b.D), g = h.g; g.visible = g.matrixWorldAutoUpdate = vis; const jog = a.kind === 'jog';
    /* התנגשות אמיתית רק אם פוגעים בו בול במהירות */if (b.D < .5 && PL.v > 3.4 && abs(PL.y - b.y) < 1.2 && !b.hit) { const o = A.G; if (o.ground && !o.dead && !(o.inv > 0)) { b.hit = 3; a.fl = 1; A.crash('אופס! התנגשת במישהו', .5); } } if (b.hit) b.hit = Math.max(0, b.hit - dt);
    if (!vis) return; const D2 = dt;
    { const y = K.stay ? b.y : A.owH(b.x, b.z); b.y += clamp(y - b.y, -.6, .6) * (abs(y - b.y) > .8 && 0 ? 1 : Math.min(1, D2 * 11)); } const bk = g.userData.baked; if (bk) { bk.castShadow = b.D < 32; const L = g.userData.lod, q = L && L[b.D > 15 ? 1 : 0]; if (q && bk.geometry !== q) bk.geometry = q; }
    lift(b, dt); g.position.set(b.x, b.y + b.lf, b.z); g.rotation.set(0, Math.PI - b.psi, 0); const sp = b.v; h.anim(sp / 1.3 < .12 ? 0 : jog ? sp / 1.55 : sp / 1.3, D2); const bn = h.bn, ar = h.arms, lg = h.legs, T0 = now(), T = T0 + b.ix * 3.1;
    const hu = h.hu; if (jog && sp > 1.6 && !hu) { const s = Math.sin(h.ph), c = Math.cos(h.ph), k = ss(1.6, 2.4, sp); for (const [i, q] of [[0, 1], [1, -1]]) { lg[i].rotation.x = lerp(lg[i].rotation.x, s * q * .72 - .16, k); lg[i].userData.knee.rotation.x = lerp(lg[i].userData.knee.rotation.x, .28 + Math.max(0, -c * q) * 1.35, k); ar[i].rotation.x = lerp(ar[i].rotation.x, -s * q * .55 + .1, k); ar[i].userData.el.rotation.x = lerp(ar[i].userData.el.rotation.x, -1.55, k); } bn.spine.rotation.x += .1 * k; h.body.position.y += (abs(Math.cos(h.ph)) * .055 - .02) * k; }
    /* מה עושים כשעומדים: טלפון, שיחה, מתיחות */
    let hx = 0, hy = null; if (hu) { const q = Math.floor(T / 7 + b.ix * .37), r = h3(a.sd, q, 3), ph = a.h > .35 && a.K.n === 1 && (b.st || a.h > .8 && !K.dog && !jog); if (a.fl > 0) h.act('scare'); else if (b.ang > 0) h.act(a.h < .55 ? 'point' : 'hips'); else if (a.ch > 0) { a.ch -= D2; h.act(a.h < .5 ? 'cheer' : 'clap'); } else if (b.um) h.act('umb'); else if (K.dog) h.act('leash'); else if (K.stay || a.K.n > 1 && (b.st || b.mate)) { const sp1 = b.mates ? Math.floor(T0 / 2.6 + a.sd % 7) % b.mates.length === (b.a.gk || 0) && h3(a.sd, Math.floor(T0 / 2.6), 8) < (b.st ? .85 : .5) : Math.sin(T * .31 + b.ix * 2.1) > (K.stay || b.st ? .15 : .55); if (K.stay || b.st) { if (sp1) h.act('talk'); else h.act(r < .16 ? 'cross' : r < .3 ? 'pocket' : r < .4 ? 'hips' : r < .5 ? 'pocket1' : ''); hy = Math.sin(T * .43 + b.ix) * .38; } else if (sp1 && b.D < 25) h.act('talk'); } else if (b.st && jog) h.act(r < .5 ? 'stretch' : 'hips'); else if (ph) h.act(a.h > .92 ? 'ear' : a.h > .6 ? 'phone' : 'phone2'); else if (b.st) { h.act(r < .3 ? 'hip1' : r < .5 ? 'pocket1' : ''); hy = Math.sin(T * .5) * .7; } else if (a.h < .12 && !jog && !b.kid) h.act('pocket'); }
    else if (K.stay || a.K.n === 2 && b.st) { const tk = Math.sin(T * .31 + b.ix * 2.1), sp1 = Math.max(0, Math.sin(T * 2.3 + b.ix) * tk); ar[0].rotation.x = -.35 - sp1 * .5; ar[0].userData.el.rotation.x = -1.2 - sp1 * .45; if (a.h < .5) { ar[1].rotation.x = -.25; ar[1].userData.el.rotation.x = -1.35; } hy = Math.sin(T * .43 + b.ix) * .38; hx = Math.max(0, Math.sin(T * 1.6)) * .06 * (tk > 0 ? 1 : 0); }
    else if (b.st && jog) { const k = .5 + .5 * Math.sin(T * .5); ar[0].rotation.x = -2.6 * k; ar[0].userData.el.rotation.x = -.5; bn.spine.rotation.z += .16 * k; }
    else if ((b.st || a.h > .8 && !K.dog && !jog) && a.K.n === 1 && a.h > .35) { ar[0].rotation.x = -.62; ar[0].userData.el.rotation.x = -1.55; ar[0].rotation.z = .16; hx = .42; }
    else if (b.st) hy = Math.sin(T * .5) * .7;
    if (b.um && !hu) { ar[1].rotation.x = -.5; ar[1].userData.el.rotation.x = -1.75; ar[1].rotation.z = -.05; } if (K.dog && !hu) { ar[0].rotation.x = -.3 + Math.sin(T * 1.3) * .05; ar[0].userData.el.rotation.x = -.45; }
    if (a.K.n > 1 && !b.st && b.mate && h3(a.sd, Math.floor(T / 5)) < .6) hy = (b.a.gk || 0) === Math.floor(T0 / 5) % 2 ? 0 : (a.off > 0 ? -1 : 1) * .6 * (Math.sin(T * .8) > -.2 ? 1 : 0);
    if (a.look > 0 || b.wait || b.hot) { const w0 = !(a.look > 0) && b.who && b.hot ? b.who : PL, e = clamp(wrap(psiTo(w0.x - b.x, w0.z - b.z) - b.psi), -1.2, 1.2); hy = b.wait && a.look <= 0 ? Math.sin(T * 1.5) * .9 : -e; hx = 0; } b.hx = (b.hx || 0) + (hx - (b.hx || 0)) * Math.min(1, D2 * 5); b.hy = (b.hy || 0) + ((hy === null ? 0 : hy) - (b.hy || 0)) * Math.min(1, D2 * 6); bn.head.rotation.x += b.hx; bn.head.rotation.y += b.hy * .72; bn.chest.rotation.y += b.hy * .24;
    /* נבהל: גוף אחורה, ידיים עולות לרגע */if (a.fl > 0 && !hu) { const k = Math.sin(Math.min(1, a.fl * 1.6) * Math.PI) * .9; bn.spine.rotation.x -= .22 * k; for (const q of ar) { q.rotation.x -= .55 * k; q.userData.el.rotation.x -= .8 * k; } }
    /* מריעים אחרי טריק יפה לידם */if (a.ch > 0 && !hu) { a.ch -= D2; const k = Math.min(1, a.ch, 2.2 - a.ch > 0 ? 1 : 0); ar[0].rotation.x = lerp(ar[0].rotation.x, -2.75 + Math.sin(T * 11) * .18, k); ar[0].userData.el.rotation.x = lerp(ar[0].userData.el.rotation.x, -.3, k); }
  };
  LIV.trick = pts => { if (!B || pts < 150) return; let n = 0; for (const b of ACT) if (b.h && !b.t && b.D < 16 && b.a && !(b.a.cd > now()) && n < 2 && h3(b.a.sd, Math.floor(now() / 5)) < .5) { b.a.ch = 2; b.a.look = 2.6; b.a.cd = now() + 40; n++; } };

  const rider = (b, dt, seen) => {
    BR.step(b, dt); const dst = b.D; if (dst < .75 && PL.v + b.v > 3 && abs(PL.y - b.y) < 1.1 && !(b.air > .1) && !b.hit) { const o = A.G; if (o.ground && !o.dead && !(o.inv > 0)) { b.hit = 4; A.crash('התנגשת ברוכב אחר', .6); } } if (b.hit) b.hit = Math.max(0, b.hit - dt); BR.ride(b, dt, seen(b.x, b.z, dst));
  };

  /* ---------- כדורגל במגרש ---------- */
  let BALL = null; const ballGame = (o, dt, seen) => {
    const e = EVL.find(q => q.id === 'ball' && hyp(q.x - o.x, q.z - o.z) < 95), G = BALL; if (!e) { if (G) { G.m.visible = false; for (const b of G.K) { b.a = null; b.h.g.visible = false; b.p.x = 1e6; } BALL = null; } return; }
    if (!G || G.key !== e.key) { if (G) { G.m.visible = false; for (const b of G.K) { b.a = null; b.h.g.visible = false; b.p.x = 1e6; } } const K = B.w.filter(b => !b.a && (b.kid || 0)).slice(0, 4); if (K.length < 4) for (const b of B.w) if (K.length < 5 && !b.a && !b.kid) K.push(b); if (K.length < 3) return; if (!B.ball) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.11, 2), new THREE.MeshStandardMaterial({ color: '#c9c9c4', roughness: .5 })); m.castShadow = true; m.userData.dyn = 1; B.sc.add(m); B.ball = m; } B.ball.visible = true; const inP = (x, z) => A.pip(e.p, x, z) && stand(x, z, null, 0, .3) !== null, rp = () => { for (let i = 0; i < 14; i++) { const a = Math.random() * TAU, r = Math.random() * 14, x = e.x + Math.cos(a) * r, z = e.z + Math.sin(a) * r; if (inP(x, z)) return [x, z]; } return [e.x, e.z]; }; BALL = { key: e.key, K, m: B.ball, x: e.x, z: e.z, vx: 0, vz: 0, y: 0, vy: 0, rp, inP, t: 0 }; K.forEach((b, i) => { b.a = { key: e.key + i, kind: 'ball', K: KIND.jog, h: Math.random(), sd: i }; [b.x, b.z] = rp(); b.y = A.owH(b.x, b.z); b.v = 0; b.psi = i; b.tg = rp(); }); return; }
    G.t += dt; const f = Math.exp(-dt * .7); G.vx *= f; G.vz *= f; let nx = G.x + G.vx * dt, nz = G.z + G.vz * dt; if (!A.pip(e.p, nx, nz)) { G.vx *= -.5; G.vz *= -.5; const d = hyp(e.x - G.x, e.z - G.z) || 1; G.vx += (e.x - G.x) / d; G.vz += (e.z - G.z) / d; nx = G.x; nz = G.z; } G.x = nx; G.z = nz; G.vy -= 9.8 * dt; G.y += G.vy * dt; if (G.y < 0) { G.y = 0; G.vy = G.vy < -1 ? -G.vy * .5 : 0; } const gy = A.owH(G.x, G.z); G.m.position.set(G.x, gy + .11 + G.y, G.z); G.m.rotation.x += G.vz * dt * 9; G.m.rotation.z -= G.vx * dt * 9; if (hyp(PL.x - G.x, PL.z - G.z) < .6 && PL.v > 1) { G.vx = PL.vx * 1.2; G.vz = PL.vz * 1.2; G.vy = 1.5; }
    let c = null, cd = 1e9; for (const b of G.K) { const d = hyp(b.x - G.x, b.z - G.z); if (d < cd) { cd = d; c = b; } } for (const b of G.K) {
      let [tx, tz] = b.tg; if (b === c) { tx = G.x + G.vx * .35; tz = G.z + G.vz * .35; } const dx = tx - b.x, dz = tz - b.z, d = hyp(dx, dz), sp = b === c ? 3.6 : d > 6 ? 2.6 : 1.3; if (d < .7 && b !== c) { if (Math.random() < dt * .5) b.tg = G.rp(); } const pd = hyp(PL.x - b.x, PL.z - b.z), q = d > .4 ? sp : 0; b.v += (q - b.v) * Math.min(1, dt * 4); if (d > .05) { const e2 = wrap(psiTo(dx, dz) - b.psi); b.psi += e2 * Math.min(1, dt * 6); } else b.psi += wrap(psiTo(G.x - b.x, G.z - b.z) - b.psi) * Math.min(1, dt * 3);
      if (pd < 3 && PL.v > 2) { const s = (PL.fx * (b.z - PL.z) - PL.fz * (b.x - PL.x)) > 0 ? 1 : -1; b.x += -PL.fz * s * dt * 2.5; b.z += PL.fx * s * dt * 2.5; } const X = b.x + Math.sin(b.psi) * b.v * dt, Z = b.z - Math.cos(b.psi) * b.v * dt; if (A.pip(e.p, X, Z)) { b.x = X; b.z = Z; } else b.tg = [e.x, e.z];
      if (b === c && cd < .55 && G.t > .7) { G.t = 0; const m = G.K[Math.random() * G.K.length | 0], w = m === b ? G.rp() : [m.x + Math.random() * 3 - 1.5, m.z + Math.random() * 3 - 1.5], l = hyp(w[0] - G.x, w[1] - G.z) || 1, p = clamp(l * .95, 3, 9); G.vx = (w[0] - G.x) / l * p; G.vz = (w[1] - G.z) / l * p; G.vy = Math.random() < .3 ? 2.5 : .4; b.tg = G.rp(); b.kc = 1; if (LIV.snd) LIV.snd('kick', G.x, gy, G.z); }
      b.D = pd; const vs = seen(b.x, b.z, pd); b.h.g.visible = b.h.g.matrixWorldAutoUpdate = vs; b.p.x = b.x; b.p.z = b.z; if (!vs) continue; b.y += (A.owH(b.x, b.z) - b.y) * Math.min(1, dt * 12); lift(b, dt); b.h.g.position.set(b.x, b.y + b.lf, b.z); b.h.g.rotation.set(0, Math.PI - b.psi, 0); b.ad = (b.ad || 0) + dt; if (pd < 38 || b.kc > 0 || (b.an = (b.an | 0) + 1) & 1) { b.h.anim(b.v / 1.45, b.ad); b.ad = 0; } if (b.v > 1.7 && !b.h.hu) for (const q of b.h.arms) q.userData.el.rotation.x = -1.3; if (b.kc > 0) { b.kc -= dt * 3; b.h.legs[0].rotation.x = -Math.sin(Math.max(0, b.kc) * Math.PI) * 1.1; }
    }
  };

  /* ---------- חלוקת גופים ---------- */
  const ACT = []; let acT = 0;
  const free = b => { if (b.a) { b.a.body = null; if (b.a.bodies) b.a.bodies = b.a.bodies.filter(q => q !== b); } b.a = null; b.mate = b.mate0 = b.mates = null; b.mg = undefined; b.go = null; b.c = undefined; b.tr = null; b.wh = b.wk = 0; b.hy = b.hx = 0; b.um = 0; (b.t ? b.g : b.h.g).visible = false; (b.t ? b.g : b.h.g).matrixWorldAutoUpdate = false; if (b.p) b.p.x = b.p.z = 1e6; else b.g.position.set(1e6, 0, 1e6); };
  const where = a => { if (a.K.stay) return a.spot; const q = BR.target(a, a.R, null); return BR.place(a.R, q.c, 0, _p, a.K.bike ? 1 : 0); };
  /* בניין מסתיר את הנקודה מהמצלמה? */
  const hidden = (x, z) => { const c = A.cam.position, dx = x - c.x, dz = z - c.z, l = hyp(dx, dz), n = Math.min(40, Math.floor(l / 5)); for (let i = 1; i < n; i++) if (A.MAP.blocked(c.x + dx * i / n, c.z + dz * i / n) !== null) return true; return false; };
  /* עומדים ומשוטטים: מוצאים רחבה ליד השביל ומסדרים אותם במעגל קטן */
  const spots = (a, R) => { const M = A.MAP; for (let t = 0; t < 12; t++) { const i = clamp((h3(a.sd, 40 + t) * R.n) | 0, 1, R.n - 2), dx = R.X[i + 1] - R.X[i - 1], dz = R.Z[i + 1] - R.Z[i - 1], l = hyp(dx, dz) || 1, s = h3(a.sd, 60 + t) < .5 ? 1 : -1, o = t % 3 === 2 && R.W[i] > .9 ? R.W[i] * .5 : R.W[i] + .75, x = R.X[i] - dz / l * s * o, z = R.Z[i] + dx / l * s * o; if (R.F[i] || M.onRd(x, z, .8) || !/^(pave|path|tpave|yard|splash|walk)$/.test((M.curb && M.curb(x, z) > .05) ? 'walk' : A.owSurf(x, z))) continue; const n = 2 + (h3(a.sd, 41) < .45 ? 1 : 0), L = []; for (let k = 0; k < n; k++) { const an = h3(a.sd, 42) * TAU + k / n * TAU, X = x + Math.cos(an) * .55, Z = z + Math.sin(an) * .55, y = stand(X, Z, R.H[i], 0, .32); if (y === null) break; L.push({ x: X, z: Z, y, h: y, psi: psiTo(x - X, z - Z) }); } if (L.length === n) return L; } return null; };
  const assign = o => {
    const inV = (x, z) => { const c = A.cam, e = c.matrixWorld.elements, dx = x - c.position.x, dz = z - c.position.z, l = hyp(dx, dz) || 1, fx = -e[8], fz = -e[10], fl = hyp(fx, fz) || 1; return (dx * fx + dz * fz) / l / fl > .5; };
    const C = [[], []], rain = E.rain > .2; for (const a of AG.values()) { const bike = a.K.bike ? 1 : 0; if (a.none) continue; if (!a.R) { const r = routeOf(a); if (r === null) { LIVEKEY.add(a.rk || a.key); continue; } if (r === false) { a.none = 1; continue; } a.R = r; if (a.K.stay) { a.spots = spots(a, r); if (!a.spots) { a.none = 1; continue; } a.spot = a.spots[0]; } } const q = where(a), d = hyp(q.x - o.x, q.z - o.z); a.d = d; a.px = q.x; a.pz = q.z; if (d < (bike ? 190 : 135) || a.body) C[bike].push(a); }
    const P = pool(), full = [B.w.filter(b => b.a).length > P[0] - 4, B.bk.filter(b => b.a).length > P[1] + P[2] - 3], fr = a => (a.d - (a.ev ? 60 : 0)) - ((a.px - o.x) * PL.fx + (a.pz - o.z) * PL.fz > 12 ? 30 : 0); const ok1 = a => !(a.d < (a.K.bike ? 150 : 112) && inV(a.px, a.pz) && !hidden(a.px, a.pz)), wd = [1e9, 1e9, 1e9]; for (const q of C) for (const a of q) if (!a.body && a.seen === tick && !(a.hold > tick)) { const t = a.K.bike | 0, f = fr(a); if (f < wd[t] && ok1(a)) wd[t] = f; }
    /* משחררים את מי שהתרחק או שהסתיימה לו השעה (רק כשלא רואים) */
    for (const b of [...B.w, ...B.bk]) { /* קבוצה משתחררת כולה, לפי הראשון שלה */ const a = b.a && (b.a.main || b.a); if (!a || a.kind === 'ball') continue; const gone = a.seen !== tick, d = b.D ?? a.d, lim = b.t ? 215 : 150, iv = inV(b.x, b.z); if (a.d > lim + 60 || (a.d > lim || gone && d > 25 || d > 80 && full[b.t ? 1 : 0] && fr(a) > wd[b.t | 0] + 45) && (!iv || hidden(b.x, b.z))) { for (const q of (a.bodies || [b]).slice()) free(q); a.body = null; a.bodies = null; a.hold = tick + 6; } }
    let nW = B.w.reduce((s, b) => s + (b.a && b.a.kind !== 'ball' ? 1 : 0), 0); const nT = [0, 0, 0]; for (const b of B.bk) if (b.a) nT[b.t]++;
    for (const bike of [1, 0]) {
      C[bike].sort((p, q) => fr(p) - fr(q)); for (const a of C[bike]) {
        if (a.body || a.seen !== tick || !first && (a.hold > tick || !ok1(a))) continue; const n = bike ? a.K.n : a.K.stay ? a.spots.length : a.K.n;
        if (bike) { const t = a.K.bike, cap = t === 2 ? P[1] : P[2]; if (nT[t] + n > cap) continue; const F = B.bk.filter(b => !b.a && b.t === t), of = Math.floor(h3(a.sd, 51) * 8) + (a.gk || 0); F.sort((p, q) => (B.bk.indexOf(p) + of) % 7 - (B.bk.indexOf(q) + of) % 7); if (t === 1) F.sort((p, q) => (q.road === (/^road/.test(a.kind) ? 1 : 0)) - (p.road === (/^road/.test(a.kind) ? 1 : 0))); if (F.length < n) continue; a.bodies = []; for (let k = 0; k < n; k++) { const b = F[k]; b.a = k ? Object.assign({}, a, { gk: k, P: null, h: h3(a.sd, 77 + k), bodies: null, main: a }) : a; b.fresh = 1; b.yy = undefined; b.v0 = 0; b.v = 0; b.ix = B.bk.indexOf(b); const q = where(b.a); b.x = q.x; b.z = q.z; b.y = q.h; b.psi = psiTo(q.dx, q.dz); a.bodies.push(b); } a.body = a.bodies[0]; nT[t] += n; continue; }
        if (nW + n > P[0]) continue; const F = []; let s = Math.floor(h3(a.sd, 50) * B.w.length); for (let k = 0; k < n; k++) { const kid = a.K.kid && k === 1 ? 1 : 0; const sp = a.kind === 'jog' ? 1 : 0; for (let j = 0; j < B.w.length * 2; j++) { const b = B.w[(s + j) % B.w.length]; /* לריצה לובשים בגדי ספורט, אם יש פנוי */if (!b.a && !F.includes(b) && !!b.kid === !!kid && (j >= B.w.length || !!b.h.sport === !!sp)) { F.push(b); s += j + 1; break; } } } if (F.length < n) continue;
        a.bodies = F; a.body = F[0]; nW += n; F.forEach((b, k) => { b.a = k ? Object.assign({}, a, { h: h3(a.sd, 77 + k), bodies: null, main: a }) : a; if (a.K.stay) b.a.spot = a.spots[k]; else if (n > 1) { b.a.off = k > 1 ? 0 : (k ? 1 : -1) * .36; b.a.gk = k; } b.mates = !a.K.stay && n > 1 ? F : null; b.mate0 = b.mates && k ? F[0] : null; b.mg = a.key; b.ix = B.w.indexOf(b); b.fresh = 1; b.v = 0; b.v0 = 0; const q = where(b.a); b.x = q.x; b.z = q.z; b.y = q.h; b.psi = a.K.stay ? q.psi : psiTo(q.dx, q.dz); b.mate = F[(k + 1) % n] !== b && F[(k + 1) % n] || null; b.um = rain && !b.kid && a.kind !== 'jog' && !a.K.stay && h3(a.sd, 90 + k) < .6 ? 1 : 0; });
      }
    }
    first = 0; ACT.length = 0; for (const b of B.w) if (b.a) ACT.push(b); for (const b of B.bk) if (b.a) ACT.push(b);
    /* גשם שהתחיל: חלק פותחים מטרייה, וכשנגמר סוגרים */for (const b of B.w) if (b.a && !b.kid && b.a.kind !== 'jog' && b.a.kind !== 'ball') b.um = rain && h3(b.a.sd, 90 + (b.a.main ? 1 : 0)) < .6 ? 1 : 0;
  };
  const draw = () => { const U = B.um; let n = 0; for (const b of B.w) if (b.um && b.a && b.h.g.visible && n < 28) { const s = Math.sin(b.psi), c = -Math.cos(b.psi), y = b.y + b.h.g.scale.y * 2.12; M4.makeRotationFromEuler(EU.set(.07, -b.psi, .05)); { const q = hand(b, 'hdL'); V.set(0, .72, 0).applyMatrix4(M4); if (q[1] > b.y + .4) M4.setPosition(q[0] + V.x, q[1] + V.y, q[2] + V.z); else M4.setPosition(b.x, y, b.z); } U.setMatrixAt(n++, M4); } U.count = n; U.visible = n > 0; if (n) U.instanceMatrix.needsUpdate = true; };
  LIV.leash = list => { const L = B.ls, P = L.geometry.attributes.position; let k = 0; for (const [x0, y0, z0, x1, y1, z1] of list) { if (k > 60) break; for (let i = 0; i < 6; i++) { for (const f of [i / 6, (i + 1) / 6]) { const sg = Math.sin(f * Math.PI) * .22; P.setXYZ(k++, lerp(x0, x1, f), lerp(y0, y1, f) - sg, lerp(z0, z1, f)); } } } L.geometry.setDrawRange(0, k); L.visible = k > 0; P.needsUpdate = true; };

  LIV.avoid = av => { if (!B || !on) return; for (const b of B.bk) if (b.a) av.push({ x: b.x, z: b.z, r: .45, soft: 1, bk: 1, vx: Math.sin(b.psi) * b.v, vz: -Math.cos(b.psi) * b.v }); /* מי שמחכה לחצות: נהגים מנומסים עוצרים לו */ for (const b of B.w) if (b.a && b.wait && b.cx > .7) av.push({ x: b.wx, z: b.wz, r: 1.1, yl: 1 + (b.a.sd & 1023) }); };
  /* יציאה מהעולם הפתוח (סטורי/תפריט): מחזירים הכול כמו שהיה */
  LIV.off = () => { if (!on || !B) return; on = false; LIV.day = null; for (const g of B.W.play || []) g.visible = true; for (const b of [...B.w, ...B.bk]) { free(b); if (b.p && b.p.ox !== undefined) { b.p.x = b.p.ox; b.p.z = b.p.oz; } } if (BALL) { BALL.m.visible = false; BALL = null; } B.um.visible = B.ls.visible = false; AG.clear(); ACT.length = 0; first = 1; if (LIV.wild) LIV.wild.off(); if (LIV.amb) LIV.amb.off(); };
  LIV.busy = () => on;
  /* כמה פעילות יש בעיר עכשיו (0–1): ילדים בגינות, יושבים, קורקינטים, פאמפ, מכוניות. לפי שעה, גשם ויום בשבוע */
  const DAY = { kids: [C24(0, 0, 7, 0, 9, .35, 13, .4, 16, 1, 19, .8, 21, .1, 22, 0), .05], sit: [C24(0, .05, 5, .05, 8, .5, 12, .8, 18, 1, 22, .6), .25], scoot: [C24(0, .15, 5, 0, 7, .5, 13, .7, 17, 1, 22, .8), .2], pump: [C24(0, 0, 7, .1, 9, .5, 14, .8, 16, 1, 21, .7, 23, 0), .05], ind: [C24(0, .1, 5, .15, 7, 1.3, 9, 1.1, 16, 1.3, 18, .6, 20, .2, 22, .12), 1], car: [C24(0, .25, 2, .12, 5, .16, 7, .95, 9, .9, 11, .75, 15, .9, 18, 1, 20, .75, 22, .5), .9] };
  LIV.day = null; let dT = 0; const daily = () => { const d = new Date(now() * 1000).getDay(), r = ss(.06, .4, E.rain || 0), q = LIV.day || (LIV.day = {}); for (const k in DAY) { const [c, w] = DAY[k]; q[k] = curve(c, E.h === undefined ? 15 : E.h) * lerp(1, w, r); } if (d === 5) q.ind *= .5; if (d === 6) { q.ind *= .12; q.car *= .55; q.kids = Math.min(1, q.kids * 1.3); } for (const g of B.W.play || []) { if (g.userData.hh === undefined) g.userData.hh = Math.random(); g.visible = g.userData.hh < q.kids; } };
  /* מי שרחוק מתעדכן פחות: כל פריים שני, שלישי או חמישי */
  const each = (b, dt, f, nr, seen) => { const n = b.fresh || !(b.D > nr) || LIV.full ? 1 : b.D < nr * 1.7 ? 2 : b.D < nr * 2.6 ? 3 : 5; b.da = (b.da || 0) + dt; b.fN = (b.fN || b.ix | 0) + 1; if (b.fN % n) { /* בין עדכון לעדכון ממשיכים ישר, כדי שלא ייראה מקוטע */ const g = b.t ? b.g : b.h.g; if (g.visible && b.v > .2) { g.position.x += Math.sin(b.psi) * b.v * dt; g.position.z -= Math.cos(b.psi) * b.v * dt; } return; } const d = Math.min(b.da, .25); b.da = 0; f(b, d, seen); };
  let sT = 0, lx = 1e9, lz = 1e9;
  LIV.frame = (o, dt) => {
    if (!B || B.W !== o.W || LIV.dis) return; if (A.inStory()) { LIV.off(); return; } if (!on) { on = true; first = 1; sT = 0; } if (ENH.state) E = ENH.state(); dt = Math.min(dt, .1);
    const f = A.fw(o.psi), v = o.dead ? 0 : o.ground ? o.v : o.vh || o.v; PL.x = o.x; PL.z = o.z; PL.y = o.y; PL.fx = f.x; PL.fz = f.z; PL.vx = f.x * v; PL.vz = f.z * v; PL.v = abs(v);
    if (hyp(o.x - lx, o.z - lz) > 60) { first = 1; sT = 0; LIV.cold = 40; } lx = o.x; lz = o.z; if (LIV.cold > 0) LIV.cold--; if ((dT -= dt) <= 0) { dT = 1.5; daily(); }
    if ((sT -= dt) <= 0) { sT = LIV.cold ? .25 : 1; scan(o); if (!LIV.cold) first = first && 0; } work(); if ((acT -= dt) <= 0) { acT = LIV.cold ? .1 : .45; const fr = first; assign(o); if (LIV.cold) first = fr || 1; }
    const c = A.cam, e = c.matrixWorld.elements, fl = hyp(e[8], e[10]) || 1, fx = -e[8] / fl, fz = -e[10] / fl, cx = c.position.x, cz = c.position.z, seen = (x, z, d) => d < (A.RPL.near || 14) || (x - cx) * fx + (z - cz) * fz > -5;
    SYN.frame(o, dt); for (const b of B.w) if (b.a && b.a.kind !== 'ball') each(b, dt, walker, 42, seen); for (const b of B.bk) if (b.a) each(b, dt, rider, 75, seen);
    ballGame(o, dt, seen); draw(); const CX = { E, PL, seen, ACT, EVL, now: now(), h3 }; if (LIV.wild) LIV.wild.frame(o, dt, CX); if (LIV.amb && A.playing) LIV.amb.frame(o, dt, CX);
  };
  LIV.dbg = { build, AG, RT, ACT, KIND, BR, get B() { return B; }, get E() { return E; }, nets, stand, route, scan, evNow, spots, h3 };
  const BX = { h3, ss, lerp, wrap, psiTo, stand, now, PL, ACT, lift, seat, cars: () => B && B.W.vehicles || [], peers: () => SYN.peers(), red: (x, z, dx, dz) => { const T = A.TRAF(), D = B && B.W.traffic; return D && T.red ? T.red(D, x, z, dx, dz) : null; } }; Object.assign(BR, brain(A, LIV, BX)); LIV.dbg.brain = k => Object.assign(BR, k(A, LIV, BX));
  Object.assign(SYN, syncKit(A, EVH, LIV, { ACT, now })); LIV.net = SYN;
  LIV.tools = { h3, ss, lerp, wrap, psiTo, stand, now, curve, C24, postHit };
  LIV.stat = () => ({ ag: AG.size, rt: RT.size, q: queue.length, walk: B ? B.w.filter(b => b.a).length : 0, bike: B ? B.bk.filter(b => b.a).length : 0, ev: EVL.map(e => e.id) });
};
