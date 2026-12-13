# CueWave 1.5.0-rc.1 — release candidate

First release candidate for the stable 1.5.0. Data folder, OBS link and settings are unchanged.

- The product is now simply **CueWave**: no "Beta" in the app, tray, installer or dashboard.
  Release files are named `CueWave-Setup-<version>.exe` and `CueWave-<version>-Windows-x64.zip`.
  (The CueWave Tab Link browser extension stays a beta feature.)
- Beta installations update to this release automatically; after the stable 1.5.0, stable
  installations only receive stable updates.
- English README on GitHub (Hungarian in README.hu.md), issue forms for bugs, ideas and translations.
- The dashboard reports the release channel (`prerelease` / `stable`).

# CueWave Beta 11 — 1.4.0-beta.11

Easier-to-notice updates. Data folder, OBS link and settings are unchanged.

- The update notice is now a floating card in the bottom-right corner that stays visible while
  you scroll (full width on narrow windows), with a short attention animation.
- The Updates card has its own Update now / Download button.
- Verified: a real installation updated itself from beta.9 to beta.10 via the built-in updater,
  keeping profiles, Spotify connection and the OBS link.

# CueWave Beta 10 — 1.4.0-beta.10

Six languages. Data folder, OBS link and settings are unchanged.

- New languages: Deutsch, Español, Português (Brasil) and Français, next to Magyar and English.
  The dashboard, built-in Help (15 topics), widget labels, tray menu and installer all follow
  the selected language. Missing translations fall back to English instead of Hungarian.
- New Help topic: Automatic updates.
- Language files: `public/lang/<code>.js` and `native/Translations.cs`, generated with
  `scripts/import-translations.mjs`; tests check completeness, placeholders and Help HTML structure.

# CueWave Beta 9 — 1.4.0-beta.9

Automatic updates from GitHub. Data folder, OBS link and settings are unchanged.

- New: CueWave checks GitHub Releases at startup and twice a day. When a newer version
  exists, the dashboard shows a banner (Update now / Later / Skip this version) and the tray
  icon shows a notification. Nothing is installed without your approval.
- New: installed Windows editions download the installer, verify its ed25519 signature and
  SHA-256 checksum, then update and restart silently. Portable/source runs get a download link.
- New: Updates card in the dashboard – automatic checks on/off, Check now, all releases.
- Renamed layouts: "macOS" → "Desktop Window", "Discord" → "Chat Card" (existing profiles keep working).
- Fixed: Windows PowerShell 5.1 builds wrote backslashes into ZIP entry names.

# CueWave Beta 8 — 1.4.0-beta.8

Stability and performance update. Data folder, OBS link and settings are unchanged.

- Fixed: a missing or unreadable static file could crash the whole server process.
- Fixed: the track-change animation (old track exits, new one enters) was interrupted and
  the widget jumped instead. The exit animation now completes before the new track appears.
- Fixed: Spotify podcast episodes were never shown (`additional_types=episode` was missing).
- Fixed: a revoked Spotify refresh token was retried every 3 seconds; now every 30 seconds.
- Fixed: abandoned Spotify sign-in states were kept in memory forever.
- Faster: Windows media covers are served once via `/api/cover/…` instead of being embedded
  as base64 in every per-second overlay state response (~270 KB → ~1 KB per poll).
- Faster: smaller Spotify cover image, cached static files with ETag, fewer DOM writes in the
  widget, decorative animations paused while the widget is hidden, and the Windows media helper
  reuses its WinRT session manager.

# CueWave Beta 7 — 1.4.0-beta.7

Persistence repair: Windows packaged-parent AppData virtualization could make launches from
Codex and Explorer read different files while reporting the same AppData pathname.
Windows data now lives at %USERPROFILE%\.cuewave, shared by installed, portable and source launches.
Legacy default --data-dir arguments resolve to this shared path. Existing data is migrated;
installer detects conflicting live/disk identities instead of silently replacing them.

Save all settings submits pending UI changes and OBS connection/rules, writes all nine
configuration documents and their recovery copies, and verifies them by reading from disk.
Only successful verification displays a timestamp. A private full checkpoint can recover
missing OBS/key files. Stale pages with a different key cannot force a save.
All 24 widget styles and the existing music sources remain available.
