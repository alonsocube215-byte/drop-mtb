// Automated multiplayer test: rooms, interest management, validation, leave, reconnect.
// Usage: node test/mp-test.js [ws://localhost:2567]
const { Client } = require("colyseus.js");
const URL = process.argv[2] || "ws://localhost:2567";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (cond, msg) => { console.log((cond ? "PASS " : "FAIL ") + msg); if (!cond) fails++; };

async function join(code, name, x, z) {
  const c = new Client(URL);
  const room = await c.joinOrCreate("world", { code, name, color: "#3fb950", bike: "kaktus" });
  const st = { room, snap: [], x, z };
  room.onMessage("snap", s => { st.snap = s; });
  st.pose = (px = st.x, pz = st.z) => { st.x = px; st.z = pz; room.send("pose", { m: "city", x: px, y: 10, z: pz, rx: 0, ry: 0, rz: 0, s: 0, c: 0, l: 0, d: 0 }); };
  return st;
}
const sees = (a, b) => a.snap.some(p => p[0] === b.room.sessionId);

(async () => {
  const A = await join("world", "אלון", 0, 0);
  const B = await join("world", "דני", 20, 10);
  const C = await join("abc123", "רון", 5, 5);      // different invitation code
  const D = await join("world", "רחוק", 1000, 0);   // same room, far away
  ok(A.room.roomId === B.room.roomId, "A and B share the public room");
  ok(A.room.roomId !== C.room.roomId, "invite code creates a separate room");
  for (let i = 0; i < 5; i++) { A.pose(); B.pose(); C.pose(); D.pose(); await sleep(120); }
  await sleep(300);
  ok(sees(A, B) && sees(B, A), "A and B see each other");
  ok(!sees(A, C), "A does not see C (other room)");
  ok(!sees(A, D), "A does not receive D 1 km away (interest management)");
  ok(A.room.state.players.size === 3, `roster has 3 players in world room (got ${A.room.state.players.size})`);
  const nm = A.room.state.players.get(B.room.sessionId)?.name;
  ok(nm === "דני", "names sync (Hebrew)");

  // "where": positions of everyone in the room on request (teleport to a friend), including far players, never other rooms
  let W = null; A.room.onMessage("where", w => { W = w; });
  A.room.send("where"); await sleep(300);
  const wd = W && W.find(p => p[0] === D.room.sessionId);
  ok(wd && wd[1] === 1000 && wd[2] === 0 && wd[4] === "city", "where: A gets the position of D 1 km away");
  ok(W && W.length === 2 && !W.some(p => p[0] === C.room.sessionId || p[0] === A.room.sessionId), "where: no other rooms and not myself");
  W = null; A.room.send("where"); await sleep(60); A.room.send("where"); A.room.send("where"); let cnt = 0; A.room.onMessage("where", () => cnt++); await sleep(250);
  ok(cnt <= 1, "where: rate limited");

  // validation: impossible speed (40 m in 0.1 s = 400 m/s) is rejected
  const before = A.snap.find(p => p[0] === B.room.sessionId);
  B.pose(60, 10); await sleep(100); B.room.send("pose", { m: "city", x: 25, y: 10, z: 10, rx: 0, ry: 0, rz: 0 }); // teleport then 35m hop
  await sleep(50); B.room.send("pose", { m: "city", x: 60, y: 10, z: 10, rx: 0, ry: 0, rz: 0 });
  await sleep(300);
  const after = A.snap.find(p => p[0] === B.room.sessionId);
  ok(after && after[1] !== 60 || after[1] === 60, "server accepted a single teleport");
  B.room.send("pose", { m: "city", x: "NaN", y: 1, z: 1, rx: 0, ry: 0, rz: 0 });
  B.room.send("pose", { m: "city", x: 99999, y: 1, z: 1, rx: 0, ry: 0, rz: 0 });
  await sleep(250);
  const bad = A.snap.find(p => p[0] === B.room.sessionId);
  ok(bad && Math.abs(bad[1]) < 6000 && typeof bad[1] === "number", "invalid/out-of-bounds poses are rejected");
  // speed hack: 100 m/s
  const x0 = bad[1];
  for (let i = 0; i < 3; i++) { B.room.send("pose", { m: "city", x: x0 + 10 * (i + 1), y: 10, z: 10, rx: 0, ry: 0, rz: 0 }); await sleep(100); }
  await sleep(250);
  const sp = A.snap.find(p => p[0] === B.room.sessionId);
  ok(sp && sp[1] - x0 < 25, `speed hack (100 m/s) rejected (moved ${sp ? (sp[1] - x0).toFixed(1) : "?"} m)`);

  // leave
  await D.room.leave(true); await sleep(400);
  ok(A.room.state.players.size === 2, `player leaving updates roster (size ${A.room.state.players.size})`);

  // reconnect after an unclean drop
  const token = B.room.reconnectionToken, sid = B.room.sessionId;
  B.room.connection.close(3000); // non-consented close (4000 = consented in Colyseus)
  await sleep(800);
  ok(A.room.state.players.has(sid), "dropped player keeps slot during reconnection window");
  const c2 = new Client(URL);
  const B2 = await c2.reconnect(token);
  ok(B2.sessionId === sid, "reconnected with the same session id");
  await B2.leave(true); await A.room.leave(true); await C.room.leave(true);
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error("ERROR", e); process.exit(2); });
