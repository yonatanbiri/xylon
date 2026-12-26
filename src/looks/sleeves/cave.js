import { PRELUDE } from "../sleeves.js";
import { spectrum } from "../../core/spectrum.js";
import { createShade, SHADE, FIGURES } from "./dancer.js";

// Cave (Mystica, "Ever Rest", and the ground "Age of Innocence" plays on): someone dancing in one gigantic painted
// cave, seen through their eyes. The only opening is a round one, high over the middle: its light falls straight down
// in one shaft, onto a round pool on the floor, and everything else is lit by that pool. They dance in the very
// middle of it, and on the rock they face stands their own shadow, thrown by the light at their back (dancer.js: a real
// body, real dances). It opens in the dark, and the light and the shadow come up. From the first
// seconds the paintings move on before their eyes: finger marks, outlines, animals in one colour, lines inside them, geometries;
// within the first minute one great drawing covers all of it, and then it redraws itself, line by line, into another
// great drawing, and that into a third. At the end they walk up to a wall, and the drawing draws back from it. There the
// others come, one shadow after another ("Age of Innocence"); and at the last they all dance up to the rock, and as each
// one touches it, it stops and stays, cut into it: the oldest engravings there are.
// The pigments are the sleeve's colours, measured one by one (INK below). The rock is a scan (Poly Haven, CC0),
// the animals are PhyloPic's (CC0), the people, hands, fish and lizard are drawn in analysis/cave-bake.py.
// The view is the dancer's own head as recorded: it jumps when they jump, and nothing is added to it.
// On the wall of the others the light leaps on every kick and the dark between grows through the track, until the cave is lit like a
// techno club: one white flash a kick, pitch black between; when the kick stops, the warm light comes back.
// On the music: the kick sends a gleam from the light out through the painted lines;
// each drawing, and each depth of the great one, is lit by one of the 24 channels; the shaft, its pool and the light on the walls are one light, and swell together.
const FLOOR = -1.7, NU = 400, ROUND = 800, SPOTS = 28, GENS = 5, DRAWINGS = SPOTS * GENS, TAU = Math.PI * 2;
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
// the cave: its middle, how wide, how high, the round opening over it; how high over the floor its light seems to stand
const CZ = 38, RAD = 29, TOP = 33, HOLE = 4.3, LAPS = 6, LAMP = FLOOR + 0.8, FOOT = 0.55; // FOOT: how soon the wall turns into the floor (a wide curve would draw every shadow's legs out long)
const WALL = Math.PI / 2; // which way from the middle the wall lies that they come to at the end
const around = (a, r, y) => [Math.sin(a) * r, y, CZ - Math.cos(a) * r];
const plan = (a) => RAD * (1 + 0.34 * fbm(Math.sin(a) * 1.3 + 5, 2, Math.cos(a) * 1.3, 3)); // how far the wall is, that way
// how far the rock stands back: broad, quiet swellings, a few long ledges; the floor nearly even
const swell = (x, y, z, floor) => (floor ? 0.30 * fbm(x * 0.22, 0, z * 0.22, 3) : 5.2 * fbm(x * 0.062 + 3, y * 0.075, z * 0.062, 3) + 1.15 * fbm(x * 0.21 + 9, y * 0.30, z * 0.21, 3) + 0.22 * fbm(x * 0.8, y * 0.8 + 4, z * 0.8, 2));

