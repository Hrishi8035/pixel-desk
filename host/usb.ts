import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
const execute = promisify(execFile);
export function watchUSB(port: number, connected: () => boolean) {
  if (!existsSync("data/usb-device.txt")) return;
  const serial = readFileSync("data/usb-device.txt", "utf8").trim();
  if (!/^[a-zA-Z0-9_-]+$/.test(serial)) return;
  const adb = join(
    process.env.ANDROID_HOME || join(homedir(), "AppData/Local/Android/Sdk"),
    "platform-tools",
    "adb.exe",
  );
  const endpoint = "tcp:" + port;
  async function restore() {
    try {
      if (connected()) return;
      const run = async (...args: string[]) =>
        (await execute(adb, args, { windowsHide: true, timeout: 6000 })).stdout;
      const attached = (await run("devices", "-l"))
        .split(/\r?\n/)
        .find((row) => row.split(/\s+/)[0] === serial);
      if (!attached || attached.trim().split(/\s+/)[1] !== "device") return;
      const reverse = (...args: string[]) =>
        run("-s", serial, "reverse", ...args);
      const rules = await reverse("--list");
      if (
        !rules
          .split(/\r?\n/)
          .some((row) => row.trim().split(/\s+/).at(-2) === endpoint)
      )
        await reverse("--no-rebind", endpoint, endpoint);
    } catch {
      /* USB can disappear between discovery and forwarding. Retry on the next check. */
    } finally {
      setTimeout(restore, 5000).unref();
    }
  }
  void restore();
}
