/* סצנת התפריט הראשי: תצפית בשקיעה מעל ראש העין האמיתית.
   הבניינים, הגבהים, הכבישים והפארקים מגיעים מ-city.json; הרוכב והאופניים הם המודלים של המשחק (האופניים שהשחקן רוכב עליהם עכשיו).
   הגבעה הקדמית (סלעים, עשב, שלט) היא תפאורה: בנקודה הזאת אין תצפית אמיתית בגובה הזה. */
export default function (A) {
  const T = A.THREE, V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), VX = -940, VZ = -905, LIFT = 26, GR = { x: 0, z: 0 };
  const SUN = V3(-1, .062, .1).normalize();
  const COM = `
  float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return v;}
  vec3 hor(vec3 d,vec3 s){/*אופק*/float k=max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(s.x,0.,s.z))),0.);return mix(vec3(.55,.38,.40),vec3(1.,.50,.17),pow(k,7.));}`;
  function sky(r) {
    const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { uS: { value: SUN }, uT: { value: 0 } },
      vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `uniform vec3 uS;uniform float uT;varying vec3 vD;${COM}
      void main(){vec3 d=normalize(vD);float h=max(d.y,0.),s=max(dot(d,uS),0.);
       vec3 c=hor(d,uS);
       c=mix(c,vec3(.80,.50,.42),smoothstep(.03,.15,h));c=mix(c,vec3(.48,.47,.62),smoothstep(.10,.27,h));c=mix(c,vec3(.25,.35,.56),smoothstep(.22,.6,h));
       c+=vec3(1.,.42,.06)*pow(s,26.)*.3+vec3(1.,.66,.25)*pow(s,260.)*.5;
       vec2 uv=d.xz/(h+.1);uv=vec2(uv.x*.55,uv.y*.95)+vec2(uT*.004,uT*.002);
       float n=fb(uv+vec2(4.3,1.7)),n2=fb(uv*2.3+vec2(9.,2.)+n);float cl=smoothstep(.40,.60,n*.72+n2*.36)*smoothstep(.015,.1,h)*(1.-smoothstep(.75,1.,h)*.4);
       float ed=smoothstep(.42,.66,fb(uv+vec2(4.36,1.7)+normalize(uS.xz+1e-4)*.07)*.72+n2*.36);
       vec3 dk=mix(vec3(.42,.30,.36),vec3(.29,.29,.41),smoothstep(.1,.45,h)),lt=mix(vec3(.98,.66,.48),vec3(1.,.72,.34),pow(s,6.));
       vec3 cc=mix(lt,dk,clamp(ed*1.25-.05,0.,1.));cc+=vec3(1.,.45,.12)*pow(s,30.)*.3;
       c=mix(c,cc,cl*.9);
       c+=vec3(1.4,1.1,.6)*smoothstep(.99988,.99994,s)*(1.-cl*.55);
       gl_FragColor=vec4(c,1.);
       #include <colorspace_fragment>
      }`.replace('gl_FragColor=vec4(c,1.);', 'gl_FragColor=vec4(pow(clamp(c,0.,1.5),vec3(2.0)),1.);') });
    const q = new T.Mesh(new T.SphereGeometry(r, 48, 32), m); q.frustumCulled = false; q.renderOrder = -5; return q;
  }
  /* ערפל אוויר משותף לעיר, לקרקע ולעצים הרחוקים */
  const FOG = `vec3 air(vec3 c,vec3 p,vec3 s){vec3 v=p-cameraPosition;float L=length(v);float f=1.-exp(-pow(L/2300.,1.25));vec3 h=pow(hor(v/L,s),vec3(2.));return mix(c,h*.82,clamp(f,0.,.96));}`;
  const far = (vs, fs, extra = {}) => new T.ShaderMaterial({ uniforms: { uS: { value: SUN }, ...extra }, vertexShader: vs, fragmentShader: `uniform vec3 uS;${COM}${FOG}${fs}` });

  function city(C, sc, dem, y0) {
    const E = C.elev, P = [], N = [], K = [], U = [], I = [], v2 = p => new T.Vector2(p[0], p[1]);
    const pal = [[.60, .53, .43], [.66, .60, .52], [.55, .47, .37], [.70, .66, .60], [.50, .42, .33]], roof = [.36, .13, .07], flat = [.42, .38, .34];
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (const b of C.buildings) {
      let cx = 0, cz = 0; for (const p of b.p) { cx += p[0]; cz += p[1] } cx /= b.p.length; cz /= b.p.length;
      const dx = cx - VX, dz = cz - VZ, D = Math.hypot(dx, dz); if (dx > -60 || D > 4200 || D < 130 || Math.abs(dz) > -dx * 1.5 + 150) continue;
      let ar = 0; for (let i = 0; i < b.p.length; i++) { const p = b.p[i], q = b.p[(i + 1) % b.p.length]; ar += p[0] * q[1] - q[0] * p[1] } const cw = ar > 0; ar = Math.abs(ar) / 2;
      const h = b.h || (b.l ? b.l * 3.1 : ar < 90 ? 3.2 : ar < 420 ? 7 : ar < 900 ? 13 : 10), y = dem(cx, cz) - y0 - 1.5, c = pal[rnd() * pal.length | 0], tile = ar < 420 && h < 11 && rnd() < .34, g = .85 + rnd() * .3, id = rnd();
      const n = b.p.length;
      for (let i = 0; i < n; i++) {
        const p = b.p[i], q = b.p[(i + 1) % n], ex = q[0] - p[0], ez = q[1] - p[1], L = Math.hypot(ex, ez); if (L < .4) continue;
        const s = cw ? 1 : -1, nx = ez / L * s, nz = -ex / L * s, k = P.length / 3;
        for (const [a, t] of [[p, 0], [q, 0], [q, 1], [p, 1]]) { P.push(a[0] - VX, y + t * (h + 1.5), a[1] - VZ); N.push(nx, 0, nz); K.push(c[0] * g, c[1] * g, c[2] * g); U.push(a === p ? 0 : L, t * (h + 1.5) - 1.5, id) }
        I.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
      const k = P.length / 3, rc = tile ? roof : flat;
      if (tile) { /* גג רעפים: פירמידה נמוכה לפי קו המתאר */
        const up = Math.min(2.6, Math.sqrt(ar) * .2);
        for (let i = 0; i < n; i++) { const p = b.p[i], q = b.p[(i + 1) % n], o = P.length / 3, a = [p[0] - cx, p[1] - cz], e = [q[0] - cx, q[1] - cz], m = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2], l = Math.hypot(...m) || 1; for (const [x, yy, z] of [[p[0] + a[0] * .06, 0, p[1] + a[1] * .06], [q[0] + e[0] * .06, 0, q[1] + e[1] * .06], [cx, up, cz]]) { P.push(x - VX, y + h + 1.5 + yy, z - VZ); N.push(m[0] / l * .6, .8, m[1] / l * .6); K.push(rc[0] * g, rc[1] * g, rc[2] * g); U.push(0, -9, id) } I.push(o, o + 1, o + 2) }
      } else {
        let F; try { F = T.ShapeUtils.triangulateShape(b.p.map(v2), []) } catch (e) { continue }
        for (const p of b.p) { P.push(p[0] - VX, y + h + 1.5, p[1] - VZ); N.push(0, 1, 0); K.push(rc[0] * g, rc[1] * g, rc[2] * g); U.push(0, -9, id) } for (const f of F) I.push(k + f[0], k + f[1], k + f[2]);
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(K, 3)); g.setAttribute('aU', new T.Float32BufferAttribute(U, 3)); g.setIndex(I);
    const m = far('attribute vec3 aC,aU;varying vec3 vC,vU,vN,vP;void main(){vC=aC;vU=aU;vN=normal;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      `varying vec3 vC,vU,vN,vP;void main(){vec3 n=normalize(vN);float d=max(dot(n,normalize(uS+vec3(0.,.12,0.))),0.),L=distance(vP,cameraPosition);vec3 a=vC;vec3 e=vec3(0.);
       if(vU.y>-5.){vec2 q=vec2(vU.x/3.1,vU.y/3.1),f=fract(q),c=floor(q);float aa=clamp(L/1500.,0.,1.);float w=smoothstep(.2,.26,f.x)*smoothstep(.8,.74,f.x)*smoothstep(.28,.34,f.y)*smoothstep(.86,.8,f.y)*step(0.,vU.y);
        float r=h21(c+vU.z*91.);w=mix(w,.32,aa);a=mix(a,vec3(.07,.065,.075),w*.86);e=vec3(1.,.55,.2)*w*step(.86,r)*(1.-aa*.4)*.85;a*=mix(.62,1.,smoothstep(-1.,5.,vU.y));a*=1.-.18*smoothstep(.93,.97,f.y)*(1.-aa);}
       vec3 c=a*(vec3(.30,.26,.36)*(.65+.35*n.y)+vec3(1.9,.92,.38)*d+vec3(.22,.12,.07))+e;gl_FragColor=vec4(air(c,vP,uS),1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
      }`);
    m.side = T.DoubleSide; const M = new T.Mesh(g, m); M.frustumCulled = false; sc.add(M);
    /* קרקע: גבהים אמיתיים, וצילום-על מצויר (כבישים, פארקים, חורשות) */
    const X0 = VX - 4300, Z0 = VZ - 2300, W = 4600, S = 2048, k = S / W, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), X = a => (a - X0) * k, Z = a => (a - Z0) * k;
    x.fillStyle = '#575239'; x.fillRect(0, 0, S, S); for (let i = 0; i < 9000; i++) { x.fillStyle = `hsla(${50 + rnd() * 45},${18 + rnd() * 18}%,${14 + rnd() * 20}%,.35)`; x.beginPath(); x.ellipse(rnd() * S, rnd() * S, 2 + rnd() * 13, 2 + rnd() * 9, rnd() * 3, 0, 7); x.fill() }
    const poly = p => { x.beginPath(); p.forEach((q, i) => i ? x.lineTo(X(q[0]), Z(q[1])) : x.moveTo(X(q[0]), Z(q[1]))) };
    const AC = { park: '#39451f', forest: '#232f17', meadow: '#5c5a34', pitch: '#3c5a26', parking: '#4b4844', construction: '#6e5c42' }; for (const a of C.areas) { if (!AC[a.t]) continue; poly(a.p); x.closePath(); x.fillStyle = AC[a.t]; x.fill() }
    x.lineCap = x.lineJoin = 'round'; for (const r of C.roads) { if ((r.w || 0) < 5) continue; poly(r.p); x.strokeStyle = '#4a4643'; x.lineWidth = Math.max(1.6, (r.w + 3) * k); x.stroke() }
    const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8; tx.userData.keep = true;
    const G = new T.PlaneGeometry(W, W, 230, 230).rotateX(-Math.PI / 2), gp = G.attributes.position, gu = G.attributes.uv; for (let i = 0; i < gp.count; i++) { const wx = X0 + W / 2 + gp.getX(i), wz = Z0 + W / 2 + gp.getZ(i); gu.setXY(i, (wx - X0) / W, 1 - (wz - Z0) / W); const dd = Math.hypot(wx - VX, wz - VZ); gp.setXYZ(i, wx - VX, dem(wx, wz) - y0 - (dd < 110 ? 14 : 0), wz - VZ) } G.computeVertexNormals();
    const gm = far('varying vec2 vV;varying vec3 vN,vP;void main(){vV=uv;vN=normal;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', `uniform sampler2D uM;varying vec2 vV;varying vec3 vN,vP;void main(){vec3 a=texture2D(uM,vV).rgb;a*=.75+.5*vn(vP.xz*.11);float d=max(dot(normalize(vN),uS),0.);vec3 c=a*(vec3(.42,.36,.42)+vec3(1.9,.95,.4)*(d*1.2+.16));gl_FragColor=vec4(air(c,vP,uS),1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
      }`, { uM: { value: tx } }); const GM = new T.Mesh(G, gm); GM.frustumCulled = false; sc.add(GM);
    /* רכס אופק עדין מאחורי העיר */
    /* עצים רחוקים: פיזור לפי פארקים, חורשות ושולי כבישים */
    const L = [], put = (wx, wz, s) => { const dx = wx - VX, dz = wz - VZ; if (dx > -45 || dx < -2700 || Math.abs(dz) > -dx * 1.35 + 60) return; L.push([dx, dem(wx, wz) - y0, dz, s]) };
    const pip = A.pip; for (const a of C.areas) { if (a.t !== 'park' && a.t !== 'forest' && a.t !== 'meadow') continue; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of a.p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]) } const n = Math.min(420, (x1 - x0) * (z1 - z0) / (a.t === 'forest' ? 45 : a.t === 'park' ? 130 : 700)); for (let i = 0; i < n; i++) { const wx = x0 + rnd() * (x1 - x0), wz = z0 + rnd() * (z1 - z0); if (pip(a.p, wx, wz)) put(wx, wz, 3 + rnd() * 3.4) } }
    for (const r of C.roads) { if ((r.w || 0) < 5) continue; for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = rnd() * 14; s < l; s += 11 + rnd() * 12) { const sd2 = rnd() < .5 ? -1 : 1, o = (r.w / 2 + 3.5 + rnd() * 5) * sd2, t = s / l; put(a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / l * o, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / l * o, 2.2 + rnd() * 2.6) } } }
    /* המדרון שמתחת לתצפית */ for (let i = 0; i < 1500; i++) { const d = 50 + Math.pow(rnd(), .8) * 420, a = (rnd() - .5) * 1.9; put(VX - Math.cos(a) * d, VZ + Math.sin(a) * d, 2.4 + rnd() * 3.2) }
    if (L.length > 9000) { for (let i = L.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0;[L[i], L[j]] = [L[j], L[i]] } L.length = 9000 }
    const tg = new T.IcosahedronGeometry(1, 1), tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) { const a = tp.getX(i), b = tp.getY(i), c = tp.getZ(i), q = 1 + .28 * Math.sin(a * 5 + b * 3) * Math.cos(c * 4 + b * 5); tp.setXYZ(i, a * q, b * q * .92 + .75, c * q) } tg.computeVertexNormals();
    const im = new T.InstancedMesh(tg, far('varying vec3 vN,vP;varying float vR,vY;void main(){vec4 w=instanceMatrix*vec4(position,1.);vN=normal;vP=w.xyz;vY=position.y;vR=fract(instanceMatrix[3].x*3.7+instanceMatrix[3].z*1.3);gl_Position=projectionMatrix*viewMatrix*w;}', `varying vec3 vN,vP;varying float vR,vY;void main(){float n=vn(vP.xz*1.6+vP.y*1.9);vec3 a=mix(vec3(.030,.062,.018),vec3(.085,.098,.028),vR)*(.6+n*.9)*(.45+.45*vY);vec3 N=normalize(vN+vec3(n-.5,0.,.5-n)*.9);float d=max(dot(N,uS),0.);vec3 V=normalize(vP-cameraPosition);float rim=pow(1.-abs(dot(N,V)),2.)*max(dot(V,uS),0.);vec3 c=a*(vec3(.55,.5,.62)+vec3(2.4,1.25,.45)*d)+vec3(.5,.24,.05)*rim*.16;gl_FragColor=vec4(air(c,vP,uS),1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
      }`), L.length); const o = new T.Object3D(); L.forEach((q, i) => { o.position.set(q[0], q[1], q[2]); o.rotation.y = q[3] * 9; o.scale.set(q[3], q[3] * (.9 + (q[3] % 1) * .4), q[3]); o.updateMatrix(); im.setMatrixAt(i, o.matrix) }); im.frustumCulled = false; sc.add(im);
  }

  /* הגבעה הקדמית */
  const noise = A.vnoise, gy = (x, z) => { const e = Math.max(0, -x - 3.2 - noise(z * .35 + 9, 2.2) * 2.4), side = Math.max(0, Math.abs(z) - 7); return (noise(x * .55 + 5, z * .55) - .5) * .34 * Math.min(1, Math.hypot(x, z + 1) / 2.6) - e * .16 - e * e * .055 + side * .05 };
  function near(sc) {
    const g = new T.PlaneGeometry(44, 44, 150, 150).rotateX(-Math.PI / 2), p = g.attributes.position, C = new Float32Array(p.count * 3), c = new T.Color(), d = new T.Color('#6b4f36'), gr = new T.Color('#4a4a26'), u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) - 9, z = p.getZ(i); p.setXYZ(i, x, gy(x, z), z); const tr = Math.abs(z + .95 + x * .25 + Math.sin(x * .5) * .5), k = Math.min(1, Math.max(0, (tr - .8 + (noise(x * 1.3, z * 1.3) - .5) * 1.6) / 1.4)); c.copy(d).multiplyScalar(.75 + noise(x * 2.4, z * 2.4) * .5).lerp(gr, k * .85); C[i * 3] = c.r; C[i * 3 + 1] = c.g; C[i * 3 + 2] = c.b; u.setXY(i, x, z) }
    g.setAttribute('color', new T.BufferAttribute(C, 3)); g.computeVertexNormals(); const m = new T.Mesh(g, A.dm('#fff', [.15, .8, 0, 0], [0, 0], { vertexColors: true })); m.receiveShadow = true; sc.add(m);
    const W = A.wildSet(), TR = A.treeSet(); let sd = 91; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647, o = new T.Object3D(), col = new T.Color();
    const inst = (geo, mat, L, sh) => { const q = new T.InstancedMesh(geo, mat, L.length); L.forEach((e, i) => { o.position.set(e[0], e[1], e[2]); o.rotation.set(e[5] || 0, e[4], e[6] || 0); o.scale.set(e[3] * (e[7] || 1), e[3] * (e[8] || 1), e[3]); o.updateMatrix(); q.setMatrixAt(i, o.matrix); q.setColorAt(i, col.set(e[9] || '#fff')) }); q.castShadow = !!sh; q.receiveShadow = true; q.frustumCulled = false; sc.add(q); return q };
    const S = []; for (const [x, z, s, y] of [[-1.6, 1.15, .62, .5], [.2, 2.0, .8, 1.9], [-2.6, 2.6, .9, 2.8], [1.6, 1.0, .42, .9], [-3.1, -.1, .5, 4], [-1.2, -3.0, .5, 5.2], [.9, -2.9, .34, 1.1], [-3.4, -2.2, .7, 2.2], [1.9, -2.4, .3, 3.3], [-.6, 3.7, 1.0, .2], [2.1, 2.5, .5, 2.6]]) S.push([x, gy(x, z) + s * .1, z, s, y, .1, .08, 1.25, .72]); for (let i = 0; i < 90; i++) { const x = 3 - r() * 9, z = (r() - .5) * 11, s = .03 + r() * r() * .14; S.push([x, gy(x, z) + s * .2, z, s, r() * 6, r(), r(), 1.2, .8]) } inst(W.rock, W.rm, S, true);
    const H = [], B = []; for (let i = 0; i < 900; i++) { const x = 3.6 - r() * 11, z = (r() - .5) * 17, tr = Math.abs(z + .95 + x * .25 + Math.sin(x * .5) * .5); if (tr < 1.25 + r() * .6) continue; const s = .35 + r() * .5; if (x > 1.6 && Math.abs(z) < 2.6) continue; H.push([x, gy(x, z), z, s, r() * 6, 0, 0, 1, .8 + r() * .5, r() < .5 ? '#c9c08a' : '#a8ad6a']) } inst(W.tall, W.m, H, true);
    for (let i = 0; i < 70; i++) { const a = r() < .5 ? -1 : 1, x = -.5 - r() * 7, z = a * (3.6 + r() * 6); B.push([x, gy(x, z) - .05, z, .5 + r() * .8, r() * 6, 0, 0, 1, 1, r() < .5 ? '#8c9455' : '#a39a55']) } inst(TR.bush, TR.m, B, true);
    /* עצים שממסגרים את התמונה ועצי המדרון */
    inst(TR.v[0].l || TR.v[0], TR.m, [[-1.2, -1.5, 6.6, 1.35, .6, 0, -.1, 1, 1, '#a99f63'], [-4.5, -3, 9.5, 1.5, 2.2, 0, 0, 1, 1, '#8f8f55']], true);
    inst(TR.v[1].l || TR.v[1], TR.m, [[-3.2, -2.2, -8.4, 1.25, 1.1, 0, .06, 1, 1, '#9a9556']], true);
    const FT = [[], [], []]; for (let i = 0; i < 90; i++) { const x = -12 - r() * 34, z = (r() - .5) * -x * 2.3; FT[r() * 3 | 0].push([x, -7.5 + x * .24 - r() * 1.5, z, 1 + r() * .6, r() * 6, 0, 0, 1, 1, r() < .4 ? '#8a8c50' : '#6f7a44']) } TR.f.forEach((f, i) => inst(f, TR.m, FT[i], false));
    /* שלט עץ "ראש העין" */
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const x = cv.getContext('2d'); wood(x, 512, 192, 3); x.fillStyle = 'rgba(240,226,200,.88)'; x.font = '700 92px Rubik, Heebo, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl'; x.fillText('ראש העין', 286, 100); x.beginPath(); x.arc(74, 82, 27, Math.PI * .85, Math.PI * 2.15); x.lineTo(74, 142); x.closePath(); x.fill(); x.fillStyle = '#4b3422'; x.beginPath(); x.arc(74, 82, 10, 0, 7); x.fill();
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const wm = new T.MeshStandardMaterial({ color: '#7d6552', roughness: .9 }), G = new T.Group(), bx = (w, h, dd, mt, X, Y, Z) => { const q = new T.Mesh(new T.BoxGeometry(w, h, dd), mt); q.position.set(X, Y, Z); q.castShadow = q.receiveShadow = true; G.add(q) }; const face = new T.MeshStandardMaterial({ map: t, roughness: .88, color: '#d8c8b8' });
    bx(1.5, .56, .05, [wm, wm, wm, wm, face, wm], 0, .78, 0); bx(.13, 1.35, .13, wm, -.72, .5, -.03); bx(.13, 1.35, .13, wm, .72, .5, -.03); G.position.set(-2.3, gy(-2.3, -2.75) + .05, -2.75); G.rotation.y = Math.PI / 2 - .2; G.scale.setScalar(.95); sc.add(G);
  }
  /* מרקם קרשים (משמש גם את כפתורי התפריט) */
  function wood(x, w, h, planks = 1, sd = 5) {
    const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647, ph = h / planks;
    for (let q = 0; q < planks; q++) { const y0 = q * ph, l = 23 + r() * 5; x.fillStyle = `hsl(${20 + r() * 5},${31 + r() * 8}%,${l}%)`; x.fillRect(0, y0, w, ph); x.save(); x.beginPath(); x.rect(0, y0, w, ph); x.clip();
      for (let i = 0; i < 130; i++) { const y = y0 + r() * ph, a = r() * 5; x.strokeStyle = r() < .55 ? `rgba(12,6,3,${.06 + r() * .22})` : `rgba(214,160,112,${.03 + r() * .1})`; x.lineWidth = .5 + r() * 1.8; x.beginPath(); x.moveTo(-5, y); for (let X = 0; X <= w; X += 40) x.lineTo(X, y + Math.sin(X * .011 + a) * 3 + (r() - .5) * 1.4); x.stroke() }
      for (let i = 0; i < 2 + r() * 2; i++) { const X = r() * w, Y = y0 + ph * (.25 + r() * .5); for (let k = 5; k > 0; k--) { x.strokeStyle = `rgba(14,7,3,${.16 + (5 - k) * .07})`; x.lineWidth = 1.3; x.beginPath(); x.ellipse(X, Y, k * 3.4, k * 1.9, 0, 0, 7); x.stroke() } }
      x.restore(); x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, y0 + ph - 2, w, 2); x.fillStyle = 'rgba(255,205,150,.13)'; x.fillRect(0, y0, w, 1.5) }
  }

  /* הרוכב של התפריט: קסדה כהה והדפס DROP MTB על הגב (לפי תמונת הייחוס) */
  function gear(rd) {
    const HB = rd.body; if (!HB) return; const logo = () => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 384; const x = cv.getContext('2d'); x.strokeStyle = x.fillStyle = '#efe9df'; x.lineWidth = 13; x.lineJoin = 'round'; x.beginPath(); x.moveTo(50, 218); x.lineTo(168, 96); x.lineTo(214, 146); x.lineTo(292, 40); x.lineTo(462, 218); x.stroke(); x.beginPath(); x.moveTo(292, 40); x.lineTo(244, 106); x.lineTo(276, 130); x.lineTo(300, 100); x.lineTo(330, 134); x.lineTo(352, 104); x.closePath(); x.fill(); x.font = '900 84px Rubik, sans-serif'; x.textAlign = 'center'; x.fillText('DROP MTB', 256, 304, 440); x.fillStyle = '#ffb31c'; x.fillRect(150, 332, 212, 9); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t };
    if (A.HU.ready) { const m = HB.m, g = A.HU.patch(HB.lods.get(0), m, { bone: 'chest', x: 0, y: m.J.neck[1] - .17, w: .25, h: .185, nx: 14, ny: 10, off: .005, back: 1 }); if (g) { const q = new T.Mesh(g, new T.MeshStandardMaterial({ map: logo(), transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 })); q.receiveShadow = true; HB.bones[2].add(q) } return }
    const C = A.PEO.c.rider, g = HB.mesh.geometry, c = g.attributes.color, P = g.attributes.position, J = C.m.J;
    for (let i = 0; i < C.nv; i++) { const t = C.c[i * 4]; if (t === 11 || t === 16) c.setXYZ(i, c.getX(i) * .1, c.getY(i) * .1, c.getZ(i) * .11) } c.needsUpdate = true;
    for (const M of [HB.mesh, HB.proxy]) { const ix = M.geometry.index, o = []; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); if (C.c[a * 4] !== 17) o.push(a, ix.getX(i + 1), ix.getX(i + 2)) } M.geometry.setIndex(o) } /* בלי תיק: רואים את ההדפס */
    const W = .25, Hh = .185, pg = new T.PlaneGeometry(W, Hh, 14, 10).rotateY(Math.PI), pp = pg.attributes.position, Y = 1.345; for (let i = 0; i < pp.count; i++) { const X = pp.getX(i), yy = Y + pp.getY(i); let z = 0, w = 0; for (let k = 0; k < C.nv; k++) { if (C.c[k * 4] !== 1) continue; const pz = P.getZ(k), dx = P.getX(k) - X, dy = P.getY(k) - yy, d = dx * dx + dy * dy; if (pz > -.02 || d > .004) continue; const q = Math.exp(-d / .0007); z += pz * q; w += q } pp.setZ(i, (w ? z / w : -.09) - .007) } pg.computeVertexNormals();
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 384; const x = cv.getContext('2d'); x.strokeStyle = x.fillStyle = '#efe9df'; x.lineWidth = 13; x.lineJoin = 'round'; x.beginPath(); x.moveTo(50, 218); x.lineTo(168, 96); x.lineTo(214, 146); x.lineTo(292, 40); x.lineTo(462, 218); x.stroke(); x.beginPath(); x.moveTo(292, 40); x.lineTo(244, 106); x.lineTo(276, 130); x.lineTo(300, 100); x.lineTo(330, 134); x.lineTo(352, 104); x.closePath(); x.fill(); x.font = '900 84px Rubik, sans-serif'; x.textAlign = 'center'; x.fillText('DROP MTB', 256, 304, 440); x.fillStyle = '#ffb31c'; x.fillRect(150, 332, 212, 9);
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const m = new T.Mesh(pg, new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2 })); m.position.set(-J[2][0], Y - J[2][1], -J[2][2]); HB.mesh.skeleton.bones[2].add(m);
  }
  let H = null;
  async function init() { const t0 = performance.now(), tm = window.__menuT = {}, tk = k => tm[k] = Math.round(performance.now() - t0);
    const cv = document.getElementById('heroCv'), r = A.newRenderer(cv), sc = new T.Scene(); r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); r.toneMappingExposure = 1.02;
    const cm = new T.PerspectiveCamera(36, 2, .1, 9000), sk = sky(7000); sc.add(sk);
    { const es = new T.Scene(); es.add(sky(10)); const pm = new T.PMREMGenerator(r); sc.environment = pm.fromScene(es, .02).texture; pm.dispose(); sc.environmentIntensity = .75 }
    sc.add(new T.HemisphereLight('#a79fc6', '#5a4230', 1.05)); const sun = new T.DirectionalLight('#ffab5e', 4.6); sun.position.copy(SUN).multiplyScalar(14); sun.position.y = 3.6; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const s = sun.shadow.camera; s.left = -8; s.right = 8; s.top = 5; s.bottom = -5; s.near = 1; s.far = 34; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sc.add(sun);
    /* מילוי עדין מהמצלמה, כדי שהרוכב לא יהיה צללית שחורה */ const fl = new T.DirectionalLight('#d9c6d4', 1.5); fl.position.set(8, 5, 3); sc.add(fl);
    H = { r, sc, cm, sk, sun, rig: null, bm: {}, cur: null, t: 0, last: 0, raf: 0, mx: 0, my: 0, px: 0, py: 0, ok: 0 }; api.H = H;
    await Promise.all([A.loadPeople(), A.ROCK.p, A.loadHands()].map(p => Promise.resolve(p).catch(() => { })));
    tk('assets'); near(sc); tk('near'); H.rig = new T.Group(); sc.add(H.rig); H.rd = A.HU.ready ? A.makeRider('#25262b', { ...A.LK.decode(A.MP ? A.MP.lk : '', '#25262b'), sync: 1, pack: 0, hand: 'grip', ...(A.MP && A.MP.lk ? {} : { h1: '#1b1c1f', h2: '#2d2f33', j2: '#1b1c20' }) }) : A.makeRider('#25262b'); H.rig.add(H.rd.group); try { gear(H.rd) } catch (e) { console.warn('menu gear', e) } tk('rider');
    try { const C = JSON.parse(await A.cityText()), E = C.elev, dem = (x, z) => { const fx = Math.min(E.nx - 1.001, Math.max(0, (x - E.x0) / (E.x1 - E.x0) * (E.nx - 1))), fz = Math.min(E.nz - 1.001, Math.max(0, (z - E.z0) / (E.z1 - E.z0) * (E.nz - 1))), i = fx | 0, j = fz | 0, a = fx - i, b = fz - j, n = E.nx, h = E.h; return (h[j * n + i] * (1 - a) + h[j * n + i + 1] * a) * (1 - b) + (h[(j + 1) * n + i] * (1 - a) + h[(j + 1) * n + i + 1] * a) * b }; await new Promise(q => setTimeout(q, 0)); city(C, sc, dem, dem(VX, VZ) + LIFT) } catch (e) { console.warn('menu city', e) }
    tk('city'); H.ok = 1; cv.classList.add('in');
  }
  const api = { wood, H: null, start() { if (!H && !api.p) api.p = init().catch(e => console.error('menu3d', e)); if (api.p) api.p.then(() => { if (H && !H.raf) { H.last = performance.now(); H.raf = requestAnimationFrame(frame) } }) } };
  addEventListener('pointermove', e => { if (H) { H.mx = e.clientX / innerWidth - .5; H.my = e.clientY / innerHeight - .5 } }, { passive: true });
  function frame(now) {
    if (!document.getElementById('hub').classList.contains('on')) { H.raf = 0; return }
    const dt = Math.min(.05, (now - H.last) / 1000); H.last = now; H.t += dt; draw(dt); H.raf = requestAnimationFrame(frame);
  }
  function draw(dt) {
    const cv = H.r.domElement, w = cv.clientWidth, h = cv.clientHeight; if (!w || !h || !H.rd) return;
    const pr = H.r.getPixelRatio(); if (cv.width !== Math.floor(w * pr) || cv.height !== Math.floor(h * pr)) H.r.setSize(w, h, false);
    const B = A.curBike(); if (H.cur !== B.id) { if (H.cur) H.rig.remove(H.bm[H.cur].group); H.bm[B.id] = H.bm[B.id] || A.makeBike(B); H.rig.add(H.bm[B.id].group); H.cur = B.id }
    const t = H.t, bm = H.bm[B.id], br = Math.sin(t * 1.25) * .006;
    bm.update({ spin: [.4, .4], crank: .35, whip: 0, steer: .12, C: A.curCond(), brake: 0 });
    const p = A.riderPose('', 0, .35, -.25, 1, 0); p.sh.x -= .1; p.sh.y += .06 + br; p.hd.x -= .1; p.hd.y += .07 + br * 1.3; p.yaw = Math.sin(t * .23) * .16 + Math.sin(t * .11 + 2) * .1; bm.grip(p, .12); H.rd.set(p);
    H.rig.position.set(-.15, gy(-.15, -.85) + .59, -.85); H.rig.rotation.set(-.13, Math.PI + .3, .02, 'YZX');
    const as = w / h, wide = as > 1; H.px += (H.mx - H.px) * Math.min(1, dt * 2.5); H.py += (H.my - H.py) * Math.min(1, dt * 2.5);
    H.cm.aspect = as; H.cm.fov = wide ? (as > 2.1 ? 32 : 36) : 50; const sx = wide ? 0 : .95;
    H.cm.position.set(4.75 + Math.sin(t * .09) * .08, 1.62 - H.py * .16 + Math.sin(t * .13) * .02, .1 - sx - H.px * .4); H.cm.lookAt(-6, 1.2 + (wide ? 0 : .15), .1 - sx - H.px * .15);
    if (!wide) H.cm.setViewOffset(w, h, 0, h * .0, w, h); else H.cm.clearViewOffset(); H.cm.updateProjectionMatrix(); H.sk.position.copy(H.cm.position); H.sk.material.uniforms.uT.value = t; if (A.WIND) A.WIND.value = t;
    H.r.render(H.sc, H.cm);
  }
  api.draw = draw; return api;
}
