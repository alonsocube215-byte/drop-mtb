// Dynamic world: every player gets the same env config once on join, and the server clock (from "ev") is shared.
// Usage: node test/env-test.js [ws://localhost:2567]
const { Client } = require("colyseus.js");
const URL = process.argv[2] || "ws://localhost:2567";
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const code = "env" + Math.random().toString(36).slice(2, 8);
async function join(name) {
  const c = new Client(URL), room = await c.joinOrCreate("world", { code, name, color: "#3fb950", bike: "kaktus" });
  const st = { room, env: [], now: null };
  ["snap", "where", "progress", "saved", "saveRejected", "evr", "crew", "crewInvs", "lb"].forEach(t => room.onMessage(t, () => {}));
  room.onMessage("env", d => st.env.push(d)); room.onMessage("ev", d => { if (d && d.now) st.now = d.now - Date.now(); });
  return st;
}
/* same formulas as env.js */
const hourAt = (s, C) => { const p = ((s / C.day) % 1 + 1) % 1, d = 1 - C.nf; return p < d ? 5.5 + 14 * p / d : 19.5 + 10 * (p - d) / C.nf; };
(async () => {
  const A = await join("א"), B = await join("ב");
  for (let i = 0; i < 40 && !(A.env.length && B.env.length && A.now !== null && B.now !== null); i++) await sleep(250);
  ok(A.env.length === 1 && B.env.length === 1, "env config sent exactly once to each player");
  const a = A.env[0], b = B.env[0];
  ok(a && ["seed", "day", "nf", "wb"].every(k => Number.isFinite(a[k]) && a[k] === b[k]), "both got identical config " + JSON.stringify(a));
  ok(a && Array.isArray(a.w) && a.w.length === 5 && JSON.stringify(a.w) === JSON.stringify(b.w) && ["fog", "gale", "mist", "season"].every(k => a[k] >= 0 && a[k] <= 1 && a[k] === b[k]), "same weather chances for both");
  ok(Math.abs(A.now - B.now) < 400, "clock offsets agree (" + (A.now - B.now) + " ms)");
  const t = (Date.now() + A.now) / 1000, h1 = hourAt(t, a), h2 = hourAt((Date.now() + B.now) / 1000, b);
  ok(Math.abs(h1 - h2) < .02, "same in-game hour: " + h1.toFixed(3) + " vs " + h2.toFixed(3));
  await sleep(3000); ok(A.env.length === 1, "no repeated env traffic");
  A.room.leave(); B.room.leave(); await sleep(300);
  console.log(fails ? "FAILED " + fails : "ALL PASS"); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
