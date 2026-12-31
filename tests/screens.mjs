import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("docs", { recursive: true });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4178, strictPort: true },
});
const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await b.newPage({
    viewport: { width: 360, height: 800 },
    hasTouch: true,
  });
  p.on("pageerror", console.error);
  await p.goto("http://127.0.0.1:4178");
  const click = (name) =>
    p.getByRole("button", { name, exact: true }).click({ timeout: 3000 });
  const shot = async (name) => {
    await p.waitForTimeout(350);
    await p.screenshot({ path: "docs/" + name + ".png" });
    assert(
      await p.evaluate(
        () => document.querySelector("article").scrollWidth <= innerWidth,
      ),
    );
  };
  await click("Start");
  await p.reload();
  await p.locator(".clock").waitFor();
  assert(await p.getByText("Pause", { exact: true }).isVisible());
  await shot("focus");
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.timer);
    s.end = Date.now() + 119000;
    localStorage.timer = JSON.stringify(s);
  });
  await p.reload();
  await p.locator(".yellow").first().waitFor();
  await shot("warning");
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.timer);
    s.end = Date.now() + 1350000;
    localStorage.timer = JSON.stringify(s);
  });
  await p.reload();
  await p.locator(".clock").waitFor();
  await p.setViewportSize({ width: 800, height: 360 });
  await shot("wide");
  await p.setViewportSize({ width: 360, height: 800 });
  await click("•••");
  await click("Skip");
  await shot("rest");
  await click("Done");
  await click("Start focus");
  for (const name of ["Agents", "My PC", "Stats", "Setup"]) {
    await click(name);
    await shot(name.replace(" ", ""));
  }
  await p.getByText("Dashboard + weather").click();
  await p.getByLabel("Name", { exact: true }).fill("My desk");
  await click("Focus");
  await p.reload();
  await p.getByText("My desk", { exact: true }).waitFor({ timeout: 3000 });
  console.log("Screen checks passed");
} finally {
  await b.close();
  server.httpServer.close();
}
