// Zen: a moonlit night sea, after Infinite Zen's "Goa Generator" sleeve. A deep indigo sky, lighter
// overhead and darkest at the horizon; the full moon high in the middle (faint maria, a warm rim and a
// soft halo, never rings); a dark cliff of two ridges on the left; a calm sea below, its golden path of
// glitter being the moon's real reflection in the waves. Colours measured from the sleeve (OKLCh: sky
// hue 279 at L 0.25-0.35, glitter gold L 0.82 at hue 75, rock L 0.16).
// The music, all eased so nothing flashes: the bass lifts the swell (the path widens and breaks into
// streaks), the kicks push the crests on, the hats sparkle in the path, the pads breathe the halo, a
// breakdown calms the sea to a mirror and a drop brings the moonlight up over a second or two. The view
// drifts a little with the phrases. Its clip is the whole of track 18: from black, the moon high and a
// thin crescent (the rest in earthshine), filling over half a minute as the view tilts up to it, then
// setting slowly into the sea, warmer and larger as it nears the water, the view following it down and
// its path growing long. On the next track it rises again, warm out of the sea, whitening as it climbs.
import { threeStage, createBeat, freeScene } from "../gfx/three-stage.js";
import { createFlavour } from "../gfx/flavour.js";
import { driveLook } from "../core/drive.js";
import { SECTION } from "../core/util.js";
import { clipProgress } from "../core/clips.js";

const MOON = [-0.02, 1.25]; // the moon above the horizon, in screen units (half the height = 1)
const MOON_R = 0.062;
const HOR = -0.5; // the horizon on the screen (as in the shader)
const FOC = 1.7;
const Y_HIGH = 2.4; // the moon at the clip's start: high overhead (about 55 degrees up)
const CLIP_LEN = 163; // track 18, Goa Generator: the clip is the whole track
const RISE = 24; // seconds of the moonrise after it

