// Holy Men's two hundred men, as numbers. Every one is the same scanned head (holy/scan.js) with other
// bones: the skull, jaw, cheeks, nose, brow, lips and ears are moved by shape(), the skin by the
// shader. They are nobody's portrait: the features are drawn at random, round after round of these types.

export const FACE_COUNT = 200;

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// age: 0 smooth, 1 deeply lined; mark: 0 none, 1 three ash lines, 2 a red tilak
const TYPES = [
  ["monk", (r) => ({ age: 0.1 + 0.5 * r() })],
  ["prophet", (r) => ({ age: 0.8 + 0.2 * r() })],
  ["icon", (r) => ({ age: 0.2 + 0.2 * r() })],
  ["elder", (r) => ({ age: 0.9 + 0.1 * r() })],
  ["imam", (r) => ({ age: 0.4 + 0.4 * r() })],
  ["sage", (r) => ({ age: 1 })],
  ["sadhu", (r) => ({ age: 0.6 + 0.3 * r(), mark: 1 })],
  ["friar", (r) => ({ age: 0.4 + 0.3 * r() })],
  ["guru", (r) => ({ age: 0.6 + 0.3 * r(), mark: 2 })],
  ["rabbi", (r) => ({ age: 0.5 + 0.4 * r() })],
];

// The skin's colours, measured on the sleeve's head: warm (forehead, nose, lips, chin), cool (round the eyes and
// mouth), cheeks, dark (temples, jaw, crown). The first is the sleeve as it is; the others deal the same
// inks out anew, so neighbours never wear the same face of it. sRGB, 0..255
const INK = { orange: [243, 118, 58], amber: [240, 160, 70], coral: [240, 110, 95], peri: [98, 116, 205], blue: [52, 84, 200], ice: [150, 175, 225], lilac: [175, 130, 200], violet: [98, 52, 165], crimson: [176, 38, 30], wine: [105, 20, 48], umber: [84, 42, 20], navy: [24, 26, 84], plum: [58, 20, 70] };
const PALETTES = [
  ["orange", "peri", "crimson", "umber"],
  ["coral", "blue", "wine", "plum"],
  ["amber", "violet", "crimson", "wine"],
  ["ice", "violet", "blue", "navy"],
  ["orange", "ice", "wine", "umber"],
  ["orange", "blue", "lilac", "navy"],
  ["lilac", "crimson", "wine", "navy"],
  ["amber", "peri", "blue", "plum"],
];
const linear = (v) => Math.pow(v / 255, 2.2);

export function makeMen() {
  const r = rng(1993);
  const s = () => 1.6 * (r() + r() - 1); // -1.6..1.6, mostly near 0
  const men = [];
  for (let i = 0; i < FACE_COUNT; i += 1) {
    const [name, make] = TYPES[i % TYPES.length];
    const m = Object.assign({ mark: 0 }, make(r));
    Object.assign(m, {
      name,
      tone: Math.pow(r(), 0.8), // 0 pale, 1 very dark
      red: s(),
      W: s(), H: s(), low: s(), jaw: s(), chin: s(), chinW: s(), cheek: s(), gaunt: m.age * 0.5 + 0.5 * s(),
      nl: s(), nw: s(), hook: s(), tip: s(), brow: s(), eyeGap: s(), eyeSize: s(), lips: s(), mouthW: s(), smile: s() * 0.5 + 0.1, slope: s(), ear: s() + 0.5 * m.age, asym: s() * 0.7,
      seed: r() * 97,
    });
    m.pal = PALETTES[i % PALETTES.length].map((k) => INK[k].map((v) => Math.min(1, linear(v) * (0.88 + 0.24 * r()))));
    men.push(m);
  }
  return men;
}

