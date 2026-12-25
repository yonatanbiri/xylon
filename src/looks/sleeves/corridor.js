import { PRELUDE } from "../sleeves.js";
import { spectrum } from "../../core/spectrum.js";

// Corridor (Virtuart, "Tetragrammaton"): running down the pillared hall of a temple with no end, seen through the
// runner's eyes. The pillars are Indian temple pillars (plinth, carved block, shafts, vase, cushion, brackets),
// no two pairs alike and each pair the same on both sides; gods stand in their niches; sometimes they crowd
// together, sometimes they open out. The first half of the track is night: a moon, and candles in paper bags along the
// floor, never seen themselves; toward dawn the bags are fewer, then there are none, and the sun comes up in the
// middle of the track and climbs through the second half, in between the pillars and across the floor.
// The gods are a museum's sculptures turned into relief (Cleveland Museum of Art, CC0: analysis/temple-bake.py).
// The run is a glide at one speed, whatever the music does. The music is in the lights: each kick lays a fine grid
// of light over the pillars and the ceiling that runs away down the hall; thin strings of light set into the stone,
// round the gods' bodies and through the coffers overhead, are lit pillar by pillar by the 24 channels, and so is
// each paper bag.
const TAU = Math.PI * 2, H = 8, ROW = 3.1, OUTER = 6.9, TYPES = 12, AHEAD = 30, NEAR = 5;
const GAP = 4.3, W1 = 0.098, A1 = 11.6, W2 = 0.27, A2 = 2.2; // the pillars' spacing swells and closes: 2.6 to 6 m
const SPEED = 7.2, LONG = 232, BAGS = 32; // metres a second; the track's length; how many pairs of bags are kept track of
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
uniform float uGone, uExp, uNight, uEar[24], uWave[4], uFrom[4], uBag[${BAGS}]; uniform vec3 uEye, uSun, uSunC, uMoon, uHi, uLo; uniform mat3 uCam;
float bag(float id) { return uBag[int(mod(id + 0.5, ${BAGS.toFixed(1)}))]; }
vec4 clip(vec3 at) { vec3 v = (at - uEye) * uCam; float s = 1.36 * uZoom * min(uRes.x, uRes.y), w = -v.z; return vec4(v.x * s / uRes.x, v.y * s / uRes.y, 1.0011 * w - 0.2001, w); }
float place(float n) { return ${GAP.toFixed(3)} * n + ${A1.toFixed(3)} * sin(${W1.toFixed(4)} * n) + ${A2.toFixed(3)} * sin(${W2.toFixed(4)} * n + 1.3); }
float which(float d) { float n = d / ${GAP.toFixed(3)}; for (int i = 0; i < 5; i++) n -= (place(n) - d) / (${GAP.toFixed(3)} + ${(A1 * W1).toFixed(4)} * cos(${W1.toFixed(4)} * n) + ${(A2 * W2).toFixed(4)} * cos(${W2.toFixed(4)} * n + 1.3)); return n; }
// the sky, its low light, a far line of hills
vec3 sky(vec3 d) {
  float up = max(d.y, 0.0), toward = max(dot(d, uSun), 0.0);
  vec3 c = mix(uLo, uHi, 1.0 - exp(-up * 4.2)); float dawn = smoothstep(-0.2, 0.02, uSun.y) * smoothstep(0.45, 0.05, uSun.y);
  c += uLo * dawn * (0.9 * pow(toward, 5.0) + 1.6 * pow(toward, 40.0)) * exp(-up * 3.0) + uSunC * (0.05 * pow(toward, 90.0) + 3.0 * smoothstep(0.99985, 0.99993, toward));
  vec3 moon = normalize(uMoon); float m = max(dot(d, moon), 0.0); c += vec3(0.5, 0.6, 0.8) * uNight * (0.10 * pow(m, 260.0) + 1.5 * smoothstep(0.99986, 0.99991, m) * (0.75 + 0.25 * noise3(d * 180.0)));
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
    float x = i == 0 ? ${ROW} * side : i == 1 ? ${OUTER} * side : -${ROW} * side, t = (x - p.x) / s.x; if (t < 0.9) continue;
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
  if (uSun.y > -0.02) { float nl = max(dot(n, uSun), 0.0) * smoothstep(-0.02, 0.2, dot(g, uSun)); vec3 l = uSunC; if (nl > 0.0) { float s = between(p, uSun); vec3 h = normalize(uSun + V); c += l * nl * s * mix(0.55, 1.0, ao); c += l * s * gloss * pow(max(dot(n, h), 0.0), 40.0); }
    c += l * vec3(0.95, 0.72, 0.5) * uSun.y * ao * (0.10 + 0.13 * max(-n.y, 0.0) + 0.10 * max(-n.x * sign(uSun.x) * -1.0, 0.0)) * smoothstep(9.0, 0.0, p.y * 0.6); } // sun off the floor, back up
  if (uNight > 0.01) { vec3 m = normalize(uMoon); float nl = max(dot(n, m), 0.0) * smoothstep(-0.02, 0.2, dot(g, m)); if (nl > 0.0) { float s = between(p, m); c += vec3(0.27, 0.36, 0.52) * uNight * nl * s; c += vec3(0.27, 0.36, 0.52) * uNight * s * gloss * pow(max(dot(n, normalize(m + V)), 0.0), 40.0); } }
  // the candles in their paper bags, one before every pillar: a soft low light
  float k = floor(which(uGone - p.z));
  for (int i = 0; i < 4; i++) {
    float id = k + float(i / 2), sd = i % 2 == 0 ? 1.0 : -1.0; vec3 l = vec3(sd * 1.86, 0.24, uGone - place(id)) - p; float d2 = dot(l, l), on = bag(id); if (on <= 0.0) continue; l /= sqrt(d2);
vec3 e = vec3(1.0, 0.46, 0.15) * 0.72 * on / (0.30 + d2 * (1.0 + 0.06 * d2)); c += e * (max(dot(n, l), 0.0) * smoothstep(-0.05, 0.2, dot(g, l)) * mix(0.5, 1.0, ao) + 0.05 * ao); c += e * gloss * 0.5 * pow(max(dot(n, normalize(l + V)), 0.0), 40.0);
  }
  return base * c;
}
vec3 haze(vec3 c, vec3 p) { float d = length(p - uEye), f = 1.0 - exp(-pow(d / 78.0, 1.7)); return mix(c, mix(uLo, uHi, 0.35) * 0.62 + uSunC * 0.012, f); }
vec3 show(vec3 c) { return pow(aces(c * uExp), vec3(0.4545)); }
const vec3 GOLD = vec3(1.0, 0.60, 0.10), AMBER = vec3(1.0, 0.30, 0.03);
// the kick's grid: where its light is now, down the hall
float wave(float d, out float edge) { float w = 0.0; edge = 0.0; for (int i = 0; i < 4; i++) { float at = d - uFrom[i] - 3.0 - uWave[i] * 34.0, a = exp(-uWave[i] * 0.6) * smoothstep(0.0, 0.2, uWave[i]); float b = at > 0.0 ? exp(-at * at / 0.8) : exp(at / 1.9); w += b * a; edge += exp(-at * at / 0.9) * a; } return w * uLive; }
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
  float dist = length(vP - uEye), px = max(dist * 1.15 / min(uRes.x, uRes.y), 1e-4), far = smoothstep(70.0, 30.0, dist), d = uGone - vP.z;
  vec3 T = normalize(abs(g.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : cross(vec3(0.0, 1.0, 0.0), g)), B = cross(g, T); if (dot(dFdx(vP), T) * dFdx(vO.y) + dot(dFdy(vP), T) * dFdy(vO.y) < 0.0) T = -T; if (B.y < 0.0) B = -B;
  vec2 h = carve(kind, uv, vW, seed); vec3 n = g; float ao = 1.0, tone = 1.0; float e = max(0.004, px), fig = 0.0, body = 0.0;
  if (far > 0.0) { float hx = carve(kind, uv + vec2(e / vW.x, 0.0), vW, seed).x, hy = carve(kind, uv + vec2(0.0, e / vW.y), vW, seed).x; vec2 s = clamp(vec2(hx - h.x, hy - h.x) / e, -2.0, 2.0) * far; n = normalize(g - T * s.x - B * s.y); ao = mix(1.0, 0.62 + 12.0 * clamp(h.x, 0.0, 0.032), far * (kind == 0 ? 0.0 : 1.0)); }
  if (kind == 1 || kind == 8) { // the god in the niche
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
        const float K = 4.0; float lev = y0 * K + 0.35, room = 1.0 / (K * ys), thin = 0.0011 + 0.0007 * tall; body = on;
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
  // the fine lines in the stone: a light goes up each, as its channel sounds
  float pil = floor(which(d) + 0.5), ear = uEar[int(mod(pil * 5.0, 24.0))], rise = pow(0.5 + 0.5 * cos(TAU * (vP.y * 0.22 - uGone * 0.02 - uTime * 0.12 + seed)), 6.0);
  float ln = line(h.y, 0.0028, px) * far, power = (0.05 + 0.10 * rise + ear * ear * (0.55 + 1.1 * rise)) * (0.25 + 0.75 * uLive);
  // the grid the kick sends: even rings and uprights, a finer one inside
  float edge, w = wave(d, edge), rows = abs(fract(vP.y / 0.16) - 0.5) * 0.16, per = vO.w * 48.0, gird = max(length(vec2(dFdx(vO.w), dFdy(vO.w))), 1e-6), ups = abs(fract(per) - 0.5) / 48.0 / gird * px, pu = px;
  float grid = max(line(0.08 - rows, 0.0032, px), line(max(0.0, 0.5 / 48.0 / gird * px - ups), 0.0032, pu)), fine = max(line(abs(fract(vP.y / 0.04) - 0.5) * 0.04, 0.0012, px), line(abs(fract(per * 4.0) - 0.5) / 192.0 / gird * px, 0.0012, pu)) * smoothstep(16.0, 6.0, dist);
  if (abs(g.y) > 0.97) grid = fine = 0.0; // not on the ledges
#ifdef BEAM
  grid = fine = 0.0; ln *= 0.8;
#endif
  grid *= 1.0 - 0.9 * body; fine *= 1.0 - 0.9 * body;
  float own_ = uEar[int(mod(pil * 5.0 + 11.0, 24.0))], climb = pow(0.5 + 0.5 * cos(TAU * (vP.y * 0.55 - uTime * 0.16 + seed * 3.0)), 5.0); // a light that climbs the body
  float facing = 0.35 + 0.65 * abs(dot(g, normalize(uEye - vP)));
  vec3 lum = mix(AMBER, GOLD, 0.45 + 0.4 * ear) * ln * power * 0.9 + (mix(AMBER, vec3(1.0, 0.80, 0.42), sat(edge)) * grid * (0.42 * w + 0.75 * edge) + AMBER * fine * 0.22 * w) * facing + mix(GOLD, vec3(1.0, 0.86, 0.55), 0.5) * fig * (0.10 + 0.22 * climb + own_ * own_ * (0.6 + 0.8 * climb) + 0.55 * edge * uLive) * (0.25 + 0.75 * uLive);
  col += lum / uExp * 1.7;
#endif
  gl_FragColor = vec4(show(haze(col, vP)), 1.0);
}`;
const FLOOR_FS = /* glsl */ `
varying vec3 vP;
void main() {
  float d = uGone - vP.z, dist = length(vP - uEye), px = dist * 1.15 / min(uRes.x, uRes.y); vec3 V = normalize(vP - uEye); px /= max(0.12, -V.y);
  // flagstones, laid in rows of uneven stones; a dark band along each row of pillars
  vec2 q = vec2(vP.x + 40.0, d); float row = floor(q.y / 0.92), r0 = hash11(row * 1.7 + 0.3), wd = 0.9 + 0.7 * r0, x = q.x / wd + r0 * 5.0, col_ = floor(x), jx = min(fract(x), 1.0 - fract(x)) * wd, jy = min(fract(q.y / 0.92), 1.0 - fract(q.y / 0.92)) * 0.92;
  float wob = (noise2(q * 5.0) - 0.5) * 0.02, joint = min(jx, jy) + wob, id = hash21(vec2(col_, row)), crack = smoothstep(0.0, 0.012 + px * 0.6, joint - 0.004);
  vec2 st = vec2(vP.x, -mod(d, 64.0)) * 0.55 + id * 3.0; vec3 tex = texture2D(uStone, st).rgb, tn = texture2D(uStoneN, st).rgb * 2.0 - 1.0; float near = smoothstep(26.0, 6.0, dist);
  vec3 n = normalize(vec3(tn.x * 0.30 * near + (id - 0.5) * 0.02, 1.0, tn.y * 0.30 * near + (hash11(id * 77.0) - 0.5) * 0.02));
  float band = smoothstep(0.02 + px, 0.0, abs(abs(vP.x) - 1.55) - 0.09);
  tex = mix(tex, vec3(dot(tex, vec3(0.33))), 0.5); vec3 base = tex * tex * vec3(2.2, 2.05, 1.85) * (0.62 + 0.6 * id) * mix(0.35, 1.0, crack); base = mix(base, base * vec3(0.30, 0.28, 0.30), band * 0.85);
  float nn = which(d), foot = length(vec2(abs(abs(vP.x) - ${ROW}), d - place(floor(nn + 0.5)))), ao = 0.4 + 0.6 * smoothstep(0.9, 2.1, foot);
  vec3 c = lit(base, vP, n, vec3(0.0, 1.0, 0.0), ao, 0.0);
  // worn smooth by feet: it gives back the pillars, their lamps, the grid of light and the sky between them
  vec3 R = reflect(V, normalize(vec3(n.x * 0.25, 1.0, n.z * 0.35))); float fres = 0.05 + 0.75 * pow(1.0 - max(R.y, 0.0), 5.0), side = R.x < 0.0 ? -1.0 : 1.0, t = max(0.0, (${ROW} * side - 0.6 * side - vP.x) / (side * max(abs(R.x), 0.012))); vec3 back;
  vec3 hit = vP + R * min(t, 150.0); float hd = uGone - hit.z, k = floor(which(hd) + 0.5), off_ = abs(hd - place(k)), blur = 0.03 + 0.02 * t;
  vec3 out_ = R.y * (t * 2.2) > 6.5 ? uLo * 0.05 : mix(uLo, uHi, 0.3) * 0.75; float on = smoothstep(blur, -blur, off_ - girth(hit.y)) * step(hit.y, 8.0); float ed, w = wave(hd, ed);
  vec3 lampc = vec3(1.0, 0.45, 0.13) * 0.55 * exp(-abs(hit.y - 0.5) * 1.3) * bag(k); vec3 stone = vec3(0.20, 0.17, 0.13) * (mix(uLo, uHi, 0.4) * 0.6 + lampc * 1.8 + uSunC * 0.05 * smoothstep(0.0, 0.3, uSun.y)) + mix(AMBER, GOLD, 0.5) * (0.10 * w + 0.16 * ed) / uExp * smoothstep(8.0, 6.0, hit.y);
  back = mix(out_, stone, on); back = mix(back, mix(uLo, uHi, 0.35) * 0.5, 1.0 - exp(-pow((dist + t) / 78.0, 1.7)));
  float shine = fres * mix(0.55, 1.0, smoothstep(0.35, 0.7, noise2(q * 0.9))) * crack * (0.45 + 0.55 * smoothstep(3.2, 1.2, abs(vP.x)));
  c = mix(c, back, sat(shine));
  gl_FragColor = vec4(show(haze(c, vP)), 1.0);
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
  float ear = uEar[int(mod(row * 5.0 + abs(colm + 0.0) * 3.0, 24.0))], sq = abs(e - 0.385), wd = a.x > a.y ? px : py;
  float petal = abs(r - pet) * 0.8, inner = abs(r - 0.13 - 0.03 * cos(an * 12.0)), eye_ = abs(r - 0.05), star = abs(abs(f.x) + abs(f.y) - 0.52) * 0.707;
  float close = smoothstep(46.0, 14.0, dist), l1 = line(petal, 0.0026, pw), l2 = max(line(inner, 0.0019, pw), line(eye_, 0.0019, pw)) * smoothstep(20.0, 9.0, dist), l3 = line(sq, 0.0024, wd), l4 = line(star, 0.0017, pw) * smoothstep(24.0, 10.0, dist) * step(e, 0.385);
  float runs = line(abs(a.x - 0.5), 0.0034, px) + 0.8 * line(abs(a.x - 0.462), 0.0022, px); // along the hall
  float lane = uEar[int(mod(abs(floor(q.x + 0.5)) * 4.0 + 2.0, 24.0))], go = pow(0.5 + 0.5 * cos(TAU * (d / 11.0 - uTime * 0.55 + 0.31 * floor(q.x + 0.5))), 10.0), edge, w = wave(d, edge);
  float bloom = pow(0.5 + 0.5 * cos(TAU * (row * 0.13 + colm * 0.37 - uTime * 0.11)), 4.0), live = 0.25 + 0.75 * uLive;
  vec3 lum = mix(AMBER, GOLD, 0.45 + 0.4 * ear) * (max(l1, l2) + 0.55 * max(l3, l4)) * close * (0.06 + 0.10 * bloom + ear * ear * (0.65 + 0.8 * bloom) + 0.30 * w + 0.55 * edge) + mix(GOLD, vec3(1.0, 0.84, 0.5), 0.4) * runs * smoothstep(95.0, 30.0, dist) * (0.07 + go * (0.25 + 0.9 * lane) + 0.3 * lane * lane + 0.5 * edge);
  col += lum * live / uExp * 1.5;
  gl_FragColor = vec4(show(haze(col, vP)), 1.0);
}`;
// a paper bag, open at the top, folded flat once: the candle in it is only a warmth in the paper
const BAG_VS = /* glsl */ `
attribute vec4 aAt; attribute vec2 aQ; varying vec3 vP, vL; varying vec2 vQ; flat varying float vS, vOn;
void main() { float a = (aAt.z - 0.5) * 0.9 * aAt.y, c = cos(a), s = sin(a), k = 0.92 + 0.16 * fract(aAt.z * 7.3); vL = position; vec3 p = position * k; p.xz = mat2(c, -s, s, c) * p.xz; vP = p + vec3(aAt.y * 1.86, 0.004, aAt.x); vQ = aQ; vS = aAt.z + aAt.y; vOn = aAt.w; gl_Position = clip(vP); }`;
const BAG_FS = /* glsl */ `
varying vec3 vP, vL; varying vec2 vQ; flat varying float vS, vOn;
void main() {
  float side = floor(vQ.x), u = fract(vQ.x) - 0.5, y = vQ.y, teeth = 0.985 - 0.018 * abs(fract(vQ.x * 11.0) - 0.5) * 2.0; if (y > teeth) discard;
  vec3 d = vL - vec3(0.0, 0.085, 0.0); float r2 = dot(d, d), glow = 0.030 / (0.016 + r2); // how near the paper is to the flame behind it
  float fibre = 0.86 + 0.20 * noise2(vec2(vQ.x * 26.0, y * 34.0) + vS * 9.0) + 0.12 * (noise2(vec2(vQ.x * 90.0, y * 12.0)) - 0.5), wrinkle = noise2(vec2(vQ.x * 3.0 + vS * 5.0, y * 4.0));
  float crease = smoothstep(0.018, 0.0, abs(abs(u) - 0.5)) * 0.35 + (mod(side, 2.0) > 0.5 ? smoothstep(0.02, 0.0, abs(u)) * 0.22 : 0.0) + smoothstep(0.008, 0.0, abs(y - 0.30)) * 0.18 + smoothstep(0.006, 0.0, abs(y - 0.66)) * 0.10, foot = smoothstep(0.0, 0.10, y);
  float t = glow * fibre * (0.80 + 0.35 * wrinkle) * (1.0 - crease) * mix(0.45, 1.0, foot), inside = gl_FrontFacing ? 1.0 : 1.35;
  vec3 c = mix(vec3(0.62, 0.17, 0.025), vec3(1.0, 0.60, 0.24), smoothstep(0.15, 1.15, t)) * t * 0.62 * inside * vOn;
  c += vec3(0.42, 0.30, 0.19) * mix(uLo, uHi, 0.4) * 0.5 * (1.0 - 0.5 * crease);
  gl_FragColor = vec4(show(haze(c, vP)), 1.0);
}`;
function paperBag() { // four sides, the two narrow ones folded in a little; bowed by the air in it
  const P = [], Q = [], X = [], W = 0.12, D = 0.075, HH = 0.34, C = 6, R = 8, side = [[-W, D, W, D], [W, D, W, -D], [W, -D, -W, -D], [-W, -D, -W, D]];
  side.forEach(([x0, z0, x1, z1], k) => { const n0 = P.length / 3; for (let j = 0; j <= R; j += 1) for (let i = 0; i <= C; i += 1) { const u = i / C, t = j / R, b = Math.sin(Math.PI * u) * (k % 2 ? -0.016 * t : 0.010 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1))), nx = (z0 - z1) / Math.hypot(x1 - x0, z1 - z0), nz = (x1 - x0) / Math.hypot(x1 - x0, z1 - z0), l = 1 + 0.03 * t; P.push((mix(x0, x1, u) - nx * b) * l, t * HH + 0.004 * Math.sin(u * 9 + k * 2) * t, (mix(z0, z1, u) + nz * b) * l); Q.push(k + Math.min(0.9999, u), t); if (i < C && j < R) { const q = n0 + j * (C + 1) + i; X.push(q, q + 1, q + C + 1, q + 1, q + C + 2, q + C + 1); } } });
  return { P, Q, X };
}

// the sky by the sun's height (degrees): overhead, low, the sun's own light, how wide the eye is open
const DAY = [
  [-16, [0.0035, 0.0065, 0.018], [0.010, 0.016, 0.034], [0, 0, 0], 2.7], [-10, [0.006, 0.013, 0.038], [0.028, 0.036, 0.070], [0, 0, 0], 2.4], [-5, [0.020, 0.042, 0.115], [0.20, 0.125, 0.12], [0, 0, 0], 2.2],
  [-1, [0.07, 0.115, 0.25], [0.62, 0.30, 0.15], [0, 0, 0], 1.6], [1.5, [0.10, 0.17, 0.36], [0.92, 0.45, 0.19], [2.4, 0.74, 0.17], 1.15], [6, [0.14, 0.27, 0.56], [0.94, 0.66, 0.40], [4.6, 2.4, 1.0], 0.80], [16, [0.15, 0.33, 0.74], [0.80, 0.80, 0.78], [6.2, 4.6, 3.0], 0.58], [46, [0.15, 0.34, 0.82], [0.72, 0.82, 0.92], [6.8, 5.9, 4.8], 0.52],
];

export default {
  name: "Corridor",
  scale: 1.35,
  samples: 2,
  still: 1,
  uniforms: {},
  build(THREE, scene, U, state) {
    const at = (f) => new URL(`../../../data/temple/${f}`, import.meta.url).href;
    const pic = (f, wrap) => new THREE.TextureLoader().loadAsync(at(f)).then((t) => { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t; });
    const v3 = () => ({ value: new THREE.Vector3() }), own = { uGone: { value: 0 }, uExp: { value: 1 }, uNight: { value: 1 }, uEar: { value: new Array(24).fill(0) }, uWave: { value: [9, 9, 9, 9] }, uFrom: { value: [0, 0, 0, 0] }, uBag: { value: new Array(BAGS).fill(0) }, uEye: v3(), uSun: v3(), uSunC: v3(), uMoon: v3(), uHi: v3(), uLo: v3(), uCam: { value: new THREE.Matrix3() }, uStone: { value: null }, uStoneN: { value: null }, uGods: { value: null }, uDeep: { value: null } };
    own.uMoon.value.set(-0.72, 0.42, -0.62).normalize();
    Object.assign(state, { own, hi: new Float32Array(24).fill(0.3), lo: new Float32Array(24), m: new THREE.Matrix4(), e: new THREE.Euler(0, 0, 0, "YXZ"), sets: [] });
    const pause = () => new Promise((r) => setTimeout(r, 0)), uniforms = { ...U, ...own }, HEAD = PRELUDE.replace("varying vec2 vUv;", "");
    const attr = (g, d) => { for (const [k, a, n] of [["position", d.P, 3], ["normal", d.N, 3], ["aO", d.O, 4], ["aW", d.W, 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(d.X), 1)); return g; };
    const mat = (x, fs, vs = VERT, def = {}) => new THREE.ShaderMaterial({ uniforms: { ...uniforms, uRowX: { value: x } }, defines: def, vertexShader: `${HEAD}${COMMON}uniform float uRowX;\n${vs}`, fragmentShader: `${HEAD}${COMMON}${FRAG}${fs}`, side: THREE.DoubleSide });
    const put = (g, m, order = 1) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };
    const many = (data, m, max) => { const g = attr(new THREE.InstancedBufferGeometry(), data), a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aAt", a); g.instanceCount = 0; put(g, m); return { g, a, n: 0 }; };
    (async () => {
      const pics = Promise.all([pic("stone.jpg", 1), pic("stone-n.jpg", 1), pic("relief.jpg"), pic("depth.jpg")]);
      const inner = mat(ROW, STONE_FS, VERT, { STRINGS: 1 }), outer = mat(OUTER, STONE_FS), mid = mat(0, STONE_FS, VERT, { STRINGS: 1, BEAM: 1 });
      state.near = []; state.far = [];
      for (let k = 0; k < TYPES; k += 1) { const c = courses(k); state.near.push(many(lathe(c, 96, 1), inner, NEAR * 2 + 4)); await pause(); state.far.push(many(lathe(c, 32, 0.5), inner, AHEAD * 2)); await pause(); }
      state.outer = many(lathe(plain(), 32, 0.6), outer, AHEAD * 2 + 8);
      const cross = empty(); box(cross, -7.2, 7.2, H, H + 0.34, -0.42, 0.42, false, 7, 0.72); box(cross, -7.2, 7.2, H + 0.34, H + 0.52, -0.5, 0.5, false, 3, 0.18); box(cross, -7.2, 7.2, H + 0.52, H + 0.95, -0.46, 0.46, false, 4, 0.5);
      state.cross = many(cross, mid, AHEAD + 4);
      const long = empty(); for (const s of [-1, 1]) { const x = s * ROW; box(long, x - 0.42, x + 0.42, H, H + 0.34, -165, 12, true, 7, 0.75); box(long, x - 0.5, x + 0.5, H + 0.34, H + 0.52, -165, 12, true, 3, 0.1875); box(long, x - 0.46, x + 0.46, H + 0.52, H + 0.95, -165, 12, true, 4, 0.5); const y = s * OUTER; box(long, y - 0.35, y + 0.35, 6.6, 7.2, -165, 12, true, 7, 0.75); box(long, y - 0.45, y + 0.45, 7.2, H + 0.95, -165, 12, true, 4, 0.5); box(long, y - 0.3, y + 0.3, 0, 0.88, -165, 12, true, 6, 1); box(long, y - 0.38, y + 0.38, 0.88, 1.0, -165, 12, true, 3, 0.125); }
      const l = many(long, mid, 1); l.a.setXYZW(0, 0, 1, 0.37, 1); l.g.instanceCount = 1; l.a.needsUpdate = true;
      const flatVS = "varying vec3 vP; void main() { vP = position; gl_Position = clip(position); }", plane = (y, w) => { const g = new THREE.PlaneGeometry(w, 177, 1, 60); g.rotateX(-Math.PI / 2); g.translate(0, y, -76.5); return g; };
      put(plane(0, 14), mat(0, FLOOR_FS, flatVS)); put(plane(H + 0.95, 14.6), mat(0, ROOF_FS, flatVS));
      const skyM = mat(0, "varying vec2 vS; void main() { vec3 d = normalize(uCam * vec3(vS, -1.0)), c = sky(d); if (d.z < 0.0) { vec3 q = uEye - d / d.z * 120.0; if (abs(q.x) < 7.5 && q.y < 9.5) c = haze(c, q - vec3(0.0, 0.0, 200.0)); } gl_FragColor = vec4(show(c), 1.0); }", "varying vec2 vS; void main() { vS = position.xy * uRes / (1.36 * uZoom * min(uRes.x, uRes.y)); gl_Position = vec4(position.xy, 0.0, 1.0); }"); skyM.depthTest = skyM.depthWrite = false; put(new THREE.PlaneGeometry(2, 2), skyM, 0.5);
      { // the paper bags
        const g = new THREE.InstancedBufferGeometry(), b = paperBag(), a = new THREE.InstancedBufferAttribute(new Float32Array((AHEAD * 2 + 4) * 4), 4); a.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(b.P), 3)); g.setAttribute("aQ", new THREE.BufferAttribute(new Float32Array(b.Q), 2)); g.setIndex(b.X); g.setAttribute("aAt", a); g.instanceCount = 0; put(g, mat(0, BAG_FS, BAG_VS)); state.bags = { g, a, n: 0 };
      }
      [own.uStone.value, own.uStoneN.value, own.uGods.value, own.uDeep.value] = await pics;
      state.ready = true;
    })().catch((e) => console.error("corridor", e));
  },
  frame(_, U, L, sec, state) {
    const own = state.own; if (!own || !state.ready) return;
    const live = U.uLive.value, prog = U.uProg.value, ear = own.uEar.value;
    for (let b = 0; b < 24; b += 1) { // each channel against its own last few seconds
      const v = spectrum.values[b] || 0, k = Math.min(1, sec / 3.5);
      state.hi[b] = Math.max(v, state.hi[b] + (v - state.hi[b]) * k); state.lo[b] = Math.min(v, state.lo[b] + (v - state.lo[b]) * k);
      const x = clamp((v - state.lo[b]) / Math.max(0.09, state.hi[b] - state.lo[b])), goal = x * x * (3 - 2 * x) * live;
      ear[b] += (goal - ear[b]) * (1 - Math.exp(-sec / (goal > ear[b] ? 0.06 : 0.25)));
    }
    // the run: one speed, on its own clock; the music never touches it
    if (state.last === undefined || Math.abs(prog - state.last) > 0.01) { state.gone = 90 + prog * LONG * SPEED; own.uWave.value.fill(9); const at = (p) => which(90 + p * LONG * SPEED); state.dawn = [at(0.34), at(0.462)]; }
    state.last = prog; state.gone += Math.min(sec, 0.1) * SPEED * live; state.go = (state.go || 0) + Math.min(sec, 0.1) * (0.25 + 0.75 * live);
    const gone = state.gone, n = which(gone), t = state.go; own.uGone.value = gone;
    const w = own.uWave.value; for (let i = 0; i < 4; i += 1) w[i] += sec;
    if (L.beat && live > 0.5) { state.next = ((state.next ?? -1) + 1) % 4; w[state.next] = 0; own.uFrom.value[state.next] = gone; }
    own.uEye.value.set(0.22 * Math.sin((t * TAU) / 19), 1.78 + 0.025 * Math.sin((t * TAU) / 7.3), 0);
    state.e.set(0.13 + 0.035 * Math.sin((t * TAU) / 23), 0.05 * Math.sin((t * TAU) / 29), 0.012 * Math.sin((t * TAU) / 13)); own.uCam.value.setFromMatrix4(state.m.makeRotationFromEuler(state.e));
    // the hour: night for half the track, the sun on the horizon at its middle, then up
    const el = prog < 0.5 ? -16 * clamp((0.5 - prog) / 0.19) : 46 * ((prog - 0.5) / 0.5) ** 1.12, i = Math.max(0, Math.min(DAY.length - 2, DAY.findIndex((d) => d[0] > el) - 1)), A = DAY[i], B = DAY[i + 1], f = clamp((el - A[0]) / (B[0] - A[0])), a = (el * Math.PI) / 180;
    own.uHi.value.set(...A[1].map((v, k) => mix(v, B[1][k], f))); own.uLo.value.set(...A[2].map((v, k) => mix(v, B[2][k], f))); own.uSunC.value.set(...A[3].map((v, k) => mix(v, B[3][k], f))); own.uExp.value = mix(A[4], B[4], f);
    own.uSun.value.set(Math.cos(a) * 0.80, Math.sin(a), -Math.cos(a) * 0.60); own.uNight.value = 1 - ss(-9, 1, el);
    // which pillars stand where
    for (const s of [...state.near, ...state.far, state.outer, state.cross, state.bags]) s.n = 0;
    const first = Math.floor(n) - 1;
    for (let k = first + AHEAD; k >= first; k -= 1) {
      const z = gone - place(k); let ty = Math.floor(rnd(k, 1) * TYPES); if (ty === Math.floor(rnd(k - 1, 1) * TYPES)) ty = (ty + 5) % TYPES;
      const set = (k - first < NEAR ? state.near : state.far)[ty], seed = rnd(k, 2), size = 0.9 + 0.2 * rnd(k, 3);
      // its bag: there or not (fewer and fewer toward dawn), and how bright, by its own channel and the kick's light going by
      let glow = 0; if (rnd(k, 9) > (k - state.dawn[0]) / (state.dawn[1] - state.dawn[0])) {
        const ch = ear[(((k * 5) % 24) + 24) % 24]; let pass = 0; for (let i = 0; i < 4; i += 1) { const o = place(k) - own.uFrom.value[i] - 3 - w[i] * 34; pass += Math.exp((-o * o) / 14) * Math.exp(-w[i] * 0.6) * ss(0, 0.2, w[i]); }
        const f = 1 + 0.05 * Math.sin(U.uTime.value * 5.1 + k * 2.3) * Math.sin(U.uTime.value * 3.3 + k * 5.1); glow = f * (0.62 + live * (0.75 * ch * ch + 0.5 * Math.min(1, pass)));
      }
      own.uBag.value[((k % BAGS) + BAGS) % BAGS] = glow;
      for (const s of [-1, 1]) { set.a.setXYZW(set.n++, z, s, seed, size); state.outer.a.setXYZW(state.outer.n++, z, s, seed, 1); if (glow > 0) state.bags.a.setXYZW(state.bags.n++, z, s, seed, glow); }
      state.cross.a.setXYZW(state.cross.n++, z, 1, seed, 1);
    }
    for (const s of [...state.near, ...state.far, state.outer, state.cross, state.bags]) { s.g.instanceCount = s.n; if (s.n) s.a.needsUpdate = true; }
  },
  fs: /* glsl */ `vec3 scene(vec2 p) { return vec3(0.0); }`,
};
