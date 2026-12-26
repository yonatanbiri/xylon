// The seed (Earthbound, "The Secret"): under the ground, in the dark, one seed. Its roots are the music: twenty-four of them, one for each channel of the
// track (data/channels/21.bin, made by analysis/channels.mjs), the lows thick and straight down, the highs fine and wide, close under the ground. Each grows
// for as long as its own channel plays, and its sound runs down it from the seed as light. The kick is an amber front down all of them at once.
//   So the picture builds as the track does. A few low roots; at 0:53 the kick stops and only the seed glows, while the fine roots gather for the build;
// at 1:20 everything falls silent for two seconds, and at 1:22 the roots shoot out. A breath at 2:28, the second drop at 2:41, and from 2:52 to 3:20, when the
// leads are at their fullest, a whole world of roots. Silence again at 3:21: the seed alone. From 3:28 it does the other thing a seed does: a shoot climbs,
// kick by kick, and when the kick stops for good (3:55) it breaks the surface. The secret was the sun.
//   How it is drawn: all roots are made once, as tubes that know how far from the seed each point lies; the shader lets them out as far as they have grown.
import { fetchData } from "../../core/util.js";

const START = 4753, LEN = 241, N = 24, RATE = 40, COLS = 25, ROWS = 512, PER = 100, V = 1, FOC = 1.30, TOP = 1.62; // TOP: the ground over the seed
const ease = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const table = (T, x) => { let i = 1; while (i < T.length - 1 && T[i][0] < x) i += 1; const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * ease(x, a, b); };
// how eagerly it grows (the story), times what each channel plays (the map): the drops push hard and then ease
const URGE = [[0, 0.55], [50, 0.55], [54, 0.30], [66, 0.55], [79.6, 0.9], [80.4, 0], [82.2, 0], [82.7, 13], [86, 2.8], [96, 1.0], [146, 0.8], [149, 0.25], [160.8, 0.25], [161.4, 7], [165, 2.2], [174, 1.5], [200, 1.5], [202, 0], [207, 0], [212, 0.35], [235, 0.25], [241, 0.1]];
const FAR = [[0, 1.55], [12, 1.75], [50, 2.7], [80, 3.2], [82.4, 3.2], [89, 4.9], [146, 6.3], [161, 6.5], [168, 7.7], [200, 8.9], [208, 8.9], [235, 6.4], [241, 5.4]]; // how far off the eye is
const SHOOT = [[207.8, 0], [214, 0.24], [234.6, 0.80], [237.5, 0.95], [241, 1]]; // how far the shoot has climbed
const RISE = [[0, 0], [207, 0], [222, 0.18], [235, 0.80], [241, 1]]; // the eye goes up with it

const WAKE = [14, 6, 1, 1, 9, 20, 26, 34, 40, 30, 12, 18, 27, 28, 30, 36, 44, 62, 48, 66, 64, 65, 65, 66]; // when each channel first puts out its root: as the map has them come in

const HEAD = /* glsl */ `
uniform sampler2D uSnd; uniform float uGrow[24]; uniform float uPace, uCrack, uFarOff, uGlow, uDawn, uWake, uBeating, uTurn, uClimb; uniform vec3 uEye;
uniform vec2 uRes; uniform float uZoom, uKick;
float snd(float c, float ago) { return texture2D(uSnd, vec2((c + 0.5) / ${COLS}.0, (clamp(ago * ${PER}.0, 0.0, ${ROWS - 2}.0) + 0.5) / ${ROWS}.0)).r; } // 0..23 the channels, 24 the kick
vec4 place(vec3 q) { float m = min(uRes.x, uRes.y); return vec4(q.xy * ${FOC.toFixed(2)} * uZoom * 2.0 * m / uRes, -q.z * 1.0006 - 0.04, -q.z); }
vec3 turned(vec3 p) { float c = cos(uTurn), s = sin(uTurn); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
vec3 tone(vec3 c) { c *= 1.25; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
float h3_(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3_(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3_(i), h3_(i + vec3(1, 0, 0)), f.x), mix(h3_(i + vec3(0, 1, 0)), h3_(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3_(i + vec3(0, 0, 1)), h3_(i + vec3(1, 0, 1)), f.x), mix(h3_(i + vec3(0, 1, 1)), h3_(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
const vec3 AMBER = vec3(1.0, 0.40, 0.11);
vec3 own(float c) { float u = c / 23.0; return mix(mix(vec3(0.10, 0.27, 0.95), vec3(0.40, 0.17, 0.95), smoothstep(0.0, 0.55, u)), vec3(0.86, 0.34, 0.78), smoothstep(0.5, 1.0, u)); } // steel blue for the lows, violet, rose for the highs
`;
const ROOT_VS = /* glsl */ `${HEAD}
attribute vec4 aHow; // how far from the seed along the root, its channel, how thick it will be, a number of its own
varying vec3 vN, vP, vV; varying vec4 vHow; varying float vOut, vThin;
void main() { float left = uGrow[int(aHow.y + 0.5)] - aHow.x; vOut = left; float r = aHow.z * pow(clamp(left / 3.6, 0.0, 1.0), 0.80) * smoothstep(0.0, 0.05, left), px = distance(uEye, position) / (${FOC.toFixed(2)} * uZoom * min(uRes.x, uRes.y)), least = 0.62 * px; vThin = clamp(r / least, 0.0, 1.0); r = max(r, least * smoothstep(0.0, 0.02, left)); vHow = aHow; // never thinner than a pixel: fainter instead
  vec3 p = turned(position + normal * r); vP = position; vN = turned(normal); vV = uEye - p; gl_Position = left < -0.12 ? vec4(2.0, 2.0, 2.0, 1.0) : place(p - uEye); }`;
