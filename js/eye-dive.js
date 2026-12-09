// Menu → Archive: the anime eye opens (the name falls away letter by letter), then the camera
// rushes into the iris with a widening FOV and radial motion blur, flashes white and lands on the
// Archive. Drawn in WebGL over everything, from the landing loop (assets/anime-eye) or, until a
// video frame is ready, its poster. The lids use the same warp as the landing intro (js/intro.js).
// Skipped (plain navigation) with reduced motion or without WebGL.
import { hero, heroPoster } from "./data.js";
import { play, preload } from "./sound.js";

// Eye opening and lids in video pixels (1280×720), as in js/intro.js; FOCUS is the iris, where
// the camera dives.
const EYE = { x: 645, y: 388, rx: 290, ry: 142, tilt: -0.06 };
const LID = { above: 260, below: 110, meet: 0.74 };
const FOCUS = { x: 632, y: 385 };
// ms from the click.
const T = { lettersAt: 120, openFrom: 350, openTo: 1300, diveFrom: 1200, diveTo: 2250, flashFrom: 1980, go: 2250, out: 700 };
const ZOOM = 70; // how far the camera travels in (scale at the end of the dive)

const VERT = `attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision highp float;
varying vec2 uv;
uniform sampler2D tex;
uniform vec2 size, screen, focus;
uniform vec4 eye;
uniform vec3 lid;
uniform float tilt, open, zoom, blur, fov, flash;
vec3 lids(vec2 px){
  float u = (px.x - eye.x) / eye.z;
  float h = pow(max(0., 1. - u * u), .62);
  float cy = eye.y + tilt * (px.x - eye.x);
  float top = cy - eye.w * h, bot = cy + eye.w * h;
  float meet = mix(top, bot, lid.z);
  float upper = mix(meet, top, open), lower = mix(meet, bot, open);
  float a = top - lid.x * (.35 + .65 * h), b = bot + lid.y * (.35 + .65 * h);
  vec2 s = px;
  float shade = 0.;
  if (px.y > a && px.y < upper) {
    float k = (top - a) / (upper - a);
    s.y = a + (s.y - a) * k;
    shade = (1. - k) * smoothstep(a, upper, px.y);
  } else if (px.y >= lower && px.y < b) {
    float k = (b - bot) / (b - lower);
    s.y = b - (b - s.y) * k;
    shade = (1. - k) * .6 * smoothstep(b, lower, px.y);
  }
  vec3 c = texture2D(tex, clamp(s / size, 0., 1.)).rgb * (1. - .35 * shade);
  float edge = (1. - open) * smoothstep(0., .25, h), line = 3. + 9. * h;
  float d = upper - px.y;
  return c * (1. - .92 * edge * smoothstep(-1.5, 0., d) * (1. - smoothstep(line * .6, line + 1.5, d)));
}
void main(){
  // screen point, centred, with a barrel (wide-angle) bulge that grows with fov
  vec2 q = (vec2(uv.x, 1. - uv.y) - .5) * screen;
  float r2 = dot(q, q) / dot(screen * .5, screen * .5);
  q *= 1. + fov * r2;
  // cover-fit the video, then zoom toward the iris
  float cover = max(screen.x / size.x, screen.y / size.y);
  vec2 v = q / cover + size * .5;
  v = focus + (v - focus) / zoom;
  // radial motion blur toward the iris, plus a touch of chromatic fringing as it speeds up
  vec3 acc = vec3(0.);
  for (int i = 0; i < 14; i++) acc += lids(focus + (v - focus) * (1. - blur * float(i) / 13.));
  vec3 c = acc / 14.;
  float ca = .06 * blur;
  c.r = mix(c.r, lids(focus + (v - focus) * (1. + ca)).r, .5);
  c.b = mix(c.b, lids(focus + (v - focus) * (1. - ca)).b, .5);
  // the edges darken as the camera speeds up, then everything burns to white
  c *= 1. - .55 * blur * smoothstep(.2, 1.2, r2);
  gl_FragColor = vec4(mix(c, vec3(1.), flash), 1.);
}`;

const clamp = (x) => Math.min(1, Math.max(0, x));
const span = (t, a, b) => clamp((t - a) / (b - a));
const inOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const expoIn = (x) => (x <= 0 ? 0 : Math.pow(2, 10 * x - 10));

