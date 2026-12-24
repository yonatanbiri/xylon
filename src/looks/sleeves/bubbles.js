// Bubbles (X-Cabs, "Infectious"; the sleeve's blue water and white bubbles, without its fish): looking up
// through deep blue water at bubbles rising toward a sunlit surface, the caustics rippling over them, a
// rose glow drifting through the deep. Bubbles rise with the music clock, a kick sends a cluster up from
// below, the hats fill the water with fine fizz, the bass rocks the surface's light.
export default {
  name: "Bubbles",
  scale: 1.0,
  fs: /* glsl */ `
float caustic(vec2 q, float t) {
  vec2 a = q * 3.0;
  float c = 0.0;
  for (int i = 0; i < 3; i++) {
    a = rot(1.1) * a + vec2(t * 0.35, -t * 0.25);
    c += abs(sin(a.x + sin(a.y + t)) * sin(a.y * 1.3 - cos(a.x * 0.8 - t)));
  }
  return pow(1.0 - c / 3.0, 6.0);
}
// one layer of bubbles: each a sphere seen in the water, refracting it, a bright rim and a highlight
vec4 bubbles(vec2 p, float layer, float dens, float t) {
  float sc = 3.0 + layer * 3.5;
  vec2 g = p * sc;
  g.y -= t * (0.55 + 0.25 * layer) * sc * 0.35;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float h = hash21(id + layer * 13.7);
  if (h > dens) return vec4(0.0);
  vec2 o = (hash22(id + layer * 3.1) - 0.5) * 0.5;
  o.x += 0.12 * sin(t * 3.0 + h * 40.0); // a bubble wobbles as it rises
  float r = (0.08 + 0.17 * hash21(id + 9.2)) * (1.0 - 0.15 * layer);
  vec2 d = (f - o) / r;
  float l = length(d * vec2(1.0, 1.0 + 0.1 * sin(t * 6.0 + h * 20.0)));
  if (l > 1.0) return vec4(0.0);
  float z = sqrt(1.0 - l * l);
  float rim = pow(1.0 - z, 3.0);
  float hi = smoothstep(0.35, 0.0, length(d - vec2(-0.35, 0.4))) + 0.5 * smoothstep(0.2, 0.0, length(d - vec2(0.3, -0.45)));
  float a = smoothstep(1.0, 0.92, l);
  return vec4(vec3(0.75, 0.9, 1.0) * rim * 1.3 + vec3(1.0) * hi * 0.9, a);
}
vec3 scene(vec2 p) {
  float t = uT;
  vec2 q = p / uZoom;
  // the water: lighter toward the surface above, a deep indigo below
  vec3 col = mix(vec3(0.0, 0.02, 0.08), vec3(0.02, 0.22, 0.45), smoothstep(-0.6, 0.6, q.y));
  float cs = caustic(q * vec2(1.0, 2.0) + vec2(0.0, uBass * 0.15), t);
  col += vec3(0.2, 0.55, 0.75) * cs * smoothstep(-0.4, 0.5, q.y) * (0.35 + 0.4 * uBass);
  // a rose glow drifting through the deep
  vec2 gp = vec2(0.45 * sin(t * 0.11), -0.1 + 0.15 * cos(t * 0.07));
  col += vec3(1.0, 0.25, 0.6) * exp(-dot(q - gp, q - gp) * 5.0) * (0.12 + 0.18 * uPad + 0.1 * uLead);
  // particles in the water
  col += vec3(0.5, 0.7, 0.9) * step(0.996, hash21(floor(q * 260.0 + vec2(0.0, t * 8.0)))) * 0.3;
  // bubbles, far layers first
  for (int i = 3; i >= 0; i--) {
    float L = float(i);
    float dens = 0.22 + 0.25 * uHeat + (L > 2.5 ? 0.35 * uHats : 0.0) + 0.3 * uPunch * step(L, 1.5) * smoothstep(0.3, -0.5, q.y - (uBeat - 0.5) * 1.5);
    vec4 b = bubbles(q + vec2(L * 1.7, L * 0.9), L, dens, t);
    float depth = 1.0 - L * 0.22;
    col = mix(col, col * 0.7 + b.rgb * depth * (0.6 + 0.6 * cs + 0.3 * smoothstep(-0.2, 0.6, q.y)), b.a * depth);
  }
  return aces(col * 1.1);
}
`,
};
