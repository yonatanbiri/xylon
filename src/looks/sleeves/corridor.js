import { PRELUDE } from "../sleeves.js";
import { spectrum } from "../../core/spectrum.js";
import { SPEED, MOUTH, STEP, FOCUS, RISE, rise, ride } from "./climb.js";

// Corridor (Virtuart, "Tetragrammaton"): a dead straight, level hall of temple gates, one behind another, seen from the middle of it.
// It is very tall, and nothing ever crosses overhead: the way ahead is open from the floor to the ceiling. Floor and ceiling are the same
// black mirror, so all there is to look at stands at the sides. Every gate is a pair of pillars, each stepped like the plan of a shrine,
// six frames deep, with a thread of light up every edge. Beside each a god stands in the wall, and wall and god are made of small square
// blocks: far off the wall is flat, and as we come near the blocks slide out and the god is there.
// It is nearly dark. The only light is amber, and it is the kick's: it leaves our feet along two lines in the floor and runs to the far
// end, and what it passes lights up from below, throws its shadows, and sinks back into the dark.
// The gods are a museum's sculptures turned into relief (Cleveland Museum of Art, CC0: analysis/temple-bake.py).
// The run is a glide at one speed, whatever the music does; the gates stand so that we pass one on every second kick.
// The music plays from a score (data/temple/score.bin, made by analysis/score.mjs): every note in 24 channels, struck on the frame it
// sounds. Each channel's last few seconds are kept and read back by distance, so all light runs one way, to the far end.
//   kick      the outer pair of lines in the floor, and with it every edge of each gate, and the light on the gods
//   floor     the finer lines between, a channel each       gates    each of the six frames a channel, deep orange
//   gods      the gaps between the blocks glow, low notes at the foot and high ones over the crown; the melody inside the god
// It builds: the gates begin with two lit frames and end with six, and the gods stand further out of the wall as the track goes on.
const TOP = 16, HALF = 2.34, SIDE = 6.3, PER = SPEED * 2 * 0.41678, GATE0 = 90 + SPEED * 177.951; // how high the hall is, half the way between the pillars, how far off its sides are; from gate to gate (two beats), and where one of them stands (measured from the kicks)
const BAYS = 17, NEAR = 4, NX = 36, NY = 72, CELL = 0.078, PX = 3.12, PY = 0.32, SILL = 0.575; // gates drawn; those whose blocks are real; the blocks of a god across and up, their size, where they begin; how far the wall stands before the gate's inner edge
const LONG = 232, PAST = 200, ROLL = 30, START = 1847; // the track's length; the past kept (sixtieths of a second); how fast light runs off (metres a second); when the track starts
const GODS = [0, 1, 9, 5, 8, 13, 17, 21, 19]; // those of the 24 that stand free: a figure one knows at a glance, not a slab
const clamp = (x) => Math.max(0, Math.min(1, x)), ss = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };

const COMMON = /* glsl */ `
uniform float uFlip, uGone, uExp, uLate, uTick, uWave[4], uGate; uniform sampler2D uPast, uDeep; uniform vec4 uPart; uniform float uDuck, uPing, uBase, uEnd, uAge; uniform vec3 uEye; uniform mat3 uCam;
const vec3 GOLD = vec3(1.0, 0.43, 0.06), AMBER = vec3(1.0, 0.27, 0.03), HOT = vec3(1.0, 0.49, 0.10);
// a channel (0..23) as it was when its light left our feet for a spot this far ahead: how loud, and how fresh a hit
vec2 past(float ch, float s) { return textureLod(uPast, vec2((floor(ch + 0.5) + 0.5) / 24.0, (max(0.0, s * 60.0 - uLate) + 0.5) / ${PAST.toFixed(1)}), 0.0).rg; }
vec2 rolled(float ch, float ahead) { return past(ch, max(0.0, ahead - 2.0) / ${ROLL.toFixed(1)}); }
float kicked(float ahead) { float s = max(0.0, ahead - 2.0) / ${ROLL.toFixed(1)}, k = (past(0.0, s).y + past(0.0, s + 0.03).y + past(0.0, s + 0.06).y) / 3.0; return k * k * uLive * mix(0.30, 1.0, smoothstep(0.5, 7.0, ahead)); }
${RISE}
// near the end the hall climbs, as a stairway: everything is lifted to the height of the steps under it and stays upright (from: which steps)
vec4 clip(vec3 at, float from) { at.y = at.y * uFlip + rise(uGone - from) - uBase; vec3 v = (at - uEye) * uCam; float s = ${(FOCUS * 2).toFixed(3)} * uZoom * min(uRes.x, uRes.y), w = -v.z; return vec4(v.x * s / uRes.x, v.y * s / uRes.y, 1.0011 * w - 0.2001, w); }
float line(float d, float w, float px) { return smoothstep(w + px * 0.75, w - px * 0.75, d) * min(1.0, 2.2 * w / px); }
vec3 haze(vec3 c, float d) { return c * exp(-pow(d / 78.0, 1.7)); }
vec3 show(vec3 c) { return pow(aces(c * uExp), vec3(0.4545)); }
// ---- the wall of blocks: how far each stands out (metres). god: which; grow: how far it has come out
float god(float g, vec2 id) { vec2 u = (id + 0.5) / vec2(${NX}.0, ${NY}.0); return textureLod(uDeep, vec2(mod(g, 8.0) + clamp(u.x, 0.02, 0.98), 2.0 - floor(g / 8.0) + clamp(u.y, 0.012, 0.985)) / vec2(8.0, 3.0), 3.0).r; }
float stands(float g, vec2 id, float seed, float grow, out float in_) { in_ = god(g, id); float n = hash21(id + seed * 37.0); in_ = smoothstep(0.09, 0.15, in_) * in_; return mix(0.010 + 0.17 * n * n + 0.09 * step(0.93, hash21(id * 1.7 + seed * 11.0)), 0.16 + 0.95 * max(0.0, in_ - 0.25) + 0.02 * n, step(0.10, in_)) * grow; }
// ---- the gate: how far outside its opening a spot is (metres; under 0 is the way through). Nothing ever crosses overhead
float opening(vec2 p) { return abs(p.x) - ${HALF}; }
`;
const FRAG = /* glsl */ `
float voice(float i, float seed) { return 5.0 + mod(i * 5.0 + floor(seed * 19.0), 18.0); }
float ring(float v) { return pow(smoothstep(0.25, 0.95, v), 1.4); } // only what is really struck
// the threads of a gate, i: which (0..6); each has a channel, and the kick takes them all
vec3 threads(float o, float ahead, float px, float seed) {
  float i = floor(o / 0.12 + 0.5); if (i > 6.0 || o < -0.03) return vec3(0.0);
  float d = abs(o - i * 0.12), on = smoothstep(0.0, 0.12, uAge * 1.05 + 0.30 - i / 6.0), k = kicked(ahead), v = ring(rolled(voice(i, seed), ahead).y) * uDuck * uLive;
  float g = line(d, 0.0060, px) + 0.10 * exp(-d * d / 0.0005);
  return g * (AMBER * 0.10 * (0.4 + 0.6 * on) + AMBER * 1.5 * v * on + mix(AMBER, HOT, sat(1.5 * k)) * 2.0 * k * (0.30 + 0.70 * on));
}
// the lines in the floor: the outer pair is the kick, the finer ones between them a channel each. The ceiling shows them as well
vec3 lanes(float x, float ahead, float px) {
  const float cell = ${STEP}; float lane = floor(x / cell + 0.5), a = abs(lane), lx = abs(x - lane * cell); if (a > 3.5) return vec3(0.0);
  vec2 v = rolled(a < 2.5 ? 6.0 + a * 6.0 : 0.0, ahead); float kick = v.y * v.y, g = line(lx, a > 2.5 ? 0.0048 : 0.0022, px), halo = exp(-lx * lx / 0.0009);
  return (a > 2.5 ? mix(AMBER, HOT, sat(1.5 * kick)) * (g + 0.16 * halo) * 5.0 * kick : AMBER * mix(1.0, 1.5, v.y) * (g + 0.08 * halo) * 2.6 * pow(v.y, 1.5) * uDuck) * uLive + AMBER * g * 0.07;
}
// what the kick's light does to a spot of stone: it runs along the floor, on this side of the hall. p: where (z: minus the way ahead)
vec3 lamp(int i, float side) { return vec3(side * ${(STEP * 3).toFixed(3)}, 0.05, -(1.2 + ${ROLL.toFixed(1)} * uWave[i])); }
float power(int i) { return smoothstep(0.0, 0.09, uWave[i]) * exp(-uWave[i] * 0.55) * uLive; }
float fall(vec3 l) { float d2 = dot(l, l); return 1.0 / (d2 + 0.6) * smoothstep(9.0, 1.2, sqrt(d2)); }
vec3 lit(vec3 p, vec3 n) { float s = 0.0, side = p.x < 0.0 ? -1.0 : 1.0; for (int i = 0; i < 4; i++) for (int j = 0; j < 2; j++) { vec3 l = lamp(i, side) + vec3(0.0, 0.0, 1.8 * float(j)) - p; s += max(0.0, dot(n, normalize(l))) * fall(l) * power(i) * (j == 0 ? 0.6 : 0.4); } return vec3(1.0, 0.36, 0.075) * s * 8.0; }
// the wall seen from afar, where a block is a pixel or two; id: which block, f: where on it (-0.5..0.5)
vec3 seams(float ch, float in_, float ahead, float seed) { float k = kicked(ahead), v = ring(textureLod(uPast, vec2((clamp(ch, 0.5, 22.5) + 0.5) / 24.0, (max(0.0, max(0.0, ahead - 2.0) * 2.0 - uLate) + 0.5) / 200.0), 0.0).g), m = ring(rolled(voice(2.0, seed), ahead).y); return AMBER * 0.032 + (AMBER * 0.65 * v + GOLD * 0.8 * m * step(0.10, in_)) * uDuck * uLive + mix(AMBER, GOLD, 0.45) * 1.15 * k; }
vec3 wall(vec2 q, float g, float seed, float grow, float ahead, float px) {
  vec2 c = q / ${CELL}, id = floor(c), f = abs(c - id - 0.5); float in_, h = stands(g, id, seed, grow, in_), hx = stands(g, id + vec2(1.0, 0.0), seed, grow, in_) - stands(g, id - vec2(1.0, 0.0), seed, grow, in_), hy = stands(g, id + vec2(0.0, 1.0), seed, grow, in_) - stands(g, id - vec2(0.0, 1.0), seed, grow, in_); stands(g, id, seed, grow, in_);
  float ch = clamp(id.y / ${NY}.0, 0.0, 1.0) * 23.0, gap = smoothstep(0.40, 0.47, max(f.x, f.y)), soft = smoothstep(0.9, 0.35, px / ${CELL}); gap = mix(0.20, gap * (0.25 + 1.1 * hash21(id + 9.0)), soft) * mix(1.0, 0.22, step(0.10, in_));
  vec3 n = normalize(vec3(-hx * 3.0, -hy * 3.0, 1.0)); vec3 p = vec3(${PX} + q.x, ${PY} + q.y, -ahead);
  return seams(ch, in_, ahead, seed) * gap * 0.8 + mix(0.05, 0.17, step(0.10, in_)) * lit(p, n);
}
`;
// a gate: six frames, each a little wider and nearer to us, and the walls between them; then the wall the gods stand in
const GATE_VS = /* glsl */ `
attribute vec4 aAt; varying vec3 vP, vN; flat varying vec3 vI; varying float vZ;
void main() { vec3 p = position; vN = normal; vZ = p.z; p.z += aAt.x; vI = aAt.yzw; if (p.y < 0.01) p.y -= 1.4 * steep(uGone - aAt.x); vP = p; gl_Position = clip(p, aAt.x); }`;
const GATE_FS = /* glsl */ `
varying vec3 vP, vN; flat varying vec3 vI; varying float vZ;
void main() {
  float dist = length(vP - uEye), px = max(dist * 1.45 / min(uRes.x, uRes.y), 1e-4), ahead = -vP.z, o = opening(vP.xy); vec3 n = normalize(vN), c = vec3(0.0);
  if (n.z > 0.5) {
    c = threads(o, ahead + 0.45 * vP.y, px, vI.x) + 0.020 * lit(vP, n);
    vec2 q = vec2(abs(vP.x) - ${PX}, vP.y - ${PY}); bool in_ = q.x > 0.0 && q.x < ${(NX * CELL).toFixed(3)} && q.y > 0.0 && q.y < ${(NY * CELL).toFixed(3)};
    if (in_) { if (vI.z > 0.5) { vec2 id = floor(q / ${CELL}); float g_; stands(vI.y, id, vI.x, 1.0, g_); c = seams(clamp(id.y / ${NY}.0, 0.0, 1.0) * 23.0, g_, ahead, vI.x) * 0.45; } else c = wall(q, vI.y, vI.x, 0.5 + 0.5 * uAge, ahead, px); }
    else if (o > 0.74) { vec2 e = min(abs(q), abs(q - vec2(${(NX * CELL).toFixed(3)}, ${(NY * CELL).toFixed(3)}))); c += AMBER * (line(q.y > -0.1 && q.y < ${(NY * CELL + 0.1).toFixed(3)} ? abs(e.x - 0.06) : 9.0, 0.003, px)) * (0.05 + 1.2 * kicked(ahead)); }
  } else { c = 0.045 * lit(vP, n); c += AMBER * 0.0025; }
  gl_FragColor = vec4(show(haze(c, dist)), 1.0);
}`;
// the blocks themselves, for the nearest gods. aC: which block; position: its corner (z 0 at the wall, 1 at its face)
const BLOCK_VS = /* glsl */ `
attribute vec2 aC; attribute vec4 aAt; varying vec3 vP, vN, vL; flat varying vec4 vI; flat varying vec2 vC; flat varying float vH, vG; flat varying vec2 vB;
void main() {
  float ahead = -aAt.x, in_, side = aAt.y, near_ = smoothstep(27.0, 9.0, ahead + 6.0 * hash21(aC + 3.0)), g = aAt.z, seed = aAt.w, grow = (0.5 + 0.5 * uAge) * near_ + 0.5 * (0.5 + 0.5 * uAge) * (1.0 - near_), h = stands(g, aC, seed, grow, in_);
  float v = rolled(voice_(2.0, seed), ahead).y; h += 0.05 * v * v * step(0.10, in_) * uLive * hash21(aC * 1.3); // the melody pushes some of them out
  { vB = step(0.10, in_) * 0.55 * grow * vec2(god(g, aC + vec2(1.5, 0.0)) - god(g, aC - vec2(1.5, 0.0)), god(g, aC + vec2(0.0, 1.5)) - god(g, aC - vec2(0.0, 1.5))) / (3.0 * ${CELL}) * 0.95; } // how the body under the blocks turns, for the light
  vec3 p = vec3(${PX} + (aC.x + 0.5 + position.x * 0.90) * ${CELL}, ${PY} + (aC.y + 0.5 + position.y * 0.90) * ${CELL}, ${SILL} + position.z * h);
  vL = vec3(p.xy - vec2(${PX}, ${PY}), position.z * h); vH = h; vG = in_; vC = aC; vI = vec4(g, seed, grow, side); vN = vec3(normal.x * side, normal.yz); p.x *= side; p.z += aAt.x; vP = p; gl_Position = clip(p, aAt.x);
}`;
const BLOCK_FS = /* glsl */ `
varying vec3 vP, vN, vL; flat varying vec4 vI; flat varying vec2 vC; flat varying float vH, vG; flat varying vec2 vB;
void main() {
  float dist = length(vP - uEye), ahead = -vP.z, side = vI.w; bool front = vN.z > 0.5; vec3 n = normalize(front ? vec3(-vB * vec2(side, 1.0), 1.0) : vN), c = vec3(0.0); float tone = (0.13 + 0.10 * hash21(vC + 5.0)) * mix(0.30, 1.0, step(0.10, vG));
  for (int i = 0; i < 4; i++) { // the light running past, and the shadows the blocks throw on each other
    float pw = power(i); if (pw < 0.01) continue; vec3 l = lamp(i, side) - vP; float a = fall(l); if (a < 0.002) continue; vec3 u = normalize(l); float nl = dot(n, u); if (nl <= 0.0) continue;
    float sh = 1.0; for (int j = 1; j < 11; j++) { float s = 0.045 * float(j) * (1.0 + 0.10 * float(j)); vec3 q = vL + vec3(u.x * side, u.yz) * s + vec3(0.0, 0.0, 0.004); vec2 id = floor(q.xy / ${CELL}); if (id.x < 0.0 || id.y < 0.0 || id.x > ${NX - 1}.0 || id.y > ${NY - 1}.0) break; float g_; sh = min(sh, smoothstep(-0.035, 0.012, q.z - stands(vI.x, id, vI.y, vI.z, g_))); }
    c += vec3(1.0, 0.36, 0.075) * nl * a * pw * sh * tone * 27.0;
  }
  float ch = clamp(vC.y / ${NY}.0, 0.0, 1.0) * 23.0; vec3 s = seams(ch, vG, ahead, vI.y) * (0.15 + 1.2 * hash21(vC + 9.0));
  c += s * exp(-max(0.0, vL.z - (front ? vH : 0.0)) / 0.030) * (front ? (0.04 + 0.42 * smoothstep(0.040, 0.010, vH)) * (1.0 - step(0.10, vG)) : 0.85) + tone * GOLD * (0.9 * max(0.0, -n.x * side) + 0.15 * max(0.0, n.y)) * step(0.10, vG) * (0.03 + 0.75 * kicked(ahead)) + AMBER * 0.006 * tone * (front ? 1.0 : 2.0) * 4.0;
  gl_FragColor = vec4(show(haze(c, dist)), 1.0);
}`;
const SIDE_FS = /* glsl */ `
varying vec3 vP;
void main() { if (uGone - vP.z > uEnd) discard; // between the gates: a lattice in the black, seen only while it sounds
  float d = uGone - vP.z, dist = length(vP - uEye), px = dist * 1.45 / min(uRes.x, uRes.y); vec2 q = vec2(d, vP.y) / 0.42, id = floor(q), f = abs(fract(q) - 0.5) * 0.42; float e = min(abs(f.x + f.y - 0.15), abs(max(f.x, f.y) - 0.20)), v = ring(rolled(8.0 + mod(id.x * 3.0 + id.y * 5.0, 16.0), -vP.z).y) * uDuck * uLive;
  vec3 c = AMBER * line(e, 0.003, px) * smoothstep(40.0, 12.0, dist) * (0.025 + 0.8 * v + 0.5 * kicked(-vP.z)) + 0.03 * lit(vP, vec3(-sign(vP.x), 0.0, 0.0));
  gl_FragColor = vec4(show(haze(c, dist)), 1.0);
}`;
const FLOOR_FS = /* glsl */ `
varying vec3 vP; varying vec4 vUp; uniform sampler2D uMirror; // vUp: how far up a riser (-1: a tread), how high that riser is, how high it all lies over the eye's own floor, how steep
void main() { if (uGone - vP.z > uEnd) discard; // one unbroken black sheet, polished
  float d = uGone - vP.z, dist = length(vP - uEye), px = dist * 1.15 / min(uRes.x, uRes.y); vec3 V = normalize(vP + vec3(0.0, vUp.z, 0.0) - uEye); bool riser = vUp.x > -0.5; float py = riser ? px : px / max(0.05, -V.y);
  float ahead = -vP.z, lz = riser ? (1.0 - vUp.x) * abs(vUp.y) : abs(d - floor(d / ${STEP} + 0.5) * ${STEP}), fade = smoothstep(120.0, 40.0, dist), k = kicked(ahead);
  if (riser && vUp.y < 0.004) discard;
  float stairs = sat(vUp.w / 0.72), way = smoothstep(-24.0, 4.0, d - uEnd + 150.0), g2 = line(lz, 0.0015, py) * smoothstep(0.30, 0.08, py);
  vec3 lum = lanes(vP.x, ahead, px) + mix(GOLD, HOT, 0.4) * g2 * 2.0 * k * way; // the steps, once they come: a line along every edge, spilling down its face
  lum += stairs * (AMBER * g2 * 0.10 + (riser ? mix(AMBER, GOLD, 0.35) * exp(-lz / 0.05) * (0.010 + 0.24 * k) : vec3(0.0)));
  vec3 c = lum * fade / uExp * 1.5;
  // what it gives back
  vec2 at = gl_FragCoord.xy / uRes; float fres = pow(1.0 - max(-V.y, 0.0), 4.0), m = mix(0.16, 0.62, fres) * (riser ? 0.0 : 1.0 - 0.75 * stairs);
  vec3 back = pow(textureLod(uMirror, at, 0.0).rgb, vec3(2.2)) * 0.8 + pow(textureLod(uMirror, at, 2.4).rgb, vec3(2.2)) * 0.3, own_ = pow(show(haze(c, dist)), vec3(2.2));
  gl_FragColor = vec4(pow(own_ + back * vec3(1.0, 0.80, 0.62) * m, vec3(0.4545)), 1.0);
}`;
const ROOF_FS = /* glsl */ `
varying vec3 vP; uniform float uSeeds[${BAYS + 2}];
void main() { if (uGone - vP.z > uEnd) discard; // the same black mirror as the floor. It shows the gates and the floor's lines, upside down
  vec3 v = vP - uEye; float dist = length(v), up = v.y / dist, fres = pow(1.0 - up, 4.0), m = mix(0.16, 0.62, fres) * (1.0 - sat(steep(uGone - vP.z) / 0.3)); vec3 c = vec3(0.0); if (m < 0.01 || uFlip < 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  float ahead = -vP.z, end = (${(2 * TOP).toFixed(2)} - uEye.y) / v.y, res = 1.45 / min(uRes.x, uRes.y); bool met = false; // (how many times as far the ray goes until it is down at the floor)
  float first = ceil((ahead - uGate) / ${PER.toFixed(5)});
  for (int i = 0; i < 14; i++) { float k = first + float(i), z = uGate + k * ${PER.toFixed(5)}, s = z / ahead; if (s > end || k > ${BAYS}.0) break; if (k < 0.0) continue;
    vec2 p = vec2(v.x * s, ${(2 * TOP).toFixed(2)} - (uEye.y + v.y * s)); float o = opening(p); if (o < 0.0) continue;
    float far = dist * s; c = threads(o, z + 0.45 * p.y, far * res, uSeeds[int(k)]); c = haze(c, far); met = true; break; }
  if (!met) { float far = dist * end; c = haze(lanes(v.x * end, ahead * end, far * res) / uExp * 1.5, far) * smoothstep(120.0, 40.0, far); }
  gl_FragColor = vec4(pow(pow(show(c), vec3(2.2)) * vec3(1.0, 0.80, 0.62) * m, vec3(0.4545)), 1.0);
}`;
const DOOR_FS = /* glsl */ `varying vec2 vQ; uniform float uDoor; void main() { vec2 a = abs(vQ); float up = vQ.y * 0.5 + 0.5, e = smoothstep(1.0, 0.35, a.x) * smoothstep(1.0, 0.25, up); gl_FragColor = vec4(show(mix(AMBER, GOLD, 0.35) * uDoor * (0.75 + 0.5 * kicked(95.0))), e * min(1.0, uDoor * 3.0)); }`; // the light at the far end

