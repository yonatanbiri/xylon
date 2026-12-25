import { PRELUDE } from "../sleeves.js";
import { spectrum } from "../../core/spectrum.js";

// The valley (Elixir, "Four Dimensional"; the sleeve's desert sunset): we race, level and smooth, down the middle of a
// great desert valley at sundown, over a flat stony floor, between two ranges of far mountains, toward the sun going
// down over the water at its end. Its sky is of the family of Vertigo's (canopy-v2.js), in this sleeve's fire, crimson and violet.
// The mountains are real: the Eilat mountains on the right and Edom's on the left, from public elevation data
// (data/desert, analysis/desert-bake.py), red sandstone over pale granite, lit from the valley's end. The ground is two
// scanned desert floors. Through the track the sun sinks into the water and the light goes from gold to ember.
// On the music: the streaks of the sky are the spectrum, the lows above the sun and the highs out at the sides, and the
// same channels warm the slopes beneath them; the lead lights the crimson, the hats the high cloud, each kick warms
// the sun's glow, the sky streams with the beat. Nothing here shakes, swells or zooms.

const CW = 768, CH = 1088, STEP = 40, LIFT = 1.95; // the elevation strip (points across, along; metres apart), and how much it is heightened
const START = 2600, RUN = 115000, LENGTH = 251; // where on the valley the track begins, how far it takes us (metres), and the track's length
const ROAD = 22; // the middle of the valley, in points right of the strip's middle
const TILE = CH * STEP, SEE = 30000; // the valley runs on past the survey's end as its own mirror image, so it never stops; how far we see

// shared by the picture and the mountains
const COMMON = /* glsl */ `
uniform float uCh[24], uFlow, uGo, uAlong, uGlowK;
const float HOR = -0.15, FOC = 1.6, EYE = 1.75; // the horizon, the lens, the eye's height over the ground
float bandAt(float t) { float x = clamp(t, 0.0, 1.0) * 23.0; int i = int(min(22.0, floor(x))); return mix(uCh[i], uCh[i + 1], x - float(i)); }
vec3 mood(vec3 a, vec3 b, vec3 c) { float t = uProg * 2.0; return t < 1.0 ? mix(a, b, smoothstep(0.0, 1.0, t)) : mix(b, c, smoothstep(1.0, 2.0, t)); }
vec3 hazeCol() { return mood(vec3(0.98, 0.72, 0.52), vec3(0.93, 0.50, 0.46), vec3(0.62, 0.26, 0.42)); }
vec3 sunCol() { return mood(vec3(1.0, 0.70, 0.36), vec3(1.0, 0.52, 0.22), vec3(1.0, 0.34, 0.15)); }
float sunY() { return HOR + mix(0.075, -0.03, smoothstep(0.0, 0.97, uProg)); }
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
  vec3 n = vec3((f.r * 2.0 - 1.0) * 1.15, 0.0, (f.g * 2.0 - 1.0) * 1.15 * uTile.y);
  // the rock's own roughness, finer than the survey
  vec2 q = vW.xz + vW.y * vec2(0.7, 0.4);
  float near = smoothstep(16000.0, 5000.0, vFar), g1 = noise2(q / 95.0), g2 = noise2(q / 38.0 + 5.0), g3 = noise2(vec2(vW.x + vW.z, vW.y * 3.0) / 30.0);
  n.xz += (vec2(noise2(q / 60.0 + 9.0), noise2(q / 60.0 + 31.0)) - 0.5) * 0.55 * near + (vec2(g2, g3) - 0.5) * 0.35 * near;
  n.y = sqrt(max(0.05, 1.0 - min(0.95, dot(n.xz, n.xz))));
  n = normalize(n);
  // red sandstone lying over pale granite, dark old rock between, scree where it is gentle
  float big = noise2(vW.xz / 2600.0 + 3.0) * 0.6 + noise2(vW.xz / 900.0) * 0.4, h = vW.y / 1000.0;
  float layer = 0.5 + 0.5 * sin(vW.y / 17.0 + 5.0 * noise2(vW.xz / 700.0));
  vec3 rock = mix(vec3(0.86, 0.56, 0.38), vec3(0.62, 0.20, 0.11), smoothstep(0.36, 0.60, big + 0.12 * (g1 - 0.5)));
  rock = mix(rock, vec3(0.36, 0.12, 0.12), smoothstep(0.62, 0.85, noise2(vW.xz / 1500.0 + 40.0)) * 0.75);
  rock *= 0.80 + 0.22 * layer * smoothstep(0.95, 0.6, n.y) + 0.30 * (g1 * 0.5 + g2 * 0.5) * near;
  rock = mix(rock, vec3(0.80, 0.52, 0.38), smoothstep(0.90, 0.99, n.y) * 0.45);
  // the sun stands low between the ranges, so what faces the valley is lit; the rest lies in the sky's violet
  vec3 L = normalize(vec3(-vW.x / (abs(vW.x) + 1500.0) * 0.95, 0.30, 0.42));
  float nl = max(0.0, dot(n, L)), a = atan(vW.x, max(vW.z - uAlong, 1.0));
  float play = bandAt(0.08 + abs(a) * 0.95);
  vec3 sky = mood(vec3(0.40, 0.34, 0.62), vec3(0.36, 0.22, 0.56), vec3(0.20, 0.12, 0.42));
  vec3 c = rock * (sunCol() * smoothstep(0.05, 0.95, nl) * (1.35 + 0.55 * play) * mix(1.0, 0.62, uProg) + sky * (0.22 + 0.55 * f.b) * (0.6 + 0.4 * n.y));
  c *= 0.45 + 0.62 * f.b;
  // the air: thicker far off and low down
  float air = 1.0 - exp(-vFar / 30000.0 - vFar / 17000.0 * exp(-vW.y / 260.0));
  vec3 dusk = mix(hazeCol() * 0.86, sky * 1.25, smoothstep(0.0, 0.7, abs(a)) * 0.6);
  c = mix(c, dusk + sunCol() * 0.30 * exp(-abs(a) * 5.0), clamp(air + 0.55 * smoothstep(90.0, 0.0, vW.y), 0.0, 1.0));
  gl_FragColor = vec4(c, 1.0);
}`;

