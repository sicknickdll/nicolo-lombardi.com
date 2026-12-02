// /archive/music-corner/: MUSIC CORNER. The albums I play most on Spotify as CD jewel cases in
// three.js, over a liquid gradient in the cover's colours (js/listening/liquid.js). Four arrangements (Skewed, Wave, Shelf, Arc: the pill at the bottom, or keys 1–4);
// scroll, drag or the arrow keys move through them. Click a case and it comes forward alone, on
// the left, its song, artist and album set large on the right (portrait screens: above and below):
// drag to turn it, click it to open it (the disc turns, and the open case covers the text until it
// closes), Back or Escape puts it back.
// The albums: js/listening/albums.js (tools/spotify.mjs) and js/listening/picks.js (what is shown).
// /archive/music-corner/?pick opens a panel to choose and order them (see picks.js).
// A chosen case plays its album in Spotify's embedded player (js/listening/player.js); its disc
// turns slowly, faster while the music plays.
// The now-playing disc (js/listening/now.js): when NOW_PLAYING is set, one more case stands apart,
// top right, its disc turning while I listen, with what is playing or what I played last.
import {
  WebGLRenderer,
  Scene,
  PerspectiveCamera,
  PMREMGenerator,
  RoomEnvironment,
  Raycaster,
  Vector2,
  Vector3,
  Quaternion,
  Euler,
  DirectionalLight,
  ACESFilmicToneMapping,
  SRGBColorSpace,
} from "../vendor/three.js";
import { makeCase, blankCover, W, H, D } from "./case.js";
import { makeLiquid } from "./liquid.js";
import { paletteOf, splitTitle } from "./editorial.js";
import { ALBUMS } from "./albums.js";
import { LAYOUT } from "./picks.js";
import { showcase } from "./select.js";
import { nowSource, watchNowPlaying, asAlbum, ago } from "./now.js";
import { makePlayer, spotifyId } from "./player.js";
import { navigateTo } from "../menu.js";
import { esc } from "../views.js";

const LAYOUTS = ["skewed", "wave", "shelf", "arc"];
const PICK_KEY = "nl-rotation-picks";
const DEMO = ["Side A", "Side B", "Mix 01", "Mix 02", "Untitled", "Demo", "Bootleg", "Live", "Rough Cuts", "Tape 7"].map((title, i) => ({
  id: `demo-${i}`,
  title,
  artist: "Blank CD-R",
  year: "",
  color: "#8a8a92",
  cover: "",
  demo: true,
}));

// Where case i sits in each arrangement, u = its distance (in cases) from the one in focus.
// Returns position, rotation (Euler XYZ) and scale. The list loops, so every arrangement is full;
// VISIBLE is the stretch of u where cases are shown (they shrink away past it).
const VISIBLE = { skewed: [-2.2, 9], wave: [-5.5, 5.5], shelf: [-9, 9], arc: [-4.2, 4.2] };
const place = {
  // a diagonal stack, front lower-left to back upper-right, the spines toward you
  // (the ones already passed fly out toward you, bottom left)
  skewed: (u) => {
    const f = u < 0 ? u * 2.4 : u;
    return { p: [f * 0.34 - 0.25, f * 0.4 - 0.35, -f * 0.62], r: [-0.08, 0.5, 0.02], s: 1 };
  },
  // tilted back and laid down a diagonal like shingles, swaying
  wave: (u) => {
    const w = Math.sin(u * 0.62);
    return { p: [-0.35 + u * 0.24 + w * 0.38, -u * 0.5, -0.5 + Math.cos(u * 0.62) * 0.3], r: [-0.95, 0.28 * Math.sin(u * 0.62 + 1), 0.55 + 0.22 * w], s: 1 };
  },
  // standing on edge around you, spines out, like a shelf
  shelf: (u, aspect) => {
    const R = 4.2,
      a = u * (aspect < 1 ? 0.22 : 0.16);
    return { p: [Math.sin(a) * R, -0.1 - Math.abs(a) * 0.2, 3.5 - Math.cos(a) * R], r: [0, Math.PI / 2 - 0.32 - a * 0.55, 0], s: 1.15 };
  },
  // facing you on a big wheel
  arc: (u) => {
    const R = 4.4,
      a = u * 0.3;
    return { p: [Math.sin(a) * R, Math.cos(a) * R - R + 0.1, -Math.abs(a) * 0.9], r: [0.05, -a * 0.45, -a * 0.9], s: 0.95 };
  },
};
const damp = (k, dt) => 1 - Math.exp(-k * dt);

