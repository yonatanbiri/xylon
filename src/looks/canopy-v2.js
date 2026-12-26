// Canopy V2 (draft 5): a sunset at sea, after the "Future Prophecy" sleeve and K.U.R.O.'s "Charm". The sky
// of fire orange, magenta and violet cloud streaks raying out from the horizon, floating and billowing like
// clouds, and a soft cloud deck drifting overhead; the sun in the middle, its lower edge touching the
// water, the horizon round it burning orange; a real sea of rolling waves below, mirror-like far off and
// dark near, reflecting the sky, with the sun's path of glitter running down the water toward us.
// After a minute at sea far mountains rise on both sides of the sun and draw nearer as we sail, opening
// a way through to it; they mirror in the water like everything else.
// The music, all of it eased so nothing flashes or jumps. The sky plays it: its streaks are the spectrum
// (bass above the sun, highs out at the sides), the lead lights the magenta, the hats shimmer in the high
// cloud, and its colours move to a new mood each phrase and with the sections. The kick warms the sun's
// glow softly; the bass lifts the swell; the clouds float at the track's tempo; a drop brightens the light
// over a second or two. The Dynamic look's pumping (glow, zoom, motion, colour) is smoothed
// over seconds. Pause: the clouds and the waves slow to a drift.
// Future Prophecy's "Vertigo" sails on from here: the sea becomes a river, rapids and a mountain of falls (canopy/ride.js).
import { threeStage, createBeat, freeScene } from "../gfx/three-stage.js";
import { createFlavour } from "../gfx/flavour.js";
import { driveLook } from "../core/drive.js";
import { createAccents } from "../core/accents.js";
import { SECTION } from "../core/util.js";
import { clipProgress } from "../core/clips.js";

// the sky's moods, after the sleeves: deep, violet, magenta, fire, haze. A new one each phrase in the
// grooves, the cool dusk in a breakdown, the ember as it builds, the full sunset on a drop
const MOODS = {
  sunset: [[0.09, 0.05, 0.3], [0.4, 0.15, 0.68], [0.86, 0.17, 0.6], [1.0, 0.34, 0.07], [0.97, 0.86, 0.96]],
  rose: [[0.16, 0.05, 0.26], [0.55, 0.18, 0.52], [1.0, 0.3, 0.48], [1.0, 0.52, 0.16], [1.0, 0.9, 0.86]],
  dusk: [[0.03, 0.04, 0.22], [0.24, 0.15, 0.72], [0.66, 0.2, 0.85], [1.0, 0.32, 0.38], [0.86, 0.86, 1.0]],
  ember: [[0.12, 0.02, 0.13], [0.46, 0.08, 0.36], [0.95, 0.12, 0.32], [1.0, 0.4, 0.02], [1.0, 0.86, 0.72]],
  orchid: [[0.07, 0.03, 0.28], [0.5, 0.12, 0.72], [0.98, 0.22, 0.78], [1.0, 0.45, 0.2], [0.98, 0.88, 1.0]],
  // Future Prophecy's own sky, measured off the sleeve (only the numbers, the sleeve stays a reference):
  // a bright purple zenith, lilac streaks, magenta and coral flame, a near-white haze at the horizon
  prophecy: [[0.26, 0.11, 0.42], [0.56, 0.31, 0.76], [0.72, 0.25, 0.62], [1.0, 0.44, 0.26], [0.98, 0.93, 0.92]],
};
// during "Vertigo" the sky opens in the sleeve's colours and comes back to them on every drop
const GROOVE_FP = ["prophecy", "orchid", "prophecy", "rose", "prophecy", "sunset"];
const GROOVE = ["sunset", "rose", "orchid", "sunset", "ember", "rose"];

