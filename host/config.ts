import { adapters } from "./adapters.ts";
import { resolve } from "node:path";
import { writeFileSync, mkdirSync } from "node:fs";
import { pathToFileURL } from "node:url";
mkdirSync("data/inbox", { recursive: true });
for (const [agent, map] of Object.entries(adapters)) {
  if (agent === "OpenCode") continue;
  const command = 'node "' + resolve("host/hook.mjs") + '" "' + agent + '"';
  let hooks: any = {};
  for (const event of Object.keys(map)) {
    const handler = { type: "command", command };
    const notification = event.endsWith("_prompt");
    const name = notification ? "Notification" : event;
    const group = {
      ...(notification
        ? { matcher: "permission_prompt|idle_prompt" }
        : event.includes("ToolUse")
          ? { matcher: ".*" }
          : {}),
      hooks: [handler],
    };
    hooks[name] = [
      agent === "Antigravity" && !event.includes("ToolUse") ? handler : group,
    ];
  }
  writeFileSync(
    "data/" + agent + ".json",
    JSON.stringify(
      agent === "Antigravity" ? { PixelDesk: hooks } : { hooks },
      null,
      2,
    ),
  );
}
writeFileSync(
  "data/pixel-desk.js",
  `import {emit} from "${pathToFileURL(resolve("host/hook.mjs"))}"
export const PixelDesk=async ({directory})=>({event:async ({event})=>{
const p=event.properties||{}
const name=event.type==='session.status'?p.status?.type:event.type
const id=p.sessionID||p.info?.id
if(id&&['busy','idle','session.error','permission.asked','question.asked','session.deleted'].includes(name))
emit('OpenCode',{session_id:id,cwd:directory,hook_event_name:name})
}})`,
);
