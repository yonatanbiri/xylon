// Helix (Virtuart, "Tetragrammaton"; the sleeve's grey op-art tunnel): falling down a tunnel of brushed
// steel whose wall is cut in helical ribs, two sets crossing in a fine weave, monochrome, a cold light
// running ahead. The fall surges forward on each kick, the bass deepens the ribs, the lead turns the twist,
// a breakdown slows the fall to a drift.
export default {
  name: "Helix",
  scale: 0.9,
  fs: /* glsl */ `
float wall(vec3 p) {
  float r = length(p.xy);
  float a = atan(p.y, p.x);
  float tw = 0.6 + 0.4 * uLead;
  float rib = sin(a * 12.0 + p.z * 5.0 * tw) * 0.5 + 0.5;
  float rib2 = sin(a * 7.0 - p.z * 3.0 * tw) * 0.5 + 0.5;
  float depth = 0.045 + 0.04 * uBass;
  return 1.0 - r - depth * (pow(rib, 3.0) + 0.5 * pow(rib2, 4.0));
}
vec3 scene(vec2 p) {
  float z0 = uT * 1.6 + uBeats * 0.08 + 0.12 * uKick;
  vec3 ro = vec3(0.12 * sin(uT * 0.2), 0.1 * cos(uT * 0.17), z0);
  vec3 rd = normalize(vec3(p, 0.9 / uZoom));
  rd.xy = rot(uT * 0.08) * rd.xy;
  float t = 0.05, d;
  for (int i = 0; i < 70; i++) {
    vec3 q = ro + rd * t;
    d = wall(q);
    if (abs(d) < 0.0008 * t || t > 30.0) break;
    t += d * 0.6;
  }
  vec3 pos = ro + rd * t;
  vec2 e = vec2(0.003, 0.0);
  vec3 n = normalize(vec3(wall(pos + e.xyy) - wall(pos - e.xyy), wall(pos + e.yxy) - wall(pos - e.yxy), wall(pos + e.yyx) - wall(pos - e.yyx)));
  // a cold light carried just ahead, and brushed steel catching it in long streaks along the ribs
  vec3 lp = ro + vec3(0.0, 0.0, 1.2);
  vec3 L = normalize(lp - pos);
  float dif = max(dot(n, L), 0.0);
  vec3 h = normalize(L - rd);
  float a = atan(pos.y, pos.x);
  float brush = 0.75 + 0.25 * noise2(vec2(a * 40.0, pos.z * 1.5));
  float spec = pow(max(dot(n, h), 0.0), 50.0) * brush;
  float fog = exp(-t * 0.18);
  vec3 col = vec3(0.6, 0.62, 0.65) * (0.05 + 0.55 * dif) * brush + vec3(0.95, 0.97, 1.0) * spec * 1.3;
  col *= fog / (1.0 + 0.04 * t * t);
  // the far end: a pale glow down the tunnel
  col += vec3(0.75, 0.8, 0.85) * (1.0 - fog) * 0.08;
  return aces(col * 1.2);
}
`,
};
