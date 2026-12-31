import test from "node:test";
import assert from "node:assert/strict";
import {
  action,
  defaults,
  fresh,
  left,
  swipe,
  duration,
  night,
} from "../ui/timer.ts";
import { normalize } from "../host/adapters.ts";
test("offline deadline, pause and restore", () => {
  const s = fresh(defaults);
  action(s, defaults, "Start", 1000);
  action(s, defaults, "Pause", 61000);
  assert.equal(left(s, 999999), 1440);
  action(s, defaults, "Resume", 101000);
  assert.equal(duration(left(JSON.parse(JSON.stringify(s)), 1421000)), "02:00");
  assert.equal(night("03:00", "23:00", "07:00"), true);
  assert.equal(swipe(-80, 12), 1);
  assert.equal(swipe(80, 90), 0);
});
test("rotation, water, snooze, long rest and history", () => {
  let t = 10000;
  const s = fresh(defaults);
  const doIt = (a: string) => action(s, defaults, a, t);
  doIt("Start");
  for (let i = 0; i < 4; i++) {
    t = s.end;
    doIt("tick");
    assert.equal(s.move, i);
    assert.equal(s.total, i === 3 ? 900 : 300);
    doIt("Done");
    if (i % 2) {
      assert.equal(s.move, 6);
      doIt("Snooze");
      t = s.end;
      doIt("tick");
      doIt("Done");
    }
    assert.equal(s.move, 7);
    doIt("Start focus");
  }
  assert.equal(s.history.filter((x) => x.kind === "Water").length, 2);
});
test("independent adapters, errors, attention, unknown and privacy", () => {
  for (const [agent, event, status] of [
    ["Codex", "PermissionRequest", "Attention"],
    ["Claude Code", "StopFailure", "Error"],
    ["OpenCode", "busy", "Working"],
    ["Antigravity", "Stop", "Idle"],
    ["Codex", "Stop", "Completed"],
    ["Claude Code", "SessionEnd", "Disconnected"],
    ["OpenCode", "new", "Unknown"],
  ]) {
    const p = {
      session_id: "a",
      conversationId: "a",
      hook_event_name: event,
      prompt: "secret",
    };
    const row = normalize(agent, p)!;
    assert.equal(row.status, status);
    assert(!JSON.stringify(row).includes("secret"));
    assert.equal(normalize(agent, p, row)?.attention, row.attention);
  }
  assert(!normalize("other", {}));
});
