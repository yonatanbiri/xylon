// Zen: a moonlit night sea, after Infinite Zen's "Goa Generator" sleeve. A deep indigo sky, lighter
// overhead and darkest at the horizon; the full moon high in the middle (faint maria, a warm rim and a
// soft halo, never rings); dark headlands on the left; a calm sea below, its golden path being the moon's
// real reflection, unbroken and flat where it meets the horizon. We are on a boat, sailing toward the moon:
// the water comes toward us and passes under, and the headlands (a real coast, traced in 3D) draw near,
// tower on the left, go by one after another and leave the open sea ahead. Colours measured from the sleeve (OKLCh: sky
// hue 279 at L 0.25-0.35, glitter gold L 0.82 at hue 75, rock L 0.16).
// The music, all eased so nothing flashes: the bass lifts the swell (the path widens and breaks into
// streaks), the kicks push the crests on, the hats sparkle in the path, the pads breathe the halo, a
// breakdown calms the sea to a mirror and a drop brings the moonlight up over a second or two. The view
// drifts a little with the phrases. Its clip is the whole of track 18: the moon
// stands high from the first moment and, as the track goes on, sinks slowly toward the water, warming and
// swelling as it nears it, its path growing long, and sets into the sea as the track ends. It never rises
// out of the sea: if Zen plays on, the scene dips to black and comes back with the moon high. Before the track is
// over we have gone down into the sea after it: twenty seconds of falling through the dark toward a far red light.
import { createEmberV2 } from "./ember-v2.js";
import { threeStage, createBeat, freeScene } from "../gfx/three-stage.js";
import { createFlavour } from "../gfx/flavour.js";
import { driveLook } from "../core/drive.js";
import { SECTION } from "../core/util.js";
import { clipProgress } from "../core/clips.js";

const MOON = [-0.02, 1.25]; // the moon above the horizon, in screen units (half the height = 1)
const MOON_R = 0.062;
const CLIP_LEN = 163; // track 18, Goa Generator: the clip is the whole track
const DIVE = 20; // over its last seconds the moon has set, and we go down into the sea after it, toward One Love's red disc (ember-v2.js)
const OPEN = 3; // the scene fades up from black over this many seconds
const DIP = 2.5; // after the moonset: this long to black, then twice as long back, the moon high again

const SPEED = 1.55; // the boat, in units a second (one unit is the eye's height over the water, about 2.5 m)
const PAST = 290; // by here the whole coast is behind us
const AWAY = -300; // and from here it is still lost in the haze: off its clip the voyage goes round