const GLSL = /* glsl */ `
uniform vec3 uEye, uFire, uFireCol; uniform mat3 uCam; uniform mat4 uShadeAt; uniform sampler2D uShade; uniform float uFlame, uWide, uShaft, uDust, uEar[24], uWave[4]; uniform vec2 uShadeK; uniform vec3 uFlare; uniform float uBlack, uClear, uStage, uReveal, uBare;
const vec3 INK[12] = vec3[12](vec3(0.145,0.086,0.039), vec3(0.314,0.188,0.082), vec3(0.412,0.302,0.133), vec3(0.580,0.388,0.137), vec3(0.647,0.596,0.180), vec3(0.412,0.365,0.333),
  vec3(0.651,0.627,0.604), vec3(0.671,0.792,0.345), vec3(0.773,0.455,0.149), vec3(0.867,0.859,0.843), vec3(0.298,0.184,0.322), vec3(0.553,0.300,0.200));
vec3 ink(float k) { vec3 c = INK[int(clamp(k + 0.5, 0.0, 11.0))]; return c * c * (0.3 + 0.7 * c); } // to light
#ifdef FRAG
// the dancer between the light and the rock: the further the rock is behind them, the softer the edge
float shadow(vec3 p) {
  vec4 c = uShadeAt * vec4(p, 1.0); if (c.w < 0.2) return 1.0;
  vec2 q = c.xy / c.w * 0.5 + 0.5; vec2 e = min(q, 1.0 - q); if (min(e.x, e.y) < 0.0) return 1.0;
  float far = length(p - uFire), near = uShadeK.x, soft = 0.034 * max(far - near, 0.03) / (near * far) / uShadeK.y, lod = max(0.0, log2(soft * ${SHADE.toFixed(1)}));
  if (uStage > 0.0) { vec2 m = textureLod(uShade, q, max(0.0, log2(soft * ${SHADE.toFixed(1)}) + 0.5)).rg; if (m.r > 0.02) near = m.g / m.r; soft = 0.012 * max(far - near, 0.03) / (near * far) / uShadeK.y; lod = max(0.0, log2(soft * ${SHADE.toFixed(1)})); } // many, at many distances: each has its own edge
  vec2 o = vec2(0.31, 0.12) * soft; // four looks into the picture, so the soft copies leave no steps
  vec2 w = vec2(-o.y, o.x); o.y *= 2.0; w.y *= 2.0; vec2 a = (textureLod(uShade, q + o, lod).rg + textureLod(uShade, q - o, lod).rg + textureLod(uShade, q + w, lod).rg + textureLod(uShade, q - w, lod).rg) * 0.25; // the picture is twice as wide as high
  return 1.0 - min(1.0, a.r) * smoothstep(0.02, 0.10, far - a.g / max(a.r, 1e-3)) * smoothstep(0.0, 0.04, min(e.x, e.y)) * uReveal;
}
uniform sampler2D uRock, uRockN;
struct Rock { vec3 base, n; float cav; };
// a scan laid over the rock without ever repeating: every few steps it is taken from another part of itself, and the parts melt together
vec3 lay(sampler2D t, vec2 q, float often) {
  vec2 dx = dFdx(q), dy = dFdy(q); float k = noise2(q * often + 3.7) * 9.0, i = floor(k), f = k - i;
  vec3 a = textureGrad(t, q + sin(vec2(3.0, 7.0) * i) * 4.0, dx, dy).rgb, b = textureGrad(t, q + sin(vec2(3.0, 7.0) * (i + 1.0)) * 4.0, dx, dy).rgb;
  return mix(a, b, smoothstep(0.25, 0.75, f + 0.35 * (b.b - a.b)));
}
// worn limestone: the large hollows from one scan, the skin of it from another
Rock rock(vec3 p, vec3 n) {
  vec3 w = pow(abs(n), vec3(5.0)); w /= w.x + w.y + w.z; w = max(w - 0.04, 0.0); w /= w.x + w.y + w.z;
  vec3 bend = vec3(noise3(p * 0.21), noise3(p * 0.21 + 31.0), noise3(p * 0.21 + 57.0)) * 2.2, near = vec3(0.0), far = vec3(0.0), v, u; vec3 e = vec3(0.0), g = vec3(0.0); const float S = 0.31, B = 0.105;
  if (w.x > 0.0) { v = lay(uRock, p.zy * S + 0.13, 0.55); u = lay(uRockN, (p.zy + bend.xy) * B, 0.8); near += v * w.x; far += u * w.x; e += vec3(0.0, v.g - 0.5, v.r - 0.5) * w.x; g += vec3(0.0, u.g - 0.5, u.r - 0.5) * w.x; }
  if (w.y > 0.0) { v = lay(uRock, p.xz * S + 0.41, 0.55); u = lay(uRockN, (p.xz + bend.yz) * B, 0.8); near += v * w.y; far += u * w.y; e += vec3(v.r - 0.5, 0.0, v.g - 0.5) * w.y; g += vec3(u.r - 0.5, 0.0, u.g - 0.5) * w.y; }
  if (w.z > 0.0) { v = lay(uRock, p.xy * S + 0.77, 0.55); u = lay(uRockN, (p.xy + bend.xz) * B, 0.8); near += v * w.z; far += u * w.z; e += vec3(v.r - 0.5, v.g - 0.5, 0.0) * w.z; g += vec3(u.r - 0.5, u.g - 0.5, 0.0) * w.z; }
  Rock r; float tone = clamp(1.0 + 1.25 * (near.b - 0.5) + 1.1 * (far.b - 0.5), 0.25, 1.9), flat_ = smoothstep(0.6, 0.9, n.y);
  r.base = vec3(0.37, 0.245, 0.150) * tone; r.cav = clamp(0.86 + 0.9 * (near.b - 0.5) + 0.9 * (far.b - 0.5), 0.35, 1.0);
  r.n = normalize(n + mix(1.0, 0.45, flat_) * e + mix(1.7, 0.6, flat_) * g);
  if (uBare <= 0.0) return r; // under the great drawings none of what follows is seen
  Rock plain = r;
  // what water has left: iron in broad patches, pale lime and dark manganese run down it in long veils, and the beds it was laid down in
  float veil = noise3(p * vec3(1.15, 0.09, 1.15)), run = noise3(p * vec3(2.6, 0.13, 2.6) + 17.0), iron = noise3(p * 0.19 + 5.0) * 0.65 + 0.35 * noise3(p * 0.71 + 11.0), bed = noise3(vec3(p.x * 0.10, p.y * 1.9 + 1.4 * bend.x, p.z * 0.10)), wall_ = 1.0 - flat_;
  r.base = mix(r.base, r.base * vec3(1.16, 0.80, 0.56), smoothstep(0.46, 0.76, iron) * 0.75);
  r.base = mix(r.base, vec3(0.50, 0.41, 0.29) * (0.45 + 0.55 * tone), smoothstep(0.58, 0.86, veil + 0.35 * (near.b - 0.5) + 0.25 * (far.b - 0.5)) * wall_ * 0.62 * (0.5 + 0.5 * run));
  r.base *= 1.0 - wall_ * 0.42 * smoothstep(0.62, 0.86, run - 0.4 * (near.b - 0.5)) * smoothstep(0.35, 0.65, noise3(p * vec3(0.5, 0.05, 0.5) + 41.0));
  r.base *= 1.0 - wall_ * 0.16 * smoothstep(0.55, 0.75, bed);
  // and its body: hollows worn by water, one beside another with an edge between them, and the ledges the beds leave
  float a_ = noise3((p + bend * 0.6) * vec3(0.42, 0.55, 0.42) + 71.0), b_ = noise3((p + bend * 0.4) * vec3(1.05, 1.5, 1.05) + 83.0), high = (0.55 * sqrt((2.0 * a_ - 1.0) * (2.0 * a_ - 1.0) + 0.012) + 0.16 * sqrt((2.0 * b_ - 1.0) * (2.0 * b_ - 1.0) + 0.03) + 0.07 * bed) * wall_;
  vec3 px = dFdx(p), py = dFdy(p), c1 = cross(py, n), c2 = cross(n, px); float det = dot(px, c1); vec3 slope = (dFdx(high) * c1 + dFdy(high) * c2) * sign(det) / max(abs(det), 1e-9); slope /= 1.0 + length(slope) * 1.1;
  r.n = normalize(r.n - 0.85 * slope); r.cav *= mix(1.0, 0.62 + 0.55 * smoothstep(0.02, 0.42, high), wall_); r.base *= mix(1.0, 0.80 + 0.26 * smoothstep(0.0, 0.45, high), wall_);
  r.base = mix(plain.base, r.base, uBare); r.n = normalize(mix(plain.n, r.n, uBare)); r.cav = mix(plain.cav, r.cav, uBare);
  return r;
}
// the light from the one round opening: a point's place across the shaft, and what lands there
vec2 across(vec3 p) { return p.xz - vec2(0.0, ${CZ.toFixed(1)}); }
float fallen(vec3 p) { vec2 q = across(p); return smoothstep(${(HOLE + 0.12).toFixed(2)}, ${(HOLE - 0.3).toFixed(2)}, length(q)); }
float shaft(vec3 p) { // how much of the lit air lies between the eye and the rock
  vec2 a = across(uEye), d = across(p) - a; float A = dot(d, d), B = dot(a, d), C = dot(a, a) - ${(HOLE * HOLE).toFixed(3)}, D = B * B - A * C; if (D <= 0.0) return 0.0; float core = D / (A * ${(HOLE * HOLE).toFixed(3)});
  D = sqrt(D); float t0 = clamp((-B - D) / A, 0.0, 1.0), t1 = clamp((-B + D) / A, 0.0, 1.0), l = length(p - uEye); vec3 m = mix(uEye, p, 0.5 * (t0 + t1));
  float dust = 0.72 + 0.56 * noise3(vec3(m.xz * 0.55, m.y * 0.16) + vec3(0.0, 0.0, uDust * 0.11)); return 0.95 * mix(1.0, 0.34, smoothstep(${(HOLE + 0.4).toFixed(2)}, ${(HOLE - 2.2).toFixed(2)}, length(a))) * smoothstep(0.0, 0.10, core) * (t1 - t0) * l * dust * (0.62 + 0.38 * smoothstep(-2.0, 26.0, m.y)) * smoothstep(0.0, 2.5, l);
}
vec3 lit(vec3 base, vec3 p, vec3 n, vec3 g, float ao, float cav, float gloss, float lifted) {
  vec3 L = uFire - p; float d2 = dot(L, L); L /= sqrt(d2);
  float nl = max(dot(n, L), 0.0) * smoothstep(-0.15, 0.25, dot(g, L)), sh = mix(mix(0.05, 0.02, uStage), 1.0, max(shadow(p), lifted));
  vec3 V = normalize(uEye - p), H = normalize(L + V);
  vec3 fire = uFireCol * uFlame / (max(2.6, 0.42 * uWide * uWide) + d2) * mix(1.0, 0.22, smoothstep(0.12, 0.95, p.y / max(uWide, 6.0)) * smoothstep(5.0, 12.0, uWide)); // the heights stay dark
  // on the wall of the many (uStage) the light falls between the kicks and leaps on each (uFlare.x): strongest straight ahead and near the floor, where it comes
  // from. The two grow apart through the track (uFlare.y): at first a wall that brightens, at the end all but darkness, and a blaze. What comes from every side
  // does not leap with it, so the shadows are pale between kicks and deep on them. With no kick for a while (uFlare.z) it burns steadily
  float mid = pow(max(0.0, dot(normalize(p.xz - uFire.xz), -normalize(uCam[2].xz))), 14.0) * exp(-max(0.0, p.y + 1.5) * 0.10), deep = uFlare.y;
  float burst = mix(1.0, mix(mix(0.78, 0.16, deep) + uFlare.x * (mix(0.26, 0.74, deep) + mix(0.40, 1.45, deep) * mid), 1.0, uFlare.z), uStage), round_ = mix(1.0, mix(mix(0.90, 0.34, deep) - 0.12 * uFlare.x, 0.75, uFlare.z), uStage); fire *= burst;
  float k = ao * mix(0.55, 1.0, cav);
  float sun = fallen(p) * uShaft; vec3 b = uFire - p; float b2 = dot(b, b); // what the pool sends round the cave comes from every side
  vec3 day = vec3(0.034, 0.029, 0.026) * (0.35 + 0.65 * uReveal) + vec3(1.0, 0.88, 0.68) * sun * 1.9 * (max(n.y, 0.0) + 0.04) + vec3(1.0, 0.74, 0.46) * uShaft * 24.0 / (150.0 + b2);
  return base * (fire * (nl * sh * mix(0.6, 1.0, cav) + (0.11 + 0.05 * smoothstep(5.0, 14.0, uWide)) * k * mix(0.6, 1.0, sh) * round_ / burst) + day * k * round_) + fire * gloss * pow(max(dot(n, H), 0.0), 26.0) * sh * nl * 0.09;
}
vec3 airy(vec3 c, vec3 p) { return mix(c, vec3(0.115, 0.066, 0.034), 1.0 - exp(-length(p - uEye) / 150.0)) + vec3(1.0, 0.80, 0.54) * shaft(p) * uShaft * 0.021; } // the air of a very large place
float line(float d, float w, float px) { return smoothstep(w + px * 0.75, w - px * 0.75, d) * min(1.0, 2.2 * w / px); }
float gleam(vec3 p) { float far = length(p - uFire) * min(1.0, 6.0 / uWide), g = 0.0; for (int i = 0; i < 4; i++) g += exp(-pow((far - 4.0 - uWave[i] * 15.0) / 1.1, 2.0)) * exp(-uWave[i] * 2.2); return g * uLive; }
vec3 show(vec3 c) { return pow(aces(c * 0.92 * uBlack), vec3(0.4545)); } // (uBlack: in the club, how much of anything is seen at all)
#endif
`;
const CLIP = /* glsl */ `
vec4 clip(vec3 at) { vec3 v = (at - uEye) * uCam; float s = 1.16 * uZoom * min(uRes.x, uRes.y), w = -v.z; return vec4(v.x * s / uRes.x, v.y * s / uRes.y, w * ((w - 0.05) / 120.0 * 2.0 - 1.0), w); }
`;
const HEAD = PRELUDE.replace("varying vec2 vUv;", "");

