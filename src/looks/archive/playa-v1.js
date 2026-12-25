// Playa (Elixir, "Four Dimensional"; the sleeve's desert dusk): a wide flat desert at dusk. The ground is a
// level pan of pale clay, finely cracked, running out to the horizon in true perspective; beyond it stand
// low mountains in five ranges, each farther one paler and bluer in the dust, their sunward faces lit. The
// colours turn slowly through the track: apricot and turquoise, then rose and gold, then violet and ember.
// We glide forward over the flats; the bass is the wind that carries dust low across them, the pads warm the
// sky, a drop deepens the glow, a breakdown stills the air. Nothing jumps; every edge is as wide as a pixel.
export default {
  name: "Playa",
  scale: 1.6,
  fs: /* glsl */ `
const float HZ = -0.06;   // the horizon
const float EYE = 0.16;   // the eye's height over the flats
// three dusks, one melting into the next
vec3 hue3(vec3 a, vec3 b, vec3 c) { float t = uProg * 2.0; return t < 1.0 ? mix(a, b, smoothstep(0.1, 0.9, t)) : mix(b, c, smoothstep(1.1, 1.9, t)); }

vec3 skyCol(vec2 p) {
  float y = p.y - HZ;
  vec3 low = hue3(vec3(1.0, 0.6, 0.26), vec3(1.0, 0.5, 0.2), vec3(1.0, 0.32, 0.14));
  vec3 mid = hue3(vec3(0.98, 0.42, 0.36), vec3(0.93, 0.24, 0.4), vec3(0.66, 0.12, 0.36));
  vec3 high = hue3(vec3(0.2, 0.42, 0.56), vec3(0.36, 0.17, 0.52), vec3(0.13, 0.09, 0.38));
  vec3 top = hue3(vec3(0.04, 0.2, 0.36), vec3(0.09, 0.07, 0.32), vec3(0.025, 0.03, 0.16));
  vec3 c = mix(low, mid, smoothstep(0.0, 0.2, y));
  c = mix(c, high, smoothstep(0.12, 0.38, y));
  return mix(c, top, smoothstep(0.32, 0.66, y)) * (0.92 + 0.12 * uPad);
}
// a range's outline: peaks and flat-topped mesas, with a rough edge
float range(float x, float seed) {
  float a = noise2(vec2(x, seed)), b = noise2(vec2(x * 2.7 + 5.0, seed + 3.0)), c = noise2(vec2(x * 7.3, seed + 9.0)), d = noise2(vec2(x * 21.0, seed + 1.0)) * 0.6 + noise2(vec2(x * 53.0, seed + 2.0)) * 0.4;
  float peak = a * 0.62 + (1.0 - abs(2.0 * b - 1.0)) * 0.24 + c * 0.13 + d * 0.07;
  float mesa = smoothstep(0.42, 0.56, a) * 0.6 + c * 0.08 + d * 0.05;
  return mix(peak, mesa, smoothstep(0.45, 0.6, noise2(vec2(x * 0.35 + 20.0, seed))));
}
// the cracks: how near the edge between two plates of clay
float cracks(vec2 g) {
  vec2 id = floor(g), f = fract(g), near = vec2(0.0);
  float best = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j)), r = o + 0.15 + 0.7 * hash22(id + o) - f;
    float d = dot(r, r);
    if (d < best) { best = d; near = r; }
  }
  float e = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j)), r = o + 0.15 + 0.7 * hash22(id + o) - f;
    if (dot(r - near, r - near) > 1e-4) e = min(e, dot(0.5 * (near + r), normalize(r - near)));
  }
  return e;
}

vec3 scene(vec2 p) {
  p /= uZoom;
  float px = 1.0 / min(uRes.x, uRes.y) / uZoom;
  float wind = (0.3 + 0.8 * uBass + 0.5 * uDrop) * (1.0 - 0.6 * uCalm);
  float go = uT * 0.1;
  vec2 sun = vec2(0.3, HZ + 0.075 - 0.05 * uProg); // sinking a little through the track
  float sd = length(p - sun);
  vec3 sunCol = hue3(vec3(1.0, 0.74, 0.4), vec3(1.0, 0.6, 0.3), vec3(1.0, 0.36, 0.16));
  float breath = 1.0 + 0.12 * uPad + 0.25 * uDrop;

  vec3 sky = skyCol(p);
  // long thin bands of high cloud, lit from under
  float cl = fbm2(vec2(p.x * 1.3 + uTime * 0.004, (p.y - HZ) * 9.0 + 0.4 * noise2(p * 2.0)));
  sky += sunCol * smoothstep(0.52, 0.82, cl) * 0.22 * smoothstep(0.06, 0.2, p.y - HZ) * smoothstep(0.6, 0.3, p.y - HZ);
  vec3 col = sky + sunCol * (exp(-sd * 5.5) * 0.42 + exp(-sd * 20.0) * 0.4) * breath;
  col = mix(col, mix(sunCol, vec3(1.0, 0.95, 0.85), 0.55) * 1.5, sat(0.5 - (sd - 0.036) / px));

  // the mountains, far to near
  vec3 dustCol = skyCol(vec2(p.x, HZ + 0.015)) + sunCol * exp(-abs(p.x - sun.x) * 3.0) * 0.25;
  vec3 rock = hue3(vec3(0.16, 0.13, 0.3), vec3(0.2, 0.07, 0.27), vec3(0.1, 0.04, 0.2));
  vec3 face = hue3(vec3(0.9, 0.42, 0.34), vec3(0.95, 0.34, 0.3), vec3(0.85, 0.2, 0.2));
  if (p.y < HZ + 0.17 && p.y > HZ - 0.01) for (int i = 0; i < 5; i++) {
    float fi = float(i), k = 3.1 + 0.8 * fi, sd2 = fi * 11.3 + 3.0;
    float x = p.x * k + fi * 4.1 + go * 0.012 * (1.0 + fi);
    float H = 0.135 - 0.021 * fi;                       // the near ones lower: all of them stay in view
    float t0 = range(x, sd2), e = 0.004;
    float top = HZ + H * t0 - 0.006;
    float cov = sat((top - p.y) / (px * 1.2) + 0.5);
    if (cov <= 0.0) continue;
    // its faces: gullies running down from the crest, lit where they turn to the sun on the right
    float down = (top - p.y) / H;
    float gx = x + down * (0.16 * (noise2(vec2(x * 5.0, sd2)) - 0.5));
    float turn = (range(gx - e, sd2) - range(gx + e, sd2)) / e * 0.35 + (noise2(vec2(gx * 9.0, down * 2.4 + sd2)) * 0.6 + noise2(vec2(gx * 26.0 + down * 2.0, down * 4.0 + sd2)) * 0.4 - 0.5) * 0.75;
    float lit = smoothstep(-0.15, 0.75, turn * sign(sun.x - p.x + 0.35));
    vec3 m = mix(rock, face, lit * 0.62) * (0.92 + 0.16 * noise2(vec2(x * 30.0, down * 14.0)));
    float haze = mix(0.8, 0.2, fi / 4.0) + 0.22 * smoothstep(0.35, 1.0, down); // dust gathers at their feet
    col = mix(col, mix(m, dustCol, sat(haze)), cov);
  }

  // the flats
  float dy = HZ - p.y;
  if (dy > -px) {
    float z = EYE / max(dy, 1e-4);
    vec2 g = vec2(p.x * z, z + go);
    float fw = z * z / EYE * px;                         // how much ground a pixel spans, away from us
    vec3 clay = hue3(vec3(0.95, 0.6, 0.42), vec3(0.96, 0.5, 0.4), vec3(0.72, 0.3, 0.36));
    vec3 cool = hue3(vec3(0.42, 0.38, 0.56), vec3(0.45, 0.2, 0.5), vec3(0.2, 0.1, 0.34));
    // broad, quiet stains of colour across the pan, and the evening's cool light toward us
    float st = fbm2(g * vec2(0.7, 0.9)), fine = fbm2(g * 9.0 + 3.0);
    vec3 earth = mix(clay, cool, sat(smoothstep(0.02, 0.5, dy) * 0.72 + (st - 0.5) * 0.7));
    earth *= 0.86 + 0.2 * mix(0.5, fine, 1.0 - smoothstep(0.02, 0.15, fw));
    // plates of clay: each a hair lighter or darker, the cracks between them thin and shallow
    vec2 cg = g * 11.0 + 0.55 * vec2(noise2(g * 7.0), noise2(g * 7.0 + 7.0)) + 0.12 * vec2(noise2(g * 38.0), noise2(g * 38.0 + 7.0));
    float keep = 1.0 - smoothstep(0.03, 0.16, fw * 11.0);
    if (keep > 0.0) {
      float w = fw * 11.0, ed = cracks(cg);
      float line = 1.0 - smoothstep(0.006, 0.022 + w * 1.2, ed);
      float lip = smoothstep(0.03, 0.05, ed) * (1.0 - smoothstep(0.05, 0.13, ed));
      earth *= 1.0 - 0.3 * line * keep;
      earth += sunCol * lip * 0.035 * keep;
    }
    // the sun low across it: a broad sheen under it, long and soft
    float sheen = exp(-pow((p.x - sun.x) / (0.1 + dy * 0.75), 2.0)) * exp(-dy * 4.2);
    earth += sunCol * sheen * 0.42 * breath * (0.85 + 0.3 * st);
    earth = mix(earth, dustCol, exp(-dy * 24.0) * 0.85);  // dust toward the horizon: the edge is soft and level
    col = mix(col, earth, sat(dy / px + 0.5));
  }

  // dust carried low across the flats
  float band = exp(-pow((p.y - HZ + 0.035) / 0.075, 2.0));
  float dust = fbm2(vec2(p.x * 2.4 - uT * 0.16, (p.y - HZ) * 13.0) + 0.5 * noise2(p * 3.0 + uT * 0.04));
  col = mix(col, dustCol * 1.05, smoothstep(0.42, 0.85, dust) * band * (0.2 + 0.45 * wind));
  return aces(col * 0.95);
}
`,
};
