// One CD jewel case for Music Corner: a clear lid hinged on the left, a smoky tray with its hub
// and corner clips, the spine of the insert (artist and title) behind the hinge, and the disc,
// printed with the album cover on top and a rainbow data side underneath.
// Units: the case is W × H × D (a real one is 142 × 125 × 10 mm).
import {
  Group,
  Mesh,
  PlaneGeometry,
  RingGeometry,
  CircleGeometry,
  BoxGeometry,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  MeshBasicMaterial,
  ShaderMaterial,
  CanvasTexture,
  SRGBColorSpace,
  DoubleSide,
  RoundedBoxGeometry,
} from "../vendor/three.js";

export const W = 1.42,
  H = 1.25,
  D = 0.104;
const SPINE = 0.075; // the insert's spine, seen through the clear hinge
const DISC_R = 0.585,
  HOLE_R = 0.074,
  ART_R = 0.2; // the print starts outside the clear stacking ring
const DISC_X = SPINE / 2; // the disc sits in the middle of the tray, right of the spine

// ── shared geometry and materials (built once) ──
let shared = null;
function scratches() {
  // fine scratches and dust on the plastic, as a roughness map
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#101010";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 512,
      y = Math.random() * 512,
      a = Math.random() * Math.PI,
      l = 10 + Math.random() * 90;
    g.strokeStyle = `rgba(255,255,255,${0.08 + Math.random() * 0.22})`;
    g.lineWidth = 0.6 + Math.random() * 0.8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(255,255,255,${Math.random() * 0.35})`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 1.2, 1.2);
  }
  const t = new CanvasTexture(c);
  return t;
}
function trayTexture() {
  // the tray seen from the front: dark plastic, the spine rail, four corner clips, the hub
  const s = 1024,
    c = document.createElement("canvas");
  c.width = s;
  c.height = Math.round((s * H) / W);
  const g = c.getContext("2d"),
    k = s / W,
    cx = (W / 2 + DISC_X) * k,
    cy = c.height / 2;
  // see-through: from behind, the disc shows through the smoky tray
  g.fillStyle = "rgba(14, 14, 16, 0.4)";
  g.fillRect(0, 0, c.width, c.height);
  const grad = g.createRadialGradient(cx, cy, 0, cx, cy, c.width * 0.6);
  grad.addColorStop(0, "rgba(255,255,255,0.05)");
  grad.addColorStop(1, "rgba(0,0,0,0.25)");
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = "rgba(255,255,255,0.16)";
  g.lineWidth = 3;
  g.strokeRect(SPINE * k + 6, 10, c.width - SPINE * k - 16, c.height - 20);
  // corner clips: arcs around the corners of the disc's square
  const r = DISC_R * k;
  for (const [dx, dy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const x = cx + dx * r * 0.86,
      y = cy + dy * r * 0.86;
    g.strokeStyle = "rgba(255,255,255,0.22)";
    g.lineWidth = 4;
    g.beginPath();
    g.arc(x, y, r * 0.2, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.08)";
    g.beginPath();
    g.arc(x, y, r * 0.13, 0, Math.PI * 2);
    g.stroke();
  }
  g.strokeStyle = "rgba(255,255,255,0.1)";
  g.lineWidth = 2;
  g.beginPath();
  g.arc(cx, cy, r * 1.02, 0, Math.PI * 2);
  g.stroke();
  // hub: the rosette of teeth that holds the disc
  g.fillStyle = "#050506";
  g.beginPath();
  g.arc(cx, cy, r * 0.2, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = "rgba(255,255,255,0.28)";
  g.lineWidth = 2.5;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r * 0.07, cy + Math.sin(a) * r * 0.07);
    g.lineTo(cx + Math.cos(a) * r * 0.16, cy + Math.sin(a) * r * 0.16);
    g.stroke();
  }
  g.beginPath();
  g.arc(cx, cy, r * 0.17, 0, Math.PI * 2);
  g.stroke();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// The data side: silver, with the rainbow that a CD throws where its grooves catch the light.
const rainbowVS = `
varying vec2 vP; varying vec3 vW; varying vec3 vT; varying vec3 vN;
void main() {
  vP = position.xy;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vT = mat3(modelMatrix) * vec3(-position.y, position.x, 0.0); // normalized per pixel: zero at the centre vertex
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const rainbowFS = `
uniform vec3 uLight;
varying vec2 vP; varying vec3 vW; varying vec3 vT; varying vec3 vN;
vec3 spectrum(float x) { return clamp(abs(mod(x * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
void main() {
  float r = length(vP) / ${DISC_R.toFixed(3)};
  vec3 V = normalize(cameraPosition - vW);
  vec3 Hh = normalize(V + normalize(uLight));
  float g = dot(Hh, normalize(vT + 1e-6));
  float streak = exp(-g * g * 18.0);
  float fres = pow(1.0 - abs(dot(V, normalize(vN))), 2.0);
  vec3 base = mix(vec3(0.42, 0.43, 0.46), vec3(0.78, 0.8, 0.84), 0.5 + 0.5 * V.y) + fres * 0.25;
  vec3 col = mix(base, spectrum(g * 2.2 + r * 0.6 + 0.15) * 1.25, streak * smoothstep(0.32, 0.42, r));
  col *= mix(0.55, 1.0, smoothstep(0.3, 0.36, r)); // the clear ring around the hole
  col = mix(col, vec3(0.2), smoothstep(0.985, 1.0, r)); // rim
  gl_FragColor = vec4(col, 1.0);
}`;
function makeShared() {
  const glass = new MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.06,
    roughnessMap: scratches(),
    transmission: 1,
    thickness: 0.04,
    ior: 1.5,
    specularIntensity: 1,
    envMapIntensity: 1.3,
    clearcoat: 0.6,
    clearcoatRoughness: 0.08,
  });
  return {
    glass,
    tray: new MeshPhysicalMaterial({ color: 0xc4c4cc, roughness: 0.07, metalness: 0, transmission: 0.92, thickness: 0.05, ior: 1.5, clearcoat: 1, clearcoatRoughness: 0.15 }),
    trayFace: new MeshStandardMaterial({ map: trayTexture(), roughness: 0.55, metalness: 0, transparent: true, side: DoubleSide, depthWrite: false }),
    ring: new MeshStandardMaterial({ color: 0x9a9ca2, metalness: 0.85, roughness: 0.28, side: DoubleSide }),
    rainbow: new ShaderMaterial({ vertexShader: rainbowVS, fragmentShader: rainbowFS, uniforms: { uLight: { value: [0.6, 0.9, 0.7] } } }),
    hit: new MeshBasicMaterial({ visible: false }),
    geo: {
      lid: new RoundedBoxGeometry(W, H, 0.016, 2, 0.007),
      wallH: new RoundedBoxGeometry(W - 0.01, 0.014, D * 0.9, 2, 0.006),
      wallV: new RoundedBoxGeometry(0.014, H - 0.01, D * 0.9, 2, 0.006),
      tray: new RoundedBoxGeometry(W - 0.012, H - 0.012, D * 0.5, 2, 0.008),
      trayFace: new PlaneGeometry(W - 0.03, H - 0.03),
      spineFront: new PlaneGeometry(SPINE - 0.012, H - 0.04),
      spineSide: new PlaneGeometry(D * 0.62, H - 0.04),
      art: new RingGeometry(DISC_R * ART_R, DISC_R, 96, 1),
      clear: new RingGeometry(HOLE_R, DISC_R * ART_R, 64, 1),
      back: new CircleGeometry(DISC_R, 96),
      hit: new BoxGeometry(W, H, D),
    },
  };
}

