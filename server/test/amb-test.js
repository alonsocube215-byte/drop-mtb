// living-world relay: near riders get it, far riders do not, bad data is dropped, rate is limited
//   node test/amb-test.js ws://localhost:2567
const { Client } = require("colyseus.js");
const URL = process.argv[2] || "ws://localhost:2567", wait = ms => new Promise(r => setTimeout(r, ms));
let bad = 0; const ok = (n, c) => { console.log((c ? "ok   " : "FAIL ") + n); if (!c) bad++; };
(async () => {
  const mk = async (name, x) => { const c = new Client(URL), r = await c.joinOrCreate("world", { name, code: "ambtest" }); const q = { r, got: [], env: null, name, x }; r.onMessage("*", () => { }); r.onMessage("env", d => q.env = d); r.onMessage("amb", m => q.got.push(m)); return q; };
  const A = await mk("אא", 0), B = await mk("בב", 100), C = await mk("גג", 900), all = [A, B, C];
  const pose = () => all.forEach(q => q.r.send("pose", { x: q.x, y: 1, z: 0, rx: 0, ry: 0, rz: 0, v: 0, m: "city", st: 0, bs: 0 }));
  for (let i = 0; i < 6; i++) { pose(); await wait(100); }
  ok("server announces amb", A.env && A.env.amb === 1);
  const v = [3, 1, 200, 41, 120, 85, 7, -1, -1]; A.r.send("amb", { v, a: [123456, 500, 40] }); await wait(250);
  ok("near rider gets it", B.got.length === 1 && B.got[0][0] === A.r.sessionId && JSON.stringify(B.got[0][3]) === JSON.stringify(v) && B.got[0][4].length === 3);
  ok("sender does not get it back", A.got.length === 0); ok("far rider gets nothing", C.got.length === 0);
  await wait(300); B.got.length = 0; A.r.send("amb", { v: [1, 2, 3], a: "x" }); A.r.send("amb", { v: ["a", 1, 2, 3, 4, 5, 6, 7, 8] }); A.r.send("amb", { v: Array(9 * 60).fill(1) }); A.r.send("amb", null); await wait(250);
  ok("bad data dropped", B.got.length === 0);
  for (let i = 0; i < 12; i++) { A.r.send("amb", { v, a: [] }); await wait(50); } await wait(200); ok("rate limited (" + B.got.length + " of 12)", B.got.length > 0 && B.got.length <= 4);
  for (const q of all) await q.r.leave(); console.log(bad ? "FAILED" : "ALL OK"); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
