# CueWave 1.5.0-rc.1 verification

2026-12-13, Windows x64.
- 51/51 automated tests passed, including the beta → RC → stable release-name transition of the updater.
- Earlier real-world checks still apply: a real installation updated itself beta.9 → beta.10
  through the public GitHub feed (signature verified, settings, Spotify and OBS key kept).
- Packaged ZIP started with its bundled Node.js runtime on isolated data.
- Translations (de/es/pt/fr) are machine-made; native-speaker review is recommended.
- To do before the stable 1.5.0: field test with OBS during a live stream, a clean-PC install and
  uninstall, and real use of the RC for a while.
- Data folder/checkpoint contains credentials: never include it in a bug report.

Unsigned installer (no code-signing certificate). Extension permissions and OBS canvas setup remain manual.
