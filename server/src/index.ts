import http from "http";
import express from "express";
import { Server, matchMaker } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { WorldRoom } from "./WorldRoom";
import { initDb, dbEnabled } from "./profiles";
import { initSocial } from "./social";

const PORT = Number(process.env.PORT || 2567);
// Comma-separated list of allowed web origins (e.g. https://alonsocube215-byte.github.io). Empty = allow all (dev).
const ORIGINS = (process.env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);

const app = express();
app.use((req, res, next) => {
  const o = req.headers.origin;
  if (o && (ORIGINS.length === 0 || ORIGINS.includes(o))) {
    res.setHeader("Access-Control-Allow-Origin", o);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  }
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.get("/health", (_req, res) => res.json({ ok: true, t: Date.now(), db: dbEnabled(), up: Math.round(process.uptime()) }));
// small public listing: how many riders are in each room (used by the menu)
app.get("/rooms", async (_req, res) => {
  const rooms = await matchMaker.query({ name: "world" });
  res.json(rooms.map(r => ({ code: r.metadata?.code ?? "world", clients: r.clients })));
});

const server = http.createServer(app);
const gameServer = new Server({
  transport: new WebSocketTransport({
    server,
    verifyClient: (info: any, next: (ok: boolean) => void) => {
      const o = info.origin || info.req?.headers?.origin;
      next(ORIGINS.length === 0 || !o || ORIGINS.includes(o));
    },
  }),
});

// One room type; rooms are separated by an invitation code ("world" = the public room)
gameServer.define("world", WorldRoom).filterBy(["code"]);

initDb().catch(e => console.error("[profiles] init failed", e)).finally(() => initSocial());
gameServer.listen(PORT).then(() => {
  console.log(`[drop-mtb] multiplayer server on :${PORT} (origins: ${ORIGINS.join(", ") || "any"})`);
});
