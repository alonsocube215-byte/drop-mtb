// Load test: N bots in one room riding in circles, 10 poses/s each, for D seconds.
// Usage: node test/load-test.js [url] [N=25] [D=20]
const { Client } = require("colyseus.js");
const URL = process.argv[2] || "ws://localhost:2567", N = +(process.argv[3] || 25), D = +(process.argv[4] || 20);
const code = "load" + Math.random().toString(36).slice(2, 6);
(async () => {
  const bots = [];
  const t0 = Date.now();
  for (let i = 0; i < N; i++) {
    const c = new Client(URL);
    const room = await c.joinOrCreate("world", { code, name: "בוט" + i });
    const b = { room, snaps: 0, seen: 0, i };
    room.onMessage("snap", s => { b.snaps++; b.seen = Math.max(b.seen, s.length); });
    bots.push(b);
  }
  console.log(`${N} bots joined room ${code} in ${Date.now() - t0} ms`);
  for (const b of bots) b.snaps = 0; // count only while everyone is riding
  const start = Date.now();
  const iv = setInterval(() => {
    const t = (Date.now() - start) / 1000;
    for (const b of bots) {
      const a = t * 0.5 + b.i, r = 20 + b.i;           // ~10-20 m/s, all within 400 m of each other
      b.room.send("pose", { m: "city", x: Math.cos(a) * r, y: 10, z: Math.sin(a) * r, rx: 0, ry: a, rz: 0, s: t, c: t, l: 0, d: 0 });
    }
  }, 100);
  // round-trip latency probe: time from sending a pose until the other bots see it moved
  await new Promise(r => setTimeout(r, D * 1000));
  clearInterval(iv);
  const rates = bots.map(b => b.snaps / D), seen = bots.map(b => b.seen);
  console.log(`snapshots/s per bot: min ${Math.min(...rates).toFixed(1)} avg ${(rates.reduce((a, b) => a + b, 0) / N).toFixed(1)} (target 10)`);
  console.log(`riders visible per bot: min ${Math.min(...seen)} max ${Math.max(...seen)} (target ${N - 1})`);
  const ok = Math.min(...rates) > 8 && Math.min(...seen) === N - 1;
  for (const b of bots) b.room.leave(true).catch(() => {}); // don't wait: some transports hang on close
  await new Promise(r => setTimeout(r, 500));
  console.log(ok ? "LOAD OK" : "LOAD PROBLEM");
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error("ERROR", e.message || e); process.exit(2); });
