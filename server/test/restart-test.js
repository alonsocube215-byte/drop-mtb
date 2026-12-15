// Does progress survive a server restart? 1) node test/restart-test.js URL save KEY  2) restart  3) node test/restart-test.js URL check KEY
// KEY = 32 random hex characters (a throwaway test player)
const { Client } = require("colyseus.js");
const [, , URL, mode, pid] = process.argv;
const wait = (room, type) => new Promise((res, rej) => { setTimeout(() => rej(new Error("no " + type)), 10000); room.onMessage(type, res); });
(async () => {
  const room = await new Client(URL).joinOrCreate("world", { code: "rs" + Math.random().toString(36).slice(2, 7), name: "בדיקה", pid });
  room.onMessage("snap", () => {});
  const p = await wait(room, "progress");
  let ok;
  if (mode === "save") {
    const saved = wait(room, "saved");
    room.send("save", { money: 654, xp: 321, owned: ["kaktus"], cur: "kaktus", bikes: { kaktus: {} } });
    ok = !!(await saved);
  } else ok = !!p.data && p.data.money === 654 && p.data.xp === 321;
  console.log((ok ? "PASS " : "FAIL ") + mode, p.data ? `money ${p.data.money} xp ${p.data.xp}` : "empty");
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error("ERROR", e.message || e); process.exit(2); });
