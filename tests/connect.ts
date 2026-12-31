import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import WebSocket from "ws";
test(
  "WSS TLS, auth, replay, reconnect, invalid controls and heartbeat",
  { timeout: 20000 },
  async () => {
    const proc = spawn(process.execPath, ["host/server.ts", "--pair"], {
      env: {
        ...process.env,
        DESK_TEST: "yes",
        DESK_IP: "127.0.0.1",
        DESK_PORT: "18743",
      },
    });
    proc.stderr.pipe(process.stderr);
    try {
      let log = "";
      for await (const str of proc.stdout) {
        log += str;
        if (log.includes("18743")) break;
      }
      const code = log.match(/\d{8}/)![0];
      async function open() {
        const ws = new WebSocket("wss://127.0.0.1:18743", {
          ca: readFileSync("data/root.pem"),
        });
        await once(ws, "open");
        return ws;
      }
      async function receive(ws: WebSocket) {
        return JSON.parse(String((await once(ws, "message"))[0]));
      }
      const bad = await open();
      bad.send('{"command":"Lock"}');
      assert.equal((await once(bad, "close"))[0], 4001);
      const w = await open();
      w.send(JSON.stringify({ code }));
      const { token } = await receive(w);
      assert(token);
      w.close();
      const replay = await open();
      replay.send(JSON.stringify({ code }));
      assert.equal((await once(replay, "close"))[0], 4001);
      const ws = await open();
      ws.send(JSON.stringify({ token }));
      assert.deepEqual((await receive(ws)).sessions, []);
      ws.send('{"command":"arbitrary"}');
      assert.equal((await receive(ws)).result, "Rejected");
      ws.send('{"ping":12}');
      assert.equal((await receive(ws)).pong, 12);
      ws.close();
    } finally {
      proc.kill();
    }
  },
);