// the coast on the left, as a map of heights: a tall cape, a long flat-topped headland, a last low one with
// a rock standing off it. x is across (the boat sails along x = 0), z ahead
const COAST = { x0: -150, x1: -6, z0: 20, z1: 340, w: 288, h: 640 };
function makeCoast(THREE) {
  const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
  const ridged = (x, y) => { let v = 0, a = 0.5; for (let k = 0; k < 5; k += 1) { v += a * (1 - Math.abs(2 * noise(x, y) - 1)); [x, y] = [1.6 * x - 1.2 * y + 7.1, 1.2 * x + 1.6 * y + 3.7]; a *= 0.5; } return v; };
  const step = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  // [centre x, z, radius x, z, height, how flat its top is]
  const heads = [[-92, 80, 62, 36, 44, 0], [-92, 158, 58, 34, 25, 1], [-98, 218, 54, 24, 16, 0.6], [-33, 196, 6, 7, 8, 0.4]];
  const { x0, x1, z0, z1, w, h } = COAST;
  const px = new Float32Array(w * h);
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    const x = x0 + ((i + 0.5) / w) * (x1 - x0), z = z0 + ((j + 0.5) / h) * (z1 - z0);
    const wx = x + (noise(x * 0.07, z * 0.07 + 40) - 0.5) * 12 + (noise(x * 0.23, z * 0.23) - 0.5) * 4;
    const wz = z + (noise(x * 0.07 + 90, z * 0.07) - 0.5) * 12 + (noise(x * 0.23 + 50, z * 0.23) - 0.5) * 4;
    const rock = ridged(x * 0.05 + 3, z * 0.05 + 8);
    let top = -6;
    for (const [cx, cz, rx, rz, H, flat] of heads) {
      const small = rx < 10;
      const u = 1 - Math.hypot(((small ? x : wx) - cx) / rx, ((small ? z : wz) - cz) / rz);
      const rise = u <= 0 ? u * 8 : H * ((1 - flat) * Math.min(1, u * 1.25) ** 0.85 + flat * (0.86 * step(0, 0.3, u) + 0.14 * u)) * (0.72 + 0.45 * rock);
      top = Math.max(top, rise);
    }
    px[j * w + i] = top;
  }
  const half = new Uint16Array(px.length);
  for (let i = 0; i < px.length; i += 1) half[i] = THREE.DataUtils.toHalfFloat(px[i]);
  const t = new THREE.DataTexture(half, w, h, THREE.RedFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
// the rock's fine relief, a square that repeats
function makeRock(THREE) {
  const N = 256, px = new Uint8Array(N * N);
  const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (u, v, n) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); const c = (p, q) => hash((p % n) + n * 7, (q % n) + n * 3); return (c(i, j) * (1 - a) + c(i + 1, j) * a) * (1 - b) + (c(i, j + 1) * (1 - a) + c(i + 1, j + 1) * a) * b; };
  for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) {
    let v = 0, a = 0.5;
    for (let n = 6; n <= 96; n *= 2) { v += a * (1 - Math.abs(2 * noise(i / N, j / N, n) - 1)); a *= 0.55; }
    px[j * N + i] = Math.min(255, v * 235);
  }
  const t = new THREE.DataTexture(px, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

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
uniform float uFade, uSkyLift, uMoonR, uTwinkle, uSail, uShore;
uniform sampler2D uCoast, uRock;
uniform vec2 uMoon;
uniform float uEyeH, uLine, uDeep, uFall, uDiscR, uDiscY, uDiscLit, uDiscTurn; // the dive: the eye over the water, the waterline up the picture, how deep (0..1), the way fallen; the disc below
uniform vec3 uMoonTint;
varying vec2 vUv;
const float HOR = -0.5;   // the horizon, a quarter up from the bottom
const float FOC = 1.7;
const vec3 SKY_HOR = vec3(0.125, 0.137, 0.267);
const vec3 SKY_MID = vec3(0.173, 0.18, 0.306);
const vec3 SKY_TOP = vec3(0.212, 0.224, 0.349);
const vec3 ROCK = vec3(0.07, 0.064, 0.115);
const vec3 GOLD = vec3(0.95, 0.72, 0.4);
const vec3 RIM = vec3(0.95, 0.835, 0.72);
const vec3 HALO = vec3(1.0, 0.58, 0.3);

float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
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
vec3 heaven(vec2 s, bool disc, float px) {
  vec3 col = mix(SKY_HOR, SKY_MID, smoothstep(0.0, 0.75, s.y));
  col = mix(col, SKY_TOP, smoothstep(0.6, 1.6, s.y));
  col *= uSkyLift;
  vec2 dm = s - uMoon;
  float d = length(dm);
  float out_ = max(d - uMoonR, 0.0);
  col += HALO * (0.2 * exp(-out_ / (0.03 + 0.012 * uHalo)) + 0.05 * exp(-out_ / 0.3)) * uHalo * uMoonTint;
  // a few faint stars, kept away from the moon's glare
  vec2 g = s * 48.0;
  vec2 cell = floor(g);
  float hs = h21(cell);
  if (hs > 0.993) {
    vec2 at = vec2(h21(cell + 3.1), h21(cell + 7.7)) * 0.8 + 0.1;
    float dd = length(fract(g) - at) / 48.0 / px;
    float tw = 0.75 + 0.25 * sin(uT * (0.6 + hs * 1.5) + hs * 60.0) * uTwinkle;
    col += vec3(0.85, 0.88, 1.0) * smoothstep(1.3, 0.2, dd) * (0.12 + 0.35 * h21(cell + 1.3)) * tw
      * smoothstep(0.08, 0.35, s.y) * smoothstep(0.25, 0.6, d) * uSkyLift;
  }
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
      float edge = smoothstep(1.0, 1.0 - 1.4 * px / uMoonR, md);
      col = mix(col, face * uMoonTint * 1.04, edge);
    }
  }
  return col;
}

