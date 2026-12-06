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

## Alternatives

This project is not the only way to get YouTube Music on your Discord
profile. Direct comparison:

| App | Where it works | Setup effort | Notes |
| --- | --- | --- | --- |
| **yt-music-cord** (this repo) | Browser tabs | One `setup.bat` run + one-time Discord Application ID | Your own app name on the profile, full control of the presence look |
| [PreMiD](https://premid.app/library/youtube%20music) | Browser tabs | Install PreMiD extension, click to add the YouTube Music activity | Zero code, zero ID; presence carries PreMiD's identity and preset look |
| [YTMDesktop](https://github.com/ytmdesktop/ytmdesktop) | Its own wrapper app | Settings, Integrations, Discord Rich Presence, enable | Built-in RPC with album art and progress bar; nothing to install separately, but only inside the wrapper |
| [ytMusic-RPC](https://github.com/louchatfroff/ytmusic-rpc) | Browser tabs | Install per its README | Claims tight timestamp sync (freezes on pause, resyncs after seeks/ads) and high-quality cover art |
| [listen-presence](https://github.com/PKrystian/listen-presence) | Browser tabs | Extension + local native connector | MIT, privacy-first, no Discord tokens; younger project with open issues |
| [YTMPresence](https://github.com/Kentarohakase/YTMPresence) | Browser tabs + Windows tray app | Tray app + extension | Includes a mini player with playback controls; German/English UI |

Rule of thumb: if you live in the YTMDesktop wrapper, use its built-in
toggle. If you want zero maintenance in the browser, use PreMiD. If you
want your own identity and a presence you control, use this repo.

## Limits

- **Browser tabs only.** There is no official YouTube Music desktop app.
  The community [YTMDesktop](https://github.com/ytmdesktop/ytmdesktop)
  (Electron) can't load Chrome extensions yet, and Chrome PWA windows
  don't run extensions, so listen in a regular tab for presence.
- **No "Listen along" button.** That one is reserved for Spotify's verified
  integration; nothing outside it can replicate it.
- Album art comes from whatever the Media Session exposes (typically the
  video thumbnail, `hqdefault`); Discord fetches it by URL.
- Ads may briefly show as the "current track".
