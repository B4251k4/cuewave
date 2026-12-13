# CueWave Beta 10 verification

2026-12-13, Windows x64.
- 50/50 automated tests passed. New language tests: every UI string, message template and
  Help topic exists in de/es/pt/fr; placeholders and leading/trailing spaces match; Help HTML
  tag structure equals English; language lists match in dashboard, server and tray app.
- Browser check of the dashboard in all six languages: no untranslated Hungarian UI text
  (one missing aria-label found and fixed); German and French layouts checked visually.
- Tray app and installer compiled with the generated translations.
- Translations are machine-made (Claude); native-speaker review is recommended.
- Automatic update (beta.9 feature): signature verification tested with unit tests and the real
  release key; an end-to-end update on a real installation needs a public repository.
- Data folder/checkpoint contains credentials: never include it in a streamer handoff.

Unsigned beta installer. Extension permissions and OBS canvas setup remain manual.
