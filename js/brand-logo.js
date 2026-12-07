// Landing page: the eye logo in the top left corner, in place of the name. It isn't there over the
// intro; once the projects reach the top of the screen it forms out of pixels (big blocks that
// get finer until the drawing is sharp), and it dissolves the same way when you scroll back up.
// Its iris looks at the cursor (same drawing and geometry as the tab icon, js/favicon-eye.js).

import { EYE_SRC, MAX, drawEye } from "./favicon-eye.js";

// Size on screen (CSS px).
const SIZE = 44;
// Blocks across the drawing at each step of the forming, coarse to sharp (180 = the drawing).
const STEPS = [4, 6, 9, 13, 19, 28, 42, 64, 180];
// Seconds to form (or dissolve).
const FORM = 0.9;
// How far from the logo the cursor has to be for the iris to look all the way (CSS px).
const REACH = 420;

export function brandLogo() {
  const header = document.querySelector(".header"),
    brand = header?.querySelector(".brand"),
    list = document.querySelector(".reveal-list");
  if (!brand || !list) return () => {};
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dpr = Math.min(2, devicePixelRatio || 1),
    W = Math.round(SIZE * dpr);

  const canvas = document.createElement("canvas");
  canvas.className = "brand-logo";
  canvas.width = canvas.height = W;
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d");
  // the drawing with the iris in place, and the coarse copy for the pixel steps
  const full = document.createElement("canvas"),
    fctx = full.getContext("2d"),
    small = document.createElement("canvas"),
    sctx = small.getContext("2d");
  full.width = full.height = 180;
  brand.append(canvas);
  header.classList.add("has-logo");

  const img = new Image();
  img.src = EYE_SRC;
  let ready = false,
    shown = false,
    p = 0,
    raf = 0,
    last = 0,
    drawn = "";
  const target = { x: 0, y: 0 },
    look = { x: 0, y: 0 };
  img.decode().then(() => ((ready = true), check()), () => {});

  const render = () => {
    const step = p >= 1 ? STEPS.length - 1 : Math.floor(p * (STEPS.length - 1)),
      n = STEPS[step],
      dx = Math.round(look.x * MAX.x),
      dy = Math.round(look.y * MAX.y),
      key = [step, dx, dy, p > 0].join();
    if (key === drawn) return;
    drawn = key;
    ctx.clearRect(0, 0, W, W);
    if (p <= 0) return;
    drawEye(fctx, img, dx, dy);
    ctx.globalAlpha = Math.min(1, p * 3);
    if (n >= 180) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(full, 0, 0, W, W);
    } else {
      // average the drawing down to n×n blocks, then blow them up without smoothing
      small.width = small.height = n;
      sctx.drawImage(full, 0, 0, n, n);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, W, W);
    }
  };

  const frame = (now) => {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    const goal = shown ? 1 : 0;
    p = reduce ? goal : goal > p ? Math.min(1, p + dt / FORM) : Math.max(0, p - dt / FORM);
    look.x += (target.x - look.x) * 0.2;
    look.y += (target.y - look.y) * 0.2;
    render();
    canvas.classList.toggle("is-on", p > 0);
    const moving = Math.abs(target.x - look.x) + Math.abs(target.y - look.y) > 0.01;
    if (p !== goal || (p > 0 && moving)) raf = requestAnimationFrame(frame);
    else last = 0;
  };
  const kick = () => ready && !raf && (raf = requestAnimationFrame(frame));

  // In once the first project has reached the top of the screen.
  const check = () => {
    const on = list.getBoundingClientRect().top < innerHeight * 0.2;
    if (on !== shown) (shown = on), kick();
    else if (!drawn) kick();
  };
  const onMove = (e) => {
    const r = canvas.getBoundingClientRect(),
      vx = e.clientX - (r.left + r.width / 2),
      vy = e.clientY - (r.top + r.height / 2),
      d = Math.hypot(vx, vy) || 1,
      k = Math.min(1, d / REACH) / d;
    target.x = vx * k;
    target.y = vy * k;
    if (p > 0) kick();
  };
  addEventListener("scroll", check, { passive: true });
  addEventListener("resize", check, { passive: true });
  addEventListener("pointermove", onMove, { passive: true });
  check();

  return () => {
    cancelAnimationFrame(raf);
    removeEventListener("scroll", check);
    removeEventListener("resize", check);
    removeEventListener("pointermove", onMove);
    canvas.remove();
    header.classList.remove("has-logo");
  };
}
