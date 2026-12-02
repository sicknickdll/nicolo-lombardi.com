// The "now playing" disc of Music Corner (/archive/music-corner/): a Cloudflare Worker that keeps
// the Spotify keys and tells the page what is playing right now, or, when nothing is, the last
// thing played and when. The site is static files, so the keys can't live there.
//
//   GET /         → { playing, at, progress, duration, track, artist, url, album: { id, title,
//                     artist, year, url, cover } }   or   { playing: false, track: null }
//   GET /cover?u= → the album cover (only from Spotify's image host), with CORS, for WebGL
//
// Secrets (npx wrangler secret put …): SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET,
// SPOTIFY_REFRESH_TOKEN, from tools/spotify-connect.mjs (which asks for the permissions
// "user-read-currently-playing" and "user-read-recently-played" as well as "user-top-read").
// Variable ALLOWED_ORIGINS (wrangler.toml): the sites allowed to ask. Answers are cached for a
// few seconds, so visitors never hit Spotify's rate limit. Deploy: see the README.
const FRESH = 12; // seconds an answer is reused
let token = null; // { value, until } kept while the Worker stays warm
let memo = null; // { body, until }: the last answer (the Cache API does nothing on workers.dev)

async function accessToken(env) {
  if (token && token.until > Date.now()) return token.value;
  const r = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      authorization: "Basic " + btoa(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`),
    },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: env.SPOTIFY_REFRESH_TOKEN }),
  });
  if (!r.ok) throw new Error(`token ${r.status}`);
  const j = await r.json();
  token = { value: j.access_token, until: Date.now() + (j.expires_in - 60) * 1000 };
  return token.value;
}
async function spotify(env, path) {
  const r = await fetch("https://api.spotify.com/v1" + path, { headers: { authorization: `Bearer ${await accessToken(env)}` } });
  if (r.status === 204) return null;
  if (r.status === 401) token = null;
  if (!r.ok) throw new Error(`spotify ${r.status} ${path}`);
  return r.json();
}
// Only what the page shows: no device, no context, nothing else about the account.
function shape(item, { playing, at, progress = 0 }) {
  const a = item.album || {};
  const img = [...(a.images || [])].sort((x, y) => (y.width || 0) - (x.width || 0))[0];
  return {
    playing,
    at,
    progress,
    duration: item.duration_ms || 0,
    track: item.name,
    artist: (item.artists || []).map((x) => x.name).join(", "),
    url: item.external_urls?.spotify || "",
    album: {
      id: a.id,
      title: a.name,
      artist: (a.artists || []).map((x) => x.name).join(", "),
      year: (a.release_date || "").slice(0, 4),
      url: a.external_urls?.spotify || "",
      cover: img?.url || "",
    },
  };
}
export const _reset = () => ((token = null), (memo = null)); // for the tests
export async function nowPlaying(env) {
  const now = await spotify(env, "/me/player/currently-playing");
  // a song (not a podcast or an ad) that is playing
  if (now?.item && now.currently_playing_type === "track" && now.is_playing)
    return shape(now.item, { playing: true, at: new Date().toISOString(), progress: now.progress_ms || 0 });
  // paused on a song: that is the last thing played
  if (now?.item && now.currently_playing_type === "track")
    return shape(now.item, { playing: false, at: new Date(now.timestamp || Date.now()).toISOString(), progress: now.progress_ms || 0 });
  const recent = await spotify(env, "/me/player/recently-played?limit=1");
  const last = recent?.items?.[0];
  return last ? shape(last.track, { playing: false, at: last.played_at }) : { playing: false, track: null };
}

function cors(request, env) {
  const origin = request.headers.get("origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  return allowed.includes(origin) ? { "access-control-allow-origin": origin, vary: "origin" } : {};
}
const json = (body, status, headers) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", ...headers } });

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const h = cors(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...h, "access-control-allow-methods": "GET" } });
    if (request.method !== "GET") return json({ error: "GET only" }, 405, h);
    const cache = globalThis.caches?.default;

    if (url.pathname === "/cover") {
      // covers come from Spotify's image host only, so this can't be used to fetch anything else
      let src;
      try {
        src = new URL(url.searchParams.get("u") || "");
      } catch {
        return json({ error: "bad cover" }, 400, h);
      }
      if (src.protocol !== "https:" || src.hostname !== "i.scdn.co") return json({ error: "bad cover" }, 400, h);
      const key = new Request(`https://cover.cache/${src.pathname}`);
      let r = cache && (await cache.match(key));
      if (!r) {
        const up = await fetch(src.href);
        if (!up.ok) return json({ error: "no cover" }, 502, h);
        r = new Response(up.body, { headers: { "content-type": up.headers.get("content-type") || "image/jpeg", "cache-control": "public, max-age=604800" } });
        if (cache) ctx?.waitUntil?.(cache.put(key, r.clone()));
      }
      const out = new Response(r.body, r);
      for (const [k, v] of Object.entries(h)) out.headers.set(k, v);
      return out;
    }

    if (url.pathname !== "/") return json({ error: "not found" }, 404, h);
    if (!memo || memo.until < Date.now()) {
      const key = new Request("https://now.cache/");
      const hit = cache && (await cache.match(key));
      if (hit) memo = { body: await hit.text(), until: Date.now() + 3000 };
      else {
        try {
          memo = { body: JSON.stringify(await nowPlaying(env)), until: Date.now() + FRESH * 1000 };
        } catch {
          return json({ error: "spotify unavailable" }, 502, { ...h, "cache-control": "no-store" });
        }
        if (cache) ctx?.waitUntil?.(cache.put(key, new Response(memo.body, { headers: { "cache-control": `public, max-age=${FRESH}` } })));
      }
    }
    return new Response(memo.body, { headers: { "content-type": "application/json; charset=utf-8", "cache-control": `public, max-age=${FRESH}`, ...h } });
  },
};
