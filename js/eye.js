// The hero eye. The eye is a looping video (open eye, hair moving), redrawn each frame through a
// WebGL warp that does two things:
//  · eyelids: `open` (0 → 1) pulls the upper lid down over the eye, onto the lower lashes, so at
//    0 the eye is shut while the hair around it keeps moving. The landing intro (js/intro.js)
//    opens it.
//  · gaze (desktop only, needs a hovering pointer): pixels inside the eye opening shift towards
//    the cursor (the iris moves rigidly, the white of the eye stretches around it).
// Skipped for reduced motion or without WebGL (the plain video shows instead).

// Eye geometry in video pixels (the video is 1280×720): the eye opening as an
// ellipse, and the band (distance from the iris centre) where the white stretches.
const EYE = { x: 640, y: 385, rx: 255, ry: 130 };
const IRIS = { x: 632, inner: 140, outer: 235 };
// Eyelid, measured on the video, as heights at the middle of the eye (they taper to 0 at the
// corners): top of the upper lashes above the centre, thickness of the lash line, and the bottom
// of the white of the eye below the centre (the lid closes onto it, on the lower lashes).
const LID = { top: 145, lashes: 45, bottom: 150 };
// Furthest the iris travels, in video pixels.
const MAX = { x: 50, y: 10 };

const VERT = `attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
// The lid: the real lash line slides down to the moving edge; above it, from where the lashes
// were, the lid itself is drawn in the halftone of the drawing (dots on dark), lighter where it
// bulges and darker into the lashes. Under the edge, the eye is squeezed into what is still open.
const FRAG = `precision mediump float;
varying vec2 uv;
uniform sampler2D tex;
uniform vec2 size, center, radius, offset;
uniform vec3 iris, lid;
uniform float open;
void main(){
  vec2 px = vec2(uv.x, 1. - uv.y) * size;
  vec4 orig = texture2D(tex, px / size);
  float u = (px.x - center.x) / radius.x;
  float s = sqrt(max(0., 1. - u * u));
  float top = center.y - lid.x * s;
  float inner = top + lid.y * s;
  float bottom = center.y + lid.z * s;
  float edge = mix(bottom, inner, open);
  float lash = edge - lid.y * s;
  vec4 col = orig;
  if (px.y > top && px.y < lash) {
    float t = (px.y - top) / max(lash - top, .001);
    // rounded: light across the middle of the lid, dark into the crease and into the lashes
    float tone = pow(sin(t * 3.1416), .6) * (1. - .35 * t) * (.45 + .55 * s);
    vec2 g = mat2(.7071, -.7071, .7071, .7071) * px / 5.;
    float d = length(fract(g) - .5) * 5.;
    float r = .4 + 1.9 * tone;
    float dot = 1. - smoothstep(r - .6, r + .6, d);
    col = vec4(vec3(mix(.05, .46, dot)), 1.);
    col = mix(orig, col, smoothstep(top, top + 14. * s, px.y));
  } else if (px.y >= lash && px.y < edge) {
    col = texture2D(tex, vec2(px.x, px.y - (edge - inner)) / size);
  } else if (px.y >= edge && px.y < bottom) {
    float from = mix(bottom + 4., inner, smoothstep(0., .3, open));
    vec2 src = vec2(px.x, bottom - (bottom - px.y) * (bottom - from) / max(bottom - edge, .001));
    float lids = 1. - smoothstep(.8, 1., length((px - center) / radius));
    float w = lids * (1. - smoothstep(iris.y, iris.z, abs(px.x - iris.x)));
    col = texture2D(tex, (src - offset * w * open) / size);
  }
  // fade the lid out towards the corners of the eye
  gl_FragColor = mix(orig, col, 1. - smoothstep(.86, 1., abs(u)));
}`;

// Returns null when there is nothing to draw (no WebGL, reduced motion, or a touch screen with
// no intro to play); otherwise { setOpen(v), ready (a promise: first frame drawn), release(),
// cleanup() }. release() drops the canvas once it is no longer needed (touch screens after the
// intro: the open eye with no gaze is the video itself).
export function eyeView(video, { intro = false } = {}) {
  const track = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  if (!track && !intro) return null;
  const canvas = document.createElement("canvas");
  canvas.className = "eye-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
  if (!gl) return null;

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
  const u = (n) => gl.getUniformLocation(prog, n);
  const uSize = u("size"),
    uOffset = u("offset"),
    uOpen = u("open");
  gl.uniform2f(u("center"), EYE.x, EYE.y);
  gl.uniform2f(u("radius"), EYE.rx, EYE.ry);
  gl.uniform3f(u("iris"), IRIS.x, IRIS.inner, IRIS.outer);
  gl.uniform3f(u("lid"), LID.top, LID.lashes, LID.bottom);

  video.after(canvas);
  const target = { x: 0, y: 0 },
    look = { x: 0, y: 0 };
  let raf = 0,
    visible = true,
    ready = false,
    open = intro ? 0 : 1,
    gone = false,
    onReady;
  const readyPromise = new Promise((r) => (onReady = r));

  // Where the eye centre sits on screen, given the video is drawn with object-fit: cover.
  const eyeOnScreen = () => {
    const r = canvas.getBoundingClientRect(),
      vw = video.videoWidth || 1280,
      vh = video.videoHeight || 720,
      s = Math.max(r.width / vw, r.height / vh);
    return {
      x: r.left + r.width / 2 + (EYE.x - vw / 2) * s,
      y: r.top + r.height / 2 + (EYE.y - vh / 2) * s,
    };
  };
  const onMove = (e) => {
    const eye = eyeOnScreen(),
      dx = e.clientX - eye.x,
      dy = e.clientY - eye.y,
      reach = Math.min(innerWidth, innerHeight) * 0.45,
      dist = Math.hypot(dx, dy) || 1,
      k = Math.min(1, dist / reach) / dist;
    target.x = dx * k;
    target.y = dy * k;
  };
  const onLeave = () => {
    target.x = target.y = 0;
  };

  const frame = () => {
    raf = 0;
    if (!visible || gone) return;
    look.x += (target.x - look.x) * 0.12;
    look.y += (target.y - look.y) * 0.12;
    if (video.readyState >= 2) {
      const w = video.videoWidth,
        h = video.videoHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
        gl.uniform2f(uSize, w, h);
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
      gl.uniform2f(uOffset, look.x * MAX.x, look.y * MAX.y);
      gl.uniform1f(uOpen, open);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!ready) canvas.classList.add("ready"), (ready = true), onReady();
    }
    raf = requestAnimationFrame(frame);
  };
  const start = () => raf || gone || (raf = requestAnimationFrame(frame));

  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) start();
  });
  io.observe(canvas);
  if (track) {
    addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
  }
  start();

  const cleanup = () => {
    gone = true;
    cancelAnimationFrame(raf);
    io.disconnect();
    removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    canvas.remove();
  };
  return {
    ready: readyPromise,
    setOpen: (v) => (open = Math.min(1, Math.max(0, v))),
    release: () => track || cleanup(),
    cleanup,
  };
}
