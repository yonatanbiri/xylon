// Holy Men's great head: a real scanned head ("Infinite, 3D Head Scan" by Lee Perry-Smith, CC BY 3.0, see
// data/holy/CREDITS.txt) worn by two hundred different men (holy/men.js). The skin is lit as skin: light
// spreads under it (red furthest), the scan's own pores and lines catch it, two layers of shine lie on
// it, and it shadows itself from a soft key light. Beards, moustaches, brows and hair are strands, some
// 31,000 of them, each bent by its own weight. The next man rises through the current one from the chin
// to the crown: bones, skin and hair flow from one into the other behind a band of body heat.
import { fetchData } from "../../core/util.js";
import { makeMen, shape, FACE_COUNT } from "./men.js";

const V = 2; // data/holy version: bump when the bake changes
const SEG = 7; // segments in a strand
const COUNT = { beard: 13000, mou: 2200, scalp: 15000, brow: 1000 };

let data = null;
const image = (src) =>
  new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error(`${src} did not load`));
    im.src = src;
  });

// resolves to the scan's data, fetched once per visit, or null if it could not be (the next call tries again)
export function loadScan() {
  if (!data) {
    const d = "data/holy/";
    data = Promise.all([fetchData(`${d}head.bin?v=${V}`, "arrayBuffer"), ...["skin.jpg", "normal.jpg", "spec.jpg", "mask.png"].map((f) => image(`${d}${f}?v=${V}`))])
      .then(([bin, skin, normal, spec, mask]) => ({ bin, skin, normal, spec, mask }))
      .catch(() => {
        data = null;
        return null;
      });
  }
  return data;
}

const COMMON = /* glsl */ `
uniform float uWave, uOn;
// how much of the next man is here: all of him below the wave, none above
float share(float y) { return uOn * (1.0 - smoothstep(uWave - 0.45, uWave + 0.45, y)); }`;

const SKIN_VS = /* glsl */ `
attribute vec3 posB, norB;
attribute float ao;
uniform mat4 uLight;
varying vec3 vN, vW, vS, vBase;
varying vec2 vUv;
varying float vAo, vK;
${COMMON}
void main() {
  vK = share(position.y);
  vec3 p = mix(position, posB, vK);
  vec3 n = normalize(mix(normal, norB, vK));
  vUv = uv;
  vAo = ao;
  vBase = p;
  vN = normalize(mat3(modelMatrix) * n);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  vS = (uLight * vec4(p + n * 0.02, 1.0)).xyz * 0.5 + 0.5;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const LIGHT = /* glsl */ `
