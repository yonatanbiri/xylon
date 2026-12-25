import { PRELUDE } from "../sleeves.js";
import { spectrum } from "../../core/spectrum.js";

// Corridor (Virtuart, "Tetragrammaton"): running down the pillared hall of a temple with no end, seen through the
// runner's eyes. The pillars are Indian temple pillars (plinth, carved block, shafts, vase, cushion, brackets),
// no two pairs alike and each pair the same on both sides; gods stand in their niches; sometimes they crowd
// together, sometimes they open out. It is always night, lit by a moon that
// drifts a little through the track, and by the strings of light in the stone.
// The gods are a museum's sculptures turned into relief (Cleveland Museum of Art, CC0: analysis/temple-bake.py).
// The run is a glide at one speed, whatever the music does. The music is in the lights, and the hall is one
// instrument: each of the 24 channels has its place, and what it does (how loud, and each new hit) is kept for two
// and a half seconds and read back by distance, so a sound lights what is near at once and then runs off down the hall.
//   pillars   low to high: the bass at the foot, the hats in the crown; lattices and flutes fill up like meters
//   gods      the melody: their lines rise with it, their outlines flash on its notes
//   floor     the lowest channel down the middle, the highest at the walls; claps run across
//   beams     the whole spectrum laid out from the middle to the sides; the ceiling's flowers, the upper half of it
//   the grid  the kick; cells of it light on the hats. The stone itself warms with the bass line.
const TAU = Math.PI * 2, H = 8, ROW = 3.1, OUTER = 6.9, TYPES = 12, AHEAD = 30, NEAR = 5;
const GAP = 4.3, W1 = 0.098, A1 = 11.6, W2 = 0.27, A2 = 2.2; // the pillars' spacing swells and closes: 2.6 to 6 m
const SPEED = 7.2, LONG = 232, KEPT = 32, PAST = 160, PACE = 60, REACH = 8; // metres a second; the track's length; how many pairs of pillars' lights are kept; the past kept (sixtieths of a second); how fast a sound runs off (metres a second), and from how far
const place = (n) => GAP * n + A1 * Math.sin(W1 * n) + A2 * Math.sin(W2 * n + 1.3);
const which = (d) => { let n = d / GAP; for (let i = 0; i < 9; i += 1) n -= (place(n) - d) / (GAP + A1 * W1 * Math.cos(W1 * n) + A2 * W2 * Math.cos(W2 * n + 1.3)); return n; };
const rnd = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const mix = (a, b, t) => a + (b - a) * t, clamp = (x) => Math.max(0, Math.min(1, x)), ss = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

// ---- the pillars' bodies: a stack of courses, each a cross-section carried up a profile
const SQUARE = (a) => Math.min(1 / Math.abs(Math.cos(a) || 1e-9), 1 / Math.abs(Math.sin(a) || 1e-9));
const RECT = (a, p, q) => Math.min(p / Math.abs(Math.cos(a) || 1e-9), q / Math.abs(Math.sin(a) || 1e-9));
const SHAPE = {
  round: () => 1, square: SQUARE,
  eight: (a) => { const s = Math.PI / 4, m = ((a + s / 2 + TAU) % s) - s / 2; return 1 / Math.cos(m); },
  stepped: (a) => Math.max(RECT(a, 1, 0.62), RECT(a, 0.62, 1), 0.84 * SQUARE(a)),
  star: (a) => 0.86 * Math.max(SQUARE(a), SQUARE(a + Math.PI / 4)),
  cross: (a) => Math.max(RECT(a, 1, 0.36), RECT(a, 0.36, 1), 0.44 * SQUARE(a)),
  ribs: (a) => 1 - 0.09 * Math.abs(Math.sin(a * 12)),
};
const PROFILE = {
  flat: () => 1, bulge: (t) => 0.88 + 0.12 * Math.sin(Math.PI * t) ** 0.6, neck: (t) => 1 - 0.16 * Math.sin(Math.PI * t), flare: (t) => 0.62 + 0.38 * t * t * (3 - 2 * t), sink: (t) => 1 - 0.3 * t * t * (3 - 2 * t),
  vase: (t) => 0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.95 * t)) ** 0.7, lip: (t) => 0.8 + 0.2 * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)), corbel: (t) => 0.42 + 0.58 * (t < 0.5 ? 0.5 * (1 - Math.sqrt(1 - 4 * t * t)) : 0.5 * (Math.sqrt(1 - (2 * t - 2) ** 2) + 1)),
};
// what is carved on a course: 0 plain, 1 tall gods, 2 petals, 3 beads, 4 lattice, 5 flutes, 6 circles, 7 garlands, 8 small gods
function courses(k) {
  const r = (i) => rnd(k + 1, i), pick = (i, ...a) => a[Math.floor(r(i) * a.length)], c = [], add = (h, w, shape, kind, n, prof = "flat", rows = 1) => c.push({ h, w, shape, kind, n, prof, rows });
  add(0.32, 1.02, "square", 0, 4); add(0.16, 0.99, pick(1, "square", "stepped"), 2, 28, "lip", 6); add(0.1, 0.86, "square", 3, 40);
  if (r(2) > 0.35) { add(0.62, 0.9, "square", pick(3, 8, 6, 8), 4); add(0.14, 0.95, "square", 2, 28, "lip", 6); } else { add(0.2, 0.9, "stepped", 0, 4, "bulge", 6); add(0.16, 0.8, "stepped", 3, 36); add(0.3, 0.88, "stepped", 7, 16, "bulge", 6); }
  add(0.1, 0.8, "square", 3, 36, "neck", 4);
  const A = pick(4, "square", "square", "stepped", "eight");
  add(1.9 + 0.35 * r(5), 0.74, A, 1, A === "eight" ? 8 : 4); add(0.12, 0.79, A, 3, 32, "lip", 5); add(0.2, 0.72, "eight", 2, 24, "sink", 6);
  const B = pick(6, "eight", "star", "round", "square"), kb = pick(7, 4, 5, 6, 4);
  add(0.8 + 0.4 * r(8), 0.6, B, kb, kb === 5 ? 24 : B === "square" ? 4 : 8); add(0.1, 0.68, "round", 3, 32, "lip", 5); add(0.1, 0.6, "round", 0, 8, "neck", 4); add(0.12, 0.7, "round", 2, 28, "lip", 5);
  if (r(9) > 0.4) add(0.75, 0.58, pick(10, "round", "eight"), pick(11, 8, 7, 5), 8); else { add(0.34, 0.6, "round", 7, 12); add(0.08, 0.66, "round", 3, 32, "lip", 5); add(0.34, 0.57, "round", 5, 20); }
  add(0.42, 0.78, "round", 2, 16, "vase", 12); add(0.1, 0.5, "round", 3, 28); add(0.3, 0.88, pick(12, "ribs", "round"), 5, 24, "lip", 8); add(0.1, 0.56, "round", 0, 8, "neck", 4); add(0.22, 0.9, "round", 2, 24, "flare", 8); add(0.14, 0.92, "square", 3, 36);
  add(0.72, 1.62, "cross", 4, 8, "corbel", 16); add(0.14, 1.66, "cross", 0, 8);
  const all = c.reduce((s, x) => s + x.h, 0); for (const x of c) x.h *= H / all;
  return c;
}
const plain = () => [[0.3, 0.62, "square", 0, 4], [0.14, 0.58, "square", 2, 20, "lip", 5], [1.5, 0.46, "square", 6, 4], [0.12, 0.5, "square", 3, 24, "lip", 5], [3.2, 0.4, "eight", 5, 16], [0.14, 0.48, "round", 3, 24, "lip", 5], [0.3, 0.56, "round", 2, 16, "vase", 8], [0.5, 0.95, "cross", 4, 8, "corbel", 10], [0.5, 1.0, "cross", 0, 8]].map(([h, w, shape, kind, n, prof = "flat", rows = 1]) => ({ h, w, shape, kind, n, prof, rows }));
function lathe(list, cols, fine) {
  const P = [], N = [], O = [], W = [], X = []; let y = 0, was = null;
  for (const c of list) {
    { // the ledge from the course below out or in to this one
      const F = PROFILE[c.prof](0) * c.w, S = SHAPE[c.shape], n0 = P.length / 3, up = was && was[0] > F ? 1 : -1;
      if (was) for (let i = 0; i <= cols; i += 1) { const a = (i / cols) * TAU - Math.PI / 4; for (const q of [was[0] * was[1](a), F * S(a)]) { P.push(Math.cos(a) * q, y, Math.sin(a) * q); N.push(0, up, 0); O.push(0, 0.5, 0.5, 0); W.push(1, 1); } if (i < cols) { const q = n0 + i * 2; X.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } }
      was = [PROFILE[c.prof](1) * c.w, S];
    }
    const rows = Math.max(1, Math.round(c.rows * fine)), S = SHAPE[c.shape], F = PROFILE[c.prof], n0 = P.length / 3, square = c.n === 4;
    const at = (a, t) => { const r = c.w * F(t) * S(a); return [Math.cos(a) * r, y + t * c.h, Math.sin(a) * r]; };
    for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= cols; i += 1) {
      const a = (i / cols) * TAU - Math.PI / 4, t = j / rows, e = 0.012, p = at(a, t), a0 = at(a - e, t), a1 = at(a + e, t), t0 = at(a, Math.max(0, t - 0.02)), t1 = at(a, Math.min(1, t + 0.02));
      const u = a1.map((v, k) => v - a0[k]), v = t1.map((w, k) => w - t0[k]), m = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], l = Math.hypot(...m) || 1;
      const f = Math.min(3, Math.floor((i / cols) * 4 + 1e-6)), face = i === cols ? 4 : f + 0.5 + 0.5 * Math.tan(a - f * (Math.PI / 2));
      P.push(...p); N.push(m[0] / l, m[1] / l, m[2] / l); O.push(c.kind, square ? face : (i / cols) * c.n, t, i / cols); W.push(square ? 2 * c.w * F(t) : (TAU * c.w * F(t) * 1.06) / c.n, c.h);
      if (i < cols && j < rows) { const q = n0 + j * (cols + 1) + i, b = q + cols + 1; X.push(q, b, q + 1, q + 1, b, b + 1); }
    }
    y += c.h;
  }
  return { P, N, O, W, X };
}
// a long or crossing beam: a box, its courses carved
function box(g, x0, x1, y0, y1, z0, z1, along, kind, tile) {
  const face = (a, b, c, d, n, len, high, k) => { const q = g.P.length / 3; for (const [p, u, v] of [[a, 0, 0], [b, 1, 0], [c, 1, 1], [d, 0, 1]]) { g.P.push(...p); g.N.push(...n); g.O.push(k, (u * len) / tile, v, along ? 1 : 0); g.W.push(along ? -tile : tile, high); } g.X.push(q, q + 1, q + 2, q, q + 2, q + 3); };
  if (along) for (const [x, n] of [[x0, -1], [x1, 1]]) face([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], [n, 0, 0], z1 - z0, y1 - y0, kind); else for (const [z, n] of [[z0, -1], [z1, 1]]) face([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, n], x1 - x0, y1 - y0, kind);
  for (const [y, n] of [[y0, -1], [y1, 1]]) if (along) face([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], [0, n, 0], z1 - z0, x1 - x0, 0); else face([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, n, 0], x1 - x0, z1 - z0, 0);
}
const empty = () => ({ P: [], N: [], O: [], W: [], X: [] });

