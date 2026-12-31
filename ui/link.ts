import type { Session } from "../shared/api.ts";
declare global {
  interface Window {
    Phone?: {
      vault: (s: string) => string;
      save: (s: string) => void;
      battery: () => string;
      display: (n: number, a: boolean, o: number) => void;
    };
  }
}
export const phone = window.Phone;
export const link = {
  host: localStorage.host || "",
  port: localStorage.port || "8743",
  state: "Offline",
  result: "",
  last: 0,
  ms: 0,
  mic: "",
  media: "",
  volume: "",
  notices: [] as import("../shared/api.ts").DesktopNotice[],
  listenerState: "Starting",
  running: [] as string[],
  sessions: [] as Session[],
  paired: !!phone?.vault("?"),
};
let socket: WebSocket | undefined,
  delay = 1000,
  retry = 0,
  beat = 0;
export function disconnect(forget = false) {
  clearTimeout(retry);
  clearInterval(beat);
  const prev = socket;
  socket = undefined;
  prev?.close();
  link.state = "Offline";
  link.mic = "";
  link.result = "";
  if (forget) {
    phone?.vault("");
    link.sessions = [];
    link.notices = [];
    link.running = [];
    link.paired = false;
  }
  localStorage.offline = "1";
}
export function connect(code = "") {
  disconnect();
  if (!phone) {
    link.state = "Pair in Android app";
    return;
  }
  if (
    !/^(\d{1,3}\.){3}\d{1,3}$/.test(link.host) ||
    link.host.split(".").some((s: string) => +s > 255) ||
    !/^\d{1,5}$/.test(link.port) ||
    +link.port > 65535
  ) {
    link.state = "Check IP and port";
    return;
  }
  localStorage.host = link.host;
  localStorage.port = link.port;
  localStorage.offline = "";
  link.state = "Connecting";
  const ws = (socket = new WebSocket("wss://" + link.host + ":" + link.port));
  let last = Date.now();
  const ping = () => ws.send(JSON.stringify({ ping: Date.now() }));
  beat = window.setInterval(() => {
    if (Date.now() - last > 24000) ws.close();
    else if (ws.readyState === 1) {
      ping();
      ws.send('{"sync":true}');
    }
  }, 10000);
  ws.onopen = () =>
    ws.send(JSON.stringify(code ? { code } : { token: phone.vault("?") }));
  ws.onmessage = (e) => {
    if (ws !== socket) return;
    const m = JSON.parse(e.data);
    last = link.last = Date.now();
    if (m.token) link.paired = !!phone.vault(m.token);
    if (m.sessions) {
      if (link.state !== "Online") ping();
      link.state = "Online";
      delay = 1000;
      link.sessions = m.sessions;
      link.running = m.running || [];
      link.notices = m.notices || [];
      link.listenerState = m.listenerState || "Unavailable";
    }
    if (m.pong) link.ms = last - m.pong;
    if (m.result) {
      link.result = m.result;
      if (/^\d+%/.test(m.result)) link.volume = m.result;
      if (m.result.includes("accepted by player"))
        setTimeout(() => send("Mic state"), 650);
    }
    if (m.mic) link.mic = m.mic;
    if ("media" in m) {
      link.media = m.media;
      link.volume = m.volume;
    }
  };
  ws.onclose = (e) => {
    if (ws !== socket) return;
    clearInterval(beat);
    link.mic = "";
    if (e.code === 4001) {
      link.state = "Pair again";
      return;
    }
    link.state = "Retrying";
    retry = window.setTimeout(() => connect(link.paired ? "" : code), delay);
    delay = Math.min(60000, delay * 2);
  };
}
if (link.paired && !localStorage.offline) connect();
export function send(command: string) {
  if (link.state !== "Online" || socket?.readyState !== 1) return;
  if (command === "Lock" && !confirm("Lock Windows now?")) return;
  if (command !== "Mic state") link.result = "Sending…";
  socket.send(JSON.stringify({ command, confirm: command === "Lock" }));
}
