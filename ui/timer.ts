export const moves = [
  "Stand up!",
  "Neck tilts",
  "Side bends",
  "Wrist circles",
  "Easy squats",
  "Look away",
  "Drink water",
  "Free time",
];
export const defaults = {
  name: "Pixel Desk",
  theme: "Midnight",
  bot: "Peach",
  date: "Day first",
  clock: "24h",
  home: "Focus",
  orientation: "Auto",
  desktopAlerts: true,
  focus: 25,
  short: 5,
  long: 15,
  cycle: 4,
  autoFocus: false,
  autoBreak: true,
  goal: 6,
  warning: true,
  rotate: true,
  water: 2,
  exercise: 45,
  enabled: moves.slice(0, 6),
  vibrate: false,
  sound: false,
  snooze: 2,
  intensity: "Bright",
  city: "",
  brightness: 80,
  awake: true,
  dim: 10,
  bed: false,
  from: "23:00",
  to: "07:00",
  off: false,
  motion: "Normal",
  attention: true,
  completion: true,
  nightAlerts: false,
  history: true,
};
export type Settings = typeof defaults;
export type Entry = { time: number; kind: string; seconds: number };
export function fresh(c: Settings) {
  return {
    meeting: false,
    resumeAfterMeeting: false,
    snoozedStage: 0,
    mode: "focus",
    total: c.focus * 60,
    left: c.focus * 60,
    end: 0,
    spent: 0,
    stage: 0,
    move: 0,
    index: 0,
    count: 0,
    done: 0,
    history: [] as Entry[],
  };
}
export type Timer = ReturnType<typeof fresh>;
export const left = (s: Timer, t: number) =>
  s.end ? Math.max(0, (s.end - t) / 1000) : s.left;
export function action(s: Timer, c: Settings, a: string, t = Date.now()) {
  if (a === "Leave meeting" && s.meeting) {
    s.meeting = false;
    if (s.resumeAfterMeeting) s.end = t + s.left * 1000;
    s.resumeAfterMeeting = false;
    return;
  }
  if (s.meeting) return;
  if (a === "Meeting mode") {
    action(s, c, "tick", t);
    const running = !!s.end;
    if (running) action(s, c, "Pause", t);
    s.meeting = true;
    s.resumeAfterMeeting = running;
    return;
  }
  const log = (kind: string, seconds = 0, time = t) =>
    s.history.push({ kind, seconds, time });
  function set(mode: string, n: number, run: boolean, time = t) {
    Object.assign(s, {
      mode,
      total: n,
      left: n,
      end: run ? time + n * 1000 : 0,
      spent: 0,
      stage: 0,
    });
  }
  const focus = (run = c.autoFocus, time = t) =>
    set("focus", c.focus * 60, run, time);
  const rest = (time: number, completed = true) => {
    set(
      "break",
      60 * (completed && s.count && s.count % c.cycle === 0 ? c.long : c.short),
      c.autoBreak,
      time,
    );
    s.move = c.enabled.length
      ? moves.indexOf(c.enabled[c.rotate ? s.index++ % c.enabled.length : 0])
      : 7;
    s.stage = Math.min(s.total, c.exercise);
    if (s.move < 6 && c.water && (s.done + 1) % c.water === 0)
      s.stage = Math.min(s.stage, s.total / 2);
    if (s.move === 7) water();
  };
  function water() {
    s.move = c.water && (s.done + 1) % c.water === 0 ? 6 : 7;
    s.stage = Math.min(c.exercise, s.left);
  }
  function advance(ok: boolean, time = t) {
    if (s.move < 6) {
      if (ok) log("Exercise", 0, time);
      water();
    } else if (s.move === 6) {
      if (ok) log("Water", 0, time);
      s.move = 7;
    }
  }
  if (a === "tick") {
    if (!s.end) return;
    while (
      s.mode === "break" &&
      s.move !== 7 &&
      s.left - left(s, t) >= s.stage
    ) {
      const at = s.end - 1000 * (s.left - s.stage);
      s.left -= s.stage;
      advance(false, at);
    }
    if (t < s.end) return;
    const at = s.end;
    if (s.mode === "focus") {
      log("Focus", s.total, at);
      s.count++;
      rest(at);
    } else if (s.mode === "snooze") {
      set("break", s.spent, true, at);
      s.stage = Math.min(s.snoozedStage || c.exercise, s.total);
    } else {
      log("Break", 0, at);
      s.done++;
      focus(c.autoFocus, at);
    }
    if (s.end && s.end <= t) {
      if (t - at > 3600000 && s.mode === "focus") {
        focus(false);
        return;
      }
      action(s, c, "tick", t);
    }
    return;
  }
  if (s.end && s.end <= t) {
    action(s, c, "tick", t);
    return;
  }
  const n = left(s, t);
  s.stage -= s.left - n;
  s.left = n;
  if (a === "Pause") s.end = 0;
  if (["Start", "Resume"].includes(a)) s.end = t + n * 1000;
  if (a === "+5 min") {
    s.total += 300;
    s.left += 300;
    if (s.end) s.end += 300000;
  }
  if (a === "Reset" || a === "End" || a === "Skip") {
    if (s.mode === "focus") {
      if (n < s.total) log("Interrupted", s.total - n);
      if (a === "Skip") rest(t, false);
      else focus(false);
    } else if (a === "Skip" && s.move < 7 && s.mode === "break") advance(false);
    else {
      log("Skipped");
      focus(false);
    }
  }
  if (a === "Done") advance(true);
  if (a === "Start focus") {
    log("Break");
    s.done++;
    focus(true);
  }
  if (a === "Snooze") {
    s.snoozedStage = s.stage;
    set("snooze", c.snooze * 60, true);
    s.spent = n;
  }
}
export const duration = (n: number) =>
  [Math.floor(Math.ceil(n) / 60), Math.ceil(n) % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
export function night(time: string, a: string, b: string) {
  return a > b ? time >= a || time < b : time >= a && time < b;
}
export function swipe(x: number, y: number) {
  return Math.abs(x) > 55 && Math.abs(x) > Math.abs(y) * 1.6
    ? Math.sign(-x)
    : 0;
}