const COMMON = /* glsl */ `
uniform float uFlip, uGone, uExp, uLate, uTick, uWave[4], uFrom[4], uGlow[${KEPT}]; uniform sampler2D uPast; uniform vec3 uEye, uMoon, uHi, uLo; uniform mat3 uCam;
// a channel (0..23) as it was when its sound left for a spot this far ahead: how loud, and how fresh a hit
vec2 heard(float ch, float ahead, float from) { float age = max(0.0, (max(0.0, ahead - from) / ${PACE.toFixed(1)}) * 60.0 - uLate); return textureLod(uPast, vec2((floor(ch + 0.5) + 0.5) / 24.0, (age + 0.5) / ${PAST.toFixed(1)}), 0.0).rg; }
float glow(float id) { return uGlow[int(mod(id + 0.5, ${KEPT.toFixed(1)}))]; }
vec4 clip(vec3 at) { at.y *= uFlip; vec3 v = (at - uEye) * uCam; float s = 1.36 * uZoom * min(uRes.x, uRes.y), w = -v.z; return vec4(v.x * s / uRes.x, v.y * s / uRes.y, 1.0011 * w - 0.2001, w); }
float place(float n) { return ${GAP.toFixed(3)} * n + ${A1.toFixed(3)} * sin(${W1.toFixed(4)} * n) + ${A2.toFixed(3)} * sin(${W2.toFixed(4)} * n + 1.3); }
float which(float d) { float n = d / ${GAP.toFixed(3)}; for (int i = 0; i < 5; i++) n -= (place(n) - d) / (${GAP.toFixed(3)} + ${(A1 * W1).toFixed(4)} * cos(${W1.toFixed(4)} * n) + ${(A2 * W2).toFixed(4)} * cos(${W2.toFixed(4)} * n + 1.3)); return n; }
// the sky, its low light, a far line of hills
vec3 sky(vec3 d) {
  float up = max(d.y, 0.0);
  vec3 c = mix(uLo, uHi, 1.0 - exp(-up * 4.2));
  vec3 moon = normalize(uMoon); float m = max(dot(d, moon), 0.0); c += vec3(0.5, 0.6, 0.8) * (0.10 * pow(m, 260.0) + 1.5 * smoothstep(0.99986, 0.99991, m) * (0.75 + 0.25 * noise3(d * 180.0)));
  float a = atan(d.x, -d.z), hill = 0.028 + 0.05 * noise2(vec2(a * 6.0, 2.0)) + 0.012 * noise2(vec2(a * 31.0, 5.0));
  float near_ = -0.01 + 0.03 * noise2(vec2(a * 9.0, 9.0)) + 0.014 * noise2(vec2(a * 90.0, 3.0)); // and trees before them
  c = mix(mix(uLo * 0.55, uHi * 0.35, 0.4), c, smoothstep(hill - 0.002, hill + 0.002, d.y));
  return mix(mix(uLo * 0.16, uHi * 0.10, 0.5) * (0.8 + 0.4 * noise2(vec2(a * 60.0, d.y * 200.0))), c, smoothstep(near_ - 0.002, near_ + 0.003, d.y));
}
`;
const FRAG = /* glsl */ `
uniform sampler2D uStone, uStoneN, uGods, uDeep;
float line(float d, float w, float px) { return smoothstep(w + px * 0.75, w - px * 0.75, d) * min(1.0, 2.2 * w / px); }
float girth(float y) { return 0.62 + 0.34 * smoothstep(1.0, 0.5, y) + 0.14 * smoothstep(3.9, 3.5, y) + 0.8 * smoothstep(6.7, 7.8, y); }
// how much of a far light gets in: under the eaves, over the parapet, between the pillars
float between(vec3 p, vec3 s) {
  float o = 1.0, side = sign(s.x);
  for (int i = 0; i < 3; i++) {
    float x = i == 0 ? ${ROW} * side : i == 1 ? ${OUTER} * side : -${ROW} * side, t = (x - p.x) / s.x; if (t < 0.9 || (uFlip < 0.0 && i == 2)) continue;
    vec3 c = p + s * t; float n = which(uGone - c.z), d = abs(uGone - c.z - place(floor(n + 0.5))), r = i == 1 ? 0.44 : girth(c.y), soft = 0.012 + 0.012 * t;
    o *= smoothstep(r - soft, r + soft, d) * smoothstep(soft, -soft, c.y - (i == 1 ? 6.55 : 7.75)) * (i == 1 ? smoothstep(-soft, soft, c.y - 1.0) : 1.0);
    if (o < 0.004) return 0.0;
  }
  return o;
}
// n the carved normal, g the wall's own, ao how open the spot is
vec3 lit(vec3 base, vec3 p, vec3 n, vec3 g, float ao, float gloss) {
  vec3 V = normalize(uEye - p), c = vec3(0.0); float open = smoothstep(0.0, 7.0, abs(p.x)) * 0.55 + 0.32;
  float out_ = max(n.x * sign(p.x), 0.0); // the open sides, one at each hand
  vec3 air = mix(uLo, uHi, 0.45); c += air * ao * (open * (0.30 + 0.5 * abs(n.x)) + 0.12 * max(n.y, 0.0)) * 0.85;
  { vec3 m = normalize(uMoon); float nl = max(dot(n, m), 0.0) * smoothstep(-0.02, 0.2, dot(g, m)); if (nl > 0.0) { float s = between(p, m); c += vec3(0.36, 0.47, 0.66) * nl * s; c += vec3(0.27, 0.36, 0.52) * s * gloss * pow(max(dot(n, normalize(m + V)), 0.0), 40.0); } }
  // the strings' own light on the stone round them, brighter and dimmer with the pillar it comes from
  float nn = which(uGone - p.z), k = floor(nn), near_ = nn - k, warm = mix(glow(k), glow(k + 1.0), smoothstep(0.0, 1.0, near_)); vec3 l = vec3(sign(p.x) * ${ROW} - p.x, 2.6 - p.y, 0.0); float d2 = dot(l, l); l /= sqrt(d2 + 1e-4);
  float by = abs(p.x) < 2.3 || p.y > 7.9 ? 0.35 + 0.65 * max(dot(n, l), 0.0) : 0.55 + 0.45 * max(-n.x * sign(p.x), 0.0); // the floor and ceiling are lit from the pillars, the pillars from each other
  c += vec3(1.0, 0.50, 0.17) * warm * by * mix(0.25, 1.0, ao * ao) * 0.062 / (1.0 + 0.045 * d2);
  return base * c;
}
vec3 haze(vec3 c, vec3 p) { float d = length(p - uEye), f = 1.0 - exp(-pow(d / 78.0, 1.7)); return mix(c, mix(uLo, uHi, 0.35) * 0.62, f); }
vec3 show(vec3 c) { return pow(aces(c * uExp), vec3(0.4545)); }
const vec3 GOLD = vec3(1.0, 0.60, 0.10), AMBER = vec3(1.0, 0.30, 0.03);
// the kick's grid: where its light is now, down the hall
float wave(float d, out float edge) { float w = 0.0; edge = 0.0; for (int i = 0; i < 4; i++) { float at = d - uFrom[i] - ${REACH.toFixed(1)} - uWave[i] * ${PACE.toFixed(1)}, a = exp(-uWave[i] * 0.9) * smoothstep(-0.01, 0.05, uWave[i]); w += (at > 0.0 ? exp(-at * at / 3.0) : exp(at / 11.0)) * a; edge += exp(-at * at / 5.0) * a; } return w * uLive; }
`;
const VERT = /* glsl */ `
attribute vec4 aO, aAt; attribute vec2 aW; varying vec3 vP, vN; varying vec4 vO; varying vec2 vW; flat varying vec3 vI;
void main() {
  vec3 p = position; p.xz *= aAt.w; p.x *= aAt.y; vN = vec3(normal.x * aAt.y, normal.yz); p.x += aAt.y * abs(uRowX); p.z += aAt.x; vP = p; vO = aO; vW = abs(aW);
  if (aW.x < 0.0) vO.y = (uGone - mod(uGone, 1.0) - p.z + mod(uGone, 1.0)) / -aW.x;
  vI = vec3(aAt.z, aAt.y, aO.x); gl_Position = clip(p);
}`;
const STONE_FS = /* glsl */ `
varying vec3 vP, vN; varying vec4 vO; varying vec2 vW; flat varying vec3 vI;
// the carving: x how far it stands out (metres), y the thin line set into it (distance to it, metres)
vec2 carve(int kind, vec2 uv, vec2 w, float seed) {
  float f = fract(uv.x) - 0.5, c = floor(uv.x); vec2 p = vec2(f * w.x, (uv.y - 0.5) * w.y); float rim = min(min(0.5 - abs(f), 0.5) * w.x, (0.5 - abs(uv.y - 0.5)) * w.y);
  if (kind == 0) return vec2(0.004 * smoothstep(0.0, 0.02, rim), 1.0);
  if (kind == 2) { // two rows of petals
    float a = abs(f), up = uv.y, r = a / (0.46 * sqrt(max(1.0 - up * up, 0.0)) + 1e-3), b = abs(fract(uv.x + 0.5) - 0.5) / (0.46 * sqrt(max(1.0 - up * up * 0.8, 0.0)) + 1e-3);
    return vec2(max(0.028 * sqrt(max(1.0 - r * r, 0.0)), 0.014 * sqrt(max(1.0 - b * b, 0.0))), abs(r - 1.0) * 0.4 * w.x);
  }
  if (kind == 3) { float r = length(p) / (0.42 * min(w.x, w.y)); return vec2(0.03 * sqrt(max(1.0 - r * r, 0.0)), 1.0); }
  if (kind == 4) { // diamonds with a flower in each, leaves between
    float t = max(0.16, w.x / max(1.0, floor(w.x / 0.26))); vec2 q = p / t, g = abs(fract(q) - 0.5), h = fract(q) - 0.5; float d = abs(g.x + g.y - 0.5) * t * 0.707, r = length(h), a = atan(h.y, h.x), r2 = length(g - 0.5), a2 = atan(g.y - 0.5, g.x - 0.5);
    float flower = 0.02 * sqrt(max(1.0 - pow(r / (0.2 + 0.07 * cos(a * 6.0)), 2.0), 0.0)), leaf = 0.016 * sqrt(max(1.0 - pow(r2 / (0.19 + 0.08 * cos(a2 * 4.0)), 2.0), 0.0));
    return vec2(max(max(0.022 * smoothstep(0.022, 0.012, d), flower), leaf) * smoothstep(0.0, 0.02, rim), d);
  }
  if (kind == 5) { float x = abs(f) * 2.0; return vec2(0.05 * w.x / 0.2 * sqrt(max(1.0 - x * x * 0.96, 0.0)), (1.0 - x) * 0.5 * w.x); }
  if (kind == 6) { // circles through each other's middles
    float t = min(w.x, w.y) / 5.2; vec2 q = p / t; float d = 9.0; vec2 k = vec2(1.0, 1.7320508); for (int i = 0; i < 2; i++) { vec2 o = q - k * 0.5 * float(i), m = mod(o + k * 0.5, k) - k * 0.5; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) d = min(d, abs(length(m - k * vec2(x, y)) - 1.0)); }
    float R = length(q), in_ = step(R, 2.12); d = in_ > 0.5 ? d : 9.0; d = min(d, abs(R - 2.16)); d = min(d, abs(R - 2.34)) * t; float frame = smoothstep(0.045, 0.03, rim);
    return vec2(0.02 * frame + 0.012 * smoothstep(2.4, 2.36, R) - 0.012 * smoothstep(0.009, 0.004, d), d);
  }
  if (kind == 7) { // garlands hung from knots
    float s = 0.30 + 0.42 * 4.0 * f * f, d = abs(uv.y - s) * w.y, bead = 0.018 * smoothstep(0.03, 0.0, d) * (0.6 + 0.4 * sin(f * w.x * 260.0)); float knot = length(vec2((abs(f) - 0.5) * w.x, (uv.y - 0.74) * w.y));
    float tassel = abs(f) * w.x < 0.012 && uv.y < s ? 0.012 : 0.0; return vec2(max(max(bead, 0.03 * sqrt(max(1.0 - knot * knot * 900.0, 0.0))), tassel) + 0.012 * smoothstep(0.86, 0.9, uv.y), abs(uv.y - s - 0.1) * w.y);
  }
  // a niche: two little pillars and an arch of leaves over a god
  float hw = 0.5 * w.x, hh = 0.5 * w.y, aw = hw * 0.80, spring = hh * 0.92 - aw * 0.75; float top_ = p.y > spring ? length(vec2(p.x, (p.y - spring) * 1.33)) : abs(p.x), d = max(top_ - aw, -(p.y + hh * 0.94));
  float cusp = p.y > spring ? 0.012 * cos(atan(p.y - spring, p.x) * 18.0) : 0.0, ring = smoothstep(0.03, 0.015, abs(d + cusp - 0.03));
  return vec2(d > 0.0 ? 0.045 + 0.02 * ring + (p.y <= spring ? 0.012 * sin(p.y * 70.0) * ring : 0.0) : 0.0, abs(d - 0.085));
}
void main() {
  int kind = int(vI.z + 0.5); vec3 g = normalize(vN); if (dot(g, uEye - vP) < 0.0) g = -g; float seed = vI.x; vec2 uv = vO.xy; uv = vO.yz;
  float dist = length(vP - uEye), px = max(dist * 1.15 / min(uRes.x, uRes.y), 1e-4), far = smoothstep(70.0, 30.0, uFlip < 0.0 ? dist * 1.8 : dist), d = uGone - vP.z;
  vec3 T = normalize(abs(g.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : cross(vec3(0.0, 1.0, 0.0), g)), B = cross(g, T); if (dot(dFdx(vP), T) * dFdx(vO.y) + dot(dFdy(vP), T) * dFdy(vO.y) < 0.0) T = -T; if (B.y < 0.0) B = -B;
  vec2 h = carve(kind, uv, vW, seed); vec3 n = g; float ao = 1.0, tone = 1.0; float e = max(0.004, px), fig = 0.0, body = 0.0, who = 10.0, tallness = 0.0;
  if (far > 0.0) { float hx = carve(kind, uv + vec2(e / vW.x, 0.0), vW, seed).x, hy = carve(kind, uv + vec2(0.0, e / vW.y), vW, seed).x; vec2 s = clamp(vec2(hx - h.x, hy - h.x) / e, -2.0, 2.0) * far; n = normalize(g - T * s.x - B * s.y); ao = mix(1.0, 0.62 + 12.0 * clamp(h.x, 0.0, 0.032), far * (kind == 0 ? 0.0 : 1.0)); }
  if ((kind == 1 || kind == 8) && dist < 60.0) { // the god in the niche
    float id = floor(uv.x), pickd = hash11(id * 7.3 + seed * 31.7 + floor(vP.y) * 0.0), cell; if (kind == 1) { int a[7] = int[7](0, 1, 3, 4, 5, 8, 9); cell = float(a[int(pickd * 6.99)]); } else { int a[6] = int[6](2, 6, 7, 10, 11, 4); cell = float(a[int(pickd * 5.99)]); }
    vec2 p = vec2((fract(uv.x) - 0.5) * vW.x, uv.y * vW.y); float tall = kind == 1 ? min(vW.y * 0.93, vW.x * 1.66) : vW.y * 1.32; vec2 q = vec2(p.x / (tall * 0.5) + 0.5, (p.y - 0.03 * vW.y) / tall);
    if (q.x > 0.01 && q.x < 0.99 && q.y > 0.012 && q.y < 0.99 && h.x < 0.01) {
      vec2 at = vec2((mod(cell, 6.0) + q.x) / 6.0, 1.0 - (floor(cell / 6.0) + 1.0 - q.y) / 2.0); vec2 dx = dFdx(vP) .xy, gx = vec2(px / (tall * 3.0), 0.0), gy = vec2(0.0, px / (tall * 2.0));
      vec3 r = textureGrad(uGods, at, gx, gy).rgb; float z = textureGrad(uDeep, at, gx, gy).r, on = smoothstep(0.03, 0.14, z); vec2 s = (r.rg * 2.0 - 1.0) * 1.25; vec3 gn = normalize(g * max(0.25, sqrt(max(0.0, 1.0 - dot(s, s)))) + T * s.x + B * s.y);
      n = normalize(mix(n, gn, on)); ao = mix(0.42 + 0.2 * smoothstep(0.0, 0.03, z), mix(0.45, 1.12, smoothstep(0.15, 0.75, z)) * mix(0.55, 1.35, r.b), on); tone = mix(0.86, 0.9 + 0.35 * (r.b - 0.5), on);
#ifdef STRINGS
      // strings of light laid over the body: round its edge, and along its heights like the lines on a map
      { float b = max(px, tall * 0.0045); vec2 bx = vec2(b / (tall * 3.0), 0.0), by = vec2(0.0, b / (tall * 2.0)); float z0 = textureGrad(uDeep, at, bx * 1.6, by * 1.6).r; vec2 dz = vec2(textureGrad(uDeep, at + bx, bx * 1.6, by * 1.6).r, textureGrad(uDeep, at + by, bx * 1.6, by * 1.6).r) - z0; float s_ = max(length(dz) / b, 1e-3);
        float m = max(px, tall * 0.013); vec2 mx = vec2(m / (tall * 3.0), 0.0), my = vec2(0.0, m / (tall * 2.0)); float y0 = textureGrad(uDeep, at, mx * 2.0, my * 2.0).r, ys = max(length(vec2(textureGrad(uDeep, at + mx, mx * 2.0, my * 2.0).r, textureGrad(uDeep, at + my, mx * 2.0, my * 2.0).r) - y0) / m, 1e-3); // the inner ones smoother
        const float K = 4.0; float lev = y0 * K + 0.35, room = 1.0 / (K * ys), thin = 0.0011 + 0.0007 * tall; body = on; tallness = q.y; who = 7.0 + mod(id * 3.0 + floor(which(d) + 0.5) * 4.0, 11.0);
        fig = max(line(abs(z0 - 0.10) / s_, thin * 1.35, px), 0.7 * line(abs(fract(lev) - 0.5) / (K * ys), thin, px) * smoothstep(5.0, 11.0, room / px) * smoothstep(0.12, 0.2, z0)) * smoothstep(34.0, 14.0, dist); }
#endif
    }
  }
  vec2 st = abs(g.y) > 0.9 ? vP.xz + vec2(0.0, -mod(uGone, 64.0)) : vec2(vO.w > 0.0 && vW.x > 0.0 ? uv.x * vW.x : vP.x, vP.y); st += seed * 7.7; st *= 0.55;
  vec3 tex = texture2D(uStone, st).rgb, tn = texture2D(uStoneN, st).rgb * 2.0 - 1.0; n = normalize(n + (T * tn.x + B * tn.y) * 0.55 * far);
  tex = mix(tex, vec3(dot(tex, vec3(0.33))), 0.45); vec3 base = tex * tex * vec3(3.2, 2.85, 2.4) * tone * mix(0.86, 1.12, hash11(seed * 91.0 + 3.0)); base *= 0.72 + 0.5 * noise3(vec3(st * 1.3, seed * 9.0)); base *= mix(0.62, 1.0, smoothstep(0.0, 0.7, vP.y)); // darker where feet and water reach
  ao *= mix(0.55, 1.0, smoothstep(0.0, 0.6, vP.y)) * mix(0.6, 1.0, smoothstep(8.6, 6.6, vP.y));
  vec3 col = lit(base, vP, n, g, clamp(ao, 0.0, 1.25), 0.05);
#ifdef STRINGS
  // the fine lines in the stone: each course is a channel, low ones at the foot and high ones in the crown
  float ahead = -vP.z, high = clamp((vP.y + (0.5 - uv.y) * vW.y) / 8.0, 0.0, 1.0) * 23.0, bar = 1.0;
#ifdef BEAM
  high = vO.w > 0.5 ? (abs(vP.x) < 5.0 ? 15.0 : vP.y < 2.0 ? 2.0 : 20.0) : abs(vP.x) / 7.2 * 23.0; // across the hall: the whole spectrum, from the middle out
#endif
  vec2 a_ = heard(high, ahead, ${REACH.toFixed(1)});
#ifndef BEAM
  if (kind == 4 || kind == 5) bar = mix(0.22, 1.0, smoothstep(0.10, -0.10, uv.y - 0.1 - 1.05 * a_.x)); // fills up like a meter
#endif
  float ln = line(h.y, 0.0028, px) * far, power = (0.045 + (0.85 * a_.x * a_.x + 1.25 * a_.y) * bar) * (0.25 + 0.75 * uLive);
  // the grid the kick sends: even rings and uprights, a finer one inside
  float edge, w = wave(d, edge), rows = abs(fract(vP.y / 0.16) - 0.5) * 0.16, per = vO.w * 48.0, gird = max(length(vec2(dFdx(vO.w), dFdy(vO.w))), 1e-6), ups = abs(fract(per) - 0.5) / 48.0 / gird * px, pu = px;
  float grid = max(line(0.08 - rows, 0.0032, px), line(max(0.0, 0.5 / 48.0 / gird * px - ups), 0.0032, pu)), fine = max(line(abs(fract(vP.y / 0.04) - 0.5) * 0.04, 0.0012, px), line(abs(fract(per * 4.0) - 0.5) / 192.0 / gird * px, 0.0012, pu)) * smoothstep(16.0, 6.0, dist), web = max(line(abs(fract(vP.y / 0.032) - 0.5) * 0.032, 0.0011, px), line(abs(fract(per * 5.0) - 0.5) / 240.0 / gird * px, 0.0011, pu));
  if (abs(g.y) > 0.97) grid = fine = 0.0; // not on the ledges
#ifdef BEAM
  grid = fine = 0.0; ln *= 0.8;
#endif
  grid *= 1.0 - 0.9 * body; fine *= 1.0 - 0.9 * body;
  // cells of the grid that the hats fill in, others each time
  float cell_ = 0.0, fill = 0.0; if (uFlip > 0.0 && dist < 40.0) { cell_ = hash21(vec2(floor(per + 0.5) + seed * 50.0, floor(vP.y / 0.16 + 0.5)) + uTick * 1.37); float tick = heard(20.0 + floor(cell_ * 97.0 - 3.0 * floor(cell_ * 32.333)), ahead, ${REACH.toFixed(1)}).y; fill = step(0.93, cell_) * tick * step(abs(g.y), 0.97) * (1.0 - body) * smoothstep(40.0, 16.0, dist); }
#ifdef BEAM
  fill = 0.0;
#endif
  vec2 note = heard(who, ahead, ${REACH.toFixed(1)}); float risen = smoothstep(0.08, -0.08, tallness - 0.12 - note.x); // the melody goes up the body
  float facing = 0.35 + 0.65 * abs(dot(g, normalize(uEye - vP)));
  vec3 pale = vec3(1.0, 0.86, 0.55), lum = mix(mix(AMBER, GOLD, 0.35 + 0.65 * high / 23.0), pale, 0.45 * a_.y) * ln * power + (mix(AMBER, vec3(1.0, 0.80, 0.42), sat(edge)) * grid * (0.21 * w + 0.60 * edge) + AMBER * fine * 0.11 * w + mix(GOLD, pale, 0.4) * fill * (0.035 + 0.9 * web)) * facing
    + mix(GOLD, pale, 0.4 + 0.5 * note.y) * fig * (0.06 + 0.25 * note.x + 0.75 * note.x * note.x * risen + 1.35 * note.y) * (0.25 + 0.75 * uLive);
  col += lum / uExp * 1.7;
#endif
  gl_FragColor = vec4(show(haze(col, vP)), 1.0);
}`;
const FLOOR_FS = /* glsl */ `
varying vec3 vP; uniform sampler2D uMirror;
float vein(vec2 p, float w) { float n = fbm2(p) - 0.5; return smoothstep(w, 0.0, abs(n)); }
void main() { // one unbroken sheet of dark marble, polished until it is a mirror
  float d = uGone - vP.z, dist = length(vP - uEye), px = dist * 1.15 / min(uRes.x, uRes.y); vec3 V = normalize(vP - uEye); float py = px / max(0.05, -V.y);
  vec2 q = vec2(vP.x, d), g_ = mat2(0.82, 0.57, -0.57, 0.82) * q, bend = vec2(noise2(q * 0.3 + 3.0), noise2(q * 0.3 + 9.0)) * 0.9; /* veins that all run one way, as they do in a slab */ float calm = smoothstep(30.0, 8.0, dist);
  float cloud = fbm2(q * 0.45 + bend), v1 = vein(g_ * vec2(0.85, 0.13) + bend, 0.012 + py * 0.3), v2 = vein(g_ * vec2(2.3, 0.42) + bend * 1.6 + 20.0, 0.010 + py * 0.8) * calm;
  vec3 base = mix(vec3(0.050, 0.046, 0.050), vec3(0.150, 0.132, 0.120), cloud * cloud * 1.5) + vec3(0.34, 0.30, 0.25) * (0.26 * v1 * (0.3 + cloud) + 0.08 * v2);
  float nn = which(d), foot = length(vec2(abs(abs(vP.x) - ${ROW}), d - place(floor(nn + 0.5)))), ao = 0.35 + 0.65 * smoothstep(0.9, 2.2, foot);
  vec3 c = lit(base, vP, vec3(0.0, 1.0, 0.0), vec3(0.0, 1.0, 0.0), ao, 0.0);
  // the grid laid on it: even lines, and lights that stream along them, each line with a channel of its own
  float edge, w = wave(d, edge), cell = 0.44, lane = floor(vP.x / cell + 0.5), row = floor(d / cell + 0.5), lx = abs(vP.x - lane * cell), lz = abs(d - row * cell);
  vec2 a1 = heard(min(23.0, abs(lane) * 1.5), -vP.z, 2.0), a2 = heard(13.0 + mod(row, 5.0), -vP.z, 2.0); // each long line is a channel, and its sounds shoot off along it from the runner's feet
  float g1 = line(lx, 0.0030, px), g2 = line(lz, 0.0030, py) * smoothstep(0.30, 0.08, py), halo1 = 0.6 * exp(-lx * lx / 0.0011), halo2 = exp(-lz * lz / 0.0011) * smoothstep(0.12, 0.03, py), fade = smoothstep(120.0, 25.0, dist), live = 0.25 + 0.75 * uLive;
  float fine = max(line(abs(fract(vP.x / 0.11 + 0.5) - 0.5) * 0.11, 0.0011, px), line(abs(fract(d / 0.11 + 0.5) - 0.5) * 0.11, 0.0011, py)) * smoothstep(12.0, 4.0, dist);
  float p1 = 0.45 * a1.x * a1.x * a1.x + 1.65 * a1.y, p2 = 0.18 * a2.x * a2.x + 0.85 * a2.y, still_ = 0.04 + 0.10 * w + 0.60 * edge;
  float tile = hash21(vec2(floor(vP.x / cell), floor(d / cell)) + uTick * 0.73), glowing = step(0.90, tile) * heard(3.0 + floor(fract(tile * 57.0) * 6.0), -vP.z, 2.0).y * smoothstep(0.25, 0.06, py); // squares of it, on the bass notes
  vec3 hot = vec3(1.0, 0.86, 0.55), lum = mix(AMBER, GOLD, 0.6) * max(g1, g2) * still_ + mix(GOLD, hot, sat(a1.y)) * (g1 + 0.12 * halo1) * p1 + mix(GOLD, hot, 0.4) * (g2 + 0.10 * halo2) * p2 + AMBER * fine * 0.08 * w + GOLD * glowing * (0.02 + 0.5 * max(line(abs(fract(vP.x / 0.088) - 0.5) * 0.088, 0.0012, px), line(abs(fract(d / 0.088) - 0.5) * 0.088, 0.0012, py)));
  c += lum * live * fade / uExp * 1.5;
  // what it gives back
  vec2 at = gl_FragCoord.xy / uRes + (vec2(noise2(q * 1.1), noise2(q * 1.1 + 31.0)) - 0.5) * 0.0015 * calm; float fres = pow(1.0 - max(-V.y, 0.0), 4.0), k = mix(0.46, 0.90, fres) * (0.90 + 0.10 * cloud);
  vec3 back = pow(textureLod(uMirror, at, 0.2).rgb, vec3(2.2)) * 0.88 + pow(textureLod(uMirror, at, 2.4).rgb, vec3(2.2)) * 0.20, own_ = pow(show(haze(c, vP)), vec3(2.2));
  gl_FragColor = vec4(pow(own_ * (1.0 - 0.72 * k) + back * k, vec3(0.4545)), 1.0);
}`;
const ROOF_FS = /* glsl */ `
varying vec3 vP;
void main() { // coffers, a lotus in each
  float d = uGone - vP.z, dist = length(vP - uEye), far = smoothstep(60.0, 22.0, dist); vec2 q = vec2(vP.x + 0.75, d) / 1.5, f = fract(q) - 0.5; vec2 a = abs(f); float e = max(a.x, a.y), r = length(f), an = atan(f.y, f.x), m = 0.0; vec2 dir = a.x > a.y ? vec2(sign(f.x), 0.0) : vec2(0.0, sign(f.y));
  float s1 = smoothstep(0.40, 0.42, e) - smoothstep(0.45, 0.47, e), s2 = smoothstep(0.32, 0.335, e) - smoothstep(0.36, 0.375, e), pet = 0.24 + 0.05 * abs(cos(an * 6.0)), in_ = step(r, pet);
  vec2 slope = dir * (s1 + 0.7 * s2) * 1.1 + in_ * normalize(f + 1e-5) * (1.1 * r / pet - 0.35) + in_ * vec2(-sin(an), cos(an)) * sin(an * 12.0) * 0.5;
  vec3 g = vec3(0.0, -1.0, 0.0), n = normalize(g + vec3(slope.x, 0.0, -slope.y) * far); vec2 st = vec2(vP.x, -mod(d, 64.0)) * 0.55; vec3 tex = texture2D(uStone, st).rgb; tex = mix(tex, vec3(dot(tex, vec3(0.33))), 0.45); vec3 base = tex * tex * vec3(3.0, 2.65, 2.2) * (0.7 + 0.5 * hash21(floor(q)));
  float ao = mix(0.62, mix(0.45, 0.8, smoothstep(0.40, 0.46, e)) + 0.2 * in_, far);
  vec3 col = lit(base, vP, n, g, ao, 0.0);
  // strings of light in the ceiling: round every coffer and every petal, and long ones down the whole hall
  vec3 V = normalize(vP - uEye); float px = dist * 1.15 / min(uRes.x, uRes.y) / 1.5, py = px / max(0.10, V.y), pw = mix(px, py, 0.6), row = floor(q.y), colm = floor(q.x);
  float sq = abs(e - 0.385), wd = a.x > a.y ? px : py;
  float petal = abs(r - pet) * 0.8, inner = abs(r - 0.13 - 0.03 * cos(an * 12.0)), eye_ = abs(r - 0.05), star = abs(abs(f.x) + abs(f.y) - 0.52) * 0.707;
  float close = smoothstep(46.0, 14.0, dist), l1 = line(petal, 0.0026, pw), l2 = max(line(inner, 0.0019, pw), line(eye_, 0.0019, pw)) * smoothstep(20.0, 9.0, dist), l3 = line(sq, 0.0024, wd), l4 = line(star, 0.0017, pw) * smoothstep(24.0, 10.0, dist) * step(e, 0.385);
  float runs = line(abs(a.x - 0.5), 0.0034, px) + 0.8 * line(abs(a.x - 0.462), 0.0022, px); // along the hall
  float edge, w = wave(d, edge), live = 0.25 + 0.75 * uLive, out_ = abs(colm + 0.5 - 0.5); vec2 a1 = heard(11.0 + mod(out_ * 3.0 + mod(row, 3.0), 13.0), -vP.z, ${REACH.toFixed(1)}), a2 = heard(23.0 - mod(abs(floor(q.x + 0.5)), 6.0), -vP.z, 2.0); // a flower to a channel, the upper half of them; the long lines are the hats
  vec3 pale = vec3(1.0, 0.86, 0.55), lum = mix(GOLD, pale, 0.5 * a1.y) * (max(l1, l2 * (0.3 + 1.2 * a1.y)) + 0.55 * max(l3, l4)) * close * (0.05 + 0.85 * a1.x * a1.x + 1.25 * a1.y + 0.20 * w + 0.40 * edge) + mix(GOLD, pale, 0.5) * runs * smoothstep(95.0, 30.0, dist) * (0.05 + 0.5 * a2.x * a2.x + 1.4 * a2.y + 0.4 * edge);
  col += lum * live / uExp * 1.5;
  gl_FragColor = vec4(show(haze(col, vP)), 1.0);
}`;

