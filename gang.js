/* החבורה: דמות תלת-ממד לכל אחד, לפי תמונות שהמשתמש שלח (התמונות עצמן לא נשמרות בפרויקט).
   מה שמשתנה: תסרוקת (שכבת שיער על הראש), צבע שיער ועור, משקפיים, שפם, חולצה, שעון ואוזניות.
   A = ה-API של המשחק. make(id) מחזיר דמות כמו makePerson, או null אם אין מראה לדמות. */
export default function (A) {
  const { THREE, clamp } = A, TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const hsh = (x, y, z) => { const q = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return q - Math.floor(q); };
  const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ss(0, 1, x - i), v = ss(0, 1, y - j), w = ss(0, 1, z - k), m = (a, b, t) => a + (b - a) * t; return m(m(m(hsh(i, j, k), hsh(i + 1, j, k), u), m(hsh(i, j + 1, k), hsh(i + 1, j + 1, k), u), v), m(m(hsh(i, j, k + 1), hsh(i + 1, j, k + 1), u), m(hsh(i, j + 1, k + 1), hsh(i + 1, j + 1, k + 1), u), v), w); };

  /* style: buzz=קצוץ, short=קצר עם פוני קטן, side=פוני מוסט הצידה, fringe=קערה עם פוני ישר, curly=תלתלים גבוהים, slick=קצר ומורם מקדימה */
  const LOOK = {
    noam:   { base: 'm2', old: 1, sc: .98, skin: '#b38a6c', hair: '#17110d', style: 'short', smile: .2, sh: '#16171a', pa: '#3a3d42', glasses: 1, stache: 1, watch: '#c8ccd0' },
    alon:   { base: 'm2', sc: .95, skin: '#dcbaa2', hair: '#5e4128', style: 'side', sh: '#34373c', pa: '#23262b', smile: .35 },
    amit:   { base: 'm3', sc: .97, skin: '#a8826a', hair: '#15100c', style: 'buzz', smile: .25, sh: '#1d4a30', pa: '#2a2f38' },
    nadav:  { base: 'm3', sc: .96, skin: '#cfa68e', hair: '#4a301c', style: 'curly', smile: 1, sh: '#8a9db0', pa: '#3a4658' },
    almog:  { base: 'm2', sc: .94, skin: '#d8b49e', hair: '#1f160f', style: 'fringe', smile: .2, sh: '#141517', pa: '#2a2d33', watch: '#0e0f10' },
    bongak: { base: 'm3', sc: .95, skin: '#a97f62', hair: '#24180f', style: 'slick', smile: .4, sh: '#e9e8e4', pa: '#1d2024', jersey: 1 },
  };

  /* עובי השיער (מטרים) בכל נקודה. y = גובה מעל העיניים, z = קדימה ממרכז הראש, ax = מרחק מהאמצע. skin = נקודה על המצח */
  const THICK = {
    buzz: (y, z, ax, skin) => skin ? -.01 : .0022,
    short: (y, z, ax, skin) => { const up = ss(.03, .1, y); if (skin) return z > .07 ? -.003 + .008 * ss(.044, .07, y) : -.01; return .004 + up * .011 - .002 * ss(.06, .08, ax) * (1 - up); },
    side: (y, z, ax, skin, x) => { const up = ss(.03, .1, y), line = .022 + .04 * ss(-.05, .06, x); if (skin) return z > .05 ? -.003 + .015 * ss(line - .004, line + .03, y) : -.01; return .009 + up * .02 + .006 * ss(.0, .08, z) * up; },
    fringe: (y, z, ax, skin) => { const up = ss(.02, .1, y); if (skin) return z > .05 ? -.003 + .016 * ss(.016, .04, y) : (y > -.012 ? .012 * ss(-.012, .01, y) : -.01); return .013 + up * .016 + .006 * ss(.055, .08, ax); },
    curly: (y, z, ax, skin, x) => { const up = ss(.045, .11, y); const lump = Math.pow(noise(x * 26 + 3, y * 26, z * 26), 1.5), l2 = noise(x * 60, y * 60 + 4, z * 60); if (skin) return z > .07 ? -.003 + (.016 + .014 * lump) * ss(.035, .07 - .015 * lump, y) : -.01; const side = ss(.068, .08, ax) * (1 - up); return .005 + up * (.014 + .026 * lump + .006 * l2) + (1 - side) * .005 - side * .002; },
    slick: (y, z, ax, skin) => { const up = ss(.04, .1, y), fr = ss(-.01, .09, z); if (skin) return -.01; return .003 + up * (.006 + .02 * fr * fr) - .0015 * ss(.065, .08, ax) * (1 - up); },
  };

  const CACHE = {};
  const build = (id, h) => {
    const L = LOOK[id], C = A.PEO.c[L.base], src = h.g.userData.baked.geometry, E = C.m.E, J4 = C.m.J[4], nv = C.nv, P0 = src.attributes.position.array, N0 = src.attributes.normal.array, SI = src.attributes.skinIndex.array, SW = src.attributes.skinWeight.array, I = src.index.array;
    const bone = new Uint8Array(nv); for (let i = 0; i < nv; i++) { let k = 0; for (let j = 1; j < 4; j++) if (SW[i * 4 + j] > SW[i * 4 + k]) k = j; bone[i] = SI[i * 4 + k]; }
    let my = 0, mz = 0, mn = 0; for (let i = 0; i < nv; i++) if (C.c[i * 4] === 0 && C.c[i * 4 + 3] > 120 && bone[i] === 4) { my += P0[i * 3 + 1]; mz = Math.max(mz, P0[i * 3 + 2]); mn++; } my /= mn || 1;
    /* פנים: צעירות יותר (לסת צרה, סנטר קצר, אף קטן, עיניים גדולות), חיוך לפי הדמות */
    const D = new Float32Array(P0), sm = L.smile || 0, yg = L.old ? .45 : 1;
    for (let i = 0; i < nv; i++) {
      if (bone[i] !== 4 && bone[i] !== 3) continue; const t = C.c[i * 4]; let x = D[i * 3], y = D[i * 3 + 1], z = D[i * 3 + 2]; const ax = Math.abs(x), dy = y - E[0];
      const low = ss(-.015, -.1, dy); x *= 1 - .075 * low * yg; y += .01 * ss(-.04, -.12, dy) * yg; z -= .006 * low * ss(.09, .16, z) * yg;
      if (ax < .022 && dy < .0 && dy > -.065 && z > .145) { const k = ss(.145, .178, z) * ss(.022, .006, ax) * yg; z -= .006 * k; x *= 1 - .1 * k; }
      { const ex = Math.sign(x) * .032, r = Math.hypot(x - ex, (y - E[0]) * 1.3, (z - .138) * .6), k = (t === 6 || t === 7) ? 1 : ss(.026, .01, r) * (t === 0 ? 1 : 0); if (k > 0 && z > .1) { const f = .1 * yg * k; x += (x - ex) * f; y += (y - E[0]) * f; z += (z - .138) * f * .5; } }
      if (sm && t !== 7 && t !== 6 && z > mz - .045) { const my2 = y - my, near = ss(.026, .008, Math.abs(my2)), cor = ss(.006, .024, ax) * ss(.04, .026, ax); y += sm * .009 * cor * near; z -= sm * .003 * cor * near; const ch = ss(.02, .036, ax) * ss(.06, .045, ax) * ss(-.005, .012, my2) * ss(.05, .03, my2); y += sm * .004 * ch; z += sm * .003 * ch; }
      D[i * 3] = x; D[i * 3 + 1] = y; D[i * 3 + 2] = z;
    }
    const th = THICK[L.style], jag = L.style === 'buzz' || L.style === 'slick' ? 0 : .009, hcx = (p, skin) => { const y = p.y - E[0] + (skin ? jag * (noise(p.x * 160, 1.5, p.z * 40) - .5) : 0), ax = Math.abs(p.x), v = th(y, p.z - E[1], ax, skin, p.x); /* ליד האוזניים השיער קצר */return skin ? v : v * (1 - .8 * ss(.055, .07, ax) * ss(.03, -.02, y)) - .0015 * ss(.06, .075, ax) * ss(.0, -.03, y); };
    const ok = k => bone[k] === 4 && (C.c[k * 4] === 5 || (C.c[k * 4] === 0 && D[k * 3 + 1] > E[0] - .03));
    let tri = []; for (let i = 0; i < I.length; i += 3) { const a = [I[i], I[i + 1], I[i + 2]]; if (!a.every(ok)) continue; tri.push(a.map(k => ({ p: V(D[k * 3], D[k * 3 + 1], D[k * 3 + 2]), n: V(N0[k * 3], N0[k * 3 + 1], N0[k * 3 + 2]), s: C.c[k * 4] === 0 ? 1 : 0 }))); }
    const mid = (a, b) => ({ p: a.p.clone().add(b.p).multiplyScalar(.5), n: a.n.clone().add(b.n).normalize(), s: (a.s + b.s) / 2 });
    for (let s = 0; s < 2; s++) { const o = []; for (const [a, b, c] of tri) { const d = mid(a, b), e = mid(b, c), f = mid(c, a); o.push([a, d, f], [d, b, e], [f, e, c], [d, e, f]); } tri = o; }
    const map = new Map(), pos = [], uv = [], ix = [];
    for (const t of tri) { const hh = t.map(q => q.h === undefined ? (q.h = hcx(q.p, q.s > .5)) : q.h); if (Math.max(...hh) < -.0015) continue; for (const q of t) { const k = `${q.p.x.toFixed(5)},${q.p.y.toFixed(5)},${q.p.z.toFixed(5)}`; let n = map.get(k); if (n === undefined) { n = pos.length / 3; map.set(k, n); const d = q.n.clone(); if (L.style === 'slick' || L.style === 'side') d.add(V(0, .25, -.1)).normalize(); const w = q.p.clone().addScaledVector(d, q.h); if (L.style === 'fringe' || L.style === 'side') { const dn = ss(.03, .08, q.p.y - E[0]) * ss(.04, .1, q.p.z - E[1]); w.y -= .006 * dn; } pos.push(w.x - J4[0], w.y - J4[1], w.z - J4[2]); uv.push(Math.atan2(q.p.x, q.p.z - E[1]) / TAU + .5, (q.p.y - E[0]) * 5); } ix.push(n); } }
    if (L.style === 'curly') { /* תלתלים: עשרות כדורים קטנים על השכבה, נותנים קו מתאר מתולתל */
      const q = rng(77), ball = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), bp = ball.attributes.position.array, n0 = pos.length / 3, nrm = new THREE.Vector3();
      for (let k = 0; k < 520; k++) { const j = q() * n0 | 0, px = pos[j * 3] + J4[0], py = pos[j * 3 + 1] + J4[1], pz = pos[j * 3 + 2] + J4[2]; if (py - E[0] < .03) continue; nrm.set(px, py - E[0] + .01, pz - E[1]).normalize(); const r = .0065 + q() * .0055, b0 = pos.length / 3; for (let m = 0; m < bp.length; m += 3) pos.push(px + nrm.x * r * .15 - J4[0] + bp[m] * r, py + nrm.y * r * .15 - J4[1] + bp[m + 1] * r * .85, pz + nrm.z * r * .15 - J4[2] + bp[m + 2] * r), uv.push(q(), q()); for (let m = 0; m < bp.length / 3; m++) ix.push(b0 + m); }
    }
    const hair = new THREE.BufferGeometry(); hair.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hair.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); hair.setIndex(ix); hair.computeVertexNormals(); hair.userData.keep = true;
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), q = rng(11 + id.length); x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 256);
    const curl = L.style === 'curly'; for (let i = 0; i < (curl ? 1600 : 2400); i++) { const a = q() * 256, b = q() * 256, g = q() * 255 | 0; x.strokeStyle = `rgba(${g},${g},${g},.5)`; x.lineWidth = 1 + q() * (curl ? 2.5 : 1); x.beginPath(); if (curl) x.arc(a, b, 2 + q() * 3, q() * TAU, q() * TAU + 4); else { x.moveTo(a, b); x.quadraticCurveTo(a + (q() - .5) * 8, b + 10, a + (q() - .5) * 8, b + 16 + q() * 14); } x.stroke(); }
    const bt = new THREE.CanvasTexture(c); bt.wrapS = bt.wrapT = THREE.RepeatWrapping; bt.repeat.set(curl ? 3 : 5, curl ? 1.5 : 2);
    const hm = new THREE.MeshStandardMaterial({ color: L.hair, roughness: curl ? .9 : .75, bumpMap: bt, bumpScale: curl ? 2.5 : 1.2, side: THREE.DoubleSide });
    return { hair, hm, my, mz, E, J: C.m.J, bone, pos: new THREE.BufferAttribute(D, 3) };
  };

  /* צבעים בגוף: שפם, חולצה עם פסים (החולצה של איתן) */
  const paint = (id, h, K, C) => {
    const L = LOOK[id], sm = h.g.userData.baked, col = sm.geometry.attributes.color, P = sm.geometry.attributes.position.array, N = sm.geometry.attributes.normal.array, J3 = C.m.J[3], hc = new THREE.Color(L.hair);
    for (let i = 0; i < C.nv; i++) {
      const t = C.c[i * 4], a = C.c[i * 4 + 2] / 255, x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], ax = Math.abs(x);
      if (L.stache && t === 0 && K.bone[i] === 4 && y > K.my + .003 && y < K.my + .022 && ax < .03 && z > K.mz - .03) { const k = .72 * ss(.03, .016, ax); col.setXYZ(i, col.getX(i) + (hc.r * a - col.getX(i)) * k, col.getY(i) + (hc.g * a - col.getY(i)) * k, col.getZ(i) + (hc.b * a - col.getZ(i)) * k); }
      if (t === 0 && K.bone[i] === 4 && z > .11 && ax > .01 && ax < .05) { const yb = K.E[0] + .021 - 8 * (ax - .03) * (ax - .03), k = .7 * ss(.0055, .002, Math.abs(y - yb)) * ss(.05, .04, ax) * ss(.01, .016, ax); if (k > 0) col.setXYZ(i, col.getX(i) + (hc.r * a - col.getX(i)) * k, col.getY(i) + (hc.g * a - col.getY(i)) * k, col.getZ(i) + (hc.b * a - col.getZ(i)) * k); }
      if (t === 7) col.setXYZ(i, .1 * a, .055 * a, .03 * a);
      if (L.jersey && t === 1) { const top = N[i * 3 + 1] > .35 && ax > .05 && y > J3[1] - .16, band = Math.abs(z - .005), cuff = (K.bone[i] === 5 || K.bone[i] === 11) && y < J3[1] - .2, neck = y > J3[1] - .025 && ax < .08; let c = null; if (top) c = band < .007 ? '#141416' : band < .016 ? '#b3202a' : null; if (cuff || neck) c = '#b3202a'; if (c) { const q = new THREE.Color(c); col.setXYZ(i, q.r * a, q.g * a, q.b * a); } }
    }
    col.needsUpdate = true;
  };

  /* ---------- מנוע הדמויות החדש (human.js): אותם אנשים, לפי אותן תמונות. k = מבנה גוף, wear = [פריט, צבע, צבע משני, {עיצוב}] ---------- */
  const TEE = (c, c2, de) => ['tee', c, c2 || '#17181b', { de: de || 0, loose: .08 }], JN = c => ['jeans', c], SH = (n, a, b) => ['shoe' + n, a, b || '#a5a49e'];
  const CAST = {
    /* מבוגרים */
    daniel: { k: { mN: .2, m: .8 }, skin: '#c6997c', hs: 'hair_short01', hair: '#3b281b', stub: 95, h: 1, sm: .1, f: { 'head-oval': .4, 'nose-scale-depth': .3, 'eye-bag': .35, 'chin-prominent': -.2 }, wear: [['polo', '#4f6f8a', '#2c394d', { loose: .04 }], JN('#33435a'), SH(3, '#4a3a2c', '#1d1a17')] },
    avigdor: { k: { mM: .62, mW: .22, m: .16 }, skin: '#b0805f', hs: 'buzz', hair: '#100d0b', beard: 1, h: 1.035, sm: -.4, f: { 'head-square': .5, 'chin-width': .5, 'chin-bones': .4, 'eyebrows-angle': -.5, 'nose-width3': .4, 'neck-scale-horiz': .3, 'forehead-nubian': .3 }, wear: [['jacket', '#17181b', '#2b2d31'], ['cargo', '#1b1d21'], SH(3, '#17181a', '#17181a')], idle: 'cross' },
    yigal: { k: { mO: .45, mW: .42, m: .13 }, old: 1, skin: '#bf9073', hs: 'hair_short04', hair: '#8b8780', hl: 1.15, stache: 1, stub: 40, h: .985, sm: -.3, f: { 'head-square': .4, 'head-age': .5, 'head-fat': .35, 'neck-double': .35, 'eye-bag': .5, 'mouth-angles': -.4, 'nose-volume': .35, 'eyebrows-angle': -.3 }, wear: [['shirt', '#5b1f24', '#17181b', { loose: .05 }], ['cargo', '#24262b'], SH(3, '#1d1a17', '#17181a')], idle: 'hips' },
    girl: { k: { d: 1 }, kid: 1, fem: 1, skin: '#d0a68b', hs: 'hair_ponytail01', hair: '#3b281b', h: 1.02, sm: .7, sl: 3, f: { 'head-round': .3, 'eye-scale': .3 }, wear: [['ftee', '#c4588c', '#b0afa8', { de: 3, loose: .06 }], ['jeans', '#46586f'], SH(0, '#b2b1ab', '#c4588c')] },
    cop: { k: { mM: .4, mW: .12, m: .48 }, skin: '#b98a6c', hs: 'hair_short04', hair: '#17110d', h: 1.01, sm: -.1, f: { 'head-rectangular': .4, 'chin-width': .3 }, wear: [['shirt', '#27406e', '#17181b', { loose: .04 }], ['cargo', '#1b2436'], SH(3, '#17181a', '#17181a')], cap: '#1b2436', idle: 'hips' },
    driver: { k: { mW: .5, mO: .3, m: .2 }, old: 1, skin: '#b0805f', hs: 'none', hair: '#4a4038', beard: 1, h: .99, sm: -.3, f: { 'head-round': .4, 'head-fat': .4, 'neck-double': .3, 'eye-bag': .4 }, wear: [['jacket', '#4a4034', '#2b2d30'], JN('#2b2f36'), SH(3, '#4a3a2c', '#1d1a17')] },
    dana: { k: { fS: .12, f: .88 }, fem: 1, skin: '#cda084', hs: 'hair_ponytail01', hair: '#2b1d14', specs: 'specs1', h: .965, sm: .6, sl: 3, f: { 'head-oval': .4, 'eye-scale': .2, 'cheek-bones': .3 }, wear: [['ftee', '#3f8f8a', '#17181b', { loose: .03 }], ['fjeans', '#33435a'], SH(0, '#b2b1ab', '#8d8f8e')] },
    moti: { k: { mO: .55, mW: .25, m: .2 }, old: 1, skin: '#bf9073', hs: 'hair_short04', hair: '#a09c95', hl: 1.15, stub: 110, specs: 'specs1', sc: '#5a5c60', h: .96, sm: .4, f: { 'head-age': .7, 'eye-bag': .5, 'nose-volume': .4, 'ear-scale': .5 }, wear: [['shirt', '#6b6f4a', '#17181b', { loose: .06 }], ['cargo', '#6d5f49'], SH(3, '#4a3a2c', '#1d1a17')], cap: '#8a8a84' },
    guy: { k: { mN: .3, mA: .3, m: .4 }, skin: '#96643f', sl: 5, hs: 'curls', hair: '#120d0a', h: 1, sm: .6, f: { 'head-oval': .4, 'mouth-lowerlip-volume': .4 }, wear: [TEE('#c45a1a', '#17181b', 3), ['mtbShorts', '#2b2d30', '#7d7f80', { de: 3 }], SH(0, '#2c4460', '#b2b1ab')] },
    ptr: { k: { mM: .45, mW: .2, m: .35 }, skin: '#a9754f', hs: 'buzz', hair: '#17110d', stub: 105, h: 1.02, sm: -.4, f: { 'head-square': .45, 'nose-hump': .5, 'eyebrows-angle': -.4 }, wear: [['jersey', '#8a5218', '#17181b', { de: 9, l: 7, loose: .1 }], ['cargo', '#1d2024', '#a9a8a2', { de: 9 }], SH(0, '#17181a')], idle: 'cross' },
    host: { k: { mM: .2, m: .8 }, skin: '#cda084', hs: 'hair_short01', hair: '#2b1d14', stub: 60, h: 1.01, sm: .8, f: { 'head-oval': .4, 'mouth-scale-horiz': .4 }, wear: [['jacket', '#2f6f8f', '#b0afa8', { de: 4 }], ['cargo', '#7d725c'], SH(1, '#b2b1ab', '#8d8f8e')] },
    supp: { k: { mO: .4, mW: .4, m: .2 }, old: 1, skin: '#b0805f', hs: 'none', hair: '#8b8780', beard: 1, h: .98, sm: .2, f: { 'head-round': .4, 'head-age': .5, 'nose-volume': .4 }, wear: [['polo', '#5d6b52', '#2b2d30', { loose: .07 }], ['cargo', '#4b4a3f'], SH(3, '#5a4a38', '#1d1a17')], specs: 'specs0' },
    ff: { k: { mM: .5, m: .5 }, skin: '#b98a6c', hs: 'hair_short04', hair: '#2b1d14', stub: 50, h: 1.02, sm: .2, f: { 'head-rectangular': .4, 'chin-width': .35 }, wear: [['jacket', '#1e242d', '#a8962a', { de: 3 }], ['cargo', '#1e242d', '#a8962a', { de: 3 }], SH(3, '#17181a', '#17181a')] },
    roi: { k: { mN: .25, m: .75 }, skin: '#a9805f', hs: 'hair_short02', hair: '#2b1d14', stub: 70, h: .995, sm: .5, f: { 'head-oval': .4, 'nose-scale-depth': .2 }, wear: [TEE('#2a5db0', '#b0afa8', 3), ['mtbShorts', '#3b3a33', '#17181a', { de: 3 }], SH(2, '#7a7f85', '#b0afa9')] },
    rival: { k: { mM: .3, m: .7 }, skin: '#a9805f', hs: 'hair_short01', hair: '#17110d', stub: 40, h: 1, sm: .1, f: { 'head-triangular': .3 }, wear: [['jersey', '#1b8a7c', '#17181b', { de: 1, l: 7, loose: .07 }], ['mtbShorts', '#1d2024', '#1b8a7c', { de: 1 }], SH(0, '#1d1e20', '#7d7a70')] } };
  /* בריונים: שמונה אנשים שונים לגמרי */
  const THUG = [
    { k: { mM: .5, mW: .2, m: .3 }, skin: '#b98a6c', hs: 'buzz', hair: '#100d0b', beard: 1, wear: [['jersey', '#6a1c1c', '#a9a8a2', { de: 9, l: 7, loose: .1 }], ['cargo', '#22252a', '#a9a8a2', { de: 9 }], SH(0, '#1b1c1e')] },
    { k: { mW: .6, mM: .2, m: .2 }, skin: '#8c5a3e', hs: 'none', hair: '#17110d', beard: 1, wear: [TEE('#4b5a32', '#17181b'), ['cargo', '#3a3a36'], SH(3, '#4a3a2c', '#1d1a17')] },
    { k: { mN: .4, m: .6 }, skin: '#cda084', hs: 'hair_short01', hair: '#5a4230', stub: 60, wear: [['jacket', '#6b6d6c', '#2b2d30'], JN('#1d2a44'), SH(1, '#b2b1ab', '#8d8f8e')] },
    { k: { mM: .35, m: .65 }, skin: '#a87252', hs: 'hair_short04', hair: '#2b1d14', stub: 110, cap: '#17181b', wear: [['jacket', '#1d2b4a', '#17181b', { de: 4 }], ['cargo', '#5a4a38'], SH(0, '#8d8f8e')] },
    { k: { mA: .5, mM: .3, m: .2 }, skin: '#6b4028', sl: 5, hs: 'buzz', hair: '#100d0b', stub: 60, wear: [TEE('#a84c18', '#17181b', 3), ['mtbShorts', '#17181a', '#7d7f80', { de: 3 }], SH(0, '#17181a')] },
    { k: { mO: .4, mM: .35, m: .25 }, old: 1, skin: '#a8765a', hs: 'hair_short04', hair: '#8b8780', stache: 1, stub: 90, wear: [['polo', '#3b2a1f', '#17181b', { loose: .05 }], ['cargo', '#4a4f57'], SH(3, '#1d1a17', '#17181a')] },
    { k: { mM: .15, mN: .2, m: .65 }, skin: '#b98a6c', hs: 'hair_ponytail01', hair: '#3b281b', beard: 1, wear: [TEE('#a9a8a0', '#17181b', 2), JN('#26282c'), SH(1, '#1b1c1e')] },
    { k: { mM: .6, m: .4 }, skin: '#c29273', hs: 'none', hair: '#17110d', stub: 100, wear: [['jersey', '#4c2440', '#a9a8a2', { de: 9, l: 7, loose: .1 }], ['cargo', '#2f3b2a'], SH(0, '#b2b1ab')] }];
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 99991; return h; };
  const watch = (h, c) => { const m = h.m, a = m.rest.faL, w = m.rest.hdL, d = V(w[0] - a[0], w[1] - a[1], w[2] - a[2]), n = d.clone().normalize(), g = new THREE.CylinderGeometry(.0275, .0265, .016, 20, 1, true), b = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#141416', roughness: .7, side: THREE.DoubleSide })), f = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, .008, 20), new THREE.MeshStandardMaterial({ color: c, roughness: .3, metalness: .7 })); b.quaternion.setFromUnitVectors(V(0, 1, 0), n); b.position.copy(d).addScaledVector(n, -.028); f.rotation.z = Math.PI / 2; f.position.set(.027, 0, 0); b.add(f); b.castShadow = false; b.scale.z = .84; h.bn.faL.add(b); };
  const mk = (o, id, seed, sync) => { const R = rng(hash(id) + seed * 977 + 3); for (let i = 0; i < 3; i++) R(); const f = A.HU.faceOf(R, o.f ? .45 : 1, { old: o.old }); for (const n in o.f || {}) { if (/^head-(oval|square|round|triang|invert|rect|diamond)/.test(n)) for (const q in f) if (/^head-(oval|square|round|triang|invert|rect|diamond)/.test(q)) delete f[q]; } Object.assign(f, o.f); const h = A.HU.human(A.LK.spec({ ...o, f, iris: o.iris || '#33200f' }), { R, sync }); h.mood = (o.sm || 0) * .8; h.clip.sm = .1; h.idle0 = o.idle; h.gang = id; if (o.watch) watch(h, o.watch); return h; };
  const cast = (id, seed = 0, sync) => { if (LOOK[id] || !A.HU || !A.HU.ready) return null; const o = id === 'thug' ? THUG[seed % THUG.length] : CAST[id]; return o ? mk(o, id, id === 'thug' ? seed : 0, sync) : null; };
  /* הרוכבים של הסיפור: אותם אנשים עם ציוד. החבורה עצמה (LOOK) נשארת בדמויות הקודמות, לבקשת המשתמש: ride מחזיר 'old' */
  const RIDE = {
    avigdor: { helmet: 'full', hd: 0, h1: '#17181a', h2: '#6a1c1c', eye: 'goggles', lens: '#2a2d30', gs: '#17181a', jc: '#1b1c20', j2: '#6a1c1c', jd: 6, bot: 'pants', p1: '#141518', p2: '#6a1c1c', glove: '#17181a', pack: 0, spine: 1 }, daniel: { helmet: 'full', hd: 0, h1: '#33506b', eye: 'goggles', lens: '#2a2d30', top: 'jersey', jd: 0, bot: 'pants', p1: '#33435a', pack: 1 } };
  const ride = (id, jc, seed = 0) => { if (LOOK[id]) return 'old'; const c = CAST[id], r = RIDE[id]; if (!r) return { ...A.LK.mtb(hash(String(id)) % 500 + seed, jc), hand: 'brake' }; const R = rng(hash(id) + 3), f = c && c.f ? { ...A.HU.faceOf(R, .3), ...c.f } : A.HU.faceOf(R, .6); return { jc, body: c ? { ...c.k } : undefined, skin: c && c.skin, hair: c && c.hair, hs: c && c.hs === 'none' ? 'buzz' : c && c.hs, beard: c && c.beard, stache: c && c.stache, stub: c && c.stub || 0, face: f, sty: hash(id), glove: '#18181b', ...r, hand: 'brake' }; };

  const make = id => {
    const L = LOOK[id]; if (!L || !A.PEO.ready) return null; const C = A.PEO.c[L.base];
    const h = A.makePerson(rng(900 + id.charCodeAt(0) * 7), false, { old: 1, id: L.base, sh: L.sh, pa: L.pa, skin: L.skin, hair: L.hair, so: '#2a2c30' }); if (!h || !h.human) return h;
    const K = CACHE[id] || (CACHE[id] = build(id, h)), hd = h.bn.head, J = K.J, B = A.PEO.bones, jp = n => J[B.indexOf(n)];
    h.g.scale.setScalar(L.sc); paint(id, h, K, C); h.g.userData.lod = null;
    { const sm = h.g.userData.baked, o = sm.geometry, g = new THREE.BufferGeometry(); for (const k in o.attributes) g.setAttribute(k, o.attributes[k]); g.setAttribute('position', K.pos); g.setIndex(o.index); g.boundingSphere = o.boundingSphere.clone(); g.userData.keep = true; sm.geometry = g; }
    const put = (par, g, m, p, j) => { const q = new THREE.Mesh(g, m); q.castShadow = true; q.receiveShadow = true; if (p) q.position.set(p[0] - j[0], p[1] - j[1], p[2] - j[2]); par.add(q); return q; };
    put(hd, K.hair, K.hm);
    const E = K.E, J4 = J[4];
    if (L.glasses) {
      const fm = new THREE.MeshStandardMaterial({ color: '#0d0d0f', roughness: .35 }), lm = new THREE.MeshStandardMaterial({ color: '#cfd8dc', roughness: .05, metalness: .2, transparent: true, opacity: .18 });
      const rr = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); return s; };
      const ring = rr(.0255, .0175, .008); ring.holes.push(rr(.0215, .0135, .006)); const fg = new THREE.ExtrudeGeometry(ring, { depth: .004, bevelEnabled: false }), lg = new THREE.ShapeGeometry(rr(.0215, .0135, .006));
      const gz = E[1] + .118, gy = E[0] + .003; for (const s of [-1, 1]) { const f = put(hd, fg, fm, [s * .033, gy, gz], J4); f.rotation.y = s * .12; const l = put(hd, lg, lm, [s * .033, gy, gz + .002], J4); l.rotation.y = s * .12; l.castShadow = false; const tp = put(hd, new THREE.BoxGeometry(.003, .004, .1), fm, [s * .0645, gy + .006, gz - .05], J4); tp.rotation.y = s * .1; }
      put(hd, new THREE.BoxGeometry(.016, .003, .004), fm, [0, gy + .007, gz + .002], J4);
    }
    if (L.watch) { const fa = jp('faL'), w = jp('hdL'), p = [fa[0] + (w[0] - fa[0]) * .88, fa[1] + (w[1] - fa[1]) * .88, fa[2] + (w[2] - fa[2]) * .88], m = new THREE.MeshStandardMaterial({ color: L.watch, roughness: .3, metalness: L.watch === '#c8ccd0' ? .9 : .1 }); const g = put(h.bn.faL, new THREE.CylinderGeometry(.03, .03, .022, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#111', roughness: .6, side: THREE.DoubleSide }), p, fa); g.lookAt(g.position.clone().add(V(w[0] - fa[0], w[1] - fa[1], w[2] - fa[2]))); g.rotateX(Math.PI / 2); const d = put(h.bn.faL, new THREE.CylinderGeometry(.019, .019, .008, 20), m, p, fa); d.position.x -= .028; d.rotation.z = Math.PI / 2; }
    h.gang = id; return h;
  };
  return { make, cast, ride, has: id => !!LOOK[id] && !!A.PEO.ready, LOOK, CAST, THUG };
}
