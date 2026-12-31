import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const base = dirname(fileURLToPath(import.meta.url));
export function emit(agent, p) {
  try {
    const {
      session_id,
      cwd,
      conversationId,
      hookEventName,
      hook_event_name,
      notification_type,
    } = p;
    const path = join(base, "../data/inbox", randomUUID());
    fs.writeFileSync(
      path,
      JSON.stringify({
        agent,
        p: {
          session_id,
          cwd,
          conversationId,
          hookEventName,
          hook_event_name,
          notification_type,
        },
      }),
    );
    fs.renameSync(path, path + ".json");
  } catch {}
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    emit(process.argv[2], JSON.parse(fs.readFileSync(0, "utf8")));
  } catch {}
  console.log("{}");
}
