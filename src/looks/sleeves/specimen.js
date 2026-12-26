import { PRELUDE } from "../sleeves.js";
import { spectrum } from "../../core/spectrum.js";
import { buildSerpent } from "./serpent.js";

// Specimen (Xervana, "Specimen"): looking down into a drop of pond water on a microscope's stage. The lamp shines up through
// it, olive, with silt drifting by, and there is one living thing in it, from the first second to the last.
// The story: one cell, small in the middle. It divides, and what it divides into is one little creature from the start: two
// cells, four in a row, eight that swim; every cell goes on dividing where it is and finding its place, over the whole of it at once
// (serpent.js), on the beat. On the first drop its cells are its scales and it takes its colours; then it grows limb after limb,
// the wings on the second drop. And it never stops growing: ten times its first size on the screen by the end (SIZE), while the
// water's grains sink away to dust round it (FAR), so it is felt as larger still. The view does nothing else: it never follows
// the music. Its limbs grow by the bar, most of each step on the bar's first beat.
//
// The music: the 24 channels of the spectrum (28 Hz to 16 kHz), each with one part of it to move, by how far it stands out
// from its own last few seconds:
//    0 the swimming wave   1 its stroke and legs   2 its wings       3 its heart
//    4 its tail's fan      5 its reaching arms     6 its hind wings  7 its frill and gills
//    8 to 19 its skin, twelve lengths of it from the neck to the tail (and while it is cells, every twelfth one)
//   20 its tongue         21 its crest            22 its fringes of cilia   23 the glint of its eyes
const LENGTH = 316; // the tables below are in seconds into the track; the drops are at 58 and 178, the last sound at 285
const WHEN = [[0, 0], [38, 0.14], [58, 0.26], [66, 0.31], [100, 0.42], [144, 0.52], [163, 0.54], [178, 0.57], [190, 0.66], [228, 0.82], [264, 0.95], [286, 1], [316, 1]]; // how far its limbs have come
const SIZE = [[0, 0.24], [36, 0.27], [58, 0.33], [100, 0.40], [144, 0.49], [178, 0.56], [230, 0.71], [285, 0.86], [316, 0.92]]; // how large it is on the screen: it never stops growing
const FAR = [[0, 6.4], [58, 3.0], [144, 1.0], [230, 0.42], [316, 0.18]]; // how close we look at the water
// a smooth way through points that never turns back
function through(list) {
  const n = list.length, d = list.slice(1).map((b, i) => (b[1] - list[i][1]) / (b[0] - list[i][0])), m = list.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x) => { let i = 0; while (i < n - 2 && x > list[i + 1][0]) i += 1; const [a, p] = list[i], [b, q] = list[i + 1], h = b - a, t = Math.max(0, Math.min(1, (x - a) / h)), u = 1 - t; return p * (1 + 2 * t) * u * u + m[i] * h * t * u * u + q * t * t * (3 - 2 * t) - m[i + 1] * h * t * t * u; };
}
const when = through(WHEN), ln = (l) => through(l.map(([t, f]) => [t, Math.log(f)])), near = ln(FAR), size = ln(SIZE);

// each channel against its own last few seconds: 0 at its quietest, 1 at its loudest, quick up and softly down
function listen(state, sec, live) {
  const e = state.ear;
  for (let b = 0; b < 24; b += 1) {
    const v = spectrum.values[b] || 0, k = Math.min(1, sec / 3.5);
    state.hi[b] = Math.max(v, state.hi[b] + (v - state.hi[b]) * k);
    state.lo[b] = Math.min(v, state.lo[b] + (v - state.lo[b]) * k);
    const x = Math.max(0, Math.min(1, (v - state.lo[b]) / Math.max(0.09, state.hi[b] - state.lo[b])));
    const goal = x * x * (3 - 2 * x) * live;
    e[b] += (goal - e[b]) * (1 - Math.exp(-sec / (goal > e[b] ? 0.055 : 0.24)));
  }
}

