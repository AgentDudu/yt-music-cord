// Relays track state from content scripts to the local yt-music-cord
// bridge over WebSocket. Lives here (not in the content script) because
// https pages are blocked from opening ws:// sockets by mixed-content rules.
//
// One port per YouTube Music tab. A playing tab always wins over an idle
// one; when the last tab disconnects we send an explicit clear so the
// presence does not linger. The bridge may auto-pick any port in this
// range, so scan for it instead of assuming one, and prove with a
// hello/pong handshake that the other end really is our bridge.
// PORT_MIN/PORT_MAX must match bridge/index.js.
/* global chrome */
const PORT_MIN = 8732;
const PORT_MAX = 8761;

let ws = null;
let port = PORT_MIN - 1;
let helloOk = false;
const tabs = new Map(); // port -> latest track state (null until first poll)

function nextPort() {
  port = port >= PORT_MAX ? PORT_MIN : port + 1;
  return port;
}

function activeState() {
  let fallback = null;
  for (const state of tabs.values()) {
    if (!state) continue;
    if (state.playing) return state;
    if (!fallback) fallback = state;
  }
  return fallback;
}

function push() {
  if (!ws || ws.readyState !== WebSocket.OPEN || !helloOk) return;
  const state = activeState();
  ws.send(state ? JSON.stringify({ type: "track", state }) : JSON.stringify({ type: "clear" }));
}

function scan(delayMs) {
  if (ws) return;
  const socket = new WebSocket(`ws://127.0.0.1:${nextPort()}`);
  let opened = false;
  let settled = false;
  socket.onopen = () => {
    opened = true;
    ws = socket;
    helloOk = false;
    socket.send(JSON.stringify({ hello: 1 }));
  };
  socket.onmessage = (event) => {
    let msg;
    try {
      msg = JSON.parse(event.data);
    } catch {
      return;
    }
    if (msg && msg.pong) {
      helloOk = true;
      push();
    }
  };
  socket.onerror = socket.onclose = () => {
    if (settled) return;
    settled = true;
    if (ws === socket) {
      ws = null;
      helloOk = false;
      setTimeout(scan, 3000); // connection dropped; rescan from the top
    } else if (!opened) {
      setTimeout(scan, delayMs); // nothing listening here; try the next port
    }
  };
}

chrome.runtime.onConnect.addListener((tabPort) => {
  tabs.set(tabPort, null);
  tabPort.onMessage.addListener((msg) => {
    if (!msg || msg.type !== "track") return;
    tabs.set(tabPort, msg.state);
    push();
  });
  tabPort.onDisconnect.addListener(() => {
    tabs.delete(tabPort);
    push(); // last tab gone -> tell the bridge to clear the presence
  });
});

scan(0);
