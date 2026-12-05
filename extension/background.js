// Relays track state from the content script to the local yt-music-cord
// bridge over WebSocket. Lives here (not in the content script) because
// https pages are blocked from opening ws:// sockets by mixed-content rules.
const BRIDGE_URL = "ws://127.0.0.1:8732";

let ws = null;
let latest = null;

function connect() {
  ws = new WebSocket(BRIDGE_URL);
  ws.onopen = () => {
    if (latest) ws.send(latest);
  };
  ws.onclose = ws.onerror = () => {
    ws = null;
    setTimeout(connect, 3000);
  };
}

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== "track") return;
  latest = JSON.stringify(msg.state);
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(latest);
});

connect();
