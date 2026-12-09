// Menu, after dizmar.xyz: the "Menu" label in the header (top right) drops a full-screen black
// curtain from the top and the big links rise one by one out of a mask; hovering a link ticks.
// Black and white only. Styles and timings: the "Menu" block in style.css.
import { play, preload } from "./sound.js";
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const menu = document.querySelector("#menu");
const toggle = document.querySelector(".menu-toggle");
const roll = toggle.querySelector(".menu-toggle-roll");
const nav = menu.querySelector(".menu-nav");
const pill = menu.querySelector(".menu-pill");
const links = [...menu.querySelectorAll(".menu-items a")];
let open = false;

export const isMenuOpen = () => open;
// js/app.js registers a function that swaps the page without reloading: it returns true when it
// handled the address.
let navigate = null;
export const setNavigator = (fn) => (navigate = fn);
export const navigateTo = (href) => (navigate?.(href) ? true : ((location.href = href), false));

// The page you're on is marked in the menu (Work covers the landing and every project).
function markCurrent() {
  const path = location.pathname.replace(/index\.html$/, "");
  const section = path === "/" || path.startsWith("/work/") ? "/" : path.startsWith("/archive/") ? "/archive/" : path;
  menu.querySelectorAll(".menu-items a").forEach((a) => {
    const here = a.protocol !== "mailto:" && a.pathname === section;
    if (here) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}

// The label rolls through Menu / Close a few times before it settles on the new word.
function rollLabel(opening) {
  const from = opening ? "Menu" : "Close",
    to = opening ? "Close" : "Menu";
  const words = reduce.matches ? [to] : [from, to, from, to];
  roll.replaceChildren(...words.map((w) => Object.assign(document.createElement("span"), { textContent: w })));
  if (reduce.matches) return;
  roll.style.transition = "none";
  roll.style.transform = "translateY(0)";
  roll.getBoundingClientRect();
  roll.style.transition = "";
  roll.style.transform = `translateY(${(-100 * (words.length - 1)) / words.length}%)`;
}

function setOpen(value, { focus = true } = {}) {
  if (open === value) return;
  open = value;
  if (open) {
    markCurrent();
    preload("select");
    import("./eye-dive.js").then((m) => m.warmEyeDive()).catch(() => {});
    preload("menu-hover"); // decoded now, from this click, so the first hover is instant and clean
  }
  nav.inert = !open;
  menu.dataset.open = String(open);
  document.documentElement.classList.toggle("menu-open", open);
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  rollLabel(open);
  if (!open) hidePill();
  if (focus && !open) toggle.focus({ preventScroll: true });
}
export const openMenu = () => setOpen(true);
export const closeMenu = (opts) => setOpen(false, opts);

// The yellow pill: it appears behind the hovered (or focused) link and slides to the next one.
let pillShown = false;
function showPill(a) {
  const x = a.offsetLeft, y = a.offsetTop; // relative to .menu-nav (position: relative)
  if (!pillShown) {
    // First link of this visit: put the pill there without sliding, then reveal it.
    pill.style.transition = "none";
    pill.style.transform = `translate(${x}px, ${y}px)`;
    pill.style.width = a.offsetWidth + "px";
    pill.style.height = a.offsetHeight + "px";
    pill.getBoundingClientRect();
    pill.style.transition = "";
    pillShown = true;
  } else {
    pill.style.transform = `translate(${x}px, ${y}px)`;
    pill.style.width = a.offsetWidth + "px";
    pill.style.height = a.offsetHeight + "px";
  }
  pill.classList.add("is-on");
  links.forEach((l) => l.classList.toggle("is-active", l === a));
}
function hidePill() {
  pill.classList.remove("is-on");
  links.forEach((l) => l.classList.remove("is-active"));
  pillShown = false;
}
links.forEach((a) => {
  a.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "touch") return;
    showPill(a);
    play("menu-hover", 0.4);
  });
  a.addEventListener("focus", () => a.matches(":focus-visible") && showPill(a));
});
// The Menu button itself ticks on hover too.
toggle.addEventListener("pointerenter", (e) => {
  if (e.pointerType === "touch") return;
  preload("menu-hover");
  play("menu-hover", 0.4);
});
nav.addEventListener("pointerleave", hidePill);
nav.addEventListener("focusout", (e) => !nav.contains(e.relatedTarget) && hidePill());

