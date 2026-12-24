// Temple (Mini Spacer, "Breathe"; the sleeve's carved bronze reliefs): a wall of carved stone glyphs, a
// cartouche in every block, Maya numerals of bars and dots and stepped frets cut into them, lit by two
// torches. The view slides along the wall; with each kick the carving breathes (the relief deepens and
// eases back), the torches flicker with the hats, the bass warms their light, a drop lights the wall.
export default {
  name: "Temple",
  scale: 1.0,
  fs: /* glsl */ `
float box(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
// the carving's height in one block (0 the cut floor, 1 the face of the stone)
float glyph(vec2 q, vec2 id) {
  float k = hash21(id);
  float frame = box(q, vec2(0.44), 0.08);
  float h = smoothstep(0.0, -0.02, frame) * (1.0 - smoothstep(-0.05, -0.07, frame)); // the cartouche's rim
  float inner = smoothstep(-0.07, -0.09, frame);
  float motif = 0.0;
  if (k < 0.5) {
    // a numeral: up to three bars and up to four dots above them
    float bars = floor(hash21(id + 1.0) * 3.0) + 1.0;
    float dots = floor(hash21(id + 2.0) * 4.0) + 1.0;
    for (int i = 0; i < 3; i++) {
      if (float(i) >= bars) break;
      motif = max(motif, smoothstep(0.012, -0.012, box(q - vec2(0.0, -0.22 + float(i) * 0.13), vec2(0.28, 0.04), 0.03)));
    }
    for (int i = 0; i < 4; i++) {
      if (float(i) >= dots) break;
      float x = (float(i) - (dots - 1.0) * 0.5) * 0.15;
      motif = max(motif, smoothstep(0.012, -0.012, length(q - vec2(x, -0.22 + bars * 0.13 + 0.03)) - 0.045));
    }
  } else if (k < 0.78) {
    // a stepped fret: a stair climbing across the block with a hooked end
    vec2 r = q * (hash21(id + 4.0) < 0.5 ? vec2(1.0, 1.0) : vec2(-1.0, 1.0));
    float stair = (floor(r.x * 5.0 + 0.5)) / 5.0 * 0.8;
    float band = smoothstep(0.012, -0.012, abs(r.y - stair) - 0.05) * step(abs(r.x), 0.34);
    float hook = smoothstep(0.012, -0.012, box(r - vec2(0.27, 0.2), vec2(0.05, 0.12), 0.02));
    motif = max(band, hook) * step(abs(r.y), 0.36);
  } else {
    // a glyph of crossed bars, the T of wind with its stem
    float tbar = smoothstep(0.012, -0.012, box(q - vec2(0.0, 0.14), vec2(0.26, 0.05), 0.03));
    float stem = smoothstep(0.012, -0.012, box(q - vec2(0.0, -0.08), vec2(0.06, 0.2), 0.03));
    float feet = smoothstep(0.012, -0.012, box(vec2(abs(q.x) - 0.17, q.y + 0.26), vec2(0.07, 0.04), 0.02));
    motif = max(max(tbar, stem), feet);
  }
  return max(h, inner * motif);
}
float wall(vec2 q) {
  vec2 id = floor(q);
  vec2 f = fract(q) - 0.5;
  float g = glyph(f, id);
  float grout = smoothstep(0.5, 0.47, max(abs(f.x), abs(f.y)));
  return mix(-0.3, 1.0 - 0.25 * (1.0 - g), grout) + 0.05 * fbm2(q * 9.0); // weathered stone
}
vec3 scene(vec2 p) {
  vec2 q = p * 2.6 / uZoom + vec2(uT * 0.18, 0.15 * sin(uT * 0.05));
  float breathe = 1.0 + 0.6 * uKick + 0.3 * uDrop;
  float e = 0.004;
  float h = wall(q);
  float hx = wall(q + vec2(e, 0.0));
  float hy = wall(q + vec2(0.0, e));
  float depth = 0.05 * breathe;
  vec3 n = normalize(vec3(-(hx - h) / e * depth, -(hy - h) / e * depth, 1.0));
  vec3 col = vec3(0.0);
  vec3 stone = mix(vec3(0.3, 0.25, 0.19), vec3(0.4, 0.36, 0.29), fbm2(q * 3.0));
  stone = mix(stone, vec3(0.2, 0.3, 0.22), smoothstep(0.55, 0.8, fbm2(q * 1.5 + 4.0)) * 0.5); // verdigris in the cuts
  // two torches, left and right of the view, their light swaying and flickering
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float fl = 0.85 + 0.15 * noise2(vec2(uTime * (6.0 + fi), fi * 9.0)) + 0.25 * uHats * noise2(vec2(uTime * 14.0, fi));
    vec3 tp = vec3(fi < 0.5 ? -0.75 : 0.75, 0.15 + 0.05 * sin(uTime * 0.7 + fi), 0.55);
    vec3 Lv = tp - vec3(p, 0.0);
    float dd = length(Lv);
    vec3 L = Lv / dd;
    float dif = max(dot(n, L), 0.0);
    float sh = smoothstep(-0.2, 0.6, h); // the cut floors sit in shadow
    col += stone * vec3(1.0, 0.55, 0.22) * dif * fl * (0.9 + 0.5 * uBass + 0.4 * uDrop) * (0.35 + 0.65 * sh) / (0.4 + dd * dd * 1.5);
  }
  col += stone * vec3(0.04, 0.03, 0.03);
  return aces(col * 1.3);
}
`,
};
