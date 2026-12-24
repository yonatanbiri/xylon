// Holy Men's great head, sculpted: a signed-distance head ray-marched on the GPU (skull, brow ridge, eye
// sockets with eyeballs and lids that open and close, nose and nostrils, lips that smile, cheekbones,
// jaw, ears, neck) wearing the two hundred holy faces of holy/faces.js as real form: beards, moustaches,
// hair, turbans, mitres, crowns, hoods, the nemes. It is seen as a thermal camera sees: eyes and mouth
// hottest, the skin warm, the nose tip and ears cooler, hair and cloth cool, the edges cooling where
// the skin turns away; soft by nature. The next face rises through the current one from the chin to
// the crown on a wave of heat: below the wave the new face, above it the old, the forms flowing between.
import { makeFaces, FACE_COUNT } from "./faces.js";

const NP = 24;

const VS = /* glsl */ `
varying vec3 vPos;
varying vec3 vEye;
void main() {
  vPos = position;
  vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FS = /* glsl */ `
precision highp float;
uniform float uA[24];
uniform float uB[24];
uniform float uWave;   // the height of the wave of change (head units), with uWaveOn
uniform float uWaveOn;
uniform float uHeat, uGlow, uT, uClay;
uniform mat4 projectionMatrix, modelMatrix;
varying vec3 vPos;
varying vec3 vEye;

float P[24];       // the face at this point: below the wave the new one, above it the old
float wB;          // how much of the new face here

