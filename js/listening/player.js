// The Spotify player of Music Corner: when a case is taken out, its album plays in Spotify's own
// embedded player (under the album's caption). Spotify decides what a visitor hears: the full
// songs if they are logged in to Spotify in that browser, 30-second previews otherwise. Some
// browsers (Safari on iPhone) only start the sound after a tap on the player itself.
// Nothing from Spotify loads until the first case is chosen. One player is kept and reused.
// onState(playing) tells the page when the music plays or stops (the disc turns faster).
const API = "https://open.spotify.com/embed/iframe-api/v1";
let apiPromise = null;
function loadApi() {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((ok, fail) => {
    const prev = window.onSpotifyIframeApiReady;
    window.onSpotifyIframeApiReady = (api) => (prev?.(api), ok(api));
    const s = document.createElement("script");
    s.src = API;
    s.async = true;
    s.onerror = () => ((apiPromise = null), fail(new Error("Spotify player unavailable")));
    document.head.appendChild(s);
    setTimeout(() => fail(new Error("Spotify player timed out")), 12000);
  });
  return apiPromise;
}
// A Spotify album id (22 letters and digits), from the album's id or link; null for the demo discs.
export function spotifyId(album) {
  const m = `${album?.id || ""} ${album?.url || ""}`.match(/(?:^|now-|album\/)([0-9A-Za-z]{22})(?:\b|$)/);
  return m ? m[1] : null;
}

export function makePlayer(host, onState = () => {}) {
  let controller = null,
    creating = null,
    want = null, // the album that should be playing
    playing = false,
    gone = false;
  const set = (p) => p !== playing && ((playing = p), onState(p));
  // Without the API (blocked script, old browser) a plain embedded player still works, without autoplay.
  function fallback(id) {
    host.innerHTML = `<iframe title="Spotify player" src="https://open.spotify.com/embed/album/${id}?theme=0" width="100%" height="80" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
  }
  function start(id) {
    if (want !== id || !controller) return;
    try {
      controller.play();
    } catch {}
  }
  async function play(id) {
    want = id;
    host.hidden = false;
    if (controller) {
      controller.loadUri(`spotify:album:${id}`);
      // play once the new album has loaded (and again a little later: "ready" isn't always sent)
      setTimeout(() => start(id), 700);
      setTimeout(() => !playing && start(id), 1800);
      return;
    }
    if (creating) return;
    const el = document.createElement("div");
    host.replaceChildren(el);
    creating = loadApi()
      .then(
        (api) =>
          new Promise((ok) =>
            api.createController(el, { uri: `spotify:album:${want}`, width: "100%", height: 80 }, (c) => {
              controller = c;
              c.addListener("ready", () => start(want));
              c.addListener("playback_update", (e) => set(!e.data.isPaused && !e.data.isBuffering));
              ok();
            }),
          ),
      )
      .catch(() => fallback(want))
      .finally(() => {
        creating = null;
        if (gone) controller?.destroy();
      });
  }
  function stop() {
    want = null;
    try {
      controller?.pause();
    } catch {}
    set(false);
    host.hidden = true;
    if (!controller && !creating) host.replaceChildren();
  }
  return {
    play,
    stop,
    destroy() {
      gone = true;
      stop();
      try {
        controller?.destroy();
      } catch {}
      host.replaceChildren();
    },
  };
}
