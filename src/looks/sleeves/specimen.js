// Specimen (Xervana, "Specimen"; the sleeve's olive microscope world): a drop of pond water under a
// darkfield microscope: glassy diatoms (long boats and needles with fine ribbed shells) and spiny
// radiolarians drifting in the black, their edges glowing as the light catches them, olive and amber.
// They drift with the music clock, the kick turns the focus a touch (sharpening and softening), the hats
// glint their spines, the bass rocks the drop.
export default {
  name: "Specimen",
  scale: 1.0,
  fs: /* glsl */ `
// a pennate diatom: a long pointed boat with a midrib and fine striae across it
float diatom(vec2 q, float len, float seed, out float stria) {
  float x = q.x / len;
  float w = 0.22 * len * pow(max(0.0, 1.0 - x * x), 0.7);
  float d = abs(q.y) - w;
  d = max(d, abs(q.x) - len);
  float u = q.y / max(w, 1e-4);
  stria = (0.5 + 0.5 * cos(q.x / len * 70.0 + seed)) * smoothstep(0.12, 0.25, abs(u));
  stria = max(stria, smoothstep(0.08, 0.0, abs(u)) * 0.8); // the raphe down its middle
  return d;
}
// a radiolarian: a lattice shell with long spines
float radio(vec2 q, float r, float seed, out float lat) {
  float l = length(q);
  float a = atan(q.y, q.x);
  float spines = pow(abs(cos(a * 6.0 + seed)), 80.0) * r * 1.3;
  float d = l - r - spines * smoothstep(r * 0.9, r * 1.2, l);
  vec2 g = q / r * 6.0;
  vec2 f = fract(g) - 0.5;
  lat = smoothstep(0.32, 0.22, length(f)); // the pores of the lattice
  return d;
}
vec3 scene(vec2 p) {
  p /= uZoom;
  p += 0.01 * vec2(sin(uT * 0.5), cos(uT * 0.4)) * (1.0 + uBass);
  float focus = 0.002 + 0.006 * (1.0 - uKick) + 0.004 * uCalm;
  vec3 col = vec3(0.004, 0.006, 0.003);
  for (int i = 0; i < 9; i++) {
    float fi = float(i);
    float seed = fi * 7.13 + floor(uSeed);
    vec2 c = vec2(hash11(seed) - 0.5, hash11(seed + 1.0) - 0.5) * vec2(1.7, 1.0);
    c += vec2(uT * 0.02 * (0.5 + hash11(seed + 2.0)), 0.015 * sin(uT * 0.1 + fi));
    c.x = mod(c.x + 1.0, 2.0) - 1.0;
    vec2 q = rot(hash11(seed + 3.0) * TAU + uT * 0.02 * (hash11(seed + 4.0) - 0.5)) * (p - c);
    float detail, d;
    float kind = hash11(seed + 5.0);
    if (kind < 0.65) d = diatom(q, 0.12 + 0.12 * hash11(seed + 6.0), seed, detail);
    else d = radio(q, 0.05 + 0.03 * hash11(seed + 6.0), seed, detail);
    // darkfield: only the edges and the ribs scatter light; the body is nearly clear
    float edge = exp(-abs(d) / focus) ;
    float body = smoothstep(focus, -focus, d);
    vec3 tint = mix(vec3(0.75, 0.8, 0.35), vec3(1.0, 0.7, 0.3), hash11(seed + 8.0));
    col += tint * (edge * 0.9 + body * (0.06 + 0.3 * detail)) * (0.8 + 0.4 * uHeat);
    col += vec3(1.0, 0.95, 0.8) * body * detail * step(0.97 - 0.04 * uHats, hash21(floor(q * 300.0))) * 0.6;
  }
  // the field stop: a soft vignette, and faint debris in the water
  col += vec3(0.4, 0.45, 0.2) * step(0.9985, hash21(floor(p * 300.0 + vec2(uT * 2.0, 0.0)))) * 0.4;
  col *= smoothstep(0.95, 0.35, length(p * vec2(0.75, 1.0)));
  return aces(col * 1.4);
}
`,
};
