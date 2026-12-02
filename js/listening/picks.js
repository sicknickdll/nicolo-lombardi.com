// ─────────────────────────────────────────────────────────────────────────────
// MUSIC CORNER: WHICH ALBUMS ARE SHOWN (/archive/music-corner/). Edit this file by hand.
//
// The pool of albums comes from Spotify (js/listening/albums.js, written by
// `node tools/spotify.mjs`: your most played albums, best first). From that pool:
//
//   PICKS  the albums to showcase, in this order (Spotify album ids, as in albums.js).
//          Leave it empty to show your top COUNT albums automatically.
//          Easiest way to fill it: open /archive/music-corner/?pick, click the albums you
//          want in the order you want them, press "Copy", paste the line here.
//          A picked album stays even when it drops out of your top (the script keeps it).
//   HIDE   albums never to show (only used when PICKS is empty).
//   COUNT  how many albums to show when PICKS is empty.
//   EXTRA  albums to add to the pool even if you haven't played them much
//          (Spotify album ids or links: https://open.spotify.com/album/<id>).
//   RANGE  which listening period ranks the pool: "short" (last 4 weeks), "medium"
//          (6 months), "long" (about a year) or "mix" (all three, recent weighs most).
//   TYPES  which kinds of releases count: "album", "single" (singles and EPs), "compilation".
//   LAYOUT the arrangement the page opens with: "skewed", "wave", "shelf" or "arc".
//   NOW_PLAYING  the address of the now-playing Worker (worker/, see the README), e.g.
//          "https://on-rotation-now.<you>.workers.dev". Empty: no now-playing disc.
// ─────────────────────────────────────────────────────────────────────────────
export const PICKS = [];
export const HIDE = [];
export const COUNT = 14;
export const EXTRA = [];
export const RANGE = "mix";
export const TYPES = ["album", "single", "compilation"];
export const LAYOUT = "skewed";
export const NOW_PLAYING = "";