const ROOT_FS = /* glsl */ `${HEAD}
varying vec3 vN, vP, vV; varying vec4 vHow; varying float vOut, vThin;
void main() { if (vOut <= 0.0) discard; float s = vHow.x, dist = length(vV), near = clamp(1.0 - (dist - 1.2) / 5.5, 0.0, 1.0); vec3 e = vV / dist, n = normalize(vN); vec3 q = vP * vec3(90.0, 26.0, 90.0);
  float bark = n3_(q), fine = near > 0.01 ? n3_(q * 2.7) : 0.5; n = normalize(n + (vec3(bark, fine, n3_(q + 40.0)) - 0.5) * 0.75 * (0.25 + 0.75 * near));
  float face = max(dot(n, e), 0.0), rim = pow(1.0 - face, 2.5), kick = snd(24.0, s / uPace), voice = snd(vHow.y, s / uPace), away = exp(-s / (uFarOff * 0.95));
  vec3 toSeed = turned(-vP); float d2 = dot(toSeed, toSeed); toSeed /= sqrt(d2) + 1e-4; float seed = uGlow * max(dot(n, toSeed) * 0.75 + 0.25, 0.0) * 0.045 / (0.035 + d2);
  float skin = (0.55 + 0.75 * bark) * (0.75 + 0.5 * fine); vec3 tint = own(vHow.y), pale = mix(vec3(0.26, 0.30, 0.46), tint, 0.45);
  float sky = max(dot(n, normalize(vec3(-0.35, 0.8, 0.45))), 0.0), tip = exp(-vOut * 9.0) * smoothstep(0.0, 0.03, vOut), deep = smoothstep(uFarOff + 3.6, uFarOff - 0.6, dist);
  vec3 c = pale * skin * (0.012 + 0.060 * sky + 0.05 * rim) + pale * AMBER * 2.2 * skin * seed; // the root itself: hardly lit, but for the seed's own light
  float through_ = 0.30 + 0.95 * pow(face, 1.4); // the light runs inside it: strongest where we look straight in
  c += tint * voice * (0.62 + 0.38 * away) * through_ * (0.75 + 0.5 * bark) * 0.66;
  c += AMBER * kick * (0.18 + 0.82 * away) * through_ * mix(1.25, 0.65, vHow.y / 23.0) * (0.8 + 0.4 * bark) * 1.12;
  c *= mix(1.0, 0.42 + 1.35 * snd(24.0, 0.0), uBeating); // and all of them answer the kick on the instant, the more the fuller it is
  c += mix(tint, vec3(1.0, 0.82, 0.62), 0.6) * tip * (0.10 + 1.6 * snd(vHow.y, 0.0)) * 0.8; // where it is growing
  gl_FragColor = vec4(tone(c * mix(0.10, 1.0, deep) * mix(0.35, 1.0, vThin)), 1.0); }`;
