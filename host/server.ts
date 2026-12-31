import "./config.ts";
import { watchUSB } from "./usb.ts";
import { listen, notices, listenerState } from "./notices.ts";
import { ip, tls } from "./cert.ts";
import { createServer } from "node:https";
import { WebSocketServer } from "ws";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, randomInt, createHash } from "node:crypto";
import { controls, type Session } from "../shared/api.ts";
import { normalize } from "./adapters.ts";
import fs from "node:fs";
import { execFile } from "node:child_process";
const db = new DatabaseSync(
  process.env.DESK_TEST ? "data/test.sqlite" : "data/desk.sqlite",
);
db.exec(
  "PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS devices(hash TEXT PRIMARY KEY);CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY, stamp INTEGER, body TEXT); PRAGMA user_version=1",
);
if (process.argv.includes("--revoke")) {
  db.exec("delete from devices");
  process.exit();
}
const port = Number(process.env.DESK_PORT || 8743);
const server = createServer({ ...tls, minVersion: "TLSv1.2" });
const ws = new WebSocketServer({
  server,
  maxPayload: 2048,
  verifyClient: ({ req }: { req: import("node:http").IncomingMessage }) =>
    req.socket.remoteAddress?.split(".").slice(0, 3).join(".") ===
    ip.split(".").slice(0, 3).join("."),
});
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const valid = (s: string) =>
  !!db.prepare("select hash from devices where hash=?").get(hash(s));
let code = "",
  until = 0,
  attempts = 0;
function pair() {
  code = String(randomInt(10000000, 100000000));
  until = Date.now() + 300000;
  attempts = 0;
  console.log("Pair for 5 minutes:", code);
}
if (process.argv.includes("--pair")) pair();
function log(message: string) {
  try {
    if (
      fs.existsSync("data/desk.log") &&
      fs.statSync("data/desk.log").size > 200000
    )
      fs.renameSync("data/desk.log", "data/previous.log");
    fs.appendFileSync(
      "data/desk.log",
      new Date().toISOString() + " " + message + "\n",
    );
  } catch {}
}
const sessions = new Map<string, Session>();
for (const row of db
  .prepare("select body from events order by rowid desc limit 2000")
  .all()
  .reverse()) {
  const s = JSON.parse(String(row.body));
  sessions.set(s.agent + s.id, s);
}
let running: string[] = [];
let sampling = false;
function sampleProcesses() {
  if (sampling || process.env.DESK_TEST || !clients.size) return;
  sampling = true;
  execFile(
    "tasklist.exe",
    ["/FO", "CSV", "/NH"],
    { windowsHide: true, timeout: 5000 },
    (err, out) => {
      sampling = false;
      const names = new Set(
        out.split(/\r?\n/).map((row) => row.split('"')[1]?.toLowerCase()),
      );
      running = err
        ? []
        : Object.entries({
            Codex: ["codex.exe"],
            "Claude Code": ["claude.exe"],
            Antigravity: ["agy.exe", "antigravity.exe"],
            OpenCode: ["opencode.exe"],
          })
            .filter(([, files]) => files.some((f) => names.has(f)))
            .map(([name]) => name);
    },
  );
}
setInterval(sampleProcesses, 20000).unref();
function snapshot() {
  return JSON.stringify({
    running,
    notices,
    listenerState,
    sessions: [...sessions.values()]
      .sort((a, b) => b.last - a.last)
      .slice(0, 150)
      .map((s) =>
        Date.now() - s.last > 900000 &&
        ["Working", "Attention"].includes(s.status)
          ? { ...s, status: "Unknown" }
          : s,
      ),
  });
}
const clients = new Map<import("ws").WebSocket, string>();
if (!process.env.DESK_TEST)
  listen(() => {
    for (const [client, key] of clients) {
      try {
        if (client.readyState === 1 && valid(key)) client.send(snapshot());
      } catch {
        log("Notice dispatch unavailable");
      }
    }
  });