const WALL_FS = /* glsl */ `
varying vec3 vP, vN; varying vec4 vI; varying vec2 vM; uniform float uWhole, uFlow; uniform sampler2D uCut; uniform mat4 uCutAt; uniform vec4 uFig[${FIGURES}]; uniform float uCutOn; uniform sampler2D uBig, uFull, uWho, uFull2, uWho2; uniform vec4 uFour; uniform float uTurn, uInto;
// the last of them on the way to the next track (Breathe): the lines cut into the chest become the dark cracks between the pale blue plates of a
// robot's skin (sunshine/world.js, SKINS). q: metres; x how deep in a crack, y a plate's own number, z its lit rim
vec3 plates(vec2 q) {
  vec2 p = q / 0.105; p += 0.5 * vec2(noise2(p * 0.8), noise2(p * 0.8 + 5.0)); vec2 c = floor(p), f = fract(p); float a = 8.0, b = 8.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), r = g + 0.1 + 0.8 * hash22(c + g + 3.0) - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = hash21(c + g + 9.0); } else if (d < b) b = d; }
  float e = sqrt(b) - sqrt(a), w = 0.05 + 0.09 * noise2(p * 1.7 + 9.0), s = fwidth(e) + 0.004; return vec3(1.0 - smoothstep(w - s, w + s, e), id, smoothstep(w + 0.05, w + 0.24, e));
}
// a figure cut into the rock: x how deep here, y how much of it is worked at all, z its edge; q from its own middle, in metres
float cutAt(vec2 q, out vec2 uv) { uv = q * 0.5 + 0.5; return texture2D(uCut, uv).r; }
float sdAt(vec3 p) { vec4 c = uCutAt * vec4(p, 1.0); return texture2D(uCut, c.xy / c.w * 0.5 + 0.5).r; }
float groove(float d, float w) { return smoothstep(w, w * 0.35, abs(d)); }
float deep(float sd, vec2 m, float kind, float age, float rough) { // its own marks: rings of its outline, zigzags, lozenges, pits, waves
  float w = 0.0115, d = groove(sd + rough * 0.010, 0.019) * smoothstep(0.0, 0.25, age * 3.4 - 0.05 - abs(atan(m.x, -m.y)) / 3.1416), in_ = smoothstep(-0.030, -0.040, sd), line_ = 0.0; if (in_ <= 0.0) return d;
  m += rough * 0.012;
  if (kind < 0.5) line_ = groove((fract(-sd / 0.046 + 0.2) - 0.5) * 0.046, w);
  else if (kind < 1.5) { float y = m.y / 0.085, z = abs(fract(m.x / 0.075) - 0.5) * 0.9; line_ = groove((fract(y - z) - 0.5) * 0.085 * 0.72, w); }
  else if (kind < 2.5) { vec2 u = vec2(m.x + m.y, m.x - m.y) / 0.115; line_ = max(groove((fract(u.x) - 0.5) * 0.081, w * 0.85), groove((fract(u.y) - 0.5) * 0.081, w * 0.85)); }
  else if (kind < 3.5) { vec2 g = m / 0.062; g.x += 0.5 * mod(floor(g.y), 2.0); line_ = smoothstep(0.021, 0.010, length(fract(g) - 0.5) * 0.062); }
  else line_ = groove((fract((m.x + 0.022 * sin(m.y * 38.0)) / 0.058) - 0.5) * 0.058, w);
  return max(d, line_ * in_ * smoothstep(0.0, 0.35, age * 4.2 - 0.30 - (m.y + 0.9) * 0.62));
}
void main() {
  vec3 g = normalize(vN); Rock r = rock(vP, g);
  float wide_ = smoothstep(5.0, 14.0, uWide), big = mix(0.6 * noise3(vP * 0.8) + 0.3 * noise3(vP * 1.9 + 7.0) + 0.05, 0.40 * noise3(vP * vec3(0.12, 0.5, 0.12)) + 0.3 * noise3(vP * 0.33 + 7.0) + 0.2 * noise3(vP * 0.8) + 0.10, wide_), fine = noise3(vP * 9.0);
  vec3 base = r.base * mix(vec3(0.62, 0.46, 0.29), vec3(0.88, 0.68, 0.44), smoothstep(0.25, 0.68, big));
  base = mix(base, base * vec3(0.86, 0.80, 0.74), smoothstep(-0.9, -1.5, vP.y)); // the floor, trodden dark
  vec3 glow = vec3(0.0), skin = vec3(0.0); float lifted = 0.0, robot = 0.0;
  if (uCutOn > 0.5 && vP.x > 0.0 && vP.y < 8.0) {
    vec4 c4 = uCutAt * vec4(vP, 1.0); vec2 uv = c4.xy / c4.w * 0.5 + 0.5;
    if (c4.w > 0.0 && min(min(uv.x, uv.y), min(1.0 - uv.x, 1.0 - uv.y)) > 0.0) {
      float sd = texture2D(uCut, uv).r;
      if (sd < 0.09) {
        int who_ = int(texelFetch(uCut, ivec2(uv * vec2(textureSize(uCut, 0))), 0).g + 0.5);
        vec4 f = uFig[who_]; float age = f.z, kind = mod(float(who_), 5.0), rough = fine - 0.5 + 0.5 * (noise3(vP * 31.0) - 0.5); vec2 m = (uv - f.xy) * 12.8;
        vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), g)); const float E = 0.006; float s1 = sdAt(vP + T * E), s2 = sdAt(vP + vec3(0.0, E, 0.0)); vec4 cT = uCutAt * vec4(vP + T * E, 1.0); float mx = (cT.x / cT.w * 0.5 + 0.5 - uv.x) * 12.8;
        float h0 = deep(sd, m, kind, age, rough), hx = deep(s1, m + vec2(mx, 0.0), kind, age, rough), hy = deep(s2, m + vec2(0.0, E), kind, age, rough), inside = smoothstep(0.012, -0.012, sd + rough * 0.012);
        if (who_ == 10 && uInto > 0.0) {
          vec2 ch = m - vec2(0.0, 0.30); vec3 pl = plates(ch); float turn = smoothstep(0.0, 1.0, (uInto * 1.9 - 0.45 - length(ch) * 0.55) / 0.55) * smoothstep(-0.012, -0.03, sd); h0 = mix(h0, pl.x, turn); hx = mix(hx, h0, turn); hy = mix(hy, h0, turn);
          robot = smoothstep(0.0, 1.0, (uInto * 1.9 - 0.95 - length(ch) * 0.75 - 0.25 * pl.y) / 0.40) * smoothstep(-0.012, -0.03, sd);
          vec3 pale = mix(mix(vec3(0.32, 0.79, 0.86), vec3(0.40, 0.93, 1.0), pl.z), vec3(0.72, 0.97, 0.99), step(0.7, pl.y) * 0.45), by = mix(mix(vec3(0.30, 0.57, 0.74), vec3(0.38, 0.70, 0.88), pl.z), vec3(0.62, 0.72, 0.90), step(0.7, pl.y) * 0.45); skin = mix(pale, by, smoothstep(0.75, 1.0, uInto)) * (0.80 + 0.22 * smoothstep(-0.25, 0.25, ch.y)) + vec3(0.30, 0.02, 0.16) * smoothstep(0.12, -0.30, ch.y) * 0.5; skin = mix(skin, mix(vec3(0.02, 0.025, 0.035), vec3(0.14, 0.01, 0.10), smoothstep(0.75, 1.0, uInto)), pl.x);
        }
        r.n = normalize(r.n + 1.15 * ((hx - h0) * T + (hy - h0) * vec3(0.0, 1.0, 0.0)) * (0.8 + 0.4 * fine));
        vec3 stain = ink(who_ == 10 ? 0.0 : kind < 0.5 ? 11.0 : kind < 1.5 ? 0.0 : kind < 2.5 ? 1.0 : kind < 3.5 ? 11.0 : 10.0); // what is left of the pigment rubbed into it
        // the lines are cut while the shadow still lies over them; then the shadow draws together into them, from the head down,
        // and what was dark is now the cut and the pigment. After that no light is put on them: with its own notes the red in
        // each warms a little and cools again, slowly, from the feet to the head
        float gone = smoothstep(0.0, 1.0, (age * 1.75 - 0.42 - (0.95 - m.y) * 0.20) / 0.95), warm = f.w * (0.45 + 0.55 * sin(m.y * 2.6 - uFlow * 0.3927 + float(who_)));
        vec3 worn_ = mix(base, base * 0.52 + stain * 0.58, (0.62 + 0.38 * fine) * 0.92); worn_ *= 1.0 + vec3(0.55, 0.16, 0.0) * max(warm, 0.0) * uLive; base = mix(base, worn_, inside);
        base *= 1.0 - (0.84 - 0.10 * warm * uLive) * h0; r.cav *= 1.0 - 0.6 * h0; lifted = inside * gone;
      }
    }
  }
  float gone = 1.9 * clamp(uClear * 2.1 - 0.95 * (1.0 - vI.z) - 0.15 * noise3(vP * 0.7), 0.0, 1.0); // before the second track all of the drawing has gone, from the wall ahead outwards
  float grow = min(uWhole * 1.62 - vI.y, 1.62 - gone);
  if (grow > 0.0) {
    // the great drawing (GREAT_FS), laid along the cave without a seam on a map that keeps angles, so a
    // circle stays a circle: first its large lines, then the finer ones as they are reached
    vec2 q = vM; float wear = smoothstep(0.16, 0.42, fine * 0.5 + r.cav * 0.5), edge = (fine - 0.5) * 0.05, kick = gleam(vP);
    vec4 big_ = texture2D(uBig, q), full = texture2D(uFull, q), who = texture2D(uWho, q);
    float a = smoothstep(0.0, 0.05, grow - big_.a + edge), b = smoothstep(0.0, 0.05, grow - full.a + edge); vec3 tint = vec3(0.68 + 0.85 * r.base.g);
    base = mix(base, big_.rgb * big_.rgb * tint, a * wear * 0.84); base = mix(base, full.rgb * full.rgb * tint, b * wear * 0.90);
    vec3 line_ = full.rgb * full.rgb;
    if (uTurn > 0.0) { // the next great drawing comes over it: first its large lines, everywhere at once a little further on, then the finer, and last the ground between them
      vec4 full2 = texture2D(uFull2, q); float lined = smoothstep(0.03, 0.13, full2.a), first = mix(0.72 + 0.14 * noise3(vP * 0.9), full2.a * 1.15, lined);
      float c = smoothstep(0.0, 0.11, min(uTurn * 1.85 - vI.y * 0.85, 1.62 - gone) - first + edge) * b;
      base = mix(base, mix(r.base, full2.rgb * full2.rgb * tint, 0.12 + 0.88 * wear), c * 0.96); line_ = mix(line_, full2.rgb * full2.rgb, c); who = mix(who, texture2D(uWho2, q), c); full.a = mix(full.a, full2.a, c);
      glow += full2.rgb * full2.rgb * c * exp(-pow((uTurn * 1.85 - vI.y * 0.85 - first - 0.08) / 0.08, 2.0)) * 0.5 * uLive * lined; // each line lit as it is drawn
    }
    float run = pow(0.5 + 0.5 * sin(full.a * 34.0 - uFlow * 1.5708 + 3.0 * noise3(vP * 0.16)), 5.0); // light running from the first lines out to the finest, a wave each four beats
    glow += line_ * dot(who, vec4(0.02) + uFour * uFour * (0.22 + 0.75 * run) + 0.26 * kick) * b * wear * (0.35 + 0.65 * uLive);
  }
  gl_FragColor = vec4(mix(show(airy(lit(base, vP, r.n, g, vI.x, r.cav, 0.6, lifted) + glow, vP)), skin, robot), 1.0);
}`;

