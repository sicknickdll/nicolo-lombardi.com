// The Archive's dark / light switch (after the dark / light toggle on inspora.design): a glass
// knob slides along a track, with a neon arc on its trailing edge (blue at night, amber by day).
// On the knob, a pixel moon or sun; switching scatters its pixels and gathers them into the other.
// Markup: the .theme-toggle button in js/views.js (archiveMarkup); looks: "Theme toggle" in style.css.
// mountThemeToggle(button, dark) draws the icon; .set(dark) animates to the other mode.

// 9×9 pixel art. # bright, + dim (the dark side of the moon, the sun's rays).
const MOON = [
  ".......+.", //
  "...##.+.+",
  "..##++.+.",
  ".##++.+..",
  ".##+.+...",
  ".##++.+..",
  ".###+.+.+",
  "..####++.",
  "...###...",
];
const SUN = [
  "....+....", //
  ".+.....+.",
  "...###...",
  "..#####..",
  "+.#####.+",
  "..#####..",
  "...###...",
  ".+.....+.",
  "....+....",
];
const N = 9;
// ms for the morph (the knob's slide in style.css takes about as long)
const MORPH = 650;

const pixels = (art) => {
  const out = [];
  art.forEach((row, y) => [...row].forEach((c, x) => c !== "." && out.push({ x, y, a: c === "#" ? 1 : 0.38 })));
  return out;
};
const ART = { moon: pixels(MOON), sun: pixels(SUN) };
// Ink: white pixels on the night knob, dark ones on the day knob.
const INK = { dark: [255, 255, 255], light: [52, 48, 44] };

// a fixed shuffle, so the same pixels travel the same way every time
const rand = (i) => {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function mountThemeToggle(button, dark) {
  const canvas = button.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let raf = 0,
    mode = dark;

  const size = () => {
    const css = canvas.clientWidth || 18,
      dpr = Math.min(3, devicePixelRatio || 1);
    if (canvas.width !== Math.round(css * dpr)) canvas.width = canvas.height = Math.round(css * dpr);
    return canvas.width / N;
  };
  // pts: [{x, y, a}] in cells; ink: [r, g, b]
  const draw = (pts, ink) => {
    const c = size(),
      d = c * 0.82;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of pts) {
      if (p.a <= 0.01) continue;
      ctx.fillStyle = `rgba(${ink[0] | 0},${ink[1] | 0},${ink[2] | 0},${p.a})`;
      ctx.fillRect(p.x * c + (c - d) / 2, p.y * c + (c - d) / 2, d, d);
    }
  };
  const still = (isDark) => draw(ART[isDark ? "moon" : "sun"], INK[isDark ? "dark" : "light"]);

  // Every pixel of the new icon comes from one of the old icon's (some old pixels split, extra ones
  // fade); on the way they burst outwards and drift back in.
  const morph = (toDark) => {
    const from = ART[toDark ? "sun" : "moon"],
      to = ART[toDark ? "moon" : "sun"],
      inkA = INK[toDark ? "light" : "dark"],
      inkB = INK[toDark ? "dark" : "light"],
      count = Math.max(from.length, to.length),
      order = from.map((_, i) => i).sort((i, j) => rand(i) - rand(j)),
      paths = [];
    for (let i = 0; i < count; i++) {
      const a = from[order[i % from.length]],
        b = to[i] || { ...a, a: 0 },
        angle = rand(i + 7) * Math.PI * 2,
        burst = 1.5 + rand(i + 19) * 3;
      paths.push({ a: i < from.length ? a : { ...a, a: 0 }, b, dx: Math.cos(angle) * burst, dy: Math.sin(angle) * burst, lag: rand(i + 3) * 0.25 });
    }
    const t0 = performance.now();
    cancelAnimationFrame(raf);
    const frame = (now) => {
      const t = Math.min(1, (now - t0) / MORPH);
      const ink = inkA.map((v, k) => v + (inkB[k] - v) * t);
      draw(
        paths.map((p) => {
          // each pixel starts a little later than the last, and catches up
          const k = Math.min(1, Math.max(0, (t - p.lag) / (1 - p.lag))),
            e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2,
            out = Math.sin(Math.PI * k);
          return {
            x: p.a.x + (p.b.x - p.a.x) * e + p.dx * out,
            y: p.a.y + (p.b.y - p.a.y) * e + p.dy * out,
            a: (p.a.a + (p.b.a - p.a.a) * e) * (1 - 0.35 * out),
          };
        }),
        ink,
      );
      if (t < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  };

  const set = (isDark) => {
    button.setAttribute("aria-checked", String(isDark));
    if (isDark === mode) return still(isDark);
    mode = isDark;
    if (reduce) still(isDark);
    else morph(isDark);
  };
  button.setAttribute("aria-checked", String(dark));
  still(dark);
  return { set, stop: () => cancelAnimationFrame(raf) };
}
