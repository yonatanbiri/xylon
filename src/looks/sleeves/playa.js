import { PRELUDE } from "../sleeves.js";
import { spectrum } from "../../core/spectrum.js";
import { SUN, arches, journey } from "./sun.js";

// The valley (Elixir, "Four Dimensional"; the sleeve's desert sunset): we race, level and smooth, down the middle of a
// great desert valley at dusk, over a flat stony floor, between two ranges of mountains, toward the last light at its end.
// The sky is a desert dusk's: clear layers of colour (apricot, rose and turquoise, then gold and violet, then ember and
// indigo) with long thin bands of high cloud lying level across it. The sun is far off, small and solid, low in the haze.
// The mountains are real: the Eilat mountains on the right and Edom's on the left, from public elevation data
// (data/desert, analysis/desert-bake.py), red sandstone in level beds over pale granite, cut by gullies running down every
// slope, their shadows worked out over the land itself; farther ranges stand paler and bluer in the dust. The ground is two
// scanned desert floors. The light goes from gold to ember, and from the middle
// of the track on the sun grows until it stands huge behind the mountains, we lift off the valley and fall into it, and for the last
// twenty-five seconds fly close over its surface, under its arches (sun.js).
// On the music: the cloud bands are the spectrum, the lows nearest the horizon; the same channels warm
// the slopes; each kick warms the light and pulls us on faster. Nothing here shakes, swells or zooms.

const CW = 768, CH = 1088, STEP = 40, LIFT = 2.35; // the elevation strip (points across, along; metres apart), and how much it is heightened
const START = 2600, RUN = 250000, LENGTH = 251; // where on the valley the track begins, how far it takes us (metres), and the track's length
const ROAD = 22; // the middle of the valley, in points right of the strip's middle
const TILE = CH * STEP, SEE = 30000; // the valley runs on past the survey's end as its own mirror image, so it never stops; how far we see

// shared by the picture and the mountains
const COMMON = /* glsl */ `
uniform float uCh[24], uFlow, uGo, uAlong, uGlowK, uWave[4];
// each kick sends a swell of the sun's light out along the valley toward us: over the floor and up both ranges. far: metres ahead, on a log scale
float swell(float far) { float s = 0.0, l = log(far + 6.0); for (int i = 0; i < 4; i++) { float w = (l - (10.2 - uWave[i] * 9.0)) / 0.62; s += exp(-w * w) * exp(-uWave[i] * 1.1); } return s * uLive; }
uniform float uHor, uEyeH, uMood;
#define HOR uHor
#define EYE uEyeH
const float FOC = 1.6; // the horizon, the eye's height over the ground, the lens
float bandAt(float t) { float x = clamp(t, 0.0, 1.0) * 23.0; int i = int(min(22.0, floor(x))); return mix(uCh[i], uCh[i + 1], x - float(i)); }
vec3 mood(vec3 a, vec3 b, vec3 c) { float t = uMood * 2.0; return t < 1.0 ? mix(a, b, smoothstep(0.0, 1.0, t)) : mix(b, c, smoothstep(1.0, 2.0, t)); }
vec3 hazeCol() { return mood(vec3(0.98, 0.72, 0.52), vec3(0.93, 0.50, 0.46), vec3(0.62, 0.26, 0.42)); }
vec3 sunCol() { return mood(vec3(1.0, 0.70, 0.36), vec3(1.0, 0.52, 0.22), vec3(1.0, 0.34, 0.15)); }
float sunY() { return HOR + mix(0.075, 0.02, smoothstep(0.0, 0.97, uMood)); }
`;

const VS = /* glsl */ `
uniform vec2 uTile; // where this stretch of the valley starts, and which way it runs
varying vec3 vW;
varying float vFar;
void main() {
  vec3 at = vec3(position.xy, uTile.x + uTile.y * position.z), r = vec3(at.x, at.y * ${LIFT.toFixed(2)}, at.z - uAlong);
  r.y = r.y * smoothstep(${SEE.toFixed(1)}, 17000.0, r.z) - EYE; // far ranges come up over the horizon
  vW = at; vFar = length(r);
  float w = r.z, m = min(uRes.x, uRes.y); // behind us w is negative, and the card cuts it away cleanly
  vec2 q = vec2(r.x, r.y) * FOC * uZoom + vec2(0.0, HOR) * w;
  gl_Position = vec4(q * m / uRes, 1.02 * w - 606.0, w);
}`;

