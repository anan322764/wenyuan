@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

rem NOTE: keep this file pure ASCII.
rem cmd parses batch files with the console codepage (GBK on Chinese Windows);
rem UTF-8 Chinese text can break lines apart and the startup command never runs.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not found. Please install Node 22 or newer from https://nodejs.org/
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies, this may take a few minutes...
  call npm install
  if errorlevel 1 goto fail
)

echo.
echo Starting Wenyuan (API + web)...
echo A browser tab opens automatically when both services are ready.
echo Keep this window open. Close it or press Ctrl+C to stop.
echo.

call npm run dev
if errorlevel 1 goto fail

echo.
echo Services stopped.
pause
exit /b 0

:fail
echo.
echo Startup failed. Run this command for a self-check:
echo     node scripts\doctor.mjs
pause
exit /b 1
