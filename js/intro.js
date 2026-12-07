// Landing intro: the eye wakes up, drawn in code over the landing video (assets/anime-eye, the
// open eye). Each video frame goes through a WebGL pass that closes the eye: the skin and lashes
// above the eye are stretched down and the lower lid comes up a little, so the lids meet; the
// hair around the eye sways in a soft wind. The page starts black under a heavy vignette, the
// shut eye fades in while the hair moves, then the lids part (a first flutter, then slowly all
// the way) as the vignette lets go. Once the eye is open the wind settles, the name, the line
// under it, the arrow and the header appear (their entrance animations in style.css wait for
// `html.intro` to go), and the plain video carries on underneath.
// It only runs when the inline script in template.html added `html.intro` (entering the site
// or reloading the landing page, not coming back to it from another page, and never with
// reduced motion). Any click, tap or key opens the eye at once.

// The eye opening in video pixels (1280×720), as an ellipse a little larger than the lash lines,
// and its tilt (the right corner sits higher than the left).
const EYE = { x: 645, y: 388, rx: 290, ry: 142, tilt: -0.06 };
// How far above / below the eye the skin is stretched when the lids close, in video pixels, and
// where the lids meet (0 = the upper lash line, 1 = the lower one).
const LID = { above: 260, below: 110, meet: 0.74 };
// ms from the start: the shut eye fades in, stays shut, flutters, opens, the wind settles.
const T = { fadeIn: 1400, flutter: 3600, open: 4700, opened: 7200, settle: 1600 };
// How far the lids part in the first flutter (0 shut … 1 open).
const FLUTTER = 0.16;
// ms to wait for the video before showing the page anyway (no autoplay, a very slow connection)
const WAIT = 4000;

const VERT = `attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const FRAG = `precision highp float;
varying vec2 uv;
uniform sampler2D tex;
uniform vec2 size;
uniform vec4 eye;
uniform vec3 lid;
uniform float tilt;
uniform float open, time, wind;
void main(){
  vec2 px = vec2(uv.x, 1. - uv.y) * size;
  // wind: strands sway sideways, more the further from the eye
  float far = smoothstep(.9, 1.9, length((px - eye.xy) / eye.zw));
  float sway = 9. * sin(px.y * .011 + time * 1.15 + 1.6 * sin(px.x * .0045 + time * .45))
             + 4. * sin(px.y * .029 - time * 1.9 + px.x * .006);
  vec2 s = px + wind * far * vec2(sway, 2.5 * sin(px.x * .009 + time * 1.3));
  // lids: the eye opening at this x (h = 0 at the corners, so nothing moves there)
  float u = (px.x - eye.x) / eye.z;
  float h = pow(max(0., 1. - u * u), .62);
  float cy = eye.y + tilt * (px.x - eye.x);
  float top = cy - eye.w * h, bot = cy + eye.w * h;
  float meet = mix(top, bot, lid.z);
  float upper = mix(meet, top, open), lower = mix(meet, bot, open);
  float a = top - lid.x * (.35 + .65 * h), b = bot + lid.y * (.35 + .65 * h);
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
  vec3 c = texture2D(tex, s / size).rgb * (1. - .35 * shade);
  // the lash line along the edge of the closing lid, thickest in the middle
  float edge = (1. - open) * smoothstep(0., .25, h), line = 3. + 9. * h;
  float d = upper - px.y;
  c *= 1. - .92 * edge * smoothstep(-1.5, 0., d) * (1. - smoothstep(line * .6, line + 1.5, d));
  gl_FragColor = vec4(c, 1.);
}`;

const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const clamp = (x) => Math.min(1, Math.max(0, x));

// How open the eye is at t ms: shut, a short flutter, shut again for a beat, then slowly open.
const openness = (t) => {
  if (t < T.flutter) return 0;
  if (t < T.open) {
    const f = (t - T.flutter) / (T.open - T.flutter);
    return FLUTTER * Math.sin(Math.PI * Math.min(1, f * 1.25)) ** 2;
  }
  return ease(clamp((t - T.open) / (T.opened - T.open)));
};

export function playIntro(video) {
  const root = document.documentElement;
  const home = document.querySelector(".home");
  if (!video || !home) return done();
  root.classList.add("intro-playing");

  const canvas = document.createElement("canvas");
  canvas.className = "intro-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
  const prog = gl && program(gl);
  // Without WebGL the eye simply fades in, open, and the text follows.
  if (!prog) return fallback();

  const u = (n) => gl.getUniformLocation(prog, n);
  const uSize = u("size"),
    uOpen = u("open"),
    uTime = u("time"),
    uWind = u("wind");
  gl.uniform4f(u("eye"), EYE.x, EYE.y, EYE.rx, EYE.ry);
  gl.uniform3f(u("lid"), LID.above, LID.below, LID.meet);
  gl.uniform1f(u("tilt"), EYE.tilt);

  const vignette = document.createElement("div");
  vignette.className = "intro-vignette";
  vignette.setAttribute("aria-hidden", "true");
  home.querySelector(".home-entry").before(canvas, vignette);

  let raf = 0,
    t0 = 0,
    shift = 0,
    opened = 0,
    ended = false,
    resolve;
  const finished = new Promise((r) => (resolve = r));
  const waited = setTimeout(() => end(), WAIT);

  video.play().catch(() => {});
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    if (video.readyState < 2) return;
    if (!t0) {
      // first frame of the shut eye: show it
      t0 = now;
      clearTimeout(waited);
      home.classList.add("is-awake");
    }
    const t = now - t0 + shift,
      w = video.videoWidth,
      h = video.videoHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(uSize, w, h);
    }
    const open = openness(t);
    if (t >= T.open) vignette.classList.add("is-open");
    if (t >= T.opened && !opened) opened = now;
    // after the eye is open the wind dies down, then the plain video takes over
    const wind = opened ? 1 - ease(clamp((now - opened) / T.settle)) : 1;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
    gl.uniform1f(uOpen, open);
    gl.uniform1f(uTime, t / 1000);
    gl.uniform1f(uWind, wind);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (opened && !ended) end();
    if (opened && now - opened > T.settle) finish();
  };
  raf = requestAnimationFrame(frame);

  // The eye is open: the text and the header come in.
  function end() {
    if (ended) return;
    ended = true;
    clearTimeout(waited);
    removeEventListener("pointerdown", skip);
    removeEventListener("keydown", skipKey);
    root.classList.remove("intro", "intro-playing");
    home.classList.add("is-awake");
    vignette.classList.add("is-open");
    if (!t0) finish(); // the video never came: nothing to hand over
  }
  // The wind has settled: drop the canvas, the video underneath is the same picture.
  function finish() {
    cancelAnimationFrame(raf);
    canvas.classList.add("is-gone");
    setTimeout(() => {
      canvas.remove();
      vignette.remove();
      home.classList.remove("is-awake");
      resolve();
    }, 700);
  }
  // Skipping: jump to the slow opening, nearly done.
  function skip() {
    if (!t0 || ended) return end();
    const t = performance.now() - t0 + shift;
    if (t < T.opened - 600) shift += T.opened - 600 - t;
  }
  const skipKey = (e) => !e.metaKey && !e.ctrlKey && !e.altKey && skip();
  addEventListener("pointerdown", skip);
  addEventListener("keydown", skipKey);
  return finished;

  function fallback() {
    video.play().catch(() => {});
    home.classList.add("is-awake");
    root.classList.remove("intro", "intro-playing");
    return done();
  }
  function done() {
    root.classList.remove("intro", "intro-playing");
    return Promise.resolve();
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
