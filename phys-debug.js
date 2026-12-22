/* phys-debug.js – תצוגת פיזיקה למפתחים בלבד. נטען רק ב-localhost, עם ?dev=1 או localStorage drop-phys='1'. F9 מדליק ומכבה.
   בעולם: מרכז המסה, נקודות המגע וכוח הצמיג, מהירות, כיוון האופניים, קו הנחיתה הצפוי, אבנים ושורשים שהגלגל מרגיש. בצד: מהלך בולמים, עומס, אחיזה, הטיה, איזון ופגיעה אחרונה */
export default (A, PHY) => {
  const { THREE } = A, V = (x, y, z) => new THREE.Vector3(x, y, z); let on = false, box, grp = null, T = null, hist = [], last = { t: 0, s: '–' }, tk = 0;
  const css = 'position:fixed;left:8px;top:64px;z-index:60;width:318px;direction:ltr;text-align:left;font:11px/1.45 ui-monospace,Consolas,monospace;color:#dfe8f0;background:rgba(8,12,18,.82);padding:8px 10px;border-radius:6px;pointer-events:none;white-space:pre';
  const line = (col, w = 1) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, depthTest: false, transparent: true })); l.frustumCulled = false; l.renderOrder = 50; return l; };
  const ball = (r, col) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), new THREE.MeshBasicMaterial({ color: col, depthTest: false, transparent: true, opacity: .85 })); m.renderOrder = 51; m.frustumCulled = false; return m; };
  const build = sc => { grp = new THREE.Group(); grp.userData.dyn = 1; T = { com: ball(.055, '#ffd23c'), comG: line('#ffd23c'), cF: ball(.04, '#3cff8a'), cR: ball(.04, '#3cff8a'), nF: line('#3cff8a'), nR: line('#3cff8a'), lF: line('#ff5ad1'), lR: line('#ff5ad1'), vel: line('#4aa8ff'), hd: line('#ffffff'), land: ball(.12, '#ff8a3c'), gr: line('#ff8a3c'), near: [] }; for (const k in T) if (k !== 'near') grp.add(T[k]); for (let i = 0; i < 12; i++) { const b = ball(.05, '#b48cff'); T.near.push(b); grp.add(b); } sc.add(grp); };
  const set = (l, a, b) => { const p = l.geometry.attributes.position; p.setXYZ(0, a.x, a.y, a.z); p.setXYZ(1, b.x, b.y, b.z); p.needsUpdate = true; };
  const bar = (v, n = 18) => { const k = Math.round(Math.max(0, Math.min(1, v)) * n); return '█'.repeat(k) + '·'.repeat(n - k); };
  const f = (v, n = 2) => (v >= 0 ? ' ' : '') + (+v || 0).toFixed(n);
  const toggle = v => { on = v === undefined ? !on : v; if (!box) { box = document.createElement('div'); box.id = 'physDbg'; box.style.cssText = css; document.body.appendChild(box); } box.style.display = on ? 'block' : 'none'; if (grp) grp.visible = on; };
  addEventListener('keydown', e => { if (e.key === 'F9') { e.preventDefault(); toggle(); } });
  const frame = o => {
    if (!on || !o || !o.rb || !o.sus) return; const W = o.W; if (!grp || grp.parent !== W.scene) build(W.scene); grp.visible = true;
    const d = A.fw(o.psi), rx = -d.z, rz = d.x, S = o.sus, F = o.cF, R = o.cR, rig = W.rig, HB = PHY.HW, k = .05;
    const pt = (s, c) => { const x = o.x + d.x * s, z = o.z + d.z * s; return V(x, (o.ground ? A.owH(x, z) : o.y + s * Math.sin(o.a)) + c.b, z); };
    const a = pt(HB, F), b = pt(-HB, R), up = V(0, 1, 0), com = rig.localToWorld(V(o.rb.x * .75 + o.leanS * .1, PHY.HC - .556 + o.rb.y * .7, o.rb.z * .75));
    T.com.position.copy(com); set(T.comG, com, V(com.x, A.owH(com.x, com.z), com.z)); T.cF.position.copy(a); T.cR.position.copy(b); const act = (e, w) => o.ground && !o.dead && !w; T.cF.material.color.set(act(0, o.wa > .02) ? F.hit ? '#b48cff' : '#3cff8a' : '#666'); T.cR.material.color.set(act(0, o.wa < -.02) ? R.hit ? '#b48cff' : '#3cff8a' : '#666');
    set(T.nF, a, a.clone().addScaledVector(up, S.F.N * k * 1.6)); set(T.nR, b, b.clone().addScaledVector(up, S.R.N * k * 1.6)); set(T.lF, a, V(a.x + rx * (o.yF || 0) * k * 1.6, a.y, a.z + rz * (o.yF || 0) * k * 1.6)); set(T.lR, b, V(b.x + rx * (o.yR || 0) * k * 1.6, b.y, b.z + rz * (o.yR || 0) * k * 1.6));
    const v = o.ground ? o.v : o.vh, c0 = V(o.x, o.y + .12, o.z); set(T.vel, c0, V(o.x + (d.x * v + rx * o.u) * .22, o.y + .12 + (o.ground ? v * Math.sin(o.slope) : o.vy) * .22, o.z + (d.z * v + rz * o.u) * .22)); set(T.hd, c0, V(o.x + d.x * 1.5, o.y + .12, o.z + d.z * 1.5));
    const L = !o.ground && o.ld; T.land.visible = T.gr.visible = !!L; if (L) { const y = A.owH(L.x, L.z); T.land.position.set(L.x, y, L.z); set(T.gr, c0, V(L.x, y, L.z)); }
    const nr = o.near || []; T.near.forEach((m, i) => { const q = nr[i]; m.visible = !!q; if (q) { if (q.k === 'rock') m.position.set(q.x, A.owH(q.x, q.z) + q.h, q.z); else m.position.set(q.x + q.cx * q.L * .5, A.owH(q.x + q.cx * q.L * .5, q.z + q.cz * q.L * .5) + .05, q.z + q.cz * q.L * .5); } });
    if (o.landFx > 0 || o.slap > 0) last = { t: o.t, s: `${o.landFx > 0 ? 'landing' : 'slap'} ${f(o.landFx > 0 ? o.landFx * 6 : o.slap / .16, 1)} m/s  F${f(S.F.hit, 1)} R${f(S.R.hit, 1)}  wa${f(o.wa)}` };
    hist.push([S.F.s / S.F.T, S.R.s / S.R.T]); if (hist.length > 34) hist.shift();
    const g = o.sus.F, h = o.sus.R, sp = i => hist.map(q => '▁▂▃▄▅▆▇█'[Math.max(0, Math.min(7, q[i] * 8 | 0))]).join(''), deg = r => f(r * 57.3, 0) + '°', use = (y, c, N) => Math.abs(y || 0) / Math.max(.4, c.m.mu * N);
    if (++tk % 3 === 0 || !box.textContent) box.textContent = `PHYSICS  ${o.dead ? 'CRASH ' + o.crType : o.ground ? o.wa > .02 ? 'REAR WHEEL' : o.wa < -.02 ? 'FRONT WHEEL' : 'GROUND' : 'AIR ' + f(o.airT) + 's'}   ${Math.round(1 / PHY.H)}Hz\n` +
      `v ${f(v, 1)} m/s (${Math.round(Math.abs(v) * 3.6)} km/h)  side ${f(o.u)}  up ${f(o.ground ? v * Math.sin(o.slope) : o.vy)}\n` +
      `lean ${deg(o.ph)}  steer ${deg(o.del)}  yaw ${f(o.ground ? o.r : o.yr)}/s\nslope ${deg(o.slope)}  bank ${deg(o.bank)}  pitch ${deg(o.a)}\n` +
      `ground F ${F.m.name}${F.hit ? '*' : ''} μ${F.m.mu.toFixed(2)}  R ${R.m.name}${R.hit ? '*' : ''} μ${R.m.mu.toFixed(2)}\n` +
      `fork  ${bar(g.s / g.T)} ${f(g.s * 1000, 0)}/${g.T * 1000 | 0}mm\n      ${sp(0)}\nrear  ${bar(h.s / h.T)} ${f(h.s * 1000, 0)}/${h.T * 1000 | 0}mm\n      ${sp(1)}\n` +
      `load  F ${f(g.N, 1)}  R ${f(h.N, 1)} m/s²\ngrip  F ${bar(use(o.yF, F, g.N), 10)}  R ${bar(use(o.yR, R, h.N), 10)}\n` +
      `slip ${f(o.slip)}  lock ${f(o.skid)}  spin ${f(o.wsp)}\nstab  ${bar(o.bal, 12)} wobble ${f(o.wob)} demand ${f(o.dm)}\n` +
      `rider x${f(o.rb.x)} y${f(o.rb.y)} z${f(o.rb.z)}  rough ${f(o.rgh)}\nimpact: ${last.s} (${f(o.t - last.t, 1)}s)`;
  };
  return { frame, toggle, get on() { return on; } };
};