const SEED_VS = /* glsl */ `${HEAD}
varying vec3 vN, vP, vV; void main() { vec3 q = position * vec3(0.84, 1.16, 0.84); vP = position / 0.105; vN = turned(normalize(normal / vec3(0.84, 1.16, 0.84))); vec3 p = turned(q); vV = uEye - p; gl_Position = place(p - uEye); }`;
const SEED_FS = /* glsl */ `${HEAD}
varying vec3 vN, vP, vV;
void main() { vec3 e = normalize(vV), n = normalize(vN); float a = atan(vP.x, vP.z), wob = n3_(vP * 5.0), rib = cos(a * 13.0 + 2.2 * wob), pit = n3_(vP * vec3(26.0, 14.0, 26.0)), fine = n3_(vP * 70.0);
  vec3 side = normalize(vec3(vP.z, 0.0, -vP.x) + 1e-4); n = normalize(n - turned(side) * sin(a * 13.0 + 2.2 * wob) * 0.42 * smoothstep(1.0, 0.75, abs(vP.y)) + (vec3(pit, fine, n3_(vP * 26.0 + 9.0)) - 0.5) * 0.5);
  float face = max(dot(n, e), 0.0), line = abs(vP.x + 0.07 * sin(vP.y * 5.0 + 0.6) + 0.10 * (n3_(vP * vec3(9.0)) - 0.5) + 0.03 * (fine - 0.5)), w = uCrack * (1.0 - 0.75 * vP.y * vP.y), open = vP.z > 0.0 ? smoothstep(w + 0.012, w - 0.012, line) : 0.0, by = vP.z > 0.0 ? exp(-max(0.0, line - w) * 7.5) : 0.0;
  vec3 shell = mix(vec3(0.030, 0.035, 0.070), vec3(0.17, 0.18, 0.30), (0.5 + 0.5 * rib) * (0.4 + 0.6 * pit)); float lum = 0.18 + uGlow;
  vec3 c = shell * (0.10 + 0.85 * max(dot(n, normalize(vec3(-0.45, 0.75, 0.5))), 0.0) + 0.35 * pow(1.0 - face, 3.0)) * 0.75 * uWake + AMBER * uWake * by * (0.10 + 0.5 * pit) * lum * 0.55 + pow(max(dot(n, normalize(e + vec3(-0.45, 0.75, 0.5))), 0.0), 40.0) * 0.10 * uWake * vec3(0.6, 0.7, 1.0);
  c = mix(c, mix(AMBER * 1.3, vec3(3.2, 1.9, 0.85), smoothstep(w, w * 0.2, line)) * (0.35 + 1.25 * lum), open); gl_FragColor = vec4(tone(c), 1.0); }`;
const STEM_VS = /* glsl */ `${HEAD}
attribute vec4 aHow; varying vec3 vN, vV, vP; varying vec4 vHow; varying float vOut; // aHow: along the shoot 0..1 (leaves: 2 + along the leaf), across, thick, side
void main() { vec3 p = position, n = normal; vHow = aHow; if (aHow.x < 1.5) { vOut = uClimb - aHow.x; p += normal * aHow.z * max(pow(clamp(vOut * 2.2, 0.0, 1.0), 0.45) * smoothstep(-0.001, 0.03, vOut), 0.62 * smoothstep(0.66, 0.85, uClimb)); vOut += 0.004; }
  else { float u = aHow.x - 2.0, open = smoothstep(0.80, 1.0, uClimb), size = smoothstep(0.70, 1.0, uClimb); vOut = size; float ang = mix(1.45, 0.62, open) - u * mix(0.1, 0.55, open) + 0.5 * u * u * open, len = 0.60 * size; vec3 along = vec3(cos(ang) * aHow.w, sin(ang), 0.0); float wide = 0.19 * size * pow(sin(3.1416 * min(1.0, u * 0.97 + 0.015)), 0.8); p = vec3(0.0, 0.09 + ${(TOP + 0.71).toFixed(2)} * uClimb - 0.012, 0.0) + along * u * len + vec3(0.0, 0.10 * aHow.y * aHow.y * size, aHow.y * wide); n = normalize(vec3(-sin(ang) * aHow.w, cos(ang), -0.7 * aHow.y)); }
  vP = p; vN = turned(n); p = turned(p); vV = uEye - p; gl_Position = vOut < -0.03 ? vec4(2.0, 2.0, 2.0, 1.0) : place(p - uEye); }`;
