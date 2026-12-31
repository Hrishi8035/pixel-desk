import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import type { DesktopNotice } from "../shared/api.ts";
export const notices: DesktopNotice[] = [];
export let listenerState = "Starting";
export function ingest(raw: string) {
  let n;
  try {
    n = JSON.parse(raw);
  } catch {
    return false;
  }
  if (!n) return false;
  if (["Listening", "Unavailable", "Permission needed"].includes(n.state)) {
    listenerState = n.state;
    return true;
  }
  const { agent, at, event, key } = n;
  if (
    !["Codex", "Claude", "Antigravity", "OpenCode"].includes(agent) ||
    !["Completed", "Attention", "Notification"].includes(event) ||
    !Number.isSafeInteger(at) ||
    at > Date.now() + 60000 ||
    Date.now() - at > 300000 ||
    typeof key !== "string" ||
    !key.startsWith(agent + "-") ||
    !/^\w+-\d+-\d+$/.test(key) ||
    notices.some((x) => x.key === key)
  )
    return false;
  notices.unshift({ agent, at, event, key });
  notices.sort((a, b) => b.at - a.at);
  notices.splice(40);
  return true;
}
export function listen(push: () => void) {
  const child = spawn(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-STA",
      "-File",
      "host/notifications.ps1",
      "-Owner",
      String(process.pid),
    ],
    { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] },
  );
  createInterface({ input: child.stdout }).on("line", (line) => {
    if (ingest(line)) push();
  });
  child.on("error", () => {
    listenerState = "Unavailable";
    push();
  });
  child.on("close", () => {
    listenerState = "Unavailable";
    push();
    setTimeout(() => listen(push), 30000).unref();
  });
}
