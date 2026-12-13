# CueWave Beta 11 verification

2026-12-13, Windows x64.
- 50/50 automated tests passed (updater, signature, language completeness, persistence, server).
- Real end-to-end update on the maintainer's PC: installed beta.9 offered beta.10 from the public
  GitHub release feed, downloaded it, verified the ed25519 signature and SHA-256, installed it
  silently and restarted in about 3 seconds. Profiles, Spotify connection and OBS key were kept.
- Floating update card checked in the browser at desktop and 375 px widths, while scrolling.
- Packaged ZIP started with its bundled Node.js runtime on isolated data.
- Translations (de/es/pt/fr) are machine-made; native-speaker review is recommended.
- Data folder/checkpoint contains credentials: never include it in a streamer handoff.

Unsigned beta installer. Extension permissions and OBS canvas setup remain manual.
