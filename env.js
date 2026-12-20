/* עולם דינמי: מחזור יום/לילה ומזג אוויר (env.js)
   - הזמן ומזג האוויר הם פונקציה דטרמיניסטית של שעון השרת (EVH.now) + הגדרות שהשרת שולח פעם אחת בכניסה (הודעת 'env').
     כך כל השחקנים רואים אותו דבר בלי שום תעבורה רציפה. בלי שרת: אותו לוח זמנים לפי שעון המחשב.
   - רק בעולם הפתוח (לא בסטורי, לא בחנות). פיזיקה ושטח לא משתנים – רק אור, שמיים, ערפל, גשם וחומרים רטובים.
   - בלי אורות חדשים בזמן ריצה: הפנס והאורות הקרובים נוצרים ב-attach (בסוף buildOW) בעוצמה 0.
   - העדפות מקומיות: localStorage 'drop-env' = {t,w,fx,on}. כשמחוברים לשרת משותף t/w נעולים על 'auto'. */
export default (A, EVH, ENH, ENVU) => {
  const THREE = A.THREE, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
  const CFG = { seed: 20261220, day: 2880, nf: .3, wb: 720 }; /* day = שניות ליום שלם, nf = חלק הלילה במחזור, wb = אורך בלוק מזג אוויר */
  const WX = ['clear', 'cloudy', 'rain', 'fog'], WXH = { clear: 'בהיר', cloudy: 'מעונן', rain: 'גשם קל', fog: 'ערפל' };
  /* פרמטרים לכל מזג אוויר: כיסוי עננים, חושך עננים, גשם, ערפל, הנחתת שמש */
  const WP = { clear: [0, 0, 0, 0, 0], cloudy: [.3, .3, 0, 0, .62], rain: [.42, .65, 1, .3, .82], fog: [.15, .2, 0, 1, .62] };
  let P = { t: 'auto', w: 'auto', fx: 'auto', on: 1 }; try { Object.assign(P, JSON.parse(localStorage.getItem('drop-env') || '{}')) } catch (e) { }
  let OFF = false; try { OFF = localStorage.getItem('drop-envd') === '0' } catch (e) { }
  const save = () => { try { localStorage.setItem('drop-env', JSON.stringify(P)) } catch (e) { } };
  const st = { W: null, base: null, h: 12, hT: 12, wx: [0, 0, 0, 0, 0], wet: 0, rain: null, pools: null, spot: null, pts: [], lamps: [], room: null, active: false, cl: [0, 0], name: 'clear' };
  const now = () => (EVH && EVH.srv && EVH.srv() ? EVH.now() : Date.now()) / 1000;
  const locked = () => !!(EVH && EVH.srv && EVH.srv());
  const hsh = n => { let x = (n ^ CFG.seed) >>> 0; x = Math.imul(x ^ x >>> 16, 0x45d9f3b); x = Math.imul(x ^ x >>> 16, 0x45d9f3b); return ((x ^ x >>> 16) >>> 0) / 4294967296; };
  /* שעה לפי השעון המשותף: היום (5:30–19:30) תופס 1-nf מהמחזור */
  const hourAt = s => { const p = ((s / CFG.day) % 1 + 1) % 1, d = 1 - CFG.nf; return p < d ? 5.5 + 14 * p / d : 19.5 + 10 * (p - d) / CFG.nf; };
  const wxAt = b => { const r = hsh(b * 7919 + 13); return r < .5 ? 'clear' : r < .74 ? 'cloudy' : r < .87 ? 'rain' : 'fog'; };
  /* מזג אוויר משוקלל: מעבר הדרגתי של 120 שנ' בתחילת כל בלוק */
  const wxMix = s => { const b = Math.floor(s / CFG.wb), f = ss(0, 120, s - b * CFG.wb), a = WP[wxAt(b - 1)], c = WP[wxAt(b)]; return { v: a.map((x, i) => lerp(x, c[i], f)), name: f > .5 ? wxAt(b) : wxAt(b - 1) }; };
  const FIX = { dawn: 6.45, day: 12, sunset: 17.55, night: 23 };
  const C = (h) => new THREE.Color(h);
  const NC = { top: C('#050a18'), bot: C('#16213a'), gr: C('#0a0f1c'), moon: C('#9db7ee'), fog: C('#0c1322'), hemi: C('#8ea3cf') };
  const TW = { top: C('#2b3b6b'), bot: C('#e48a58'), sun: C('#ff7a3a'), fog: C('#a98778'), hemi: C('#c9a6a0'), low: C('#ffb27a') };
  const tmp = new THREE.Color(), tmp2 = new THREE.Color(), V = new THREE.Vector3();
  const fxLvl = () => P.fx !== 'auto' ? P.fx : ['high', 'high', 'mid', 'low'][clamp(A.QUAL.lvl | 0, 0, 3)];
  const RAINN = { high: 9000, mid: 5000, low: 2200 };

  /* ---------- גשם: קווים במשולב אחד, עטופים בקופסה סביב המצלמה בשיידר ---------- */
  const mkRain = () => {
    const N = RAINN.high, pos = new Float32Array(N * 6), sd = new Float32Array(N * 6), e = new Float32Array(N * 2); let s = 9;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < N; i++) { const a = r(), b = r(), c = r(); for (let k = 0; k < 2; k++) { sd.set([a, b, c], i * 6 + k * 3); e[i * 2 + k] = k; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sd, 3)); g.setAttribute('aE', new THREE.BufferAttribute(e, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { uT: { value: 0 }, uA: { value: 0 }, uL: { value: .45 }, uCol: { value: new THREE.Color(.55, .6, .66) } },
      vertexShader: `attribute vec3 aS;attribute float aE;uniform float uT,uL;varying float vA;
        void main(){vec3 B=vec3(34.,20.,34.);vec3 vel=vec3(1.1,-9.5,.6);vec3 p=aS*B+vel*uT;p=cameraPosition+mod(p-cameraPosition+B*.5,B)-B*.5;p-=normalize(vel)*uL*aE;
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float d=length(mv.xyz);vA=(1.-smoothstep(9.,17.,d))*smoothstep(.4,1.4,d)*(1.-aE*.6);}`,
      fragmentShader: `uniform float uA;uniform vec3 uCol;varying float vA;void main(){gl_FragColor=vec4(uCol,uA*vA);}` });
    const L = new THREE.LineSegments(g, m); L.frustumCulled = false; L.renderOrder = 5; L.visible = false; L.userData.dyn = 1; return L;
  };
  /* ---------- כתמי אור מתחת לפנסי הרחוב (instanced, מצטבר) ---------- */
  const mkPools = (W) => {
    const L = A.MAP && A.MAP.lampL; if (!L || !L.length) return null;
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(.45, 'rgba(255,200,130,.45)'); gr.addColorStop(1, 'rgba(255,190,120,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(0, 0, 0), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const geo = new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), I = new THREE.InstancedMesh(geo, m, L.length), M4 = new THREE.Matrix4(), P2 = [];
    L.forEach((l, i) => { const px = l.x + Math.cos(l.ry) * 1.55, pz = l.z - Math.sin(l.ry) * 1.55, y = A.MAP.base(px, pz) + (A.MAP.curb ? A.MAP.curb(px, pz) || 0 : 0) + .06; M4.makeTranslation(px, y, pz); I.setMatrixAt(i, M4); P2.push([px, l.y + 8.6, pz]); });
    I.visible = false; I.frustumCulled = false; I.userData.dyn = 1; I.renderOrder = 2; I.userData.P = P2; return I;
  };

  /* בסוף buildOW: מצב בסיס (לשחזור), אורות קבועים בעוצמה 0, גשם, כתמי אור, חומרי פנסים */
  ENH.attach = (W) => {
    if (OFF) return;
    try {
      const sc = W.scene, h = sc.children.find(o => o.isHemisphereLight), u = W.sky && W.sky.material.uniforms; if (!W.sun || !h || !u) return;
      st.W = W; st.active = false;
      st.base = { sunI: W.sun.intensity, sunC: W.sun.color.clone(), dir: W.sunDir.clone(), hemi: h, hi: h.intensity, hc: h.color.clone(), env: sc.environmentIntensity, fogC: sc.fog ? sc.fog.color.clone() : null, u, ph: u.uPh.value, top: u.top.value.clone(), bot: u.bot.value.clone(), gr: u.gr.value.clone(), sunCs: u.sunC.value.clone(), sunD: u.sunD.value.clone() };
      st.rain = mkRain(); sc.add(st.rain);
      st.pools = mkPools(W); if (st.pools) sc.add(st.pools);
      /* פנס קדמי – תמיד קיים (עוצמה 0 ביום), כדי שלא יהיה קימפול מחדש של כל החומרים */
      const sp = st.spot = new THREE.SpotLight('#fff3dc', 0, 55, .55, .6, 1.5); sp.position.set(.55, .6, 0); sp.target.position.set(12, -1.2, 0); if (W.rig) W.rig.add(sp, sp.target);
      st.pts = []; /* אורות נקודתיים לפנסים הוסרו: עלות קבועה בכל פיקסל; כתמי האור מספיקים */
      st.lamps = []; const seen = new Set();
      sc.traverse(o => { const M = o.material; if (!M) return; for (const m of Array.isArray(M) ? M : [M]) if (m && m.emissive && !m.map && !m.emissiveMap && m.emissiveIntensity > 0 && !seen.has(m)) { const e = m.emissive; if (e.r > .9 && e.g > .8 && e.b > .55 && e.b < e.r) { seen.add(m); st.lamps.push([m, m.emissiveIntensity]); } } });
    } catch (e) { console.error('env attach', e); }
  };
  const restore = () => {
    const W = st.W, B = st.base; if (!W || !B || !st.active) return; st.active = false; const sc = W.scene, u = B.u;
    W.sun.intensity = B.sunI; W.sun.color.copy(B.sunC); W.sunDir.copy(B.dir); B.hemi.intensity = B.hi; B.hemi.color.copy(B.hc); sc.environmentIntensity = B.env; if (B.fogC) sc.fog.color.copy(B.fogC);
    u.uPh.value = B.ph; u.top.value.copy(B.top); u.bot.value.copy(B.bot); u.gr.value.copy(B.gr); u.sunC.value.copy(B.sunCs); u.sunD.value.copy(B.sunD); if (u.uCl) { u.uCl.value = 0; u.uCd.value = 0; u.uSt.value = 0; }
    ENVU.uWet.value = 0; ENVU.uNight.value = 0; if (st.rain) st.rain.visible = false; if (st.pools) st.pools.visible = false; if (st.spot) st.spot.intensity = 0; for (const p of st.pts) p.intensity = 0; for (const [m, i] of st.lamps) m.emissiveIntensity = i;
    delete A.PP.hd; delete A.PP.ex; if (A.PP.fin) A.PP.fin.uniforms.uHz.value.setRGB(1, 1.09, 1.2);
  };

  /* ---------- כל פריים (נקרא מהלולאה של העולם הפתוח) ---------- */
  let uiT = 0;
  ENH.frame = (dt) => {
    const o = A.G, W = o && o.W; if (!W || W !== st.W || !st.base) return;
    if (A.inStory() || !o.ow) { restore(); return; }
    st.active = true;
    const s = now(), lk = locked(), pt = lk ? 'auto' : P.t, pw = lk ? 'auto' : P.w;
    /* שעה: מעקב רך אחרי היעד (מעבר חלק כשמחליפים העדפה) */
    st.hT = pt === 'auto' ? hourAt(s) : FIX[pt] || 12; let d = ((st.hT - st.h) % 24 + 36) % 24 - 12; st.h = Math.abs(d) < 1e-3 ? st.hT : (st.h + clamp(d, -dt * 3, dt * 3) + 24) % 24; if (!dt) st.h = st.hT;
    /* מזג אוויר */
    let tw; if (pw === 'auto') { const m = wxMix(s); tw = m.v; st.name = m.name; } else { tw = WP[pw] || WP.clear; st.name = pw; }
    const kx = dt ? 1 - Math.exp(-dt / 6) : 1; for (let i = 0; i < 5; i++) st.wx[i] += (tw[i] - st.wx[i]) * kx;
    const [cov, cdk, rain, fog, dim] = st.wx, fxOn = P.on !== 0;
    /* שמש וירח */
    const h = st.h, el = Math.sin(Math.PI * (h - 6) / 12) * 62, az = (90 + (h - 6) / 12 * 180) * Math.PI / 180;
    const day = ss(-5, 6, el), night = 1 - ss(-9, 2, el), twl = Math.max(0, 1 - Math.abs(el) / 13) * (1 - night * .6);
    const mh = (h + 12) % 24, mel = Math.max(0, Math.sin(Math.PI * (mh - 6) / 12)) * 48 + 10, maz = (90 + (mh - 6) / 12 * 180) * Math.PI / 180;
    const useSun = el > -2, E = (useSun ? Math.max(el, 4) : mel) * Math.PI / 180, Z = useSun ? az : maz;
    W.sunDir.set(Math.cos(E) * Math.sin(Z), Math.sin(E), -Math.cos(E) * Math.cos(Z)).normalize();
    const B = st.base, sc = W.scene, u = B.u, sunK = day * (1 - dim) * ss(-2, 10, el) + (useSun ? 0 : .085 * (1 - cdk * .7));
    W.sun.intensity = B.sunI * Math.max(sunK, .002);
    if (useSun) W.sun.color.copy(B.sunC).lerp(TW.low, 1 - ss(3, 28, el)); else W.sun.color.copy(NC.moon);
    B.hemi.intensity = B.hi * (lerp(.42, 1, day) + cov * .35 * day); B.hemi.color.copy(NC.hemi).lerp(TW.hemi, twl * .8).lerp(B.hc, day * (1 - twl * .5));
    sc.environmentIntensity = B.env * (lerp(.09, 1, day) * (1 + cov * .25) * (1 - .4 * cdk));
    /* שמיים */
    u.uPh.value = ss(2, 14, el); u.top.value.copy(NC.top).lerp(TW.top, twl); u.bot.value.copy(NC.bot).lerp(TW.bot, twl); u.gr.value.copy(NC.gr).lerp(B.gr, day);
    if (useSun) u.sunC.value.copy(TW.sun).lerp(B.sunCs, ss(4, 26, el)); else u.sunC.value.setRGB(.25, .29, .38);
    u.sunD.value.copy(W.sunDir);
    if (u.uCl) { u.uCl.value = cov; u.uCd.value = cdk * lerp(.35, 1, day); u.uSt.value = night * (1 - Math.min(1, cov * 2.5)); st.cl[0] += (dt || 0) * .0035; st.cl[1] += (dt || 0) * .0019; u.uCT.value.set(st.cl[0], st.cl[1]); u.uOv.value = Math.max(cov - .15, 0) * 2.2 + fog * .5; }
    /* ערפל ואובך */
    if (sc.fog) {
      const far = A.QUAL.far || 720; tmp.copy(NC.fog).lerp(TW.fog, twl).lerp(B.fogC || tmp, day * (1 - twl * .6)); tmp2.setRGB(.62, .64, .66).multiplyScalar(lerp(.12, 1, day)); tmp.lerp(tmp2, Math.min(1, fog + cov * .5));
      sc.fog.color.copy(tmp); const fk = fxOn ? fog : fog * .3; sc.fog.far = lerp(far * .93, 85, fk); sc.fog.near = lerp(far * .1, 0, fk);
      A.PP.hd = (.0028 + (fxOn ? fog * .045 + rain * .006 : 0)) * lerp(.55, 1, day); A.PP.ex = lerp(1.32, 1.22, day) * (1 - .1 * cdk);
      if (A.PP.fin) { const z = A.PP.fin.uniforms.uHz.value; z.setRGB(1, 1.09, 1.2).multiplyScalar(lerp(.1, 1, day)); z.lerp(tmp.clone().multiplyScalar(1.6), Math.min(1, fog + twl * .5 + night)); }
    }
    /* גשם ורטיבות */
    const fl = fxLvl(), rr = rain * (fxOn ? 1 : 0);
    if (st.rain) { st.rain.visible = rr > .02; if (st.rain.visible) { const m = st.rain.material.uniforms; m.uT.value = (m.uT.value + (dt || 0)) % 1000; m.uA.value = rr * lerp(.18, .5, day); st.rain.geometry.setDrawRange(0, Math.round(RAINN[fl] * Math.min(1, rr * 1.4)) * 2); } }
    const wt = rain > .3 ? 1 : 0; st.wet += (wt - st.wet) * (dt ? 1 - Math.exp(-dt / (wt ? 35 : 150)) : 1); ENVU.uWet.value = st.wet;
    /* לילה: חלונות, פנסים, פנס קדמי */
    ENVU.uNight.value = night;
    for (const [m, i] of st.lamps) m.emissiveIntensity = i * (1 + night * 14);
    if (st.pools) { st.pools.visible = night > .05 && fl !== 'low'; if (st.pools.visible) st.pools.material.color.setScalar(night * .55); }
    if (st.spot) st.spot.intensity = night * (camOn() ? 300 : 120);
    if (st.pts.length) { const pl = st.pools && st.pools.userData.P; if (pl && night > .05 && fl !== 'low') { nearLamps(o, pl); } else for (const p of st.pts) p.intensity = 0; }
    if ((uiT -= dt || .1) < 0) { uiT = 1; ui(); }
  };
  const camOn = () => A.camMode === 0;
  const near = [[-1, 1e9], [-1, 1e9]];
  const nearLamps = (o, pl) => {
    near[0][0] = near[1][0] = -1; near[0][1] = near[1][1] = 1e9;
    for (let i = 0; i < pl.length; i++) { const p = pl[i], d = Math.abs(p[0] - o.x) + Math.abs(p[2] - o.z); if (d > 80) continue; if (d < near[0][1]) { near[1][0] = near[0][0]; near[1][1] = near[0][1]; near[0][0] = i; near[0][1] = d; } else if (d < near[1][1]) { near[1][0] = i; near[1][1] = d; } }
    st.pts.forEach((p, k) => { const i = near[k][0]; if (i < 0) { p.intensity = 0; return; } const q = pl[i]; p.position.set(q[0], q[1] - 1, q[2]); p.intensity = ENVU.uNight.value * 90; });
  };

  /* ---------- הגדרות בתפריט ההשהיה ---------- */
  const hh = h => { const m = Math.floor((h % 1) * 60), H = Math.floor(h) % 24; return (H < 10 ? '0' : '') + H + ':' + (m < 10 ? '0' : '') + m; };
  let box = null;
  const mkUI = () => {
    const card = document.querySelector('#ovPause .card'); if (!card || box) return;
    box = document.createElement('div'); box.id = 'envP';
    box.innerHTML = `<div class="btns" id="envT"><span style="opacity:.75">שעה:</span><button data-et="auto">משותפת</button><button data-et="dawn">זריחה</button><button data-et="day">צהריים</button><button data-et="sunset">שקיעה</button><button data-et="night">לילה</button></div>
<div class="btns" id="envW"><span style="opacity:.75">מזג אוויר:</span><button data-ew="auto">משותף</button><button data-ew="clear">בהיר</button><button data-ew="cloudy">מעונן</button><button data-ew="rain">גשם</button><button data-ew="fog">ערפל</button></div>
<div class="btns" id="envF"><span style="opacity:.75">אפקטים:</span><button data-ef="auto">אוטומטי</button><button data-ef="high">גבוה</button><button data-ef="mid">בינוני</button><button data-ef="low">נמוך</button><button id="envOn" role="switch"></button></div>
<p id="envN" style="margin:.2em 0 0;opacity:.8;font-size:.9em"></p>`;
    const ref = card.querySelector('#catQ'); if (ref) ref.after(box); else card.appendChild(box);
    box.querySelectorAll('[data-et]').forEach(b => b.onclick = () => { if (locked()) return; P.t = b.dataset.et; save(); ui(); });
    box.querySelectorAll('[data-ew]').forEach(b => b.onclick = () => { if (locked()) return; P.w = b.dataset.ew; save(); ui(); });
    box.querySelectorAll('[data-ef]').forEach(b => b.onclick = () => { P.fx = b.dataset.ef; save(); ui(); });
    box.querySelector('#envOn').onclick = () => { P.on = P.on === 0 ? 1 : 0; save(); ui(); };
  };
  const ui = () => {
    mkUI(); if (!box) return; const lk = locked(), show = !!(st.W && A.G && A.G.W === st.W && !A.inStory());
    box.style.display = show ? '' : 'none'; if (!show) return;
    box.querySelectorAll('[data-et]').forEach(b => { b.classList.toggle('pri', (lk ? 'auto' : P.t) === b.dataset.et); b.disabled = lk && b.dataset.et !== 'auto'; });
    box.querySelectorAll('[data-ew]').forEach(b => { b.classList.toggle('pri', (lk ? 'auto' : P.w) === b.dataset.ew); b.disabled = lk && b.dataset.ew !== 'auto'; });
    box.querySelectorAll('[data-ef]').forEach(b => b.classList.toggle('pri', P.fx === b.dataset.ef));
    const on = box.querySelector('#envOn'); on.textContent = P.on === 0 ? 'גשם וערפל: כבוי' : 'גשם וערפל: פועל'; on.setAttribute('aria-checked', P.on === 0 ? 'false' : 'true');
    box.querySelector('#envN').textContent = `עכשיו ${hh(st.h)} · ${WXH[st.name] || ''}` + (lk ? ' · בשרת המשותף השעה ומזג האוויר זהים לכולם' : '');
  };
  /* הגדרות מהשרת (פעם אחת בכניסה). רק מספרים סבירים */
  ENH.wire = (room) => { st.room = room; try { room.onMessage('env', d => { if (!d || typeof d !== 'object') return; for (const k of ['seed', 'day', 'nf', 'wb']) { const v = Number(d[k]); if (Number.isFinite(v)) CFG[k] = v; } CFG.day = clamp(CFG.day, 120, 86400); CFG.nf = clamp(CFG.nf, .05, .6); CFG.wb = clamp(CFG.wb, 60, 7200); CFG.seed = CFG.seed | 0; }); } catch (e) { } };
  ENH.dbg = { st, CFG, P, hourAt, wxAt, wxMix, set: (t, w) => { if (t !== undefined) P.t = t; if (w !== undefined) P.w = w; }, now, locked };
  ENH.state = () => ({ h: st.h, wx: st.name, night: ENVU.uNight.value, wet: ENVU.uWet.value, locked: locked() });
};