export default {
  name: "The Valley",
  scale: 1.35,
  samples: 4,
  still: 1,
  uniforms: {
    uCh: () => new Float32Array(24), uFlow: 0, uGo: 0, uPace: 0, uAlong: START, uGlowK: 0,
    uNear: null, uNearN: null, uWide: null,
  },
  build(THREE, scene, U, state) {
    const own = scene.children[0].material.uniforms, at = (f) => new URL(`../../../data/desert/${f}`, import.meta.url).href;
    const pic = (f) => { const t = new THREE.TextureLoader().load(at(f)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.colorSpace = THREE.NoColorSpace; return t; };
    own.uNear.value = pic("near.jpg"); own.uNearN.value = pic("near-n.jpg"); own.uWide.value = pic("wide.jpg");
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
      for (let y = 0; y < CH; y += 1) {
        for (let x = 0; x < CW; x += 1) {
          const h = at2(x, y), sx = ((at2(x - 1, y) - at2(x + 1, y)) * LIFT) / (2 * STEP), sz = ((at2(x, y - 1) - at2(x, y + 1)) * LIFT) / (2 * STEP), l = Math.hypot(sx, 1, sz);
          let o = 0;
          for (const [dx, dy, r] of [[3, 0, 3], [-3, 0, 3], [0, 3, 3], [0, -3, 3], [6, 6, 8.5], [-6, 6, 8.5], [6, -6, 8.5], [-6, -6, 8.5]]) o += Math.max(0, (at2(x + dx, y + dy) - h) / (r * STEP));
          F.set([127.5 + (127 * sx) / l, 127.5 + (127 * sz) / l, 255 * Math.max(0, 1 - o * 0.32), 255], (y * CW + x) * 4);
        }
        if (y % 90 === 89) await pause();
      }
      const form = new THREE.DataTexture(F, CW, CH, THREE.RGBAFormat, THREE.UnsignedByteType);
      form.minFilter = THREE.LinearMipmapLinearFilter; form.magFilter = THREE.LinearFilter; form.generateMipmaps = true; form.anisotropy = 4; form.needsUpdate = true;
      // the mountains alone: the level floor is left to the picture. Rows from near to far, so those behind us are never drawn
      const P = new Float32Array(CW * CH * 3), X = new Uint32Array((CW - 1) * (CH - 1) * 6), rows = new Uint32Array(CH);
      let n = 0;
      for (let y = 0; y < CH; y += 1) {
        for (let x = 0; x < CW; x += 1) P.set([(x - CW / 2 + 0.5 - ROAD) * STEP, Math.max(0, H[y * CW + x] - 14), (y + 0.5) * STEP], (y * CW + x) * 3);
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
        const mat = new THREE.ShaderMaterial({ uniforms: { ...U, uCh: own.uCh, uFlow: own.uFlow, uGo: own.uGo, uAlong: own.uAlong, uGlowK: own.uGlowK, uForm: { value: form }, uTile }, vertexShader: HEAD + COMMON + VS, fragmentShader: HEAD + COMMON + ROCK_FS, side: THREE.DoubleSide, toneMapped: false });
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
    own.uFlow.value += ((sec / beatLen) * 0.036 * (0.35 + 1.5 * state.kick) * live + sec * 0.006) * U.uMotion.value;
    // the race: level, at one pace; the valley keeps to the track's own time
    own.uPace.value = (0.5 + (24 + 20 * state.kick) * live) * U.uMotion.value;
    own.uGo.value += sec * own.uPace.value;
    const goal = START + RUN * U.uProg.value, now = own.uAlong.value;
    own.uAlong.value = Math.abs(goal - now) > 4000 ? goal : now + sec * live * (RUN / LENGTH) + (goal - now) * Math.min(1, sec * 0.5);
    (state.stretches || []).forEach(({ g, mesh, uTile }, i) => {
      const k = Math.floor(own.uAlong.value / TILE) + i, back = k % 2 === 1, a = Math.max(0, Math.floor((own.uAlong.value - k * TILE) / STEP) + 4), b = Math.min(CH - 1, Math.ceil((own.uAlong.value + SEE - k * TILE) / STEP));
      mesh.visible = b > a;
      if (b <= a) return;
      uTile.value.set((back ? k + 1 : k) * TILE, back ? -1 : 1);
      const from = back ? CH - 1 - b : a, to = back ? CH - 1 - a : b;
      g.setDrawRange(state.rows[from], state.rows[to] - state.rows[from]);
    });
  },
  fs: `${COMMON}${/* glsl */ `
uniform sampler2D uNear, uNearN, uWide;
uniform float uPace;
// a stone passing this fast is drawn along its way for a third of a frame, as a camera sees it, so the floor streams and never flickers
vec3 floorAt(sampler2D s, vec2 g, mat2 m, float size) { vec2 gx = dFdx(g), gy = dFdy(g); gy.y += sign(gy.y + 1e-6) * uPace / 60.0 * 0.35; return textureGrad(s, m * g / size, m * gx / size, m * gy / size).rgb; }
// the sky: long streaks of cloud raying out from the sun's place, streaming and slowly billowing; each plays its channel
vec3 heaven(vec2 p) {
  vec2 d = p - vec2(0.0, HOR);
  float r = length(d) + 1e-3, a = atan(d.x, max(d.y, 0.0) + 0.02), lr = log(r), up = max(d.y, 0.0), hgt = sat(up / 1.2);
  vec3 deep = mood(vec3(0.13, 0.13, 0.40), vec3(0.13, 0.06, 0.34), vec3(0.05, 0.03, 0.19)), violet = mood(vec3(0.50, 0.36, 0.72), vec3(0.46, 0.17, 0.56), vec3(0.27, 0.10, 0.44));
  vec3 crimson = mood(vec3(0.98, 0.42, 0.50), vec3(0.92, 0.17, 0.34), vec3(0.74, 0.07, 0.24)), fire = mood(vec3(1.0, 0.60, 0.20), vec3(1.0, 0.40, 0.07), vec3(1.0, 0.26, 0.04)), haze = hazeCol();
  vec2 bw = vec2(noise2(vec2(a * 2.2, lr * 1.4 - uFlow + uTime * 0.012)), noise2(vec2(a * 2.2 + 7.1, lr * 1.4 - uFlow - uTime * 0.010))) - 0.5;
  float n = fbm2(vec2(a * 4.0 + bw.x * 1.1, lr * 1.5 - uFlow + bw.y * 0.9)), n2 = fbm2(vec2(a * 9.0 + 3.0 + bw.y * 1.4, lr * 2.3 - uFlow * 1.3 + bw.x)), n3 = fbm2(vec2(a * 22.0 + bw.x * 3.0, lr * 5.0 - uFlow * 2.0));
  float band = bandAt(abs(a) / 1.5708 * 0.94 + 0.03);
  vec3 c = mix(violet, deep, smoothstep(0.25, 1.0, hgt));
  c = mix(c, crimson * (0.85 + 0.35 * uLead), smoothstep(0.42, 0.66, n2) * (0.55 + 0.35 * uLead));
  c = mix(c, fire, smoothstep(0.50 - 0.08 * band, 0.76, n + 0.12 * (1.0 - hgt)) * (0.45 + 0.5 * band));
  c += mix(fire, vec3(1.0, 0.72, 0.42), 0.5) * pow(smoothstep(0.55, 0.9, n), 2.0) * (0.12 + 0.75 * band);
  c += haze * smoothstep(0.58, 0.82, n3) * smoothstep(0.12, 0.6, hgt) * (0.05 + 0.20 * uHats);
  c = mix(c, haze, exp(-hgt * 9.0) * 0.72);
  c *= 0.80 + 0.10 * uLive;
  // the sun: a clear disc sinking, a little flattened, reddening, and the light round it
  vec2 s = p - vec2(0.0, sunY()); s.y /= 0.92;
  float sr = length(s), R = 0.062, px = 2.0 / min(uRes.x, uRes.y) / uZoom, disc = sat((R - sr) / px + 0.5);
  vec3 sc = sunCol(), glow = sc * (exp(-max(0.0, sr - R) / 0.055) * 0.50 + exp(-sr / 0.22) * (0.34 + 0.16 * uGlowK) + exp(-sr / 0.7) * 0.16);
  glow += sc * exp(-up / 0.035) * exp(-abs(p.x) / 0.7) * 0.35;
  vec3 core = mix(mix(vec3(1.0, 0.93, 0.70), sc * 1.05, 0.25 + 0.5 * uProg), sc * vec3(1.0, 0.72, 0.6), smoothstep(R * 0.5, -R, s.y) * 0.6);
  return mix(c + glow * (1.0 + 0.2 * uDrop), core, disc);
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
  float bands = noise2(vec2(g.x / 900.0, far / 95.0 + uAlong / 900.0)) * 0.6 + noise2(vec2(g.x / 260.0 + 4.0, far / 30.0 + uAlong / 300.0)) * 0.4;
  alb *= mix(1.0, 0.62 + 0.75 * bands, smoothstep(12.0, 160.0, far));
  // the low sun ahead rakes across every stone
  vec2 m = (floorAt(uNearN, g, mat2(1.0), 2.7).rg - 0.5) * 2.0, m2 = (floorAt(uNearN, g, rot(0.8), 8.3).rg - 0.5) * 2.0;
  m = m + (m2 * rot(0.8)) * 0.7;
  vec3 n = normalize(vec3(m.x * 0.75, 1.0, m.y * 0.75)), L = normalize(vec3(-p.x * 0.8, 0.30, 1.0));
  float nl = max(0.0, dot(n, L)) / 0.30, toward = exp(-abs(p.x) / (0.16 + dy * 0.9));
  vec3 sky = mood(vec3(0.62, 0.50, 0.70), vec3(0.52, 0.30, 0.58), vec3(0.28, 0.15, 0.44));
  vec3 c = alb * (mix(sky, vec3(dot(sky, vec3(0.333))), 0.35) * 0.72 + mix(sunCol(), vec3(1.0, 0.80, 0.58), 0.45) * min(nl, 2.4) * (0.26 + 0.60 * toward + (0.10 + 0.22 * toward) * uGlowK) * mix(1.0, 0.55, uProg));
  // toward the horizon the air takes it
  vec3 dusk = mix(hazeCol() * 0.86, sky * 0.95, smoothstep(0.1, 1.2, abs(p.x)) * 0.6) + sunCol() * 0.30 * exp(-abs(p.x) * 3.0);
  c = mix(c, dusk, 1.0 - exp(-far / 1100.0));
  return c * (1.0 - 0.45 * smoothstep(0.1, 0.95, dy));
}
vec3 scene(vec2 p0) {
  vec2 s = vec2(0.0, HOR), p = s + (p0 * 2.0 - s) / uZoom;
  float px = 2.0 / min(uRes.x, uRes.y) / uZoom, over = sat((p.y - HOR) / px + 0.5);
  if (over <= 0.0) return ground(p);
  vec3 c = heaven(vec2(p.x, max(p.y, HOR)));
  return over >= 1.0 ? c : mix(ground(vec2(p.x, HOR - px * 0.5)), c, over);
}
`}`,
};
