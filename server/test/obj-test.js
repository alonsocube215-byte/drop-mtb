// street objects: near riders get a moved object, late riders get its last place, one owner at a time, bad data dropped
//   node test/obj-test.js ws://localhost:2567
const { Client } = require("colyseus.js");
const URL = process.argv[2] || "ws://localhost:2567", wait = ms => new Promise(r => setTimeout(r, ms)), far = !/localhost|127\.0/.test(URL), quiet = ms => wait(far ? ms + 700 : ms), until = async (f, ms = 4000) => { for (let t = 0; t < ms && !f(); t += 25) await wait(25); };
let bad = 0; const ok = (n, c) => { console.log((c ? "ok   " : "FAIL ") + n); if (!c) bad++; };
const J = JSON.stringify, body = (id, x, z, aw, o = {}) => { const a = [id, 4, 1000, 300, Math.round(x * 100), 100, Math.round(z * 100), 0, 0, 0, 1000, aw ? 100 : 0, 0, 0, 0, 0, 0, 0, aw]; for (const k in o) a[k] = o[k]; return a; };
(async () => {
  const mk = async (name, x) => { const c = new Client(URL), r = await c.joinOrCreate("world", { name, code: "objtest" }); const q = { r, got: [], st: [], env: null, name, x }; r.onMessage("*", () => { }); r.onMessage("env", d => q.env = d); r.onMessage("obj", m => q.got.push(m)); r.onMessage("objs", m => q.st.push(m)); return q; };
  const A = await mk("אא", 0), B = await mk("בב", 20), C = await mk("גג", 900), all = [A, B, C];
  const pose = () => all.forEach(q => q.r.send("pose", { x: q.x, y: 1, z: 0, rx: 0, ry: 0, rz: 0, v: 0, m: "city", st: 0, bs: 0 }));
  const T = setInterval(pose, 150); await wait(600);
  ok("server announces obj", A.env && A.env.obj === 1);
  A.r.send("obj", body(77, 2, 1, 1)); await until(() => B.got.length);
  ok("near rider gets it", B.got.length === 1 && B.got[0][0] === A.r.sessionId && J(B.got[0][1]) === J(body(77, 2, 1, 1)));
  ok("sender and far rider do not", A.got.length === 0 && C.got.length === 0);
  A.r.send("obj", body(77, 2, 1, 1)); await wait(60); B.r.send("obj", body(77, 3, 1, 1)); await quiet(150); ok("second rider cannot take it while the nearer one moves it", A.got.length === 0);
  A.r.send("obj", body(77, 4, 1, 0)); await quiet(100); B.r.send("obj", body(77, 5, 1, 0)); await until(() => A.got.length); ok("after it stops, anyone can move it", A.got.length === 1 && A.got[0][1][4] === 500);
  B.got.length = 0; const junk = [null, "x", [1, 2, 3], body(5, 400, 0, 0), body(5, 1, 1, 0, { 10: 5000 }), body(5, 1, 1, 1, { 11: 9999 }), body(5, 1, 1, 0, { 1: 99 }), body(5, 1, 1, 0, { 4: 1.5 }), body(-5, 1, 1, 0), Array(19 * 9).fill(1)];
  for (const j of junk) A.r.send("obj", j); await quiet(250); ok("bad data dropped", B.got.length === 0);
  const D = await mk("דד", 10); all.push(D); await quiet(500); D.r.send("objGet", 0); await until(() => D.st.length);
  ok("late rider gets the last place", D.st.length === 1 && D.st[0].length === 19 && D.st[0][0] === 77 && D.st[0][4] === 500);
  C.r.send("objGet", 0); await quiet(200); ok("far rider gets nothing", C.st.length === 0);
  for (let i = 0; i < 60; i++) A.r.send("obj", body(100 + i, 1, 1, 0)); await quiet(400); ok("flood limited (" + B.got.length + " of 60)", B.got.length > 0 && B.got.length <= 31);
  clearInterval(T); for (const q of all) await q.r.leave(); console.log(bad ? "FAILED" : "ALL OK"); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