const VS = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FS = /* glsl */ `
precision highp float;
uniform vec2 uRes;
uniform float uT, uWave, uSwell, uChop, uCalm, uHalo, uLight, uGlow, uSat, uZoom, uYaw, uPitch, uRoll;
uniform float uFade, uSkyLift, uMoonR, uCliffX, uTwinkle;
uniform float uLook;      // the view tilted up toward the moon (radians)
uniform float uPhaseA;    // the moon's phase angle: 0 full, pi new
uniform float uIllum;     // how much of the moon is lit (0..1)
uniform float uStars;     // the stars, brighter when the moon is thin or down
uniform vec2 uMoon;
uniform vec3 uMoonTint;
varying vec2 vUv;
const float HOR = -0.5;   // the horizon, a quarter up from the bottom
const float FOC = 1.7;
const vec3 SKY_HOR = vec3(0.125, 0.137, 0.267);
const vec3 SKY_MID = vec3(0.173, 0.18, 0.306);
const vec3 SKY_TOP = vec3(0.212, 0.224, 0.349);
const vec3 ROCK = vec3(0.07, 0.064, 0.115);
const vec3 RIDGE = vec3(0.088, 0.095, 0.182);
const vec3 GOLD = vec3(0.95, 0.72, 0.4);
const vec3 RIM = vec3(0.95, 0.835, 0.72);
const vec3 HALO = vec3(1.0, 0.58, 0.3);

float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float h11(float x) { return fract(sin(x * 127.1) * 43758.5453); }
float n11(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h11(i), h11(i + 1.0), f); }
float fbm1(float x) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * n11(x); x = x * 2.07 + 3.1; a *= 0.5; } return s; }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 7.7; a *= 0.5; } return s; }

// the moon's seas where they are on the real moon (as seen from the north): Imbrium, Serenitatis,
// Tranquillitatis, Crisium, Procellarum, Nubium, Fecunditatis, Nectaris; their shores a little rough
float maria(vec2 q) {
  vec2 w = q + (vec2(vn(q * 5.0), vn(q * 5.0 + 9.0)) - 0.5) * 0.12;
  float m = 0.0;
  m += exp(-dot(w - vec2(-0.27, 0.36), w - vec2(-0.27, 0.36)) / 0.055);
  m += exp(-dot(w - vec2(0.14, 0.38), w - vec2(0.14, 0.38)) / 0.02);
  m += exp(-dot(w - vec2(0.26, 0.1), w - vec2(0.26, 0.1)) / 0.03);
  m += exp(-dot(w - vec2(0.62, 0.26), w - vec2(0.62, 0.26)) / 0.008);
  vec2 pr = (w - vec2(-0.5, -0.05)) * vec2(1.0, 0.55);
  m += exp(-dot(pr, pr) / 0.045);
  m += exp(-dot(w - vec2(-0.16, -0.36), w - vec2(-0.16, -0.36)) / 0.018);
  m += exp(-dot(w - vec2(0.5, -0.1), w - vec2(0.5, -0.1)) / 0.012);
  m += exp(-dot(w - vec2(0.34, -0.3), w - vec2(0.34, -0.3)) / 0.007);
  return smoothstep(0.1, 0.95, m) * (0.9 + 0.2 * vn(q * 6.0));
}

// the sky at a point s (x across, y above the horizon), with or without the moon's disc
vec3 heaven(vec2 s, vec2 dm, bool disc, float px) {
  vec3 col = mix(SKY_HOR, SKY_MID, smoothstep(0.0, 0.75, s.y));
  col = mix(col, SKY_TOP, smoothstep(0.6, 1.6, s.y));
  col *= uSkyLift;
  float d = length(dm);
  float out_ = max(d - uMoonR, 0.0);
  col += HALO * (0.2 * exp(-out_ / (0.03 + 0.012 * uHalo)) + 0.05 * exp(-out_ / 0.3)) * uHalo * uMoonTint * (0.2 + 0.8 * uIllum);
  // a few faint stars, kept away from the moon's glare
  vec2 g = s * 48.0;
  vec2 cell = floor(g);
  float hs = h21(cell);
  if (hs > 0.993) {
    vec2 at = vec2(h21(cell + 3.1), h21(cell + 7.7)) * 0.8 + 0.1;
    float dd = length(fract(g) - at) / 48.0 / px;
    float tw = 0.75 + 0.25 * sin(uT * (0.6 + hs * 1.5) + hs * 60.0) * uTwinkle;
    col += vec3(0.85, 0.88, 1.0) * smoothstep(1.3, 0.2, dd) * (0.12 + 0.35 * h21(cell + 1.3)) * tw
      * smoothstep(0.08, 0.35, s.y) * smoothstep(0.25, 0.6, d) * uStars;
  }
  // the cliff: a near ridge rising to the left edge, a farther and paler one behind it; both edges rough
  float u = s.x - uCliffX;
  float rough = (fbm1(u * 9.0) - 0.5) * 0.07 + (fbm1(u * 41.0 + 5.0) - 0.5) * 0.014;
  float hN = 0.66 * pow(clamp((-0.19 - u) / 0.56, 0.0, 1.7), 0.8) + rough * smoothstep(-0.16, -0.32, u);
  float hF = 0.25 * smoothstep(0.0, -0.12, u) * (1.0 + 0.05 * sin(u * 14.0)) + rough * 0.35 * smoothstep(0.0, -0.1, u);
  float inF = smoothstep(hF + px, hF - px, s.y) * step(-0.0001, s.y + 0.02);
  float inN = smoothstep(hN + px, hN - px, s.y);
  vec3 ridge = RIDGE * (0.88 + 0.24 * fbm(vec2(u, s.y) * 16.0)) * uSkyLift;
  float strata = fbm(vec2(u * 1.4, s.y) * 11.0 + 2.0) * 0.7 + fbm(vec2(u * 2.0 + s.y * 1.3, s.y * 0.5) * 34.0) * 0.3;
  vec3 rock = ROCK * (0.6 + 0.8 * strata) * uSkyLift;
  rock += RIM * 0.03 * exp(-max(hN - s.y, 0.0) / 0.006) * uSkyLift; // the moon catching the ridge line
  col = mix(col, ridge, inF);
  col = mix(col, rock, inN);
  if (disc) {
    // the moon: bright, a warm rim, faint maria and craters, crisp edged
    float md = d / uMoonR;
    if (md < 1.2) {
      vec2 q = dm / uMoonR;
      float limb = sqrt(max(0.0, 1.0 - md * md));
      float mare = maria(q);
      float crater = smoothstep(0.66, 0.84, vn(q * 9.0 + 11.0)) * 0.5 + smoothstep(0.72, 0.9, vn(q * 23.0)) * 0.5;
      float tycho = exp(-dot(q - vec2(-0.1, -0.74), q - vec2(-0.1, -0.74)) / 0.002);
      vec3 face = mix(vec3(1.0, 0.99, 0.96), RIM, smoothstep(0.55, 1.0, md));
      face *= (1.06 - 0.11 * mare - 0.02 * crater + 0.06 * tycho) * mix(0.86, 1.0, pow(limb, 0.35));
      // the phase: lit where the sun (below, to the right) reaches; the rest faint in earthshine
      vec3 sunD = vec3(normalize(vec2(0.45, -0.89)) * sin(uPhaseA), cos(uPhaseA));
      float litM = smoothstep(-0.035, 0.05, dot(vec3(q, limb), sunD));
      float edge = smoothstep(1.0, 1.0 - 1.4 * px / uMoonR, md);
      vec3 ash = col + vec3(0.024, 0.026, 0.036) * (1.0 - 0.12 * mare); // the dark part: the sky, a breath lighter
      col = mix(col, mix(ash, face * uMoonTint * 1.04, litM), edge * (1.0 - inN) * (1.0 - inF * step(0.0, s.y)));
    }
  }
  return col;
}

// the sea's slopes: long swells rolling toward us in a narrow fan (so the path stays a column) and a
// fine chop; waves finer than a pixel fade out, so the far sea is a clean mirror
vec2 slope(vec2 xz, float foot, out vec2 un) {
  vec2 g = vec2(0.0);
  un = vec2(0.0);
  float amp = uSwell * (1.0 - 0.75 * uCalm);
  for (int i = 0; i < 9; i++) {
    float fi = float(i);
    float ang = sin(fi * 2.39996) * 0.6;
    vec2 D = vec2(sin(ang), -cos(ang));
    float k = 1.3 * pow(1.42, fi);
    float A = 0.014 / pow(1.36, fi);
    float sp = sqrt(9.8 * k) * 0.32;
    float fade = smoothstep(1.6, 0.4, k * foot);
    g += D * (A * k * cos(dot(D, xz) * k - uWave * sp + fi * 1.9)) * fade * amp;
    un += abs(D) * A * k * (1.0 - fade) * amp * 0.7;
  }
  float e = 0.03;
  vec2 cq = xz * vec2(7.0, 11.0) + vec2(0.0, uWave * 0.6);
  float c0 = vn(cq), cx = vn(cq + vec2(e * 7.0, 0.0)), cz = vn(cq + vec2(0.0, e * 11.0));
  float cf = smoothstep(1.2, 0.2, 60.0 * foot);
  float chop = 0.005 * uChop * (1.0 - 0.8 * uCalm);
  g += vec2(cx - c0, cz - c0) / e * chop * cf;
  un += vec2(0.6, 1.0) * chop * 2.2 * (1.0 - cf);
  return g;
}

vec3 yaw(vec3 d) { float c = cos(uYaw), s = sin(uYaw); return vec3(c * d.x + s * d.z, d.y, -s * d.x + c * d.z); }
vec2 toSky(vec3 d) { return vec2(d.x / d.z * FOC, d.y / d.z * FOC); }

void main() {
  vec2 p0 = (vUv - 0.5) * 2.0;
  p0.x *= uRes.x / uRes.y;
  float px = 2.0 / uRes.y / uZoom;
  float cr = cos(uRoll), sr = sin(uRoll);
  vec2 q0 = vec2(p0.x, p0.y - HOR);
  p0 = vec2(cr * q0.x + sr * q0.y, -sr * q0.x + cr * q0.y) + vec2(0.0, HOR + uPitch);
  vec2 p = p0 / uZoom + vec2(0.0, HOR - HOR / uZoom);
  // each pixel's ray, the view tilted up by uLook: the horizon sinks away as we look up at the moon
  vec3 d0 = normalize(vec3(p.x, p.y - HOR, FOC));
  float cl = cos(uLook), sl = sin(uLook);
  vec3 dir = vec3(d0.x, d0.y * cl + d0.z * sl, -d0.y * sl + d0.z * cl);
  vec3 c;
  if (dir.y >= 0.0) {
    // the moon where it lands on the screen, drawn round there as a photograph shows it
    vec3 Mc = normalize(vec3(uMoon, FOC));
    float cy = cos(uYaw), sy = sin(uYaw);
    Mc = vec3(cy * Mc.x - sy * Mc.z, Mc.y, sy * Mc.x + cy * Mc.z);
    Mc = vec3(Mc.x, Mc.y * cl - Mc.z * sl, Mc.y * sl + Mc.z * cl);
    vec2 pm = vec2(Mc.x / Mc.z * FOC, Mc.y / Mc.z * FOC + HOR);
    vec2 sk = toSky(yaw(dir));
    c = heaven(sk, Mc.z > 0.0 ? p - pm : vec2(99.0), true, px);
  } else {
    float dy = -dir.y / dir.z * FOC; // how far below the horizon, in screen units of the level view
    float t = 1.0 / -dir.y;
    vec2 xz = dir.xz * t;
    float foot = length(fwidth(xz));
    vec2 un;
    vec2 g = slope(xz, foot, un);
    vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
    vec3 R = reflect(dir, n);
    R.y = max(R.y, 0.003);
    float fr = 0.02 + 0.98 * pow(1.0 - max(dot(n, -dir), 0.0), 5.0);
    vec2 sr = toSky(yaw(R));
    vec3 refl = heaven(sr, sr - uMoon, false, px) * 0.62;
    vec3 body = mix(vec3(0.062, 0.075, 0.17), vec3(0.11, 0.118, 0.215), smoothstep(0.0, 0.45, dy)) * uSkyLift;
    c = mix(body, refl, clamp(fr * 1.1, 0.0, 1.0));
    // the moon's path: the disc reflected in each wave facet (a lower virtual moon, as a long lens sees it)
    // Waves too fine for the pixel still tilt the water: they spread the reflection (more up and down
    // than across, the crests running along the horizon), so far off the path is a soft gold column
    vec3 M = normalize(vec3(uMoon.x, clamp(uMoon.y * 0.2, 0.015, 0.26), FOC));
    vec3 Rs = normalize(yaw(R));
    float ax = atan(Rs.x, Rs.z) - atan(M.x, M.z);
    float ay = asin(Rs.y) - asin(M.y);
    float wx = 0.05 + 1.5 * un.x, wy = 0.042 + 2.2 * un.y;
    float e2 = ax * ax / (wx * wx) + ay * ay / (wy * wy);
    float glit = smoothstep(1.0, 0.15, e2) * pow(0.05 * 0.028 / (wx * wy), 0.3) * 1.25;
    // crest lines through the path wherever the pixels can hold them: it reads as water, never a blur
    float fz = fwidth(xz.y);
    float sn = vn(vec2(xz.x * 0.7, xz.y * 2.6 + uWave * 0.5)) * 0.65 + vn(vec2(xz.x * 1.6, xz.y * 7.0 - uWave * 0.8)) * 0.35;
    float nearLines = smoothstep(1.4, 0.35, 7.0 * fz);
    // far off, where the crests are finer than the pixels, lines about six pixels apart that drift
    float far = vn(vec2(xz.x * 0.45, dy * uRes.y * 0.16 + uWave * 0.35)) * 0.7 + vn(vec2(xz.x * 1.3, dy * uRes.y * 0.31 - uWave * 0.5)) * 0.3;
    glit *= mix(0.3 + 1.4 * smoothstep(0.3, 0.72, far), 0.25 + 1.5 * smoothstep(0.25, 0.75, sn), nearLines);
    vec3 gold = mix(vec3(1.0, 0.78, 0.45), GOLD, smoothstep(0.0, 0.3, dy));
    c += gold * glit * uLight * uMoonTint;
    c = mix(c, SKY_HOR * 0.9 * uSkyLift, exp(-dy * 70.0) * 0.45); // the seam where the sea meets the sky
  }
  c *= uGlow * uFade;
  float lum = dot(c, vec3(0.3, 0.55, 0.15));
  c = max(vec3(0.0), mix(vec3(lum), c, uSat));
  c += (h21(gl_FragCoord.xy + fract(uT) * 91.0) - 0.5) / 255.0; // dither: no banding in the dark blues
  gl_FragColor = vec4(c, 1.0);
}`;

