// Landing page project blocks (markup: listMarkup in js/views.js; styles: "Reveal" in style.css).
// Each project is one full-screen slide (scroll-snap, see "Reveal" in style.css). The loops play only
// while they are near the screen.
import { bindSlides } from "./slides.js";

export function bindReveal(root) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sections = [...root.querySelectorAll(".reveal")];
  const timers = new Map();

  // Play a loop only while its block is on screen; cycle the slideshow the same way.
  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        const s = en.target,
          v = s.querySelector("video"),
          slides = [...s.querySelectorAll(".reveal-slide")];
        if (en.isIntersecting) {
          v?.play().catch(() => {});
          if (slides.length > 1 && !reduce && !timers.has(s)) {
            let k = 0;
            timers.set(
              s,
              setInterval(() => {
                slides[k].classList.remove("is-on");
                k = (k + 1) % slides.length;
                slides[k].classList.add("is-on");
              }, 1700),
            );
          }
        } else {
          v?.pause();
          clearInterval(timers.get(s));
          timers.delete(s);
        }
      }
    },
    { rootMargin: "20% 0px" },
  );
  sections.forEach((s) => io.observe(s));

  const slidesCleanup = bindSlides(root);
  return () => {
    slidesCleanup();
    io.disconnect();
    timers.forEach(clearInterval);
  };
}
