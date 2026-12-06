// Polls YouTube Music's Media Session + <video> element every second and
// streams the current track to the extension's service worker over a
// persistent port. The port also signals tab close: when it disconnects,
// the worker drops this tab and clears the presence if nothing is left.
/* global chrome */
const POLL_MS = 1000;

function collect() {
  const md = navigator.mediaSession && navigator.mediaSession.metadata;
  if (!md || !md.title) return null;
  const video = document.querySelector("video");
  let artwork = md.artwork && md.artwork.length ? md.artwork.at(-1).src : null;
  if (artwork && artwork.startsWith("/")) artwork = location.origin + artwork;
  const v = new URLSearchParams(location.search).get("v");
  return {
    title: md.title,
    artist: (md.artist || "").trim(),
    album: (md.album || "").trim(),
    artwork,
    url: v ? `https://music.youtube.com/watch?v=${v}` : location.href,
    playing: navigator.mediaSession.playbackState === "playing",
    position: video ? video.currentTime : 0,
    duration: video && Number.isFinite(video.duration) ? video.duration : 0,
  };
}

function connect() {
  const port = chrome.runtime.connect({ name: "ytmusic" });
  const timer = setInterval(() => {
    const state = collect();
    if (!state) return;
    try {
      port.postMessage({ type: "track", state });
    } catch {
      // Port died between polls; onDisconnect below handles the restart.
    }
  }, POLL_MS);
  port.onDisconnect.addListener(() => {
    clearInterval(timer);
    setTimeout(connect, 1000); // service worker restart or tab teardown
  });
}

connect();
