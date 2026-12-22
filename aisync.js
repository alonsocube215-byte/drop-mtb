/* סנכרון של העולם החי בין רוכבים קרובים.
   רוב הדיירים מחושבים מהשעון המשותף ולא צריכים רשת בכלל. מה שכן נשלח, ורק כשיש רוכב אחר בטווח 260 מ':
   v = הרכבים שליד המארח (מי שהמזהה שלו הכי קטן מבין הקרובים), 3 פעמים בשנייה. אצל האחרים אותם רכבים נוסעים בהדמיה מקומית ורק מתיישרים לפי המארח.
   a = דיירים שהשחקן שלי עיכב (עצר מולם, חסם אותם), כדי שגם אצל החבר הם יהיו באותו מקום. */
export default (A, EVH, LIV, X) => {
  const R0 = 260, RV = 230, hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 1) % 1000000007; };
  let room = null, tS = 0, got = 0, sent = 0, host = null; const P = []; const peers = () => P;
  const recv = m => {
    if (!Array.isArray(m) || !A.G || !A.G.W || !LIV.busy()) return; const [sid, x, z, v, a] = m; got++; const num = L => Array.isArray(L) && L.every(n => Number.isFinite(n));
    if (num(v) && v.length && sid === host && v.length % 9 === 0) { const T = A.TRAF(); if (T.apply) T.apply(A.G.W, v, sid, x, z, RV); }
    if (num(a) && a.length % 3 === 0) { const t = X.now(), M = new Map(); for (let i = 0; i < a.length; i += 3) M.set(a[i], [a[i + 1] / 10, a[i + 2] / 10]); for (const b of X.ACT) { if (!b.a || b.c === undefined || !b.a.R || b.a.K.stay) continue; const q = M.get(b.a.hk || (b.a.hk = hash(b.a.key + '.' + (b.a.gk || 0)))); if (q && Math.hypot(b.x - A.G.x, b.z - A.G.z) > Math.hypot(b.x - x, b.z - z)) b.a.net = { c: q[0], v: q[1], t }; } }
  };
  const frame = (o, dt) => {
    P.length = 0; const id = room && room.sessionId; let mn = id; if (A.MP) for (const [k, g] of A.MP.ghosts) { if (!g.g.visible) continue; const d = Math.hypot(g.x - o.x, g.z - o.z); if (d > R0) continue; const v = g.cr ? 0 : g.sp || 0, p = Math.PI / 2 - g.ry; P.push({ id: k, x: g.x, z: g.z, y: g.y, vx: Math.sin(p) * v, vz: -Math.cos(p) * v, v }); if (mn && k < mn) mn = k; }
    if (EVH.room !== room) { room = EVH.room || null; if (room) room.onMessage('amb', recv); } const nh = P.length && room && mn !== id ? mn : null; if (nh !== host) { host = nh; const T = A.TRAF(); if (!host && T.release) T.release(o.W); }
    if ((tS -= dt) > 0 || !room || !room._amb || !P.length) return; tS = .33; const v = mn === id ? A.TRAF().pack ? A.TRAF().pack(o.W, o.x, o.z, RV, 34) : [] : [], a = [];
    for (const b of X.ACT) { if (!b.a || b.c === undefined || b.a.K.stay || !b.a.R || a.length >= 36 || b.a.net && X.now() - b.a.net.t < 3 || !(Math.abs(b.err) > 1.6) || b.D > 60 || P.some(p => Math.hypot(p.x - b.x, p.z - b.z) < b.D)) continue; a.push(b.a.hk || (b.a.hk = hash(b.a.key + '.' + (b.a.gk || 0))), Math.round(b.c * 10), Math.round(b.sv * 10)); }
    if (v.length || a.length) { try { room.send('amb', { v, a }); sent++; } catch (e) {} }
  };
  return { frame, peers, stat: () => ({ host, got, sent, n: P.length }) };
};
