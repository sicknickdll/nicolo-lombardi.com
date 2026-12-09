// About page intro: the head in the middle of the screen with NICOLÓ on its left and LOMBARDI on
// its right; after a moment the head looks left, then right, then smiles at you, and everything moves into its own place: the
// head to its column, the two words into the title, and the rest of the text fades in.
// FLIP: the page is laid out as usual; transforms put each piece at its intro spot, then are
// released with a transition. Skipped with reduced motion.
const HOLD = 600; // ms with everything in the middle before the head moves (counted once the head shows)
const SHOW = 3100; // ms of the head's performance (look left, right, smile) before things move
const WAIT = 2500; // ms to wait for the head before going on anyway

export function aboutIntro(root) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const page = root.querySelector(".about-page"),
    stage = root.querySelector(".about-head"),
    first = root.querySelector(".about-first"),
    last = root.querySelector(".about-last");
  if (!page || !stage || !first || !last) return () => {};
  scrollTo({ top: 0, behavior: "instant" });

  const vw = innerWidth,
    vh = innerHeight,
    cx = vw / 2,
    cy = vh / 2;
  const s = stage.getBoundingClientRect();
  const gap = Math.min(s.width, s.height) * 0.28 + 12; // clear of the head
  const place = (el, side) => {
    const r = el.getBoundingClientRect();
    const room = cx - gap - 16;
    const k = Math.min(1, room / r.width);
    const x = side < 0 ? cx - gap - r.width * k : cx + gap;
    el.style.transformOrigin = "0 0";
    el.style.transform = `translate(${x - r.left}px, ${cy - (r.height * k) / 2 - r.top}px) scale(${k})`;
  };
  page.classList.add("about-intro");
  stage.style.transform = `translate(${cx - (s.left + s.width / 2)}px, ${cy - (s.top + s.height / 2)}px)`;
  place(first, -1);
  place(last, 1);

  const timers = [];
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));
  let settled = false;
  const settle = () => {
    if (settled) return;
    settled = true;
    page.classList.add("about-intro-go");
    for (const el of [stage, first, last]) el.style.transform = "";
    later(() => page.classList.remove("about-intro", "about-intro-go"), 1400);
  };
  const start = () => {
    later(() => stage.performIntro?.(), HOLD);
    later(settle, HOLD + SHOW);
  };
  // Start counting once the head has appeared.
  const t0 = performance.now();
  const poll = () => {
    if (stage.classList.contains("ready") || stage.classList.contains("failed") || performance.now() - t0 > WAIT) start();
    else timers.push(setTimeout(poll, 60));
  };
  poll();
  // Any click or key skips ahead.
  const skip = () => settle();
  addEventListener("keydown", skip, { once: true });
  return () => {
    timers.forEach(clearTimeout);
    removeEventListener("keydown", skip);
  };
}
