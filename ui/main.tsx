import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/pixelify-sans/latin-500.css";
import "@fontsource/silkscreen/latin-400.css";
import "./style.css";
import { Art, colors } from "./art";
import {
  action,
  defaults,
  fresh,
  moves,
  left,
  duration,
  night,
  swipe,
  type Settings,
  type Timer,
} from "./timer";
import { phone, link, send, connect, disconnect } from "./link";
import { agents, controls } from "../shared/api.ts";
import { sky, weather } from "./weather";
const pages = ["Focus", "Agents", "My PC", "Stats", "Setup"];
function load<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}
const c: Settings = { ...defaults, ...load("options", {}) };
if (!localStorage.rotationV2) {
  c.orientation = "Auto";
  localStorage.options = JSON.stringify(c);
  localStorage.rotationV2 = "1";
}
const s: Timer = load("timer", fresh(c));
const hues = ["#ff8156", "#53e8c4", "#ae90ff", "#66c2ff"];
const bots = ["Peach", "Mint", "Lilac", "Blue"];
const tips = [
  "Time for a break",
  "Ear toward shoulder • gently",
  "Reach up and over",
  "Small, slow circles",
  "Sit back, then stand",
  "Find something far away",
  "Take a water break",
  "Walk around a bit",
];
const short = (t: number) =>
  new Date(t).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
let touch: number[] | undefined,
  lastInput = Date.now(),
  battery = phone?.battery() || "",
  audio: AudioContext | undefined;