const STEM_FS = /* glsl */ `${HEAD}
varying vec3 vN, vV, vP; varying vec4 vHow; varying float vOut;
void main() { if (vOut <= 0.0) discard; vec3 e = normalize(vV), n = normalize(vN); float f = abs(dot(n, e)), air = smoothstep(${(TOP - 0.03).toFixed(2)}, ${(TOP + 0.10).toFixed(2)}, vP.y), kick = snd(24.0, max(vP.y, 0.0) / 2.4), g = n3_(vP * vec3(70.0, 20.0, 70.0)); vec3 c;
  if (vHow.x < 1.5) { vec3 under_ = vec3(0.30, 0.27, 0.22) * (0.05 + 0.10 * f) + AMBER * (0.10 + 1.7 * kick) * (0.3 + 0.9 * f) + vec3(1.0, 0.85, 0.6) * exp(-vOut * 16.0) * 0.7, over_ = vec3(0.10, 0.13, 0.03) * (0.25 + 0.6 * g) + vec3(1.0, 0.55, 0.20) * pow(1.0 - f, 2.2) * 0.9; c = mix(under_, over_, air); }
  else { float u = vHow.x - 2.0, mid_ = smoothstep(0.10, 0.0, abs(vHow.y)), vein = smoothstep(0.75, 1.0, abs(sin((u * 9.0 - abs(vHow.y) * 2.6) * 3.1416))); c = vec3(0.34, 0.52, 0.07) * (0.55 + 0.35 * g) * (1.0 - 0.35 * vein) + vec3(1.0, 0.62, 0.20) * (0.22 * pow(1.0 - f, 1.5) + 0.25 * mid_); c *= mix(0.25, 1.0, air); } // the one green thing in it, with the sun behind it
  gl_FragColor = vec4(tone(c), 1.0); }`;

function roots(THREE) {
  let sd = 21; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }, g = () => rnd() + rnd() + rnd() - 1.5, P = [], Nn = [], H = [], I = [], v = (x, y, z) => new THREE.Vector3(x, y, z);
  const tube = (pts, r0, r1, s0, step, ch, sides) => { const base = P.length / 3, n = pts.length, own = rnd(); let up = v(0.3, 0.2, 1); for (let i = 0; i < n; i += 1) { const d = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), a = up.clone().addScaledVector(d, -up.dot(d)).normalize(), b = d.clone().cross(a), u = i / (n - 1), r = (r0 + (r1 - r0) * u) * (i === n - 1 ? 0.1 : 1) * (0.9 + 0.2 * rnd()); up = a;
    for (let k = 0; k < sides; k += 1) { const w = (k / sides) * 6.28319, x = Math.cos(w), y = Math.sin(w); P.push(pts[i].x, pts[i].y, pts[i].z); Nn.push(a.x * x + b.x * y, a.y * x + b.y * y, a.z * x + b.z * y); H.push(s0 + i * step, ch, r, own); }
    if (i) for (let k = 0; k < sides; k += 1) { const p = base + (i - 1) * sides + k, q = base + (i - 1) * sides + ((k + 1) % sides); I.push(p, q, p + sides, q, q + sides, p + sides); } } };
  const grow = (from, dir, r, s, depth, long, ch) => { const step = 0.05 + 0.012 * depth, n = Math.floor(long / step); if (n < 4) return; const pts = [from.clone()], d = dir.clone().normalize(), p = from.clone(), bend = v(g(), g(), g()).multiplyScalar(0.06), kids = [], low = 1 - ch / 23, home = dir.clone().normalize(); let next = (depth ? 0.25 : 0.34) + rnd() * 0.3;
    for (let i = 1; i <= n; i += 1) { if (i % 8 === 0) bend.set(g(), g(), g()).multiplyScalar(0.075 + 0.02 * depth); d.add(bend).addScaledVector(home, depth ? 0.02 : 0.045).add(v(0, -0.010 * low - (depth ? 0.003 : 0), 0)); if (p.y > 0.55) d.y -= 0.10; d.normalize(); p.addScaledVector(d, step); pts.push(p.clone()); next -= step;
      if (next < 0 && depth < 3 && i < n - 4) { next = [0.34, 0.42, 0.6][depth] * (0.6 + 0.9 * rnd()) * (0.8 + 0.5 * low); const side = v(g(), g(), g()).cross(d).normalize(); kids.push([p.clone(), d.clone().multiplyScalar(0.85).addScaledVector(side, 0.62 + 0.3 * rnd()), i]); } }
    tube(pts, r, r * 0.22, s, step, ch, depth > 1 ? 4 : depth ? 5 : 8); kids.forEach(([a, e, i]) => grow(a, e, r * (1 - 0.75 * i / n) * (0.42 + 0.2 * rnd()), s + i * step, depth + 1, Math.min(long - i * step, long * (0.30 + 0.34 * rnd())), ch)); };
  for (let k = 0; k < N; k += 1) { const low = 1 - k / 23, a = k * 2.39996 + 0.5, tilt = 0.10 + 1.42 * Math.pow(1 - low, 0.8) + 0.12 * g(), dir = v(Math.cos(a) * Math.sin(tilt) * 1.25, -Math.cos(tilt), Math.sin(a) * Math.sin(tilt) * 0.95); grow(v(Math.cos(a) * 0.035 * (1 - low * 0.6), -0.085 + 0.045 * (1 - low), Math.sin(a) * 0.035 * (1 - low * 0.6)), dir, 0.022 + 0.040 * low ** 1.5, 0, 0, REACH(k), k); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(Nn, 3)); geo.setAttribute("aHow", new THREE.Float32BufferAttribute(H, 4)); geo.setIndex(I); return geo;
}
const REACH = (k) => 5.4 - 0.9 * Math.abs(k / 23 - 0.35) - 0.7 * (k / 23); // how long each main root is in the end

