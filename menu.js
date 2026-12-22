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
  $('#bFriends').onclick = () => open('hpFriends'); $('#bRider').onclick = () => { open('hpRider'); LV = null; look() }; $('#bChal').onclick = () => open('hpChal'); $('#bSet').onclick = $('#hSet').onclick = () => open('hpSet');
  $('#hFull').onclick = () => { const d = document; try { d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen().catch(() => { }) } catch (e) { } };
  if (!document.documentElement.requestFullscreen) $('#hFull').style.display = 'none';
  $('#bGo').onclick = () => $('#bCity').click(); $('#hubEv').onclick = () => $('#bCity').click();
  for (const [id, k] of [['#goPrg', 'PRH'], ['#goCar', 'CRH'], ['#goSoc', 'SOH']]) $(id).onclick = () => { const h = A[k]; if (h && h.dbg && h.dbg.panel) { document.body.classList.add('hubP'); h.dbg.panel(true) } };
  $('#mpPub').onclick = () => { const u = new URL(location.href); u.searchParams.delete('room'); location.href = u.toString() };
  $('#mpCopy').addEventListener('click', () => { const b = $('#mpCopy'); clearTimeout(b._t); b.classList.add('ok'); b._t = setTimeout(() => { b.textContent = 'העתק קישור הזמנה'; b.classList.remove('ok') }, 2200) });

  /* ---------- המראה של הרוכב: כל בחירה נשמרת מיד, ונראית גם אצל החברים ---------- */
  const LKG = [['ראש', ['k', 'K', 'q', 'e', 'l']], ['בגדים', ['JC', 't', 'T', 'p', 'P', 'g', 'f', 'F']], ['הגנה ותיק', ['n', 'm', 'a']], ['פנים ושיער', ['b', 's', 'h', 'c', 'd']]];
  let LV = null, tab = 0, yaw = .55, pic = null, picT = 0;
  const look = () => { const E = $('#lkE'), LK = A.LK; if (!E || !LK) return; if (!LV) LV = LK.parse(A.MP.lk);
    if (!E.firstChild) { E.innerHTML = '<div class="lkP"><canvas width="380" height="470" aria-label="תצוגה של הרוכב"></canvas><small>גוררים כדי לסובב</small></div><div class="lkO"><div class="lkT"></div><div class="lkR"></div><button class="lkD" type="button">חזרה למראה הרגיל</button></div>';
      const c = E.querySelector('canvas'); let x0 = null; c.addEventListener('pointerdown', e => { x0 = e.clientX; c.setPointerCapture(e.pointerId) }); c.addEventListener('pointermove', e => { if (x0 === null) return; yaw -= (e.clientX - x0) * .012; x0 = e.clientX; shoot() }); c.addEventListener('pointerup', () => x0 = null); c.addEventListener('pointercancel', () => x0 = null);
      E.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.t) { tab = +b.dataset.t; look(); return } if (b.classList.contains('lkD')) LV = LK.parse(''); else if (b.dataset.jc) { A.MP.col = b.dataset.jc; try { localStorage.setItem('drop-mp-col', A.MP.col) } catch (er) { } } else if (b.dataset.k) LV[b.dataset.k] = +b.dataset.v; else return; A.MP.lk = LK.code(LV); try { localStorage.setItem('drop-look', A.MP.lk) } catch (er) { } look() }) }
    E.querySelector('.lkT').innerHTML = LKG.map((g, i) => `<button type="button" data-t="${i}" class="${i === tab ? 'on' : ''}">${g[0]}</button>`).join('');
    const sw = (at, c, on, n) => `<button type="button" class="sw${on ? ' on' : ''}" ${at} style="background:${c}" aria-label="${n}"></button>`, JC = ['#f2c230', '#e8452c', '#2f8de4', '#3fb950', '#b25ee8', '#ff8a1f', '#14b8a6', '#f472b6', ...LK.PAL.JER.slice(1, 13)]; if (A.MP.col && !JC.includes(A.MP.col)) JC.unshift(A.MP.col);
    E.querySelector('.lkR').innerHTML = LKG[tab][1].map(k => { if (k === 'JC') return `<h4>צבע חולצה</h4><div class="lkC">${JC.map(c => sw(`data-jc="${c}"`, c, c === A.MP.col, 'צבע חולצה')).join('')}</div>`; if (k === 'l' && LV.e > 1) return ''; const f = LK.F.find(q => q.k === k); return `<h4>${f.n}</h4><div class="lkC">${(f.c || f.o).map((o, i) => f.c ? sw(`data-k="${k}" data-v="${i}"`, o, LV[k] === i, f.n + ' ' + (i + 1)) : `<button type="button" data-k="${k}" data-v="${i}" class="${LV[k] === i ? 'on' : ''}">${esc(o)}</button>`).join('')}</div>` }).join('');
    shoot() };
  /* התצוגה מצוירת עם הכרטיס של סצנת התפריט, רק כשמשהו משתנה */
  function shoot() { clearTimeout(picT); picT = setTimeout(() => { try { draw3() } catch (e) { console.warn('look', e) } }, 16) }
  function draw3() {
    const H = H3.H, c = document.querySelector('#lkE canvas'); if (!H || !H.r || !c || !A.HU || !A.HU.ready) { if (c && !D.querySelector('#hpRider').hidden) picT = setTimeout(draw3, 400); return }
    const T = A.THREE, W = c.width, HH = c.height, k = (A.MP.lk || '') + '|' + A.MP.col + '|' + A.S.cur;
    if (!pic) { const sc = new T.Scene(); sc.background = new T.Color('#463a34'); sc.environment = H.sc.environment; sc.environmentIntensity = .95; sc.add(new T.HemisphereLight('#e6ecf4', '#6a5644', 1.25)); const l = new T.DirectionalLight('#ffe6c4', 3.1), l2 = new T.DirectionalLight('#8fb4e0', 1.3); l.position.set(2.4, 3.4, 3); l2.position.set(-3, 2, -2.4); sc.add(l, l2); pic = { sc, cm: new T.PerspectiveCamera(27, W / HH, .1, 30), rt: new T.WebGLRenderTarget(W, HH, { samples: 4 }), buf: new Uint8Array(W * HH * 4), lut: Uint8Array.from({ length: 256 }, (_, i) => Math.round(255 * Math.pow(i / 255, 1 / 2.2))), g: null, k: null } }
    if (pic.k !== k) { if (pic.g) { pic.sc.remove(pic.g); if (pic.bm) pic.bm.dispose(); if (pic.rd.body && pic.rd.body.dispose) pic.rd.body.dispose() } const g = pic.g = new T.Group(), bm = pic.bm = A.makeBike(A.BIKES.find(b => b.id === A.S.cur) || A.BIKES[0]), rd = pic.rd = A.makeRider(A.MP.col || undefined, { ...A.LK.decode(A.MP.lk, A.MP.col), sync: 1, near: 1 }); g.add(bm.group, rd.group); rd.fp(false); const p = A.riderPose('', 0, .35, 0, 0, 0); bm.update({ spin: [.3, .8], crank: .35, whip: 0, C: {}, steer: 0, brake: 0 }); bm.grip(p, 0); rd.set(p); pic.sc.add(g); pic.k = k }
    const a = yaw, R = H.r, ot = R.getRenderTarget(), im = c.getContext('2d').createImageData(W, HH), L = pic.lut, B = pic.buf; pic.cm.position.set(Math.cos(a) * 4.3, .95, Math.sin(a) * 4.3); pic.cm.lookAt(-.03, .23, 0); pic.sc.updateMatrixWorld(true); R.setRenderTarget(pic.rt); R.clear(); R.render(pic.sc, pic.cm); R.readRenderTargetPixels(pic.rt, 0, 0, W, HH, B); R.setRenderTarget(ot);
    for (let y = 0; y < HH; y++) for (let x = 0, s = (HH - 1 - y) * W * 4, d = y * W * 4; x < W; x++, s += 4, d += 4) { im.data[d] = L[B[s]]; im.data[d + 1] = L[B[s + 1]]; im.data[d + 2] = L[B[s + 2]]; im.data[d + 3] = 255 } c.getContext('2d').putImageData(im, 0, 0);
  }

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