// the coast: its height at a point, and a ray traced against it. Gives how much of the pixel is land (its
// outline is smoothed over a pixel) and how far off it is
const vec4 MAP = vec4(${COAST.x0.toFixed(1)}, ${COAST.z0.toFixed(1)}, ${(COAST.x1 - COAST.x0).toFixed(1)}, ${(COAST.z1 - COAST.z0).toFixed(1)});
float ground(vec2 q, float lod) {
  float h = textureLod(uCoast, (q - MAP.xy) / MAP.zw, 0.0).r;
  return h + (textureLod(uRock, q * 0.045, lod).r - 0.5) * 5.0 * smoothstep(0.0, 5.0, h) + (textureLod(uRock, q.yx * 0.19, lod + 2.0).r - 0.5) * 1.1 * smoothstep(0.0, 2.0, h);
}
float land(vec3 ro, vec3 rd, float tmax, float ang, int steps, out float at) {
  at = 0.0;
  if (rd.x > -1e-4) return 0.0;
  float t = max(0.05, (-22.0 - ro.x) / rd.x);
  float end = min(tmax, (MAP.x - ro.x) / rd.x);
  if (rd.z > 0.0) end = min(end, (MAP.y + MAP.w - ro.z) / rd.z);
  if (rd.y > 0.0) end = min(end, (52.0 - ro.y) / rd.y);
  if (t >= end) return 0.0;
  float near = 1e3, last = t;
  for (int i = 0; i < steps; i++) {
    vec3 q = ro + rd * t;
    float lod = log2(max(1.0, t * ang * 11.5));
    float c = q.y - ground(q.xz, lod);
    if (c < 0.0) {
      float a = last, b = t;
      for (int k = 0; k < 5; k++) {
        float m = 0.5 * (a + b);
        vec3 w = ro + rd * m;
        if (w.y < ground(w.xz, lod)) b = m; else a = m;
      }
      at = b;
      return 1.0;
    }
    float e = c / (t * ang);
    if (e < near) { near = e; at = t; }
    last = t;
    t += max(0.42 * c, 0.12 + 0.0055 * t);
    if (t > end) break;
  }
  return 1.0 - smoothstep(0.0, 1.4, near);
}
// the rock itself: dark against the moon, its beds and faces barely lit, paling into the night with distance
vec3 rockAt(vec3 q, float t, float ang, vec3 air) {
  float lod = log2(max(1.0, t * ang * 11.5)), e = max(0.35, t * ang * 1.5);
  float h = ground(q.xz, lod);
  vec3 n = normalize(vec3(h - ground(q.xz + vec2(e, 0.0), lod), e, h - ground(q.xz + vec2(0.0, e), lod)));
  float strata = fbm(vec2((q.x + q.z) * 0.05, q.y * 0.42) + 0.12 * n.xz) * 0.6 + fbm(vec2(q.x - q.z, q.y * 1.6) * 0.35) * 0.4;
  vec3 c = ROCK * (0.42 + 0.75 * strata) * (0.7 + 0.5 * n.y);
  vec3 m = normalize(vec3(uMoon.x, max(uMoon.y, 0.02) + 0.25, FOC));
  c += RIM * uMoonTint * 0.05 * pow(max(0.0, dot(n, m)), 1.5) * (0.5 + 0.8 * strata); // the faces turned to the moon
  c += vec3(0.02, 0.022, 0.045) * exp(-max(q.y, 0.0) * 0.5); // the sea's faint light on its foot
  return mix(c * uSkyLift, air, 1.0 - exp(-t * t / 34000.0));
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
    float A = 0.0085 / pow(1.36, fi);
    float sp = sqrt(9.8 * k) * 0.32;
    float fade = smoothstep(1.6, 0.4, k * foot);
    g += D * (A * k * cos(dot(D, xz) * k - uWave * sp + fi * 1.9)) * fade * amp;
    un += abs(D) * A * k * (1.0 - fade) * amp * 0.7;
  }
  float e = 0.03;
  vec2 cq = xz * vec2(7.0, 11.0) + vec2(0.0, uWave * 0.6);
  float c0 = vn(cq), cx = vn(cq + vec2(e * 7.0, 0.0)), cz = vn(cq + vec2(0.0, e * 11.0));
  float cf = smoothstep(1.2, 0.2, 60.0 * foot);
  float chop = 0.0032 * uChop * (1.0 - 0.8 * uCalm);
  g += vec2(cx - c0, cz - c0) / e * chop * cf;
  un += vec2(0.6, 1.0) * chop * 2.2 * (1.0 - cf);
  return g;
}