export default {
  name: "Specimen",
  scale: 1.5,
  still: 0.72, // seen from this far out
  uniforms: { uFar: 1, uEye: (T) => new T.Vector2() },
  build(THREE, scene, U, state) {
    state.ear = new Float32Array(24); state.hi = new Float32Array(24); state.lo = new Float32Array(24).fill(1);
    state.serpent = buildSerpent(THREE, scene, U, PRELUDE, state.ear);
  },
  frame(own, U, L, sec, state) {
    listen(state, sec, U.uLive.value);
    const t = Math.max(0, U.uProg.value) * LENGTH, jump = state.t === undefined || Math.abs(t - state.last) > 1.5;
    state.last = t; state.t = jump ? t : state.t + (t - state.t) * Math.min(1, sec / 0.6);
    own.uFar.value = Math.exp(near(state.t));
    const eye = state.serpent(sec, t, when(t), Math.exp(size(state.t)), jump); own.uEye.value.set(eye.x, eye.y);
  },
  fs: /* glsl */ `
uniform float uFar; // how close we look
uniform vec2 uEye; // where: the view goes with it
// one plane of specks in the water, r across, how soft; most of its cells are empty
vec2 specks(vec2 p, float n, float keep, float r, float blur, float seed) {
  p *= n; vec2 i = floor(p), h = hash22(i + seed);
  float some = fract(h.x * 7.3), big = fract(h.y * 5.7); // they gather in drifts, few of them large
  if (some > keep * 2.2 * smoothstep(0.35, 0.8, noise2(i * 0.23 + seed))) return vec2(0.0);
  float R = r * (0.25 + 0.75 * big * big * big);
  vec2 q = rot(h.x * TAU) * (fract(p) - 0.5 - (0.84 - 2.0 * r) * (h - 0.5) - 0.04 * vec2(sin(uT * 0.7 + h.x * 40.0), cos(uT * 0.6 + h.y * 40.0)));
  float d = length(q * vec2(1.0, 1.0 + 1.1 * h.y)) - R * (1.0 + 0.35 * sin(atan(q.y, q.x) * 3.0 + h.y * 9.0));
  float b = min(blur, R * 0.9);
  return vec2(smoothstep(b, -b, d) * (0.45 + 0.55 * fract(h.y * 11.0)), dot(q, vec2(-0.5, 0.7)) / R);
}
// the water, lit from below. p: on the screen. However far we draw back there are always grains of every size in it: each
// sinks away smaller and smaller, while larger ones come in from the front to take its place
vec3 water(vec2 p) {
  float t = uT * 0.05, z = -log2(uFar) + 8.0, zi = floor(z), zf = z - zi, silt = 0.0, all = 0.0, fine = 1.9 * smoothstep(8.0, 10.2, z); // and the larger it is, the finer the dust it swims in
  vec2 w = p + 0.16 * vec2(noise2(p * 1.6 + t) - 0.5, noise2(p * 1.6 - t + 9.0) - 0.5);
  for (int i = 0; i < 4; i++) { float o = float(i) - 1.0 + zf, k = zi - float(i), a = exp2(-abs(o - 0.4 - 0.5 * fine)) * smoothstep(-1.0, 0.0, o) * smoothstep(3.0, 2.0, o); silt += a * noise2(w * 1.1 * exp2(o) + k * 7.3 + vec2(t * 0.8, -t * 0.5)); all += a; }
  silt /= all;
  float lamp = exp(-dot(p - uEye - vec2(-0.08, 0.06), p - uEye - vec2(-0.08, 0.06)) * 0.85);
  vec3 col = mix(vec3(0.105, 0.046, 0.028), vec3(0.385, 0.35, 0.165), lamp * (0.55 + 0.6 * smoothstep(0.25, 0.75, silt)));
  col = mix(col, vec3(0.19, 0.078, 0.048), 0.6 * smoothstep(0.52, 0.3, silt)); // oxblood where the silt lies thick
  float c1 = noise2(w * 5.0 + vec2(t * 2.2, -t)), c2 = noise2(w * 5.6 - vec2(t * 1.7, t) + 7.0);
  col += vec3(0.4, 0.37, 0.2) * pow(1.0 - abs(c1 - c2), 14.0) * 0.07 * lamp; // light bent by the moving water
  vec2 s = vec2(t * 0.5, t * 0.22);
  for (int i = 0; i < 7; i++) {
    float o = float(i) + zf, k = zi - float(i), seen = smoothstep(0.0, 1.0, o - fine) * smoothstep(7.0, 6.0, o), sharp = smoothstep(0.5, 3.0, o); // the largest are nearest, and out of focus
    vec2 a = specks(rot(k * 0.7) * p * exp2(o) + s * (1.0 + 0.3 * sin(k)), 1.7, mix(0.46, 0.36, sharp), mix(0.20, 0.10, sharp), mix(0.11, 0.05, sharp), 3.0 + mod(k, 16.0) * 8.0); a.x *= seen;
    if (mod(k, 3.0) < 0.5) col += vec3(0.36, 0.33, 0.19) * a.x * 0.20 * lamp; else col *= 1.0 - a.x * mix(0.20, 0.40 - 0.35 * clamp(a.y, -1.0, 1.0), sharp); // some shine, the rest are grit lit from one side
  }
  return col;
}
vec3 scene(vec2 p) { vec3 col = max(water(p / uZoom + uEye), 0.0); return col - max(col - 0.75, 0.0) * 0.5; } // the brightest rolls off softly
`,
};
