// Landing intro, in the manner of auge-xp.com. On a light screen: the name in bold capitals,
// a line in Instrument Sans under it and a counter at the bottom. A black panel with a curved
// edge sweeps up behind the text (which turns white with it: mix-blend-mode), the line
// scrambles while the counter runs to 100, then the whole screen lifts away with a curved
// bottom edge and the page is underneath.
// It only runs when the inline script in template.html added `html.intro` (entering the site
// or reloading the landing page, not coming back to it from another page, and never with
// reduced motion). Any click, tap or key skips it.

import { decode } from "./scramble.js";

const NAME = "NICOLÓ LOMBARDI";
const LINE = "Portfolio";
// ms
const T = { sweep: 250, count: 1900, scrambleFrom: 450, lift: 2150, liftFor: 900 };

export function playIntro() {
  const root = document.documentElement;
  const heroVideo = document.querySelector("#entrance-video");
  heroVideo?.pause();
  const blocked = [document.querySelector("#main"), document.querySelector(".header")];
  blocked.forEach((el) => el && (el.inert = true));

  const el = document.createElement("div");
  el.className = "intro-overlay";
  el.innerHTML = `<div class="intro-sweep"></div><div class="intro-mark" aria-hidden="true"><p class="intro-name">${NAME}</p><p class="intro-line">${LINE}</p></div><p class="intro-count" aria-hidden="true">000</p>`;
  document.body.append(el);
  const line = el.querySelector(".intro-line"),
    count = el.querySelector(".intro-count");

  let raf = 0,
    ended = false,
    resolve;
  const finished = new Promise((r) => (resolve = r));
  const t0 = performance.now();
  const frame = (now) => {
    const t = now - t0;
    count.textContent = String(Math.round(Math.min(1, t / T.count) * 100)).padStart(3, "0");
    if (t >= T.lift) return end(false);
    raf = requestAnimationFrame(frame);
  };
  setTimeout(() => el.classList.add("is-swept"), T.sweep);
  // the line decodes with the same scramble as the About text of the project pages
  const decodeTimer = setTimeout(() => decode(line), T.scrambleFrom);
  raf = requestAnimationFrame(frame);

  function end(fast) {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(raf);
    clearTimeout(decodeTimer);
    count.textContent = "100";
    line.textContent = LINE;
    root.classList.remove("intro");
    heroVideo?.play().catch(() => {});
    blocked.forEach((b) => b && (b.inert = false));
    el.classList.add(fast ? "is-skipped" : "is-lifting");
    removeEventListener("keydown", skipKey);
    setTimeout(
      () => {
        el.remove();
        resolve();
      },
      fast ? 450 : T.liftFor + 50,
    );
  }
  const skipKey = (e) => !e.metaKey && !e.ctrlKey && !e.altKey && end(true);
  el.addEventListener("pointerdown", () => end(true));
  addEventListener("keydown", skipKey);
  return finished;
}