// moves one point of the scan (p, changed in place) to where it is on this man. Landmarks, in the scan's
// units: eyes (0.7, 1.92, 1.65), nose bridge y 1.75, its tip (0, 1.03, 2.57), mouth (0, 0.34, 2.1), chin
// (0, -0.4, 2.2), jaw corners (1.1, 0.3, 0.5), cheekbones (1.05, 1.35, 1.45), ears (1.4, 1.4, 0.2)
export function shape(p, m) {
  const x0 = p[0], y0 = p[1], z0 = p[2];
  const side = Math.max(-1, Math.min(1, x0 / 0.15)); // left -1, right 1, smooth across the middle
  const ax = Math.abs(x0);
  const g = (cx, cy, cz, rx, ry, rz) => Math.exp(-(((ax - cx) / rx) ** 2) - ((y0 - cy) / ry) ** 2 - ((z0 - cz) / rz) ** 2);
  const st = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  let x = x0, y = y0, z = z0;
  const face = st(-1.4, -0.2, y0); // the neck keeps its place
  // the skull and the length of the lower face
  x *= 1 + 0.07 * m.W * face;
  y += 0.16 * m.H * st(2.2, 3.9, y0);
  y += 0.13 * m.low * st(1.6, -0.3, y0) * -1 * st(-2.6, -0.6, y0);
  z -= 0.16 * m.slope * st(2.3, 3.5, y0) * st(0.2, 1.8, z0);
  // jaw, chin, cheekbones, the hollow under them
  const jaw = g(1.15, 0.2, 0.7, 0.6, 0.75, 0.9);
  x += side * 0.17 * m.jaw * jaw;
  const chin = g(0, -0.4, 2.1, 0.5, 0.42, 0.7);
  z += 0.17 * m.chin * chin;
  y -= 0.08 * m.chin * chin;
  x += side * 0.12 * m.chinW * g(0.35, -0.35, 1.95, 0.3, 0.4, 0.6);
  const ck = g(1.0, 1.35, 1.45, 0.42, 0.36, 0.6);
  x += side * 0.1 * m.cheek * ck;
  z += 0.08 * m.cheek * ck;
  const hollow = g(0.85, 0.62, 1.5, 0.36, 0.42, 0.6);
  x -= side * 0.13 * m.gaunt * hollow;
  z -= 0.13 * m.gaunt * hollow;
  // the temples sink with age
  x -= side * 0.07 * m.age * g(1.25, 2.4, 1.2, 0.4, 0.45, 0.6);
  // the nose
  const nose = g(0, 1.12, 2.45, 0.38, 0.4, 0.5);
  z += 0.17 * m.nl * nose;
  y -= 0.13 * (m.tip + 0.5 * m.age) * nose;
  x += side * 0.13 * (m.nw + 0.3 * m.age) * g(0.27, 1.03, 2.2, 0.2, 0.24, 0.35);
  z += 0.11 * m.hook * g(0, 1.55, 2.25, 0.2, 0.24, 0.45);
  // brow and eyes
  const br = g(0.55, 2.2, 1.9, 0.6, 0.2, 0.5);
  z += 0.1 * (m.brow + 0.2) * br;
  y -= 0.05 * m.brow * br;
  const eye = g(0.68, 1.92, 1.7, 0.4, 0.26, 0.45);
  x += side * 0.06 * m.eyeGap * eye;
  x += side * (ax - 0.68) * 0.12 * m.eyeSize * eye;
  y += (y0 - 1.92) * 0.15 * m.eyeSize * eye;
  z -= 0.06 * m.age * eye;
  // the mouth
  const lip = g(0, 0.36, 2.15, 0.42, 0.17, 0.4);
  z += 0.08 * (m.lips - 0.5 * m.age) * lip;
  y += (y0 - 0.36) * 0.4 * (m.lips - 0.4 * m.age) * lip;
  const mc = g(0.42, 0.36, 1.95, 0.24, 0.24, 0.4);
  x += side * 0.08 * m.mouthW * mc;
  y += 0.07 * m.smile * mc;
  // jowls, ears
  y -= 0.1 * m.age * g(0.85, 0.05, 1.3, 0.4, 0.4, 0.5);
  const ear = g(1.55, 1.4, 0.0, 0.34, 0.7, 0.6);
  x += side * 0.1 * m.ear * ear;
  y += (y0 - 1.4) * 0.16 * m.ear * ear;
  // no face is even
  x += 0.035 * m.asym * Math.exp(-(((y0 - 0.7) / 0.9) ** 2)) * st(0.8, 2, z0);
  y += 0.03 * m.asym * -side * eye;
  p[0] = x;
  p[1] = y;
  p[2] = z;
}
