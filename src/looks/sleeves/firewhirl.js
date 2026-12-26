import { spectrum } from "../../core/spectrum.js";
import { createFire, BOX } from "./fire-sim.js";
import { growBush, plumes, SIZE } from "./bush.js";

let lib = null; // Three, handed over when the scene is made

// The burning bush (Underhead, "Whirlrain of Fire"; the sleeve is a plain label, so the scene is the
// title): far out in a sand desert at night, under a clear dark sky, a low thorn bush burns and is not consumed.
// It grows straight out of the sand; the fire holds to every branch and streams up off it in threads and
// tongues, gold at the wood and red at the tips, with a trace of blue where the stems leave the ground (as
// in photographs of wood fires); a warm glow stands round it and lies on the flat grainy sand. Embers fly up out of it as from a real fire: thrown, carried on the hot air, cooling red.
// It is seen as an eye sees it, used to the firelight: a star shows only if it outshines the fire's glare
// from where it stands, so close round the fire there are hardly any, farther off the bright ones, and when
// the fire burns low the eye slowly opens and more come out.
// Above the branches the fire forms figures: mirrored left and right, wings, a horned mask, a lotus, a moth, a
// crown, each melting into the next. They are made of the flame's own folded sheets: thin
// bright yellow edges, orange bodies, deep red where they are clear (colours from photographs of fire).
// On the music: each of the 24 channels drives its own tongues, the lows out at the sides, the highs in the
// crown; every kick throws a pair of its tongues out and drives the figure a step into the next one, sends a swell of heat up
// through it and a handful of sparks, and lights the sand; between kicks it hangs and burns;
// the fire runs faster as the track drives. Zoom and Motion are the user's sliders alone.
// The bush is a solid one (bush.js), grown once in the browser and drawn large from the front with its bark and its
// slopes; here the flames round it light it. The stars are the real ones: the naked-eye sky over Sinai on a winter
// evening from the Yale Bright Star Catalogue (data/sky, analysis/stars-bake.py), each in its place, brightness and colour.
// The eye stands back and dead ahead, far enough to have all of the fire in view with room round it.

// a square of sand that repeats: flat, only its grains. Their slopes across and away (r, g), and light
// and dark grains (b)
const TILE = 1.3; // ground units it covers
function makeSand(THREE) {
  const N = 512;
  const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  // smooth noise that repeats every `n` cells across the square
  const noise = (u, v, n, seed) => {
    const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
    const h = (p, q) => hash((((p % n) + n) % n) + seed * 17, (((q % n) + n) % n) + seed * 31);
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b;
  };
  const H = new Float32Array(N * N);
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
    const u = x / N, v = y / N;
    H[y * N + x] = noise(u, v, 128, 5) * 0.0011 + noise(u, v, 256, 6) * 0.0012 + noise(u, v, 24, 7) * 0.0016;
  }
  const px = new Uint8Array(N * N * 4), cell = TILE / N;
  const c = (v) => Math.max(0, Math.min(255, v));
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
    const at = (i, j) => H[((j + N) % N) * N + ((i + N) % N)];
    px.set([c(127.5 + (127 * (at(x + 1, y) - at(x - 1, y))) / (2 * cell)), c(127.5 + (127 * (at(x, y + 1) - at(x, y - 1))) / (2 * cell)), c(255 * (0.35 + 0.65 * hash(x + 0.5, y + 9.1))), 255], (y * N + x) * 4);
  }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 16;
  t.needsUpdate = true;
  return t;
}

// the embers: thrown up out of the crown, carried by the hot air (fast over the fire, slowing above it),
// jostled by it, cooling as they go
const EMBERS = 56;
function throwEmbers(own, U, sec, state, burst) {
  const A = own.uEmA.value, B = own.uEmB.value;
  const list = state.list || (state.list = Array.from({ length: EMBERS }, () => ({ age: 9, life: 1 })));
  const live = U.uLive.value, t = U.uTime.value;
  state.due = (state.due || 0) + sec * live * (3 + 6 * U.uHeat.value + 10 * U.uHats.value) + burst;
  list.forEach((e, i) => {
    e.age += sec;
    if (e.age >= e.life && state.due >= 1) {
      state.due -= 1;
      const r = Math.random;
      Object.assign(e, { age: 0, life: 1.8 + 3.2 * r() ** 1.5, x: (r() - 0.5) * 0.3, y: -0.2 + 0.2 * r(), vx: (r() - 0.5) * 0.12, vy: 0.08 + 0.2 * r(), size: 0.35 + 0.65 * r() ** 2, ph: r() * 40 });
    }
    if (e.age >= e.life) { B[i].set(0, 0, 0, 0); return; }
    const lift = 0.36 * Math.exp(-Math.max(0, e.y + 0.05) * 3.4) * Math.exp(-Math.abs(e.x) * 3) + 0.05;
    const ax = 1.5 * Math.sin(e.y * 23 + t * 1.2 + e.ph) + 1.1 * Math.sin(e.y * 51 - t * 2 + e.ph * 2) - e.x * 0.6 + 0.12;
    e.vx += (ax * 0.3 - e.vx * 1.8) * sec;
    e.vy += (lift - e.vy) * 1.8 * sec;
    e.x += e.vx * sec;
    e.y += e.vy * sec;
    const k = e.age / e.life;
    A[i].set(e.x, e.y, e.x - e.vx * 0.007, e.y - e.vy * 0.007);
    B[i].set(e.size * (1 - 0.5 * k), 1 - k, Math.min(1, e.age * 12) * (1 - k) ** 0.7 * (0.7 + 0.3 * Math.sin(t * (4 + (e.ph % 4)) + e.ph)), 1);
  });
}

