import { agents, type Session } from "../shared/api.ts";
const common = {
  SessionStart: "Idle",
  UserPromptSubmit: "Working",
  PreToolUse: "Working",
  PostToolUse: "Working",
  PermissionRequest: "Attention",
  Stop: "Completed",
};
export const adapters: Record<string, Record<string, string>> = {
  Codex: { ...common, Interrupt: "Idle" },
  "Claude Code": {
    ...common,
    SessionEnd: "Disconnected",
    StopFailure: "Error",
    permission_prompt: "Attention",
    idle_prompt: "Attention",
  },
  Antigravity: {
    SessionStart: "Idle",
    PreInvocation: "Working",
    PreToolUse: "Working",
    PostToolUse: "Working",
    Stop: "Idle",
  },
  OpenCode: {
    busy: "Working",
    idle: "Idle",
    "session.error": "Error",
    "permission.asked": "Attention",
    "question.asked": "Attention",
    "session.deleted": "Disconnected",
  },
};
export function normalize(
  agent: string,
  p: any,
  prev?: Session,
  time = Date.now(),
): Session | undefined {
  if (!agents.includes(agent) || !p) return;
  const id = agent === "Antigravity" ? p.conversationId : p.session_id;
  if (typeof id !== "string" || !/^[-a-zA-Z0-9_.:]{1,160}$/.test(id)) return;
  const event = String(
    p.notification_type || p.hookEventName || p.hook_event_name || "Unknown",
  ).slice(0, 60);
  const status = Object.hasOwn(adapters[agent], event)
    ? adapters[agent][event]
    : "Unknown";
  const dir = String(p.cwd || p.workspacePaths?.[0] || prev?.dir || "").slice(
    0,
    300,
  );
  const old = prev?.id === id && prev.agent === agent ? prev : undefined;
  return {
    agent,
    id,
    dir,
    project: dir.split(/[\\/]/).pop() || "No workspace",
    event,
    status,
    start: old?.start ?? time,
    last: time,
    task:
      !old ||
      event === "UserPromptSubmit" ||
      (status === "Working" && !["Working", "Attention"].includes(old.status))
        ? time
        : old.task,
    attention:
      (old?.attention || 0) +
      Number(status === "Attention" && old?.status !== status),
    errors:
      (old?.errors || 0) + Number(status === "Error" && old?.status !== status),
  };
}
