// yt-music-cord bridge: receives track state from the browser extension and
// publishes it to Discord as a Listening rich presence.
const fs = require("node:fs");
const path = require("node:path");
const net = require("node:net");
const RPC = require("discord-rpc");
const { WebSocketServer } = require("ws");

// Port range the bridge auto-selects from. PORT_MIN/PORT_MAX must match
// extension/background.js, which scans the same range to find the bridge.
const PORT_MIN = 8732;
const PORT_MAX = 8761;

function loadConfig() {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8"));
  } catch {
    return {};
  }
}
const config = loadConfig();

// Client id comes from the env or, for convenience, bridge/config.json written by setup.bat.
const CLIENT_ID = process.env.CLIENT_ID || String(config.clientId || "");
// Manual port override via PORT env or config.json "port". 0 means auto-pick.
const REQUESTED_PORT = Number(process.env.PORT || config.port || 0);

function isPortFree(port) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once("error", () => resolve(false));
    probe.listen(port, "127.0.0.1", () => probe.close(() => resolve(true)));
  });
}

// Auto: first free port in the range. Manual: the requested port, used as-is.
async function pickPort({ requested = 0, start = PORT_MIN, end = PORT_MAX } = {}) {
  if (requested) return requested;
  for (let p = start; p <= end; p++) {
    if (await isPortFree(p)) return p;
  }
  throw new Error(`no free port in range ${start}-${end}`);
}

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

// Presence state machine, extracted for tests: dedupes no-op updates and
// handles the explicit clear sent when the last YouTube Music tab closes.
function createPresence({ setActivity, clearActivity }) {
  let current = null;
  let lastKey = "";
  return {
    handle(msg) {
      if (msg.clear) {
        current = null;
        lastKey = "";
        clearActivity();
        return;
      }
      const state = msg.state;
      if (!state || typeof state.title !== "string" || !state.title) return;
      const key = keyOf(state);
      if (key === lastKey) return;
      lastKey = key;
      current = activityFrom(state);
      setActivity(current);
    },
  };
}

async function main() {
  if (!CLIENT_ID) {
    console.error("Set CLIENT_ID to your Discord application's client id (see README.md).");
    process.exit(1);
  }

  const client = new RPC.Client({ transport: "ipc" });
  let ready = false;
  let current = null;

  const presence = createPresence({
    setActivity: (a) => {
      current = a;
      if (ready) client.setActivity(a).catch(() => {});
    },
    clearActivity: () => {
      current = null;
      if (ready) client.clearActivity().catch(() => {});
    },
  });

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

  let port;
  try {
    port = await pickPort({ requested: REQUESTED_PORT });
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }

  const wss = new WebSocketServer({ host: "127.0.0.1", port });
  wss.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(
        `Port ${port} is already in use. Free it, or set another "port" in bridge/config.json (${PORT_MIN}-${PORT_MAX}).`,
      );
      process.exit(1);
    }
  });
  wss.on("connection", (socket) => {
    let helloOk = false;
    socket.on("message", (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      if (!msg || typeof msg !== "object") return;
      if (msg.hello) {
        helloOk = true;
        socket.send(JSON.stringify({ pong: 1 }));
        return;
      }
      if (!helloOk) return; // ignore anything before the handshake
      presence.handle(msg);
    });
  });

  process.on("SIGINT", () => {
    client.clearActivity().catch(() => {});
    process.exit(0);
  });

  console.log(`yt-music-cord bridge listening on ws://127.0.0.1:${port}`);
  connect();
}

module.exports = { activityFrom, keyOf, pickPort, createPresence };
if (require.main === module) main();
