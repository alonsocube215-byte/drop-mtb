/* מצב צילום ועדשה: עומק שדה לפי נוסחת עדשה אמיתית (מוקד במ"מ, צמצם, מרחק פוקוס על חיישן פול-פריים), חשיפה וצבע.
   הצילום עצמו נבנה מעשרות פריימים מנקודות שונות על העדשה (bokeh אמיתי והחלקת קצוות), ברזולוציה גבוהה ובלי הממשק. */
export default function photoKit(X) {
  const { A, P, ss } = X, { THREE, clamp } = A, R = () => A.R, PP = A.PP, hyp = Math.hypot;
  const DEF = { ap: 4, dof: 1, fm: 'rider', fd: 5, ev: 0, br: 0, co: 1, sa: 1, vi: .22, wa: 0, asp: 'scr', grid: 0, size: X.weak ? '2k' : '4k', fmt: 'png' }, F = { ...DEF };
  const ASP = { scr: 0, '16:9': 16 / 9, '3:2': 1.5, '4:5': .8, '1:1': 1, '9:16': 9 / 16, '2.39:1': 2.39 }, SIZE = { scr: 0, '2k': 2560, '4k': 3840 };
  const mm = fov => 12 / Math.tan(fov * Math.PI / 360), fov = m => Math.atan(12 / m) * 360 / Math.PI;
  let M = null, RT = {}, fd = 5, job = null, pick = null;
  const init = () => {
    if (M) return M; const VS = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', Z = 'uniform highp sampler2D tD;uniform vec2 uNF;float lz(vec2 u){float d=texture2D(tD,u).x;return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}\n', T = () => ({ value: null }), V2 = () => ({ value: new THREE.Vector2() }), mk = (f, u, b) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, transparent: !!b, blending: b || THREE.NoBlending });
    M = {
      /* צללי מגע נכנסים לפני הטשטוש, אחרת הם נשארים חדים ברקע מטושטש */
      cmp: mk('uniform sampler2D tA,tAO;uniform float uAO;void main(){vec3 c=min(texture2D(tA,vUv).rgb,vec3(40.));if(uAO>0.){float ao=texture2D(tAO,vUv).x;c*=mix(vec3(1.),mix(vec3(ao),vec3(ao)*vec3(1.04,1.,.95)+(1.-ao)*c*.25,.6),uAO);}gl_FragColor=vec4(c,1.);}', { tA: T(), tAO: T(), uAO: { value: 1 } }),
      dof: mk(Z + `uniform sampler2D tA;uniform vec2 uPx;uniform float uF,uK,uMax,uN;
 float coc(float z){return min(abs(z-uF)/z*uK,uMax);}
 void main(){float z0=lz(vUv),c0=coc(z0);vec3 s=texture2D(tA,vUv).rgb;float w=1.,sc=uMax*uMax/(2.*uN),r=sc,a=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 for(int i=0;i<140;i++){if(r>=uMax)break;a+=2.39996323;vec2 u=vUv+vec2(cos(a),sin(a))*uPx*r;float z=lz(u),c=coc(z);/* רקע מטושטש לא נמרח על מי שלפניו */if(z>z0)c=min(c,c0*2.);float m=smoothstep(r-.7,r+.7,c);vec3 q=texture2D(tA,u).rgb;s+=mix(s/w,q,m);w+=1.;r+=sc/r;}
 gl_FragColor=vec4(s/w,1.);}`, { tD: T(), uNF: V2(), tA: T(), uPx: V2(), uF: { value: 5 }, uK: { value: 0 }, uMax: { value: 12 }, uN: { value: 60 } }),
      add: mk('uniform sampler2D tA;uniform float uW;void main(){gl_FragColor=vec4(min(texture2D(tA,vUv).rgb,vec3(24.))*uW,1.);}', { tA: T(), uW: { value: 1 } }, THREE.AdditiveBlending),
      dep: mk(Z + 'uniform vec2 uU;void main(){gl_FragColor=vec4(lz(uU),0.,0.,1.);}', { tD: T(), uNF: V2(), uU: V2() })
    }; M.add.blending = THREE.CustomBlending; M.add.blendEquation = THREE.AddEquation; M.add.blendSrc = THREE.OneFactor; M.add.blendDst = THREE.OneFactor; return M;
  };
  const rt = (k, W, H, o = {}) => { let t = RT[k]; if (t && t.width === W && t.height === H) return t; if (t) t.dispose(); return RT[k] = new THREE.WebGLRenderTarget(W, H, Object.assign({ type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }, o)); };
  const free = () => { for (const k in RT) RT[k].dispose(); RT = {}; };
  /* רדיוס הטשטוש (בפיקסלים) באינסוף: A·f/(S−f), על חיישן בגובה 24 מ"מ */
  const lens = (fv, N, S, H) => { const f = mm(fv); return f / N * f / Math.max(1, S * 1000 - f) / 24 * H / 2; };
  const apN = () => P.photo ? F.ap : 2.4;
  function mid(T, D, W, H, cm) {
    const m = init(), q = A.QUAL, a = rt('a', W, H), nf = [cm.near, cm.far]; m.cmp.uniforms.tA.value = T; m.cmp.uniforms.tAO.value = PP.a1.texture; m.cmp.uniforms.uAO.value = q.ao ? 1 : 0; A.ppPass(m.cmp, a);
    if (pick && !job) { const u = m.dep.uniforms, t = rt('p', 1, 1, { type: THREE.FloatType }), o = new Float32Array(4); u.tD.value = D; u.uNF.value.set(...nf); u.uU.value.set(pick.x, pick.y); A.ppPass(m.dep, t); R().readRenderTargetPixels(t, 0, 0, 1, 1, o); if (o[0] > .05) { F.fm = 'point'; F.fd = Math.min(o[0], 400); } const cb = pick.cb; pick = null; cb && cb(); }
    const on = P.photo ? F.dof : P.dof; let out = a; if (on) { const b = rt('b', W, H), u = m.dof.uniforms, k = lens(cm.fov, apN(), fd, H) * (job ? job.res : 1); u.tD.value = D; u.uNF.value.set(...nf); u.tA.value = a.texture; u.uPx.value.set(1 / W, 1 / H); u.uF.value = fd; u.uK.value = k; const cap = H * (job ? .012 : P.photo ? .034 : .018); u.uMax.value = clamp(k * 1.6, 1.2, cap); u.uN.value = job ? 26 : P.photo ? 96 : q.lvl > 1 ? 26 : 44; if (k > .5) { A.ppPass(m.dof, b); out = b; } }
    if (!job) return out.texture; const c = rt('c', W, H); if (!job.i) { const r = R(), k = r.getClearColor(new THREE.Color()).clone(), al = r.getClearAlpha(); r.setRenderTarget(c); r.setClearColor(0, 0); r.clear(true, false, false); r.setClearColor(k, al); } m.add.uniforms.tA.value = out.texture; m.add.uniforms.uW.value = 1 / job.N; A.ppPass(m.add, c); return job.i === job.N - 1 ? c.texture : null;
  }
  /* ---------- כל פריים ---------- */
  const _t = new THREE.Vector3(), _d = new THREE.Vector3(), GD = new THREE.Vector4(0, 1, 1, .22);
  const zOf = (x, y, z) => { const c = A.cam; c.getWorldDirection(_d); return _t.set(x, y, z).sub(c.position).dot(_d); };
  function pre(dt) {
    const K = X.cam, k = K.TK; let w = fd; if (P.photo && F.fm !== 'rider') w = F.fd; else if (k) { K.idx(P.T); w = zOf(K.g(k.hx), K.g(k.hy) + .25, K.g(k.hz)); if (w < .3 || !isFinite(w)) w = 6; } w = clamp(w, .25, 400); fd = Math.abs(Math.log(w / fd)) < .004 || job || P.cutF ? w : fd * Math.exp(Math.log(w / fd) * (1 - Math.exp(-dt * (P.photo ? 9 : 6)))); if (P.photo && F.fm === 'rider') F.fd = fd;
    const on = P.photo ? 1 : 0; PP.xe = on ? 2 ** F.ev : 1; if (on) { GD.set(F.br, F.co, F.sa, F.vi); PP.gd = GD; PP.gt = F.wa; } else { PP.gd = null; PP.gt = 0; } PP.mid = (on ? F.dof || pick : P.dof) || job ? mid : null;
  }
  function draw(sc, c, dt) { if (!job) { A.ppRender(sc, c); return; } step(sc, c); }

  /* ---------- צילום ---------- */
  const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  /* המסגרת על המסך לפי יחס הגובה-רוחב שנבחר */
  const frameOf = () => { const w = innerWidth, h = innerHeight, a = ASP[F.asp] || w / h; return a > w / h ? { w, h: w / a, a, k: w / a / h } : { w: h * a, h, a, k: 1 }; };
  const dims = () => { const f = frameOf(), L = SIZE[F.size] || Math.max(f.w, f.h) * (devicePixelRatio || 1), mx = Math.min(R().capabilities.maxTextureSize || 4096, 8192), l = Math.min(L, mx); return f.a >= 1 ? [Math.round(l / 2) * 2, Math.round(l / f.a / 2) * 2] : [Math.round(l * f.a / 2) * 2, Math.round(l / 2) * 2]; };
  function step(sc, c) {
    const j = job, t0 = performance.now(); if (!j.on) { j.on = 1; j.f0 = c.fov; j.a0 = c.aspect; j.p0 = c.position.clone(); j.q0 = c.quaternion.clone(); } const fr = j.fr, f1 = Math.atan(Math.tan(j.f0 * Math.PI / 360) * fr.k) * 360 / Math.PI, lensR = F.dof ? mm(f1) / F.ap / 2000 : 0, rx = new THREE.Vector3(1, 0, 0).applyQuaternion(j.q0), up = new THREE.Vector3(0, 1, 0).applyQuaternion(j.q0);
    PP.fw = j.W; PP.fh = j.H; j.res = 1.7 / Math.sqrt(j.N);
    try {
      do { const i = j.i, r = lensR * Math.sqrt((i + .5) / j.N), th = i * 2.39996323, lx = Math.cos(th) * r, ly = Math.sin(th) * r; c.fov = f1; c.aspect = j.W / j.H; c.updateProjectionMatrix(); const e = c.projectionMatrix.elements; e[8] += -e[0] * lx / fd + (hal(i + 1, 2) - .5) * 2 / j.W; e[9] += -e[5] * ly / fd + (hal(i + 1, 3) - .5) * 2 / j.H; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.position.copy(j.p0).addScaledVector(rx, lx).addScaledVector(up, ly); c.updateMatrixWorld();
        R().shadowMap.autoUpdate = !i; PP.to = i === j.N - 1 ? rt('o', j.W, j.H, { type: THREE.UnsignedByteType }) : null; A.ppRender(sc, c); j.i++; } while (j.i < j.N && performance.now() - t0 < 40);
    } catch (e) { fail(e); return; } finally { PP.to = null; PP.fw = PP.fh = 0; R().setRenderTarget(null); c.fov = j.f0; c.aspect = j.a0; c.position.copy(j.p0); c.quaternion.copy(j.q0); c.updateProjectionMatrix(); c.updateMatrixWorld(); R().shadowMap.autoUpdate = true; }
    j.prog && j.prog(j.i / j.N); if (j.i >= j.N) { const o = RT.o, buf = new Uint8Array(j.W * j.H * 4); job = null; P.busy = 0; R().readRenderTargetPixels(o, 0, 0, j.W, j.H, buf); for (const k of ['a', 'b', 'c', 'o']) if (RT[k]) { RT[k].dispose(); delete RT[k]; } pack(buf, j).then(j.ok, j.no); }
  }
  const fail = e => { const j = job; job = null; P.busy = 0; free(); j && j.no(e); };
  async function pack(buf, j) { const c = document.createElement('canvas'); c.width = j.W; c.height = j.H; const x = c.getContext('2d'), I = x.createImageData(j.W, j.H), w = j.W * 4; for (let y = 0; y < j.H; y++) I.data.set(buf.subarray((j.H - 1 - y) * w, (j.H - y) * w), y * w); for (let i = 3; i < I.data.length; i += 4) I.data[i] = 255; x.putImageData(I, 0, 0); const jpg = F.fmt === 'jpg', blob = await new Promise(ok => c.toBlob(ok, jpg ? 'image/jpeg' : 'image/png', .94)); if (!blob) throw Error('הצילום נכשל'); return { blob, W: j.W, H: j.H, canvas: c, name: `drop-mtb-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}.${jpg ? 'jpg' : 'png'}` }; }
  const shoot = prog => job ? Promise.reject(Error('כבר מצלם')) : new Promise((ok, no) => { const [W, H] = dims(); P.busy = 1; P.play = 0; job = { i: 0, N: F.dof ? (X.weak ? 24 : 48) : (X.weak ? 8 : 16), W, H, fr: frameOf(), ok, no, prog }; });

  /* הכול עומד, אז אפשר לצלם באיכות הגבוהה ביותר גם כשהמשחק עצמו רץ באיכות נמוכה */
  let q0 = null, lv0 = 0; const enter = live => { P.photo = 1; if (!q0) lv0 = A.QUAL.lvl; if (!X.weak && !q0 && A.QUAL.lvl > 0) { q0 = 1; A.qApply(A.QLV[0], 0); } F.fm = 'rider'; const K = X.cam; K.C.fr.roll = 0; K.C.fr.lock = 0; K.C.fr.px = K.C.fr.py = 0; K.set('free', { cut: 1 }); if (live && A.camMode === 0) K.jump('track', 1); X.ui.photo(true); };
  const leave = () => { if (job) fail(Error('בוטל')); if (q0) { q0 = null; if (A.QUAL.mode === 'auto') A.qApply(A.QLV[lv0], lv0); else A.qRe(); } if (P.photo) { P.photo = 0; P.hour = null; P.wx = ''; X.ui.photo(false); } PP.xe = 1; PP.gd = null; PP.gt = 0; PP.mid = null; };
  return { F, DEF, ASP, SIZE, mm, fov, pre, draw, enter, leave, free, shoot, frameOf, dims, pick: (x, y, cb) => { pick = { x, y, cb }; }, get fd() { return fd; }, get job() { return job; }, get RT() { return RT; }, lens };
}
