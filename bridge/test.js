const { test } = require("node:test");
const assert = require("node:assert");
const net = require("node:net");
const { activityFrom, keyOf, pickPort, createPresence } = require("./index.js");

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

test("pickPort honors an explicitly requested port", async () => {
  assert.equal(await pickPort({ requested: 12345 }), 12345);
});

test("pickPort skips occupied ports in the range", async () => {
  const blocker = net.createServer();
  await new Promise((r) => blocker.listen(0, "127.0.0.1", r));
  const busy = blocker.address().port;
  const picked = await pickPort({ start: busy, end: busy + 2 });
  assert.ok(picked > busy && picked <= busy + 2, `picked ${picked} around busy ${busy}`);
  blocker.close();
});

test("pickPort rejects when the whole range is busy", async () => {
  const blocker = net.createServer();
  await new Promise((r) => blocker.listen(0, "127.0.0.1", r));
  const busy = blocker.address().port;
  await assert.rejects(pickPort({ start: busy, end: busy }));
  blocker.close();
});

test("presence handler dedupes, updates on change, and re-arms after clear", () => {
  const calls = [];
  const p = createPresence({
    setActivity: (a) => calls.push(["set", a.details]),
    clearActivity: () => calls.push(["clear"]),
  });
  const track = { title: "A", artist: "B", album: "C", playing: true, artwork: "x", position: 0, duration: 10 };
  p.handle({ state: track });
  p.handle({ state: { ...track, position: 5 } }); // same visible key: ignored
  assert.deepEqual(calls, [["set", "A"]]);
  p.handle({ state: { ...track, title: "Z" } });
  assert.deepEqual(calls, [["set", "A"], ["set", "Z"]]);
  p.handle({ clear: true });
  p.handle({ state: track }); // clear resets dedupe, so the same track sets again
  assert.deepEqual(calls, [["set", "A"], ["set", "Z"], ["clear"], ["set", "A"]]);
});

test("presence handler ignores malformed messages", () => {
  const calls = [];
  const p = createPresence({
    setActivity: () => calls.push("set"),
    clearActivity: () => calls.push("clear"),
  });
  p.handle({});
  p.handle({ state: { artist: "no title" } });
  assert.deepEqual(calls, []);
});
