/* עולם דינמי: מחזור יום/לילה ומזג אוויר (env.js)
   - הזמן ומזג האוויר הם פונקציה דטרמיניסטית של שעון השרת (EVH.now) + הגדרות שהשרת שולח פעם אחת בכניסה (הודעת 'env').
     כך כל השחקנים רואים אותו דבר בלי שום תעבורה רציפה. בלי שרת: אותו לוח זמנים לפי שעון המחשב.
   - רק בעולם הפתוח (לא בסטורי, לא בחנות). פיזיקה ושטח לא משתנים – רק אור, שמיים, ערפל, גשם וחומרים רטובים.
   - בלי אורות חדשים בזמן ריצה: הפנס והאורות הקרובים נוצרים ב-attach (בסוף buildOW) בעוצמה 0.
   - בתפריט ההשהיה יש רק שורת מצב (שעה ומזג אוויר), שמחושבת מהשעון גם כשהמשחק עצור. איכות האפקטים לפי הגדרת הגרפיקה. */
export default (A, EVH, ENH, ENVU) => {
  const THREE = A.THREE, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
  /* ---------- הגדרות (השרת יכול לשנות הכול בהודעת env) ----------
     day = שניות ליום שלם, nf = חלק הלילה, wb = אורך בלוק מזג אוויר בשניות.
     w = סיכויים יחסיים [בהיר, מעונן חלקית, מעונן, גשם קל, גשם חזק]; fog/gale = סיכוי לבלוק ערפילי/סוער; mist = סיכוי ליום עם ערפילי בוקר;
     season = 1: הסיכוי לגשם תלוי בחודש האמיתי, כמו בארץ (בקיץ כמעט אין גשם) */
  const CFG = { seed: 20261220, day: 2880, nf: .3, wb: 720, w: [34, 25, 15, 14, 8], fog: .1, gale: .16, mist: .45, season: 1 };
  const WXH = { clear: 'בהיר', partly: 'מעונן חלקית', overcast: 'מעונן', light: 'גשם קל', heavy: 'גשם חזק', fog: 'ערפל', mist: 'ערפילי בוקר', wind: 'רוח חזקה', wrain: 'סופת גשם' };
  /* מצבים קבועים לבדיקות (dbg.set). L = רמת עננות/גשם: 0 בהיר, 1 חלקית, 2 מעונן, 3 גשם קל, 4 גשם חזק */
  const FIXW = { clear: [0, 0, 0, .15], partly: [1, 0, 0, .3], cloudy: [2, 0, 0, .3], overcast: [2, 0, 0, .3], light: [3, 0, 0, .3], rain: [3.5, 0, 0, .4], heavy: [4, 0, 0, .55], fog: [.6, 1, 0, .06], mist: [.2, 0, 1, .06], wind: [.8, 0, 0, .95], storm: [4, 0, 0, 1] };
  const P = { t: 'auto', w: 'auto', fx: 'auto', on: 1 }; /* תמיד לפי השעון המשותף (הבחירה הידנית הוסרה מהתפריט); משתנה רק דרך dbg.set לבדיקות */ try { localStorage.removeItem('drop-env') } catch (e) { }
  let OFF = false; try { OFF = localStorage.getItem('drop-envd') === '0' } catch (e) { }
  const st = { W: null, base: null, h: 12, hT: 12, wx: [0, 0, 0, 0, 0], wet: 0, soil: 0, pud: 0, mist: 0, wind: .3, gust: 0, dir: .6, L: 0, rain: null, spl: null, pools: null, spot: null, pts: [], lamps: [], room: null, active: false, cl: [0, 0], name: 'clear', fl: 0, flN: 0 };
  const now = () => (EVH && EVH.srv && EVH.srv() ? EVH.now() : Date.now()) / 1000;
  const locked = () => !!(EVH && EVH.srv && EVH.srv());
  const hsh = n => { let x = (n ^ CFG.seed) >>> 0; x = Math.imul(x ^ x >>> 16, 0x45d9f3b); x = Math.imul(x ^ x >>> 16, 0x45d9f3b); return ((x ^ x >>> 16) >>> 0) / 4294967296; };
  /* שעה לפי השעון המשותף: היום (5:30–19:30) תופס 1-nf מהמחזור */
  const hourAt = s => { const p = ((s / CFG.day) % 1 + 1) % 1, d = 1 - CFG.nf; return p < d ? 5.5 + 14 * p / d : 19.5 + 10 * (p - d) / CFG.nf; };
  /* רעש חלק בזמן (0–1), זהה אצל כולם */
  const nz = (s, k) => { const i = Math.floor(s), f = s - i, u = f * f * (3 - 2 * f); return lerp(hsh(i * 131 + k * 9973), hsh((i + 1) * 131 + k * 9973), u); };
  const rainy = s => { if (!CFG.season) return 1; const m = new Date(s * 1000).getMonth(); return [1.3, 1.25, 1, .6, .3, .12, .1, .1, .25, .7, 1.05, 1.3][m] || 1; };
  /* רמת העננות של בלוק, לפי הסיכויים */
  const lvAt = b => { const r = hsh(b * 7919 + 13), k = rainy(b * CFG.wb), w = CFG.w.map((v, i) => i > 2 ? v * k : v), t = w.reduce((x, y) => x + y, 0) || 1; let c = 0; for (let i = 0; i < 5; i++) { c += w[i] / t; if (r < c) return i; } return 0; };
  /* מצב האוויר בכל רגע. מעבר בין בלוקים עובר דרך כל מה שביניהם (בהיר ← עננים ← גשם), ולכן אף פעם לא קופץ */
  const wxv = (s, h = hourAt(s)) => {
    const b = Math.floor(s / CFG.wb), t = s - b * CFG.wb, a = lvAt(b - 1), c = lvAt(b), T = Math.min(CFG.wb * .8, 70 + 55 * Math.abs(c - a)), f = ss(0, T, t);
    let L = lerp(a, c, f); if (L > .4) L += (nz(s / 70, 3) - .5) * .7 * Math.min(1, L) * (L > 2.6 ? 1 : .6); L = clamp(L, 0, 4);
    const g = x => hsh(x * 53 + 3) < CFG.gale ? .42 + .25 * hsh(x * 59) : 0, br = ss(10, 14, h) * (1 - ss(18, 21, h)) * .14;
    const wind = clamp(.1 + .34 * nz(s / 260, 5) ** 1.5 + lerp(g(b - 1), g(b), ss(0, 90, t)) + br + .1 * ss(2.6, 3.8, L), .04, 1), dir = .35 + (nz(s / 900, 7) - .5) * 1.7; /* ים תיכון: הרוח בדרך כלל מהמערב */
    const q = x => hsh(x * 97 + 5) < CFG.fog ? .55 + .45 * hsh(x * 101) : 0, calm = 1 - ss(.3, .55, wind);
    const fog = lerp(q(b - 1), q(b), ss(0, 150, t)) * (1 - ss(2.3, 2.8, L)) * calm * (.75 + .25 * nz(s / 45, 9));
    const D = Math.floor(s / CFG.day), am = hsh(D * 11 + 1) < CFG.mist ? .5 + .5 * hsh(D * 17 + 2) : .1, mh = (h + 24) % 24, mist = am * ss(3, 5.6, mh) * (1 - ss(7.2, 9.6, mh)) * calm * (1 - ss(2.4, 3, L));
    return { L, wind, dir, fog, mist };
  };
  /* מהמצב לפרמטרים של השמיים: [כיסוי עננים, חושך עננים, גשם, ערפל, הנחתת שמש] */
  const pw5 = (L, A5) => { const i = Math.min(3, Math.floor(L)); return lerp(A5[i], A5[i + 1], L - i); };
  const sky5 = (v, s) => { const cl = v.L > .5 && v.L < 2 ? ss(.42, .66, nz(s / 22, 21)) * (1 - Math.abs(v.L - 1.2) / .9) : 0; /* ענן שעובר מול השמש */ return [pw5(v.L, [0, .15, .4, .42, .47]), pw5(v.L, [0, .06, .32, .58, .95]), .34 * ss(2.5, 3, v.L) + .66 * ss(3, 4, v.L), v.fog, Math.max(pw5(v.L, [0, .1, .62, .8, .92]), clamp(cl, 0, 1) * .62, v.fog * .88, v.mist * .25)]; };
  const nameOf = v => { const r = v.L > 2.72; return r ? v.wind > .62 ? 'wrain' : v.L > 3.45 ? 'heavy' : 'light' : v.fog > .4 ? 'fog' : v.mist > .3 ? 'mist' : v.wind > .62 ? 'wind' : v.L > 1.55 ? 'overcast' : v.L > .55 ? 'partly' : 'clear'; };
  const wxAt = b => ['clear', 'partly', 'overcast', 'light', 'heavy'][lvAt(b)];
  const wxMix = s => { const v = wxv(s); return { v: sky5(v, s), name: nameOf(v), x: v }; };
  /* ---------- רטיבות: שלושה מאגרים שמתמלאים ומתייבשים בקצב משלהם ----------
     wet = קרום מים על אספלט, אבן ועלים (מתייבש ראשון); pud = שלוליות; soil = לחות באדמה (מתייבשת אחרונה). שמש ורוח מייבשות מהר יותר */
  const wetStep = (q, rain, sun, wind, dt) => {
    const dr = .25 + .85 * sun + .6 * wind, ex = (a, b, t) => b + (a - b) * Math.exp(-dt / t);
    if (rain > .02) { q.wet = ex(q.wet, Math.min(1, .5 + rain), 55 - 35 * rain); q.soil = ex(q.soil, Math.min(1, .45 + rain), 170 - 110 * rain); q.pud = Math.min(1, q.pud + dt * rain ** 1.25 / 130); }
    else { q.wet = Math.max(0, ex(q.wet, -.06, 260 / dr)); q.pud = Math.max(0, q.pud - dt * dr / 620); q.soil = Math.max(0, ex(q.soil, -.05, 900 / dr)); }
  };
  /* מי שנכנס אחרי הגשם מקבל אותה רטיבות כמו מי שהיה בו: מחשבים את 45 הדקות האחרונות */
  const wetInit = s => { const q = { wet: 0, soil: 0, pud: 0 }; for (let t = s - 2700; t < s; t += 6) { const h = hourAt(t), v = wxv(t, h), k = sky5(v, t); wetStep(q, k[2], ss(4, 40, Math.sin(Math.PI * (h - 6) / 12) * 62) * (1 - k[4]), v.wind, 6); } st.wet = q.wet; st.soil = q.soil; st.pud = q.pud; };
  const FIX = { dawn: 6.35, sunrise: 6.35, morning: 8, day: 12, noon: 12, sunset: 17.6, dusk: 18.5, night: 23 };
  const C = (h) => new THREE.Color(h);
  const NC = { top: C('#070b16'), bot: C('#172033'), gr: C('#0a0f1c'), moon: C('#9db7ee'), fog: C('#0c1322'), hemi: C('#8ea3cf') };
  const TW = { top: C('#2b3b6b'), bot: C('#e48a58'), sun: C('#ff7a3a'), fog: C('#a98778'), hemi: C('#c9a6a0'), low: C('#ffb27a'), late: C('#3c3a5c') };
  const tmp = new THREE.Color(), tmp2 = new THREE.Color(), V = new THREE.Vector3();
  const fxLvl = () => P.fx !== 'auto' ? P.fx : A.QUAL.fx || ['high', 'high', 'mid', 'low'][clamp(A.QUAL.lvl | 0, 0, 3)];
  const RAINN = { high: 9000, mid: 5000, low: 2200 };

  /* ---------- גשם: קווים במשולב אחד, עטופים בקופסה סביב המצלמה בשיידר ---------- */
  const mkRain = () => {
    const N = RAINN.high, pos = new Float32Array(N * 6), sd = new Float32Array(N * 6), e = new Float32Array(N * 2); let s = 9;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < N; i++) { const a = r(), b = r(), c = r(); for (let k = 0; k < 2; k++) { sd.set([a, b, c], i * 6 + k * 3); e[i * 2 + k] = k; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sd, 3)); g.setAttribute('aE', new THREE.BufferAttribute(e, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false,
      uniforms: { uO: { value: new THREE.Vector3() }, uV: { value: new THREE.Vector3(0, -9.5, 0) }, uA: { value: 0 }, uL: { value: .45 }, uCol: { value: new THREE.Color(.55, .6, .66) } },
      vertexShader: `attribute vec3 aS;attribute float aE;uniform float uL;uniform vec3 uO,uV;varying float vA;
        void main(){vec3 B=vec3(34.,20.,34.);float k=.85+.3*fract(aS.x*17.3+aS.z*7.1);vec3 p=aS*B+uO*k;p=cameraPosition+mod(p-cameraPosition+B*.5,B)-B*.5;p-=normalize(uV)*uL*aE*k;
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float d=length(mv.xyz);vA=(1.-smoothstep(9.,17.,d))*smoothstep(.4,1.4,d)*(1.-aE*.6);}`,
      fragmentShader: `uniform float uA;uniform vec3 uCol;varying float vA;void main(){gl_FragColor=vec4(uCol,uA*vA);}` });
    const L = new THREE.LineSegments(g, m); L.frustumCulled = false; L.renderOrder = 5; L.visible = false; L.userData.dyn = 1; return L;
  };
  /* ---------- טיפות שפוגעות בקרקע: כתר קטן שנפתח ונעלם. הגובה נלקח מהקרקע האמיתית, כמה טיפות חדשות בכל פריים ---------- */
  const SPN = 260, mkSpl = () => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPN * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(SPN).fill(-9), 1).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, uniforms: { uT: { value: 0 }, uS: { value: 600 }, uA: { value: 0 }, uCol: { value: new THREE.Color(.6, .65, .7) } },
      vertexShader: `attribute float aB;uniform float uT,uS;varying float vK;void main(){vK=(uT-aB)/.26;vec4 mv=modelViewMatrix*vec4(position+vec3(0.,.012+.03*vK,0.),1.);gl_Position=vK>1.||vK<0.?vec4(2.,2.,2.,1.):projectionMatrix*mv;gl_PointSize=min(40.,uS*(.03+.07*vK)/max(.4,-mv.z));}`,
      fragmentShader: `uniform float uA;uniform vec3 uCol;varying float vK;void main(){vec2 q=gl_PointCoord*2.-1.;q.y=(q.y-.35)*2.1;float r=length(q),ring=smoothstep(.22,.0,abs(r-.72))*(1.-vK);float up=smoothstep(.16,.0,abs(gl_PointCoord.x-.5))*smoothstep(.75,.2,abs(gl_PointCoord.y-.42)*2.)*(1.-vK)*step(vK,.55);float a=max(ring*.8,up);if(a<.03)discard;gl_FragColor=vec4(uCol,a*uA);}` });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 4; p.visible = false; p.userData.dyn = 1; p.userData.i = 0; return p;
  };
  const HARD0 = { grass: 1, meadow: 1, scrub: 1, field: 1, forest: 1, pitch: 1, turf: 1 }; /* בתוך עשב לא רואים את הכתר */
  const splStep = (o, dt, r, day) => {
    const p = st.spl; if (!p) return; p.visible = r > .02; if (!p.visible) return; const u = p.material.uniforms; u.uT.value += dt; u.uA.value = (.3 + .4 * r) * lerp(.35, 1, day); u.uS.value = (A.R ? A.R.domElement.height : 900) * .5 / Math.tan((A.cam ? A.cam.fov : 70) * Math.PI / 360); if (!dt) return;
    const P3 = p.geometry.attributes.position, B = p.geometry.attributes.aB, c = A.cam, e = c.matrixWorld.elements, fx = -e[8], fz = -e[10], n = Math.min(26, Math.ceil(SPN * r * dt / .26 * .9));
    for (let k = 0; k < n; k++) { const d = 1.4 + 15 * Math.random() ** 1.4, a = (Math.random() - .5) * 1.9, x = c.position.x + (fx * Math.cos(a) - fz * Math.sin(a)) * d, z = c.position.z + (fz * Math.cos(a) + fx * Math.sin(a)) * d, i = p.userData.i = (p.userData.i + 1) % SPN; if (HARD0[A.MAP.surf(x, z)]) { B.setX(i, -9); continue; } P3.setXYZ(i, x, A.owGround(x, z).h + (A.vLift ? .02 : 0), z); B.setX(i, u.uT.value - Math.random() * .05); }
    P3.needsUpdate = B.needsUpdate = true;
  };
  /* ---------- כתמי אור מתחת לפנסי הרחוב (instanced, מצטבר) ---------- */
  const mkPools = (W) => {
    const L = A.MAP && A.MAP.lampL; if (!L || !L.length) return null;
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,226,182,1)'); gr.addColorStop(.3, 'rgba(255,220,172,.62)'); gr.addColorStop(.65, 'rgba(255,214,165,.17)'); gr.addColorStop(1, 'rgba(255,210,160,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(0, 0, 0), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const geo = new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), I = new THREE.InstancedMesh(geo, m, L.length), M4 = new THREE.Matrix4(), P2 = [];
    L.forEach((l, i) => { const px = l.x + Math.cos(l.ry) * 1.55, pz = l.z - Math.sin(l.ry) * 1.55, y = A.MAP.base(px, pz) + (A.MAP.curb ? A.MAP.curb(px, pz) || 0 : 0) + .06; { /* הכתם שוכב על שיפוע הכביש, אחרת חצי ממנו נבלע באספלט */ const b = (a, c) => A.MAP.base(px + a, pz + c), sx = (b(4, 0) - b(-4, 0)) / 8, sz = (b(0, 4) - b(0, -4)) / 8; if (Math.abs(sx) < .3 && Math.abs(sz) < .3) M4.set(1, 0, 0, px, sx, 1, sz, y + .13, 0, 0, 1, pz, 0, 0, 0, 1); else M4.makeTranslation(px, y + .1, pz); } I.setMatrixAt(i, M4); P2.push([px, l.y + 8.6, pz]); });
    I.visible = false; I.frustumCulled = false; I.userData.dyn = 1; I.renderOrder = 2; I.userData.P = P2; return I;
  };

  /* בסוף buildOW: מצב בסיס (לשחזור), אורות קבועים בעוצמה 0, גשם, כתמי אור, חומרי פנסים */
  ENH.attach = (W) => {
    if (OFF) return;
    try {
      const sc = W.scene, h = sc.children.find(o => o.isHemisphereLight), u = W.sky && W.sky.material.uniforms; if (!W.sun || !h || !u) return;
      st.W = W; st.active = false;
      st.base = { sunI: W.sun.intensity, sunC: W.sun.color.clone(), dir: W.sunDir.clone(), hemi: h, hi: h.intensity, hc: h.color.clone(), env: sc.environmentIntensity, fogC: sc.fog ? sc.fog.color.clone() : null, u, ph: u.uPh.value, top: u.top.value.clone(), bot: u.bot.value.clone(), gr: u.gr.value.clone(), sunCs: u.sunC.value.clone(), sunD: u.sunD.value.clone() };
      st.rain = mkRain(); st.spl = mkSpl(); sc.add(st.rain, st.spl); wetInit(now()); { const m = wxMix(now()); st.wx = m.v; st.wind = m.x.wind; st.mist = m.x.mist; }
      st.pools = mkPools(W); if (st.pools) sc.add(st.pools);
      /* פנס קדמי – תמיד קיים (עוצמה 0 ביום), כדי שלא יהיה קימפול מחדש של כל החומרים */
      const sp = st.spot = new THREE.SpotLight('#fff3dc', 0, 55, .66, 1, 1.5); sp.position.set(.55, .6, 0); sp.target.position.set(12, -1.2, 0); if (W.rig) W.rig.add(sp, sp.target);
      st.pts = []; /* אורות נקודתיים לפנסים הוסרו: עלות קבועה בכל פיקסל; כתמי האור מספיקים */
      st.lamps = []; const seen = new Set();
      sc.traverse(o => { const M = o.material; if (!M) return; for (const m of Array.isArray(M) ? M : [M]) if (m && m.emissive && !m.map && !m.emissiveMap && m.emissiveIntensity > 0 && !seen.has(m)) { const e = m.emissive; if (e.r > .9 && e.g > .8 && e.b > .55 && e.b < e.r) { seen.add(m); st.lamps.push([m, m.emissiveIntensity]); } } });
    } catch (e) { console.error('env attach', e); }
  };
  /* הרוכב נבנה אחרי העולם, לכן הפנס מתחבר אליו כאן (לפני הקימפול) */
  ENH.rig = W => { const s = st.spot; if (st.W === W && W.rig && s && !s.parent) W.rig.add(s, s.target); };
  const restore = () => {
    const W = st.W, B = st.base; if (!W || !B || !st.active) return; st.active = false; const sc = W.scene, u = B.u;
    W.sun.intensity = B.sunI; W.sun.color.copy(B.sunC); W.sunDir.copy(B.dir); B.hemi.intensity = B.hi; B.hemi.color.copy(B.hc); sc.environmentIntensity = B.env; if (B.fogC) sc.fog.color.copy(B.fogC);
    u.uPh.value = B.ph; u.top.value.copy(B.top); u.bot.value.copy(B.bot); u.gr.value.copy(B.gr); u.sunC.value.copy(B.sunCs); u.sunD.value.copy(B.sunD); if (u.uCl) { u.uCl.value = 0; u.uCd.value = 0; u.uSt.value = 0; if (u.uDy) { u.uDy.value.setRGB(1, 1, 1); u.uFg.value.w = 0; } }
    if (u.uTw) { u.uTw.value.set(0, 0, 0, 0); u.uMn.value.set(0, -1, 0, 0); u.uRb.value = 0; } ENVU.uWet.value = ENVU.uSoil.value = ENVU.uPud.value = ENVU.uLate.value = 0; ENVU.uNight.value = 0; ENVU.uWv.value.set(.83, .56, .3, 0); A.PP.mist = null; A.PP.rn = 0; A.PP.god = 0; if (st.rain) st.rain.visible = st.spl.visible = false; if (st.pools) st.pools.visible = false; if (st.spot) st.spot.intensity = 0; for (const p of st.pts) p.intensity = 0; for (const [m, i] of st.lamps) m.emissiveIntensity = i;
    delete A.PP.hd; delete A.PP.ex; delete A.PP.gr; if (A.PP.fin) A.PP.fin.uniforms.uHz.value.setRGB(1, 1.09, 1.2);
  };

  /* לילה של הסטורי: אותם חלונות דולקים, פנסים, כוכבים וחשיפה כמו בעולם הפתוח (השמש והערפל נקבעים ב-story.js) */
  ENH.story = on => {
    const W = A.G && A.G.W; if (!on) { delete A.PP.ex; delete A.PP.gr; } if (!W || W !== st.W || !st.base) return; const u = st.base.u, lo = fxLvl() === 'low';
    ENVU.uNight.value = on ? 1 : 0; for (const [m, i] of st.lamps) m.emissiveIntensity = i * (on ? 15 : 1);
    if (st.pools) { st.pools.visible = on && !lo; st.pools.material.color.setScalar(.15); }
    if (u.uCl) { u.uSt.value = on ? 1 : 0; if (u.uDy) u.uDy.value.setScalar(on ? .035 : 1); }
    if (on) { A.PP.ex = 1.7; A.PP.gr = 1.22; }
  };

  /* ---------- כל פריים (נקרא מהלולאה של העולם הפתוח) ---------- */
  let uiT = 0;
  ENH.frame = (dt) => {
    const o = A.G, W = o && o.W; if (!W || W !== st.W || !st.base) return;
    if (A.inStory() || !o.ow) { restore(); return; }
    st.active = true;
    /* שידור חוזר ומצב צילום: הזמן שבו הוקלט, או שעה ומזג אוויר שנבחרו. רק אצלי, ורק עד שסוגרים */const ov = ENH.ov, s = ov && ov.s || now(), lk = !ov && locked(), pt = ov ? ov.h ?? 'auto' : lk ? 'auto' : P.t, pw = ov ? ov.w || 'auto' : lk ? 'auto' : P.w;
    /* שעה: מעקב רך אחרי היעד (מעבר חלק כשמחליפים העדפה) */
    st.hT = pt === 'auto' ? hourAt(s) : FIX[pt] || +pt || 12; let d = ((st.hT - st.h) % 24 + 36) % 24 - 12; st.h = Math.abs(d) < 1e-3 ? st.hT : (st.h + clamp(d, -dt * 3, dt * 3) + 24) % 24; if (!dt || ov) st.h = st.hT;
    /* מזג אוויר */
    let tw, vx; if (pw === 'auto') { const m = wxMix(s); tw = m.v; vx = m.x; st.name = m.name; } else { const q = FIXW[pw] || FIXW.clear; vx = { L: q[0], fog: q[1], mist: q[2], wind: q[3], dir: .6 }; tw = sky5(vx, s); st.name = nameOf(vx); }
    const kx = dt && !ov ? 1 - Math.exp(-dt / 2) : 1; for (let i = 0; i < 5; i++) st.wx[i] += (tw[i] - st.wx[i]) * kx; st.mist += (vx.mist - st.mist) * kx; st.wind += (vx.wind - st.wind) * kx; st.dir += (vx.dir - st.dir) * kx; st.L = vx.L;
    const [cov, cdk, rain, fog, dim] = st.wx, fxOn = P.on !== 0, mist = st.mist;
    /* רוח: כיוון, עוצמה ומשבים. הצמחייה, הגשם, העננים והאבק קוראים מכאן */
    st.gust = .5 + .5 * Math.sin(s * .37 + 1.7 * Math.sin(s * .083)) * Math.cos(s * .151); ENVU.uWv.value.set(Math.cos(st.dir), Math.sin(st.dir), st.wind, st.gust);
    /* שמש: גובה ואזימוט אמיתיים לקו הרוחב של ראש העין (32.09°), בנטייה של יום ארוך מעט מהלילה */
    const h = st.h, HA = (h - 12) * Math.PI / 12, PH = .56, DC = .075, sinE = Math.sin(PH) * Math.sin(DC) + Math.cos(PH) * Math.cos(DC) * Math.cos(HA), eR = Math.asin(sinE), el = eR * 180 / Math.PI;
    const az = Math.PI + Math.atan2(Math.sin(HA), Math.cos(HA) * Math.sin(PH) - Math.tan(DC) * Math.cos(PH));
    const day = ss(-5, 6, el), night = 1 - ss(-9, 2, el), twl = Math.max(0, 1 - Math.abs(el - 1) / 13) * (1 - night * .5);
    /* ירח: המופע לפי התאריך האמיתי; נמצא בשמיים רוב הלילה */
    const mp = ((s / 86400 - 10962.76) / 29.530589 % 1 + 1) % 1, ill = (1 - Math.cos(mp * 2 * Math.PI)) / 2, mh = (h + 12 + (.5 - clamp(mp, .4, .6)) * 24 + 24) % 24, mel = Math.max(.12, Math.sin(Math.PI * (mh - 6) / 12)) * 50, maz = (90 + (mh - 6) / 12 * 180) * Math.PI / 180;
    const useSun = el > -3, E = useSun ? Math.max(eR, .062) : mel * Math.PI / 180, Z = useSun ? az : maz;
    W.sunDir.set(Math.cos(E) * Math.sin(Z), Math.sin(E), -Math.cos(E) * Math.cos(Z)).normalize();
    const B = st.base, sc = W.scene, u = B.u, moonK = .05 + .05 * ill, sunK = useSun ? (1 - dim) * ss(-2.5, 24, el) ** .8 : moonK * (1 - cdk * .75) * (1 - fog * .6) * ss(-3, -8, el);
    W.sun.intensity = B.sunI * Math.max(sunK, .002);
    if (useSun) W.sun.color.copy(B.sunC).lerp(TW.low, 1 - ss(3, 30, el)); else W.sun.color.copy(NC.moon);
    /* ברק: רק בגשם חזק, הבזק רך אחד ורעם אחריו (living/ambience מנגן) */
    if (dt && rain > .75 && (st.flN -= dt) < 0) { st.flN = 22 + Math.random() * 40; st.fl = 1; st.thunder = .5 + Math.random() * 3.5; } st.fl *= dt ? Math.exp(-dt * 7) : 0;
    B.hemi.intensity = B.hi * (lerp(1.25, 1, day) + cov * .35 * day + st.fl * 5); B.hemi.color.copy(NC.hemi).lerp(TW.hemi, twl * .8).lerp(B.hc, day * (1 - twl * .5));
    sc.environmentIntensity = B.env * (lerp(.25, 1, day) * (1 + cov * .25) * (1 - .5 * cdk) + st.fl * .5);
    /* שמיים */
    u.uPh.value = ss(2, 16, el); u.top.value.copy(NC.top).lerp(TW.top, twl); u.bot.value.copy(NC.bot).lerp(tmp2.copy(TW.late).lerp(TW.bot, ss(-5, 4, el)), twl); u.gr.value.copy(NC.gr).lerp(B.gr, day);
    u.sunC.value.copy(TW.sun).lerp(B.sunCs, ss(4, 26, el)).multiplyScalar(ss(-7, 0, el));
    V.set(Math.cos(eR) * Math.sin(az), sinE, -Math.cos(eR) * Math.cos(az)).normalize(); u.sunD.value.copy(V);
    if (u.uCl) {
      const ws = (dt || 0) * (.0012 + .0085 * st.wind); u.uCl.value = cov; u.uCd.value = cdk * lerp(.35, 1, day); u.uSt.value = night * (1 - Math.min(1, cov * 2.5)) * (1 - fog); st.cl[0] -= Math.cos(st.dir) * ws; st.cl[1] -= Math.sin(st.dir) * ws; u.uCT.value.set(st.cl[0], st.cl[1]); u.uOv.value = Math.max(cov - .15, 0) * 2.2 + fog * .5; if (u.uDy) u.uDy.value.setRGB(1, lerp(1, .74, twl), lerp(1, .62, twl)).multiplyScalar(lerp(.035, 1, Math.max(day, twl * .5)) + st.fl * .7);
      if (u.uTw) { /* זוהר לכיוון השקיעה וחגורת ורוד בצד שמנגד */ const k = ss(-9, 0, el) * (1 - ss(5, 17, el)) * (1 - Math.min(1, cov * 1.7)) * (1 - fog); const g = ss(-7, 1, el), g2 = ss(-2, 8, el); /* אחרי השקיעה הזוהר דועך לכתום כהה ולסגול */ u.uTw.value.set(lerp(.34, 1.2, g), lerp(.15, lerp(.45, .66, g2), g), lerp(.16, lerp(.22, .3, g2), g), k); const Em = mel * Math.PI / 180; u.uMn.value.set(Math.cos(Em) * Math.sin(maz), Math.sin(Em), -Math.cos(Em) * Math.cos(maz), night * (1 - Math.min(1, cov * 2.1)) * (1 - fog * .9)); u.uMq.value = mp;
        /* קשת בענן: שמש נמוכה וגשם קל ביחד */ u.uRb.value = ss(4, 10, el) * (1 - ss(36, 42, el)) * ss(.02, .2, rain) * (1 - ss(.45, .8, rain)) * .5 + ss(4, 10, el) * (1 - ss(36, 42, el)) * ss(.35, .8, st.wet) * (1 - ss(.02, .1, rain)) * (1 - ss(1.4, 2, vx.L)) * .28; }
    }
    /* ערפל ואובך */
    if (sc.fog) {
      const far = A.QUAL.far || 720; tmp.copy(NC.fog).lerp(TW.fog, twl).lerp(B.fogC || tmp, day * (1 - twl * .6)); tmp2.setRGB(.62, .64, .66).multiplyScalar(lerp(.12, 1, day)); tmp.lerp(tmp2, Math.min(1, fog + cov * .5));
      sc.fog.color.copy(tmp); const fk = fxOn ? fog : fog * .3; sc.fog.far = lerp(lerp(far * .93, 85, fk), 260, rain * .55 * (1 - fk)); sc.fog.near = lerp(far * .1, 0, Math.max(fk, rain * .5));
      A.PP.hd = (.0011 + twl * .0012 + mist * .0022 + (fxOn ? fog * .045 + rain * .0075 : 0)) * lerp(.55, 1, day); A.PP.ex = lerp(1.7, 1.3, day) * (1 - .1 * cdk); A.PP.gr = lerp(1.22, 1.42, day);
      if (A.PP.fin) { const z = A.PP.fin.uniforms.uHz.value; z.setRGB(1, 1.09, 1.2).multiplyScalar(lerp(.1, 1, day) * (1 - .56 * cdk)); z.lerp(tmp.clone().multiplyScalar(1.6), Math.min(1, fog + twl * .5 + night)); ENVU.uWs.value = z; if (u.uFg) u.uFg.value.set(z.r, z.g, z.b, fxOn ? Math.min(1, fog * .97 + rain * .35) : 0); }
    }
    /* ערפל נמוך שוכב בעמקים, בשדות וליד הנחלים, ודק על הגבעות: הגובה לפי הקרקע מסביב, לא לפי הרוכב בלבד */
    if (fxOn && dt && (st.mzT = (st.mzT || 0) - dt) < 0) { st.mzT = 1; let lo = 1e9, av = 0; const M = A.MAP; for (let i = 0; i < 8; i++) { const a = i * .785, y = M.base(o.x + Math.cos(a) * 170, o.z + Math.sin(a) * 170); lo = Math.min(lo, y); av += y / 8; } st.mLo = lo; st.mAv = av; }
    { const m = mist + fog * .35, y0 = st.mLo ?? o.y, va = clamp(((st.mAv ?? o.y) - o.y) / 9, -.6, 1); if (st.mY === undefined || !dt) st.mY = y0; st.mY += (y0 - st.mY) * (dt ? 1 - Math.exp(-dt / 9) : 1); st.mV = st.mV === undefined || !dt ? va : st.mV + (va - st.mV) * (1 - Math.exp(-dt / 9)); A.PP.mist = m > .02 && fxOn ? { d: m * .0125 * (1 + .55 * st.mV), y: st.mY + 1.5, b: .11 } : null; A.PP.god = fxOn && useSun && day > .02 ? (1 - dim) * clamp(ss(-1, 5, el) * (1 - ss(20, 42, el)) * .5 + mist * .7, 0, 1) : 0; }
    /* גשם ורטיבות */
    const fl = fxLvl(), rr = rain * (fxOn ? 1 : 0);
    if (st.rain) { st.rain.visible = rr > .02; if (st.rain.visible) { const m = st.rain.material.uniforms, v = m.uV.value, wv = st.wind * (.6 + .8 * st.gust); v.set(Math.cos(st.dir) * wv * 7, -8.4 - 2.6 * rr, Math.sin(st.dir) * wv * 7); m.uO.value.addScaledVector(v, dt || 0); m.uL.value = .3 + .42 * rr; m.uA.value = (.3 + .7 * rr) * lerp(.18, .5, day); st.rain.geometry.setDrawRange(0, Math.round(RAINN[fl] * Math.min(1, .12 + rr)) * 2); } splStep(o, dt || 0, fl === 'low' ? 0 : rr, day); }
    if (ov) { const r = ov.w ? rain > .02 ? 1 : ov.w === 'mist' || ov.w === 'fog' ? .3 : 0 : -1; st.wet = r < 0 ? ov.wet || 0 : r; st.soil = r < 0 ? ov.soil || 0 : r; st.pud = r < 0 ? ov.pud || 0 : Math.min(1, rain * 1.3); st.lw = 0; }
    else if (pw !== 'auto' && !dt) { st.wet = rain > .02 ? 1 : 0; st.soil = st.wet; st.pud = Math.min(1, rain * 1.3); } else if (dt) { /* חזרה מהשהיה או מטאב מוסתר: הרטיבות מחושבת מחדש לפי מה שירד בינתיים */const q = now(); if (st.lw && Math.abs(q - st.lw) > 45) wetInit(q); st.lw = q; wetStep(st, rain, useSun ? sunK : 0, st.wind, dt); }
    ENVU.uWet.value = st.wet; ENVU.uSoil.value = st.soil; ENVU.uPud.value = st.pud; A.PP.rn = fxOn && fl !== 'low' ? rr : 0; ENVU.uLate.value = h > 12 ? ss(21.5, 23.9, h) : h < 5 ? 1 : 1 - ss(5, 6.2, h);
    /* לילה: חלונות, פנסים, פנס קדמי */
    ENVU.uNight.value = night;
    for (const [m, i] of st.lamps) m.emissiveIntensity = i * (1 + night * 14);
    if (st.pools) { st.pools.visible = night > .05 && fl !== 'low'; if (st.pools.visible) st.pools.material.color.setScalar(night * .15); }
    if (st.spot) st.spot.intensity = night * (camOn() ? 130 : 110);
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

  /* ---------- שורת מצב בתפריט ההשהיה ---------- */
  const hh = h => { const m = Math.floor((h % 1) * 60), H = Math.floor(h) % 24; return (H < 10 ? '0' : '') + H + ':' + (m < 10 ? '0' : '') + m; };
  let box = null;
  const ui = () => {
    if (!box) { const card = document.querySelector('#ovPause .card'); if (!card) return; box = document.createElement('p'); box.id = 'envN'; box.style.cssText = 'margin:.2em 0 0;opacity:.8;font-size:.9em'; const ref = card.querySelector('#catQ'); if (ref) ref.after(box); else card.appendChild(box); }
    const show = !!(st.W && A.G && A.G.W === st.W && !A.inStory()); box.style.display = show ? '' : 'none'; if (!show) return;
    const s = now(), lk = locked(), h = lk || P.t === 'auto' ? hourAt(s) : FIX[P.t] || +P.t || 12, w = lk || P.w === 'auto' ? wxMix(s).name : st.name;
    box.textContent = `עכשיו ${hh(h)} · ${WXH[w] || ''}`;
  };
  /* בהשהיה הלולאה של המשחק עוצרת, לכן השורה מתעדכנת מטיימר משלה (רק כשהתפריט פתוח) */
  if (!OFF) setInterval(() => { const o = document.getElementById('ovPause'); if (o && o.classList.contains('on')) ui(); }, 500);
  /* הגדרות מהשרת (פעם אחת בכניסה). רק מספרים סבירים */
  ENH.wire = (room) => { st.room = room; try { room.onMessage('env', d => { if (!d || typeof d !== 'object') return; room._amb = Number(d.amb) || 0; room._obj = Number(d.obj) || 0; for (const k of ['seed', 'day', 'nf', 'wb', 'fog', 'gale', 'mist', 'season']) { const v = Number(d[k]); if (d[k] !== undefined && Number.isFinite(v)) CFG[k] = v; } if (Array.isArray(d.w) && d.w.length === 5 && d.w.every(v => Number.isFinite(v) && v >= 0) && d.w.some(v => v > 0)) CFG.w = d.w.slice(); CFG.day = clamp(CFG.day, 120, 86400); CFG.nf = clamp(CFG.nf, .05, .6); CFG.wb = clamp(CFG.wb, 60, 7200); CFG.seed = CFG.seed | 0; for (const k of ['fog', 'gale', 'mist']) CFG[k] = clamp(CFG[k], 0, 1); if (st.W && st.active) wetInit(now()); }); } catch (e) { } };
  ENH.dbg = { st, CFG, P, hourAt, wxAt, wxMix, wxv, sky5, nameOf, wetInit, wetStep, FIXW, set: (t, w) => { if (t !== undefined) P.t = t; if (w !== undefined) P.w = w; }, now, locked };
  const KEEP = ['h', 'hT', 'wet', 'soil', 'pud', 'mist', 'wind', 'gust', 'dir', 'L', 'name', 'fl', 'flN', 'mLo', 'mAv', 'mY', 'mV', 'mzT']; let kept = null;
  ENH.hold = on => { if (on) { if (!kept) { kept = { wx: st.wx.slice(), cl: st.cl.slice() }; for (const k of KEEP) kept[k] = st[k]; } } else if (kept) { for (const k of KEEP) st[k] = kept[k]; st.wx = kept.wx; st.cl = kept.cl; kept = null; ENH.ov = null; st.lw = 0; } };
  ENH.now = now; ENH.hsh = hsh; ENH.nz = nz;
  ENH.state = () => ({ rain: st.wx[2], fog: st.wx[3], mist: st.mist, wind: st.wind, gust: st.gust, dir: st.dir, cloud: st.wx[0], L: st.L, soil: st.soil, pud: st.pud, active: st.active, h: st.h, wx: st.name, night: ENVU.uNight.value, wet: ENVU.uWet.value, locked: locked() });
};