const VS = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FS = /* glsl */ `
precision highp float;
uniform sampler2D uRiver; uniform float uRide, uHigh, uYaw;
uniform vec2 uRes;
uniform float uT, uTravel, uDrift, uWave, uPortal, uSwell, uKick, uBass, uHats, uEnergy, uLive, uGlow, uSat, uZoom;
uniform float uDrop, uWarm, uMotion, uSixteenth, uBillow, uSail, uRoll, uPitch, uMount;
uniform float uBands[24];                   // the spectrum, eased: the sky's streaks play it
uniform float uLead, uShine;                // the lead lights the magenta streaks, the hats the high cloud
uniform vec3 uSkyDeep, uSkyViolet, uSkyMag, uSkyFire, uSkyHaze; // the sky's colours of the moment
varying vec2 vUv;
const float HOR = -0.16;                  // the horizon
const float FOC = 1.6;                    // focal length (screen units)
const vec2 SUN = vec2(0.0, HOR + 0.014);  // the sun, near half of it already under the water

float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { s += a * vn(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return s;
}

// the spectrum across the sky: 0 the bass (the streaks straight above the sun), 1 the air (out at the sides)
float bandAt(float t) {
  float x = clamp(t, 0.0, 1.0) * 23.0;
  int i = int(min(22.0, floor(x)));
  return mix(uBands[i], uBands[i + 1], x - float(i));
}

// the sky: cloud streaks raying out from the horizon's centre, streaming outward with the tempo and
// floating: the whole field drifts sideways and billows (a slow warp that never stops changing). It plays
// the music: each streak lights with its band of the spectrum, the bass straight above the sun and the
// highs out at the sides; the lead lights the magenta, the hats a shimmer in the high cloud
vec3 sky(vec2 p) {
  vec2 d = p - vec2(0.0, HOR);
  float r = length(d) + 1e-3;
  float a = atan(d.x, max(d.y, 0.0) + 0.02);
  float lr = log(r);
  vec2 bw = vec2(vn(vec2(a * 2.2, lr * 1.4 - uTravel + uBillow * 0.03)), vn(vec2(a * 2.2 + 7.1, lr * 1.4 - uTravel - uBillow * 0.025))) - 0.5;
  float n = fbm(vec2(a * 4.0 + bw.x * 1.1, lr * 1.5 - uTravel + bw.y * 0.9));
  float n2 = fbm(vec2(a * 9.0 + 3.0 + bw.y * 1.4, lr * 2.3 - uTravel * 1.3 + bw.x));
  float hgt = clamp((p.y - HOR) / 1.2, 0.0, 1.0);
  vec3 deep = uSkyDeep, violet = uSkyViolet, magenta = uSkyMag, fire = uSkyFire, haze = uSkyHaze;
  float band = bandAt(abs(a) / 1.5708 * 0.94 + 0.03);
  vec3 c = mix(violet, deep, smoothstep(0.3, 1.0, hgt));
  c = mix(c, magenta * (0.8 + 0.5 * uLead), smoothstep(0.42, 0.66, n2) * (0.55 + 0.35 * uLead));
  c = mix(c, fire, smoothstep(0.5 - 0.08 * band, 0.76, n + 0.12 * (1.0 - hgt)) * (0.4 + 0.3 * uWarm + 0.5 * band));
  c += mix(fire, vec3(1.0, 0.7, 0.45), 0.5) * pow(smoothstep(0.55, 0.9, n), 2.0) * (0.15 + 0.9 * band);
  c += haze * smoothstep(0.6, 0.85, fbm(vec2(a * 22.0 + bw.x * 3.0, lr * 5.0 - uTravel * 2.0))) * smoothstep(0.15, 0.6, hgt) * uShine * 0.18;
  c = mix(c, haze, exp(-hgt * 10.0) * 0.6);
  // a cloud deck overhead, in perspective, floating toward us and across; lit from below by the low sun
  float dy = p.y - HOR;
  vec3 dir = normalize(vec3(p.x, dy, FOC));
  vec2 xz = dir.xz / max(dir.y, 0.02) * 0.45 + vec2(0.0, uSail * 0.12); // passing over us as we sail
  float dn = fbm(xz * 1.1 + vec2(vn(xz * 0.5 + uBillow * 0.02), vn(xz * 0.5 - uBillow * 0.02)) * 1.6);
  float cl = smoothstep(0.52, 0.8, dn) * smoothstep(0.06, 0.3, dy);
  float lit = exp(-abs(p.x - SUN.x) * 0.9) * (1.0 - smoothstep(0.0, 1.0, dy));
  vec3 under = mix(vec3(0.22, 0.08, 0.36), vec3(1.0, 0.42, 0.32), lit * (0.5 + 0.5 * uWarm));
  c = mix(c, under, cl * 0.55);
  return c;
}

// the sun as it sets: a sharp disc, a little flattened by the air near the horizon, deep gold with its
// rim darker and redder (limb darkening) and its lower edge reddest, where it meets the sea; a warm glow
// round it, and the sunset burning along the horizon either side. The kick only warms the glow a little
// the setting sun as the eye and a camera see it, not a ball: an overexposed white-gold core that fades to
// orange only at the very edge (no dark rim), flattened by the air near the horizon, its lower edge broken
// into shimmering steps by the warm layers over the sea, a third of it already under the water, and
// wrapped in bloom: a tight hot glow, a wide warm one, and the bright band along the horizon
vec4 sun(vec2 p) {
  vec2 d = p - SUN;
  float up = max(p.y - HOR, 0.0);
  float nearH = smoothstep(0.05, 0.0, p.y - HOR); // the air near the sea
  // shimmer: thin horizontal slices pushed sideways, more near the water; and the flattening
  d.x += (sin(p.y * 900.0 + uT * 2.3) * 0.0006 + sin(p.y * 380.0 - uT * 1.1) * 0.001) * (0.2 + nearH);
  d.y /= mix(0.86, 0.66, nearH);
  float r = length(d);
  float R = 0.044;
  // no edge to speak of: the white core melts through gold into its own glow
  float disc = smoothstep(R * 1.12, R * 0.72, r);
  float e = clamp(r / R, 0.0, 1.0);
  vec3 core = mix(vec3(1.0, 0.98, 0.93), vec3(1.0, 0.86, 0.6), smoothstep(0.35, 1.05, e));
  core = mix(core, core * vec3(1.0, 0.72, 0.5), nearH * 0.6); // reddened through the thick air
  core *= 1.3 + 0.12 * uSwell + 0.25 * uDrop;
  // bloom: tight and hot, then wide and warm; it spills over the disc's edge so there is no hard line
  vec3 c = vec3(1.0, 0.74, 0.42) * exp(-max(0.0, r - R * 0.8) / (R * 0.9)) * 0.55;
  c += vec3(1.0, 0.6, 0.32) * exp(-r / (R * 2.2)) * (0.32 + 0.1 * uSwell + 0.06 * uPortal);
  c += vec3(1.0, 0.45, 0.28) * exp(-r / (R * 7.0)) * (0.16 + 0.05 * uSwell);
  c += vec3(1.0, 0.36, 0.1) * exp(-up / 0.04) * exp(-abs(p.x) / 0.5) * (0.5 + 0.3 * uWarm);
  c += vec3(1.0, 0.7, 0.45) * exp(-up / 0.006) * exp(-abs(p.x) / 0.22) * 0.35; // the hot line on the horizon
  c += vec3(1.0, 0.22, 0.42) * exp(-up / 0.16) * exp(-abs(p.x) / 1.1) * (0.16 + 0.1 * uWarm);
  return vec4(mix(c, core + c * 0.3, disc), disc);
}

// a mountain range's ridge line: ridged noise, sharp peaks, softer foothills
float range(float x, float seed) {
  float h = 0.0, a = 0.55, f = 2.0;
  for (int i = 0; i < 5; i++) {
    float n = vn(vec2(x * f, seed + float(i) * 7.1));
    h += a * (1.0 - abs(2.0 * n - 1.0));
    f *= 2.15;
    a *= 0.48;
  }
  return h;
}

// far mountains on both sides of the sun: a pale, hazy range first, then a darker nearer one; as we sail
// in they grow, clear of haze and open outward, leaving a way through to the sun
vec4 mountains(vec2 p, vec3 sk) {
  float up = p.y - HOR;
  float fw = max(fwidth(up), 1e-4) * 1.2;
  float x1 = (p.x - SUN.x) / (1.0 + 0.7 * uMount);
  float h1 = mix(0.007, 0.065, uMount) * smoothstep(0.08, 0.4, abs(x1)) * range(x1 * 2.4 + 3.0, 1.0);
  float m1 = smoothstep(-fw, fw, h1 - up) * step(0.001, uMount);
  vec3 rock = vec3(0.11, 0.045, 0.17);
  vec3 c1 = mix(rock, sk, mix(0.9, 0.55, uMount) * (0.75 + 0.25 * smoothstep(h1, 0.0, up)));
  c1 += vec3(1.0, 0.5, 0.3) * exp(-max(0.0, h1 - up) / (fw * 2.5)) * 0.12 * uMount; // the sun on the ridges
  float n2 = smoothstep(0.35, 1.0, uMount);
  float x2 = (p.x - SUN.x) / (1.0 + 1.4 * n2);
  float h2 = 0.15 * n2 * smoothstep(0.16, 0.55, abs(x2)) * range(x2 * 1.7 + 11.0, 4.0);
  float m2 = smoothstep(-fw, fw, h2 - up) * step(0.001, n2);
  vec3 c2 = mix(rock * 0.8, sk, mix(0.8, 0.38, n2) * (0.7 + 0.3 * smoothstep(h2, 0.0, up)));
  c2 += vec3(1.0, 0.45, 0.25) * exp(-max(0.0, h2 - up) / (fw * 2.5)) * 0.14 * n2;
  vec3 c = mix(c1, c2, m2);
  return vec4(c, max(m1, m2));
}

vec3 heaven(vec2 p) {
  vec4 s = sun(p);
  vec3 sk = sky(p) * (0.55 + 0.25 * uLive + 0.12 * uLive * uEnergy);
  vec4 m = mountains(p, sk);
  return mix(sk, m.rgb, m.a) * (1.0 - s.a) + s.rgb * (1.0 - 0.35 * m.a);
}

// the sea's surface slope at a point (world units, camera one unit above the water): eight swells from
// different directions, longer ones slower (deep-water waves), and a fine chop; waves finer than a pixel
// fade out so the far sea is a clean mirror
vec2 slope(vec2 xz, float foot) {
  vec2 g = vec2(0.0);
  float amp = (0.6 + 0.8 * uBass * uMotion);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float ang = sin(fi * 2.39996) * 0.55; // a fan of +-30 degrees round the line to the sun
    vec2 D = vec2(sin(ang), -cos(ang));    // every crest rolls toward us
    float k = 1.6 * pow(1.45, fi);
    float A = 0.011 / pow(1.38, fi);
    float sp = sqrt(9.8 * k) * 0.35;
    float fade = smoothstep(1.6, 0.4, k * foot);
    g += D * (A * k * cos(dot(D, xz) * k - uWave * sp + fi * 1.7)) * fade * amp;
  }
  // chop: the gradient of a small noise, also faded with distance
  float e = 0.03;
  vec2 cq = xz * 9.0 + vec2(0.0, uWave * 0.5);
  float c0 = vn(cq), cx = vn(cq + vec2(e * 9.0, 0.0)), cz = vn(cq + vec2(0.0, e * 9.0));
  g += vec2(cx - c0, cz - c0) / e * 0.006 * smoothstep(1.2, 0.2, 60.0 * foot) * (0.7 + 0.6 * uBass);
  return g;
}

void main() {
  vec2 p0 = (vUv - 0.5) * 2.0;
  float asp = uRes.x / uRes.y;
  p0.x *= asp;
  // the boat: the bow rises and falls once a bar and rolls gently every two (a few thousandths, so the
  // horizon breathes rather than sways)
  float cr = cos(uRoll), sr = sin(uRoll);
  vec2 q0 = vec2(p0.x, p0.y - HOR);
  p0 = vec2(cr * q0.x + sr * q0.y, -sr * q0.x + cr * q0.y) + vec2(uYaw, HOR + uPitch);
  vec2 p = SUN + (p0 - SUN) / uZoom;
  vec3 c;
  if (p.y >= HOR) {
    c = heaven(p);
  } else {
    // the sea, seen from one unit above it: each pixel's ray meets the water, the waves tilt the surface,
    // and it reflects the sky (Fresnel: a mirror at a glance far off, dark and deep looking down)
    float dy = HOR - p.y;
    vec3 dir = normalize(vec3(p.x, -dy, FOC));
    float t = uHigh / -dir.y;
    vec2 xz = dir.xz * t;
    float foot = length(fwidth(xz));
    xz.y += uSail; // sailing toward the sun: the sea flows toward us
    vec2 g = slope(xz, foot);
    vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
    vec3 R = reflect(dir, n);
    R.y = max(R.y, 0.004);
    vec2 pr = vec2(R.x / R.z * FOC, HOR + R.y / R.z * FOC);
    float fr = 0.02 + 0.98 * pow(1.0 - max(dot(n, -dir), 0.0), 5.0);
    vec3 refl = heaven(pr);
    vec3 deep = vec3(0.04, 0.018, 0.1) + vec3(0.12, 0.04, 0.2) * max(0.0, n.x * 0.5 + 0.5) * 0.25;
    c = mix(deep, refl, clamp(fr * 1.15, 0.0, 1.0));
    // the sun's path of glitter: sharp highlights where a wave faces the sun, brightest on the kick,
    // sparkling with the hats
    vec3 S = normalize(vec3(SUN.x, SUN.y - HOR, FOC));
    float sd = max(dot(R, S), 0.0);
    float spark = 1.0;
    float glit = (pow(sd, 700.0) * 2.6 * spark + pow(sd, 160.0) * 0.1) * (0.35 + 0.65 * smoothstep(0.0, 0.12, dy));
    vec3 gold = mix(vec3(1.0, 0.5, 0.18), vec3(1.0, 0.78, 0.5), smoothstep(0.0, 0.5, dy));
    c += gold * glit * (0.75 + 0.3 * uKick + 0.15 * uEnergy * uLive);
    // haze where the sea meets the sky
    c = mix(c, vec3(0.95, 0.7, 0.8), exp(-dy * 45.0) * 0.35);
  }
  // Vertigo's river and its cliffs (canopy/ride.js), a picture of their own, laid over the sky and the sea
  if (uRide > 0.001) { vec4 f = texture2D(uRiver, vUv); c = c * (1.0 - f.a) + f.rgb; }
  c *= uGlow;
  c += vec3(1.0, 0.6, 0.4) * uDrop * 0.05 * exp(-length(p - SUN) * 2.0);
  float lum = dot(c, vec3(0.3, 0.55, 0.15));
  c = max(vec3(0.0), mix(vec3(lum), c, uSat));
  gl_FragColor = vec4(c, 1.0);
}`;

