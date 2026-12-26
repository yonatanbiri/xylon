// Bamboo (Bamboo Forest, "Sadhu"): deep in a misty grove of giant bamboo, the culms rising out of the
// frame in green and gold ranks fading into fog, the leaves stirring overhead, the air moving through.
// The grove sways with the bass, the kick knocks a shiver through the leaves, the hats rustle them, the
// pads thin the mist, a drop lets the morning sun into it.
export default {
  still: 1,
  name: "Bamboo",
  scale: 1.0,
  fs: /* glsl */ `
// one rank of culms: colour premultiplied by cover in rgb, cover in a
vec4 rank(vec2 p, float k, float depth) {
  float sc = 1.6 + k * 1.4;
  vec2 q = p * sc + vec2(k * 7.3 + uT * 0.02 * (1.0 + k), 0.0);
  float sway = (0.05 + 0.06 * uBass + 0.02 * uKick) * sin(uT * 0.5 + k * 1.7) * (p.y + 0.6);
  q.x += sway * sc;
  float id = floor(q.x);
  float fx = fract(q.x) - 0.5;
  float h = hash11(id * 1.37 + k * 9.1);
  if (h < 0.35) return vec4(0.0);
  float cx = (hash11(id * 3.1 + k) - 0.5) * 0.5;
  float w = 0.06 + 0.07 * hash11(id * 7.7 + k);
  float u = (fx - cx) / w; // across the culm, -1..1
  if (abs(u) > 1.0) return vec4(0.0);
  // a round culm lit from the left, the nodes every so often with their pale band and shadow
  float nz = sqrt(1.0 - u * u);
  float light = 0.35 + 0.65 * sat(dot(vec2(u, nz), normalize(vec2(-0.5, 0.8))));
  float yy = q.y / sc * 3.0 + h * 10.0;
  float node = fract(yy);
  float band = smoothstep(0.03, 0.0, abs(node - 0.5)) * 0.7 - smoothstep(0.08, 0.0, abs(node - 0.53)) * 0.25;
  vec3 green = mix(vec3(0.16, 0.34, 0.1), vec3(0.5, 0.55, 0.2), hash11(id + k * 3.3));
  green = mix(green, vec3(0.62, 0.52, 0.24), smoothstep(0.75, 0.95, h)); // a few golden culms
  vec3 c = green * light * (1.0 + band) + vec3(0.9, 1.0, 0.8) * pow(sat(-u * 0.9 + 0.2), 12.0) * 0.25;
  c *= 0.9 + 0.2 * noise2(vec2(u * 3.0, yy * 9.0));
  float a = smoothstep(1.0, 0.85, abs(u)) * depth;
  return vec4(c * a, a);
}
float leaves(vec2 p, float k) {
  vec2 q = p * (5.0 + k * 3.0) + vec2(k * 3.0, 0.0);
  float rustle = 0.15 * uHats + 0.25 * uKick;
  q += vec2(sin(uT * 0.9 + q.y * 2.0), cos(uT * 0.7 + q.x * 1.6)) * (0.06 + rustle * 0.1);
  vec2 id = floor(q), f = fract(q) - 0.5;
  float a = 0.0;
  for (int i = 0; i < 2; i++) {
    float h = hash21(id + float(i) * 7.0);
    float ang = -0.9 + h * 1.8 + 0.2 * sin(uT * 1.3 + h * 20.0) * (0.5 + rustle);
    vec2 r = rot(ang) * (f - (hash22(id + float(i)) - 0.5) * 0.4);
    // a long narrow blade
    float blade = smoothstep(0.02, 0.0, abs(r.y) - 0.07 * (1.0 - pow(abs(r.x) / 0.45, 2.0))) * step(abs(r.x), 0.45);
    a = max(a, blade);
  }
  return a;
}
vec3 scene(vec2 p) {
  p /= uZoom;
  float sun = 0.35 + 0.45 * uDrop + 0.15 * uHeat;
  vec3 mist = mix(vec3(0.55, 0.62, 0.55), vec3(0.85, 0.82, 0.62), sun * 0.6);
  vec3 col = mist * (0.75 + 0.3 * p.y);
  float thin = 0.5 + 0.3 * uPad;
  for (int i = 4; i >= 0; i--) {
    float k = float(i);
    float depth = 1.0 - k / 5.0;
    vec4 r = rank(p, k, 1.0);
    float fog = mix(0.88, 0.0, pow(depth, thin));
    vec3 c = mix(r.rgb / max(r.a, 1e-3), mist, fog);
    col = mix(col, c, r.a);
    // the canopy: leaves against the top of the frame
    float lv = leaves(p, k) * smoothstep(0.05, 0.45, p.y + 0.06 * k);
    vec3 lc = mix(vec3(0.12, 0.3, 0.08), vec3(0.45, 0.6, 0.2), noise2(p * 30.0 + k));
    col = mix(col, mix(lc, mist, fog * 0.9), lv * 0.9);
    // drifting mist between the ranks
    col = mix(col, mist, smoothstep(0.45, 0.9, fbm2(p * 2.0 + vec2(uT * 0.04 * (1.0 + k * 0.3), k * 3.0))) * 0.25 * depth);
  }
  col *= 0.85 + 0.25 * smoothstep(-0.5, 0.5, p.y + p.x * 0.3) * sun;
  return aces(col * 1.0);
}
`,
};
