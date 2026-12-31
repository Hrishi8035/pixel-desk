export const agents = ["Codex", "Claude Code", "Antigravity", "OpenCode"];
export const controls = [
  "Play / pause",
  "Microphone",
  "Quieter",
  "Louder",
  "Screenshot",
  "Lock",
  "Previous",
  "Next",
  "Mute",
  "Mic state",
];
export type Session = {
  agent: string;
  id: string;
  project: string;
  dir: string;
  status: string;
  event: string;
  start: number;
  last: number;
  attention: number;
  errors: number;
  task: number;
};
export type DesktopNotice = {
  key: string;
  agent: string;
  event: "Completed" | "Attention" | "Notification";
  at: number;
};
