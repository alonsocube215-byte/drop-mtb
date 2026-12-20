import crypto from "crypto";
import { Pool } from "pg";

// Persistent player progress. Identity = a random secret key generated in the player's browser;
// the server stores only its SHA-256 hash. PostgreSQL when DATABASE_URL is set, otherwise memory (dev).
export type Save = { money: number; xp: number; owned: string[]; cur: string; bikes: Record<string, unknown>; [k: string]: unknown };
export type Profile = { name: string; data: Save; updatedAt: number };

const DB_URL = process.env.DATABASE_URL || "";
const LOCAL_DB = /@(localhost|127\.0\.0\.1)[:/]/.test(DB_URL);
const pool = DB_URL ? new Pool({ connectionString: DB_URL, ssl: LOCAL_DB ? false : { rejectUnauthorized: true }, max: 5, connectionTimeoutMillis: 10000 }) : null;
// hosted databases drop idle connections; without a listener that error would crash the whole server
pool?.on("error", e => console.error("[profiles] idle connection lost:", e.message));
let ready = false;
const mem = new Map<string, Profile>();
export const dbEnabled = () => ready; // true only after the database actually answered
export const dbPool = () => (ready ? pool : null); // shared with social.ts (crews, leaderboards, ghosts)
export const dbConfigured = !!pool;

export async function initDb(): Promise<void> {
  if (!pool) { console.log("[profiles] no DATABASE_URL – using in-memory store"); return; }
  try {
  await pool.query(`CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL DEFAULT '',
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  ready = true;
  console.log("[profiles] PostgreSQL ready");
  } catch (e: any) {
    console.error("[profiles] database not reachable, retrying in 15 s:", e.message);
    setTimeout(initDb, 15000);
  }
}

export const hashId = (pid: unknown): string | null =>
  typeof pid === "string" && /^[a-f0-9]{32,64}$/.test(pid) ? crypto.createHash("sha256").update(pid).digest("hex") : null;

export async function loadProfile(id: string): Promise<Profile | null> {
  if (!pool) return mem.get(id) || null;
  const r = await pool.query("SELECT name, data, extract(epoch from updated_at)*1000 AS t FROM players WHERE id=$1", [id]);
  return r.rows[0] ? { name: r.rows[0].name, data: r.rows[0].data, updatedAt: Number(r.rows[0].t) } : null;
}

export async function storeProfile(id: string, p: Profile) {
  if (!pool) { mem.set(id, p); return; }
  await pool.query(
    `INSERT INTO players (id, name, data, updated_at) VALUES ($1,$2,$3,now())
     ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, data=EXCLUDED.data, updated_at=now()`,
    [id, p.name, JSON.stringify(p.data)]);
}

const intOk = (v: unknown, max: number) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;
const ID_RE = /^[a-z0-9_\-]{1,24}$/i;

// Validate a save sent by the client. Money/XP may only grow at a plausible rate since the last stored save
// (generous: tricks and drops earn quickly). Spending (money going down) is always allowed.
export function validateSave(raw: any, prev: Profile | null, now = Date.now()): Save | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (JSON.stringify(raw).length > 20000) return null;
  if (!intOk(raw.money, 10_000_000) || !intOk(raw.xp, 100_000_000)) return null;
  if (!Array.isArray(raw.owned) || raw.owned.length > 64 || !raw.owned.every((b: unknown) => typeof b === "string" && ID_RE.test(b))) return null;
  if (typeof raw.cur !== "string" || !raw.owned.includes(raw.cur)) return null;
  if (!raw.bikes || typeof raw.bikes !== "object") return null;
  if (prev) {
    const secs = Math.max(1, (now - prev.updatedAt) / 1000);
    const maxXp = prev.data.xp + 600 + secs * 60, maxMoney = prev.data.money + 500 + secs * 50;
    if (raw.xp > maxXp || raw.money > maxMoney) return null;
  }
  return raw as Save;
}