export function createCanopyV2(app) {
  let alive = true;
  let st = null;
  let world = null;
  const beat = createBeat();
  const flavour = createFlavour({ sat: [0.9, 0.85, 0.3], satDefault: 1 });
  const look = { glow: 1, pixel: 1, zoom: 1, spin: 1, folds: 0, trail: 0, motion: 1, morph: 1, color: 1, depth: 1 };
  let wake = app.audio.el.paused ? 0 : 1;
  let clock = 0;
  let travel = 0;
  let drift = 0;
  let wave = 0;
  let billow = 0;
  let sail = 0;
  let paceS = 0;
  let bassS = 0;
  let bar = 0;
  let storm = 0;
  let stormHit = 0;
  let swell = 0;
  let atSea = 0; // seconds sailed with the music playing: the mountains come after a minute
  const accents = createAccents();
  const bands = new Float32Array(24);
  const bandAvg = new Float32Array(24);
  let leadS = 0;
  let shineS = 0;
  let moodN = 0;
  let mood = "sunset";
  let lastSection = -1;
  let fpSeen = false; // the Vertigo clip was running last frame
  const sm = {}; // eased copies of the look's values
  const ease = (k, v, rate, sec) => (sm[k] = sm[k] == null ? v : sm[k] + (v - sm[k]) * Math.min(1, sec * rate));

  threeStage(app).then((stage) => {
    if (!alive || !stage) return;
    st = stage;
    const { THREE } = stage;
    const scene = new THREE.Scene();
    const U = {
      uRes: { value: new THREE.Vector2(1, 1) }, uT: { value: 0 }, uTravel: { value: 0 }, uDrift: { value: 0 }, uWave: { value: 0 }, uKick: { value: 0 }, uPortal: { value: 0.5 }, uSwell: { value: 0 },
      uBass: { value: 0 }, uHats: { value: 0 }, uEnergy: { value: 0 }, uLive: { value: 0 }, uGlow: { value: 1 }, uSat: { value: 1 }, uZoom: { value: 1 },
      uDrop: { value: 0 }, uWarm: { value: 0.5 }, uMotion: { value: 1 }, uSixteenth: { value: 0 }, uBillow: { value: 0 }, uSail: { value: 0 }, uRoll: { value: 0 }, uPitch: { value: 0 }, uMount: { value: 0 }, uRiver: { value: null }, uRide: { value: 0 }, uYaw: { value: 0 }, uHigh: { value: 1 },
      uBands: { value: new Float32Array(24) }, uLead: { value: 0 }, uShine: { value: 0 },
      uSkyDeep: { value: new THREE.Vector3(...MOODS.sunset[0]) }, uSkyViolet: { value: new THREE.Vector3(...MOODS.sunset[1]) }, uSkyMag: { value: new THREE.Vector3(...MOODS.sunset[2]) },
      uSkyFire: { value: new THREE.Vector3(...MOODS.sunset[3]) }, uSkyHaze: { value: new THREE.Vector3(...MOODS.sunset[4]) },
     
    };
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, depthTest: false, depthWrite: false, toneMapped: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    scene.add(quad);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    world = { THREE, scene, camera, U, tmp: new THREE.Vector3(), sea: (v) => (atSea = v) }; // sea(): set the time at sea (for checking)
    if (window.xylon) window.xylon.canopyV2 = world;
    resize();
    st.show(true);
  });

  function resize() {
    if (!st || !world) return;
    st.size(app.view);
  }

  function frame(L) {
    if (!world || !alive) return;
    const { U } = world;
    const dt = app.frameDt;
    const sec = Math.min(0.1, dt / 60);
    const paused = app.audio.el.paused;
    const intro = paused && !!app.intro;
    const held = paused && !intro;
    wake += ((held ? 0 : 1) - wake) * Math.min(1, (held ? 0.05 : 0.035) * dt);
    const rest = Math.max(app.rest, 1 - wake);
    const live = 1 - rest;
    beat.update(L, sec, rest);
    flavour.blend(Math.min(1, 0.06 * dt));
    driveLook(look, app.lookUser, L, { dynamic: app.lookDynamic, rest, punch: Math.max(0, beat.thump), variant: "swarm" });
    // Canopy sails: the Dynamic look's kick-driven pumping is eased over seconds, so nothing flashes or jumps
    const motion = Math.max(0.2, Math.min(2, ease("motion", look.motion || 1, 0.35, sec)));
    const spin = Math.max(0, Math.min(2, ease("spin", look.spin ?? 1, 0.35, sec)));
    const glowV = ease("glow", look.glow || 1, 0.3, sec);
    const zoomV = ease("zoom", look.zoom || 1, 0.2, sec);
    const colorV = ease("color", look.color ?? 1, 0.3, sec);
    const morphV = ease("morph", look.morph || 1, 0.3, sec);
    clock += sec;
    const beatLen = ease("beatLen", Math.max(0.25, L.beatLen || 0.43), 0.3, sec);
    const kickless = (L.sinceKick == null ? 9 : L.sinceKick) > 1.5;
    if (beat.drop) stormHit = 1;
    stormHit = Math.max(0, stormHit - sec * 0.35);
    storm += (stormHit - storm) * Math.min(1, sec * 1.2);
    if (live > 0.5) atSea += sec;

    // tempo: the sky streams outward and the clouds float at the track's pace (Spin scales the float);
    // half pace in a breakdown, a drift when paused. The waves roll on, slower when paused
    const pace = held ? 0.06 : intro ? 0.15 : live * (kickless ? 0.5 : 1) + 0.06;
    // everything eases: no speed changes in a step (a breakdown, a drop or a pause glide in over seconds)
    paceS += (pace * (1 + 0.5 * storm) - paceS) * Math.min(1, sec * 0.4);
    bassS += ((L.bass || 0) * live - bassS) * Math.min(1, sec * 1.2);
    travel += (sec / (beatLen * 16)) * paceS;
    drift += (sec / (beatLen * 8)) * paceS * (0.4 + 0.6 * spin);
    // the clouds billow (change shape) at the Morph rate
    billow += sec * Math.max(0.25, Math.min(2, morphV)) * (held ? 0.3 : 0.5 + 0.5 * live) * 1.6;
    // sailing toward the sun at the track's pace: about two boat lengths a beat
    sail += (sec / beatLen) * 0.45 * paceS * (0.6 + 0.4 * motion);
    bar += (sec / (beatLen * 4)) * Math.min(1, paceS * 1.5); // a smooth clock at the bar's rate
    wave += sec * (held ? 0.35 : 0.6 + 0.4 * live) * (0.7 + 0.3 * motion);
    // the kick: only a soft warmth in the sun's glow, rising over a few frames and fading over a beat or two
    swell += (Math.max(0, beat.thump) - swell) * Math.min(1, sec * (beat.thump > swell ? 2.5 : 1.0));

    // the sky plays the music: the spectrum eased (a quick rise, a soft fall), lead and hats likewise
    accents.update(dt, !paused || intro, rest * 0.7);
    // each band against its own last few seconds, so a streak lights when its part of the music moves
    for (let b = 0; b < 24; b += 1) {
      const v = accents.values[b] * live;
      bands[b] += (v - bands[b]) * Math.min(1, sec * (v > bands[b] ? 7 : 2.2));
      bandAvg[b] += (bands[b] - bandAvg[b]) * Math.min(1, sec * 0.3);
      U.uBands.value[b] = Math.max(0, Math.min(1, 0.3 + (bands[b] - bandAvg[b]) * 3.2)) * live;
    }
    const lead = (L.lead || 0) * live;
    leadS += (lead - leadS) * Math.min(1, sec * (lead > leadS ? 3 : 1));
    const shine = Math.max(0, (L.hats || 0) - 0.2) * live;
    shineS += (shine - shineS) * Math.min(1, sec * (shine > shineS ? 4 : 1.5));
    U.uLead.value = leadS;
    U.uShine.value = shineS;
    // its moods: a new one each phrase in the grooves, the dusk in a breakdown, the ember as it builds,
    // the sunset on a drop; each crossfades over about four seconds
    const sec2 = L.section || 0;
    const fp = clipProgress(app, "canopy-v2", "vertigo");
    const groove = fp != null ? GROOVE_FP : GROOVE;
    const opening = fp != null && fp < 0.22; // the first minute or so holds the sleeve's sky
    if (opening) mood = "prophecy";
    else if (beat.drop) mood = fp != null ? "prophecy" : "sunset";
    else if (sec2 !== lastSection) mood = sec2 === SECTION.break ? "dusk" : sec2 === SECTION.build ? "ember" : groove[(moodN += 1) % groove.length];
    else if (L.beat && live > 0.5 && (beat.kicks || 0) % 32 === 0 && sec2 !== SECTION.break && sec2 !== SECTION.build) mood = groove[(moodN += 1) % groove.length];
    lastSection = sec2;
    const M = MOODS[mood];
    // the clip's first frame starts in the sleeve's colours outright, after that every change crossfades
    const snap = fp != null && !fpSeen;
    fpSeen = fp != null;
    const mk = snap ? 1 : Math.min(1, sec * 0.3);
    [U.uSkyDeep, U.uSkyViolet, U.uSkyMag, U.uSkyFire, U.uSkyHaze].forEach((u, i) => u.value.lerp(world.tmp.set(...M[i]), mk));
    U.uRes.value.set(st.renderer.domElement.width, st.renderer.domElement.height);
    U.uT.value = clock;
    U.uTravel.value = travel;
    U.uDrift.value = drift;
    U.uWave.value = wave;
    U.uBillow.value = billow;
    U.uSail.value = sail;
    // the bow on the bar, the roll over two, locked to the beat clock; still when paused
    // the bow lifts a hair once a bar; no roll, so nothing moves sideways
    U.uPitch.value = 0.003 * Math.sin(bar * Math.PI * 2) * Math.min(1, motion);
    U.uRoll.value = 0;
    U.uPortal.value = (0.35 + 0.65 * beat.energy) * live + (held ? 0.25 : intro ? 0.35 : 0) + storm * 0.6;
    U.uSwell.value = swell * live * Math.min(1, motion) * 0.6;
    U.uKick.value = 0;
    U.uBass.value = bassS * 0.5;
    U.uHats.value = 0;
    U.uEnergy.value = beat.energy;
    U.uLive.value = live;
    U.uWarm.value = Math.min(1, 0.3 + 0.5 * (L.pad || 0) + 0.4 * (L.lead || 0) * live + 0.3 * beat.energy);
    U.uDrop.value = storm * 0.4;
    // the glitter re-seeds on the sixteenth notes of the beat clock, so it sparkles in time
    U.uSixteenth.value = Math.floor(((beat.kicks || 0) + Math.max(0, Math.min(0.999, L.beatPhase || 0))) * 4);
    U.uMotion.value = motion;
    U.uGlow.value = Math.max(0.4, Math.min(1.8, glowV));
    U.uSat.value = Math.max(0, Math.min(2, colorV)) * (0.85 + 0.15 * flavour.cur.satMul);
    U.uZoom.value = Math.max(0.6, Math.min(1.6, zoomV));
    // the mountains: first seen after a minute at sea, nearest after about six
    const mt = Math.max(0, Math.min(1, (atSea - 60) / 300));
    U.uMount.value = mt * mt * (3 - 2 * mt);
    // Vertigo: the sea becomes a river, and the river goes over the edge, with us on it
    if (fp != null && !world.asked) { world.asked = true; import("./canopy/ride.js").then((m) => { if (alive && world) { world.ride = m.createRide(world.THREE, U); U.uRiver.value = world.ride.rt.texture; } }).catch(() => {}); }
    const on = fp != null && world.ride ? world.ride.frame(st.renderer, L, sec, live, fp) : null;
    U.uRide.value = on ? 1 : 0; U.uHigh.value = on ? on.high : 1;
    U.uYaw.value = on ? on.yaw : 0; if (on) { U.uRoll.value = on.roll; U.uPitch.value = -on.pitch; U.uZoom.value = 1; }
    st.renderer.render(world.scene, world.camera);
  }

  return {
    look,
    frame,
    resize,
    play() {},
    track(index, first) {
      flavour.setTrack(app.tracks.list[index], index, first);
    },
    key() {
      return null;
    },
    dispose() {
      alive = false;
      if (st) st.show(false);
      if (world) { freeScene(world.scene); world.ride?.dispose(); }
      world = null;
    },
  };
}
