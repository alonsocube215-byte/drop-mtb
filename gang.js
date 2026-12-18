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

  const make = id => {
    const L = LOOK[id]; if (!L || !A.PEO.ready) return null; const C = A.PEO.c[L.base];
    const h = A.makePerson(rng(900 + id.charCodeAt(0) * 7), false, { id: L.base, sh: L.sh, pa: L.pa, skin: L.skin, hair: L.hair, so: '#2a2c30' }); if (!h || !h.human) return h;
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
  return { make, has: id => !!LOOK[id] && !!A.PEO.ready, LOOK };
}