const ROCK_FS = /* glsl */ `
varying vec3 vW;
varying float vFar;
uniform sampler2D uForm;
uniform vec2 uTile;
void main() {
  vec4 f = texture2D(uForm, vec2(vW.x / ${(CW * STEP).toFixed(1)} + ${(0.5 + 22 / 768).toFixed(5)}, (vW.z - uTile.x) * uTile.y / ${TILE.toFixed(1)}));
  vec3 n0 = vec3(f.r * 2.0 - 1.0, 0.0, (f.g * 2.0 - 1.0) * uTile.y);
  float steep = clamp(length(n0.xz), 0.0, 1.0), near = smoothstep(21000.0, 5000.0, vFar), h = vW.y;
  // water cut it: gullies run down each slope, big ones and small, sharp at the bottom, and the rock stands out between them in ribs
  vec2 q = vW.xz + 60.0 * (vec2(noise2(vW.xz / 300.0), noise2(vW.xz / 300.0 + 9.0)) - 0.5);
  float e = 6.0, wx = smoothstep(0.30, 0.70, n0.x * n0.x / max(1e-4, dot(n0.xz, n0.xz))), cut = smoothstep(0.10, 0.45, steep);
  #define GUL(c) (abs(noise2(vec2((c) / 210.0, h / 520.0 + 3.0)) * 2.0 - 1.0) * 0.55 + abs(noise2(vec2((c) / 76.0, h / 260.0 + 11.0)) * 2.0 - 1.0) * 0.30 * near + abs(noise2(vec2((c) / 29.0, h / 120.0 + 5.0)) * 2.0 - 1.0) * 0.15 * near)
  float gz = GUL(q.y), gx = GUL(q.x + 700.0), g0 = mix(gx, gz, wx); // those running down across the valley, and those running along it
  vec3 n = vec3(n0.x * 1.12, 0.0, n0.z * 1.12); vec2 pull = vec2((GUL(q.x + 700.0 + e) - gx) * (1.0 - wx), (GUL(q.y + e) - gz) * wx) / e * 40.0; n.xz -= clamp(pull, vec2(-0.9), vec2(0.9)) * cut * 0.55;
  // beds of rock, level everywhere: hard ones stand out as small cliffs with a dark line under them, soft ones slope back
  float dip = h + 26.0 * noise2(vW.xz / 1900.0) + 5.0 * noise2(q / 120.0), bed = noise2(vec2(dip / 34.0, 1.0)) * 0.6 + noise2(vec2(dip / 11.0, 7.0)) * 0.4 * near, ledge = smoothstep(0.50, 0.62, bed);
  n.y = sqrt(max(0.05, 1.0 - min(0.95, dot(n.xz, n.xz)))) * mix(1.12, 0.72, ledge * cut);
  n.xz += (vec2(noise2(q / 27.0 + 9.0), noise2(q / 27.0 + 31.0)) - 0.5) * 0.26 * near;
  n = normalize(n);
  // deep red sandstone in the high beds, ochre and pale granite below, dark old rock in places, pale scree in the gullies' feet
  float big = noise2(vW.xz / 2600.0 + 3.0) * 0.6 + noise2(vW.xz / 900.0) * 0.4;
  vec3 rock = mix(vec3(0.80, 0.50, 0.32), vec3(0.56, 0.155, 0.075), smoothstep(0.34, 0.58, big + 0.10 * (bed - 0.5)));
  rock = mix(rock, vec3(0.90, 0.62, 0.42), smoothstep(0.55, 0.30, bed) * 0.35);
  rock = mix(rock, vec3(0.27, 0.095, 0.085), smoothstep(0.62, 0.85, noise2(vW.xz / 1500.0 + 40.0)) * 0.7);
  rock *= 0.70 + 0.34 * ledge + 0.36 * (noise2(q / 14.0) - 0.5) * near;
  rock = mix(rock, vec3(0.74, 0.48, 0.34), smoothstep(0.26, 0.05, g0) * cut * 0.38 + smoothstep(0.22, 0.05, steep) * 0.5);
  // the light stands low between the ranges, so what faces the valley is lit; the rest lies in the sky's violet
  vec3 L = normalize(vec3(-vW.x / (abs(vW.x) + 1500.0) * 0.95, 0.34, 0.42));
  float shade = smoothstep(0.15, 0.85, f.a) * (0.55 + 0.45 * smoothstep(0.04, 0.30, g0)), nl = max(0.0, dot(n, L)) * shade, a = atan(vW.x, max(vW.z - uAlong, 1.0));
  float play = bandAt(0.08 + abs(a) * 0.95);
  vec3 sky = mood(vec3(0.34, 0.38, 0.60), vec3(0.36, 0.20, 0.52), vec3(0.17, 0.11, 0.38));
  vec3 c = rock * (sunCol() * smoothstep(0.03, 0.95, nl) * (1.60 + 0.75 * play + 1.7 * swell(vFar)) * mix(1.0, 0.66, uMood) + sky * (0.16 + 0.50 * f.b) * (0.55 + 0.45 * n.y));
  c *= 0.50 + 0.56 * f.b;
  // the air: every range farther off is paler and bluer, and the dust lies thick along their feet
  float air = 1.0 - exp(-vFar / 26000.0 - vFar / 15000.0 * exp(-h / 230.0));
  vec3 dusk = mix(hazeCol() * 0.80, sky * 1.45, smoothstep(0.0, 0.55, abs(a)) * 0.72);
  c = mix(c, dusk + sunCol() * 0.26 * exp(-abs(a) * 5.0), clamp(air + 0.45 * smoothstep(80.0, 0.0, h), 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
}`;

