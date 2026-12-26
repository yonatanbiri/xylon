import { PRELUDE } from "../sleeves.js";
import { spectrum } from "../../core/spectrum.js";
import { SPEED, MOUTH, STEP, FOCUS, RISE, rise, ride } from "./climb.js";

// Corridor (Virtuart, "Tetragrammaton"): running down the pillared hall of a temple with no end, seen through the
// runner's eyes. The pillars are Indian temple pillars (plinth, carved block, shafts, vase, cushion, brackets),
// no two pairs alike and each pair the same on both sides, carved with gods from foot to crown; sometimes they crowd
// together, sometimes they open out. It is a tunnel: nothing outside it, no opening, and beyond the pillars pitch black.
// Nothing is lit: the stone is black. The whole temple is drawn by hair-thin rays lying on it, as a projector would throw
// them, bent by whatever stands out of the wall; the gods are only the lines that run over their bodies. The floor is black
// as well, polished just enough to give a little of the light back.
// The gods are a museum's sculptures turned into relief (Cleveland Museum of Art, CC0: analysis/temple-bake.py).
// The run is a glide at one speed, whatever the music does. The music is in the rays, and they play from a score
// (data/temple/score.bin, made by analysis/score.mjs): every note of the track in 24 channels, struck on the frame it sounds.
// Each channel's last few seconds are kept and read back by distance, so all light runs one way, to the far end.
// The kick leads. It alone is white: one arch of light through every ray at once, floor, pillars, gods and ceiling, that starts
// over the runner's head and shoots down the hall, while everything else sinks for a moment to make room for it. Every other ray
// rests almost dark until its own channel is struck, and then the note runs along it:
//   uprights  up the pillar          rings   round it, low notes at the foot and high ones in the crown
//   gods      from the breast out, a channel each, the melody among them
//   beams     along the hall, away from the runner; the ceiling's flowers, the upper half of the spectrum
//   floor     the kick down the middle, higher channels outward, shooting away from the runner's feet
// Finer rays lie between them and are seen only while they sound. On each beat the voices change sides of the row.
const TAU = Math.PI * 2, H = 6.1, ROW = 3.1, OUTER = 6.9, TYPES = 12, AHEAD = 30, NEAR = 5;
const GAP = 4.3, W1 = 0.098, A1 = 7.5, W2 = 0.27, A2 = 0.8; // the pillars' spacing swells and closes, gently: 3.3 to 5.3 m
const LONG = 232, PAST = 200, PACE = 120, REACH = 10, ROLL = 30, START = 1847; // metres a second; the track's length; the past kept (sixtieths of a second); how fast a sound runs off (metres a second), and from how far; the same for the floor, slow enough to watch; when the track starts
const FIT = [[0.658, 0.965], [0.929, 0.914], [0.929, 0.538], [0.867, 0.965], [0.929, 0.761], [0.929, 0.868], [0.929, 0.658], [0.929, 0.681], [0.904, 0.965], [0.929, 0.894], [0.929, 0.616], [0.929, 0.708], [0.929, 0.740], [0.810, 0.965], [0.929, 0.554], [0.929, 0.524], [0.929, 0.846], [0.929, 0.751], [0.929, 0.610], [0.929, 0.845], [0.929, 0.612], [0.763, 0.965], [0.929, 0.656], [0.929, 0.766]]; // how much of its cell each god fills, across and up (printed by the bake)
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
  const bead = (w, n = 32, shape = "round") => add(0.08, w, shape, 3, n, "lip", 5), leaf = (w, n = 28, shape = "round") => add(0.13, w, shape, 2, n, "lip", 6);
  // after the pillars of the sun temples of Gujarat (Modhera and its kin): a stepped foot of mouldings with little shrines round
  // it, eight standing gods between small columns, narrow bands of figures, leaves and flutes, and a wide fluted bowl for a head
  add(0.24, 1.08, "stepped", 0, 12); add(0.13, 1.04, "stepped", 2, 36, "lip", 6); add(0.10, 0.90, "stepped", 0, 12, "neck", 5); add(pick(1, 0.56, 0.62, 0.50), 0.96, "stepped", 8, 12); add(0.12, 1.03, "stepped", 2, 36, "lip", 6); add(0.09, 0.95, "stepped", 0, 12, "sink", 4); add(0.08, 0.80, "eight", 3, 40, "neck", 4);
  const type = k % 4, great = (h, w = 0.74) => { add(h, w, "eight", 1, 8); add(0.07, w + 0.07, "eight", 0, 8, "lip", 4); leaf(w + 0.05, 32, "round"); }, small = (h, w, n = 12) => { add(h, w, "round", 8, n); bead(w + 0.05, 40); }, flutes = (h, w) => { add(h, w, "round", 5, 44); leaf(w + 0.05, 32); }, scroll = (w) => { add(0.20, w, "round", 7, 14); bead(w + 0.05, 40); };
  if (type === 0) { great(1.62); small(0.62, 0.66, 10); flutes(0.34, 0.62); small(0.46, 0.60, 12); scroll(0.60); }
  else if (type === 1) { great(1.40); scroll(0.70); small(0.80, 0.66, 9); small(0.42, 0.63, 13); flutes(0.42, 0.60); }
  else if (type === 2) { small(0.46, 0.75, 14); great(1.50, 0.72); flutes(0.30, 0.65); small(0.70, 0.62, 9); scroll(0.60); }
  else { great(1.30); great(1.05, 0.67); scroll(0.63); small(0.44, 0.60, 12); flutes(0.24, 0.59); }
  add(0.10, 0.54, "round", 0, 8, "neck", 4); add(0.40, 0.98, "round", 5, 56, "flare", 14); add(0.09, 1.02, "round", 3, 56, "lip", 5); add(0.10, 0.90, "stepped", 0, 12); add(0.12, 0.94, "square", 3, 36);
  add(0.60, 1.62, "cross", 4, 8, "corbel", 16); add(0.12, 1.66, "cross", 0, 8);
  const all = c.reduce((s, x) => s + x.h, 0); for (const x of c) { x.h *= H / all; x.w *= x.shape === "cross" ? 1.05 : 0.90; }
  return c;
}
const plain = () => [[0.3, 0.62, "square", 0, 4], [0.14, 0.58, "square", 2, 20, "lip", 5], [1.5, 0.46, "eight", 8, 8], [0.12, 0.5, "square", 3, 24, "lip", 5], [3.2, 0.4, "eight", 5, 16], [0.14, 0.48, "round", 3, 24, "lip", 5], [0.3, 0.56, "round", 2, 16, "vase", 8], [0.5, 0.95, "cross", 4, 8, "corbel", 10], [0.5, 1.0, "cross", 0, 8]].map(([h, w, shape, kind, n, prof = "flat", rows = 1]) => ({ h: h * (H - 1.4) / 6.7, w, shape, kind, n, prof, rows }));
function lathe(list, cols, fine) {
  const P = [], N = [], O = [], W = [], X = []; let y = 0, was = null;
  for (const [ci, c] of list.entries()) {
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
      P.push(...p); N.push(m[0] / l, m[1] / l, m[2] / l); O.push(c.kind + 16 * ci, square ? face : (i / cols) * c.n, t, i / cols); W.push(square ? 2 * c.w * F(t) : (TAU * c.w * F(t) * 1.06) / c.n, c.h);
      if (i < cols && j < rows) { const q = n0 + j * (cols + 1) + i, b = q + cols + 1; X.push(q, b, q + 1, q + 1, b, b + 1); }
    }
    y += c.h;
  }
  return { P, N, O, W, X };
}
// a long or crossing beam: a box, its courses carved
function box(g, x0, x1, y0, y1, z0, z1, along, kind, tile) {
  if (along && z1 - z0 > 6) { const n = Math.ceil((z1 - z0) / 5); for (let i = 0; i < n; i += 1) box(g, x0, x1, y0, y1, z0 + ((z1 - z0) * i) / n, z0 + ((z1 - z0) * (i + 1)) / n, true, kind, tile); return; } // in pieces, so it can bend
  const face = (a, b, c, d, n, len, high, k) => { const q = g.P.length / 3; for (const [p, u, v] of [[a, 0, 0], [b, 1, 0], [c, 1, 1], [d, 0, 1]]) { g.P.push(...p); g.N.push(...n); g.O.push(k, (u * len) / tile, v, along ? 1 : 0); g.W.push(along ? -tile : tile, high); } g.X.push(q, q + 1, q + 2, q, q + 2, q + 3); };
  if (along) for (const [x, n] of [[x0, -1], [x1, 1]]) face([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], [n, 0, 0], z1 - z0, y1 - y0, kind); else for (const [z, n] of [[z0, -1], [z1, 1]]) face([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, n], x1 - x0, y1 - y0, kind);
  for (const [y, n] of [[y0, -1], [y1, 1]]) if (along) face([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], [0, n, 0], z1 - z0, x1 - x0, 0); else face([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, n, 0], x1 - x0, z1 - z0, 0);
}
const empty = () => ({ P: [], N: [], O: [], W: [], X: [] });

