// Liquid light (Paradise Connection, "Longbaceglider On Solstice"): a sixties oil-and-water light show
// on the projector glass. Dyes in water fold into each other under the oil, clear oil drops float through
// them, each a little lens with a dark meniscus, and the lamp's hot spot burns through the middle.
// The kick is the projectionist pressing the dish: the inks squeeze out from under the press and flow back;
// the bass drives the flow, the pads turn the dyes, the hats stir the fine eddies.
export default {
  still: 1,
  name: "Liquid Light",
  scale: 1.0,
  fs: /* glsl */ `
vec3 dye(float i) {
  i = mod(i, 6.0);
  if (i < 1.0) return vec3(0.98, 0.08, 0.5);   // magenta
  if (i < 2.0) return vec3(1.0, 0.42, 0.04);   // orange
  if (i < 3.0) return vec3(1.0, 0.86, 0.12);   // yellow
  if (i < 4.0) return vec3(0.98, 0.2, 0.22);   // red
  if (i < 5.0) return vec3(0.1, 0.62, 0.95);   // cyan-blue
  return vec3(0.42, 0.12, 0.82);               // violet
}
// the inks at a point: domain-warped flow, sharp interfaces between dyes with a dark line where they meet
vec3 inks(vec2 q, float t, out float line) {
  vec2 w1 = vec2(fbm2(q * 1.1 + vec2(0.0, t)), fbm2(q * 1.1 + vec2(5.2, -t * 0.8)));
  vec2 w2 = vec2(fbm2(q * 1.4 + 3.0 * w1 + vec2(1.7, 9.2) + t * 0.5), fbm2(q * 1.4 + 3.0 * w1 + vec2(8.3, 2.8) - t * 0.4));
  w2 += (vec2(noise2(q * 9.0 + t * 3.0), noise2(q * 9.0 - t * 3.0 + 5.0)) - 0.5) * 0.06 * uHats; // the hats stir fine eddies
  float f = fbm2(q * 1.05 + 3.4 * w2);
  float k = f * 8.0 + length(w2) * 3.0 + uPad * 0.8 + uT * 0.03;
  float id = floor(k);
  float fr = fract(k);
  line = smoothstep(0.0, 0.045, fr) * smoothstep(1.0, 0.955, fr);
  vec3 c = mix(dye(id + floor(uSeed)), dye(id + 1.0 + floor(uSeed)), smoothstep(0.9, 1.0, fr));
  // the dye is thinner in places: brighter, paler
  return mix(c, vec3(1.0, 0.95, 0.85), smoothstep(0.55, 0.85, fbm2(q * 3.0 + w2 * 2.0)) * 0.35);
}
vec3 scene(vec2 p) {
  float t = uT * 0.22;
  vec2 q = p * 1.7 / uZoom;
  // the press: squeezing out from the dish's middle, flowing back over the beat
  float press = 0.16 * uKick + 0.06 * uPunch;
  q *= 1.0 - press * exp(-dot(q, q) * 0.7);
  q += 0.15 * vec2(sin(t * 0.7), cos(t * 0.5));
  // oil drops: lenses on a drifting cellular field
  vec2 dq = q * 2.2 + vec2(fbm2(q + t), fbm2(q - t + 4.0)) * 0.9;
  vec2 n = floor(dq), f = fract(dq);
  float d1 = 9.0;
  vec2 cell = vec2(0.0), off = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j));
    vec2 o = hash22(n + g);
    o = 0.5 + 0.38 * sin(t * 1.3 + TAU * o);
    vec2 r = g + o - f;
    float d = dot(r, r);
    if (d < d1) { d1 = d; cell = n + g; off = r; }
  }
  float rad = 0.18 + 0.22 * hash21(cell + 3.1);
  rad *= step(0.42, hash21(cell + 7.7)); // not every cell holds a drop
  float dd = sqrt(d1);
  float inDrop = smoothstep(rad, rad - 0.035, dd);
  // inside a drop the inks are seen through a lens: magnified and a little bent
  vec2 lq = q - off / 2.2 * 0.45 * inDrop * (1.0 - dd / max(rad, 1e-3));
  float line;
  vec3 c = inks(lq, t, line);
  c *= mix(0.25, 1.0, line); // the dark lines where two dyes meet
  // the drop: a dark meniscus at its rim, a bright highlight off the lamp, the bubbles the hats raise
  float rim = smoothstep(0.022, 0.0, abs(dd - rad + 0.01)) * step(0.01, rad);
  c = mix(c, c * 0.45, rim * 0.5);
  c *= 1.0 + 0.18 * inDrop; // the lens gathers the lamp a little
  c += vec3(1.0, 0.97, 0.9) * inDrop * smoothstep(0.22, 0.0, length(off / max(rad, 1e-3) + vec2(0.4, -0.4))) * 0.22;
  // the lamp: a hot spot through the glass, falling off to the edge of the dish
  float lamp = 0.55 + 0.75 * exp(-dot(p, p) * 1.6) + 0.12 * uBass;
  c *= lamp * (0.85 + 0.25 * uHeat);
  c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 1.25); // dye is saturated
  return aces(c * 0.95);
}
`,
};
