/* הודעת "יש עדכון חדש": כל פריסה (.claude/deploy.sh) חותמת מספר גרסה גם ב-<meta name="drop-ver"> של index.html וגם ב-version.json.
   הדף שנטען זוכר את הגרסה שלו, בודק את version.json פעם בדקה, ורק אם היא שונה – ואחרי שווידאנו שהאתר באמת כבר מגיש את הדף החדש –
   מוצגת הודעה אחת ל-5 שנ' למעלה. מי שבגרסה האחרונה לא רואה כלום. */
const el = document.querySelector('meta[name="drop-ver"]'), MINE = el ? el.content : '';
const EVERY = 60000, SHOW = 5000, seen = new Set();
let busy = false, box = null, tm = 0;

const get = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw new Error(r.status); return r; };
const pageUrl = () => location.href.split('#')[0];

/* הגרסה שבאתר, או null אם אין עדכון (או אין רשת) */
async function newer() {
  const j = await (await get('./version.json?t=' + Date.now(), { cache: 'no-store' })).json(), v = String(j && j.v || '');
  if (!/^[\w-]{1,40}$/.test(v) || v === MINE || seen.has(v)) return null;
  /* הדף עצמו כבר התעדכן? (גם מרענן את המטמון, כדי שרענון רגיל יביא את החדש) */
  const h = await (await get(pageUrl(), { cache: 'reload' })).text();
  return h.includes(`name="drop-ver" content="${v}"`) ? v : null;
}
/* מאמת מול השרת את קבצי המשחק שבמטמון, כדי שאחרי הרענון לא יישאר ערבוב של ישן וחדש */
const prime = () => Promise.allSettled([...new Set(performance.getEntriesByType('resource').map(e => e.name.split('?')[0]))]
  .filter(u => u.startsWith(location.origin) && /\.(js|json|css|webp|jpg)$/.test(u) && !u.endsWith('version.json')).map(u => fetch(u, { cache: 'no-cache' })));

function css() {
  const s = document.createElement('style');
  s.textContent = `#upd{position:fixed;top:max(12px,env(safe-area-inset-top));left:50%;z-index:90;display:flex;align-items:center;gap:12px;max-width:calc(100vw - 24px);padding:9px 10px 11px 14px;padding-inline:14px 10px;border-radius:16px;overflow:hidden;pointer-events:none;
color:var(--ink,#f4efe4);background:linear-gradient(135deg,rgba(20,44,33,.94),rgba(10,24,18,.94));border:1px solid rgba(246,197,68,.38);box-shadow:0 14px 34px -12px rgba(0,0,0,.75),0 0 26px -10px rgba(246,197,68,.5);transform:translate(-50%,-150%);opacity:0;transition:transform .42s cubic-bezier(.2,1.2,.35,1),opacity .3s}
#upd.on{transform:translate(-50%,0);opacity:1}
#upd .ic{flex:none;width:34px;height:34px;border-radius:11px;display:grid;place-items:center;color:#fff;background:linear-gradient(180deg,var(--dirt2,#ff9d4d),var(--dirt,#e2732a));box-shadow:inset 0 1px 0 rgba(255,255,255,.4)}
#upd .ic svg{width:19px;height:19px}#upd.on .ic svg{animation:updS 1.1s .25s cubic-bezier(.3,0,.2,1) both}
#upd b{display:block;font:800 15px/1.25 Rubik,Heebo,sans-serif;color:var(--sun,#f6c544)}#upd span{display:block;font:500 13px/1.3 Heebo,sans-serif}
#upd button{pointer-events:none;flex:none;min-height:36px;padding:6px 14px;font-size:14px;border-radius:11px}#upd.on button{pointer-events:auto}
#upd i{position:absolute;bottom:0;left:0;right:0;height:3px;background:linear-gradient(90deg,var(--sun,#f6c544),var(--dirt2,#ff9d4d));transform-origin:right;transform:scaleX(1)}#upd.on i{transform:scaleX(0);transition:transform ${SHOW}ms linear}
@keyframes updS{from{transform:rotate(0)}to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){#upd{transition:opacity .2s;transform:translate(-50%,0)}#upd.on .ic svg{animation:none}}`;
  document.head.appendChild(s);
}
function show() {
  if (!box) {
    css(); box = document.createElement('div'); box.id = 'upd'; box.setAttribute('role', 'status'); box.inert = true;
    box.innerHTML = `<div class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4.5V11h-6.5"/></svg></div><div><b>יש עדכון חדש למשחק!</b><span>עשו רענון לאתר כדי לקבל אותו</span></div><button class="pri" type="button">רענון</button><i></i>`;
    document.body.appendChild(box);
    box.querySelector('button').onclick = async e => { e.currentTarget.disabled = true; await Promise.race([prime(), new Promise(r => setTimeout(r, 2500))]); location.reload(); };
    box.getBoundingClientRect();
  }
  clearTimeout(tm); box.inert = false; box.classList.add('on'); tm = setTimeout(() => { box.classList.remove('on'); box.inert = true; }, SHOW);
}
async function check() {
  if (busy || !MINE || document.hidden) return; busy = true;
  try { const v = await newer(); if (v && !document.hidden) { seen.add(v); prime(); show(); } } catch (e) { /* אין רשת – ננסה שוב בפעם הבאה */ } finally { busy = false; }
}
if (MINE) { setTimeout(check, 15000); setInterval(check, EVERY); document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); }); }
window.__upd = { MINE, check, show };