function scan() {
  try {
    let changed = false;
    for (const file of fs
      .readdirSync("data/inbox")
      .filter((f) => f.endsWith(".json"))
      .map((f) => "data/inbox/" + f)
      .sort((a, b) => fs.statSync(a).mtimeMs - fs.statSync(b).mtimeMs)) {
      let input;
      try {
        input = JSON.parse(fs.readFileSync(file, "utf8"));
      } catch {
        continue;
      }
      const { agent, p } = input;
      const key = agent + (p?.conversationId || p?.session_id);
      const s = normalize(
        agent,
        p,
        sessions.get(key),
        Math.floor(fs.statSync(file).mtimeMs),
      );
      if (
        s &&
        s.last >= (sessions.get(key)?.last ?? 0) &&
        db
          .prepare("insert or ignore into events values(?,?,?)")
          .run(file, s.last, JSON.stringify(s)).changes
      ) {
        sessions.set(key, s);
        changed = true;
      }
      fs.unlinkSync(file);
    }
    if (changed)
      for (const [client, key] of clients)
        if (valid(key)) client.send(snapshot());
  } catch {
    log("Inbox or database unavailable");
  }
}
if (!process.env.DESK_TEST || process.env.DESK_TEST === "isolated") {
  fs.watch("data/inbox", () => setTimeout(scan, 80));
  scan();
  setInterval(scan, 30000);
}
let busy = false;
ws.on("connection", (socket) => {
  const send = (o: any) => {
    if (socket.readyState === 1) socket.send(JSON.stringify(o));
  };
  let token = "",
    last = Date.now();
  const timer = setInterval(() => {
    if (Date.now() - last > (token ? 45000 : 12000)) socket.terminate();
  }, 5000);
  socket.on("close", () => {
    clients.delete(socket);
    clearInterval(timer);
  });
  socket.on("error", () => log("Socket closed"));
  socket.on("message", (raw) => {
    try {
      const m = JSON.parse(raw.toString());
      last = Date.now();
      if (!token) {
        if (
          code &&
          until > last &&
          typeof m.code === "string" &&
          attempts++ < 6 &&
          m.code === code
        ) {
          token = randomBytes(32).toString("hex");
          db.prepare("insert into devices values(?)").run(hash(token));
          code = "";
          send({ token });
        } else if (typeof m.token === "string" && valid(m.token))
          token = m.token;
        else return socket.close(4001, "Pair again");
        clients.set(socket, token);
        sampleProcesses();
        socket.send(snapshot());
        return;
      }
      if (!valid(token)) return socket.close(4001);
      if (typeof m.ping === "number") {
        send({ pong: m.ping });
        return;
      }
      if (m.sync) {
        socket.send(snapshot());
        return;
      }
      if (
        !controls.includes(m.command) ||
        (m.command === "Lock" && m.confirm !== true)
      )
        return send({ result: "Rejected" });
      if (busy && m.command !== "Mic state") return send({ result: "PC busy" });
      if (m.command !== "Mic state") busy = true;
      execFile(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-File",
          "host/control.ps1",
          m.command,
        ],
        { windowsHide: true, timeout: 12000 },
        (err, out) => {
          if (m.command !== "Mic state") busy = false;
          const result = out.trim();
          if (err) log("Control unavailable");
          if (m.command === "Mic state") {
            try {
              const { mic, media, volume } = JSON.parse(result);
              send({
                mic,
                media: typeof media === "string" ? media : "",
                volume: volume || "",
              });
            } catch {
              send({ mic: "Unknown" });
            }
            return;
          }
          send({
            result: err ? "Control unavailable" : result,
            mic: /^Mic (on|muted)$/.test(result) ? result : undefined,
          });
        },
      );
    } catch {
      socket.close(4002);
    }
  });
});
server.listen(port, ip, () => {
  console.log("Pixel Desk", ip, port);
  if (ip === "127.0.0.1" && !process.env.DESK_TEST)
    watchUSB(port, () => clients.size > 0);
});