// the figures. lobes: where a tongue or wing points (0 straight up, in radians), how wide it is, how long, how
// far it curls; eyes: a dark hollow or a curl beside the axis: across, up, its size, how hard the fire winds round it
const FIGURES = [
  { // wings
    lobes: [[0, 0.2, 0.42, 0], [0.5, 0.17, 0.46, 0.6], [0.98, 0.24, 0.7, 1], [1.4, 0.12, 0.42, 0.6]],
    eyes: [[0.07, 0.25, 0.045, 1.1], [0.2, 0.19, 0.055, -1.2], [0.36, 0.33, 0.1, 1.3], [0.14, 0.42, 0.08, -1.1]],
  },
  { // a horned mask
    lobes: [[0, 0.18, 0.4, 0], [0.42, 0.13, 0.7, -0.9], [0.86, 0.2, 0.5, 0.5], [1.32, 0.14, 0.46, -0.5]],
    eyes: [[0.085, 0.27, 0.05, 1.6], [0.03, 0.16, 0.035, -1], [0.2, 0.42, 0.09, 1.3], [0.27, 0.2, 0.09, -1.4]],
  },
  { // a lotus
    lobes: [[0, 0.15, 0.62, 0], [0.45, 0.14, 0.58, 0.2], [0.88, 0.14, 0.56, 0.3], [1.3, 0.13, 0.52, 0.4]],
    eyes: [[0.12, 0.38, 0.04, 0.8], [0.25, 0.29, 0.04, -0.8], [0.07, 0.24, 0.08, 1.3], [0.3, 0.14, 0.07, -1.2]],
  },
  { // a moth
    lobes: [[0, 0.09, 0.34, 0], [0.7, 0.26, 0.66, -0.5], [0.2, 0.06, 0.55, 1], [1.28, 0.16, 0.56, 0.8]],
    eyes: [[0.24, 0.29, 0.06, 1.7], [0.34, 0.13, 0.045, -1.4], [0.07, 0.18, 0.05, 1.2], [0.14, 0.44, 0.07, 1.3]],
  },
  { // a crown
    lobes: [[0, 0.12, 0.74, 0], [0.32, 0.1, 0.62, 0.5], [0.66, 0.12, 0.54, 0.8], [1.12, 0.2, 0.5, 1]],
    eyes: [[0.055, 0.3, 0.04, -1.3], [0.17, 0.22, 0.045, 1.4], [0.22, 0.4, 0.07, 1.5], [0.33, 0.19, 0.08, 1.4]],
  },
];

// the way there, in the last half minute of the track before (s: seconds from this one's start). Black; the brightest stars
// come out, then the rest; a spark of fire a long way off; the eye goes toward it, slower and slower, and stands before it
// while it still burns low. With the track it rises. far: how many times farther off than at the end
const ss = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const arrive = (s) => ({ night: ss(-31, -19, s), spark: ss(-27, -20, s), far: 1 + 26 * (1 - Math.max(0, Math.min(1, (s + 26) / 25.5))) ** 2.6, full: ss(-1.2, 3.0, s) });

const CELL = 16, GX = 48, GY = 18; // the sky's squares: how many to a unit, across, up

