// The eye in the browser tab looks where the cursor is. The favicon (the eye drawing,
// assets/anime-eye-touch-180.png) is redrawn on a small canvas with the iris shifted towards the
// cursor: the white of the eye is filled in, then the iris is drawn again, moved, inside the eye
// opening. Left/right and up/down across the page move the iris the same way in the tab.
// Desktop only (needs a hovering pointer), skipped with reduced motion. Safari doesn't update
// tab icons from a page, so there it simply keeps the normal favicon.

export const EYE_SRC = "/assets/anime-eye-touch-180.png";
// Geometry in the 180×180 drawing: the iris as a circle, the eye opening as two curves (upper and
// lower lid, each a quadratic from the left corner to the right one), the colour of the white.
const IRIS = { x: 88.5, y: 88, r: 34 };
const LIDS = { left: [27, 101], right: [156, 84], upper: [84.5, 43.5], lower: [84.5, 148] };
const WHITE = "#f4f4f4";
// Furthest the iris travels, in drawing pixels.
export const MAX = { x: 16, y: 7 };
// Output size, and how often the tab icon may change (ms).
const SIZE = 64;
const EVERY = 80;

export function faviconEye() {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const img = new Image();
  img.src = EYE_SRC;
  img.decode().then(start, () => {});

  function start() {
    // one icon link, ours, so the browser has nothing else to choose
    const icons = [...document.querySelectorAll('link[rel~="icon"]')];
    const link = document.createElement("link");
    link.rel = "icon";
    link.type = "image/png";
    const target = { x: 0, y: 0 },
      look = { x: 0, y: 0 };
    let raf = 0,
      last = 0,
      shown = "";

    const offset = () => [Math.round(look.x * MAX.x), Math.round(look.y * MAX.y)];
    const draw = ([dx, dy]) => {
      const s = SIZE / 180;
      ctx.setTransform(s, 0, 0, s, 0, 0);
      drawEye(ctx, img, dx, dy);
    };

    const frame = (now) => {
      raf = 0;
      look.x += (target.x - look.x) * 0.25;
      look.y += (target.y - look.y) * 0.25;
      const at = offset(),
        key = at.join();
      if (key !== shown && now - last >= EVERY) {
        last = now;
        shown = key;
        draw(at);
        link.href = canvas.toDataURL("image/png");
        if (!link.isConnected) {
          icons.forEach((l) => l.remove());
          document.head.append(link);
        }
      }
      // keep going while the iris is still on its way
      const moving = Math.abs(target.x - look.x) + Math.abs(target.y - look.y) > 0.01;
      if (moving || key !== shown) raf = requestAnimationFrame(frame);
    };
    const kick = () => raf || document.hidden || (raf = requestAnimationFrame(frame));

    addEventListener(
      "pointermove",
      (e) => {
        target.x = (e.clientX / innerWidth) * 2 - 1;
        target.y = (e.clientY / innerHeight) * 2 - 1;
        kick();
      },
      { passive: true },
    );
    document.documentElement.addEventListener("pointerleave", () => {
      target.x = target.y = 0;
      kick();
    });
  }
}

// Draws the eye drawing (180×180 units; scale the context first) with the iris moved by dx, dy:
// the white of the eye is filled in, then the iris is drawn again, shifted, inside the opening.
// Shared with the header logo (js/brand-logo.js).
export function drawEye(ctx, img, dx, dy) {
  ctx.drawImage(img, 0, 0, 180, 180);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...LIDS.left);
  ctx.quadraticCurveTo(...LIDS.upper, ...LIDS.right);
  ctx.quadraticCurveTo(...LIDS.lower, ...LIDS.left);
  ctx.clip();
  ctx.fillStyle = WHITE;
  ctx.fillRect(0, 0, 180, 180);
  ctx.beginPath();
  ctx.arc(IRIS.x + dx, IRIS.y + dy, IRIS.r, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(img, dx, dy, 180, 180);
  ctx.restore();
}
