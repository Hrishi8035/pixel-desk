import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
import { defaults, fresh } from "../ui/timer.ts";
const server = await preview({
  preview: { host: "127.0.0.1", port: 4189, strictPort: true },
});
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
try {
  for (const [width, height] of [
    [360, 777],
    [777, 360],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: true,
    });
    p.setDefaultTimeout(4000);
    p.on("pageerror", (err) => errors.push(err.message));
    await p.addInitScript(() => {
      window.Phone = {
        battery: () => "+ 95%",
        display() {},
        vault: () => "test",
      };
      localStorage.host = "127.0.0.1";
      window.WebSocket = class {
        constructor() {
          setTimeout(() => {
            window.feed = (payload) =>
              this.onmessage({ data: JSON.stringify(payload) });
            window.feed({
              sessions: [],
              mic: "Mic on",
              volume: "37%",
              media: "Test",
              listenerState: "Listening",
            });
          }, 30);
        }
        send() {}
        close() {}
      };
    });
    const goto = async (timer, settings = {}) => {
      await p.evaluate(
        ([t, c]) => {
          localStorage.timer = JSON.stringify(t);
          localStorage.options = JSON.stringify(c);
        },
        [timer, settings],
      );
      await p.reload();
      await p.waitForSelector("main");
      await p.waitForTimeout(260);
    };
    const click = async (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const shot = async (name) => {
      await p.waitForTimeout(160);
      const bad = await p.evaluate(() =>
        [
          ...document.querySelectorAll(
            "article,.rest,.dashboard,h1,.actions,aside",
          ),
        ]
          .filter(
            (el) =>
              el.scrollWidth > el.clientWidth + 2 ||
              (el.matches(".rest,.dashboard") &&
                el.scrollHeight > el.clientHeight + 2),
          )
          .map((el) => [el.className, el.scrollHeight, el.clientHeight]),
      );
      if (bad.length) errors.push([name, width, bad]);
      await p.screenshot({ path: "out/" + name + width + ".png" });
    };
    await p.goto("http://127.0.0.1:4189");
    const start = fresh(defaults);
    await goto({ ...start, end: Date.now() + 122000 });
    assert(!(await p.locator(".wrapping").count()));
    await p.waitForSelector(".wrapping");
    await shot("warning");
    await click("•••");
    await click("Meeting mode");
    await shot("meeting");
    await p.reload();
    await click("Leave meeting");
    await p.waitForSelector(".wrapping");
    for (let i = 0; i < 8; i++) {
      await goto({
        ...start,
        mode: "break",
        move: i,
        stage: 45,
        total: 300,
        left: 300,
        end: Date.now() + 300000,
      });
      assert(await p.locator("h1").isVisible());
      await shot("pose" + i);
      if (i === 6) {
        await click("Snooze");
        await p.waitForSelector(".dashboard");
      }
    }
    await goto({ ...start, end: Date.now() + 1300 });
    await p.waitForSelector(".rest");
    await click("Done");
    await click("Start focus");
    await p.waitForSelector(".dashboard");
    for (const good of [true, false]) {
      const history = Array.from({ length: 6 }, (_, i) => ({
        kind: good ? "Focus" : "Skipped",
        time: Date.now() - i,
        seconds: 1500,
      }));
      await goto({ ...start, history });
      await click("Stats");
      await p.getByText(good ? "Great work!" : "Time to stretch").waitFor();
      await shot("day" + good);
    }
    await goto(start);
    await p.evaluate(() => {
      const now = Date.now();
      window.feed({
        sessions: ["Attention", "Working", "Completed", "Idle", "Error"].map(
          (status, i) => ({
            agent: "Claude Code",
            id: String(i),
            project: "Fixture " + i,
            status,
            start: now,
            last: now,
            task: now,
            event: "Test",
            dir: "",
            attention: 0,
            errors: 0,
          }),
        ),
      });
    });
    await p.waitForSelector(".room.signal");
    await shot("attention");
    await click("Acknowledge");
    await click("Acknowledge");
    await click("Agents");
    assert.equal(await p.locator(".grid details").count(), 5);
    await shot("multi");
    await click("My PC");
    await shot("remote");
    assert(!(await p.getByText("Desktop left").count()));
    await goto(start, { bed: true, from: "00:00", to: "23:59" });
    await p.waitForSelector(".sleep");
    await shot("sleep");
    await p.locator(".sleep").click();
    await p.waitForSelector(".dashboard");
    await p.close();
    console.log(width, "layout and transition checks complete");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.httpServer.close();
}
