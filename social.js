/* חבורות, טבלאות ורוחות מעל חיבור ה-Colyseus הקיים (EVH.room). השרת: server/src/social.ts.
   אין כאן הזרמה: הכל לפי בקשה (crewGet / lbGet / ghostGet), והרוח עולה לשרת רק כשהשרת מבקש (שיא מסלול חדש). */
export default function (API, EVH, SOH) {
  try { if (localStorage.getItem('drop-soc') === '0') return } catch (e) { }
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const T = API.THREE, HZ = 5, GKEY = 'drop-ghost-v1';
  let room = null, crew = null, invs = [], lb = {}, lbT = {}, open = false, tab = 'c', sub = 'races', note = '';
  const active = () => !!(API.owOpen() && !API.inStory() && !document.body.classList.contains('shop3') && API.MAP && API.MAP.id === 'city');
  const R = () => (room && room.connection && room.connection.isOpen ? room : null);
  const send = (t, m) => { const r = R(); if (r) try { r.send(t, m || {}) } catch (e) { } };

  /* ---------- חיבור לחדר (גם אם החדר עלה לפני שהמודול נטען) ---------- */
  SOH.wire = r => {
    if (!r || r._so) return; r._so = 1; room = r;
    r.onMessage('crew', d => { crew = d && typeof d === 'object' ? d : null; draw() });
    r.onMessage('crewInvs', d => { const old = new Set(invs.map(i => i.id)); invs = Array.isArray(d) ? d.slice(0, 5) : []; if (invs.some(i => !old.has(i.id))) invCard(); draw() });
    r.onMessage('crewErr', d => { note = '⚠️ ' + String(d && d.e || ''); draw() });
    r.onMessage('crewOk', d => { if (d && d.m) { note = '✓ ' + d.m; API.pop(d.m, '#5fd38a') } draw() });
    r.onMessage('lb', d => { if (d && typeof d.b === 'string') { lb[d.b] = d; draw() } });
    r.onMessage('ghost', d => { if (d && typeof d.r === 'string') gotGhost(d) });
    r.onMessage('ghostReq', d => { if (d && run && run.r === d.r && run.done) send('ghostPut', { r: d.r, d: run.d }) });
  };
  if (EVH.room) SOH.wire(EVH.room);

  /* ---------- רוחות ---------- */
  let run = null;          /* הריצה הנוכחית שלי: {id,r,go,d:[x10,z10,...],done} */
  let gh = [];             /* רוחות להצגה: {r,id,nm,t,d,col,mesh} */
  const asked = new Set();
  const loadPB = () => { try { return JSON.parse(localStorage.getItem(GKEY) || '{}') || {} } catch (e) { return {} } };
  function savePB(r, t, d) {
    const A = loadPB(); if (A[r] && A[r].t <= t) return false;
    A[r] = { t, d, at: Date.now() }; const ks = Object.keys(A); if (ks.length > 15) { ks.sort((a, b) => A[a].at - A[b].at); delete A[ks[0]] }
    try { localStorage.setItem(GKEY, JSON.stringify(A)) } catch (e) { } return true;
  }
  const solo = D => D && D.kind === 'route' && !D.team && !D.coop;
  function ghostMesh(col, label) {
    const g = new T.Group(), m = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .62, depthWrite: false, toneMapped: false });
    const w1 = new T.Mesh(new T.TorusGeometry(.34, .07, 6, 18), m), w2 = w1.clone(); w1.position.z = .55; w2.position.z = -.55; w1.rotation.y = w2.rotation.y = Math.PI / 2;
    w1.position.y = w2.position.y = .36; const fr = new T.Mesh(new T.BoxGeometry(.1, .12, 1.05), m); fr.position.y = .72;
    const body = new T.Mesh(new T.CapsuleGeometry(.2, .55, 4, 8), m); body.position.set(0, 1.25, -.05); body.rotation.x = .5;
    const head = new T.Mesh(new T.SphereGeometry(.16, 10, 8), m); head.position.set(0, 1.72, .18);
    g.add(w1, w2, fr, body, head);
    try { const tg = API.mpTag(label, col); if (tg) { tg.position.y = 2.4; tg.scale.multiplyScalar(1.7); g.add(tg) } } catch (e) { }
    g.userData.dyn = g.userData.mark = 1; g.visible = false; return g;
  }
  function addGhost(r, id, nm, t, d, col) {
    if (!Array.isArray(d) || d.length < 4 || gh.some(g => g.id === id && g.nm === nm)) return;
    const W = API.G && API.G.W; if (!W || !W.scene) return;
    const mesh = ghostMesh(col, nm); W.scene.add(mesh); gh.push({ r, id, nm, t, d, col, mesh });
  }
  function clearGhosts(keepId) { gh = gh.filter(g => { if (g.id === keepId) return true; g.mesh.removeFromParent(); g.mesh.traverse(o => { if (o.geometry) o.geometry.dispose() }); return false }) }
  let curId = null;
  function gotGhost(d) { const c = EVH.cur && EVH.cur(); if (!c || !Array.isArray(d.d) || !d.nm || c.t + ':' + c.s !== d.r) return; addGhost(d.r, c.id, 'שיא ' + String(d.nm).slice(0, 16).replace(/[:]/g, '') + ' ' + mm(d.t), d.t, d.d, '#ffd166') }
  const mm = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') };
  function ghostFrame() {
    const c = EVH.cur && EVH.cur(), G = API.G;
    /* האירוע יוצא מהרשימה רגע לפני שהתוצאה מגיעה: שומרים את ההקלטה עד התוצאה (או 20 שנ') */
    if (!c || !solo(c.D)) { if (gh.length) clearGhosts(null); if (run && !run.end) run.end = EVH.now ? EVH.now() : Date.now(); if (run && !run.done && (EVH.now ? EVH.now() : Date.now()) - run.end > 20000) run = null; curId = null; return }
    const r = c.t + ':' + c.s;
    if (curId !== c.id) { /* אירוע חדש: הרוח שלי מקומית + שיא המסלול מהשרת (פעם אחת) */
      clearGhosts(null); curId = c.id; const pb = loadPB()[r]; if (pb) addGhost(r, c.id, 'השיא שלי ' + mm(pb.t), pb.t, pb.d, '#8fd3ff');
      if (!asked.has(c.id)) { asked.add(c.id); send('ghostGet', { r }) }
    }
    const now = EVH.now ? EVH.now() : Date.now(), el = now - c.go;
    if (c.ph === 'live' && el >= 0 && G && (!run || run.id !== c.id)) run = { id: c.id, r, go: c.go, d: [], done: false, end: 0 };
    if (run && !run.done && G && el >= 0) { const n = Math.floor(el / (1000 / HZ)); while (run.d.length / 2 <= n && run.d.length < 4000) run.d.push(Math.round(G.x * 10), Math.round(G.z * 10)) }
    const sc = G && G.W && G.W.scene;
    for (const g of gh) {
      if (sc && g.mesh.parent !== sc) sc.add(g.mesh); /* העולם נבנה מחדש (חזרה מהחנות וכו') */
      if (c.ph !== 'live' || el < 0) { g.mesh.visible = false; continue }
      const f = el / (1000 / HZ), n = g.d.length / 2, i = Math.min(n - 1, Math.floor(f)), j = Math.min(n - 1, i + 1), k = Math.min(1, f - i);
      const x = (g.d[i * 2] + (g.d[j * 2] - g.d[i * 2]) * k) / 10, z = (g.d[i * 2 + 1] + (g.d[j * 2 + 1] - g.d[i * 2 + 1]) * k) / 10;
      const px = g.d[Math.max(0, i - 1) * 2] / 10, pz = g.d[Math.max(0, i - 1) * 2 + 1] / 10;
      g.mesh.visible = f < n + 10; g.mesh.position.set(x, API.owH(x, z), z); if (Math.hypot(x - px, z - pz) > .05) g.mesh.rotation.y = Math.atan2(x - px, z - pz);
    }
  }
  /* תוצאה שלי: שומרים את הריצה (והשרת יבקש אותה אם זה שיא המסלול) */
  (EVH.subs = EVH.subs || []).push(d => {
    if (!run || d.id !== run.id || d.dq || !(d.place > 0) || !(d.v > 0)) { if (run && d.id === run.id) run = null; return }
    run.d.length = Math.min(run.d.length, Math.max(2, Math.round(d.v / (1000 / HZ))) * 2); run.done = true;
    if (savePB(run.r, d.v, run.d)) API.pop('שיא אישי במסלול – הרוח שלך נשמרה', '#8fd3ff');
  });

  /* ---------- הישגי חבורה (לפי הסטטיסטיקות מהשרת) ---------- */
  const CA = [['🏆 ניצחונות', c => c.st.win, [5, 25, 100]], ['🏁 אירועים', c => c.st.ev, [10, 50, 250]], ['👥 חברים', c => c.m.length, [3, 6, 10]], ['📅 נקודות השבוע', c => c.wk, [50, 150, 400]], ['⭐ נקודות בסה"כ', c => c.st.pts, [100, 500, 2000]]];

  /* ---------- ממשק ---------- */
  const css = document.createElement('style');
  css.textContent = `#socB{position:fixed;left:14px;top:316px;z-index:30;background:rgba(14,18,24,.82);color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:12px;padding:6px 10px;font:600 13px Rubik,Heebo,sans-serif;cursor:pointer;pointer-events:auto;display:flex;gap:6px;align-items:center;backdrop-filter:blur(6px)}
#socB i{font-style:normal;color:#7bc96f;font-size:12px;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#soc{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.45);pointer-events:auto;direction:rtl}
#soc .w{width:min(580px,94vw);max-height:86vh;overflow:auto;background:#12171f;color:#e9eef5;border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:14px 16px;font:14px Rubik,Heebo,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.6)}
#soc h2{margin:0;font-size:19px;display:flex;justify-content:space-between;align-items:center}
#soc .x{background:none;border:0;color:#aab;font-size:22px;cursor:pointer}
#soc .tabs{display:flex;gap:6px;margin:10px 0;flex-wrap:wrap}
#soc .tabs button{flex:1;background:#1d2530;color:#cfd6e0;border:1px solid #2b3542;border-radius:10px;padding:7px;font:600 13px Rubik,Heebo,sans-serif;cursor:pointer}
#soc .tabs button.on{background:#7bc96f;color:#111;border-color:#7bc96f}
#soc .tabs.s button{flex:0 1 auto;padding:5px 9px;font-size:12px}
#soc .r{background:#19202a;border:1px solid #252f3b;border-radius:12px;padding:9px 11px;margin-bottom:7px}
#soc .h{display:flex;justify-content:space-between;gap:8px;font-weight:600;align-items:center}
#soc .s{font-size:12px;color:#9aa6b4;margin-top:3px}
#soc .cat{font-size:12px;color:#7bc96f;margin:10px 2px 5px;font-weight:700}
#soc .btn{background:#f2c230;color:#111;border:0;border-radius:9px;padding:6px 11px;font:700 12px Rubik,Heebo,sans-serif;cursor:pointer}
#soc .btn.g{background:#2b3542;color:#dfe5ec}
#soc input{background:#0d1117;color:#fff;border:1px solid #2b3542;border-radius:9px;padding:7px 9px;font:14px Rubik,Heebo,sans-serif;flex:1;min-width:0}
#soc table{width:100%;border-collapse:collapse;font-size:13px}
#soc td{padding:5px 4px;border-bottom:1px solid #222b36}
#soc tr.me td{color:#f2c230;font-weight:700}
#soc .dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#4a5563;margin-inline-end:6px}
#soc .dot.on{background:#3fb950}
#soc .tier{display:inline-block;width:10px;height:10px;border-radius:50%;margin-inline-start:3px;background:#2b3542}
#soc .tier.on{background:#7bc96f}
#soc .note{font-size:12px;color:#8d98a6;margin-top:8px}
#socI{position:fixed;left:14px;bottom:110px;z-index:62;background:#12171f;color:#fff;border:1px solid #7bc96f;border-radius:14px;padding:10px 12px;font:14px Rubik,Heebo,sans-serif;direction:rtl;display:none;pointer-events:auto;box-shadow:0 10px 30px rgba(0,0,0,.5);max-width:280px}
#socI .btn{background:#7bc96f;color:#111;border:0;border-radius:9px;padding:6px 11px;font:700 12px Rubik,Heebo,sans-serif;cursor:pointer;margin-top:8px;margin-inline-end:6px}
#socI .btn.g{background:#2b3542;color:#dfe5ec}
@media (max-width:900px){#socB{top:308px;font-size:12px}}`;
  document.head.appendChild(css);
  const btn = document.createElement('button'); btn.id = 'socB'; btn.style.display = 'none'; btn.innerHTML = '<span class="ic ic-people"></span> חבורה <i></i>'; btn.title = 'חבורה וטבלאות (G)'; document.body.appendChild(btn);
  const box = document.createElement('div'); box.id = 'soc'; document.body.appendChild(box);
  const ic = document.createElement('div'); ic.id = 'socI'; document.body.appendChild(ic);
  function invCard() {
    const i = invs[0]; if (!i || !active()) { ic.style.display = 'none'; return }
    ic.innerHTML = `👥 הזמנה לחבורה <b>${esc(i.n)}</b><br><button class="btn" data-y="${esc(i.id)}">להצטרף</button><button class="btn g" data-n="${esc(i.id)}">לא תודה</button>`; ic.style.display = 'block';
  }
  ic.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); if (b.dataset.y) send('crewYes', { id: b.dataset.y }); if (b.dataset.n) send('crewNo', { id: b.dataset.n }); ic.style.display = 'none' });
  function panel(on) { open = on; if (!on) document.body.classList.remove('hubP'); box.style.display = on ? 'flex' : 'none'; if (on) { note = ''; send('crewGet'); askLb(); draw() } }
  function askLb() { if (tab === 'l' && Date.now() - (lbT[sub] || 0) > 3000) { lbT[sub] = Date.now(); send('lbGet', { b: sub }) } }
  const C = () => EVH.core && EVH.core();
  const rname = r => { const [t, s] = String(r).split(':'), c = C(); return (c && c.DEFS[t] ? c.DEFS[t].name : t) + ' #' + (+s + 1) };
  const val = (b, v) => b === 'races' || b.startsWith('race:') ? mm(v) : Math.round(v).toLocaleString('he-IL');
  function roster() { const r = R(), out = []; if (!r || !r.state || !r.state.players) return out; r.state.players.forEach((p, id) => { if (id !== r.sessionId) out.push([id, p.name, p.crew || '']) }); return out }
  function draw() {
    if (!open) return;
    let h = `<div class="w"><h2><span><span class="ic ic-people"></span> חבורה ותחרות</span><button class="x" data-a="x">×</button></h2>
<div class="tabs">${[['c', 'החבורה שלי'], ['l', 'טבלאות'], ['g', 'רוחות']].map(([k, n]) => `<button data-t="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    if (!R()) h += `<div class="r"><div class="s" style="font-size:13px">אין חיבור לשרת המשותף כרגע (השרת החינמי מתעורר תוך כדקה). חבורות וטבלאות עובדות רק כשמחוברים. רוחות אישיות עובדות גם בלי שרת.</div></div>`;
    if (note) h += `<div class="note" style="margin:0 2px 8px;color:#dfe5ec">${esc(note)}</div>`;
    if (tab === 'c' && R()) {
      if (!crew) {
        h += `<div class="r"><div class="h">לפתוח חבורה</div><div style="display:flex;gap:6px;margin-top:8px"><input id="socN" maxlength="20" placeholder="שם החבורה"><button class="btn" data-a="new">לפתוח</button></div><div class="s">ראש החבורה מזמין רוכבים מהחדר. עד 12 חברים.</div></div>`;
        if (invs.length) h += `<div class="cat">הזמנות</div>` + invs.map(i => `<div class="r"><div class="h"><span>${esc(i.n)}</span><span><button class="btn" data-y="${esc(i.id)}">להצטרף</button> <button class="btn g" data-n="${esc(i.id)}">לא</button></span></div></div>`).join('');
      } else {
        const iAmLead = isLead();
        h += `<div class="r"><div class="h"><span style="font-size:17px">${esc(crew.name)}</span><span>${crew.m.length}/12 חברים</span></div><div class="s">🏆 ${crew.st.win} ניצחונות · 🏁 ${crew.st.ev} אירועים · ⭐ ${crew.st.pts} נקודות · 📅 השבוע ${crew.wk}</div></div>`;
        h += `<div class="cat">חברים</div><div class="r"><table>${crew.m.map(m => `<tr class="${m[0] === crew.you ? 'me' : ''}"><td><i class="dot${m[2] ? ' on' : ''}"></i>${m[0] === crew.leader ? '👑 ' : ''}${esc(m[1])}</td><td style="color:#9aa6b4">${m[3]} נק' השבוע</td><td style="text-align:left">${iAmLead && m[0] !== crew.leader ? `<button class="btn g" data-k="${esc(m[0])}">להוציא</button>` : ''}</td></tr>`).join('')}</table></div>`;
        const free = roster().filter(p => !p[2]);
        h += `<div class="cat">להזמין רוכבים מהחדר</div>` + (free.length ? `<div class="r"><table>${free.map(p => `<tr><td>${esc(p[1])}</td><td style="text-align:left"><button class="btn" data-i="${esc(p[0])}">להזמין</button></td></tr>`).join('')}</table></div>` : '<div class="note">אין כרגע בחדר רוכבים בלי חבורה.</div>');
        h += `<div class="cat">הישגי החבורה</div><div class="r">${CA.map(([n, f, L]) => { const v = f(crew), t = L.filter(x => v >= x).length; return `<div class="h" style="font-weight:400;margin:3px 0"><span>${n} ${L.map((x, i) => `<i class="tier${i < t ? ' on' : ''}" title="${x}"></i>`).join('')}</span><span style="color:#9aa6b4">${v}${t < L.length ? '/' + L[t] : ' ✓'}</span></div>` }).join('')}</div>`;
        h += `<div style="margin-top:8px"><button class="btn g" data-a="out">לעזוב את החבורה</button></div>`;
      }
    } else if (tab === 'l' && R()) {
      h += `<div class="tabs s">${[['races', 'שיאי מסלולים'], ['trick', 'ניקוד טריקים'], ['wins', 'ניצחונות'], ['wk', 'נקודות השבוע'], ['cwk', 'חבורות השבוע'], ['cwins', 'ניצחונות חבורות']].map(([k, n]) => `<button data-b="${k}" class="${sub === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
      const d = lb[sub];
      if (!d) h += '<div class="note">טוען…</div>';
      else if (sub === 'races') h += d.rows.length ? `<div class="r"><table>${d.rows.map(r => `<tr class="${r[4] ? 'me' : ''}"><td>${esc(rname(r[0]))}</td><td>${esc(r[1])}${r[2] ? ' <small style="color:#7bc96f">' + esc(r[2]) + '</small>' : ''}</td><td>${mm(r[3])}</td><td>${r[5] ? '👻' : ''}</td></tr>`).join('')}</table></div><div class="note">👻 = יש רוח של השיא. מצטרפים למרוץ במסלול כדי לרכוב נגדה.</div>` : '<div class="note">עוד אין שיאים. כל מרוץ שמסתיים בשרת נכנס לכאן.</div>';
      else {
        const rows = d.rows.concat(d.me ? [['…', '', '', '', 0], d.me] : []);
        h += rows.length ? `<div class="r"><table>${rows.map(r => `<tr class="${r[4] ? 'me' : ''}"><td style="width:34px">${r[0]}</td><td>${esc(r[1])}${r[2] ? ' <small style="color:#7bc96f">' + esc(r[2]) + '</small>' : ''}</td><td style="text-align:left">${r[3] === '' ? '' : val(sub, r[3])}</td></tr>`).join('')}</table></div>` : '<div class="note">הטבלה עוד ריקה.</div>';
        h += `<div class="note">${sub === 'wk' || sub === 'cwk' ? 'נקודות: מקום 1 = 10, מקום 2 = 7, מקום 3 = 5, סיום = 3. מתאפס ביום ראשון.' : 'נספר רק מתוצאות שהשרת אימת.'}</div>`;
      }
    } else if (tab === 'g') {
      const A = loadPB(), ks = Object.keys(A).sort((a, b) => A[b].at - A[a].at);
      h += `<div class="note" style="margin:0 2px 8px">במרוצים במסלול (דאונהיל, ספרינט, שביל טכני, נקודות ביקורת, נגד השעון) רוכבים לצד שתי רוחות: 🔵 השיא האישי שלך (נשמר במחשב) ו-🟡 שיא המסלול מהשרת. הרוח נשלחת לשרת רק פעם אחת, כששוברים את שיא המסלול.</div>`;
      h += ks.length ? `<div class="r"><table>${ks.map(k => `<tr><td>${esc(rname(k))}</td><td>${mm(A[k].t)}</td><td style="text-align:left"><button class="btn g" data-d="${esc(k)}">למחוק</button></td></tr>`).join('')}</table></div>` : '<div class="note">עוד אין רוחות. סיימו מרוץ במסלול כדי לשמור את הראשונה.</div>';
    }
    const inp = box.querySelector('#socN'), keep = inp && inp.value, foc = document.activeElement && document.activeElement.id === 'socN';
    box.innerHTML = h + '</div>';
    const ni = box.querySelector('#socN'); if (ni) { if (keep) ni.value = keep; if (foc) ni.focus() }
  }
  const isLead = () => !!(crew && crew.you && crew.you === crew.leader);
  box.addEventListener('pointerdown', e => {
    if (e.target === box) { panel(false); return }
    const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); const D = b.dataset;
    if (D.a === 'x') return panel(false);
    if (D.t) { tab = D.t; note = ''; askLb(); draw(); return }
    if (D.b) { sub = D.b; askLb(); draw(); return }
    if (D.a === 'new') { const n = (box.querySelector('#socN') || {}).value || ''; send('crewNew', { n: n.trim() }) }
    if (D.a === 'out' && confirm('לעזוב את החבורה?')) send('crewOut');
    if (D.i) send('crewInv', { to: D.i });
    if (D.k && confirm('להוציא את הרוכב מהחבורה?')) send('crewKick', { m: D.k });
    if (D.y) send('crewYes', { id: D.y });
    if (D.n) send('crewNo', { id: D.n });
    if (D.d) { const A = loadPB(); delete A[D.d]; try { localStorage.setItem(GKEY, JSON.stringify(A)) } catch (er) { } draw() }
  });
  box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && e.target.id === 'socN') send('crewNew', { n: e.target.value.trim() }) }, true);
  box.addEventListener('keyup', e => e.stopPropagation(), true);
  btn.addEventListener('pointerdown', e => { e.stopPropagation(); panel(!open) });
  addEventListener('keydown', e => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.code === 'KeyG' && active() && API.riding()) { panel(!open); e.preventDefault() } else if (e.code === 'Escape' && open) { panel(false); e.stopImmediatePropagation() }
  }, true);

  /* ---------- כל פריים ---------- */
  let t1 = 0;
  SOH.frame = dt => {
    const on = active(); btn.style.display = on ? '' : 'none'; if (!on) { if (open) panel(false); ic.style.display = 'none'; if (gh.length) clearGhosts(null); return }
    ghostFrame();
    t1 += dt; if (t1 < 1) return; t1 = 0;
    const r = R(); btn.querySelector('i').textContent = crew ? crew.name : '';
    if (open && tab === 'c') { /* רשימת החדר משתנה */ const k = JSON.stringify(roster()); if (k !== SOH._rk) { SOH._rk = k; draw() } }
  };
  setInterval(() => { if (!active()) { btn.style.display = 'none'; if (open && !document.body.classList.contains('hubP')) panel(false); ic.style.display = 'none' } }, 300);
  SOH.dbg = { EVH, get crew() { return crew }, get lb() { return lb }, get gh() { return gh }, get run() { return run }, loadPB, savePB, draw, panel, send };
  if (window.__drop) window.__drop.SOH = SOH;
}
