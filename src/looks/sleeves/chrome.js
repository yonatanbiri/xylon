// Chrome (Beyond Third Spring, "No Escape"; the sleeve's black chrome tribal form in the sky): a tribal
// brand cast in glossy black chrome, hanging in a clear blue sky: thorned crescents and hooks mirrored
// about a pointed spine, bevelled so the sky and clouds slide along their edges as it slowly turns. The
// hooks reach out on the kick and draw back, the bass thickens them, each phrase the brand reshapes, a
// drop throws it wide.
export default {
  name: "Chrome",
  scale: 0.8,
  fs: /* glsl */ `
float crescent(vec2 p, vec2 c1, float r1, vec2 c2, float r2) { return max(length(p - c1) - r1, -(length(p - c2) - r2)); }
float brand(vec2 p) {
  float ph = uBeats / 32.0 * TAU;
  float reach = 1.0 + 0.08 * uKick + 0.15 * uDrop;
  float thick = 0.02 * uBass;
  vec2 q = vec2(abs(p.x), p.y) / reach;
  float d = abs(q.x) * 1.0 + abs(q.y) * 0.22 - 0.1; // the spine, pointed top and bottom
  float m1 = 0.06 * sin(ph * 0.5), m2 = 0.06 * sin(ph * 0.5 + 2.0), m3 = 0.05 * sin(ph * 0.5 + 4.0);
  d = min(d, crescent(q, vec2(0.18, 0.3), 0.36 + thick, vec2(0.3 + m1, 0.42), 0.34));
  d = min(d, crescent(q, vec2(0.3, -0.02), 0.3 + thick, vec2(0.42, 0.06 + m2), 0.27));
  d = min(d, crescent(q, vec2(0.16, -0.34), 0.32 + thick, vec2(0.26, -0.46 + m3), 0.3));
  d = min(d, crescent(q, vec2(0.62, 0.32), 0.18 + thick, vec2(0.68, 0.38 + m1), 0.16));
  // keep it within its own outline
  d = max(d, length(q * vec2(0.9, 0.75)) - 0.72);
  return d * reach;
}
float form(vec3 p) {
  p.xz = rot(0.5 * sin(uT * 0.08)) * p.xz;
  p.xy = rot(0.12 * sin(uT * 0.05)) * p.xy;
  float d2 = brand(p.xy);
  // bevelled: thickest in the middle of each blade, rounding to its sharp edges
  vec2 w = vec2(d2, abs(p.z) - 0.035);
  return min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - 0.02;
}
vec3 sky(vec3 r) {
  vec3 c = mix(vec3(0.6, 0.78, 0.96), vec3(0.08, 0.3, 0.75), pow(sat(r.y * 0.8 + 0.3), 0.8));
  float cl = fbm2(r.xz / (abs(r.y) + 0.25) * 1.5 + uT * 0.04);
  c = mix(c, vec3(0.95, 0.97, 1.0), smoothstep(0.55, 0.85, cl) * smoothstep(-0.1, 0.3, r.y));
  if (r.y < 0.0) c = mix(vec3(0.6, 0.78, 0.96), vec3(0.35, 0.5, 0.72), sat(-r.y * 1.5));
  return c;
}
vec3 scene(vec2 p) {
  vec3 ro = vec3(0.0, 0.0, -2.3 / uZoom);
  vec3 rd = normalize(vec3(p, 1.6));
  vec3 col = sky(rd + vec3(0.0, 0.25, 0.0));
  float t = 1.0, d, dMin = 9.0, tMin = 0.0;
  bool hit = false;
  for (int i = 0; i < 90; i++) {
    d = form(ro + rd * t);
    if (d < dMin) { dMin = d; tMin = t; }
    if (d < 0.0008) { hit = true; break; }
    if (t > 4.0) break;
    t += d * 0.9;
  }
  if (!hit && dMin < 0.002) { hit = true; t = tMin; }
  if (hit) {
    vec3 pos = ro + rd * t;
    vec2 e = vec2(0.001, 0.0);
    vec3 n = normalize(vec3(form(pos + e.xyy) - form(pos - e.xyy), form(pos + e.yxy) - form(pos - e.yxy), form(pos + e.yyx) - form(pos - e.yyx)));
    vec3 R = reflect(rd, n);
    float fr = 0.1 + 0.9 * pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
    vec3 L = normalize(vec3(0.4, 0.8, -0.3));
    col = sky(R) * mix(0.05, 0.9, fr) * vec3(0.75, 0.8, 0.9) + vec3(1.0) * pow(max(dot(R, L), 0.0), 150.0) * 2.5;
  }
  return aces(col);
}
`,
};
