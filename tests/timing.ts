import test from "node:test";
import assert from "node:assert/strict";
import { fresh, defaults, action, left, night, duration } from "../ui/timer.ts";
function clock(overrides = {}) {
  const c = { ...defaults, ...overrides },
    s = fresh(c);
  let t = 100000;
  function step(a = "tick", ms = 0) {
    t += ms;
    action(s, c, a, t);
    return left(s, t);
  }
  return { s, c, step };
}
test("12 complete cycles: six exercises, every second hydration, every fourth long break and manual restart", () => {
  const { s, step } = clock();
  for (let i = 1; i <= 12; i++) {
    step("Start");
    assert.equal(step("tick", 1379999) > 120, true);
    assert.equal(step("tick", 1), 120);
    assert.equal(step("tick", 119999) > 0, true);
    step("tick", 1);
    assert.equal(s.count, i);
    assert.equal(s.move, (i - 1) % 6);
    assert.equal(s.total, i % 4 ? 300 : 900);
    step("tick", 44999);
    assert.equal(s.move, (i - 1) % 6);
    step("tick", 1);
    assert.equal(s.move, i % 2 ? 7 : 6);
    if (!(i % 2)) step("Done");
    assert.equal(s.move, 7);
    step("tick", s.total * 1000 - 45000);
    assert.equal(s.done, i);
    assert.equal(s.end, 0);
  }
  assert.equal(s.history.filter((h) => h.kind === "Water").length, 6);
  assert.equal(s.history.filter((h) => h.kind === "Exercise").length, 0);
});
test("meeting freezes a running timer, survives a restart and leaves paused timers paused", () => {
  const { s, c, step } = clock();
  step("Start");
  step("Meeting mode", 90000);
  assert.equal(step("tick", 3600000), 1410);
  const restored = JSON.parse(JSON.stringify(s));
  action(restored, c, "Leave meeting", 6000000);
  assert.equal(left(restored, 6010000), 1400);
  step("Leave meeting");
  step("Pause");
  step("Meeting mode");
  step("Leave meeting");
  assert.equal(s.end, 0);
});
test("short break reserves hydration, snooze saves remainder, pause and resume through water", () => {
  const { s, step } = clock({ short: 1, water: 1, exercise: 180 });
  step("Skip");
  assert.equal(s.stage, 30);
  step("Snooze", 12000);
  step("tick", 120000);
  assert.equal(s.stage, 18);
  step("tick", 18000);
  assert.equal(s.move, 6);
  step("Pause", 10000);
  assert.equal(step("tick", 80000), 20);
  step("Resume");
  step("Done");
  assert.equal(s.move, 7);
  step("tick", 20000);
  assert.equal(s.mode, "focus");
});
test("disabled movements, no hydration, manual breaks, auto focus and extension", () => {
  const { s, step } = clock({
    enabled: [],
    water: 0,
    autoBreak: false,
    autoFocus: true,
  });
  step("Start");
  assert.equal(step("+5 min", 10000), 1790);
  step("tick", 1790000);
  assert.equal(s.end, 0);
  assert.equal(s.move, 7);
  step("Start");
  step("tick", 300000);
  assert.equal(s.mode, "focus");
  assert(s.end > 0);
});
test("bedtime boundaries and midnight wrap", () => {
  for (const [time, on] of [
    ["22:59", false],
    ["23:00", true],
    ["00:00", true],
    ["06:59", true],
    ["07:00", false],
  ] as const)
    assert.equal(night(time, "23:00", "07:00"), on);
  assert(!night("17:00", "12:00", "17:00"));
  assert(night("12:00", "12:00", "17:00"));
  assert.equal(duration(119.001), "02:00");
});