export function mountRotation(root) {
  const stage = root.querySelector(".cd-stage"),
    pills = root.querySelector(".cd-layouts"),
    back = root.querySelector(".cd-back"),
    caption = root.querySelector(".cd-caption"),
    info = root.querySelector(".cd-info-t"),
    playerHost = root.querySelector(".cd-player"),
    cover = root.querySelector(".cd-cover"),
    live = root.querySelector(".cd-live"),
    nowLabel = root.querySelector(".cd-now"),
    note = root.querySelector(".cd-note");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pickMode = new URLSearchParams(location.search).has("pick");
  const offs = [];
  const on = (el, type, fn, opt) => (el.addEventListener(type, fn, opt), offs.push(() => el.removeEventListener(type, fn, opt)));

  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch {
    root.classList.add("cd-failed");
    return () => {};
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = SRGBColorSpace;
  stage.appendChild(renderer.domElement);
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
  scene.environment = env;
  const sun = new DirectionalLight(0xffffff, 1.6);
  sun.position.set(2, 3, 4);
  scene.add(sun);
  const camera = new PerspectiveCamera(32, 1, 0.1, 60);
  camera.position.set(0, 0, 6.4);
  const liquid = makeLiquid(renderer, reduce);
  scene.add(liquid.mesh);
  function coverPalette(img) {
    const c = document.createElement("canvas");
    c.width = c.height = 48;
    const g = c.getContext("2d", { willReadFrequently: true });
    try {
      g.drawImage(img, 0, 0, 48, 48);
      return paletteOf(g.getImageData(0, 0, 48, 48).data);
    } catch {
      return paletteOf([]);
    }
  }

  // ── albums ──
  const readPicks = () => {
    try {
      return JSON.parse(localStorage.getItem(PICK_KEY)) || null;
    } catch {
      return null;
    }
  };
  const chosen = () => {
    const local = pickMode && readPicks();
    const list = local ? showcase(local) : showcase();
    return list.length ? list : ALBUMS.length ? ALBUMS.slice(0, 12) : DEMO;
  };
  let cases = [];
  const loadImage = (src, cors = false) =>
    new Promise((ok) => {
      if (!src) return ok(null);
      const img = new Image();
      if (cors) img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.onload = () => ok(img);
      img.onerror = () => ok(null);
      img.src = src;
    });
  let buildTicket = 0;
  async function build(list) {
    const mine = ++buildTicket;
    const imgs = await Promise.all(list.map((a) => loadImage(a.cover)));
    if (mine !== buildTicket || gone) return;
    for (const c of cases) (scene.remove(c.group), c.dispose());
    cases = list.map((album, i) => {
      const c = makeCase(album, imgs[i] || blankCover(album, i));
      c.album = album;
      c.colors = coverPalette(imgs[i] || blankCover(album, i));
      c.i = i;
      c.layout = layout;
      c.switchAt = 0;
      c.lift = 0;
      c.show = 0; // 0 → 1 as it comes in
      c.open = 0;
      c.spin = 0;
      const t = target(c);
      c.group.position.fromArray(t.p).add(new Vector3(0, -2.5, -3));
      c.group.quaternion.setFromEuler(new Euler(...t.r));
      c.group.scale.setScalar(0.001);
      c.bornAt = performance.now() + (reduce ? 0 : 80 + i * 55);
      scene.add(c.group);
      return c;
    });
    scroll = Math.min(scroll, list.length - 1);
    scrollTo = Math.min(scrollTo, list.length - 1);
    root.classList.add("cd-ready");
    root.classList.toggle("cd-demo", list[0]?.demo === true);
    note.hidden = !list[0]?.demo;
    setCaption();
  }

  // ── state ──
  let layout = LAYOUTS.includes(LAYOUT) ? LAYOUT : "skewed",
    scroll = 0,
    scrollTo = 0,
    lastWheel = 0,
    hovered = null,
    selected = null,
    gone = false,
    aspect = 1;
  // the selected case: turned by dragging, with a little inertia
  const turn = { yaw: -0.35, pitch: 0.12, vy: 0, vp: 0 };
  let player = null,
    musicPlaying = false;
  // where the chosen case sits, closed and open (set by resize), and the colours behind it
  let wide = true,
    shown = null;
  const selPose = { closed: [0, 0, 2.3], open: [0, 0, 1.8], s: 1 },
    openAt = new Vector3();
  const tmpQ = new Quaternion(),
    tmpE = new Euler(),
    tmpV = new Vector3();

  // u of case c: its distance from the focus, the short way round when the list loops
  const loops = () => cases.length >= 6;
  const uOf = (c) => {
    const n = cases.length,
      u = c.i - scroll;
    return loops() ? ((((u + n / 2) % n) + n) % n) - n / 2 : u;
  };
  const target = (c) => place[c.layout](uOf(c), aspect);
  const all = () => (nowCase ? [...cases, nowCase] : cases);
  const focusIndex = () => {
    const n = cases.length;
    return n ? ((Math.round(scroll) % n) + n) % n : 0;
  };

  // ── layout pills ──
  function setLayout(name, focus = false) {
    if (!LAYOUTS.includes(name)) return;
    layout = name;
    const now = performance.now();
    for (const c of cases) c.switchAt = now + (reduce ? 0 : Math.abs(c.i - scroll) * 45);
    pills.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.layout === name)));
    pills.style.setProperty("--at", LAYOUTS.indexOf(name));
    if (focus) pills.querySelector(`[data-layout="${name}"]`)?.focus();
    live.textContent = `${name[0].toUpperCase() + name.slice(1)} layout`;
  }
  pills.querySelectorAll("button").forEach((b) => on(b, "click", () => setLayout(b.dataset.layout)));
  setLayout(layout);

  // ── caption: the album in focus (or under the cursor) ──
  function setCaption() {
    const c = hovered || cases[focusIndex()];
    const a = c?.album;
    caption.innerHTML = a ? `${esc(a.artist)} <span class="cd-t">${esc(a.title)}</span>` : "";
  }

  // ── the chosen album's text: song, artist, album ──
  function describe(a) {
    const heard = a.now && nowData;
    const [song, version] = splitTitle(heard ? nowData.track : a.played?.[0] || a.title);
    const kicker = heard ? (nowData.playing ? "Playing now" : `Last played ${ago(nowData.at)}`) : a.played?.length ? "Most played song" : "";
    const kind = { single: "Single", compilation: "Compilation" }[a.type] || "Album";
    const facts = [
      [kind, a.title],
      ["Year", a.year],
      ["Also on repeat", heard ? "" : a.played?.slice(1).map((t) => splitTitle(t)[0]).join(", ")],
    ]
      .filter(([, v]) => v)
      .map(([k, v]) => `<div${k === "Also on repeat" ? ' class="cd-also"' : ""}><dt>${k}</dt><dd>${esc(v)}</dd></div>`)
      .join("");
    return `${kicker ? `<p class="cd-kicker">${esc(kicker)}</p>` : ""}<p class="cd-song">${esc(song)}</p>${version ? `<p class="cd-version">${esc(version)}</p>` : ""}<p class="cd-artist">${esc(a.artist)}</p><dl class="cd-facts">${facts}</dl>${a.url ? `<a class="cd-listen" href="${esc(a.url)}" target="_blank" rel="noopener noreferrer">Listen on Spotify</a>` : ""}`;
  }
  // the headline is as large as it can be without breaking a word or taking over the screen
  function fitSong() {
    const el = info.querySelector(".cd-song");
    if (!el) return;
    el.style.fontSize = "";
    let size = parseFloat(getComputedStyle(el).fontSize);
    const tall = stage.clientHeight * (wide ? 0.34 : 0.14);
    while (size > 22 && (el.scrollWidth > el.clientWidth + 1 || el.offsetHeight > tall)) el.style.fontSize = `${(size -= 2)}px`;
  }
  // The opening case covers the text: it is cut away up to the case's edge and fades out, and
  // comes back as the case closes.
  function uncover() {
    cover.style.clipPath = cover.style.opacity = cover.style.visibility = "";
    root.classList.remove("cd-opened");
  }
  function coverText() {
    const o = selected.open;
    if (o < 0.01) return void (cover.style.opacity && uncover());
    const s = stage.getBoundingClientRect(),
      box = cover.getBoundingClientRect();
    tmpV.set(wide ? W / 2 : 0, wide ? 0 : -H / 2, D / 2);
    selected.body.localToWorld(tmpV).project(camera);
    const cut = wide ? s.left + ((tmpV.x + 1) / 2) * s.width - box.left : s.top + ((1 - tmpV.y) / 2) * s.height - box.top;
    const px = Math.max(0, Math.round(cut));
    cover.style.clipPath = wide ? `inset(-40px -40px -40px ${px}px)` : `inset(${px}px -40px -40px -40px)`;
    const t = Math.min(1, Math.max(0, (o - 0.2) / 0.65));
    cover.style.opacity = String(1 - t * t * (3 - 2 * t));
    cover.style.visibility = o > 0.9 ? "hidden" : "";
    root.classList.toggle("cd-opened", o > 0.08);
  }

  // ── selecting ──
  function select(c) {
    if (!c || selected) return;
    selected = c;
    hovered = null;
    turn.yaw = -0.35;
    turn.pitch = 0.1;
    turn.vy = turn.vp = 0;
    const now = performance.now();
    for (const o of all()) o.leaveAt = now + (reduce ? 0 : Math.abs(o.i - c.i) * 28);
    const a = c.album;
    uncover();
    info.innerHTML = describe(a);
    root.classList.add("cd-selected");
    fitSong();
    stage.style.cursor = "";
    const id = spotifyId(a);
    if (id) (player ||= makePlayer(playerHost, (p) => (musicPlaying = p))).play(id);
    else player?.stop();
    live.textContent = `${a.artist}, ${a.title}. Drag to turn it, click to open it.`;
    stage.focus({ preventScroll: true });
  }
  function deselect() {
    if (!selected) return;
    const c = selected;
    c.openTo = 0;
    selected = null;
    root.classList.remove("cd-opened"); // covered text stays covered while it fades out
    player?.stop();
    const now = performance.now();
    for (const o of all()) o.backAt = o === c ? 0 : now + (reduce ? 0 : 120 + Math.abs(o.i - c.i) * 28);
    root.classList.remove("cd-selected");
    if (document.activeElement === back) stage.focus({ preventScroll: true }); // the keys keep working
    if (pendingNow) showNow(pendingNow);
    live.textContent = "Back to the albums";
    setCaption();
  }
  on(back, "click", deselect);

  // ── input ──
  const ray = new Raycaster(),
    ndc = new Vector2();
  const pick = (x, y) => {
    const r = stage.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    // an open case is also its lid, swung out to the side: a click there closes it
    if (selected?.open > 0.5 && ray.intersectObject(selected.hinge, true).length) return selected;
    const pool = selected ? [selected] : all().filter((c) => c.group.scale.x > 0.3);
    const hit = ray.intersectObjects(
      pool.map((c) => c.hit),
      false,
    )[0];
    return hit ? pool.find((c) => c.hit === hit.object) : null;
  };
  let down = null;
  on(stage, "pointerdown", (e) => {
    if (e.button !== 0) return;
    down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), moved: false, id: e.pointerId, s: scrollTo };
    stage.setPointerCapture(e.pointerId);
  });
  on(stage, "pointermove", (e) => {
    if (!down) {
      if (e.pointerType !== "mouse" || selected) {
        if (selected) stage.style.cursor = pick(e.clientX, e.clientY) === selected ? "pointer" : "grab";
        return;
      }
      const h = pick(e.clientX, e.clientY);
      if (h !== hovered) ((hovered = h), setCaption());
      stage.style.cursor = h ? "pointer" : "grab";
      return;
    }
    const dx = e.clientX - down.lx,
      dy = e.clientY - down.ly;
    down.lx = e.clientX;
    down.ly = e.clientY;
    if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) {
      down.moved = true;
      stage.style.cursor = "grabbing";
    }
    if (!down.moved) return;
    if (selected) {
      turn.vy = dx * 0.008;
      turn.vp = dy * 0.006;
      turn.yaw += turn.vy;
      turn.pitch = Math.max(-1.2, Math.min(1.2, turn.pitch + turn.vp));
    } else {
      // drag along the stack: up and right go forward, whichever way the layout runs
      const k = layout === "wave" ? -dy * 1 + dx * 0.3 : layout === "shelf" || layout === "arc" ? -dx : -dx - dy;
      scrollTo = clampScroll(scrollTo + k * 0.0075);
      lastWheel = performance.now();
    }
  });
  const up = (e) => {
    if (!down || e.pointerId !== down.id) return;
    const wasClick = !down.moved;
    down = null;
    stage.style.cursor = "";
    if (!wasClick) return;
    const c = pick(e.clientX, e.clientY);
    if (selected) {
      if (c === selected) {
        selected.openTo = selected.openTo ? 0 : 1;
        live.textContent = selected.openTo ? "Opened" : "Closed";
      } else deselect();
    } else if (c) {
      // a click on a case far from the focus brings it to the focus first
      select(c);
    }
  };
  on(stage, "pointerup", up);
  on(stage, "pointercancel", up);
  on(stage, "pointerleave", () => !down && hovered && ((hovered = null), setCaption()));
  // the cursor stirs the background wherever it is, over the text too
  const stir = (e) => {
    const r = stage.getBoundingClientRect();
    liquid.point((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
  };
  on(window, "pointerdown", (e) => (liquid.lift(), stir(e)));
  on(window, "pointermove", stir);
  on(document.documentElement, "pointerleave", () => liquid.lift());
  const clampScroll = (s) => (loops() ? s : Math.max(0, Math.min(cases.length - 1, s)));
  on(
    stage,
    "wheel",
    (e) => {
      e.preventDefault();
      const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      const px = e.deltaMode === 1 ? d * 16 : d;
      if (selected) {
        turn.vy = 0;
        turn.yaw += px * 0.004;
        return;
      }
      scrollTo = clampScroll(scrollTo + px * 0.0032);
      lastWheel = performance.now();
    },
    { passive: false },
  );
  on(window, "keydown", (e) => {
    if (e.target.closest?.("input, textarea, .cd-picker")) return;
    if (e.key === "Escape") {
      if (selected) deselect();
      else navigateTo("/archive/");
      return e.preventDefault();
    }
    if (selected) {
      if (e.key === "Enter" || e.key === " ") {
        if (e.target.closest?.("a, button")) return;
        selected.openTo = selected.openTo ? 0 : 1;
        e.preventDefault();
      } else if (e.key === "ArrowLeft") turn.yaw -= 0.3;
      else if (e.key === "ArrowRight") turn.yaw += 0.3;
      else if (e.key === "ArrowUp") turn.pitch = Math.max(-1.2, turn.pitch - 0.25);
      else if (e.key === "ArrowDown") turn.pitch = Math.min(1.2, turn.pitch + 0.25);
      return;
    }
    if (/^[1-4]$/.test(e.key)) return setLayout(LAYOUTS[e.key - 1]);
    if (e.key === "ArrowRight" || e.key === "ArrowDown") scrollTo = clampScroll(Math.round(scrollTo) + 1);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") scrollTo = clampScroll(Math.round(scrollTo) - 1);
    else if ((e.key === "Enter" || e.key === " ") && !e.target.closest?.("a, button")) select(cases[focusIndex()]);
    else return;
    e.preventDefault();
    hovered = null;
    lastWheel = 0;
  });

  // ── size ──
  function resize() {
    const w = stage.clientWidth || innerWidth,
      h = stage.clientHeight || innerHeight;
    aspect = w / h;
    renderer.setSize(w, h, false);
    camera.aspect = aspect;
    camera.position.z = aspect < 1 ? 6.4 / Math.max(aspect, 0.45) ** 0.85 : 6.4;
    camera.updateProjectionMatrix();
    liquid.resize(aspect);
    // the chosen case: on the left, beside its text; on portrait screens above it (as in style.css)
    wide = aspect > 1.05;
    const near = 2.3 - (wide ? 0 : 0.6),
      vh = Math.tan((camera.fov * Math.PI) / 360) * (camera.position.z - near),
      vw = vh * aspect;
    selPose.s = Math.min(1, (vw * (wide ? 0.4 : 0.8)) / (W / 2));
    selPose.closed = wide ? [-vw * 0.45, 0, near] : [0, vh * 0.42, near];
    selPose.open = wide ? [vw * 0.12, 0, near - 0.7] : [0, vh * 0.06, near - 1.4];
    fitSong();
    // the now-playing case: top right, in front of the stack
    const z = 2.4,
      hh = Math.tan((camera.fov * Math.PI) / 360) * (camera.position.z - z),
      hw = hh * aspect,
      sc = aspect < 1 ? 0.5 : Math.min(0.62, 0.42 + hw * 0.05);
    nowPose.s = sc;
    nowPose.p = [hw - (W / 2) * sc - Math.min(0.5, hw * 0.12), hh - 0.66 * sc - Math.min(0.42, hh * 0.2), z];
  }
  const nowPose = { p: [0, 0, 0], r: [0.12, -0.32, 0.03], s: 0.6 };
  const ro = new ResizeObserver(resize);
  ro.observe(stage);
  resize();

  // ── frame ──
  let last = performance.now(),
    raf = 0,
    lastCaption = -1;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // snap to the nearest case once the wheel or the drag rests
    if (!down && now - lastWheel > 180) scrollTo += (Math.round(scrollTo) - scrollTo) * damp(8, dt);
    scroll += (scrollTo - scroll) * (reduce ? 1 : damp(7, dt));
    const focus = focusIndex();
    if (focus !== lastCaption && !selected) ((lastCaption = focus), hovered || setCaption());
    if (selected && !down) {
      turn.yaw += turn.vy;
      turn.pitch = Math.max(-1.2, Math.min(1.2, turn.pitch + turn.vp));
      turn.vy *= Math.exp(-dt * 4);
      turn.vp *= Math.exp(-dt * 4);
    }
    // the background takes the colours of the album chosen, under the cursor, or in focus
    const lead = selected || hovered || cases[focus];
    if (lead && lead.colors !== shown) (liquid.setColors(lead.colors, !shown), (shown = lead.colors));
    for (const c of [...all(), ...retired]) {
      if (now < c.bornAt) continue;
      if (c.switchAt && now >= c.switchAt) ((c.layout = layout), (c.switchAt = 0));
      let p, q, s;
      if (c === selected) {
        // forward and alone; opening, it moves over its text (and backs off a little to fit)
        p = tmpV.fromArray(selPose.closed).lerp(openAt.fromArray(selPose.open), c.open);
        q = tmpQ.setFromEuler(tmpE.set(turn.pitch, turn.yaw, 0));
        s = selPose.s;
      } else if (c.isNow) {
        // apart from the stack, floating a little
        const bob = reduce ? 0 : Math.sin(now / 1400) * 0.025;
        p = tmpV.set(nowPose.p[0], nowPose.p[1] + bob + (c === hovered ? 0.05 : 0), nowPose.p[2]);
        q = tmpQ.setFromEuler(tmpE.set(nowPose.r[0], nowPose.r[1] + (c === hovered ? 0.15 : 0), nowPose.r[2]));
        s = c.leaving || (selected && now >= c.leaveAt) || (!selected && c.backAt && now < c.backAt) ? 0.0001 : nowPose.s;
      } else {
        const t = target(c);
        const away = selected && now >= c.leaveAt;
        const back = !selected && c.backAt && now < c.backAt;
        p = tmpV.fromArray(t.p);
        if (c === hovered) p.add(tmpV.clone().set(0, 0.12, 0.08).applyEuler(tmpE.set(...t.r)));
        q = tmpQ.setFromEuler(tmpE.set(...t.r));
        s = away || back ? 0.0001 : t.s;
        // past the visible stretch they shrink away (and wrap round unseen)
        const u = uOf(c),
          [lo, hi] = VISIBLE[c.layout],
          n = cases.length,
          edge = Math.min(u - lo, hi - u, loops() ? n / 2 - Math.abs(u) : 9);
        s *= Math.max(0.0001, Math.min(1, edge / 1.1));
        if (c.lastU !== undefined && Math.abs(u - c.lastU) > n / 2) {
          // wrapped round: jump straight to the far end instead of flying across
          c.group.position.copy(p);
          c.group.quaternion.copy(q);
          c.group.scale.setScalar(0.0001);
        }
        c.lastU = u;
      }
      const k = reduce ? 1 : damp(c === selected ? 6 : 5.5, dt);
      c.group.position.lerp(p, k);
      c.group.quaternion.slerp(q, k);
      const sc = c.group.scale.x + (s - c.group.scale.x) * (reduce ? 1 : damp(s < 0.01 ? 9 : 6, dt));
      c.group.scale.setScalar(Math.max(sc, 0.0001));
      c.group.visible = sc > 0.002;
      // the lid swings open; an open disc turns slowly
      c.open += ((c.openTo || 0) - c.open) * (reduce ? 1 : damp(4, dt));
      c.hinge.rotation.y = -c.open * Math.PI * 0.97;
      c.body.position.x = (W / 2) * c.open; // open, it turns around the middle of lid + tray
      // the disc turns: slowly once taken out, at playing speed while music plays, easing in and out
      const speed = reduce ? 0 : c === selected ? (musicPlaying ? 2.2 : 0.45) : c.isNow && c.playing ? 1.6 : 0;
      c.spinV = (c.spinV || 0) + (speed - (c.spinV || 0)) * damp(speed > (c.spinV || 0) ? 1.5 : 1, dt);
      c.spin -= c.spinV * dt;
      c.disc.rotation.z = c.spin;
    }
    // the label under the now-playing case
    if (nowCase && nowLabel) {
      const g = nowCase.group;
      tmpV.set(0, -0.66, 0).multiplyScalar(g.scale.x).add(g.position).project(camera);
      const r = stage.getBoundingClientRect();
      nowLabel.style.transform = `translate(${Math.round(((tmpV.x + 1) / 2) * r.width)}px, ${Math.round(((1 - tmpV.y) / 2) * r.height) + 10}px) translateX(-50%)`;
      nowLabel.classList.toggle("on", !selected && g.scale.x > 0.3 && !nowCase.leaving);
    }
    for (const c of retired) {
      if (c.group.scale.x < 0.002) (scene.remove(c.group), c.dispose(), retired.delete(c));
    }
    liquid.step(dt);
    renderer.render(scene, camera);
    if (selected) coverText();
  }
  raf = requestAnimationFrame(frame);
  on(document, "visibilitychange", () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) ((last = performance.now()), (raf = requestAnimationFrame(frame)));
  });

  build(chosen());

  // ── the now-playing disc ──
  let nowCase = null,
    nowData = null,
    pendingNow = null,
    nowTimer = 0;
  const retired = new Set();
  const nowBase = nowSource();
  function averageColor(img) {
    try {
      const c = document.createElement("canvas");
      c.width = c.height = 1;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0, 1, 1);
      const [r, gg, b] = g.getImageData(0, 0, 1, 1).data;
      return "#" + [r, gg, b].map((v) => v.toString(16).padStart(2, "0")).join("");
    } catch {
      return "#333333";
    }
  }
  function nowText() {
    if (!nowData) return;
    const d = nowData;
    nowLabel.innerHTML = `<span class="cd-now-k${d.playing ? " live" : ""}">${d.playing ? "Now playing" : `Last played · ${esc(ago(d.at))}`}</span><span class="cd-now-t">${esc(d.track)}</span><span class="cd-now-a">${esc(d.artist)}</span>`;
    nowLabel.setAttribute("aria-label", d.playing ? `Now playing: ${d.track} by ${d.artist}` : `Last played ${ago(d.at)}: ${d.track} by ${d.artist}`);
  }
  async function showNow(d) {
    if (!d?.album?.id) return;
    if (selected === nowCase && nowCase) return void (pendingNow = d); // not while it is being looked at
    pendingNow = null;
    nowData = d;
    nowText();
    if (nowCase && nowCase.album.id === `now-${d.album.id}`) return void (nowCase.playing = d.playing);
    const album = asAlbum(d, nowBase);
    const img = await loadImage(album.cover, true);
    if (gone || nowData !== d) return;
    album.color = img ? averageColor(img) : "#333333";
    const c = makeCase(album, img || blankCover(album, 3));
    Object.assign(c, { colors: coverPalette(img || blankCover(album, 3)), album, i: -1, isNow: true, playing: d.playing, lift: 0, open: 0, spin: 0, bornAt: performance.now() });
    c.group.position.set(nowPose.p[0] + 1.5, nowPose.p[1] + 0.6, nowPose.p[2] - 1);
    c.group.quaternion.setFromEuler(new Euler(...nowPose.r));
    c.group.scale.setScalar(0.0001);
    scene.add(c.group);
    if (nowCase) ((nowCase.leaving = true), retired.add(nowCase));
    nowCase = c;
    root.classList.add("cd-has-now");
  }
  let stopNow = () => {};
  if (nowBase) {
    stopNow = watchNowPlaying(nowBase, showNow);
    nowTimer = setInterval(nowText, 30000); // "5 minutes ago" keeps up
    on(nowLabel, "click", () => nowCase && select(nowCase));
  }

  // ── ?pick: choose and order the albums, then copy the line for js/listening/picks.js ──
  let closePicker = () => {};
  if (pickMode)
    closePicker = mountPicker(root, (ids) => {
      const list = ids && showcase(ids);
      build(list?.length ? list : chosen());
    });

  return () => {
    gone = true;
    cancelAnimationFrame(raf);
    ro.disconnect();
    offs.forEach((off) => off());
    closePicker();
    stopNow();
    clearInterval(nowTimer);
    player?.destroy();
    for (const c of [...all(), ...retired]) c.dispose();
    liquid.dispose();
    env.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}

