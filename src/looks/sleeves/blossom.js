// Blossom (Phushmataha, "Diu"; the sleeve's flowers): a meadow of tulips at golden hour, rank behind rank
// of red, coral, pink and yellow cups on swaying stems fading into the warm haze. The cups open wider
// with the passage and breathe on every kick, the bass sways the stems, the hats flutter the petals, the
// pads turn the light, a breakdown half closes them.
export default {
  name: "Blossom",
  scale: 1.0,
  fs: /* glsl */ `
// one petal: an ellipse hinged at the base of the cup; returns cover, and its shading in y
vec2 petal(vec2 q, float ang, float L, float W) {
  q = rot(ang) * q;
  q.y -= L;
  // a petal is wider near its tip and pinched at the base
  float u = q.y / L;
  float w = W * (0.75 + 0.35 * sat(u + 0.6)) ;
  float e = length(vec2(q.x / w, q.y / L));
  float cover = smoothstep(1.0, 0.94, e);
  // shading: darker toward the base, a pale rim, a vein down the middle
  float sh = 0.55 + 0.45 * sat(u * 0.5 + 0.6) + 0.25 * smoothstep(0.75, 0.97, e) - 0.12 * smoothstep(0.12, 0.0, abs(q.x / w));
  return vec2(cover, sh);
}
vec4 flower(vec2 p, vec2 base, float size, float open, float hue, float sway) {
  vec2 q = (p - base) / size;
  // the stem curving up to the cup
  float sx = sway * (q.y + 1.6) * (q.y + 1.6) * 0.12;
  float stem = smoothstep(0.035, 0.02, abs(q.x - sx - sway * 0.0)) * step(q.y, 0.0) * step(-2.4, q.y);
  vec2 c = q - vec2(sway * 0.31, 0.0);
  vec3 pc = hsv(hue, 0.85, 1.0);
  vec4 o = vec4(0.0);
  // a leaf on the stem
  vec2 lq = rot(0.6 * sign(hue - 0.05)) * (q - vec2(sx, -1.3));
  float leaf = smoothstep(1.0, 0.92, length(vec2(lq.x / 0.12, (lq.y - 0.45) / 0.5)));
  o = mix(o, vec4(vec3(0.15, 0.32, 0.08) * (0.7 + 0.3 * lq.x * 4.0), 1.0), leaf);
  o = mix(o, vec4(vec3(0.2, 0.4, 0.1), 1.0), stem);
  float flutter = 0.04 * uHats * sin(uTime * 13.0 + hue * 40.0);
  // back petals, then the front three
  for (int i = 0; i < 2; i++) {
    float a = (float(i) - 0.5) * 0.5 * open;
    vec2 pt = petal(c, a, 0.38, 0.2);
    o = mix(o, vec4(pc * pt.y * 0.62, 1.0), pt.x);
  }
  for (int i = 0; i < 3; i++) {
    float a = (float(i) - 1.0) * (0.12 + 0.5 * open) + flutter;
    vec2 pt = petal(c, a, 0.42, 0.21 - 0.03 * abs(float(i) - 1.0));
    o = mix(o, vec4(pc * pt.y, 1.0), pt.x);
  }
  return o;
}
vec3 scene(vec2 p) {
  p /= uZoom;
  // golden hour: a warm haze over the meadow
  vec3 haze = mix(vec3(1.0, 0.76, 0.5), vec3(0.72, 0.8, 0.95), smoothstep(0.1, 0.6, p.y));
  haze = mix(haze, haze.gbr * 1.05, 0.12 * uPad);
  vec3 col = haze;
  col += vec3(1.0, 0.85, 0.55) * exp(-length(p - vec2(-0.45, 0.3)) * 3.0) * 0.4;
  float open = sat(0.4 + 0.4 * uHeat - 0.3 * uCalm + 0.15 * uKick + 0.15 * uDrop);
  for (int r = 5; r >= 0; r--) {
    float k = float(r);
    float depth = 1.0 - k / 6.0;
    float size = 0.06 + 0.16 * depth * depth;
    float y0 = 0.12 - 0.5 * depth * depth;
    float spacing = size * 2.2;
    float gx = (p.x + k * 0.37) / spacing;
    vec3 rc = haze * 0.9 * vec3(0.55, 0.7, 0.4); // the meadow's green under this rank
    float ground = step(p.y, y0 - size * 1.4 + 0.02 * sin(p.x * 9.0 + k));
    col = mix(col, mix(rc, haze, (1.0 - depth) * 0.75), ground);
    for (int j = -1; j <= 1; j++) {
      float id = floor(gx) + float(j);
      float h = hash11(id * 3.7 + k * 11.0);
      if (h < 0.15) continue;
      vec2 base = vec2((id + 0.5 + (hash11(id + k * 5.0) - 0.5) * 0.6) * spacing - k * 0.37, y0 + (h - 0.5) * size * 0.8);
      float hue = mix(-0.02, 0.15, hash11(id * 1.3 + k));
      hue = hash11(id * 9.1 + k) < 0.2 ? 0.92 : hue; // a few pink
      float sway = (0.3 + 0.4 * uBass) * sin(uT * 0.7 + base.x * 3.0 + k);
      vec4 f = flower(p, base, size, open * (0.8 + 0.4 * h), hue, sway);
      vec3 fc = mix(f.rgb * vec3(1.05, 0.95, 0.85), haze, (1.0 - depth) * 0.7);
      col = mix(col, fc, f.a);
    }
  }
  // pollen drifting in the warm light
  vec2 g = p * 26.0 + vec2(uT * 0.4, sin(uT * 0.2) * 3.0);
  vec2 id = floor(g), f = fract(g) - 0.5;
  col += vec3(1.0, 0.9, 0.6) * smoothstep(0.06, 0.0, length(f - (hash22(id) - 0.5) * 0.7)) * step(0.9 - 0.15 * uHats, hash21(id + 5.0)) * 0.35;
  return aces(col * 0.95);
}
`,
};
