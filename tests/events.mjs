import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { once } from "node:events";
import { spawn, execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import WebSocket from "ws";
mkdirSync("out", { recursive: true });
const dir = mkdtempSync(resolve("out/sim-"));
mkdirSync(dir + "/host");
copyFileSync("host/hook.mjs", dir + "/host/hook.mjs");
const host = spawn(process.execPath, [resolve("host/server.ts"), "--pair"], {
  cwd: dir,
  env: {
    ...process.env,
    DESK_IP: "127.0.0.1",
    DESK_TEST: "isolated",
    DESK_PORT: "18749",
  },
});
host.stderr.pipe(process.stderr);
const timer = setTimeout(() => {
  host.kill();
  process.exit(1);
}, 15000);
try {
  let log = "";
  for await (const x of host.stdout) {
    log += x;
    if (log.includes("18749")) break;
  }
  const socket = new WebSocket("wss://127.0.0.1:18749", {
    ca: readFileSync(dir + "/data/root.pem"),
  });
  await once(socket, "open");
  let sessions = [];
  socket.on("message", (data) => {
    const m = JSON.parse(data);
    if (m.sessions) sessions = m.sessions;
  });
  socket.send(JSON.stringify({ code: log.match(/\d{8}/)[0] }));
  await once(socket, "message");
  const hook = (agent, id, event) =>
    execFileSync(process.execPath, ["host/hook.mjs", agent], {
      cwd: dir,
      input: JSON.stringify({
        cwd: "D:/test",
        session_id: id,
        hook_event_name: event,
        prompt: "PRIVATE",
        conversationId: id,
      }),
    });
  hook("Codex", "a", "UserPromptSubmit");
  hook("Codex", "b", "PermissionRequest");
  hook("Antigravity", "c", "PreInvocation");
  hook("Claude Code", "d", "StopFailure");
  hook("OpenCode", "e", "busy");
  async function wait(fn) {
    for (let i = 0; i < 50 && !fn(); i++)
      await new Promise((r) => setTimeout(r, 50));
    assert(fn());
  }
  await wait(() => sessions.length === 5);
  assert(!JSON.stringify(sessions).includes("PRIVATE"));
  assert.equal(sessions.find((x) => x.id === "b").status, "Attention");
  hook("Codex", "b", "Stop");
  await wait(() => sessions.find((x) => x.id === "b").status === "Completed");
  assert.equal(sessions.length, 5);
  socket.close();
  console.log("Isolated hook → SQLite → WSS test passed");
} finally {
  clearTimeout(timer);
  host.kill();
}
