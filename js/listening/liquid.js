// The background of Music Corner: a slow gradient in the colours of the album in focus, full
// screen behind the cases, at 40 % over black. The cursor stirs it like a liquid: a small fluid
// simulation (velocity, kept free of divergence so it curls) drags the colours along; they
// settle back when the cursor rests. While the album plays, the liquid moves to a beat: swirls
// burst in on every beat (stronger on the first of each bar) and the colours glow and quicken.
// Spotify's player doesn't let a page hear its sound, so the beat is a steady pulse that starts
// and stops with the music, not one taken from the song itself.
import { Scene, OrthographicCamera, Mesh, PlaneGeometry, ShaderMaterial, WebGLRenderTarget, HalfFloatType, Vector2, Vector3 } from "../vendor/three.js";

const OPACITY = 0.4;
const CELLS = 128; // simulation cells along the longer side
const PRESSURE = 16; // solver passes per frame
const BPM = 112;

const vertex = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// The flow texture: xy = velocity, zw = how far the colours have been dragged (both in cells).
const advectFS = `
uniform sampler2D uFlow; uniform vec2 uTexel, uFrom, uTo, uForce, uBeatAt; uniform float uDt, uKeep, uHold, uBeat;
varying vec2 vUv;
void main() {
  vec2 back = vUv - uDt * texture2D(uFlow, vUv).xy * uTexel;
  vec4 f = texture2D(uFlow, back);
  // the push of the cursor, along the stroke it made since the last frame
  vec2 p = (vUv - uFrom) / uTexel, s = (uTo - uFrom) / uTexel;
  float d = length(p - s * clamp(dot(p, s) / max(dot(s, s), 1e-4), 0.0, 1.0));
  vec2 v = f.xy * uKeep + uForce * exp(-d * d / 42.0);
  // a beat: a swirl around uBeatAt (turning, so the liquid keeps it instead of squeezing it out)
  vec2 o = (vUv - uBeatAt) / uTexel;
  v += uBeat * vec2(-o.y, o.x) * exp(-dot(o, o) / 180.0) / 7.0;
  vec2 drag = (f.zw + v * uDt) * uHold;
  drag *= min(1.0, 34.0 / max(length(drag), 1e-4));
  gl_FragColor = vec4(v, drag);
}`;
const neighbours = (name) => `
  vec4 L = texture2D(${name}, vUv - vec2(uTexel.x, 0.0)), R = texture2D(${name}, vUv + vec2(uTexel.x, 0.0));
  vec4 B = texture2D(${name}, vUv - vec2(0.0, uTexel.y)), T = texture2D(${name}, vUv + vec2(0.0, uTexel.y));`;
const divergenceFS = `
uniform sampler2D uFlow; uniform vec2 uTexel; varying vec2 vUv;
void main() {${neighbours("uFlow")}
  gl_FragColor = vec4(0.5 * (R.x - L.x + T.y - B.y), 0.0, 0.0, 1.0);
}`;
const pressureFS = `
uniform sampler2D uPressure, uDivergence; uniform vec2 uTexel; varying vec2 vUv;
void main() {${neighbours("uPressure")}
  gl_FragColor = vec4((L.x + R.x + B.x + T.x - texture2D(uDivergence, vUv).x) * 0.25, 0.0, 0.0, 1.0);
}`;
const projectFS = `
uniform sampler2D uFlow, uPressure; uniform vec2 uTexel; varying vec2 vUv;
void main() {${neighbours("uPressure")}
  vec4 f = texture2D(uFlow, vUv);
  gl_FragColor = vec4(f.xy - 0.5 * vec2(R.x - L.x, T.x - B.x), f.zw);
}`;

const paintFS = `
uniform sampler2D uFlow; uniform vec2 uTexel; uniform vec3 uColor[4]; uniform float uTime, uAspect, uEnergy;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y);
}
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
void main() {
  vec4 f = texture2D(uFlow, vUv);
  vec2 p = (vUv - f.zw * uTexel - 0.5) * vec2(uAspect, 1.0);
  float t = uTime * 0.09;
  // noise warped by noise: the colours fold into one another and keep moving
  vec2 q = vec2(noise(p * 1.4 + t), noise(p * 1.4 + vec2(5.2, 1.3) - t * 0.8));
  vec2 r = vec2(noise(p * 1.7 + q * 2.4 + vec2(1.7, 9.2) + t * 1.2), noise(p * 1.7 + q * 2.4 + vec2(8.3, 2.8) - t));
  vec3 col = uColor[0];
  col = mix(col, uColor[1], smoothstep(0.28, 0.72, noise(p * 1.2 + r * 2.0 + t * 0.5)));
  col = mix(col, uColor[2], smoothstep(0.4, 0.78, noise(p * 1.5 - r * 1.8 + 3.1 + t * 0.7)));
  col = mix(col, uColor[3], smoothstep(0.5, 0.82, noise(p * 2.0 + r.yx * 2.2 + 7.7 - t * 0.6)));
  col += smoothstep(4.0, 90.0, length(f.xy)) * 0.2 * (col + 0.15); // light catches the moving liquid
  col *= 1.0 + 0.55 * uEnergy; // the beat lights the liquid up
  col = clamp(col, 0.0, 1.0) * ${OPACITY.toFixed(2)};
  col += (hash(gl_FragCoord.xy) - 0.5) / 255.0; // no banding in the dark
  gl_FragColor = vec4(toLinear(max(col, 0.0)), 1.0);
  #include <colorspace_fragment>
}`;

