# Pixel Desk 1.2 verification

## Automated checks

Run the commands in the [development guide](README.md#development) from the project root.

| Suite | Coverage |
|---|---|
| Node tests | Twelve accelerated focus cycles, six exercise stages, hydration frequency, long breaks, pause, resume, snooze, meeting mode, bedtime boundaries, TLS pairing, code replay rejection and event filtering |
| Event pipeline | Isolated hook input through SQLite to WebSocket delivery, including concurrent sessions and attention transitions |
| Browser checks | Portrait and landscape layouts, restart recovery, alert acknowledgment, five simulated session cards, eight break screens and sleep/wake transitions |

All ten Node tests, the event pipeline and both browser checks passed for the 1.2 build. Browser fixtures run separately from production session data.

## Physical device checks

Tested on a Samsung Galaxy M12 (SM-M127G) with Windows. The signed APK installed and upgraded in place. Pairing, personal settings and stats persisted across the upgrade.

- Verified clock, battery indication, rotation, gestures, timer restoration after process restart, warning countdown, exercise and hydration transitions, manual bedtime, weather, stats and meeting mode.
- Verified encrypted USB pairing, forwarding restoration and reconnection after a companion restart.
- Verified microphone control, volume and mute, screenshot capture and Windows lock. With a silent test player, phone taps produced next, previous, pause and play events. With no player, the panel reported that playback was unavailable.
- Confirmed process-only indicators and delivery of a labeled test notification. No live agent prompts were submitted.

## Open validation

Real notification wording and hook support depend on agent versions. Long-duration battery behavior, scheduled overnight wake, same-LAN Wi-Fi, Windows login startup, device revocation, stale weather and Android export still need physical verification.
