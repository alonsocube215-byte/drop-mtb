// Crews, invitations, leaderboards and ghost upload over the real server.
// Usage: node test/social-test.js [ws://localhost:2567]   (~70 s)
const { Client } = require("colyseus.js");
const crypto = require("crypto");
const CORE = require("../src/eventsCore.js");
const URL = process.argv[2] || "ws://localhost:2567";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const code = "so" + Math.random().toString(36).slice(2, 8), tag = Math.random().toString(36).slice(2, 6);

async function join(name) {
  const c = new Client(URL), pid = crypto.randomBytes(16).toString("hex");
  const room = await c.joinOrCreate("world", { code, name, color: "#3fb950", bike: "kaktus", pid });
  const st = { room, crew: undefined, invs: [], err: null, okm: null, lb: {}, list: null, res: [], greq: null, ghost: null };
  ["snap", "where", "progress", "saved", "saveRejected"].forEach(t => room.onMessage(t, () => {}));
  room.onMessage("crew", d => st.crew = d); room.onMessage("crewInvs", d => st.invs = d);
  room.onMessage("crewErr", d => st.err = d.e); room.onMessage("crewOk", d => st.okm = d.m);
  room.onMessage("lb", d => st.lb[d.b] = d); room.onMessage("ev", d => st.list = d); room.onMessage("evr", d => st.res.push(d));
  room.onMessage("ghostReq", d => st.greq = d); room.onMessage("ghost", d => st.ghost = d);
  st.pose = (x, z) => room.send("pose", { m: "city", x, y: 10, z, rx: 0, ry: 0, rz: 0, s: 0, c: 0, l: 0, d: 0 });
  return st;
}
const wait = async (f, ms = 4000) => { for (let i = 0; i < ms / 100 && !f(); i++) await sleep(100); return f(); };

