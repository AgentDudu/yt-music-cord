// yt-music-cord bridge: receives track state from the browser extension and
// publishes it to Discord as a Listening rich presence.
const fs = require("node:fs");
const path = require("node:path");
const RPC = require("discord-rpc");
const { WebSocketServer } = require("ws");

const PORT = Number(process.env.PORT || 8732);

// Client id comes from the env or, for convenience, bridge/config.json written by setup.bat.
function loadClientId() {
  if (process.env.CLIENT_ID) return process.env.CLIENT_ID;
  try {
    return String(JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8")).clientId || "");
  } catch {
    return "";
  }
}
const CLIENT_ID = loadClientId();

function activityFrom(msg) {
  const activity = {
    type: 2, // Listening
    details: String(msg.title).slice(0, 128),
    state: String(msg.artist || "YouTube Music").slice(0, 128),
  };
  if (msg.artwork) activity.assets = { large_image: msg.artwork, large_text: "YouTube Music" };
  if (msg.playing && msg.duration > 0) {
    const start = Date.now() - Math.floor(msg.position * 1000);
    activity.timestamps = { start, end: start + Math.floor(msg.duration * 1000) };
  }
  if (msg.url) activity.buttons = [{ label: "YouTube Music", url: msg.url }];
  return activity;
}

// Changes only when the visible presence would change, so we skip no-op RPC calls.
function keyOf(msg) {
  return [msg.title, msg.artist, msg.album, msg.playing, msg.artwork].join("\u0001");
}

function main() {
  if (!CLIENT_ID) {
    console.error("Set CLIENT_ID to your Discord application's client id (see README.md).");
    process.exit(1);
  }

  const client = new RPC.Client({ transport: "ipc" });
  let ready = false;
  let current = null;
  let lastKey = "";

  function connect() {
    client.login({ clientId: CLIENT_ID }).catch(() => {
      setTimeout(connect, 5000); // Discord not running yet; keep retrying.
    });
  }

  client.on("ready", () => {
    ready = true;
    if (current) client.setActivity(current).catch(() => {});
  });
  client.on("disconnected", () => {
    ready = false;
    setTimeout(connect, 5000);
  });

  const wss = new WebSocketServer({ host: "127.0.0.1", port: PORT });
  wss.on("connection", (socket) => {
    socket.on("message", (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      if (!msg || typeof msg.title !== "string" || !msg.title) return;
      const key = keyOf(msg);
      if (key === lastKey) return;
      lastKey = key;
      current = activityFrom(msg);
      if (ready) client.setActivity(current).catch(() => {});
    });
  });

  process.on("SIGINT", () => {
    client.clearActivity().catch(() => {});
    process.exit(0);
  });

  console.log(`yt-music-cord bridge listening on ws://127.0.0.1:${PORT}`);
  connect();
}

module.exports = { activityFrom, keyOf };
if (require.main === module) main();
