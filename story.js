/* שבילי פשע ראש העין – מנוע הסטורי מוד.
   A = ה-API שהמשחק נותן (index.html). העולם הפתוח לא משתנה: לסיפור יש שמירה משלו, חנויות, דמויות, משימות, הליכה ברגל ומכות. */
import { CHARS, GANG, SBIKES, LOC, ACTS, MISSIONS, vid } from './story-data.js';

export default function (A) {
  const { THREE, ctrl, fw, clamp, esc } = A, TAU = Math.PI * 2, $ = s => document.querySelector(s);
  const KEY = 'drop-story-v1', V = (x, y, z) => new THREE.Vector3(x, y, z);
  const wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  const rotOf = psi => Math.atan2(Math.sin(psi), -Math.cos(psi));
  const psiTo = (dx, dz) => Math.atan2(dx, -dz);

  /* ---------- מצב ---------- */
  const st = {
    on: false, KEY, main: null, m: null, i: -1, step: null, t: 0, done: false, gang: [], cast: [], cut: null, talkQ: [], foot: null, fight: null,
    trail: [], mk: null, route: null, W: null, night: false, fail: null, meet: null, carry: null, pend: null,
  };
  const load = () => { let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { } if (!s || !s.bikes || !s.owned) s = Object.assign(A.fresh(), { money: 50 }); if (!s.story) s.story = { next: 1, done: {} }; return s; };
  const SV = () => A.S.story;

  /* ---------- ממשק ---------- */
  const css = document.createElement('style');
  css.textContent = `
#story{min-height:100vh;background:radial-gradient(900px 600px at 75% -10%,#3a2412 0,transparent 65%),#0d0f0e}
#story .wrap{padding-block:22px 60px}
.stTop{display:flex;gap:22px;align-items:center;flex-wrap:wrap;margin-bottom:18px}.stTop img{width:210px;height:auto;-webkit-mask:radial-gradient(closest-side,#000 74%,transparent 100%);mask:radial-gradient(closest-side,#000 74%,transparent 100%)}
.stTop h2{font-size:34px;color:var(--sun)}.stTop p{margin:6px 0 12px;color:var(--mute);max-width:56ch}
.stAct{margin:26px 0 10px;font-size:21px}.stAct small{color:var(--mute);font:600 15px Heebo}
.stGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.stM{display:flex;flex-direction:column;gap:6px;padding:14px;border-radius:14px;background:#191c1a;border:1px solid var(--line);text-align:start}
.stM b{font:700 18px Rubik}.stM span{color:var(--mute);font-size:14px;flex:1}.stM.next{border-color:var(--dirt2)}.stM.lock{opacity:.5}.stM i{font-style:normal;color:var(--ok);font-weight:700;font-size:14px}
#stHud{position:absolute;inset:0;pointer-events:none;display:none;font-family:Heebo}#stHud.on{display:block}
#stObj{position:absolute;top:64px;left:50%;transform:translateX(-50%);max-width:min(560px,74vw);text-align:center;padding:9px 18px;border-radius:12px;background:rgba(10,12,11,.78);border-bottom:3px solid var(--dirt2);font:700 17px Heebo;display:none}
#stObj.on{display:block}#stObj small{display:block;color:var(--sun);font:700 15px Heebo;font-variant-numeric:tabular-nums}
#stHint{position:absolute;bottom:118px;left:50%;transform:translateX(-50%);padding:8px 16px;border-radius:10px;background:rgba(10,12,11,.8);font:700 16px Heebo;display:none;white-space:nowrap}#stHint.on{display:block}#stHint kbd{background:var(--sun);color:#171106;border-radius:6px;padding:1px 9px;font:800 15px Rubik}
#stDlg{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);width:min(860px,calc(100% - 28px));display:none;grid-template-columns:auto minmax(0,1fr);gap:14px;align-items:center;padding:12px 18px;border-radius:16px;background:rgba(10,12,11,.88);pointer-events:auto;cursor:pointer}
#stDlg.on{display:grid}#stDlg svg{width:84px;height:84px;border-radius:12px;display:block}#stDlg b{font:800 17px Rubik;display:block}#stDlg p{margin:2px 0 0;font:500 20px/1.4 Heebo;min-height:1.4em}
#stDlg.mini{width:min(560px,calc(100% - 28px));padding:8px 14px;pointer-events:none;background:rgba(10,12,11,.7)}#stDlg.mini svg{width:48px;height:48px}#stDlg.mini p{font-size:16px}
#stSkip{position:absolute;top:118px;left:18px;display:none;pointer-events:auto;background:rgba(10,12,11,.75)}#stSkip.on{display:block}
#stBars i{position:absolute;inset-inline:0;height:0;background:#000;transition:height .35s}#stBars i:first-child{top:0}#stBars i:last-child{bottom:0}#stBars.on i{height:7vh}
#stFade{position:absolute;inset:0;background:#000;opacity:0;transition:opacity .22s;display:grid;place-items:center;font:800 26px Rubik;color:#f4efe4;text-align:center}#stFade.on{opacity:1}
#stHp{position:absolute;bottom:72px;right:26px;width:230px;display:none}#stHp.on{display:block}#stHp div{height:14px;border-radius:8px;background:rgba(0,0,0,.6);overflow:hidden;direction:ltr}#stHp div i{display:block;height:100%;background:var(--ok)}#stHp b{font:800 15px Rubik}
#stFoot{position:absolute;bottom:14px;inset-inline:0;display:none;justify-content:center;gap:8px}#stFoot.on{display:flex}#stFoot span{background:rgba(10,12,11,.72);border-radius:9px;padding:5px 10px;font:600 14px Heebo}#stFoot kbd{font:800 14px Rubik;color:var(--sun)}
#stT{position:absolute;right:14px;bottom:96px;display:none;gap:10px;pointer-events:auto;flex-wrap:wrap;width:150px;justify-content:flex-end}#stT button{width:64px;height:64px;border-radius:50%;padding:0;background:rgba(8,16,12,.55);font:700 15px Heebo;touch-action:none}
@media(pointer:coarse){#stT.on{display:flex}#stFoot.on{display:none}#stHp{bottom:auto;top:110px}#stDlg p{font-size:17px}}
.stEnd img{width:200px;height:auto;justify-self:center;-webkit-mask:radial-gradient(closest-side,#000 74%,transparent 100%);mask:radial-gradient(closest-side,#000 74%,transparent 100%)}
body.storyOn #mini{pointer-events:none;cursor:default}body.storyOn #owTp,body.storyOn .bmTpB{display:none!important}body.storyOn.cine #hud,body.storyOn.cine #mini,body.storyOn.cine #spd,body.storyOn.cine #tc,body.storyOn.cine #tt{visibility:hidden}body.storyOn.walk #spd,body.storyOn.walk #tt{visibility:hidden}`;
  document.head.appendChild(css);
  const menu = document.createElement('section'); menu.id = 'story'; menu.className = 'screen'; document.body.appendChild(menu);
  const hud = document.createElement('div'); hud.id = 'stHud';
  hud.innerHTML = `<div id="stBars"><i></i><i></i></div><div id="stObj"><span></span><small></small></div><div id="stHint"></div><div id="stHp"><b>נועם</b><div><i></i></div></div><div id="stFoot"><span><kbd>J</kbd> אגרוף</span><span><kbd>K</kbd> בעיטה</span><span><kbd>L</kbd> חסימה</span><span><kbd>Shift</kbd> ריצה</span><span><kbd>E</kbd> פעולה</span></div><div id="stT"><button data-f="KeyJ">אגרוף</button><button data-f="KeyK">בעיטה</button><button data-f="KeyL">חסימה</button><button data-f="KeyE">E</button></div><div id="stDlg" aria-live="polite"><div></div><div><b></b><p></p></div></div><button id="stSkip">דילוג על הסצנה</button><div id="stFade"></div>`;
  $('#play').insertBefore(hud, $('#ovStart'));
  const ui = { obj: $('#stObj'), hint: $('#stHint'), dlg: $('#stDlg'), hp: $('#stHp'), foot: $('#stFoot'), bars: $('#stBars'), fade: $('#stFade'), skip: $('#stSkip'), T: $('#stT') };
  const setTxt = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  const objective = (t, sub) => { ui.obj.classList.toggle('on', !!t); if (t) { setTxt(ui.obj.firstChild, t); setTxt(ui.obj.lastChild, sub || ''); } };
  let hintNow = ''; const hint = (k, t) => { const h = t ? `<kbd>${k}</kbd> ${esc(t)}` : ''; if (h === hintNow) return; hintNow = h; ui.hint.innerHTML = h; ui.hint.classList.toggle('on', !!t); };
  ui.dlg.addEventListener('click', () => nextLine());
  ui.skip.onclick = () => skipScene();
  ui.T.querySelectorAll('button').forEach(b => { const c = b.dataset.f; b.addEventListener('pointerdown', e => { e.preventDefault(); press(c); if (c === 'KeyL') fk.l = 1; }); for (const ev of ['pointerup', 'pointercancel']) b.addEventListener(ev, () => { if (c === 'KeyL') fk.l = 0; }); });
  /* בטלפון אין מקש E בזמן רכיבה: נגיעה ברמז עושה אותו דבר */
  ui.hint.style.pointerEvents = 'auto'; ui.hint.addEventListener('click', () => press('KeyE'));

  const face = id => {
    const c = CHARS[id]; if (c.yoel) { const y = $('#yoSvg'); if (y) return y.outerHTML.replace('id="yoSvg"', '').replace(/id="m[AB]"/g, ''); }
    if (id === 'nar') return `<svg viewBox="0 0 80 80"><rect width="80" height="80" fill="#20140a"/><path d="M14 58 34 26l10 14 7-9 15 27z" fill="#e2732a"/><circle cx="58" cy="20" r="7" fill="#f6c544"/></svg>`;
    const col = c.col, g = GANG.includes(id) || id === 'noam' || id === 'rival', girl = id === 'girl';
    return `<svg viewBox="0 0 80 80"><rect width="80" height="80" fill="${c.bad ? '#2a1516' : '#24312b'}"/><path d="M8 80c2-18 14-24 32-24s30 6 32 24z" fill="${col}"/><rect x="33" y="46" width="14" height="14" fill="${c.skin}"/><ellipse cx="40" cy="36" rx="15" ry="18" fill="${c.skin}"/>${girl ? `<path d="M22 60V32c0-24 36-24 36 0v28l-6-4V34c-8-2-16-5-24 0v22z" fill="${c.hair}"/>` : g ? `<path d="M22 30c0-25 36-25 36 0l2 4H20z" fill="${col}"/><path d="M28 17v13M40 14v15M52 17v13" stroke="#0008" stroke-width="3.5"/>` : `<path d="M24 32c-2-24 34-24 32 0-4-9-28-9-32 0z" fill="${c.hair}"/>`}${c.glasses ? '<path d="M27 37h11v7H27zM42 37h11v7H42zM38 39h4" fill="#ffffff30" stroke="#111" stroke-width="2"/>' : ''}<circle cx="34" cy="39" r="1.9" fill="#17110d"/><circle cx="46" cy="39" r="1.9" fill="#17110d"/>${c.bad ? '<path d="M29 33l8 2M51 33l-8 2M35 48q5-3 10 0" stroke="#17110d" stroke-width="2" fill="none"/>' : '<path d="M30 34h7M43 34h7M35 47q5 4 10 0" stroke="#17110d" stroke-width="1.8" fill="none"/>'}</svg>`;
  };

  /* ---------- קריינות: קובץ לכל שורה (voice/<id>.mp3), דרך מנוע הסאונד של המשחק ---------- */
  const VO = { on: true, buf: new Map(), src: null };
  try { VO.on = localStorage.getItem('drop-voice') !== '0'; } catch (e) { }
  const vGet = l => { const id = vid(l[0], l[1]); if (!VO.buf.has(id)) VO.buf.set(id, (async () => { try { const r = await fetch('voice/' + id + '.mp3'); if (!r.ok) return null; A.ac(); return await A.AC.decodeAudioData(await r.arrayBuffer()); } catch (e) { return null; } })()); return VO.buf.get(id); };
  const vStop = () => { if (VO.src) { try { VO.src.onended = null; VO.src.stop(); } catch (e) { } VO.src = null; } };
  const vPlay = b => { vStop(); const a = A.AC, s = a.createBufferSource(), g = a.createGain(); g.gain.value = 1; s.buffer = b; s.connect(g).connect(a.destination); s.start(); VO.src = s; };
  const voiceSet = on => { VO.on = on; try { localStorage.setItem('drop-voice', on ? '1' : '0'); } catch (e) { } if (!on) vStop(); bV.textContent = 'קריינות: ' + (on ? 'פועלת' : 'כבויה'); bV.setAttribute('aria-checked', on); };
  const bV = document.createElement('button'); bV.setAttribute('role', 'switch'); $('#catQ').appendChild(bV); bV.onclick = () => voiceSet(!VO.on); voiceSet(VO.on);

  /* מציג שורה ומחזיר אובייקט עם הזמן שנותר לה */
  const line = (l, mini) => {
    const c = CHARS[l[0]], L = { l, t: 0, dur: 1.1 + l[1].length * .068, vo: false };
    ui.dlg.classList.add('on'); ui.dlg.classList.toggle('mini', !!mini); ui.dlg.children[0].innerHTML = face(l[0]);
    const nm = ui.dlg.querySelector('b'); nm.textContent = c.n; nm.style.color = c.yoel ? '#f6c544' : c.bad ? '#ff7a66' : c.col; L.p = ui.dlg.querySelector('p'); L.p.textContent = '';
    vStop(); if (VO.on) vGet(l).then(b => { if (!b || L.off || !st.on) return; L.dur = L.t + b.duration + .35; L.vo = true; vPlay(b); });
    return L;
  };
  const lineTick = (L, dt) => { L.t += dt; const n = Math.ceil(L.t * 34); if (L.n !== n) { L.n = n; if (n < L.l[1].length + 34) L.p.textContent = L.l[1].slice(0, n); } return L.t >= L.dur; };
  const dlgOff = () => { ui.dlg.classList.remove('on'); vStop(); };

  /* ---------- מפה: גרף דרכים ומסלולים ---------- */
  let NAV = null;
  const nav = () => {
    const C = A.MAP.C; if (NAV && NAV.C === C) return NAV; const id = new Map(), P = [], E = [], get = p => { const k = p[0] + ',' + p[1]; let i = id.get(k); if (i === undefined) { i = P.length; id.set(k, i); P.push(p); E.push([]); } return i; };
    const cost = { steps: 0, motorway: 0, trunk: 0, primary: 2.4, primary_link: 2.4, secondary: 1.1, service: 1.2, footway: 3.2, path: 3.2, track: 3, pedestrian: 2.4, cycleway: 1.7 };
    for (const r of C.roads) { const k = cost[r.t] === undefined ? 1 : cost[r.t]; if (!k || r.sty) continue; for (let i = 1; i < r.p.length; i++) { const a = get(r.p[i - 1]), b = get(r.p[i]), d = Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]) * k; if (a === b) continue; E[a].push([b, d]); E[b].push([a, d]); } }
    /* רק הרכיב המחובר הגדול, כדי שתמיד תהיה דרך */
    const comp = new Int32Array(P.length).fill(-1); let best = 0, bn = 0; for (let i = 0, c = 0; i < P.length; i++) { if (comp[i] >= 0) continue; const q = [i]; comp[i] = c; for (let h = 0; h < q.length; h++) for (const [b] of E[q[h]]) if (comp[b] < 0) { comp[b] = c; q.push(b); } if (q.length > bn) { bn = q.length; best = c; } c++; }
    const car = new Uint8Array(P.length); for (const r of C.roads) if (/tertiary|residential|secondary|living|service|unclassified/.test(r.t)) for (const p of r.p) { const i = id.get(p[0] + ',' + p[1]); if (i !== undefined) car[i] = 1; }
    return NAV = { C, P, E, ok: i => comp[i] === best, car };
  };
  const node = (x, z, car) => { const N = nav(); let b = -1, bd = 1e18; for (let i = 0; i < N.P.length; i++) { if (!N.ok(i) || (car && !N.car[i])) continue; const d = (N.P[i][0] - x) ** 2 + (N.P[i][1] - z) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  const aStar = (a, b) => {
    const N = nav(), g = new Map([[a, 0]]), from = new Map(), H = [[0, a]], h = i => Math.hypot(N.P[i][0] - N.P[b][0], N.P[i][1] - N.P[b][1]), seen = new Set();
    const push = e => { let i = H.push(e) - 1; while (i > 0) { const p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break;[H[p], H[i]] = [H[i], H[p]]; i = p; } };
    const popH = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (; ;) { let m = i, c = 2 * i + 1; if (c < H.length && H[c][0] < H[m][0]) m = c; if (c + 1 < H.length && H[c + 1][0] < H[m][0]) m = c + 1; if (m === i) break;[H[m], H[i]] = [H[i], H[m]]; i = m; } } return r; };
    while (H.length) { const [, i] = popH(); if (i === b) break; if (seen.has(i)) continue; seen.add(i); const gi = g.get(i); for (const [j, d] of N.E[i]) { const n = gi + d; if (n < (g.has(j) ? g.get(j) : 1e18)) { g.set(j, n); from.set(j, i); push([n + h(j), j]); } } }
    if (a !== b && !from.has(b)) return null; const r = [b]; while (r[0] !== a) r.unshift(from.get(r[0])); return r.map(i => N.P[i]);
  };
  /* קו צפוף (נקודה כל 2 מ') עם פינות מעוגלות */
  const densify = P => { const o = []; for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2)); for (let k = 0; k < n; k++) o.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); } o.push(P[P.length - 1]); for (let r = 0; r < 3; r++) for (let i = 1; i < o.length - 1; i++) { o[i] = [(o[i - 1][0] + o[i][0] * 2 + o[i + 1][0]) / 4, (o[i - 1][1] + o[i][1] * 2 + o[i + 1][1]) / 4]; } return o; };
  const mkPath = pts => { let R = []; for (let i = 0; i < pts.length - 1; i++) { const p = aStar(node(...pts[i], true), node(...pts[i + 1], true)); if (p) R = R.concat(R.length ? p.slice(1) : p); } const P = densify(R.length > 1 ? R : [pts[0], pts[pts.length - 1]]), S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return { P, S, L: S[S.length - 1] }; };
  const pathAt = (T, s) => { s = clamp(s, 0, T.L - .01); let a = 0, b = T.S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; T.S[m] <= s ? a = m : b = m; } const A0 = T.P[a], B = T.P[b], L = T.S[b] - T.S[a] || 1, k = (s - T.S[a]) / L; return { x: A0[0] + (B[0] - A0[0]) * k, z: A0[1] + (B[1] - A0[1]) * k, dx: (B[0] - A0[0]) / L, dz: (B[1] - A0[1]) / L, i: a }; };
  const pathS = (T, x, z, from = 0, span = 1e9) => { let b = 0, bd = 1e18; for (let i = 0; i < T.P.length; i++) { if (T.S[i] < from - 30 || T.S[i] > from + span) continue; const d = (T.P[i][0] - x) ** 2 + (T.P[i][1] - z) ** 2; if (d < bd) { bd = d; b = i; } } return { s: T.S[b], d: Math.sqrt(bd) }; };

  /* ---------- מקומות ---------- */
  const YS = { x: -1905, z: -266, psi: 3.03 }; /* חזית החנות של יואל: שילה 90, לפי הקישור של המשתמש לגוגל מפות */
  const loc2 = (S, u, v) => { const f = fw(S.psi); return [S.x - f.z * u + f.x * v, S.z + f.x * u + f.z * v]; };
  /* החנות של יגאל: קומה שנייה, על הקיר של המבנה המזרחי שפונה לרחבה (ימין, כשמסתכלים מראש המדרגות) */
  const YG = (() => { const a = [54, 28], b = [65, 11], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], o = [u[1], -u[0]]; return { a, u, o, L, H: 4, at: (s, d) => [a[0] + u[0] * s + o[0] * d, a[1] + u[1] * s + o[1] * d] }; })();
  const resolve = k => {
    if (k === 'yoel') { const [x, z] = loc2(YS, 0, 8); return { x, z, psi: YS.psi + Math.PI }; }
    if (k === 'yigalDoor') { const [x, z] = YG.at(13.5, 2.6); return { x, z, psi: psiTo(-YG.o[0], -YG.o[1]), y: YG.H }; }
    if (k === 'pump') { const s = st.W && A.G.W.spawns[2]; return s ? { x: s.x, z: s.z, psi: s.psi } : { x: LOC.pump[0], z: LOC.pump[1], psi: 0 }; }
    const p = Array.isArray(k) ? k : LOC[k]; if (k === 'shafir') return { x: p[0], z: p[1], psi: 2.83 };
    if (Math.hypot(p[0], p[1]) < 70) return { x: p[0], z: p[1], psi: 1.2 }; const n = nav().P[node(p[0], p[1], true)]; return { x: n[0], z: n[1] };
  };
  const flat = (x, z, y) => (A.MAP.blocked(x, z) === null) && Math.abs(A.owH(x, z) - y) < .45;
  const spotNear = (x, z, y0) => { const y = y0 === undefined ? A.owH(x, z) : y0; for (let r = 0; r < 14; r += 1.2) for (let i = 0; i < (r ? 10 : 1); i++) { const a = i / 10 * TAU + r, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, h = A.owH(X, Z); if (A.MAP.blocked(X, Z) === null && Math.abs(h - y) < 1.2 && [0, 1, 2, 3].every(k => Math.abs(A.owH(X + Math.cos(k * 1.57) * .6, Z + Math.sin(k * 1.57) * .6) - h) < .3)) return [X, Z]; } return [x, z]; };

  /* ---------- שתי החנויות ---------- */
  const signTex = (t1, t2, bg, fg) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 200; const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 1024, 200); x.strokeStyle = fg; x.lineWidth = 8; x.strokeRect(12, 12, 1000, 176); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl'; x.font = '900 104px Rubik, Heebo, Arial'; x.fillText(t1, 512, 84); x.font = '700 40px Heebo, Arial'; x.fillText(t2, 512, 160); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const std = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .8 }, o));
  const box = (g, m, w, h, d, x, y, z) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
  /* מאחד משים סטטיים לפי חומר, כדי לחסוך קריאות ציור */
  const mergeGroup = (g, skip) => {
    g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), by = new Map(); for (const o of [...g.children]) { if (!o.isMesh || skip.includes(o)) continue; const L = by.get(o.material) || []; L.push(o); by.set(o.material, L); }
    for (const [m, L] of by) { if (L.length < 2) continue; const P = [], N = [], U = [], M3 = new THREE.Matrix3(), v = V(0, 0, 0); for (const o of L) { const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, M4 = inv.clone().multiply(o.matrixWorld); M3.getNormalMatrix(M4); const a = q.attributes; for (let i = 0; i < a.position.count; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(M4); P.push(v.x, v.y, v.z); v.fromBufferAttribute(a.normal, i).applyMatrix3(M3).normalize(); N.push(v.x, v.y, v.z); U.push(a.uv ? a.uv.getX(i) : 0, a.uv ? a.uv.getY(i) : 0); } g.remove(o); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); const q = new THREE.Mesh(G, m); q.castShadow = !m.transparent && !m.emissiveIntensity > 1; q.castShadow = L[0].castShadow; q.receiveShadow = true; g.add(q); }
  };
  const canTex = (w, h, f, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  /* החנות של יואל לפי התמונות: שלט צהוב עם אופני פני-פרת'ינג, מסגרות טורקיז, עמודי פסיפס בורדו, רצפת עץ, אופניים תלויים בשורה וקיר קסדות. קיימת גם בעולם הפתוח */
  const placeYoel = W => {
    if (W._yoel) return; W._yoel = 1; const sc = W.scene, B = A.MAP.base.bind(A.MAP);
    let lo = 1e9, hi = -1e9; for (let u = -6; u <= 6; u += 1) for (let v = -6; v <= 4.4; v += 1) { const [x, z] = loc2(YS, u, v), h = B(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    const y = hi + .06, g = new THREE.Group(), deep = hi - lo + .8; g.position.set(YS.x, y, YS.z); g.rotation.y = rotOf(YS.psi); sc.add(g);
    const wood = new THREE.MeshStandardMaterial({ roughness: .55, map: canTex(1024, 1024, (x, w, h) => { for (let i = 0; i < 8; i++) { for (let k = -1; k < 3; k++) { const X = k * 420 + (i * 173) % 420, c = 70 + ((i * 37 + k * 53) % 26); x.fillStyle = `rgb(${c + 34},${c + 10},${c - 14})`; x.fillRect(X, i * 128, 418, 126); x.strokeStyle = 'rgba(30,18,8,.22)'; for (let q = 0; q < 12; q++) { x.beginPath(); x.moveTo(X, i * 128 + q * 10 + 4); x.bezierCurveTo(X + 120, i * 128 + q * 10 + 9, X + 280, i * 128 + q * 10, X + 418, i * 128 + q * 10 + 5); x.stroke(); } } } }, true) }); wood.map.repeat.set(3, 2);
    const tile = new THREE.MeshStandardMaterial({ roughness: .35, map: canTex(256, 256, (x, w) => { x.fillStyle = '#b79a98'; x.fillRect(0, 0, w, w); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const c = ((i * 7 + j * 13) % 5) * 5; x.fillStyle = `rgb(${124 + c},${52 + c / 2},${62 + c / 2})`; x.fillRect(i * 32 + 1.5, j * 32 + 1.5, 29, 29); } }, true) }); tile.map.repeat.set(5, 14);
    const teal = std('#1f7f82', { roughness: .45 }), wall = std('#a39c90'), slat = std('#aaa69d'), conc = std('#8f8878', { roughness: .95 }), ceil = std('#b4b1aa'), blk = std('#1b1c1f', { roughness: .6 }), wht = std('#b9b9b5', { roughness: .4 }), stuc = std('#a89f90');
    /* רצפה, קירות ותקרה. בקבוצה: z+ = לרחבה, x = לאורך החזית */
    box(g, wood, 12, .1, 7, 0, -.05, -2.5); box(g, conc, 12.2, deep, 7.1, 0, -.1 - deep / 2, -2.5); box(g, conc, 14.2, deep, 3.5, 0, -deep / 2 - .005, 2.7); box(g, slat, 12, 3.5, .2, 0, 1.75, -5.9); box(g, wall, .2, 3.5, 7, -6, 1.75, -2.5); box(g, wall, .2, 3.5, 7, 6, 1.75, -2.5);
    box(g, ceil, 12.2, .3, 7, 0, 3.65, -2.5); box(g, ceil, 14.2, .3, 3.6, 0, 4.3, 2.7); box(g, wall, 12.2, .75, .12, 0, 3.85, .94); const up = A.YO_H - (hi - B(YS.x, YS.z)) ; box(g, stuc, 12.3, Math.max(1.5, up - 4.2), 7.2, 0, 4.2 + Math.max(1.5, up - 4.2) / 2, -2.55); for (const x of [-4.2, -1.4, 1.4, 4.2]) { box(g, wht, 1.5, 1.3, .06, x, 5.7, 1.07); box(g, blk, 1.3, 1.1, .08, x, 5.7, 1.08); }
    /* חזית זכוכית עם מסגרת טורקיז, ושתי דלתות פתוחות */
    for (const x of [-5.85, -4, -2.1, 2.1, 4, 5.85]) box(g, teal, .12, 2.75, .12, x, 1.375, .9); for (const s of [-1, 1]) { box(g, teal, 3.85, .12, .12, s * 3.98, 2.7, .9); box(g, teal, 3.85, .14, .12, s * 3.98, .1, .9); box(g, teal, .06, 2.5, .08, s * 2.06, 1.3, 1.92); box(g, teal, .06, .08, 1, s * 2.06, 2.5, 1.45); box(g, teal, .06, .14, 1, s * 2.06, .12, 1.45); }
    const glass = new THREE.MeshPhysicalMaterial({ color: '#b9d3d8', transparent: true, opacity: .16, roughness: .05, side: THREE.DoubleSide }); st.glass = [box(g, glass, 3.7, 2.5, .03, -3.98, 1.4, .9), box(g, glass, 3.7, 2.5, .03, 3.98, 1.4, .9)]; for (const q of st.glass) q.castShadow = false;
    const sh = st.shards = new THREE.Group(), shm = std('#cfe4e8', { roughness: .1, metalness: .2 }); for (let i = 0; i < 60; i++) { const q = new THREE.Mesh(new THREE.TetrahedronGeometry(.03 + Math.random() * .06), shm); q.position.set(-3.98 + (Math.random() - .5) * 3.4, .03, .4 + Math.random() * 2); q.scale.y = .25; sh.add(q); } box(sh, std('#77726a'), .2, .14, .17, -3.8, .08, -.6).rotation.y = .7; sh.visible = false; g.add(sh);
    const tx = canTex(2048, 300, (x, w, h) => { const L = x.createLinearGradient(0, 0, 0, h); L.addColorStop(0, '#e9b82c'); L.addColorStop(1, '#d9a11a'); x.fillStyle = L; x.fillRect(0, 0, w, h); x.fillStyle = '#4b3a10'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl'; x.font = '900 128px Rubik, Arial'; x.fillText('אופני יואל', 1300, 88); x.font = '700 62px Heebo, Arial'; x.fillText('מכירה ותיקוני אופניים · ציוד ספורט', 1300, 190); x.strokeStyle = '#a8332a'; x.lineWidth = 5; x.beginPath(); x.moveTo(520, 240); x.lineTo(2000, 240); x.stroke(); x.fillStyle = '#4b3a10'; x.font = '600 34px Heebo, Arial'; x.fillText('שילה 90, ראש העין', 1300, 270);
      /* אופני פני-פרת'ינג */x.strokeStyle = '#2a2212'; x.lineWidth = 7; x.beginPath(); x.arc(250, 160, 108, 0, TAU); x.stroke(); x.beginPath(); x.arc(415, 236, 34, 0, TAU); x.stroke(); x.lineWidth = 2; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; x.beginPath(); x.moveTo(250, 160); x.lineTo(250 + Math.cos(a) * 106, 160 + Math.sin(a) * 106); x.stroke(); } x.lineWidth = 8; x.beginPath(); x.moveTo(250, 160); x.lineTo(262, 38); x.quadraticCurveTo(400, 60, 415, 236); x.moveTo(228, 28); x.lineTo(285, 36); x.stroke(); });
    st.sign = box(g, new THREE.MeshStandardMaterial({ map: tx, roughness: .5, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: .12 }), 8.6, 1.02, .12, 0, 3.3, 1.08);
    /* עמודי הפסיפס והרחבה המקורה */
    const cols = [-6.6, -2.9, 2.9, 6.6]; for (const x of cols) { const q = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 4.15 + deep, 28), tile); q.position.set(x, 2.075 - deep / 2, 3.9); q.castShadow = q.receiveShadow = true; g.add(q); const [X, Z] = loc2(YS, -x, 3.9); A.OWC.push({ x: X, z: Z, r: .3, top: y + 3.5, kind: 'pole', post: 1 }); }
    /* אדניות מבטון שטוף */const leaf = std('#39482a', { roughness: 1 }); for (const x of [-4.75, 4.75]) { box(g, conc, 2.3, .62, .8, x, .31, 3.95); for (let i = 0; i < 9; i++) { const q = new THREE.Mesh(new THREE.IcosahedronGeometry(.19 + (i % 3) * .05, 1), leaf); q.position.set(x - .95 + i * .24, .72 + (i % 2) * .08, 3.95 + ((i * 7) % 5 - 2) * .07); q.scale.y = .8; q.castShadow = true; g.add(q); } }
    /* פנים: דלפק, קיר חלקים וקסדות, תאורה */
    const cnt = std('#7d7467'), red = std('#7a2029'); box(g, cnt, 2.8, 1, .75, 3.7, .5, -3.4); box(g, red, 2.95, .06, .85, 3.7, 1.03, -3.4); const C5 = ['#a3281f', '#23548a', '#b8b8b4', '#7fa51f', '#26272b', '#b98a1c'].map(c => std(c, { roughness: .4 })), hG = new THREE.SphereGeometry(.14, 14, 9, 0, TAU, 0, 1.75);
    for (let i = 0; i < 24; i++) { const q = new THREE.Mesh(hG, C5[(i * 5 + (i >> 3)) % 6]); q.position.set(2.5 + (i % 8) * .42, 1.5 + (i >> 3) * .4, -5.65); q.scale.set(1, .8, 1.25); q.rotation.x = .5; g.add(q); } for (let i = 0; i < 70; i++) box(g, C5[(i * 7 + (i / 14 | 0)) % 6], .13, .17 + (i % 3) * .04, .05, -1.6 + (i % 14) * .27, 1 + (i / 14 | 0) * .42, -5.76); box(g, cnt, 4.2, .05, .4, .1, .75, -5.6);
    const lamp = std('#fff1d0', { emissive: '#fff0d2', emissiveIntensity: 2.2 }); for (const x of [-3.5, 0, 3.5]) box(g, lamp, 1.5, .05, .12, x, 3.46, -2.6); const rail = std('#6f7478', { metalness: .6, roughness: .4 }); box(g, rail, 5.4, .05, .05, -3.2, 3.05, -4.5); box(g, rail, .05, .05, 4.4, -5.3, 3.05, -2.4); box(g, wht, 4.6, .05, .05, 0, 3.02, 2.6); for (const x of [-2.2, 2.2]) box(g, wht, .05, 1.15, .05, x, 3.58, 2.6);
    mergeGroup(g, [...st.glass, st.sign]);
    /* אופניים: שורה על הרצפה, שורה תלויה מהגלגל, ושניים בחוץ */
    const inst = (id, spots) => { try { const bm = A.makeBike(A.BIKES.find(b => b.id === id)), q = new THREE.Group(); q.add(bm.group); A.bakeActor(q); const src = []; q.traverse(o => { if (o.isMesh) src.push(o); }); spots.forEach((s, i) => { const h = i ? q.clone(true) : q; if (i) { const t = []; h.traverse(o => { if (o.isMesh) t.push(o); }); t.forEach((o, k) => { if (o.isSkinnedMesh) { o.skeleton = src[k].skeleton; o.bindMode = 'detached'; } }); } h.position.set(s[0], s[1], s[2]); h.rotation.set(0, s[3], s[4] || 0, 'YXZ'); g.add(h); }); } catch (e) { console.warn('shop bike', e); } };
    inst('trance', [[-4.6, .556, -2.4, 1.2]]); inst('spark', [[-3.9, .556, -2.5, 1.2]]); inst('talon', [[-3.2, .556, -2.6, 1.2]]); inst('kaktus', [[-4.5, 2.1, -4.3, Math.PI / 2, 1.45]]); inst('dj', [[-3.7, 2.1, -4.3, Math.PI / 2, 1.45]]); inst('beast', [[-2.9, 2.1, -4.3, Math.PI / 2, 1.45]]);
    const W1 = (u0, u1, v0, v1, top) => A.OWP.push({ poly: [loc2(YS, -u0, v0), loc2(YS, -u1, v0), loc2(YS, -u1, v1), loc2(YS, -u0, v1)], top, kind: 'story' });
    W1(-7.1, 7.1, .95, 4.45, y); W1(-6, 6, -6, 1, y); { const stp = []; for (let k = 0, e = 4.45; k < 12; k++, e += .42) { const top = y - .12 * (k + 1); let any = 0; for (let u = -7; u <= 7; u += 1.75) { const [tx2, tz] = loc2(YS, u, e + .2); if (top > B(tx2, tz)) any = 1; } if (!any) break; W1(-7.1, 7.1, e, e + .42, top); const q = box(g, conc, 14.2, 1.6, .42, 0, top - y - .8, e + .21); stp.push(q); } }
    W1(-6, 6, -6, -5.6, y + 3.5); W1(-6.1, -5.85, -6, 1, y + 3.5); W1(5.85, 6.1, -6, 1, y + 3.5); W1(-5.9, -2.05, .82, 1, y + 3.4); W1(2.05, 5.9, .82, 1, y + 3.4); W1(2.3, 5.1, -3.8, -3, y + 1.05); W1(-5.9, -3.6, 3.55, 4.35, y + .62); W1(3.6, 5.9, 3.55, 4.35, y + .62); W1(-5.4, -2.6, -3.4, -1.5, y + .9);
    /* הרחבה: ריצוף בצורת מניפה סביב המרכז, כמו בתצלום האוויר */
    { const PO = A.YO_P, cx = -1902.5, cz = -243, hit = a => { const dx = Math.cos(a), dz = Math.sin(a); let R = 60; for (let i = 0, j = PO.length - 1; i < PO.length; j = i++) { const [ax, az] = PO[j], [bx, bz] = PO[i], ex = bx - ax, ez = bz - az, D = dx * ez - dz * ex; if (Math.abs(D) < 1e-9) continue; const t = ((ax - cx) * ez - (az - cz) * ex) / D, u = ((ax - cx) * dz - (az - cz) * dx) / D; if (t > 0 && u >= 0 && u <= 1) R = Math.min(R, t); } return R; };
      const P = [], Cc = [], U = [], I = [], NA = 168, NR = 16, c0 = new THREE.Color('#8e7c62'), c1 = new THREE.Color('#78694f'), c2 = new THREE.Color('#6b4a3c'); for (let i = 0; i <= NA; i++) { const a = i / NA * TAU, R = hit(a); for (let k = 0; k <= NR; k++) { const q = R * k / NR, x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; P.push(x, B(x, z) + .07, z); U.push(x * .9, z * .9); const m = i % 12, c = m === 0 || Math.abs(q - 7) < .45 ? c2 : (i / 12 | 0) % 2 ? c0 : c1; Cc.push(c.r, c.g, c.b); } } for (let i = 0; i < NA; i++) for (let k = 0; k < NR; k++) { const a = i * (NR + 1) + k, b = a + NR + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); G.setIndex(I); G.computeVertexNormals(); const br = canTex(256, 256, (x, w) => { x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, w, w); for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const v = 205 + ((i * 31 + j * 17) % 5) * 10; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i * 64 + (j % 2) * 32 + 1.5, j * 32 + 1.5, 61, 29); } }, true); const q = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ map: br, vertexColors: true, roughness: .9, side: THREE.DoubleSide })); q.receiveShadow = true; sc.add(q); if (W.cull) W.cull.push({ g: q, x: cx, z: cz, r: 320 }); }
    if (W.cull) W.cull.push({ g, x: YS.x, z: YS.z, r: 260 }); (A.MAP.nw || (A.MAP.nw = [])).push([-1903, -246, 31]); st.yoelY = y;
  };
  const buildShops = () => {
    const sc = st.W.scene;
    /* יגאל */{
      const H = YG.H, g = new THREE.Group(), wl = std('#4a4d52', { roughness: .6 }), st2 = std('#8a8c8e', { roughness: .75 }), gl = std('#7c1d1d', { roughness: .5 }), m = new THREE.Matrix4(); sc.add(g);
      /* מסגרת מקומית: x לאורך הקיר, y למעלה, z החוצה */m.makeBasis(V(YG.u[0], 0, YG.u[1]), V(0, 1, 0), V(YG.o[0], 0, YG.o[1])); if (m.determinant() < 0) m.makeBasis(V(YG.u[0], 0, YG.u[1]), V(0, 1, 0), V(YG.o[0], 0, YG.o[1])); const holder = new THREE.Group(); holder.matrixAutoUpdate = false; holder.matrix.copy(m).setPosition(YG.a[0], 0, YG.a[1]); g.add(holder);
      const b = (mt, w, h, d, x, y, z) => { const q = box(holder, mt, w, h, d, x, y, z); return q; }; for (const q of [wl, st2, gl]) q.side = THREE.DoubleSide;
      b(st2, 11.6, .3, 4.6, 14.2, H - .15, 2.3); for (const x of [8.8, 12.4, 16, 19.6]) b(wl, .35, H - .3, .35, x, (H - .3) / 2, 4.2); b(wl, 11.6, H - .3, .2, 14.2, (H - .3) / 2, .1);
      const n = 16; for (let i = 0; i < n; i++) { b(st2, .52, .14, 2, .4 + i * .5 + .25, (i + 1) * H / n - .07, 1.2); }
      b(wl, 8.1, .1, .08, 4.45, H / 2 + .9, 2.15).rotation.z = Math.atan2(H, 8); for (const z of [4.55]) { b(wl, 11.6, .06, .06, 14.2, H + 1.05, z); for (let x = 8.6; x <= 20; x += 1.14) b(wl, .05, 1.05, .05, x, H + .52, z); }
      b(wl, .06, .06, 4.5, 19.95, H + 1.05, 2.3); const glass = new THREE.MeshStandardMaterial({ color: '#2b3a40', roughness: .08, metalness: .5, side: THREE.DoubleSide }); b(glass, 9.6, 2.5, .1, 14.2, H + 1.4, .12); b(gl, 10.4, .25, 1.3, 14.2, H + 2.8, .7);
      const sg = b(new THREE.MeshStandardMaterial({ map: signTex('אופני יגאל', 'הכי זול בעיר · קומה 2', '#7c1d1d', '#ffffff'), emissive: '#ffffff', emissiveIntensity: .35, roughness: .5 }), 8.4, 1.6, .16, 14.2, H + 3.75, .35); sg.material.emissiveMap = sg.material.map;
      /* דוכני תצוגה: בולם, שרשראות, קסדות */const cols = ['#c8c9cc', '#d9a52a', '#2f2f35'].map(c => std(c, { metalness: .3, roughness: .4 })); [-3.2, 0, 3.2].forEach((u, i) => { b(wl, 1.5, .85, .6, 13.5 + u, H + .42, .75); for (let k = 0; k < 4; k++) { const q = new THREE.Mesh(i === 2 ? new THREE.SphereGeometry(.14, 14, 10, 0, TAU, 0, 1.7) : i ? new THREE.TorusGeometry(.1, .025, 8, 18) : new THREE.CylinderGeometry(.035, .035, .5, 10), cols[i]); q.position.set(13.5 + u - .5 + k * .33, H + .98 + (i ? 0 : .1), .75); if (i === 1) q.rotation.x = 1.57; holder.add(q); } });
      const P = (s0, s1, d0, d1, top) => A.OWP.push({ poly: [YG.at(s0, d0), YG.at(s1, d0), YG.at(s1, d1), YG.at(s0, d1)], top, kind: 'story' });
      for (let i = 0; i < n; i++) P(.4 + i * .5, .9 + i * .5, .1, 2.2, (i + 1) * H / n); P(8.4, 20, 0, 4.6, H); P(8.4, 20, 4.5, 4.62, H + 1.05); P(19.9, 20.02, 0, 4.6, H + 1.05); P(8.35, 8.47, 2.2, 4.6, H + 1.05); for (const u of [-3.2, 0, 3.2]) P(12.75 + u, 14.25 + u, .4, 1.05, H + .85);
    }
  };

  /* ---------- לילה ---------- */
  const setNight = on => {
    const W = st.W, sc = W.scene; if (!st.day0) { const h = sc.children.find(o => o.isHemisphereLight), u = W.sky.material.uniforms; st.day0 = { sun: W.sun.intensity, sc: W.sun.color.clone(), hemi: h, hi: h.intensity, env: sc.environmentIntensity, fog: sc.fog && sc.fog.color.clone(), u, ph: u.uPh.value, top: u.top.value.clone(), bot: u.bot.value.clone(), gr: u.gr.value.clone(), sunC: u.sunC.value.clone() }; }
    if (st.night === on) return; st.night = on; const D = st.day0;
    if (on) { W.sun.intensity = D.sun * .085; W.sun.color.set('#9db7ee'); D.hemi.intensity = D.hi * .42; D.hemi.color.set('#8ea3cf'); sc.environmentIntensity = D.env * .09; if (D.fog) sc.fog.color.set('#0c1322'); D.u.uPh.value = 0; D.u.top.value.set('#050a18'); D.u.bot.value.set('#16213a'); D.u.gr.value.set('#0a0f1c'); D.u.sunC.value.set('#20283c'); }
    else { W.sun.intensity = D.sun; W.sun.color.copy(D.sc); D.hemi.intensity = D.hi; D.hemi.color.set('#d9dcdd'); sc.environmentIntensity = D.env; if (D.fog) sc.fog.color.copy(D.fog); D.u.uPh.value = D.ph; D.u.top.value.copy(D.top); D.u.bot.value.copy(D.bot); D.u.gr.value.copy(D.gr); D.u.sunC.value.copy(D.sunC); }
    if (on && !st.lamp) { const hl = st.lamp = new THREE.SpotLight('#fff3dc', 320, 60, .6, .6, 1.5); hl.position.set(.55, .55, 0); hl.target.position.set(12, -1.4, 0); W.rig.add(hl, hl.target); st.pl = []; for (let i = 0; i < 3; i++) { const p = new THREE.PointLight('#ffcf8a', 60, 24, 1.5); sc.add(p); st.pl.push(p); } }
    if (st.lamp) { st.lamp.visible = on; for (const p of st.pl) p.visible = on; }
  };
  const nightTick = () => { if (!st.night) return; st.lamp.intensity = st.cut || st.foot ? 26 : 320; const o = A.G, f = fw(o.psi); st.pl.forEach((p, i) => { if (i === 2) { const [x, z] = loc2(YS, 0, 2.2); p.position.set(x, st.yoelY + 3.2, z); return; } /* פנסי רחוב: תאים קבועים של 34 מ' לאורך הדרך */const d = 10 + i * 30, X = Math.round((o.x + f.x * d) / 34) * 34 + 4, Z = Math.round((o.z + f.z * d) / 34) * 34 + 4; p.position.set(X, A.MAP.base(X, Z) + 5.5, Z); }); };

  /* ---------- רוכבים ---------- */
  const bikeDef = k => { const q = SBIKES[k], b = A.BIKES.find(x => x.id === q.base); return Object.assign({}, b, q, { id: 's_' + k }); };
  const mkRider = (bike, col, name) => { const g = A.spawnGhost(bikeDef(bike), col, name); return Object.assign(g, { x: 0, y: null, z: 0, psi: 0, v: 0, spin: 0, crank: 0, foot: 0, lean: 0, shown: true, name }); };
  const putRider = (r, x, z, psi, v = 0) => { r.x = x; r.z = z; r.psi = psi; r.v = v; r.y = null; r.th = 0; };
  const drawRider = (r, dt) => {
    const o = A.G, d = Math.hypot(r.x - o.x, r.z - o.z); r.g.visible = r.shown && d < 260; if (!r.g.visible) return; const f = fw(r.psi), hF = A.owH(r.x + f.x * .6, r.z + f.z * .6), hR = A.owH(r.x - f.x * .6, r.z - f.z * .6), y = (hF + hR) / 2, th = clamp(Math.atan2(hF - hR, 1.2), -.6, .6);
    if (r.y === null || Math.abs(r.y - y) > 2.5) { r.y = y; r.th = th; } const k = Math.min(1, dt * 12); r.y += (y - r.y) * k; r.th += (th - r.th) * k; r.foot += ((r.v < .4 ? 1 : 0) - r.foot) * Math.min(1, dt * 5); r.spin += r.v / .31 * dt; if (r.v > 1) r.crank += r.v / .31 * dt * .38; r.lean *= 1 - Math.min(1, dt * 4);
    r.g.position.set(r.x, r.y + .556, r.z); r.g.rotation.set(r.lean - r.foot * .13, Math.PI / 2 - r.psi, r.th, 'YZX'); r.bm.update({ spin: [r.spin, r.spin], crank: r.crank, whip: 0, C: {}, brake: 0 }); r.rd.set(A.riderPose('', 0, r.crank, 0, r.foot, 0)); if (r.tag) r.tag.visible = d > 3 && d < 60 && !st.cut;
  };
  const turnTo = (r, psi, dt, k = 6) => { const e = wrap(psi - r.psi); const a = e * Math.min(1, dt * k); r.psi += a; r.lean += clamp(a * 6, -.06, .06) * Math.min(1, r.v / 4); };
  /* רוכב על מסלול: מיקום לפי s והסטה לצד */
  const ridePath = (r, T, dt, v) => { const c = pathAt(T, r.s + 6), n = pathAt(T, r.s), bend = Math.abs(wrap(psiTo(c.dx, c.dz) - psiTo(n.dx, n.dz))); v *= 1 - Math.min(.4, bend * .35); r.v += clamp(v - r.v, -5 * dt, 3 * dt); r.s = Math.min(T.L, r.s + r.v * dt); const p = pathAt(T, r.s), off = r.off || 0, x = p.x - p.dz * off, z = p.z + p.dx * off; turnTo(r, psiTo(p.dx, p.dz), dt, 7); const k = Math.min(1, dt * 9); r.x += (x - r.x) * k; r.z += (z - r.z) * k; };

  /* החבורה: כל אחד רוכב על השביל שנועם השאיר */
  const gangTrail = () => { const o = A.G, T = st.trail, l = T[T.length - 1]; const px = st.foot ? st.foot.bx : o.x, pz = st.foot ? st.foot.bz : o.z; if (!l || Math.hypot(l[0] - px, l[1] - pz) > .9) { if (l && Math.hypot(l[0] - px, l[1] - pz) > 25) T.length = 0; T.push([px, pz]); if (T.length > 90) T.shift(); } };
  const gangStep = dt => {
    gangTrail(); const o = A.G, T = st.trail, sp = Math.abs(o.v); st.gang.forEach((r, i) => {
      if (r.hold || !r.shown) { drawRider(r, dt); return; } const back = Math.round((3.4 + i * 2.5) / .9), p = T[Math.max(0, T.length - 1 - back)], q = T[Math.max(0, T.length - back)] || p; if (!p) return; let dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz) || 1; const off = (i % 2 ? 1 : -1) * .75, X = p[0] - dz / L * off, Z = p[1] + dx / L * off, ex = X - r.x, ez = Z - r.z, d = Math.hypot(ex, ez);
      if (d > 70 || (d > 30 && sp < 1)) { putRider(r, X, Z, psiTo(dx, dz), sp); } else { const idle = sp < .5 && T.length - 1 <= back + 1 && d < 14, want = idle ? 0 : clamp(d * 1.5 - .3, 0, 12); r.v += clamp((d < .9 ? sp * .8 * (sp > 1) : want) - r.v, -9 * dt, 6 * dt); if (d > .05 && r.v > .05) { const m = Math.min(d, r.v * dt); r.x += ex / d * m; r.z += ez / d * m; if (d > .6) turnTo(r, psiTo(ex, ez), dt, 7); else if (sp > 1) turnTo(r, psiTo(dx, dz), dt, 5); } }
      drawRider(r, dt);
    });
  };

  /* ---------- אנשים ---------- */
  const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const mkHuman = (id, seed = 7) => { const c = CHARS[id] || CHARS.thug, h = A.makeHuman ? A.makePerson(rnd(1234 + seed * 77), /^k/.test(c.hum || ''), { id: id === 'thug' ? ['m1', 'm3'][seed % 2] : c.hum, sh: c.col, pa: c.bad ? '#1b1d21' : '#2a2f38', skin: c.skin }) : null; st.W.scene.add(h.g); if (!h.human) A.bakeActor(h.g); return { h, id, x: 0, y: 0, z: 0, psi: 0, sp: 0, act: null, at: 0 }; };
  const drawHuman = (q, dt) => { const h = h0(q); h.position.set(q.x, q.y, q.z); h.rotation.set(0, rotOf(q.psi), 0); q.h.anim(q.sp / 1.4, dt); poseHuman(q, dt); };
  const h0 = q => q.h.g;
  /* תנוחות: נוספות על אנימציית ההליכה. זרועות: סיבוב שלילי ב-x = קדימה */
  const arm = (q, i, sh, el, side = 0) => { const a = q.h.arms[i]; if (!a) return; a.rotation.x = sh; a.rotation.z = side * (i ? -1 : 1); const e = a.userData.el; if (e) e.rotation.x = el; };
  const FIST = (() => { const g = new THREE.BoxGeometry(.085, .09, .075, 5, 5, 5), p = g.attributes.position, v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize().multiplyScalar(.052); v.lerp(n, .55); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; })();
  const poseHuman = (q, dt) => {
    const h = q.h; if (!h.human) return; for (const a of h.arms) a.rotation.z = 0; { /* אגרוף: אין עצמות לאצבעות, אז במכות מחליפים את כף היד באגרוף */const f = q.guard || q.mode === 'fight' || /punch|wind/.test(q.act || ''); if (f && !q.fi) q.fi = ['R', 'L'].map(k => { const m = new THREE.Mesh(FIST, std((CHARS[q.id] || CHARS.thug).skin, { roughness: .7 })), b = h.bn['hd' + k]; m.position.copy(b.position).multiplyScalar(1.16); m.castShadow = true; h.bn['fa' + k].add(m); return m; }); if (q.fi) ['hdR', 'hdL'].forEach((n, i) => { h.bn[n].scale.setScalar(f ? .3 : 1); q.fi[i].visible = f; }); } h.body.rotation.x = 0; q.at += dt; const t = q.at, k = q.act;
    if (q.guard || q.mode === 'fight') { const g = st.gd || [-.42, -2, .16]; arm(q, 0, g[0], g[1], g[2]); arm(q, 1, g[0] - .14, g[1] + .1, g[2]); }
    if (k === 'punch' || k === 'punch2') { const i = k === 'punch' ? 0 : 1, p = t < .1 ? t / .1 : Math.max(0, 1 - (t - .1) / .2); arm(q, i, -.7 - .85 * p, -2.1 + 2 * p, -.2 * (1 - p)); h.bn.chest.rotation.y = (i ? -1 : 1) * .55 * p; if (t > .3) q.act = null; }
    else if (k === 'kick') { const p = t < .16 ? t / .16 : Math.max(0, 1 - (t - .16) / .26), l = h.legs[0]; l.rotation.x = -1.45 * p; l.userData.knee.rotation.x = .9 * p * (1 - p) * 3; h.body.rotation.x = -.22 * p; if (t > .42) q.act = null; }
    else if (k === 'wind') { const p = Math.min(1, t / .4); arm(q, 0, -.4 + .5 * p, -2.1); h.bn.chest.rotation.y = -.6 * p; }
    else if (k === 'hit') { const p = Math.sin(Math.min(1, t / .35) * Math.PI); h.body.rotation.x = -.35 * p; h.bn.head.rotation.x = -.5 * p; if (t > .35) { q.act = null; h.bn.head.rotation.x = 0; } }
    else if (k === 'down') { const p = Math.min(1, t / .45); h.body.rotation.x = -1.5 * p * p; h.body.position.y = .12 * p; arm(q, 0, -.3, -.3, .9 * p); arm(q, 1, -.3, -.3, .9 * p); }
    else if (k === 'talk') { arm(q, 0, -.55 + Math.sin(t * 3.1) * .22, -1.05 + Math.sin(t * 4.3) * .3, .12); h.bn.head.rotation.x = Math.sin(t * 5) * .05; }
    if (q.block) { arm(q, 0, -1.25, -2.2, .38); arm(q, 1, -1.35, -2.15, .38); }
  };

  /* ---------- חפץ על הגב ---------- */
  const setCarry = k => { if (st.carry) { st.carry.parent && st.carry.parent.remove(st.carry); st.carry = null; } if (!k || !st.W) return; const g = new THREE.Group(); if (k === 'wheel') { const a = new THREE.Mesh(new THREE.TorusGeometry(.34, .03, 8, 30), std('#17181a')), b = new THREE.Mesh(new THREE.TorusGeometry(.3, .022, 8, 30), std('#c43d22', { roughness: .4 })); g.add(a, b); for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.003, .003, .6, 4), std('#9aa0a4')); s.rotation.z = i / 8 * Math.PI; g.add(s); } g.rotation.y = Math.PI / 2; } else if (k === 'sign') { const s = new THREE.Mesh(new THREE.BoxGeometry(.07, .34, 1.7), st.sign.material); g.add(s); } else if (k === 'pink') { const p = std('#e06a9c', { roughness: .5 }), d = std('#17181a'); for (const x of [-.3, .3]) { const w = new THREE.Mesh(new THREE.TorusGeometry(.19, .02, 8, 22), d); w.position.x = x; g.add(w); } const bar = (x0, y0, x1, y1) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, Math.hypot(x1 - x0, y1 - y0), 8), p); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); b.rotation.z = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2; g.add(b); }; bar(-.3, 0, 0, .3); bar(0, .3, .26, .28); bar(.3, 0, .24, .38); bar(-.02, -.02, .26, .28); bar(-.3, 0, -.02, -.02); bar(-.02, -.02, -.06, .36); g.rotation.y = Math.PI / 2; } g.traverse(o => { o.castShadow = true; }); g.position.set(-.5, .62, 0); st.carry = g; st.carryK = k; st.W.rig.add(g); };

  /* ---------- יעד בעולם: עמוד אור, ושרשרת חצים על הדרך ---------- */
  const mkMarks = () => {
    const sc = st.W.scene, g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#ffb03a', transparent: true, opacity: .34, side: THREE.DoubleSide, depthWrite: false, fog: false }); const c = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 32, 1, true), m), r = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffc65c', transparent: true, opacity: .9, depthWrite: false })); g.add(c, r); g.visible = false; sc.add(g); st.beam = { g, c, r };
    const S = new THREE.Shape([[0, .62], [.5, -.1], [.5, -.45], [0, .22], [-.5, -.45], [-.5, -.1]].map(p => new THREE.Vector2(...p))), ag = new THREE.ShapeGeometry(S).rotateX(-Math.PI / 2); st.arr = new THREE.InstancedMesh(ag, new THREE.MeshBasicMaterial({ color: '#ffb03a', transparent: true, opacity: .85, depthWrite: false, side: THREE.DoubleSide }), 12); st.arr.frustumCulled = false; st.arr.visible = false; sc.add(st.arr);
  };
  const setMark = (x, z, r, h, y) => { const B = st.beam; if (x === undefined) { B.g.visible = false; st.mk = null; return; } st.mk = { x, z, r }; B.g.visible = true; const Y = (y === undefined ? A.owH(x, z) : y) + .05; B.g.position.set(x, Y, z); B.c.scale.set(r, h || 26, r); B.c.position.y = (h || 26) / 2; B.r.scale.set(r, 1, r); B.r.position.y = .05; };
  const setRoute = T => { st.route = T ? { T, s: 0, t: 0 } : null; if (!T) st.arr.visible = false; };
  const routeTo = (x, z) => { const o = A.G; setRoute(mkPath([[o.x, o.z], [x, z]])); st.route.to = [x, z]; };
  const routeTick = dt => {
    const R = st.route, o = A.G; if (!R) return; const q = pathS(R.T, o.x, o.z, R.s, 160); R.s = q.s; R.t += dt; if (R.to && q.d > 32 && R.t > 2.5) { routeTo(...R.to); return; }
    if ((R.f = (R.f || 0) + 1) % 4 && st.arr.visible) return; const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(); let n = 0; const s0 = Math.ceil((q.s + 5) / 7) * 7; for (let s = s0; n < 12 && s < R.T.L; s += 7) { const p = pathAt(R.T, s), y = A.owH(p.x, p.z) + .07, y2 = A.owH(p.x + p.dx, p.z + p.dz) + .07; Q.setFromEuler(E.set(Math.atan2(y2 - y, 1), rotOf(psiTo(p.dx, p.dz)) + Math.PI, 0, 'YXZ')); M.compose(V(p.x, y, p.z), Q, V(1, 1, 1)); st.arr.setMatrixAt(n++, M); } st.arr.count = n; st.arr.visible = n > 0; st.arr.instanceMatrix.needsUpdate = true;
  };

  /* ---------- סצנות ---------- */
  /* מעברים רצים אחד אחרי השני: מעבר שמתבקש באמצע מעבר אחר מחכה לו */
  let fadeP = Promise.resolve(); const fade = (f, txt) => { const gen = st.gen; return fadeP = fadeP.then(() => gen === st.gen && st.on ? fade1(f, txt) : 0); };
  const fade1 = async (f, txt) => { st.fading = true; ui.fade.textContent = txt || ''; ui.fade.classList.add('on'); await new Promise(r => setTimeout(r, 260)); try { f && f(); } catch (e) { console.error(e); } await new Promise(r => setTimeout(r, txt ? 1300 : 140)); ui.fade.classList.remove('on'); st.fading = false; };
  const clearCast = () => { for (const c of st.cast) if (c.q) st.W.scene.remove(c.q.h.g); st.cast = []; for (const r of st.gang) r.hold = false; };
  /* מעמיד את כולם בחצי עיגול מול נועם */
  const stage = S => {
    const o = A.G, F = st.foot, psi = o.psi, f = fw(psi), ids = [...new Set([...S.say.map(l => l[0]), ...(S.girl ? ['girl'] : []), ...(S.vil ? [S.vil] : [])])].filter(i => i !== 'nar' && i !== 'noam'); const y = F ? o.y : A.owH(o.x, o.z), gang = F ? [] : GANG, all = [...ids, ...gang.filter(g => !ids.includes(g) && st.gang.length)]; const n = all.length;
    clearCast(); o.v = 0; o.vh = 0; o.steerV = 0; o.leanS = 0; all.forEach((id, i) => {
      const a = n === 1 ? 0 : (-.5 + i / (n - 1)) * Math.min(2.7, n * .62), shopY = !F && st.atYoel(); let p = null; for (const R of [2.9, 2.3, 3.6, 1.7]) { const A1 = psi + (i % 2 ? 1 : -1) * Math.ceil(i / 2) / Math.max(1, Math.ceil((n - 1) / 2)) * Math.min(1.45, n * .3), q = fw(A1), x = o.x + q.x * R, z = o.z + q.z * R; if (flat(x, z, A.owH(x, z)) && Math.abs(A.owH(x, z) - y) < (shopY ? 1.1 : .5)) { p = [x, z]; break; } } if (!p) p = [o.x + f.x * 2 + a * .5, o.z + f.z * 2];
      const r = st.gang.find(g => g.id === id), face2 = psiTo(o.x - p[0], o.z - p[1]);
      if (r && !F) { putRider(r, p[0], p[1], face2 + (i % 2 ? .75 : -.75)); r.hold = true; st.cast.push({ id, r }); } else { const q = mkHuman(id, i + 1); q.x = p[0]; q.z = p[1]; q.y = A.owH(p[0], p[1]); q.psi = face2; st.cast.push({ id, q }); }
    });
  };
  st.atYoel = () => { const [x, z] = loc2(YS, 0, 4); return Math.hypot(A.G.x - x, A.G.z - z) < 14; };
  const startScene = S => { fade(() => { if (S.day !== undefined) setNight(false); if (S.sign) { st.sign.visible = true; } if (S.fix) { A.S.bikes[A.S.cur] = A.newCond(); A.G.C = A.curCond(); A.sfxWrench(); } if (S.broke) { A.sfxWrench(); } stage(S); st.cut = { S, i: -1, L: null, shot: null, t: 0 }; document.body.classList.add('cine'); ui.bars.classList.add('on'); ui.skip.classList.add('on'); objective(); hint(); setMark(); setRoute(); ui.hp.classList.remove('on'); for (const k in ctrl) ctrl[k] = 0; for (const l of S.say.slice(0, 3)) if (VO.on) vGet(l); nextLine(); }); };
  const nextLine = () => { const c = st.cut; if (!c) return; if (c.L) c.L.off = true; c.i++; if (c.i >= c.S.say.length) { endScene(); return; } const l = c.S.say[c.i]; c.L = line(l); if (VO.on) for (const q of c.S.say.slice(c.i + 1, c.i + 3)) vGet(q); for (const k of st.cast) if (k.q) { k.q.act = k.id === l[0] ? 'talk' : null; k.q.at = 0; } c.shot = shotFor(l[0], c.i); };
  const skipScene = () => { if (st.cut && !st.fading) { if (st.cut.L) st.cut.L.off = true; endScene(); } };
  const endScene = () => { if (st.ending) return; st.ending = true; dlgOff(); fade(() => { st.cut = null; clearCast(); document.body.classList.remove('cine'); ui.bars.classList.remove('on'); ui.skip.classList.remove('on'); A.G.chase = 0; st.trail.length = 0; lineUp(); st.ending = false; advance(); }); };
  const headOf = id => { const o = A.G; if (id === 'noam' || id === 'nar') { if (st.foot) return { x: o.x, y: o.y + 1.62, z: o.z, psi: o.psi }; return { x: o.x, y: st.W.rig.position.y + .98, z: o.z, psi: o.psi }; } const c = st.cast.find(q => q.id === id); if (!c) return headOf('noam'); if (c.r) return { x: c.r.x, y: (c.r.y || A.owH(c.r.x, c.r.z)) + 1.5, z: c.r.z, psi: c.r.psi }; return { x: c.q.x, y: c.q.y + (id === 'girl' ? 1.15 : 1.62), z: c.q.z, psi: c.q.psi }; };
  const shotFor = (id, i) => {
    const h = headOf(id), wide = id === 'nar', t = []; const sides = i % 2 ? [.55, -.55, .9, -.9, .1] : [-.55, .55, -.9, .9, .1]; const D = wide ? [6.5, 5] : [2.5, 2, 1.5]; for (const d of D) for (const a of sides) { const f = fw(h.psi + a), x = h.x + f.x * d, z = h.z + f.z * d, y = h.y + (wide ? 1.1 : .12); if (A.owH(x, z) > y - .25 || A.MAP.blocked(x, z) !== null) continue; const near = [...st.cast.map(c => c.r || c.q), A.G].some(q => Math.hypot(q.x - x, q.z - z) < .62); if (near) { t.push([x, y, z]); continue; } return { p: V(x, y, z), l: V(h.x, h.y - (wide ? .35 : .14), h.z), d: (i % 2 ? 1 : -1) * .05, f: wide ? 52 : 38 }; } const p = t[0] || [h.x + 2, h.y + .6, h.z + 2]; return { p: V(...p), l: V(h.x, h.y - .1, h.z), d: 0, f: 46 };
  };

  /* ---------- הליכה ברגל ---------- */
  const fk = { w: 0, s: 0, a: 0, d: 0, r: 0, l: 0 };
  const rideShow = on => { A.G.rd.group.visible = on; };
  const dismount = () => { const o = A.G; if (st.foot || o.dead) return; const f = fw(o.psi); let x = o.x + f.z * .8, z = o.z - f.x * .8; if (Math.abs(A.owH(x, z) - o.y) > .5) { x = o.x - f.z * .8; z = o.z + f.x * .8; } if (!st.me) st.me = mkHuman('noam', 3); st.foot = { bx: o.x, bz: o.z, bpsi: o.psi, yaw: o.psi, hp: 100, vy: 0 }; o.v = 0; o.vh = 0; o.footK = 1; A.owRender(0); rideShow(false); o.x = x; o.z = z; o.y = A.owH(x, z); st.me.h.g.visible = true; st.me.mode = null; document.body.classList.add('walk'); ui.foot.classList.add('on'); ui.T.classList.add('on'); for (const k in fk) fk[k] = 0; for (const k in ctrl) ctrl[k] = 0; };
  const mount = () => { const F = st.foot, o = A.G; if (!F) return; st.foot = null; st.me.h.g.visible = false; rideShow(true); o.x = F.bx; o.z = F.bz; o.psi = F.bpsi; o.y = A.owH(o.x, o.z); o.v = 0; o.vh = 0; o.vy = 0; o.ground = true; o.wa = 0; o.dead = false; o.chase = 0; o.inv = 1; document.body.classList.remove('walk'); ui.foot.classList.remove('on'); ui.T.classList.remove('on'); ui.hp.classList.remove('on'); };
  const walkable = (x, z, y) => { const h = A.owH(x, z); if (h - y > .5) return false; for (const b of A.G.W._posts || []) if (Math.hypot(b.x - x, b.z - z) < .45) return false; return true; };
  const footStep = dt => {
    const o = A.G, F = st.foot, q = st.me, en = st.fight ? nearest(st.fight.E.filter(e => e.hp > 0), o, 9) : null; const iy = (fk.w || ctrl.gas || ctrl.fwd ? 1 : 0) - (fk.s || ctrl.brake || ctrl.back ? 1 : 0), ix = (fk.d || ctrl.right ? 1 : 0) - (fk.a || ctrl.left ? 1 : 0); const stun = q.act === 'hit' || q.act === 'down';
    if (en) F.yaw += wrap(psiTo(en.x - o.x, en.z - o.z) - F.yaw) * Math.min(1, dt * 4); else F.yaw += ix * (iy ? 1.5 : 1.1) * dt; const f = fw(F.yaw), run = fk.r || (iy > 0 && (ctrl.gas && matchMedia('(pointer:coarse)').matches)); let sp = stun || q.block ? 0 : (run ? 4.6 : 2.3) * (q.act === 'kick' ? .2 : q.act ? .5 : 1); let mx = f.x * iy - f.z * ix, mz = f.z * iy + f.x * ix; const ml = Math.hypot(mx, mz); if (ml) { mx /= ml; mz /= ml; }
    q.block = !!fk.l && !q.act; const s = ml ? sp : 0; q.sp += (s - q.sp) * Math.min(1, dt * 10); if (ml && s) { const X = o.x + mx * s * dt, Z = o.z + mz * s * dt, px = o.x + mx * .28, pz = o.z + mz * .28; if (walkable(px, pz, o.y)) { o.x = X; o.z = Z; } else if (walkable(o.x + mx * .28, o.z, o.y)) o.x = X; else if (walkable(o.x, o.z + mz * .28, o.y)) o.z = Z; }
    const h = A.owH(o.x, o.z); if (o.y - h > .55 || F.vy) { F.vy -= 12 * dt; o.y += F.vy * dt; if (o.y <= h) { o.y = h; F.vy = 0; } } else o.y += (h - o.y) * Math.min(1, dt * 14); const want = en ? F.yaw : ml ? psiTo(mx, mz) : q.psi; q.psi += wrap(want - q.psi) * Math.min(1, dt * 11); o.psi = q.psi; o.v = 0; o.dead = false; q.x = o.x; q.y = o.y; q.z = o.z; drawHuman(q, dt); if (!st.fight && F.hp < 100) F.hp = Math.min(100, F.hp + dt * 9);
  };
  const nearest = (L, o, r) => { let b = null, bd = r; for (const e of L) { const d = Math.hypot(e.x - o.x, e.z - o.z); if (d < bd) { bd = d; b = e; } } return b; };

  /* ---------- מכות ---------- */
  const thud = p => { try { A.sfxLand(p, false); } catch (e) { } };
  const hurt = (e, dmg, fx, fz, push) => { if (e.hp <= 0) return; e.hp -= dmg; e.kx = fx * push; e.kz = fz * push; thud(.25 + dmg / 60); if (e.hp <= 0) { e.act = 'down'; e.at = 0; e.t = 0; } else { e.act = 'hit'; e.at = 0; e.cd = Math.max(e.cd, .55); } };
  const attack = k => { const q = st.me, F = st.foot; if (!F || q.act || q.block || st.cut) return; const o = A.G; F.combo = (st.t - (F.ct || 0) < .9 ? (F.combo || 0) + 1 : 0); F.ct = st.t; q.act = k === 'kick' ? 'kick' : F.combo % 2 ? 'punch2' : 'punch'; q.at = 0; if (!st.fight) return; const E = st.fight.E, f = fw(o.psi), R = k === 'kick' ? 1.75 : 1.45; setTimeout(() => { if (!st.fight || !st.foot) return; for (const e of E) { if (e.hp <= 0) continue; const dx = e.x - o.x, dz = e.z - o.z, d = Math.hypot(dx, dz); if (d < R && (dx * f.x + dz * f.z) / (d || 1) > .45) { const third = k !== 'kick' && F.combo % 3 === 2; hurt(e, k === 'kick' ? 17 : third ? 16 : 10, f.x, f.z, k === 'kick' ? 5 : third ? 4 : 1.6); if (k === 'kick' || third) break; } } }, k === 'kick' ? 150 : 90); };
  const startFight = S => fade(() => {
    if (!st.foot) dismount(); const o = A.G, F = st.foot; F.hp = 100; const L = S.fight, f = fw(o.psi), E = []; for (let i = 0; i < L.n; i++) { const a = o.psi + (i - (L.n - 1) / 2) * .42, g = fw(a), [x, z] = spotNear(o.x + g.x * 6.5, o.z + g.z * 6.5, o.y), e = mkHuman('thug', i * 3 + 2); Object.assign(e, { x, z, y: A.owH(x, z), psi: psiTo(o.x - x, o.z - z), hp: L.hp, hp0: L.hp, cd: 1 + i * .8, mode: 'fight', kx: 0, kz: 0, t: 0 }); E.push(e); }
    const al = ['almog', 'amit'].map((id, i) => { const g = fw(o.psi + (i ? 1.9 : -1.9)), [x, z] = spotNear(o.x + g.x * 2, o.z + g.z * 2, o.y), q = mkHuman(id, i + 5); return Object.assign(q, { x, z, y: A.owH(x, z), psi: o.psi, mode: 'fight', cd: 1.5 + i }); }); for (const r of st.gang) if (r.id === 'almog' || r.id === 'amit') r.shown = false;
    st.me.mode = 'fight'; st.fight = { E, al, S, won: 0 }; F.yaw = o.psi; objective(S.text); ui.hp.classList.add('on');
  });
  const fightStep = dt => {
    const X = st.fight, o = A.G, F = st.foot; if (!X || !F) return; const live = X.E.filter(e => e.hp > 0), atk = live.filter(e => e.act === 'wind').length;
    const move = (q, dx, dz, sp) => { const d = Math.hypot(dx, dz) || 1, x = q.x + dx / d * sp * dt, z = q.z + dz / d * sp * dt; if (walkable(x + dx / d * .25, z + dz / d * .25, q.y)) { q.x = x; q.z = z; } q.sp += (sp - q.sp) * Math.min(1, dt * 8); };
    for (const e of X.E) {
      e.t += dt; e.cd -= dt; if (e.kx || e.kz) { const x = e.x + e.kx * dt, z = e.z + e.kz * dt; if (walkable(x, z, e.y)) { e.x = x; e.z = z; } const k = Math.max(0, 1 - dt * 7); e.kx *= k; e.kz *= k; if (Math.hypot(e.kx, e.kz) < .1) e.kx = e.kz = 0; }
      if (e.hp <= 0) { e.sp = 0; /* אחרי כמה שניות הוא קם ובורח */if (e.t > 3.2) { if (e.act) { e.act = null; e.mode = null; e.h.body.position.y = 0; } const dx = e.x - o.x, dz = e.z - o.z; move(e, dx, dz, 4.2); e.psi = psiTo(dx, dz); } } else {
        const al = X.al.find(a => a.tgt === e), tx = al && (X.E.indexOf(e) % 2) ? al : o, dx = tx.x - e.x, dz = tx.z - e.z, d = Math.hypot(dx, dz); e.psi += wrap(psiTo(dx, dz) - e.psi) * Math.min(1, dt * 8);
        if (e.act === 'wind') { e.sp = 0; if (e.at > .48) { e.act = 'punch'; e.at = .06; e.cd = 1.3 + Math.random() * 1.2; if (tx === o && d < 1.65) { if (st.me.block) { thud(.15); F.hp -= 1; e.act = 'hit'; e.at = 0; e.cd = 1.4; } else { F.hp -= 7; st.me.act = 'hit'; st.me.at = 0; A.flash(); thud(.5); } } else if (tx !== o && d < 1.65) { tx.act = 'hit'; tx.at = 0; } } }
        else if (e.act) e.sp *= .8; else if (d > 1.35) move(e, dx, dz, d > 4 ? 2.7 : e.cd > .4 && d < 2.6 ? .0 : 1.7); else if (e.cd <= 0 && atk < 2) { e.act = 'wind'; e.at = 0; } else { /* מקיף */const s = X.E.indexOf(e) % 2 ? 1 : -1; move(e, -dz * s, dx * s, .7); }
      } for (const q of X.E) if (q !== e && q.hp > 0 && e.hp > 0) { const dx = e.x - q.x, dz = e.z - q.z, d = Math.hypot(dx, dz) || .01; if (d < .75) { e.x += dx / d * (.75 - d) * .5; e.z += dz / d * (.75 - d) * .5; } } e.y += (A.owH(e.x, e.z) - e.y) * Math.min(1, dt * 12); drawHuman(e, dt);
    }
    X.al.forEach((a, i) => { a.cd -= dt; if (!a.tgt || a.tgt.hp <= 0) a.tgt = live[(i + 1) % Math.max(1, live.length)] || null; const t = a.tgt; if (t) { const dx = t.x - a.x, dz = t.z - a.z, d = Math.hypot(dx, dz); a.psi += wrap(psiTo(dx, dz) - a.psi) * Math.min(1, dt * 8); if (a.act) a.sp *= .8; else if (d > 1.25) move(a, dx, dz, 2.6); else if (a.cd <= 0) { a.act = i ? 'kick' : 'punch'; a.at = 0; a.cd = 1.7 + i * .4; const f = fw(a.psi); hurt(t, 5, f.x, f.z, 1.2); } else a.sp *= .8; } else a.sp *= .8; a.y = A.owH(a.x, a.z); drawHuman(a, dt); });
    ui.hp.querySelector('i').style.width = Math.max(0, F.hp) + '%'; objective(X.S.text, live.length ? `נשארו ${live.length}` : 'ניצחתם!'); if (F.hp <= 0) { failStep('הפילו אותך. קום ותנסה שוב!'); return; } if (!live.length) { X.won += dt; if (X.won > 2.6) endFight(true); }
  };
  const clearFight = () => { const X = st.fight; if (!X) return; for (const q of [...X.E, ...X.al]) st.W.scene.remove(q.h.g); st.fight = null; for (const r of st.gang) r.shown = true; if (st.me) st.me.mode = null; ui.hp.classList.remove('on'); };
  const endFight = () => { if (st.ending) return; st.ending = true; A.sfxChime(); fade(() => { clearFight(); mount(); st.ending = false; advance(); }); };

  /* ---------- ציור: סצנה או הליכה ---------- */
  const view = dt => {
    const o = A.G, W = st.W, cam = A.cam; if (W.cull && ((W._cf = (W._cf || 0) + 1) % 12 === 0)) for (const c of W.cull) { c.dv = Math.abs(c.x - o.x) + Math.abs(c.z - o.z) < c.r; c.g.visible = c.dv; }
    if (st.cut) { const c = st.cut, s = c.shot; if (!st.foot) { o.bm.update({ sF: 0, sR: 0, spin: o.spin, crank: o.crank, whip: 0, C: o.C, steer: 0, brake: 0, fingers: true }); const p = A.riderPose('', 0, o.crank, 0, 1, 0); o.bm.grip(p, 0); o.rd.set(p); o.rd.fp(false); o.footK = 1; o.rollV = 0; o.y = A.owH(o.x, o.z); A.g_rigPlace(o, 0, o.psi); } else { st.me.x = o.x; st.me.y = o.y; st.me.z = o.z; st.me.sp = 0; st.me.act = (c.S.say[Math.max(0, c.i)] || [])[0] === 'noam' ? 'talk' : null; st.me.psi = o.psi; drawHuman(st.me, dt); } if (s) { c.t += dt; const e = Math.sin(c.t * .35) * s.d; cam.position.copy(s.p); cam.position.x += e; cam.position.z += e * .6; cam.up.set(0, 1, 0); cam.lookAt(s.l); cam.fov = s.f; cam.updateProjectionMatrix(); } }
    else { const F = st.foot, f = fw(F.yaw); let d = st.fight ? 3.9 : 3.3, x, y, z; const ey = o.y + 1.55; for (; d > .7; d -= .35) { x = o.x - f.x * d - f.z * .45; z = o.z - f.z * d + f.x * .45; y = ey + .25 + d * .12; if (A.owH(x, z) < y - .2) break; } const t = V(x, y, z); if (!F.cam || cam.position.distanceTo(t) > 8) cam.position.copy(t); F.cam = 1; cam.position.lerp(t, Math.min(1, dt * 9)); cam.up.set(0, 1, 0); cam.lookAt(o.x + f.x * 2.2, ey - .1, o.z + f.z * 2.2); cam.fov = 60; cam.updateProjectionMatrix(); }
    W.sky.position.copy(cam.position); { const c = V(o.x, o.y, o.z), L = W.sunDir; W.sun.position.copy(c).addScaledVector(L, 130); W.sun.target.position.copy(c); } W.dust.update(dt); if (W.fcull) A.fcullRun(W, cam); A.ppRender(W.scene, cam);
  };

  /* ---------- צעדי משימה ---------- */
  const M = () => st.m; const here = () => ({ x: A.G.x, z: A.G.z, psi: st.foot ? st.foot.bpsi : A.G.psi, foot: !!st.foot });
  const goTo = p => { const o = A.G; if (st.foot) mount(); if (p === undefined) return; let s = { x: p.x, z: p.z, psi: p.psi }; if (s.psi === undefined) s = A.tpSpot(p.x, p.z) || { x: p.x, z: p.z, psi: 0 }; o.trail = []; A.owSpawn(s); o.inv = 2; st.trail.length = 0; lineUp(); o.chase = 0; };
  /* החבורה מאחורי נועם, כל אחד על קרקע פנויה */
  const lineUp = () => { const o = A.G, f = fw(o.psi); st.gang.forEach((r, i) => { const [x, z] = spotNear(o.x - f.x * (2.6 + (i >> 1) * 2.4) - f.z * (i % 2 ? 1 : -1), o.z - f.z * (2.6 + (i >> 1) * 2.4) + f.x * (i % 2 ? 1 : -1)); putRider(r, x, z, o.psi); }); };
  /* נפילה בלי נקודת חזרה טובה: חוזרים לדרך, לא לנקודת התחלה רחוקה בעיר */
  const back = () => { if (!st.m && !st.free) return null; const o = A.G, R = st.route; if (R) { const q = pathS(R.T, o.x, o.z); if (q.d < 60) { const p = pathAt(R.T, Math.max(0, q.s - 2)); return { x: p.x, z: p.z, psi: psiTo(p.dx, p.dz) }; } } return A.tpSpot(o.x, o.z, o.psi); };
  /* מסובב את נועם לכיוון הדרך, כדי לא להתחיל מול קיר */
  const faceRoute = () => { const R = st.route, o = A.G; if (!R || st.foot) return; const p = pathAt(R.T, Math.min(R.T.L, 9)), a = psiTo(p.x - o.x, p.z - o.z); if (Math.abs(wrap(a - o.psi)) < .7) return; o.psi = a; o.v = 0; o.vh = 0; o.y = A.owH(o.x, o.z); st.trail.length = 0; lineUp(); };
  const removeFoes = () => { for (const r of st.foes || []) st.W.scene.remove(r.g); st.foes = []; };
  const clearStep = () => { removeFoes(); clearFight(); setMark(); setRoute(); objective(); hint(); st.S = null; for (const r of st.gang) { r.hold = false; r.shown = true; } st.clues = null; if (st.clueM) { for (const q of st.clueM) st.W.scene.remove(q); st.clueM = null; } for (const r of st.W.riders) r.mute = false; st.pend = null; };
  const play = (id, from = 0) => {
    const m = MISSIONS.find(q => q.id === id); if (!m) return; st.gen = (st.gen || 0) + 1; st.ending = false; st.m = m; st.done = false; st.crash0 = 0; clearStep(); clearCast(); setCarry(); dlgOff(); st.talkQ = []; st.free = false; st.meet = null;
    fade(() => { setNight(!!m.night); st.sign.visible = !m.nosign; st.glass[0].visible = !m.smash; st.shards.visible = !!m.smash; goTo(resolve(m.at)); st.i = from - 1; st.S = null; A.S.bikes[A.S.cur] = Object.assign(A.curCond(), { flat: false, derail: false, bent: false }); }, `משימה ${m.id}: ${m.t}`).then(() => { if (st.m === m && st.i === from - 1) advance(); });
  };
  const advance = () => { if (!st.on || !st.m) return; const prev = st.S; clearStep(); st.i++; const S = st.m.s[st.i]; if (!S) { complete(); return; } st.cp = here(); st.S = S; st.t = 0; st.x = {}; begin(S, prev); };
  const say = L => { for (const l of L || []) st.talkQ.push(l); };
  const begin = S => {
    const o = A.G, x = st.x; st.crash0 = o.crashes; if (S.drop) setCarry(); if (S.take) setCarry(S.take); if (S.talk && !S.go && !S.tail) { say(S.talk); if (!S.say) { advance(); return; } } else if (S.talk) say(S.talk);
    if (S.say) { if (st.foot && !st.m.s[st.i].vil && !S.foot && !(st.m.s[st.i - 1] || {}).foot) mount(); startScene(S); return; }
    if (S.take) { advance(); return; }
    if (S.cut) { fade(() => { goTo(resolve(S.cut)); }, S.text).then(() => { if (st.S === S) advance(); }); return; }
    if (S.go) { const p = resolve(S.go); x.p = p; x.r = S.r || 5.5; setMark(p.x, p.z, x.r, S.foot ? 5 : 26, p.y); if (S.foot && p.y === undefined) x.r = 3; if (!S.foot || Math.hypot(p.x - o.x, p.z - o.z) > 70) { routeTo(p.x, p.z); if (Math.abs(o.v) < 1.5) faceRoute(); } if (S.time) { x.lim = Math.round(st.route.T.L / 5 * S.time + 25); } return; }
    if (S.clues) { const a = { x: o.x, z: o.z }; st.clues = S.clues.map(c => { let X, Z, y; if (c[0] === 'shop') { [X, Z] = YG.at(13.5 + c[1], 1.7); y = YG.H; } else { const f = fw(o.psi);[X, Z] = spotNear(a.x - f.z * c[0] + f.x * c[1], a.z + f.x * c[0] + f.z * c[1], o.y); y = A.owH(X, Z); } return { x: X, z: Z, y, t: c[2], ok: false }; }); st.clueM = st.clues.map(c => { const q = new THREE.Mesh(new THREE.OctahedronGeometry(.16), new THREE.MeshBasicMaterial({ color: '#ffc65c' })); q.position.set(c.x, c.y + .9, c.z); st.W.scene.add(q); return q; }); return; }
    if (S.fight) { startFight(S); return; }
    if (S.chase || S.tail) { const C = S.chase || S.tail, T = x.T = mkPath([[o.x, o.z], [resolve(C.to).x, resolve(C.to).z]]), r = mkRider(C.who, C.who === 'avigdor' ? CHARS.avigdor.col : '#24292e', C.nm || 'אביגדור'); r.s = Math.min(T.L * .3, S.tail ? 26 : 17); r.off = 1.2; const p = pathAt(T, r.s); putRider(r, p.x, p.z, psiTo(p.dx, p.dz)); st.foes = [r]; x.hit = 0; x.lost = 0; x.sus = 0; x.wait = S.tail ? 1.5 : .6; if (C.sign) { const s = new THREE.Mesh(new THREE.BoxGeometry(.07, .34, 1.7), st.sign.material); s.position.set(-.5, .62, 0); r.g.add(s); } setRoute(T); const t0 = pathAt(T, 3); o.psi = psiTo(t0.dx, t0.dz); return; }
    if (S.race) { const start = here(); const T = x.T = mkPath([[start.x, start.z], ...S.race.via.map(v => { const p = resolve(v); return [p.x, p.z]; })]); const p0 = pathAt(T, 2), psi = psiTo(p0.dx, p0.dz); o.x = p0.x; o.z = p0.z; o.psi = psi; o.y = A.owH(o.x, o.z); o.v = 0; st.trail.length = 0; st.foes = S.race.foes.map(([b, v, n], i) => { const r = mkRider(b, b === 'avigdor' ? CHARS.avigdor.col : ['#14b8a6', '#8f2f3a'][i], n); r.s = 3; r.off = i ? -1.7 : 1.7; r.v0 = v; const q = pathAt(T, 3); putRider(r, q.x - q.dz * r.off, q.z + q.dx * r.off, psi); return r; }); x.cp = []; for (let s = 90; s < T.L - 40; s += 90) x.cp.push(s); x.cp.push(T.L); x.k = 0; x.cd = 3.6; setRoute(T); return; }
    if (S.pump) { const p = resolve('pump'), T = A.MAP.tracks[0]; o.x = p.x; o.z = p.z; o.psi = p.psi; o.y = A.owH(o.x, o.z); o.v = 0; x.T = T; x.prog = 0; x.ls = T.q(o.x, o.z).s; x.cd = 3.6; const F = [...S.pump.foes]; if (S.pump.mate) F.push([S.pump.mate[0], S.pump.mate[1], CHARS[S.pump.mate[0]].n, 1]); st.foes = F.map(([b, v, n, mate], i) => { const r = mkRider(b, mate ? CHARS[b].col : ['#14b8a6', '#8f2f3a'][i], n); Object.assign(r, { mate, v0: v, p: -(i + 1) * 1.9, lat: (i % 2 ? .3 : -.3) }); return r; }); for (const r of st.gang) { r.hold = true; if (S.pump.mate && r.id === S.pump.mate[0]) r.shown = false; } st.gang.forEach((r, i) => { const [X, Z] = spotNear(p.x + 9 + i * 1.6, p.z - 7 - i, o.y); putRider(r, X, Z, psiTo(p.x - X, p.z - Z)); }); for (const r of st.W.riders) r.mute = true; return; }
    advance();
  };
  const count = (x, dt) => { if (x.cd === undefined) return false; const a = Math.ceil(x.cd - .6); x.cd -= dt; const b = Math.ceil(x.cd - .6); if (b !== a && b >= 0) { A.pop(b > 0 ? String(b) : 'צאו!', b > 0 ? '#fff' : '#5fd38a', true); A.beep(b > 0 ? 440 : 880, b > 0 ? .12 : .4, 'square', .05); } if (x.cd > .6) { A.G.v = 0; for (const k in ctrl) ctrl[k] = k === 'gas' ? ctrl[k] : 0; return true; } if (x.cd < -1) x.cd = undefined; return false; };
  const dist = p => Math.hypot(A.G.x - p.x, A.G.z - p.z), mt = d => d > 950 ? (d / 1000).toFixed(1) + ' ק"מ' : Math.round(d / 5) * 5 + ' מ׳', clock = t => { t = Math.max(0, Math.ceil(t)); return (t / 60 | 0) + ':' + String(t % 60).padStart(2, '0'); };
  const stepTick = dt => {
    const S = st.S, x = st.x, o = A.G; if (!S || st.cut || st.fading || st.ending) return; st.t += dt; let h = null;
    if (S.slow && !st.foot) o.v = Math.min(o.v, S.slow * 7.7);
    if (S.go) {
      const d = dist(x.p), need = S.foot && x.p.y !== undefined ? Math.abs(o.y - x.p.y) < .8 && st.foot : !st.foot || S.foot; let sub = x.p.y !== undefined && d < 14 ? 'המדרגות מחוץ לקניון' : mt(st.route ? Math.max(d, st.route.T.L - st.route.s) : d); if (x.lim) { const l = x.lim - st.t; sub = clock(l) + ' · ' + sub; if (l <= 0) return failStep('נגמר הזמן. הלקוח כבר יצא.'); } if (S.fragile) { const n = o.crashes - st.crash0; sub += ` · מצב החלק: ${'●'.repeat(Math.max(0, S.fragile - n))}${'○'.repeat(Math.min(S.fragile, n))}`; if (n >= S.fragile && !o.dead) return failStep('החלק נשבר בנפילה.'); } objective(S.text, sub);
      if (d < x.r && need && !o.dead && (st.foot || Math.abs(o.v) < 9)) { o.v = 0; A.sfxChime(); return advance(); }
    }
    else if (S.clues) { let n = 0, near = null; st.clues.forEach((c, i) => { const q = st.clueM[i]; q.visible = !c.ok; q.rotation.y = st.t * 2; q.position.y = c.y + .9 + Math.sin(st.t * 2.4 + i) * .08; if (c.ok) { n++; return; } if (Math.hypot(c.x - o.x, c.z - o.z) < 2.1 && Math.abs(c.y - o.y) < 1.2) near = c; }); x.near = near; if (near) h = ['E', 'לבדוק']; objective(S.text, `${n} מתוך ${st.clues.length}`); if (n === st.clues.length && !st.L && !st.talkQ.length) return advance(); }
    else if (S.chase) {
      const C = S.chase, r = st.foes[0], d = dist(r); if (x.wait > 0) x.wait -= dt; else { /* בהתחלה הוא מושך חזק; אחרי 200 מ' הוא מתעייף ואפשר לסגור עליו */const fresh = r.s < Math.min(220, x.T.L * .45), f = fresh && d < 22 ? 1.42 : d < 9 ? 1.1 : d > 55 ? .62 : d > 32 ? .84 : 1; ridePath(r, x.T, dt, C.v * f * (r.s >= x.T.L - 3 ? 0 : 1)); } x.hit = d < 3.1 ? x.hit + dt : Math.max(0, x.hit - dt * .4); x.lost = d > 170 ? x.lost + dt : 0; objective(S.text, x.hit > 0 ? 'עוד רגע! תישאר צמוד' : mt(d)); if (x.hit > .9 || (r.s >= x.T.L - 3 && d < 7)) { o.v *= .3; r.v = 0; A.sfxChime(); A.pop('תפסתם אותו!', '#5fd38a', true); o.psi = psiTo(r.x - o.x, r.z - o.z); return advance(); } if (x.lost > 5) return failStep('הוא ברח לך.');
    }
    else if (S.tail) { const r = st.foes[0], d = dist(r); if (x.wait > 0) x.wait -= dt; else ridePath(r, x.T, dt, S.tail.v * (r.s >= x.T.L - 2 ? 0 : 1) * (d > 60 ? .7 : 1)); x.sus = clamp(x.sus + (d < 9 && x.wait <= 0 ? dt * .5 : -dt * .2), 0, 1); x.lost = d > 95 ? x.lost + dt : 0; objective(S.text, `${mt(d)} · ${d < 9 ? 'קרוב מדי! תאט' : d > 60 ? 'הוא מתרחק' : 'מרחק טוב'}${x.sus > .05 ? ' · חשד ' + Math.round(x.sus * 100) + '%' : ''}`); if (x.sus >= 1) return failStep('אביגדור ראה אתכם.'); if (x.lost > 6) return failStep('איבדתם אותו.'); if (r.s >= x.T.L - 3 && d < 45) { A.sfxChime(); const p = pathAt(x.T, x.T.L - 12); o.v = 0; return advance(); } }
    else if (S.race) {
      const w = count(x, dt), T = x.T; if (x.ps === undefined) x.ps = 2; const q = pathS(T, o.x, o.z, x.ps, 60); if (q.d < 22) x.ps = Math.max(x.ps, q.s); for (const r of st.foes) { if (!w) { const g = r.s - x.ps; ridePath(r, T, dt, r.v0 * (g > 45 ? .72 : g > 20 ? .9 : g < -35 ? 1.16 : 1)); } if (r.s >= T.L - 1 && !r.fin) { r.fin = 1; } } const c = x.cp[x.k], p = pathAt(T, c); if (!st.mk || st.mk.s !== c) { setMark(p.x, p.z, 7, 9); st.mk.s = c; } if (Math.hypot(p.x - o.x, p.z - o.z) < 9 || (x.ps > c + 4 && q.d < 14)) { x.k++; if (x.k >= x.cp.length) { const pos = 1 + st.foes.filter(r => r.fin).length; if (pos > 1) return failStep(`הגעת במקום ${pos}. רק מקום ראשון מנצח.`); A.sfxChime(); A.pop('מקום ראשון!', '#f6c544', true); o.v *= .4; return advance(); } A.beep(700, .08, 'triangle', .04); } const pos = 1 + st.foes.filter(r => r.s > x.ps).length; objective(S.text, `מקום ${pos} מתוך ${st.foes.length + 1} · ${mt(T.L - x.ps)} לסיום`); if (st.foes.every(r => r.fin) || (st.foes.some(r => r.fin) && st.foes.find(r => r.fin) && T.L - x.ps > 60)) return failStep('הם הגיעו לפניך.');
    }
    else if (S.pump) {
      const w = count(x, dt), T = x.T, q = T.q(o.x, o.z), G = S.pump.laps * T.L; if (q && Math.abs(q.d) < 3) { let d = x.ls - q.s; if (d > T.L / 2) d -= T.L; if (d < -T.L / 2) d += T.L; if (Math.abs(d) < 12) x.prog += d; x.ls = q.s; } for (const r of st.foes) { if (!w) { const g = r.p - x.prog, f = r.mate ? 1 : g > 22 ? .72 : g > 8 ? .9 : g < -18 ? 1.12 : 1; r.v += clamp(r.v0 * f - r.v, -4 * dt, 2.5 * dt); r.p += r.v * dt; } const s = (((x.s0 === undefined ? (x.s0 = x.ls) : x.s0) - r.p) % T.L + T.L) % T.L, i = Math.floor(s / T.ds) % T.n; r.x = T.px[i] - T.tz[i] * r.lat; r.z = T.pz[i] + T.tx[i] * r.lat; turnTo(r, Math.atan2(-T.tx[i], T.tz[i]), dt, 10); if (r.p >= G) r.fin = 1; } const riv = st.foes.filter(r => !r.mate), pos = 1 + riv.filter(r => r.p > x.prog).length; objective(S.text, w ? 'היכונו' : `סיבוב ${clamp(Math.floor(x.prog / T.L) + 1, 1, S.pump.laps)} מתוך ${S.pump.laps} · ${pos === 1 ? 'אתה מוביל' : 'מקום ' + pos}`); if (x.prog >= G) { if (riv.some(r => r.fin)) return failStep('רוכב של יגאל הגיע לפניך.'); A.sfxChime(); A.pop('ניצחתם!', '#f6c544', true); return advance(); } if (riv.every(r => r.fin)) return failStep('שני הרוכבים הגיעו לפניך.');
    }
    st.h = h;
  };
  const failStep = why => { if (st.fail) return; st.fail = why; for (const k in ctrl) ctrl[k] = 0; A.playing = false; A.sndSet(0, false); dlgOff(); st.talkQ = []; st.L = null; card(`<h2>לא הפעם</h2><p>${esc(why)}</p><div class="btns"><button class="pri" data-a="retry">לנסות שוב</button><button data-a="menu">לתפריט הסיפור</button></div>`); };
  const retry = () => { st.fail = null; const i = st.i, c = st.cp; clearStep(); closeCard(); fade(() => { goTo(c); if (c.foot) dismount(); st.i = i - 1; st.S = null; }).then(advance); A.run(); };
  const complete = () => { const m = st.m, s = SV(), first = !s.done[m.id], pay = first ? m.pay : Math.round(m.pay / 3); s.done[m.id] = 1; s.next = Math.max(s.next, m.id + 1); A.S.money += pay; A.S.xp += pay; A.save(); st.m = null; st.done = true; st.lastM = m.id; setCarry(); objective(); hint(); A.playing = false; A.sndSet(0, false); A.sfxChime(); const n = MISSIONS.find(q => q.id === m.id + 1); card(`<img src="logo.webp" alt=""><h2>המשימה הושלמה</h2><div class="r"><span>${esc(m.t)}</span><b>${m.id} מתוך 50</b></div><div class="r"><span>תשלום מיואל</span><b style="color:var(--sun)">${pay} ₪</b></div>${n ? `<p style="margin:0"><b>הבאה: ${esc(n.t)}</b><br>${esc(n.d)}</p>` : '<p style="margin:0">סיימתם את מערכה 1. מערכה 2, "מלחמת החנויות", בדרך.</p>'}<div class="btns">${n ? '<button class="pri" data-a="next">למשימה הבאה</button>' : ''}<button data-a="free">להסתובב בעיר</button><button data-a="menu">לתפריט הסיפור</button></div>`); };
  const card = h => { const c = $('#endCard'); c.classList.add('stEnd'); c.innerHTML = h; $('#ovEnd').classList.add('on'); c.querySelectorAll('[data-a]').forEach(b => b.onclick = () => act(b.dataset.a)); const p = c.querySelector('.pri'); if (p) p.focus(); };
  const closeCard = () => { $('#ovEnd').classList.remove('on'); $('#endCard').classList.remove('stEnd'); };
  const act = a => { if (a === 'retry') return retry(); closeCard(); if (a === 'next') { A.run(); play(st.lastM + 1); } else if (a === 'free') { roam(); A.run(); } else toMenu(); };
  /* בין משימות: רוכבים חופשי, והמשימה הבאה מסומנת במפה */
  const roam = () => { st.m = null; st.free = true; setNight(false); st.sign.visible = true; st.glass[0].visible = true; st.shards.visible = false; const n = MISSIONS.find(q => q.id === SV().next); if (n) { const p = resolve(n.at); st.meet = { p, n }; setMark(p.x, p.z, 4, 26); routeTo(p.x, p.z); } };
  /* על הרחבה המקורה או בתוך החנות: E נכנס לחנות. מחוץ לה E מתחיל משימה */
  const atDoor = () => { const [sx, sz] = loc2(YS, 0, 1); return Math.hypot(A.G.x - sx, A.G.z - sz) < 4; };
  const roamTick = () => { const o = A.G; let h = null; const n = st.meet; if (n) { const d = dist(n.p); objective(`המשימה הבאה: ${n.n.t}`, mt(d)); if (d < 6) h = ['E', 'להתחיל את המשימה']; } if (atDoor()) h = ['E', 'להיכנס לחנות של יואל']; st.h = h; };

  /* ---------- מקשים ---------- */
  const press = c => {
    const o = A.G, F = st.foot; if (!A.playing || st.fading) return; if (st.cut) { if (c === 'KeyE' || c === 'Space' || c === 'Enter') nextLine(); return; }
    if (F && c === 'KeyJ') return attack('punch'); if (F && c === 'KeyK') return attack('kick');
    if (c === 'KeyE') { if (st.x && st.x.near) { const n = st.x.near; n.ok = true; st.x.near = null; A.sfxChime(); say([['noam', n.t]]); return; } if (st.free && st.meet && dist(st.meet.p) < 6 && !atDoor()) { const id = st.meet.n.id; return play(id); } if (st.free && st.h) { A.playing = false; A.openShop(); return; } if (F) { if (st.fight) return; if (Math.hypot(F.bx - o.x, F.bz - o.z) < 2.4) mount(); else A.pop('האופניים רחוקים ממך', '#ccc'); } else if (Math.abs(o.v) < 2.2 && o.ground && !o.dead && !(st.S && (st.S.race || st.S.pump || st.S.chase || st.S.tail))) dismount(); else A.pop('כדי לרדת צריך לעצור', '#ccc'); }
  };
  const FK = { KeyW: 'w', ArrowUp: 'w', KeyS: 's', ArrowDown: 's', KeyA: 'a', ArrowLeft: 'a', KeyD: 'd', ArrowRight: 'd', ShiftLeft: 'r', ShiftRight: 'r', KeyL: 'l' };
  const key = e => { const c = e.code; if ($('#ovEnd').classList.contains('on') || $('#ovPause').classList.contains('on')) return false; if (c === 'Escape' || c === 'KeyP') return false; if (c === 'KeyM') return true; /* בסטורי אין מפה גדולה ואין השתגרות */ if (st.cut) { if (!e.repeat) press(c); if (c === 'Space' || /^Arrow/.test(c) || c === 'Enter') e.preventDefault(); return true; } if (c === 'KeyE') { if (!e.repeat) press(c); return true; } if (c === 'KeyR' && st.m) { if (!e.repeat && !st.foot && !A.G.dead) { const o = A.G, p = A.tpSpot(o.x, o.z, o.psi); if (p) { o.trail = []; A.owSpawn(p); o.inv = 1.5; } } return true; } if (st.foot) { if (FK[c]) { fk[FK[c]] = 1; e.preventDefault(); } else if (!e.repeat) press(c); if (c === 'Space') e.preventDefault(); return true; } return false; };
  addEventListener('keyup', e => { if (FK[e.code]) fk[FK[e.code]] = 0; }); addEventListener('blur', () => { for (const k in fk) fk[k] = 0; });
  { const cv = $('#cv'); let m = null; cv.addEventListener('pointerdown', e => { if (st.foot) m = e.clientX; }); addEventListener('pointermove', e => { if (m !== null && st.foot) { st.foot.yaw += (e.clientX - m) * .006; m = e.clientX; } }); addEventListener('pointerup', () => { m = null; }); cv.addEventListener('click', () => { if (st.fight) press('KeyJ'); }); }

  /* ---------- פריים ---------- */
  const frame = dt => {
    const o = A.G, W = st.W; if (!W || o.W !== W) return; if (W.fcull && false) return; nightTick();
    if (dt) { if (st.cut || st.foot) { if (st.foot && !st.cut) footStep(dt); A.ambStep(o, dt); } else A.owStep(dt); stepTick(dt); if (st.fight) fightStep(dt); if (st.free && !st.fail) roamTick(); gangStep(dt); for (const r of st.foes || []) drawRider(r, dt); for (const r of W.riders) if (r.mute) r.g.visible = false; for (const c of st.cast) if (c.q) drawHuman(c.q, dt); routeTick(dt); talkTick(dt); if (st.beam.g.visible) st.beam.c.material.opacity = .26 + Math.sin(o.t * 3) * .08;
      if (st.cut && st.cut.L && !st.fading && lineTick(st.cut.L, dt)) nextLine();
      let h = st.cut || st.fading ? null : st.h; if (!h && st.foot && !st.cut && !st.fight && Math.hypot(st.foot.bx - o.x, st.foot.bz - o.z) < 2.4) h = ['E', 'לעלות על האופניים']; h ? hint(...h) : hint(); if (!st.S && !st.free) st.h = null; }
    if (!A.playing || (st.dry && !st.cut)) return; if (st.cut || st.foot) view(dt); else A.owRender(dt); A.owHud();
  };
  const talkTick = dt => { if (st.cut) { st.L = null; st.talkQ = []; return; } if (st.L) { if (lineTick(st.L, dt)) { st.L.off = true; st.L = null; if (!st.talkQ.length) dlgOff(); } return; } if (st.talkQ.length && st.t > 1) { st.L = line(st.talkQ.shift(), true); if (st.talkQ[0] && VO.on) vGet(st.talkQ[0]); } };

  /* ---------- מפות ---------- */
  const mini = (x, k) => { const o = A.G, P = (a, b) => [(a - o.x) * k, (b - o.z) * k]; if (st.route) { x.beginPath(); let f = 1; for (let i = 0; i < st.route.T.P.length; i += 3) { if (st.route.T.S[i] < st.route.s - 4) continue; const [a, b] = P(...st.route.T.P[i]); if (a * a + b * b > 14000) { if (!f) break; continue; } f ? x.moveTo(a, b) : x.lineTo(a, b); f = 0; } x.strokeStyle = '#ffb03a'; x.lineWidth = 3.5; x.stroke(); } const dot = (a, b, c, r) => { let [X, Z] = P(a, b); const d = Math.hypot(X, Z); if (d > 70) { X *= 70 / d; Z *= 70 / d; } x.fillStyle = c; x.beginPath(); x.arc(X, Z, r, 0, TAU); x.fill(); x.strokeStyle = '#000'; x.lineWidth = 1; x.stroke(); }; for (const r of st.gang) if (r.shown) { const [a, b] = P(r.x, r.z); if (a * a + b * b < 4900) dot(r.x, r.z, CHARS[r.id].col, 2.6); } for (const c of st.clues || []) if (!c.ok) dot(c.x, c.z, '#ffc65c', 4); for (const r of st.foes || []) dot(r.x, r.z, r.mate ? '#2f8de4' : '#ff4a3a', 4.5); if (st.mk) dot(st.mk.x, st.mk.z, '#ffb03a', 5.5); };

  /* ---------- כניסה ויציאה ---------- */
  const enter = () => { if (st.on) return; st.main = A.S; st.on = true; A.S = load(); document.body.classList.add('storyOn'); if (A.MP.room) try { A.MP.room.presence({ m: 'story' }); } catch (e) { } };
  const exit = () => { if (!st.on) return; st.gen++; if (st.foot && st.W) mount(); st.ending = false; st.fading = false; st.fail = null; A.playing = false; dlgOff(); closeCard(); A.save(); st.on = false; A.S = st.main; st.main = null; st.W = null; st.gang = []; st.foes = []; st.cast = []; for (const k of ['me', 'sign', 'glass', 'shards', 'lamp', 'pl', 'beam', 'arr', 'day0', 'carry', 'clueM', 'clues', 'route', 'mk']) st[k] = null; st.m = null; st.S = null; st.cut = null; st.foot = null; st.fight = null; st.free = false; rideShow(true); hud.classList.remove('on'); document.body.classList.remove('storyOn', 'cine', 'walk'); ui.bars.classList.remove('on'); ui.skip.classList.remove('on'); ui.fade.classList.remove('on'); for (const e of [ui.hp, ui.foot, ui.T]) e.classList.remove('on'); hint(); objective(); };
  const menuRender = () => {
    const s = SV(), nx = MISSIONS.find(q => q.id === s.next); menu.innerHTML = `<div class="wrap"><div class="stTop"><img src="logo.webp" alt="שבילי פשע ראש העין"><div><h2>סטורי מוד</h2><p>אתה נועם. יגאל גונב אופניים ומוכר חלקים פגומים, ורק החבורה שלך עומדת בדרכו. הכסף והאופניים כאן נפרדים לגמרי מהעולם הפתוח.</p><div class="cta">${nx ? `<button class="pri" data-m="${nx.id}">${s.next === 1 ? 'להתחיל את הסיפור' : `להמשיך: ${esc(nx.t)}`}</button>` : ''}<button data-r="1">להסתובב בעיר</button><button data-h="1">לתפריט הראשי</button></div></div><div class="stats" style="margin-inline-start:auto"><span class="chip">₪ <b>${A.S.money}</b></span><span class="chip">הושלמו <b>${Object.keys(s.done).length}</b> / 50</span></div></div>${ACTS.map(a => { const L = MISSIONS.filter(m => m.id >= a.from && m.id <= a.to); return `<h3 class="stAct">${a.n}: ${esc(a.t)} ${L.length ? '' : '<small>בקרוב</small>'}</h3>${L.length ? `<div class="stGrid">${L.map(m => { const op = m.id <= s.next; return `<div class="stM ${m.id === s.next ? 'next' : ''} ${op ? '' : 'lock'}"><b>${m.id}. ${esc(m.t)}</b><span>${op ? esc(m.d) : 'סיימו את המשימה הקודמת'}</span>${s.done[m.id] ? '<i>הושלמה</i>' : ''}${op ? `<button data-m="${m.id}" class="${m.id === s.next ? 'pri' : ''}">${s.done[m.id] ? 'לשחק שוב' : 'לשחק'}</button>` : ''}</div>`; }).join('')}</div>` : ''}`; }).join('')}<p style="margin-top:30px"><button data-z="1" style="background:transparent;border:0;color:var(--mute);font-size:14px">איפוס הסיפור</button></p></div>`;
  };
  const toMenu = () => { st.gen++; st.ending = false; A.playing = false; A.sndSet(0, false); dlgOff(); if (st.W) { clearStep(); clearCast(); if (st.foot) mount(); st.cut = null; st.m = null; document.body.classList.remove('cine'); ui.bars.classList.remove('on'); ui.skip.classList.remove('on'); } $('#ovPause').classList.remove('on'); st.fail = null; menuRender(); A.show('story'); };
  menu.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.h) A.goHub(); else if (b.dataset.z) { if (b.dataset.s) { A.S = Object.assign(A.fresh(), { money: 50, story: { next: 1, done: {} } }); A.save(); menuRender(); } else { b.dataset.s = 1; b.textContent = 'בטוח? לחץ שוב כדי למחוק את ההתקדמות בסיפור'; } } else if (b.dataset.m || b.dataset.r) launch(+b.dataset.m || 0); });
  const launch = id => { st.pendM = id; A.sndInit(); if (st.W && A.G && A.G.W === st.W) { A.swapBike(); A.show('play'); A.resize(); hud.classList.add('on'); A.run(); id ? play(id) : roam(); return; } const Y = MISSIONS.find(m => m.id === id), at = Y ? Y.at : 'yoel'; A.startOW('city', at === 'shafir' ? 0 : at === 'pump' || at === 'yoel' ? 2 : 3); };
  const ready = () => {
    const W = st.W = A.G.W; st.gang = []; st.cast = []; st.foes = []; st.lamp = null; st.day0 = null; st.night = false; st.me = null; st.foot = null; st.carry = null; st.fight = null; st.cut = null; st.clueM = null; st.trail = [];
    W._posts = A.OWB.filter(b => b.kind === 'pole').map(b => ({ x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 })).filter(p => Math.hypot(p.x, p.z) < 220 || Math.hypot(p.x - YS.x, p.z - YS.z) < 120); if (!st.rd) st.rd = A.makeRider(CHARS.noam.col); W.rig.remove(A.G.rd.group); A.G.rd = st.rd; A.bakeOwn(A.G.bm, st.rd); W.rig.add(st.rd.group); placeYoel(W); buildShops(); mkMarks(); for (const id of GANG) { const r = mkRider(id, CHARS[id].col, CHARS[id].n); r.id = id; st.gang.push(r); }
    $('#hudName').textContent = 'סטורי מוד'; hud.classList.add('on'); A.run(); st.pendM ? play(st.pendM) : (goTo(resolve('yoel')), roam());
  };
  const restart = () => { $('#ovPause').classList.remove('on'); st.fail = null; A.run(); if (st.m) play(st.m.id); else goTo(resolve('yoel')); };
  const fromShop = () => { A.show('play'); A.swapBike(); A.resize(); $('#hudMoney').textContent = A.S.money; A.run(); };
  const open = () => { enter(); menuRender(); A.show('story'); };
  $('#bStory').onclick = open;

  return Object.assign(st, { frame, key, mini, back, placeYoel, exit, ready, restart, fromShop, open, play, advance, skipScene, nextLine, press, fk, mkPath, resolve, nav, YS, YG, loc2, setNight, dismount, mount, goTo, pathS, pathAt, MISSIONS, attack, menuRender, launch, VO });
}
