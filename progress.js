/* אתגרים יומיים, שבועיים והישגים – מעל הכסף, ה-XP והמוניטין הקיימים (S.money / S.xp / S.rep).
   כל המצב נשמר ב-S.prog (נשמר מקומית ונשלח לשרת כמו שאר השמירה). מחובר דרך PRH ב-index.html ו-EVH.res ב-events.js. */
export default function (API, EVH, PRH) {
  try { if (localStorage.getItem('drop-prg') === '0') return } catch (e) { }
  const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const TYPES = { downhill: 'דאונהיל', sprint: 'ספרינט', freestyle: 'פריסטייל', tricks: 'ניקוד טריקים', checkpoint: 'נקודות ביקורת', technical: 'שביל טכני', timetrial: 'נגד השעון' };

  /* ---------- זמן: שעון השרת כשיש (EVH.now), יום ושבוע לפי שעון ישראל ---------- */
  const now = () => (EVH.now ? EVH.now() : Date.now());
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  function clock(t) { const p = {}; for (const q of fmt.formatToParts(new Date(t))) p[q.type] = q.value; const day = Math.floor(Date.UTC(+p.year, p.month - 1, +p.day) / 864e5); return { day, week: Math.floor((day - 3) / 7), sec: (+p.hour) * 3600 + (+p.minute) * 60 + (+p.second) } }
  /* יום 3 מאז 1970 = יום ראשון, לכן השבוע מתחיל בראשון */

  /* ---------- מקומות לגילוי ---------- */
  const PLACES = [['shafir', 'שפיר סנטר', 0, -60, 60], ['foun', 'רחבת המזרקות', 0, 0, 25], ['5q', '5 קומות', 49, -158, 45], ['tidhar', 'גינת תדהר', -120, 175, 55], ['tunnel', 'המעבר התת-קרקעי', -178, 285, 22], ['yoel', 'Bilu Bikes', -1904, -258, 30], ['pump', 'פאמפ טרק', -1709, 153, 45], ['castle', 'מגדל צדק', -2075, 582, 70],
  ['aviv', 'אביב', -2599, -1109, 180], ['rambam', 'רמב"ם', -3552, -1526, 180], ['rakafot', 'הרקפות', -2198, -666, 180], ['mitzpe', 'מצפה אפק', -2101, -64, 180], ['horshim', 'חורשים', -3061, -2240, 180], ['nofarim', 'נופרים', -3365, -2694, 180], ['givat', 'גבעת טל', -1592, -1115, 180], ['neve', 'נווה אפק', -520, -1130, 180], ['nobel', 'פרס נובל', -756, -172, 160], ['psagot', 'פסגות אפק', -289, 217, 140], ['levaretz', 'אזה"ת לב הארץ', -2513, -2628, 200], ['afekpark', 'פארק התעשייה אפק', -1032, -2389, 200]];

  /* ---------- אתגרים: k = מפתח האירוע שמקדם אותם ---------- */
  const DAILY = [
    { id: 'd_km', k: 'dist', n: 3000, t: 'לרכוב 3 ק"מ', f: v => (v / 1000).toFixed(1) + '/3 ק"מ', r: [60, 60, 2] },
    { id: 'd_pts', k: 'pts', n: 3000, t: 'לצבור 3,000 נקודות טריקים', r: [70, 70, 2] },
    { id: 'd_combo', k: 'combo', n: 12, t: 'לנחות 12 טריקים או קומבו', r: [60, 60, 2] },
    { id: 'd_ev2', k: 'ev', n: 2, t: 'לסיים 2 אירועים בעיר', r: [90, 80, 3] },
    { id: 'd_tt', k: 'ev:timetrial', n: 1, t: 'לסיים מרוץ נגד השעון', r: [80, 70, 3] },
    { id: 'd_cp', k: 'ev:checkpoint', n: 1, t: 'לסיים אתגר נקודות ביקורת', r: [80, 70, 3] },
    { id: 'd_score', k: 'evk:score', n: 1, t: 'לסיים תחרות פריסטייל או טריקים', r: [80, 70, 3] },
    { id: 'd_route', k: 'evk:route', n: 1, t: 'לסיים מרוץ (דאונהיל, ספרינט או שביל)', r: [80, 70, 3] },
    { id: 'd_pod', k: 'podium', n: 1, t: 'לסיים אירוע בשלושת הראשונים', r: [90, 80, 3] },
    { id: 'd_vis', k: 'visit', n: 3, t: 'לבקר ב-3 מקומות שונים בעיר', r: [70, 70, 2] },
    { id: 'd_mp', k: 'mp', n: 1, t: 'להשתתף באירוע עם רוכבים נוספים', r: [100, 90, 4] },
    { id: 'd_air', k: 'big', n: 1, t: 'קומבו של 800 נקודות לפחות', r: [70, 70, 2] }];
  const WEEKLY = [
    { id: 'w_win', k: 'win', n: 5, t: 'לנצח ב-5 אירועים', r: [400, 350, 12] },
    { id: 'w_ev', k: 'ev', n: 10, t: 'לסיים 10 אירועים', r: [350, 300, 10] },
    { id: 'w_types', k: 'type', n: 5, t: 'לסיים 5 סוגי אירועים שונים', r: [350, 300, 10] },
    { id: 'w_vis', k: 'visit', n: 8, t: 'לבקר ב-8 מקומות שונים בעיר', r: [300, 260, 8] },
    { id: 'w_pts', k: 'pts', n: 40000, t: 'לצבור 40,000 נקודות טריקים', r: [350, 300, 10] },
    { id: 'w_km', k: 'dist', n: 25000, t: 'לרכוב 25 ק"מ', f: v => (v / 1000).toFixed(1) + '/25 ק"מ', r: [300, 260, 8] },
    { id: 'w_mp', k: 'mp', n: 3, t: 'להשתתף ב-3 תחרויות עם רוכבים נוספים', r: [400, 350, 12] },
    { id: 'w_daily', k: 'daily', n: 10, t: 'להשלים 10 אתגרים יומיים', r: [300, 260, 10] }];

  /* ---------- הישגים קבועים, עם דרגות ---------- */
  const TR = [[40, 40, 1], [100, 100, 3], [200, 200, 6], [350, 350, 10]], TN = ['ארד', 'כסף', 'זהב', 'יהלום'];
  const ACH = [
    { id: 'win', c: 'מרוצים', t: 'מנצח', d: 'ניצחונות באירועים', v: s => s.win, n: [1, 5, 20, 50], cos: [2, 'j_gold'] },
    { id: 'evdone', c: 'מרוצים', t: 'מתחרה', d: 'אירועים שסיימת', v: s => s.ev, n: [1, 10, 30, 100] },
    { id: 'pts', c: 'פריסטייל', t: 'מלך הטריקים', d: 'נקודות טריקים', v: s => s.pts, n: [10000, 50000, 200000, 1000000], cos: [2, 'j_pink'] },
    { id: 'best', c: 'פריסטייל', t: 'קומבו ענק', d: 'הקומבו הכי גבוה', v: s => s.best, n: [600, 1200, 2500, 4000] },
    { id: 'combos', c: 'פריסטייל', t: 'פליפר', d: 'טריקים וקומבואים שנחתו', v: s => s.combo, n: [25, 100, 500, 2000] },
    { id: 'places', c: 'גילוי', t: 'סייר', d: 'מקומות שגילית', v: (s, P) => P.pl.length, n: [3, 8, 14, 20], cos: [2, 'j_olive'] },
    { id: 'km', c: 'גילוי', t: 'קילומטראז\'', d: 'ק"מ ברכיבה', v: s => Math.floor(s.dist / 1000), n: [10, 50, 200, 500], cos: [2, 'j_silver'] },
    { id: 'mp', c: 'מולטיפלייר', t: 'חברותי', d: 'אירועים עם רוכבים נוספים', v: s => s.mp, n: [1, 5, 20, 50], cos: [2, 'j_ice'] },
    { id: 'mpwin', c: 'מולטיפלייר', t: 'אלוף השכונה', d: 'ניצחונות מול רוכבים אחרים', v: s => s.mpw, n: [1, 5, 15, 40] },
    { id: 'xp', c: 'קריירה', t: 'ותיק', d: 'XP שצברת', v: () => API.S.xp || 0, n: [1000, 5000, 20000, 60000] },
    { id: 'rep', c: 'קריירה', t: 'שם בעיר', d: 'מוניטין', v: () => API.S.rep || 0, n: [25, 100, 300, 800] },
    { id: 'chal', c: 'קריירה', t: 'עקבי', d: 'אתגרים יומיים ושבועיים שהושלמו', v: s => s.dc + s.wc, n: [5, 25, 100, 250], cos: [2, 'j_lime'] },
    { id: 'bikes', c: 'אוסף אופניים', t: 'אספן', d: 'אופניים שבבעלותך', v: () => (API.S.owned || []).length, n: [2, 4, 8, 15], cos: [2, 'j_black'] },
    { id: 'story', c: 'סיפור', t: 'שבילי פשע', d: 'משימות סיפור שהושלמו', v: () => storyDone(), n: [1, 10, 30, 50], cos: [3, 'j_wine'] }];
  const COS = { j_gold: ['זהב אלופים', '#d9a520'], j_pink: ['ורוד ניאון', '#ff3b8b'], j_olive: ['ירוק סיירים', '#6b7f2a'], j_silver: ['כסף', '#c8ccd2'], j_ice: ['טורקיז קרח', '#22c6e8'], j_lime: ['ליים', '#9be22d'], j_black: ['שחור מט', '#222327'], j_wine: ['בורדו', '#7a1f2b'] };
  function storyDone() { try { const s = JSON.parse(localStorage.getItem('drop-story-v1') || '{}'); return Object.keys(s.done || {}).length } catch (e) { return 0 } }

  /* ---------- מצב ---------- */
  const ST0 = () => ({ win: 0, ev: 0, pts: 0, best: 0, combo: 0, dist: 0, mp: 0, mpw: 0, dc: 0, wc: 0 });
  const num = v => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : 0);
  function P() {
    const S = API.S; let p = S.prog;
    if (!p || typeof p !== 'object') {
      p = S.prog = { v: 1, st: ST0(), pl: [], ach: {}, cos: [], jc: '', ti: '', d: null, w: null };
      /* התקדמות שכבר הייתה לפני המערכת: נרשמת בלי לשלם (כדי לא להציף את הכלכלה) */
      for (const a of ACH) { const v = a.v(p.st, p); let t = 0; while (t < a.n.length && v >= a.n[t]) t++; if (t) { p.ach[a.id] = t; unlockCos(p, a, t) } }
    }
    if (!p.st || typeof p.st !== 'object') p.st = ST0(); for (const k in ST0()) p.st[k] = num(p.st[k]); /* באותו אובייקט */
    p.eids = Array.isArray(p.eids) ? p.eids.slice(-30) : [];
    p.pl = Array.isArray(p.pl) ? p.pl.filter(x => typeof x === 'string').slice(0, 60) : [];
    p.ach = p.ach && typeof p.ach === 'object' ? p.ach : {}; p.cos = Array.isArray(p.cos) ? p.cos.filter(x => COS[x]) : [];
    return p;
  }
  function unlockCos(p, a, t) { if (a.cos && t >= a.cos[0] && !p.cos.includes(a.cos[1])) { p.cos.push(a.cos[1]); return a.cos[1] } }
  const seedPick = (pool, n, seed) => { let s = (seed * 2654435761 >>> 0) || 1; const a = pool.slice(), out = []; while (out.length < n && a.length) { s = (s * 1103515245 + 12345) >>> 0; out.push(a.splice(s % a.length, 1)[0]) } return out };
  /* אתגרים זהים לכל השחקנים באותו יום ושבוע (לפי מספר היום) */
  function roll(p) {
    const c = clock(now());
    if (!p.d || p.d.k !== c.day) p.d = { k: c.day, ids: seedPick(DAILY, 3, c.day + 7).map(q => q.id), p: {}, got: [], vis: [] };
    if (!p.w || p.w.k !== c.week) p.w = { k: c.week, ids: seedPick(WEEKLY, 4, c.week * 31 + 5).map(q => q.id), p: {}, got: [], vis: [], ty: [] };
    for (const q of [p.d, p.w]) { q.p = q.p && typeof q.p === 'object' ? q.p : {}; q.got = Array.isArray(q.got) ? q.got : []; q.vis = Array.isArray(q.vis) ? q.vis : []; if (q === p.w) q.ty = Array.isArray(q.ty) ? q.ty : [] }
    return c;
  }
  const defOf = id => DAILY.find(q => q.id === id) || WEEKLY.find(q => q.id === id);

  /* ---------- תור תשלומים: קצב מוגבל, כדי לא לחרוג מהבדיקה של השרת על שמירה ---------- */
  const Q = []; let bud = 300, budX = 300, lastT = performance.now();
  function grant(r, msg, col) { Q.push({ r, msg, col }) }
  function payTick() {
    const t = performance.now(), dt = Math.min(5, (t - lastT) / 1000); lastT = t;
    bud = Math.min(450, bud + dt * 22); budX = Math.min(450, budX + dt * 24);
    const q = Q[0]; if (!q || !active()) return;
    if (bud < q.r[0] || budX < q.r[1]) return;
    Q.shift(); bud -= q.r[0]; budX -= q.r[1];
    const S = API.S; S.money += q.r[0]; S.xp += q.r[1]; S.rep = (S.rep || 0) + q.r[2]; API.save();
    const el = $('#hudMoney'); if (el) el.textContent = S.money;
    toast(q.msg, rw(q.r), q.col); try { API.sfxChime() } catch (e) { }
  }
  const rw = r => `+${r[0]} ₪ · \u2068${r[1]} XP\u2069 · ⭐${r[2]}`, rp = r => `₪${r[0]} · \u2068${r[1]} XP\u2069 · ⭐${r[2]}`;

  /* ---------- קידום ---------- */
  function bump(key, amt, extra) {
    const p = P(); roll(p); let ch = 0;
    for (const [q, pool, isW] of [[p.d, DAILY, 0], [p.w, WEEKLY, 1]]) for (const id of q.ids) {
      const c = defOf(id); if (!c || c.k !== key || q.got.includes(id)) continue;
      q.p[id] = Math.min(c.n, num(q.p[id]) + amt); ch = 1;
      if (q.p[id] >= c.n) {
        q.got.push(id); if (isW) p.st.wc++; else { p.st.dc++; bump('daily', 1) }
        grant(c.r, (isW ? 'אתגר שבועי הושלם: ' : 'אתגר יומי הושלם: ') + c.t, isW ? '#b18cff' : '#5fd38a');
      }
    }
    return ch;
  }
  function onEvent(d, remote) {
    if (!active() || !d || d.dq || !(d.place > 0)) return;
    const p = P(); if (typeof d.id !== 'string' || p.eids.includes(d.id)) return; p.eids.push(d.id); /* כל אירוע נספר פעם אחת */
    const st = p.st, n = Array.isArray(d.res) ? d.res.length : 1, kind = ['freestyle', 'tricks'].includes(d.t) ? 'score' : 'route';
    st.ev++; bump('ev', 1); bump('ev:' + d.t, 1); bump('evk:' + kind, 1);
    if (d.place === 1) { st.win++; bump('win', 1) }
    if (d.place <= 3) bump('podium', 1);
    if (remote && n > 1) { st.mp++; bump('mp', 1); if (d.place === 1) st.mpw++ }
    roll(p); if (!p.w.ty.includes(d.t)) { p.w.ty.push(d.t); bump('type', 1) }
    dirty = 1;
  }
  PRH.on = (k, v) => {
    if (!active() || k !== 'pts' || !(v > 0)) return;
    const st = P().st; v = Math.min(5000, v); st.pts += v; st.best = Math.max(st.best, v); st.combo++;
    bump('pts', v); bump('combo', 1); if (v >= 800) bump('big', 1); dirty = 1;
  };
  EVH.res = onEvent;

  /* ---------- מעקב כל פריים: מרחק וגילוי ---------- */
  let px = null, pz = null, acc = 0, t1 = 0, dirty = 0, wasOn = false;
  const active = () => !!(API.owOpen() && !API.inStory() && !document.body.classList.contains('shop3') && API.MAP && API.MAP.id === 'city');
  PRH.frame = dt => {
    payTick();
    const on = active(); btn.style.display = on ? '' : 'none'; if (!on) { if (wasOn) panel(false); wasOn = false; px = null; return }
    wasOn = true;
    const G = API.G; if (!G) return;
    if (px !== null && !G.dead) { const d = Math.hypot(G.x - px, G.z - pz); if (d < 3) acc += d } px = G.x; pz = G.z;
    t1 += dt; if (t1 < 1) return; t1 = 0;
    const p = P(); roll(p);
    if (acc > 0) { p.st.dist += acc; bump('dist', acc); acc = 0; dirty = 1 }
    for (const [id, nm, x, z, r] of PLACES) if (Math.hypot(G.x - x, G.z - z) < r) {
      if (!p.pl.includes(id)) { p.pl.push(id); toast('מקום חדש התגלה!', nm, '#ffd166'); dirty = 1 }
      for (const q of [p.d, p.w]) if (!q.vis.includes(id)) { q.vis.push(id); if (q === p.d) bumpOnly(p.d, 'visit'); else bumpOnly(p.w, 'visit'); dirty = 1 }
    }
    checkAch(p);
    if (dirty) { dirty = 0; API.save(); if (open) draw() }
    badge(p);
  };
  /* ביקור נספר רק בטבלה שלו (יומי או שבועי) */
  function bumpOnly(q, key) {
    const p = P(), isW = q === p.w;
    for (const id of q.ids) {
      const c = defOf(id); if (!c || c.k !== key || q.got.includes(id)) continue;
      q.p[id] = Math.min(c.n, num(q.p[id]) + 1);
      if (q.p[id] >= c.n) { q.got.push(id); if (isW) p.st.wc++; else { p.st.dc++; bump('daily', 1) } grant(c.r, (isW ? 'אתגר שבועי הושלם: ' : 'אתגר יומי הושלם: ') + c.t, isW ? '#b18cff' : '#5fd38a') }
    }
  }
  function checkAch(p) {
    for (const a of ACH) {
      const v = a.v(p.st, p), t0 = p.ach[a.id] || 0; let t = t0; while (t < a.n.length && v >= a.n[t]) t++;
      if (t > t0) {
        p.ach[a.id] = t; dirty = 1;
        for (let i = t0; i < t; i++) grant(TR[i], `הישג: ${a.t} – ${TN[i]}`, '#ffd166');
        const c = unlockCos(p, a, t); if (c) toast('פריט חדש נפתח!', 'חולצה: ' + COS[c][0], COS[c][1]);
      }
    }
  }
  function badge(p) {
    const c = clock(now()); let n = 0; for (const q of [p.d, p.w]) for (const id of q.ids) { const d = defOf(id); if (d && !q.got.includes(id) && num(q.p[id]) >= d.n * .5) n++ }
    btn.querySelector('i').textContent = (p.d.got.length + p.w.got.length) + '/' + (p.d.ids.length + p.w.ids.length);
  }

  /* ---------- ממשק ---------- */
  const css = document.createElement('style');
  css.textContent = `#prgB{position:fixed;left:14px;top:236px;z-index:30;background:rgba(14,18,24,.82);color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:12px;padding:6px 10px;font:600 13px Rubik,Heebo,sans-serif;cursor:pointer;pointer-events:auto;display:flex;gap:6px;align-items:center;backdrop-filter:blur(6px)}
#prgB i{font-style:normal;color:#ffd166;font-size:12px}
#prg{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.45);pointer-events:auto;direction:rtl}
#prg .w{width:min(560px,94vw);max-height:84vh;overflow:auto;background:#12171f;color:#e9eef5;border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:14px 16px;font:14px Rubik,Heebo,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.6)}
#prg h2{margin:0 0 4px;font-size:19px;display:flex;justify-content:space-between;align-items:center}
#prg .x{background:none;border:0;color:#aab;font-size:22px;cursor:pointer}
#prg .tabs{display:flex;gap:6px;margin:8px 0 10px;flex-wrap:wrap}
#prg .tabs button{flex:1;min-width:80px;background:#1d2530;color:#cfd6e0;border:1px solid #2b3542;border-radius:10px;padding:7px;font:600 13px Rubik,Heebo,sans-serif;cursor:pointer}
#prg .tabs button.on{background:#f2c230;color:#111;border-color:#f2c230}
#prg .r{background:#19202a;border:1px solid #252f3b;border-radius:12px;padding:9px 11px;margin-bottom:7px}
#prg .r.ok{border-color:#3fb950;background:#15231b}
#prg .r .h{display:flex;justify-content:space-between;gap:8px;font-weight:600}
#prg .r .s{font-size:12px;color:#9aa6b4;margin-top:3px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
#prg .bar{height:7px;border-radius:5px;background:#28323f;margin-top:6px;overflow:hidden}
#prg .bar b{display:block;height:100%;background:linear-gradient(90deg,#f2c230,#ff9d4d)}
#prg .r.ok .bar b{background:#3fb950}
#prg .tier{display:inline-block;width:10px;height:10px;border-radius:50%;margin-inline-start:3px;background:#2b3542}
#prg .tier.on{background:#ffd166}
#prg .cat{font-size:12px;color:#f2c230;margin:10px 2px 5px;font-weight:700}
#prg .sw{display:flex;flex-wrap:wrap;gap:8px}
#prg .sw button{width:92px;padding:6px 4px;border-radius:10px;border:2px solid #2b3542;background:#19202a;color:#dfe5ec;font:12px Rubik,Heebo,sans-serif;cursor:pointer}
#prg .sw button.on{border-color:#f2c230}
#prg .sw button[disabled]{opacity:.38;cursor:default}
#prg .sw span{display:block;height:22px;border-radius:6px;margin-bottom:4px}
#prg .note{font-size:12px;color:#8d98a6;margin-top:8px}
#prgT{position:fixed;top:70px;left:50%;transform:translateX(-50%);z-index:61;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none;direction:rtl}
#prgT div{background:rgba(14,18,24,.92);color:#fff;border-radius:12px;padding:8px 14px;font:600 14px Rubik,Heebo,sans-serif;border-inline-start:4px solid #5fd38a;box-shadow:0 8px 24px rgba(0,0,0,.45);animation:prgIn .3s ease-out;text-align:center}
#prgT small{display:block;font-weight:400;color:#c9d2dc;font-size:12px;margin-top:2px}
@keyframes prgIn{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:none}}
@media (max-width:900px){#prgB{top:228px;font-size:12px}}`;
  document.head.appendChild(css);
  const btn = document.createElement('button'); btn.id = 'prgB'; btn.style.display = 'none'; btn.innerHTML = '<span class="ic ic-cup"></span> אתגרים <i></i>'; btn.title = 'אתגרים והישגים (H)'; document.body.appendChild(btn);
  const box = document.createElement('div'); box.id = 'prg'; document.body.appendChild(box);
  const tw = document.createElement('div'); tw.id = 'prgT'; document.body.appendChild(tw);
  function toast(a, b, col) { const d = document.createElement('div'); d.style.borderInlineStartColor = col || '#5fd38a'; d.innerHTML = esc(a) + (b ? `<small>${esc(b)}</small>` : ''); tw.appendChild(d); while (tw.children.length > 3) tw.firstChild.remove(); setTimeout(() => d.remove(), 4200) }
  let open = false, tab = 'd';
  function panel(on) { open = on; if (!on) document.body.classList.remove('hubP'); box.style.display = on ? 'flex' : 'none'; if (on) draw() }
  const hms = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h >= 24 ? Math.floor(h / 24) + ' ימים ו-' + (h % 24) + ' שע\'' : h + ':' + String(m).padStart(2, '0') + ' שע\'' };
  function row(c, v, ok) { const pc = Math.min(100, v / c.n * 100); return `<div class="r${ok ? ' ok' : ''}"><div class="h"><span>${ok ? '✓ ' : ''}${esc(c.t)}</span><span>${c.f ? c.f(v) : Math.floor(v).toLocaleString('he-IL') + '/' + c.n.toLocaleString('he-IL')}</span></div><div class="bar"><b style="width:${pc}%"></b></div><div class="s"><span>פרס: ${rp(c.r)}</span><span>${ok ? 'הושלם' : ''}</span></div></div>` }
  function draw() {
    if (!open) return; const p = P(), c = roll(p), S = API.S;
    const left = 86400 - c.sec, wleft = ((6 - ((c.day - 3) % 7 + 7) % 7) * 86400) + left;
    let h = `<div class="w"><h2><span><span class="ic ic-cup"></span> אתגרים והישגים</span><button class="x" data-a="x">×</button></h2><div class="s" style="font-size:12px;color:#9aa6b4">⭐ מוניטין ${S.rep || 0} · \u2068${(S.xp || 0).toLocaleString('he-IL')} XP\u2069 · ₪${S.money}${p.ti ? ' · התואר שלך: <b style="color:#ffd166">' + esc(p.ti) + '</b>' : ''}</div>
<div class="tabs">${[['d', 'יומי'], ['w', 'שבועי'], ['a', 'הישגים'], ['c', 'פריטים']].map(([k, n]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    if (tab === 'd' || tab === 'w') {
      const q = tab === 'd' ? p.d : p.w;
      h += `<div class="note" style="margin:0 2px 8px">${tab === 'd' ? 'מתחלפים בעוד ' + hms(left) : 'מתחלפים בעוד ' + hms(wleft)} · ${q.got.length}/${q.ids.length} הושלמו</div>`;
      for (const id of q.ids) { const d = defOf(id); if (d) h += row(d, num(q.p[id]), q.got.includes(id)) }
      h += `<div class="note">${tab === 'd' ? 'אותם אתגרים לכל הרוכבים בעיר היום. מתאפסים בחצות (שעון ישראל' : 'השבוע מתחיל ביום ראשון (שעון ישראל'}${EVH.srv && EVH.srv() ? ', לפי שעון השרת' : ''}).</div>`;
    } else if (tab === 'a') {
      let cat = '';
      for (const a of ACH) {
        if (a.c !== cat) { cat = a.c; h += `<div class="cat">${esc(cat)}</div>` }
        const v = a.v(p.st, p), t = Math.min(p.ach[a.id] || 0, a.n.length), nx = a.n[t], full = t >= a.n.length;
        h += `<div class="r${full ? ' ok' : ''}"><div class="h"><span>${esc(a.t)} ${a.n.map((_, i) => `<i class="tier${i < t ? ' on' : ''}" title="${TN[i]}"></i>`).join('')}</span><span>${full ? 'הושלם' : Math.floor(v).toLocaleString('he-IL') + '/' + nx.toLocaleString('he-IL')}</span></div>${full ? '' : `<div class="bar"><b style="width:${Math.min(100, v / nx * 100)}%"></b></div>`}<div class="s"><span>${esc(a.d)}${t ? ' · דרגה: ' + TN[t - 1] : ''}</span><span>${full ? '' : 'הבא (' + TN[t] + '): ' + rp(TR[t])}${a.cos && t < a.cos[0] ? ' · 👕 ' + COS[a.cos[1]][0] + ' בדרגת ' + TN[a.cos[0] - 1] : ''}</span></div></div>`;
      }
    } else {
      const cur = (API.MP && API.MP.col) || '';
      h += `<div class="cat">חולצות רכיבה</div><div class="sw">`;
      for (const [id, [nm, col]] of Object.entries(COS)) { const own = p.cos.includes(id), a = ACH.find(q => q.cos && q.cos[1] === id); h += `<button data-c="${id}" class="${own && cur === col ? 'on' : ''}" ${own ? '' : 'disabled'} title="${own ? '' : esc(a.t + ' – ' + TN[a.cos[0] - 1])}"><span style="background:${col}"></span>${esc(nm)}${own ? '' : '<br>🔒 ' + esc(a.t)}</button>` }
      h += `</div><div class="cat">תארים</div><div class="sw">`;
      const tit = ACH.filter(a => (p.ach[a.id] || 0) >= 3).map(a => a.t);
      h += tit.length ? tit.map(t => `<button data-ti="${esc(t)}" class="${p.ti === t ? 'on' : ''}">${esc(t)}</button>`).join('') + `<button data-ti="">בלי תואר</button>` : '<div class="note">תואר נפתח בדרגת זהב של כל הישג.</div>';
      h += `</div><div class="note">החולצה נראית אצל חברים מיד, ואצלך מהכניסה הבאה לעיר.</div>`;
    }
    box.innerHTML = h + '</div>';
  }
  box.addEventListener('pointerdown', e => {
    const b = e.target.closest('button'); if (e.target === box) { panel(false); return } if (!b) return; e.stopPropagation();
    if (b.dataset.a === 'x') return panel(false);
    if (b.dataset.t) { tab = b.dataset.t; draw(); return }
    const p = P();
    if (b.dataset.c && p.cos.includes(b.dataset.c)) { const col = COS[b.dataset.c][1]; p.jc = b.dataset.c; if (API.MP) API.MP.col = col; try { localStorage.setItem('drop-mp-col', col) } catch (er) { } API.save(); draw(); return }
    if (b.dataset.ti !== undefined) { p.ti = b.dataset.ti; API.save(); draw() }
  });
  btn.addEventListener('pointerdown', e => { e.stopPropagation(); panel(!open) });
  addEventListener('keydown', e => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.code === 'KeyH' && active() && API.riding()) { panel(!open); e.preventDefault() } else if (e.code === 'Escape' && open) { panel(false); e.stopImmediatePropagation() }
  }, true);
  setInterval(() => { if (open && (tab === 'd' || tab === 'w')) draw() }, 30000);
  setInterval(() => { if (!active()) { btn.style.display = 'none'; if (open && !document.body.classList.contains('hubP')) panel(false) } }, 300); /* בסטורי/חנות/תפריט frame לא נקרא */
  PRH.dbg = { P, roll, bump, onEvent, clock, DAILY, WEEKLY, ACH, Q, draw, panel };
  if (window.__drop) window.__drop.PRH = PRH; /* לבדיקות */
}
