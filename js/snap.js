// Landing page: scrolling locked to one project at a time. Every wheel gesture, swipe or key
// (arrows, Page Up/Down, Space) moves to the next or previous stop in one smooth, eased glide, and
// nothing else moves the page until it lands (a new gesture near the end of a glide is kept and
// carries on to the following stop as soon as it lands). The stops are the eye at the top, then each project
// with its window grown to fill the screen (js/reveal.js). Past the last project the page scrolls
// freely again. Trackpads send a long tail of wheel events after a swipe: they are swallowed
// until the wheel goes quiet or a new, harder swipe starts.
// Off with reduced motion (the projects are plain screens then).
import { GROW } from "./reveal.js";
import { isMenuOpen } from "./menu.js";
import { bezier } from "./ease.js";

// ms for a glide; from the eye to the first project is a shorter way
const DURATION = { first: 850, next: 1050 };
// share of a glide after which a new gesture is queued for the next stop instead of ignored
const QUEUE_AFTER = 0.55;
// gap (ms) that ends a wheel gesture
const QUIET = 180;
// px of swipe that counts on a touch screen
const SWIPE = 40;
// soft start, long gentle landing
const ease = bezier(0.55, 0, 0.15, 1);

export function bindSnap(root) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const html = document.documentElement;
  const sections = [...root.querySelectorAll(".reveal")];
  if (!sections.length) return () => {};

  const maxY = () => html.scrollHeight - innerHeight;
  const stops = () => {
    const H = innerHeight;
    return [0, ...sections.map((s) => Math.min(maxY(), s.getBoundingClientRect().top + scrollY + H * (GROW - 0.25)))].map(Math.round);
  };
  const locked = () => {
    const h = getComputedStyle(html).overflowY,
      b = getComputedStyle(document.body).overflowY;
    return h === "hidden" || h === "clip" || b === "hidden" || b === "clip" || isMenuOpen();
  };

  let raf = 0,
    moving = false,
    progress = 0,
    queued = 0;
  // The stop to go to from here, one step in `dir` (1 down, -1 up); null past the last project.
  const nextStop = (dir) => {
    const list = stops(),
      y = scrollY;
    if (dir > 0) return list.find((s) => s > y + 2) ?? null;
    for (let i = list.length - 1; i >= 0; i--) if (list[i] < y - 2) return list[i];
    return null;
  };
  // Whether this step belongs to the snapping: everything but going down past the last project.
  const handles = (dir) => (dir > 0 ? scrollY < stops().at(-1) - 2 : scrollY > 2);

  const glideTo = (to) => {
    const from = scrollY,
      ms = from < innerHeight * 0.5 || to < innerHeight * 0.5 ? DURATION.first : DURATION.next,
      t0 = performance.now();
    moving = true;
    cancelAnimationFrame(raf);
    const frame = (now) => {
      const k = (progress = Math.min(1, (now - t0) / ms));
      scrollTo({ top: from + (to - from) * ease(k), behavior: "instant" });
      if (k < 1) return (raf = requestAnimationFrame(frame));
      moving = false;
      raf = 0;
      const next = queued;
      queued = 0;
      if (next && handles(next)) step(next);
    };
    raf = requestAnimationFrame(frame);
  };
  const step = (dir) => {
    const to = nextStop(dir);
    if (to !== null) glideTo(to);
  };
  // A new gesture: go now, or right after the glide in progress if it is nearly done.
  const request = (dir) => {
    if (!moving) step(dir);
    else if (progress > QUEUE_AFTER) queued = dir;
  };

  // Wheel and trackpad
  let lastWheel = 0,
    lastStrength = 0;
  const onWheel = (e) => {
    if (e.ctrlKey || !e.cancelable || locked()) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
    const dir = Math.sign(e.deltaY);
    if (!moving && !handles(dir)) return;
    e.preventDefault();
    const now = performance.now(),
      strength = Math.abs(e.deltaY),
      fresh = now - lastWheel > QUIET || (strength > lastStrength * 1.8 && strength > 25);
    lastWheel = now;
    lastStrength = strength;
    if (fresh) request(dir);
  };

  // Keyboard
  const onKey = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || locked()) return;
    const t = e.target;
    if (t instanceof Element && t.closest("input, textarea, select, [contenteditable]")) return;
    // Space presses a focused button or link
    if (e.key === " " && t instanceof Element && t.closest("button, a, summary")) return;
    const dir = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, " ": e.shiftKey ? -1 : 1 }[e.key];
    if (!dir || (!moving && !handles(dir))) return;
    e.preventDefault();
    if (!e.repeat) request(dir);
  };

  // Touch
  let touchY = null;
  const onTouchStart = (e) => (touchY = e.touches.length === 1 ? e.touches[0].clientY : null);
  const onTouchMove = (e) => {
    if (touchY === null || !e.cancelable || locked()) return;
    const dy = touchY - e.touches[0].clientY;
    if (moving || (Math.abs(dy) > 4 && handles(Math.sign(dy)))) e.preventDefault();
  };
  const onTouchEnd = (e) => {
    if (touchY === null || locked()) return;
    const dy = touchY - e.changedTouches[0].clientY;
    touchY = null;
    if (Math.abs(dy) > SWIPE && (moving || handles(Math.sign(dy)))) request(Math.sign(dy));
  };

  // The arrow under the name ("#work") glides to the first project.
  const onClick = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (!(e.target instanceof Element) || !e.target.closest('a[href="#work"]')) return;
    e.preventDefault();
    if (!moving) glideTo(stops()[1]);
  };

  // Capture, so this runs before the smooth-scroll wheel handler (js/smooth.js), which then
  // leaves the event alone.
  const opts = { passive: false, capture: true };
  addEventListener("wheel", onWheel, opts);
  addEventListener("keydown", onKey);
  addEventListener("touchstart", onTouchStart, { passive: true });
  addEventListener("touchmove", onTouchMove, opts);
  addEventListener("touchend", onTouchEnd, { passive: true });
  root.addEventListener("click", onClick);
  return () => {
    cancelAnimationFrame(raf);
    moving = false;
    queued = 0;
    removeEventListener("wheel", onWheel, opts);
    removeEventListener("keydown", onKey);
    removeEventListener("touchstart", onTouchStart);
    removeEventListener("touchmove", onTouchMove, opts);
    removeEventListener("touchend", onTouchEnd);
    root.removeEventListener("click", onClick);
  };
}
