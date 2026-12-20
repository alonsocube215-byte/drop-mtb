// World events over the real server: two riders join the same route event, race, both get results once.
// Usage: node test/events-test.js [ws://localhost:2567]   (~60 s)
const { Client } = require("colyseus.js");
const CORE = require("../src/eventsCore.js");
const URL = process.argv[2] || "ws://localhost:2567";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const code = "ev" + Math.random().toString(36).slice(2, 8);

async function join(name) {
  const c = new Client(URL);
  const room = await c.joinOrCreate("world", { code, name, color: "#3fb950", bike: "kaktus" });
  const st = { room, list: null, res: [] };
  ["snap", "where", "progress", "saved", "saveRejected"].forEach(t => room.onMessage(t, () => {}));
  room.onMessage("ev", d => { st.list = d; });
  room.onMessage("evr", d => { st.res.push(d); });
  st.pose = (x, z) => room.send("pose", { m: "city", x, y: 10, z, rx: 0, ry: 0, rz: 0, s: 0, c: 0, l: 0, d: 0 });
  return st;
}

(async () => {
  const A = await join("אלון"), B = await join("נועם");
  for (let i = 0; i < 80 && !(A.list && A.list.ev.some(e => CORE.DEFS[e.t].kind === "route" && !CORE.DEFS[e.t].team && !CORE.DEFS[e.t].coop && e.ph === "open")); i++) await sleep(250);
  ok(A.list && A.list.ev.length > 0, "server sends the event list on join");
  const ev = A.list.ev.find(e => CORE.DEFS[e.t].kind === "route" && !CORE.DEFS[e.t].team && !CORE.DEFS[e.t].coop && e.ph === "open");
  ok(!!ev, "a route event is open: " + (ev && ev.t));
  for (let i = 0; i < 20 && !(B.list && B.list.ev.some(e => e.id === ev.id)); i++) await sleep(250);
  ok(B.list && B.list.ev.some(e => e.id === ev.id), "both players see the same event");
  const cp = CORE.spotOf(ev.t, ev.s);
  A.room.send("evJoin", { id: ev.id }); B.room.send("evJoin", { id: ev.id }); A.room.send("evJoin", { id: ev.id });
  await sleep(1500);
  const e1 = A.list.ev.find(e => e.id === ev.id);
  ok(e1.p.length === 2, "both joined, no duplicate entry (" + e1.p.length + ")");
  // stand at the start until it goes live (early start after ~30 s)
  let x = cp[0][0], z = cp[0][1], bx = x, bz = z;
  for (let i = 0; i < 400; i++) {
    A.pose(x, z); B.pose(bx, bz); await sleep(150);
    const e = A.list.ev.find(q => q.id === ev.id); if (e && e.ph === "live") break;
  }
  ok(A.list.ev.find(q => q.id === ev.id).ph === "live", "event went live for both");
  const order = CORE.DEFS[ev.t].any ? cp.slice(1) : cp.slice(1);
  // A rides at ~12 m/s, B at ~9 m/s
  let ia = 0, ib = 0;
  const stepTo = (px, pz, t, v) => { const d = Math.hypot(t[0] - px, t[1] - pz), s = Math.min(d, v); return [px + (t[0] - px) / (d || 1) * s, pz + (t[1] - pz) / (d || 1) * s, d <= v] };
  for (let k = 0; k < 4000 && (ia < order.length || ib < order.length); k++) {
    if (ia < order.length) { const r = stepTo(x, z, order[ia], 1.2); x = r[0]; z = r[1]; if (r[2]) ia++ }
    if (ib < order.length) { const r = stepTo(bx, bz, order[ib], .9); bx = r[0]; bz = r[1]; if (r[2]) ib++ }
    A.pose(x, z); B.pose(bx, bz); await sleep(100);
  }
  for (let i = 0; i < 40 && (!A.res.length || !B.res.length); i++) await sleep(250);
  const ra = A.res.find(r => r.id === ev.id), rb = B.res.find(r => r.id === ev.id);
  ok(ra && ra.place === 1, "faster rider is 1st (" + (ra && ra.place) + ")");
  ok(rb && rb.place === 2, "slower rider is 2nd (" + (rb && rb.place) + ")");
  ok(ra && ra.rew[0] > rb.rew[0] && rb.rew[0] > 0, "rewards by place: " + (ra && ra.rew) + " / " + (rb && rb.rew));
  ok(ra && ra.res.length === 2, "results list has both riders");
  await sleep(2500);
  ok(A.res.filter(r => r.id === ev.id).length === 1, "result delivered once");
  A.room.leave(); B.room.leave();
  console.log(fails ? `${fails} FAILED` : "ALL PASS"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
