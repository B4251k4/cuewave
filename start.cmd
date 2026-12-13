@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo A futtatashoz Node.js 24 vagy ujabb szukseges: https://nodejs.org/
  pause
  exit /b 1
)
echo A kezelo itt nyithato meg: http://127.0.0.1:3080
node server.mjs
pause