export default {
  name: "Burning Bush",
  scale: 1.3,
  lead: 32, // it begins before its own track, in the dark: see arrive()
  still: 1, // the view itself is set in the shader: all of the fire, with room round it
  uniforms: {
    uFar: 1, uNight: 1, uSpark: 1, uFull: 1,
    uHigh: 1, uFlow: 3, uEye: 1, uGust: 0, uRoar: 0,
    uCh: () => new Float32Array(26),
    uBurst: (THREE) => new THREE.Vector4(),
    uWave: () => new Float32Array([9, 9, 9, 9]),
    uLobe: (THREE) => Array.from({ length: 4 }, () => new THREE.Vector4()),
    uEye2: (THREE) => Array.from({ length: 4 }, () => new THREE.Vector4()),
    uGas: (THREE) => { lib = THREE; return null; },
    uBush: null, uWood: null, uBark: null, uStars: null, uSkyOn: 0,
    uSand: (THREE) => makeSand(THREE),
    uEmA: (THREE) => Array.from({ length: EMBERS }, () => new THREE.Vector4()),
    uEmB: (THREE) => Array.from({ length: EMBERS }, () => new THREE.Vector4()),
  },
  frame(own, U, L, sec, state, renderer) {
    const way = arrive(U.uProg.value * 245); own.uNight.value = way.night; own.uSpark.value = way.spark; own.uFar.value = way.far; own.uFull.value = way.full;
    if (!own.uBush.value) { // the first time: the bush is grown, and the sky fetched
      const b = growBush(lib, renderer); own.uWood.value = b.wood; own.uBark.value = b.bark; own.uBush.value = plumes(lib, b.limbs);
      const none = new lib.DataTexture(new Float32Array(4), 1, 1, lib.RGBAFormat, lib.FloatType); none.needsUpdate = true; own.uStars.value = none;
      fetch(new URL("../../../data/sky/stars.json", import.meta.url).href).then((q) => q.json()).then((list) => { // three stars at most to a square of sky, the brightest first
        const px = new Float32Array(GX * GY * 3 * 4), n = new Uint8Array(GX * GY);
        for (const [x, y, light, bv] of list) { const i = Math.floor((x + 1.5) * CELL), j = Math.floor((y + 0.1) * CELL), k = j * GX + i; if (i < 0 || j < 0 || i >= GX || j >= GY || n[k] > 2) continue; px.set([x, y, light, bv], (n[k] * GY * GX + k) * 4); n[k] += 1; }
        const t = new lib.DataTexture(px, GX, GY * 3, lib.RGBAFormat, lib.FloatType); t.needsUpdate = true; own.uStars.value = t; own.uSkyOn.value = 0.001;
      }).catch(() => {});
    }
    if (own.uSkyOn.value > 0) own.uSkyOn.value = Math.min(1, own.uSkyOn.value + sec * 0.7);
    // how high it burns, eased over seconds, and the fire's own clock, so its pace never lurches
    const goal = (0.9 + 0.3 * U.uHeat.value + 0.12 * U.uBuild.value + 0.12 * U.uDrop.value) * (1 - 0.22 * U.uCalm.value) * (0.72 + 0.28 * U.uLive.value) * (0.42 + 0.58 * way.full);
    state.goal = (state.goal ?? goal) + (goal - (state.goal ?? goal)) * Math.min(1, sec / (way.full < 1 ? 0.5 : 1.5));
    state.high = (state.high ?? goal) + (state.goal - (state.high ?? goal)) * Math.min(1, sec / (way.full < 1 ? 0.5 : 2));
    own.uHigh.value = state.high;
    // each kick: a swell that climbs the figure (four at a time), and the fire drawn faster for a moment
    const w = own.uWave.value, live = U.uLive.value, motion = U.uMotion.value;
    for (let i = 0; i < 4; i += 1) w[i] += sec;
    const kick = L.beat && live > 0.5;
    if (kick) { w[3] = w[2]; w[2] = w[1]; w[1] = w[0]; w[0] = 0; }
    own.uGust.value += ((L.sinceKick == null ? 0 : Math.exp(-L.sinceKick / 0.22)) * live - own.uGust.value) * Math.min(1, sec * 14);
    own.uRoar.value += (U.uBass.value - own.uRoar.value) * Math.min(1, sec * 5);
    own.uFlow.value += sec * (0.34 + live * (0.3 + 0.35 * U.uHeat.value + 0.7 * own.uGust.value)) * motion;
    // the tongues: a channel each, quick to leap and slower to fall
    const ch = own.uCh.value;
    for (let b = 0; b < 24; b += 1) {
      const v = (spectrum.values[b] || 0) * live;
      ch[b] += (v - ch[b]) * Math.min(1, sec * (v > ch[b] ? 13 : 4.5));
    }
    ch[24] = ch[25] = ch[23];
    // the kicks do the transforming: each throws another of the figure's tongues out, and drives the figure an eighth of
    // the way into the next one, where it holds until the next kick; without a kick it only drifts
    const B4 = own.uBurst.value, since = L.sinceKick == null ? 9 : L.sinceKick;
    if (kick) { state.turn = (state.turn || 0) + 1; state.to = (state.to || 0) + 1 / 8; }
    state.to = (state.to || 0) + sec * 0.012 * live;
    state.at = (state.at || 0) + (state.to - (state.at || 0)) * Math.min(1, sec * 9);
    for (let i = 0; i < 4; i += 1) {
      const mine = i === [2, 0, 1, 3][(state.turn || 0) % 4] ? 1 : i === [1, 2, 3, 2][(state.turn || 0) % 4] ? 0.55 : 0.12, goal = mine * Math.exp(-since / 0.3) * live, v = B4.getComponent(i);
      B4.setComponent(i, v + (goal - v) * Math.min(1, sec * (goal > v ? 22 : 7)));
    }
    const k = Math.floor(state.at), m = state.at - k;
    const A = FIGURES[k % FIGURES.length], B = FIGURES[(k + 1) % FIGURES.length];
    for (let i = 0; i < 4; i += 1) {
      own.uLobe.value[i].fromArray(A.lobes[i].map((x, q) => x + (B.lobes[i][q] - x) * m));
      own.uEye2.value[i].fromArray(A.eyes[i].map((x, q) => x + (B.eyes[i][q] - x) * m));
    }
// the fire itself: run on by this frame's time, never by more than it can follow at once
    if (!state.fire) state.fire = createFire(lib, own);
    const pace = sec * (0.55 + live * (0.12 + 0.15 * U.uHeat.value + 1.05 * own.uGust.value)) * motion, puff = own.uGust.value, stand = (0.35 + 0.65 * live) * (0.72 + 0.32 * state.high) * (1 + 0.12 * U.uDrop.value) * (0.5 + 0.5 * way.full);
    let left = state.lit ? Math.min(pace, 0.05) : 1.2; // the first time it is already burning
    state.lit = true;
    while (left > 1e-5) { const d = Math.min(left, 0.024); state.fire.step(renderer, d, puff, stand, 0.8 + 0.4 * own.uRoar.value); left -= d; }
    own.uGas.value = state.fire.gas;
    // the eye opens in the dark slowly, and closes sooner
    const eye = own.uEye.value || 1, want = 0.25 + 0.85 * Math.max(0, state.high - 0.55) / 0.6;
    own.uEye.value = eye + (want - eye) * Math.min(1, sec / (want < eye ? 9 : 4));
    throwEmbers(own, U, sec, state, kick ? (1.5 + 3 * U.uHeat.value) * way.full : 0);
  },
  fs: /* glsl */ `
uniform sampler2D uBush, uSand, uWood, uBark, uStars; uniform float uSkyOn;
uniform float uFar, uNight, uSpark, uFull; // the way there (arrive): how much farther off it is, how far the night has come up, the first of the fire, all of it
uniform float uHigh, uFlow, uEye; // how high it burns; the fire's clock; how far the firelight has closed the eye
uniform vec4 uEmA[${EMBERS}], uEmB[${EMBERS}];
uniform float uGust, uRoar; // the kick's draught; the bass
uniform float uCh[26], uWave[4];
uniform vec4 uLobe[4], uEye2[4]; // the figure standing now
uniform sampler2D uGas; // the burning gas (fire-sim.js): two sheets of it, and its heat
const vec2 S = vec2(${SIZE[0].toFixed(3)}, ${SIZE[1].toFixed(4)});     // the bush's square, in screen units
const vec2 BASE = vec2(0.0, -0.225); // where it stands
const float HZ = -0.075;             // the horizon
const float EYE = 0.16;              // the eye's height over the sand
vec3 blackbody(float t) {
  t = clamp(t, 0.0, 2.0);
  vec3 c = vec3(0.86, 0.17, 0.02) * smoothstep(0.0, 0.34, t);
  c = mix(c, vec3(1.0, 0.44, 0.08), smoothstep(0.2, 0.62, t));
  c = mix(c, vec3(1.0, 0.76, 0.32), smoothstep(0.58, 1.15, t));
  c = mix(c, vec3(1.0, 0.95, 0.82), smoothstep(1.15, 1.8, t));
  return c;
}
// the colours of a flame's sheet by how much burning gas one looks through: clear dark red, orange, amber, yellow
vec3 sheetInk(float t) {
  vec3 c = mix(vec3(0.0), vec3(0.30, 0.035, 0.004), smoothstep(0.0, 0.16, t));
  c = mix(c, vec3(0.95, 0.20, 0.006), smoothstep(0.12, 0.42, t));
  c = mix(c, vec3(1.55, 0.52, 0.015), smoothstep(0.42, 0.95, t));
  c = mix(c, vec3(1.95, 1.05, 0.10), smoothstep(0.90, 1.55, t));
  return mix(c, vec3(2.3, 1.75, 0.62), smoothstep(1.7, 2.8, t));
}
const vec2 ROOT = vec2(0.0, -0.215); // the figures spread out from the bush's foot
// how burning gas looks: brightest in the thin skin where it burns, softly clear within, thinning away outside
float skin(float z) { float a = (z - 0.27) / 0.15; return 0.62 * exp(-a * a) + 0.42 * smoothstep(0.04, 0.5, z) * (1.0 - 0.35 * smoothstep(0.5, 1.0, z)); }
vec3 gasAt(vec2 q) { return texture2D(uGas, vec2(abs(q.x) / ${BOX[0].toFixed(3)}, (q.y - (${BOX[2].toFixed(3)})) / ${BOX[1].toFixed(3)})).rgb; }
// the fire at p, mirrored: how brightly the gas glows there, through three depths of it (what stands nearer is a
// little larger and flows a little apart)
float figure(vec2 p, out float body) {
  body = 0.0;
  if (abs(p.x) > ${(BOX[0] * 0.98).toFixed(3)} || p.y < ${BOX[2].toFixed(3)} || p.y > ${(BOX[2] + BOX[1]).toFixed(3)}) return 0.0;
  vec2 o = vec2(0.0, -0.2), q = p - o, m = vec2(abs(p.x), p.y), side = vec2(p.x < 0.0 ? -1.0 : 1.0, 1.0);
  vec2 w1 = vec2(noise2(m * 13.0 + vec2(4.0, -uFlow * 1.9)), noise2(m * 13.0 + vec2(27.0, -uFlow * 1.9))) - 0.5, w2 = vec2(noise2(m * 11.0 + vec2(61.0, -uFlow * 1.4)), noise2(m * 11.0 + vec2(83.0, -uFlow * 1.4))) - 0.5;
  float away = 0.075 * smoothstep(0.0, 0.3, length(q));
  vec3 a = gasAt(p), b = gasAt(o + q * vec2(1.05, 0.97) + w1 * side * away), c = gasAt(o + q * vec2(0.93, 1.04) + w2 * side * away);
  float glow = skin(a.r) * (0.12 + a.b) + 0.75 * skin(b.g) * (0.12 + b.b) + 0.55 * skin(c.r * 0.5 + c.g * 0.5) * (0.1 + c.b);
  body = sat((a.r + b.g + 0.6 * c.r) * 0.6);
  // each kick is a swell of heat that climbs from the wood to the tips
  float swell = 0.0;
  for (int i = 0; i < 4; i++) { float w = (p.y - BASE.y - 0.06 - uWave[i] * 1.05) / 0.1; swell += exp(-w * w) * smoothstep(0.0, 0.1, uWave[i]) * exp(-uWave[i] * 1.3); }
  float side_ = smoothstep(0.785, 0.62, abs(p.x)) * smoothstep(0.715, 0.60, p.y); // out at the sides it is gone before the computed air ends
  body *= side_;
  return 0.74 * glow * (0.94 + 0.55 * swell) * side_;
}
vec4 bush(vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  vec2 m = smoothstep(0.0, 0.04, uv) * smoothstep(1.0, 0.96, uv);
  return texture2D(uBush, uv) * vec4(1.0, vec3(m.x * m.y));
}
// the plumes; above the drawing they go on thinning
vec2 plume(vec2 uv) {
  float over = max(0.0, uv.y - 0.985);
  vec2 m = vec2(smoothstep(0.0, 0.03, uv.x) * smoothstep(1.0, 0.97, uv.x));
  return texture2D(uBush, vec2(uv.x, clamp(uv.y, 0.004, 0.985))).gb * m * exp(-over / vec2(0.07, 0.24));
}
// a star's colour by its colour index: blue-white through white to amber, as pale as they really look
vec3 starInk(float bv) { return bv < 0.4 ? mix(vec3(0.70, 0.80, 1.0), vec3(0.97, 0.98, 1.0), sat((bv + 0.25) / 0.65)) : mix(vec3(1.0, 0.98, 0.95), vec3(1.0, 0.76, 0.50), sat((bv - 0.4) / 1.3)); }
// the real sky at p. The eye sees light by its logarithm, so faint stars stay visible and bright ones do not swell into
// discs; each shows only by as much as it outshines the glare there. The air near the ground makes them unsteady
vec3 starSky(vec2 p, float px, float blind, float low) {
  const float TOP = ${(GY / CELL - 0.14).toFixed(3)}; if (p.y > TOP) p.y = 2.0 * TOP - p.y; // on a tall screen the sky goes on above the chart
  vec3 c = vec3(0.0); vec2 g = (p + vec2(1.5, 0.1)) * ${CELL.toFixed(1)} - 0.5, i0 = floor(g);
  for (int a = 0; a < 4; a++) {
    vec2 i = i0 + vec2(a & 1, a >> 1); if (i.x < 0.0 || i.y < 0.0 || i.x >= ${GX.toFixed(1)} || i.y >= ${GY.toFixed(1)}) continue;
    for (int k = 0; k < 3; k++) {
      vec4 st = texelFetch(uStars, ivec2(int(i.x), int(i.y) + k * ${GY}), 0); if (st.z <= 0.0) break;
      float seen = pow(st.z, 0.54) * 2.7; seen *= smoothstep(blind * 0.55, blind * 2.2 + 0.03, seen); if (seen < 0.004) continue;
      float d = length(p - st.xy) / px, ph = 40.0 * hash21(st.xy * 91.0), tw = 1.0 + mix(0.05, 0.30, low) * (sin(uTime * (1.3 + 1.9 * hash21(st.xy * 17.0)) + ph) * 0.6 + sin(uTime * 3.7 + ph * 2.0) * 0.4);
      float wide = 0.50 + 0.16 * sqrt(seen); c += starInk(st.w) * tw * (min(seen, 2.2) * exp(-d * d / (2.0 * wide * wide)) + 0.030 * seen * seen * exp(-d / 2.2));
    }
  }
  return c;
}
float dune(float x, float seed) { return noise2(vec2(x + seed, seed)) * 0.7 + noise2(vec2(x * 2.3 + seed, 4.0)) * 0.25; }
vec3 scene(vec2 p) {
  p /= uZoom;
  float far_back = uRes.y > uRes.x ? 1.85 : 1.27; // the whole fire: a narrow screen stands farther back, so its wings are in too
  p = p * far_back + vec2(0.0, 0.205);
  float tm = uTime, H = uHigh * uSpark; vec2 sky_ = p; // the sky stays where it is; whatever stands on the ground is smaller the farther off, about the horizon
  float px0 = far_back / min(uRes.x, uRes.y) / uZoom; p = vec2(0.0, HZ) + (p - vec2(0.0, HZ)) * uFar;
  // a fire this wide breathes about once a second, and shivers a little faster: gentle, never a flash
  float flick = 0.93 + 0.075 * (noise2(vec2(uFlow * 2.2, 1.0)) - 0.5) * 2.0 + 0.035 * (noise2(vec2(uFlow * 6.0, 4.0)) - 0.5) * 2.0;
  float px = px0 * uFar;
  vec2 heart = BASE + vec2(0.0, 0.13);
  float fd = length((p - heart) * vec2(1.0, 0.85));

  // the night: deep blue overhead, paler and greyer toward the ground where one looks through more air
  float up = max(sky_.y - HZ, 0.0), air = exp(-up * 5.5);
  vec3 col = mix(vec3(0.0085, 0.0115, 0.0250), vec3(0.0400, 0.0410, 0.0530), air * air * 0.75 + 0.25 * air);
  col *= 0.9 + 0.2 * noise2(sky_ * vec2(1.6, 3.0) + 7.0);
  col *= uNight * uNight;
  if (sky_.y > HZ) {
    // what the fire's glare hides, from here: nearly all close to it, only the faint ones far off
    float blind = uEye * (0.030 + 1.15 * exp(-fd * 5.2) + 0.16 * exp(-fd * 1.9)) * flick + 0.25 * air * air + 1.6 * (1.0 - uNight) * (1.0 - uNight);
    float low = air, dim = 1.0 - 0.85 * air * air;
    col += starSky(sky_, px0, blind, low) * dim * uSkyOn * sat(uNight * 3.0);
    // and the winter Milky Way through Orion's shoulder, barely there: grains of it, dark lanes in it
    vec2 w = sky_ - vec2(0.02, 0.36); float way = dot(w, vec2(0.93, -0.36)), dust = fbm2(sky_ * vec2(4.0, 3.0) + 3.0), lane = fbm2(sky_ * 9.0 + 11.0);
    col += vec3(0.017, 0.0185, 0.024) * exp(-way * way * 16.0) * (0.35 + 0.9 * dust) * smoothstep(0.72, 0.40, lane * 0.6 + 0.4 * dust) * smoothstep(1.05, 0.35, uEye) * smoothstep(0.35, 0.95, fd) * (1.0 - air) * uNight;
  }
  // clean desert air scatters little: only a close warm breath round the flames, and the eye's own veil
  float aura = (0.3 * exp(-fd * 12.0) + 0.04 * exp(-fd * 4.2)) * H * flick;
  vec3 warm = vec3(1.0, 0.5, 0.19);
  col += warm * aura * 0.8;

  // the desert's edge: long low dunes, one behind another, darker than the sky; the nearest just touched by the fire
  float edge = HZ - 0.004;
  if (sky_.y < HZ + 0.06) {
    float d1 = HZ + 0.004 + 0.034 * pow(dune(sky_.x * 1.1, 3.0), 1.8), d2 = HZ - 0.002 + 0.019 * pow(dune(sky_.x * 1.7 + 4.0, 8.0), 1.6);
    vec3 far_ = vec3(0.0118, 0.0118, 0.0155) * uNight, mid = vec3(0.0092, 0.0088, 0.0108) * uNight + warm * 0.010 * H * flick * exp(-abs(sky_.x) * 1.6) * smoothstep(edge - 0.01, d2, sky_.y);
    col = mix(col, far_ + warm * aura * 0.5, sat((d1 - sky_.y) / (px0 * 1.6) + 0.5));
    col = mix(col, mid + warm * aura * 0.5, sat((d2 - sky_.y) / (px0 * 1.4) + 0.5));
  }
  vec3 near = col;

  // the sand
  if (sky_.y < edge) {
    float z = EYE / (HZ - sky_.y), zb = EYE / (HZ - BASE.y);
    vec2 g = vec2(sky_.x * z, z - (uFar - 1.0) * zb);
    vec4 sd = mix(texture2D(uSand, g * 3.1 / ${TILE.toFixed(2)}), texture2D(uSand, rot(0.7) * g * 1.3 / ${TILE.toFixed(2)}), 0.4); // fine grains among coarser
    // the ground's own slow swells, old footprints of the wind, seen by how they catch the low light
    float e = 0.03; vec2 gs = g * vec2(3.2, 4.6);
    float h0 = noise2(gs) + 0.5 * noise2(gs * 2.3 + 4.0), hx = noise2(gs + vec2(e, 0.0)) + 0.5 * noise2((gs + vec2(e, 0.0)) * 2.3 + 4.0), hy = noise2(gs + vec2(0.0, e)) + 0.5 * noise2((gs + vec2(0.0, e)) * 2.3 + 4.0);
    vec2 swell = vec2(hx - h0, hy - h0) / e * 0.075;
    vec3 n = normalize(vec3((1.0 - 2.0 * sd.r + 0.004) * 0.75 - swell.x, 1.0, (1.0 - 2.0 * sd.g + 0.004) * 0.75 - swell.y));
    // fire a little above the sand, wavering; what its light reaches falls off with distance
    vec3 L = vec3(0.025 * sin(uFlow * 3.1) + 0.015 * sin(uFlow * 7.3), 0.21 + 0.012 * sin(uFlow * 4.3), zb) - vec3(g.x, 0.0, g.y);
    float d2f = dot(L, L);
    L *= inversesqrt(d2f);
    float grain = (0.62 + 0.55 * sd.b) * (0.8 + 0.4 * fbm2(g * 2.3));
    vec3 tone = mix(vec3(0.80, 0.63, 0.46), vec3(0.62, 0.52, 0.42), smoothstep(0.35, 0.7, noise2(g * 5.0 + 2.0))) * grain;
    vec2 away = normalize(vec2(g.x, g.y - zb) + 1e-4);
    float nl = max(0.0, dot(n, L));
    // the branches' shadows, thrown outward and swaying with the flames
    float far = length(vec2(g.x, g.y - zb));
    float rays = noise2(away * 5.0 + vec2(0.3 * sin(uFlow * 1.3), 0.3 * uFlow)) * 0.6 + noise2(away * 12.0 + vec2(9.0 - 0.3 * uFlow, 0.3 * sin(uFlow * 1.7))) * 0.4;
    rays = mix(1.0, 0.84 + 0.26 * smoothstep(0.2, 0.75, rays), smoothstep(0.03, 0.25, far) * smoothstep(1.6, 0.5, far));
    vec3 lit = vec3(1.0, 0.57, 0.27) * nl * rays * H * flick * (0.40 + 0.15 * uRoar + 0.14 * uGust) / (0.085 + d2f * 1.1);
    vec3 night = vec3(0.034, 0.038, 0.058) * (0.45 + 0.55 * max(0.0, dot(n, normalize(vec3(-0.5, 0.75, 0.4))))) * uNight;
    vec3 earth = tone * (lit + night);
    float foot = length(vec2(g.x * 0.8, (g.y - zb) * 1.2));
    earth *= 1.0 - 0.5 * exp(-foot * foot * 160.0); // it stands in the sand
    float bit = hash21(floor(g * 85.0));
    earth += vec3(1.0, 0.27, 0.05) * step(0.95, bit) * exp(-foot * 11.0) * (0.4 + 0.6 * noise2(vec2(uFlow * 0.9, bit * 90.0))) * 0.6; // fallen embers
    col = mix(earth, near, smoothstep(edge - 0.02, edge, sky_.y));
    col += warm * aura * 0.18;
  }

  vec2 uv = (p - BASE) / S + vec2(0.5, 0.035);
  vec4 b0 = bush(uv); vec4 wd = texture2D(uWood, uv), bk = texture2D(uBark, uv); wd *= step(abs(uv.x - 0.5), 0.499) * step(uv.y, 0.999) * smoothstep(0.0, 0.006, uv.y - 0.024 - 0.016 * noise2(vec2(uv.x * 34.0, 3.0)) - 0.010 * exp(-pow((uv.x - 0.5) * 9.0, 2.0))); b0.r = wd.a; // the sand has blown up round its foot
  b0.r *= smoothstep(0.03, 0.05, uv.y + 0.008 * sin(uv.x * 60.0)); // the sand covers its foot
  // the fire: gas burning off every branch. It holds to the wood, streams up in long threads, waves more the
  // higher it climbs, and tears into tongues where it thins
  float fire = 0.0, root = 0.0, body = 0.0;
  if (uv.x > -0.7 && uv.x < 1.7 && uv.y > 0.0 && uv.y < 2.4) {
    float tall = 0.55 + 0.8 * H, rise = uFlow * 1.35;
    // how far over the wood this point stands (0 on it), read from the plume itself
    float d0 = sat(-log(max(plume(uv).y, 0.004)) * 0.2) + 0.35 * max(0.0, uv.y - 0.6);
    float wide = fbm2(vec2(uv.x * 2.6, uv.y * 1.5 - rise * 0.75)) - 0.5;
    float fine = fbm2(vec2(uv.x * 8.0 + wide * 2.0, uv.y * 3.2 - rise * 1.9) + 4.0) - 0.5;
    vec2 su = uv + vec2(wide * 0.42 + fine * 0.16 + (uv.x - 0.5) * 0.16, fine * 0.1) * d0;
    vec2 pl = plume(su);
    float v = max(pow(pl.y, 1.0 / tall) * 0.92, pl.x);
    float n = fbm2(vec2(uv.x * 9.0 + wide * 5.0 * d0, uv.y * 2.3 - rise * 1.55));
    float thread = fbm2(vec2(uv.x * 26.0 + fine * 7.0 * d0, uv.y * 3.4 - rise * 2.4) + 9.0);
    n = sat((n * 0.72 + thread * 0.28 - 0.2) / 0.55);
    fire = smoothstep(0.02, 0.6, v * 1.12 - n * (0.95 - 0.35 * v));
    body = v * (1.25 - 0.95 * thread) * smoothstep(1.35, 0.25, uv.y);
    fire *= min(1.0, H) * smoothstep(0.02, 0.06, uv.y);
    // its root: a thin clear blue only where the stems leave the sand, before the flame turns yellow
    float lick = 0.55 + 0.9 * fbm2(vec2(uv.x * 22.0, uv.y * 6.0 - uFlow * 1.6));
    root = plume(uv).x * smoothstep(0.13 * lick, 0.035, uv.y) * smoothstep(0.02, 0.045, uv.y) * smoothstep(0.24, 0.1, abs(uv.x - 0.5)) * flick;
  }
  // the wood, lit by the very flames round it: how much fire burns in the direction each bit of bark faces, near and farther
  vec3 wood = vec3(0.0); float ahead_ = 0.5;
  if (wd.a > 0.004) {
    vec3 at = wd.rgb / wd.a; bk.rgb /= max(bk.a, 1e-3); ahead_ = at.b; vec2 n = at.rg * 2.0 - 1.0; float nz = sqrt(max(0.0, 1.0 - dot(n, n))), rim = 1.0 - nz;
    float l0 = plume(uv).y, l1 = plume(uv + n * 0.035).y, l2 = plume(uv + n * 0.09).y; vec3 g1 = gasAt(p + n * 0.05 + vec2(0.0, 0.03)), g2 = gasAt(p + n * 0.13 + vec2(0.0, 0.05));
    float near_ = 0.5 * l1 + 0.5 * l2 + 0.8 * g1.b + 0.6 * g2.b, facing = 0.22 + 0.78 * sat(0.45 + 0.75 * n.y + 0.25 * abs(n.x)); // most of it burns above
    float sand_ = sat(-n.y) * exp(-uv.y * 5.0); // and the lit sand gives some back from below
    vec3 bark = mix(vec3(0.21, 0.125, 0.075), vec3(0.46, 0.33, 0.225), bk.r) * (1.0 - 0.72 * bk.g);
    wood = bark * (vec3(1.0, 0.50, 0.17) * near_ * facing * (0.52 + 1.7 * rim * rim) + vec3(1.0, 0.55, 0.26) * 0.75 * sand_) * H * flick * (1.0 + 0.28 * uGust);
    // embers breathe in its cracks, brighter for a moment on the kick; it is never consumed
    float ember = smoothstep(0.30, 0.75, noise2(uv * vec2(13.0, 17.0) + vec2(0.0, -uFlow * 0.22)));
    wood += vec3(1.0, 0.20, 0.018) * smoothstep(0.45, 0.85, bk.g) * ember * bk.b * (0.5 + 0.75 * uGust) * H + vec3(1.0, 0.36, 0.07) * smoothstep(0.10, 0.0, bk.b) * sat(l0 * 1.2) * 0.16 * H;
    wood *= 0.45 + 0.75 * smoothstep(0.25, 0.75, at.b);
  }
  col = col * (1.0 - wd.a) + wood * wd.a;
  vec3 flame = blackbody(fire * (0.42 + 1.15 * body)) * fire * (0.75 + 0.85 * body) * (1.0 - 0.6 * sat(root * 1.4));
  flame += vec3(0.06, 0.2, 0.85) * root * 0.34;
  col = mix(col, vec3(0.0), sat(fire * 1.1) * 0.6 * (1.0 - b0.r)); // the flame hides what stands behind it
  float veil = wd.a * mix(0.62, 0.93, smoothstep(0.3, 0.7, ahead_)); // flames pass in front of the farther branches, thin over the near ones
  flame *= uSpark; col += flame * (1.0 - veil);

  // the figures above the branches: seen through where they are thin, hiding the sky where they are thick
  float mass, hot = figure(p, mass); { vec2 q_ = (p - BASE) * vec2(0.62, 1.0); float low_ = mix(smoothstep(0.17, 0.03, length(q_)), smoothstep(mix(0.17, 2.4, uFull), mix(0.03, 1.4, uFull), length(q_)), step(0.001, uFull)) * mix(0.55, 1.0, uFull) * uSpark; hot *= low_; mass *= low_; } // until the track starts it only licks round the branches
  col = mix(col, vec3(0.0), sat(mass * 0.55) * (1.0 - b0.r));
  col += sheetInk(hot * 1.12) * (1.0 - veil);

  // embers: each one thrown out of the fire, carried up on the hot air, wandering, cooling from gold to red
  if (p.y > BASE.y - 0.02 && abs(p.x) < 0.6) {
    vec3 em = vec3(0.0);
    for (int i = 0; i < ${EMBERS}; i++) {
      vec4 e = uEmB[i];
      vec2 w = p - uEmA[i].zw;
      if (e.z <= 0.0 || dot(w, w) > 0.0012) continue;
      vec2 v = uEmA[i].xy - uEmA[i].zw;
      float d = length(w - v * sat(dot(w, v) / max(1e-8, dot(v, v))));
      float sz = 0.0011 * e.x + px * 0.45;
      em += mix(vec3(1.0, 0.13, 0.015), vec3(1.0, 0.72, 0.3), e.y * e.y) * (exp(-d * d / (sz * sz)) * 1.9 + 0.11 * exp(-d / (sz * 3.2))) * e.z;
    }
    col += em * 0.9;
  }
  // a little smoke above, lit from beneath
  if (p.y > BASE.y + S.y * 0.8 && abs(p.x) < 0.7) {
    float sm = fbm2(vec2(p.x * 3.4, p.y * 2.2 - uFlow * 0.14)) * smoothstep(0.05, 0.3, p.y - BASE.y - S.y * 0.8) * exp(-abs(p.x) * 3.2);
    col = mix(col, col * 0.6 + vec3(0.3, 0.12, 0.035) * 0.05 * H, smoothstep(0.5, 0.9, sm) * 0.2);
  }
  return aces(col * 1.12);
}
`,
};
