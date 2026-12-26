// Membrane (Slinky Wizard, "Wizard"; the sleeve's wings and great yellow moon, without the creature):
// sheets of thin iridescent membrane, veined like a dragonfly's wing, drifting across a huge low yellow
// moon in a violet night. The light through them shifts colour as they turn; the veins carry a pulse of
// light out from the root on each kick, the bass bends the sheets, the pads warm the moon.
export default {
  still: 1,
  name: "Membrane",
  scale: 1.0,
  fs: /* glsl */ `
vec3 film(float k) { return 0.5 + 0.5 * cos(TAU * (vec3(0.0, 0.33, 0.67) + k)); }
// a wing-like sheet: an elongated blade from a root, with its network of veins
vec4 sheet(vec2 p, vec2 root, float ang, float len, float ph) {
  vec2 q = rot(ang) * (p - root);
  float bend = (0.12 + 0.1 * uBass) * sin(uT * 0.5 + ph);
  q.y -= bend * q.x * q.x / len;
  float s = q.x / len;
  if (s < 0.0 || s > 1.0) return vec4(0.0);
  float w = 0.23 * len * sin(PI * pow(s, 0.65)) * (1.0 - 0.25 * s);
  float v = q.y / max(w, 1e-4);
  if (abs(v) > 1.0) return vec4(0.0);
  // main veins running out from the root, cross-veins between them in a cellular mesh
  float main = abs(fract(v * 3.0 + s * 0.6) - 0.5);
  vec2 g = vec2(s * 22.0, v * 8.0 + s * 3.0);
  vec2 id = floor(g), f = fract(g);
  float cell = 9.0, cell2 = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j)) + hash22(id + vec2(float(i), float(j)) + ph) * 0.8 + 0.1 - f;
    float dd = dot(o, o);
    if (dd < cell) { cell2 = cell; cell = dd; } else if (dd < cell2) cell2 = dd;
  }
  float cross = sqrt(cell2) - sqrt(cell);
  float vein = max(smoothstep(0.04, 0.0, main) , smoothstep(0.08, 0.0, cross) * 0.7);
  vein = max(vein, smoothstep(0.03, 0.0, abs(abs(v) - 0.97)));
  // the kick's pulse running out along the veins
  float pulse = exp(-pow((s - uBeat * 1.3) / 0.08, 2.0)) * uPunch;
  vec3 c = film(0.6 * s + 0.4 * v + uT * 0.02 + ph) * 0.55;
  c = mix(c, vec3(0.12, 0.08, 0.05) + vec3(1.0, 0.85, 0.4) * pulse * 2.0, vein);
  float a = (0.25 + 0.65 * vein) * smoothstep(1.0, 0.95, abs(v)) * smoothstep(0.0, 0.03, s);
  return vec4(c * a, a);
}
vec3 scene(vec2 p) {
  p /= uZoom;
  vec3 col = mix(vec3(0.12, 0.04, 0.2), vec3(0.03, 0.01, 0.08), smoothstep(-0.5, 0.5, p.y));
  // the moon: huge and low, its warm glow spilling into the violet
  vec2 mc = vec2(0.15, -0.1);
  float md = length(p - mc);
  float R = 0.36;
  vec3 moon = vec3(1.0, 0.82, 0.25) * (0.85 + 0.15 * fbm2(p * 6.0) - 0.1 * smoothstep(0.55, 0.75, fbm2(p * 3.0 + 4.0))) * (1.0 + 0.15 * uPad);
  col += vec3(1.0, 0.6, 0.2) * exp(-max(md - R, 0.0) * 6.0) * 0.25;
  col = mix(col, moon, smoothstep(R + 0.003, R - 0.003, md));
  // the sheets drifting across it, each passing light differently
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    vec2 root = vec2(-0.9 + 0.12 * fi + 0.1 * sin(uT * 0.05 + fi), -0.35 + 0.22 * fi);
    float ang = 0.35 - 0.25 * fi + 0.08 * sin(uT * 0.07 + fi * 2.0);
    vec4 s = sheet(p, root, ang, 1.4 + 0.15 * fi, fi * 1.7 + floor(uSeed));
    // through a sheet the moon glows coloured; outside the moon the sheet shows on the night
    col = col * (1.0 - s.a * 0.7) + s.rgb * (0.6 + col * 1.2);
  }
  return aces(col * 1.1);
}
`,
};
