# Pixel Desk

Turn a spare Android phone into a pixel-art companion for your Windows desk. Start a focus session, watch the little robot work, and let an animated stretch take over when the timer ends.

**The clock, timer, breaks and statistics work offline.** Pair a PC over USB or trusted Wi-Fi for media controls and coding notifications. No Pixel Desk account or hosted server is required.

![Landscape dashboard with a pixel robot, clock and focus progress bar](docs/screenshots/wide.png)

## A day at the desk

| Focus | Stretch | Hydrate | Agent alert |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/focus.png" width="190" alt="Portrait focus timer"> | <img src="docs/screenshots/stretch.png" width="190" alt="Animated side bend reminder"> | <img src="docs/screenshots/water.png" width="190" alt="Stand and drink reminder"> | <img src="docs/screenshots/attention.png" width="190" alt="Example agent approval alert"> |

- **Focus** starts a 25-minute round. The clock turns into a yellow countdown for the final two minutes. A five-minute break follows, with 15 minutes after every fourth round.
- **Breaks** rotate through standing, neck tilts, side bends, wrist circles, squats and eye rest. Tap **Done** to record a movement or drink. The remaining break is free time. Hydration is offered every second break by default.
- **Stats** tracks focus minutes, streaks, exercises and hydration. Meeting mode pauses the timer and silences in-app alerts until you leave the meeting.
- **Setup** lets you change durations, disable exercises, choose a character, reduce motion, schedule bedtime or export your history. Weather is opt-in and uses [Open-Meteo](https://open-meteo.com/).

## Windows controls

![Windows remote with media controls, microphone, volume, screenshot and lock buttons](docs/screenshots/remote.png)

Use **My PC** to control playback, adjust volume, toggle the default microphone, capture a screenshot on the PC or lock the workstation after confirmation. Track skipping depends on the active Windows player. A conferencing app may have its own mute switch.

*Screenshots come from the app running in isolated browser tests. The alert and media examples use test data.*

## Build and install

The APK embeds a public certificate for **your installation**. Build it in the same checkout you will use to run the companion. The first build creates private keys in the ignored `data/` folder.

| Component | Requirements |
|---|---|
| Phone | Android 8.0 (API 26) or newer with an updated Android System WebView. Tested on a Samsung Galaxy M12. |
| PC | Windows 10 or 11, PowerShell, Git and Node.js with native TypeScript support and SQLite. Tested with Node 25.9 and npm 11.12. |
| Android build | JDK with javac, jar and keytool. Android Studio SDK Manager with Platform 36, Build Tools 36.1.0 and Platform Tools. Tested with JBR 25. |

Run in PowerShell. Adjust the two environment paths if you installed Android Studio or the SDK elsewhere.

```powershell
git clone https://github.com/Hrishi8035/pixel-desk.git
Set-Location pixel-desk
$env:ANDROID_HOME = "$HOME\AppData\Local\Android\Sdk"
$env:Path = "C:\Program Files\Android\Android Studio\jbr\bin;$env:Path"
npm.cmd ci
.\build.ps1
```

Connect the phone with a data cable, enable USB debugging and accept the authorization prompt for your trusted PC. Check that the device is listed as `device` before installing.

```powershell
$adb = "$env:ANDROID_HOME\platform-tools\adb.exe"
& $adb devices
& $adb install -r .\PixelDesk.apk
```

You can also transfer the APK to the phone and install it manually. Open Pixel Desk and tap **Start**. Keep it in the foreground for visual reminders.

## Pair the Windows companion

Choose **one** connection mode. Run the launcher from the project directory in your signed-in Windows session.

| Mode | First launch | Address in **Setup → Pair Windows** | Later launches |
|---|---|---|---|
| USB | `.\start-usb.cmd --pair` | `127.0.0.1` | `.\start-usb.cmd` |
| Trusted Wi-Fi | `.\start.cmd --pair` | PC IPv4 address printed by the server | `.\start.cmd` |

1. For USB, connect just one authorized Android device on first launch. For Wi-Fi, put both devices on the same trusted LAN.
2. Enter port **8743** and the eight-digit code printed in the terminal. Tap **Connect**. The code expires after five minutes, six attempts or successful pairing.
3. Leave the companion running. The phone saves its pairing. In USB mode the companion restores ADB forwarding when the configured phone reconnects. Allow up to a minute for retries.
4. To start at sign-in, put a shortcut to the chosen launcher in `shell:startup` without the pairing flag. To revoke all devices, stop the service and run `node host/server.ts --revoke`.

Wi-Fi mode checks that the first three IPv4 octets match. If the wrong interface is selected, set `$env:DESK_IP` to the PC's LAN address before starting. Use `DESK_PORT` to change the LAN port and `DESK_SHOTS` to choose a screenshot folder. Keep the firewall scoped to your trusted LAN. Never expose this service to the public internet.

## Coding notifications

**Agents** shows supported Windows notifications for Codex, Antigravity, Claude and OpenCode. Check **Windows alerts → Listening**. Enable Windows notifications in the source app and grant [notification listener access](https://learn.microsoft.com/en-us/windows/uwp/controls-and-patterns/tiles-and-notifications/notification-listener) if needed.

The companion filters by sender and classifies recognized English phrases locally. It forwards the app, event type, identifier and time. Alerts can be missed if an app uses only internal messages or an unrecognized sender. Process detection alone cannot identify a task. **Acknowledge** dismisses the phone banner and never approves a tool request.

## Optional agent hooks for detailed sessions

Start the server once to generate the following configuration examples. Review each and merge only the entries you want into the indicated project configuration. Keep existing settings. Trust hooks only in projects you trust. Restart the relevant agent and submit a turn. Use Agents → Select agents for phone visibility. Removing the integration on the PC stops event collection.

|Integration|Generated file → destination|Signals|
|---|---|---|
|[Codex hooks](https://developers.openai.com/codex/hooks/)|data/Codex.json → .codex/hooks.json in a trusted project, review with /hooks where available|Start, submission, tools, permission request, interrupt, Stop|
|[Claude Code](https://code.claude.com/docs/en/hooks)|data/Claude Code.json → .claude/settings.local.json|Start, submission, tools, permissions, notification, Stop, StopFailure, session end|
|[Antigravity native hooks](https://antigravity.google/docs/hooks/)|data/Antigravity.json → .agents/hooks.json|Conversation start, invocation, tools and stop. Stop maps to idle|
|[OpenCode](https://opencode.ai/docs/plugins/)|data/pixel-desk.js → .opencode/plugins/pixel-desk.js|Server plugin for session.status busy/idle, session.error, permission.asked, question.asked and session.deleted when emitted|

Configuration example for a **new** Codex hooks file. For an existing file merge the hooks arrays manually. If the agent cannot resolve node, use the absolute path from Get-Command node in its handler.

```powershell
$project=Read-Host 'Absolute path of trusted project'
$target=Join-Path $project '.codex'
New-Item -ItemType Directory -Force $target | Out-Null
$dest=Join-Path $target 'hooks.json'
if (!(Test-Path $dest)) { Copy-Item .\data\Codex.json $dest }
```

A completed status means the observed turn stopped. It makes no claim about code correctness. OpenCode idle and Antigravity Stop do not prove success. Permission events depend on agent version and mode. Without an event there is no card. The hook reads agent-provided JSON in memory, writes only identifiers, working directory and lifecycle names, and never returns a permission decision. Task text is intentionally omitted. The phone shows the latest state per session, with expandable metadata. History summarizes the last 150 sessions by recent activity over rolling 24-hour and seven-day windows. The host event log persists separately. Disabling history hides the view. It does not erase the database. Working or waiting states become unknown after 15 minutes without events. Long tasks can therefore need a refresh from the next event.


## Architecture and privacy

```text
Android Activity  ──  WebView / React / pixel canvas
        │              phone settings and timer history
        │  encrypted WebSocket over USB or LAN
        ▼
Node.js companion  ──  SQLite / device hashes / session metadata
        ├── PowerShell, Core Audio and Windows media sessions
        └── Windows notification listener and optional local hooks
```

The Android Keystore protects the pairing token. Windows accepts an allowlist of commands. The listener keeps recent alerts in memory. Hooks store workspace paths and event metadata locally. Weather sends the configured city and forecast coordinates to Open-Meteo.

**Keep `data/` private.** It contains the signing key, its password, the local certificate authority, device records and activity history. Back it up securely before moving the installation. Losing the signing key prevents in-place APK updates. Losing the local CA requires rebuilding the APK with a new trust root.

## Development

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
node tests/events.mjs
node tests/screens.mjs
node tests/reference.mjs
```

Chrome is required for the screen tests. For a browser preview run `npx.cmd vite --host 127.0.0.1`. Pairing requires the Android bridge. Run `.\package.ps1` to package the Windows scripts and runtime modules. The ZIP requires Node.js and excludes private installation data.

| Path | Purpose |
|---|---|
| [ui](ui/) | React screens, timer, pixel animation and WebSocket client |
| [android](android/) | Native Java bridge, display controls and app resources |
| [host](host/) | Pairing, Windows controls, notification listener and adapters |
| [shared](shared/) | Shared command and event definitions |
| [tests](tests/) | Timer, transport, adapter and browser regression checks |

## Troubleshooting

- **Retrying over USB** — check `adb devices`, authorize the PC and confirm that `data/usb-device.txt` matches the connected device. Stop any other companion before switching modes.
- **Wi-Fi stays offline** — check the printed IP, firewall, client isolation, device time and matching CA. Leave the pairing code blank when reconnecting a saved device.
- **No alerts** — check the Windows sender, listener status and agent toggles. For hooks, review the generated paths after moving the project.
- **No break while sleeping** — Android can suspend the WebView. Pixel Desk restores deadlines on resume and does not run a background alarm service.

See [implementation decisions](DECISIONS.md) and [test coverage](PROJECT_PROGRESS.md). The APK includes the SIL Open Font Licenses for Pixelify Sans and Silkscreen.