const COMMON = /* glsl */ `
uniform int uOrder[24]; uniform float uFlip, uGone, uExp, uLate, uTick, uWave[4], uFrom[4]; uniform sampler2D uPast; uniform vec4 uPart; uniform float uDuck, uPing, uBase, uEnd; uniform vec2 uFit[24]; uniform vec3 uEye; uniform mat3 uCam;
// a channel (0..23) as it was when its sound left for a spot this far ahead: how loud, and how fresh a hit
vec2 past(float ch, float s) { return textureLod(uPast, vec2((floor(ch + 0.5) + 0.5) / 24.0, (max(0.0, s * 60.0 - uLate) + 0.5) / ${PAST.toFixed(1)}), 0.0).rg; }
vec2 heard(float ch, float ahead) { return past(ch, max(0.0, ahead - ${REACH.toFixed(1)}) / ${PACE.toFixed(1)}); }
vec2 rolled(float ch, float ahead) { return past(ch, max(0.0, ahead - 2.0) / ${ROLL.toFixed(1)}); }
float band(float ahead) { float s = max(0.0, ahead - 3.0) / 52.0, k = (past(0.0, s).y + past(0.0, s + 0.03).y + past(0.0, s + 0.06).y + past(0.0, s + 0.09).y) * 0.25; return 1.45 * k * k * uLive; } // the kick: one band of light over everything, off to the far end
${RISE}
// near the end the hall climbs, as a stairway: everything is lifted to the height of the steps under it and stays upright (from: which steps)
vec4 clip(vec3 at, float from) { at.y = at.y * uFlip + rise(uGone - from) - uBase; vec3 v = (at - uEye) * uCam; float s = ${(FOCUS * 2).toFixed(3)} * uZoom * min(uRes.x, uRes.y), w = -v.z; return vec4(v.x * s / uRes.x, v.y * s / uRes.y, 1.0011 * w - 0.2001, w); }
float place(float n) { return ${GAP.toFixed(3)} * n + ${A1.toFixed(3)} * sin(${W1.toFixed(4)} * n) + ${A2.toFixed(3)} * sin(${W2.toFixed(4)} * n + 1.3); }
float which(float d) { float n = d / ${GAP.toFixed(3)}; for (int i = 0; i < 5; i++) n -= (place(n) - d) / (${GAP.toFixed(3)} + ${(A1 * W1).toFixed(4)} * cos(${W1.toFixed(4)} * n) + ${(A2 * W2).toFixed(4)} * cos(${W2.toFixed(4)} * n + 1.3)); return n; }
float turn_(float d) { float odd = mod(floor(which(d) + 0.5), 2.0); return uDuck * mix(0.22, 1.0, mix(1.0 - uPing, uPing, odd)); } // the others: sunk by the kick, one pair of pillars answering the next
`;
const FRAG = /* glsl */ `
uniform sampler2D uGods, uDeep;
// a string wherever c is a whole number: w wide at the least (pixels), or as wide as it is on the wall (cells), and none where they would run together
float strung(float c, float w, float wall) { float f = max(fwidth(c), 1e-6), d = abs(fract(c + 0.5) - 0.5) / f; return smoothstep(0.75, -0.25, d - max(w, 0.5 * wall / f)) * smoothstep(0.42, 0.16, f); }
float line(float d, float w, float px) { return smoothstep(w + px * 0.75, w - px * 0.75, d) * min(1.0, 2.2 * w / px); }
vec3 haze(vec3 c, vec3 p) { float d = length(p - uEye), f = 1.0 - exp(-pow(d / 78.0, 1.7)); return c * (1.0 - f); }
vec3 show(vec3 c) { return pow(aces(c * uExp), vec3(0.4545)); }
const float TAU_ = 6.2831853; const vec3 GOLD = vec3(1.0, 0.60, 0.10), AMBER = vec3(1.0, 0.30, 0.03);
float struck(float v) { return pow(smoothstep(0.30, 0.95, v), 1.6); } // only what is really struck
// the kick's grid: where its light is now, down the hall
float wave(float d, out float edge) { float w = 0.0; edge = 0.0; for (int i = 0; i < 4; i++) { float at = d - uFrom[i] - ${REACH.toFixed(1)} - uWave[i] * ${PACE.toFixed(1)}, a = exp(-uWave[i] * 0.9) * smoothstep(-0.01, 0.05, uWave[i]); w += (at > 0.0 ? exp(-at * at / 3.0) : exp(at / 20.0)) * a; edge += exp(-at * at / 5.0) * a; } return w * uLive; }
`;
const VERT = /* glsl */ `
attribute vec4 aO, aAt; attribute vec2 aW; varying vec3 vP, vN; varying vec4 vO; varying vec2 vW; flat varying vec3 vI;
void main() {
  vec3 p = position; p.xz *= aAt.w; p.x *= aAt.y; vN = vec3(normal.x * aAt.y, normal.yz); p.x += aAt.y * abs(uRowX); p.z += aAt.x; vP = p; vO = aO; vW = abs(aW);
  if (aW.x < 0.0) vO.y = (uGone - mod(uGone, 1.0) - p.z + mod(uGone, 1.0)) / -aW.x;
  vI = vec3(aAt.z, aAt.y, aO.x); float from = aW.x < 0.0 ? p.z : aAt.x; if (position.y < 0.01 && aW.x >= 0.0) p.y -= 1.4 * steep(uGone - from); gl_Position = clip(p, from);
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
  if (kind == 7) { // garlands hung from knots
    float s = 0.30 + 0.42 * 4.0 * f * f, d = abs(uv.y - s) * w.y, bead = 0.018 * smoothstep(0.03, 0.0, d) * (0.6 + 0.4 * sin(f * w.x * 260.0)); float knot = length(vec2((abs(f) - 0.5) * w.x, (uv.y - 0.74) * w.y));
    float tassel = abs(f) * w.x < 0.012 && uv.y < s ? 0.012 : 0.0; return vec2(max(max(bead, 0.03 * sqrt(max(1.0 - knot * knot * 900.0, 0.0))), tassel) + 0.012 * smoothstep(0.86, 0.9, uv.y), abs(uv.y - s - 0.1) * w.y);
  }
  // a niche: two little columns, turned and ringed, and an arch of leaves over a god
  float hw = 0.5 * w.x, hh = 0.5 * w.y, aw = hw * 0.80, spring = hh * 0.92 - aw * 0.75; float top_ = p.y > spring ? length(vec2(p.x, (p.y - spring) * 1.33)) : abs(p.x), d = max(top_ - aw, -(p.y + hh * 0.94));
  float cusp = p.y > spring ? 0.012 * cos(atan(p.y - spring, p.x) * 18.0) : 0.0, ring = smoothstep(0.03, 0.015, abs(d + cusp - 0.03));
  float hr = length(p - vec2(0.0, hh * 0.42)) / aw, ha = atan(p.y - hh * 0.42, p.x), halo = d < 0.0 ? 0.010 * (0.5 + 0.5 * cos(ha * 28.0)) * smoothstep(0.92, 0.86, hr) * smoothstep(0.52, 0.58, hr) + 0.008 * smoothstep(0.03, 0.01, abs(hr - 0.98)) : 0.0; // rays behind the head
  float cx = (abs(p.x) - (aw + (hw - aw) * 0.5)) / ((hw - aw) * 0.46), rings = 0.5 + 0.5 * cos(p.y / w.y * TAU * 5.0), shaft = p.y < spring && hw > 0.06 ? 0.050 * sqrt(max(0.0, 1.0 - cx * cx / (0.55 + 0.45 * smoothstep(0.55, 0.95, rings)))) : 0.0; if (shaft > 0.0) return vec2(0.020 + shaft, abs(d - 0.085));
  return vec2(d > 0.0 ? 0.045 + 0.02 * ring + (p.y <= spring ? 0.012 * sin(p.y * 70.0) * ring : 0.0) : halo, abs(d - 0.085));
}
void main() {
  if (uGone - vP.z > uEnd) discard;
  int kind = int(mod(vI.z + 0.5, 16.0)); float course = floor((vI.z + 0.5) / 16.0), seed = vI.x; vec3 g = normalize(vN); if (dot(g, uEye - vP) < 0.0) g = -g; vec2 uv = vO.yz, wide = vW, cells = vec2(1.0);
  // a face is cut into as many niches as fill it, so none stands in empty stone
  if (kind == 1 || kind == 8) cells = vec2(max(1.0, floor(vW.x / (vW.y * 0.74) + 0.5)), max(1.0, floor(vW.y / (vW.x * 1.7) + 0.5)));
  uv *= cells; float storey = min(floor(uv.y), cells.y - 1.0); uv.y -= storey; wide /= cells;
  float dist = length(vP - uEye), px = max(dist * 1.15 / min(uRes.x, uRes.y), 1e-4), far = smoothstep(70.0, 30.0, uFlip < 0.0 ? dist * 1.8 : dist), d = uGone - vP.z, ahead = -vP.z, live = uLive;
  vec2 h = far > 0.0 ? carve(kind, uv, wide, seed) : vec2(0.0, 1.0); float id = floor(uv.x) + 13.0 * storey + 29.0 * course, body = 0.0, relief = 0.0, stands = 0.0, voice = 0.0, form = 0.0, scan = 0.0, across = 0.0;
  if ((kind == 1 || kind == 8) && dist < 75.0) { // the god in the niche, as large as the niche will take: only how far it stands out, for the rays to draw
    float pickd = hash11(id * 7.3 + seed * 31.7); voice = 6.0 + mod(id * 5.0 + floor(which(d) + 0.5) * 3.0, 14.0); vec2 room = vec2(wide.x * 0.80, wide.y * 0.93); float slim = room.x / room.y; int c_ = int(pickd * 7.99) + (slim < 0.56 ? 0 : slim < 0.70 ? 6 : 14); c_ = uOrder[c_]; float cell = float(c_);
    vec2 fit = uFit[c_]; float tall = min(room.y / fit.y, room.x * 2.0 / fit.x); vec2 p = vec2((fract(uv.x) - 0.5) * wide.x, uv.y * wide.y - 0.03 * wide.y), q = vec2(p.x / (tall * 0.5) + 0.5, p.y / tall + 0.0147);
    { vec2 qq = clamp(q, vec2(0.04), vec2(0.96)), out_ = max(abs(q - 0.5) - 0.46, 0.0); stands = textureLod(uDeep, vec2((mod(cell, 8.0) + qq.x) / 8.0, 1.0 - (floor(cell / 8.0) + 1.0 - qq.y) / 3.0), 4.6).r * exp(-dot(out_, out_) * 60.0); } // softly: the net bends round it
    if (q.x > 0.01 && q.x < 0.99 && q.y > 0.012 && q.y < 0.99 && h.x < 0.022) {
      vec2 at = vec2((mod(cell, 8.0) + q.x) / 8.0, 1.0 - (floor(cell / 8.0) + 1.0 - q.y) / 3.0); vec2 sz = vec2(textureSize(uDeep, 0)); float lod = max(2.7, log2(px / tall * sz.y / 3.0) + 0.8); vec2 o = exp2(lod) * 0.5 / sz; for (int i = 0; i < 9; i++) { vec2 k = vec2(float(i % 3) - 1.0, float(i / 3) - 1.0); relief += textureLod(uDeep, at + k * o, lod).r * (2.0 - abs(k.x)) * (2.0 - abs(k.y)) / 16.0; } body = smoothstep(0.05, 0.12, relief);
      vec3 m = textureGrad(uGods, at, vec2(px / (tall * 4.0), 0.0) * 2.0, vec2(0.0, px / (tall * 3.0)) * 2.0).rgb; vec2 lean = (m.rg * 2.0 - 1.0) * 1.25; form = mix(0.10, 1.9, pow(sat(0.62 - 0.35 * lean.y - 0.45 * abs(lean.x)), 1.5)) * mix(0.35, 1.5, m.b); // how squarely it faces the light
      float soft = 0.0; for (int i = 0; i < 9; i++) { vec2 k = vec2(float(i % 3) - 1.0, float(i / 3) - 1.0); soft += textureLod(uDeep, at + k * 8.0 / sz, 4.0).r * (2.0 - abs(k.x)) * (2.0 - abs(k.y)) / 16.0; } scan = p.y / tall + soft * 0.085; across = (q.x - 0.5) * (1.0 - 0.45 * soft);
    }
  }
#ifdef STRINGS
  // the map: hair-thin rays thrown over everything, as a projector would, bent by whatever stands out of the wall. A ray is
  // dark until its own channel sounds, and then the note runs along it: up the uprights, round the rings, away down the long ones
  float s0 = max(0.0, ahead - ${REACH.toFixed(1)}) / ${PACE.toFixed(1)}, high = clamp(vP.y / ${H.toFixed(2)}, 0.0, 1.0) * 23.0, edge, w = wave(d, edge), kick = 0.34 * pow(band(ahead) / 1.45, 1.6) * 1.45 + 1.15 * edge * live + 0.10 * w, says = live * uDuck * (0.35 + 0.65 * turn_(d) / max(uDuck, 0.05)), facing = 0.35 + 0.65 * abs(dot(g, normalize(uEye - vP)));
  vec2 net; float up_ = 0.0, round_ = 0.0;
#ifdef BEAM
  bool flat_ = abs(g.y) > 0.7, cross_ = !flat_ && abs(g.z) > 0.5; net = (flat_ ? vec2(vP.x, d) : cross_ ? vP.xy : vec2(d, vP.y)) / vec2(0.50, 0.30);
  float s1 = max(0.0, ahead - 2.0) / ${ROLL.toFixed(1)}, sx1 = flat_ ? s1 : s0, sy1 = !flat_ && !cross_ ? s1 : s0;
#else
  net = vec2(vO.w * 24.0 + (fract(uv.x) - 0.5) * stands * 0.9, (vP.y + stands * 0.16) / 0.24); up_ = vP.y / 13.0; round_ = 0.16 * abs(vO.w * 2.0 - 1.0);
  float sx1 = s0 + up_, sy1 = s0 + round_;
#endif
  float cx = floor(net.x + 0.5), cy = floor(net.y + 0.5), sx = strung(net.x, 0.30, 0.0045), sy = strung(net.y, 0.30, 0.0045);
  float fx = strung(net.x * 4.0, 0.22, 0.003) * (1.0 - sx), fy = strung(net.y * 4.0, 0.22, 0.003) * (1.0 - sy), ex = floor(net.x * 4.0 + 0.5), ey = floor(net.y * 4.0 + 0.5); // finer ones between, seen only while they sound
#ifndef BEAM
  if (abs(g.y) > 0.97) sx = sy = fx = fy = 0.0; // not on the ledges
#endif
  vec2 nx = past(mod(cx * 5.0 + floor(seed * 24.0), 24.0), sx1), ny = past(clamp(high + mod(cy, 3.0) - 1.0, 0.0, 23.0), sy1), mx = past(12.0 + mod(ex * 7.0 + floor(seed * 24.0), 12.0), sx1 * 1.0 + 0.02), my = past(mod(ey * 7.0 + floor(seed * 9.0), 24.0), sy1 + 0.03), mine = past(voice, s0 + 0.16 * (1.0 - relief));
  // the gods: no stone, only the rays that lie on them, bent by the body under them as a projector's lines would be; their note opens from the breast outward
  float con = body > 0.0 ? max(max(strung(scan * 14.0, 0.30, 0.0), strung(scan * 28.0, 0.30, 0.0)), max(strung(scan * 56.0, 0.28, 0.0), 0.8 * strung(scan * 112.0, 0.25, 0.0))) * body * form : 0.0, coat = body > 0.0 ? max(strung(across * 12.0, 0.22, 0.0), strung(across * 24.0, 0.22, 0.0)) * body * form : 0.0, out_ = (kind == 1 || kind == 8) && dist < 40.0 ? smoothstep(1.3, 0.2, abs(relief - 0.09) / max(fwidth(relief), 1e-4)) * step(0.02, relief) : 0.0;
  float rim_ = line(min(uv.y, 1.0 - uv.y) * wide.y, 0.0016, px) * step(abs(g.y), 0.9), ln = line(h.y, 0.0014, px) * far, own_ = struck(ny.y), theirs = struck(mine.y);
  if (kind == 1 || kind == 8) ln *= 0.5; // the frame stays behind the god
  vec3 deep_ = mix(AMBER, GOLD, 0.30 + 0.50 * high / 23.0), hot = mix(deep_, mix(GOLD, vec3(1.0, 0.86, 0.55), 0.6), sat(1.3 * kick)), bright = mix(GOLD, vec3(1.0, 0.86, 0.55), 0.35);
  float bare = 1.0 - 0.94 * body; vec3 lum = vec3(0.0);
  lum += hot * facing * bare * (sx * (0.014 + 1.10 * kick + 2.6 * struck(nx.y) * says) + sy * (0.020 + 1.35 * kick + 2.6 * own_ * says) + rim_ * (0.034 + 1.25 * kick + 1.6 * own_ * says));
  lum += bright * facing * bare * (fx * 1.5 * struck(mx.y) + fy * 1.5 * struck(my.y)) * says;
  lum += hot * ln * (0.016 + 0.55 * kick + (0.04 * ny.x * ny.x + 1.2 * own_) * says * uPart.z);
  lum += mix(hot, bright, 0.5) * (con * (0.055 + 1.30 * kick + (0.10 * mine.x * mine.x + 3.0 * theirs) * says) + coat * (0.020 + 0.35 * kick + 1.5 * theirs * says) + out_ * (0.040 + 0.45 * kick + 0.8 * theirs * says)) * smoothstep(60.0, 30.0, dist);
  vec3 col = lum / uExp * 1.7 + AMBER * 0.0016 * facing;
#else
  vec3 col = AMBER * 0.0016;
#endif
  gl_FragColor = vec4(show(haze(col, vP)), 1.0);
}`;
const FLOOR_FS = /* glsl */ `
varying vec3 vP; varying vec4 vUp; uniform sampler2D uMirror; // vUp: how far up a riser (-1: a tread), how high that riser is, how high it all lies over the eye's own floor, how steep
void main() { if (uGone - vP.z > uEnd) discard; // one unbroken black sheet, polished
  float d = uGone - vP.z, dist = length(vP - uEye), px = dist * 1.15 / min(uRes.x, uRes.y); vec3 V = normalize(vP + vec3(0.0, vUp.z, 0.0) - uEye); bool riser = vUp.x > -0.5; float py = riser ? px : px / max(0.05, -V.y);
  vec2 q = vec2(vP.x, d); float calm = smoothstep(30.0, 8.0, dist);
  float ahead = -vP.z; vec3 c = vec3(0.0);
  // pulses: every sound leaves the runner's feet on its own line and races to the far end. Nothing else is lit, so nothing seems to come back
  float cell = 0.44, lane = floor(vP.x / cell + 0.5), lx = abs(vP.x - lane * cell), lz = riser ? (1.0 - vUp.x) * abs(vUp.y) : abs(d - floor(d / cell + 0.5) * cell), fade = smoothstep(95.0, 30.0, dist);
  vec2 a1 = rolled(min(23.0, abs(lane) * 3.0), ahead), k = rolled(0.0, ahead);
  float g1 = line(lx, 0.0016, px), g2 = line(lz, 0.0015, py) * smoothstep(0.30, 0.08, py), halo = 0.5 * exp(-lx * lx / 0.0006), kick = k.y * k.y, p1 = abs(lane) < 0.5 ? 3.4 * kick : abs(lane) < 1.5 ? 1.6 * kick : 1.2 * pow(a1.y, 1.5) * uDuck * mix(0.35, 1.0, uPart.y);
  vec3 hot = vec3(1.0, 0.86, 0.55), lum = (mix(GOLD, hot, sat(a1.y)) * (g1 + 0.10 * halo) * p1 + mix(GOLD, hot, 0.6) * g2 * 2.4 * kick) * uLive + AMBER * (g1 + g2) * 0.05;
  if (riser && vUp.y < 0.004) discard;
  float stairs = sat(vUp.w / 0.72); lum += stairs * (AMBER * g2 * 0.10 + (riser ? mix(AMBER, GOLD, 0.35) * exp(-lz / 0.05) * (0.010 + 0.24 * kick * uLive) : vec3(0.0))); // the steps: a line of light along every edge, spilling down its face
  c += (lum * fade / uExp * 1.5);
  // what it gives back
  vec2 at = gl_FragCoord.xy / uRes + (vec2(noise2(q * 1.1), noise2(q * 1.1 + 31.0)) - 0.5) * 0.0025 * calm; float fres = pow(1.0 - max(-V.y, 0.0), 4.0), m = mix(0.10, 0.46, fres) * (riser ? 0.0 : 1.0 - 0.75 * stairs);
  vec3 back = (pow(textureLod(uMirror, at, 0.6).rgb, vec3(2.2)) * 0.7 + pow(textureLod(uMirror, at, 2.8).rgb, vec3(2.2)) * 0.45) * mix(vec3(1.0, 0.80, 0.58), vec3(1.0), 0.4 * fres), own_ = pow(show(haze(c, vP)), vec3(2.2));
  gl_FragColor = vec4(pow(own_ + back * m, vec3(0.4545)), 1.0);
}`;
const ROOF_FS = /* glsl */ `
varying vec3 vP;
void main() { if (uGone - vP.z > uEnd) discard; // coffers, a lotus in each
  float d = uGone - vP.z, dist = length(vP - uEye), far = smoothstep(60.0, 22.0, dist); vec2 q = vec2(vP.x + 0.75, d) / 1.5, f = fract(q) - 0.5; vec2 a = abs(f); float e = max(a.x, a.y), r = length(f), an = atan(f.y, f.x);
  float pet = 0.24 + 0.05 * abs(cos(an * 6.0)); vec3 col = AMBER * 0.0012;
  // strings of light in the ceiling: round every coffer and every petal, and long ones down the whole hall
  vec3 V = normalize(vP - uEye); float px = dist * 1.15 / min(uRes.x, uRes.y) / 1.5, py = px / max(0.10, V.y), pw = mix(px, py, 0.6), row = floor(q.y), colm = floor(q.x);
  float sq = abs(e - 0.385), wd = a.x > a.y ? px : py;
  float petal = abs(r - pet) * 0.8, inner = abs(r - 0.13 - 0.03 * cos(an * 12.0)), eye_ = abs(r - 0.05), star = abs(abs(f.x) + abs(f.y) - 0.52) * 0.707;
  float close = smoothstep(46.0, 14.0, dist), l1 = line(petal, 0.0014, pw), l2 = max(line(inner, 0.0011, pw), line(eye_, 0.0011, pw)) * smoothstep(20.0, 9.0, dist), l3 = line(sq, 0.0013, wd), l4 = line(star, 0.0010, pw) * smoothstep(24.0, 10.0, dist) * step(e, 0.385);
  float runs = line(abs(a.x - 0.5), 0.0018, px) + 0.8 * line(abs(a.x - 0.462), 0.0012, px); // along the hall
  float edge, w = wave(d, edge), live = uLive, out_ = abs(colm + 0.5 - 0.5); vec2 a1 = heard(11.0 + mod(out_ * 3.0 + mod(row, 3.0), 13.0), -vP.z), a2 = rolled(23.0 - mod(abs(floor(q.x + 0.5)), 6.0), -vP.z); // a flower to a channel, the upper half of them; the long lines are the hats
  vec3 pale = vec3(1.0, 0.86, 0.55), lum = mix(mix(AMBER, GOLD, 0.6), pale, sat(1.3 * band(-vP.z))) * (max(l1, l2 * (0.3 + 1.2 * a1.y)) + 0.55 * max(l3, l4)) * close * (0.075 + (0.14 * a1.x * a1.x + 1.5 * pow(a1.y, 1.5)) * uPart.w * uDuck * live + 1.7 * band(-vP.z)) + mix(GOLD, pale, 0.5) * runs * smoothstep(95.0, 30.0, dist) * (0.03 + (0.10 * a2.x * a2.x * a2.x + 1.3 * a2.y) * uPart.w * uDuck * live + 1.1 * band(-vP.z));
  col += lum / uExp * 1.5;
  gl_FragColor = vec4(show(haze(col, vP)), 1.0);
}`;

