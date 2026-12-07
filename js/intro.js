// Landing intro: the eye wakes up. The page starts black under a heavy vignette; the eye fades in
// closed while the hair keeps moving (the video plays, js/eye.js draws the lid over it). After a
// moment the lid lifts a little, rests, then slowly opens all the way while the vignette lets go.
// Once the eye is open, the name, the line under it, the arrow and the header appear (their
// entrance animations in style.css wait for `html.intro` to go).
// It only runs when the inline script in template.html added `html.intro` (entering the site
// or reloading the landing page, not coming back to it from another page, and never with
// reduced motion). Any click, tap or key opens the eye at once.

const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

// ms: the eye stays closed, lifts a crack, rests, then opens
const T = { closed: 1900, crack: 700, rest: 450, open: 2300, waitVideo: 4000 };
// how far the lid lifts in the first, small movement
const CRACK = 0.16;

export function playIntro(eye) {
  const root = document.documentElement;
  const home = document.querySelector(".home");
  if (!eye || !home) {
    root.classList.remove("intro");
    eye?.release();
    return Promise.resolve();
  }
  root.classList.add("intro-playing");
  const vignette = document.createElement("div");
  vignette.className = "intro-vignette";
  vignette.setAttribute("aria-hidden", "true");
  home.append(vignette);

  let raf = 0,
    timer = 0,
    ended = false,
    resolve;
  const finished = new Promise((r) => (resolve = r));

  // Animates the lid from its current opening to `to`, then calls `next`.
  let open = 0;
  const lift = (to, ms, ease, next) => {
    const from = open,
      t0 = performance.now();
    const frame = (now) => {
      const k = Math.min(1, (now - t0) / ms);
      eye.setOpen((open = from + (to - from) * ease(k)));
      if (k < 1) raf = requestAnimationFrame(frame);
      else next();
    };
    raf = requestAnimationFrame(frame);
  };

  const sequence = () => {
    if (ended) return;
    timer = setTimeout(
      () =>
        lift(CRACK, T.crack, easeOutCubic, () => {
          timer = setTimeout(() => {
            vignette.classList.add("is-open");
            lift(1, T.open, easeInOutCubic, end);
          }, T.rest);
        }),
      T.closed,
    );
  };
  // Start once the closed eye is on screen; if the video can't play (no autoplay, a very slow
  // connection), don't keep the page waiting: show it as it is.
  const waited = setTimeout(() => skip(), T.waitVideo);
  eye.ready.then(() => {
    clearTimeout(waited);
    sequence();
  });

  function end() {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    clearTimeout(waited);
    eye.setOpen(1);
    root.classList.remove("intro", "intro-playing");
    vignette.classList.add("is-open");
    removeEventListener("keydown", skipKey);
    removeEventListener("pointerdown", skip);
    setTimeout(() => {
      vignette.remove();
      eye.release();
      resolve();
    }, 2600);
  }
  // Skipping: the eye opens quickly instead of jumping open.
  function skip() {
    if (ended) return;
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    clearTimeout(waited);
    vignette.classList.add("is-open");
    lift(1, 450, easeOutCubic, end);
  }
  const skipKey = (e) => !e.metaKey && !e.ctrlKey && !e.altKey && skip();
  addEventListener("pointerdown", skip);
  addEventListener("keydown", skipKey);
  return finished;
}
