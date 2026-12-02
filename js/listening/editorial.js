// Small helpers for Music Corner: the colours of an album cover (for the background) and a song
// name split into headline and small print.

// The n colours of a cover, from its RGBA pixels, each [r, g, b] from 0 to 1. Pixels are sorted
// into coarse bins; the fullest bins win, colourful ones counting for more, and each colour has to
// stand apart from those already taken. A very dark set is lifted so it still shows at 40 %.
export function paletteOf(data, n = 4) {
  const bins = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    const b = bins.get(key) || [0, 0, 0, 0];
    b[0] += data[i];
    b[1] += data[i + 1];
    b[2] += data[i + 2];
    b[3]++;
    bins.set(key, b);
  }
  const ranked = [...bins.values()]
    .map(([r, g, b, k]) => {
      const c = [r / k, g / k, b / k];
      return { c, w: k * (0.25 + (Math.max(...c) - Math.min(...c)) / 255) };
    })
    .sort((a, b) => b.w - a.w);
  const picked = [];
  for (const apart of [70, 35]) {
    for (const { c } of ranked) {
      if (picked.length === n) break;
      if (picked.every((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) > apart)) picked.push(c);
    }
  }
  if (!picked.length) picked.push([60, 60, 66]);
  // a cover with fewer colours: lighter and darker shades of its own
  for (let i = 0; picked.length < n; i++) picked.push(picked[i].map((v) => (i % 2 ? v * 0.55 : v + (255 - v) * 0.3)));
  const top = Math.max(...picked.flat());
  const lift = top < 150 ? 150 / Math.max(top, 24) : 1;
  return picked.map((c) => c.map((v) => Math.min(1, (v * lift) / 255)));
}

// "DONNE RICCHE - Acoustic Version" → ["DONNE RICCHE", "Acoustic Version"], and the same for
// "(feat. …)": the headline stays short, the rest goes underneath.
export function splitTitle(name = "") {
  const small = [];
  const main = name
    .replace(/\s*[([](?:feat\.?|ft\.?|con|with)\s+([^)\]]+)[)\]]/i, (_, who) => (small.push(`feat. ${who}`), ""))
    .replace(/\s+-\s+(.+)$/, (_, version) => (small.unshift(version), ""))
    .trim()
    // a lone ornament from a rare script at the end would show as an empty box in most fonts
    .replace(/\s+(?!\p{Extended_Pictographic})[\u{10000}-\u{1ffff}]$/u, "");
  return main ? [main, small.join(" · ")] : [name, ""];
}
