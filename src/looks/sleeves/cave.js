import { PRELUDE } from "../sleeves.js";
import { spectrum } from "../../core/spectrum.js";
import { createShade, SHADE } from "./dancer.js";

// Cave (Mystica, "Ever Rest"): someone dancing their way through a great painted cave, seen through their eyes. They
// come in once, out of the evening, through its mouth, and never see it again: a hall, a
// towering cleft, a greater hall, and at the end the sanctuary, all of them gigantic, their roofs
// out of sight, with daylight falling through cracks far up. They hop on every beat and look
// about with the phrase; a fire, never seen, follows them and throws their shadow on the rock (dancer.js: a real body
// and real dances). The paintings evolve on the way: finger marks, hands and rough outlines first, then animals in one
// flat colour, then lines inside them, then geometries that grow finer; the last chambers are taken by one drawing, the
// folded tracery of the sleeve, until the whole sanctuary is covered.
// The pigments are the sleeve's colours, measured one by one (INK below). The rock is a scan (Poly Haven, CC0),
// the animals are PhyloPic's (CC0), the people, hands, fish and lizard are drawn in analysis/cave-bake.py.
// On the music: the kick is where the feet land, and sends a gleam from the fire up through the painted lines;
// each drawing, and each depth of the great one, is lit by one of the 24 channels; the bass feeds the fire.
const FLOOR = -1.7, NU = 400, DRAWINGS = 150, TAU = Math.PI * 2;
const rnd = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const ear0 = (own, k) => own.uEar.value[4 + k * 1.75 | 0];
const step01 = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

