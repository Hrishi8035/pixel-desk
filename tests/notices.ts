import test from "node:test";
import assert from "node:assert/strict";
import { ingest, notices } from "../host/notices.ts";
test("accept only supported senders and event types; discard content and duplicates", () => {
  const at = Date.now();
  for (const agent of ["Codex", "Claude", "Antigravity", "OpenCode"]) {
    for (const [i, event] of [
      "Notification",
      "Attention",
      "Completed",
    ].entries()) {
      const msg = JSON.stringify({
        at,
        agent,
        event,
        key: agent + "-" + i + "-" + at,
        body: "private",
      });
      assert.equal(ingest(msg), true);
      assert.equal(ingest(msg), false);
    }
  }
  assert.equal(notices.length, 12);
  assert(!JSON.stringify(notices).includes("private"));
  for (const [agent, event, stamp] of [
    ["Other", "Completed", at],
    ["Codex", "invalid", at],
    ["Codex", "Completed", at - 900000],
  ]) {
    assert.equal(
      ingest(
        JSON.stringify({
          agent,
          event,
          key: agent + "-99-" + stamp,
          at: stamp,
        }),
      ),
      false,
    );
  }
});