const save = () => {
  try {
    localStorage.options = JSON.stringify(c);
    localStorage.timer = JSON.stringify(s);
  } catch {
    window.alert("Storage full. Export your statistics and free up space.");
  }
};
const read = (key: string) => localStorage.getItem(key) !== "off";
function App() {
  const [now, refresh] = useState(Date.now),
    [page, go] = useState(Math.max(0, pages.indexOf(c.home))),
    [panel, setPanel] = useState(false),
    [sleep, setSleep] = useState(false),
    [awake, wake] = useState(false),
    [filter, select] = useState("All"),
    [period, range] = useState(0),
    [history, show] = useState(false);
  const d = new Date(now),
    hm = short(now),
    scheduled = c.bed && night(hm, c.from, c.to),
    asleep = sleep || (scheduled && !awake);
  const tint = hues[bots.indexOf(c.bot)],
    n = left(s, now),
    rest = !s.meeting && s.mode === "break",
    warn = c.warning && s.mode === "focus" && !!s.end && n <= 120;
  const change = () => {
    save();
    refresh(Date.now() + 1);
  };
  const run = (a: string) => {
    if (c.sound) {
      audio ??= new AudioContext();
      void audio.resume();
    }
    action(s, c, a);
    setPanel(false);
    change();
  };
  const nav = (i: number) => {
    go((i + 5) % 5);
    setPanel(false);
  };
  const online = link.state === "Online";
  const dim = c.dim && now - lastInput > c.dim * 60000;
  const motion = asleep || dim ? "Still" : c.motion;
  const sessions = link.sessions.filter((x) => read(x.agent));
  const enabledNotices =
    online && c.desktopAlerts
      ? link.notices.filter((x) =>
          read(x.agent === "Claude" ? "Claude Code" : x.agent),
        )
      : [];
  const notice = enabledNotices.find(
    (x) =>
      !s.meeting &&
      (!asleep || c.nightAlerts) &&
      now - x.at < 300000 &&
      (x.event === "Completed"
        ? c.completion
        : x.event === "Attention"
          ? c.attention
          : true) &&
      !localStorage["seen:" + x.key],
  );
  const alert = sessions.find(
    (x) =>
      online &&
      !s.meeting &&
      (!asleep || c.nightAlerts) &&
      ((x.status === "Attention" && c.attention) ||
        (x.status === "Completed" && c.completion && now - x.last < 600000)) &&
      localStorage["ack" + x.agent + x.id] !== String(x.last),
  );
  useEffect(() => {
    function tick() {
      const t = Date.now(),
        old = s.mode,
        move = s.move;
      action(s, c, "tick", t);
      if (old !== s.mode || move !== s.move) {
        save();
        if (s.mode === "break") {
          if (!asleep) nav(0);
          if (!asleep) {
            lastInput = t;
            if (c.vibrate) navigator.vibrate?.(180);
            if (c.sound && audio) {
              const o = audio.createOscillator(),
                g = audio.createGain();
              g.gain.value = 0.04;
              o.connect(g).connect(audio.destination);
              o.start();
              o.stop(audio.currentTime + 0.18);
            }
          }
        }
      }
      refresh(t);
    }
    tick();
    let id = setInterval(tick, asleep ? 5000 : 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [asleep]);
  useEffect(() => {
    if (!scheduled) wake(false);
  }, [scheduled]);
  useEffect(() => {
    phone?.display(
      asleep ? 2 : dim ? Math.min(12, c.brightness) : c.brightness,
      c.awake && !(asleep && c.off),
      c.orientation === "Portrait" ? 1 : c.orientation === "Landscape" ? 0 : 13,
    );
  }, [asleep, dim, c.brightness, c.awake, c.off, c.orientation]);
  useEffect(() => {
    const update = () => {
      battery = phone?.battery() || "";
      weather(c.city);
    };
    update();
    let id = setInterval(update, 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (page === 2 && online) {
      send("Mic state");
      let id = setInterval(() => {
        if (!asleep) send("Mic state");
      }, 30000);
      return () => clearInterval(id);
    }
  }, [page, online, asleep]);
  const btn = (label: string, fn = () => run(label)) => (
    <button key={label} onClick={fn}>
      {label}
    </button>
  );
  const toggle = (key: string) => (
    <label key={key}>
      {key}
      <input
        type="checkbox"
        checked={read(key)}
        onChange={(e) => {
          localStorage[key] = e.target.checked ? "on" : "off";
          change();
        }}
      />
    </label>
  );
  function field(
    k: keyof Settings,
    label: string,
    options?: string[],
    min = 1,
    max = 180,
  ) {
    const v = c[k],
      type = typeof v;
    function set(value: any) {
      Object.assign(c, { [k]: value });
      if (k === "focus" && s.mode === "focus" && !s.end && s.total === s.left)
        action(s, c, "Reset");
      change();
    }
    return (
      <label key={k}>
        {label}
        {options ? (
          <select value={String(v)} onChange={(e) => set(e.target.value)}>
            {options.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        ) : type === "boolean" ? (
          <input
            type="checkbox"
            checked={!!v}
            onChange={(e) => set(e.target.checked)}
          />
        ) : (
          <input
            defaultValue={String(v)}
            maxLength={k === "name" ? 16 : 64}
            type={
              type === "number"
                ? "number"
                : k === "from" || k === "to"
                  ? "time"
                  : "text"
            }
            onBlur={(e) => {
              const x = e.target;
              set(
                type === "number"
                  ? Math.min(max, Math.max(min, Math.round(+x.value || 0)))
                  : x.value.trim(),
              );
              x.value = String(c[k]);
              if (k === "city") weather(c.city, true);
            }}
          />
        )}
      </label>
    );
  }
  const clock =
    c.clock === "24h" ? hm : (d.getHours() % 12 || 12) + hm.slice(2);
  const time = (
    <>
      {clock}
      {c.clock === "12h" && <small>{d.getHours() < 12 ? "am" : "pm"}</small>}
    </>
  );
  const pause = s.end ? "Pause" : n === s.total ? "Start" : "Resume";
  const signal = notice?.event || alert?.status;
  const meetingButton = btn(
    s.meeting ? "Leave meeting" : "Meeting mode",
    () => {
      run(s.meeting ? "Leave meeting" : "Meeting mode");
      nav(0);
    },
  );
  const forecast = c.city && sky?.city === c.city;
  function focus() {
    return rest ? (
      <section
        className={"rest " + c.intensity}
        style={{ backgroundColor: colors[s.move] }}
      >
        <small>
          {s.move === 7
            ? c.autoFocus
              ? "Next focus"
              : "Break remaining"
            : s.move === 6
              ? "Hydrate"
              : "Break"}
          {s.move !== 7 && " • " + duration(n) + " left"}
        </small>
        <h1>
          {s.move === 6 && c.enabled.includes(moves[0])
            ? "Stand + drink"
            : s.move === 5
              ? "Look far away"
              : moves[s.move]}
        </h1>
        <div>{tips[s.move]}</div>
        <Art pose={s.move} motion={motion} />
        <strong>
          {duration(Math.max(0, s.move === 7 ? n : s.stage - (s.left - n)))}
        </strong>
        <div className="actions">
          {s.move === 7 ? (
            btn("Start focus")
          ) : (
            <>
              {btn("Done")}
              {btn("Snooze")}
            </>
          )}
          {btn(pause)}
          {btn("Skip")}
        </div>
      </section>
    ) : (
      <section className={warn ? "dashboard wrapping" : "dashboard"}>
        <div className="info">
          <header>
            {d
              .toLocaleDateString(c.date === "Day first" ? "en-GB" : "en-US", {
                weekday: "short",
                day: "numeric",
                month: "short",
              })
              .replace(",", "")}
            <em>{battery || c.name}</em>
          </header>
          <div
            className={
              "clock " + (warn ? "yellow" : c.clock === "12h" ? "half" : "")
            }
          >
            {warn ? duration(n) : time}
          </div>
          <div
            className="weather"
            onClick={() => {
              nav(4);
              requestAnimationFrame(() => {
                const el =
                  document.querySelector<HTMLDetailsElement>("#general");
                if (el) el.open = true;
              });
            }}
          >
            <i className={forecast && sky.condition === "Clear" ? "sun" : ""} />
            {forecast ? (
              <>
                {sky.temp}°
                <small>
                  {sky.name} • {sky.condition}
                  <br />H {sky.high}° L {sky.low}° •{" "}
                  {sky.failed || now - sky.at > 3600000 || !navigator.onLine
                    ? "Stale "
                    : ""}
                  {short(sky.at)}
                </small>
              </>
            ) : (
              <small>
                {c.city ? "Weather unavailable" : "Set weather city ›"}
              </small>
            )}
          </div>
        </div>
        <div className={signal ? "room signal" : "room"}>
          <Art
            pose={signal === "Completed" ? -6 : signal ? -3 : s.end ? -1 : -2}
            motion={motion}
            tint={tint}
            wet={forecast && sky.wet}
            night={hm < "06:00" || hm > "18:30"}
          />
          <header>
            {c.name}
            <em>
              {signal === "Attention"
                ? "Needs you"
                : signal ||
                  (s.meeting
                    ? "In meeting"
                    : s.mode === "snooze"
                      ? "Snoozed"
                      : s.end
                        ? "Working"
                        : n < s.total
                          ? "Paused"
                          : "Ready")}
            </em>
          </header>
        </div>
        <div className="meter">
          <header>
            <em className={warn ? "yellow" : ""}>
              {s.meeting ? "Meeting" : warn ? "Wrap up" : s.mode}
            </em>
            {duration(n)}
          </header>
          <div className="progress">
            <div style={{ width: 100 * (1 - n / s.total) + "%" }} />
          </div>
          <header>
            <span>
              {Array.from({ length: Math.min(c.cycle, 12) }, (_, i) => (
                <b key={i} className={i < s.count % c.cycle ? "filled" : ""} />
              ))}
            </span>
            {s.meeting ? (
              meetingButton
            ) : (
              <>
                {btn(pause)}
                {btn("•••", () => setPanel(!panel))}
              </>
            )}
          </header>
        </div>
        {panel && (
          <aside>
            {btn("+5 min")}
            {btn("Reset")}
            {btn("Skip")}
            {btn("End")}
            {meetingButton}
            {btn("Bedtime", () => setSleep(true))}
            {btn("Close", () => setPanel(false))}
          </aside>
        )}
      </section>
    );
  }
  function ai() {
    const list = sessions.filter(
      (x) =>
        (filter === "All" || x.agent === filter) &&
        (history || (now - x.last < 86400000 && x.status !== "Disconnected")),
    );
    return (
      <>
        <header>
          AI alerts<em>{link.state}</em>
        </header>
        <details>
          <summary>Select agents</summary>
          <div className="grid agent-picker">
            {agents.map((x, i) => (
              <button
                key={x}
                aria-pressed={read(x)}
                onClick={() => {
                  localStorage[x] = read(x) ? "off" : "on";
                  change();
                }}
              >
                <Art motion="Still" pose={read(x) ? -2 : -4} tint={hues[i]} />
                {x}
                <br />
                {read(x) ? "On" : "Off"}
              </button>
            ))}
          </div>
        </details>
        <label>
          View
          <select value={filter} onChange={(e) => select(e.target.value)}>
            {["All", ...agents.filter(read)].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        {online && (
          <p>
            Windows alerts •{" "}
            <em>{c.desktopAlerts ? link.listenerState : "Off"}</em>
          </p>
        )}
        {enabledNotices
          .filter(
            (x) =>
              (filter === "All" ||
                filter === (x.agent === "Claude" ? "Claude Code" : x.agent)) &&
              now - x.at < (history ? 86400000 : 3600000),
          )
          .slice(0, history ? 40 : 5)
          .map((x) => (
            <header key={x.key}>
              <em>{x.agent}</em> {x.event} {short(x.at)}
            </header>
          ))}
        {c.history && btn(history ? "Live" : "History", () => show(!history))}
        {history &&
          c.history &&
          [1, 7].map((days) => {
            const group = list.filter((x) => now - x.last < days * 86400000);
            return (
              <p key={days}>
                {days}d • {group.length} sessions •{" "}
                {group.filter((x) => x.status === "Completed").length} finished
                • {group.reduce((a, x) => a + x.errors, 0)} errors
              </p>
            );
          })}
        {online &&
          !history &&
          link.running
            .filter(
              (a) =>
                read(a) &&
                (filter === "All" || filter === a) &&
                !list.some((s) => s.agent === a),
            )
            .map((a) => (
              <p key={a}>
                <em>{a}</em> • Process detected
                <br />
                Session status unknown
              </p>
            ))}
        {!list.length && (
          <p>
            {online
              ? "Windows notifications appear here when received."
              : "Pair your PC in Setup to monitor sessions."}
          </p>
        )}
        <div className="grid">
          {list.map((x) => {
            const status = online || history ? x.status : "Disconnected";
            return (
              <details key={x.agent + x.id} className={status}>
                <summary>
                  {x.agent}
                  <Art
                    motion={motion}
                    tint={hues[agents.indexOf(x.agent)]}
                    pose={
                      status === "Attention"
                        ? -3
                        : status === "Working"
                          ? -1
                          : status === "Completed"
                            ? -6
                            : status === "Error"
                              ? -5
                              : status === "Idle"
                                ? -2
                                : -4
                    }
                  />
                  <em>{status}</em>
                  <br />
                  {x.project}
                </summary>
                {x.id}
                <p>{x.dir}</p>
                {x.event}
                <p>
                  {new Date(x.start).toLocaleString()} →{" "}
                  {new Date(x.last).toLocaleString()}
                </p>
                Turn{" "}
                {duration(
                  ((status === "Working" ? now : x.last) - x.task) / 1000,
                )}
                <p>
                  {x.attention} alerts • {x.errors} errors
                </p>
              </details>
            );
          })}
        </div>
      </>
    );
  }
  function pc() {
    const level = parseInt(link.volume) || 0;
    return (
      <>
        <header>
          My PC<em>{link.state}</em>
        </header>
        <div className="pcInfo">
          <small>
            {online
              ? link.ms + " ms • " + short(link.last)
              : "Connect in Setup"}{" "}
            {online && link.media}
          </small>
          <div role="status">{link.result || "Media & sound"}</div>
        </div>
        <div className="grid pc">
          {controls.slice(0, -1).map((x, i) => (
            <button
              key={x}
              disabled={!online}
              onClick={() => send(x)}
              style={{
                background: [
                  "#8956c6",
                  "#178978",
                  "#cf592e",
                  "#cf592e",
                  "#bd467e",
                  "#41476b",
                  "#3369da",
                  "#3369da",
                  "#484e82",
                ][i],
              }}
            >
              <strong>
                {["▶Ⅱ", "◉", "−", "+", "▣", "◆", "|◀", "▶|", "×"][i]}
              </strong>
              {x === "Microphone"
                ? link.mic || x
                : x === "Next" || x === "Previous"
                  ? x + " track"
                  : x === "Mute" && link.volume.includes("muted")
                    ? "Unmute"
                    : x}
            </button>
          ))}
        </div>
        {online && (
          <div className="levels">
            Volume {link.volume || "—"}
            <div className="progress">
              <div style={{ width: level + "%" }} />
            </div>
          </div>
        )}
      </>
    );
  }
  function stats() {
    let start = new Date(now);
    start.setHours(0, 0, 0, 0);
    if (period === 1) start.setDate(start.getDate() - 1);
    if (period === 2)
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    if (period === 3) start.setDate(1);
    const rows = s.history.filter(
      (h) =>
        h.time >= +start &&
        (period !== 1 || h.time < new Date(now).setHours(0, 0, 0, 0)),
    );
    const count = (kind: string) => rows.filter((x) => x.kind === kind).length;
    const minutes = Math.round(
      rows
        .filter((x) => ["Interrupted", "Focus"].includes(x.kind))
        .reduce((v, x) => v + x.seconds, 0) / 60,
    );
    const target =
      c.goal *
      (period < 2
        ? 1
        : period === 2
          ? new Date(now).getDay() || 7
          : new Date(now).getDate());
    const great = count("Focus") >= target,
      rested = count("Skipped") < 2;
    let streak = 0,
      day = new Date(now);
    const days = new Set(
      s.history
        .filter((x) => x.kind === "Focus")
        .map((x) => new Date(x.time).toDateString()),
    );
    if (!days.has(day.toDateString())) day.setDate(day.getDate() - 1);
    while (days.has(day.toDateString())) {
      streak++;
      day.setDate(day.getDate() - 1);
    }
    return (
      <>
        <select value={period} onChange={(e) => range(+e.target.value)}>
          {["Today", "Yesterday", "This week", "This month"].map((x, i) => (
            <option value={i} key={x}>
              {x}
            </option>
          ))}
        </select>
        {meetingButton}
        <Art motion={motion} pose={great && rested ? 0 : rested ? 7 : 1} />
        <em>
          {!rested
            ? "Time to stretch"
            : great
              ? "Great work!"
              : "Feeling good!"}
        </em>
        {["Focus", "Break", "Skipped", "Water", "Exercise", "Interrupted"].map(
          (k) => (
            <header key={k}>
              {k}
              <em>
                <span className="pips">
                  {(k === "Focus"
                    ? "●"
                    : k === "Water"
                      ? "♦"
                      : k === "Break"
                        ? "★"
                        : ""
                  ).repeat(Math.min(8, count(k)))}
                </span>{" "}
                {count(k)}
              </em>
            </header>
          ),
        )}
        <header>Focused {minutes} min</header>
        <header>Current streak {streak}d</header>
        <header>
          Goal score{" "}
          {Math.min(100, Math.round((count("Focus") / target) * 100))}%
        </header>
      </>
    );
  }
  function settings() {
    return (
      <>
        <header>
          Setup<em>{link.state}</em>
        </header>
        <details>
          <summary>Pair Windows</summary>
          <label>
            IPv4
            <input
              defaultValue={link.host}
              onChange={(e) => (link.host = e.target.value)}
            />
          </label>
          <label>
            Port
            <input
              defaultValue={link.port}
              onChange={(e) => (link.port = e.target.value)}
            />
          </label>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              connect(String(new FormData(e.currentTarget).get("code")));
              e.currentTarget.reset();
            }}
          >
            <label>
              Pair code
              <input name="code" inputMode="numeric" type="password" />
            </label>
            <button>{link.paired ? "Reconnect" : "Connect"}</button>
          </form>
          {btn("Disconnect", () => disconnect())}
          {btn("Forget", () => {
            if (confirm("Forget paired PC?")) disconnect(true);
          })}
        </details>
        <details id="general">
          <summary>Dashboard + weather</summary>
          {field("name", "Name")}
          {field("bot", "Robot", bots)}
          {field("theme", "Theme", ["Midnight", "Plum"])}
          {field("date", "Date", ["Day first", "Month first"])}
          {field("clock", "Time", ["24h", "12h"])}
          {field("home", "Home", pages)}
          {field("city", "City")}
          <small>Optional • Open-Meteo</small>
        </details>
        <details>
          <summary>Focus</summary>
          {field("focus", "Focus min")}
          {field("short", "Short min")}
          {field("long", "Long min")}
          {field("cycle", "Long after")}
          {field("autoFocus", "Auto focus")}
          {field("autoBreak", "Auto break")}
          {field("goal", "Daily goal")}
          {field("warning", "Wrap up")}
        </details>
        <details>
          <summary>Breaks</summary>
          {field("rotate", "Rotate")}
          {field("water", "Water every (0 off)", undefined, 0)}
          {field("exercise", "Exercise sec")}
          {field("snooze", "Snooze min")}
          {field("vibrate", "Vibration")}
          {field("sound", "Chime")}
          {field("intensity", "Intensity", ["Bright", "Soft"])}
          {moves.slice(0, 6).map((m) => (
            <label key={m}>
              {m}
              <input
                type="checkbox"
                checked={c.enabled.includes(m)}
                onChange={() => {
                  c.enabled = c.enabled.includes(m)
                    ? c.enabled.filter((x) => x !== m)
                    : [...c.enabled, m];
                  change();
                }}
              />
            </label>
          ))}
        </details>
        <details>
          <summary>AI alerts</summary>
          {agents.map(toggle)}
          {field("desktopAlerts", "Windows notifications")}
          {field("attention", "Attention")}
          {field("completion", "Completion")}
          {field("history", "History")}
        </details>
        <details>
          <summary>Display + bedtime</summary>
          {field("orientation", "Orientation", [
            "Portrait",
            "Landscape",
            "Auto",
          ])}
          {field("brightness", "Brightness", undefined, 1, 100)}
          {field("motion", "Motion", ["Normal", "Low", "Still"])}
          {field("awake", "Keep awake")}
          {field("dim", "Dim min (0 off)", undefined, 0)}
          {field("bed", "Scheduled")}
          {field("from", "Start")}
          {field("to", "End")}
          {field("off", "Allow screen off")}
          {field("nightAlerts", "AI at night")}
          {btn("Sleep now", () => setSleep(true))}
        </details>
        <details>
          <summary>Data</summary>
          {btn("Export", () => {
            const data = JSON.stringify(s.history);
            if (phone) phone.save(data);
            else {
              let a = document.createElement("a");
              a.download = "history.json";
              a.href = URL.createObjectURL(new Blob([data]));
              a.click();
            }
          })}
          {["Clear stats", "Reset settings", "Reset app"].map((x, i) =>
            btn(x, () => {
              if (!confirm(x + "?")) return;
              if (!i) {
                s.history = [];
                s.count = 0;
                s.done = 0;
                s.index = 0;
                change();
              } else if (i === 1) {
                localStorage.removeItem("options");
                agents.forEach((a) => localStorage.removeItem(a));
              } else {
                disconnect(true);
                localStorage.clear();
              }
              location.reload();
            }),
          )}
        </details>
      </>
    );
  }
  return (
    <main
      className={c.theme + " " + motion}
      onPointerDown={() => {
        lastInput = Date.now();
        if (c.sound && !audio) audio = new AudioContext();
      }}
      onTouchStart={(e) => {
        const p = e.touches[0];
        touch = (e.target as Element).closest("button,input,select,summary")
          ? undefined
          : [p.clientX, p.clientY];
      }}
      onTouchEnd={(e) => {
        if (!touch || asleep) return;
        const p = e.changedTouches[0],
          step = swipe(p.clientX - touch[0], p.clientY - touch[1]);
        if (step) nav(page + step);
      }}
    >
      {asleep ? (
        <div
          className="sleep"
          onClick={() => {
            setSleep(false);
            wake(true);
          }}
        >
          <div
            style={{ transform: "translateY(" + (d.getMinutes() % 8) + "px)" }}
          >
            ☾<br />
            {time}
            <p>Good night</p>
          </div>
        </div>
      ) : (
        <>
          <article key={page}>
            {[focus, ai, pc, stats, settings][page]()}
          </article>
          <nav>
            {pages.map((x, i) => (
              <button
                key={x}
                className={page === i ? "active" : ""}
                onClick={() => nav(i)}
              >
                {x}
              </button>
            ))}
          </nav>
        </>
      )}
      {battery.includes("OVERHEAT") && <aside>Battery overheating</aside>}
      {notice && !battery.includes("OVERHEAT") && (
        <aside>
          <em>
            {notice.agent} • {notice.event}
          </em>
          <div>Windows • {short(notice.at)}</div>
          {btn("Acknowledge", () => {
            const seen = Object.keys(localStorage).filter((k) =>
              k.startsWith("seen:"),
            );
            for (const k of seen)
              if (now - Number(localStorage[k]) > 86400000)
                localStorage.removeItem(k);
            localStorage["seen:" + notice.key] = String(now);
            change();
          })}
        </aside>
      )}
      {!notice && alert && !battery.includes("OVERHEAT") && (
        <aside>
          <em>
            {alert.agent} • {alert.status}
          </em>
          <div>
            {alert.project} • {alert.event} •{" "}
            {duration((alert.last - alert.task) / 1000)}
          </div>
          {btn("Acknowledge", () => {
            localStorage["ack" + alert.agent + alert.id] = String(alert.last);
            change();
          })}
        </aside>
      )}
    </main>
  );
}
class Boundary extends React.Component<React.PropsWithChildren> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <button onClick={() => location.reload()}>Reload Pixel Desk</button>
    ) : (
      this.props.children
    );
  }
}
createRoot(document.getElementById("root")!).render(
  <Boundary>
    <App />
  </Boundary>,
);