// The insert's spine: the cover's colour, artist and title running down it.
function spineTexture(album, cover) {
  const c = document.createElement("canvas");
  c.width = 96;
  c.height = Math.round((96 * (H - 0.04)) / (SPINE - 0.012));
  const g = c.getContext("2d");
  g.fillStyle = album.color || "#222";
  g.fillRect(0, 0, c.width, c.height);
  if (cover) {
    // a slice of the cover at the top, like a printed spine
    const sw = cover.width * 0.12;
    g.drawImage(cover, cover.width * 0.02, 0, sw, cover.height, 0, 0, c.width, c.width * (cover.height / sw) * 0.22);
  }
  const [r, gg, b] = (album.color || "#222222").match(/\w\w/g).map((h) => parseInt(h, 16));
  const light = 0.299 * r + 0.587 * gg + 0.114 * b > 150;
  g.save();
  g.translate(c.width / 2, c.width * 1.9);
  g.rotate(Math.PI / 2);
  g.fillStyle = light ? "#111" : "#f2f2f2";
  g.textBaseline = "middle";
  const fam = '"Mona Sans", "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.font = `700 40px ${fam}`;
  const artist = album.artist.toUpperCase();
  g.fillText(artist, 0, 0, c.height * 0.5);
  const aw = Math.min(g.measureText(artist).width, c.height * 0.5);
  g.font = `400 38px ${fam}`;
  g.fillText(album.title, aw + 36, 0, c.height - c.width * 2.4 - aw - 36);
  g.restore();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// A stand-in print when there is no cover (the demo discs, or a cover that didn't load): a CD-R
// with the title written on it in marker.
export function blankCover(album, i) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  const hue = (i * 47) % 360;
  const grad = g.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, `hsl(${hue} 18% 78%)`);
  grad.addColorStop(1, `hsl(${(hue + 40) % 360} 22% 58%)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = "rgba(20,20,24,0.85)";
  g.textAlign = "center";
  g.font = 'italic 600 44px "Caslon Antique", Georgia, serif';
  g.fillText(album.title, 256, 132, 330);
  g.font = '400 26px "Mona Sans", "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.fillText(album.artist, 256, 400, 300);
  return c;
}

export function makeCase(album, coverImage) {
  shared ||= makeShared();
  const { geo } = shared;
  const group = new Group(); // placed by the layouts
  const body = new Group(); // turned by the viewer, opened around its middle
  group.add(body);

  // tray (stays put): back, face, spine
  const tray = new Mesh(geo.tray, shared.tray);
  tray.position.z = -D / 2 + D * 0.25;
  const face = new Mesh(geo.trayFace, shared.trayFace);
  face.position.z = -D / 2 + D * 0.5 + 0.001;
  const spineMap = spineTexture(album, coverImage);
  const spineMat = new MeshStandardMaterial({ map: spineMap, roughness: 0.6 });
  const spineFront = new Mesh(geo.spineFront, spineMat);
  spineFront.position.set(-W / 2 + SPINE / 2 + 0.004, 0, -D / 2 + D * 0.5 + 0.004);
  const spineSide = new Mesh(geo.spineSide, spineMat);
  spineSide.rotation.y = -Math.PI / 2;
  spineSide.position.set(-W / 2 - 0.0015, 0, -0.004);
  body.add(tray, face, spineFront, spineSide);

  // disc
  const disc = new Group();
  disc.position.set(DISC_X, 0, -D / 2 + D * 0.5 + 0.012);
  const map = new CanvasTexture(coverImage);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  const art = new Mesh(geo.art, new MeshStandardMaterial({ map, roughness: 0.42, metalness: 0.08 }));
  const clear = new Mesh(geo.clear, shared.ring);
  clear.position.z = -0.0008;
  const back = new Mesh(geo.back, shared.rainbow);
  back.rotation.y = Math.PI;
  back.position.z = -0.002;
  disc.add(art, clear, back);
  body.add(disc);

  // lid: hinged on the left edge, at the front
  const hinge = new Group();
  hinge.position.set(-W / 2, 0, D / 2 - 0.008);
  const lid = new Group();
  lid.position.x = W / 2;
  const plate = new Mesh(geo.lid, shared.glass);
  const top = new Mesh(geo.wallH, shared.glass);
  top.position.set(0, H / 2 - 0.007, -D * 0.45);
  const bottom = top.clone();
  bottom.position.y = -top.position.y;
  const right = new Mesh(geo.wallV, shared.glass);
  right.position.set(W / 2 - 0.007, 0, -D * 0.45);
  lid.add(plate, top, bottom, right);
  hinge.add(lid);
  body.add(hinge);

  const hit = new Mesh(geo.hit, shared.hit);
  body.add(hit);

  return {
    group,
    body,
    disc,
    hinge,
    hit,
    dispose() {
      map.dispose();
      spineMap.dispose();
      spineMat.dispose();
      art.material.dispose();
    },
  };
}