float h31(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float ell(vec3 p, vec3 r) { float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-5); }
// a conservative ellipsoid (never over-reports the distance): for thin parts the marcher must not skip
float ellB(vec3 p, vec3 r) { return (length(p / r) - 1.0) * min(r.x, min(r.y, r.z)); }
float cap(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
float cylY(vec3 p, float h, float r) { vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
float torus(vec3 p, float R, float r) { return length(vec2(length(p.xz) - R, p.y)) - r; }

const vec3 CRAN_C = vec3(0.0, 0.13, -0.04);

// ---- headwear: each sits on the crown (the top of the skull near y 0.5)
float hat(vec3 p, float type, float W) {
  int t = int(type + 0.5);
  if (t == 0) return 1e3;
  // every hat but the nemes and the hood sits at or above the wrap line: below it, a safe bound
  float wl = mix(0.22, 0.04, smoothstep(0.3, -0.35, p.z)) - 0.04;
  if (t != 6 && t != 7 && p.y < wl - 0.02) return (wl - p.y) * 0.85;
  vec3 c = p - vec3(0.0, 0.24, -0.05);
  // the line a hat or wrap sits on: just above the brow at the front, down toward the nape behind
  float wrapY = mix(0.22, 0.04, smoothstep(0.3, -0.35, p.z)) + 0.15 * p.x * p.x;
  if (t == 1) { // dastar: wrapped close, peaked high to the front, in diagonal layers
    float d = ell(p - vec3(0.0, 0.2, -0.04), vec3(0.345 * W, 0.4, 0.44));
    d = smin(d, ell(p - vec3(0.0, 0.42, 0.06), vec3(0.24 * W, 0.22, 0.3)), 0.1);
    d += 0.007 * sin((p.y * 0.9 - abs(p.x) * 0.5 + p.z * 0.4) * 60.0);
    return smax(d, wrapY - p.y, 0.025);
  }
  if (t == 2) { // turban: a great round wrap
    float d = ell(p - vec3(0.0, 0.24, -0.04), vec3(0.4 * W, 0.36, 0.48));
    d += 0.009 * sin(atan(p.x, p.z) * 3.0 + p.y * 50.0);
    return smax(d, wrapY - p.y, 0.03);
  }
  float cran = ell(p - CRAN_C, vec3(0.31 * W, 0.37, 0.4));
  if (t == 3) return smax(cran - 0.012, length(p.xz - vec2(0.0, -0.1)) - 0.17, 0.01); // kippah: a small cap on the crown
  if (t == 4) { // brimmed hat
    float crown = cylY(c - vec3(0.0, 0.2, 0.0), 0.14, 0.3 * W) - 0.02;
    float brim = cylY(c - vec3(0.0, 0.07, 0.0), 0.012, 0.58 * W) - 0.01;
    return min(crown, brim);
  }
  if (t == 5) { // crown: a band and tall points
    float band = abs(cylY(c - vec3(0.0, 0.12, 0.0), 0.1, 0.35 * W)) - 0.02;
    float a = atan(c.x, c.z);
    float spike = cylY(c - vec3(0.0, 0.3, 0.0), 0.22, 0.34 * W) + 0.12 * (0.5 + 0.5 * cos(a * 7.0)) * smoothstep(0.1, 0.5, c.y);
    float tower = cap(c, vec3(0.0, 0.2, 0.0), vec3(0.0, 0.62, 0.0), 0.12) ;
    return min(min(band, max(spike, abs(length(c.xz) - 0.33 * W) - 0.03)), tower);
  }
  if (t == 6) { // nemes: the striped headcloth flaring down to the shoulders
    vec3 q = p - vec3(0.0, 0.05, -0.04);
    float shell = ell(q, vec3(0.4 * W, 0.5, 0.46));
    float flare = ell(vec3(q.x, q.y + 0.42, q.z + 0.05), vec3(0.5 * W, 0.42, 0.3));
    float d = smin(shell, flare, 0.12);
    d = smax(d, -(ell(p - vec3(0.0, -0.08, 0.2), vec3(0.3 * W, 0.42, 0.3))), 0.03); // the face open
    return smax(d, -(p.y + 0.85), 0.02);
  }
  if (t == 7) { // hood: a shell round the head, open at the face
    vec3 q = p - vec3(0.0, 0.02, -0.08);
    float d = abs(ellB(q, vec3(0.44 * W, 0.56, 0.52))) - 0.04;
    d = smax(d, -(ell(p - vec3(0.0, -0.06, 0.32), vec3(0.3 * W, 0.44, 0.4))), 0.04);
    return smax(d, -(p.y + 0.75), 0.03);
  }
  if (t == 8) { // mitre: two tall arcs meeting at a point
    vec3 q = c - vec3(0.0, 0.1, 0.0);
    float lens = max(length(q.xy - vec2(-0.42, 0.0)) - 0.62, length(q.xy - vec2(0.42, 0.0)) - 0.62);
    float d = max(lens, abs(q.z) - 0.3);
    d = smax(d, -(q.y + 0.02), 0.02);
    return smax(d, q.y - 0.62, 0.02);
  }
  if (t == 9) return smax(cylY(c - vec3(0.0, 0.24, 0.0), 0.24, 0.33 * W + 0.04 * (c.y - 0.1)) - 0.015, wrapY + 0.02 - p.y, 0.01); // kamilavka
  if (t == 10) return cylY(c - vec3(0.0, 0.34, 0.0), 0.34, 0.27 * W - 0.05 * (c.y - 0.1)) - 0.02; // sikke
  if (t == 11) { // lama: a crested hat
    float base = smax(ell(c - vec3(0.0, 0.08, 0.0), vec3(0.36 * W, 0.2, 0.42)), -(c.y + 0.02), 0.02);
    float crest = length(vec2(length(vec2(c.y - 0.02, c.z)) - 0.3, c.x)) - 0.06; // a crest from brow to nape
    crest = max(crest, -(c.y - 0.12));
    crest += 0.02 * sin(atan(c.y - 0.1, c.z) * 40.0);
    return smin(base, crest, 0.04);
  }
  if (t == 12) { // feathers: a beaded band and a fan of barbed feathers standing up and back
    float band = abs(cylY(c - vec3(0.0, 0.03, 0.0), 0.045, 0.35 * W)) - 0.014;
    band += 0.006 * sin(atan(c.x, c.z) * 40.0);
    float fan = ell(c - vec3(0.0, 0.32, -0.12), vec3(0.6, 0.42, 0.42));
    if (fan > 0.04) return min(band, fan - 0.02); // (the feathers measured only close by)
    float best = 1e3;
    for (int i = -3; i <= 3; i++) {
      float k = float(i) * 0.42;
      vec3 base = vec3(sin(k) * 0.3 * W, 0.08, cos(k) * 0.3 - 0.1);
      vec3 ax = normalize(vec3(sin(k) * 0.55, 1.0, -0.25 + 0.1 * cos(k)));
      vec3 sd = normalize(cross(ax, vec3(sin(k), 0.0, cos(k))));
      vec3 nm = cross(ax, sd);
      vec3 l = c - base;
      float len = 0.52 - 0.06 * abs(float(i)) / 3.0;
      float h = clamp(dot(l, ax) / len, 0.0, 1.0);
      float w = 0.065 * pow(max(0.0, sin(3.14159 * min(1.0, h * 1.08))), 0.6);
      float sc = dot(l, sd), nc = dot(l, nm), ac = dot(l, ax);
      float vane = length(vec2(max(abs(sc) - w, 0.0), nc - 0.02 * sc * sc / max(w, 0.01))) - 0.004;
      vane = max(vane, max(-ac, ac - len));
      vane += 0.0025 * sin(ac * 160.0 + abs(sc) * 90.0); // the barbs
      best = min(best, vane / 1.8);
    }
    return min(band, best);
  }
  if (t == 13) return smax(smax(cran - 0.03, wrapY + 0.06 - p.y, 0.01), p.y - 0.47, 0.02) + 0.0015 * sin(atan(p.x, p.z) * 90.0); // kufi: a close cap, flat on top
  return 1e3;
}

// ---- hair: a layer over the cranium, its line curving up at the temples and down behind the ears
float hairLine(vec3 p) { return mix(0.29, -0.26, smoothstep(0.26, -0.36, p.z)) + 0.32 * p.x * p.x; }
float hair(vec3 p, float type, float W, float vol, float dome) {
  int t = int(type + 0.5);
  if (t == 0) return 1e3;
  if (t != 1 && t != 4 && p.y < -0.32) return -0.3 - p.y; // only long hair comes down this far
  vec3 c = p - CRAN_C - vec3(0.0, 0.03 * dome, 0.0);
  vec3 R = vec3(0.31 * W, 0.37 + 0.08 * dome, 0.4);
  float above = p.y - hairLine(p);
  float th = (t == 7 ? 0.016 : 0.026) * smoothstep(-0.01, 0.07, above);
  float capd = ell(c, R) - th;
  capd = smax(capd, -above - 0.004, 0.012);
  if (t == 6) capd = smax(capd, -(ell(c - vec3(0.0, 0.3, -0.04), vec3(0.2, 0.2, 0.24))), 0.02); // tonsure: the crown bare
  // the volumes stay smooth here (cheap to march); the strands are drawn in the shading (strandH)
  // (seamless coordinates: an angle would jump where it wraps, and the noise with it)
  float comb = c.x / max(0.05, length(vec2(c.x, c.y + 0.25)));
  float along = c.z * 2.5;
  float strands = capd < 0.04 ? 0.005 * (n3(vec3(comb * 9.0, along * 2.0, 0.0)) - 0.5) * smoothstep(0.04, 0.02, capd) : 0.0; // clumps
  if (t == 7) return capd + strands * 0.5; // short
  if (t == 1 || t == 4) { // long; wild: falling behind the ears to the shoulders
    vec3 b = p - vec3(0.0, -0.26 - 0.1 * vol, -0.16);
    b.z -= 0.25 * min(0.0, b.y); // falling back behind the shoulders
    float nar = 1.0 - 0.3 * smoothstep(0.0, -0.4, b.y); // narrowing as it falls
    float back = ellB(b, vec3((0.33 * W + 0.06 * vol) * nar, 0.44 + 0.14 * vol, 0.2 + 0.05 * vol));
    back = smax(back, (p.z + 0.02) - 0.25 * max(0.0, p.y - 0.05), 0.05);
    float d = smin(capd, back, 0.07);
    if (d > (t == 4 ? 0.05 : 0.02)) return d - (t == 4 ? 0.03 : 0.006);
    float ang = p.x / max(0.05, length(vec2(p.x, p.z + 0.15)));
    float fall = 0.007 * (n3(vec3(ang * 8.0, p.y * 2.5, 3.0)) - 0.5); // locks
    if (t == 4) d += 0.028 * (n3(p * 7.0) - 0.4);
    return d + mix(strands, fall, smoothstep(0.1, -0.1, p.y));
  }
  if (t == 2) { // the Buddha's snail-shell curls: round knobs, each with its spiral
    vec3 g = mat3(0.8, 0.36, -0.48, -0.6, 0.48, -0.64, 0.0, 0.8, 0.6) * p * 26.0;
    vec3 cid = floor(g), f = fract(g) - 0.5;
    float knob = 0.5 - length(f);
    float spiral = 0.15 * sin(atan(f.y, f.x) * 2.0 + length(f) * 25.0);
    return capd - 0.004 - 0.011 * smoothstep(0.0, 0.4, knob + 0.12 * h31(cid)) - 0.002 * spiral;
  }
  if (t == 3) { // jata: matted locks piled up in a crown
    float bun = ell(c - vec3(0.0, 0.42, -0.04), vec3(0.19, 0.16, 0.19));
    float d = smin(capd, bun, 0.06);
    return d + 0.012 * sin(atan(c.x, c.z) * 14.0 + c.y * 10.0) + 0.012 * n3(p * 20.0);
  }
  if (t == 5) return smin(capd, length(c - vec3(0.0, 0.42, -0.06)) - 0.09, 0.05) + strands; // topknot
  return capd + strands;
}

float gSkin; // the skin's distance at the last point measured (for the heat of hair)

// a curved tube through three points (a moustache, a brow)
float tube3(vec3 p, vec3 a, vec3 b, vec3 c, float r0, float r1) {
  vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float d1 = length(pa - ba * h) - mix(r0, r1, h * 0.5);
  vec3 pb = p - b, cb = c - b; float k = clamp(dot(pb, cb) / dot(cb, cb), 0.0, 1.0);
  float d2 = length(pb - cb * k) - mix(mix(r0, r1, 0.5), r1, k);
  return smin(d1, d2, 0.01);
}

// ---- the face: the head, its beard and hair; m: 0 skin, 1 hair, 2 cloth, 3 eye. Proportions as drawn
// from life: the eyes at half height and one eye's width apart, the brow, the nose's base and the chin
// in thirds, the mouth's corners under the pupils, the ears from the brow to the nose's base.
float headD(vec3 p, out float m) {
  float W = P[8], J = P[9], nl = P[10], nw = P[11], brow = P[12], open = P[13], age = P[14], smile = P[15];
  float lob = P[16], dome = P[18], bush = P[19];
  vec3 q = vec3(abs(p.x), p.y, p.z);
  // the masses: cranium, the face, the jaw's angles, the chin (the beard grows over these)
  float d = ell(p - CRAN_C - vec3(0.0, 0.03 * dome, 0.0), vec3(0.31 * W, 0.37 + 0.08 * dome, 0.4));
  d = smin(d, ell(p - vec3(0.0, -0.1, 0.1), vec3(0.25 * W, 0.29, 0.25)), 0.1);
  d = smin(d, ell(q - vec3(0.165 * W * J, -0.215, -0.02), vec3(0.06, 0.08, 0.11)), 0.09);
  d = smin(d, ell(p - vec3(0.0, -0.35, 0.255), vec3(0.078 * J, 0.06, 0.065)), 0.06);
  // the temples sink a little; the cheekbones stand; the flesh under the eyes
  d = smax(d, -ell(q - vec3(0.315 * W, 0.15, 0.13), vec3(0.04, 0.07, 0.09)), 0.05);
  d = smin(d, ell(q - vec3(0.18 * W, 0.0, 0.22), vec3(0.075, 0.045, 0.08)), 0.05);
  d = smin(d, ell(q - vec3(0.11, -0.04, 0.24), vec3(0.085, 0.06, 0.07)), 0.06);
  float base = d; // the beard grows over this
  // the brow ridge, heavier with 'brow'
  d = smin(d, tube3(q, vec3(0.0, 0.122, 0.33), vec3(0.12, 0.132, 0.318), vec3(0.2, 0.118, 0.265), 0.02 + 0.008 * brow, 0.012 + 0.006 * brow), 0.065);
  // the eye sockets, and the lids: a fold over the eyeball opened in an almond
  vec3 e = q - vec3(0.115, 0.048, 0.262);
  d = smax(d, -ell(e - vec3(0.0, 0.005, 0.055), vec3(0.072, 0.05, 0.055)), 0.03);
  d = smin(d, length(e) - 0.0535, 0.024);
  float ex = clamp((e.x + 0.002) / 0.056, -1.0, 1.0);
  float hgt = open * 0.025 * pow(max(0.0, 1.0 - ex * ex), 0.8) + 0.0015;
  float ap = max(abs(e.y - 0.003 - 0.08 * e.x + 0.006 * ex * ex) - hgt, abs(e.x + 0.002) - 0.056);
  ap = max(ap, 0.014 - e.z);
  d = smax(d, -ap, 0.005);
  float crease = length(vec2(length(vec2(e.x, (e.y + 0.012) * 1.25)) - 0.066, e.z - 0.03)) - 0.0025;
  d = smax(d, -max(crease, -(e.y - 0.012)), 0.007); // the fold above the upper lid
  d -= 0.004 * age * smoothstep(0.03, 0.0, abs(e.y + 0.05)) * smoothstep(0.065, 0.0, abs(e.x)) * step(0.0, e.z); // bags under the eyes
  // the nose: bridge, tip, wings, nostrils
  float tipY = -0.085 - 0.03 * nl, tipZ = 0.395 + 0.02 * nl;
  vec3 na = vec3(0.0, 0.1, 0.33), nb = vec3(0.0, tipY + 0.022, tipZ - 0.01);
  vec3 pa = p - na, ba = nb - na; float hN = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  vec3 off = pa - ba * hN;
  float nose = (length(off * vec3(1.3, 1.0, 1.0)) - mix(0.014, 0.021 * nw, hN)) / 1.3;
  nose = smin(nose, ell(p - vec3(0.0, tipY, tipZ - 0.012), vec3(0.03 * nw, 0.027, 0.028)), 0.02);
  nose = smin(nose, ell(q - vec3(0.04 * nw, tipY - 0.014, tipZ - 0.045), vec3(0.023 * nw, 0.021, 0.024)), 0.018);
  d = smin(d, nose, 0.03);
  d = smax(d, -ell(q - vec3(0.017 * nw, tipY - 0.03, tipZ - 0.03), vec3(0.01, 0.0055, 0.013)), 0.005);
  // the folds from the nose's wings to the mouth's corners; the philtrum
  d = smax(d, -cap(q, vec3(0.062 * nw, tipY - 0.012, tipZ - 0.06), vec3(0.105, -0.245, 0.31), 0.004), 0.012 + 0.01 * age);
  d = smax(d, -cap(p, vec3(0.0, tipY - 0.045, 0.36), vec3(0.0, -0.18, 0.352), 0.004), 0.008);
  // the lips: the upper with its bow, the lower fuller; the corners lift with the smile
  vec3 mq = vec3(p.x, p.y + 0.208 - smile * 1.6 * p.x * p.x, p.z - 0.325);
  float bow = 0.005 * exp(-p.x * p.x / 0.0003);
  float upper = ell(mq - vec3(0.0, 0.015 - bow, 0.012), vec3(0.084, 0.015, 0.024));
  float lower = ell(mq - vec3(0.0, -0.018, 0.008), vec3(0.07, 0.018, 0.024));
  d = smin(d, min(upper, lower), 0.016);
  d = smax(d, -ell(mq - vec3(0.0, -0.0005, 0.026), vec3(0.085, 0.0025, 0.028)), 0.004);
  d = smax(d, -cap(q, vec3(0.025, -0.262, 0.335), vec3(0.06, -0.258, 0.325), 0.004), 0.012); // under the lower lip
  // the ears, from the brow to the nose's base, with their rim and hollow (long lobes on the Buddha)
  vec3 ea = q - vec3(0.305 * W, 0.0 - 0.04 * lob, -0.045);
  ea.z += 0.15 * ea.y; // leaning back a little
  float ear = ellB(ea, vec3(0.024, 0.115 + 0.06 * lob, 0.06));
  ear = smax(ear, -ellB(ea - vec3(0.016, 0.012, 0.006), vec3(0.014, 0.075, 0.038)), 0.01);
  d = smin(d, ear, 0.02);
  // the neck, under the back half of the head
  d = smin(d, cap(p, vec3(0.0, -0.24, -0.12), vec3(0.0, -0.7, -0.06), 0.13), 0.05);
  // age: faint lines on the brow
  float brw = smoothstep(0.17, 0.21, p.y) * smoothstep(0.33, 0.26, p.y) * smoothstep(0.24, 0.3, p.z);
  d += age * 0.0012 * sin(p.y * 120.0 + 2.0 * sin(p.x * 9.0)) * brw;
  gSkin = d;
  m = 0.0;
  float ball = length(e) - 0.0495;
  if (ball < d) { d = ball; m = 3.0; }
  // the eyebrows
  // the eyebrows: hair on the skin along an arch, thick at the inner end, thinning outward
  float hairD = 1e3;
  if (p.y > 0.06 && p.y < 0.2 && p.z > 0.2 && q.x < 0.24) {
  float bx = (q.x - 0.13) / 0.085;
  float bwid = (0.011 + 0.006 * bush) * (1.0 - 0.55 * smoothstep(-0.6, 1.0, bx));
  float bmask = max(abs(p.y - 0.13 - 0.016 * (1.0 - bx * bx) + 0.006 * bx) - bwid, abs(bx) * 0.085 - 0.085);
  bmask = max(bmask, 0.22 - p.z);
  float bw = smax((gSkin - (0.005 + 0.006 * bush) * smoothstep(0.0, 0.012, -bmask)) / 1.8, bmask, 0.004);

  hairD = bw;
  }
  // the beard grows from the skin itself: the face swollen below the beard line, and below the chin it
  // hangs; the mouth stays clear; forked for some
  float bl = P[2], bf = P[3], fork = P[4], mo = P[5], payot = P[6], fbeard = P[7];
  if (bl > 0.01 && p.y < 0.12) {
    float th = 0.022 + 0.028 * bf;
    float lineY = -0.15 + 0.7 * q.x; // from under the nose up across the cheeks to the sideburns
    th *= smoothstep(0.0, 0.16, lineY - p.y); // thinning out toward its edge
    float shell = smax((base - th) / 1.3, p.y - lineY, 0.02); // (scaled: the thickness changes fast)
    shell = smax(shell, -(p.z + 0.06 - 0.3 * max(0.0, -0.2 - p.y)), 0.04);
    float len = 0.04 + 0.5 * bl;
    vec3 b = p - vec3(0.0, -0.36 - len * 0.55, 0.2 - 0.12 * len);
    float taper = 1.0 - 0.45 * smoothstep(0.0, -len * 0.6, b.y);
    float hang = ellB(b, vec3((0.16 + 0.07 * bf) * W * taper, len * 0.6 + 0.07, 0.1 + 0.04 * bf));
    float beard = smin(shell, hang, 0.08);
    if (beard > 0.03) { hairD = min(hairD, beard - 0.01); } else {
    beard = smax(beard, -ell(mq - vec3(0.0, -0.008, 0.02), vec3(0.092, 0.036 - 0.012 * mo, 0.06)), 0.015);
    if (fork > 0.5) beard = smax(beard, -ell(p - vec3(0.0, -0.4 - len * 1.1, 0.2 - 0.12 * len), vec3(0.03 + 0.03 * bl, len * 0.55, 0.3)), 0.03);
    beard += 0.008 * (n3(vec3(p.x * 13.0, p.y * 2.5, p.z * 13.0)) - 0.5); // locks (the strands are in the shading)
    hairD = min(hairD, beard);
    }
  }
  if (mo > 0.01 && abs(p.y + 0.18) < 0.1 && q.x < 0.17 && p.z > 0.22) { // the moustache: hair over the upper lip, swept out and down past the corners
    float top = tipY - 0.035 - 0.25 * q.x * q.x;
    float bot = -0.194 - 0.9 * max(0.0, q.x - 0.06) * (0.4 + 0.8 * mo);
    float mmask = max(max(p.y - top, bot - p.y), q.x - 0.098 - 0.025 * mo);
    mmask = max(mmask, 0.25 - p.z);
    float must = smax((gSkin - (0.01 + 0.012 * mo) * smoothstep(0.0, 0.03, -mmask)) / 1.6, mmask, 0.005);

    hairD = smin(hairD, must, 0.01);
  }
  if (payot > 0.5) hairD = min(hairD, cap(q, vec3(0.29 * W, 0.1, 0.05), vec3(0.3 * W, -0.27, 0.08), 0.02) + 0.004 * sin(p.y * 90.0 + q.x * 40.0));
  if (fbeard > 0.5) hairD = min(hairD, cap(p, vec3(0.0, -0.39, 0.25), vec3(0.0, -0.62, 0.27), 0.038) + 0.003 * sin(p.y * 250.0));
  // hair on the head
  float hA = hair(p, uA[1], W, P[23], dome);
  if (abs(uA[1] - uB[1]) > 0.5 && wB > 0.001) hA = mix(hA, hair(p, uB[1], W, P[23], dome), wB);
  hairD = min(hairD, hA);
  if (hairD < d + 0.003) { d = smin(d, hairD, 0.006); m = 1.0; }
  // headwear
  float tA = hat(p, uA[0], W);
  float hd = abs(uA[0] - uB[0]) > 0.5 && wB > 0.001 ? mix(tA, hat(p, uB[0], W), wB) : tA;
  if (hd < d) { d = hd; m = 2.0; }
  return d;
}

float map(vec3 p, out float m) {
  // far from the head a cheap bound will do: the detail is measured only close by
  float bnd = ellB(p - vec3(0.0, 0.18, -0.02), vec3(0.64, 0.92, 0.64));
  m = 0.0;
  if (bnd > 0.06) return bnd;
  wB = uWaveOn > 0.5 ? smoothstep(uWave + 0.18, uWave - 0.18, p.y) : 0.0;
  for (int i = 0; i < 24; i++) P[i] = mix(uA[i], uB[i], wB);
  return headD(p, m);
}
float mapD(vec3 p) { float m; return map(p, m); }

vec3 normalAt(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  float e = 0.0015;
  return normalize(k.xyy * mapD(p + k.xyy * e) + k.yyx * mapD(p + k.yyx * e) + k.yxy * mapD(p + k.yxy * e) + k.xxx * mapD(p + k.xxx * e));
}

// an iron thermal palette in the look's colours: deep blue, violet, magenta, red, orange, a pale gold
vec3 thermal(float t) {
  const vec3 c0 = vec3(0.03, 0.05, 0.3), c1 = vec3(0.3, 0.18, 0.78), c2 = vec3(0.72, 0.16, 0.6), c3 = vec3(0.95, 0.24, 0.12), c4 = vec3(1.0, 0.56, 0.16), c5 = vec3(1.0, 0.86, 0.55);
  return t < 0.28 ? mix(c0, c1, t / 0.28) : t < 0.48 ? mix(c1, c2, (t - 0.28) / 0.2) : t < 0.64 ? mix(c2, c3, (t - 0.48) / 0.16) : t < 0.82 ? mix(c3, c4, (t - 0.64) / 0.18) : mix(c4, c5, (t - 0.82) / 0.18);
}
// ambient occlusion: how much the surface around is open
float occl(vec3 p, vec3 n) {
  float o = 0.0, w = 1.0;
  for (int i = 1; i <= 3; i++) {
    float h = 0.02 * float(i * i);
    o += w * (h - mapD(p + n * h));
    w *= 0.55;
  }
  return clamp(1.0 - 2.6 * o, 0.0, 1.0);
}

// the strands' relief, drawn in the shading: combed back over the head, falling behind, down the beard,
// across the brows and the moustache
float strandH(vec3 p) {
  vec3 q = vec3(abs(p.x), p.y, p.z);
  vec3 c = p - CRAN_C;
  float comb = c.x / max(0.05, length(vec2(c.x, c.y + 0.25))), along = c.z * 2.5;
  float clump = n3(vec3(comb * 9.0, along * 2.0, 0.0));
  float head = n3(vec3(comb * 70.0 + 3.0 * clump, along * 3.0, 1.0)) * 0.65 + n3(vec3(comb * 160.0, along * 6.0, 7.0)) * 0.35;
  float ang = p.x / max(0.05, length(vec2(p.x, p.z + 0.15)));
  float lockF = n3(vec3(ang * 8.0, p.y * 2.5, 3.0));
  float fall = n3(vec3(ang * 60.0 + 3.0 * lockF, p.y * 3.0, 5.0)) * 0.65 + n3(vec3(ang * 140.0, p.y * 6.0, 9.0)) * 0.35;
  float lock = n3(vec3(p.x * 13.0, p.y * 2.5, p.z * 13.0));
  float beard = n3(vec3(p.x * 70.0 + 3.0 * lock, p.y * 4.0, p.z * 70.0)) * 0.65 + n3(vec3(p.x * 150.0, p.y * 8.0, p.z * 150.0)) * 0.35;
  float brow = n3(vec3(p.x * 40.0, p.y * 140.0 - q.x * 60.0, 0.0));
  float must = n3(vec3(p.x * 30.0, p.y * 120.0 + q.x * 90.0, 0.0));
  float h = mix(head, fall, smoothstep(0.1, -0.1, p.y) * smoothstep(0.1, -0.05, p.z));
  h = mix(h, beard, smoothstep(0.02, -0.1, p.y) * smoothstep(-0.15, 0.0, p.z));
  h = mix(h, brow, smoothstep(0.03, 0.0, abs(p.y - 0.135)) * smoothstep(0.2, 0.28, p.z) * smoothstep(0.25, 0.2, q.x));
  h = mix(h, must, smoothstep(0.04, 0.0, abs(p.y + 0.18)) * smoothstep(0.26, 0.32, p.z) * smoothstep(0.16, 0.11, q.x));
  return h;
}

float g3(vec3 p, vec3 c, float s) { vec3 d = p - c; return exp(-dot(d, d) / (s * s)); }

void main() {
  vec3 ro = vEye;
  vec3 rd = normalize(vPos - vEye);
  // march from where the ray enters the box
  vec3 bmin = vec3(-0.62, -0.7, -0.62), bmax = vec3(0.62, 1.0, 0.62);
  vec3 t0 = (bmin - ro) / rd, t1 = (bmax - ro) / rd;
  vec3 tn = min(t0, t1), tf = max(t0, t1);
  float tN = max(max(tn.x, tn.y), max(tn.z, 0.0));
  float tF = min(min(tf.x, tf.y), tf.z);
  float t = tN;
  float m = 0.0;
  bool hit = false;
  float dMin = 1e3, tMin = 0.0;
  for (int i = 0; i < 140; i++) {
    vec3 p = ro + rd * t;
    float d = map(p, m);
    if (!(d < 1e5)) d = 0.004; // a NaN (an angle at its pole, say) must not poison the rest of the ray
    if (d < 0.0007 * t) { hit = true; break; }
    if (d < dMin) { dMin = d; tMin = t; }
    t += d * (d > 0.03 ? 0.9 : 0.8);
    if (t > tF) break;
  }
  if (!hit && t < tF && mapD(ro + rd * t) < 0.01) hit = true; // out of steps while creeping along a surface: that is a hit
  if (!hit && dMin < 0.004) { hit = true; t = tMin; map(ro + rd * t, m); } // passed within a hair of a surface: no pinholes
  if (!hit) discard;
  vec3 p = ro + rd * t;
  float skin = gSkin; // from the last measure, at the surface
  if (p.y < -0.68) discard;
  vec3 n = normalAt(p);
  if (dot(n, rd) > 0.0) n = normalize(n - 2.0 * dot(n, rd) * rd); // thin parts: never shade a side turned away
  if (m > 0.5 && m < 1.5) { // hair: the strands' relief bends the normal
    const vec2 h = vec2(0.0012, 0.0);
    vec3 gr = vec3(strandH(p + h.xyy) - strandH(p - h.xyy), strandH(p + h.yxy) - strandH(p - h.yxy), strandH(p + h.yyx) - strandH(p - h.yyx)) / (2.0 * h.x);
    gr -= n * dot(gr, n);
    gr *= 0.0035;
    gr /= max(1.0, length(gr) / 0.45); // never tilted past a fine relief
    n = normalize(n - gr);
  }
  gSkin = skin;
  // the heat: skin warm, eyes and mouth hot, the nose tip and ears cooler, hair and cloth cool; the edges
  // cool where the surface turns away (as a thermal camera sees it)
  vec3 q = vec3(abs(p.x), p.y, p.z);
  // facing the camera: the edges cool, but never to a hairline of black inside the form (seen edge-on)
  float facing = mix(0.22, 1.0, clamp(dot(n, -rd), 0.0, 1.0));
  float heat;
  if (m < 0.5 || m > 2.5) {
    // a face as a thermal camera sees it: the eyes' inner corners hottest, then the brow, the temples and
    // the mouth; the cheeks cooler; the nose and the ears cold
    heat = 0.55 + 0.3 * (pow(facing, 0.7) - 0.7);
    heat += 0.26 * g3(q, vec3(0.062, 0.042, 0.29), 0.02); // the eyes' inner corners
    heat += 0.16 * g3(p, vec3(0.0, -0.21, 0.34), 0.045);
    heat += 0.12 * g3(p, vec3(0.0, 0.2, 0.32), 0.11) + 0.12 * g3(q, vec3(0.27, 0.14, 0.18), 0.06);
    heat -= 0.1 * g3(q, vec3(0.17, -0.07, 0.26), 0.07);
    heat -= 0.3 * g3(p, vec3(0.0, -0.09 - 0.03 * P[10], 0.4), 0.045) + 0.08 * g3(p, vec3(0.0, 0.0, 0.36), 0.04);
    heat -= 0.3 * g3(q, vec3(0.31, 0.0, -0.05), 0.08);
    // marks on the brow: the urna, the tilak, the three lines; the shaman's paint
    float mark = P[17];
    if (mark > 0.5 && mark < 1.5) heat += 0.3 * g3(p, vec3(0.0, 0.12, 0.3), 0.018);
    if (mark > 1.5 && mark < 2.5) heat += 0.25 * exp(-pow(p.x / 0.015, 2.0)) * smoothstep(0.08, 0.13, p.y) * smoothstep(0.3, 0.22, p.y);
    if (mark > 2.5) heat += 0.22 * smoothstep(0.012, 0.0, abs(fract((p.y - 0.15) / 0.035) - 0.5) * 0.035) * smoothstep(0.14, 0.17, p.y) * smoothstep(0.27, 0.24, p.y) * smoothstep(0.17, 0.12, q.x);
    if (P[21] > 0.5) heat += 0.2 * smoothstep(0.4, 0.6, sin(p.y * 60.0 + q.x * 20.0)) * g3(q, vec3(0.15, -0.08, 0.22), 0.08);
    if (m > 2.5) heat -= 0.04 + 0.1 * g3(q, vec3(0.115, 0.05, 0.31), 0.02); // the eyeball a little cooler than the lids, the cornea coolest
  } else if (m < 1.5) {
    // hair: cool, warmer where it lies close on the skin
    heat = 0.26 + 0.14 * (facing - 0.5) + 0.22 * smoothstep(0.03, 0.0, gSkin) + 0.05 * n3(p * 40.0);
  } else {
    heat = 0.22 + 0.16 * (facing - 0.5) + 0.05 * sin(p.y * 30.0);
    if (int(uA[0] + 0.5) == 6 || int(uB[0] + 0.5) == 6) heat += 0.12 * step(0.5, fract(p.y * 9.0)) * step(-0.2, p.y); // the nemes' stripes
  }
  heat += uHeat * 0.22 - 0.1;
  // the wave of change: a band of heat rising chin to crown
  if (uWaveOn > 0.5) heat += 0.28 * exp(-pow((p.y - uWave) / 0.07, 2.0));
  heat -= 0.5 * smoothstep(-0.4, -0.65, p.y); // the neck cools away
  float ao = occl(p, n);
  heat -= 0.12 * (1.0 - ao);
  vec3 col = thermal(clamp(heat, 0.0, 1.0)) * uGlow;
  // a soft key light from above left gives the forms their weight; the hollows close in
  float key = clamp(dot(n, normalize(vec3(-0.4, 0.7, 0.6))) * 0.5 + 0.5, 0.0, 1.0);
  col *= (0.62 + 0.45 * key) * (0.55 + 0.45 * ao);
  if (uClay > 0.5 && uClay < 1.5) col = vec3(0.78, 0.74, 0.7) * (0.2 + 0.8 * key * key) * (0.3 + 0.7 * ao) + 0.15 * pow(1.0 - facing, 3.0);
  col *= smoothstep(-0.68, -0.45, p.y);
  if (!(col.r + col.g + col.b < 1e4)) col = uClay > 1.5 ? vec3(0.0, 1.0, 0.0) : thermal(0.3) * 0.5; // a NaN (fails every test) never spreads through the upscale; green in debug
  gl_FragColor = vec4(col, 1.0);
  vec4 clip = projectionMatrix * viewMatrix * modelMatrix * vec4(p, 1.0);
  gl_FragDepth = clamp(0.5 + 0.5 * clip.z / clip.w, 0.0, 1.0);
}`;

// the head: a mesh (its bounding box) in its own scene, drawn by renderLayer() into a target of at most
// 1.25 pixels per CSS pixel (it is soft by nature; this keeps it light) and laid into the main scene by
// a backdrop quad drawn before everything else. start(seconds) begins the next face's rise, update(sec)
// moves it on; jaw(side) gives a point on the jaw in the mesh's space (for the lightning)
export function createHead(THREE, { start } = {}) {
  const { params, names } = makeFaces();
  const U = {
    uA: { value: new Float32Array(NP) }, uB: { value: new Float32Array(NP) },
    uWave: { value: 0 }, uWaveOn: { value: 0 }, uHeat: { value: 0.5 }, uGlow: { value: 1 }, uT: { value: 0 }, uClay: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.7, 1.24).translate(0, 0.15, 0), mat);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  const rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: "uniform sampler2D uTex; varying vec2 vUv; void main() { vec4 c = texture2D(uTex, vUv); if (c.a < 0.003) discard; gl_FragColor = c; }",
      uniforms: { uTex: { value: rt.texture } },
      depthTest: false, depthWrite: false, toneMapped: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    })
  );
  quad.frustumCulled = false;
  quad.renderOrder = -100; // first of the opaque pass: everything else draws over it
  const buf = new THREE.Vector2();
  const clear = new THREE.Color();
  let at = start ?? Math.floor(Math.random() * FACE_COUNT);
  let m = 0;
  let rate = 0;
  const set = () => {
    U.uA.value.set(params.subarray(at * NP, at * NP + NP));
    const nx = (at + 1) % FACE_COUNT;
    U.uB.value.set(params.subarray(nx * NP, nx * NP + NP));
  };
  set();
  return {
    mesh,
    scene,
    quad,
    target: rt,
    uniforms: U,
    renderLayer(renderer, camera) {
      renderer.getDrawingBufferSize(buf);
      const k = Math.min(1, 1.25 / Math.max(1, renderer.getPixelRatio()));
      const w = Math.max(1, Math.round(buf.x * k)), h = Math.max(1, Math.round(buf.y * k));
      if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      const prev = renderer.getRenderTarget();
      renderer.getClearColor(clear);
      const alpha = renderer.getClearAlpha();
      renderer.setRenderTarget(rt);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, false, false);
      renderer.render(scene, camera);
      renderer.setRenderTarget(prev);
      renderer.setClearColor(clear, alpha);
    },
    names,
    get index() {
      return at;
    },
    jaw: (side) => new THREE.Vector3(0.24 * side, -0.26, 0.0),
    start(seconds) {
      if (rate > 0) return false;
      rate = 1 / Math.max(0.2, seconds);
      return true;
    },
    show(i) {
      at = ((i % FACE_COUNT) + FACE_COUNT) % FACE_COUNT;
      m = 0;
      rate = 0;
      set();
    },
    update(sec) {
      if (rate > 0) {
        m += sec * rate;
        if (m >= 1) {
          m = 0;
          rate = 0;
          at = (at + 1) % FACE_COUNT;
          set();
        }
      }
      const k = m * m * (3 - 2 * m);
      U.uWaveOn.value = rate > 0 ? 1 : 0;
      U.uWave.value = -0.95 + k * 2.2;
    },
    dispose() {
      mesh.geometry.dispose();
      mat.dispose();
      rt.dispose();
      quad.geometry.dispose();
      quad.material.dispose();
    },
  };
}