// value noise in 3D, for shaping the rock
const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647 - 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };
const noise = (x, y, z) => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const m = (a, b, t) => a + (b - a) * t;
  return m(m(m(h3(i, j, k), h3(i + 1, j, k), u), m(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), m(m(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), m(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w);
};
const fbm = (x, y, z, o) => { let s = 0, a = 0.5; for (let i = 0; i < o; i += 1) { s += a * (noise(x, y, z) - 0.5); x = x * 2.03 + 7.3; y = y * 2.03 + 3.1; z = z * 2.03 + 5.7; a *= 0.5; } return s; };
// the way through, in metres from the mouth: [where, half the width, height over the eye]
const ROOMS = [[-1, 2.2, 1.5], [3, 2.5, 2.2], [15, 13, 18], [31, 14, 20], [42, 3.4, 5.5], [54, 7.5, 27], [65, 7, 30], [75, 3.2, 5], [89, 19, 22], [108, 21, 24], [120, 3.8, 6], [136, 20, 26], [152, 23, 30], [170, 21, 27]];
const BENDS = [[42, 0.8], [75, -1.0], [120, 0.9]]; // where the way turns, and by how much
const MOUTH = -9, END = 171; // the ground outside begins; the sanctuary's far wall
// cracks in the roof, far up, and the daylight they let fall: [where, how far right, how long, turned how, half its width]
const CRACKS = [[19, -3, 7, 0.5, 0.20], [28, 5, 9, -0.7, 0.28], [59, 1, 11, 0.15, 0.24], [88, -7, 10, 0.9, 0.30], [97, 6, 14, -0.4, 0.34], [106, -4, 8, 0.3, 0.22], [137, 8, 11, 0.7, 0.30], [147, -6, 15, -0.5, 0.36], [157, 5, 10, 0.2, 0.26]];
const SUN = [0.26, -1, 0.17], LIT = 4; // the way it falls; how many of them are lit at once
const crackAt = (c, t) => { const [x, , z] = place(c[0], c[1], 0), a = heading(c[0]) + c[3], w = 0.70 * Math.sin(t * 4.1 + c[0]) + 0.22 * Math.sin(t * 9.7 + c[0] * 2.3), l = (t - 0.5) * c[2]; return [x + Math.sin(a) * l + Math.cos(a) * w, z + Math.cos(a) * l - Math.sin(a) * w]; }; // on the level of the eye
const along = (s, k) => { let i = 0; while (i < ROOMS.length - 2 && s > ROOMS[i + 1][0]) i += 1; const a = ROOMS[i], b = ROOMS[i + 1], t = Math.max(0, Math.min(1, (s - a[0]) / (b[0] - a[0]))); return a[k] + (b[k] - a[k]) * t * t * (3 - 2 * t); };
const heading = (s) => BENDS.reduce((h, [at, by]) => h + by * step01(at - 7, at + 7, s), 0);
const LINE = (() => { const P = [], d = 0.05; let x = 0, z = MOUTH; for (let s = MOUTH; s < END + 12; s += d) { P.push(x, z); const h = heading(s + d / 2); x += Math.sin(h) * d; z += Math.cos(h) * d; } return P; })();
const middle = (s) => { const f = Math.max(0, Math.min(LINE.length / 2 - 1.001, (s - MOUTH) / 0.05)), i = Math.floor(f), t = f - i; return [LINE[i * 2] + (LINE[i * 2 + 2] - LINE[i * 2]) * t, LINE[i * 2 + 1] + (LINE[i * 2 + 3] - LINE[i * 2 + 1]) * t]; };
const place = (s, right, y) => { const [x, z] = middle(s), h = heading(s); return [x - Math.cos(h) * right, y, z + Math.sin(h) * right]; };
// the cave's outline there: half its width, its height, and how deep its floor
function shape(s) {
  let w = along(s, 1), up = along(s, 2), low = -FLOOR;
  if (s < 0) { const k = step01(0, -1.1, s); w += 17 * k; up += 15 * k; } // the cliff it opens in
  const e = Math.max(0, (s - (END - 16)) / 16); // the far wall, round
  if (e > 0) { const k = Math.sqrt(Math.max(0, 1 - Math.min(1, e) ** 2.4)); w *= k; up *= k; low *= Math.min(1, k * 2.2); }
  return [Math.max(0.02, w), Math.max(0.02, up), Math.max(0.02, low)];
}
function rough(s, p, x, y, r, low) { // ledges in the walls, buttresses, cracks; a floor worn nearly smooth
  const wall = step01(-low * 0.86, -low * 0.5, y), size = Math.min(1, r / 3.2), big = step01(4, 13, r);
  const at = (q, fine) => { const X = p[0] * q, Y = p[1] * q, Z = p[2] * q; return 0.60 * fbm(X * 1.15 + 3, Y * 1.6, Z * 1.15, 4) + (fine ? 0.10 * fbm(X * 2.4 + 9, Y * 10, Z * 2.4, 3) : 0) - 0.12 * step01(0.6, 0.95, noise(X * 1.9 + 20, Y * 0.4, Z * 1.9)); };
  let k = 1;
  if (wall > 0) k += wall * size * ((big < 1 ? at(0.31, true) * (1 - big) * Math.min(1, 3.6 / r) : 0) + (big > 0 ? at(0.085, false) * big : 0));
  if (big > 0) k += (wall * big / r) * (2.4 * fbm(p[0] * 0.10 + 5, p[1] * 0.52, p[2] * 0.10, 3) + 1.5 * fbm(p[0] * 0.33, p[1] * 0.42, p[2] * 0.33, 3)); // great ledges, bed upon bed
  if (wall < 1) k += ((1 - wall) * 0.35 * fbm(p[0] * 0.5, 0, p[2] * 0.5, 4)) / Math.max(2, r / 4);
  return k;
}

const GLSL = /* glsl */ `
uniform vec3 uEye, uFire, uFireCol, uDay; uniform mat3 uCam; uniform mat4 uShadeAt; uniform sampler2D uShade; uniform float uFlame, uWide, uShaft, uEar[24], uWave[4]; uniform vec2 uShadeK; uniform vec4 uCrackA[${LIT}], uCrackB[${LIT}];
const vec3 INK[12] = vec3[12](vec3(0.145,0.086,0.039), vec3(0.314,0.188,0.082), vec3(0.412,0.302,0.133), vec3(0.580,0.388,0.137), vec3(0.647,0.596,0.180), vec3(0.412,0.365,0.333),
  vec3(0.651,0.627,0.604), vec3(0.671,0.792,0.345), vec3(0.773,0.455,0.149), vec3(0.867,0.859,0.843), vec3(0.298,0.184,0.322), vec3(0.553,0.300,0.200));
vec3 ink(float k) { vec3 c = INK[int(clamp(k + 0.5, 0.0, 11.0))]; return c * c * (0.3 + 0.7 * c); } // to light
#ifdef FRAG
// the dancer between the fire and the rock: the further the rock is behind them, the softer the edge
float shadow(vec3 p) {
  vec4 c = uShadeAt * vec4(p, 1.0); if (c.w < 0.2) return 1.0;
  vec2 q = c.xy / c.w * 0.5 + 0.5; vec2 e = min(q, 1.0 - q); if (min(e.x, e.y) < 0.0) return 1.0;
  float far = length(p - uFire), near = uShadeK.x, soft = 0.034 * max(far - near, 0.03) / (near * far) / uShadeK.y, lod = max(0.0, log2(soft * ${SHADE.toFixed(1)}));
  vec2 o = vec2(0.31, 0.12) * soft; // four looks into the picture, so the soft copies leave no steps
  vec2 a = (textureLod(uShade, q + o, lod).rg + textureLod(uShade, q - o, lod).rg + textureLod(uShade, q + vec2(-o.y, o.x), lod).rg + textureLod(uShade, q + vec2(o.y, -o.x), lod).rg) * 0.25;
  return 1.0 - min(1.0, a.r) * smoothstep(0.02, 0.10, far - a.g / max(a.r, 1e-3)) * smoothstep(0.0, 0.04, min(e.x, e.y));
}
uniform sampler2D uRock, uRockN;
struct Rock { vec3 base, n; float cav; };
Rock rock(vec3 p, vec3 n) {
  vec3 w = pow(abs(n), vec3(5.0)); w /= w.x + w.y + w.z; const float S = 0.43;
  vec2 a = p.zy * S + 0.13, b = p.xz * S + 0.41, c = p.xy * S + 0.77;
  vec3 ta = texture2D(uRockN, a).rgb, tb = texture2D(uRockN, b).rgb, tc = texture2D(uRockN, c).rgb;
  Rock r; vec3 d = texture2D(uRock, a).rgb * w.x + texture2D(uRock, b).rgb * w.y + texture2D(uRock, c).rgb * w.z;
  vec3 far = texture2D(uRock, a * 0.17).rgb * w.x + texture2D(uRock, b * 0.17).rgb * w.y + texture2D(uRock, c * 0.17).rgb * w.z; float off = smoothstep(4.0, 22.0, length(p - uEye));
  d = mix(d, far * (0.45 + 1.1 * dot(d, vec3(0.45))), 0.35 + 0.4 * off);
  r.base = d * d; r.cav = ta.b * w.x + tb.b * w.y + tc.b * w.z;
  vec2 na = ta.rg * 2.0 - 1.0, nb = tb.rg * 2.0 - 1.0, nc = tc.rg * 2.0 - 1.0;
  r.n = normalize(n + 1.15 * (vec3(0.0, na.y, na.x) * w.x + vec3(nb.x, 0.0, nb.y) * w.y + vec3(nc.x, nc.y, 0.0) * w.z));
  return r;
}
// the daylight that falls through the cracks: where it lands, sharp near the crack and softer far under it
float fallen(vec3 p) {
  vec2 q = p.xz - vec2(${SUN[0].toFixed(3)}, ${SUN[2].toFixed(3)}) * -p.y; float s = 0.0;
  for (int i = 0; i < ${LIT}; i++) {
    vec4 a = uCrackA[i], b = uCrackB[i]; vec2 d = q - a.xy; float t = dot(d, a.zw) / b.x + 0.5; if (t < -0.1 || t > 1.1 || b.w <= 0.0) continue;
    float w = 0.70 * sin(t * 4.1 + b.z) + 0.22 * sin(t * 9.7 + b.z * 2.3), e = abs(dot(d, vec2(a.w, -a.z)) - w), h = b.y * 3.2 * smoothstep(-0.05, 0.3, t) * smoothstep(1.05, 0.7, t) * (0.75 + 0.35 * sin(t * 13.0 + b.z * 4.0));
    s += smoothstep(h + 0.75, h - 0.45, e + 0.5 * (noise2(q * 1.3) - 0.5)) * b.w * smoothstep(-0.1, 0.15, t) * smoothstep(1.1, 0.85, t);
  }
  return s;
}
vec3 lit(vec3 base, vec3 p, vec3 n, vec3 g, float ao, float cav, float gloss) {
  vec3 L = uFire - p; float d2 = dot(L, L); L /= sqrt(d2);
  float nl = max(dot(n, L), 0.0) * smoothstep(-0.15, 0.25, dot(g, L)), sh = mix(0.05, 1.0, shadow(p));
  vec3 V = normalize(uEye - p), H = normalize(L + V);
  vec3 fire = uFireCol * uFlame / (max(2.6, 0.42 * uWide * uWide) + d2) * mix(1.0, 0.22, smoothstep(0.12, 0.95, p.y / max(uWide, 6.0)) * smoothstep(5.0, 12.0, uWide)); // the heights stay dark
  float k = ao * mix(0.55, 1.0, cav);
  vec3 o = uDay - p; float o2 = dot(o, o); o /= sqrt(o2); // the evening, in from the mouth of the cave
  float sun = fallen(p) * uShaft; const vec3 S = vec3(${(-SUN[0] / Math.hypot(...SUN)).toFixed(4)}, ${(-SUN[1] / Math.hypot(...SUN)).toFixed(4)}, ${(-SUN[2] / Math.hypot(...SUN)).toFixed(4)});
  vec3 day = vec3(0.075, 0.066, 0.060) + vec3(1.0, 0.90, 0.72) * sun * 2.6 * (max(dot(n, S), 0.0) + 0.04) + vec3(0.62, 0.68, 0.64) * (max(dot(n, o), 0.0) * smoothstep(-0.1, 0.3, dot(g, o)) + 0.12) * 34.0 / (6.0 + o2) * smoothstep(17.0, 4.0, sqrt(o2));
  return base * (fire * (nl * sh * mix(0.6, 1.0, cav) + (0.11 + 0.05 * smoothstep(5.0, 14.0, uWide)) * k * mix(0.6, 1.0, sh)) + day * k) + fire * gloss * pow(max(dot(n, H), 0.0), 26.0) * sh * nl * 0.09;
}
vec3 airy(vec3 c, vec3 p) { return mix(c, vec3(0.115, 0.066, 0.034), 1.0 - exp(-length(p - uEye) / 95.0)); } // the air of a very large place
float line(float d, float w, float px) { return smoothstep(w + px * 0.75, w - px * 0.75, d) * min(1.0, 2.2 * w / px); }
float gleam(vec3 p) { float far = length(p - uFire) * min(1.0, 6.0 / uWide), g = 0.0; for (int i = 0; i < 4; i++) g += exp(-pow((far - 1.8 - uWave[i] * 7.5) / 0.8, 2.0)) * exp(-uWave[i] * 1.3); return g * uLive; }
vec3 show(vec3 c) { return pow(aces(c * 0.92), vec3(0.4545)); }
#endif
`;
const CLIP = /* glsl */ `
vec4 clip(vec3 at) { vec3 v = (at - uEye) * uCam; float s = 1.16 * uZoom * min(uRes.x, uRes.y), w = -v.z; return vec4(v.x * s / uRes.x, v.y * s / uRes.y, w * ((w - 0.05) / 120.0 * 2.0 - 1.0), w); }
`;
const HEAD = PRELUDE.replace("varying vec2 vUv;", "");

const WALL_FS = /* glsl */ `
varying vec3 vP, vN; varying vec4 vI; varying vec2 vM; uniform float uWhole; uniform sampler2D uBig, uFull, uWho; uniform vec4 uFour;
void main() {
  vec3 g = normalize(vN); Rock r = rock(vP, g);
  float wide_ = smoothstep(5.0, 14.0, uWide), big = mix(0.6 * noise3(vP * 0.8) + 0.3 * noise3(vP * 1.9 + 7.0) + 0.05, 0.40 * noise3(vP * vec3(0.12, 0.5, 0.12)) + 0.3 * noise3(vP * 0.33 + 7.0) + 0.2 * noise3(vP * 0.8) + 0.10, wide_), fine = noise3(vP * 9.0);
  vec3 base = r.base * mix(vec3(0.40, 0.28, 0.17), vec3(0.92, 0.72, 0.46), smoothstep(0.3, 0.62, big));
  base = mix(base, base * vec3(0.74, 0.66, 0.60), smoothstep(-1.1, -1.55, vP.y)); // the floor, trodden dark
  vec3 glow = vec3(0.0);
  float grow = uWhole * 1.62 - vI.y;
  if (grow > 0.0 && vI.z < 0.5) {
    // the great drawing (GREAT_FS), laid along the cave without a seam on a map that keeps angles, so a
    // circle stays a circle: first its large lines, then the finer ones as they are reached
    vec2 q = vM; float wear = smoothstep(0.16, 0.42, fine * 0.5 + r.cav * 0.5), edge = (fine - 0.5) * 0.05, kick = gleam(vP);
    vec4 big_ = texture2D(uBig, q), full = texture2D(uFull, q), who = texture2D(uWho, q);
    float a = smoothstep(0.0, 0.05, grow - big_.a + edge), b = smoothstep(0.0, 0.05, grow - full.a + edge); vec3 tint = vec3(0.68 + 0.85 * r.base.g);
    base = mix(base, big_.rgb * big_.rgb * tint, a * wear * 0.94); base = mix(base, full.rgb * full.rgb * tint, b * wear * 0.94);
    glow = full.rgb * full.rgb * dot(who, vec4(0.02) + 0.24 * uFour * uFour + 0.24 * kick) * b * wear;
  }
  gl_FragColor = vec4(show(airy(lit(base, vP, r.n, g, vI.x, r.cav, 0.6) + glow, vP)), 1.0);
}`;

// one tile of the great drawing, worked out once and kept: circles packed in circles, each turned inside out into
// the next, over the sleeve's tracery (gold wires that keep dividing, on a dark ground). Three pictures: the first
// coarse lines, the whole of it (alpha: when each point is painted), and which of four voices lights each line
const GREAT_FS = /* glsl */ `
layout(location = 0) out vec4 oBig; layout(location = 1) out vec4 oFull; layout(location = 2) out vec4 oWho;
void main() {
  vec2 q = vUv * 2.0 - 1.0; float pq = fwidth(q.x) * 0.8, m = 3.0; // m: metres of rock to a unit
  vec3 base = ink(0.0) * 0.9, first = base; float when = 0.04, whenFirst = 0.04; vec4 who = vec4(0.0);
  #define LAY(C, L, T, V) { float l_ = L; base = mix(base, C, l_); when = mix(when, T, step(0.35, l_)); who = mix(who, V, l_); }
  vec2 t = abs(2.0 * fract(q * 0.5 + 0.25) - 1.0) * 1.05 + vec2(0.13, 0.21); float ds = 1.05;
  for (int i = 0; i < 10; i++) {
    float k = 1.0 / dot(t, t); t = abs(t) * k + vec2(-0.86, -0.42); ds *= k;
    float w = min(0.010 * pow(0.82, float(i)) / m, 0.03 / ds); vec3 c = i % 4 == 0 ? ink(3.0) : i % 4 == 1 ? ink(9.0) : i % 4 == 2 ? ink(4.0) : ink(8.0);
    LAY(c * 1.1, line(min(abs(t.x), abs(t.y)) / ds, w, pq), 0.10 + float(i) * 0.045, vec4(i % 4 == 0, i % 4 == 1, i % 4 == 2, i % 4 == 3))
    if (i == 2) { first = base; whenFirst = when; }
  }
  vec2 z = q + vec2(0.0, 0.42); float dr = 1.0;
  for (int i = 0; i < 7; i++) {
    z = 2.0 * fract(0.5 * z + 0.5) - 1.0; float d2 = dot(z, z), rr = sqrt(d2), fi = float(i), at = fi * 0.085, w = min(0.013 * pow(0.78, fi) / m, 0.016 / dr), ang = atan(z.y, z.x), petal = cos(ang * (i % 2 == 0 ? 12.0 : 8.0));
    float axis = line(min(abs(z.x), abs(z.y)) / dr, w, pq), ring = line(abs(rr - 0.92) / dr, w * 1.2, pq), ring2 = line(abs(rr - 0.86) / dr, w * 0.5, pq);
    float star = line(abs(rr - 0.60 - 0.16 * petal) / dr * 0.6, w * 0.7, pq), star2 = line(abs(rr - 0.44 - 0.12 * petal) / dr * 0.6, w * 0.45, pq);
    float bead = line(length(vec2((fract(ang / TAU * 36.0) - 0.5) * TAU / 36.0 * 0.80, rr - 0.80)) / dr, 0.021 / dr, pq) * smoothstep(0.6, 2.0, 0.021 / dr / pq);
    float ray = line(abs(fract(ang / TAU * 24.0) - 0.5) * TAU / 24.0 * rr / dr, w * 0.5, pq) * step(rr, 0.30) * step(0.1, rr), eye = line(abs(rr - 0.30) / dr, w * 0.6, pq);
    vec3 a = i % 3 == 0 ? ink(9.0) : i % 3 == 1 ? ink(7.0) : ink(8.0), b = i % 3 == 0 ? ink(8.0) : i % 3 == 1 ? ink(9.0) : ink(4.0), c = i % 2 == 0 ? ink(3.0) : ink(6.0);
    if (i < 4) { // the grounds between the lines
      float f = 0.92 - 0.12 * fi; vec3 g0 = i % 2 == 0 ? ink(0.0) : ink(1.0), g1 = i % 3 == 0 ? ink(11.0) : i % 3 == 1 ? ink(10.0) : ink(2.0), g2 = i % 3 == 0 ? ink(3.0) : i % 3 == 1 ? ink(8.0) * 0.7 : ink(4.0) * 0.8;
      float e = pq * dr, one = smoothstep(0.92 + e, 0.92 - e, rr), two = smoothstep(e, -e, rr - 0.60 - 0.16 * petal), three = smoothstep(e, -e, rr - 0.44 - 0.12 * petal);
      LAY(g0, one * f, at, vec4(0.0)) LAY(g1, two * f, at, vec4(0.0)) LAY(g2, three * f * 0.8, at, vec4(0.0))
    }
    LAY(c * 1.1, max(max(axis, eye), ray), at, vec4(0, 0, 1, 0)) LAY(b * 1.1, max(max(ring2, star2), bead), at, vec4(i % 2 == 0, 0, 0, i % 2 == 1)) LAY(a * 1.15, max(ring, star), at, vec4(i % 2 == 1, i % 2 == 0, 0, 0))
    if (i == 1) { first = mix(first, base, step(0.5, 1.0)); whenFirst = min(when, 0.3); }
    float k = 1.18 / max(d2, 1e-4); z *= k; dr *= k;
  }
  oBig = vec4(sqrt(first), whenFirst); oFull = vec4(sqrt(base), when); oWho = who;
}`;

const DRAW_FS = /* glsl */ `
varying vec3 vP, vN; varying vec4 vI; varying vec2 vQ; flat varying vec4 vA; flat varying vec3 vB; uniform sampler2D uShapes; uniform float uPaint[${DRAWINGS}];
vec2 fold6(vec2 p) { p = abs(p); const vec2 k = vec2(-0.8660254, 0.5); p -= 2.0 * min(dot(k, p), 0.0) * k; return p; }
// the geometries: x the coarse lines, y the fine ones that come later, z a second colour
vec3 geometry(int kind, vec2 q, float sd, float px) {
  if (kind == 0) { // its own outline, again and again inwards, with beads between
    float a = abs(fract(sd / 0.026) - 0.5) * 0.026, row = floor(sd / 0.026), b = length(vec2(fract(q.x * 48.0 + 0.5 * mod(row, 2.0)) - 0.5, (fract(sd / 0.026 + 0.5) - 0.5) * 1.25)) / 48.0;
    return vec3(line(0.013 - a, 0.0022, px), line(b, 0.0045, px), step(0.5, mod(row, 2.0)));
  }
  if (kind == 1) { // the sleeve's tracery
    vec2 z = q * 2.6 + vec2(0.4, 0.31); float dr = 2.6, a = 0.0, f = 0.0;
    for (int i = 0; i < 9; i++) { float k = 1.0 / dot(z, z); z = abs(z) * k + vec2(-0.86, -0.42); dr *= k; float l = line(min(abs(z.x), abs(z.y)) / dr, 0.0036 * pow(0.7, float(i)), px); if (i < 4) a = max(a, l); else f = max(f, l * 0.75); }
    return vec3(a, f, step(z.x, 0.0));
  }
  if (kind == 2) { // six-pointed stars in a honeycomb
    vec2 s = vec2(1.0, 1.7320508), u = q * 9.0, a = mod(u, s) - s * 0.5, b = mod(u - s * 0.5, s) - s * 0.5, h = dot(a, a) < dot(b, b) ? a : b; vec2 f = fold6(h); float r = length(h);
    float hex = 0.5 - max(f.y, dot(f, vec2(0.8660254, 0.5))) , star = abs(dot(f, normalize(vec2(1.0, 1.7320508))) - 0.25), st2 = abs(f.x * 0.5 + f.y * 0.8660254 - 0.36);
    return vec3(max(line(abs(hex) / 9.0, 0.0022, px), line(star / 9.0, 0.0022, px)), max(line(abs(fract(r * 9.0) - 0.5) / 81.0, 0.0011, px) * step(r, 0.27), line(st2 / 9.0, 0.0011, px)), step(r, 0.27));
  }
  if (kind == 3) { // woven bands: zigzag, diamonds, beads
    float y = q.y * 11.0, band = floor(y), v = fract(y), x = q.x * 22.0, m = mod(band, 3.0), t = abs(fract(x) - 0.5) * 2.0;
    float edge = line(min(v, 1.0 - v) / 11.0, 0.0022, px), a, f;
    if (m < 0.5) { a = line(abs(v - 0.2 - 0.6 * t) / 16.0, 0.0024, px); f = line(abs(fract((v - 0.6 * t) * 5.0) - 0.5) / 80.0, 0.0010, px); }
    else if (m < 1.5) { float d = abs(v - 0.5) + abs(fract(x * 0.5) - 0.5); a = line(abs(d - 0.42) / 15.0, 0.0024, px); f = max(line(abs(d - 0.28) / 15.0, 0.0011, px), line(abs(d - 0.14) / 15.0, 0.0011, px)); }
    else { a = line(length(vec2(fract(x) - 0.5, (v - 0.5) * 2.0)) / 22.0, 0.010, px); f = line(abs(length(vec2(fract(x) - 0.5, (v - 0.5) * 2.0)) - 0.42) / 22.0, 0.0012, px); }
    return vec3(max(edge, a), f, step(0.5, mod(band, 2.0)));
  }
  if (kind == 4) { // a flower of turning arcs round its heart
    float r = length(q) + 1e-4, a = atan(q.y, q.x) / TAU, l = log(r) * 1.6, u = abs(fract(a * 14.0 + l * 2.2) - 0.5), v = abs(fract(a * 14.0 - l * 2.2) - 0.5), k = r * TAU / 14.0 * 0.72;
    float w = abs(fract(a * 42.0 + l * 6.6) - 0.5), w2 = abs(fract(a * 42.0 - l * 6.6) - 0.5);
    return vec3(max(line(u * k, 0.0022, px), line(v * k, 0.0022, px)), max(line(w * k / 3.0, 0.0010, px), line(w2 * k / 3.0, 0.0010, px)), step(0.5, fract(a * 7.0 + l * 1.1)));
  }
  vec2 u = mat2(0.7071, -0.7071, 0.7071, 0.7071) * q * 13.0, c = floor(u), f = abs(fract(u) - 0.5) * 2.0; float d = max(f.x, f.y), o = mod(c.x + c.y, 2.0); // nested lozenges
  return vec3(line((1.0 - d) / 26.0, 0.0024, px), line(abs(fract(d * 3.0) - 0.5) / 78.0, 0.0011, px), o);
}
float sg(vec2 p, vec2 a, vec2 b) { vec2 u = p - a, v = b - a; return length(u - v * clamp(dot(u, v) / dot(v, v), 0.0, 1.0)); }
// the oldest marks, drawn with a finger: how far to the nearest stroke
float mark(int k, vec2 q) {
  float d = 9.0; vec2 m = vec2(abs(q.x), q.y);
  if (k == 0) { d = abs(length(q - vec2(0.0, 0.33)) - 0.055); d = min(d, sg(q, vec2(0.0, 0.27), vec2(0.01, -0.06))); d = min(d, sg(m, vec2(0.0, 0.16), vec2(0.17, 0.10))); d = min(d, sg(m, vec2(0.17, 0.10), vec2(0.24, 0.32))); d = min(d, sg(m, vec2(0.01, -0.06), vec2(0.14, -0.21))); return min(d, sg(m, vec2(0.14, -0.21), vec2(0.10, -0.42))); }
  if (k == 1) { float r = length(q), a = atan(q.y, q.x) / TAU; return r < 0.40 ? min(abs(fract(r / 0.095 - a) - 0.5) * 0.095, max(0.0, 0.03 - r)) : 9.0; }
  if (k == 2) { d = sg(q, vec2(-0.25, 0.02), vec2(0.20, 0.05)); for (int i = 0; i < 4; i++) { float x = -0.24 + 0.145 * float(i); d = min(d, sg(q, vec2(x, 0.03), vec2(x + (i % 2 == 0 ? -0.03 : 0.03), -0.27))); } d = min(d, sg(q, vec2(0.20, 0.05), vec2(0.31, 0.20))); d = min(d, sg(q, vec2(0.31, 0.20), vec2(0.40, 0.15))); d = min(d, sg(q, vec2(0.30, 0.20), vec2(0.20, 0.42))); d = min(d, sg(q, vec2(0.31, 0.20), vec2(0.36, 0.42))); d = min(d, sg(q, vec2(0.25, 0.31), vec2(0.15, 0.34))); return min(d, sg(q, vec2(-0.25, 0.02), vec2(-0.32, -0.05))); }
  if (k == 3) { float r = length(q), a = atan(q.y, q.x) / TAU * 11.0, w = (fract(a) - 0.5) / 11.0 * TAU * r; d = abs(r - 0.15); return min(d, r > 0.20 && r < 0.36 ? abs(w) : 9.0); }
  if (k == 4) { for (int i = 0; i < 3; i++) { float y = q.y - 0.18 + 0.18 * float(i); if (abs(q.x) < 0.40) d = min(d, abs(y - (abs(fract(q.x * 5.0) - 0.5) - 0.25) * 0.26) * 0.62); } return d; }
  if (k == 5) { d = min(sg(m, vec2(0.13, -0.40), vec2(0.12, 0.40)), 9.0); for (int i = 0; i < 6; i++) d = min(d, sg(q, vec2(-0.13, -0.33 + 0.13 * float(i)), vec2(0.13, -0.31 + 0.13 * float(i)))); return d; }
  if (k == 6) { for (int i = 0; i < 13; i++) d = min(d, sg(q, vec2(-0.38 + 0.062 * float(i), -0.13 - 0.03 * float(i % 3)), vec2(-0.37 + 0.062 * float(i), 0.15 + 0.03 * float(i % 2)))); return min(d, sg(q, vec2(-0.40, -0.05), vec2(0.40, 0.06))); }
  return min(abs(length(q) - 0.30), min(sg(q, vec2(-0.30, 0.0), vec2(0.30, 0.02)), sg(q, vec2(0.01, -0.30), vec2(0.0, 0.30))));
}
void main() {
  int id = int(vA.x + 0.5); float paint = uPaint[id]; if (paint <= 0.0) discard;
  float cell = vA.y, size = min(vA.w, 1.0), how = vB.z, early = smoothstep(1.1, 0.35, how); vec2 q = vQ;
  vec2 rough = vec2(noise3(vP * 11.0), noise3(vP * 11.0 + 30.0)) - 0.5, uv = clamp(q + rough * mix(0.012, 0.030, early) / size + 0.5, 0.003, 0.997);
  float col6 = mod(cell, 6.0), row = floor(cell / 6.0), sd = cell > 23.5 ? 0.0 : (textureLod(uShapes, vec2((col6 + clamp(uv.x, 0.02, 0.98)) / 6.0, 1.0 - (row + 1.0 - clamp(uv.y, 0.02, 0.98)) / 4.0), cell > 19.5 ? 0.0 : early * 3.6).r * 255.0 - 128.0) / 640.0 - length(uv - clamp(uv, 0.02, 0.98)); // past the picture's edge the shape is over
  float px = length(fwidth(q)) * 0.75, brush = q.x + q.y * 0.22 + (noise3(vP * 5.0) - 0.5) * 0.18;
  float here = smoothstep(0.0, 0.05, min(paint, 1.0) * 1.5 - 0.72 - brush); // a stroke at a time, from one side to the other
  if (here <= 0.0 || cell < 23.5 && sd < (cell > 19.5 && cell < 21.5 ? -0.18 : -0.045)) discard;
  float edge = smoothstep(-px, px, sd);
  vec3 g = normalize(vN); Rock r = rock(vP, g);
  float fine = noise3(vP * 17.0) * 0.6 + noise3(vP * 41.0) * 0.4, wear = smoothstep(0.14, 0.40, fine * 0.55 + r.cav * 0.45) * (0.72 + 0.28 * smoothstep(0.25, 0.5, noise3(vP * 2.6 + 7.0)));
  bool hand = cell > 19.5 && cell < 21.5; vec3 base; float alpha; vec3 glow = vec3(0.0);
  vec3 body = ink(vB.x), mark_ = ink(vB.y);
  paint = how; // from here on: how far its painter's art had come
  float e = uEar[(id * 7) % 24], kick = gleam(vP);
  if (cell > 23.5) {
    float d = mark(int(cell - 23.5), (uv - 0.5)) + (noise3(vP * 23.0) - 0.5) * 0.012 / size, w = (0.013 + 0.007 * noise3(vP * 6.0 + 3.0)) / size;
    base = body; alpha = smoothstep(w + max(px, 0.004), w * 0.55, d) * 0.92;
  } else if (hand) { // blown round a hand held to the rock
    float spray = smoothstep(-0.17, -0.005, sd) * (1.0 - edge); spray *= smoothstep(0.62 - 0.6 * spray, 0.75 - 0.3 * spray, noise3(vP * 60.0) * 0.5 + 0.5 * noise3(vP * 27.0) + 0.25 * spray);
    base = body; alpha = spray * 0.9;
    vec3 k = geometry(int(vA.z), q, sd, px); float l = edge * max(k.x * step(1.05, paint), k.y * smoothstep(1.6, 2.4, paint)); base = mix(base, mark_, l); alpha = max(alpha, l * 0.9); glow = mark_ * l;
  } else if (how < 1.1) { // an outline drawn with a finger; later, filled with one colour
    float w = 0.013 / size, l = smoothstep(w * 1.5 + px, w * 0.6, abs(sd + (noise3(vP * 21.0) - 0.5) * 0.02)), fill = smoothstep(0.55, 0.85, how);
    base = mix(body, body * 0.45, l * fill); alpha = max(l * 0.95, edge * fill * 0.88 * smoothstep(0.1, 0.5, noise3(vP * 7.0) + 0.25));
  } else {
    float outline = line(abs(sd - 0.004), 0.0042, px), halo = line(abs(sd + 0.016), 0.0022, px) * smoothstep(1.2, 1.7, paint), halo2 = line(abs(sd + 0.03), 0.0014, px) * smoothstep(2.0, 2.6, paint);
    vec3 k = geometry(int(vA.z), q, sd, px); float in_ = smoothstep(0.007, 0.007 + px * 1.5, sd);
    float lines = in_ * max(k.x * smoothstep(0.55, 1.1, paint - brush * 0.3), k.y * smoothstep(1.3, 2.3, paint + brush * 0.3) * 0.9);
    base = mix(body, body * 0.45 + mark_ * 0.12, k.z * in_ * 0.6);
    base = mix(base, mark_, lines); base = mix(base, body * 0.4, outline * (1.0 - lines)); base = mix(base, mark_, max(halo, halo2));
    alpha = max(edge * 0.94, max(halo, halo2)); glow = mark_ * max(lines, max(halo, halo2));
  }
  alpha *= mix(wear, wear * (0.55 + 0.45 * smoothstep(0.25, 0.55, noise3(vP * 3.7 + 2.0) * 0.6 + fine * 0.4)), early) * here; // the oldest have half gone if (alpha < 0.004) discard;
  vec3 c = lit(base * (0.8 + 0.55 * r.base.g), vP, r.n, g, vI.x, r.cav, 0.35) + glow * wear * (0.02 + 0.22 * e * e + 0.22 * kick);
  c = airy(c, vP);
  gl_FragColor = vec4(show(c), alpha);
}`;

export default {
  name: "Cave",
  scale: 1.35,
  samples: 2,
  still: 1,
  uniforms: {},
  build(THREE, scene, U, state) {
    const at = (f) => new URL(`../../../data/cave/${f}`, import.meta.url).href;
    const pic = (f, srgb) => new THREE.TextureLoader().loadAsync(at(f)).then((t) => { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = srgb ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = 4; return t; });
    const own = {
      uEye: { value: new THREE.Vector3(0, 0, -4) }, uFire: { value: new THREE.Vector3(0, FLOOR + 0.8, -7) }, uFireCol: { value: new THREE.Vector3() }, uDay: { value: new THREE.Vector3(...place(-6.5, -1.5, 3.2)) }, uCam: { value: new THREE.Matrix3() }, uFlame: { value: 0.8 }, uEar: { value: new Array(24).fill(0) },
      uShade: { value: null }, uShadeK: { value: new THREE.Vector2(3, 1.2) }, uWide: { value: 4 }, uShaft: { value: 1 }, uCrackA: { value: Array.from({ length: LIT }, () => new THREE.Vector4()) }, uCrackB: { value: Array.from({ length: LIT }, () => new THREE.Vector4()) }, uShadeAt: { value: new THREE.Matrix4() }, uWave: { value: [9, 9, 9, 9] }, uWhole: { value: 0 }, uBig: { value: null }, uFull: { value: null }, uWho: { value: null }, uFour: { value: new THREE.Vector4() }, uPaint: { value: new Array(DRAWINGS).fill(0) }, uRock: { value: null }, uRockN: { value: null }, uShapes: { value: null },
    };
    Object.assign(state, { own, hi: new Float32Array(24).fill(0.3), lo: new Float32Array(24), m: new THREE.Matrix4(), e: new THREE.Euler(0, 0, 0, "YXZ") });
    let sliced = performance.now(); // built a slice at a time, so the track still playing never stutters
    const pause = () => (performance.now() - sliced < 7 ? null : new Promise((r) => setTimeout(() => { sliced = performance.now(); r(); }, 0)));
    (async () => {
      const pics = Promise.all([pic("rock.jpg"), pic("rock-n.jpg"), pic("shapes.png", 1)]), dancer = createShade(THREE).catch((e) => { console.warn("cave: no dancer", e); return null; });
      // the rings of rock along the way: close together where the cliff turns in and where the end closes
      const SS = []; for (let s = MOUTH; s < END;) { SS.push(s); s += s < -1.4 ? 0.3 : s < 0.1 ? 0.03 : s > END - 2.5 ? 0.02 + 0.12 * (END - s) / 2.5 : 0.09 + 0.06 * step01(3, 12, along(s, 1)); } SS.push(END - 0.0005);
      const NS = SS.length, ROW = NU + 1, P = new Float32Array(NS * ROW * 3), R = new Float32Array(NS * ROW), N = new Float32Array(NS * ROW * 3), I = new Float32Array(NS * ROW * 4), T = new Float32Array(NS * ROW * 2), ARC = new Float32Array(NS), V = new Float32Array(NS);
      const M = 180, px = new Float32Array(2 * M + 1), py = new Float32Array(2 * M + 1), pl = new Float32Array(2 * M + 1);
      for (let j = 0; j < NS; j += 1) {
        const s = SS[j], [w, up, low] = shape(s);
        for (let i = 0; i <= 2 * M; i += 1) { // the outline, then points spaced evenly round it
          const a = (i / (2 * M)) * TAU, x = Math.sin(a), y = -Math.cos(a), b = y > 0 ? up : low, n = y > 0 ? 2.5 : 6, r = ((Math.abs(x) / w) ** n + (Math.abs(y) / b) ** n) ** (-1 / n);
          px[i] = x * r; py[i] = y * r; pl[i] = i ? pl[i - 1] + Math.hypot(px[i] - px[i - 1], py[i] - py[i - 1]) : 0;
        }
        ARC[j] = pl[2 * M]; V[j] = j ? V[j - 1] + Math.hypot(s - SS[j - 1], Math.min(9, Math.abs(up - shape(SS[j - 1])[1]))) / Math.max(0.6, (ARC[j] + ARC[j - 1]) / 2) : 0;
        for (let k = 0, i = 0; k <= NU; k += 1) {
          const l = (k / NU) * pl[2 * M]; while (i < 2 * M - 1 && pl[i + 1] < l) i += 1;
          const t = Math.max(0, Math.min(1, (l - pl[i]) / Math.max(1e-6, pl[i + 1] - pl[i]))), x = px[i] + (px[i + 1] - px[i]) * t, y = py[i] + (py[i + 1] - py[i]) * t, r = Math.hypot(x, y), o = j * ROW + k;
          const f = k === NU ? R[o - NU] : rough(s, place(s, x, y), x, y, r, low); R[o] = f;
          P.set(place(s, x * f, y * f), o * 3); T[o * 2] = k / NU; T[o * 2 + 1] = V[j];
        }
        if (j % 6 === 5) await pause();
      }
      const LAPS = 4; // how many times the great drawing goes round
      const id = (j, k) => (Math.max(0, Math.min(NS - 1, j)) * ROW + ((k % NU) + NU) % NU);
      const X = new Uint32Array((NS - 1) * NU * 6); let xi = 0;
      for (let j = 0; j < NS; j += 1) {
        const c = middle(SS[j]);
        for (let k = 0; k <= NU; k += 1) {
          const o = (j * ROW + k) * 3, a = id(j, k - 1) * 3, b = id(j, k + 1) * 3, d = id(j - 1, k) * 3, e = id(j + 1, k) * 3;
          const u0 = P[b] - P[a], u1 = P[b + 1] - P[a + 1], u2 = P[b + 2] - P[a + 2], v0 = P[e] - P[d], v1 = P[e + 1] - P[d + 1], v2 = P[e + 2] - P[d + 2];
          let n0 = u1 * v2 - u2 * v1, n1 = u2 * v0 - u0 * v2, n2 = u0 * v1 - u1 * v0; const l = Math.hypot(n0, n1, n2) || 1; n0 /= l; n1 /= l; n2 /= l;
          N[o] = n0; N[o + 1] = n1; N[o + 2] = n2;
          // how far into the rock it lies, against what is round it
          const q = j * ROW + k, dk = Math.max(2, Math.round(((0.62 + ARC[j] * 0.006) / ARC[j]) * NU)); let h = 0; for (const [y, x] of [[0, dk], [0, -dk], [7, 0], [-7, 0], [5, dk], [5, -dk], [-5, dk], [-5, -dk]]) h += R[id(j + y, k + x)];
          I[q * 4] = Math.max(0.35, Math.min(1.1, 1 - (R[q] - h / 8) * 1.3));
          // when the great drawing reaches it: from a few places, the sanctuary's first
          const p = [P[o], P[o + 1], P[o + 2]];
          I[q * 4 + 1] = Math.min(1.1, 0.04 + 0.62 * step01(150, 104, SS[j]) + 0.55 * Math.min(1, Math.max(0, 0.55 + 1.15 * fbm(p[0] * 0.11, p[1] * 0.11, p[2] * 0.11, 3)))) + (SS[j] < 86 ? 9 : 0);
          T[q * 2] *= LAPS; T[q * 2 + 1] *= LAPS;
          if (j < NS - 1 && k < NU) { const f = q + ROW; X[xi] = q; X[xi + 1] = f; X[xi + 2] = q + 1; X[xi + 3] = q + 1; X[xi + 4] = f; X[xi + 5] = f + 1; xi += 6; }
        }
        if (j % 6 === 5) await pause();
      }
      const ringOf = (s) => { let a = 0, b = NS - 1; while (b - a > 1) { const m = (a + b) >> 1; if (SS[m] <= s) a = m; else b = m; } return a + Math.max(0, Math.min(1, (s - SS[a]) / (SS[b] - SS[a]))); };
      const read = (A, n, f, u) => { u = ((u % 1) + 1) % 1 * NU; const j = Math.min(NS - 2, Math.floor(f)), t = f - j, k = Math.min(NU - 1, Math.floor(u)), w = u - k, o = (j * ROW + k) * n, e = o + ROW * n, out = []; for (let i = 0; i < Math.min(3, n); i += 1) out.push((A[o + i] * (1 - w) + A[o + n + i] * w) * (1 - t) + (A[e + i] * (1 - w) + A[e + n + i] * w) * t); return out; };
      const grid = (g, attrs, index) => { for (const [k, a, n] of attrs) g.setAttribute(k, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n)); g.setIndex(new THREE.BufferAttribute(index instanceof Uint32Array ? index : new Uint32Array(index), 1)); return g; };
      const wall = grid(new THREE.BufferGeometry(), [["position", P, 3], ["normal", N, 3], ["aI", I, 4], ["aM", T, 2]], X);
      await pause();
      // the light itself, seen in the dust: a few sheets of it under each crack
      const G = { P: [], C: [], X: [] };
      CRACKS.forEach((c, id_) => { const top = shape(c[0])[1] * 1.02, M_ = 28; for (let n = -2; n <= 2; n += 1) { const n0 = G.P.length / 3, a = heading(c[0]) + c[3]; for (let i = 0; i <= M_; i += 1) for (const y of [top, FLOOR]) { const [x, z] = crackAt(c, i / M_), o = n * c[4] * 1.3; G.P.push(x + Math.cos(a) * o + SUN[0] * -y, y, z - Math.sin(a) * o + SUN[2] * -y); G.C.push(i / M_, y, id_, n); if (i < M_ && y === top) { const m = n0 + i * 2; G.X.push(m, m + 1, m + 2, m + 2, m + 1, m + 3); } } } });
      const beams = grid(new THREE.BufferGeometry(), [["position", G.P, 3], ["aC", G.C, 4]], G.X);
      // the drawings, in the order they are met: at the eye's height, with small ones and hands between and big ones overhead
      const D = { P: [], N: [], I: [], Q: [], A: [], B: [], X: [] }, BODY = [0, 11, 1, 8, 10, 0, 3, 11, 5], MARK = [9, 7, 4, 9, 6, 8, 9, 7, 9], OLD = [11, 0, 11, 3, 1, 11, 0];
      const BEASTS = [0, 5, 3, 8, 10, 4, 11, 2, 7, 12, 1, 9, 15, 13, 14, 6], FOLK = [16, 17, 18, 19], SMALL = [20, 13, 21, 4, 17, 10, 6, 16, 2, 15, 18, 12, 23, 14, 19, 11, 1, 3, 22, 9];
      const spots = []; state.spots = spots;
      for (let id_ = 0; id_ < DRAWINGS; id_ += 1) {
        const s = 3 + (END - 14) * (((id_ + 0.6 * rnd(id_, 5)) / DRAWINGS) ** 1.12), sideR = id_ % 2 ? 1 : -1, kindOf = id_ % 4 < 2 ? 0 : id_ % 8 < 6 ? 1 : 2; // 0 at the eye, 1 small, 2 overhead
        const [w, up] = shape(s), how = 0.12 + 3.2 * step01(6, 150, s) ** 1.05, prim = how < 0.42, far = (s - 2) / END;
        const small = kindOf === 1, top = kindOf === 2 && w > 2.4, pick = Math.floor(rnd(id_, 11) * 97);
        let cell = small ? SMALL[(id_ >> 2) % SMALL.length] : id_ % 7 === 3 ? FOLK[pick % 4] : BEASTS[(id_ * 7 + (id_ >> 3)) % 16];
        if (prim && id_ % 5 !== 2) cell = [24, 20, 26, 25, 30, 21, 24, 27, 28, 26, 20, 29, 31, 24][id_ % 14];
        const hand = cell === 20 || cell === 21, thin = cell >= 16 && cell <= 19;
        const size = (hand ? 0.42 + 0.12 * rnd(id_, 7) : prim ? 0.8 + 0.5 * rnd(id_, 7) : small ? 0.6 + 0.25 * rnd(id_, 7) : 1.35 + 0.55 * rnd(id_, 7)) * Math.max(0.7, Math.min(hand ? 2.2 : 3.5, w / 4)) * (prim && !hand ? 1.15 : 1);
        const f = ringOf(s), arc = ARC[Math.floor(f)], want = Math.min(up * 0.62, FLOOR + 0.75 + size * 0.5 + (top ? 0.52 * w : small ? (id_ % 3 ? 0.34 * w * rnd(id_, 6) : 0) : 0.10 * w * rnd(id_, 6)));
        let u = 0.5;
        { let best = 99; for (let k = 6; k < NU / 2 - 4; k += 1) { const v = sideR > 0 ? k / NU : 1 - k / NU, y = read(P, 3, f, v)[1], d = Math.abs(y - want) + (y < FLOOR + 0.5 ? 99 : 0); if (d < best) { best = d; u = v; } } }
        const flip = !hand && rnd(id_, 8) > 0.5 ? -1 : 1, turn = (rnd(id_, 9) - 0.5) * (small ? 0.3 : 0.12), Mq = size > 3 ? 44 : size > 1 ? 28 : 12, n0 = D.P.length / 3, kind = [0, 1, 2, 3, 4, 5, 0, 2, 1][(id_ * 4 + (id_ >> 2)) % 9], pal = (id_ * 5 + 2 * (id_ >> 3)) % 9;
        const ink0 = how < 0.9 ? OLD[id_ % 7] : BODY[pal];
        spots.push({ s, p: read(P, 3, f, u), how });
        for (let j = 0; j <= Mq; j += 1) for (let i = 0; i <= Mq; i += 1) {
          const a = i / Mq - 0.5, b = j / Mq - 0.5, x = (a * Math.cos(turn) - b * Math.sin(turn)) * size * 1.12, y = (a * Math.sin(turn) + b * Math.cos(turn)) * size * 1.12;
          const ds = -sideR * x, du = (sideR * y) / arc, g = ringOf(s + ds), v = u + du;
          D.P.push(...read(P, 3, g, v)); D.N.push(...read(N, 3, g, v)); D.I.push(read(I, 4, g, v)[0], 0, 0, 0); D.Q.push(a * 1.12 * flip, b * 1.12); D.A.push(id_, cell, thin ? (kind % 2 ? 5 : 0) : kind, size); D.B.push(ink0, MARK[pal], how);
          if (i < Mq && j < Mq) { const q = n0 + j * (Mq + 1) + i, e = q + Mq + 1; D.X.push(q, e, q + 1, q + 1, e, e + 1); }
        }
        await pause();
      }
      const draw = grid(new THREE.BufferGeometry(), [["position", D.P, 3], ["normal", D.N, 3], ["aI", D.I, 4], ["aQ", D.Q, 2], ["aA", D.A, 4], ["aB", D.B, 3]], D.X);
      // the time spent on the way: quickly in at the mouth and through the narrows, slowly in the chambers
      const pace = [0]; for (let s = -3.4; s < END - 21; s += 0.1) pace.push(pace[pace.length - 1] + (s < 2 ? 0.62 : 0.55 + 0.035 * along(s, 1)));
      state.where = (t) => { const v = Math.max(0, Math.min(1, t)) * pace[pace.length - 1]; let a = 0, b = pace.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (pace[m] <= v) a = m; else b = m; } return -3.4 + 0.1 * (a + (v - pace[a]) / Math.max(1e-6, pace[b] - pace[a])); };
      [own.uRock.value, own.uRockN.value, own.uShapes.value] = await pics;
      state.dancer = await dancer; if (state.dancer) own.uShade.value = state.dancer.texture;
      const uniforms = { ...U, ...own };
      const side = Math.min(window.screen.width, window.screen.height) < 600 ? 2048 : 3072;
      const rt = new THREE.WebGLRenderTarget(side, side, { count: 3, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
      [own.uBig.value, own.uFull.value, own.uWho.value] = rt.textures;
      const flat = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), one = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U }, depthTest: false, vertexShader: "out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: `#define FRAG\n${PRELUDE.replace("varying vec2 vUv;", "in vec2 vUv;")}${GLSL}${GREAT_FS}` });
      const card = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), one); card.frustumCulled = false; flat.add(card);
      state.strip = 0;
      state.bake = (renderer) => { // a strip a frame, long before it is needed
        const n = 12, auto = renderer.autoClear; renderer.autoClear = false; rt.scissorTest = true; rt.scissor.set(0, Math.floor((state.strip * side) / n), side, Math.ceil(side / n));
        for (const x of rt.textures) x.generateMipmaps = state.strip === n - 1;
        renderer.setRenderTarget(rt); renderer.render(flat, cam); renderer.autoClear = auto; state.strip += 1;
        if (state.strip === n) { state.bake = null; one.dispose(); }
      };
      const pass = (vs, fs) => ({ uniforms, vertexShader: `${HEAD}${GLSL}${CLIP}${vs}`, fragmentShader: `#define FRAG\n${HEAD}${GLSL}${fs}` });
      const mesh = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m); };
      const rockMat = new THREE.ShaderMaterial({ ...pass("attribute vec4 aI; attribute vec2 aM; varying vec3 vP, vN; varying vec4 vI; varying vec2 vM; void main() { vM = aM; vP = position; vN = normal; vI = aI; gl_Position = clip(position); }", WALL_FS), side: THREE.DoubleSide });
      mesh(wall, rockMat, 1);
      mesh(beams, new THREE.ShaderMaterial({ ...pass("attribute vec4 aC; varying vec3 vP; varying vec4 vC; void main() { vP = position; vC = aC; gl_Position = clip(position); }", `varying vec3 vP; varying vec4 vC; void main() {
        float d = length(vP - uEye), t = vC.x, wisp = 0.35 + 0.9 * noise2(vec2(t * 9.0 + vC.z * 7.0 + vC.w * 3.0, vP.y * 0.07 + uTime * 0.03)) * (0.5 + noise2(vec2(t * 34.0 + vC.z, vP.y * 0.11 - uTime * 0.05)));
        float a = smoothstep(0.0, 0.22, t) * smoothstep(1.0, 0.78, t) * wisp * smoothstep(1.2, 6.0, d) * exp(-d / 70.0) * smoothstep(${(FLOOR - 0.1).toFixed(2)}, ${(FLOOR + 1.6).toFixed(2)}, vP.y);
        gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * a * uShaft * 0.115 * (1.0 - 0.18 * vC.w * vC.w), 1.0); }`), side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 3);
      mesh(draw, new THREE.ShaderMaterial({ ...pass("attribute vec4 aI, aA; attribute vec2 aQ; attribute vec3 aB; varying vec3 vP, vN; varying vec4 vI; varying vec2 vQ; flat varying vec4 vA; flat varying vec3 vB; void main() { vP = position; vN = normal; vI = aI; vQ = aQ; vA = aA; vB = aB; gl_Position = clip(position + normalize(uEye - position) * (0.05 + 0.035 * length(uEye - position))); }", DRAW_FS), side: THREE.DoubleSide, transparent: true, depthWrite: false }), 2);
      state.near = (s) => { const a = Math.floor(ringOf(s - 24)), b = Math.ceil(ringOf(s + 85)); wall.setDrawRange(a * NU * 6, (b - a) * NU * 6); };
      state.ready = true;
    })().catch((e) => console.error("cave", e));
  },
  frame(_, U, L, sec, state, renderer) {
    const own = state.own, live = U.uLive.value, prog = U.uProg.value, ear = own.uEar.value;
    if (!own || !state.ready) return;
    if (state.bake) state.bake(renderer);
    const four = own.uFour.value; for (let k = 0; k < 4; k += 1) four.setComponent(k, (ear0(own, k) + ear0(own, k + 4) + ear0(own, k + 8)) / 3);
    for (let b = 0; b < 24; b += 1) { // each channel against its own last few seconds
      const v = spectrum.values[b] || 0, k = Math.min(1, sec / 3.5);
      state.hi[b] = Math.max(v, state.hi[b] + (v - state.hi[b]) * k); state.lo[b] = Math.min(v, state.lo[b] + (v - state.lo[b]) * k);
      const x = Math.max(0, Math.min(1, (v - state.lo[b]) / Math.max(0.09, state.hi[b] - state.lo[b]))), goal = x * x * (3 - 2 * x) * live;
      ear[b] += (goal - ear[b]) * (1 - Math.exp(-sec / (goal > ear[b] ? 0.07 : 0.28)));
    }
    const w = own.uWave.value;
    for (let i = 0; i < 4; i += 1) w[i] += sec;
    if (L.beat && live > 0.5) { state.next = ((state.next ?? -1) + 1) % 4; w[state.next] = 0; }
    // the dance, on a beat clock that never jumps
    const beatLen = Math.max(0.25, L.beatLen || 0.43), jump = state.last === undefined || Math.abs(prog - state.last) > 0.01; state.last = prog;
    if (jump) { state.from = Math.round(prog * 660); state.prog = prog; }
    if (state.b === undefined || Math.abs(U.uBeats.value - state.b) > 3) state.b = U.uBeats.value;
    state.b += (sec / beatLen) * live; state.b += (U.uBeats.value - state.b) * (1 - Math.exp(-sec * 5));
    state.prog += (prog - state.prog) * (1 - Math.exp(-sec * 1.5));
    const b = state.b + state.from, soft = (k, v, s) => (state[k] = (state[k] ?? v) + (v - (state[k] ?? v)) * (1 - Math.exp(-sec / s)));
    const amp = soft("amp", live * (0.05 + 0.2 * U.uHeat.value) * (1 - 0.75 * U.uCalm.value) * U.uMotion.value, 1.4);
    const hop = amp * Math.sin(Math.PI * b) ** 2 * (1 + 0.35 * Math.sin((Math.PI * b) / 4) ** 2), side = Math.sin(Math.PI * b), t = U.uTime.value;
    // on through the cave: across the way a little, looking to one wall and then the other, wider in the wide places
    const s = state.where(Math.min(1, state.prog / 0.97)), wide = along(s, 1), room = step01(3.4, 9, wide), in_ = step01(0, 9, s);
    const right = Math.sin((b * TAU) / 90) * (0.14 * Math.min(wide, 4) + 2.4 * room) * in_ + amp * 0.75 * side, eye = own.uEye.value.set(...place(s + 0.35 * Math.sin((b * TAU) / 64) * in_, right, -0.04 + hop + 0.012 * Math.sin(t * 1.1)));
    const turn = (0.10 + 0.85 * room * in_) * Math.sin((b * TAU) / 112 + 0.6) + 0.12 * Math.sin((b * TAU) / 43) * in_, yaw = heading(s + 2.5) - turn + amp * 0.35 * side;
    const pitch = 0.03 + 0.06 * room + 0.06 * Math.sin((b * TAU) / 58) * in_ - amp * 0.22 * Math.cos(TAU * b);
    state.e.set(pitch, yaw + Math.PI, -amp * 0.22 * side);
    own.uCam.value.setFromMatrix4(state.m.makeRotationFromEuler(state.e));
    // the fire nobody sees: behind them, low, to one side, so the shadow dances where they look
    const flick = 0.5 + 0.22 * Math.sin(t * 5.3 + Math.sin(t * 2.1) * 2) + 0.16 * Math.sin(t * 8.9 + 1.3) + 0.12 * Math.sin(t * 3.1), off = turn * 0.95 + 0.34 * Math.sin((b * TAU) / 90 + 1);
    const REACH = 2.7 + 1.7 * room, back = s - REACH * Math.cos(off), over = right - REACH * Math.sin(off), lim = 0.72 * (back < 0 ? 5 : along(back, 1)), f = place(back, Math.max(-lim, Math.min(lim, over)), FLOOR + 1.0 - 0.45 * room);
    own.uFire.value.set(f[0] + 0.02 * (flick - 0.5), f[1] + 0.03 * Math.sin(t * 6.1), f[2] + 0.02 * Math.sin(t * 7.3));
    const big = soft("big", Math.max(3.2, 0.5 * wide + 0.5 * along(s + 7, 1)), 1.2); own.uWide.value = big;
    own.uShaft.value = (0.75 + 0.35 * U.uPad.value + 0.25 * own.uFour.value.z) * (0.55 + 0.45 * live);
    CRACKS.map((c, k) => [Math.abs(c[0] - s - 6), k]).sort((x, y) => x[0] - y[0]).slice(0, LIT).forEach(([far, k], i) => { const c = CRACKS[k], [x, , z] = place(c[0], c[1], 0), a = heading(c[0]) + c[3]; own.uCrackA.value[i].set(x, z, Math.sin(a), Math.cos(a)); own.uCrackB.value[i].set(c[2], c[4], c[0], step01(75, 50, far)); });
    own.uFlame.value = (0.80 + 0.1 * flick + soft("warm", 0.22 * U.uBass.value * live, 0.25)) * 1.5 * (Math.max(2.6, 0.42 * big * big) + 0.62 * big * big);
    own.uFireCol.value.set(1, 0.78 - 0.15 * step01(-2, 6, s), 0.52 - 0.20 * step01(-2, 6, s)); // the evening sun, then the fire
    if (state.dancer) {
      const since = L.sinceKick == null ? 9 : L.sinceKick;
      state.dancer.update(b, eye, heading(s + 0.8) - turn * 0.6, FLOOR, hop - 0.02, Math.exp(-since / 0.16) * live, soft("heat", U.uHeat.value * live, 2), sec, soft("still", 1 - live, 0.7));
      state.dancer.render(renderer, own.uFire.value, eye, FLOOR); own.uShadeAt.value.copy(state.dancer.matrix); own.uShadeK.value.set(state.dancer.near, state.dancer.wide);
    }
    state.near(s);
    // the paintings: what has been passed is there, and half of what is to come; the rest is painted as they get to it, one every two beats
    const paint = own.uPaint.value;
    if (jump) state.spots.forEach((d, id) => { paint[id] = d.s < s + 6 || rnd(id, 13) < 0.45 ? 1 : 0; state.due = b; });
    else if (live > 0.5 && b > state.due) {
      const id = state.spots.findIndex((d, k) => paint[k] === 0 && d.s < s + 24);
      if (id >= 0) { paint[id] = 1e-4; state.due = b + 2; }
    }
    for (let id = 0; id < DRAWINGS; id += 1) if (paint[id] > 0 && paint[id] < 1) paint[id] = Math.min(1, paint[id] + (sec / (beatLen * 6)) * live);
    own.uWhole.value = step01(0.52, 0.985, prog);
  },
  fs: /* glsl */ `vec3 scene(vec2 p) { return vec3(0.012, 0.007, 0.004); }`,
};
