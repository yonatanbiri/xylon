// Paper (Man With No Name, "Seratonin Sunrise"; the sleeve's layered curves): a landscape of cut paper,
// sheet behind sheet of rolling hills in white, cream and orange, each casting a soft shadow on the one
// behind, and the sun rising through the layers. The sun climbs over the track, the layers breathe apart
// with the kick and settle back, the bass rolls the hills, the pads warm the colours.
export default {
  name: "Paper",
  scale: 1.0,
  fs: /* glsl */ `
float hill(float x, float k) {
  return 0.12 * sin(x * (1.4 + 0.3 * k) + k * 2.1 + uT * 0.03 * (1.0 + k * 0.2)) + 0.06 * sin(x * (3.1 + k) - k + uT * 0.02) + 0.03 * sin(x * 7.0 + k * 5.0);
}
vec3 scene(vec2 p) {
  p /= uZoom;
  float rise = mix(0.12, 0.4, uProg) + 0.03 * uBass;
  vec2 sp = vec2(0.12, rise);
  // the sky: warm near the sun, pale above
  vec3 col = mix(vec3(1.0, 0.72, 0.42), vec3(0.98, 0.93, 0.85), smoothstep(-0.1, 0.5, p.y));
  float sd = length(p - sp);
  col = mix(col, vec3(1.0, 0.97, 0.88), smoothstep(0.105, 0.1, sd));
  col += vec3(1.0, 0.6, 0.25) * exp(-sd * 5.0) * 0.25;
  // the paper layers, far to near
  for (int i = 0; i < 7; i++) {
    float k = float(i);
    float sep = 1.0 + 0.04 * uKick * k;
    float base = 0.1 - k * 0.09 * sep;
    float h = base + hill(p.x, k) * (1.0 + 0.4 * uBass);
    float hs = base + hill(p.x - 0.015, k) * (1.0 + 0.4 * uBass); // where its shadow falls on the layer behind
    // shadow of this sheet on what lies behind it
    col *= 1.0 - 0.28 * smoothstep(0.03, 0.0, p.y - hs - 0.012) * step(h, p.y) * smoothstep(0.0, 0.05, p.y - h + 0.05);
    if (p.y < h) {
      float tone = k / 6.0;
      vec3 c = mix(vec3(1.0, 0.97, 0.92), vec3(1.0, 0.55, 0.15), mod(k, 2.0) * (0.4 + 0.4 * tone) + 0.1 * uPad);
      c = mix(c, vec3(0.98, 0.42, 0.1), tone * tone * 0.6);
      // the sun's light along each sheet's top edge, and the paper's fibre
      c *= 0.82 + 0.18 * smoothstep(-0.12, 0.0, p.y - h);
      c += vec3(1.0, 0.85, 0.6) * smoothstep(0.006, 0.0, h - p.y) * 0.3 * exp(-abs(p.x - sp.x) * 1.5);
      c *= 0.96 + 0.04 * noise2(p * 400.0 + k * 13.0);
      col = c;
    }
  }
  return col;
}
`,
};
