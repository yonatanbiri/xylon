import { PRELUDE } from "../sleeves.js";
import { spectrum } from "../../core/spectrum.js";
import { buildSerpent } from "./serpent.js";

// Specimen (Xervana, "Specimen"): looking down into a drop of pond water on a microscope's stage. The lamp
// shines up through it, olive, with silt drifting by. One cell lies alone in the middle; soon others come
// swimming in from beyond the edges, cross the water and leave again, and nothing ever fades in or out.
// The story: the one cell divides and divides, more swim in and join it, and on the first drop the ball draws
// out into a mythical creature that goes on growing new organs to the end of the track (serpent.js).
// The colours are the sleeve's: its olive field, oxblood and plum, and from its little windows amber and
// moss, all muted to one family; the cells and the creature are made of the same ones, and keep them.
// The view never follows the music and nothing swells with the bass; from halfway it draws slowly back.
//
// The music: the 24 channels of the spectrum (28 Hz to 16 kHz), each with one thing of its own to move, by how
// far it stands out from its own last few seconds:
//    0 the creature's swimming wave   1 its stroke and legs   2 its wings       3 its heart
//    4 its tail's fan                 5 its reaching arms     6 its hind wings  7 its frill and gills
//    8 to 19 the twelve cells, one each: it swims, reaches and streams when its channel sounds, rests when not
//   20 its tongue                    21 its crest            22 every fringe of cilia   23 glints: eyes, crystals
const SPECIES = [ // after photographs; size: middle to its farthest tip; secs: how long it takes to cross; from: when it first comes
  { is: "Amoeba proteus", size: 0.185, secs: 52, from: 9 },       // broad blunt arms, green balls of algae, dark red grains
  { is: "Naegleria", size: 0.135, secs: 40, from: 21 },           // a glassy drop behind a clear ruffled front, a forked tail
  { is: "Stylonychia", size: 0.12, secs: 26, from: 15 },          // a swimmer: lashes round its front, three bristles behind, amber food
  { is: "Trinema", size: 0.085, secs: 48, from: 33 },             // an egg of overlapping glass scales, crimson showing through
  { is: "Amoeba proteus, fed", size: 0.175, secs: 56, from: 45 }, // round behind, fingers before, and a whole rotifer swallowed
  { is: "Mayorella viridis", size: 0.115, secs: 44, from: 27 },   // packed with green algae
  { is: "Chaos", size: 0.19, secs: 60, from: 62 },                // long knobbed arms, violet grey
  { is: "Arcella", size: 0.062, secs: 58, from: 39 },             // a round amber shell with its mouth in the middle
  { is: "Pelomyxa", size: 0.12, secs: 50, from: 74 },             // a thick grainy sausage with a warty tail
  { is: "Actinophrys", size: 0.042, secs: 62, from: 53 },         // the sun animalcule: froth, and stiff fine rays
  { is: "Paramecium", size: 0.1, secs: 22, from: 68 },            // a slipper, all over lashes, two starry vacuoles
  { is: "Vannella", size: 0.085, secs: 42, from: 84 },            // a clear ruffled fan with its grains heaped behind
];
const N = SPECIES.length;
const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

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

// each crosses the water on a way of its own, from beyond one edge to beyond another, and later comes again
function swim(own, U, sec, state) {
  const w = U.uRes.value.x, h = U.uRes.value.y, m = (Math.min(w, h) || 1) * U.uZoom.value * own.uFar.value;
  const hx = w / m / 2, hy = h / m / 2, live = U.uLive.value, prog = U.uProg.value;
  const jump = !state.all || Math.abs(prog - state.last) > 0.006;
  state.last = prog;
  if (!state.all) state.all = SPECIES.map(() => ({ t: 0, way: 0, x: 0, y: 0, ox: 0, oy: 0 }));
  const edge = (a, out) => { const c = Math.cos(a), s = Math.sin(a), k = Math.min((hx + out) / Math.max(1e-3, Math.abs(c)), (hy + out) / Math.max(1e-3, Math.abs(s))); return [c * k, s * k]; };
  state.all.forEach((c, i) => {
    const sp = SPECIES[i], e = state.ear[8 + i], out = sp.size * (i === 9 ? 4 : 1.5);
    if (jump) { c.t = prog * 316; c.way = c.t * 0.8 + i * 9; c.ox = c.oy = 0; }
    const go = sec * (0.06 + 0.94 * live) * U.uMotion.value;
    c.t += go * (0.6 + 1.1 * e);
    c.way += go * (0.35 + 1.9 * e);
    const all = sp.secs + 12 + 14 * rnd(i, 3), tt = c.t - sp.from, n = Math.floor(tt / all), f = (tt - n * all) / sp.secs;
    c.on = tt >= 0 && f < 1;
    own.uV.value[i] = c.on ? 1 : 0; // it is wholly beyond the edge when this turns
    own.uE.value[i] = e;
    if (!c.on) { c.ox = c.oy = 0; return; }
    const a0 = rnd(i + n * 17, 1) * Math.PI * 2, a1 = a0 + Math.PI + (rnd(i + n * 17, 2) - 0.5) * 1.5;
    const [x0, y0] = edge(a0, out), [x1, y1] = edge(a1, out);
    const dx = x1 - x0, dy = y1 - y0, dl = Math.hypot(dx, dy) || 1, bow = (rnd(i + n * 17, 4) < 0.5 ? -1 : 1) * (0.5 + 0.3 * rnd(i + n * 17, 5)) * Math.min(hx, hy) * 2;
    const at = (g) => { const b = 2 * g * (1 - g) * bow + 0.035 * Math.sin(g * 19 + i) * Math.sin(Math.PI * g); return [x0 + dx * g - (dy / dl) * b, y0 + dy * g + (dx / dl) * b]; };
    const [x, y] = at(f), [x2, y2] = at(f + 0.012);
    let px = 0, py = 0; // they give way to each other, and to the cell in the middle while it grows
    const lone = Math.hypot(x, y) || 1, keep = 0.2 + sp.size, near = prog < 0.2 ? Math.max(0, 1 - lone / (keep + 0.12)) : 0;
    px += (x / lone) * near * keep; py += (y / lone) * near * keep;
    state.all.forEach((o, j) => {
      if (j === i || !o.on) return;
      const ex = x + c.ox - o.x, ey = y + c.oy - o.y, d = Math.hypot(ex, ey) || 1, r = (sp.size + SPECIES[j].size) * 0.95;
      if (d < r) { px += (ex / d) * (r - d) * 0.6; py += (ey / d) * (r - d) * 0.6; }
    });
    const inside = Math.min(1, 6 * f, 6 * (1 - f)); // but never so far that one could show at the edge
    const k = Math.min(1, sec / 1.6);
    c.ox += (px * inside - c.ox) * k; c.oy += (py * inside - c.oy) * k;
    c.x = x + c.ox; c.y = y + c.oy;
    own.uC.value[i].set(c.x, c.y, Math.atan2(y2 - y, x2 - x) + 0.16 * Math.sin(c.way * 0.3 + i), c.way);
  });
}

