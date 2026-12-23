import { Room, Client } from "colyseus";
import { Schema, MapSchema, type } from "@colyseus/schema";
import { hashId, loadProfile, storeProfile, validateSave, Profile } from "./profiles";
import * as path from "path";
import * as SO from "./social";
// world events: the same plain-JS core runs here and in the browser (works from dist/ and from src/)
// eslint-disable-next-line @typescript-eslint/no-var-requires
const EVCORE: any = require(path.join(__dirname, "..", "src", "eventsCore.js"));

// Public roster: names/colours/bikes only. Positions are NOT in the synced state;
// they are sent per-client as "snap" messages filtered by distance (interest management).
const envNum = (k: string, d: number) => { const v = Number(process.env[k]); return Number.isFinite(v) && v > 0 ? v : d };
const envFrac = (k: string, d: number) => { const s = process.env[k], v = Number(s); return s !== undefined && s !== "" && Number.isFinite(v) && v >= 0 && v <= 1 ? v : d };
const envList = (k: string, d: number[]) => { const v = (process.env[k] || "").split(",").map(Number); return v.length === d.length && v.every(x => Number.isFinite(x) && x >= 0) && v.some(x => x > 0) ? v : d };
const ENV_CFG = { seed: envNum("DROP_ENV_SEED", 20261220) | 0, day: envNum("DROP_DAY_SEC", 2880), nf: envNum("DROP_NIGHT_FRAC", .3), wb: envNum("DROP_WX_SEC", 720),
  // weather: relative chance of clear / partly / overcast / light rain / heavy rain, then fog, gale and morning-mist chance (0..1); season 1 = rain follows the real month
  w: envList("DROP_WX_WEIGHTS", [34, 25, 15, 14, 8]), fog: envFrac("DROP_FOG", .1), gale: envFrac("DROP_GALE", .16), mist: envFrac("DROP_MIST", .45), season: envFrac("DROP_SEASON", 1) };

export class PlayerInfo extends Schema {
  @type("string") name = "רוכב";
  @type("string") color = "#f2c230";
  @type("string") bike = "kaktus";
  @type("string") crew = ""; // crew name tag (social.ts)
  @type("string") look = ""; // appearance code (looks.js LK.code), '' = default gear
}

export class WorldState extends Schema {
  @type("string") code = "";
  @type({ map: PlayerInfo }) players = new MapSchema<PlayerInfo>();
}

type Pose = {
  m: string; x: number; y: number; z: number; rx: number; ry: number; rz: number;
  s: number; c: number; l: number; d: number; t: number;
  q: number; // how dirty the bike is, packed (dirt.js code())
  crash: [number, number, number, number] | null; // how the rider crashed: kind, speed, vertical speed, side – lets others replay the fall
};

