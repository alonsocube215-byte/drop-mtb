/* קריירת רוכב: ליגות, ספונסרים בדויים, חוזים ושיאים. מעל המוניטין הקיים (S.rep) ומעל הסטטיסטיקות של progress.js (S.prog.st).
   מצב ב-S.car (שמירה קיימת). מחובר דרך CRH ב-index.html ו-EVH.subs ב-events.js. אין כאן שום קנייה בכסף אמיתי. */
export default function (API, EVH, CRH) {
  try { if (localStorage.getItem('drop-car') === '0') return } catch (e) { }
  const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const SCORE = ['freestyle', 'tricks'], HARD = ['downhill', 'technical'];
  const SESS = Math.random().toString(36).slice(2, 9); /* מזהה ריצה: חוזי "במפגש אחד" */
  const X = r => `₪${r[0]} · \u2068${r[1]} XP\u2069 · ⭐${r[2]}`;

  /* ---------- ליגות: מוניטין + ביצועים (לא כסף) ---------- */
  const LG = [
    { n: 'מתחיל', c: '#9aa6b4', q: {} },
    { n: 'חובב', c: '#5fd38a', q: { rep: 30, ev: 3 }, r: [100, 100, 0] },
    { n: 'חצי-מקצוען', c: '#2f8de4', q: { rep: 120, ev: 10, win: 2, ct: 2 }, r: [200, 200, 0] },
    { n: 'מקצוען', c: '#b25ee8', q: { rep: 350, win: 8, ct: 6, tier: 10 }, r: [350, 350, 0] },
    { n: 'עילית', c: '#ff8a1f', q: { rep: 800, win: 20, ct: 12, tier: 20, rec: 5 }, r: [500, 500, 0] },
    { n: 'אגדה', c: '#ffd166', q: { rep: 1800, win: 45, ct: 18, tier: 32, rec: 12, mpw: 5 }, r: [800, 800, 0] }];
  const QN = { rep: '⭐ מוניטין', ev: 'אירועים שסיימת', win: 'ניצחונות', ct: 'חוזים שהושלמו', tier: 'דרגות הישגים', rec: 'שיאים אישיים', mpw: 'ניצחונות מול רוכבים' };

  /* ---------- ספונסרים בדויים ---------- */
  const SP = [
    { id: 'afek', n: 'גלגל אפק', d: 'חנות אופניים שכונתית שמחפשת רוכבים צעירים.', lg: 0, rep: 0, col: '#e2572b', cn: 'כתום אפק', C: [
      { t: 'לסיים 2 אירועים', k: 'ev', n: 2, r: [80, 80, 4] },
      { t: 'קומבו של 600 נקודות לפחות', k: 'combo', n: 600, max: 1, r: [80, 80, 4] },
      { t: 'לסיים מרוץ נגד השעון', k: 'ev:timetrial', n: 1, r: [100, 100, 5] },
      { t: 'לנצח באירוע', k: 'win', n: 1, r: [150, 150, 8] }] },
    { id: 'shoko', n: 'שוקו-שקית אנרג\'י', d: 'משקה בדוי לרוכבים שלא עוצרים.', lg: 1, rep: 30, col: '#7b4a2a', cn: 'חום שוקו', C: [
      { t: 'לסיים 3 אירועים בלי לצאת מהמשחק', k: 'ev', n: 3, sess: 1, r: [150, 120, 8] },
      { t: 'ניקוד 1,500 בתחרות טריקים או פריסטייל', k: 'score', n: 1500, max: 1, r: [150, 120, 8] },
      { t: 'לרכוב 5 ק"מ', k: 'km', n: 5, r: [120, 100, 6] },
      { t: 'לעלות לפודיום 3 פעמים', k: 'podium', n: 3, r: [200, 160, 10] }] },
    { id: 'salit', n: 'סלעית צמיגים', d: 'צמיגים בדויים לשבילי עפר ואבנים.', lg: 2, rep: 120, col: '#3d5a3a', cn: 'ירוק סלעית', C: [
      { t: 'לסיים 3 מרוצי דאונהיל', k: 'ev:downhill', n: 3, r: [200, 180, 10] },
      { t: 'לסיים 2 שבילים טכניים', k: 'ev:technical', n: 2, r: [200, 180, 10] },
      { t: 'לסיים 3 אירועים קשים (●●●)', k: 'hard', n: 3, r: [250, 220, 12] },
      { t: 'לנצח במרוץ דאונהיל', k: 'win:downhill', n: 1, r: [300, 250, 15] }] },
    { id: 'kfits', n: 'קפיץ-על בולמים', d: 'בולמים בדויים למי שנוחת חזק.', lg: 3, rep: 350, col: '#c21f3a', cn: 'אדום קפיץ', C: [
      { t: 'קומבו של 2,000 נקודות לפחות', k: 'combo', n: 2000, max: 1, r: [250, 220, 12] },
      { t: 'לשבור 3 שיאים אישיים', k: 'rec', n: 3, r: [250, 220, 12] },
      { t: 'לסיים נגד השעון מתחת לזמן היעד פעמיים', k: 'par', n: 2, r: [300, 260, 15] },
      { t: 'לסיים 4 אירועים בלי לצאת מהמשחק', k: 'ev', n: 4, sess: 1, r: [300, 260, 15] }] },
    { id: 'netz', n: 'נץ קסדות', d: 'קסדות בדויות לרוכבי העילית של העיר.', lg: 4, rep: 800, col: '#0e1a2b', cn: 'כחול לילה', C: [
      { t: 'לנצח ב-5 אירועים', k: 'win', n: 5, r: [400, 350, 20] },
      { t: 'לנצח פעמיים מול רוכבים אחרים', k: 'mpwin', n: 2, r: [400, 350, 20] },
      { t: 'ניקוד 3,500 בתחרות פריסטייל', k: 'score:freestyle', n: 3500, max: 1, r: [400, 350, 20] },
      { t: 'לשבור 5 שיאים אישיים', k: 'rec', n: 5, r: [450, 400, 25] }] }];
  const MAXSP = 2;

  /* ---------- מצב ---------- */
  const num = v => (typeof v === 'number' && isFinite(v) && v >= 0 ? v : 0);
  function K() {
    const S = API.S; let c = S.car;
    if (!c || typeof c !== 'object') c = S.car = {};
    c.lg = num(c.lg); c.sp = c.sp && typeof c.sp === 'object' ? c.sp : {}; c.rec = c.rec && typeof c.rec === 'object' ? c.rec : {};
    c.nrec = num(c.nrec); c.hard = num(c.hard); c.ct = num(c.ct); c.log = Array.isArray(c.log) ? c.log.slice(-25) : []; c.cos = Array.isArray(c.cos) ? c.cos : []; c.eids = Array.isArray(c.eids) ? c.eids.slice(-30) : [];
    for (const s of SP) { const o = c.sp[s.id]; if (o && typeof o === 'object') { o.ci = Math.min(s.C.length, num(o.ci)); if (o.a && typeof o.a !== 'object') o.a = null } else delete c.sp[s.id] }
    return c;
  }
  const PS = () => (API.S.prog && API.S.prog.st) || {};
  const tiers = () => { const a = API.S.prog && API.S.prog.ach; let n = 0; if (a) for (const k in a) n += num(a[k]); return n };
  const val = q => ({ rep: API.S.rep || 0, ev: num(PS().ev), win: num(PS().win), mpw: num(PS().mpw), ct: K().ct, tier: tiers(), rec: K().nrec })[q];
  const okLg = i => Object.entries(LG[i].q).every(([k, n]) => val(k) >= n);
  const active = () => !!(API.owOpen() && !API.inStory() && !document.body.classList.contains('shop3') && API.MAP && API.MAP.id === 'city');

  /* ---------- תור תשלומים (קצב מוגבל, כמו ב-progress.js) ---------- */
  const Q = []; let bud = 300, budX = 300, lt = performance.now();
  const grant = (r, msg, col) => Q.push({ r, msg, col });
  function payTick() {
    const t = performance.now(), dt = Math.min(5, (t - lt) / 1000); lt = t; bud = Math.min(400, bud + dt * 15); budX = Math.min(400, budX + dt * 16);
    const q = Q[0]; if (!q || !active() || bud < q.r[0] || budX < q.r[1]) return;
    Q.shift(); bud -= q.r[0]; budX -= q.r[1]; const S = API.S; S.money += q.r[0]; S.xp += q.r[1]; S.rep = (S.rep || 0) + q.r[2]; API.save();
    const el = $('#hudMoney'); if (el) el.textContent = S.money; toast(q.msg, '+' + X(q.r), q.col); try { API.sfxChime() } catch (e) { }
  }

  /* ---------- קידום חוזים ---------- */
  function feed(key, amt, isMax) {
    const c = K(); let ch = 0;
    for (const s of SP) {
      const o = c.sp[s.id]; if (!o || !o.on || !o.a) continue; const d = s.C[o.a.i]; if (!d || d.k !== key) continue;
      if (d.sess && o.a.sid !== SESS) { o.a.sid = SESS; o.a.p = 0 } /* חוזה של מפגש אחד מתחיל מחדש בכל כניסה */
      o.a.p = isMax ? Math.max(num(o.a.p), amt) : num(o.a.p) + amt; ch = 1;
      if (o.a.p >= d.n) done(s, o, d);
    }
    if (ch) dirty = 1;
  }
  function done(s, o, d) {
    const c = K(); o.a = null; o.ci++; c.ct++; c.log.push([s.id, d.t, Date.now()]); if (c.log.length > 25) c.log.shift();
    grant(d.r, `חוזה הושלם · ${s.n}: ${d.t}`, s.col);
    if (o.ci >= s.C.length && !c.cos.includes(s.id)) { c.cos.push(s.id); toast(`כל החוזים של ${s.n} הושלמו!`, `חולצת ספונסר: ${s.cn} · התואר "רוכב/ת ${s.n}"`, s.col) }
  }
  /* ---------- תוצאות אירועים: שיאים, אירועים קשים, חוזים ---------- */
  function onRes(d, remote) {
    if (!active() || !d || typeof d.id !== 'string' || d.dq || !(d.place > 0)) return;
    const c = K(); if (c.eids.includes(d.id)) return; c.eids.push(d.id);
    const n = Array.isArray(d.res) ? d.res.length : 1, sc = SCORE.includes(d.t), v = num(+d.v);
    feed('ev', 1); feed('ev:' + d.t, 1);
    if (d.place === 1) { feed('win', 1); feed('win:' + d.t, 1); if (remote && n > 1) feed('mpwin', 1) }
    if (d.place <= 3) feed('podium', 1);
    if (sc) { feed('score', v, 1); feed('score:' + d.t, v, 1) }
    if (d.t === 'timetrial' && d.par > 0 && v > 0 && v <= d.par * 1000) feed('par', 1);
    if (HARD.includes(d.t)) { c.hard++; feed('hard', 1); grant([0, 0, 2], 'אירוע קשה הושלם', '#ff9d4d') }
    if (v > 0 && typeof d.s === 'number') { /* שיא אישי לכל מסלול/זירה */
      const k = d.t + ':' + d.s, old = c.rec[k];
      if (old === undefined) c.rec[k] = v;
      else if (sc ? v > old : v < old) { c.rec[k] = v; c.nrec++; feed('rec', 1); grant([0, 0, 3], 'שיא אישי חדש!', '#ffd166') }
    }
    dirty = 1;
  }
  (EVH.subs = EVH.subs || []).push(onRes);
  CRH.on = (k, v) => { if (active() && k === 'pts' && v > 0) feed('combo', Math.min(5000, v), 1) };

  /* ---------- כל פריים ---------- */
  let px = null, pz = null, acc = 0, t1 = 0, dirty = 0;
  CRH.frame = dt => {
    payTick(); const on = active(); btn.style.display = on ? '' : 'none'; if (!on) { px = null; return }
    const G = API.G; if (G) { if (px !== null && !G.dead) { const d = Math.hypot(G.x - px, G.z - pz); if (d < 3) acc += d } px = G.x; pz = G.z }
    t1 += dt; if (t1 < 1) return; t1 = 0;
    if (acc > 50) { feed('km', acc / 1000); acc = 0 }
    const c = K(); while (c.lg < LG.length - 1 && okLg(c.lg + 1)) { c.lg++; const L = LG[c.lg]; grant(L.r, `עלית לליגת ${L.n}!`, L.c); dirty = 1 }
    btn.querySelector('i').textContent = LG[c.lg].n;
    if (dirty) { dirty = 0; API.save(); if (open) draw() }
  };

  /* ---------- ממשק ---------- */
  const css = document.createElement('style');
  css.textContent = `#carB{position:fixed;left:14px;top:276px;z-index:30;background:rgba(14,18,24,.82);color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:12px;padding:6px 10px;font:600 13px Rubik,Heebo,sans-serif;cursor:pointer;pointer-events:auto;display:flex;gap:6px;align-items:center;backdrop-filter:blur(6px)}
#carB i{font-style:normal;color:#8fd3ff;font-size:12px}
#car{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.45);pointer-events:auto;direction:rtl}
#car .w{width:min(580px,94vw);max-height:86vh;overflow:auto;background:#12171f;color:#e9eef5;border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:14px 16px;font:14px Rubik,Heebo,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.6)}
#car h2{margin:0;font-size:19px;display:flex;justify-content:space-between;align-items:center}
#car .x{background:none;border:0;color:#aab;font-size:22px;cursor:pointer}
#car .tabs{display:flex;gap:6px;margin:10px 0}
#car .tabs button{flex:1;background:#1d2530;color:#cfd6e0;border:1px solid #2b3542;border-radius:10px;padding:7px;font:600 13px Rubik,Heebo,sans-serif;cursor:pointer}
#car .tabs button.on{background:#8fd3ff;color:#111;border-color:#8fd3ff}
#car .lg{display:flex;gap:4px;margin:8px 0 12px}
#car .lg span{flex:1;text-align:center;font-size:11px;padding:5px 2px;border-radius:8px;background:#1d2530;color:#6f7b89;border:1px solid #2b3542}
#car .lg span.on{color:#111;font-weight:700}
#car .r{background:#19202a;border:1px solid #252f3b;border-radius:12px;padding:9px 11px;margin-bottom:7px}
#car .r.ok{border-color:#3fb950;background:#15231b}
#car .h{display:flex;justify-content:space-between;gap:8px;font-weight:600;align-items:center}
#car .s{font-size:12px;color:#9aa6b4;margin-top:3px}
#car .bar{height:7px;border-radius:5px;background:#28323f;margin-top:6px;overflow:hidden}
#car .bar b{display:block;height:100%;background:linear-gradient(90deg,#8fd3ff,#2f8de4)}
#car .cat{font-size:12px;color:#8fd3ff;margin:10px 2px 5px;font-weight:700}
#car .btn{background:#f2c230;color:#111;border:0;border-radius:9px;padding:6px 11px;font:700 12px Rubik,Heebo,sans-serif;cursor:pointer}
#car .btn.g{background:#2b3542;color:#dfe5ec}
#car .btn[disabled]{opacity:.4;cursor:default}
#car .sw{display:inline-block;width:14px;height:14px;border-radius:4px;vertical-align:-2px;margin-inline-end:5px;border:1px solid rgba(255,255,255,.3)}
#car .note{font-size:12px;color:#8d98a6;margin-top:8px}
#carT{position:fixed;top:118px;left:50%;transform:translateX(-50%);z-index:61;display:flex;flex-direction:column;gap:6px;align-items:center;pointer-events:none;direction:rtl}
#carT div{background:rgba(14,18,24,.92);color:#fff;border-radius:12px;padding:8px 14px;font:600 14px Rubik,Heebo,sans-serif;border-inline-start:4px solid #8fd3ff;box-shadow:0 8px 24px rgba(0,0,0,.45);text-align:center}
#carT small{display:block;font-weight:400;color:#c9d2dc;font-size:12px;margin-top:2px}
@media (max-width:900px){#carB{top:268px;font-size:12px}}`;
  document.head.appendChild(css);
  const btn = document.createElement('button'); btn.id = 'carB'; btn.style.display = 'none'; btn.innerHTML = '<span class="ic ic-medal"></span> קריירה <i></i>'; btn.title = 'קריירה וספונסרים (K)'; document.body.appendChild(btn);
  const box = document.createElement('div'); box.id = 'car'; document.body.appendChild(box);
  const tw = document.createElement('div'); tw.id = 'carT'; document.body.appendChild(tw);
  function toast(a, b, col) { const d = document.createElement('div'); d.style.borderInlineStartColor = col || '#8fd3ff'; d.innerHTML = esc(a) + (b ? `<small>${esc(b)}</small>` : ''); tw.appendChild(d); while (tw.children.length > 3) tw.firstChild.remove(); setTimeout(() => d.remove(), 4500) }
  let open = false, tab = 'o';
  function panel(on) { open = on; if (!on) document.body.classList.remove('hubP'); box.style.display = on ? 'flex' : 'none'; if (on) draw() }
  const fmtN = v => Math.floor(v).toLocaleString('he-IL');
  function draw() {
    if (!open) return; const c = K(), S = API.S, L = LG[c.lg], nx = LG[c.lg + 1];
    let h = `<div class="w"><h2><span><span class="ic ic-medal"></span> הקריירה שלי</span><button class="x" data-a="x">×</button></h2>
<div class="lg">${LG.map((l, i) => `<span class="${i <= c.lg ? 'on' : ''}" style="${i <= c.lg ? 'background:' + l.c + ';border-color:' + l.c : ''}">${l.n}</span>`).join('')}</div>
<div class="tabs">${[['o', 'סקירה'], ['s', 'ספונסרים'], ['c', 'חוזים']].map(([k, n]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    if (tab === 'o') {
      h += `<div class="r"><div class="h"><span>ליגה: <b style="color:${L.c}">${L.n}</b></span><span>⭐ ${fmtN(S.rep || 0)} מוניטין</span></div><div class="s">${c.cos.length ? 'התואר שלך: רוכב/ת ' + esc(SP.find(s => s.id === c.cos[c.cos.length - 1]).n) : 'עוד אין תואר ספונסר'}</div></div>`;
      if (nx) {
        h += `<div class="cat">כדי לעלות לליגת ${nx.n}</div>`;
        for (const [k, n] of Object.entries(nx.q)) { const v = val(k); h += `<div class="r${v >= n ? ' ok' : ''}"><div class="h"><span>${v >= n ? '✓ ' : ''}${QN[k]}</span><span>${fmtN(Math.min(v, n))}/${fmtN(n)}</span></div><div class="bar"><b style="width:${Math.min(100, v / n * 100)}%"></b></div></div>` }
        h += `<div class="note">בונוס עלייה: ${X(nx.r)}. העלייה תלויה בניצחונות, בחוזים ובהישגים – לא בכסף.</div>`;
      } else h += `<div class="note">הגעת לפסגה. אגדה של ראש העין.</div>`;
      h += `<div class="cat">הישגי קריירה</div><div class="r"><div class="s" style="font-size:13px;color:#dfe5ec;line-height:1.9">🏆 ניצחונות: ${fmtN(val('win'))} · 🏁 אירועים: ${fmtN(val('ev'))} · 🤝 ניצחונות מול רוכבים: ${fmtN(val('mpw'))}<br>📈 שיאים אישיים שנשברו: ${fmtN(c.nrec)} · ⛰️ אירועים קשים: ${fmtN(c.hard)}<br>📝 חוזים שהושלמו: ${fmtN(c.ct)} · 👕 ספונסרים שהושלמו: ${c.cos.length}/${SP.length} · 🎖️ דרגות הישגים: ${tiers()}</div></div>`;
    } else if (tab === 's') {
      const nOn = SP.filter(s => c.sp[s.id] && c.sp[s.id].on).length;
      h += `<div class="note" style="margin:0 2px 8px">אפשר לחתום עם עד ${MAXSP} ספונסרים בבת אחת. כל ספונסר נותן חוזה אחד בכל פעם. אפשר לעזוב ולחזור (החוזה הפתוח מתבטל).</div>`;
      for (const s of SP) {
        const o = c.sp[s.id], can = c.lg >= s.lg && (S.rep || 0) >= s.rep, on = o && o.on, fin = o && o.ci >= s.C.length, d = o && s.C[o.ci];
        h += `<div class="r${fin ? ' ok' : ''}"><div class="h"><span><i class="sw" style="background:${s.col}"></i>${esc(s.n)}</span><span>${fin ? '✓ הושלם' : on ? '<button class="btn g" data-q="' + s.id + '">לעזוב</button>' : `<button class="btn" data-j="${s.id}" ${can && nOn < MAXSP ? '' : 'disabled'}>לחתום</button>`}</span></div>
<div class="s">${esc(s.d)} · דרישות: ליגת ${LG[s.lg].n}, ⭐${s.rep} · חוזים ${o ? Math.min(o.ci, s.C.length) : 0}/${s.C.length} · פרס סיום: 👕 ${esc(s.cn)} ותואר</div>`;
        if (on && d) {
          const a = o.a, p = a ? (d.sess && a.sid !== SESS ? 0 : num(a.p)) : 0;
          h += `<div class="r" style="margin:8px 0 0;background:#141a22"><div class="h"><span>${a ? '📝 ' : ''}${esc(d.t)}${d.sess ? ' <small style="color:#ff9d4d">(במפגש אחד)</small>' : ''}</span>${a ? `<span>${d.k === 'km' ? p.toFixed(1) : fmtN(Math.min(p, d.n))}/${fmtN(d.n)}</span>` : `<button class="btn" data-a2="${s.id}">לקבל חוזה</button>`}</div>${a ? `<div class="bar"><b style="width:${Math.min(100, p / d.n * 100)}%"></b></div>` : ''}<div class="s">פרס: ${X(d.r)}${a ? ' · <a href="#" data-x2="' + s.id + '" style="color:#ff9d4d">לבטל חוזה</a>' : ''}</div></div>`;
        }
        if (fin) h += `<div class="s"><button class="btn g" data-w="${s.id}">ללבוש ${esc(s.cn)}</button></div>`;
        h += `</div>`;
      }
    } else {
      const act = SP.filter(s => c.sp[s.id] && c.sp[s.id].on && c.sp[s.id].a);
      h += `<div class="cat">חוזים פעילים</div>` + (act.length ? act.map(s => { const o = c.sp[s.id], d = s.C[o.ci], p = d.sess && o.a.sid !== SESS ? 0 : num(o.a.p); return `<div class="r"><div class="h"><span>${esc(s.n)}: ${esc(d.t)}</span><span>${d.k === 'km' ? p.toFixed(1) : fmtN(Math.min(p, d.n))}/${fmtN(d.n)}</span></div><div class="bar"><b style="width:${Math.min(100, p / d.n * 100)}%"></b></div><div class="s">פרס: ${X(d.r)}</div></div>` }).join('') : '<div class="note">אין חוזה פעיל. חותמים עם ספונסר ומקבלים חוזה בלשונית "ספונסרים".</div>');
      const av = SP.filter(s => c.sp[s.id] && c.sp[s.id].on && !c.sp[s.id].a && c.sp[s.id].ci < s.C.length);
      if (av.length) h += `<div class="cat">חוזים זמינים</div>` + av.map(s => { const d = s.C[c.sp[s.id].ci]; return `<div class="r"><div class="h"><span>${esc(s.n)}: ${esc(d.t)}</span><button class="btn" data-a2="${s.id}">לקבל</button></div><div class="s">פרס: ${X(d.r)}</div></div>` }).join('');
      h += `<div class="cat">חוזים שהושלמו</div>` + (c.log.length ? c.log.slice().reverse().map(([id, t]) => { const s = SP.find(q => q.id === id); return `<div class="r ok"><div class="h"><span>✓ ${esc(s ? s.n : id)}: ${esc(t)}</span></div></div>` }).join('') : '<div class="note">עוד לא הושלמו חוזים.</div>');
    }
    box.innerHTML = h + '</div>';
  }
  box.addEventListener('pointerdown', e => {
    if (e.target === box) { panel(false); return }
    const b = e.target.closest('button,a'); if (!b) return; e.preventDefault(); e.stopPropagation();
    const c = K(), D = b.dataset;
    if (D.a === 'x') return panel(false);
    if (D.t) { tab = D.t; draw(); return }
    if (D.j) { const s = SP.find(q => q.id === D.j), n = SP.filter(q => c.sp[q.id] && c.sp[q.id].on).length; if (s && c.lg >= s.lg && (API.S.rep || 0) >= s.rep && n < MAXSP) { c.sp[s.id] = Object.assign(c.sp[s.id] || { ci: 0, a: null }, { on: 1 }); toast('חתמת עם ' + s.n, 'החוזה הראשון מחכה לך', s.col) } }
    if (D.q && c.sp[D.q]) { c.sp[D.q].on = 0; c.sp[D.q].a = null }
    if (D.a2 && c.sp[D.a2] && c.sp[D.a2].on && !c.sp[D.a2].a) { c.sp[D.a2].a = { i: c.sp[D.a2].ci, p: 0, sid: SESS } }
    if (D.x2 && c.sp[D.x2]) c.sp[D.x2].a = null;
    if (D.w && c.cos.includes(D.w)) { const s = SP.find(q => q.id === D.w); if (API.MP) API.MP.col = s.col; try { localStorage.setItem('drop-mp-col', s.col) } catch (er) { } toast('חולצת ' + s.n, 'אצל חברים מיד, אצלך מהכניסה הבאה', s.col) }
    API.save(); draw();
  });
  btn.addEventListener('pointerdown', e => { e.stopPropagation(); panel(!open) });
  addEventListener('keydown', e => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.code === 'KeyK' && active() && API.riding()) { panel(!open); e.preventDefault() } else if (e.code === 'Escape' && open) { panel(false); e.stopImmediatePropagation() }
  }, true);
  setInterval(() => { if (!active()) { btn.style.display = 'none'; if (open && !document.body.classList.contains('hubP')) panel(false) } }, 300);
  CRH.dbg = { K, SP, LG, Q, onRes, feed, draw, panel, SESS };
  if (window.__drop) window.__drop.CRH = CRH;
}
