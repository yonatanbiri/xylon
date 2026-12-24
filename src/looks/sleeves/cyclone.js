// Cyclone (Mindsphere, "Painful Stories"; the sleeve's storm of bright shards round a heart): a vortex
// of polished chrome ribbons whirling round a heart of white-gold light, the ribbons mirroring the glow
// and the dark. The kick tightens the whirl and flares the heart, the bass speeds it, the lead twists the
// ribbons, a breakdown slows it to a drift and dims the heart to embers.
export default {
  name: "Cyclone",
  scale: 0.65,
  fs: /* glsl */ `
float gRib;
float ribbons(vec3 p) {
  float r = length(p.xz);
  float a = atan(p.z, p.x);
  float spin = uT * (0.6 + 0.5 * uBass);
  float d = 9.0;
  gRib = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float R = 0.6 + fi * 0.26 - 0.06 * uKick;
    float tw = 1.6 + 0.6 * uLead;
    // each ribbon: a band on a cylinder of radius R, wound as a helix, flat across
    float ph = a * (fi < 2.5 ? 1.0 : -1.0) + p.y * tw / R - spin * (1.2 - fi * 0.15) + fi * 1.3;
    float band = 0.965 - abs(sin(ph)) + 0.02 * sin(p.y * 2.0 + fi);
    float s = max(abs(r - R) - 0.01, band * R * 0.5);
    s = max(s, abs(p.y) - (1.6 - fi * 0.12));
    if (s < d) { d = s; gRib = fi; }
  }
  return d;
}
vec3 envc(vec3 r) {
  vec3 c = mix(vec3(0.03, 0.03, 0.05), vec3(0.55, 0.56, 0.62), pow(sat(r.y * 0.5 + 0.5), 2.0));
  c += vec3(0.4, 0.45, 0.55) * smoothstep(0.92, 1.0, sin(r.x * 3.0 + r.y * 2.0)) ; // a window's light in the chrome
  return c;
}
vec3 scene(vec2 p) {
  vec3 ro = vec3(0.0, 0.5, -4.6 / uZoom);
  vec3 rd = normalize(vec3(p.x, p.y - 0.08, 1.35));
  float heart = (0.6 + 0.6 * uKick + 0.5 * uDrop + 0.3 * uHeat) * (1.0 - 0.6 * uCalm);
  float t = 1.0, d;
  vec3 col = vec3(0.0);
  vec3 glow = vec3(0.0);
  bool hit = false;
  for (int i = 0; i < 80; i++) {
    vec3 q = ro + rd * t;
    d = ribbons(q);
    // the heart: light gathering toward the axis, a soft flame of it
    float hr = length(q * vec3(1.0, 0.55, 1.0));
    float gk = exp(-hr * hr * 7.0);
    if (gk > 0.01) glow += vec3(1.0, 0.82, 0.55) * gk * 0.15 * heart * (0.8 + 0.4 * noise3(q * 3.0 + vec3(0.0, -uT, 0.0))) * min(d * 0.7, 0.12) / 0.12;
    if (d < 0.0015) { hit = true; break; }
    if (t > 8.5) break;
    t += min(d * 0.7, 0.2);
  }
  if (hit) {
    vec3 pos = ro + rd * t;
    vec2 e = vec2(0.002, 0.0);
    vec3 n = normalize(vec3(ribbons(pos + e.xyy) - ribbons(pos - e.xyy), ribbons(pos + e.yxy) - ribbons(pos - e.yxy), ribbons(pos + e.yyx) - ribbons(pos - e.yyx)));
    vec3 R = reflect(rd, n);
    // chrome: the dark room, and the heart's light where it faces in
    vec3 toH = normalize(-pos * vec3(1.0, 0.5, 1.0));
    float face = max(dot(R, toH), 0.0);
    vec3 c = envc(R) + vec3(1.0, 0.8, 0.5) * (pow(face, 4.0) * 1.8 + pow(face, 60.0) * 3.0) * heart;
    c += vec3(1.0, 0.75, 0.45) * max(dot(n, toH), 0.0) * 0.25 * heart / (1.0 + dot(pos.xz, pos.xz)); // lit by the heart
    float fr = 0.6 + 0.4 * pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    col = c * fr * vec3(0.9, 0.92, 1.0) / (1.0 + 0.04 * t * t);
  }
  col += glow;
  return aces(col * 1.1);
}
`,
};