export default {
  name: "The Valley",
  scale: 1.2,
  samples: 4,
  still: 1,
  uniforms: {
    uCh: () => new Float32Array(24), uWave: () => new Float32Array([9, 9, 9, 9]), uFlow: 0, uGo: 0, uPace: 0, uAlong: START, uGlowK: 0,
    uNear: null, uNearN: null, uWide: null, uSun: null, uHor: -0.15, uEyeH: 1.75, uMood: 0, uHere: 0, uLow: 0, uSpace: 0, uSunT: 0, uAt: (T) => new T.Vector3(0, 0, 30), uFore: (T) => new T.Vector3(0, 0, -1), uUp: (T) => new T.Vector3(0, 1, 0),
  },
  build(THREE, scene, U, state) {
    const own = scene.children[0].material.uniforms, at = (f) => new URL(`../../../data/desert/${f}`, import.meta.url).href;
    const pic = (f) => { const t = new THREE.TextureLoader().load(at(f)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.colorSpace = THREE.NoColorSpace; return t; };
    own.uNear.value = pic("near.jpg"); own.uNearN.value = pic("near-n.jpg"); own.uWide.value = pic("wide.jpg"); own.uSun.value = pic("../sun/sun.jpg"); own.uSun.value.wrapS = own.uSun.value.wrapT = THREE.ClampToEdgeWrapping;
    state.arches = arches(THREE, PRELUDE.replace("varying vec2 vUv;", "") + COMMON, { ...U, ...own }, scene);
    const pause = () => new Promise((r) => setTimeout(r, 0));
    (async () => {
      const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = at("heights.png"); });
      const cv = document.createElement("canvas"); cv.width = CW; cv.height = CH;
      const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0);
      const px = g.getImageData(0, 0, CW, CH).data, H = new Float32Array(CW * CH);
      for (let i = 0; i < CW * CH; i += 1) {
        const w = Math.abs((i % CW) - CW / 2 + 0.5 - ROAD) * STEP, k = Math.max(0, Math.min(1, (w - 1100) / 2700));
        H[i] = ((px[i * 4] * 256 + px[i * 4 + 1]) / 20) * k * k * (3 - 2 * k); // the way ahead is kept clear and level
      }
      await pause();
      // the slope of every point, and how open it is to the sky (against the land round it)
      const F = new Uint8Array(CW * CH * 4), at2 = (x, y) => H[Math.max(0, Math.min(CH - 1, y)) * CW + Math.max(0, Math.min(CW - 1, x))];
      const mid = CW / 2 + ROAD, UP = 0.40; // the light comes low from over the valley, a little from ahead: how much it rises for each metre across
      for (let y = 0; y < CH; y += 1) {
        for (let x = 0; x < CW; x += 1) {
          const h = at2(x, y), sx = ((at2(x - 1, y) - at2(x + 1, y)) * LIFT) / (2 * STEP), sz = ((at2(x, y - 1) - at2(x, y + 1)) * LIFT) / (2 * STEP), l = Math.hypot(sx, 1, sz);
          let o = 0;
          for (const [dx, dy, r] of [[3, 0, 3], [-3, 0, 3], [0, 3, 3], [0, -3, 3], [6, 6, 8.5], [-6, 6, 8.5], [6, -6, 8.5], [-6, -6, 8.5]]) o += Math.max(0, (at2(x + dx, y + dy) - h) / (r * STEP));
          F.set([127.5 + (127 * sx) / l, 127.5 + (127 * sz) / l, 255 * Math.max(0, 1 - o * 0.32), 255], (y * CW + x) * 4);
          // its shadow: what stands between it and the light
          const to = x > mid ? -1 : 1; let dark = 0;
          for (let k = 1, d = 1; k < 13 && Math.abs(x + to * d - mid) > 20; k += 1, d += 1 + (k >> 2)) dark = Math.max(dark, ((at2(x + to * d, y + Math.round(d * 0.42)) - h) * LIFT) / (d * STEP * 1.085) - UP);
          F[(y * CW + x) * 4 + 3] = 255 * (1 - Math.max(0, Math.min(1, dark / 0.13 + 0.25)));
        }
        if (y % 90 === 89) await pause();
      }
      const form = new THREE.DataTexture(F, CW, CH, THREE.RGBAFormat, THREE.UnsignedByteType);
      form.minFilter = THREE.LinearMipmapLinearFilter; form.magFilter = THREE.LinearFilter; form.generateMipmaps = true; form.anisotropy = 4; form.needsUpdate = true;
      // the mountains alone: the level floor is left to the picture. Rows from near to far, so those behind us are never drawn
      const P = new Float32Array(CW * CH * 3), X = new Uint32Array((CW - 1) * (CH - 1) * 6), rows = new Uint32Array(CH);
      let n = 0;
      for (let y = 0; y < CH; y += 1) {
        for (let x = 0; x < CW; x += 1) P.set([(x - CW / 2 + 0.5 - ROAD) * STEP, Math.max(0, H[y * CW + x] - 14), (y / (CH - 1)) * TILE], (y * CW + x) * 3);
        rows[y] = n;
        if (y < CH - 1) for (let x = 0; x < CW - 1; x += 1) {
          const a = y * CW + x, b = a + 1, c = a + CW, d = c + 1;
          if (Math.max(H[a], H[b], H[c], H[d]) <= 14) continue;
          X[n] = a; X[n + 1] = b; X[n + 2] = c; X[n + 3] = b; X[n + 4] = d; X[n + 5] = c; n += 6;
        }
        if (y % 180 === 179) await pause();
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(P, 3));
      geo.setIndex(new THREE.BufferAttribute(X.slice(0, n), 1));
      const HEAD = PRELUDE.replace("varying vec2 vUv;", "");
      state.stretches = [0, 1].map(() => { // the stretch we are in, and the one after it
        const g = new THREE.BufferGeometry(), uTile = { value: new THREE.Vector2(0, 1) };
        g.setAttribute("position", geo.attributes.position); g.setIndex(geo.index);
        const mat = new THREE.ShaderMaterial({ uniforms: { ...U, uCh: own.uCh, uFlow: own.uFlow, uGo: own.uGo, uAlong: own.uAlong, uGlowK: own.uGlowK, uWave: own.uWave, uHor: own.uHor, uEyeH: own.uEyeH, uMood: own.uMood, uForm: { value: form }, uTile }, vertexShader: HEAD + COMMON + VS, fragmentShader: HEAD + COMMON + ROCK_FS, side: THREE.DoubleSide, toneMapped: false });
        const mesh = new THREE.Mesh(g, mat);
        mesh.frustumCulled = false; mesh.renderOrder = 1; mesh.visible = false;
        scene.add(mesh);
        return { g, mesh, uTile };
      });
      rows[CH - 1] = n;
      state.rows = rows;
    })().catch(() => {});
  },
  frame(own, U, L, sec, state) {
    const live = U.uLive.value, ch = own.uCh.value, beatLen = Math.max(0.25, L.beatLen || 0.43);
    for (let b = 0; b < 24; b += 1) { const v = (spectrum.values[b] || 0) * live; ch[b] += (v - ch[b]) * Math.min(1, sec * (v > ch[b] ? 9 : 3)); }
    // the sky streams with the beat: a little faster off each kick, never back, never a jolt
    const kick = (L.sinceKick == null ? 0 : Math.exp(-L.sinceKick / 0.28)) * live;
    state.kick = (state.kick || 0) + (kick - (state.kick || 0)) * Math.min(1, sec * 12);
    own.uGlowK.value = state.kick;
    const w = own.uWave.value; for (let i = 0; i < 4; i += 1) w[i] += sec * (0.05 + 0.95 * live);
    if (L.beat && live > 0.5) { w[3] = w[2]; w[2] = w[1]; w[1] = w[0]; w[0] = 0; }
    own.uFlow.value += ((sec / beatLen) * 0.036 * (0.35 + 1.5 * state.kick) * live + sec * 0.006) * U.uMotion.value;
    // the race: level, at one pace; the valley keeps to the track's own time
    own.uPace.value = (0.5 + (64 + 90 * state.kick) * live) * U.uMotion.value;
    own.uGo.value += sec * own.uPace.value;
    const goal = START + RUN * U.uProg.value, now = own.uAlong.value;
    own.uAlong.value = Math.abs(goal - now) > 4000 ? goal : now + sec * live * (RUN / LENGTH) + (goal - now) * Math.min(1, sec * 0.5);
    // where the journey stands, by the track's own clock (held to it gently, so no frame can jump)
    const clock = U.uProg.value * LENGTH; state.t = state.t === undefined || Math.abs(clock - state.t) > 1 ? clock : state.t + sec * live + (clock - state.t) * Math.min(1, sec * 0.8);
    const j = journey(state.t), c = Math.cos(j.phi), s = Math.sin(j.phi), ct = Math.cos(j.tilt), st = Math.sin(j.tilt); own.uMood.value = Math.min(1, state.t / 150);
    own.uHor.value = j.hor; own.uEyeH.value = j.high; own.uHere.value = j.here; own.uLow.value = j.low; own.uSpace.value = j.space; own.uSunT.value += sec * (0.05 + 0.95 * live) * (0.5 + 0.35 * state.kick);
    own.uAt.value.set(0, s * j.far, c * j.far); own.uFore.value.set(0, -ct * s + st * c, -ct * c - st * s); own.uUp.value.set(0, st * s + ct * c, st * c - ct * s); if (state.arches) state.arches.visible = j.low > 0.01;
    (state.stretches || []).forEach(({ g, mesh, uTile }, i) => {
      const k = Math.floor(own.uAlong.value / TILE) + i, back = k % 2 === 1, a = Math.max(0, Math.floor((own.uAlong.value - k * TILE) / STEP) + 4), b = Math.min(CH - 1, Math.ceil((own.uAlong.value + SEE - k * TILE) / STEP));
      mesh.visible = b > a && own.uHor.value > -3.4;
      if (b <= a) return;
      uTile.value.set((back ? k + 1 : k) * TILE, back ? -1 : 1);
      const from = back ? CH - 1 - b : a, to = back ? CH - 1 - a : b;
      g.setDrawRange(state.rows[from], state.rows[to] - state.rows[from]);
    });
  },
  fs: `${COMMON}${SUN}${/* glsl */ `
