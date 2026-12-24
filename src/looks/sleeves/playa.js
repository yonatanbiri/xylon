// Playa (Elixir, "Four Dimensional"; the sleeve's desert dusk): an open desert plain at dusk, the dust
// in the air glowing orange and violet, low ridges far away, and far out on the flats a tall figure
// outlined in neon tubes standing against the sky. Dust drifts across on the wind, the neon hums with
// the bass, the tubes flicker as the kick hits, the hats lift fine sand off the ground, a drop lights
// the dust around the figure.
export default {
  name: "Playa",
  scale: 1.0,
  fs: /* glsl */ `
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
// the figure's tubes: a tall man, arms raised, on a platform
float figure(vec2 q) {
  float d = 9.0;
  d = min(d, seg(q, vec2(-0.03, 0.0), vec2(0.0, 0.18)));   // legs
  d = min(d, seg(q, vec2(0.03, 0.0), vec2(0.0, 0.18)));
  d = min(d, seg(q, vec2(0.0, 0.18), vec2(0.0, 0.34)));    // body
  d = min(d, seg(q, vec2(0.0, 0.31), vec2(-0.07, 0.42)));  // arms raised
  d = min(d, seg(q, vec2(0.0, 0.31), vec2(0.07, 0.42)));
  d = min(d, abs(length((q - vec2(0.0, 0.375)) * vec2(1.0, 0.8)) - 0.03)); // the head's outline
  d = min(d, seg(q, vec2(-0.1, 0.0), vec2(0.1, 0.0)));     // the platform
  d = min(d, seg(q, vec2(-0.1, 0.0), vec2(-0.07, -0.06)));
  d = min(d, seg(q, vec2(0.1, 0.0), vec2(0.07, -0.06)));
  return d;
}
vec3 scene(vec2 p) {
  p /= uZoom;
  float hz = -0.08;
  // the dusk sky: gold low, rose, violet above
  vec3 sky = mix(vec3(1.0, 0.55, 0.25), vec3(0.85, 0.35, 0.45), smoothstep(hz, hz + 0.18, p.y));
  sky = mix(sky, vec3(0.25, 0.15, 0.4), smoothstep(hz + 0.12, hz + 0.5, p.y));
  sky = mix(sky, sky.bgr, 0.12 * uPad);
  vec3 col = sky;
  // far ridges
  float ridge = hz + 0.03 + 0.025 * fbm2(vec2(p.x * 3.0 + 3.0, 1.0)) + 0.02 * fbm2(vec2(p.x * 9.0, 4.0));
  col = mix(col, mix(sky, vec3(0.35, 0.2, 0.3), 0.6), step(p.y, ridge));
  // the flats: cracked pale playa running to the horizon
  if (p.y < hz) {
    float z = 0.08 / (hz - p.y);
    vec2 g = vec2(p.x * z, z) * 3.0 + vec2(0.0, uT * 0.02);
    vec2 id = floor(g), f = fract(g);
    float cr = 9.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 o = vec2(float(i), float(j)) + hash22(id + vec2(float(i), float(j))) - f;
      cr = min(cr, dot(o, o));
    }
    float crack = smoothstep(0.0, 0.05 / (1.0 + z), sqrt(cr) - 0.0);
    vec3 ground = mix(vec3(0.7, 0.5, 0.42), vec3(0.85, 0.62, 0.5), noise2(g * 2.0)) * (0.55 + 0.45 * smoothstep(1.2, 0.0, z * 0.2));
    ground *= mix(0.8, 1.0, crack);
    col = mix(ground * sky * 1.2, sky * 0.9, smoothstep(2.0, 12.0, z)); // dust haze toward the horizon
  }
  // the figure, far out on the flats: tubes of neon, a pink halo of light in the dust round it
  vec2 fq = (p - vec2(0.18, hz - 0.012)) / 0.85;
  float fd = figure(fq);
  float hum = 0.85 + 0.15 * sin(uTime * 50.0) * 0.2 + 0.35 * uBass;
  float flick = 1.0 - 0.35 * uKick * step(0.5, hash11(floor(uTime * 30.0)));
  vec3 neon = vec3(0.2, 0.95, 1.0);
  col += neon * smoothstep(0.004, 0.0, fd) * 1.6 * hum * flick;
  col += neon * exp(-fd * 55.0) * 0.35 * hum * flick;
  col += vec3(1.0, 0.4, 0.7) * exp(-length(fq - vec2(0.0, 0.2)) * 5.0) * (0.08 + 0.3 * uDrop);
  // dust drifting across on the wind
  float dust = fbm2(vec2(p.x * 2.0 - uT * 0.15, p.y * 5.0) + fbm2(p * 3.0 + uT * 0.05));
  col = mix(col, vec3(0.95, 0.6, 0.45), smoothstep(0.45, 0.9, dust) * 0.25 * smoothstep(0.35, -0.2, p.y));
  // fine sand lifted off the ground by the hats
  vec2 sg = p * vec2(240.0, 360.0) + vec2(-uT * 24.0, 0.0);
  float grain = smoothstep(0.3, 0.05, length(fract(sg) - 0.5)) * step(0.996 - 0.008 * uHats, hash21(floor(sg)));
  col += vec3(1.0, 0.85, 0.65) * grain * smoothstep(hz, hz - 0.3, p.y) * 0.3;
  return aces(col * 1.0);
}
`,
};
