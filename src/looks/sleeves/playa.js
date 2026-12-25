// Playa (Elixir, "Four Dimensional"; the sleeve's desert dusk): open sand sea at dusk, nothing in it but
// dunes. Rows of dunes run to the horizon in true perspective, each crest a sharp line between its sunlit
// windward face and its violet slip face, fine wind ripples on the near ones, a low sun glowing through
// the dust. The camera glides slowly across the sand; the bass is the wind, which lifts sand off the
// crests (the hats add fine spindrift), the kick breathes the sun's glow, a drop sends a gust, a breakdown
// stills the air. Smooth throughout: every edge is as wide as a pixel, nothing is a texture.
export default {
  name: "Playa",
  scale: 2,
  fs: /* glsl */ `
const float HZ = -0.02;     // the horizon
const float CAMH = 0.3;     // eye height over the sand
const vec3 SUN = vec3(0.9, 0.42, 0.08); // low, from the right: windward faces glow, slip faces go violet

// one dune row's profile along x: a short steep slip face up to a sharp crest, then the long windward
// slope down toward the wind (from the right, where the sun is); each dune its own size, a slow swell under
// them all
float duneF;
float dune(float x, float seed) {
  float u = x + 0.35 * noise2(vec2(x * 0.23, seed));
  float id = floor(u);
  float f = fract(u);
  float a = 0.22 + 0.12 * hash11(id * 1.7 + seed);
  duneF = f - a;
  float amp = 0.45 + 0.55 * hash11(id * 3.1 + seed * 7.0);
  float h = f < a ? pow(f / a, 0.85) : pow((1.0 - f) / (1.0 - a), 1.6);
  return h * amp + 0.35 * noise2(vec2(x * 0.11 + 9.0, seed * 3.0));
}

vec3 skyCol(vec2 p) {
  vec3 c = mix(vec3(1.0, 0.62, 0.3), vec3(0.95, 0.44, 0.28), smoothstep(HZ, HZ + 0.18, p.y));
  c = mix(c, vec3(0.5, 0.22, 0.36), smoothstep(HZ + 0.12, HZ + 0.5, p.y));
  c = mix(c, vec3(0.16, 0.08, 0.24), smoothstep(HZ + 0.38, HZ + 0.85, p.y));
  return mix(c, c.bgr, 0.08 * uPad);
}

vec3 scene(vec2 p) {
  p /= uZoom;
  float px = 1.0 / min(uRes.x, uRes.y) / uZoom;
  float wind = 0.35 + 0.9 * uBass + 0.6 * uDrop;
  wind *= 1.0 - 0.6 * uCalm;
  float glide = uT * 0.35;

  // sky, and the sun just above the far dunes, its glow breathing with the kick
  vec3 col = skyCol(p);
  vec2 sp = vec2(0.55, HZ + 0.06);
  float sd = length(p - sp);
  float breath = 1.0 + 0.12 * uKick + 0.3 * uDrop;
  col += vec3(1.0, 0.62, 0.3) * exp(-sd * 5.0) * 0.45 * breath;
  col += vec3(1.0, 0.75, 0.45) * exp(-sd * 22.0) * 0.5 * breath;
  col = mix(col, vec3(1.0, 0.9, 0.72) * 1.6, sat(0.5 - (sd - 0.045) / px));
  // far mesas, violet in the dust
  float mesa = HZ + 0.008 + 0.03 * smoothstep(0.35, 0.65, noise2(vec2(p.x * 2.2 + 4.0 + glide * 0.02, 2.0))) + 0.006 * noise2(vec2(p.x * 14.0, 6.0));
  col = mix(col, mix(skyCol(vec2(p.x, HZ)), vec3(0.45, 0.25, 0.4), 0.45), sat((mesa - p.y) / px + 0.5));

  // the dune rows, far to near
  vec3 L = normalize(SUN);
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float z = mix(16.0, 1.6, pow(fi / 6.0, 0.8));       // the row's distance
    float seed = fi * 13.7 + 2.0;
    float xw = p.x * z + glide * (1.0 + 0.04 * fi) + fi * 5.3;
    float fq = 0.5;                                    // dunes per unit of ground (two units apart)
    float A = 0.28 + 0.08 * fi / 6.0;                  // their height: about a sixth of their length
    float h = dune(xw * fq, seed);
    float fC = duneF;
    float e = 0.002 * z;
    float slope = (dune((xw + e) * fq, seed) - dune((xw - e) * fq, seed)) / (2.0 * e) * A; // dh/dx on the ground
    float top = HZ + (A * h - CAMH) / z;
    float cov = sat((top - p.y) / (px * sqrt(1.0 + slope * slope)) + 0.5);
    float haze = 1.0 - exp(-z * 0.13);

    // the spindrift: sand lifted off the crest and carried downwind (left), thinning as it rises
    float above = (p.y - top) * z;                     // height over the crest, on the ground's scale
    if (above > 0.0 && above < 0.6) {
      float crest = exp(-fC * fC * 260.0) + 0.5 * exp(-pow((fC + 0.04) * 9.0, 2.0));
      float streak = noise2(vec2(xw * 3.0 + uTime * wind * 2.2, above * 9.0 - uTime * 0.6));
      float s2 = noise2(vec2(xw * 11.0 + uTime * wind * 4.0, above * 25.0));
      float drift = crest * exp(-above * 9.0) * smoothstep(0.35, 0.85, streak * 0.7 + s2 * 0.3) * (0.25 * wind + 0.35 * uHats);
      col = mix(col, vec3(1.0, 0.74, 0.5), sat(drift) * 0.55 * (1.0 - 0.6 * haze));
    }
    if (cov <= 0.0) continue;

    // the face seen below the crest: windward faces turn to the sun, slip faces fall into shadow; deeper
    // into the body the sand faces the camera more
    float depth = max(0.0, (top - p.y) * z);
    // the face below the crest: the profile swept down and sideways along the dune, so the line between
    // sun and shadow falls from the crest in a long curve, not straight down
    float xb = xw + depth * (1.6 + 1.2 * noise2(vec2(xw * 0.35, seed + depth)));
    dune(xb * fq, seed);
    float fB = duneF;
    float sB = (dune((xb + e) * fq, seed) - dune((xb - e) * fq, seed)) / (2.0 * e) * A;
    float bs = smoothstep(0.0, 0.08, depth);
    float sl = mix(slope, sB, bs);
    vec3 n = normalize(vec3(-sl * 2.2, 1.0, -(0.15 + 1.4 * depth)));
    float dif = max(dot(n, L), 0.0);
    float slip = smoothstep(0.015, -0.015, mix(fC, fB, bs)); // 1 on the slip face side of the crest
    dif *= 1.0 - 0.75 * slip * smoothstep(0.0, 0.15, depth + 0.02);
    vec3 lit = vec3(1.0, 0.6, 0.32);
    vec3 shade = vec3(0.3, 0.16, 0.28);
    vec3 sand = mix(shade, lit, smoothstep(0.0, 0.85, dif)) + vec3(0.3, 0.14, 0.24) * 0.18 * (0.5 + 0.5 * n.y);
    // the crest catching the light: a thin warm line
    sand += vec3(1.0, 0.7, 0.45) * exp(-depth * 120.0) * (1.0 - slip) * 0.35;
    // wind ripples on the nearer rows, following the slope, faded out before they get finer than a pixel
    float rp = depth * 70.0 + xw * 0.5 + 2.2 * noise2(vec2(xw * 1.3, depth * 6.0 + seed));
    float fine = 70.0 * z * px;                        // the ripples' phase change across one pixel
    sand *= 1.0 + 0.035 * sin(rp) * (1.0 - smoothstep(0.8, 2.0, fine)) * smoothstep(0.0, 0.03, depth);
    // the dust between here and the row
    vec3 hz = skyCol(vec2(p.x, HZ + 0.02)) * 0.92;
    sand = mix(sand, hz, haze * 0.8);
    col = mix(col, sand, cov);
  }

  // dust carried across the dunes on the wind, warm and soft
  float dust = fbm2(vec2(p.x * 1.6 - uTime * 0.05 * wind - glide * 0.1, p.y * 4.0) + 0.6 * noise2(p * 2.5 + uTime * 0.03));
  col = mix(col, vec3(1.0, 0.66, 0.48), smoothstep(0.5, 0.95, dust) * 0.16 * smoothstep(0.3, -0.25, p.y) * (0.6 + 0.4 * wind));
  return aces(col * 1.05);
}
`,
};
