# Implementation decisions

- React and TypeScript render inside a small native Java WebView. The Activity supplies battery, wake policy, orientation, brightness, Keystore and document export. Android SDK tools directly build and sign a single APK. This keeps the native bridge small and avoids a second build toolchain.
- The WebView serves bundled assets through an intercepted HTTPS origin. Android network security configuration trusts the installation CA for the PC and system roots for Open-Meteo. The host issues a leaf for its selected IPv4 address on launch. Only a digest of each random phone token is stored in SQLite.
- The host uses Node HTTPS, ws and node:sqlite. Pairing, status and allowlisted controls share the same encrypted socket. Settings are local and need no REST routes.
- Agent hooks queue metadata through atomic file renames, so agent clients never wait for the dashboard network. The inbox is local to the Windows account. Event IDs deduplicate inbox replay. Independent, identical hook deliveries can still appear as separate records.
- The timer keeps an absolute deadline, an explicit paused remainder and a movement deadline relative to the break. All stored dates use epoch milliseconds. Display and calendar summaries use local time.
- Pixel scenes are drawn with integer coordinates at 120 × 80. Animation frequency is capped and can be reduced or stopped. The visual direction follows the supplied reference with original characters.
