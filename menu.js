/* התפריט הראשי: שלטי העץ, החלונות (חברים, האופניים שלי, אתגרים, הגדרות), פס השחקן וכרטיס האירוע.
   הסצנה התלת-ממדית עצמה ב-menu3d.js. כל הנתונים אמיתיים: השמירה, הסטורי ושרת האירועים. */
export default function (A, EVH, H3) {
  const $ = q => document.querySelector(q), esc = A.esc, hub = $('#hub'), D = $('#hubD'), signs = [...document.querySelectorAll('.sign')];
  /* מרקם עץ לכפתורים: שלושה קרשים שונים, מצוירים פעם אחת */
  for (let i = 0; i < 3; i++) { const c = document.createElement('canvas'); c.width = 520; c.height = 84; H3.wood(c.getContext('2d'), 520, 84, 1, 11 + i * 37); hub.style.setProperty('--wood' + i, `url(${c.toDataURL('image/jpeg', .86)})`) }

  /* בחירה: עכבר, חצים ו-Enter */
  const pick = b => signs.forEach(q => q.classList.toggle('on', q === b));
  signs.forEach(b => { b.addEventListener('pointerenter', () => pick(b)); b.addEventListener('focus', () => pick(b)) });
  const hubOn = () => hub.classList.contains('on'), other = () => document.body.classList.contains('hubP');
  addEventListener('keydown', e => {
    if (!hubOn() || other()) return;
    if (D.classList.contains('on')) { if (e.key === 'Escape') { e.preventDefault(); close() } return }
    if (/INPUT|TEXTAREA/.test(e.target.tagName || '')) return;
    const i = signs.findIndex(b => b.classList.contains('on')), d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (d) { e.preventDefault(); signs[(i + d + signs.length) % signs.length].focus() }
    else if (e.key === 'Enter' && !/BUTTON|A/.test(e.target.tagName || '')) { e.preventDefault(); signs[Math.max(0, i)].click() }
  });

  /* חלונות: אותו מקום לכולם. ההגדרות הן אותם פקדים בדיוק של תפריט ההשהיה (האלמנט עצמו עובר לכאן וחוזר) */
  const set = $('#setBox'), home = set.parentNode, next = set.nextSibling; let back = null;
  function open(id) { D.querySelectorAll('.hp').forEach(p => p.hidden = p.id !== id); if (id === 'hpSet') $('#hpSetIn').appendChild(set); else restore(); back = back || document.activeElement; D.classList.add('on'); if (id === 'hpFriends') people(); const f = D.querySelector('.hp:not([hidden]) .hx'); if (f) f.focus({ preventScroll: true }) }
  function restore() { if (set.parentNode !== home) home.insertBefore(set, next) }
  function close() { D.classList.remove('on'); restore(); if (back && back.focus) back.focus({ preventScroll: true }); back = null }
  D.addEventListener('click', e => { if (e.target === D || e.target.closest('.hx')) close() });
  new MutationObserver(() => { if (!hubOn() && D.classList.contains('on')) { back = null; close() } }).observe(hub, { attributes: true, attributeFilter: ['class'] });
  $('#bFriends').onclick = () => open('hpFriends'); $('#bRider').onclick = () => open('hpRider'); $('#bChal').onclick = () => open('hpChal'); $('#bSet').onclick = $('#hSet').onclick = () => open('hpSet');
  $('#hFull').onclick = () => { const d = document; try { d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen().catch(() => { }) } catch (e) { } };
  if (!document.documentElement.requestFullscreen) $('#hFull').style.display = 'none';
  $('#bGo').onclick = () => $('#bCity').click(); $('#hubEv').onclick = () => $('#bCity').click();
  for (const [id, k] of [['#goPrg', 'PRH'], ['#goCar', 'CRH'], ['#goSoc', 'SOH']]) $(id).onclick = () => { const h = A[k]; if (h && h.dbg && h.dbg.panel) { document.body.classList.add('hubP'); h.dbg.panel(true) } };
  $('#mpPub').onclick = () => { const u = new URL(location.href); u.searchParams.delete('room'); location.href = u.toString() };
  $('#mpCopy').addEventListener('click', () => { const b = $('#mpCopy'); clearTimeout(b._t); b.classList.add('ok'); b._t = setTimeout(() => { b.textContent = 'העתק קישור הזמנה'; b.classList.remove('ok') }, 2200) });

  /* מי בחדר */
  function people() {
    const r = EVH.room, live = r && r.connection && r.connection.isOpen, L = []; if (live && r.state && r.state.players) r.state.players.forEach((p, id) => L.push([id === r.sessionId, p.name, p.color, p.crew]));
    $('#mpSt').className = 'mpSt ' + (live ? 'ok' : A.MP.room ? 'ok' : 'wait'); $('#mpSt').textContent = live ? 'מחובר לשרת' : A.MP.room ? 'מחובר (שרת גיבוי)' : 'מתחבר לשרת… השרת מתעורר תוך כדקה';
    const priv = A.MP_CODE !== 'world'; $('#mpPub').style.display = priv ? '' : 'none'; $('#mpPriv').classList.toggle('sel', priv); $('#mpKind').textContent = priv ? 'חדר פרטי: רק מי שקיבל את הקישור' : 'חדר ציבורי: כולם רוכבים יחד';
    const h = L.length ? L.map(([me, n, c, cr]) => `<li><i style="background:${/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#ffb81f'}"></i>${esc(n || 'רוכב')}${me ? ' <small>(אתה)</small>' : ''}${cr ? `<small>${esc(cr)}</small>` : ''}</li>`).join('') : '<li class="none">הרשימה תופיע אחרי החיבור לשרת.</li>', u = $('#mpList'); if (u._h !== h) { u._h = h; u.innerHTML = h }
  }

  /* כרטיס אירוע: רק אם השרת באמת שלח אירוע פתוח או פעיל */
  const mm = ms => { ms = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(ms / 60) + ':' + String(ms % 60).padStart(2, '0') };
  function event() {
    const L = EVH.board ? EVH.board() : [], e = L.find(q => q.ph === 'open') || L[0], c = $('#hubEv'); c.classList.toggle('on', !!e); if (!e) return;
    $('#hubEvH').textContent = e.ph === 'open' ? 'אירוע נפתח בעיר' : 'אירוע פעיל עכשיו'; $('#hubEvN').textContent = e.name; $('#hubEvT').textContent = (e.ph === 'open' ? 'מתחיל בעוד ' : 'נשאר ') + mm(e.left);
    if (c._r === e.id) return; c._r = e.id; const P = e.path; let s = ''; if (P.length > 1) { const xs = P.map(p => p[0]), zs = P.map(p => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), k = Math.min(84 / (Math.max(...xs) - x0 || 1), 46 / (Math.max(...zs) - z0 || 1)), ox = (100 - (Math.max(...xs) - x0) * k) / 2, oz = (62 - (Math.max(...zs) - z0) * k) / 2, q = P.map(p => [(ox + (p[0] - x0) * k).toFixed(1), (oz + (p[1] - z0) * k).toFixed(1)]); s = `<polyline points="${q.map(p => p.join()).join(' ')}"/><circle cx="${q[0][0]}" cy="${q[0][1]}" r="4"/><circle class="e" cx="${q.at(-1)[0]}" cy="${q.at(-1)[1]}" r="4"/>` } else s = '<circle cx="50" cy="31" r="20" fill="none" class="z"/><circle cx="50" cy="31" r="4"/>';
    $('#hubEvM').innerHTML = s;
  }

  /* מתעדכן בכל כניסה לתפריט */
  function refresh() {
    const S = A.S, lv = A.lvlOf(S.xp), a = A.need(lv), b = A.need(lv + 1), top = lv >= 20;
    $('#hName').textContent = (A.MP.name || '').trim() || 'רוכב';
    if (top) { $('#hXp').style.width = '100%'; $('#hXpT').textContent = `${S.xp.toLocaleString('he-IL')} XP · הדרגה הגבוהה ביותר` }
    const N = [...A.TRICKS.filter(t => t.lvl > lv).map(t => [t.lvl, 'טריק ' + t.name]), ...A.BIKES.filter(q => q.lvl > lv && !S.owned.includes(q.id)).map(q => [q.lvl, q.name])].sort((p, q) => p[0] - q[0])[0];
    $('#hubNext').style.display = top ? 'none' : ''; $('#hubNextT').textContent = N ? `בדרגה ${N[0]} נפתח: ${N[1]}` : `הדרגה הבאה: ${lv + 1}`; $('#hubNextB').style.width = Math.max(2, Math.min(100, (S.xp - a) / (b - a) * 100)) + '%'; $('#hubNextS').textContent = `עוד ${(b - S.xp).toLocaleString('he-IL')} XP לדרגה ${lv + 1}`;
    let s = null; try { s = JSON.parse(localStorage.getItem('drop-story-v1')) } catch (e) { } const n = s && s.story ? s.story.next : 1, Y = A.story, m = Y && Y.MISSIONS && Y.MISSIONS.find(q => q.id === n);
    $('#hStory').textContent = n > 50 ? 'סיימת את כל הסיפור' : m ? (n === 1 ? 'משימה ראשונה: ' : `משימה ${n}: `) + m.t : 'הסיפור של החבורה';
    const c = A.curCond(), is = A.issues(c); $('#hShop').textContent = is.length ? 'האופניים צריכים טיפול' : 'אופניים, תיקונים ושדרוגים';
    event();
  }
  setInterval(() => { if (!hubOn()) return; event(); if (D.classList.contains('on')) people(); const t = (A.MP.name || '').trim() || 'רוכב', e = $('#hName'); if (e.textContent !== t) e.textContent = t; if ($('#hStory')._y !== !!A.story) { $('#hStory')._y = !!A.story; refresh() } }, 1000);
  return { refresh, open, close };
}