// one tile of a great drawing, worked out once and kept: circles packed in circles, each turned inside out into
// the next, over the sleeve's tracery (gold wires that keep dividing, on a dark ground). Three pictures: the first
// coarse lines, the whole of it (alpha: when each point is painted), and which of four voices lights each line
const GREAT_FS = /* glsl */ `
uniform int uVar; // which of the great drawings
vec3 hue(float k) { // the same pigments, in other places
  if (uVar == 1) { const float M[12] = float[12](10.0, 0.0, 5.0, 9.0, 7.0, 5.0, 4.0, 3.0, 4.0, 8.0, 11.0, 1.0); k = M[int(k + 0.5)]; return ink(k) * (k == 10.0 ? 0.55 : 1.0); }
  if (uVar == 2) { const float M[12] = float[12](11.0, 3.0, 1.0, 9.0, 0.0, 5.0, 9.0, 0.0, 9.0, 0.0, 8.0, 2.0); k = M[int(k + 0.5)]; return ink(k) * (k == 11.0 ? 0.8 : 1.0); }
  return ink(k);
}
layout(location = 0) out vec4 oBig; layout(location = 1) out vec4 oFull; layout(location = 2) out vec4 oWho;
void main() {
  vec2 q = vUv * 2.0 - 1.0; float pq = fwidth(q.x) * 0.8, m = 3.0; // m: metres of rock to a unit
  vec3 base = hue(0.0) * 0.9, first = base; float when = 0.04, whenFirst = 0.04; vec4 who = vec4(0.0);
  #define LAY(C, L, T, V) { float l_ = L; base = mix(base, C, l_); when = mix(when, T, step(0.35, l_)); who = mix(who, V, l_); }
  vec2 t = abs(2.0 * fract(q * 0.5 + 0.25) - 1.0) * 1.05 + (uVar == 1 ? vec2(0.31, 0.05) : uVar == 2 ? vec2(0.02, 0.36) : vec2(0.13, 0.21)); float ds = 1.05; vec2 way = uVar == 1 ? vec2(-0.72, -0.66) : uVar == 2 ? vec2(-1.02, -0.30) : vec2(-0.86, -0.42);
  for (int i = 0; i < 10; i++) {
    float k = 1.0 / dot(t, t); t = abs(t) * k + way; ds *= k;
    float w = min(0.010 * pow(0.82, float(i)) / m, 0.03 / ds); vec3 c = i % 4 == 0 ? hue(3.0) : i % 4 == 1 ? hue(9.0) : i % 4 == 2 ? hue(4.0) : hue(8.0);
    LAY(c * 1.1, line(min(abs(t.x), abs(t.y)) / ds, w, pq), 0.10 + float(i) * 0.045, vec4(i % 4 == 0, i % 4 == 1, i % 4 == 2, i % 4 == 3))
    if (i == 2) { first = base; whenFirst = when; }
  }
  vec2 z = q + (uVar == 1 ? vec2(0.5, 0.0) : uVar == 2 ? vec2(0.25, 0.75) : vec2(0.0, 0.42)); float dr = 1.0; if (uVar == 1) { z = mat2(1.0, 1.0, -1.0, 1.0) * z; dr = 1.4142; } float turn_ = uVar == 1 ? 1.42 : uVar == 2 ? 1.02 : 1.18, few = uVar == 1 ? 6.0 : uVar == 2 ? 16.0 : 12.0, many = uVar == 1 ? 10.0 : uVar == 2 ? 5.0 : 8.0, deep = uVar == 1 ? 1.5 : uVar == 2 ? 0.75 : 1.0;
  for (int i = 0; i < 7; i++) {
    z = 2.0 * fract(0.5 * z + 0.5) - 1.0; float d2 = dot(z, z), rr = sqrt(d2), fi = float(i), at = fi * 0.085, w = min(0.013 * pow(0.78, fi) / m, 0.016 / dr), ang = atan(z.y, z.x), petal = cos(ang * (i % 2 == 0 ? few : many));
    float axis = line(min(abs(z.x), abs(z.y)) / dr, w, pq), ring = line(abs(rr - 0.92) / dr, w * 1.2, pq), ring2 = line(abs(rr - 0.86) / dr, w * 0.5, pq);
    float star = line(abs(rr - 0.60 - 0.16 * deep * petal) / dr * 0.6, w * 0.7, pq), star2 = line(abs(rr - 0.44 - 0.12 * deep * petal) / dr * 0.6, w * 0.45, pq);
    float bead = line(length(vec2((fract(ang / TAU * 36.0) - 0.5) * TAU / 36.0 * 0.80, rr - 0.80)) / dr, 0.021 / dr, pq) * smoothstep(0.6, 2.0, 0.021 / dr / pq);
    float ray = line(abs(fract(ang / TAU * 24.0) - 0.5) * TAU / 24.0 * rr / dr, w * 0.5, pq) * step(rr, 0.30) * step(0.1, rr), eye = line(abs(rr - 0.30) / dr, w * 0.6, pq);
    vec3 a = i % 3 == 0 ? hue(9.0) : i % 3 == 1 ? hue(7.0) : hue(8.0), b = i % 3 == 0 ? hue(8.0) : i % 3 == 1 ? hue(9.0) : hue(4.0), c = i % 2 == 0 ? hue(3.0) : hue(6.0);
    if (i < 4) { // the grounds between the lines
      float f = 0.92 - 0.12 * fi; vec3 g0 = i % 2 == 0 ? hue(0.0) : hue(1.0), g1 = i % 3 == 0 ? hue(11.0) : i % 3 == 1 ? hue(10.0) : hue(2.0), g2 = i % 3 == 0 ? hue(3.0) : i % 3 == 1 ? hue(8.0) * 0.7 : hue(4.0) * 0.8;
      float e = pq * dr, one = smoothstep(0.92 + e, 0.92 - e, rr), two = smoothstep(e, -e, rr - 0.60 - 0.16 * deep * petal), three = smoothstep(e, -e, rr - 0.44 - 0.12 * deep * petal);
      LAY(g0, one * f, at, vec4(0.0)) LAY(g1, two * f, at, vec4(0.0)) LAY(g2, three * f * 0.8, at, vec4(0.0))
    }
    LAY(c * 1.1, max(max(axis, eye), ray), at, vec4(0, 0, 1, 0)) LAY(b * 1.1, max(max(ring2, star2), bead), at, vec4(i % 2 == 0, 0, 0, i % 2 == 1)) LAY(a * 1.15, max(ring, star), at, vec4(i % 2 == 1, i % 2 == 0, 0, 0))
    if (i == 1) { first = mix(first, base, step(0.5, 1.0)); whenFirst = min(when, 0.3); }
    float k = turn_ / max(d2, 1e-4); z *= k; dr *= k;
  }
  oBig = vec4(sqrt(first), whenFirst); oFull = vec4(sqrt(base), when); oWho = who;
}`;