vec3 yaw(vec3 d) { float c = cos(uYaw), s = sin(uYaw); return vec3(c * d.x + s * d.z, d.y, -s * d.x + c * d.z); }
vec2 toSky(vec3 d) { return vec2(d.x / d.z * FOC, d.y / d.z * FOC); }

// under the sea at night: the surface's last shimmer over us, then only the dark, specks drifting up past us, and
// far below the red dome with a dark X turning in it that One Love opens on
vec3 under(vec2 p) {
  vec2 c0 = vec2(0.0, uDiscY), d = p - c0;
  float r = length(d) + 1e-4, a = atan(d.y, d.x), lr = log(r), day = 1.0 - uDeep;
  vec3 c = mix(vec3(0.030, 0.045, 0.125), vec3(0.075, 0.100, 0.215), smoothstep(-0.8, 1.1, p.y)) * day * day;
  // the water itself: soft clouds of it coming up past us from where we are going
  float m = 0.0;
  for (int i = 0; i < 3; i++) { float k = fract(uFall * 0.045 + float(i) / 3.0); m += fbm(d * mix(3.4, 0.7, k) + vec2(float(i) * 13.7, float(i) * 5.1)) * (0.5 - 0.5 * cos(6.2832 * k)) / 1.5; }
  c *= 0.35 + 1.5 * smoothstep(0.25, 0.75, m);
  float top = smoothstep(0.1, 1.15, p.y) * day * day * day; // the surface from below
  vec2 sp = vec2(p.x, 1.0 / (1.9 - min(p.y, 1.5)) * 1.6); sp += 0.25 * (vec2(fbm(sp * 2.0 + uT * 0.11), fbm(sp * 2.0 + 9.0 - uT * 0.13)) - 0.5);
  float sh = 1.0 - abs(2.0 * fbm(sp * vec2(2.2, 5.0) + vec2(uT * 0.10, uT * 0.17)) - 1.0) * 1.25;
  c += vec3(0.30, 0.34, 0.52) * top * pow(max(sh, 0.0), 3.0) * 0.8;
  // specks, near and far, each going by at its own pace
  for (int i = 0; i < 4; i++) {
    float fi = float(i), k = fract(uFall * 0.055 + fi * 0.25), z = mix(5.0, 0.35, k);
    vec2 q = d * z * 3.2 + vec2(fi * 17.3, fi * 9.1 + floor(uFall * 0.055 + fi * 0.25) * 5.7), id = floor(q), at = vec2(h21(id + 1.7), h21(id + 8.3)) * 0.7 + 0.15;
    float e = length(fract(q) - at), big = 0.012 + 0.022 * h21(id + 4.4);
    c += vec3(0.42, 0.46, 0.62) * step(0.72, h21(id)) * smoothstep(big, big * 0.25, e) * smoothstep(0.0, 0.3, k) * smoothstep(1.0, 0.75, k) * (0.10 + 0.30 * day);
  }
  // the light of the dome below, in the water round it (the dome itself is One Love's own field, drawn over this: see frame)
  float q = r / uDiscR;
  c += (vec3(0.75, 0.07, 0.10) * exp(-max(0.0, q - 1.0) * 2.8) * 0.16 + vec3(0.13, 0.05, 0.42) * exp(-max(0.0, q - 1.0) * 0.85) * 0.60) * uDiscLit * (0.85 + 0.3 * m) * smoothstep(0.24, 0.10, uDiscR);
  return c;
}
void main() {
  if (uLine > 1.6) { vec3 w = under(((vUv - 0.5) * 2.0) * vec2(uRes.x / uRes.y, 1.0)) * uGlow * uFade; w = max(vec3(0.0), mix(vec3(dot(w, vec3(0.3, 0.55, 0.15))), w, uSat)); gl_FragColor = vec4(w + (h21(gl_FragCoord.xy + fract(uT) * 91.0) - 0.5) / 255.0, 1.0); return; }
  vec2 p0 = (vUv - 0.5) * 2.0;
  p0.x *= uRes.x / uRes.y;
  float px = 2.0 / uRes.y / uZoom;
  float cr = cos(uRoll), sr = sin(uRoll);
  vec2 q0 = vec2(p0.x, p0.y - HOR);
  p0 = vec2(cr * q0.x + sr * q0.y, -sr * q0.x + cr * q0.y) + vec2(0.0, HOR + uPitch);
  vec2 p = vec2(p0.x, HOR + (p0.y - HOR)) / uZoom + vec2(0.0, HOR - HOR / uZoom);
  vec3 c;
  float ang = px / FOC;
  float dy = HOR - p.y;
  vec3 eye = vec3(uShore, uEyeH, uSail); // uShore: a narrow screen sails closer in, so the coast is still seen
  vec3 dir = yaw(normalize(vec3(p.x, -dy, FOC)));
  float at;
  if (dy <= 0.0) {
    vec2 s = toSky(dir);
    c = heaven(s, true, px);
    float in_ = land(eye, dir, 1e4, ang, 120, at);
    if (in_ > 0.0) c = mix(c, rockAt(eye + dir * at, at, ang, heaven(s, false, px)), in_);
  } else {
    float t = uEyeH / -dir.y;
    vec2 rel = dir.xz * t;
    vec2 xz = rel + vec2(0.0, uSail); // the water stands still and the boat moves over it
    float foot = length(fwidth(rel));
    float fz = fwidth(rel.y);
    vec2 un;
    vec2 g = slope(xz, foot, un);
    vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
    vec3 R = reflect(dir, n);
    R.y = max(R.y, 0.003);
    float fr = 0.02 + 0.98 * pow(1.0 - max(dot(n, -dir), 0.0), 5.0);
    vec3 refl = heaven(toSky(R), false, px);
    float ra;
    float rl = land(vec3(uShore + rel.x, 0.02, xz.y), R, 1e4, ang * 3.0, 60, ra);
    if (rl > 0.0) refl = mix(refl, ROCK * 0.55 * uSkyLift, rl * exp(-(t + ra) * (t + ra) / 34000.0));
    refl *= 0.62;
    vec3 body = mix(vec3(0.062, 0.075, 0.17), vec3(0.11, 0.118, 0.215), smoothstep(0.0, 0.45, dy)) * uSkyLift;
    c = mix(body, refl, clamp(fr * 1.1, 0.0, 1.0));
    // the moon's path: the disc reflected in each wave facet (a lower virtual moon, as a long lens sees it)
    // Waves too fine for the pixel still tilt the water: they spread the reflection (more up and down
    // than across, the crests running along the horizon), so far off the path is a soft gold column
    vec3 M = normalize(vec3(uMoon.x, clamp(uMoon.y * 0.2, 0.015, 0.26), FOC));
    vec3 Rs = normalize(R);
    float ax = atan(Rs.x, Rs.z) - atan(M.x, M.z);
    float ay = asin(Rs.y) - asin(M.y);
    ay *= ay < 0.0 ? 0.3 : 1.0; // the path always reaches out to the horizon
    float wx = 0.05 + 0.35 * un.x, wy = 0.042 + 2.2 * un.y;
    float e2 = ax * ax / (wx * wx) + ay * ay / (wy * wy);
    float glit = smoothstep(1.0, 0.15, e2) * pow(0.05 * 0.028 / (wx * wy), 0.22) * 1.25;
    // crest lines through the path near us, where the pixels can hold them; farther off long level lines that
    // drift toward us, fainter and fainter, until at the horizon the light lies still: a flat, clean edge
    float sn = vn(vec2(xz.x * 0.5, xz.y * 2.2 + uWave * 0.4)) * 0.7 + vn(vec2(xz.x * 1.2, xz.y * 5.5 + uWave * 0.5)) * 0.3;
    float nearLines = smoothstep(1.2, 0.25, 5.5 * fz);
    float ld = log(dy + 0.012) * 24.0 - uSail * 0.22;
    float far = vn(vec2(p.x * 2.2, ld)) * 0.7 + vn(vec2(p.x * 4.0 + 9.0, ld * 2.3)) * 0.3;
    float still = smoothstep(0.012, 0.16, dy);
    glit *= mix(mix(0.92, 0.35 + 1.25 * smoothstep(0.3, 0.72, far), still), 0.3 + 1.35 * smoothstep(0.25, 0.75, sn), nearLines);
    vec3 gold = mix(vec3(1.0, 0.78, 0.45), GOLD, smoothstep(0.0, 0.3, dy));
    c += gold * glit * uLight * uMoonTint;
    c = mix(c, SKY_HOR * 0.8 * uSkyLift, exp(-dy * 70.0) * 0.3 * (1.0 - rl)); // the seam where the sea meets the sky
    float in_ = land(eye, dir, t, ang, 100, at);
    if (in_ > 0.0) c = mix(c, rockAt(eye + dir * at, at, ang, heaven(toSky(vec3(dir.x, 0.0, dir.z)), false, px)), in_);
  }
  if (uLine > -1.6) { // going under: the water climbs the picture, a bright thin lip along it
    vec2 s = (vUv - 0.5) * vec2(2.0 * uRes.x / uRes.y, 2.0);
    float w = uLine + 0.05 * sin(s.x * 2.3 + uT * 1.7) + 0.022 * sin(s.x * 6.1 - uT * 2.6) + 0.05 * (vn(vec2(s.x * 2.4, uT * 1.1)) - 0.5), e = s.y - w;
    c = mix(c, under(s + vec2(0.0, 0.03 * sin(s.x * 5.0 + uT))), smoothstep(0.012, -0.012, e));
    c += vec3(0.22, 0.25, 0.40) * exp(-abs(e) / 0.012) * 0.55 + vec3(0.06, 0.08, 0.17) * exp(-abs(e) / 0.07) * 0.6;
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
  let sail = 0; // how far the boat has come
  let t = 0;
  let swellS = 0.6;
  let chopS = 0.5;
  let calmS = 0;
  let haloS = 1;
  let lightS = 1;
  let dropS = 0;
  let afterY = MOON[1]; // where the moon was when the clip ended (below the sea after the set)
  let afterT = 999;
  let below = null; // One Love's field, seen from the sea above it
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
      uFade: { value: 0 }, uSkyLift: { value: 1 }, uMoonR: { value: MOON_R }, uSail: { value: 0 }, uShore: { value: 0 }, uEyeH: { value: 1 }, uLine: { value: -2 }, uDeep: { value: 0 }, uFall: { value: 0 }, uDiscR: { value: 0.01 }, uDiscY: { value: -0.5 }, uDiscLit: { value: 0 }, uDiscTurn: { value: 0 }, uCoast: { value: makeCoast(THREE) }, uRock: { value: makeRock(THREE) }, uTwinkle: { value: 1 },
      uMoon: { value: new THREE.Vector2(...MOON) }, uMoonTint: { value: new THREE.Vector3(1, 1, 1) },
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
    if (below) below.resize();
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
    U.uYaw.value = 0.03 * Math.sin(ph) * drift;
    // the boat: a slow, slight rise and lean on the long swell
    U.uPitch.value = (0.007 * Math.sin((clock / 16) * Math.PI * 2) + 0.004 * Math.sin((clock / 10) * Math.PI * 2 + 2)) * drift;
    U.uRoll.value = 0.003 * Math.sin((clock / 20) * Math.PI * 2 + 1) * drift;

    // the clip, over the whole track: the moon starts high and sinks into the sea by its end
    const smooth = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
    const low0 = -MOON_R * 0.35; // the moon's centre as its last light goes
    const setY = -MOON_R * 1.8; // set: wholly under the sea
    const cp = clipProgress(app, "zen", "moon");
    let from = 1;
    let y;
    if (cp !== null) {
      const at = cp * CLIP_LEN;
      from = smooth(at / OPEN);
      const down = Math.min(1, at / (CLIP_LEN - DIVE + 2.6)); // moving from the start, a little slower at both ends
      y = MOON[1] + (setY - MOON[1]) * (0.85 * down + 0.15 * smooth(down));
      afterY = y;
      afterT = 0;
      // the voyage keeps to the track: it runs smoothly, drawn to where the track says, and jumps on a seek
      const goal = at * SPEED;
      sail += sec * SPEED * live;
      sail = Math.abs(goal - sail) > 6 ? goal : sail + (goal - sail) * Math.min(1, sec * 0.8);
    } else {
      afterT += sec;
      const dark = afterT >= DIP;
      if (dark && afterT - sec < DIP) sail = 0; // begun again behind the black
      sail += sec * SPEED * live * motion;
      if (sail > PAST) sail = AWAY;
      y = dark ? MOON[1] : afterY;
      from = dark ? smooth((afterT - DIP) / (2 * DIP)) : 1 - smooth(afterT / DIP);
    }
    // the dive: down to the water and under it, on down through the dark; the disc a spark far below, then near,
    // and as the track ends it stands as One Love's stands when it begins
    const dive = cp === null ? 0 : Math.max(0, cp * CLIP_LEN - (CLIP_LEN - DIVE));
    const sink = smooth(dive / 4.2), under = smooth((dive - 1.8) / 3.4), way = smooth((dive - 4) / (DIVE - 4.2));
    U.uEyeH.value = 1 - 0.93 * sink;
    U.uPitch.value -= 0.75 * sink;
    U.uLine.value = dive > 0 ? -1.62 + 3.4 * under : -2;
    U.uDeep.value = smooth((dive - 3) / 11);
    U.uFall.value += sec * live * (dive > 0 ? (0.8 + 1.7 * smooth(dive / 8) + 1.6 * Math.max(0, beat.thump)) * motion : 0);
    U.uDiscR.value = 0.232 / (1 + 24 * (1 - way) ** 1.5);
    U.uDiscY.value = -0.02 - 0.5 * (1 - smooth((dive - 4) / 9));
    U.uDiscLit.value = smooth((dive - 5) / 11) * (0.85 + 0.3 * Math.max(0, beat.thump) * live);
    U.uDiscTurn.value += sec * (0.35 + 0.7 * Math.max(0, beat.thump) * live);
    app.dive = dive > DIVE - 1.5;
    // how high it stands (0 at the sea, 1 at its place): low down it is larger and warmer
    const h = Math.max(0, Math.min(1, (y - low0) / (MOON[1] - low0)));
    const r = MOON_R * (1.5 - 0.5 * h); // and we have come nearer
    const up = smooth((y + r) / (2 * r)); // how much of the disc is above the sea
    U.uMoon.value.set(MOON[0], y);
    U.uMoonR.value = r;
    const warm = 1 - Math.min(1, h / 0.7);
    U.uMoonTint.value.set(1, 1 - 0.38 * warm, 1 - 0.66 * warm);
    U.uSkyLift.value = 0.55 + 0.45 * Math.min(1, h * 1.2);

    const v = app.view;
    const asp = v.width / v.height;
    U.uShore.value = -9 * Math.max(0, Math.min(1, (1.3 - asp) / 0.8));
    U.uSail.value = sail;
    U.uRes.value.set(st.renderer.domElement.width, st.renderer.domElement.height);
    U.uT.value = t;
    U.uWave.value = wave;
    U.uSwell.value = swellS;
    U.uChop.value = chopS;
    U.uCalm.value = calmS;
    U.uHalo.value = haloS * Math.min(1.5, Math.max(0.5, glowV)) * (0.25 + 0.75 * up);
    U.uLight.value = lightS * up;
    U.uTwinkle.value = 0.3 + 0.7 * live;
    U.uGlow.value = (0.92 + 0.08 * Math.min(1.5, glowV)) * (1 - 0.12 * restS);
    U.uSat.value = Math.max(0, Math.min(2, colorV)) * (0.85 + 0.15 * flavour.cur.satMul);
    U.uZoom.value = Math.max(0.94, Math.min(1.08, 1 + 0.35 * (zoomV - 1))); // a breath only: the moon keeps its place
    U.uFade.value = fade * from;
    st.renderer.render(world.scene, world.camera);
    // One Love's own dome, the very one it opens on: made as the dive begins, drawn from here on, and handed over
    if (dive > 0.5) {
      if (!below) { app.below = true; below = createEmberV2(app); app.below = false; below.track(app.tracks.current + 1, true); }
      if (under > 0.999) below.frame(L, { near: way, low: U.uDiscY.value + 0.02, lit: smooth((dive - 5) / 6) });
    } else if (below && dive === 0) { below.dispose(true); below = null; }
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
      if (below) { // to One Love if that is what comes now; else let go
        const e = below; below = null;
        if (app.dive) { app.diving = e; setTimeout(() => { if (app.diving === e) { app.diving = null; e.dispose(true); } }, 1500); } else e.dispose(true);
      }
      if (st && !app.dive) st.show(false); // out of the dive the last picture stays until One Love's first
      if (world) {
        world.U.uCoast.value.dispose();
        world.U.uRock.value.dispose();
        freeScene(world.scene);
      }
      world = null;
    },
  };
}
