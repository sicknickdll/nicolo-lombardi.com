// The now-playing disc of Music Corner: asks the Worker (worker/now-playing.js, its address is
// NOW_PLAYING in js/listening/picks.js) what is playing, every 20 s while the page is visible and
// again right after the current song ends. On localhost, ?now=<address> points it elsewhere (tests).
import { NOW_PLAYING } from "./picks.js";

const EVERY = 20000;
export function nowSource() {
  const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get("now");
  return (local || NOW_PLAYING || "").replace(/\/+$/, "");
}
const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
export function ago(iso, now = Date.now()) {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  for (const [unit, size] of [["minute", 60], ["hour", 3600], ["day", 86400], ["week", 604800]].reverse())
    if (s >= size || unit === "minute") return rtf.format(-Math.floor(s / size), unit);
}
// The album as the case wants it, from the Worker's answer.
export function asAlbum(d, base) {
  const a = d.album;
  return {
    id: `now-${a.id}`,
    title: a.title,
    artist: a.artist,
    year: a.year,
    url: d.url || a.url,
    cover: a.cover ? `${base}/cover?u=${encodeURIComponent(a.cover)}` : "",
    now: true,
  };
}
// Calls onData(answer) with each new answer; returns a function that stops it.
export function watchNowPlaying(base, onData) {
  let timer = 0,
    stopped = false,
    last = "";
  async function tick() {
    clearTimeout(timer);
    if (stopped || document.hidden) return;
    let wait = EVERY;
    try {
      const r = await fetch(`${base}/`, { cache: "no-store" });
      const d = r.ok ? await r.json() : null;
      if (d && !stopped) {
        const key = JSON.stringify([d.playing, d.track, d.album?.id, d.at && !d.playing ? d.at : ""]);
        if (key !== last) ((last = key), onData(d));
        // look again just after the song ends
        if (d.playing && d.duration) wait = Math.min(EVERY, Math.max(3000, d.duration - d.progress + 2500));
      }
    } catch {}
    if (!stopped) timer = setTimeout(tick, wait);
  }
  const vis = () => !document.hidden && tick();
  document.addEventListener("visibilitychange", vis);
  tick();
  return () => {
    stopped = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", vis);
  };
}
