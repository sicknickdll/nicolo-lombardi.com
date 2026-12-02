// Fetches your most played albums from Spotify for Music Corner (/archive/music-corner/):
//   node tools/spotify.mjs            then   node tools/build.mjs
//
// Needs the keys from tools/spotify-connect.mjs, either in .env.spotify or as environment
// variables (SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REFRESH_TOKEN: that is how the
// weekly GitHub Action runs it).
//
// Spotify has no "top albums", so the albums are ranked from your top tracks: each track scores
// by its place in your top 100 for the period(s) chosen in js/listening/picks.js (RANGE), and an
// album scores the sum of its tracks. Writes js/listening/albums.js (the pool, best first) and the
// covers to assets/archive/listening/<album id>.webp (640 px) and -thumb.webp (160 px).
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { PICKS, EXTRA, RANGE, TYPES } from "../js/listening/picks.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const POOL = 40; // albums kept in the pool (what ?pick offers)
const COVERS = join(root, "assets/archive/listening");
const API = "https://api.spotify.com/v1";

// keys: the environment first, then .env.spotify
const envFile = join(root, ".env.spotify");
if (existsSync(envFile))
  for (const line of readFileSync(envFile, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: refresh } = process.env;
if (!id || !secret || !refresh) {
  console.error("No Spotify keys: run `node tools/spotify-connect.mjs <client id> <client secret>` first (see the README).");
  process.exit(1);
}

const tokenRes = await fetch("https://accounts.spotify.com/api/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded", authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64") },
  body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refresh }),
});
const token = await tokenRes.json();
if (!tokenRes.ok) {
  console.error("Spotify refused the keys:", token);
  process.exit(1);
}
async function get(path) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(API + path, { headers: { authorization: `Bearer ${token.access_token}` } });
    if (r.status === 429 && attempt < 4) {
      await new Promise((ok) => setTimeout(ok, (Number(r.headers.get("retry-after")) || 2) * 1000));
      continue;
    }
    if (!r.ok) throw new Error(`Spotify ${r.status} on ${path}: ${await r.text()}`);
    return r.json();
  }
}

// ── rank albums from the top tracks ──
const WEIGHTS = { short: { short_term: 1 }, medium: { medium_term: 1 }, long: { long_term: 1 }, mix: { short_term: 1, medium_term: 0.6, long_term: 0.3 } }[RANGE];
if (!WEIGHTS) throw new Error(`picks.js: RANGE must be "short", "medium", "long" or "mix", not "${RANGE}"`);
const albums = new Map(); // id → { album, score, tracks: Map(name → score) }
for (const [range, weight] of Object.entries(WEIGHTS)) {
  const tracks = [];
  for (const offset of [0, 49]) {
    const page = await get(`/me/top/tracks?time_range=${range}&limit=50&offset=${offset}`);
    for (const t of page.items) if (!tracks.some((x) => x.id === t.id)) tracks.push(t);
    if (page.items.length < 50) break;
  }
  tracks.forEach((t, rank) => {
    const a = t.album;
    if (!a?.id || !TYPES.includes(a.album_type)) return;
    const points = weight * (1 - rank / Math.max(tracks.length, 50)) ** 1.5 + weight * 0.05;
    const entry = albums.get(a.id) || { album: a, score: 0, tracks: new Map() };
    entry.score += points;
    entry.tracks.set(t.name, (entry.tracks.get(t.name) || 0) + points);
    albums.set(a.id, entry);
  });
  console.log(`${range}: ${tracks.length} top tracks`);
}
let pool = [...albums.values()].sort((a, b) => b.score - a.score).slice(0, POOL);

// picks that fell out of the top, and the extras, are fetched on their own
const idOf = (s) => String(s).match(/([0-9A-Za-z]{22})/)?.[1];
const wanted = [...new Set([...PICKS, ...EXTRA].map(idOf).filter(Boolean))].filter((x) => !pool.some((p) => p.album.id === x));
for (const albumId of wanted) {
  try {
    pool.push({ album: await get(`/albums/${albumId}`), score: 0, tracks: new Map() });
  } catch (e) {
    console.warn(`Skipped ${albumId}: ${e.message}`);
  }
}

// ── covers ──
mkdirSync(COVERS, { recursive: true });
const out = [];
for (const [i, { album: a, score, tracks }] of pool.entries()) {
  const file = join(COVERS, `${a.id}.webp`);
  const img = [...(a.images || [])].sort((x, y) => (y.width || 0) - (x.width || 0))[0];
  let color = "#222222";
  if (img) {
    try {
      if (!existsSync(file) || !existsSync(join(COVERS, `${a.id}-thumb.webp`))) {
        const buf = Buffer.from(await (await fetch(img.url)).arrayBuffer());
        await sharp(buf).resize(640, 640, { fit: "cover" }).webp({ quality: 84 }).toFile(file);
        await sharp(buf).resize(160, 160, { fit: "cover" }).webp({ quality: 78 }).toFile(join(COVERS, `${a.id}-thumb.webp`));
      }
      const { dominant } = await sharp(file).stats();
      color = "#" + [dominant.r, dominant.g, dominant.b].map((v) => v.toString(16).padStart(2, "0")).join("");
    } catch (e) {
      console.warn(`No cover for ${a.name}: ${e.message}`);
    }
  }
  out.push({
    id: a.id,
    title: a.name,
    artist: a.artists.map((x) => x.name).join(", "),
    year: (a.release_date || "").slice(0, 4),
    type: a.album_type,
    tracks: a.total_tracks,
    url: a.external_urls?.spotify || `https://open.spotify.com/album/${a.id}`,
    cover: existsSync(file) ? `/assets/archive/listening/${a.id}.webp` : "",
    thumb: existsSync(file) ? `/assets/archive/listening/${a.id}-thumb.webp` : "",
    color,
    score: Math.round(score * 1000) / 1000,
    rank: score ? i + 1 : 0,
    played: [...tracks.entries()].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([name]) => name),
  });
}
// covers of albums no longer in the pool go
const keep = new Set(out.flatMap((a) => [`${a.id}.webp`, `${a.id}-thumb.webp`]));
for (const f of readdirSync(COVERS)) if (f.endsWith(".webp") && !keep.has(f)) rmSync(join(COVERS, f));

const today = new Date().toISOString().slice(0, 10);
writeFileSync(
  join(root, "js/listening/albums.js"),
  `// GENERATED by tools/spotify.mjs: your most played albums on Spotify, best first.
// Don't edit by hand (choose what is shown in js/listening/picks.js).
export const UPDATED = "${today}";
export const ALBUMS = ${JSON.stringify(out, null, 2)};
`,
);
console.log(`Wrote ${out.length} albums to js/listening/albums.js. Top 5:`);
for (const a of out.slice(0, 5)) console.log(`  ${a.rank}. ${a.artist} — ${a.title}`);