(async () => {
  const A = await join("אלון"), B = await join("נועם"), C = await join("עמית");
  await sleep(800);
  A.room.send("crewNew", { n: "x" }); ok(await wait(() => A.err), "invalid crew name rejected: " + A.err);
  A.room.send("crewNew", { n: "חבורת " + tag }); ok(await wait(() => A.crew && A.crew.name), "crew created");
  ok(await wait(() => A.room.state.players.get(A.room.sessionId)?.crew === "חבורת " + tag), "crew tag in the synced roster");
  A.room.send("crewInv", { to: B.room.sessionId }); ok(await wait(() => B.invs.length === 1), "B got the invitation");
  B.room.send("crewYes", { id: B.invs[0].id }); ok(await wait(() => A.crew.m.length === 2 && B.crew && B.crew.m.length === 2), "B joined, both see 2 members");
  ok(A.crew.leader === A.crew.m[0][0] && A.crew.m.every(m => m[0].length === 10), "leader set, keys shortened");
  C.err = null; C.room.send("crewKick", { m: A.crew.m[1][0] }); ok(await wait(() => C.err), "non-member cannot kick: " + C.err);
  C.err = null; C.room.send("crewNew", { n: "חבורת " + tag }); ok(await wait(() => C.err), "duplicate crew name rejected");

  // race A vs B on a solo route event -> leaderboards + ghost request for the record holder
  const route = () => A.list && A.list.ev.find(e => { const D = CORE.DEFS[e.t]; return D.kind === "route" && !D.team && !D.coop && e.ph === "open" });
  for (let i = 0; i < 300 && !route(); i++) { A.pose(0, 0); B.pose(0, 0); await sleep(200) }
  ok(!!route(), "a solo route event is open");
  const ev = route(), cp = CORE.spotOf(ev.t, ev.s);
  A.room.send("evJoin", { id: ev.id }); B.room.send("evJoin", { id: ev.id });
  let x = cp[0][0], z = cp[0][1], bx = x, bz = z;
  for (let i = 0; i < 400; i++) { A.pose(x, z); B.pose(bx, bz); C.pose(0, 0); await sleep(150); const e = A.list.ev.find(q => q.id === ev.id); if (e && e.ph === "live") break; }
  const samples = []; let k = 0, ia = 0, ib = 0;
  const step = (px, pz, t, v) => { const d = Math.hypot(t[0] - px, t[1] - pz), s = Math.min(d, v); return [px + (t[0] - px) / (d || 1) * s, pz + (t[1] - pz) / (d || 1) * s, d <= v] };
  for (let n = 0; n < 4000 && (ia < cp.length - 1 || ib < cp.length - 1); n++) {
    if (ia < cp.length - 1) { const r = step(x, z, cp[ia + 1], 1.2); x = r[0]; z = r[1]; if (r[2]) ia++ }
    if (ib < cp.length - 1) { const r = step(bx, bz, cp[ib + 1], .9); bx = r[0]; bz = r[1]; if (r[2]) ib++ }
    A.pose(x, z); B.pose(bx, bz); if (k++ % 2 === 0 && ia < cp.length - 1) samples.push(Math.round(x * 10), Math.round(z * 10)); await sleep(100);
  }
  ok(await wait(() => A.res.length && B.res.length, 8000), "both got results");
  ok(A.res[0].place === 1 && !("_k" in A.res[0]), "A won, server key not leaked");
  ok(await wait(() => A.greq), "record holder asked for a ghost: " + (A.greq && A.greq.r));
  A.okm = null; A.room.send("ghostPut", { r: A.greq.r, d: samples }); ok(await wait(() => A.okm), "ghost accepted: " + A.okm + " (" + samples.length / 2 + " samples)");
  C.room.send("ghostGet", { r: A.greq.r }); await wait(() => C.ghost); ok(C.ghost && Array.isArray(C.ghost.d) && C.ghost.nm === "אלון", "another rider downloads the record ghost");
  A.room.send("ghostPut", { r: A.greq.r, d: [1, 2, 3, 4] }); C.ghost = null; await sleep(400); C.room.send("ghostGet", { r: A.greq.r }); await wait(() => C.ghost);
  ok(C.ghost && C.ghost.d.length === samples.length, "unrequested 2nd upload ignored");
  B.room.send("ghostPut", { r: A.greq.r, d: [0, 0, 0, 0] }); await sleep(300);
  for (const b of ["wins", "wk", "cwk", "races", "trick", "x;drop"]) A.room.send("lbGet", { b });
  await wait(() => A.lb.races && A.lb.cwk, 3000);
  ok(A.lb.wins && A.lb.wins.rows[0] && A.lb.wins.rows[0][1] === "אלון", "wins board: " + JSON.stringify(A.lb.wins && A.lb.wins.rows[0]));
  { const mine = A.lb.wk.rows.filter(r => r[2] === "חבורת " + tag).map(r => r[3]).join("/"); ok(mine === "10/7", "weekly points 10 / 7: " + mine) }
  ok(A.lb.cwk.rows[0] && A.lb.cwk.rows[0][3] === 17, "crew weekly points 17");
  ok(A.lb.races.rows.some(r => r[0] === A.greq.r && r[1] === "אלון"), "route record listed");
  ok(!A.lb["x;drop"], "unknown board ignored");
  ok(await wait(() => A.crew.st.win === 1 && A.crew.st.ev === 2, 3000) || (A.room.send("crewGet"), await wait(() => A.crew.st.ev === 2)), "crew stats: " + JSON.stringify(A.crew.st));

  // test riders remove themselves from the boards (also keeps production clean)
  A.room.send("lbForget"); B.room.send("lbForget"); await sleep(500); A.lb = {}; A.room.send("lbGet", { b: "races" }); await wait(() => A.lb.races);
  ok(!A.lb.races.rows.some(r => r[0] === A.greq.r && r[1] === "אלון" && r[2] === "חבורת " + tag), "lbForget removed the test record");
  // leader leaves -> B becomes leader; B leaves -> crew deleted
  A.room.send("crewOut"); ok(await wait(() => A.crew === null && B.crew && B.crew.m.length === 1 && B.crew.leader === B.crew.m[0][0]), "leader left, B is the new leader");
  B.room.send("crewOut"); ok(await wait(() => B.crew === null), "last member left");
  A.lb = {}; A.room.send("lbGet", { b: "cwk" }); await wait(() => A.lb.cwk); ok(!A.lb.cwk.rows.some(r => r[1] === "חבורת " + tag), "disbanded crew left the crew boards");
  A.room.leave(); B.room.leave(); C.room.leave();
  console.log(fails ? `${fails} FAILED` : "ALL PASS"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
