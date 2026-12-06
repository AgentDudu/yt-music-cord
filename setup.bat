@echo off
setlocal enabledelayedexpansion
title yt-music-cord setup
echo === yt-music-cord setup ===
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is required but not found.
  echo Install it from https://nodejs.org ^(LTS^) and run this script again.
  pause
  exit /b 1
)

cd /d "%~dp0bridge"
echo Installing bridge dependencies...
call npm install --no-audit --no-fund
if errorlevel 1 (
  echo npm install failed. See errors above.
  pause
  exit /b 1
)

set "CONFIG=%~dp0bridge\config.json"
if exist "%CONFIG%" (
  echo Found existing config.json - keeping your saved client id.
) else (
  echo.
  echo One-time step: you need a Discord application id ^(60 seconds^).
  echo   1. The Discord developer portal will open in your browser.
  echo   2. Log in, click "New Application", give it any name.
  echo   3. Copy the "Application ID" from General Information.
  echo.
  start "" "https://discord.com/developers/applications"
  set /p CID="Paste your Application ID here: "
  if "!CID!"=="" (
    echo No id entered. Run this script again once you have one.
    pause
    exit /b 1
  )
  > "%CONFIG%" echo {"clientId": "!CID!"}
  echo Saved client id to bridge\config.json
)

> "%~dp0start-yt-music-cord.bat" echo @echo off
>>"%~dp0start-yt-music-cord.bat" echo cd /d "%~dp0bridge"
>>"%~dp0start-yt-music-cord.bat" echo node index.js

echo.
set "AUTOSTART="
set /p AUTOSTART="Start yt-music-cord automatically at Windows login? [Y/N]: "
if /i not "!AUTOSTART!"=="Y" goto skipstart
copy /y "%~dp0start-yt-music-cord.bat" "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\" >nul
echo Added start-yt-music-cord.bat to your Startup folder.
:skipstart

echo.
echo === Last manual step: load the browser extension ===
echo   1. Open chrome://extensions  ^(Chrome; Edge: edge://extensions^)
echo   2. Turn on "Developer mode"  ^(top-right toggle^)
echo   3. Click "Load unpacked" and select this folder:
echo      %~dp0extension
echo.
echo Done! Keep Discord running and double-click start-yt-music-cord.bat.
echo Play something on music.youtube.com and check your Discord profile.
pause
