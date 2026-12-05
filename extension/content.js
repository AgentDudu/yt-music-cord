// Polls YouTube Music's Media Session + <video> element every second and
// forwards the current track to the extension's service worker.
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

setInterval(() => {
  const state = collect();
  if (state) chrome.runtime.sendMessage({ type: "track", state }).catch(() => {});
}, POLL_MS);
