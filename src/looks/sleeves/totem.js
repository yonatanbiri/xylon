// Totem (Space Tribe, "Tantra Mantra"; the sleeve's psychedelic shrine): a plain of black and white
// checkers rolling in long waves to a violet horizon, and standing in it a tall totem of glossy stacked
// forms (caps, bulbs and discs in candy enamel) that mirrors the checkers. The waves roll toward you on the
// beat and swell with the bass, the totem's bands turn colour with the pads, a drop lifts the whole plain.
export default {
  name: "Totem",
  scale: 0.8,
  fs: /* glsl */ `
float wave(vec2 xz) {
  float z = xz.y + uBeats * 0.35;
  return (0.09 + 0.08 * uBass + 0.05 * uDrop) * sin(z * 1.4 + 0.5 * sin(xz.x * 0.6)) * smoothstep(0.6, 2.2, length(xz)) + 0.03 * sin(xz.x * 1.7 + z * 0.6);
}
float gPart;
float totem(vec3 p) {
  float d = length(p.xz) - 0.06; // the pole
  d = max(d, p.y - 2.2);
  gPart = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float y = 0.25 + fi * 0.36;
    vec3 q = p - vec3(0.0, y, 0.0);
    float k = mod(fi, 3.0);
    float s;
    if (k < 0.5) s = max(length(q * vec3(1.0, 2.2, 1.0)) / 2.2 - 0.12, -q.y - 0.02); // a cap
    else if (k < 1.5) s = length(q) - 0.13; // a bulb
    else s = length(vec2(length(q.xz) - 0.1, q.y)) - 0.05; // a fat disc
    if (s < d) { d = s; gPart = 1.0 + fi; }
  }
  return d;
}
float map(vec3 p) {
  float g = p.y - wave(p.xz);
  float t = totem(p - vec3(0.0, 0.0, 2.2));
  if (t < g * 0.6) return t;
  gPart = -1.0;
  return g * 0.6;
}
vec3 skyc(vec3 rd) {
  vec3 c = mix(vec3(0.55, 0.2, 0.75), vec3(0.08, 0.02, 0.25), smoothstep(0.0, 0.4, rd.y));
  return c + vec3(1.0, 0.5, 0.7) * exp(-abs(rd.y) * 18.0) * 0.4;
}
vec3 checker(vec3 pos, float t) {
  vec2 c = floor(pos.xz * 2.0);
  float k = mod(c.x + c.y, 2.0);
  float aa = sat(t * 0.06);
  return vec3(mix(k, 0.5, aa)) * 0.85 + 0.04;
}
vec3 band(float part) { return hsv(part * 0.17 + uPad * 0.3 + floor(uSeed) * 0.1, 0.85, 0.95); }
vec3 scene(vec2 p) {
  vec3 ro = vec3(0.6 * sin(uT * 0.05), 0.75, -0.6);
  vec3 ta = vec3(0.0, 0.85, 2.2);
  vec3 fw = normalize(ta - ro), rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw)), up = cross(fw, rt);
  vec3 rd = normalize(fw * 1.3 * uZoom + p.x * rt + p.y * up);
  float t = 0.0, d;
  vec3 col = skyc(rd);
  for (int i = 0; i < 110; i++) {
    d = map(ro + rd * t);
    if (d < 0.001 * (1.0 + t) || t > 40.0) break;
    t += d;
  }
  if (t < 40.0) {
    vec3 pos = ro + rd * t;
    float part = gPart;
    vec2 e = vec2(0.002, 0.0);
    vec3 n = normalize(vec3(map(pos + e.xyy) - map(pos - e.xyy), map(pos + e.yxy) - map(pos - e.yxy), map(pos + e.yyx) - map(pos - e.yyx)));
    vec3 L = normalize(vec3(0.5, 0.7, -0.4));
    float dif = max(dot(n, L), 0.0);
    if (part < -0.5) {
      col = checker(pos, t) * (0.35 + 0.75 * dif);
      col = mix(col, skyc(rd), sat(t / 40.0));
    } else {
      // enamel: its colour, a sharp highlight, and the checkers and sky mirrored in it
      vec3 base = part < 0.5 ? vec3(0.9, 0.85, 0.7) : band(part);
      vec3 R = reflect(rd, n);
      vec3 rc = skyc(R);
      if (R.y < 0.0) { vec3 gp = pos + R * (-pos.y / R.y); rc = checker(gp, 4.0) * 0.8; }
      float fr = 0.08 + 0.92 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
      col = base * (0.15 + 0.85 * dif) + rc * fr + pow(max(dot(R, L), 0.0), 60.0) * 1.2;
    }
  }
  return aces(col);
}
`,
};