toggle.addEventListener("click", () => {
  play("select", 0.5);
  open ? closeMenu() : openMenu();
});

document.addEventListener(
  "keydown",
  (e) => {
    if (open && e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeMenu();
    }
  },
  true,
);
// A click anywhere outside the menu closes it.
document.addEventListener("pointerdown", (e) => open && !menu.contains(e.target) && !toggle.contains(e.target) && closeMenu({ focus: false }));

// Links to the page you're already on (Work on the landing page) just close the menu and
// scroll; e-mail links close it too. Every other link navigates as usual.
menu.addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (!a) return;
  play("select", 0.5);
  // Contact opens the contact window (js/contact.js) instead of the mail app.
  if (a.protocol === "mailto:") {
    e.preventDefault();
    closeMenu({ focus: false });
    import("./contact.js")
      .then((c) => setTimeout(c.openContact, reduce.matches ? 0 : 450))
      .catch(() => (location.href = a.href));
    return;
  }
  if (a.origin === location.origin && a.pathname !== location.pathname) {
    e.preventDefault();
    closeMenu({ focus: false });
    // Archive: back to the eye on the landing page first, then dive into it (js/eye-dive.js).
    if (a.pathname === "/archive/" && !reduce.matches) {
      // Only the eye: the name, the tagline and the header hide for the whole transition.
      const root = document.documentElement;
      root.classList.add("eye-diving");
      const plain = () => {
        navigate?.(a.href) || (location.href = a.href);
        setTimeout(() => root.classList.remove("eye-diving"), 500);
      };
      import("./eye-dive.js")
        .then(async (m) => {
          if (!m.canEyeDive()) return plain();
          await toTheEye();
          m.eyeDive(plain);
        })
        .catch(plain);
      return;
    }
    if (!navigate?.(a.href)) setTimeout(() => (location.href = a.href), reduce.matches ? 0 : 300);
    return;
  }
  if (a.origin === location.origin && a.pathname === location.pathname) {
    e.preventDefault();
    closeMenu({ focus: false });
    const target = a.hash && document.getElementById(a.hash.slice(1));
    window.scrollTo({ top: target ? target.offsetTop : 0, behavior: reduce.matches ? "auto" : "smooth" });
  }
});

// Coming back with "back" can restore the page with the menu open: close it at once.
addEventListener("pageshow", (e) => e.persisted && open && closeMenu({ focus: false }));

// Brings the visitor to the eye (the top of the landing page) and waits until it is showing.
async function toTheEye() {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  if (location.pathname !== "/") {
    if (!navigate?.("/")) return;
    scrollTo({ top: 0, behavior: "instant" });
  } else if (scrollY > 2) {
    scrollTo({ top: 0, behavior: "smooth" });
    for (let t = 0; t < 1400 && scrollY > 2; t += 50) await wait(50);
    scrollTo({ top: 0, behavior: "instant" });
  }
  const v = document.getElementById("entrance-video");
  for (let t = 0; t < 900 && v && v.readyState < 2; t += 50) await wait(50);
  await wait(450); // let the menu finish closing over the eye
}

// Letter roll (style.css, "Letter roll"): each menu link's text split into letters.
if (!reduce.matches)
  links.forEach((a) => {
    const host = a.querySelector("span");
    if (!host || host.children.length) return;
    const text = host.textContent;
    a.setAttribute("aria-label", text);
    const roll = document.createElement("span");
    roll.className = "roll";
    roll.setAttribute("aria-hidden", "true");
    [...text].forEach((l, i) => {
      const s = document.createElement("span");
      s.textContent = l;
      s.style.setProperty("--i", i);
      roll.append(s);
    });
    host.replaceChildren(roll);
  });
