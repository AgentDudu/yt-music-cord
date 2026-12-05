const { test } = require("node:test");
const assert = require("node:assert");
const { activityFrom, keyOf } = require("./index.js");

test("playing track becomes a Listening activity with a progress bar", () => {
  const a = activityFrom({
    title: "Song",
    artist: "Artist",
    artwork: "https://i.ytimg.com/vi/abc/hqdefault.jpg",
    url: "https://music.youtube.com/watch?v=abc",
    playing: true,
    position: 30,
    duration: 200,
  });
  assert.equal(a.type, 2);
  assert.equal(a.details, "Song");
  assert.equal(a.state, "Artist");
  assert.equal(a.assets.large_image, "https://i.ytimg.com/vi/abc/hqdefault.jpg");
  assert.equal(a.buttons[0].url, "https://music.youtube.com/watch?v=abc");
  const { start, end } = a.timestamps;
  assert.ok(Math.abs(end - start - 200_000) < 5, "bar spans the track duration");
  const elapsed = Date.now() - start;
  assert.ok(elapsed >= 29_000 && elapsed <= 31_000, "bar starts at the current position");
});

test("paused track keeps the activity but drops the progress bar", () => {
  const a = activityFrom({ title: "Song", artist: "Artist", playing: false, position: 30, duration: 200 });
  assert.equal(a.timestamps, undefined);
  assert.equal(a.assets, undefined);
});

test("dedupe key changes with track or playback state, not with position", () => {
  const base = { title: "A", artist: "B", album: "C", playing: true, artwork: "x", position: 1 };
  assert.equal(keyOf(base), keyOf({ ...base, position: 60 }));
  assert.notEqual(keyOf(base), keyOf({ ...base, playing: false }));
  assert.notEqual(keyOf(base), keyOf({ ...base, title: "Z" }));
});
