// Landing intro: the eye wakes up. The eye video (assets/anime-eye-windswept) blinks once a loop; the
// intro starts it inside that blink, with the eye shut. The page is black under a heavy vignette,
// the closed eye fades in while the hair moves, then it opens, played slower than real time, as
// the vignette lets go. Once the eye is open the video runs at normal speed and loops on (it
// blinks again every loop), and the name, the line under it, the arrow and the header appear
// (their entrance animations in style.css wait for `html.intro` to go).
// It only runs when the inline script in template.html added `html.intro` (entering the site
// or reloading the landing page, not coming back to it from another page, and never with
// reduced motion). Any click, tap or key opens the eye at once.

// Seconds in the video: the eye is shut and still, starts opening, is fully open.
const AT = { closed: 3.25, opening: 3.85, open: 4.85 };
// Playback speed while the eye is shut, and while it opens (1 = real time).
const RATE = { closed: 0.4, opening: 0.5, skip: 1.6 };
// Still of the shut eye, shown while the video gets to that moment.
const CLOSED_STILL = "/assets/anime-eye-windswept-closed.webp";
// ms to wait for the video before showing the page anyway (no autoplay, a very slow connection)
const WAIT = 4000;

export function playIntro(video) {
  const root = document.documentElement;
  const home = document.querySelector(".home");
  if (!video || !home) {
    root.classList.remove("intro");
    return Promise.resolve();
  }
  root.classList.add("intro-playing");
  const poster = home.querySelector(".poster");
  if (poster) poster.src = CLOSED_STILL;
  const vignette = document.createElement("div");
  vignette.className = "intro-vignette";
  vignette.setAttribute("aria-hidden", "true");
  home.append(vignette);

  let raf = 0,
    ended = false,
    skipping = false,
    resolve;
  const finished = new Promise((r) => (resolve = r));
  const waited = setTimeout(() => end(), WAIT);

  const start = () => {
    video.pause();
    video.currentTime = AT.closed;
    video.playbackRate = RATE.closed;
    video.addEventListener(
      "seeked",
      () => {
        video.play().catch(() => end());
        // the page is black until the shut eye is really there
        if (poster && !poster.complete) poster.addEventListener("load", awake, { once: true });
        else awake();
      },
      { once: true },
    );
  };
  const awake = () => {
    if (ended) return;
    clearTimeout(waited);
    home.classList.add("is-awake");
    raf = requestAnimationFrame(watch);
  };
  if (video.readyState >= 1) start();
  else video.addEventListener("loadedmetadata", start, { once: true });

  // Follows the video: slows the opening, lets the vignette go, ends when the eye is open.
  const watch = () => {
    const t = video.currentTime;
    if (t >= AT.open || t < AT.closed - 0.5) return end();
    if (t >= AT.opening) {
      vignette.classList.add("is-open");
      if (!skipping) video.playbackRate = RATE.opening;
    }
    raf = requestAnimationFrame(watch);
  };

  function end() {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(raf);
    clearTimeout(waited);
    video.playbackRate = 1;
    if (video.paused) video.play().catch(() => {});
    if (poster) poster.src = video.poster;
    root.classList.remove("intro", "intro-playing");
    home.classList.add("is-awake");
    vignette.classList.add("is-open");
    removeEventListener("keydown", skipKey);
    removeEventListener("pointerdown", skip);
    setTimeout(() => {
      vignette.remove();
      home.classList.remove("is-awake");
      resolve();
    }, 2600);
  }
  // Skipping: the eye opens quickly instead of waiting.
  function skip() {
    if (ended || skipping) return;
    skipping = true;
    vignette.classList.add("is-open");
    if (video.currentTime < AT.opening) video.currentTime = AT.opening;
    video.playbackRate = RATE.skip;
  }
  const skipKey = (e) => !e.metaKey && !e.ctrlKey && !e.altKey && skip();
  addEventListener("pointerdown", skip);
  addEventListener("keydown", skipKey);
  return finished;
}