// their own arms: skin in the light that falls from the opening and comes back up from the pool, painted from the fingers up
// with the same pigments as the walls, a little further on as the walls go on
const ARM_FS = /* glsl */ `
varying vec3 vP, vN, vR; uniform float uGrown;
void main() {
  vec3 n = normalize(vN), v = normalize(uEye - vP); if (dot(n, v) < 0.0) n = -n;
  float x = abs(vR.x), a = atan(vR.y - 1.42, vR.z) / TAU, fine = noise3(vR * 210.0), soft_ = noise3(vR * 17.0) * 0.6 + noise3(vR * 47.0) * 0.4;
  vec3 base = mix(vec3(0.235, 0.108, 0.058), vec3(0.30, 0.148, 0.082), soft_) * (0.90 + 0.16 * fine);
  // bands round the arm, between them zigzags and lozenges
  float grow = smoothstep(0.0, 0.05, x - mix(0.80, 0.24, smoothstep(0.03, 0.42, uGrown))), px = fwidth(x) + 1e-5, m = x * 26.0, band = floor(m), f = fract(m), kind = mod(band, 4.0), z = abs(fract(a * 9.0 + 0.25) - 0.5) * 2.0, w = px * 26.0;
  float edge = smoothstep(0.07 + w, 0.07 - w, min(f, 1.0 - f)), mark = kind < 0.5 ? smoothstep(0.10 + w, 0.10 - w, abs(f - 0.25 - 0.5 * z)) : kind < 1.5 ? smoothstep(0.10 + w, 0.10 - w, abs(abs(f - 0.5) + abs(z - 0.5) * 0.8 - 0.30)) : kind < 2.5 ? 0.0 : smoothstep(0.09 + w, 0.09 - w, abs(fract(f * 3.0) - 0.5) * 0.66);
  float worn = smoothstep(0.24, 0.52, fine * 0.55 + soft_ * 0.45), paint = max(edge, mark) * grow * worn;
  vec3 col = kind < 0.5 ? ink(9.0) : kind < 1.5 ? ink(8.0) : ink(9.0) * 0.9; base = mix(base, mix(ink(11.0) * 0.8, base, 0.4), kind > 1.5 && kind < 2.5 ? grow * worn * 0.8 : 0.0); base = mix(base, col, paint * 0.86);
  float sun = fallen(vP) * uShaft, up = dot(n, normalize(vec3(0.15, 1.0, 0.1))), rim = pow(1.0 - max(dot(n, v), 0.0), 3.0); vec3 L = uFire - vP; float d2 = dot(L, L); L /= sqrt(d2);
  vec3 c = base * (vec3(1.0, 0.88, 0.68) * sun * 1.15 * smoothstep(-0.25, 1.0, up) + vec3(1.0, 0.36, 0.20) * sun * 0.20 * smoothstep(-0.6, 0.1, up) * smoothstep(0.5, -0.1, up) + uFireCol * uFlame / (0.42 * uWide * uWide + d2) * (0.10 + 0.55 * max(dot(n, L), 0.0)) + vec3(0.10, 0.075, 0.055) * uShaft * (0.7 + 0.3 * n.y));
  c += vec3(1.0, 0.82, 0.58) * (pow(max(dot(n, normalize(v + vec3(0.0, 1.0, 0.0))), 0.0), 34.0) * 0.13 * (0.5 + fine) + rim * 0.07) * sun;
  float near = smoothstep(0.20, 0.36, distance(vP, uEye)) * smoothstep(0.36, 0.52, x); if (near < 0.004) discard;
  gl_FragColor = vec4(show(c * (0.62 + 0.38 * near)), near);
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
  vec3 c = lit(base * (0.8 + 0.55 * r.base.g), vP, r.n, g, vI.x, r.cav, 0.35, 0.0) + glow * wear * (0.02 + 0.22 * e * e + 0.22 * kick);
  c = airy(c, vP);
  gl_FragColor = vec4(show(c), alpha);
}`;

