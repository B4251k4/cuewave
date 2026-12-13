# CueWave Beta 8 verification

2026-12-13, Windows x64.
- 42/42 automated tests passed.
- Isolated server run (separate data folder) with the rebuilt CueWave-Media.exe: the Windows
  source detected live Spotify desktop playback; `/api/state` returned ~1 KB with a
  `/api/cover/…` URL, the cover endpoint returned the image (HTTP 200), ETag revalidation
  of static files returned 304.
- Track-change animation measured in a browser in demo mode: the old track fades to 0 opacity
  and only then is replaced (Beta 7 code: jumped to 0 instantly, no exit animation).
- Packaged ZIP started with its bundled Node.js runtime on isolated data and served the
  fixed files.
- The installer itself was not run on this machine (it would install over the live copy).
  Physical reboot and OBS field tests were not repeated for this build.
- Data folder/checkpoint contains credentials: never include it in a streamer handoff.

Unsigned beta installer. Extension permissions and OBS canvas setup remain manual.
Beta 7 verification history: see the Beta 7 release folder.
