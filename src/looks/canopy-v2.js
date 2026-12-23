// Canopy V2 (draft 5): a sunset at sea, after the "Future Prophecy" sleeve and K.U.R.O.'s "Charm". The sky
// of fire orange, magenta and violet cloud streaks raying out from the horizon, floating and billowing like
// clouds, and a soft cloud deck drifting overhead; the sun in the middle, its lower edge touching the
// water, the horizon round it burning orange; a real sea of rolling waves below, mirror-like far off and
// dark near, reflecting the sky, with the sun's path of glitter running down the water toward us.
// The music: every kick swells the sun and flashes its glitter path; the bass lifts the swell; the hats
// make the glitter sparkle (re-seeded on the sixteenths); the clouds float at the track's tempo; pads
// and leads warm the sky; a drop floods the light. Pause: the clouds and the waves slow to a drift.
import { threeStage, createBeat, freeScene } from "../gfx/three-stage.js";
import { createFlavour } from "../gfx/flavour.js";
import { driveLook } from "../core/drive.js";

const VS = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FS = /* glsl */ `
precision highp float;
uniform vec2 uRes;
uniform float uT, uTravel, uDrift, uWave, uPortal, uSwell, uKick, uBass, uHats, uEnergy, uLive, uGlow, uSat, uZoom;
uniform float uDrop, uWarm, uMotion, uSixteenth, uBillow, uSail, uRoll, uPitch;
varying vec2 vUv;
const float HOR = -0.16;                  // the horizon
const float FOC = 1.6;                    // focal length (screen units)
const vec2 SUN = vec2(0.0, HOR + 0.032);  // the sun, its lower edge in the water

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

// the sky: cloud streaks raying out from the horizon's centre, streaming outward with the tempo and
// floating: the whole field drifts sideways and billows (a slow warp that never stops changing)
vec3 sky(vec2 p) {
  vec2 d = p - vec2(0.0, HOR);
  float r = length(d) + 1e-3;
  float a = atan(d.x, max(d.y, 0.0) + 0.02);
  float lr = log(r);
  vec2 bw = vec2(vn(vec2(a * 2.2 + uDrift * 0.5, lr * 1.4 + uBillow * 0.03)), vn(vec2(a * 2.2 + 7.1, lr * 1.4 - uDrift * 0.4 - uBillow * 0.025))) - 0.5;
  float n = fbm(vec2(a * 4.0 + uDrift * 0.3 + bw.x * 1.1, lr * 1.5 - uTravel + bw.y * 0.9));
  float n2 = fbm(vec2(a * 9.0 + 3.0 - uDrift * 0.45 + bw.y * 1.4, lr * 2.3 - uTravel * 1.3 + bw.x));
  float hgt = clamp((p.y - HOR) / 1.2, 0.0, 1.0);
  vec3 deep = vec3(0.09, 0.05, 0.3), violet = vec3(0.4, 0.15, 0.68), magenta = vec3(0.86, 0.17, 0.6), fire = vec3(1.0, 0.34, 0.07), haze = vec3(0.97, 0.86, 0.96);
  vec3 c = mix(violet, deep, smoothstep(0.3, 1.0, hgt));
  c = mix(c, magenta, smoothstep(0.42, 0.66, n2) * 0.7);
  c = mix(c, fire, smoothstep(0.5, 0.76, n + 0.12 * (1.0 - hgt)) * (0.55 + 0.45 * uWarm));
  c += vec3(1.0, 0.6, 0.35) * pow(smoothstep(0.62, 0.9, n), 2.0) * 0.35;
  c = mix(c, haze, exp(-hgt * 10.0) * 0.6);
  // a cloud deck overhead, in perspective, floating toward us and across; lit from below by the low sun
  float dy = p.y - HOR;
  vec3 dir = normalize(vec3(p.x, dy, FOC));
  vec2 xz = dir.xz / max(dir.y, 0.02) * 0.45 + vec2(uDrift * 0.2, uSail * 0.12); // passing over us as we sail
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
vec4 sun(vec2 p) {
  vec2 d = p - SUN;
  d.y /= 0.86;
  float r = length(d);
  float R = 0.05;
  float aa = fwidth(r) * 1.2 + 1e-4;
  float disc = smoothstep(R + aa, R - aa, r);
  float mu = sqrt(max(0.0, 1.0 - (r / R) * (r / R)));
  float low = clamp((SUN.y + R * 0.86 - p.y) / (2.0 * R * 0.86), 0.0, 1.0);
  vec3 core = mix(vec3(1.0, 0.52, 0.16), vec3(1.0, 0.86, 0.58), pow(mu, 0.55));
  core = mix(core, vec3(0.98, 0.32, 0.1), smoothstep(0.5, 1.0, low) * 0.7);
  core *= 1.05 + 0.1 * uSwell + 0.25 * uDrop;
  float up = max(p.y - HOR, 0.0);
  vec3 c = vec3(1.0, 0.62, 0.32) * exp(-r / (R * 1.8)) * (0.32 + 0.1 * uSwell + 0.06 * uPortal);
  c += vec3(1.0, 0.45, 0.28) * exp(-r / (R * 6.0)) * (0.16 + 0.05 * uSwell);
  c += vec3(1.0, 0.36, 0.1) * exp(-up / 0.045) * exp(-abs(p.x) / 0.5) * (0.45 + 0.3 * uWarm);
  c += vec3(1.0, 0.22, 0.42) * exp(-up / 0.16) * exp(-abs(p.x) / 1.1) * (0.16 + 0.1 * uWarm);
  // the disc covers the glow and the sky behind it, so its colours stay true
  return vec4(mix(c, core, disc), disc);
}

vec3 heaven(vec2 p) {
  vec4 s = sun(p);
  return sky(p) * (0.55 + 0.25 * uLive) * (1.0 - s.a) + s.rgb;
}

// the sea's surface slope at a point (world units, camera one unit above the water): eight swells from
// different directions, longer ones slower (deep-water waves), and a fine chop; waves finer than a pixel
// fade out so the far sea is a clean mirror
vec2 slope(vec2 xz, float foot) {
  vec2 g = vec2(0.0);
  float amp = (0.6 + 0.8 * uBass * uMotion);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float ang = 1.3 + fi * 2.39996 * 0.42 + sin(fi * 3.1) * 0.5;
    vec2 D = vec2(cos(ang), sin(ang));
    float k = 1.6 * pow(1.45, fi);
    float A = 0.011 / pow(1.38, fi);
    float sp = sqrt(9.8 * k) * 0.35;
    float fade = smoothstep(1.6, 0.4, k * foot);
    g += D * (A * k * cos(dot(D, xz) * k - uWave * sp + fi * 1.7)) * fade * amp;
  }
  // chop: the gradient of a small noise, also faded with distance
  float e = 0.03;
  vec2 cq = xz * 9.0 + vec2(uWave * 0.6, -uWave * 0.9);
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
  p0 = vec2(cr * q0.x + sr * q0.y, -sr * q0.x + cr * q0.y) + vec2(0.0, HOR + uPitch);
  vec2 p = SUN + (p0 - SUN) / uZoom;
  vec3 c;
  if (p.y >= HOR) {
    c = heaven(p);
  } else {
    // the sea, seen from one unit above it: each pixel's ray meets the water, the waves tilt the surface,
    // and it reflects the sky (Fresnel: a mirror at a glance far off, dark and deep looking down)
    float dy = HOR - p.y;
    vec3 dir = normalize(vec3(p.x, -dy, FOC));
    float t = 1.0 / -dir.y;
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
    float spark = 0.8 + 0.3 * step(0.55, h21(floor(xz * 40.0) + uSixteenth)) * uHats;
    float glit = (pow(sd, 1400.0) * 7.0 * spark + pow(sd, 220.0) * 0.1) * (0.35 + 0.65 * smoothstep(0.0, 0.12, dy));
    vec3 gold = mix(vec3(1.0, 0.5, 0.18), vec3(1.0, 0.78, 0.5), smoothstep(0.0, 0.5, dy));
    c += gold * glit * (0.75 + 0.3 * uKick + 0.15 * uEnergy * uLive);
    // haze where the sea meets the sky
    c = mix(c, vec3(0.95, 0.7, 0.8), exp(-dy * 45.0) * 0.35);
  }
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
  let storm = 0;
  let swell = 0;

  threeStage(app).then((stage) => {
    if (!alive || !stage) return;
    st = stage;
    const { THREE } = stage;
    const scene = new THREE.Scene();
    const U = {
      uRes: { value: new THREE.Vector2(1, 1) }, uT: { value: 0 }, uTravel: { value: 0 }, uDrift: { value: 0 }, uWave: { value: 0 }, uKick: { value: 0 }, uPortal: { value: 0.5 }, uSwell: { value: 0 },
      uBass: { value: 0 }, uHats: { value: 0 }, uEnergy: { value: 0 }, uLive: { value: 0 }, uGlow: { value: 1 }, uSat: { value: 1 }, uZoom: { value: 1 },
      uDrop: { value: 0 }, uWarm: { value: 0.5 }, uMotion: { value: 1 }, uSixteenth: { value: 0 }, uBillow: { value: 0 }, uSail: { value: 0 }, uRoll: { value: 0 }, uPitch: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, depthTest: false, depthWrite: false, toneMapped: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    scene.add(quad);
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    world = { THREE, scene, camera, U };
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
    const motion = Math.max(0.2, Math.min(2, look.motion || 1));
    const spin = Math.max(0, Math.min(2, look.spin ?? 1));
    clock += sec;
    const beatLen = Math.max(0.25, L.beatLen || 0.43);
    const kickless = (L.sinceKick == null ? 9 : L.sinceKick) > 1.5;
    if (beat.drop) storm = 1;
    storm = Math.max(0, storm - sec * 0.6);

    // tempo: the sky streams outward and the clouds float at the track's pace (Spin scales the float);
    // half pace in a breakdown, a drift when paused. The waves roll on, slower when paused
    const pace = held ? 0.06 : intro ? 0.15 : live * (kickless ? 0.5 : 1) + 0.06;
    travel += (sec / (beatLen * 16)) * pace * (1 + 2 * storm);
    drift += (sec / (beatLen * 8)) * pace * (0.4 + 0.6 * spin) * (1 + storm);
    // the clouds billow (change shape) at the Morph rate
    billow += sec * Math.max(0.25, Math.min(2, look.morph || 1)) * (held ? 0.3 : 0.5 + 0.5 * live) * 1.6;
    // sailing toward the sun at the track's pace: about two boat lengths a beat
    sail += (sec / beatLen) * 0.32 * pace * (0.6 + 0.4 * motion) * (1 + storm);
    wave += sec * (held ? 0.35 : 0.6 + 0.4 * live) * (0.7 + 0.3 * motion);
    // the kick: the sun swells and its glitter path flashes, at once, and both fall back inside the beat
    swell += (Math.max(0, beat.thump) - swell) * Math.min(1, sec * (beat.thump > swell ? 16 : 3));

    U.uRes.value.set(st.renderer.domElement.width, st.renderer.domElement.height);
    U.uT.value = clock;
    U.uTravel.value = travel;
    U.uDrift.value = drift;
    U.uWave.value = wave;
    U.uBillow.value = billow;
    U.uSail.value = sail;
    // the bow on the bar, the roll over two, locked to the beat clock; still when paused
    const bars = ((beat.kicks || 0) + Math.max(0, Math.min(0.999, L.beatPhase || 0))) / 4;
    U.uPitch.value = (0.006 * Math.sin(bars * Math.PI * 2) + 0.003 * Math.sin(clock * 0.37)) * (0.3 + 0.7 * live) * motion;
    U.uRoll.value = (0.005 * Math.sin(bars * Math.PI) + 0.002 * Math.sin(clock * 0.23)) * (0.3 + 0.7 * live) * motion;
    U.uPortal.value = (0.35 + 0.65 * beat.energy) * live + (held ? 0.25 : intro ? 0.35 : 0) + storm * 0.6;
    U.uSwell.value = swell * live * motion;
    U.uKick.value = Math.max(0, beat.thump) * live * motion;
    U.uBass.value = (L.bass || 0) * live;
    U.uHats.value = (L.hats || 0) * live;
    U.uEnergy.value = beat.energy;
    U.uLive.value = live;
    U.uWarm.value = Math.min(1, 0.3 + 0.5 * (L.pad || 0) + 0.4 * (L.lead || 0) * live + 0.3 * beat.energy);
    U.uDrop.value = storm;
    // the glitter re-seeds on the sixteenth notes of the beat clock, so it sparkles in time
    U.uSixteenth.value = Math.floor(((beat.kicks || 0) + Math.max(0, Math.min(0.999, L.beatPhase || 0))) * 4);
    U.uMotion.value = motion;
    U.uGlow.value = Math.max(0.4, Math.min(1.8, look.glow || 1));
    U.uSat.value = Math.max(0, Math.min(2, look.color ?? 1)) * (0.85 + 0.15 * flavour.cur.satMul);
    U.uZoom.value = Math.max(0.6, Math.min(1.6, look.zoom || 1)) * (1 + 0.008 * swell * live * motion);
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
      if (world) freeScene(world.scene);
      world = null;
    },
  };
}
