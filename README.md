# yt-music-cord

Shows what you're playing on **YouTube Music** as a Discord *Listening*
rich presence: song, artist, album art, elapsed/remaining bar, and a link
button, like Spotify's native Discord integration.

## How it works

```mermaid
sequenceDiagram
    participant Tab as music.youtube.com tab
    participant CS as content.js
    participant SW as background.js
    participant BR as bridge (Node)
    participant DC as Discord app

    loop every 1s
        CS->>Tab: read Media Session and video state
    end
    CS->>SW: sendMessage (track state)
    SW->>BR: WebSocket to 127.0.0.1, port scan 8732-8761
    BR->>DC: SetActivity over IPC pipe
    Note over BR,DC: Listening presence with art and progress bar
```

- `extension/`: MV3 extension. Content script polls the Media Session and
  the `<video>` element every second over a persistent port; the service
  worker prefers a playing tab when several YouTube Music tabs are open,
  clears the presence when the last one closes, and forwards state over a
  localhost WebSocket (the content script can't open `ws://` from an https
  page, hence the split).
- `bridge/`: small Node app. Holds the Discord IPC connection and maps
  track changes to a Listening activity. Pausing drops the progress bar;
  track changes reset it. It answers a hello/pong handshake first, so an
  unrelated app sitting in the port range never receives track data.

## Setup (one script)

- **Windows:** double-click **`setup.bat`** in the repo root.
- **macOS:** double-click **`setup.command`** (or run `./setup.sh` from a
  terminal).
- **Linux:** run **`./setup.sh`** from the repo root (add `chmod +x
  setup.sh` first if your checkout lost the executable bit).

On macOS and Linux, make both scripts executable once after cloning:
`chmod +x setup.sh setup.command`.

Both scripts:

1. Check Node.js and install the bridge dependencies.
2. Open the Discord developer portal for you. Create a New Application
   (one time, ~60 seconds, no bot/token/verification) and paste the
   **Application ID** when asked. It's saved to `bridge/config.json` and
   never requested again.
3. Create a start script (`start-yt-music-cord.bat` on Windows,
   `start-yt-music-cord.sh` on macOS/Linux) and optionally register
   autostart (Windows Startup folder, a launchd agent on macOS, or a
   systemd user service on Linux).
4. Print the last manual step: `chrome://extensions`, Developer mode,
   Load unpacked, select the `extension/` folder (browser extensions can't
   be installed by a script).

Afterwards, daily use is just: Discord running, plus the start script (or
nothing, if you enabled autostart).

Managing autostart:

- **macOS (launchd):** logs in `/tmp/yt-music-cord.log`; stop with
  `launchctl unload ~/Library/LaunchAgents/com.ytmusiccord.bridge.plist`.
- **Linux (systemd):** logs with `journalctl --user -u yt-music-cord`;
  stop with `systemctl --user stop yt-music-cord`.

## Manual setup

1. **Create a Discord application** (one minute, free):
   <https://discord.com/developers/applications>, New Application, name it
   "YouTube Music", copy the **Application ID**. No bot, no token, no
   scopes needed: Rich Presence only uses the local client.
2. **Start the bridge** (Discord desktop app must be running). Put the id
   in `bridge/config.json` as `{"clientId": "your-application-id"}`, or set
   the `CLIENT_ID` environment variable:

   ```sh
   cd bridge
   npm install
   npm start
   ```

3. **Load the extension**: `chrome://extensions`, Developer mode, Load
   unpacked, select the `extension/` folder.
4. Play something on <https://music.youtube.com>. Your profile should show
   *Listening to YouTube Music* within a few seconds.

Tests: `cd bridge && npm test`.

## Port configuration

The bridge serves `ws://127.0.0.1` and the extension finds it by scanning
ports 8732 to 8761.

- **Automatic (default):** the bridge takes the first free port in that
  range. If 8732 is occupied it moves up, and the extension locates it
  either way.
- **Manual:** set `"port"` in `bridge/config.json`, for example
  `{"clientId": "your-application-id", "port": 8740}`, or use the `PORT`
  environment variable. A manual port must be inside 8732-8761, otherwise
  the extension cannot find the bridge. If a manually chosen port is busy,
  the bridge exits with a clear error instead of silently moving.

## Limits

- Browser tabs only.
- No "Listen along" button. 
- Album art comes from whatever the Media Session exposes (typically the
  video thumbnail, `hqdefault`); Discord fetches it by URL.
- Ads may briefly show as the "current track".