export function createZen(app) {
  let alive = true;
  let st = null;
  let world = null;
  const beat = createBeat();
  const flavour = createFlavour({ sat: [0.9, 0.85, 0.3], satDefault: 1 });
  const look = { glow: 1, pixel: 1, zoom: 1, spin: 1, folds: 0, trail: 0, motion: 1, morph: 1, color: 1, depth: 1 };
  let restS = 1;
  let appear = 0;
  let clock = 0; // beats, nudged to the kicks
  let wave = 0;
  let t = 0;
  let swellS = 0.6;
  let chopS = 0.5;
  let calmS = 0;
  let haloS = 1;
  let lightS = 1;
  let dropS = 0;
  let lookUp = 0; // the view's tilt up toward the moon
  let phaseS = 1;
  let riseT = 999;
  let riseFrom = MOON[1];
  const sm = {};
  const ease = (k, v, rate, sec) => (sm[k] = sm[k] == null ? v : sm[k] + (v - sm[k]) * Math.min(1, sec * rate));

  threeStage(app).then((stage) => {
    if (!alive || !stage) return;
    st = stage;
    const { THREE } = stage;
    const scene = new THREE.Scene();
    const U = {
      uRes: { value: new THREE.Vector2(1, 1) }, uT: { value: 0 }, uWave: { value: 0 }, uSwell: { value: 0.6 }, uChop: { value: 0.5 }, uCalm: { value: 0 },
      uHalo: { value: 1 }, uLight: { value: 1 }, uGlow: { value: 1 }, uSat: { value: 1 }, uZoom: { value: 1 }, uYaw: { value: 0 }, uPitch: { value: 0 }, uRoll: { value: 0 },
      uFade: { value: 0 }, uSkyLift: { value: 1 }, uMoonR: { value: MOON_R }, uCliffX: { value: -0.7 }, uTwinkle: { value: 1 },
      uMoon: { value: new THREE.Vector2(...MOON) }, uMoonTint: { value: new THREE.Vector3(1, 1, 1) },
      uLook: { value: 0 }, uPhaseA: { value: 0 }, uIllum: { value: 1 }, uStars: { value: 1 },
    };
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, depthTest: false, depthWrite: false, toneMapped: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    scene.add(quad);
    world = { THREE, scene, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), U };
    if (window.xylon) window.xylon.zen = world;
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
    const restGoal = Math.max(app.rest, paused && !intro ? 1 : 0);
    restS += (restGoal - restS) * Math.min(1, sec * (restGoal > restS ? 1.2 : 0.9));
    const live = 1 - restS;
    appear = Math.min(1, appear + sec / 1.4);
    const fade = appear * appear * (3 - 2 * appear);
    beat.update(L, sec, restS);
    flavour.blend(Math.min(1, 0.06 * dt));
    driveLook(look, app.lookUser, L, { dynamic: app.lookDynamic, rest: restS, punch: Math.max(0, beat.thump), variant: "swarm" });
    const motion = Math.max(0.2, Math.min(2, ease("motion", look.motion || 1, 0.3, sec)));
    const glowV = ease("glow", look.glow || 1, 0.25, sec);
    const zoomV = ease("zoom", look.zoom || 1, 0.2, sec);
    const colorV = ease("color", look.color ?? 1, 0.3, sec);

    // the beat clock: phrases of 32 and 64 beats move the view
    const beatLen = Math.max(0.25, L.beatLen || 0.43);
    clock += (sec / beatLen) * live;
    if (L.beat && live > 0.5) {
      const off = beat.kicks - clock;
      clock += Math.max(-0.33, Math.min(0.33, off * 0.25));
    }
    const section = L.section;
    const brk = section === SECTION.break;
    const build = section === SECTION.build;
    if (beat.drop) dropS = 1;
    dropS = Math.max(0, dropS - sec / 2.5);
    const drop = dropS * dropS * (3 - 2 * dropS);

    // the sea: the bass lifts the swell, the kicks push the crests on, the hats raise a sparkling chop,
    // a breakdown calms it to a mirror
    const swellGoal = (0.55 + 0.85 * (L.bass || 0) * live + 0.25 * beat.energy * live + 0.3 * drop) * motion;
    swellS += (swellGoal - swellS) * Math.min(1, sec * (swellGoal > swellS ? 0.9 : 0.4));
    const chopGoal = (0.35 + 1.1 * (L.hats || 0) * live + (build ? 0.4 : 0)) * motion;
    chopS += (chopGoal - chopS) * Math.min(1, sec * (chopGoal > chopS ? 2.5 : 0.8));
    calmS += ((brk ? 1 : 0) - calmS) * Math.min(1, sec * 0.35);
    wave += sec * (0.55 + 1.4 * Math.max(0, beat.thump) * live) * (0.15 + 0.85 * live) * motion;
    t += sec;
    // the light: the pads breathe the halo, a drop brings the moonlight up
    const haloGoal = 0.85 + 0.45 * (L.pad || 0) * live + 0.4 * drop;
    haloS += (haloGoal - haloS) * Math.min(1, sec * 0.5);
    const lightGoal = (0.85 + 0.2 * beat.energy * live + 0.35 * drop) * (1 - 0.15 * restS);
    lightS += (lightGoal - lightS) * Math.min(1, sec * 0.6);

    // the view: a slow drift across with the 64-beat phrase, the horizon breathing with the 32
    const ph = (clock / 64) * Math.PI * 2;
    const drift = ease("drift", (0.4 + 0.6 * live) * motion, 0.2, sec);
    U.uYaw.value = 0.045 * Math.sin(ph) * drift;
    U.uPitch.value = 0.012 * Math.sin((clock / 32) * Math.PI * 2) * drift;
    U.uRoll.value = 0.0035 * Math.sin((clock / 16) * Math.PI * 2 + 1.0) * drift;

    // the clip, over the whole track: the moon high and thin, filling over half a minute while the view
    // tilts up to it, then setting slowly into the sea with the view following it down. After it (the
    // next track) the moon rises again out of the sea to its place
    const cp = clipProgress(app, "zen", "moonset");
    let from = 1;
    let y;
    let phase;
    let lookGoal;
    const smooth = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
    const setY = -1.4 * MOON_R * 1.28;
    if (cp !== null) {
      const at = cp * CLIP_LEN;
      from = smooth(at / 5);
      phase = 0.06 + 0.94 * smooth((at - 1) / 31);
      y = Y_HIGH + (setY - Y_HIGH) * smooth((at - 34) / (CLIP_LEN - 34));
      riseFrom = y;
      riseT = 0;
      const elev = Math.atan2(y, FOC);
      const soft = (x) => 0.5 * (x + Math.sqrt(x * x + 0.0016)) - 0.02;
      const start = soft(elev - Math.atan2(0.8 - HOR, FOC)); // the moon near the top of the view
      const track = soft(elev - Math.atan2(0.25 - HOR, FOC)); // the moon a little above the middle
      lookGoal = start + (track - start) * smooth((at - 2) / 26);
      lookUp = lookGoal;
      phaseS = phase;
    } else {
      // out of the clip: the moon rises from where it was (below the sea after the set) to its place
      riseT += sec;
      const k = smooth(riseT / RISE);
      y = riseFrom + (MOON[1] - riseFrom) * k;
      phaseS += (1 - phaseS) * Math.min(1, sec * 0.3);
      phase = phaseS;
      lookUp += (0 - lookUp) * Math.min(1, sec * 0.35);
    }
    const illum = (1 - Math.cos(Math.PI * phase)) / 2;
    const low = 1 - smooth(y / 0.7); // near the horizon: larger and warmer
    const r = MOON_R * (1 + 0.28 * low);
    const up = smooth((y + r) / (2 * r)); // how much of the disc is above the sea
    const moonlight = illum * smooth((y + r) / 0.6);
    U.uMoon.value.set(MOON[0], y);
    U.uMoonR.value = r;
    U.uMoonTint.value.set(1, 1 - 0.38 * low, 1 - 0.66 * low);
    U.uSkyLift.value = 0.5 + 0.5 * moonlight;
    U.uLook.value = lookUp;
    U.uPhaseA.value = Math.PI * (1 - phase);
    U.uIllum.value = illum;
    U.uStars.value = 0.9 + 1.6 * (1 - moonlight);
    const lightMoon = illum * up;

    const v = app.view;
    const asp = v.width / v.height;
    U.uCliffX.value = asp >= 1 ? -0.26 - 0.3 * (asp - 1) : -0.26 * asp + 0.02;
    U.uRes.value.set(st.renderer.domElement.width, st.renderer.domElement.height);
    U.uT.value = t;
    U.uWave.value = wave;
    U.uSwell.value = swellS;
    U.uChop.value = chopS;
    U.uCalm.value = calmS;
    U.uHalo.value = haloS * Math.min(1.5, Math.max(0.5, glowV));
    U.uLight.value = lightS * lightMoon;
    U.uTwinkle.value = 0.3 + 0.7 * live;
    U.uGlow.value = (0.92 + 0.08 * Math.min(1.5, glowV)) * (1 - 0.12 * restS);
    U.uSat.value = Math.max(0, Math.min(2, colorV)) * (0.85 + 0.15 * flavour.cur.satMul);
    U.uZoom.value = Math.max(0.94, Math.min(1.08, 1 + 0.35 * (zoomV - 1))); // a breath only: the moon keeps its place
    U.uFade.value = fade * from;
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