uniform sampler2D uShadow;
uniform vec3 uKeyDir, uKeyCol, uRimCol, uAmb;
uniform float uFlash, uGlow;
const vec3 RIM_L = vec3(-0.86, 0.12, -0.5);
const vec3 RIM_R = vec3(0.86, 0.12, -0.5);
const vec3 BOLT = vec3(0.0, -0.62, 0.78);
const vec3 BOLT_COL = vec3(0.75, 0.72, 1.25);
// the key light's shadow, soft: taps on a spiral (fewer on hair, which hides the difference)
float shadow(vec3 s, float spread) {
  if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) return 1.0;
  float a = 0.0;
  for (int i = 0; i < TAPS; i++) {
    float r = sqrt((float(i) + 0.5) / float(TAPS)) * spread, t = float(i) * 2.39996;
    a += smoothstep(-0.006, 0.0, texture2D(uShadow, s.xy + r * vec2(cos(t), sin(t))).r - s.z + 0.002);
  }
  return a / float(TAPS);
}
vec3 thermal(float t) {
  vec3 c = mix(vec3(0.02, 0.0, 0.12), vec3(0.35, 0.02, 0.55), smoothstep(0.0, 0.3, t));
  c = mix(c, vec3(0.95, 0.12, 0.08), smoothstep(0.25, 0.55, t));
  c = mix(c, vec3(1.0, 0.55, 0.05), smoothstep(0.5, 0.78, t));
  return mix(c, vec3(1.0, 0.95, 0.65), smoothstep(0.75, 1.0, t));
}`;

const SKIN_FS = /* glsl */ `
uniform sampler2D uSkin, uNormal, uSpec, uMask;
uniform vec4 uLenA, uLenB;
uniform vec4 uManA, uManB;   // tone, redness, age, mark
uniform vec4 uHueA, uHueB;   // hair colour, how white the brows are
uniform float uSeedA, uSeedB, uHeat, uTex;
varying vec3 vN, vW, vS, vBase;
varying vec2 vUv;
varying float vAo, vK;
${LIGHT}
${COMMON}
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float el(vec2 p, vec2 c, vec2 r) { p = (p - c) / r; return exp(-dot(p, p)); }
// the lines age draws: across the brow, at the eyes' corners, from the nose to the mouth. t: texture pixels, y down
float lines(vec2 t, float seed) {
  float x = abs(t.x - 512.0);
  float h = 0.0;
  float wob = 9.0 * n2(vec2(t.x * 0.014, seed)) + 5.0 * n2(vec2(t.x * 0.04, t.y * 0.03 + seed));
  float f = abs(fract((t.y + wob + x * x * 0.0006) / 17.0) - 0.5) * 2.0;
  h -= pow(1.0 - f, 3.5) * el(vec2(x, t.y), vec2(0.0, 196.0), vec2(105.0, 38.0)) * (0.35 + 0.65 * n2(vec2(t.x * 0.02 + seed, floor((t.y + wob) / 17.0) * 3.7)));
  vec2 c = vec2(x - 118.0, t.y - 303.0);
  float an = atan(c.y, c.x + 14.0);
  h -= 0.6 * pow(0.5 + 0.5 * cos(an * 13.0 + 3.0 * n2(c * 0.04 + seed)), 5.0) * el(c, vec2(22.0, 4.0), vec2(20.0, 26.0));
  float nl = x - mix(50.0, 92.0, smoothstep(405.0, 505.0, t.y));
  h -= 0.9 * exp(-nl * nl / 26.0) * smoothstep(398.0, 425.0, t.y) * smoothstep(515.0, 480.0, t.y);
  h -= 0.5 * pow(1.0 - abs(fract((t.y + wob) / 9.0) - 0.5) * 2.0, 3.0) * el(vec2(x, t.y), vec2(76.0, 334.0), vec2(38.0, 13.0));
  return h;
}
float ggx(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (3.14159 * d * d); }
vec3 gN, gG, gV, gAlb;
float gSp, gRo;
vec3 lit(vec3 L, vec3 col, vec3 sh) {
  // under the skin red travels furthest: its light wraps round the form and ignores the pores
  vec3 nl = vec3(dot(normalize(mix(gN, gG, 0.75)), L), dot(normalize(mix(gN, gG, 0.4)), L), dot(normalize(mix(gN, gG, 0.2)), L));
  const vec3 w = vec3(0.32, 0.13, 0.07);
  vec3 d = max(vec3(0.0), (nl + w) / (1.0 + w));
  d *= d * 0.35 + 0.65;
  vec3 H = normalize(L + gV);
  float nh = max(0.0, dot(gN, H)), n0 = max(0.0, dot(gN, L)), nv = max(0.05, dot(gN, gV));
  float F = 0.028 + 0.972 * pow(1.0 - max(0.0, dot(gV, H)), 5.0);
  float k = (gRo + 1.0) * (gRo + 1.0) / 8.0;
  float G = 1.0 / ((n0 * (1.0 - k) + k) * (nv * (1.0 - k) + k)) * 0.25;
  float s = (0.7 * ggx(nh, gRo * gRo) + 0.3 * ggx(nh, gRo * gRo * 0.35)) * F * G * n0 * gSp;
  return col * (gAlb * d * sh / 3.14159 + s * sh.g);
}
void main() {
  vec4 M = mix(uManA, uManB, vK);
  vec2 t = vec2(vUv.x, 1.0 - vUv.y) * 1024.0;
  gG = normalize(vN);
  gV = normalize(cameraPosition - vW);
  // the pores and lines, stronger with age
  vec2 nm = texture2D(uNormal, vUv).xy * 2.0 - 1.0;
  nm *= 0.9 + 1.0 * M.z;
  const float e = 1.2;
  float l0 = mix(lines(t, uSeedA) * uManA.z, lines(t, uSeedB) * uManB.z, vK);
  float lx = mix(lines(t + vec2(e, 0.0), uSeedA) * uManA.z, lines(t + vec2(e, 0.0), uSeedB) * uManB.z, vK);
  float ly = mix(lines(t - vec2(0.0, e), uSeedA) * uManA.z, lines(t - vec2(0.0, e), uSeedB) * uManB.z, vK);
  nm -= vec2(lx - l0, ly - l0) / e * 3.2;
  // fine pores beyond the texture's own detail
  vec2 q = t * 1.7;
  float p0 = n2(q) + 0.5 * n2(q * 2.1);
  nm += 0.1 * vec2(n2(q + vec2(0.6, 0.0)) + 0.5 * n2(q * 2.1 + vec2(0.6, 0.0)) - p0, n2(q - vec2(0.0, 0.6)) + 0.5 * n2(q * 2.1 - vec2(0.0, 0.6)) - p0);
  vec3 dx = dFdx(vW), dy = dFdy(vW);
  vec2 ux = dFdx(vUv), uy = dFdy(vUv);
  vec3 T = dx * uy.y - dy * ux.y, B = dy * ux.x - dx * uy.x;
  float inv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)) * sign(ux.x * uy.y - ux.y * uy.x);
  gN = normalize(gG + (T * nm.x + B * nm.y) * inv);
  // the skin's colour: the scan's, its melanin and blood changed
  vec3 c = texture2D(uSkin, vUv).rgb;
  c = pow(c, vec3(2.2));
  float lum = dot(c, vec3(0.3, 0.6, 0.1));
  // the scan's own brows give way to this man's
  float brow = el(vec2(abs(t.x - 512.0), t.y), vec2(78.0, 272.0), vec2(75.0, 26.0));
  vec3 bare = vec3(0.56, 0.32, 0.24);
  c = mix(c, bare, clamp(brow * 2.0, 0.0, 1.0) * smoothstep(0.3, 0.1, lum) * 0.75);
  float mel = M.x * M.x * 1.7 + 0.12 * M.x;
  float patch_ = n2(t * 0.012 + 3.0) - 0.5;
  c *= exp(-vec3(0.72, 1.02, 1.3) * mel * (1.0 + 0.25 * patch_));
  c *= vec3(1.0, 1.0 - 0.1 * M.y, 1.0 - 0.08 * M.y);
  c *= 1.0 + 0.12 * l0; // the lines hold a little dark
  // age spots
  c *= 1.0 - 0.2 * M.z * smoothstep(0.62, 0.95, n2(t * 0.11 + 11.0)) * smoothstep(0.35, 0.8, n2(t * 0.013));
  // marks on the brow: ash lines, a red tilak
  float x = abs(t.x - 512.0);
  float worn = 0.55 + 0.45 * n2(t * 0.35);
  float ash = smoothstep(4.6, 3.0, abs(mod(t.y - 158.0 + x * x * 0.0009, 17.0) - 8.5)) * smoothstep(156.0, 160.0, t.y + x * x * 0.0009) * smoothstep(210.0, 206.0, t.y + x * x * 0.0009) * smoothstep(88.0, 66.0, x);
  float til = smoothstep(6.5, 4.0, x) * smoothstep(165.0, 180.0, t.y) * smoothstep(262.0, 250.0, t.y);
  float ma = mix(uManA.w == 1.0 ? 1.0 : 0.0, uManB.w == 1.0 ? 1.0 : 0.0, vK), mt = mix(uManA.w == 2.0 ? 1.0 : 0.0, uManB.w == 2.0 ? 1.0 : 0.0, vK);
  c = mix(c, vec3(0.62, 0.6, 0.56), ash * ma * worn * 0.85);
  c = mix(c, vec3(0.5, 0.03, 0.02), til * mt * worn * 0.9);
  // skin under hair takes the hair's shade, so no bare scalp shows between the strands
  vec3 grow = texture2D(uMask, vUv).rgb;
  if (vBase.z > 0.7 && vBase.y < 2.55) grow.b = 0.0;
  vec4 len = mix(uLenA, uLenB, vK);
  float under = max(max(grow.r * smoothstep(0.0, 0.15, len.x), grow.g * smoothstep(0.0, 0.12, len.y)), grow.b * smoothstep(0.0, 0.12, len.z));
  under = smoothstep(0.25, 0.8, under + 0.25 * (n2(t * 0.8) - 0.5));
  c = mix(c, mix(uHueA.rgb, uHueB.rgb, vK) * 0.55 + c * 0.08, under * 0.85);
  gAlb = c;
  gSp = (0.35 + 1.5 * texture2D(uSpec, vUv).r) * (1.0 - 0.7 * ash * ma) * (1.0 - 0.8 * under);
  gRo = mix(0.5, 0.42, M.x);
  float ao = pow(vAo, 1.15);
  vec3 aoC = pow(vec3(ao), vec3(0.75, 1.0, 1.1)); // the hollows glow a little red
  float s = shadow(vS, 0.011);
  vec3 sh = vec3(pow(s, 0.6), s, s * (0.75 + 0.25 * s)) * mix(vec3(1.0), aoC, 0.5);
  vec3 col = lit(uKeyDir, uKeyCol, sh);
  col += lit(normalize(RIM_L), uRimCol, aoC) + lit(normalize(RIM_R), uRimCol, aoC);
  col += lit(normalize(BOLT), BOLT_COL * uFlash, aoC);
  col += gAlb * uAmb * aoC * (0.65 + 0.35 * gN.y);
  // the ears and nostrils let the rim light through
  float thin = smoothstep(1.35, 1.6, abs(vBase.x)) * smoothstep(0.6, 0.9, vBase.y) * smoothstep(2.3, 2.0, vBase.y);
  col += thin * gAlb * vec3(1.0, 0.22, 0.12) * dot(uRimCol, vec3(0.12));
  // the band of heat the next man comes on
  float band = uOn * exp(-pow((vBase.y - uWave) / 0.32, 2.0));
  float ht = 0.45 + 0.4 * dot(gN, gV) - 0.25 * (1.0 - ao);
  col = mix(col, thermal(clamp(ht + 0.12 * uHeat, 0.0, 1.0)) * 1.1, band * 0.75);
  col *= smoothstep(-1.75, -0.75, vBase.y + 0.35 * vBase.z - 0.5); // the neck goes into the dark
  gl_FragColor = vec4(col * uGlow, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// a strand: grown step by step from its root, falling with its weight, kept outside the skull
const HAIR_VS = /* glsl */ `
attribute vec3 rootO, rootA, rootB, rootN;
attribute vec4 aRnd;
attribute float aKind; // 0 beard, 1 moustache, 2 hair, 3 brow
uniform vec4 uLenA, uLenB;   // beard, moustache, hair, how wild
uniform vec4 uHueA, uHueB;   // colour, brow bushiness
uniform float uThinA, uThinB, uSway, uT, uWide;
uniform mat4 uLight;
varying vec3 vT, vW, vS, vHue, vBase;
varying float vA, vU, vKind;
${COMMON}
const vec3 SK = vec3(0.0, 2.02, -0.02);
const vec3 SR = vec3(1.6, 1.92, 2.0);
vec3 out_(vec3 p) {
  vec3 q = (p - SK) / SR;
  q.y = min(q.y, 0.0) * 0.55 + max(q.y, 0.0); // below the ears the hair hangs beside the neck
  float l = length(q);
  return l < 1.0 ? p + (p - SK) * vec3(1.0, q.y > 0.0 ? 1.0 : 0.0, 1.0) * (1.0 / max(l, 0.3) - 1.0) : p;
}
void main() {
  float k = share(rootO.y);
  vec4 len = mix(uLenA, uLenB, k);
  float thin = mix(uThinA, uThinB, k);
  vec4 hue = mix(uHueA, uHueB, k);
  // no strand here on this man: out before any work (and none on the temples beside the eyes)
  if (aRnd.x > thin || (aKind < 0.5 ? len.x : aKind < 1.5 ? len.y : aKind < 2.5 ? len.z : 1.0) < 0.03 || (aKind > 1.5 && aKind < 2.5 && rootO.z > 0.7 && rootO.y < 2.55)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec3 r = mix(rootA, rootB, k);
  float sd = r.x < 0.0 ? -1.0 : 1.0;
  float wild = len.w;
  float L, grav, stiff;
  vec3 d;
  vec3 n = rootN;
  if (aKind < 0.5) {
    L = len.x * (0.55 + 0.45 * aRnd.y) * (0.5 + 0.5 * smoothstep(1.3, 0.1, rootO.y));
    d = normalize(n * 0.55 + vec3(sd * 0.12, -0.75, 0.18));
    grav = 2.2;
  } else if (aKind < 1.5) {
    L = len.y * (0.7 + 0.3 * aRnd.y);
    d = normalize(n * 0.35 + vec3(clamp(r.x * 5.0, -1.0, 1.0) * (0.3 + 1.2 * abs(r.x)) + 0.25 * (aRnd.w - 0.5), -0.75, 0.0));
    grav = 2.4;
  } else if (aKind < 2.5) {
    L = len.z * (0.75 + 0.25 * aRnd.y);
    vec3 back = vec3(sd * (0.25 + 0.5 * smoothstep(0.3, 2.0, len.z)), 0.12, -0.8);
    d = normalize(back - n * dot(back, n) + n * 0.3);
    grav = mix(0.6, 1.7, smoothstep(0.3, 1.5, len.z));
  } else {
    L = 0.13 * (0.7 + 0.5 * aRnd.y) * (0.75 + 0.8 * hue.w);
    d = normalize(n * (0.1 + 0.16 * hue.w) + vec3(sd * 0.9, 0.28 - 0.5 * smoothstep(0.5, 1.0, abs(r.x)), 0.0));
    grav = 0.4;
  }
  d = normalize(d + (aRnd.xzw - 0.5) * (0.22 + 0.5 * wild));
  // strands gather into locks: neighbours lean and curl together
  vec3 cl = floor(rootO * 5.5 + aRnd.w * 0.8);
  vec3 lock = fract(sin(vec3(dot(cl, vec3(127.1, 311.7, 74.7)), dot(cl, vec3(269.5, 183.3, 246.1)), dot(cl, vec3(113.5, 271.9, 124.6)))) * 43758.5453) - 0.5;
  float u = position.x;
  float ds = L / float(${SEG});
  vec3 p = r;
  vec3 prev = r;
  float curl = (0.5 + 1.8 * wild) * min(L, 1.2);
  for (int i = 0; i <= ${SEG}; i++) {
    prev = p;
    if (float(i) >= u * float(${SEG}) + 0.5 && i > 0) break;
    float s = float(i) * ds;
    vec3 v = d + lock * curl * 0.45 * sin(s * (3.0 + 2.0 * lock.x) + lock.y * 6.0) + (aRnd.zxy - 0.5) * wild * 0.35 * sin(s * 7.0 + aRnd.w * 6.28);
    p += normalize(v) * ds;
    d = normalize(d + vec3(0.0, -grav * ds, 0.0) + lock * 0.25 * ds);
    if (aKind > 1.5 && aKind < 2.5) {
      p = out_(p);
      // hair parts at the face: it falls beside it, never across
      float open_ = smoothstep(0.35, 0.9, p.z) * smoothstep(3.0, 2.6, p.y);
      p.x = sd * max(abs(p.x), 1.42 * open_ * smoothstep(0.6, 1.6, len.z));
    }
    if (i == 0 && u < 0.5 / float(${SEG})) { prev = r; break; }
  }
  vec3 tip = p;
  vec3 at = u < 0.5 / float(${SEG}) ? r : prev;
  vec3 tan_ = u < 0.5 / float(${SEG}) ? normalize(p - r + 1e-5) : d;
  at.xz += u * u * uSway * L * 0.05 * vec2(sin(uT * 1.3 + lock.x * 4.0), cos(uT * 1.1 + lock.y * 4.0));
  vec4 w = modelMatrix * vec4(at, 1.0);
  vec3 T = normalize(mat3(modelMatrix) * tan_);
  vec3 side = normalize(cross(T, normalize(cameraPosition - w.xyz)));
  bool gone = L < 0.03 || aRnd.x > thin;
  float wide = uWide * (0.75 + 0.5 * aRnd.z) * (1.0 - 0.75 * u * u) * (aKind > 2.5 ? 0.8 : 1.0) * mix(0.72, 1.0, smoothstep(0.1, 0.5, L));
  #ifdef DEPTH
    vec4 lp = uLight * vec4(at, 1.0);
    vec2 ld = normalize((uLight * vec4(tan_, 0.0)).xy + 1e-5);
    lp.xy += vec2(-ld.y, ld.x) * position.y * 0.0045;
    gl_Position = gone ? vec4(2.0, 2.0, 2.0, 1.0) : lp;
  #else
    w.xyz += side * position.y * wide * length(modelMatrix[0].xyz);
    gl_Position = gone ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * w;
  #endif
  vT = T;
  vW = w.xyz;
  vS = (uLight * vec4(at, 1.0)).xyz * 0.5 + 0.5;
  vHue = hue.rgb * (0.7 + 0.6 * aRnd.z);
  vBase = at;
  vA = position.y;
  vU = u;
  vKind = aKind;
}`;

const HAIR_FS = /* glsl */ `
varying vec3 vT, vW, vS, vHue, vBase;
varying float vA, vU, vKind;
uniform float uHeat;
${LIGHT}
${COMMON}
vec3 V;
vec3 strand(vec3 L, vec3 col) {
  float tl = dot(vT, L), tv = dot(vT, V);
  float sl = sqrt(max(0.0, 1.0 - tl * tl)), sv = sqrt(max(0.0, 1.0 - tv * tv));
  float c = sl * sv - tl * tv;
  float s1 = pow(max(0.0, c + 0.04 * tl), 70.0), s2 = pow(max(0.0, c - 0.12 * tl), 14.0);
  return col * (vHue * sl * 0.3 + vec3(0.05) * s1 + sqrt(vHue) * vHue * s2 * 0.5);
}
void main() {
  V = normalize(cameraPosition - vW);
  float s = shadow(vS - vec3(0.0, 0.0, 0.004), 0.007);
  float deep = mix(vKind > 2.5 ? 0.8 : 0.4, 1.0, smoothstep(0.0, 0.45, vU)); // dark at the roots
  vec3 col = strand(uKeyDir, uKeyCol) * (0.12 + 0.88 * s);
  col += strand(normalize(RIM_L), uRimCol) * 0.4 * smoothstep(-0.7, -1.9, vBase.x) + strand(normalize(RIM_R), uRimCol) * 0.4 * smoothstep(0.7, 1.9, vBase.x);
  col += strand(normalize(BOLT), BOLT_COL * uFlash);
  col += vHue * uAmb * 0.7;
  col *= deep * (0.8 + 0.2 * (1.0 - vA * vA));
  float band = uOn * exp(-pow((vBase.y - uWave) / 0.32, 2.0));
  col = mix(col, thermal(0.3 + 0.2 * uHeat), band * 0.6);
  gl_FragColor = vec4(col * uGlow, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const DEPTH_VS = /* glsl */ `
attribute vec3 posB;
uniform mat4 uLight;
${COMMON}
void main() { gl_Position = uLight * vec4(mix(position, posB, share(position.y)), 1.0); }`;
const DEPTH_FS = "void main() { gl_FragColor = vec4(1.0); }";

// createHead: { mesh (add it to the scene), uniforms, prepare(renderer) before each render, jaw(side) in the
// mesh's space, start(seconds) begins the next man's rise, update(sec) moves it on, show(i) sets one }
export function createHead(THREE, src, { start } = {}) {
  const men = makeMen();
  const [nv, ni] = new Int32Array(src.bin, 0, 2);
  let o = 8;
  const pos0 = new Float32Array(src.bin, o, nv * 3); o += nv * 12;
  const nor0 = new Float32Array(src.bin, o, nv * 3); o += nv * 12;
  const uv = new Float32Array(src.bin, o, nv * 2); o += nv * 8;
  const ao = new Uint8Array(src.bin, o, nv); o += Math.ceil(nv / 4) * 4;
  const idx = new Uint16Array(src.bin, o, ni);

  const tex = (im, srgb) => {
    const t = new THREE.Texture(im);
    t.anisotropy = 8;
    t.colorSpace = THREE.NoColorSpace; // decoded in the shader
    t.needsUpdate = true;
    return t;
  };
  const maps = [tex(src.skin), tex(src.normal), tex(src.spec), tex(src.mask)];

  // roots: scattered over the scan by area where the mask says hair grows
  const pix = (im, size) => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(im, 0, 0, size, size);
    return g.getImageData(0, 0, size, size).data;
  };
  const mask = pix(src.mask, 512);
  const skin = pix(src.skin, 1024);
  const at = (d, size, u, v) => (Math.min(size - 1, Math.max(0, Math.floor((1 - v) * size))) * size + Math.min(size - 1, Math.max(0, Math.floor(u * size)))) * 4;
  const grows = [
    (u, v) => mask[at(mask, 512, u, v)] / 255,
    (u, v) => mask[at(mask, 512, u, v) + 1] / 255,
    (u, v) => mask[at(mask, 512, u, v) + 2] / 255,
    (u, v) => {
      const x = Math.abs(u * 1024 - 512), y = (1 - v) * 1024;
      if (x < 16 || x > 132 || y < 246 || y > 290 - Math.max(0, 60 - x) * 0.1) return 0; // never the lashes
      const i = at(skin, 1024, u, v);
      return Math.max(0, Math.min(1, (118 - (skin[i] + skin[i + 1] + skin[i + 2]) / 3) / 50));
    },
  ];
  const total = COUNT.beard + COUNT.mou + COUNT.scalp + COUNT.brow;
  const root = new Float32Array(total * 3), rootN = new Float32Array(total * 3), rnd = new Float32Array(total * 4), kind = new Float32Array(total);
  let seed = 7;
  const R = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const area = new Float32Array(ni / 3);
  let sum = 0;
  for (let t = 0; t < ni / 3; t += 1) {
    const [a, b, c] = [idx[t * 3] * 3, idx[t * 3 + 1] * 3, idx[t * 3 + 2] * 3];
    const u1 = pos0[b] - pos0[a], u2 = pos0[b + 1] - pos0[a + 1], u3 = pos0[b + 2] - pos0[a + 2];
    const v1 = pos0[c] - pos0[a], v2 = pos0[c + 1] - pos0[a + 1], v3 = pos0[c + 2] - pos0[a + 2];
    sum += Math.hypot(u2 * v3 - u3 * v2, u3 * v1 - u1 * v3, u1 * v2 - u2 * v1);
    area[t] = sum;
  }
  // which triangles each kind can grow on, so the rejection sampling stays quick
  const left = [COUNT.beard, COUNT.mou, COUNT.scalp, COUNT.brow];
  const cum = left.map((_, k) => {
    const list = [];
    let s = 0;
    for (let t = 0; t < ni / 3; t += 1) {
      let g = 0;
      for (const [wa, wb] of [[1 / 3, 1 / 3], [0.7, 0.15], [0.15, 0.7], [0.15, 0.15]]) {
        const wc = 1 - wa - wb;
        g += grows[k](uv[idx[t * 3] * 2] * wa + uv[idx[t * 3 + 1] * 2] * wb + uv[idx[t * 3 + 2] * 2] * wc, uv[idx[t * 3] * 2 + 1] * wa + uv[idx[t * 3 + 1] * 2 + 1] * wb + uv[idx[t * 3 + 2] * 2 + 1] * wc) / 4;
      }
      if (g < 0.02) continue;
      s += (area[t] - (t ? area[t - 1] : 0)) * g;
      list.push([s, t]);
    }
    return list;
  });
  const order = [];
  left.forEach((n, k) => { for (let i = 0; i < n; i += 1) order.push(k); });
  for (let i = order.length - 1; i > 0; i -= 1) { // mixed, so the shadow can draw only the first part
    const j = Math.floor(R() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (let i = 0; i < total; i += 1) {
    const k = order[i];
    const list = cum[k];
    const want = R() * list[list.length - 1][0];
    let lo = 0, hi = list.length - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (list[m][0] < want) lo = m + 1;
      else hi = m;
    }
    const t = list[lo][1];
    let wa, wb, wc;
    for (let tries = 0; tries < 12; tries += 1) {
      const s = Math.sqrt(R()), q = R();
      wa = 1 - s; wb = s * (1 - q); wc = s * q;
      const [a, b, c] = [idx[t * 3] * 2, idx[t * 3 + 1] * 2, idx[t * 3 + 2] * 2];
      if (R() < grows[k](uv[a] * wa + uv[b] * wb + uv[c] * wc, uv[a + 1] * wa + uv[b + 1] * wb + uv[c + 1] * wc)) break;
    }
    for (let x = 0; x < 3; x += 1) {
      root[i * 3 + x] = pos0[idx[t * 3] * 3 + x] * wa + pos0[idx[t * 3 + 1] * 3 + x] * wb + pos0[idx[t * 3 + 2] * 3 + x] * wc;
      rootN[i * 3 + x] = nor0[idx[t * 3] * 3 + x] * wa + nor0[idx[t * 3 + 1] * 3 + x] * wb + nor0[idx[t * 3 + 2] * 3 + x] * wc;
    }
    rnd.set([R(), R(), R(), R()], i * 4);
    kind[i] = k;
  }

  // one man's bones: the scan's points, normals and roots moved to his
  function* build(m) {
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), Q = new Float32Array(total * 3);
    const p = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0];
    for (let i = 0; i < nv; i += 1) {
      if (i % 1500 === 1499) yield;
      const j = i * 3;
      const x = pos0[j], y = pos0[j + 1], z = pos0[j + 2], nx = nor0[j], ny = nor0[j + 1], nz = nor0[j + 2];
      let tx = Math.abs(nx) < 0.9 ? 1 : 0, ty = tx ? 0 : 1, tz = 0;
      const d = tx * nx + ty * ny;
      tx -= d * nx; ty -= d * ny; tz -= d * nz;
      const l = 1 / Math.hypot(tx, ty, tz);
      tx *= l; ty *= l; tz *= l;
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
      const e = 0.02;
      p[0] = x; p[1] = y; p[2] = z;
      a[0] = x + tx * e; a[1] = y + ty * e; a[2] = z + tz * e;
      b[0] = x + bx * e; b[1] = y + by * e; b[2] = z + bz * e;
      shape(p, m); shape(a, m); shape(b, m);
      P[j] = p[0]; P[j + 1] = p[1]; P[j + 2] = p[2];
      const ux = a[0] - p[0], uy = a[1] - p[1], uz = a[2] - p[2], vx = b[0] - p[0], vy = b[1] - p[1], vz = b[2] - p[2];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
      const c = 1 / (Math.hypot(cx, cy, cz) || 1);
      N[j] = cx * c; N[j + 1] = cy * c; N[j + 2] = cz * c;
    }
    for (let i = 0; i < total; i += 1) {
      if (i % 4000 === 3999) yield;
      p[0] = root[i * 3]; p[1] = root[i * 3 + 1]; p[2] = root[i * 3 + 2];
      shape(p, m);
      Q[i * 3] = p[0]; Q[i * 3 + 1] = p[1]; Q[i * 3 + 2] = p[2];
    }
    return { P, N, Q };
  }
  const built = (m) => {
    const g = build(m);
    let s = g.next();
    while (!s.done) s = g.next();
    return s.value;
  };

  const geo = new THREE.BufferGeometry();
  const dyn = (n, inst) => new (inst ? THREE.InstancedBufferAttribute : THREE.BufferAttribute)(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", dyn(nv));
  geo.setAttribute("normal", dyn(nv));
  geo.setAttribute("posB", dyn(nv));
  geo.setAttribute("norB", dyn(nv));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setAttribute("ao", new THREE.BufferAttribute(ao, 1, true));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const strip = new Float32Array((SEG + 1) * 6);
  const si = [];
  for (let i = 0; i <= SEG; i += 1) {
    strip.set([i / SEG, -1, 0, i / SEG, 1, 0], i * 6);
    if (i < SEG) si.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const hairGeo = (count) => {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(strip, 3));
    g.setIndex(si);
    g.instanceCount = count;
    return g;
  };
  const hg = hairGeo(total);
  const hs = hairGeo(Math.floor(total * 0.3)); // the shadow makes do with fewer, wider strands
  const inst = {
    rootO: new THREE.InstancedBufferAttribute(root, 3),
    rootA: dyn(total, true),
    rootB: dyn(total, true),
    rootN: new THREE.InstancedBufferAttribute(rootN, 3),
    aRnd: new THREE.InstancedBufferAttribute(rnd, 4),
    aKind: new THREE.InstancedBufferAttribute(kind, 1),
  };
  for (const g of [hg, hs]) for (const k in inst) g.setAttribute(k, inst[k]);

  const v4 = () => ({ value: new THREE.Vector4() });
  const rt = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: true });
  rt.depthTexture = new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType);
  const U = {
    uSkin: { value: maps[0] }, uNormal: { value: maps[1] }, uSpec: { value: maps[2] }, uMask: { value: maps[3] }, uShadow: { value: rt.depthTexture },
    uWave: { value: 0 }, uOn: { value: 0 }, uLight: { value: new THREE.Matrix4() },
    uManA: v4(), uManB: v4(), uHueA: v4(), uHueB: v4(), uLenA: v4(), uLenB: v4(), uThinA: { value: 1 }, uThinB: { value: 1 }, uSeedA: { value: 0 }, uSeedB: { value: 0 },
    uKeyDir: { value: new THREE.Vector3(-0.55, 0.62, 0.72).normalize() }, uKeyCol: { value: new THREE.Vector3(5.0, 4.5, 4.0) },
    uRimCol: { value: new THREE.Vector3(1, 2, 5) }, uAmb: { value: new THREE.Vector3(0.1, 0.11, 0.16) },
    uFlash: { value: 0 }, uHeat: { value: 0.5 }, uGlow: { value: 1 }, uSway: { value: 1 }, uT: { value: 0 }, uWide: { value: 0.0066 },
  };
  const mk = (vs, fs, extra = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: U, ...extra });
  const skinMat = mk(SKIN_VS, SKIN_FS, { defines: { TAPS: 16 } });
  const hairMat = mk(HAIR_VS, HAIR_FS, { side: THREE.DoubleSide, defines: { TAPS: 5 } });
  const depthMat = mk(DEPTH_VS, DEPTH_FS, { side: THREE.DoubleSide });
  const hairDepth = mk(HAIR_VS, DEPTH_FS, { side: THREE.DoubleSide, defines: { DEPTH: 1 } });
  const mesh = new THREE.Group();
  const body = new THREE.Mesh(geo, skinMat);
  const hair = new THREE.Mesh(hg, hairMat);
  mesh.add(body, hair);
  const shadowScene = new THREE.Scene();
  shadowScene.add(new THREE.Mesh(geo, depthMat), new THREE.Mesh(hs, hairDepth));
  for (const m of [body, hair, ...shadowScene.children]) m.frustumCulled = false;

  const sun = new THREE.OrthographicCamera(-3.4, 3.4, 3.4, -3.4, 0.1, 14);
  const dir = new THREE.Vector3(), qt = new THREE.Quaternion(), clear = new THREE.Color();

  const color = (m) => {
    // hair from black through brown to white, never quite pure
    const base = m.tone > 0.35 || m.red < 0.2 ? [0.02, 0.013, 0.009] : [0.09, 0.045, 0.02];
    const g = Math.pow(m.grey, 1.4);
    return base.map((c, i) => c + ([0.36, 0.345, 0.32][i] - c) * g);
  };
  let cur = start ?? Math.floor(Math.random() * FACE_COUNT);
  let k = 0;
  let rate = 0;
  let next = null;
  let making = null; // the man after this one, built a little each frame
  const wear = (i, S, b) => {
    const m = men[i];
    U[`uMan${S}`].value.set(m.tone, m.red, m.age, m.mark);
    U[`uHue${S}`].value.set(...color(m), m.age * 0.8);
    U[`uLen${S}`].value.set(m.beard, m.mou, m.hair, m.wild);
    U[`uThin${S}`].value = m.thin;
    U[`uSeed${S}`].value = m.seed;
    const [p, n, q] = S === "A" ? ["position", "normal", "rootA"] : ["posB", "norB", "rootB"];
    geo.attributes[p].array.set(b.P);
    geo.attributes[n].array.set(b.N);
    inst[q].array.set(b.Q);
    geo.attributes[p].needsUpdate = geo.attributes[n].needsUpdate = inst[q].needsUpdate = true;
  };
  const set = (ready) => {
    wear(cur, "A", ready || built(men[cur]));
    next = null;
    making = build(men[(cur + 1) % FACE_COUNT]);
  };
  set();
  return {
    mesh,
    men,
    uniforms: U,
    get index() {
      return cur;
    },
    jaw: (side) => new THREE.Vector3(1.3 * side, 0.75, 0.5),
    // the shadow: seen from the key light, in the head's own space
    prepare(renderer) {
      mesh.updateWorldMatrix(true, false);
      mesh.getWorldQuaternion(qt).invert();
      dir.copy(U.uKeyDir.value).applyQuaternion(qt);
      sun.position.set(0, 1.1, 0.4).addScaledVector(dir, 7);
      sun.lookAt(0, 1.1, 0.4);
      sun.updateMatrixWorld(true);
      sun.updateProjectionMatrix();
      U.uLight.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
      const prev = renderer.getRenderTarget();
      renderer.getClearColor(clear);
      const alpha = renderer.getClearAlpha();
      U.uShadow.value = null; // never read while it is drawn
      renderer.setRenderTarget(rt);
      renderer.clear(true, true, false);
      renderer.render(shadowScene, sun);
      renderer.setRenderTarget(prev);
      renderer.setClearColor(clear, alpha);
      U.uShadow.value = rt.depthTexture;
    },
    start(seconds) {
      if (rate > 0 || !next) return false;
      rate = 1 / Math.max(0.2, seconds);
      return true;
    },
    show(i) {
      cur = ((i % FACE_COUNT) + FACE_COUNT) % FACE_COUNT;
      k = rate = 0;
      U.uOn.value = 0;
      set();
    },
    update(sec) {
      U.uT.value += sec;
      if (making) {
        const s = making.next();
        if (s.done) {
          making = null;
          next = s.value;
          wear((cur + 1) % FACE_COUNT, "B", next);
        }
      }
      if (rate > 0) {
        k += sec * rate;
        if (k >= 1) {
          k = rate = 0;
          cur = (cur + 1) % FACE_COUNT;
          set(next);
        }
      }
      const e = k * k * (3 - 2 * k);
      U.uOn.value = rate > 0 ? 1 : 0;
      U.uWave.value = -3.2 + e * 8;
    },
    dispose() {
      for (const x of [geo, hg, hs, skinMat, hairMat, depthMat, hairDepth, rt, rt.depthTexture, ...maps]) x.dispose();
    },
  };
}