export function makeLiquid(renderer, still = false) {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const plane = new PlaneGeometry(2, 2);
  const texel = new Vector2(1 / CELLS, 1 / CELLS);
  const make = (fragmentShader, uniforms) => new ShaderMaterial({ vertexShader: vertex, fragmentShader, uniforms: { uTexel: { value: texel }, ...uniforms }, depthTest: false, depthWrite: false });
  const advect = make(advectFS, { uFlow: { value: null }, uFrom: { value: new Vector2() }, uTo: { value: new Vector2() }, uForce: { value: new Vector2() }, uBeatAt: { value: new Vector2() }, uBeat: { value: 0 }, uDt: { value: 0 }, uKeep: { value: 1 }, uHold: { value: 1 } });
  const divergence = make(divergenceFS, { uFlow: { value: null } });
  const pressure = make(pressureFS, { uPressure: { value: null }, uDivergence: { value: null } });
  const project = make(projectFS, { uFlow: { value: null }, uPressure: { value: null } });
  const colors = [0, 1, 2, 3].map(() => new Vector3(0.1, 0.1, 0.12));
  const goal = colors.map((c) => c.clone());
  const paint = make(paintFS, { uFlow: { value: null }, uColor: { value: colors }, uTime: { value: 7 }, uAspect: { value: 1 }, uEnergy: { value: 0 } });

  const target = () => new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false });
  let flow = [target(), target()],
    press = [target(), target()];
  const div = target();

  const sim = new Scene(),
    quad = new Mesh(plane, advect);
  sim.add(quad);
  function pass(material, into) {
    quad.material = material;
    renderer.setRenderTarget(into);
    renderer.render(sim, camera);
  }

  // the gradient itself: a full-screen mesh in the cases' scene, so their plastic refracts it
  const mesh = new Mesh(plane, paint);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  paint.uniforms.uFlow.value = flow[0].texture;

  const at = new Vector2(),
    from = new Vector2();
  let seen = false,
    moved = false;
  // the music: level eases in and out with playback; clock counts beats; energy flashes on each
  let playing = false,
    level = 0,
    clock = 0,
    beats = 0,
    energy = 0;

  return {
    mesh,
    // the cursor, in screen fractions from the bottom left
    point(x, y) {
      at.set(x, y);
      if (!seen) (from.copy(at), (seen = true));
      moved = true;
    },
    music(on) {
      playing = !!on;
    },
    lift() {
      seen = false;
    },
    setColors(list, now = false) {
      goal.forEach((g, i) => g.fromArray(list[i]));
      if (now || still) colors.forEach((c, i) => c.copy(goal[i]));
    },
    resize(aspect) {
      const w = Math.round(aspect >= 1 ? CELLS : CELLS * aspect),
        h = Math.round(aspect >= 1 ? CELLS / aspect : CELLS);
      texel.set(1 / w, 1 / h);
      for (const t of [...flow, ...press, div]) t.setSize(w, h);
      paint.uniforms.uAspect.value = aspect;
    },
    step(dt) {
      if (still || dt <= 0) return;
      level += ((playing ? 1 : 0) - level) * (1 - Math.exp(-(playing ? 1.5 : 0.8) * dt));
      paint.uniforms.uTime.value += dt * (1 + 1.6 * level);
      let hit = 0;
      if (level > 0.05) {
        clock += (dt * BPM) / 60;
        if (clock >= 1) {
          clock %= 1;
          const bar = beats++ % 4;
          hit = (bar === 0 ? 1 : bar === 2 ? 0.75 : 0.5) * level;
          const a = Math.random() * Math.PI * 2,
            r = 0.12 + Math.random() * 0.26;
          advect.uniforms.uBeatAt.value.set(0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r);
          advect.uniforms.uBeat.value = (beats % 2 ? 1 : -1) * 95 * hit;
        }
      } else (clock = 0.9), (beats = 0);
      if (!hit) advect.uniforms.uBeat.value = 0;
      energy = Math.max(energy * Math.exp(-5 * dt), hit);
      paint.uniforms.uEnergy.value = energy + 0.15 * level;
      colors.forEach((c, i) => c.lerp(goal[i], 1 - Math.exp(-2.4 * dt)));
      const u = advect.uniforms;
      u.uFlow.value = flow[0].texture;
      u.uDt.value = dt;
      u.uKeep.value = Math.exp(-1.1 * dt);
      u.uHold.value = Math.exp(-0.9 * dt);
      u.uFrom.value.copy(moved ? from : at);
      u.uTo.value.copy(at);
      u.uForce.value.set(0, 0);
      if (moved) u.uForce.value.subVectors(at, from).divide(texel).multiplyScalar(14).clampLength(0, 90);
      from.copy(at);
      moved = false;
      pass(advect, flow[1]);
      divergence.uniforms.uFlow.value = flow[1].texture;
      pass(divergence, div);
      pressure.uniforms.uDivergence.value = div.texture;
      for (let i = 0; i < PRESSURE; i++) {
        pressure.uniforms.uPressure.value = press[0].texture;
        pass(pressure, press[1]);
        press.reverse();
      }
      project.uniforms.uFlow.value = flow[1].texture;
      project.uniforms.uPressure.value = press[0].texture;
      pass(project, flow[0]);
      renderer.setRenderTarget(null);
      paint.uniforms.uFlow.value = flow[0].texture;
    },
    dispose() {
      for (const t of [...flow, ...press, div]) t.dispose();
      for (const m of [advect, divergence, pressure, project, paint]) m.dispose();
      plane.dispose();
    },
  };
}
