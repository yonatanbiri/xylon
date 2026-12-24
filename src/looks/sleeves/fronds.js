// Fronds (Ohm Mind; the sleeve's iridescent feathers, without its bird): tall plumes of iridescent
// feather rising out of the dark, their barbs shimmering through peacock blues, greens and bronzes as
// they turn, swaying in a slow current. The bass sways them, each kick sends a ripple up every shaft,
// the hats set the barb tips glinting, the pads turn their colour, a drop opens them wide.
export default {
  name: "Fronds",
  scale: 1.0,
  fs: /* glsl */ `
vec3 film(float k) { return 0.5 + 0.5 * cos(TAU * (vec3(0.0, 0.33, 0.67) + k)); }
// one plume: x0 its root, ph its own phase; returns colour premultiplied by cover in rgb, cover in a
vec4 plume(vec2 p, float x0, float ph, float size, float depth) {
  float y0 = -0.62, len = 1.15 * size;
  float s = (p.y - y0) / len; // along the shaft
  if (s < 0.0 || s > 1.0) return vec4(0.0);
  float sway = (0.12 + 0.12 * uBass) * sin(uT * 0.6 + ph) * s * s;
  float ripple = 0.025 * uPunch * sin((s - uBeat * 1.2) * 14.0) * smoothstep(0.0, 0.2, s);
  float cx = x0 + 0.18 * size * sin(s * 2.2 + ph) * s + sway + ripple;
  float dx = (cx - (x0 + 0.18 * size * sin((s - 0.01) * 2.2 + ph) * (s - 0.01) + (0.12 + 0.12 * uBass) * sin(uT * 0.6 + ph) * (s - 0.01) * (s - 0.01))) / (0.01 * len);
  float d = (p.x - cx) / sqrt(1.0 + dx * dx);
  float w = (0.1 + 0.05 * uDrop) * size * pow(sin(PI * min(1.0, s * 1.08)), 0.7) * (0.6 + 0.4 * s);
  float ad = abs(d);
  if (ad > w * 1.1) return vec4(0.0);
  float u = ad / max(w, 1e-4);
  // the barbs: fine lines sweeping up and out from the shaft, curling at the tips
  float barb = s * 180.0 * size - u * 22.0 - u * u * 10.0 + ph * 10.0;
  float line = 0.5 + 0.5 * cos(barb * TAU / 6.0);
  line = smoothstep(0.35, 0.95, line);
  float edge = smoothstep(1.0, 0.75 - 0.2 * noise2(vec2(s * 40.0, ph)), u); // a ragged edge
  float shaft = smoothstep(0.012, 0.0, ad) * smoothstep(0.98, 0.9, s);
  // the eye-less shimmer: colour turns with the barb's angle to the light and along the plume
  float k = 0.35 * u + 0.55 * s + 0.15 * sin(barb * 0.05) + uPad * 0.25 + 0.06 * uT + ph;
  vec3 c = film(k) * vec3(0.45, 0.9, 1.0) + vec3(0.05, 0.12, 0.08);
  c *= 0.55 + 0.6 * pow(line, 2.0);
  c += vec3(1.0, 0.95, 0.8) * step(0.96 - 0.06 * uHats, hash21(floor(vec2(barb, u * 30.0)))) * line * u * 0.8;
  c = mix(c, vec3(0.85, 0.8, 0.65), shaft);
  float a = max(edge * (0.35 + 0.65 * line), shaft) * depth;
  return vec4(c * a, a);
}
vec3 scene(vec2 p) {
  p /= uZoom;
  vec3 col = mix(vec3(0.0, 0.01, 0.02), vec3(0.01, 0.04, 0.07), smoothstep(-0.6, 0.5, p.y));
  col += vec3(0.0, 0.08, 0.09) * exp(-dot(p - vec2(0.0, -0.2), p - vec2(0.0, -0.2)) * 2.0) * (0.5 + uPad);
  // far plumes first, dimmer
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float depth = 0.35 + 0.65 * fi / 6.0;
    float x0 = (hash11(fi * 3.1 + floor(uSeed)) - 0.5) * 1.6;
    float size = 0.7 + 0.45 * hash11(fi * 7.7) + 0.15 * depth;
    vec4 f = plume(p, x0, fi * 1.9 + floor(uSeed), size, depth);
    col = col * (1.0 - f.a) + f.rgb * (0.4 + 0.75 * depth);
  }
  return aces(col * 1.3);
}
`,
};
