// Relays track state from the content script to the local yt-music-cord
// bridge over WebSocket. Lives here (not in the content script) because
// https pages are blocked from opening ws:// sockets by mixed-content rules.
//
// The bridge may auto-pick any port in this range, so scan for it instead
// of assuming one. PORT_MIN/PORT_MAX must match bridge/index.js.
const PORT_MIN = 8732;
const PORT_MAX = 8761;

let ws = null;
let latest = null;
let port = PORT_MIN - 1;

function nextPort() {
  port = port >= PORT_MAX ? PORT_MIN : port + 1;
  return port;
}

function scan(delayMs) {
  if (ws) return;
  const socket = new WebSocket(`ws://127.0.0.1:${nextPort()}`);
  let opened = false;
  let settled = false;
  socket.onopen = () => {
    opened = true;
    ws = socket;
    if (latest) socket.send(latest);
  };
  socket.onerror = socket.onclose = () => {
    if (settled) return;
    settled = true;
    if (ws === socket) {
      ws = null;
      setTimeout(scan, 3000); // connection dropped; rescan from the top
    } else if (!opened) {
      setTimeout(scan, delayMs); // nothing listening here; try the next port
    }
  };
}

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== "track") return;
  latest = JSON.stringify(msg.state);
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(latest);
});

scan(0);