export default {
  name: "Corridor",
  lead: 34, // seen before its track begins, at the far end of the third eye (chakra.js)
  scale: 1.8,
  samples: 4,
  still: 1,
  uniforms: {},
  build(THREE, scene, U, state) {
    const at = (f) => new URL(`../../../data/temple/${f}`, import.meta.url).href;
    const pic = (f) => new THREE.TextureLoader().loadAsync(at(f)).then((t) => { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; });
    const own = { uFlip: { value: 1 }, uMirror: { value: null }, uGone: { value: 0 }, uGate: { value: 0 }, uAge: { value: 0 }, uDoor: { value: 0 }, uExp: { value: 2.7 }, uPast: { value: null }, uLate: { value: 0 }, uTick: { value: 0 }, uPart: { value: new THREE.Vector4(1, 0.2, 0.3, 0.3) }, uDuck: { value: 1 }, uPing: { value: 0 }, uBase: { value: 0 }, uEnd: { value: 1e6 }, uWave: { value: [9, 9, 9, 9] }, uEye: { value: new THREE.Vector3() }, uCam: { value: new THREE.Matrix3() }, uDeep: { value: null }, uSeeds: { value: new Array(BAYS + 2).fill(0) } };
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
    const uniforms = { ...U, ...own }, HEAD = PRELUDE.replace("varying vec2 vUv;", "");
    const mat = (fs, vs, more = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: `${HEAD}${COMMON}float voice_(float i, float seed) { return 5.0 + mod(i * 5.0 + floor(seed * 19.0), 18.0); }\n${vs}`, fragmentShader: `${HEAD}${COMMON}${FRAG}${fs}`, side: THREE.DoubleSide, ...more });
    const put = (g, m, order = 1) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };
    const many = (P, N, C, m, max, order) => { const g = new THREE.InstancedBufferGeometry(), q = P.length / 12, I = new Uint32Array(q * 6); for (let i = 0; i < q; i += 1) I.set([0, 1, 2, 0, 2, 3].map((x) => i * 4 + x), i * 6); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(N), 3)); if (C) g.setAttribute("aC", new THREE.BufferAttribute(new Float32Array(C), 2)); g.setIndex(new THREE.BufferAttribute(I, 1)); const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute("aAt", a); g.instanceCount = 0; put(g, m, order); return { g, a, n: 0 }; };
    (async () => {
      const deep = pic("depth.jpg");
      fetch(at("score.bin")).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => { if (b) state.score = new Uint8Array(b); }).catch(() => {}); // without it the live channels are listened to instead
      { // the gate: a pillar on either side, stepped back by 0.12 m six times over
        const P = [], N = [], face = (a, b, c, d, n) => { P.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i += 1) N.push(...n); }, turn = (w) => [[HALF + w, 0], [HALF + w, TOP]];
        for (const s of [-1, 1]) {
          for (let i = 0; i < 6; i += 1) { const a = turn(i * 0.12), b = turn(i * 0.12 + 0.12), z = 0.115 * i, back = i ? z - 0.115 : -0.35;
            for (let k = 0; k < 1; k += 1) { const u = a[k], v = a[k + 1]; face([s * u[0], u[1], z], [s * b[k][0], b[k][1], z], [s * b[k + 1][0], b[k + 1][1], z], [s * v[0], v[1], z], [0, 0, 1]); face([s * u[0], u[1], z], [s * v[0], v[1], z], [s * v[0], v[1], back], [s * u[0], u[1], back], k % 2 ? [0, -1, 0] : [-s, 0, 0]); } }
          const w = turn(0.72), z = SILL, up = (x0, x1, y0, y1) => face([s * x0, y0, z], [s * x1, y0, z], [s * x1, y1, z], [s * x0, y1, z], [0, 0, 1]); up(w[0][0], SIDE + 0.3, 0, TOP);
        }
        state.gates = many(P, N, null, mat(GATE_FS, GATE_VS), BAYS + 2, 3);
      }
      { // the blocks: a face, and the three sides that can be seen from the middle of the hall
        const P = [], N = [], C = [], q = [[[-0.5, -0.5, 1], [0.5, -0.5, 1], [0.5, 0.5, 1], [-0.5, 0.5, 1], [0, 0, 1]], [[-0.5, -0.5, 0], [-0.5, -0.5, 1], [-0.5, 0.5, 1], [-0.5, 0.5, 0], [-1, 0, 0]], [[-0.5, 0.5, 0], [-0.5, 0.5, 1], [0.5, 0.5, 1], [0.5, 0.5, 0], [0, 1, 0]], [[-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, -0.5, 1], [-0.5, -0.5, 1], [0, -1, 0]]];
        for (let y = 0; y < NY; y += 1) for (let x = 0; x < NX; x += 1) for (const f of q) for (let i = 0; i < 4; i += 1) { P.push(...f[i]); N.push(...f[4]); C.push(x, y); }
        state.blocks = many(P, N, C, mat(BLOCK_FS, BLOCK_VS), (NEAR + 1) * 2, 2);
      }
      const flatVS = "varying vec3 vP; void main() { vP = position; gl_Position = clip(position, position.z); }";
      { const g = new THREE.PlaneGeometry(2 * SIDE, 177, 1, 60); g.rotateX(-Math.PI / 2); g.translate(0, TOP, -76.5); put(g, mat(ROOF_FS, flatVS), 5); }
      for (const s of [-1, 1]) { const g = new THREE.PlaneGeometry(177, TOP + 1.4, 60, 1); g.rotateY(-s * Math.PI / 2); g.translate(s * SIDE, TOP / 2 - 0.7, -76.5); put(g, mat(SIDE_FS, flatVS), 4); }
      { // the floor: steps, each a tread and a riser; on the level the risers have no height
        const N = 410, P = new Float32Array(N * 24), A = new Float32Array(N * 24), I = []; let n = 0; // aStep: the steps its height is taken from, how far up the riser (-1: a tread), and the riser's height as steps apart
        for (let i = 0; i < N; i += 1) { const z = 12 - i * STEP, mid = z - STEP / 2, q = i * 8;
          for (const [x, zz, from, up] of [[-SIDE, z, mid + STEP, 0], [SIDE, z, mid + STEP, 0], [-SIDE, z, mid, 1], [SIDE, z, mid, 1], [-SIDE, z, mid, -1], [SIDE, z, mid, -1], [-SIDE, z - STEP, mid, -1], [SIDE, z - STEP, mid, -1]]) { P.set([x, 0, zz], n); A.set([from, up, mid], n); n += 3; }
          I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q + 4, q + 5, q + 6, q + 5, q + 7, q + 6); }
        const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("aStep", new THREE.BufferAttribute(A, 3)); g.setIndex(I);
        state.floor = put(g, mat(FLOOR_FS, `attribute vec3 aStep; varying vec3 vP; varying vec4 vUp; void main() { float s = mod(uGone, ${STEP}); vP = position; vP.z += s; vUp = vec4(aStep.y, rise(uGone - aStep.z - s) - rise(uGone - aStep.z - s - ${STEP}), rise(uGone - aStep.x - s) - uBase, steep(uGone - aStep.z - s)); gl_Position = clip(vP, aStep.x + s); }`), 5);
      }
      // the mouth at the top: what is outside shows through it (its alpha: how much of the hall's dark still lies before it)
      state.mouth = put(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), mat("varying float vD; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0 - exp(-pow(vD / 78.0, 1.7))); }", `varying float vD; void main() { vec3 at = vec3(position.x * ${(2 * SIDE).toFixed(2)}, position.y * ${TOP.toFixed(2)}, uGone - uEnd); vD = max(0.0, -at.z); gl_Position = clip(at, at.z); }`), 6);
      state.door = put(new THREE.PlaneGeometry(2, 2), mat(DOOR_FS, `varying vec2 vQ; void main() { vQ = position.xy; vec3 at = vec3(position.x * 1.6, 7.0 + position.y * 7.0, -101.0); gl_Position = clip(at, at.z); }`, { transparent: true }), 7);
      state.mirror = new THREE.WebGLRenderTarget(4, 4, { samples: 2, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
      own.uDeep.value = await deep;
      state.ready = true;
    })().catch((e) => console.error("corridor", e));
  },
  frame(_, U, L, sec, state, renderer) {
    const own = state.own; if (!own || !state.ready) return;
    const live = U.uLive.value, prog = U.uProg.value;
    state.listen(U, L, sec, prog);
    // the run: one speed, on its own clock; the music never touches it
    if (state.last === undefined || Math.abs(prog - state.last) > 0.01) { state.gone = 90 + prog * LONG * SPEED; own.uWave.value.fill(9); }
    state.last = prog; state.step = state.step === undefined ? sec : state.step + (Math.min(sec, 0.1) - state.step) * 0.2; { const late = 90 + prog * LONG * SPEED - state.gone; state.gone += state.step * SPEED * live * (1 + Math.max(-0.04, Math.min(0.04, late * 0.02))); } // (kept true to the track by a hair, so the top comes on the drop)
    // frames that come unevenly must not show as a stutter
    const gone = state.gone; own.uGone.value = gone; own.uAge.value = clamp((gone - 90) / (SPEED * 190));
    // the last part: up the stairs to the mouth at the top (climb.js); the eye leans back into the slope and comes level again before it.
    // In the hall the eye floats at the height of the gods' hearts; on the stairs it comes down to a walker's height, as outside
    const base = rise(gone), look = 0.86 * Math.atan((rise(gone + 15) - rise(gone + 1)) / 14), high = 3.05 - 1.35 * ss(MOUTH - 210, MOUTH - 90, gone); own.uBase.value = base; own.uEnd.value = MOUTH;
    const w = own.uWave.value; for (let i = 0; i < 4; i += 1) w[i] += sec;
    if (L.beat && live > 0.5) { state.next = ((state.next ?? -1) + 1) % 4; w[state.next] = 0; }
    own.uEye.value.set(0, high, 0); own.uCam.value.set(1, 0, 0, 0, Math.cos(look), -Math.sin(look), 0, Math.sin(look), Math.cos(look)); // straight ahead, at the far end of the hall
    own.uDoor.value = (0.22 + 0.30 * own.uAge.value) * (1 - ss(MOUTH - 275, MOUTH - 215, gone)); state.door.visible = own.uDoor.value > 0.002;
    { // tell the shrine where it is seen from, and through what part of the picture
      const left = MOUTH - gone, up = rise(MOUTH) - base, k = FOCUS * U.uZoom.value * Math.min(U.uRes.value.x, U.uRes.value.y), box = ride.box; box[0] = box[1] = 0; box[2] = box[3] = 1;
      if (left > 6) { const at = (y) => { const v = y + up - high, w_ = v * Math.sin(look) + left * Math.cos(look); return [0.5 + ((v * Math.cos(look) - left * Math.sin(look)) / w_) * (k / U.uRes.value.y), w_]; }, a = at(0), b = at(TOP), half = ((SIDE + 0.1) / Math.min(a[1], b[1])) * (k / U.uRes.value.x); box[0] = 0.5 - half; box[1] = a[0]; box[2] = 0.5 + half; box[3] = b[0]; }
      Object.assign(ride, { on: true, left, high: high - up, look }); state.through = left < 0.25; }
    // which gates stand where, the nearest first, so what they hide is never worked out
    const first = Math.ceil((gone - GATE0 - 1.2) / PER), G = state.gates, B = state.blocks; G.n = B.n = 0; own.uGate.value = GATE0 + first * PER - gone;
    for (let i = 0; i <= BAYS; i += 1) { const k = first + i, z = gone - GATE0 - k * PER, g = GODS[((k * 5) % GODS.length + GODS.length) % GODS.length], seed = ((k * 0.61803) % 1 + 1) % 1, real = i < NEAR; own.uSeeds.value[i] = seed;
      if (GATE0 + k * PER > MOUTH - 0.5) continue; G.a.setXYZW(G.n++, z, seed, g, real ? 1 : 0); if (real) for (const s of [-1, 1]) B.a.setXYZW(B.n++, z, s, g, seed); }
    for (const s of [G, B]) { s.g.instanceCount = s.n; s.a.needsUpdate = true; }
    // the hall upside down, for the polished floor to give back (half size; the eye is level, so it lands where it should)
    const R = U.uRes.value, full = [R.x, R.y], mw = Math.max(2, Math.round(R.x / 2)), mh = Math.max(2, Math.round(R.y / 2)), was = renderer.getRenderTarget(), auto = renderer.autoClear;
    if (state.mirror.width !== mw || state.mirror.height !== mh) { state.mirror.setSize(mw, mh); state.mirror.scissorTest = true; } state.mirror.scissor.set(0, 0, mw, gone > MOUTH - 230 ? mh : Math.ceil(mh / 2) + 4); // on the level only what lies under the horizon is ever seen
    own.uMirror.value = null; state.floor.visible = state.mouth.visible = false; own.uFlip.value = -1; R.set(mw, mh); renderer.autoClear = true; renderer.setRenderTarget(state.mirror); renderer.render(state.scene, state.eye);
    renderer.setRenderTarget(was); renderer.autoClear = auto; R.set(...full); own.uFlip.value = 1; state.floor.visible = true; state.mouth.visible = state.ready && gone > MOUTH - 200; own.uMirror.value = state.mirror.texture;
  },
  fs: /* glsl */ `vec3 scene(vec2 p) { return vec3(0.0); }`,
};
