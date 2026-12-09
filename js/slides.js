// Landing page: one wheel / trackpad gesture moves exactly one slide (the intro, then each project),
// with a slow ease in and out. A new gesture in the other direction, a touch, a key or the scrollbar
// interrupts the motion at once. Touch and keys use the CSS scroll-snap (style.css, "Reveal").
const DURATION = 1000; // ms per slide
const GAP = 140; // ms of wheel silence that ends a gesture (trackpad inertia keeps events coming)
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function bindSlides(root) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const html = document.documentElement;
  const slides = () => [...root.querySelectorAll(".home, .reveal")];
  let raf = 0,
    dir = 0,
    lastWheel = 0,
    lastMag = 0,
    written = -1;

  const maxY = () => html.scrollHeight - innerHeight;
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    dir = 0;
    written = -1;
    html.style.scrollSnapType = "";
  };
  const tops = () => slides().map((s) => Math.min(maxY(), s.getBoundingClientRect().top + scrollY));

  const go = (d) => {
    const t = tops();
    const y = scrollY;
    let j;
    if (raf) {
      // Mid-flight, in the other direction: the nearest slide that way from where the page is now.
      j = d > 0 ? t.findIndex((v) => v > y + 1) : t.findLastIndex((v) => v < y - 1);
    } else {
      const i = t.reduce((b, v, k) => (Math.abs(v - y) < Math.abs(t[b] - y) ? k : b), 0);
      j = Math.max(0, Math.min(t.length - 1, i + d));
    }
    if (j < 0) return;
    const from = y,
      to = t[j],
      dist = Math.abs(to - from);
    if (dist < 1) return;
    cancelAnimationFrame(raf);
    dir = d;
    html.style.scrollSnapType = "none";
    const dur = Math.max(350, DURATION * Math.min(1, dist / innerHeight));
    const t0 = performance.now();
    const step = (now) => {
      if (written >= 0 && Math.abs(scrollY - written) > 2) return stop(); // scrollbar etc.
      const p = Math.min(1, (now - t0) / dur);
      scrollTo({ top: from + (to - from) * ease(p), behavior: "instant" });
      written = scrollY;
      if (p < 1) raf = requestAnimationFrame(step);
      else stop();
    };
    raf = requestAnimationFrame(step);
  };

  const ownScroller = (el, dy) => {
    for (; el && el !== document.body && el !== html; el = el.parentElement) {
      if (el.scrollHeight <= el.clientHeight + 1) continue;
      const oy = getComputedStyle(el).overflowY;
      if (oy !== "auto" && oy !== "scroll") continue;
      if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
    }
    return false;
  };

  const onWheel = (e) => {
    if (e.defaultPrevented || e.ctrlKey || !e.cancelable) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
    if (html.classList.contains("intro") || getComputedStyle(html).overflowY === "hidden") return;
    if (e.target instanceof Element && ownScroller(e.target, e.deltaY)) return;
    e.preventDefault();
    const now = performance.now(),
      d = Math.sign(e.deltaY),
      mag = Math.abs(e.deltaY);
    // A new gesture: after a pause, or a sharper push than the fading inertia before it.
    const fresh = now - lastWheel > GAP || mag > lastMag * 1.6 + 8;
    lastWheel = now;
    lastMag = mag;
    if (!fresh) return;
    if (raf && dir === d) return;
    go(d);
  };

  addEventListener("wheel", onWheel, { passive: false });
  for (const ev of ["touchstart", "keydown", "pointerdown"]) addEventListener(ev, stop, { passive: true });
  return () => {
    stop();
    removeEventListener("wheel", onWheel);
    for (const ev of ["touchstart", "keydown", "pointerdown"]) removeEventListener(ev, stop);
  };
}
