#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
ROOT="$PWD"

echo "=== yt-music-cord setup ==="
echo

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required but not found."
  echo "Install it (nvm, or your distro's nodejs package) and run this script again."
  exit 1
fi

cd "$ROOT/bridge"
echo "Installing bridge dependencies..."
npm install --no-audit --no-fund
cd "$ROOT"

CONFIG="$ROOT/bridge/config.json"
if [ -f "$CONFIG" ]; then
  echo "Found existing config.json - keeping your saved client id."
else
  echo
  echo "One-time step: you need a Discord application id (60 seconds)."
  echo "  1. The Discord developer portal will open in your browser."
  echo "  2. Log in, click \"New Application\", give it any name."
  echo "  3. Copy the \"Application ID\" from General Information."
  echo
  if command -v xdg-open >/dev/null 2>&1; then
    xdg-open "https://discord.com/developers/applications" >/dev/null 2>&1 &
  else
    open "https://discord.com/developers/applications" >/dev/null 2>&1 &
  fi
  read -r -p "Paste your Application ID here: " CID
  if [ -z "$CID" ]; then
    echo "No id entered. Run this script again once you have one."
    exit 1
  fi
  printf '{"clientId": "%s"}\n' "$CID" > "$CONFIG"
  echo "Saved client id to bridge/config.json"
fi

START="$ROOT/start-yt-music-cord.sh"
cat > "$START" <<EOF
#!/usr/bin/env bash
cd "$ROOT/bridge"
exec node index.js
EOF
chmod +x "$START"

echo
read -r -p "Start yt-music-cord automatically at login? [y/N]: " AUTOSTART
# tr instead of ${AUTOSTART,,}: macOS ships bash 3.2, which lacks that syntax.
case "$(printf '%s' "$AUTOSTART" | tr '[:upper:]' '[:lower:]')" in
y)
  if [ "$(uname)" = "Darwin" ]; then
    PLIST="$HOME/Library/LaunchAgents/com.ytmusiccord.bridge.plist"
    mkdir -p "$HOME/Library/LaunchAgents"
    cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>com.ytmusiccord.bridge</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$START</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>StandardOutPath</key><string>/tmp/yt-music-cord.log</string>
  <key>StandardErrorPath</key><string>/tmp/yt-music-cord.log</string>
</dict>
</plist>
EOF
    launchctl unload "$PLIST" >/dev/null 2>&1 || true
    launchctl load "$PLIST"
    echo "Enabled launchd agent com.ytmusiccord.bridge"
    echo "Logs: /tmp/yt-music-cord.log"
    echo "Stop: launchctl unload $PLIST"
  else
    UNIT_DIR="$HOME/.config/systemd/user"
    mkdir -p "$UNIT_DIR"
    cat > "$UNIT_DIR/yt-music-cord.service" <<EOF
[Unit]
Description=yt-music-cord Discord presence bridge

[Service]
ExecStart=$START
Restart=on-failure

[Install]
WantedBy=default.target
EOF
    systemctl --user daemon-reload
    systemctl --user enable --now yt-music-cord.service
    echo "Enabled systemd user service yt-music-cord.service"
    echo "Logs: journalctl --user -u yt-music-cord"
  fi
  ;;
*)
  echo "Skipped autostart. Run ./start-yt-music-cord.sh whenever you want."
  ;;
esac

echo
echo "=== Last manual step: load the browser extension ==="
echo "  1. Open chrome://extensions (or brave://, edge://, vivaldi://extensions)"
echo "  2. Turn on \"Developer mode\""
echo "  3. Click \"Load unpacked\" and select:"
echo "     $ROOT/extension"
echo
echo "Done! Keep Discord running and start the bridge with ./start-yt-music-cord.sh"
echo "Play something on music.youtube.com and check your Discord profile."
