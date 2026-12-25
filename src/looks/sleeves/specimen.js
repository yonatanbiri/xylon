// Specimen (Xervana, "Specimen"; the sleeve's olive microscope world): a drop of pond water under a
// darkfield microscope, full of life: amoebae reaching out lobed pseudopods with granules streaming
// inside them, flat fan-shaped amoebae, sun animalcules with fine radiating spines, vase-shelled amoebae,
// slipper ciliates fringed with beating cilia, euglenas whipping a flagellum, glassy diatoms and spiny
// radiolarians, all glowing at their edges in olive and amber against the black.
// On the music: pseudopods reach and draw back over each 64-beat phrase, vacuoles fill over two bars and
// empty on the kick, cilia beat in waves on the beat, the kick turns the focus a touch, the hats glint the
// granules, the bass rocks the drop. Everything is smooth (no pixel grids): edges are at least a pixel
// wide and every speck is a soft round one.
export default {
  name: "Specimen",
  scale: 2,
  fs: /* glsl */ `
float gIn;    // inside detail (granules, nucleus, ribs): scatters light in the body
float gOut;   // light outside the body (cilia, spines, flagella)
float gPx;    // one pixel

float angd(float a, float b) { return mod(a - b + PI, TAU) - PI; }
float wedge(float a, float th, float w) { float d = angd(a, th); return exp(-d * d / (w * w)); }
float soft(float d, float w) { return exp(-abs(d) / max(w, gPx)); }

// granules: soft round specks streaming through the cell (one to a cell, kept clear of its edges)
float specks(vec2 g, float seed, float keep) {
  vec2 id = floor(g), f = fract(g);
  vec2 o = 0.3 + 0.4 * hash22(id + seed);
  vec2 dd = f - o;
  return step(keep, hash21(id + seed * 1.7)) * exp(-dot(dd, dd) * 110.0);
}
float granules(vec2 q, float k, float seed, vec2 flow) {
  return specks(q * k + flow, seed, 0.3) * 0.8 + specks(q * k * 1.7 - flow * 1.2 + 3.1, seed + 5.0, 0.45) * 0.6;
}
// a pointed body's distance, rounded beyond its ends (no cross-shaped flare off the tips)
float spindle(vec2 q, float len, float w) {
  vec2 d = vec2(abs(q.x) - len, abs(q.y) - w);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

// a lobose amoeba: an irregular body and three to five pseudopods, each reaching out and drawing back over a
// phrase, a nucleus, a vacuole that fills over two bars and empties on the kick
float amoeba(vec2 q, float R, float seed, float flt) {
  float l = length(q), a = atan(q.y, q.x);
  float r = R * (0.8 + 0.14 * noise2(vec2(a * 1.6 + seed, uT * 0.25 + seed)) + 0.05 * noise2(vec2(a * 6.0 + seed, uT * 0.5)));
  float n = 3.0 + floor(hash11(seed + 0.5) * 3.0);
  for (int j = 0; j < 5; j++) {
    float fj = float(j);
    if (fj >= n) break;
    float th = hash11(seed + fj * 3.1) * TAU + 0.25 * sin(uT * 0.15 + fj);
    float grow = 0.5 - 0.5 * cos(uBeats * (TAU / 64.0) + seed * 3.0 + fj * 2.1);
    float L = R * (0.35 + 1.0 * hash11(seed + fj * 5.3)) * grow * (1.0 - 0.6 * flt);
    float w = mix(0.22 + 0.12 * hash11(seed + fj * 7.7), 0.9, flt);
    r += L * wedge(a, th, w);
  }
  // a flat amoeba: one broad fan of membrane, ruffled at its edge
  r += flt * R * (0.6 + 0.25 * noise2(vec2(a * 9.0 + seed, uT * 0.8))) * wedge(a, seed, 1.1);
  r *= 1.0 + 0.025 * uKick;
  float e = 0.01;
  float d = (l - r) / sqrt(1.0 + pow((R * 0.14 * 1.6) / max(l, 1e-3), 2.0));
  // inside: granules flowing toward the reaching side, the nucleus, the vacuole
  vec2 nc = vec2(cos(seed), sin(seed)) * R * 0.25;
  float nd = length((q - nc) * vec2(1.0, 1.25)) - R * 0.2;
  vec2 vc = vec2(cos(seed + 2.5), sin(seed + 2.5)) * R * 0.45;
  float fill = fract(uBeats / 8.0);
  float vd = length(q - vc) - R * (0.05 + 0.1 * fill * fill);
  gIn = granules(q / R, 9.0, seed, vec2(uT * 0.35, uT * 0.12)) * smoothstep(0.0, -R * 0.15, d)
      + soft(nd, R * 0.03) * 0.9 + smoothstep(R * 0.02, -R * 0.02, nd) * 0.35
      + soft(vd, R * 0.02) * 0.8 * (1.0 - 0.7 * uKick);
  gOut = 0.0;
  return d;
}

// a sun animalcule: a frothy round body, fine stiff spines all round
float helio(vec2 q, float R, float seed) {
  float l = length(q), a = atan(q.y, q.x);
  float body = l - R * (1.0 + 0.05 * noise2(vec2(a * 7.0 + seed, uT * 0.3)));
  float N = 30.0;
  float k = floor(a / TAU * N + 0.5);
  float ak = (k + 0.3 * (hash11(k + seed) - 0.5)) * TAU / N;
  float len = R * (1.2 + 0.8 * hash11(k * 1.3 + seed));
  float along = l - R;
  float sd = abs(l * sin(a - ak)) - 0.0007 * (1.0 - along / len);
  float spine = along > 0.0 && along < len ? soft(sd, gPx * 0.8) * (1.0 - along / len) : 0.0;
  gOut = spine * (0.7 + 0.6 * uHats);
  gIn = granules(q / R, 6.0, seed, vec2(0.0, uT * 0.1)) * 0.8 + 0.2;
  return body;
}

// a vase-shelled amoeba: a shell of fine grains with a neck, pseudopods out of its mouth
float vase(vec2 q, float L, float seed) {
  float x = q.x / L;
  float w = L * (0.42 * sqrt(max(0.0, 1.0 - pow((x + 0.15) / 0.85, 2.0))) + 0.12 * smoothstep(0.4, 0.95, x));
  float d = spindle(q - vec2(-L * 0.025, 0.0), L * 0.975, w);
  d = max(d, -(length(q - vec2(L * 0.95, 0.0)) - L * 0.1)); // the mouth
  d += L * 0.02 * (noise2(q / L * 26.0 + seed) - 0.5);       // the grains of its shell
  float grow = 0.5 - 0.5 * cos(uBeats * (TAU / 64.0) + seed);
  vec2 m = q - vec2(L * 0.95, 0.0);
  float pa = atan(m.y, m.x);
  float pr = L * (0.05 + (0.5 * wedge(pa, 0.35, 0.18) + 0.38 * wedge(pa, -0.3, 0.16)) * grow);
  float pod = (length(m) - pr) * 0.7;
  gIn = granules(q / L, 14.0, seed, vec2(0.0)) * 0.9 + 0.25;
  gOut = 0.0;
  return min(d, pod);
}

// a slipper ciliate: a long body with an oral groove, fringed with cilia beating in waves on the beat
float slipper(vec2 q, float L, float seed) {
  float x = q.x / L;
  vec2 e = q / vec2(L, L * 0.3 * (1.0 + 0.18 * x));
  float d = (length(e) - 1.0) * L * 0.3;
  d += L * 0.035 * exp(-pow((x + 0.05) / 0.22, 2.0)) * smoothstep(-0.2, 0.4, e.y); // the oral groove
  float ang = atan(e.y, e.x);
  float hair = 0.5 + 0.5 * sin(ang * 110.0 - uBeats * TAU + x * 3.0);
  float band = smoothstep(L * 0.04, 0.0, d) * smoothstep(-gPx, gPx, d);
  float fine = 110.0 / (TAU * L * 0.3) * gPx * TAU; // the hairs' phase change across one pixel
  gOut = band * mix(hair, 0.5, smoothstep(0.6, 1.6, fine)) * 0.55;
  gIn = granules(q / L, 7.0, seed, vec2(uT * 0.2, 0.0)) * 0.7 + soft(length((q - vec2(-0.1 * L, 0.0)) * vec2(1.0, 1.6)) - L * 0.12, L * 0.02) * 0.6;
  return d;
}

// a euglena: a green spindle with a red eyespot, its flagellum whipping ahead of it
float euglena(vec2 q, float L, float seed) {
  float x = q.x / L;
  float w = L * 0.2 * pow(max(0.0, 1.0 - x * x), 0.8) * (1.0 + 0.1 * sin(uT * 2.0 + seed));
  float d = spindle(q, L, w);
  float fx = q.x - L;
  float wave = L * 0.08 * sin(fx / L * 9.0 - uBeats * TAU * 0.5) * smoothstep(0.0, 0.3 * L, fx);
  float fl = fx > 0.0 && fx < L * 1.2 ? soft(abs(q.y - wave) - 0.0006, gPx * 0.8) * (1.0 - fx / (L * 1.2)) : 0.0;
  gOut = fl * 0.8;
  gIn = granules(q / L, 10.0, seed, vec2(uT * 0.3, 0.0)) * 0.6 + 0.2;
  return d;
}

// a pennate diatom: a long pointed boat of glass with a midrib and fine ribs across it
float diatom(vec2 q, float len, float seed) {
  float x = q.x / len;
  float w = 0.2 * len * pow(max(0.0, 1.0 - x * x), 0.7);
  float d = spindle(q, len, w);
  float u = q.y / max(w, 1e-4);
  float k = 70.0 / len;
  float fine = k * gPx;
  float rib = mix(0.5 + 0.5 * cos(q.x * k + seed), 0.5, smoothstep(0.6, 1.6, fine)) * smoothstep(0.12, 0.25, abs(u));
  gIn = max(rib, smoothstep(0.08, 0.0, abs(u)) * 0.8);
  gOut = 0.0;
  return d;
}

// a radiolarian: a lattice shell of soft pores with long spines
float radio(vec2 q, float r, float seed) {
  float l = length(q), a = atan(q.y, q.x);
  float spines = pow(abs(cos(a * 6.0 + seed)), 80.0) * r * 1.3;
  float d = l - r - spines * smoothstep(r * 0.9, r * 1.2, l);
  vec2 g = q / r * 6.0;
  float pore = length(fract(g) - 0.5);
  gIn = smoothstep(0.34, 0.22, pore) * smoothstep(r * 0.02, -r * 0.05, l - r) * 0.9 + 0.1;
  gOut = 0.0;
  return d;
}

vec3 scene(vec2 p) {
  p /= uZoom;
  gPx = 1.0 / min(uRes.x, uRes.y) / uZoom;
  p += 0.01 * vec2(sin(uT * 0.5), cos(uT * 0.4)) * (1.0 + uBass);
  float focus = max(0.0025 + 0.006 * (1.0 - uKick) + 0.004 * uCalm, gPx * 1.2);
  vec3 col = vec3(0.004, 0.006, 0.003);
  for (int i = 0; i < 13; i++) {
    float fi = float(i);
    float seed = fi * 7.13 + floor(uSeed);
    vec2 c = vec2(hash11(seed) - 0.5, hash11(seed + 1.0) - 0.5) * vec2(1.9, 1.05);
    c += vec2(uT * 0.018 * (0.5 + hash11(seed + 2.0)), 0.015 * sin(uT * 0.1 + fi));
    c.x = mod(c.x + 1.1, 2.2) - 1.1;
    float kind = hash11(seed + 5.0);
    float sz = hash11(seed + 6.0);
    // what it is, and how far its light can reach
    float bound = kind < 0.22 ? 0.26 : kind < 0.33 ? 0.24 : kind < 0.43 ? 0.12 : kind < 0.52 ? 0.12 : kind < 0.63 ? 0.15 : kind < 0.73 ? 0.16 : kind < 0.9 ? 0.25 : 0.2;
    if (length(p - c) > bound + 0.05) continue;
    vec2 q = rot(hash11(seed + 3.0) * TAU + uT * 0.02 * (hash11(seed + 4.0) - 0.5)) * (p - c);
    float d;
    if (kind < 0.22) d = amoeba(q, 0.06 + 0.035 * sz, seed, 0.0);
    else if (kind < 0.33) d = amoeba(q, 0.055 + 0.025 * sz, seed, 1.0);
    else if (kind < 0.43) d = helio(q, 0.028 + 0.018 * sz, seed);
    else if (kind < 0.52) d = vase(q, 0.06 + 0.025 * sz, seed);
    else if (kind < 0.63) d = slipper(q, 0.09 + 0.04 * sz, seed);
    else if (kind < 0.73) d = euglena(q, 0.055 + 0.025 * sz, seed);
    else if (kind < 0.9) d = diatom(q, 0.12 + 0.11 * sz, seed);
    else d = radio(q, 0.05 + 0.03 * sz, seed);
    // darkfield: the edges and whatever is inside scatter the light; the body is nearly clear
    float edge = exp(-abs(d) / focus);
    float body = smoothstep(focus, -focus, d);
    vec3 tint = mix(vec3(0.72, 0.82, 0.36), vec3(1.0, 0.7, 0.32), hash11(seed + 8.0));
    if (kind > 0.63 && kind < 0.73) tint = mix(tint, vec3(0.45, 0.9, 0.4), 0.5); // euglena's green
    float lit = 0.8 + 0.4 * uHeat;
    col += tint * (edge * 0.9 + body * (0.05 + 0.32 * gIn) + gOut) * lit;
    // the hats glint the granules: soft specks, never pixels
    col += vec3(1.0, 0.95, 0.8) * body * specks(q * 120.0 + seed, seed + 9.0, 0.93 - 0.08 * uHats) * 0.5;
    if (kind > 0.63 && kind < 0.73) col += vec3(1.0, 0.25, 0.1) * body * soft(length(q - vec2(0.7 * (0.055 + 0.025 * sz), 0.0)) - 0.004, 0.002) * 0.9; // the eyespot
  }
  // motes drifting out of focus in the water, soft and faint
  vec2 mg = p * vec2(5.0, 5.0) + vec2(uT * 0.08, 0.0);
  vec2 mi = floor(mg), mf = fract(mg) - 0.5 - (hash22(mi) - 0.5) * 0.7;
  col += vec3(0.35, 0.4, 0.18) * exp(-dot(mf, mf) * 260.0) * step(0.55, hash21(mi + 3.0)) * 0.12;
  // the field stop
  col *= smoothstep(0.95, 0.35, length(p * vec2(0.75, 1.0)));
  return aces(col * 1.4);
}
`,
};