export default {
  name: "Corridor",
  lead: 34, // seen before its track begins, at the far end of the third eye (chakra.js)
  scale: 1.8,
  samples: 2,
  still: 1,
  uniforms: {},
  build(THREE, scene, U, state) {
    const at = (f) => new URL(`../../../data/temple/${f}`, import.meta.url).href;
    const pic = (f) => new THREE.TextureLoader().loadAsync(at(f)).then((t) => { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t; });
    const v3 = () => ({ value: new THREE.Vector3() }), own = { uFlip: { value: 1 }, uMirror: { value: null }, uGone: { value: 0 }, uExp: { value: 2.7 }, uPast: { value: null }, uLate: { value: 0 }, uTick: { value: 0 }, uPart: { value: new THREE.Vector4(1, 0.2, 0.3, 0.3) }, uDuck: { value: 1 }, uPing: { value: 0 }, uBase: { value: 0 }, uEnd: { value: 1e6 }, uWave: { value: [9, 9, 9, 9] }, uFrom: { value: [0, 0, 0, 0] }, uEye: v3(), uCam: { value: new THREE.Matrix3() }, uGods: { value: null }, uDeep: { value: null }, uFit: { value: FIT.map(([a, b]) => new THREE.Vector2(a, b)) }, uOrder: { value: FIT.map((v, i) => [v[0] / v[1], i]).sort((a, b) => a[0] - b[0]).map((v) => v[1]) } };
    state.past = new Uint8Array(24 * 4 * PAST); own.uPast.value = Object.assign(new THREE.DataTexture(state.past, 24, PAST, THREE.RGBAFormat, THREE.UnsignedByteType), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true });
    Object.assign(state, { own, hi: new Float32Array(24).fill(0.3), lo: new Float32Array(24), ear: new Float32Array(24), hit: new Float32Array(24), slow: new Float32Array(24), rest: new Float32Array(24), seen: new Float32Array(48), late: 0, scene, eye: new THREE.Camera() });
    // the ears: what plays now, and the last seconds of it. The terrace outside goes on with the same lights (ride.floor)
    state.listen = (U, L, sec, prog) => {
    const live = U.uLive.value, { ear, hit, slow, rest, seen, past } = state;
    for (let b = 0; b < 24; b += 1) { // each channel against its own last few seconds
      const v = spectrum.values[b] || 0, k = Math.min(1, sec / 3.5);
      state.hi[b] = Math.max(v, state.hi[b] + (v - state.hi[b]) * k); state.lo[b] = Math.min(v, state.lo[b] + (v - state.lo[b]) * k);
      const x = clamp((v - state.lo[b]) / Math.max(0.09, state.hi[b] - state.lo[b])), goal = x * x * (3 - 2 * x) * live, fall = 0.17 - 0.004 * b;
      ear[b] = Math.max(goal, ear[b] * Math.exp(-sec / fall)); // up at once, down like a struck string
      rest[b] -= sec; const jump_ = x - slow[b]; slow[b] += (x - slow[b]) * (1 - Math.exp(-sec / 0.07)); hit[b] *= Math.exp(-sec / (0.15 - 0.003 * b));
      const own_ = b < 5 || (L.sinceKick ?? 9) > 0.07 ? 1 : 0.4;
      if (!state.score && jump_ > 0.16 && rest[b] < 0 && live > 0.5) { hit[b] = Math.max(hit[b], own_ * clamp(0.35 + 1.3 * jump_)); rest[b] = 0.09; if (b === 21) own.uTick.value = (own.uTick.value + 1) % 64; }
    }
    if (state.score && L.now !== undefined) { // the score: every note struck on the frame it sounds (a frame early, for the time a picture takes to show)
      const S = state.score, N = S.length >> 2, t = L.now - START + 0.014, when = (i) => (S[i * 4] + S[i * 4 + 1] * 256) / 250;
      if (state.at === undefined || t < state.heard || t - state.heard > 0.25) { let a = 0, b = N; while (a < b) { const m = (a + b) >> 1; if (when(m) < t) a = m + 1; else b = m; } state.at = a; }
      for (; state.at < N && when(state.at) <= t; state.at += 1) { const b = S[state.at * 4 + 2], s = S[state.at * 4 + 3] / 255; if (live < 0.5) continue; const v = clamp(1.3 * s ** 1.6) * (b > 4 && (L.sinceKick ?? 9) < 0.05 ? 0.45 : 1); hit[b] = Math.max(hit[b], v); if (b === 21 && s > 0.4) own.uTick.value = (own.uTick.value + 1) % 64; }
      state.heard = t;
    }
    if (L.beat && live > 0.5) hit[0] = hit[1] = 1; // the kick, from the map: exact
    // what is shown: up within two or three frames, and when many sound together each gives way a little, so the hall never flashes
    { let all = 0; for (let b = 0; b < 24; b += 1) all += hit[b]; const room = 1 / Math.max(1, (all / 7) ** 0.7), up = 1 - Math.exp(-sec / 0.012), soft = 1 - Math.exp(-sec / 0.024);
      for (let b = 0; b < 24; b += 1) { const a = ear[b], h = hit[b] * room; seen[b] = a > seen[b] ? seen[b] + (a - seen[b]) * up : a; seen[24 + b] = h > seen[24 + b] ? seen[24 + b] + (h - seen[24 + b]) * (b ? up : soft) : h; } }
    { // the past moves on by whole sixtieths; what is left over is uLate
      state.late += sec * 60; const n = Math.min(PAST, Math.floor(state.late)); state.late -= n; if (n > 0) past.copyWithin(24 * 4 * n, 0, 24 * 4 * (PAST - n));
      for (let i = 0; i < Math.max(1, n); i += 1) for (let b = 0; b < 24; b += 1) { const o = (i * 24 + b) * 4; past[o] = seen[b] * 255; past[o + 1] = seen[24 + b] * 255; }
      own.uLate.value = state.late; own.uPast.value.needsUpdate = true;
    }
    // who plays with the kick: another few every four bars, all of them only at the height of the track
    if (L.beat && live > 0.5) state.beats = (state.beats ?? Math.max(0, Math.round(prog * 560))) + 1; // (before its track begins, prog is under 0)
    { const PARTS = [[1, 0.12, 0.10, 0.45], [0.15, 1, 0.10, 0.20], [0.45, 0.10, 1, 0.10], [1, 0.10, 0.25, 1], [0.10, 0.9, 0.9, 0.10], [0.9, 0.5, 0.15, 0.5]], P = PARTS[Math.floor((state.beats || 0) / 16) % PARTS.length], full_ = 0.55 * U.uDrop.value, v = own.uPart.value, e = 1 - Math.exp(-sec / 0.35);
      P.forEach((x, i) => v.setComponent(i, v.getComponent(i) + (Math.max(x, full_) - v.getComponent(i)) * e));
      const since = L.sinceKick ?? 9, duck = 1 - 0.90 * Math.exp(-since / 0.20) * live, goal = (state.beats || 0) % 2; own.uDuck.value += (duck - own.uDuck.value) * (1 - Math.exp(-sec / (duck < own.uDuck.value ? 0.015 : 0.05))); own.uPing.value += (goal - own.uPing.value) * (1 - Math.exp(-sec / 0.06)); }
    };
    Object.assign(ride, { listen: state.listen, floor: { uPast: own.uPast, uLate: own.uLate, uDuck: own.uDuck, uPart: own.uPart } });
    const pause = () => new Promise((r) => setTimeout(r, 0)), uniforms = { ...U, ...own }, HEAD = PRELUDE.replace("varying vec2 vUv;", "");
    const attr = (g, d) => { for (const [k, a, n] of [["position", d.P, 3], ["normal", d.N, 3], ["aO", d.O, 4], ["aW", d.W, 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(d.X), 1)); return g; };
    const mat = (x, fs, vs = VERT, def = {}) => new THREE.ShaderMaterial({ uniforms: { ...uniforms, uRowX: { value: x } }, defines: def, vertexShader: `${HEAD}${COMMON}uniform float uRowX;\n${vs}`, fragmentShader: `${HEAD}${COMMON}${FRAG}${fs}`, side: THREE.DoubleSide });
    const put = (g, m, order = 1) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };
    const many = (data, m, max, order = 1) => { const g = attr(new THREE.InstancedBufferGeometry(), data), a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aAt", a); g.instanceCount = 0; put(g, m, order); return { g, a, n: 0 }; };
    (async () => {
      const pics = Promise.all([pic("relief.jpg"), pic("depth.jpg")]);
      fetch(at("score.bin")).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => { if (b) state.score = new Uint8Array(b); }).catch(() => {}); // without it the live channels are listened to instead
      const inner = mat(ROW, STONE_FS, VERT, { STRINGS: 1 }), outer = mat(OUTER, STONE_FS, VERT, { STRINGS: 1 }), mid = mat(0, STONE_FS, VERT, { STRINGS: 1, BEAM: 1 });
      state.near = []; state.far = [];
      for (let k = 0; k < TYPES; k += 1) { const c = courses(k); state.near.push(many(lathe(c, 96, 1), inner, NEAR * 2 + 4)); await pause(); state.far.push(many(lathe(c, 32, 0.5), inner, AHEAD * 2, 2)); await pause(); }
      state.outer = many(lathe(plain(), 32, 0.6), outer, AHEAD * 2 + 8, 4);
      const cross = empty(); box(cross, -7.2, 7.2, H, H + 0.34, -0.42, 0.42, false, 7, 0.72); box(cross, -7.2, 7.2, H + 0.34, H + 0.52, -0.5, 0.5, false, 3, 0.18); box(cross, -7.2, 7.2, H + 0.52, H + 0.95, -0.46, 0.46, false, 4, 0.5);
      state.cross = many(cross, mid, AHEAD + 4, 3);
      const long = empty(); for (const s of [-1, 1]) { const x = s * ROW; box(long, x - 0.42, x + 0.42, H, H + 0.34, -165, 12, true, 7, 0.75); box(long, x - 0.5, x + 0.5, H + 0.34, H + 0.52, -165, 12, true, 3, 0.1875); box(long, x - 0.46, x + 0.46, H + 0.52, H + 0.95, -165, 12, true, 4, 0.5); const y = s * OUTER; box(long, y - 0.35, y + 0.35, H - 1.4, H - 0.8, -165, 12, true, 7, 0.75); box(long, y - 0.45, y + 0.45, H - 0.8, H + 0.95, -165, 12, true, 4, 0.5); box(long, y - 0.3, y + 0.3, 0, 0.88, -165, 12, true, 8, 0.62); box(long, y - 0.38, y + 0.38, 0.88, 1.0, -165, 12, true, 3, 0.125); }
      const l = many(long, mid, 1, 3); l.a.setXYZW(0, 0, 1, 0.37, 1); l.g.instanceCount = 1; l.a.needsUpdate = true;
      const flatVS = "varying vec3 vP; void main() { vP = position; gl_Position = clip(position, position.z); }", plane = (y, w) => { const g = new THREE.PlaneGeometry(w, 177, 1, 60); g.rotateX(-Math.PI / 2); g.translate(0, y, -76.5); return g; };
      { // the floor: steps, each a tread and a riser; on the level the risers have no height
        const N = 410, P = new Float32Array(N * 24), A = new Float32Array(N * 24), I = []; let n = 0; // aStep: the steps its height is taken from, how far up the riser (-1: a tread), and the riser's height as steps apart
        for (let i = 0; i < N; i += 1) { const z = 12 - i * STEP, mid = z - STEP / 2, q = i * 8;
          for (const [x, zz, from, up] of [[-7, z, mid + STEP, 0], [7, z, mid + STEP, 0], [-7, z, mid, 1], [7, z, mid, 1], [-7, z, mid, -1], [7, z, mid, -1], [-7, z - STEP, mid, -1], [7, z - STEP, mid, -1]]) { P.set([x, 0, zz], n); A.set([from, up, mid], n); n += 3; }
          I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q + 4, q + 5, q + 6, q + 5, q + 7, q + 6); }
        const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("aStep", new THREE.BufferAttribute(A, 3)); g.setIndex(I);
        state.floor = put(g, mat(0, FLOOR_FS, `attribute vec3 aStep; varying vec3 vP; varying vec4 vUp; void main() { float s = mod(uGone, ${STEP}); vP = position; vP.z += s; vUp = vec4(aStep.y, rise(uGone - aStep.z - s) - rise(uGone - aStep.z - s - ${STEP}), rise(uGone - aStep.x - s) - uBase, steep(uGone - aStep.z - s)); gl_Position = clip(vP, aStep.x + s); }`), 5);
      }
      // the mouth at the top: what is outside shows through it (its alpha: how much of the hall's dark still lies before it)
      state.mouth = put(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), mat(0, "varying float vD; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0 - exp(-pow(vD / 78.0, 1.7))); }", `varying float vD; void main() { vec3 at = vec3(position.x * 14.6, position.y * ${(H + 0.95).toFixed(2)}, uGone - uEnd); vD = max(0.0, -at.z); gl_Position = clip(at, at.z); }`), 6);
      state.mirror = new THREE.WebGLRenderTarget(4, 4, { samples: 2, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); put(plane(H + 0.95, 14.6), mat(0, ROOF_FS, flatVS), 5);
      [own.uGods.value, own.uDeep.value] = await pics;
      state.ready = true;
    })().catch((e) => console.error("corridor", e));
  },
  frame(_, U, L, sec, state, renderer) {
    const own = state.own; if (!own || !state.ready) return;
    const live = U.uLive.value, prog = U.uProg.value, { past } = state;
    state.listen(U, L, sec, prog);
    // the run: one speed, on its own clock; the music never touches it
    if (state.last === undefined || Math.abs(prog - state.last) > 0.01) { state.gone = 90 + prog * LONG * SPEED; own.uWave.value.fill(9); }
    state.last = prog; state.step = state.step === undefined ? sec : state.step + (Math.min(sec, 0.1) - state.step) * 0.2; { const late = 90 + prog * LONG * SPEED - state.gone; state.gone += state.step * SPEED * live * (1 + Math.max(-0.04, Math.min(0.04, late * 0.02))); } // (kept true to the track by a hair, so the top comes on the drop)
    // frames that come unevenly must not show as a stutter
    const gone = state.gone, n = which(gone); own.uGone.value = gone;
    // the last part: up the stairs to the mouth at the top (climb.js); the eye leans back into the slope and comes level again before it
    const base = rise(gone), look = 0.86 * Math.atan((rise(gone + 15) - rise(gone + 1)) / 14); own.uBase.value = base; own.uEnd.value = MOUTH;
    const w = own.uWave.value; for (let i = 0; i < 4; i += 1) w[i] += sec;
    if (L.beat && live > 0.5) { state.next = ((state.next ?? -1) + 1) % 4; w[state.next] = 0; own.uFrom.value[state.next] = gone; }
    own.uEye.value.set(0, 1.70, 0); own.uCam.value.set(1, 0, 0, 0, Math.cos(look), -Math.sin(look), 0, Math.sin(look), Math.cos(look)); // straight ahead, at the far end of the hall
    { // tell the shrine where it is seen from, and through what part of the picture
      const left = MOUTH - gone, up = rise(MOUTH) - base, k = FOCUS * U.uZoom.value * Math.min(U.uRes.value.x, U.uRes.value.y), box = ride.box; box[0] = box[1] = 0; box[2] = box[3] = 1;
      if (left > 6) { const at = (y) => { const v = y + up - 1.70, w_ = v * Math.sin(look) + left * Math.cos(look); return [0.5 + ((v * Math.cos(look) - left * Math.sin(look)) / w_) * (k / U.uRes.value.y), w_]; }, a = at(0), b = at(H + 0.95), half = (7.4 / Math.min(a[1], b[1])) * (k / U.uRes.value.x); box[0] = 0.5 - half; box[1] = a[0]; box[2] = 0.5 + half; box[3] = b[0]; }
      Object.assign(ride, { on: true, left, high: 1.70 - up, look }); state.through = left < 0.25; }
    // which pillars stand where
    for (const s of [...state.near, ...state.far, state.outer, state.cross]) s.n = 0;
    const first = Math.floor(n) - 1;
    for (let k = first; k <= first + AHEAD && place(k) < own.uEnd.value; k += 1) { // the nearest first, so what they hide is never worked out
      const z = gone - place(k); let ty = Math.floor(rnd(k, 1) * TYPES); if (ty === Math.floor(rnd(k - 1, 1) * TYPES)) ty = (ty + 5) % TYPES;
      const set = (k - first < NEAR ? state.near : state.far)[ty], seed = rnd(k, 2), size = 0.9 + 0.2 * rnd(k, 3);
      for (const s of [-1, 1]) { set.a.setXYZW(set.n++, z, s, seed, size); state.outer.a.setXYZW(state.outer.n++, z, s, seed, 1); }
      state.cross.a.setXYZW(state.cross.n++, z, 1, seed, 1);
    }
    for (const s of [...state.near, ...state.far, state.outer, state.cross]) { s.g.instanceCount = s.n; if (s.n) s.a.needsUpdate = true; }
    // the hall upside down, for the polished floor to give back (half size; the eye is level, so it lands where it should)
    const R = U.uRes.value, full = [R.x, R.y], mw = Math.max(2, Math.round(R.x / 2)), mh = Math.max(2, Math.round(R.y / 2)), was = renderer.getRenderTarget(), auto = renderer.autoClear;
    if (state.mirror.width !== mw || state.mirror.height !== mh) { state.mirror.setSize(mw, mh); state.mirror.scissorTest = true; } state.mirror.scissor.set(0, 0, mw, gone > MOUTH - 230 ? mh : Math.ceil(mh / 2) + 4); // on the level only what lies under the horizon is ever seen
    own.uMirror.value = null; state.floor.visible = state.mouth.visible = false; own.uFlip.value = -1; R.set(mw, mh); renderer.autoClear = true; renderer.setRenderTarget(state.mirror); renderer.render(state.scene, state.eye);
    renderer.setRenderTarget(was); renderer.autoClear = auto; R.set(...full); own.uFlip.value = 1; state.floor.visible = true; state.mouth.visible = state.ready && gone > MOUTH - 200; own.uMirror.value = state.mirror.texture;
  },
  fs: /* glsl */ `vec3 scene(vec2 p) { return vec3(0.0); }`,
};