export default {
  name: "Specimen",
  scale: 1.5,
  still: 0.72, // seen from this far out, and the view never moves
  uniforms: {
    uC: (THREE) => Array.from({ length: N }, () => new THREE.Vector4()),
    uV: () => new Array(N).fill(0),
    uE: () => new Array(N).fill(0),
    uLash: 0, uGlint: 0, uFar: 1,
  },
  build(THREE, scene, U, state) {
    state.ear = new Float32Array(24); state.hi = new Float32Array(24); state.lo = new Float32Array(24).fill(1); state.lash = 0;
    state.serpent = buildSerpent(THREE, scene, U, PRELUDE, state.ear);
  },
  frame(own, U, L, sec, state) {
    listen(state, sec, U.uLive.value);
    state.lash += sec * (1.5 + 16 * state.ear[22]) * (0.1 + 0.9 * U.uLive.value);
    own.uLash.value = state.lash; own.uGlint.value = state.ear[23];
    const T = U.uProg.value, k = Math.max(0, Math.min(1, (T - 0.45) / 0.55)); // from about halfway the view draws slowly back, to the end
    const far = 1 - 0.48 * k * k * (3 - 2 * k) ** 0.5; state.far = state.far === undefined || Math.abs(T - state.was) > 0.006 ? far : state.far + (far - state.far) * Math.min(1, sec / 0.8);
    state.was = T; own.uFar.value = state.far;
    swim(own, U, sec, state);
    state.serpent(sec, state.far);
  },
  fs: /* glsl */ `
uniform float uV[${N}], uE[${N}]; // whether it is in the water; its channel
uniform vec4 uC[${N}];  // where (x, y), heading, way gone
uniform float uLash, uGlint, uFar; // uFar: how far the view has drawn back
// uLash: the clock the cilia beat by; the highest channel
const float SIZE[${N}] = float[${N}](${SPECIES.map((s) => s.size.toFixed(4)).join(", ")});
float gWay, gE; // how far this one has gone, and its channel: its body moves with them
float gPx;      // one pixel, in its own size
vec2 gL;        // the way the light comes, in its own frame
// the sleeve's colours
const vec3 OLIVE = vec3(0.40, 0.38, 0.20), MOSS = vec3(0.41, 0.42, 0.20), AMBER = vec3(0.60, 0.49, 0.25), RUST = vec3(0.45, 0.32, 0.18); // all kin, so no cell is a box of sweets
const vec3 CRIM = vec3(0.43, 0.29, 0.23), OX = vec3(0.21, 0.12, 0.08), PLUM = vec3(0.37, 0.31, 0.29), PERI = vec3(0.45, 0.48, 0.47);
const vec3 SAGE = vec3(0.56, 0.565, 0.46), BONE = vec3(0.72, 0.69, 0.58), SILV = vec3(0.80, 0.83, 0.78);

// an arm from f along a, r0 thick at its foot and r1 at its rounded tip, bending as it goes
float arm(vec2 q, vec2 f, float a, float len, float r0, float r1, float bend) {
  q = rot(a) * (q - f);
  float x = clamp(q.x / len, 0.0, 1.0);
  q.y -= bend * len * x * x;
  return (length(vec2(q.x - x * len, q.y)) - mix(r0, r1, sqrt(x))) * 0.9;
}
float reach(float k) { return 0.76 + 0.17 * sin(gWay * 0.33 + k * 2.1) + 0.13 * gE; } // each feels out and draws back; all reach as its channel sounds
// a body with arms all round, each budding once: the way an amoeba stands
float armed(vec2 q, float seed, float len, float r0, float r1, float bud) {
  float d = 9.0;
  for (int i = 0; i < 7; i++) {
    float f = float(i), h = fract(sin(f * 12.9 + seed * 7.7) * 437.5), a = (f + 0.55 * h) * 0.898 + seed;
    float L = len * (0.5 + 0.5 * h) * reach(f + seed) * (1.0 + 0.22 * cos(a)), b = 0.35 * sin(f * 3.1 + seed + gWay * 0.07);
    d = smin(d, arm(q, vec2(0.0), a, L, r0, r1, b), 0.13);
    if (h > 0.4) d = smin(d, arm(q, 0.62 * L * vec2(cos(a), sin(a)) + 0.24 * b * L * vec2(-sin(a), cos(a)), a + (h > 0.7 ? 0.8 : -0.75), bud * reach(f + 3.0), r1 * 1.15, r1 * 0.85, 0.15), 0.08);
  }
  return d;
}
// Naegleria's body without its clear front
float drop_(vec2 q) { float x = clamp((q.x + 0.55) / 0.95, 0.0, 1.0); return length(vec2(q.x + 0.55 - 0.95 * x, q.y + 0.05 * sin(q.x * 4.0 + gWay * 0.2))) - mix(0.13, 0.4, sqrt(x)); }

// the outline of each, its middle at 0, about 1 from middle to farthest tip, facing +x
float shape(int k, vec2 q) {
  if (k != 2 && k != 3 && k != 7 && k != 9 && k != 10) { // nothing soft has a smooth outline
    float s = float(k) * 7.0;
    q += 0.075 * vec2(noise2(q * 3.4 + s) - 0.5, noise2(q * 3.4 + s + 31.0) - 0.5) + 0.022 * vec2(noise2(q * 11.0 + s) - 0.5, noise2(q * 11.0 + s + 17.0) - 0.5);
  }
  if (k == 0) return smin(armed(q, 0.6, 0.92, 0.19, 0.1, 0.24), length(q * vec2(0.8, 1.15)) - 0.36, 0.2);
  if (k == 1) {
    float a = atan(q.y, q.x - 0.45), fan = length(q - vec2(0.45, 0.0)) - 0.5 - 0.03 * sin(a * 5.0 + gWay * 0.5) - 0.018 * sin(a * 11.0 - gWay * 0.4) - 0.04 * gE;
    float d = min(drop_(q), max(fan, -q.x + 0.12));
    for (int i = 0; i < 4; i++) { float f = float(i) - 1.5; d = smin(d, arm(q, vec2(-0.6, 0.03 * f), PI - f * 0.34, 0.42 * reach(f), 0.06, 0.012, 0.2 * f * 0.4), 0.06); }
    return d;
  }
  if (k == 2) { q.y += 0.06 * q.x * q.x; float x = q.x; return (length(vec2(x, q.y * (2.1 + 0.35 * x))) - 0.92) * 0.55; }
  if (k == 3) {
    float w = 0.62 * sqrt(max(0.0, 1.0 - pow(max(0.0, -(q.x + 0.2)) / 0.75, 2.0))) * (1.0 - 0.55 * smoothstep(-0.2, 1.0, q.x));
    return max(abs(q.y) - w, max(q.x - 0.95, -q.x - 0.95)) * 0.85;
  }
  if (k == 4) {
    float d = length((q + vec2(0.22, 0.0)) * vec2(1.0, 0.92)) - 0.5;
    for (int i = 0; i < 7; i++) { float f = float(i), a = -1.35 + 0.45 * f + 0.12 * sin(f * 5.0); d = smin(d, arm(q, vec2(0.05 * cos(f), 0.09 * (f - 3.0)), a, (0.78 + 0.2 * sin(f * 2.7)) * reach(f), 0.13, 0.075, 0.2 * sin(f * 2.3 + gWay * 0.08)), 0.08); }
    return d;
  }
  if (k == 5) {
    float d = smin(length(q - vec2(0.3, 0.22)) - 0.46, length(q - vec2(-0.32, -0.22)) - 0.48, 0.2);
    for (int i = 0; i < 6; i++) { float f = float(i), a = f * 1.05 + 0.4 * sin(f * 3.0); d = smin(d, arm(q, vec2(0.0), a, 0.95 * reach(f), 0.22, 0.035, 0.1 * sin(f)), 0.1); }
    return d;
  }
  if (k == 6) return smin(armed(q, 3.3, 1.1, 0.14, 0.062, 0.3), arm(q, vec2(-0.4, 0.05), -0.05, 0.75, 0.2, 0.15, 0.1), 0.14);
  if (k == 7) return length(q) - 1.0 - 0.012 * sin(atan(q.y, q.x) * 5.0 + 1.0);
  if (k == 8) {
    q.y += 0.25 * q.x * q.x * sin(gWay * 0.1 + 1.0) - 0.05;
    float x = clamp(q.x, -0.62, 0.6), d = length(vec2(q.x - x, q.y)) - (0.35 + 0.05 * x + 0.025 * sin(q.x * 6.0 - gWay * 0.5));
    return (d - smoothstep(-0.55, -0.9, q.x) * 0.06 * (0.5 + 0.5 * sin(atan(q.y, q.x + 0.62) * 15.0))) * 0.85;
  }
  if (k == 9) return length(q) - 1.0 - 0.07 * noise2(q * 5.0 + 3.0);
  if (k == 10) { q.y += 0.07 * sin(q.x * 2.6); return (length(vec2(q.x, q.y * (2.9 - 0.6 * q.x))) - 0.95) * 0.45; }
  float a = atan(q.y, q.x + 0.35), l = length(q + vec2(0.35, 0.0));
  float r = 1.15 * (0.24 + 0.76 * smoothstep(1.75, 0.75, abs(a))) + 0.035 * sin(a * 7.0 + gWay * 0.5) + 0.02 * sin(a * 13.0 - gWay * 0.4) + 0.05 * gE;
  return smin((l - r) * 0.72, length(q + vec2(0.45, 0.0)) - 0.32, 0.2);
}

// round cells pressed together: nearest and second nearest, and which
vec3 cells(vec2 g) {
  vec2 i = floor(g), f = fract(g); vec3 b = vec3(9.0, 9.0, 0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y)), h = hash22(i + o); vec2 r = o + 0.15 + 0.7 * h - f; float d = dot(r, r);
    if (d < b.x) b = vec3(d, b.x, h.x); else if (d < b.y) b.y = d;
  }
  return vec3(sqrt(b.xy), b.z);
}
// grains as the microscope shows them: little beads in relief, lit on one side and dark on the other.
// x: that relief, y: how much bead there is, z: which
vec3 beads(vec2 g, float r) {
  vec2 i = floor(g), f = fract(g); vec3 b = vec3(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y)), h = hash22(i + o), c = (f - o - 0.12 - 0.76 * h) / (r * (0.3 + 0.7 * h.y * h.y)); float d = dot(c, c);
    if (d < 1.0) { float w = smoothstep(1.0, 0.55, d); if (w > b.y) b = vec3(w * dot(c, gL), w, h.x); }
  }
  return b;
}
// the jelly in relief: folds and grain at five sizes, each only as fine as the pixels can hold
float jelly(vec2 g, float px) {
  float v = 0.0, f = 5.0, a = 0.5;
  for (int i = 0; i < 5; i++) {
    float seen = smoothstep(0.55, 0.2, px * f);
    if (seen > 0.0) { vec2 e = gL * 0.22 / f; vec2 u = rot(0.7 * float(i)) * g; e = rot(0.7 * float(i)) * e; v += a * seen * (noise2((u + e) * f + 7.0 * float(i)) - noise2((u - e) * f + 7.0 * float(i))); }
    f *= 2.3; a *= 0.86;
  }
  return v;
}
// a ball of food: solid, mottled, lit as a ball
void food(inout vec3 col, vec2 q, vec2 c, float r, vec3 tint) {
  vec2 u = (q - c) / r; float l = length(u);
  if (l > 1.35) return;
  float w = gPx / r * 1.1 + 0.012, m = noise2(u * 4.5 + c * 40.0);
  col *= 1.0 - 0.34 * smoothstep(1.22, 0.98, l);
  float fine = noise2(u * 13.0 + c * 90.0) - 0.5;
  vec3 t = tint * (0.66 + 0.5 * m + 0.4 * fine + 0.42 * dot(u, gL)) * (1.0 - 0.55 * smoothstep(0.74, 1.0, l));
  t += vec3(0.42, 0.42, 0.33) * smoothstep(0.2, 0.08, length(u - gL * 0.5)) * 0.4;
  col = mix(col, t, smoothstep(1.0 + w, 1.0 - w, l) * 0.94);
}
// a clear round space, smooth among the grains: a vacuole, or with grain the nucleus
void clear_(inout vec3 col, vec2 q, vec2 c, float r, vec3 tint, float grain) {
  vec2 u = (q - c) / r; float l = length(u);
  if (l > 1.25) return;
  float w = gPx / r * 1.1 + 0.012, rel = dot(u, gL);
  vec3 t = tint * (0.86 - 0.2 * rel + grain * (noise2(u * 6.0 + 3.0) - 0.5) * 0.5);
  col = mix(col, t, smoothstep(1.0 + w, 1.0 - w, l) * 0.88);
  float ring = exp(-pow((l - 1.0) / (0.035 + w), 2.0));
  col += (rel * 0.34 - 0.12) * ring;
}

// what it looks like at q, d inside its edge, over the water behind it
vec3 skin(int k, vec2 q, float d, vec2 nrm, vec3 water) {
  float in_ = -d, side = dot(nrm, gL);
  vec3 tint = SAGE; float thick = 0.62, clear = 0.05, rough = 1.0, size = 1.0; // its jelly; how much it hides the water; its glassy margin; its grains
  if (k == 0) { tint = mix(SAGE, PERI, 0.28); }
  if (k == 1) { tint = mix(SAGE, AMBER, 0.12); thick = 0.42; rough = 0.25; clear = 0.02; }
  if (k == 2) { tint = mix(SAGE, BONE, 0.3); rough = 0.7; size = 1.5; clear = 0.015; }
  if (k == 3) { tint = mix(SILV, BONE, 0.5); rough = 0.0; }
  if (k == 4) { tint = mix(SAGE, BONE, 0.35); }
  if (k == 5) { tint = mix(SAGE, MOSS, 0.35); thick = 0.5; rough = 0.5; clear = 0.07; }
  if (k == 6) { tint = mix(SAGE, PLUM, 0.32); size = 1.15; clear = 0.03; }
  if (k == 7) { tint = AMBER; thick = 0.75; rough = 0.0; }
  if (k == 8) { tint = mix(OLIVE, RUST, 0.3); thick = 0.85; clear = 0.02; }
  if (k == 9) { tint = mix(SAGE, AMBER, 0.25); rough = 0.0; }
  if (k == 10) { tint = mix(SAGE, OLIVE, 0.3); rough = 0.6; size = 1.4; clear = 0.02; }
  if (k == 11) { tint = mix(SILV, SAGE, 0.5); thick = 0.36; rough = 0.8; clear = 0.05; }
  vec2 g = q * size + vec2(-gWay * 0.022, 0.012 * sin(gWay * 0.4)); // it streams forward inside as it goes
  float body = smoothstep(clear * 0.5, clear * 1.3 + 0.035, in_);
  if (k == 11) body *= smoothstep(0.05, -0.35, q.x);
  vec3 col = mix(water * 1.12 + 0.012, tint * 0.86, thick * (0.4 + 0.6 * body));
  col *= 0.9 + 0.2 * noise2(q * 3.0 + 8.0) + 0.06 * noise2(g * 9.0);
  if (rough > 0.0 && body > 0.01) {
    float fineSeen = smoothstep(0.05, 0.02, gPx * size), w = body * rough;
    vec3 tiny = beads(g * 58.0 + 9.0, 0.55); col += tint * (tiny.x * 0.5 - tiny.y * 0.06) * w * smoothstep(0.012, 0.005, gPx * size); // dust, in relief
    vec3 b = beads(g * 27.0, 0.52); // the fine grain of the jelly
    col += tint * (b.x * 0.62 - b.y * 0.05) * w * fineSeen;
    b = beads(g * 11.5 + 5.0, 0.4); // and larger drops and crystals among it, some bright, some brown
    vec3 t = b.z > 0.84 ? OX * 1.5 : b.z > 0.7 ? RUST * 0.95 : BONE * (1.05 + 0.5 * uGlint * step(0.4, b.z));
    if (b.z > 0.35) col = mix(col, t * (0.72 + 0.6 * b.x), b.y * w * 0.72);
  }
  // the body's own round, and its edge: bright toward the light, dark away from it, as in relief
  float e1 = exp(-in_ / 0.012), e2 = exp(-in_ / 0.07);
  col += tint * jelly(g, gPx) * (0.35 + 0.65 * body) * (rough > 0.0 ? 1.15 : 0.6);
  col += (tint * 0.6 + 0.04) * side * (0.55 * e1 + 0.2 * e2);
  if (k == 0) {
    clear_(col, q, vec2(0.02, 0.2), 0.115 + 0.012 * sin(gWay * 0.5), mix(water, PERI, 0.45), 0.0);
    clear_(col, q, vec2(-0.16, -0.08), 0.125, mix(tint, water, 0.3), 0.9);
    for (int i = 0; i < 11; i++) { float f = float(i), h = fract(sin(f * 78.2) * 437.0); vec2 c = vec2(0.5 * sin(f * 2.4 + 0.3), 0.3 * cos(f * 1.7)) + 0.025 * vec2(sin(gWay * 0.2 + f), cos(gWay * 0.17 + f * 2.0)); if (h < 0.62) food(col, q, c, 0.045 + 0.045 * h, MOSS * vec3(1.05, 0.95, 1.0)); else food(col, q, c * 1.15, 0.022, OX * 1.3); }
  } else if (k == 1) {
    float b = drop_(q), i2 = -b; // the denser body lies in its thin clear front, with a thick wavy glass edge
    if (b < 0.0) {
      float wav = noise2(vec2(atan(q.y, q.x) * 7.0, i2 * 9.0) + 2.0);
      col = mix(col, tint * (0.75 + 0.3 * noise2(q * 5.0)), 0.35);
      float gl = exp(-pow((i2 - 0.055 - 0.03 * wav) / 0.035, 2.0));
      col = mix(col, mix(OLIVE * 0.55, AMBER * 0.95, smoothstep(0.35, 0.75, wav)), gl * 0.8);
      col += SILV * exp(-pow((i2 - 0.02 - 0.045 * wav) / 0.013, 2.0)) * (0.32 + 0.4 * max(0.0, dot(normalize(q + 1e-3), gL)));
      clear_(col, q, vec2(0.2, -0.06), 0.13, mix(SILV, water, 0.25), 0.0);
      food(col, q, vec2(0.22, -0.07), 0.062, vec3(0.50, 0.33, 0.17));
      for (int i = 0; i < 10; i++) { float f = float(i); vec2 c = vec2(0.02 - 0.42 * fract(f * 0.618) + 0.02 * sin(gWay * 0.3 + f), 0.17 * sin(f * 2.4) * (0.9 - 0.3 * fract(f * 0.618))); vec2 u = (q - c) / (0.036 + 0.014 * fract(f * 0.37)); float l = length(u); if (l < 1.3) { col = mix(col, mix(BONE, CRIM, smoothstep(0.35, 0.95, l + 0.25 * noise2(u * 3.0 + f))) * (0.85 + 0.3 * dot(u, gL)), smoothstep(1.1, 0.9, l) * 0.9); } }
    } else col = mix(col, water * 1.2 + 0.02, 0.3) + tint * (noise2(q * 7.0 + 2.0) - 0.5) * 0.16;
    col *= 1.0 - 0.35 * exp(-b * b / 0.0003);
  } else if (k == 2) {
    float groove = abs(q.y - 0.17 + 0.2 * (q.x - 0.4) * (q.x - 0.4)) ; col += tint * (0.5 * smoothstep(0.05, 0.0, groove) * smoothstep(0.0, 0.2, q.x) * smoothstep(0.85, 0.6, q.x)) * -0.35;
    for (int i = 0; i < 15; i++) { float f = float(i), h = fract(sin(f * 45.3) * 437.0), x = 0.42 - 1.1 * fract(f * 0.618); vec2 c = vec2(x + 0.02 * sin(gWay * 0.4 + f), (0.27 - 0.12 * x * x) * sin(f * 2.1)); food(col, q, c, 0.03 + 0.05 * h, h < 0.35 ? RUST * 0.8 : h < 0.8 ? AMBER * 0.95 : mix(MOSS, AMBER, 0.4)); }
    clear_(col, q, vec2(0.3, -0.14), 0.07, mix(tint, water, 0.5), 0.0);
  } else if (k == 3) {
    vec2 s = vec2(q.x * 6.6, q.y * 7.6 / (1.0 - 0.3 * q.x)); // its scales, tiled like a roof
    float row = floor(s.x), hit = 0.0; vec2 best = vec2(0.0);
    for (int i = 1; i >= 0; i--) { float ro = row - float(i) + 1.0; vec2 c = vec2(ro - 0.35, floor(s.y + 0.5 * mod(ro, 2.0)) + 0.5 - 0.5 * mod(ro, 2.0)); vec2 e = (s - c) / vec2(0.95, 0.56); if (hit < 0.5 && dot(e, e) < 1.0) { best = e; hit = 1.0; } }
    float edge = dot(best, best), pink = smoothstep(0.42, 0.12, length((q + vec2(0.45, 0.04)) * vec2(1.0, 1.05)) + 0.2 * (noise2(q * 7.0) - 0.5));
    col = mix(col, CRIM * (1.0 + 0.3 * noise2(q * 14.0)), pink * 0.72);
    for (int i = 0; i < 7; i++) { float f = float(i); food(col, q, vec2(0.02 + 0.17 * sin(f * 2.4), 0.17 * cos(f * 1.9)), 0.03 + 0.02 * fract(f * 0.4), i < 3 ? AMBER * 0.9 : OX * 1.5); }
    col = col * (0.86 + 0.2 * (1.0 - edge) + 0.16 * dot(best, gL)) + SILV * 0.07 * (1.0 - edge);
    col *= 1.0 - 0.3 * smoothstep(0.75, 1.0, edge);
  } else if (k == 4) {
    vec2 u = rot(0.95) * (q - vec2(-0.36, 0.04)); // the swallowed rotifer, folded in its own clear space
    float l = length(u * vec2(2.7, 4.6 + 1.6 * u.x));
    if (l < 1.15) {
      vec3 c = cells(u * 11.0); float fold = sin(u.x * 26.0 + 5.0 * noise2(u * 9.0)) * 0.5;
      vec3 r = mix(water * 1.15, tint, 0.55) * (0.72 + 0.4 * smoothstep(0.0, 0.4, c.y - c.x)) + tint * 0.16 * fold;
      r += (0.32 * dot(normalize(u + 1e-3), gL)) * exp(-pow((l - 0.86) / 0.07, 2.0));
      col = mix(col, r, smoothstep(1.04, 0.98, l)) * (1.0 - 0.42 * exp(-pow((l - 1.02) / 0.05, 2.0)));
    }
    clear_(col, q, vec2(0.02, -0.02), 0.092, mix(water, SILV, 0.22), 0.0);
    clear_(col, q, vec2(0.17, -0.06), 0.11, mix(tint, water, 0.3), 0.9);
    for (int i = 0; i < 6; i++) { float f = float(i); food(col, q, (i < 4 ? vec2(0.24 + 0.055 * f, -0.17 + 0.03 * sin(f * 3.0)) : vec2(-0.08 + 0.05 * (f - 4.0), -0.12 - 0.22 * (f - 4.0))), 0.05 - 0.004 * f, i == 1 ? RUST : AMBER * 0.85); }
  } else if (k == 5) {
    vec2 s = q * 6.2 + vec2(0.0, 0.1 * sin(gWay * 0.2)); vec2 id = floor(s); // algae, each an oval lying its own way
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 o = id + vec2(float(x), float(y)), h = hash22(o); vec2 u = rot(h.x * 3.1) * (s - o - 0.2 - 0.6 * h) / vec2(0.55, 0.36);
      float l = length(u); if (l > 1.1 || h.y > 0.88) continue;
      vec3 t = MOSS * vec3(0.86, 0.92, 0.7) * (0.62 + 0.5 * dot(u, rot(h.x * 3.1) * gL) + 0.75 * smoothstep(0.6, 0.0, length(u - vec2(0.2, 0.1)))) * (1.0 - 0.5 * smoothstep(0.6, 1.0, l));
      col = mix(col, t, smoothstep(1.05, 0.88, l) * smoothstep(0.02, 0.1, in_) * 0.92);
    }
  } else if (k == 6) {
    clear_(col, q, vec2(-0.05, 0.1), 0.1, mix(water, tint, 0.45), 0.0);
    for (int i = 0; i < 5; i++) { float f = float(i); food(col, q, vec2(-0.12 + 0.12 * f, 0.1 * sin(f * 2.2)), 0.035 + 0.015 * sin(f * 5.0), i == 2 ? OX * 1.5 : AMBER * vec3(0.85, 0.95, 0.8)); }
  } else if (k == 7) {
    vec3 c = cells(q * 11.0); float l = length(q); // the shell's fine pitting
    col *= 0.82 + 0.26 * smoothstep(0.02, 0.3, c.y - c.x);
    col = mix(col, RUST * 0.62, 0.65 * smoothstep(0.62, 1.0, l)) + tint * 0.3 * dot(q, gL) * smoothstep(1.0, 0.5, l);
    float m = length(q - vec2(0.06, 0.04)) - 0.3;
    col = mix(col, OLIVE * 1.2, 0.7 * smoothstep(0.03, -0.05, m)) - 0.16 * exp(-m * m / 0.0022) + 0.14 * exp(-pow(m - 0.07, 2.0) / 0.0022);
    food(col, q, vec2(-0.5, -0.3), 0.12, MOSS); food(col, q, vec2(0.1, -0.62), 0.09, OX * 1.4);
  } else if (k == 8) {
    col *= 0.74 + 0.45 * fbm2(g * 4.0 + 4.0);
    vec3 b = beads(g * 6.5 + 2.0, 0.45);
    if (b.z > 0.3) col = mix(col, (b.z > 0.75 ? BONE : b.z > 0.5 ? OX * 1.5 : RUST * 0.8) * (0.8 + 0.5 * b.x), b.y * body * 0.8);
  } else if (k == 9) {
    vec3 c = cells(q * 3.8 + 0.12 * sin(gWay * 0.2)); // froth
    col = mix(col, tint * 0.42, 0.7 * smoothstep(0.16, 0.0, c.y - c.x)) + SILV * 0.12 * smoothstep(0.4, 0.05, c.x);
    clear_(col, q, vec2(0.0), 0.34, mix(tint, RUST, 0.25), 0.8);
  } else if (k == 10) {
    for (int i = 0; i < 2; i++) { vec2 u = q - vec2(i == 0 ? 0.48 : -0.45, 0.02); float l = length(u), a = atan(u.y, u.x); clear_(col, q, q - u, 0.075 + 0.02 * sin(gWay * 0.7 + float(i) * 3.0), mix(water, SILV, 0.3), 0.0); col += SILV * 0.2 * smoothstep(0.55, 1.0, cos(a * 7.0)) * smoothstep(0.2, 0.09, l) * step(0.075, l); }
    clear_(col, q, vec2(0.02, -0.03), 0.14, mix(tint, PLUM, 0.35), 0.9);
    for (int i = 0; i < 8; i++) { float f = float(i); food(col, q, vec2(0.6 * sin(f * 1.9 + 0.6), 0.15 * cos(f * 2.7)), 0.032 + 0.018 * fract(f * 0.6), i < 4 ? MOSS : i < 6 ? AMBER * 0.9 : OX * 1.5); }
  } else {
    float an = atan(q.y, q.x + 0.35);
    col += SILV * 0.045 * sin(an * 34.0 + 3.0 * noise2(q * 3.0)) * smoothstep(0.35, 0.8, length(q + vec2(0.35, 0.0)));
    clear_(col, q, vec2(-0.45, 0.05), 0.11, mix(tint, PLUM, 0.3), 0.8);
    food(col, q, vec2(-0.25, -0.12), 0.06, MOSS); food(col, q, vec2(-0.3, 0.2), 0.045, AMBER * 0.9);
  }
  return col;
}

// fine things outside the body: rays, spines, threads and lashes; the lashes beat with the hats
float hairs(int k, vec2 q, float d) {
  float w = max(gPx * 0.8, 0.007), l = length(q), a = atan(q.y, q.x);
  if (k == 9 && l > 1.0) {
    float n = 34.0, id = floor(a / TAU * n + 0.5), s = (id + 0.3 * sin(id * 5.1)) * TAU / n, len = 2.0 + 0.8 * sin(id * 3.7);
    return smoothstep(max(w, 0.02) * 1.6, 0.0, abs(l * sin(a - s - 0.012 * sin(gWay * 0.4 + id)))) * smoothstep(1.0 + len, 1.3, l) * 0.8;
  }
  if (k == 2 || k == 10) {
    float h = 0.0, n = k == 2 ? 30.0 : 74.0, front = k == 2 ? smoothstep(-0.25, 0.35, q.x) * smoothstep(-0.55, 0.1, q.y + 0.6 * q.x) : 0.75, len = (k == 2 ? 0.27 : 0.12) * (0.35 + 0.65 * front);
    float b = a + (k == 2 ? 0.55 : 0.3) * d * sin(uLash - a * 5.0), id = fract(b / TAU * n) - 0.5; // a wave runs round them
    h = smoothstep(w * 1.7, 0.0, abs(id) * TAU / n * l) * smoothstep(len, len * 0.3, d) * front;
    if (k == 2) for (int i = 0; i < 3; i++) { float f = float(i) - 1.0; h = max(h, 0.95 * smoothstep(w, -w, arm(q, vec2(-0.86, 0.13 * f), PI - f * 0.42 + 0.06 * sin(uLash * 0.2 + f), 0.44, 0.016, 0.003, 0.1 * f))); }
    return h;
  }
  if (k == 3) {
    float h = 0.0;
    for (int i = 0; i < 5; i++) { float f = float(i) - 2.0; h = max(h, 0.8 * smoothstep(w, -w, arm(q, vec2(-0.35 - 0.13 * (2.0 - abs(f)) * 1.6, 0.26 * f), PI - f * 0.75, 0.42, 0.012, 0.002, 0.05 * f))); }
    for (int i = 0; i < 5; i++) { float f = float(i) - 2.0; h = max(h, 0.6 * smoothstep(w, -w, arm(q, vec2(0.9, 0.07 * f), f * 0.3 + 0.05 * sin(gWay * 0.4 + f), 0.6 * reach(f), 0.016, 0.002, 0.12 * sin(f * 3.0)))); }
    return h;
  }
  return 0.0;
}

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
// the water, lit from below
vec3 water(vec2 p) {
  float t = uT * 0.05;
  vec2 w = p + 0.16 * vec2(noise2(p * 1.6 + t) - 0.5, noise2(p * 1.6 - t + 9.0) - 0.5);
  float silt = noise2(w * 1.5 + vec2(t * 0.8, 3.0)) * 0.62 + noise2(w * 3.4 - vec2(t, 1.0)) * 0.26 + noise2(w * 8.0 + 4.0 + t) * 0.12;
  float lamp = exp(-dot(p - vec2(-0.08, 0.06), p - vec2(-0.08, 0.06)) * 0.85);
  vec3 col = mix(vec3(0.105, 0.046, 0.028), vec3(0.385, 0.35, 0.165), lamp * (0.55 + 0.6 * smoothstep(0.25, 0.75, silt)));
  col = mix(col, vec3(0.19, 0.078, 0.048), 0.6 * smoothstep(0.52, 0.3, silt)); // oxblood where the silt lies thick
  float c1 = noise2(w * 5.0 + vec2(t * 2.2, -t)), c2 = noise2(w * 5.6 - vec2(t * 1.7, t) + 7.0);
  col += vec3(0.4, 0.37, 0.2) * pow(1.0 - abs(c1 - c2), 14.0) * 0.07 * lamp; // light bent by the moving water
  vec2 s = vec2(t * 0.5, t * 0.22);
  vec2 a = specks(p + s * 1.7, 2.3, 0.5, 0.2, 0.1, 3.0);  col *= 1.0 - 0.2 * a.x;                                                 // far out of focus
  a = specks(rot(0.6) * p + s * 1.2, 4.1, 0.45, 0.17, 0.09, 11.0); col += vec3(0.3, 0.27, 0.14) * a.x * 0.2 * lamp;
  a = specks(rot(1.1) * p - s, 9.0, 0.4, 0.12, 0.05, 23.0); col *= 1.0 - a.x * (0.3 - 0.2 * clamp(a.y, -1.0, 1.0));                                  // nearer
  a = specks(rot(0.3) * p + s * 0.8, 21.0, 0.34, 0.09, 0.05, 37.0); col *= 1.0 - a.x * (0.4 - 0.35 * clamp(a.y, -1.0, 1.0));                          // in focus: grit, lit from one side
  a = specks(rot(0.9) * p + s * 0.6, 47.0, 0.4, 0.16, 0.09, 51.0); col += vec3(0.42, 0.4, 0.26) * a.x * 0.22 * lamp;                 // bacteria
  return col;
}

vec3 scene(vec2 p) {
  float far = uZoom * uFar;
  p /= far;
  float px = 1.0 / min(uRes.x, uRes.y) / far;
  vec3 back = water(p), col = back;
  for (int i = 0; i < ${N}; i++) {
    if (uV[i] < 0.5) continue;
    float R = SIZE[i];
    vec2 o = p - uC[i].xy;
    float bound = R * (i == 9 ? 4.0 : 1.45);
    if (dot(o, o) > bound * bound) continue;
    gWay = uC[i].w; gE = uE[i]; gPx = px / R;
    float a = uC[i].z;
    gL = rot(a) * vec2(-0.6, 0.8);
    vec2 q = rot(a) * o / R;
    float d = shape(i, q);
    // the shade it casts: a hair of it, and no light round it
    col *= 1.0 - 0.16 * exp(-max(d, 0.0) * 22.0) * smoothstep(-0.03, 0.02, d);
    float h = d > -0.02 ? hairs(i, q, d) : 0.0;
    col = mix(col, SILV * 0.78, h * 0.6);
    if (d > gPx * 1.5) continue;
    float e = 0.012;
    vec2 n = vec2(shape(i, q + vec2(e, 0.0)) - d, shape(i, q + vec2(0.0, e)) - d) / e;
    vec3 s = skin(i, q, d, n / max(length(n), 0.3), back);
    float line = max(0.0045, gPx * 0.9);
    s *= 1.0 - 0.62 * exp(-d * d / (line * line)); // its thin dark edge
    col = mix(col, s, smoothstep(gPx, -gPx, d));
  }
  col = max(col, 0.0);
  return col - max(col - 0.75, 0.0) * 0.5; // the brightest rolls off softly
}
`,
};
