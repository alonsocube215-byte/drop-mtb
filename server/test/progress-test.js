// Persistent progress test. Usage: node test/progress-test.js [ws://localhost:2567]
const { Client } = require("colyseus.js");
const crypto = require("crypto");
const URL = process.argv[2] || "ws://localhost:2567";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const once = (room, type, ms = 6000) => new Promise(res => { const t = setTimeout(() => res(null), ms); room.onMessage(type, d => { clearTimeout(t); res(d); }); });
const save = (money, xp) => ({ money, xp, owned: ["kaktus"], cur: "kaktus", bikes: { kaktus: { chain: 100 } }, friend: 0, met: false, done: {}, haggle: false });

(async () => {
  const pid = crypto.randomBytes(16).toString("hex");
  const code = "prog" + Math.random().toString(36).slice(2, 6);
  const c1 = new Client(URL);
  const r1 = await c1.joinOrCreate("world", { code, name: "שומר", pid });
  r1.onMessage("snap", () => {});
  const p1 = await once(r1, "progress");
  ok(p1 && p1.data === null, "new player gets an empty profile");

  let saved = once(r1, "saved");
  r1.send("save", save(300, 500));
  ok(!!(await saved), "valid save is stored");

  await sleep(4200);
  const rej = once(r1, "saveRejected");
  r1.send("save", save(9_000_000, 500));
  ok(!!(await rej), "impossible money jump is rejected");

  await sleep(4200);
  saved = once(r1, "saved", 2000);
  r1.send("save", save(310, 520));
  r1.send("save", save(320, 530)); // too soon after the previous one: ignored
  ok(!!(await saved), "save after cooldown is stored");
  await sleep(1500);
  await r1.leave(true);

  const c2 = new Client(URL);
  const r2 = await c2.joinOrCreate("world", { code, name: "שומר", pid });
  r2.onMessage("snap", () => {});
  const p2 = await once(r2, "progress");
  ok(p2 && p2.data && p2.data.money === 310 && p2.data.xp === 520, `progress restored on a new connection (money ${p2 && p2.data && p2.data.money})`);
  const c3 = new Client(URL);
  const r3 = await c3.joinOrCreate("world", { code, name: "אחר", pid: crypto.randomBytes(16).toString("hex") });
  r3.onMessage("snap", () => {});
  const p3 = await once(r3, "progress");
  ok(p3 && p3.data === null, "another player's key does not see this progress");
  r2.leave(true).catch(() => {}); r3.leave(true).catch(() => {});
  await sleep(300);
  console.log(fails ? `\n${fails} FAILED` : "\nALL PASSED");
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error("ERROR", e.message || e); process.exit(2); });