export default {
  name: "Cave",
  scale: 1.35,
  samples: 2,
  still: 1,
  uniforms: { uOpen: 0 }, // dark until the cave is there; then what is seen through the opening
  build(THREE, scene, U, state) {
    const at = (f) => new URL(`../../../data/cave/${f}`, import.meta.url).href;
    const pic = (f, srgb) => new THREE.TextureLoader().loadAsync(at(f)).then((t) => { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = srgb ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = 4; return t; });
    const own = {
      uEye: { value: new THREE.Vector3(0, 0, -4) }, uFire: { value: new THREE.Vector3(0, FLOOR + 0.8, -7) }, uFireCol: { value: new THREE.Vector3() }, uCam: { value: new THREE.Matrix3() }, uFlame: { value: 0.8 }, uFlare: { value: new THREE.Vector3() }, uBlack: { value: 1 }, uEar: { value: new Array(24).fill(0) },
      uShade: { value: null }, uShadeK: { value: new THREE.Vector2(3, 1.2) }, uWide: { value: 26 }, uShaft: { value: 1 }, uDust: { value: 0 }, uFlow: { value: 0 }, uReveal: { value: 1 }, uBare: { value: 1 }, uCut: { value: null }, uCutAt: { value: new THREE.Matrix4() }, uFig: { value: Array.from({ length: FIGURES }, () => new THREE.Vector4()) }, uCutOn: { value: 0 }, uTurn: { value: 0 }, uInto: { value: 0 }, uFull2: { value: null }, uWho2: { value: null }, uClear: { value: 0 }, uStage: { value: 0 }, uShadeAt: { value: new THREE.Matrix4() }, uWave: { value: [9, 9, 9, 9] }, uWhole: { value: 0 }, uBig: { value: null }, uFull: { value: null }, uWho: { value: null }, uFour: { value: new THREE.Vector4() }, uPaint: { value: new Array(DRAWINGS).fill(0) }, uRock: { value: null }, uRockN: { value: null }, uShapes: { value: null },
    };
    Object.assign(state, { own, hi: new Float32Array(24).fill(0.3), lo: new Float32Array(24), m: new THREE.Matrix4(), e: new THREE.Euler(0, 0, 0, "YXZ") });
    let sliced = performance.now(); // built a slice at a time, so the track still playing never stutters
    const pause = () => (performance.now() - sliced < 7 ? null : new Promise((r) => setTimeout(() => { sliced = performance.now(); r(); }, 0)));
    (async () => {
      const pics = Promise.all([pic("rock-near.jpg"), pic("rock-far.jpg"), pic("shapes.png", 1)]), dancer = createShade(THREE).catch((e) => { console.warn("cave: no dancer", e); return null; });
      // rock, knitted from rows of points: K round, the rows a little apart; turned to face the inside
      const knit = async (NS, K, at_, arc, vv, face, when, mark) => {
        const ROW = K + 1, P = new Float32Array(NS * ROW * 3), R = new Float32Array(NS * ROW), N = new Float32Array(NS * ROW * 3), I = new Float32Array(NS * ROW * 4), T = new Float32Array(NS * ROW * 2), X = new Uint32Array((NS - 1) * K * 6); let xi = 0;
        for (let j = 0; j < NS; j += 1) {
          for (let k = 0; k <= K; k += 1) { const o = j * ROW + k; if (k === K) { P.copyWithin(o * 3, (o - K) * 3, (o - K) * 3 + 3); R[o] = R[o - K]; } else R[o] = at_(j, k, P, o * 3); T[o * 2] = (k / K) * LAPS; T[o * 2 + 1] = vv[j] * LAPS; }
          if (j % 4 === 3) await pause();
        }
        const id = (j, k) => Math.max(0, Math.min(NS - 1, j)) * ROW + ((k % K) + K) % K;
        for (let j = 0; j < NS; j += 1) {
          const dk = Math.max(2, Math.round(((0.62 + arc[j] * 0.006) / arc[j]) * K));
          for (let k = 0; k <= K; k += 1) {
            const q = j * ROW + k, o = q * 3, a = id(j, k - 1) * 3, b = id(j, k + 1) * 3, d = id(j - 1, k) * 3, e = id(j + 1, k) * 3;
            const u0 = P[b] - P[a], u1 = P[b + 1] - P[a + 1], u2 = P[b + 2] - P[a + 2], v0 = P[e] - P[d], v1 = P[e + 1] - P[d + 1], v2 = P[e + 2] - P[d + 2];
            const n0 = u1 * v2 - u2 * v1, n1 = u2 * v0 - u0 * v2, n2 = u0 * v1 - u1 * v0, l = face / (Math.hypot(n0, n1, n2) || 1); N[o] = n0 * l; N[o + 1] = n1 * l; N[o + 2] = n2 * l;
            let h = 0; for (const [y, x] of [[0, dk], [0, -dk], [7, 0], [-7, 0], [5, dk], [5, -dk], [-5, dk], [-5, -dk]]) h += R[id(j + y, k + x)]; // how far into the rock it lies, against what is round it
            I[q * 4] = Math.max(0.4, Math.min(1.1, 1 - (R[q] - h / 8) * 0.55)); I[q * 4 + 1] = when(P[o], P[o + 1], P[o + 2]); I[q * 4 + 2] = bare(P[o], P[o + 1], P[o + 2]); I[q * 4 + 3] = mark;
            if (j < NS - 1 && k < K) { const f = q + ROW; X[xi] = q; X[xi + 1] = f; X[xi + 2] = q + 1; X[xi + 3] = q + 1; X[xi + 4] = f; X[xi + 5] = f + 1; xi += 6; }
          }
          if (j % 4 === 3) await pause();
        }
        return { P, N, I, T, X };
      };
      const wallAt = around(WALL, plan(WALL), 3.6), bare = (x, y, z) => step01(1.25, 0.72, Math.hypot((x - wallAt[0]) / 14, (y - wallAt[1]) / 8.5, (z - wallAt[2]) / 11.5)); // the wall the shadows will have
      // the cave, turned about its middle: down from the opening, over the roof, down the wall and in across the floor
      const L = [[HOLE * 1.25, TOP + 6], [HOLE * 1.04, TOP + 1.5]];
      { const n = 2.25; for (let i = 0; i <= 400; i += 1) { const a = (1 - i / 400) * Math.acos((HOLE / RAD) ** (n / 2)); L.push([RAD * Math.cos(a) ** (2 / n), TOP * Math.sin(a) ** (2 / n)]); } for (let i = 1; i <= 40; i += 1) { const a = (i / 40) * TAU / 4; L.push([RAD - FOOT * (1 - Math.cos(a) ** 0.7), FLOOR + FOOT * (1 - Math.sin(a) ** 0.7)]); } for (let r = RAD - FOOT; r > 0.03;) { r -= Math.max(0.004, Math.min(0.17, r * 0.05)); L.push([Math.max(0.02, r), FLOOR]); } }
      const RR = [], YY = [], LL = [], ARC = [], V = []; // rows: a hand apart by the floor, further up high
      { let gone = 0, next = 0, far = 0; for (let i = 0; i < L.length; i += 1) { if (i) { const d = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]), n = Math.max(1, Math.ceil(d / 0.05)); for (let k = 1; k <= n; k += 1) { gone += d / n; if (gone >= next || (i === L.length - 1 && k === n)) { const t = k / n, r_ = L[i - 1][0] + (L[i][0] - L[i - 1][0]) * t, y_ = L[i - 1][1] + (L[i][1] - L[i - 1][1]) * t, m = RR.length; if (m) far += (gone - LL[m - 1]) / (TAU * Math.max(0.02, (r_ + RR[m - 1]) / 2)); RR.push(r_); YY.push(y_); LL.push(gone); ARC.push(TAU * r_); V.push(far); next = gone + Math.max(0.006, Math.min(0.16 + 0.14 * step01(8, 24, y_), r_ * 0.05)); } } } } }
      const NS = RR.length, ROW = ROUND + 1, SIDE = Array.from({ length: ROUND }, (_, k) => plan((k / ROUND) * TAU) / RAD);
      const hall = await knit(NS, ROUND, (j, k, P, o) => {
        const a = (k / ROUND) * TAU, floor = YY[j] <= FLOOR + 0.01, r0 = RR[j] * (1 + (SIDE[k] - 1) * step01(HOLE, 16, RR[j])), p = around(a, r0, YY[j]), i = Math.min(NS - 2, Math.max(1, j)), dr = RR[i + 1] - RR[i - 1], dy = YY[i + 1] - YY[i - 1], l = Math.hypot(dr, dy) || 1;
        const out = floor ? 0 : step01(FLOOR, FLOOR + 1.6, YY[j]) * (YY[j] > 15 ? step01(HOLE + 0.4, 13, RR[j]) : 1), d = swell(...p, false) * out, up = floor || YY[j] < 0 ? swell(...p, true) * step01(0, FLOOR, YY[j]) : 0; // out along the wall's own slope
        P.set(around(a, r0 - (dy / l) * d, YY[j] + (dr / l) * d + up), o); return d;
      }, ARC, V, -1, (x, y, z) => Math.min(1.12, 0.04 + 0.92 * Math.min(1, Math.max(0, 0.52 + 1.25 * fbm(x * 0.09, y * 0.11, z * 0.09, 3)))) + (y < FLOOR + 0.6 ? 0.12 : 0), 1);
      const P = hall.P, N = hall.N, I = hall.I;
      const read = (A, n, f, u) => { u = ((u % 1) + 1) % 1 * ROUND; const j = Math.max(0, Math.min(NS - 2, Math.floor(f))), t = Math.max(0, Math.min(1, f - j)), k = Math.min(ROUND - 1, Math.floor(u)), w = u - k, o = (j * ROW + k) * n, e = o + ROW * n, out = []; for (let i = 0; i < Math.min(3, n); i += 1) out.push((A[o + i] * (1 - w) + A[o + n + i] * w) * (1 - t) + (A[e + i] * (1 - w) + A[e + n + i] * w) * t); return out; };
      const rowAt = (A, v, up) => { let a = 0, b = NS - 1; while (b - a > 1) { const m = (a + b) >> 1; if (up ? A[m] <= v : A[m] >= v) a = m; else b = m; } return a + Math.max(0, Math.min(1, (v - A[a]) / ((A[b] - A[a]) || 1))); };
      const grid = (g, attrs, index) => { for (const [k, a, n] of attrs) g.setAttribute(k, new THREE.BufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n)); g.setIndex(new THREE.BufferAttribute(index instanceof Uint32Array ? index : new Uint32Array(index), 1)); return g; };
      const rock_ = (h) => grid(new THREE.BufferGeometry(), [["position", h.P, 3], ["normal", h.N, 3], ["aI", h.I, 4], ["aM", h.T, 2]], h.X);
      await pause();
      // the drawings: so many places round the walls, and at each of them the same place painted again and again, further on each time
      const spots = []; state.spots = spots;
      const D = { P: [], N: [], I: [], Q: [], A: [], B: [], X: [] }, BODY = [0, 11, 1, 8, 10, 0, 3, 11, 5], MARK = [9, 7, 4, 9, 6, 8, 9, 7, 9], OLD = [11, 0, 11, 3, 1, 11, 0];
      const BEASTS = [0, 5, 3, 8, 10, 4, 11, 2, 7, 12, 1, 9, 15, 13, 14, 6], FOLK = [16, 17, 18, 19], SMALL = [20, 13, 21, 4, 17, 10, 6, 16, 2, 15, 18, 12, 23, 14, 19, 11, 1, 3, 22, 9];
      for (let n = 0; n < SPOTS; n += 1) {
        const psi = ((n + 0.5 * (rnd(n, 5) - 0.5)) / SPOTS) * TAU, y0 = [1.7, 6.2, 2.6, 9.6, 1.9, 4.6, 12.5][n % 7] + 0.8 * rnd(n, 6), f0 = rowAt(YY, y0, false), u0 = psi / TAU, r0 = Math.hypot(...(([x, , z]) => [x, z - CZ])(read(P, 3, f0, u0)));
        const spot = { p: read(P, 3, f0, u0), gen: -1, near: bare(...read(P, 3, f0, u0)) > 0.02 }; spots.push(spot);
        for (let g_ = 0; g_ < GENS; g_ += 1) {
          const id_ = n * GENS + g_, how = [0.24, 0.72, 1.25, 2.1, 3.1][g_], w = n * 5 + g_ * 11;
          let cell = n % 4 === 3 ? FOLK[(n >> 2) % 4] : n % 9 === 4 ? SMALL[w % SMALL.length] : BEASTS[(n * 7 + (g_ > 2 ? 3 : 0)) % 16]; // the same animal, seen better each time; near the end another takes its place
          if (g_ === 0) cell = [24, 26, 25, 30, 21, 27, 28, 24, 20, 29, 31, 26][n % 12];
          const hand = cell === 20 || cell === 21, thin = cell >= 16 && cell <= 19, size = (hand ? 1.3 : g_ === 0 ? 2.6 : 3.6) * (0.85 + 0.5 * rnd(n, 7)) * (y0 > 5 ? 1.35 : 1) * (g_ > 2 ? 1.12 : 1);
          const flip = !hand && rnd(n, 8) > 0.5 ? -1 : 1, turn = (rnd(id_, 9) - 0.5) * 0.2, Mq = 34, n0 = D.P.length / 3, kind = [0, 1, 2, 3, 4, 5, 0, 2, 1][(id_ * 4 + n) % 9], pal = (n * 5 + 2 * g_) % 9, ink0 = how < 0.9 ? OLD[(n + g_) % 7] : BODY[pal], l0 = LL[Math.floor(f0)];
          for (let j = 0; j <= Mq; j += 1) for (let i = 0; i <= Mq; i += 1) {
            const a = i / Mq - 0.5, b = j / Mq - 0.5, x = (a * Math.cos(turn) - b * Math.sin(turn)) * size * 1.12, y = (a * Math.sin(turn) + b * Math.cos(turn)) * size * 1.12, g = rowAt(LL, l0 - y, true), v = u0 + x / (TAU * r0);
            D.P.push(...read(P, 3, g, v)); D.N.push(...read(N, 3, g, v)); D.I.push(read(I, 4, g, v)[0], 0, 0, 0); D.Q.push(a * 1.12 * flip, b * 1.12); D.A.push(id_, cell, thin ? (kind % 2 ? 5 : 0) : kind, size); D.B.push(ink0, MARK[pal], how);
            if (i < Mq && j < Mq) { const q = n0 + j * (Mq + 1) + i, e = q + Mq + 1; D.X.push(q, e, q + 1, q + 1, e, e + 1); }
          }
        }
        await pause();
      }
      const draw = grid(new THREE.BufferGeometry(), [["position", D.P, 3], ["normal", D.N, 3], ["aI", D.I, 4], ["aQ", D.Q, 2], ["aA", D.A, 4], ["aB", D.B, 3]], D.X);
      [own.uRock.value, own.uRockN.value, own.uShapes.value] = await pics;
      state.dancer = await dancer; if (state.dancer) { own.uShade.value = state.dancer.texture; }
      fetch(at("score.bin")).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => { if (b) state.score = new Uint8Array(b); }).catch(() => {}); // Age of Innocence's notes (analysis/score.mjs)
      const uniforms = { ...U, ...own };
      const side = Math.min(window.screen.width, window.screen.height) < 600 ? 2048 : 3072;
      const rts = [], sheet = () => new THREE.WebGLRenderTarget(side, side, { count: 3, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
      const flat = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), one = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...U, uVar: { value: 0 } }, depthTest: false, vertexShader: "out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: `#define FRAG\n${PRELUDE.replace("varying vec2 vUv;", "in vec2 vUv;")}${GLSL}${GREAT_FS}` });
      const card = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), one); card.frustumCulled = false; flat.add(card);
      state.have = [-1, -1]; // which drawing each of the two sheets holds: one on the walls, one to come
      let job = null;
      state.bake = (renderer, cur, next) => { // a strip a frame, long before it is needed
        const want = [cur, next].find((v) => v !== null && state.have[v % 2] !== v);
        if (want !== undefined && (!job || job.v !== want)) { job = { v: want, strip: 0 }; state.have[want % 2] = -1; }
        if (job) {
          const rt = (rts[job.v % 2] ||= sheet()), n = 12, auto = renderer.autoClear; renderer.autoClear = false; rt.scissorTest = true; rt.scissor.set(0, Math.floor((job.strip * side) / n), side, Math.ceil(side / n)); one.uniforms.uVar.value = job.v;
          for (const x of rt.textures) x.generateMipmaps = job.strip === n - 1;
          renderer.setRenderTarget(rt); renderer.render(flat, cam); renderer.autoClear = auto; job.strip += 1;
          if (job.strip === n) { state.have[job.v % 2] = job.v; job = null; }
        }
        const a = rts[cur % 2], b = rts[1 - (cur % 2)];
        if (a) [own.uBig.value, own.uFull.value, own.uWho.value] = a.textures;
        if (b) [, own.uFull2.value, own.uWho2.value] = b.textures; else if (a) [, own.uFull2.value, own.uWho2.value] = a.textures;
        return state.have[cur % 2] === cur;
      };
      const pass = (vs, fs) => ({ uniforms, vertexShader: `${HEAD}${GLSL}${CLIP}${vs}`, fragmentShader: `#define FRAG\n${HEAD}${GLSL}${fs}` });
      const mesh = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
      const rockMat = new THREE.ShaderMaterial({ ...pass("attribute vec4 aI; attribute vec2 aM; varying vec3 vP, vN; varying vec4 vI; varying vec2 vM; void main() { vM = aM; vP = position; vN = normal; vI = aI; gl_Position = clip(position); }", WALL_FS), side: THREE.DoubleSide });
      mesh(rock_(hall), rockMat, 1);
      mesh(draw, new THREE.ShaderMaterial({ ...pass("attribute vec4 aI, aA; attribute vec2 aQ; attribute vec3 aB; varying vec3 vP, vN; varying vec4 vI; varying vec2 vQ; flat varying vec4 vA; flat varying vec3 vB; void main() { vP = position; vN = normal; vI = aI; vQ = aQ; vA = aA; vB = aB; gl_Position = clip(position + normalize(uEye - position) * (0.05 + 0.035 * length(uEye - position))); }", DRAW_FS), side: THREE.DoubleSide, transparent: true, depthWrite: false }), 2);
      if (state.dancer) { // what they see of themselves: their own arms
        own.uShift = { value: new THREE.Vector3() }; own.uGrown = { value: 0 }; const arm = (more) => state.dancer.arms(new THREE.ShaderMaterial({ ...more, uniforms: { ...uniforms, uShift: own.uShift, uGrown: own.uGrown }, side: THREE.DoubleSide, transparent: true,
          vertexShader: `#include <common>\n#include <skinning_pars_vertex>\n#undef PI\n${HEAD}${GLSL}${CLIP}uniform vec3 uShift; varying vec3 vP, vN, vR; void main() {\n#include <skinbase_vertex>\n#include <beginnormal_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n vR = position; vN = objectNormal; vP = transformed + uShift; vec4 c = clip(vP); c.z = -c.w + 0.02 * ((3.03 / 2.97) * c.w - 2.0 * 3.0 * 0.03 / 2.97 + c.w); gl_Position = c; }`, // always before the rock, and cut off cleanly where it passes behind the eye,
          fragmentShader: `#define FRAG\n${HEAD}${GLSL}${ARM_FS}` }));
        const first = arm({ colorWrite: false }); state.arms = new THREE.Group(); state.arms.add(first, arm({})); first.renderOrder = 89; state.arms.children[1].renderOrder = 90; scene.add(state.arms); // first how deep it lies, then its colour: where it thins out near the eye, its far side does not show through
      }
      state.ready = true;
    })().catch((e) => console.error("cave", e));
  },
  frame(mine, U, L, sec, state, renderer) {
    const own = state.own, live = U.uLive.value, second = U.uTrack.value === 5, prog = U.uProg.value + (second ? 1 : 0), ear = own.uEar.value;
    if (!own || !state.ready) return;
    mine.uOpen.value = 1;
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
    if (jump) { state.from = Math.round(prog * 640); state.prog = prog; }
    if (state.b === undefined || Math.abs(U.uBeats.value - state.b) > 3) state.b = U.uBeats.value;
    state.b += (sec / beatLen) * live; state.b += (U.uBeats.value - state.b) * (1 - Math.exp(-sec * 5));
    state.prog += (prog - state.prog) * (1 - Math.exp(-sec * 1.5));
    const b = state.b + state.from, soft = (k, v, s) => (state[k] = (state[k] ?? v) + (v - (state[k] ?? v)) * (1 - Math.exp(-sec / s)));
    const t = (state.t = (state.t || 0) + sec * live);
    // round and round the shaft of light, at its edge, turning all the while but lingering with it behind them; at the end up to a wall
    const p = Math.min(1, state.prog), stage = second ? 1 : 0, last = step01(0.90, 0.985, p), in_ = step01(0.015, 0.05, p) * (1 - last), DIST = plan(WALL), ring = DIST - 7.6 + 2.7 * step01(1.60, 1.90, state.prog); // at the very end a little nearer
    const phi = (TAU + WALL) * step01(0.04, 0.95, p), rho0 = 0.9 + 0.7 * Math.sin((b * TAU) / 150), rho = rho0 + (ring - rho0) * last;
    const lap = 4 * TAU * step01(0.02, 1, Math.max(0, Math.min(1, (p - 0.03) / 0.845))), yaw = Math.PI - phi + lap - 0.80 * Math.sin(lap) + (0.16 * Math.sin((b * TAU) / 64 + 0.6) + 0.08 * Math.sin((b * TAU) / 43)) * in_;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), over = 0.7 * Math.sin((b * TAU) / 90) * in_, spot = around(phi, rho, 0), eye = own.uEye.value.set(spot[0] - fz * over, -0.04, spot[2] + fx * over);
    const pitch = 0.10 + 0.05 * (1 - in_) + 0.09 * Math.sin((b * TAU) / 58) * in_;
    state.e.set(pitch, yaw + Math.PI, 0);
    own.uCam.value.setFromMatrix4(state.m.makeRotationFromEuler(state.e));
    // the one light: the pool under the opening. The shaft, the pool and what the pool throws on the walls rise, swell and answer the kick as one,
    // and the shadow is thrown from there and nowhere else. It comes up slowly out of the dark
    const dawn = step01(-0.03, 0.05, p), hit = Math.exp(-(L.sinceKick ?? 9) / 0.15) * live, glow = (0.86 + (0.16 * U.uPad.value + 0.16 * own.uFour.value.z) * live + soft("warm", 0.12 * U.uBass.value * live, 0.25) + 0.13 * soft("hit", hit, 0.03)) * (0.8 + 0.2 * live) * (0.05 + 0.95 * dawn);
    own.uFire.value.set(0, LAMP - 0.42 * last, CZ); own.uReveal.value = step01(0.0, 0.045, p); own.uDust.value = t; own.uFlow.value = b;
    own.uShaft.value = glow * (1 - 0.4 * last); own.uFlame.value = glow * 1.06 * 26 * 26 * (1 + 0.45 * last);
    own.uStage.value = last;
    {
      const k = L.sinceKick ?? 9, quiet = Math.max(soft("quiet", k > 0.75 ? 1 : 0, 0.8), 1 - live, second ? step01(1.945, 1.962, state.prog) : 0); // (from 3:30 it stays steady, though the kick is back just before Breathe: the light there is the one Breathe opens in) own.uFlare.value.set(Math.min(1, (k + 0.012) / 0.052) * Math.exp(-Math.max(0, k - 0.040) / 0.14) * live, second ? step01(1.02, 1.60, state.prog) : 0, quiet);
      // and then the cave is a club: the light goes white and hard, one flash on each kick, and between them it is pitch black (from 2:00, wholly by 2:35, until the kick stops)
      const club = second ? step01(1.535, 1.70, state.prog) * (1 - quiet) : 0, flash = Math.min(1, (k + 0.016) / 0.024) * (k < 0.075 ? 1 : Math.exp(-(k - 0.075) / 0.045));
      own.uBlack.value = 1 - club + club * 1.12 * flash; own.uFlare.value.x += club * (flash - own.uFlare.value.x) * 0.8; own.uFireCol.value.set(1, 0.67 + 0.29 * club, 0.37 + 0.60 * club); // (else as warm as the rock it comes back from)
    }
    if (state.dancer) {
      // the score, read a little ahead: a move begins before its note, is at its height on it, and dies away after; so nothing snaps, and nothing is late
      // in the middle of the light the pool lies all round them; what stands on the rock ahead is thrown by the part of it at their back
      const back = (state.back ??= yaw), turn = Math.atan2(Math.sin(yaw - back), Math.cos(yaw - back)); state.back = jump ? yaw : back + turn * (1 - Math.exp(-sec / 0.9));
      const lamp = (state.lamp ||= own.uFire.value.clone()).set(eye.x - Math.sin(state.back) * 5.2, LAMP, eye.z - Math.cos(state.back) * 5.2).lerp(own.uFire.value, last);
      const spot_ = (state.spot ||= own.uFire.value.clone()).copy(eye); // where they stand; the view may lean from it
      const hits = (state.hits ||= new Float32Array(24)), wave = (x) => (x < 0 ? (x < -0.16 ? 0 : 0.5 + 0.5 * Math.cos((Math.PI * x) / 0.16)) : (1 + x / 0.13) * Math.exp(-x / 0.13)), stepOn = Math.max(wave(L.sinceKick ?? 9), wave(-(L.toKick ?? 9))) * live;
      const still = soft("still", Math.max(1 - live, step01(0.965, 0.99, state.prog) * (1 - step01(1.012, 1.045, state.prog))), 0.7); if (!state.arms) state.dancer.update(b, spot_, yaw, FLOOR, sec, still, state.prog - 1); // as the picture widens they stand a while, and then lead the dance
      if (second && state.score && L.now !== undefined) {
        const S = state.score, N = S.length >> 2, now = L.now - 1091 + 0.014, when = (i) => (S[i * 4] + S[i * 4 + 1] * 256) / 250;
        let lo = 0, hi = N; while (lo < hi) { const m = (lo + hi) >> 1; if (when(m) < now - 0.9) lo = m + 1; else hi = m; }
        hits.fill(0);
        for (; lo < N && when(lo) < now + 0.16; lo += 1) { const c = S[lo * 4 + 2], v = Math.min(1, 1.25 * (S[lo * 4 + 3] / 255) ** 1.5) * wave(now - when(lo)) * live; if (v > hits[c]) hits[c] = v; }
      } else if (second) for (let k = 0; k < 24; k += 1) hits[k] = ear[k] * 0.7 * live;
      // through their eyes: the view is where the dancer's head is. It rises when they jump, drops when they go down, and stays when they stay; nothing is added.
      // Only the tremble is smoothed away, and since smoothing is late, the head is read as much ahead: so the view and the shadow move as one
      if (state.arms) {
        const T = 0.055, R = 0.15, at_ = (k, ahead) => state.dancer.ahead((state[k] ||= { at: own.uFire.value.clone(), yaw: 0, pitch: 0, roll: 0 }), b + (ahead / beatLen) * live, spot_, yaw, FLOOR, still, state.prog - 1), E = at_("eyes", 2 * T), F = at_("turns", 2 * R), w = (1 - last) * (1 - 0.85 * still), g = (state.view ||= { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 });
        const goal = { x: E.at.x - eye.x, y: Math.max(-0.95, E.at.y - eye.y), z: E.at.z - eye.z, yaw: Math.abs(F.yaw) < 1.6 ? 0.5 * Math.max(-0.75, Math.min(0.75, F.yaw)) : 0, pitch: 0.35 * Math.max(-0.7, Math.min(0.5, F.pitch)), roll: 0.22 * Math.max(-0.8, Math.min(0.8, F.roll)) };
        for (const [k, tau] of [["x", T], ["y", T], ["z", T], ["yaw", R], ["pitch", R], ["roll", R]]) { const m = (state.mid ||= {}), a = jump ? 1 : 1 - Math.exp(-sec / tau); m[k] = (m[k] ?? 0) + (goal[k] * w - (m[k] ?? 0)) * a; g[k] += (m[k] - g[k]) * a; } // twice over: no edge is left in it
        state.dancer.update(b, spot_, yaw, FLOOR, sec, still, state.prog - 1); state.dancer.eyes(E, yaw);
        eye.x += g.x; eye.y += g.y; eye.z += g.z; own.uShift.value.set(eye.x - E.at.x, eye.y - E.at.y, eye.z - E.at.z).add(state.ahead ||= own.uFire.value.clone()); state.ahead.set(fx * 0.13, -0.05, fz * 0.13); own.uGrown.value = p;
        state.e.set(pitch * (1 - 0.3 * w) + g.pitch, yaw + g.yaw + Math.PI, g.roll); own.uCam.value.setFromMatrix4(state.m.makeRotationFromEuler(state.e));
        state.arms.visible = last < 0.6 && !second;
      }
      const way = (state.way ||= own.uFire.value.clone()).set(fx, 0, fz), q = state.prog - 1;
      if (q > 0) state.dancer.gather(q, b, own.uFire.value, yaw, DIST, FLOOR, soft("halt", 1 - live, 0.7), sec); else { state.dancer.alone(); own.uCutOn.value = 0; }
      if (q > 0) { own.uCutOn.value = state.dancer.settle(renderer, q, own.uFire.value, yaw, DIST, FLOOR, hits, jump, sec) ? 1 : 0; if (own.uCutOn.value) { own.uCut.value = state.dancer.cut; own.uCutAt.value.copy(state.dancer.cutAt); state.dancer.figs.forEach((f, i) => own.uFig.value[i].copy(f)); } }
      state.dancer.render(renderer, lamp, spot_, FLOOR, last, way, DIST / 19.5); own.uShadeAt.value.copy(state.dancer.matrix); own.uShadeK.value.set(state.dancer.near, state.dancer.wide);
    }
    // the last seconds: slowly into the last of the engravings, the one straight ahead, until its chest is all there is; the next track opens there (sunshine.js)
    const into = (own.uInto.value = own.uCutOn.value ? Math.max(0, Math.min(1, ((state.along = jump ? prog : (state.along ?? prog) + (prog - (state.along ?? prog)) * (1 - Math.exp(-sec / 0.25))) - 1.938) / 0.061)) : 0);
    if (into > 0) {
      const f = state.dancer.figs[10], to = (state.to ||= own.uFire.value.clone()).set(f.x * 2 - 1, (f.y + 0.30 / 12.8) * 2 - 1, 0.5).applyMatrix4((state.back4 ||= own.uCutAt.value.clone()).copy(own.uCutAt.value).invert()).sub(own.uFire.value), far = Math.hypot(to.x, to.z);
      to.multiplyScalar((DIST + 0.61) / far).add(own.uFire.value);
      const dx = to.x - eye.x, dy = to.y - eye.y, dz = to.z - eye.z, D = Math.hypot(dx, dy, dz), k = into * into * (2.2 - 1.2 * into), near = 1 - Math.exp(Math.log(0.42 / D) * k), aim = step01(0, 0.5, into);
      eye.x += dx * near; eye.y += dy * near; eye.z += dz * near;
      const turn = Math.atan2(dx, dz) + Math.PI, off = Math.atan2(Math.sin(turn - state.e.y), Math.cos(turn - state.e.y));
      state.e.set(state.e.x + (Math.atan2(dy, Math.hypot(dx, dz)) - state.e.x) * aim, state.e.y + off * aim, state.e.z * (1 - aim)); own.uCam.value.setFromMatrix4(state.m.makeRotationFromEuler(state.e));
    }
    // the paintings: each place moves on to its next while they look elsewhere; what is not finished then is painted before their eyes
    const paint = own.uPaint.value, clear = own.uClear.value = step01(0.86, 0.985, p);
    state.spots.forEach((d, n) => {
      const goal = Math.max(0, Math.min(GENS - 1, Math.floor((p + 0.006 + 0.022 * (rnd(n, 3) - 0.5)) / 0.034))), vx = d.p[0] - eye.x, vz = d.p[2] - eye.z, seen = (vx * fx + vz * fz) / Math.hypot(vx, vz) > 0.42;
      if (jump || d.gen < 0) { for (let g = 0; g < GENS; g += 1) paint[n * GENS + g] = 0; paint[n * GENS + goal] = 1; d.gen = goal; }
      else if (goal > d.gen) { paint[n * GENS + goal] = 1e-4; d.gen = goal; } // painted before their eyes, while the one under it wears away
      for (let g = 0; g < d.gen; g += 1) if (paint[n * GENS + g] > 0) paint[n * GENS + g] = Math.max(0, paint[n * GENS + g] - (sec / (beatLen * 9)) * live);
      const id = n * GENS + d.gen; if (paint[id] > 0 && paint[id] < 1 && !d.near) paint[id] = Math.min(1, paint[id] + (sec / (beatLen * 8)) * live);
      if (d.near) paint[id] = 1 - clear; else if (clear > 0.4) paint[id] = Math.min(paint[id], 1 - step01(0.5, 0.95, clear));
    });
    // the great drawings: the first covers everything by the middle, turns into the second, and that into the third; a step of it on each beat
    const beatly = p + (1 - Math.exp(-5 * (b - Math.floor(b))) - (b - Math.floor(b))) / 640, cur = p < 0.51 ? 0 : p < 0.81 ? 1 : 2, next = cur === 0 && p > 0.12 ? 1 : cur === 1 ? 2 : null, ready = state.bake(renderer, cur, next);
    own.uWhole.value = ready ? step01(0.055, 0.27, p) : 0;
    own.uBare.value = 1 - step01(0.72, 1, own.uWhole.value) * (1 - step01(0, 0.06, clear));
    own.uTurn.value = next === null || state.have[next % 2] !== next ? 0 : cur === 0 ? Math.max(0, Math.min(1, (beatly - 0.31) / 0.19)) : Math.max(0, Math.min(1, (beatly - 0.57) / 0.23));
  },
  fs: /* glsl */ `uniform float uOpen; vec3 scene(vec2 p) { return vec3(1.0, 0.95, 0.84) * uOpen; }`,
};
