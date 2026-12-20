import { dbPool, dbConfigured } from "./profiles";

// Crews, leaderboards and ghost replays. Kept in memory (small) and written through to PostgreSQL in NEW tables
// (the players table is untouched). Identity = the hashed player key from profiles.ts; clients only ever see a
// 10-char prefix of it. Leaderboards are fed ONLY by server-validated event results (eventsCore.Host).

export type Crew = { id: string; name: string; leader: string; members: { k: string; nm: string }[]; st: { ev: number; win: number; pts: number }; at: number };
type Row = { nm: string; c: string; v: number };

const crews = new Map<string, Crew>();
const byKey = new Map<string, string>();               // player key -> crew id
const boards = new Map<string, Map<string, Row>>();     // board -> key -> row
const ghosts = new Map<string, { k: string; nm: string; t: number; d: number[] }>();
const invites = new Map<string, { id: string; t: number }[]>(); // player key -> pending invitations
export const MAX_MEMBERS = 12;
const CREW_RE = /^[\p{L}\p{N} _\-'".]{2,20}$/u;
export const short = (k: string) => k.slice(0, 10);

// ---------- persistence ----------
let loaded = false;
export async function initSocial(): Promise<void> {
  const pool = dbPool();
  if (!pool) { if (dbConfigured) { setTimeout(initSocial, 5000); return; } loaded = true; console.log("[social] in-memory store"); return; }
  try {
    await pool.query(`CREATE TABLE IF NOT EXISTS crews (id TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    await pool.query(`CREATE TABLE IF NOT EXISTS boards (b TEXT NOT NULL, k TEXT NOT NULL, nm TEXT NOT NULL DEFAULT '', c TEXT NOT NULL DEFAULT '', v DOUBLE PRECISION NOT NULL, PRIMARY KEY (b, k))`);
    await pool.query(`CREATE TABLE IF NOT EXISTS ghosts (r TEXT PRIMARY KEY, k TEXT NOT NULL, nm TEXT NOT NULL, t DOUBLE PRECISION NOT NULL, d JSONB NOT NULL)`);
    for (const r of (await pool.query("SELECT data FROM crews")).rows) { const c = r.data as Crew; crews.set(c.id, c); for (const m of c.members) byKey.set(m.k, c.id); }
    // only boards that matter now (all-time + this/last week) are loaded
    const wk = week();
    for (const r of (await pool.query("SELECT b,k,nm,c,v FROM boards WHERE b NOT LIKE 'wk:%' AND b NOT LIKE 'cwk:%' OR b IN ($1,$2,$3,$4)", ["wk:" + wk, "wk:" + (wk - 1), "cwk:" + wk, "cwk:" + (wk - 1)])).rows)
      board(r.b).set(r.k, { nm: r.nm, c: r.c, v: Number(r.v) });
    purgeTests();
    loaded = true; console.log(`[social] PostgreSQL ready: ${crews.size} crews, ${boards.size} boards`);
  } catch (e: any) { console.error("[social] init failed, retrying:", e.message); setTimeout(initSocial, 15000); }
}
const save = (q: string, a: unknown[]) => { const p = dbPool(); if (p) p.query(q, a).catch(e => console.error("[social] write failed", e.message)); };
const saveCrew = (c: Crew) => save(`INSERT INTO crews (id,data,updated_at) VALUES ($1,$2,now()) ON CONFLICT (id) DO UPDATE SET data=EXCLUDED.data, updated_at=now()`, [c.id, JSON.stringify(c)]);
const delCrew = (id: string) => save("DELETE FROM crews WHERE id=$1", [id]);
const saveRow = (b: string, k: string, r: Row) => save(`INSERT INTO boards (b,k,nm,c,v) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (b,k) DO UPDATE SET nm=EXCLUDED.nm, c=EXCLUDED.c, v=EXCLUDED.v`, [b, k, r.nm, r.c, r.v]);
export const socialReady = () => loaded;

// Israel calendar week starting Sunday (same formula as the client's progress.js)
const FMT = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem", year: "numeric", month: "2-digit", day: "2-digit" });
export function week(t = Date.now()): number { const [y, m, d] = FMT.format(new Date(t)).split("-").map(Number); return Math.floor((Math.floor(Date.UTC(y, m - 1, d) / 864e5) - 3) / 7); }
const board = (b: string) => { let m = boards.get(b); if (!m) boards.set(b, m = new Map()); return m; };

// ---------- crews ----------
export const crewOf = (k: string): Crew | null => { const id = byKey.get(k); return id ? crews.get(id) || null : null; };
export function crewNew(k: string, nm: string, name: unknown): Crew | string {
  if (!loaded) return "השרת עוד נטען";
  if (byKey.has(k)) return "כבר יש לך חבורה";
  const n = typeof name === "string" ? name.trim().replace(/\s+/g, " ") : "";
  if (!CREW_RE.test(n)) return "שם לא תקין (2–20 אותיות או מספרים)";
  for (const c of crews.values()) if (c.name.toLowerCase() === n.toLowerCase()) return "השם תפוס";
  if (crews.size > 5000) return "יותר מדי חבורות";
  const c: Crew = { id: "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: n, leader: k, members: [{ k, nm }], st: { ev: 0, win: 0, pts: 0 }, at: Date.now() };
  crews.set(c.id, c); byKey.set(k, c.id); saveCrew(c); return c;
}
export function crewInvite(from: string, to: string): Crew | string {
  const c = crewOf(from); if (!c) return "אין לך חבורה";
  if (byKey.has(to)) return "הרוכב כבר בחבורה";
  if (c.members.length >= MAX_MEMBERS) return "החבורה מלאה";
  const L = (invites.get(to) || []).filter(i => Date.now() - i.t < 180000 && i.id !== c.id);
  if (L.length >= 5) return "לרוכב יש יותר מדי הזמנות";
  L.push({ id: c.id, t: Date.now() }); invites.set(to, L); return c;
}
export function crewAccept(k: string, nm: string, id: unknown): Crew | string {
  const L = invites.get(k) || [], i = L.find(q => q.id === id && Date.now() - q.t < 180000);
  if (!i) return "ההזמנה פגה"; if (byKey.has(k)) return "כבר יש לך חבורה";
  const c = crews.get(i.id); if (!c) return "החבורה כבר לא קיימת"; if (c.members.length >= MAX_MEMBERS) return "החבורה מלאה";
  invites.delete(k); c.members.push({ k, nm }); byKey.set(k, c.id); saveCrew(c); return c;
}
export const crewDecline = (k: string, id: unknown) => invites.set(k, (invites.get(k) || []).filter(q => q.id !== id));
export function crewLeave(k: string): Crew | null {
  const c = crewOf(k); if (!c) return null;
  c.members = c.members.filter(m => m.k !== k); byKey.delete(k);
  if (!c.members.length) { crews.delete(c.id); delCrew(c.id); forget(c.id); return c; }
  if (c.leader === k) c.leader = c.members[0].k; // the longest-standing member takes over
  saveCrew(c); return c;
}
export function crewKick(leader: string, sk: unknown): { c: Crew; k: string } | string {
  const c = crewOf(leader); if (!c || c.leader !== leader) return "רק ראש החבורה יכול להוציא";
  const m = c.members.find(q => short(q.k) === sk && q.k !== leader); if (!m) return "לא נמצא";
  crewLeave(m.k); return { c, k: m.k };
}
export function crewRename(k: string, nm: string) { const c = crewOf(k); const m = c?.members.find(q => q.k === k); if (c && m && m.nm !== nm) { m.nm = nm; saveCrew(c); } }
export function crewView(c: Crew, online: Set<string>) {
  const wk = week(), w = board("wk:" + wk);
  return { id: c.id, name: c.name, leader: short(c.leader), st: c.st, wk: Math.round(board("cwk:" + wk).get(c.id)?.v || 0),
    m: c.members.map(m => [short(m.k), m.nm, online.has(m.k) ? 1 : 0, Math.round(w.get(m.k)?.v || 0)]) };
}
export const pendingInvites = (k: string) => (invites.get(k) || []).filter(i => Date.now() - i.t < 180000).map(i => { const c = crews.get(i.id); return c ? { id: c.id, n: c.name } : null; }).filter(Boolean);

// ---------- leaderboards (fed by validated results only) ----------
const ROUTE = new Set(["downhill", "sprint", "checkpoint", "technical", "timetrial"]), SCORE = new Set(["freestyle", "tricks"]);
function bump(b: string, k: string, nm: string, c: string, v: number, mode: "add" | "min" | "max"): boolean {
  const m = board(b), o = m.get(k);
  const nv = !o ? v : mode === "add" ? o.v + v : mode === "min" ? Math.min(o.v, v) : Math.max(o.v, v);
  if (o && nv === o.v && o.nm === nm && o.c === c) return false;
  const r = { nm, c, v: nv }; m.set(k, r); saveRow(b, k, r); return true;
}
// returns the route id if this result is the new record of that route (so the client may upload its ghost)
export function recordResult(r: any): string | null {
  if (!loaded || !r || !r._k || r.dq || !(r.place > 0)) return null;
  const k = String(r._k), nm = String(r._n || "רוכב").slice(0, 16), c = crewOf(k), cn = c ? c.name : "", wk = week();
  const pts = [10, 7, 5][r.place - 1] || 3;
  bump("wk:" + wk, k, nm, cn, pts, "add");
  if (r.place === 1) bump("wins", k, nm, cn, 1, "add");
  if (c) { c.st.ev++; c.st.pts += pts; if (r.place === 1) c.st.win++; saveCrew(c); bump("cwk:" + wk, c.id, c.name, "", pts, "add"); if (r.place === 1) bump("cwins", c.id, c.name, "", 1, "add"); }
  if (r.team || r.coop) return null;
  const v = Number(r.v); if (!Number.isFinite(v) || v <= 0) return null;
  if (SCORE.has(r.t)) { bump("trick", k, nm, cn, Math.round(v), "max"); return null; }
  if (!ROUTE.has(r.t) || !Number.isInteger(r.s)) return null;
  const rid = r.t + ":" + r.s, m = board("race:" + rid);
  const best = Math.min(...[...m.values()].map(q => q.v), Infinity);
  bump("race:" + rid, k, nm, cn, Math.round(v), "min");
  return v < best ? rid : null;
}
const BOARDS = new Set(["wins", "trick", "wk", "cwk", "cwins"]);
export function topOf(b: unknown, me: string, n = 10) {
  if (typeof b !== "string") return null;
  if (b === "races") { // record holder of every route
    const out: any[] = [];
    for (const [name, m] of boards) if (name.startsWith("race:")) { let best: [string, Row] | null = null; for (const e of m) if (!best || e[1].v < best[1].v) best = e; if (best) out.push([name.slice(5), best[1].nm, best[1].c, best[1].v, best[0] === me ? 1 : 0, ghosts.has(name.slice(5)) ? 1 : 0]); }
    return { b, rows: out.sort((a, c) => a[0] < c[0] ? -1 : 1).slice(0, 80) };
  }
  let name = b;
  if (b === "wk" || b === "cwk") name = b + ":" + week(); else if (b.startsWith("race:")) { if (!/^race:[a-z]+:\d{1,3}$/.test(b)) return null; } else if (!BOARDS.has(b)) return null;
  const m = boards.get(name); if (!m) return { b, rows: [], me: null };
  const asc = name.startsWith("race:"), mine = crewOf(me)?.id;
  const L = [...m.entries()].sort((a, c) => asc ? a[1].v - c[1].v : c[1].v - a[1].v);
  const ix = L.findIndex(e => e[0] === me || e[0] === mine);
  return { b, rows: L.slice(0, n).map(([k, r], i) => [i + 1, r.nm, r.c, Math.round(r.v), k === me || k === mine ? 1 : 0]), me: ix >= n ? [ix + 1, L[ix][1].nm, L[ix][1].c, Math.round(L[ix][1].v), 1] : null };
}

// ---------- ghosts: the route record holder's run, uploaded once on request, validated against the route ----------
export function ghostPut(k: string, nm: string, rid: string, t: number, d: unknown, start: number[], end: number[]): boolean {
  if (!Array.isArray(d) || d.length < 20 || d.length > 4000 || d.length % 2) return false;
  if (!d.every(v => Number.isInteger(v) && Math.abs(v as number) <= 60000)) return false;
  const n = d.length / 2, HZ = 5, dur = n / HZ * 1000;
  if (Math.abs(dur - t) > Math.max(4000, t * .2)) return false;               // samples must cover the validated time
  const P = (i: number) => [(d[i * 2] as number) / 10, (d[i * 2 + 1] as number) / 10];
  for (let i = 1; i < n; i++) { const a = P(i - 1), b = P(i); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 45 / HZ + 2) return false; } // max 45 m/s
  const a = P(0), b = P(n - 1);
  if (Math.hypot(a[0] - start[0], a[1] - start[1]) > 40 || Math.hypot(b[0] - end[0], b[1] - end[1]) > 40) return false;
  ghosts.set(rid, { k, nm, t, d: d as number[] });
  save(`INSERT INTO ghosts (r,k,nm,t,d) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (r) DO UPDATE SET k=EXCLUDED.k, nm=EXCLUDED.nm, t=EXCLUDED.t, d=EXCLUDED.d`, [rid, k, nm, t, JSON.stringify(d)]);
  return true;
}
export async function ghostGet(rid: unknown): Promise<{ nm: string; t: number; d: number[] } | null> {
  if (typeof rid !== "string" || !/^[a-z]+:\d{1,3}$/.test(rid)) return null;
  let g = ghosts.get(rid);
  if (!g) { const p = dbPool(); if (p) { try { const r = (await p.query("SELECT k,nm,t,d FROM ghosts WHERE r=$1", [rid])).rows[0]; if (r) { g = { k: r.k, nm: r.nm, t: Number(r.t), d: r.d }; ghosts.set(rid, g); } } catch (e: any) { console.error("[social] ghost read", e.message); } } }
  return g ? { nm: g.nm, t: g.t, d: g.d } : null;
}
// a player (or a disbanded crew) leaves every board; their record ghosts go too
export function forget(k: string) {
  if (!k) return;
  for (const m of boards.values()) m.delete(k);
  for (const [r, g] of ghosts) if (g.k === k) ghosts.delete(r);
  save("DELETE FROM boards WHERE k=$1", [k]); save("DELETE FROM ghosts WHERE k=$1", [k]);
}
// one-time cleanup of rows written by test/social-test.js against production on 20.12.2026 (crew "חבורת " + 4 random chars)
const TEST_CREW = /^חבורת [a-z0-9]{4}$/;
function purgeTests() {
  const ks = new Set<string>();
  for (const m of boards.values()) for (const [k, r] of m) if (TEST_CREW.test(r.c) || TEST_CREW.test(r.nm)) ks.add(k);
  /* the first production run (before crew names were stored): exactly these rows */
  for (const [k, r] of boards.get("race:timetrial:2") || []) if (r.nm === "אלון" && r.v === 74140) ks.add(k);
  for (const [b, m] of boards) if (b === "wk:" + week(Date.UTC(2026, 11, 20, 12))) for (const [k, r] of m) if ((r.nm === "אלון" && r.v === 10) || (r.nm === "נועם" && r.v === 7)) ks.add(k);
  for (const k of ks) forget(k);
  if (ks.size) console.log(`[social] removed ${ks.size} test entries`);
}
// test hook
export const _reset = () => { crews.clear(); byKey.clear(); boards.clear(); ghosts.clear(); invites.clear(); };
