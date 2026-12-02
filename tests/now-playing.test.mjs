// The now-playing Worker (worker/now-playing.js) against a fake Spotify.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import worker, { _reset } from "../worker/now-playing.js";

const env = { SPOTIFY_CLIENT_ID: "id", SPOTIFY_CLIENT_SECRET: "secret", SPOTIFY_REFRESH_TOKEN: "refresh", ALLOWED_ORIGINS: "https://nicolo-lombardi.com" };
const track = (name) => ({
  name,
  duration_ms: 200000,
  artists: [{ name: "Artist" }],
  external_urls: { spotify: "https://open.spotify.com/track/x" },
  album: { id: "alb", name: "Album", artists: [{ name: "Artist" }], release_date: "2024-05-01", external_urls: { spotify: "https://open.spotify.com/album/alb" }, images: [{ url: "https://i.scdn.co/image/small", width: 64 }, { url: "https://i.scdn.co/image/big", width: 640 }] },
});
let calls, answers;
function fake(map) {
  answers = map;
  calls = [];
  globalThis.fetch = async (u, opt = {}) => {
    calls.push(String(u));
    if (String(u).includes("/api/token")) return new Response(JSON.stringify({ access_token: "tok", expires_in: 3600 }));
    for (const [k, v] of Object.entries(answers)) if (String(u).includes(k)) return typeof v === "number" ? new Response(null, { status: v }) : new Response(JSON.stringify(v));
    if (String(u).startsWith("https://i.scdn.co/")) return new Response("img", { headers: { "content-type": "image/jpeg" } });
    return new Response("nope", { status: 404 });
  };
}
const ask = (path = "/", origin = "https://nicolo-lombardi.com") => worker.fetch(new Request("https://w.dev" + path, { headers: { origin } }), env, {});
beforeEach(() => _reset());

test("playing now: the track, its album and the biggest cover", async () => {
  fake({ "currently-playing": { is_playing: true, currently_playing_type: "track", progress_ms: 5000, item: track("Song") } });
  const r = await ask();
  assert.equal(r.headers.get("access-control-allow-origin"), "https://nicolo-lombardi.com");
  const j = await r.json();
  assert.equal(j.playing, true);
  assert.equal(j.track, "Song");
  assert.equal(j.album.cover, "https://i.scdn.co/image/big");
  assert.equal(j.album.year, "2024");
  assert.deepEqual(Object.keys(j).sort(), ["album", "artist", "at", "duration", "playing", "progress", "track", "url"]);
});
test("paused: the paused track is the last played", async () => {
  fake({ "currently-playing": { is_playing: false, currently_playing_type: "track", timestamp: 1700000000000, item: track("Paused") } });
  const j = await (await ask()).json();
  assert.equal(j.playing, false);
  assert.equal(j.track, "Paused");
  assert.equal(j.at, new Date(1700000000000).toISOString());
});
test("nothing playing (204) or a podcast: the last played track", async () => {
  fake({ "currently-playing": 204, "recently-played": { items: [{ played_at: "2026-12-01T20:00:00Z", track: track("Last") }] } });
  let j = await (await ask()).json();
  assert.equal(j.track, "Last");
  assert.equal(j.at, "2026-12-01T20:00:00Z");
  _reset();
  fake({ "currently-playing": { is_playing: true, currently_playing_type: "episode", item: null }, "recently-played": { items: [{ played_at: "2026-12-01T20:00:00Z", track: track("Last") }] } });
  j = await (await ask()).json();
  assert.equal(j.playing, false);
  assert.equal(j.track, "Last");
});
test("answers are reused for a few seconds", async () => {
  fake({ "currently-playing": { is_playing: true, currently_playing_type: "track", item: track("Song") } });
  await ask();
  await ask();
  await ask();
  assert.equal(calls.filter((u) => u.includes("currently-playing")).length, 1);
});
test("other sites get no CORS header; Spotify down gives a 502", async () => {
  fake({ "currently-playing": { is_playing: true, currently_playing_type: "track", item: track("Song") } });
  assert.equal((await ask("/", "https://evil.example")).headers.get("access-control-allow-origin"), null);
  _reset();
  fake({ "currently-playing": 500 });
  assert.equal((await ask()).status, 502);
});
test("covers only from Spotify's image host", async () => {
  fake({});
  const ok = await ask("/cover?u=" + encodeURIComponent("https://i.scdn.co/image/big"));
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("access-control-allow-origin"), "https://nicolo-lombardi.com");
  for (const bad of ["https://evil.example/x.jpg", "http://i.scdn.co/image/x", "https://i.scdn.co.evil.example/x", "nonsense"])
    assert.equal((await ask("/cover?u=" + encodeURIComponent(bad))).status, 400, bad);
});
