/* אירועי עולם (עולם פתוח בלבד): לוח אירועים, סמנים בעולם ובמפות, הצטרפות, ספירה לאחור, תוצאות ופרסים.
   הלוגיקה עצמה ב-server/src/eventsCore.js. עם שרת Colyseus – השרת מנהל ומאמת; בלי שרת – אותו מנהל רץ כאן לשחקן יחיד.
   מחובר ל-index.html דרך EVH: frame / pts / mini / big / ev / evr / room. */
export default function (API, EVH) {
  try { if (localStorage.getItem('drop-ev') === '0') return } catch (e) { } /* כיבוי לבדיקות */
  const T = API.THREE, TAU = Math.PI * 2;
  let C = null, host = null, L = { now: 0, ev: [] }, off = 0, seen = 0, acc = 0, lastPts = 0, lastPose = 0, lastTick = 0, lastUI = 0;
  let open = true, sel = null, scene = null, pool = null, res = null, resT = 0, goFlash = 0, pend = [];
  fetch('server/src/eventsCore.js').then(r => r.text()).then(src => { const m = { exports: {} }; new Function('module', 'exports', src)(m, m.exports); C = m.exports }).catch(e => console.warn('[events]', e));

  /* שרת שעונה על אירועים: חיבור פתוח שכבר שלח רשימה */
  const room = () => { const r = EVH.room; return r && seen && r.connection && r.connection.isOpen ? r : null };
  let asked = 0;
  const myId = () => room() ? EVH.room.sessionId : 'me';
  const now = () => Date.now() + off;
  EVH.now = () => (seen ? now() : Date.now()); EVH.srv = () => !!seen; /* שעון השרת לאתגרים */
  const D = e => C.DEFS[e.t];
  const start = e => C.startOf(e.t, e.s);
  const mine = () => L.ev.find(e => e.ph !== 'done' && e.p.some(p => p[0] === myId()));
  /* לרוחות ולחבורות (social.js) */
  EVH.cur = () => { const e = mine(); return e && C ? { id: e.id, t: e.t, s: e.s, ph: e.ph, go: e.go, D: C.DEFS[e.t] } : null }; EVH.core = () => C;
  const meP = e => e && e.p.find(p => p[0] === myId());
  const mm = ms => { ms = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(ms / 60) + ':' + String(ms % 60).padStart(2, '0') };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const fmtD = d => d < 1000 ? Math.round(d) + ' מ\'' : (d / 1000).toFixed(1) + ' ק"מ';
  const active = () => API.owOpen() && !(API.inStory && API.inStory()) && !document.body.classList.contains('shop3') && API.MAP && API.MAP.id === 'city';

  /* לכרטיס בתפריט הראשי: רק מה שהשרת שלח */
  EVH.board = () => !C || !room() ? [] : L.ev.filter(e => e.ph !== 'done').map(e => ({ id: e.id, name: D(e).name, ph: e.ph, left: (e.ph === 'open' ? e.go : e.end) - now(), path: D(e).kind === 'route' ? C.spotOf(e.t, e.s) : [start(e)] })).filter(e => e.left > 0).sort((a, b) => a.left - b.left);

  /* ---- שרת ---- */
  EVH.ev = d => { if (!d || !Array.isArray(d.ev) || typeof d.now !== 'number') return; L = d; off = d.now - Date.now(); seen = Date.now(); host = null; if (EVH.room) EVH.room._evOk = 1 };
  EVH.evr = d => result(d);
  const send = (t, d) => { try { EVH.room.send(t, d) } catch (e) { } };
  function join(id) { if (room()) send('evJoin', { id }); else if (host) { host.join('me', 'me', (API.MP && API.MP.name) || 'אני', id); L = host.list(Date.now()) } }
  function leave(id) { if (room()) send('evLeave', { id }); else if (host) { host.leave('me', id); L = host.list(Date.now()) } }
  EVH.pts = v => { const e = mine(); if (!e || e.ph !== 'live' || D(e).kind !== 'score') return; if (room()) acc += v; else if (host) host.pts('me', v, Date.now()) };

  /* ---- פרסים: פעם אחת לכל אירוע (גם אם ההודעה מגיעה פעמיים) ---- */
  function payout(d) {
    const S = API.S; if (!S) return;
    S.evGot = Array.isArray(S.evGot) ? S.evGot : [];
    if (S.evGot.includes(d.id)) return;
    S.evGot.push(d.id); if (S.evGot.length > 30) S.evGot.splice(0, S.evGot.length - 30);
    const [m, xp, rp] = d.rew; S.money += m; S.xp += xp; S.rep = (S.rep || 0) + rp; API.save();
    const el = document.getElementById('hudMoney'); if (el) el.textContent = S.money;
    if (m) API.pop(`+${m} ₪ · ${xp} XP · ⭐${rp}`, '#5fd38a');
    try { API.sfxChime() } catch (e) { }
  }
  function result(d) {
    if (!d || typeof d.id !== 'string') return;
    if (d.dns) { API.pop('לא הגעת לקו הזינוק בזמן', '#ff9d4d'); return }
    if (d.cancel) { API.pop('האירוע בוטל: לא היו מספיק רוכבים', '#ff9d4d'); return }
    if (!C || !C.DEFS[d.t] || !Array.isArray(d.rew)) return;
    d.rew = d.rew.map(v => Math.max(0, Math.min(1000, Math.round(+v) || 0)));
    res = d; resT = Date.now();
    { const e = (L.ev || []).find(q => q.id === d.id); if (e && typeof e.s === 'number') d.s = e.s } /* המסלול, לשיאים */
    if (EVH.res) try { EVH.res(d, !!room()) } catch (e) { console.error(e) }
    if (EVH.subs) for (const f of EVH.subs) try { f(d, !!room()) } catch (e) { console.error(e) }
    if (d.rew.some(v => v > 0)) { if (active()) payout(d); else pend.push(d) }
  }

  /* ---- ממשק ---- */
  const css = document.createElement('style');
  css.textContent = `#evp{position:fixed;top:76px;right:14px;width:270px;z-index:30;font-family:Heebo,sans-serif;color:#fff;direction:rtl;user-select:none}
#evp .hd{display:flex;justify-content:space-between;align-items:center;background:rgba(14,17,23,.78);border-radius:12px;padding:7px 12px;font-weight:800;font-size:14px;cursor:pointer;backdrop-filter:blur(4px)}
#evp .hd small{font-weight:600;opacity:.8}
#evp .c{background:rgba(14,17,23,.72);border-radius:12px;margin-top:6px;padding:8px 11px;font-size:13px;cursor:pointer;border-right:4px solid var(--k);backdrop-filter:blur(4px)}
#evp .c.me{background:rgba(30,40,30,.85)}#evp .c b{font-size:14px}#evp .r{display:flex;justify-content:space-between;gap:6px;opacity:.92;margin-top:2px}
#evp .dt{margin-top:6px;font-size:12.5px;line-height:1.45;opacity:.95}#evp .bt{display:flex;gap:6px;margin-top:7px}
#evp button{flex:1;border:0;border-radius:9px;padding:6px 4px;font:700 13px Heebo,sans-serif;cursor:pointer;background:#f2c230;color:#1a1a1a}#evp button.g{background:rgba(255,255,255,.16);color:#fff}
#evb{position:fixed;bottom:118px;left:50%;transform:translateX(-50%);z-index:31;font:800 17px Heebo,sans-serif;color:#fff;background:rgba(14,17,23,.75);padding:8px 18px;border-radius:14px;direction:rtl;pointer-events:none;display:none;white-space:nowrap}
#evb.big{font-size:64px;background:none;text-shadow:0 3px 14px rgba(0,0,0,.6);top:30%}
#evr{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:40;width:330px;background:rgba(14,17,23,.92);border-radius:16px;padding:16px 18px;color:#fff;font-family:Heebo,sans-serif;direction:rtl;display:none;cursor:pointer;box-shadow:0 10px 40px rgba(0,0,0,.5)}
#evr h3{margin:0 0 4px;font:800 20px Rubik,Heebo,sans-serif}#evr .pl{font-size:34px;font-weight:800;color:#f2c230}#evr table{width:100%;font-size:13px;margin-top:8px;border-collapse:collapse}#evr td{padding:2px 0}#evr .rw{margin-top:8px;font-weight:700;color:#5fd38a}
@media (max-width:900px){#evp{width:230px;top:64px;font-size:12px}#evp .c{padding:6px 9px}}`;
  document.head.appendChild(css);
  const P = document.createElement('div'); P.id = 'evp'; document.body.appendChild(P);
  const B = document.createElement('div'); B.id = 'evb'; document.body.appendChild(B);
  const R = document.createElement('div'); R.id = 'evr'; document.body.appendChild(R);
  R.addEventListener('pointerdown', () => { res = null; R.style.display = 'none' });
  P.addEventListener('pointerdown', ev => {
    ev.stopPropagation();
    const a = ev.target.closest('[data-a]'); if (!a) return;
    const k = a.dataset.a, id = a.dataset.id;
    if (k === 'hd') open = !open;
    else if (k === 'sel') sel = sel === id ? null : id;
    else if (k === 'join') join(id);
    else if (k === 'leave') leave(id);
    else if (k === 'tp') { const e = L.ev.find(q => q.id === id); if (e) { const s = start(e), sp = C.spotOf(e.t, e.s); const n = D(e).kind === 'route' ? sp[1] : [s[0], s[1] - 1]; API.tpGo(s[0], s[1], Math.atan2(n[0] - s[0], -(n[1] - s[1])), 0) } }
    lastUI = 0;
  });
  addEventListener('keydown', ev => {
    if (ev.code !== 'KeyJ' || ev.repeat || !active() || !API.riding() || !C || /INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) return;
    const e = near(); if (e) join(e.id);
  });
  /* אירוע פתוח שאני עומד בנקודת ההתחלה שלו */
  function near() {
    if (mine()) return null;
    const G = API.G;
    return L.ev.find(e => e.ph === 'open' && dist([G.x, G.z], start(e)) < (D(e).kind === 'score' ? C.spotOf(e.t, e.s)[2] : 15));
  }
  const dots = n => '●'.repeat(n) + '○'.repeat(3 - n);
  function panel() {
    const G = API.G, me = mine(), t = now(), rep = (API.S && API.S.rep) || 0;
    const evs = L.ev.slice().sort((a, b) => (a.ph === 'done') - (b.ph === 'done') || dist([G.x, G.z], start(a)) - dist([G.x, G.z], start(b)));
    let h = `<div class="hd" data-a="hd"><span><span class="ic ic-flag"></span> אירועים בעיר (${evs.filter(e => e.ph !== 'done').length})</span><small>⭐ מוניטין ${rep} ${open ? '▴' : '▾'}</small></div>`;
    const vis = me ? evs.filter(e => e === me || e.id === sel) : evs.slice(0, 4);
    if (open) for (const e of vis) {
      const d = D(e), dd = dist([G.x, G.z], start(e)), joined = !!meP(e), n = e.p.length;
      const st = e.ph === 'open' ? `הרשמה · ${mm(e.go - t)}` : e.ph === 'live' ? `במרוץ · ${mm(e.end - t)}` : 'הסתיים';
      h += `<div class="c${joined ? ' me' : ''}" style="--k:${d.col}" data-a="sel" data-id="${e.id}"><div class="r"><b>${d.name}</b><span>${st}</span></div>
<div class="r"><span>${fmtD(dd)}${d.kind === 'score' ? ' · ' + API.esc(C.spotOf(e.t, e.s)[3]) : ''}</span><span>₪${d.rew[0]} · ⭐${d.rew[2]} · 👥${n}</span></div>`;
      if (sel === e.id) {
        const sp = C.spotOf(e.t, e.s), info = d.kind === 'route' ? `${sp.length - 1} נקודות · ${fmtD(C.routeLen(sp))}` + (e.t === 'timetrial' ? ` · יעד ${mm(C.parOf(e.t, e.s) * 1000)}` : '') : `יעד ${d.target} נק'`;
        h += `<div class="dt">${d.desc}<br>פרס: ₪${d.rew[0]} · ${d.rew[1]} XP · ⭐${d.rew[2]}<br>קושי ${dots(d.diff)} · משך ${mm(d.dur * 1000)} · ${info}`;
        if (n) h += `<br>משתתפים: ${e.p.map(p => API.esc(p[1])).join(', ')}`;
        if (e.res && e.res.length) h += `<br>תוצאות: ${e.res.slice(0, 3).map((r, i) => `${i + 1}. ${API.esc(r[0])} (${d.kind === 'route' ? mm(r[1]) : r[1]})`).join(' · ')}`;
        h += `</div>`;
        if (e.ph === 'open') h += `<div class="bt">${joined ? `<button class="g" data-a="leave" data-id="${e.id}">ביטול הרשמה</button>` : me ? '' : `<button data-a="join" data-id="${e.id}">הצטרפות</button>`}<button class="g" data-a="tp" data-id="${e.id}">שיגור לזינוק</button></div>`;
      }
      h += `</div>`;
    }
    if (h !== P._h) { P._h = h; P.innerHTML = h }
  }
  function banner() {
    const G = API.G, e = mine(), t = now(), here = [G.x, G.z];
    let s = '', big = false;
    if (e) {
      const d = D(e), p = meP(e), sp = C.spotOf(e.t, e.s);
      if (e.ph === 'open') {
        const left = e.go - t, ok = dist(here, start(e)) < (d.kind === 'score' ? sp[2] : C.START_R);
        if (left <= 3500 && ok) { s = String(Math.max(1, Math.ceil(left / 1000))); big = true }
        else s = ok ? `${d.name}: בקו הזינוק ✓ · יוצאים בעוד ${mm(left)}` : `סע לקו הזינוק · ${fmtD(dist(here, start(e)))} · יוצאים בעוד ${mm(left)}`;
        goFlash = e.go;
      } else if (e.ph === 'live') {
        if (t - goFlash < 1200 && goFlash) { s = 'צא!'; big = true }
        else if (p && p[5]) s = 'נפסלת (שיגור או זמן לא אמין)';
        else if (d.coop) s = `${d.name} · נאספו ${e.g || 0}/${sp.length - 1} (שלך ${p ? p[2] : 0}) · ${mm(t - e.go)}`;
        else if (d.kind === 'route') s = p && p[3] ? `סיימת: ${mm(p[3])} · מחכים לאחרים` : `${d.name} · נקודה ${p ? p[2] : 0}/${sp.length - 1} · ${mm(t - e.go)}`;
        else { const inA = dist(here, sp) < sp[2] + 10; s = `${d.name} · ${p ? p[4] : 0}/${d.target} נק' · נשאר ${mm(e.end - t)}${inA ? '' : ' · חזור לזירה!'}` }
      }
    } else { const n = near(); if (n) s = `J – הצטרפות: ${D(n).name}` }
    B.textContent = s; B.style.display = s ? 'block' : 'none'; B.classList.toggle('big', big);
    /* תוצאות */
    if (res && Date.now() - resT < 14000 && C.DEFS[res.t]) {
      const d = C.DEFS[res.t];
      const rows = (res.res || []).slice(0, 5).map((r, i) => `<tr><td>${i + 1}.</td><td>${API.esc(r[0])}</td><td style="text-align:left">${d.kind === 'route' ? mm(r[1]) : r[1] + ' נק\''}</td></tr>`).join('');
      const h = `<h3>${d.name} – תוצאות</h3><div class="pl">${res.dq ? 'נפסלת' : res.place ? 'מקום ' + res.place + ' מתוך ' + res.of : 'לא סיימת'}</div>
${res.place && d.kind === 'route' ? `<div>הזמן שלך: ${mm(res.v)}${res.t === 'timetrial' ? ` (יעד ${mm(res.par * 1000)})` : ''}</div>` : res.place ? `<div>הניקוד שלך: ${res.v}</div>` : ''}
<table>${rows}</table>${res.rew.some(v => v) ? `<div class="rw">+${res.rew[0]} ₪ · +${res.rew[1]} XP · +${res.rew[2]} ⭐ מוניטין</div>` : ''}<div style="opacity:.6;font-size:11px;margin-top:6px">לחיצה לסגירה</div>`;
      if (R._h !== h) { R._h = h; R.innerHTML = h } R.style.display = 'block';
    } else if (R.style.display !== 'none') { R.style.display = 'none'; res = null }
  }

  /* ---- סמנים בעולם: מאגר קבוע של 16 עמודי אור + טבעות (נבנה פעם אחת לכל סצנה) ---- */
  const beamG = new T.CylinderGeometry(1.1, 1.1, 50, 14, 1, true).translate(0, 25, 0);
  const ringG = new T.RingGeometry(.9, 1, 56).rotateX(-Math.PI / 2);
  function mkPool(sc) {
    const mk = () => {
      const g = new T.Group();
      const b = new T.Mesh(beamG, new T.MeshBasicMaterial({ transparent: true, opacity: .3, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }));
      const r = new T.Mesh(ringG, new T.MeshBasicMaterial({ transparent: true, opacity: .75, depthWrite: false, side: T.DoubleSide }));
      b.frustumCulled = r.frustumCulled = true; g.add(b, r); g.userData.dyn = g.userData.mark = 1; b.userData.dyn = r.userData.dyn = 1; g.visible = false; sc.add(g); return g;
    };
    return Array.from({ length: 16 }, mk);
  }
  function place(g, x, z, col, rad, op) {
    g.visible = true; g.children[0].material.opacity = op;
    const k = x + ',' + z + col + rad; if (g.userData.k === k) return; g.userData.k = k; /* גובה וצבע רק כשהסמן זז */
    g.position.set(x, API.owH(x, z) + .08, z);
    g.children[0].material.color.set(col); g.children[0].scale.set(rad > 4 ? 2.2 : 1, 1, rad > 4 ? 2.2 : 1);
    g.children[1].material.color.set(col); g.children[1].scale.setScalar(rad);
    g.updateMatrixWorld(true);
  }
  function markers(dt) {
    const W = API.G && API.G.W; if (!W || !W.scene) return;
    if (scene !== W.scene || !pool) { scene = W.scene; pool = mkPool(scene) }
    let k = 0; const show = active(), e0 = mine(), pul = .22 + .1 * Math.sin(Date.now() / 300);
    if (show) {
      for (const e of L.ev) {
        if (e.ph === 'done' || k >= 4) continue;
        if (e0 && e0.ph === 'live' && e !== e0) continue;
        const d = D(e), s = start(e), sp = C.spotOf(e.t, e.s);
        if (e0 === e && e.ph === 'live' && d.kind === 'route') continue;
        place(pool[k++], s[0], s[1], d.col, d.kind === 'score' ? sp[2] : 6, pul);
      }
      if (e0 && e0.ph === 'live' && D(e0).kind === 'route') {
        const d = D(e0), sp = C.spotOf(e0.t, e0.s), p = meP(e0);
        const todo = d.any ? sp.map((q, i) => i).filter(i => i > 0) : [p ? p[2] + 1 : 1];
        for (const i of todo) { if (k >= pool.length || !sp[i]) break; place(pool[k++], sp[i][0], sp[i][1], i === sp.length - 1 ? '#ffffff' : '#f2c230', d.cpR * .8, .38) }
      }
    }
    for (; k < pool.length; k++) pool[k].visible = false;
  }

  /* ---- מיני-מפה ומפה גדולה ---- */
  EVH.mini = (x, Zm, o) => {
    if (!C || !active()) return;
    const e0 = mine();
    for (const e of L.ev) {
      if (e.ph === 'done' || (e0 && e0.ph === 'live' && e !== e0)) continue;
      const d = D(e); let pts = [start(e)];
      if (e === e0 && e.ph === 'live' && d.kind === 'route') { const sp = C.spotOf(e.t, e.s), p = meP(e); pts = d.any ? sp.slice(1) : [sp[(p ? p[2] : 0) + 1] || sp.at(-1)] }
      for (const q of pts) {
        let dx = (q[0] - o.x) * Zm, dz = (q[1] - o.z) * Zm; const r = Math.hypot(dx, dz);
        if (r > 70) { dx *= 70 / r; dz *= 70 / r }
        x.fillStyle = e === e0 && e.ph === 'live' ? '#f2c230' : d.col; x.strokeStyle = '#fff'; x.lineWidth = 1.5;
        x.beginPath(); x.arc(dx, dz, r > 70 ? 3.5 : 5, 0, TAU); x.fill(); x.stroke();
      }
    }
  };
  EVH.big = (x, X, Z) => {
    if (!C || !active()) return;
    for (const e of L.ev) {
      if (e.ph === 'done') continue;
      const d = D(e), sp = C.spotOf(e.t, e.s), s = start(e);
      if (d.kind === 'route') { x.beginPath(); sp.forEach((q, i) => i ? x.lineTo(X(q[0]), Z(q[1])) : x.moveTo(X(q[0]), Z(q[1]))); x.strokeStyle = d.col; x.globalAlpha = .7; x.lineWidth = 3; x.setLineDash([6, 4]); x.stroke(); x.setLineDash([]); x.globalAlpha = 1 }
      const px = X(s[0]), pz = Z(s[1]);
      x.fillStyle = d.col; x.beginPath(); x.arc(px, pz, 9, 0, TAU); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2.5; x.stroke();
      x.fillStyle = '#fff'; x.font = '800 11px Heebo, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('🏁', px, pz + 1);
      x.font = '800 13px Heebo, sans-serif'; x.lineWidth = 3; x.strokeStyle = 'rgba(0,0,0,.6)'; const lb = d.name + (e.ph === 'open' ? ' · ' + mm(e.go - now()) : ' · במרוץ');
      x.strokeText(lb, px, pz - 18); x.fillText(lb, px, pz - 18);
    }
  };

  /* בסטורי, בחנות ובתפריט הלולאה לא קוראת ל-frame: מסתירים בנפרד */
  setInterval(() => { if (!active()) { P.style.display = 'none'; B.style.display = 'none'; R.style.display = 'none' } }, 300);
  /* ---- כל פריים (רק בעולם הפתוח) ---- */
  EVH.frame = dt => {
    if (!C) return;
    const on = active();
    P.style.display = on ? 'block' : 'none';
    if (!on) { B.style.display = 'none'; if (pool) for (const g of pool) g.visible = false; return }
    if (pend.length) { for (const d of pend) payout(d); pend = [] }
    const t = Date.now(), G = API.G;
    if (!room() && EVH.room && EVH.room.connection && EVH.room.connection.isOpen && t - asked > 4000) { asked = t; send('evList', {}) }
    if (!room()) {
      /* בלי שרת אירועים: מנהל מקומי לשחקן יחיד */
      if (!host) { host = new C.Host({ tag: 'L' + t.toString(36) }); off = 0 }
      if (t - lastPose > 100) { lastPose = t; host.pose('me', G.x, G.z, t) }
      if (t - lastTick > 1000) { lastTick = t; host.tick(t); L = host.list(t); for (const [, m] of host.flush()) result(m) }
    } else if (acc > 0 && t - lastPts > 1000) { lastPts = t; send('evPts', { p: Math.min(5000, acc) }); acc = 0 }
    markers(dt);
    if (t - lastUI > 250) { lastUI = t; panel(); banner() }
  };
}
