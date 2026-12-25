// Totem (Space Tribe, "Tantra Mantra"; the sleeve's psychedelic shrine): a plain of black and white
// checkers rolling in long waves to a violet horizon, and standing in it a tall totem of glossy forms
// (caps, bulbs and discs in candy enamel) stacked one on the next up a pole, mirroring the checkers. The
// waves roll toward you on the beat and swell with the bass, the totem's bands turn colour with the pads, a
// drop lifts the whole plain.
// Smooth: the checkers are box-filtered to the pixel (no shimmer, no grey fade), the totem is marched only
// inside its own bounding cylinder and the ground only below the waves' top, so it draws at full resolution.
export default {
  name: "Totem",
  scale: 1.6,
  fs: /* glsl */ `
const vec3 TP = vec3(0.0, 0.0, 2.2); // where the totem stands
const int NPART = 8;
float wave(vec2 xz) {
  float z = xz.y + uBeats * 0.35;
  return (0.09 + 0.08 * uBass + 0.05 * uDrop) * sin(z * 1.4 + 0.5 * sin(xz.x * 0.6)) * smoothstep(0.6, 2.2, length(xz - TP.xz)) + 0.03 * sin(xz.x * 1.7 + z * 0.6);
}
// the forms, bottom to top, each sitting a hair above the last: a cap (a dome), a bulb, a fat disc
float partBot(float k) { return k < 0.5 ? 0.02 : k < 1.5 ? 0.13 : 0.05; }
float partTop(float k) { return k < 0.5 ? 0.12 : k < 1.5 ? 0.13 : 0.05; }
float gPart;
float totem(vec3 p) {
  float d = max(length(p.xz) - 0.045, p.y - 1.85); // the pole, a little spire above the top form
  gPart = 0.0;
  float y = 0.2;
  for (int i = 0; i < NPART; i++) {
    float fi = float(i);
    float k = mod(fi, 3.0);
    if (i > 0) y += partBot(k);
    vec3 q = p - vec3(0.0, y, 0.0);
    float s;
    if (k < 0.5) s = max(length(q * vec3(1.0, 2.2, 1.0)) / 2.2 - 0.12, -q.y - 0.02); // a cap
    else if (k < 1.5) s = length(q) - 0.13; // a bulb
    else s = length(vec2(length(q.xz) - 0.1, q.y)) - 0.05; // a fat disc
    if (s < d) { d = s; gPart = 1.0 + fi; }
    y += partTop(k) + 0.012;
  }
  return d;
}
vec3 skyc(vec3 rd) {
  vec3 c = mix(vec3(0.55, 0.2, 0.75), vec3(0.08, 0.02, 0.25), smoothstep(0.0, 0.4, rd.y));
  return c + vec3(1.0, 0.5, 0.7) * exp(-abs(rd.y) * 18.0) * 0.4;
}
// checkers, box-filtered over the pixel's footprint w (in checker units)
float checkers(vec2 x, float w) {
  w = max(w, 1e-4);
  vec2 i = 2.0 * (abs(fract((x - 0.5 * w) * 0.5) - 0.5) - abs(fract((x + 0.5 * w) * 0.5) - 0.5)) / w;
  return 0.5 - 0.5 * i.x * i.y;
}
vec3 checker(vec3 pos, float w) { return vec3(checkers(pos.xz * 2.0, w)) * 0.85 + 0.04; }
vec3 band(float part) { return hsv(part * 0.17 + uPad * 0.3 + floor(uSeed) * 0.1, 0.85, 0.95); }
vec3 scene(vec2 p) {
  vec3 ro = vec3(0.9 * sin(uT * 0.05), 1.05, -1.9);
  vec3 ta = vec3(0.0, 0.95, TP.z);
  vec3 fw = normalize(ta - ro), rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw)), up = cross(fw, rt);
  float fl = 1.45 * uZoom;
  vec3 rd = normalize(fw * fl + p.x * rt + p.y * up);
  float pix = 1.0 / (min(uRes.x, uRes.y) * fl); // one pixel's angle
  vec3 col = skyc(rd);

  // the ground: from where the ray drops below the waves' top
  float tg = 1e9;
  if (rd.y < 0.0) {
    float t = (0.27 - ro.y) / rd.y;
    for (int i = 0; i < 90; i++) {
      vec3 q = ro + rd * t;
      float h = q.y - wave(q.xz);
      if (h < 0.0005 * t || t > 40.0) break;
      t += h * 0.6;
    }
    if (t < 40.0) tg = t;
  }
  // the totem: only inside its cylinder
  float tt = 1e9;
  vec2 oc = ro.xz - TP.xz;
  float a = dot(rd.xz, rd.xz), b = dot(oc, rd.xz), c = dot(oc, oc) - 0.3 * 0.3;
  float disc = b * b - a * c;
  if (disc > 0.0) {
    float t0 = max((-b - sqrt(disc)) / a, 0.0), t1 = (-b + sqrt(disc)) / a;
    float t = t0;
    for (int i = 0; i < 64; i++) {
      if (t > t1 || t > tg) break;
      float d = totem(ro + rd * t - TP);
      if (d < 0.0004 * t) { tt = t; break; }
      t += d;
    }
  }
  vec3 L = normalize(vec3(0.5, 0.7, -0.4));
  if (tt < tg) {
    vec3 pos = ro + rd * tt;
    vec3 lp = pos - TP;
    totem(lp);
    float part = gPart;
    vec2 e = vec2(0.0008, 0.0);
    vec3 n = normalize(vec3(totem(lp + e.xyy) - totem(lp - e.xyy), totem(lp + e.yxy) - totem(lp - e.yxy), totem(lp + e.yyx) - totem(lp - e.yyx)));
    float dif = max(dot(n, L), 0.0);
    // enamel: its colour, a sharp highlight, and the checkers and sky mirrored in it
    vec3 base = part < 0.5 ? vec3(0.9, 0.85, 0.7) : band(part);
    vec3 R = reflect(rd, n);
    vec3 rc = skyc(R);
    if (R.y < 0.0) { float tr = -pos.y / R.y; vec3 gp = pos + R * tr; rc = checker(gp, 2.0 * (tr + 0.5) * pix * 8.0) * 0.8; }
    float fr = 0.08 + 0.92 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
    col = base * (0.15 + 0.85 * dif) + rc * fr + pow(max(dot(R, L), 0.0), 60.0) * 1.2;
  } else if (tg < 1e8) {
    vec3 pos = ro + rd * tg;
    vec2 e = vec2(0.01, 0.0);
    vec3 n = normalize(vec3(wave(pos.xz - e.xy) - wave(pos.xz + e.xy), 2.0 * e.x, wave(pos.xz - e.yx) - wave(pos.xz + e.yx)));
    float dif = max(dot(n, L), 0.0);
    float w = 2.0 * tg * pix / max(abs(dot(n, rd)), 0.04); // the pixel's footprint on the ground, in checkers
    col = checker(pos, w) * (0.35 + 0.75 * dif);
    // the totem's soft shadow and reflection-free contact: a little darker round its foot
    col *= 1.0 - 0.35 * exp(-length(pos.xz - TP.xz) * 4.0);
    col = mix(col, skyc(rd), sat(tg / 40.0));
  }
  return aces(col);
}
`,
};
