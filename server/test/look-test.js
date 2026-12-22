/* מראה הרוכב: קוד תקין עובר לחבר, קוד לא תקין נזרק. node test/look-test.js ws://localhost:PORT */
const { Client } = require("colyseus.js");
const URL = process.argv[2] || "ws://localhost:2567", nap = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const o = { code: "look" + Date.now().toString(36).slice(-5) }, G = "a02110024000000000000";
  const a = await new Client(URL).joinOrCreate("world", { ...o, name: "אא", color: "#2f8de4", bike: "kaktus", look: G });
  const b = await new Client(URL).joinOrCreate("world", { ...o, name: "בב", color: "#e8452c", bike: "kaktus" });
  for (const r of [a, b]) r.onMessage("*", () => {});
  await nap(700); const see = () => { const p = b.state.players.get(a.sessionId); return p && p.look; }, R = [];
  R.push(["valid", see() === G], ["default", a.state.players.get(b.sessionId).look === ""]);
  a.send("profile", { look: "<b>x</b>" }); await nap(500); R.push(["bad rejected", see() === G]);
  a.send("profile", { look: "" }); await nap(500); R.push(["reset", see() === ""]);
  console.log(R); await a.leave(); await b.leave(); process.exit(R.every(r => r[1]) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
