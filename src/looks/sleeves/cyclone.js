// Cyclone (Mindsphere, "Painful Stories"; the sleeve's storm of bright shards round a heart): a vortex
// of polished chrome ribbons whirling round a heart of white-gold light, the ribbons mirroring the glow
// and the dark. The kick tightens the whirl and flares the heart, the bass speeds it, the lead twists the
// ribbons, a breakdown slows it to a drift and dims the heart to embers.
// Drawn exactly, not marched: each ribbon is a helical band on a cylinder, so a ray meets it only where it
// crosses that cylinder (twice at most). The four cylinders give eight ordered hits, each tested against
// its band with an edge as wide as the pixel (so the edges stay clean at full resolution), and the heart's
// glow is the closed-form integral of a gaussian along the ray between the hits.
export default {
  still: 1,
  name: "Cyclone",
  scale: 2,
  fs: /* glsl */ `
float erfa(float x) {
  float s = sign(x);
  x = abs(x);
  float t = 1.0 / (1.0 + 0.3275911 * x);
  return s * (1.0 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp(-x * x));
}
vec3 envc(vec3 r) {
  vec3 c = mix(vec3(0.03, 0.03, 0.05), vec3(0.55, 0.56, 0.62), pow(sat(r.y * 0.5 + 0.5), 2.0));
  c += vec3(0.4, 0.45, 0.55) * smoothstep(0.92, 1.0, sin(r.x * 3.0 + r.y * 2.0)); // a window's light in the chrome
  return c;
}

vec3 cRo, cRd;
float gA, gB, gC, cHeart, cPix;
// the heart's light gathered along the ray from t0 to t1, flickering like a flame
vec3 heartGlow(float t0, float t1) {
  if (t1 <= t0) return vec3(0.0);
  float k = 7.0;
  float m = -gB / gA;
  float s = sqrt(k * gA);
  float g = exp(-k * (gC - gB * gB / gA)) * 0.886227 / s * (erfa(s * (t1 - m)) - erfa(s * (t0 - m)));
  vec3 q = cRo + cRd * clamp(m, t0, t1);
  float fl = 0.75 + 0.35 * noise3(q * 3.0 + vec3(0.0, -uT, 0.0)) + 0.15 * noise3(q * 7.0 + vec3(0.0, -2.3 * uT, 0.0));
  return vec3(1.0, 0.82, 0.55) * g * 1.05 * cHeart * fl;
}

float ribR(float fi) { return 0.6 + fi * 0.26 - 0.06 * uKick; }
// where ribbon i covers the ray at t (0..1, its edge one pixel wide), and its shade there
float ribbon(float fi, float t, out vec3 shade) {
  vec3 p = cRo + cRd * t;
  shade = vec3(0.0);
  float hh = 1.6 - fi * 0.12;
  if (abs(p.y) > hh + 0.02) return 0.0;
  float R = ribR(fi);
  float a = atan(p.z, p.x);
  float spin = uT * (0.6 + 0.5 * uBass);
  float tw = 1.6 + 0.6 * uLead;
  float ph = a * (fi < 2.5 ? 1.0 : -1.0) + p.y * tw / R - spin * (1.2 - fi * 0.15) + fi * 1.3;
  float band = 0.965 - abs(sin(ph)) + 0.02 * sin(p.y * 2.0 + fi);
  vec3 n = normalize(vec3(p.x, 0.0, p.z));
  if (dot(n, cRd) > 0.0) n = -n;
  float ndv = max(dot(n, -cRd), 0.0);
  // the band's change across one pixel there: its slope along the surface times the pixel's footprint
  float fw = (abs(cos(ph)) * sqrt(1.0 + tw * tw) / R + 0.04) * cPix * t / max(ndv, 0.12);
  float cov = sat(0.5 - band / max(fw, 1e-4)) * sat((hh - abs(p.y)) / max(cPix * t, 1e-4) + 0.5);
  if (cov <= 0.0) return 0.0;
  // chrome: the dark room, and the heart's light where it faces in
  vec3 Rf = reflect(cRd, n);
  vec3 toH = normalize(-p * vec3(1.0, 0.5, 1.0));
  float face = max(dot(Rf, toH), 0.0);
  vec3 c = envc(Rf) + vec3(1.0, 0.8, 0.5) * (pow(face, 4.0) * 1.8 + pow(face, 60.0) * 3.0) * cHeart;
  c += vec3(1.0, 0.75, 0.45) * max(dot(n, toH), 0.0) * 0.25 * cHeart / (1.0 + dot(p.xz, p.xz)); // lit by the heart
  float fr = 0.6 + 0.4 * pow(1.0 - ndv, 3.0);
  shade = c * fr * vec3(0.9, 0.92, 1.0) / (1.0 + 0.04 * t * t);
  return cov;
}

vec3 scene(vec2 p) {
  cRo = vec3(0.0, 0.5, -4.6 / uZoom);
  cRd = normalize(vec3(p.x, p.y - 0.08, 1.35));
  cPix = 1.0 / (min(uRes.x, uRes.y) * 1.35);
  cHeart = (0.6 + 0.6 * uKick + 0.5 * uDrop + 0.3 * uHeat) * (1.0 - 0.6 * uCalm);
  vec3 so = cRo * vec3(1.0, 0.55, 1.0), sd = cRd * vec3(1.0, 0.55, 1.0);
  gA = dot(sd, sd); gB = dot(so, sd); gC = dot(so, so);

  // the eight crossings, in the order the ray meets them: into the outer cylinders first, out of the inner
  float ca = dot(cRd.xz, cRd.xz), cb = dot(cRo.xz, cRd.xz), cc = dot(cRo.xz, cRo.xz);
  float ts[8];
  for (int i = 0; i < 4; i++) {
    float R = ribR(float(3 - i));
    float disc = cb * cb - ca * (cc - R * R);
    float sq = sqrt(max(disc, 0.0));
    ts[i] = disc > 0.0 ? (-cb - sq) / ca : -1.0;
    float Ri = ribR(float(i));
    float di = cb * cb - ca * (cc - Ri * Ri);
    ts[4 + i] = di > 0.0 ? (-cb + sqrt(di)) / ca : -1.0;
  }
  vec3 col = vec3(0.0);
  float trans = 1.0;
  float last = 1.0;
  for (int k = 0; k < 8; k++) {
    float t = ts[k];
    if (t <= last) continue;
    col += trans * heartGlow(last, t);
    last = t;
    vec3 sh;
    float cov = ribbon(float(k < 4 ? 3 - k : k - 4), t, sh);
    col += trans * cov * sh;
    trans *= 1.0 - cov;
    if (trans < 0.004) break;
  }
  col += trans * heartGlow(last, 8.5);
  return aces(col * 1.1);
}
`,
};
