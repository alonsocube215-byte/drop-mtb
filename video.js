/* הורדת וידאו: מצייר את הקטע המסומן מחדש, פריים אחרי פריים (לא בזמן אמת, ולכן חלק גם במחשב איטי), מקודד ל-H.264 ב-WebCodecs
   ואורז לקובץ MP4 רגיל. הסאונד = אותם צלילים של המשחק, מחושבים לתוך הקובץ ב-OfflineAudioContext, בלי להשמיע כלום ברמקולים. בלי ספריות. */

/* ================= אריזת MP4 ================= */
const cat = L => { let n = 0; for (const a of L) n += a.length; const o = new Uint8Array(n); n = 0; for (const a of L) { o.set(a, n); n += a.length; } return o; };
const U = (b, ...v) => { const o = new Uint8Array(b * v.length); v.forEach((x, i) => { for (let k = b - 1; k >= 0; k--) { o[i * b + k] = x & 255; x = Math.floor(x / 256); } }); return o; }, u8 = (...v) => U(1, ...v), u16 = (...v) => U(2, ...v), u32 = (...v) => U(4, ...v), str = s => Uint8Array.from(s, c => c.charCodeAt(0));
const box = (t, ...p) => { const b = cat(p); return cat([u32(b.length + 8), str(t), b]); }, full = (t, v, f, ...p) => box(t, u8(v, f >> 16, f >> 8, f), ...p), i32 = v => u32(v < 0 ? v + 4294967296 : v);
const runs = a => { const o = []; for (const v of a) { const l = o[o.length - 1]; if (l && l[1] === v) l[0]++; else o.push([1, v]); } return o; }, MX = u32(65536, 0, 0, 0, 65536, 0, 0, 0, 1073741824), CLR = { bt709: [1, 1, 1], bt470bg: [5, 6, 5], smpte170m: [6, 6, 6], bt2020: [9, 14, 9] };
/* כל רצועה: {v:1|0, ts, dur (של דגימה), S:[{b,key,off}], entry, W, H, skip} ; off = הזזה של זמן ההצגה מול הפענוח */
export function mp4(T, sec) {
  const G = []; /* מקטעים של חצי שנייה לסירוגין, כדי שהקובץ יתנגן תוך כדי הורדה */const n = T.map(() => 0); for (let t = .5; T.some((k, i) => n[i] < k.S.length); t += .5) T.forEach((k, i) => { const a = n[i]; while (n[i] < k.S.length && (n[i] * k.dur) / k.ts < t) n[i]++; if (n[i] > a) G.push([i, a, n[i]]); });
  const ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41')), moov = base => {
    let at = base; const C = T.map(() => []); for (const [i, a, b] of G) { C[i].push([at, b - a]); for (let k = a; k < b; k++) at += T[i].S[k].b.length; } const ms = Math.round(sec * 1000);
    return [box('moov', full('mvhd', 0, 0, u32(0, 0, 1000, ms), u32(65536), u16(256, 0), u32(0, 0), MX, u32(0, 0, 0, 0, 0, 0), u32(T.length + 1)), ...T.map((k, i) => {
      const N = k.S.length, c = C[i], keys = k.S.map((s, j) => s.key ? j + 1 : 0).filter(Boolean), off = k.S.some(s => s.off), mn = off ? Math.min(...k.S.map(s => s.off)) : 0, st = []; c.forEach((q, j) => { if (!st.length || st[st.length - 1][1] !== q[1]) st.push([j + 1, q[1]]); });
      return box('trak', full('tkhd', 0, 3, u32(0, 0, i + 1, 0, ms, 0, 0), u16(0, 0, k.v ? 0 : 256, 0), MX, u32((k.W || 0) * 65536, (k.H || 0) * 65536)), box('edts', full('elst', 0, 0, u32(1, ms, k.skip || (off ? -mn : 0), 65536))),
        box('mdia', full('mdhd', 0, 0, u32(0, 0, k.ts, N * k.dur), u16(21956, 0)), full('hdlr', 0, 0, u32(0), str(k.v ? 'vide' : 'soun'), u32(0, 0, 0), str('DROP MTB\0')),
          box('minf', k.v ? full('vmhd', 0, 1, u16(0, 0, 0, 0)) : full('smhd', 0, 0, u16(0, 0)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
            box('stbl', full('stsd', 0, 0, u32(1), k.entry), full('stts', 0, 0, u32(1, N, k.dur)), ...(keys.length < N ? [full('stss', 0, 0, u32(keys.length, ...keys))] : []), ...(off ? [(r => full('ctts', 0, 0, u32(r.length), ...r.map(q => u32(q[0], q[1]))))(runs(k.S.map(s => s.off - mn)))] : []),
              full('stsc', 0, 0, u32(st.length), ...st.map(q => u32(q[0], q[1], 1))), full('stsz', 0, 0, u32(0, N, ...k.S.map(s => s.b.length))), full('stco', 0, 0, u32(c.length, ...c.map(q => q[0]))))))); })), at];
  };
  const len = moov(0)[0].length, base = ftyp.length + len + 8, [mv, end] = moov(base), O = [ftyp, mv, u32(end - base + 8), str('mdat')]; for (const [i, a, b] of G) for (let k = a; k < b; k++) O.push(T[i].S[k].b); return new Blob(O, { type: 'video/mp4' });
}
const avc1 = (W, H, d, cs) => { const c = cs && CLR[cs.matrix] || CLR.bt709; return box('avc1', u8(0, 0, 0, 0, 0, 0), u16(1, 0, 0), u32(0, 0, 0), u16(W, H), u32(4718592, 4718592, 0), u16(1), new Uint8Array(32), u16(24, 65535), box('avcC', d), box('colr', str('nclx'), u16(cs && CLR[cs.primaries] ? CLR[cs.primaries][0] : c[0], cs && cs.transfer === 'iec61966-2-1' ? 13 : c[1], c[2]), u8(cs && cs.fullRange ? 128 : 0)), box('pasp', u32(1, 1))); };
const mp4a = (sr, ch, d, br) => { const ds = (t, ...p) => { const b = cat(p); return cat([u8(t, 128, 128, 128, b.length), b]); }; return box('mp4a', u8(0, 0, 0, 0, 0, 0), u16(1), u32(0, 0), u16(ch, 16, 0, 0), u32(sr * 65536), full('esds', 0, 0, ds(3, u16(1), u8(0), ds(4, u8(64, 21, 0, 0, 0), u32(br, br), ds(5, d)), ds(6, u8(2))))); };