uniform sampler2D uNear, uNearN, uWide;
uniform float uPace;
// a stone passing this fast is drawn along its way for a third of a frame, as a camera sees it, so the floor streams and never flickers
vec3 floorAt(sampler2D s, vec2 g, mat2 m, float size) { vec2 gx = dFdx(g), gy = dFdy(g); gy.y += sign(gy.y + 1e-6) * uPace / 60.0 * 0.30; return textureGrad(s, m * g / size, m * gx / size, m * gy / size).rgb; }
// a desert dusk: clear layers of colour, one melting into the next, darker overhead
vec3 layers(float y) {
  vec3 low = mood(vec3(1.0, 0.62, 0.28), vec3(1.0, 0.50, 0.20), vec3(1.0, 0.32, 0.13)), mid = mood(vec3(0.97, 0.42, 0.36), vec3(0.92, 0.24, 0.38), vec3(0.64, 0.12, 0.34));
  vec3 high = mood(vec3(0.22, 0.42, 0.56), vec3(0.36, 0.17, 0.52), vec3(0.13, 0.09, 0.38)), top = mood(vec3(0.045, 0.20, 0.37), vec3(0.09, 0.07, 0.32), vec3(0.025, 0.03, 0.16));
  vec3 c = mix(low, mid, smoothstep(0.0, 0.40, y)); c = mix(c, high, smoothstep(0.24, 0.80, y)); return mix(c, top, smoothstep(0.62, 1.30, y));
}
vec3 heaven(vec2 p) {
  float y = max(p.y - HOR, 0.0), hgt = sat(y / 1.15); vec3 c = layers(y) * (0.90 + 0.12 * uPad), sc = sunCol();
  // long thin bands of high cloud, level, seen in perspective (closer together and thinner toward the horizon), sliding past
  // as we go; each height plays its channel: its underside lights
  float d = 1.0 / (y + 0.16); vec2 q = vec2(p.x * d * 0.55, d * 2.1 + uFlow * 1.6), w = vec2(noise2(q * 0.9 + uTime * 0.006), noise2(q * 0.9 + 7.0)) - 0.5;
  float n = fbm2(vec2(q.x * 0.75 + w.x * 0.9, q.y * 2.6 + w.y * 1.1)), n2 = fbm2(vec2(q.x * 2.4 + 5.0 + w.y, q.y * 8.5 + w.x * 1.5)), n3 = fbm2(vec2(q.x * 7.0, q.y * 24.0) + w * 3.0);
  float band = bandAt(0.10 + 0.86 * hgt + 0.05 * (noise2(vec2(p.x * 1.2, q.y)) - 0.5)), cl = smoothstep(0.50, 0.74, n * 0.62 + n2 * 0.27 + n3 * 0.11), thin = smoothstep(0.02, 0.16, y) * smoothstep(1.35, 0.55, y);
  float under = sat(0.55 + 3.0 * (n - 0.18 - 0.62 * noise2(vec2(q.x * 0.75 + w.x * 0.9, q.y * 2.6 + w.y * 1.1 - 0.22))));
  vec3 lit = mix(sc, mood(vec3(1.0, 0.52, 0.42), vec3(1.0, 0.34, 0.34), vec3(0.90, 0.17, 0.24)), smoothstep(0.1, 0.8, hgt)), dim = layers(y + 0.18) * 0.72;
  c = mix(c, mix(dim, lit * (0.86 + 0.5 * band), under * (0.35 + 0.65 * band)), cl * thin * (0.42 + 0.45 * band));
  c += lit * pow(cl, 3.0) * under * thin * band * 0.22;
  // the sun's glow in the haze, round where it stands
  float sy = sunY() + 0.012, glow = 0.0;
  vec2 s = p - vec2(0.0, sy); float sr = length(s * vec2(0.62, 1.0));
  glow = exp(-sr / 0.050) * 0.55 + exp(-sr / 0.19) * (0.30 + 0.42 * uGlowK) + exp(-sr / 0.62) * 0.18 + exp(-y / 0.030) * exp(-abs(p.x) / 0.8) * 0.34;
  c = mix(c, hazeCol(), exp(-y * 11.0) * 0.55);
  c += sc * glow * (1.0 + 0.25 * uDrop);
  return c;
}
vec3 ground(vec2 p) {
  float dy = HOR - p.y, t = EYE / max(dy, 1e-4);
  vec2 g = vec2(p.x * t, FOC * t);
  float far = g.y;
  g.y += uGo;
  // the scanned floors at three sizes, turned against one another so no pattern shows
  vec3 a = floorAt(uNear, g, mat2(1.0), 2.7), b = floorAt(uNear, g, rot(0.8), 8.3), w = floorAt(uWide, g, rot(0.35), 41.0), w2 = floorAt(uWide, g, rot(1.9), 230.0);
  vec3 alb = mix(a, b, 0.42 + 0.2 * smoothstep(8.0, 30.0, far)) * 1.25;
  alb *= 0.45 + 1.15 * dot(w, vec3(0.45)) + 0.55 * dot(w2, vec3(0.45));
  alb = mix(vec3(dot(alb, vec3(0.35, 0.45, 0.2))), alb, 0.9) * vec3(0.92, 0.80, 0.72); // the red earth of these mountains
  // long bands of darker and paler ground far out across the valley
  // dark patches of old stones and thorn, and pale washes, rushing up at us: what tells the eye how fast it goes
  const float run = 2.0; vec2 pg = vec2(g.x, g.y / run); float pat = smoothstep(0.60, 0.74, noise2(pg / vec2(1.5, 2.3)) * 0.62 + 0.38 * noise2(pg / vec2(0.5, 0.9) + 4.0)), wash = smoothstep(0.52, 0.80, noise2(pg / vec2(16.0, 21.0) + 8.0)), keep_ = smoothstep(190.0, 40.0, far);
  alb *= 1.0 - 0.46 * pat * keep_ * smoothstep(3.5, 9.0, far); alb *= 1.0 + 0.45 * wash * keep_;
  float bands = noise2(vec2(g.x / 900.0, far / 95.0 + uAlong / 900.0)) * 0.6 + noise2(vec2(g.x / 260.0 + 4.0, far / 30.0 + uAlong / 300.0)) * 0.4;
  alb *= mix(1.0, 0.62 + 0.75 * bands, smoothstep(12.0, 160.0, far));
  // the low sun ahead rakes across every stone
  vec2 m = (floorAt(uNearN, g, mat2(1.0), 2.7).rg - 0.5) * 2.0, m2 = (floorAt(uNearN, g, rot(0.8), 8.3).rg - 0.5) * 2.0;
  m = m + (m2 * rot(0.8)) * 0.7;
  vec3 n = normalize(vec3(m.x * 0.75, 1.0, m.y * 0.75)), L = normalize(vec3(-p.x * 0.8, 0.30, 1.0));
  float nl = max(0.0, dot(n, L)) / 0.30, toward = exp(-abs(p.x) / (0.16 + dy * 0.9));
  vec3 sky = mood(vec3(0.62, 0.50, 0.70), vec3(0.52, 0.30, 0.58), vec3(0.28, 0.15, 0.44));
  vec3 c = alb * (mix(sky, vec3(dot(sky, vec3(0.333))), 0.35) * 0.72 + mix(sunCol(), vec3(1.0, 0.80, 0.58), 0.45) * min(nl, 2.4) * (0.24 + 0.54 * toward + (0.34 + 0.95 * toward) * swell(far)) * mix(1.0, 0.55, uMood));
  // toward the horizon the air takes it
  vec3 dusk = mix(hazeCol() * 0.86, sky * 0.95, smoothstep(0.1, 1.2, abs(p.x)) * 0.6) + sunCol() * 0.30 * exp(-abs(p.x) * 3.0);
  c = mix(c, dusk, 1.0 - exp(-far / 1100.0));
  return c * (1.0 - 0.45 * smoothstep(0.1, 0.95, dy));
}
vec3 scene(vec2 p0) {
  vec2 s = vec2(0.0, HOR), p = s + (p0 * 2.0 - s) / uZoom;
  float px = 2.0 / min(uRes.x, uRes.y) / uZoom, over = sat((p.y - HOR) / px + 0.5);
  if (over <= 0.0) return ground(p);
  vec2 up_ = vec2(p.x, max(p.y, HOR)); vec3 c = uSpace < 1.0 ? heaven(up_) : vec3(0.0); c = mix(c, vec3(0.020, 0.003, 0.002), uSpace);
  if (uHere > 0.0) { // the sun, veiled where it stands low in the valley's air
    vec4 s = sunAt(up_); float veil = (1.0 - uSpace) * smoothstep(18.0, 5.0, length(uAt)) * (0.10 + 0.62 * exp(-(up_.y - HOR) * 5.0)); c = c * (1.0 - s.a * uHere) + mix(s.rgb, hazeCol() * mix(0.4, 1.0, s.a) * max(s.r, s.a * 0.7), veil) * uHere;
  }
  return over >= 1.0 ? c : mix(ground(vec2(p.x, HOR - px * 0.5)), c, over);
}
`}`,
};
