# yt-music-cord

Shows what you're playing on **YouTube Music** as a Discord *Listening*
rich presence — song, artist, album art, elapsed/remaining bar, and a link
button — like Spotify's native Discord integration.

No official YouTube Music API exists, so playback state is read from the
page's Media Session API in your browser, relayed locally, and published
over Discord's local RPC socket. Everything stays on `127.0.0.1`.

## How it works

```
music.youtube.com tab                local bridge                    Discord
┌─────────────────────┐   ws://      ┌──────────────┐   IPC pipe    ┌────────┐
│ content.js          │ 127.0.0.1:  │ bridge/      │ ─────────────► │ desktop│
│ reads Media Session ├─8732─► background.js ─► discord-rpc         │ app    │
└─────────────────────┘              └──────────────┘               └────────┘
```

- `extension/` — MV3 extension. Content script polls the Media Session +
  `<video>` element every second; the service worker forwards state over a
  localhost WebSocket (the content script can't open `ws://` from an https
  page, hence the split).
- `bridge/` — small Node app. Holds the Discord IPC connection and maps
  track changes to a Listening activity. Pausing drops the progress bar;
  track changes reset it.

## Setup

1. **Create a Discord application** (one minute, free):
   <https://discord.com/developers/applications> → New Application →
   name it "YouTube Music" → copy the **Application ID**. No bot, no token,
   no scopes needed — Rich Presence only uses the local client.
2. **Start the bridge** (Discord desktop app must be running):

   ```sh
   cd bridge
   npm install
   CLIENT_ID=your-application-id npm start
   ```

3. **Load the extension**: `chrome://extensions` → Developer mode →
   Load unpacked → select the `extension/` folder.
4. Play something on <https://music.youtube.com>. Your profile should show
   *Listening to YouTube Music* within a few seconds.

Tests: `cd bridge && npm test`.

## Limits

- **Browser tabs only.** There is no official YouTube Music desktop app.
  The community [YTMDesktop](https://github.com/ytmdesktop/ytmdesktop)
  (Electron) can't load Chrome extensions yet, and Chrome PWA windows
  don't run extensions — listen in a regular tab for presence.
- **No "Listen along" button.** That one is reserved for Spotify's verified
  integration; nothing outside it can replicate it.
- Album art comes from whatever the Media Session exposes (typically the
  video thumbnail, `hqdefault`); Discord fetches it by URL.
- Ads may briefly show as the "current track".