export default function videoKit(X) {
  const { A, P, ST } = X, { clamp } = A, KEY = 'drop-vid';
  const F = { asp: innerWidth < innerHeight ? '9:16' : '16:9', q: X.weak ? '720' : '1080', fps: X.weak ? 30 : 60, snd: 1 }, ASP = { '16:9': [16, 9], '9:16': [9, 16], '1:1': [1, 1] }, QN = { 720: '720p', 1080: '1080p', 2160: '4K' };
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); if (ASP[s.asp]) F.asp = s.asp; if (QN[s.q]) F.q = String(s.q); if (s.fps === 30 || s.fps === 60) F.fps = s.fps; if (s.snd === 0 || s.snd === 1) F.snd = s.snd; } catch (e) { }
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(F)); } catch (e) { } };
  const dims = () => { const [a, b] = ASP[F.asp], s = +F.q; return a >= b ? [Math.round(s * a / b / 2) * 2, s] : [s, Math.round(s * b / a / 2) * 2]; };
  const rate = (W, H, fps) => Math.round(clamp(W * H * fps * (W * H > 4e6 ? .085 : .13), 3e6, 6e7));
  /* אותה מתמטיקה של הניגון החי (כולל הילוך איטי אוטומטי), מחושבת מראש: הרגע בהקלטה של כל פריים בקובץ */
  const plan = (a, b, fps) => { const L = [a], V = [], dt = 1 / fps, c = 1 - Math.exp(-dt / .16); let T = a, r = P.want; const g = t => { const s = P.auto ? X.cam.slow(t) : 1; return Math.max(.04, P.want * (1 + (s - 1) * (P.want > .6 ? 1 : 0))); }; r = g(a); V.push(r); while (L.length < 36000) { r *= Math.exp(Math.log(g(T) / r) * c); T += dt * r; if (T >= b) break; L.push(T); V.push(r); } return { T: L, r: V }; };
  const range = () => { const a = clamp(P.a, P.t0, P.t1), b = clamp(P.b, a, P.t1); return [a, Math.min(b, a + ST.max)]; };
  const info = () => { const [a, b] = range(), n = plan(a, b, 30).T.length / 30, [W, H] = dims(); return { a, b, cut: P.b - P.a > ST.max + .1, sec: n, W, H, mb: n * (rate(W, H, F.fps) * .8 + (F.snd ? 16e4 : 0)) / 8 / 1048576 }; };

  /* ---------- מה הדפדפן יודע לקודד ---------- */
  const can = () => typeof VideoEncoder === 'function' && typeof VideoFrame === 'function';
  async function vCfg(W, H, fps, sw) {
    const mb = Math.ceil(W / 16) * Math.ceil(H / 16), s = mb * fps, lv = mb <= 8192 && s <= 245760 ? '28' : mb <= 8704 && s <= 522240 ? '2a' : mb <= 22080 && s <= 589824 ? '32' : mb <= 36864 && s <= 983040 ? '33' : '34';
    for (const pf of ['6400', '4d00', '42e0']) for (const l of [lv, '33', '34']) { const c = { codec: `avc1.${pf}${l}`, width: W, height: H, bitrate: rate(W, H, fps), framerate: fps, latencyMode: 'quality', avc: { format: 'avc' }, hardwareAcceleration: sw ? 'prefer-software' : 'no-preference' }; try { const r = await VideoEncoder.isConfigSupported(c); if (r.supported) return c; } catch (e) { } } return null;
  }
  const SR = 48000, ABR = 160000, aCfg = { codec: 'mp4a.40.2', sampleRate: SR, numberOfChannels: 2, bitrate: ABR };
  async function aCan() { try { return typeof AudioEncoder === 'function' && typeof OfflineAudioContext === 'function' && 'suspend' in OfflineAudioContext.prototype && (await AudioEncoder.isConfigSupported(aCfg)).supported; } catch (e) { return false; } }
  async function aEnc(buf) {
    const S = []; let d = null, er = null; const e = new AudioEncoder({ output: (c, m) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); S.push({ b, key: 1, off: 0 }); if (m && m.decoderConfig && m.decoderConfig.description) d = bytes(m.decoderConfig.description); }, error: q => { er = q; } }); e.configure(aCfg);
    /* רמת עוצמה סבירה גם כשהמשחק עצמו מושתק */const L = buf.getChannelData(0), Rr = buf.getChannelData(1), n = buf.length; let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(Rr[i])); const g = pk > .001 ? clamp(.7 / pk, .5, 2.6) : 1, B = 4800;
    for (let i = 0; i < n; i += B) { const m = Math.min(B, n - i), q = new Float32Array(m * 2); for (let k = 0; k < m; k++) { q[k] = L[i + k] * g; q[m + k] = Rr[i + k] * g; } const f = new AudioData({ format: 'f32-planar', sampleRate: SR, numberOfFrames: m, numberOfChannels: 2, timestamp: Math.round(i / SR * 1e6), data: q }); e.encode(f); f.close(); } await e.flush(); e.close(); if (er) throw er; return d && S.length ? { S, d, pk } : null;
  }
  const bytes = d => ArrayBuffer.isView(d) ? new Uint8Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength)) : new Uint8Array(d.slice(0));

  /* ---------- הייצוא עצמו ---------- */
  let J = null; const STOP = { name: 'AbortError', message: 'בוטל' }, mc = new MessageChannel(), wq = []; mc.port1.onmessage = () => { const f = wq.shift(); f && f(); }; /* לא נעצר גם כשעוברים ללשונית אחרת */const turn = () => new Promise(ok => { wq.push(ok); mc.port2.postMessage(0); });
  /* בלשונית מוסתרת הדפדפן מאט טיימרים לפעם בשנייה */const nap = ms => document.hidden ? turn() : new Promise(ok => setTimeout(ok, ms));
  const fit = j => { const R = A.R, c = R.domElement; if (c.width !== j.W || c.height !== j.H) { R.setPixelRatio(1); R.setSize(j.W, j.H, false); } A.cam.aspect = j.W / j.H; };
  /* בקובץ לאורך הרוכב צריך קצת יותר מקום לצדדים */
  const lens = c => { if (!J) return; if (J.W < J.H) c.fov = Math.atan(Math.tan(c.fov * Math.PI / 360) * 1.2) * 360 / Math.PI; c.aspect = J.W / J.H; c.updateProjectionMatrix(); };
  async function make(prog) {
    if (J) throw Error('כבר מכין סרטון'); if (!can()) throw Error('הדפדפן הזה לא יודע ליצור MP4. זה עובד בכרום, באדג׳ ובספארי מעודכנים'); const [W, H] = dims(), fps = F.fps, [a, b] = range(), tl = plan(a, b, fps), N = tl.T.length; if (N < 6) throw Error('הקטע קצר מדי');
    const j = J = { W, H, fps, N, i: 0, tl, stop: 0, t0: performance.now(), last: performance.now() }, R = A.R, Q = A.QUAL, s0 = { pr: R.getPixelRatio(), lvl: Q.lvl, mode: Q.mode, T: P.T, play: P.play, rate: P.rate }; P.play = 0; P.busy = 1; P.job = j; document.body.classList.add('rplVid');
    try {
      const snd = F.snd && await aCan(); j.mute = F.snd && !snd; if (!X.weak && Q.lvl > 0) A.qApply(A.QLV[0], 0); const sc = Q.scale; Q.scale = 1;
      try { let r = null; for (const sw of [0, 1]) { const c = await vCfg(W, H, fps, sw); if (!c) { if (sw) break; continue; } try { r = await run(j, c, snd, prog); break; } catch (e) { if (e === STOP || sw || !j.ve) throw e; console.warn('mp4: מקודד החומרה נכשל, מנסה בתוכנה', e); } } if (!r) throw Error(`הדפדפן או כרטיס המסך לא תומכים ב-${QN[F.q]}. כדאי לנסות איכות נמוכה יותר`); return r; } finally { Q.scale = sc; }
    } finally {
      J = null; P.job = null; P.busy = 0; document.body.classList.remove('rplVid'); if (!X.weak && s0.lvl > 0) { if (s0.mode === 'auto') A.qApply(A.QLV[s0.lvl], s0.lvl); else A.qRe(); } R.setPixelRatio(s0.pr); A.resize(); if (P.on) { P.T = s0.T; P.rate = s0.rate; P.play = 0; P.last = performance.now(); }
    }
  }
  async function run(j, cfg, snd, prog) {
    const { W, H, fps, N, tl } = j, dur = 90000 / fps, S = []; let desc = null, cs = null, er = null, oc = null, set = null, done = null; j.i = 0; j.ve = 0;
    const ve = new VideoEncoder({ output: (c, m) => { const b = new Uint8Array(c.byteLength); c.copyTo(b); S.push({ b, key: c.type === 'key' ? 1 : 0, off: Math.round(c.timestamp * .09) - Math.round(S.length * dur) }); const d = m && m.decoderConfig; if (d && d.description) { desc = bytes(d.description); cs = d.colorSpace || null; } }, error: e => { er = e; j.ve = 1; } });
    try {
      ve.configure(cfg); const chk = () => { if (j.stop || !P.on) throw STOP; if (er) throw er; };
      if (snd) { oc = new OfflineAudioContext(2, Math.ceil((N / fps + .02) * SR), SR); set = A.sndFor(oc); } else set = A.sndFor(null); j.snd = set;
      /* חימום: העולם שליד תחילת הקטע נטען, והמצלמה מתייצבת */j.k = 0; j.dT = 0; P.T = tl.T[0]; X.loadAt(P.T); for (let i = 0; i < 26; i++) { fit(j); X.frame(1 / fps); if (i % 3 === 2) { await turn(); chk(); } }
      for (let i = 0; i < N; i++) {
        j.i = i; j.k = i; P.T = tl.T[i]; j.dT = i ? tl.T[i] - tl.T[i - 1] : 0; P.rate = tl.r[i]; fit(j); X.frame(1 / fps); const f = new VideoFrame(A.R.domElement, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps), alpha: 'discard' }); ve.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close();
        if (oc) { if (i < N - 1) { const p = oc.suspend((i + 1) / fps); if (!done) done = oc.startRendering(); else oc.resume(); await p; } else oc.resume(); }
        const n = performance.now(); if (n - j.last > 90) { j.last = n; prog && prog(i / N, i > 20 ? (n - j.t0) / i * (N - i) / 1000 : 0); await nap(0); } else await turn(); chk(); while (ve.encodeQueueSize > 6) { await nap(4); chk(); }
      }
      prog && prog(1, 0); await ve.flush(); chk(); if (!desc || S.length !== N) throw Error('הקידוד נקטע באמצע'); const T = [{ v: 1, W, H, ts: 90000, dur, S, entry: avc1(W, H, desc, cs) }]; let pk = 0;
      if (oc) { const q = await aEnc(await done); chk(); if (q) { pk = q.pk; T.push({ v: 0, ts: SR, dur: 1024, S: q.S, skip: 0, entry: mp4a(SR, 2, q.d, ABR) }); } else j.mute = 1; }
      const blob = mp4(T, N / fps); return { blob, W, H, fps, sec: N / fps, mute: !!j.mute, ms: Math.round(performance.now() - j.t0), codec: cfg.codec, pk, name: `drop-mtb-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '')}.mp4` };
    } finally { j.snd = null; if (ve.state !== 'closed') ve.close(); if (oc && done && oc.state === 'suspended') { try { oc.resume(); } catch (e) { } } }
  }
  return { F, ASP, QN, keep, dims, info, can, make, lens, plan, cancel: () => { if (J) J.stop = 1; }, get job() { return J; } };
}
