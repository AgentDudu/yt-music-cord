# yt-music-cord

Shows what you're playing on **YouTube Music** as a Discord *Listening*
rich presence: song, artist, album art, elapsed/remaining bar, and a link
button, like Spotify's native Discord integration.

No official YouTube Music API exists, so playback state is read from the
page's Media Session API in your browser, relayed locally, and published
over Discord's local RPC socket. Everything stays on `127.0.0.1`.

## How it works

```text
music.youtube.com tab                local bridge                    Discord
+---------------- -----+   ws://      +--------------+   IPC pipe    +--------+
| content.js           | 127.0.0.1:  | bridge/      | ------------> | desktop|
| reads Media Session +-8732-> background.js -> discord-rpc         | app    |
+---------------- -----+             +--------------+               +--------+
```

- `extension/`: MV3 extension. Content script polls the Media Session and
  the `<video>` element every second; the service worker forwards state
  over a localhost WebSocket (the content script can't open `ws://` from
  an https page, hence the split).
- `bridge/`: small Node app. Holds the Discord IPC connection and maps
  track changes to a Listening activity. Pausing drops the progress bar;
  track changes reset it.

## Setup (Windows, one script)

Double-click **`setup.bat`** in the repo root. It:

1. Checks Node.js and installs the bridge dependencies.
2. Opens the Discord developer portal for you. Create a New Application
   (one time, ~60 seconds, no bot/token/verification) and paste the
   **Application ID** when asked. It's saved to `bridge/config.json` and
   never requested again.
3. Creates `start-yt-music-cord.bat` and optionally registers it to run at
   Windows login.
4. Prints the last manual step: `chrome://extensions`, Developer mode,
   Load unpacked, select the `extension/` folder (browser extensions can't
   be installed by a script).

Afterwards, daily use is just: Discord running, plus double-click
`start-yt-music-cord.bat` (or nothing, if you enabled autostart).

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