export default {
  name: "Corridor",
  scale: 1.35,
  samples: 2,
  still: 1,
  uniforms: {},
  build(THREE, scene, U, state) {
    const at = (f) => new URL(`../../../data/temple/${f}`, import.meta.url).href;
    const pic = (f, wrap) => new THREE.TextureLoader().loadAsync(at(f)).then((t) => { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t; });
    const v3 = () => ({ value: new THREE.Vector3() }), own = { uFlip: { value: 1 }, uMirror: { value: null }, uGone: { value: 0 }, uExp: { value: 2.7 }, uPast: { value: null }, uLate: { value: 0 }, uTick: { value: 0 }, uWave: { value: [9, 9, 9, 9] }, uFrom: { value: [0, 0, 0, 0] }, uGlow: { value: new Array(KEPT).fill(0) }, uEye: v3(), uMoon: v3(), uHi: { value: new THREE.Vector3(0.0035, 0.0065, 0.018) }, uLo: { value: new THREE.Vector3(0.010, 0.016, 0.034) }, uCam: { value: new THREE.Matrix3() }, uStone: { value: null }, uStoneN: { value: null }, uGods: { value: null }, uDeep: { value: null } };
    state.past = new Uint8Array(24 * 4 * PAST); own.uPast.value = Object.assign(new THREE.DataTexture(state.past, 24, PAST, THREE.RGBAFormat, THREE.UnsignedByteType), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
    Object.assign(state, { own, hi: new Float32Array(24).fill(0.3), lo: new Float32Array(24), ear: new Float32Array(24), hit: new Float32Array(24), slow: new Float32Array(24), rest: new Float32Array(24), seen: new Float32Array(48), late: 0, scene, eye: new THREE.Camera() });
    const pause = () => new Promise((r) => setTimeout(r, 0)), uniforms = { ...U, ...own }, HEAD = PRELUDE.replace("varying vec2 vUv;", "");
    const attr = (g, d) => { for (const [k, a, n] of [["position", d.P, 3], ["normal", d.N, 3], ["aO", d.O, 4], ["aW", d.W, 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(d.X), 1)); return g; };
    const mat = (x, fs, vs = VERT, def = {}) => new THREE.ShaderMaterial({ uniforms: { ...uniforms, uRowX: { value: x } }, defines: def, vertexShader: `${HEAD}${COMMON}uniform float uRowX;\n${vs}`, fragmentShader: `${HEAD}${COMMON}${FRAG}${fs}`, side: THREE.DoubleSide });
    const put = (g, m, order = 1) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };
    const many = (data, m, max, order = 1) => { const g = attr(new THREE.InstancedBufferGeometry(), data), a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aAt", a); g.instanceCount = 0; put(g, m, order); return { g, a, n: 0 }; };
    (async () => {
      const pics = Promise.all([pic("stone.jpg", 1), pic("stone-n.jpg", 1), pic("relief.jpg"), pic("depth.jpg")]);
      const inner = mat(ROW, STONE_FS, VERT, { STRINGS: 1 }), outer = mat(OUTER, STONE_FS), mid = mat(0, STONE_FS, VERT, { STRINGS: 1, BEAM: 1 });
      state.near = []; state.far = [];
      for (let k = 0; k < TYPES; k += 1) { const c = courses(k); state.near.push(many(lathe(c, 96, 1), inner, NEAR * 2 + 4)); await pause(); state.far.push(many(lathe(c, 32, 0.5), inner, AHEAD * 2, 2)); await pause(); }
      state.outer = many(lathe(plain(), 32, 0.6), outer, AHEAD * 2 + 8, 4);
      const cross = empty(); box(cross, -7.2, 7.2, H, H + 0.34, -0.42, 0.42, false, 7, 0.72); box(cross, -7.2, 7.2, H + 0.34, H + 0.52, -0.5, 0.5, false, 3, 0.18); box(cross, -7.2, 7.2, H + 0.52, H + 0.95, -0.46, 0.46, false, 4, 0.5);
      state.cross = many(cross, mid, AHEAD + 4, 3);
      const long = empty(); for (const s of [-1, 1]) { const x = s * ROW; box(long, x - 0.42, x + 0.42, H, H + 0.34, -165, 12, true, 7, 0.75); box(long, x - 0.5, x + 0.5, H + 0.34, H + 0.52, -165, 12, true, 3, 0.1875); box(long, x - 0.46, x + 0.46, H + 0.52, H + 0.95, -165, 12, true, 4, 0.5); const y = s * OUTER; box(long, y - 0.35, y + 0.35, 6.6, 7.2, -165, 12, true, 7, 0.75); box(long, y - 0.45, y + 0.45, 7.2, H + 0.95, -165, 12, true, 4, 0.5); box(long, y - 0.3, y + 0.3, 0, 0.88, -165, 12, true, 6, 1); box(long, y - 0.38, y + 0.38, 0.88, 1.0, -165, 12, true, 3, 0.125); }
      const l = many(long, mid, 1, 3); l.a.setXYZW(0, 0, 1, 0.37, 1); l.g.instanceCount = 1; l.a.needsUpdate = true;
      const flatVS = "varying vec3 vP; void main() { vP = position; gl_Position = clip(position); }", plane = (y, w) => { const g = new THREE.PlaneGeometry(w, 177, 1, 60); g.rotateX(-Math.PI / 2); g.translate(0, y, -76.5); return g; };
      state.floor = put(plane(0, 14), mat(0, FLOOR_FS, flatVS), 5);
      state.mirror = new THREE.WebGLRenderTarget(4, 4, { samples: 2, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); put(plane(H + 0.95, 14.6), mat(0, ROOF_FS, flatVS), 5);
      const skyM = mat(0, "varying vec2 vS; void main() { vec3 d = normalize(uCam * vec3(vS, -1.0)); d.y *= uFlip; vec3 c = sky(d); if (d.z < 0.0) { vec3 q = uEye - d / d.z * 120.0; if (abs(q.x) < 7.5 && q.y < 9.5) c = haze(c, q - vec3(0.0, 0.0, 200.0)); } gl_FragColor = vec4(show(c), 1.0); }", "varying vec2 vS; void main() { vS = position.xy * uRes / (1.36 * uZoom * min(uRes.x, uRes.y)); gl_Position = vec4(position.xy, 0.999999, 1.0); }"); skyM.depthWrite = false; put(new THREE.PlaneGeometry(2, 2), skyM, 6);
      [own.uStone.value, own.uStoneN.value, own.uGods.value, own.uDeep.value] = await pics;
      state.ready = true;
    })().catch((e) => console.error("corridor", e));
  },
  frame(_, U, L, sec, state, renderer) {
    const own = state.own; if (!own || !state.ready) return;
    const live = U.uLive.value, prog = U.uProg.value, { ear, hit, slow, rest, seen, past } = state;
    for (let b = 0; b < 24; b += 1) { // each channel against its own last few seconds
      const v = spectrum.values[b] || 0, k = Math.min(1, sec / 3.5);
      state.hi[b] = Math.max(v, state.hi[b] + (v - state.hi[b]) * k); state.lo[b] = Math.min(v, state.lo[b] + (v - state.lo[b]) * k);
      const x = clamp((v - state.lo[b]) / Math.max(0.09, state.hi[b] - state.lo[b])), goal = x * x * (3 - 2 * x) * live, fall = 0.17 - 0.004 * b;
      ear[b] = Math.max(goal, ear[b] * Math.exp(-sec / fall)); // up at once, down like a struck string
      rest[b] -= sec; const jump_ = x - slow[b]; slow[b] += (x - slow[b]) * (1 - Math.exp(-sec / 0.07)); hit[b] *= Math.exp(-sec / (0.15 - 0.003 * b));
      const own_ = b < 5 || (L.sinceKick ?? 9) > 0.07 ? 1 : 0.4;
      if (jump_ > 0.16 && rest[b] < 0 && live > 0.5) { hit[b] = Math.max(hit[b], own_ * clamp(0.35 + 1.3 * jump_)); rest[b] = 0.09; if (b === 21) own.uTick.value = (own.uTick.value + 1) % 64; }
    }
    if (L.beat && live > 0.5) for (let b = 0; b < 3; b += 1) hit[b] = Math.max(hit[b], 0.9); // the kick, from the map: exact
    // what is shown: up within two or three frames, and when many sound together each gives way a little, so the hall never flashes
    { let all = 0; for (let b = 0; b < 24; b += 1) all += hit[b]; const room = 1 / Math.max(1, (all / 5) ** 0.7), up = 1 - Math.exp(-sec / 0.022);
      for (let b = 0; b < 24; b += 1) { const a = ear[b], h = hit[b] * room; seen[b] = a > seen[b] ? seen[b] + (a - seen[b]) * up : a; seen[24 + b] = h > seen[24 + b] ? seen[24 + b] + (h - seen[24 + b]) * up : h; } }
    { // the past moves on by whole sixtieths; what is left over is uLate
      state.late += sec * 60; const n = Math.min(PAST, Math.floor(state.late)); state.late -= n; if (n > 0) past.copyWithin(24 * 4 * n, 0, 24 * 4 * (PAST - n));
      for (let i = 0; i < Math.max(1, n); i += 1) for (let b = 0; b < 24; b += 1) { const o = (i * 24 + b) * 4; past[o] = seen[b] * 255; past[o + 1] = seen[24 + b] * 255; }
      own.uLate.value = state.late; own.uPast.value.needsUpdate = true;
    }
    // the run: one speed, on its own clock; the music never touches it
    if (state.last === undefined || Math.abs(prog - state.last) > 0.01) { state.gone = 90 + prog * LONG * SPEED; own.uWave.value.fill(9); }
    state.last = prog; state.gone += Math.min(sec, 0.1) * SPEED * live; state.go = (state.go || 0) + Math.min(sec, 0.1) * (0.25 + 0.75 * live);
    const gone = state.gone, n = which(gone), t = state.go; own.uGone.value = gone;
    const w = own.uWave.value; for (let i = 0; i < 4; i += 1) w[i] += sec;
    if (L.beat && live > 0.5) { state.next = ((state.next ?? -1) + 1) % 4; w[state.next] = 0; own.uFrom.value[state.next] = gone; }
    own.uEye.value.set(0, 1.78 + 0.015 * Math.sin((t * TAU) / 7.3), 0); own.uCam.value.identity(); // straight ahead, at the far end of the hall
    { const a = -0.86 + 0.26 * prog; own.uMoon.value.set(Math.sin(a) * 0.9, 0.42 + 0.06 * prog, -Math.cos(a) * 0.9).normalize(); } // the moon, drifting
    // which pillars stand where
    for (const s of [...state.near, ...state.far, state.outer, state.cross]) s.n = 0;
    const first = Math.floor(n) - 1;
    for (let k = first; k <= first + AHEAD; k += 1) { // the nearest first, so what they hide is never worked out
      const z = gone - place(k); let ty = Math.floor(rnd(k, 1) * TYPES); if (ty === Math.floor(rnd(k - 1, 1) * TYPES)) ty = (ty + 5) % TYPES;
      const set = (k - first < NEAR ? state.near : state.far)[ty], seed = rnd(k, 2), size = 0.9 + 0.2 * rnd(k, 3);
      // how much its strings warm the stone: the bass line, and the kick going by
      const age = Math.min(PAST - 1, Math.floor((Math.max(0, place(k) - gone - REACH) / PACE) * 60)) * 96; let low = 0, pass = 0; for (let b = 2; b < 7; b += 1) low += past[age + b * 4] / 1275; for (let i = 0; i < 4; i += 1) { const o = place(k) - own.uFrom.value[i] - REACH - w[i] * PACE; pass += (o > 0 ? Math.exp((-o * o) / 3) : Math.exp(o / 9)) * Math.exp(-w[i] * 0.9) * ss(0, 0.07, w[i]); }
      own.uGlow.value[((k % KEPT) + KEPT) % KEPT] = 0.24 + live * (0.75 * low * low + 0.20 * Math.min(1, pass));
      for (const s of [-1, 1]) { set.a.setXYZW(set.n++, z, s, seed, size); state.outer.a.setXYZW(state.outer.n++, z, s, seed, 1); }
      state.cross.a.setXYZW(state.cross.n++, z, 1, seed, 1);
    }
    for (const s of [...state.near, ...state.far, state.outer, state.cross]) { s.g.instanceCount = s.n; if (s.n) s.a.needsUpdate = true; }
    // the hall upside down, for the polished floor to give back (half size; the eye is level, so it lands where it should)
    const R = U.uRes.value, full = [R.x, R.y], mw = Math.max(2, Math.round(R.x / 2)), mh = Math.max(2, Math.round(R.y / 2)), was = renderer.getRenderTarget(), auto = renderer.autoClear;
    if (state.mirror.width !== mw || state.mirror.height !== mh) { state.mirror.setSize(mw, mh); state.mirror.scissorTest = true; state.mirror.scissor.set(0, 0, mw, Math.ceil(mh / 2) + 4); } // only what lies under the horizon is ever seen
    own.uMirror.value = null; state.floor.visible = false; own.uFlip.value = -1; R.set(mw, mh); renderer.autoClear = true; renderer.setRenderTarget(state.mirror); renderer.render(state.scene, state.eye);
    renderer.setRenderTarget(was); renderer.autoClear = auto; R.set(...full); own.uFlip.value = 1; state.floor.visible = true; own.uMirror.value = state.mirror.texture;
  },
  fs: /* glsl */ `vec3 scene(vec2 p) { return vec3(0.0); }`,
};