function shoot(THREE) {
  const P = [], Nn = [], H = [], I = [], m = 90, sides = 10, tall = TOP + 0.80; for (let i = 0; i <= m; i += 1) { const u = i / m, x = 0.05 * Math.sin(u * 7.0) * (1 - u) * Math.min(1, u * 6), z = 0.03 * Math.sin(u * 5 + 1) * (1 - u) * Math.min(1, u * 6); for (let k = 0; k < sides; k += 1) { const w = (k / sides) * 6.28319; P.push(x, 0.09 + u * (tall - 0.09), z); Nn.push(Math.cos(w), 0, Math.sin(w)); H.push(u, 0, 0.034 - 0.012 * u, 0); } if (i) for (let k = 0; k < sides; k += 1) { const p = (i - 1) * sides + k, q = (i - 1) * sides + ((k + 1) % sides); I.push(p, p + sides, q, q, p + sides, q + sides); } }
  for (const side of [-1, 1]) { const base = P.length / 3; for (let i = 0; i <= 24; i += 1) for (let j = 0; j <= 10; j += 1) { P.push(0, 0, 0); Nn.push(0, 1, 0); H.push(2 + i / 24, j / 5 - 1, 0, side); if (i < 24 && j < 10) { const a = base + i * 11 + j; I.push(a, a + 11, a + 1, a + 1, a + 11, a + 12); } } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute("normal", new THREE.Float32BufferAttribute(Nn, 3)); geo.setAttribute("aHow", new THREE.Float32BufferAttribute(H, 4)); geo.setIndex(I); return geo;
}

// the map, made ready: what each channel sounds like as light, and how far its root has grown at every moment
function listen(bytes) {
  const S = Math.floor(bytes.length / N), lit = new Float32Array(S * N), grown = new Float32Array(S * N); for (let k = 0; k < N; k += 1) {
    const many = new Uint32Array(256); for (let s = 0; s < S; s += 1) many[bytes[s * N + k]] += 1; let top = 255, seen = 0; while (top > 0 && (seen += many[top]) < S * 0.03) top -= 1;
    let slow = 0, sum = 0; for (let s = 0; s < S; s += 1) { const u = Math.max(0, Math.min(1.1, 1 - (top - bytes[s * N + k]) / 60)), a = u * u; slow += (a - slow) * 0.09; lit[s * N + k] = Math.min(1, 0.30 * a * a + 1.5 * Math.max(0, a - slow)); sum += (0.12 + a) * (0.08 + a) * table(URGE, s / RATE) * ease(s / RATE, WAKE[k], WAKE[k] + 9); grown[s * N + k] = sum; }
    for (let s = 0; s < S; s += 1) grown[s * N + k] = 0.02 + (REACH(k) + 0.1) * (grown[s * N + k] / sum); } return { S, lit, grown };
}

export default {
  name: "The Seed", scale: 1.7, samples: 4, still: 1,
  uniforms: { uGrow: () => new Float32Array(N), uPace: 2, uCrack: 0, uFarOff: 2, uGlow: 0, uDawn: 0, uWake: 0, uBeating: 0, uTurn: 0, uClimb: 0, uEye: (T) => new T.Vector3(0, 0, 2), uSnd: (T) => Object.assign(new T.DataTexture(new Float32Array(COLS * ROWS), COLS, ROWS, T.RedFormat, T.HalfFloatType), { minFilter: T.LinearFilter, magFilter: T.LinearFilter }) },
  build(THREE, scene, U, state) {
    const own = scene.children[0].material.uniforms, snd = own.uSnd.value; snd.image.data = new Uint16Array(COLS * ROWS); state.half = THREE.DataUtils.toHalfFloat; // (half floats: phones can blend between them)
    fetchData(`data/channels/21.bin?v=${V}`, "arrayBuffer").then((b) => { state.map = listen(new Uint8Array(b)); }).catch(() => {});
    fetchData("data/music.json", "json").then((j) => { state.kicks = j.kicks.map((k) => k[0] - START).filter((t) => t > -3 && t < LEN + 8); }).catch(() => {});
    const put = (geo, vertexShader, fragmentShader, order, side) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: own, side: side || THREE.FrontSide, toneMapped: false })); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m; };
    put(new THREE.SphereGeometry(0.105, 96, 72), SEED_VS, SEED_FS, 1); put(roots(THREE), ROOT_VS, ROOT_FS, 2); state.shoot = put(shoot(THREE), STEM_VS, STEM_FS, 3, THREE.DoubleSide);
  },
  frame(own, U, L, sec, state) {
    const t = Math.max(0, L.now === undefined ? U.uProg.value * LEN : L.now - START), live = U.uLive.value, d = own.uSnd.value.image.data, M = state.map, K = state.kicks, h = state.half, far = table(FAR, t), up = table(RISE, t), climb = table(SHOOT, t);
    if (M) { const q = Math.min(M.S - 1.01, t * RATE), a = Math.floor(q), w = q - a, g = own.uGrow.value; for (let k = 0; k < N; k += 1) g[k] = M.grown[a * N + k] * (1 - w) + M.grown[(a + 1) * N + k] * w;
      for (let j = 0; j < ROWS; j += 1) { const x = (t + 0.012 - j / PER) * RATE, i = Math.floor(x), f = x - i; for (let k = 0; k < N; k += 1) d[j * COLS + k] = h(i < 0 || i + 1 >= M.S ? 0 : (M.lit[i * N + k] * (1 - f) + M.lit[(i + 1) * N + k] * f) * (0.35 + 0.65 * live)); } }
    let now = 0; if (K) { let a = 0, b = K.length; while (a < b) { const m = (a + b) >> 1; if (K[m] <= t + 0.05) a = m + 1; else b = m; } for (let j = 0; j < ROWS; j += 1) { const q = t - j / PER; let v = 0; for (let k = a - 1; k >= 0 && q - K[k] < 1; k -= 1) { const w = q - K[k]; if (w > -0.02) v = Math.max(v, Math.min(1, (w + 0.02) / 0.034) * Math.exp(-Math.max(0, w - 0.014) / 0.075)); } if (!j) now = v; d[j * COLS + 24] = h(v * (0.25 + 0.75 * live)); } }
    own.uSnd.value.needsUpdate = true; own.uPace.value = 1.15 * far; own.uFarOff.value = far; own.uClimb.value = climb; own.uWake.value = ease(t, -1, 9); { const k = L.sinceKick ?? 9; state.quiet = (state.quiet ?? 1) + ((k > 0.7 || live < 0.5 ? 1 : 0) - (state.quiet ?? 1)) * Math.min(1, sec * 4); own.uBeating.value = (0.35 + 0.55 * ease(t, 82, 83) + 0.10 * ease(t, 161, 172)) * (1 - state.quiet); } own.uDawn.value = ease(t, 225, 239); state.shoot.visible = climb > 0;
    own.uCrack.value = 0.003 + 0.029 * ease(t, 2, 50) + 0.03 * ease(t, 82.2, 84) + 0.03 * ease(t, 161, 163); own.uGlow.value = 0.22 + (0.95 * now) * (0.25 + 0.75 * live); own.uTurn.value = -0.35 + 0.0036 * t;
    own.uEye.value.set(0, (-0.02 - 0.20 * (far - 1.5)) * (1 - up) + (TOP + 0.02) * up, far);
  },
  fs: /* glsl */ `
uniform float uFarOff, uGlow, uClimb, uDawn, uWake; uniform vec3 uEye;
float earth(vec2 q) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise2(q); q = mat2(1.6, 1.2, -1.2, 1.6) * q + 7.1; a *= 0.62; } return s * 0.86; }
float ridge(float x) { return 0.05 * sin(x * 1.3) + 0.025 * sin(x * 4.1 + 1.0) + 0.05 * noise2(vec2(x * 9.0, 3.0)) + 0.018 * noise2(vec2(x * 40.0, 8.0)) + 0.07 * exp(-x * x * 9.0) * smoothstep(0.62, 0.74, uClimb); } // the ground's edge, pushed up where the shoot comes through
vec3 scene(vec2 p) {
  vec2 w = p * uFarOff / ${FOC.toFixed(2)} / uZoom + uEye.xy; float top = ${TOP.toFixed(2)} + ridge(w.x), px = uFarOff / ${FOC.toFixed(2)} / min(uRes.x, uRes.y), d = length(w * vec2(0.9, 1.0));
  // the earth behind: only where the seed's light reaches it, its grain seen by the light that skims it
  vec2 q = w * 7.0, e = vec2(0.05, 0.0), to = normalize(vec2(-w.x * 0.5, 1.1 - 0.4 * w.y)); float h = earth(q), relief = clamp(((earth(q + e.xy) - h) * to.x + (earth(q + e.yx) - h) * to.y) / e.x, -1.5, 1.5), stone = smoothstep(0.52, 0.66, noise2(q * 0.9 + 4.0) + 0.25 * (h - 0.5));
  float lamp = uWake /  (1.0 + 5.0 * d * d) * exp(-d * 0.7); vec3 c = mix(vec3(0.050, 0.034, 0.030), vec3(0.055, 0.056, 0.075), stone) * (0.35 + 0.9 * h) * (0.02 + clamp(0.42 - 0.55 * relief, 0.0, 1.4) * lamp * (vec3(1.0, 0.52, 0.25) * (0.30 + 1.5 * uGlow)));
  c += vec3(0.0007, 0.0008, 0.0016) * (0.4 + h); float under_ = exp(-max(0.0, top - w.y) * 5.0) * uDawn * uDawn; c += vec3(0.30, 0.10, 0.045) * under_ * (0.3 + 0.9 * h) * exp(-abs(w.x) * 0.6);
  c = c * 1.25; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
  if (uDawn > 0.0 && w.y > top - 2.0 * px) { // the sky it finds: the last light of a day, far mountains, and the sun
    float y = w.y - ${TOP.toFixed(2)}, x = w.x, s = length(vec2(x, y - 1.17)), m = 0.10 + noise2(vec2(x * 0.7 + 3.0, 1.0)) * 0.34 + noise2(vec2(x * 2.3, 5.0)) * 0.11 + noise2(vec2(x * 8.0, 2.0)) * 0.035 + 0.03 * x * x;
    vec3 k = mix(vec3(0.95, 0.27, 0.085), vec3(0.20, 0.045, 0.20), smoothstep(0.1, 1.9, y)); k = mix(k, vec3(0.020, 0.012, 0.065), smoothstep(1.2, 3.2, y)); k += vec3(0.9, 0.34, 0.10) * exp(-s * 2.2); k = mix(k, vec3(4.2, 2.6, 1.15), smoothstep(0.125 + 1.5 * px, 0.125 - 1.5 * px, s));
    k = mix(mix(vec3(0.050, 0.014, 0.035), vec3(0.26, 0.070, 0.055), exp(-max(0.0, y) * 5.0)), k, smoothstep(m - 2.0 * px, m + 2.0 * px, y)); k *= 1.25 * uDawn * uDawn; k = (k * (2.51 * k + 0.03)) / (k * (2.43 * k + 0.59) + 0.14); k = pow(clamp(k, 0.0, 1.0), vec3(1.0 / 2.2));
    float edge = exp(-abs(w.y - top) / (0.006 + 1.2 * px)); c = mix(c, k, smoothstep(top - px, top + px, w.y)) + vec3(0.9, 0.45, 0.2) * edge * 0.55 * uDawn * exp(-abs(x) * 0.5);
  }
  return c;
}`,
};
