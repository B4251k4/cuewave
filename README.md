# CueWave

**Your music is part of the show.** CueWave is a free, open-source "now playing" widget for
[OBS Studio](https://obsproject.com/). It shows the current track, artist, album artwork and
progress on your stream, and runs entirely on your own computer.

*[Magyar leírás / Hungarian README](README.hu.md)*

- **Music sources:** Spotify (Web API), any Windows player that publishes media info
  (Spotify desktop, browsers, many players), or a pinned browser tab such as YouTube Music
  via the CueWave Tab Link extension. Automatic mode picks whatever is playing.
- **24 styles** – Compact, Boxy, Gallery, Minimal, Desktop Window, Shell, Chat Card, Broadcast,
  Neon, Vinyl Stage, Cassette, RetroAmp, Pixel Deck, Studio Rack and themed designs
  (Night Drive, Apex, Neon District, Vice Radio, Matchday), with colors from the artwork,
  enter/exit animations, hide-when-paused and show-on-track-change rules.
- **Profiles per OBS scene** – connect to OBS WebSocket and switch the widget's look (or hide it)
  automatically when the Program scene changes. Profiles can be exported and shared.
- **Six languages** – English, Magyar, Deutsch, Español, Português (Brasil), Français.
- **Automatic, signed updates** – CueWave checks this repository's releases, asks before
  installing, verifies an ed25519 signature and updates itself in seconds.
- **Local and private** – no account, no cloud service, no telemetry. The OBS overlay can be
  used from another computer on the same LAN.

## Download and install (Windows 10/11 x64)

1. Download `CueWave-Setup-<version>.exe` from the
   [latest release](https://github.com/B4251k4/cuewave/releases).
2. Run it. It installs per user (no administrator rights) and includes its own Node.js runtime.
   The installer is not code-signed, so Windows SmartScreen may show a warning:
   choose **More info → Run anyway**.
3. CueWave starts in the tray and opens its dashboard at `http://127.0.0.1:3080`.

A portable ZIP is also available in each release (extract it fully, then run `CueWave.exe`).
Settings live in `%USERPROFILE%\.cuewave` and are kept when you update or uninstall.

## Quick start

1. In the dashboard, pick a **Music source**: Spotify, Windows media monitor, browser tab or Automatic.
2. Choose a style under **Music widget**. Changes are saved automatically.
3. Under **Add to OBS**, copy the OBS URL (including its `?key=…`) and add it to OBS as a
   **Browser** source. Use the recommended canvas size shown in the dashboard; FPS 60.
4. Optional: turn on **Demo playback** to try styles without any music service.

The built-in **Help** (in every language) covers each step in detail: Spotify setup, Windows
players, the browser extension, OBS on another PC, scene profiles, idle state and troubleshooting.

### Spotify

Create an app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard),
add the redirect URI shown in CueWave (default `http://127.0.0.1:3080/callback`), paste the
Client ID and connect. CueWave uses Authorization Code + PKCE with the read-only
`user-read-currently-playing` scope; no Client Secret is needed. Spotify's
[Development Mode rules](https://developer.spotify.com/documentation/web-api/concepts/quota-modes)
apply (the app owner needs Premium; other accounts must be added to the app).

### Browser tabs (CueWave Tab Link, beta)

The Chrome/Edge extension in [`extension/`](extension) follows one tab you pin (for example
YouTube Music) and sends its title, artist, artwork and progress to CueWave on the same PC.
It is loaded as an unpacked extension (Developer mode → Load unpacked); the release also
contains `CueWave-Tab-Link-Setup-<version>.exe`, which copies the extension to a permanent folder.

## Updates

CueWave checks [this repository's releases](https://github.com/B4251k4/cuewave/releases) at
startup and twice a day. When a newer version exists, a notice appears in the dashboard and the
tray. **Update now** downloads the installer, verifies its signature (`*.sig.json`, ed25519 over
version, file name and SHA-256) and installs it silently; nothing is installed without your
approval. Pre-release users also receive release candidates; stable users only receive stable
versions. Automatic checks can be turned off on the **Updates** card.

## Security and privacy

- The dashboard and every settings endpoint only accept requests from the computer CueWave runs on.
- Other devices on the LAN can only load the overlay with its secret key.
- Spotify tokens, the OBS WebSocket password and the overlay key are stored locally in
  `%USERPROFILE%\.cuewave`. Do not share that folder.
- Exported profiles never contain tokens, passwords or keys.
- CueWave is designed for a trusted home/studio LAN, not for direct exposure to the internet.

## Building from source

Requirements: Node.js 24+, Windows with .NET Framework 4.x (for the native tray app, installer
and media helper).

```powershell
node --test (Get-ChildItem tests\*.test.mjs).FullName   # run the test suite
node server.mjs                                           # run the server from source
```

Windows release: `scripts/build-windows.ps1 -BuildRoot <dir> -ReleaseRoot <dir> -NodeLicense <Node LICENSE>`
and `scripts/build-tab-link-setup.ps1`. Releases are signed and published with
`scripts/publish-release.ps1` (the signing key never leaves the maintainer's computer).

## Translations

Hungarian is the source language and English the reference translation. German, Spanish,
Brazilian Portuguese and French were machine-translated and **corrections from native speakers
are very welcome**. Edit the JSON files in [`i18n/`](i18n), then run
`node scripts/import-translations.mjs i18n` and the tests. You can also simply open an
[issue](https://github.com/B4251k4/cuewave/issues) with the wording you suggest.

## Contributing and support

Bug reports and ideas: [GitHub Issues](https://github.com/B4251k4/cuewave/issues). Please
include your CueWave version (bottom-left in the dashboard), the music source and what you
expected to see. Never post your overlay key, Spotify tokens or OBS password.

## License

[MIT](LICENSE). The Windows release bundles the Node.js runtime under its own license
(`runtime/LICENSE-Node.txt`). CueWave is not affiliated with OBS, Spotify, Google or Microsoft.