let poster;
// Start loading the poster ahead of the click (called when the menu opens).
export function warmEyeDive() {
  if (!poster) {
    poster = new Image();
    poster.src = heroPoster;
  }
  preload("eye-dive");
}

export function canEyeDive() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const c = document.createElement("canvas");
  return !!(c.getContext("webgl") || c.getContext("experimental-webgl"));
}

// Plays the dive and calls `go` (which shows the Archive) under the white flash.
export function eyeDive(go) {
  warmEyeDive();
  const wrap = document.createElement("div");
  wrap.className = "eye-dive";
  wrap.setAttribute("aria-hidden", "true");
  const canvas = document.createElement("canvas");
  const name = document.createElement("div");
  name.className = "eye-dive-name";
  name.innerHTML = [..."NICOLÓ LOMBARDI"]
    .map((l, i) => `<span style="--i:${i}"><span>${l === " " ? "&nbsp;" : l}</span></span>`)
    .join("");
  wrap.append(canvas, name);
  document.body.append(wrap);

  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, premultipliedAlpha: false });
  const prog = gl && program(gl);
  if (!prog) {
    wrap.remove();
    return go();
  }
  const u = (n) => gl.getUniformLocation(prog, n);
  const U = { size: u("size"), screen: u("screen"), open: u("open"), zoom: u("zoom"), blur: u("blur"), fov: u("fov"), flash: u("flash") };
  gl.uniform4f(u("eye"), EYE.x, EYE.y, EYE.rx, EYE.ry);
  gl.uniform3f(u("lid"), LID.above, LID.below, LID.meet);
  gl.uniform1f(u("tilt"), EYE.tilt);
  gl.uniform2f(u("focus"), FOCUS.x, FOCUS.y);
  gl.uniform2f(U.size, 1280, 720);

  // The landing loop if it is on the page, otherwise a fresh one.
  let video = document.getElementById("entrance-video"),
    own = false;
  if (!video) {
    own = true;
    video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.loop = true;
    video.preload = "auto";
    video.innerHTML = `<source src="${hero}" type="video/webm"><source src="${hero.replace(/\.webm$/, ".mp4")}" type="video/mp4">`;
  }
  video.play().catch(() => {});

  const resize = () => {
    const dpr = Math.min(1, devicePixelRatio || 1);
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.screen, innerWidth, innerHeight);
  };
  resize();
  addEventListener("resize", resize);

  let t0 = 0,
    went = false,
    raf = 0;
  const waited = performance.now();
  const source = () => (video.readyState >= 2 ? video : poster.complete && poster.naturalWidth ? poster : null);

  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const src = source();
    if (!src) {
      // Nothing to draw yet: don't keep the visitor waiting.
      if (now - waited > 500) finish(true);
      return;
    }
    if (!t0) {
      t0 = now;
      wrap.classList.add("is-on");
      play("eye-dive", 0.85); // assets/sounds/eye-dive.mp3: shimmer, whoosh, impact on the flash
      setTimeout(() => wrap.classList.add("is-dropping"), T.lettersAt);
    }
    const t = now - t0;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
    const open = inOut(span(t, T.openFrom, T.openTo));
    const d = span(t, T.diveFrom, T.diveTo);
    const k = expoIn(d);
    // a small breath back before the rush, then exponential travel inwards
    const zoom = Math.exp(Math.log(ZOOM) * k) * (1 - 0.04 * Math.sin(Math.PI * Math.min(1, d * 3.2)));
    gl.uniform1f(U.open, open);
    gl.uniform1f(U.zoom, zoom);
    gl.uniform1f(U.blur, Math.min(0.88, 1.7 * Math.pow(d, 1.6)));
    gl.uniform1f(U.fov, 1.6 * Math.pow(d, 1.3));
    gl.uniform1f(U.flash, Math.pow(span(t, T.flashFrom, T.go), 1.5));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (t >= T.go && !went) finish(false);
  };
  raf = requestAnimationFrame(frame);

  function finish(skipped) {
    if (went) return;
    went = true;
    go();
    cancelAnimationFrame(raf);
    removeEventListener("resize", resize);
    if (own) video.pause();
    if (skipped) return wrap.remove();
    // the Archive shows through as the white lifts
    wrap.classList.add("is-leaving");
    setTimeout(() => wrap.remove(), T.out + 50);
  }
}

function program(gl) {
  const shader = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return prog;
}