const AMB_RADIUS = 280;         // metres: living-world sync reaches only riders this close
const OBJ_N = 19;               // integers per movable street object (interact.js pack)
const OBJ_KEEP = 30 * 60 * 1000; // a moved object keeps its place this long, then returns to where the map puts it
const OBJ_MAX = 600;            // how many moved objects the room remembers (oldest go first)
const OBJ_REACH = 70;           // metres: nobody can move an object farther than this from themselves
const VIEW_RADIUS = 400;        // metres: players farther than this are not sent to you
const MAX_SPEED = 45;           // m/s – generous (downhill + teleport between spawn points handled separately)
const TELEPORT_MIN = 60;        // a jump larger than this is treated as a respawn/teleport, rate-limited
const BOUND = 6000;             // |x|,|z| limit in metres (the whole city fits in ~4.5 km)
const SNAP_HZ = 10;
const NAME_RE = /^[\p{L}\p{N} _\-'".]{1,16}$/u;
const COLOR_RE = /^#[0-9a-f]{6}$/i;
const BIKE_RE = /^[a-z0-9_\-]{1,24}$/i;
const LOOK_RE = /^a[0-9a-z]{4,40}$/;

const num = (v: unknown, lo: number, hi: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null;

export class WorldRoom extends Room<WorldState> {
  maxClients = 30;
  private poses = new Map<string, Pose>();
  private lastTeleport = new Map<string, number>();
  private msgCount = new Map<string, number>();
  private pids = new Map<string, string>();          // sessionId -> hashed player id
  private profiles = new Map<string, Profile | null>();
  private lastSave = new Map<string, number>();
  private lastWhere = new Map<string, number>();
  private ev: any = new EVCORE.Host();
  private evTick = 0;
  private ghostReq = new Map<string, { r: string; t: number }>(); // sessionId -> route record waiting for its ghost upload

  onCreate(options: { code?: string }) {
    this.setState(new WorldState());
    this.state.code = String(options.code || "world").slice(0, 12);
    this.setPatchRate(1000 / 4); // roster changes rarely
    this.autoDispose = this.state.code !== "world"; // the public world room stays alive

    this.onMessage("pose", (client, raw: any) => this.onPose(client, raw));
    this.onMessage("profile", (client, raw: any) => this.onProfile(client, raw));
    this.onMessage("save", (client, raw: any) => this.onSave(client, raw));

    this.onMessage("where", (client) => this.onWhere(client));
    // world events: join/leave an event, trick points during a score event
    this.onMessage("evJoin", (client, raw: any) => {
      if (!this.budget(client) || !raw || typeof raw.id !== "string") return;
      const nm = this.state.players.get(client.sessionId)?.name || "רוכב";
      const key = this.pids.get(client.sessionId), c = key ? SO.crewOf(key) : null;
      if (this.ev.join(client.sessionId, key || client.sessionId, nm, raw.id.slice(0, 24), c?.id, c?.name)) this.evBroadcast();
    });
    this.onMessage("evLeave", (client, raw: any) => {
      if (!this.budget(client) || !raw || typeof raw.id !== "string") return;
      if (this.ev.leave(client.sessionId, raw.id.slice(0, 24))) this.evBroadcast();
    });
    this.onMessage("evList", (client) => { if (this.budget(client)) client.send("ev", this.ev.list(Date.now())) });
    this.onMessage("evPts", (client, raw: any) => {
      if (!this.budget(client) || !raw) return;
      this.ev.pts(client.sessionId, num(raw.p, 0, 5000) ?? 0, Date.now());
    });

    // living world: positions of ambient cars / delayed residents, relayed between riders who are close to each other.
    // Decorative only (never touches scores or progress): checked, rate-limited, and sent only within AMB_RADIUS.
    this.onMessage("amb", (client, raw: any) => this.onAmb(client, raw));

    // street objects that somebody moved (cones, bins, bottles…): the room keeps the last place of each one,
    // relays it to riders nearby, and lets only one rider at a time move the same object.
    this.onMessage("obj", (client, raw: any) => this.onObj(client, raw));
    this.onMessage("objGet", (client) => this.onObjGet(client));

    // ---- social: crews, leaderboards, ghosts (social.ts). All on request; nothing streamed ----
    const K = (client: Client) => this.pids.get(client.sessionId);
    const err = (client: Client, e: string) => client.send("crewErr", { e });
    const nameOf = (client: Client) => this.state.players.get(client.sessionId)?.name || "רוכב";
    this.onMessage("crewGet", (client) => { if (!this.budget(client)) return; const k = K(client); const c = k ? SO.crewOf(k) : null; client.send("crew", c && k ? { ...SO.crewView(c, this.online()), you: SO.short(k) } : null); if (k) client.send("crewInvs", SO.pendingInvites(k)); });
    this.onMessage("crewNew", (client, raw: any) => {
      if (!this.budget(client)) return; const k = K(client); if (!k) return err(client, "אין חיבור לשמירה – אי אפשר לפתוח חבורה");
      const r = SO.crewNew(k, nameOf(client), raw?.n); if (typeof r === "string") return err(client, r); this.pushCrew(r);
    });
    this.onMessage("crewInv", (client, raw: any) => {
      if (!this.budget(client)) return; const k = K(client); if (!k) return;
      const to = this.clients.find(c => c.sessionId === raw?.to), tk = to && K(to);
      if (!to || !tk || tk === k) return err(client, "הרוכב לא מחובר עם שמירה");
      const r = SO.crewInvite(k, tk); if (typeof r === "string") return err(client, r);
      to.send("crewInvs", SO.pendingInvites(tk)); client.send("crewOk", { m: "ההזמנה נשלחה ל" + nameOf(to) });
    });
    this.onMessage("crewYes", (client, raw: any) => {
      if (!this.budget(client)) return; const k = K(client); if (!k) return;
      const r = SO.crewAccept(k, nameOf(client), raw?.id); if (typeof r === "string") return err(client, r); this.pushCrew(r);
    });
    this.onMessage("crewNo", (client, raw: any) => { if (!this.budget(client)) return; const k = K(client); if (k) { SO.crewDecline(k, raw?.id); client.send("crewInvs", SO.pendingInvites(k)); } });
    this.onMessage("crewOut", (client) => {
      if (!this.budget(client)) return; const k = K(client); if (!k) return;
      const c = SO.crewLeave(k); this.tagOf(k, ""); client.send("crew", null); if (c && c.members.length) this.pushCrew(c);
    });
    this.onMessage("crewKick", (client, raw: any) => {
      if (!this.budget(client)) return; const k = K(client); if (!k) return;
      const r = SO.crewKick(k, raw?.m); if (typeof r === "string") return err(client, r);
      this.tagOf(r.k, ""); for (const c of this.clients) if (K(c) === r.k) c.send("crew", null); this.pushCrew(r.c);
    });
    this.onMessage("lbForget", (client) => { const k = K(client); if (k && this.budget(client)) { SO.forget(k); client.send("crewOk", { m: "הוסרת מהטבלאות" }); } });
    this.onMessage("lbGet", (client, raw: any) => { if (!this.budget(client)) return; const r = SO.topOf(raw?.b, K(client) || client.sessionId); if (r) client.send("lb", r); });
    this.onMessage("ghostGet", async (client, raw: any) => { if (!this.budget(client)) return; const g = await SO.ghostGet(raw?.r); client.send("ghost", g ? { r: raw.r, ...g } : { r: String(raw?.r || "").slice(0, 20) }); });
    this.onMessage("ghostPut", (client, raw: any) => {
      if (!this.budget(client)) return; const q = this.ghostReq.get(client.sessionId), k = K(client);
      if (!q || !k || !raw || raw.r !== q.r) return; this.ghostReq.delete(client.sessionId);
      const [t, s] = q.r.split(":"), cp = EVCORE.spotOf(t, Number(s));
      const ok = SO.ghostPut(k, nameOf(client), q.r, q.t, raw.d, cp[0], cp[cp.length - 1]);
      client.send("crewOk", { m: ok ? "הרוח שלך נשמרה כשיא המסלול" : "" });
    });

    // per-second message budget (anti-flood): 30 msgs/s per client
    this.clock.setInterval(() => this.msgCount.clear(), 1000);
    // interest-managed snapshots. NOTE: room.clock only ticks with the simulation interval
    // (or the patch rate, 4 Hz here), so the 10 Hz snapshot loop must BE the simulation interval.
    this.setSimulationInterval(() => this.sendSnaps(), 1000 / SNAP_HZ);
  }

  async onJoin(client: Client, options: any) {
    const p = new PlayerInfo();
    this.applyProfile(p, options || {});
    this.state.players.set(client.sessionId, p);
    client.send("ev", this.ev.list(Date.now()));
    /* עולם דינמי: הגדרות השעון ומזג האוויר המשותפים (פעם אחת; הלקוח מחשב לבד לפי שעון השרת) */
    client.send("env", { ...ENV_CFG, amb: 1, obj: 1 }); // amb/obj: this server relays living-world and street-object messages
    // persistent progress: load by hashed secret key and send it back to this player only
    const id = hashId(options?.pid);
    if (id) {
      try {
        const prof = await loadProfile(id);
        this.pids.set(client.sessionId, id); // saving is enabled only after a successful load, so a DB hiccup can't overwrite progress
        this.profiles.set(client.sessionId, prof);
        client.send("progress", prof ? { data: prof.data, updatedAt: prof.updatedAt } : { data: null });
        SO.crewRename(id, p.name); const c = SO.crewOf(id); if (c) { p.crew = c.name; client.send("crew", { ...SO.crewView(c, this.online()), you: SO.short(id) }); }
        const inv = SO.pendingInvites(id); if (inv.length) client.send("crewInvs", inv);
      } catch (e) { console.error("[profiles] load failed", e); client.send("progress", { data: null, error: true }); }
    }
  }

  private async onSave(client: Client, raw: any) {
    const id = this.pids.get(client.sessionId);
    if (!id || !this.budget(client)) return;
    const now = Date.now();
    if (now - (this.lastSave.get(client.sessionId) || 0) < 4000) return; // at most one save per 4 s
    this.lastSave.set(client.sessionId, now);
    const prev = this.profiles.get(client.sessionId) || null;
    const data = validateSave(raw, prev, now);
    if (!data) { client.send("saveRejected", {}); return; }
    const prof: Profile = { name: this.state.players.get(client.sessionId)?.name || "רוכב", data, updatedAt: now };
    try { await storeProfile(id, prof); this.profiles.set(client.sessionId, prof); client.send("saved", { at: now }); }
    catch (e) { console.error("[profiles] store failed", e); client.send("saveRejected", {}); } // the client will retry
  }

  async onLeave(client: Client, consented: boolean) {
    // keep the slot for 20 s so a flaky connection can reconnect without losing its rider
    if (!consented) {
      try { await this.allowReconnection(client, 20); return; } catch { /* timed out */ }
    }
    this.state.players.delete(client.sessionId);
    this.ev.drop(client.sessionId);
    this.poses.delete(client.sessionId); this.lastAmb.delete(client.sessionId); this.lastObjGet.delete(client.sessionId);
    this.pids.delete(client.sessionId); this.profiles.delete(client.sessionId); this.lastSave.delete(client.sessionId);
    this.lastTeleport.delete(client.sessionId); this.lastWhere.delete(client.sessionId); this.ghostReq.delete(client.sessionId);
  }

  private online() { return new Set(this.pids.values()); }
  private tagOf(k: string, name: string) { for (const [sid, pk] of this.pids) if (pk === k) { const p = this.state.players.get(sid); if (p) p.crew = name; } }
  // crew changed: every member in this room gets the new view and name tag (members elsewhere refresh with crewGet)
  private pushCrew(c: SO.Crew) {
    const on = this.online(), view = SO.crewView(c, on), ks = new Set(c.members.map(m => m.k));
    for (const cl of this.clients) { const k = this.pids.get(cl.sessionId); if (k && ks.has(k)) { cl.send("crew", { ...view, you: SO.short(k) }); const p = this.state.players.get(cl.sessionId); if (p) p.crew = c.name; } }
  }

  private objs = new Map<number, { a: number[]; by: string; t: number }>(); // object id -> last state, who moved it, when
  private lastObjGet = new Map<string, number>();
  private objOk(a: number[], me: Pose): boolean {
    if (!(a[0] >= 0) || a[1] < 0 || a[1] > 31 || a[2] < 10 || a[2] > 5000 || a[3] < 0 || a[3] > 1000) return false;
    if (Math.abs(a[4]) > BOUND * 100 || Math.abs(a[6]) > BOUND * 100 || Math.abs(a[5]) > 60000) return false;
    if (Math.hypot(a[4] / 100 - me.x, a[6] / 100 - me.z) > OBJ_REACH || Math.abs(a[5] / 100 - me.y) > 40) return false;
    const q = Math.hypot(a[7], a[8], a[9], a[10]); if (q < 900 || q > 1100) return false;
    return Math.hypot(a[11], a[12], a[13]) <= 30 * 50 && Math.hypot(a[14], a[15], a[16]) <= 90 * 20 && a[17] >= 0 && a[17] <= 15 && (a[18] === 0 || a[18] === 1);
  }
  private onObj(client: Client, raw: any) {
    if (!this.budget(client) || !Array.isArray(raw) || !raw.length || raw.length % OBJ_N || raw.length > OBJ_N * 8 || !raw.every((n: any) => Number.isSafeInteger(n))) return;
    const now = Date.now(), id = client.sessionId, me = this.poses.get(id); if (!me || me.m !== "city") return;
    const out: number[] = [];
    for (let i = 0; i < raw.length; i += OBJ_N) {
      const a: number[] = raw.slice(i, i + OBJ_N); if (!this.objOk(a, me)) continue;
      const cur = this.objs.get(a[0]);
      if (cur && cur.by !== id && cur.a[18] === 1 && now - cur.t < 600) { // still being moved by someone else: only a nearer rider may take over
        const o = this.poses.get(cur.by), d = (p: Pose) => Math.hypot(p.x - a[4] / 100, p.z - a[6] / 100);
        if (o && now - o.t < 3000 && d(o) <= d(me) + .5) continue;
      }
      this.objs.delete(a[0]); this.objs.set(a[0], { a, by: id, t: now }); out.push(...a);
    }
    while (this.objs.size > OBJ_MAX) this.objs.delete(this.objs.keys().next().value as number);
    if (!out.length) return;
    for (const c of this.clients) {
      if (c.sessionId === id) continue; const p = this.poses.get(c.sessionId);
      if (p && p.m === "city" && now - p.t < 10000 && Math.hypot(p.x - me.x, p.z - me.z) <= AMB_RADIUS) c.send("obj", [id, out]);
    }
  }
  // what was moved around me (on entering, and every ~160 m)
  private onObjGet(client: Client) {
    const now = Date.now(), id = client.sessionId, me = this.poses.get(id);
    if (!this.budget(client) || now - (this.lastObjGet.get(id) || 0) < 1500 || !me || me.m !== "city") return;
    this.lastObjGet.set(id, now); const out: number[] = [];
    for (const [k, o] of this.objs) { if (now - o.t > OBJ_KEEP) { this.objs.delete(k); continue; } if (Math.hypot(o.a[4] / 100 - me.x, o.a[6] / 100 - me.z) <= AMB_RADIUS + 60 && out.length < OBJ_N * 300) out.push(...o.a); }
    if (out.length) client.send("objs", out);
  }

  private lastAmb = new Map<string, number>();
  private onAmb(client: Client, raw: any) {
    if (!this.budget(client) || !raw || typeof raw !== "object") return;
    const now = Date.now(), id = client.sessionId, me = this.poses.get(id);
    if (!me || me.m !== "city" || now - (this.lastAmb.get(id) || 0) < 240) return;
    const ok = (a: any, w: number, max: number) => Array.isArray(a) && a.length % w === 0 && a.length <= w * max && a.every((n: any) => Number.isInteger(n) && Math.abs(n) < 2e9);
    const v = ok(raw.v, 9, 34) ? raw.v : [], a = ok(raw.a, 3, 36) ? raw.a : [];
    if (!v.length && !a.length) return;
    this.lastAmb.set(id, now);
    const out = [id, Math.round(me.x), Math.round(me.z), v, a];
    for (const c of this.clients) {
      if (c.sessionId === id) continue;
      const p = this.poses.get(c.sessionId);
      if (p && p.m === "city" && now - p.t < 10000 && Math.hypot(p.x - me.x, p.z - me.z) <= AMB_RADIUS) c.send("amb", out);
    }
  }

  private budget(client: Client): boolean {
    const n = (this.msgCount.get(client.sessionId) || 0) + 1;
    this.msgCount.set(client.sessionId, n);
    return n <= 30;
  }

  private applyProfile(p: PlayerInfo, o: any) {
    const name = typeof o.name === "string" ? o.name.trim().slice(0, 16) : "";
    if (name && NAME_RE.test(name)) p.name = name;
    if (typeof o.color === "string" && COLOR_RE.test(o.color)) p.color = o.color;
    if (typeof o.bike === "string" && BIKE_RE.test(o.bike)) p.bike = o.bike;
    if (typeof o.look === "string" && (o.look === "" || LOOK_RE.test(o.look))) p.look = o.look;
  }

  private onProfile(client: Client, raw: any) {
    if (!this.budget(client)) return;
    const p = this.state.players.get(client.sessionId);
    if (p && raw && typeof raw === "object") this.applyProfile(p, raw);
  }

  // "Teleport to a friend": the asking player gets the current position of everyone in this room.
  // Sent only on request (not part of the snapshots) and at most twice a second per player.
  private onWhere(client: Client) {
    if (!this.budget(client)) return;
    const now = Date.now();
    if (now - (this.lastWhere.get(client.sessionId) || 0) < 450) return;
    this.lastWhere.set(client.sessionId, now);
    const out: any[] = [];
    for (const [id, p] of this.poses) {
      if (id === client.sessionId || now - p.t > 10000) continue;
      out.push([id, p.x, p.z, p.ry, p.m]);
    }
    client.send("where", out);
  }

  // Authoritative validation of client-simulated movement
  private onPose(client: Client, raw: any) {
    if (!this.budget(client) || !raw || typeof raw !== "object") return;
    const x = num(raw.x, -BOUND, BOUND), y = num(raw.y, -500, 1500), z = num(raw.z, -BOUND, BOUND);
    const rx = num(raw.rx, -10, 10), ry = num(raw.ry, -100, 100), rz = num(raw.rz, -10, 10);
    if (x === null || y === null || z === null || rx === null || ry === null || rz === null) return;
    const m = typeof raw.m === "string" ? raw.m.slice(0, 12) : "city";
    const now = Date.now();
    const prev = this.poses.get(client.sessionId);
    if (prev && prev.m === m) {
      const dt = Math.max(0.05, (now - prev.t) / 1000);
      const dist = Math.hypot(x - prev.x, z - prev.z);
      if (dist > TELEPORT_MIN) {
        // respawn / teleport between spawn points: allowed at most once per 2 s
        const lt = this.lastTeleport.get(client.sessionId) || 0;
        if (now - lt < 2000) return;
        this.lastTeleport.set(client.sessionId, now);
      } else if (dist / dt > MAX_SPEED) {
        return; // impossible speed: reject the update (client keeps simulating; others keep last valid pose)
      }
    }
    this.poses.set(client.sessionId, {
      m, x, y, z, rx, ry, rz,
      s: num(raw.s, -1000, 1000) ?? 0,
      c: num(raw.c, -1000, 1000) ?? 0,
      l: num(raw.l, -1, 1) ?? 0,
      d: raw.d ? 1 : 0,
      crash: raw.d && num(raw.ct, 0, 5) !== null
        ? [Math.floor(raw.ct), num(raw.cv, -30, 30) ?? 0, num(raw.cy, -30, 30) ?? 0, raw.cs === -1 ? -1 : 1]
        : null,
      q: Math.floor(num(raw.q, 0, 16777215) ?? 0), // 24-bit summary of how dirty the bike is (visual only)
      t: now,
    });
    if (m === "city") this.ev.pose(client.sessionId, x, z, now);
  }

  // event list goes to everyone only when it changed (phases, joins, checkpoints); results only to participants
  private evBroadcast() { this.broadcast("ev", this.ev.list(Date.now())) }
  private evStep() {
    const now = Date.now();
    this.ev.np = Math.max(1, [...this.poses.values()].filter(p => p.m === "city" && now - p.t < 10000).length); // group events only with 2+ riders
    if (this.ev.tick(now)) this.evBroadcast();
    for (const [id, msg] of this.ev.flush()) {
      // leaderboards from the validated result (also for riders who already disconnected); keys never leave the server
      let rid: string | null = null; try { rid = SO.recordResult(msg); } catch (e) { console.error("[social] record", e); }
      delete msg._k; delete msg._n; delete msg._c;
      const cl = this.clients.find(c => c.sessionId === id); if (!cl) continue;
      cl.send("evr", msg);
      if (rid) { this.ghostReq.set(id, { r: rid, t: msg.v }); cl.send("ghostReq", { r: rid }); }
    }
  }

  // Interest management: each client only receives riders within VIEW_RADIUS on the same map
  private sendSnaps() {
    const now = Date.now();
    if (++this.evTick >= SNAP_HZ) { this.evTick = 0; this.evStep() } // events: once a second
    for (const client of this.clients) {
      const me = this.poses.get(client.sessionId);
      const out: any[] = [];
      for (const [id, p] of this.poses) {
        if (id === client.sessionId || now - p.t > 5000) continue;
        if (me && (p.m !== me.m || Math.hypot(p.x - me.x, p.z - me.z) > VIEW_RADIUS)) continue;
        out.push([id, p.x, p.y, p.z, p.rx, p.ry, p.rz, p.s, p.c, p.l, p.d, p.m, ...(p.crash || (p.q ? [null, null, null, null] : [])), ...(p.q ? [p.q] : [])]);
      }
      client.send("snap", out);
    }
  }
}