function mountPicker(root, rebuild) {
  const panel = document.createElement("aside");
  panel.className = "cd-picker";
  panel.setAttribute("aria-label", "Choose the albums");
  let picks;
  try {
    picks = JSON.parse(localStorage.getItem(PICK_KEY)) || [];
  } catch {
    picks = [];
  }
  const save = () => {
    try {
      if (picks.length) localStorage.setItem(PICK_KEY, JSON.stringify(picks));
      else localStorage.removeItem(PICK_KEY);
    } catch {}
  };
  function draw() {
    panel.innerHTML = `<header><p class="cd-pk-h">Choose the albums</p><p class="cd-pk-sub">${ALBUMS.length ? `Click them in the order you want. ${picks.length ? `${picks.length} chosen.` : "None chosen: your top ones are shown."}` : "No albums yet: connect Spotify first (README, “Music Corner”)."}</p></header><ol>${ALBUMS.map((a) => {
      const n = picks.indexOf(a.id);
      return `<li><button type="button" data-id="${esc(a.id)}" aria-pressed="${n >= 0}"><span class="cd-pk-n">${n >= 0 ? n + 1 : ""}</span>${a.thumb ? `<img src="${esc(a.thumb)}" alt="" loading="lazy">` : "<i></i>"}<span class="cd-pk-a"><b>${esc(a.title)}</b>${esc(a.artist)}</span></button></li>`;
    }).join("")}</ol><footer><button type="button" data-act="clear">Clear</button><button type="button" data-act="copy" class="cd-pk-go">Copy for picks.js</button></footer>`;
  }
  panel.addEventListener("click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.id) {
      const n = picks.indexOf(b.dataset.id);
      n >= 0 ? picks.splice(n, 1) : picks.push(b.dataset.id);
    } else if (b.dataset.act === "clear") picks = [];
    else if (b.dataset.act === "copy") {
      const line = `export const PICKS = ${JSON.stringify(picks)};`;
      try {
        await navigator.clipboard.writeText(line);
        b.textContent = "Copied";
      } catch {
        prompt("Copy this line into js/listening/picks.js:", line);
      }
      setTimeout(() => (b.textContent = "Copy for picks.js"), 1600);
      return;
    }
    save();
    draw();
    rebuild(picks.length ? picks : null);
  });
  draw();
  root.appendChild(panel);
  root.classList.add("cd-picking");
  return () => panel.remove();
}
