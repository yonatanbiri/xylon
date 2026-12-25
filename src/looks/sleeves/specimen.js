import { PRELUDE } from "../sleeves.js";
import { buildSerpent } from "./serpent.js";

// Specimen (Xervana, "Specimen"; the sleeve's olive microscope world): a drop of pond water under a
// darkfield microscope, full of life: amoebae reaching out lobed pseudopods with granules streaming
// inside them, flat fan-shaped amoebae, sun animalcules with fine radiating spines, vase-shelled amoebae,
// slipper ciliates fringed with beating cilia, euglenas whipping a flagellum, glassy diatoms and spiny
// radiolarians, pale glass in olive and amber against the black, their rims thin and without glow.
// The story: one tiny cell alone in the dark divides and divides; the others gather round; more cells swim in
// and join; and by the end they have become a creature, a feathered serpent of living cells (serpent.js).
// On the music: it moves the creatures, never the picture. Each swims its own long curving way, steering
// slowly and keeping clear of the others; the music sets the pace, eased over a couple of seconds so nothing
// jumps: the bass carries the amoebas, the melody the swimmers, the hats the smallest. Their limbs, cilia and
// insides move with the way they have travelled. Edges are at least a pixel wide and thin, with little glow.
const KINDS = [0.1, 0.8, 0.28, 0.68, 0.38, 0.12, 0.58, 0.95, 0.15, 0.48, 0.68, 0.3, 0.38, 0.05]; // see scene()
const N = KINDS.length;
const slow = (x, k) => Math.sin(x * 0.61 + k * 2.4) + Math.sin(x * 0.37 + k * 5.1) + 0.5 * Math.sin(x * 1.13 + k * 1.3);

// the swim: positions, headings and how far each has gone, worked out here and handed to the shader
function swim(own, U, sec, state) {
  const w = U.uRes.value.x, h = U.uRes.value.y, m = Math.min(w, h) || 1;
  const hx = w / m / 2 + 0.24, hy = h / m / 2 + 0.24; // they leave and return beyond the edges
  if (!state.all) {
    state.pace = [0.4, 0.4, 0.4];
    state.all = KINDS.map((kind, i) => {
      const u = (i * 0.618 + 0.21) % 1, v = (i * 0.7549 + 0.4) % 1;
      const a = (i * 2.399) % (Math.PI * 2);
      return { kind, x: (u - 0.5) * 2 * (hx - 0.2), y: (v - 0.5) * 2 * (hy - 0.2), a, turn: 0, spin: a, way: i * 3.7, size: (i * 0.381 + 0.3) % 1, seed: i * 7.13 + 1.7, tint: (i * 0.47) % 1 };
    });
  }
  const live = U.uLive.value, prog = U.uProg.value;
  const ease = (i, goal) => (state.pace[i] += (goal - state.pace[i]) * Math.min(1, sec / 1.8));
  const heat = U.uHeat.value;
  const pace = [ease(0, 0.35 + 1.5 * U.uBass.value + 0.4 * heat), ease(1, 0.35 + 1.7 * U.uLead.value + 0.6 * heat), ease(2, 0.35 + 1.5 * U.uHats.value + 0.5 * heat)];
  const flow = (0.15 + 0.85 * live) * U.uMotion.value * (1 - 0.35 * U.uCalm.value);
  state.all.forEach((c, i) => {
    const k = c.kind;
    const crawl = k < 0.33, swimmer = k > 0.52 && k < 0.73;
    const go = (crawl ? pace[0] : swimmer ? pace[1] : pace[2]) * flow;
    const speed = (crawl ? 0.019 : swimmer ? 0.045 : 0.014) * go;
    // steer: a slow wander, and gently away from whoever is near
    let push = 0;
    for (const o of state.all) {
      if (o === c) continue;
      const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy);
      if (d > 0.36 || d < 1e-4) continue;
      const side = Math.sin(Math.atan2(dy, dx) - c.a);
      const near = 1 - d / 0.36;
      push -= (side >= 0 ? 1 : -1) * near * 1.1;
      c.x -= (dx / d) * near * near * 0.05 * sec * go; // and drift apart
      c.y -= (dy / d) * near * near * 0.05 * sec * go;
    }
    // they pass round the growing ball, then turn in to it
    const r1 = Math.hypot(c.x, c.y) || 1, inward = Math.sin(Math.atan2(-c.y, -c.x) - c.a);
    push += inward * (prog > 0.36 ? 1.4 : -1.1 * Math.max(0, 1 - r1 / 0.45));
    const goal = 0.16 * slow(c.way * 0.5, i) + push * 0.5;
    c.turn += (goal - c.turn) * Math.min(1, sec / 1.5);
    c.a += c.turn * sec * go * (swimmer ? 0.8 : 0.5);
    c.spin += 0.05 * Math.sin(i * 3.3 + 1) * sec * go;
    c.x += Math.cos(c.a) * speed * sec;
    c.y += Math.sin(c.a) * speed * sec;
    c.way += sec * go;
    if (c.x > hx) c.x -= 2 * hx; else if (c.x < -hx) c.x += 2 * hx;
    if (c.y > hy) c.y -= 2 * hy; else if (c.y < -hy) c.y += 2 * hy;
    const along = k > 0.43 && k < 0.9; // long ones point the way they swim; round ones only turn slowly
    own.uC.value[i].set(c.x, c.y, along ? c.a : c.spin, c.way);
    // the others come into the drop one by one, keep to its edges, and are gone into the body as it forms
    const from = 0.1 + 0.021 * i, r0 = Math.hypot(c.x, c.y);
    own.uV.value[i] = Math.max(0, Math.min(1, (prog - from) / 0.05)) * Math.max(0, Math.min(1, (0.56 - prog) / 0.1)) * Math.max(0, Math.min(1, (r0 - 0.16) / 0.12));
    own.uK.value[i].set(k, c.size, c.seed, c.tint);
  });
}

export default {
  name: "Specimen",
  scale: 1.35,
  uniforms: {
    uC: (THREE) => Array.from({ length: N }, () => new THREE.Vector4()),
    uK: (THREE) => Array.from({ length: N }, () => new THREE.Vector4()),
    uV: () => new Array(N).fill(0),
  },
  build(THREE, scene, U, state) {
    state.serpent = buildSerpent(THREE, scene, U, PRELUDE);
  },
  frame(own, U, L, sec, state) {
    swim(own, U, sec, state);
    state.serpent(sec);
  },
  fs: /* glsl */ `
uniform float uV[${N}];               // how much of it is there
uniform vec4 uC[${N}], uK[${N}]; // where (x, y, heading, way gone); what (kind, size, seed, tint)
float gWay;   // how far this one has swum: its body moves with it
float gIn;    // inside detail (granules, nucleus, ribs): scatters light in the body
float gOut;   // light outside the body (cilia, spines, flagella)
float gPx;    // one pixel
float gSkin;  // no need to look at the insides farther out than this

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
// living jelly: folds and veils drifting through it, bubbles of every size pressed together, never a pattern
float jelly(vec2 q, float seed) {
  vec2 s = q * 1.5 + seed * 3.7;
  vec2 w = 0.2 * vec2(sin(s.y * 2.6 + 1.8 * sin(s.x * 1.7 + gWay * 0.13)), sin(s.x * 2.9 + 1.6 * sin(s.y * 2.1 - gWay * 0.11) + 2.0))
         + 0.13 * vec2(sin(s.x * 4.3 - s.y * 2.2 + gWay * 0.1), sin(s.y * 4.7 + s.x * 1.9 - gWay * 0.12));
  float a = noise3(vec3(q * 2.3 + w * 2.4 + seed, gWay * 0.09));
  float b = noise3(vec3(q * 4.9 + w * 4.2 + seed * 2.0, gWay * 0.13 + 7.0));
  float fold = pow(1.0 - abs(2.0 * a - 1.0), 5.0) * 0.6 + pow(1.0 - abs(2.0 * b - 1.0), 6.0) * 0.3;
  return fold + 0.35 * a * b;
}
// a round-bodied cell's nucleus and two or three soft vacuoles
float organs(vec2 q, float seed) {
  vec2 n = q - 0.22 * vec2(cos(seed), sin(seed));
  float nd = length(n * vec2(1.0, 1.2)) - 0.24 - 0.03 * noise2(n * 5.0 + seed);
  float s = smoothstep(0.05, -0.08, nd) * 0.35 + soft(nd, 0.03) * 0.45;
  for (int i = 0; i < 3; i++) {
    float fi = float(i), a = seed * 1.7 + fi * 2.3 + 0.05 * gWay;
    float vr = 0.08 + 0.06 * hash11(seed + fi * 3.0) + 0.02 * sin(gWay * 0.4 + fi * 2.0);
    s += soft(length(q - (0.5 + 0.1 * sin(fi + seed)) * vec2(cos(a), sin(a))) - vr, 0.025) * 0.35;
  }
  return s;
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
  vec2 dr2 = q / max(l, 1e-4); // round the body by direction, so its outline has no seam
  gOut = 0.0;
  if (l > R * 2.45) return 1.0;
  float r = 0.0;
  float bend = 0.0; // how fast the outline runs outward as we go round it
  float n = 3.0 + floor(hash11(seed + 0.5) * 3.0);
  for (int j = 0; j < 5; j++) {
    float fj = float(j);
    if (fj >= n) break;
    float th = hash11(seed + fj * 3.1) * TAU + 0.3 * sin(gWay * 0.11 + fj);
    float grow = 0.5 - 0.5 * cos(gWay * 0.23 + seed * 3.0 + fj * 2.1);
    float L = R * (0.35 + 1.0 * hash11(seed + fj * 5.3)) * grow * (1.0 - 0.6 * flt);
    float w = mix(0.22 + 0.12 * hash11(seed + fj * 7.7), 0.9, flt);
    float wd = L * wedge(a, th, w);
    r += wd;
    bend -= 2.0 * wd * angd(a, th) / (w * w);
  }
  if (l > r + R * (1.03 + 0.86 * flt) + gSkin * 3.0) return 1.0; // well outside, whatever its outline does
  r += R * (0.8 + 0.16 * noise3(vec3(dr2 * 1.1 + seed, gWay * 0.16)) + 0.06 * noise3(vec3(dr2 * 3.0 + seed, gWay * 0.22)));
  // a flat amoeba: one broad fan of membrane, ruffled at its edge
  r += flt * R * (0.6 + 0.25 * noise3(vec3(dr2 * 4.0 + seed, gWay * 0.3))) * wedge(a, seed, 1.1);
  float d = (l - r) / sqrt(1.0 + pow(bend / max(l, R * 0.3), 2.0));
  // inside: granules flowing toward the reaching side, the nucleus, the vacuole
  vec2 nc = vec2(cos(seed), sin(seed)) * R * 0.25;
  float nd = length((q - nc) * vec2(1.0, 1.25)) - R * 0.2;
  vec2 vc = vec2(cos(seed + 2.5), sin(seed + 2.5)) * R * 0.45;
  float fill = 0.5 + 0.5 * sin(gWay * 0.5 + seed);
  float vd = length(q - vc) - R * (0.05 + 0.1 * fill * fill);
  if (d < gSkin) gIn = (jelly(q / R, seed) * 0.95 + granules(q / R, 13.0, seed, vec2(gWay * 0.12, gWay * 0.05)) * 0.28) * smoothstep(0.0, -R * 0.2, d)
      + soft(nd, R * 0.03) * 0.9 + smoothstep(R * 0.02, -R * 0.02, nd) * 0.35
      + soft(vd, R * 0.02) * 0.6;
  gOut = 0.0;
  return d;
}

// a sun animalcule: a frothy round body, fine stiff spines all round
float helio(vec2 q, float R, float seed) {
  float l = length(q), a = atan(q.y, q.x);
  gOut = 0.0;
  if (l > R * 3.0) return 1.0;
  float body = l - R * (1.0 + 0.05 * noise3(vec3(q / max(l, 1e-4) * 2.6 + seed, gWay * 0.15)));
  float N = 30.0;
  a += 0.02 * sin(gWay * 0.3 + l / R);
  float k = floor(a / TAU * N + 0.5);
  float ak = (k + 0.3 * (hash11(k + seed) - 0.5)) * TAU / N;
  float len = R * (1.2 + 0.8 * hash11(k * 1.3 + seed));
  float along = l - R;
  float sd = abs(l * sin(a - ak)) - 0.0007 * (1.0 - along / len);
  float spine = along > 0.0 && along < len ? soft(sd, gPx * 0.8) * (1.0 - along / len) : 0.0;
  gOut = spine * 0.75;
  if (body < gSkin) gIn = jelly(q / R * 1.15, seed) * 1.25 + organs(q / R, seed) * 0.9 + 0.1;
  return body;
}

// a vase-shelled amoeba: a shell of fine grains with a neck, pseudopods out of its mouth
float vase(vec2 q, float L, float seed) {
  float x = q.x / L;
  float w = L * (0.42 * sqrt(max(0.0, 1.0 - pow((x + 0.15) / 0.85, 2.0))) + 0.12 * smoothstep(0.4, 0.95, x));
  float d = spindle(q - vec2(-L * 0.025, 0.0), L * 0.975, w);
  d = max(d, -(length(q - vec2(L * 0.95, 0.0)) - L * 0.1)); // the mouth
  d += L * 0.02 * (noise2(q / L * 26.0 + seed) - 0.5);       // the grains of its shell
  float grow = 0.5 - 0.5 * cos(gWay * 0.23 + seed);
  vec2 m = q - vec2(L * 0.95, 0.0);
  float pa = atan(m.y, m.x);
  float pr = L * (0.05 + (0.5 * wedge(pa, 0.35, 0.18) + 0.38 * wedge(pa, -0.3, 0.16)) * grow);
  float pod = (length(m) - pr) * 0.7;
  if (d < gSkin) gIn = jelly(q / L * 2.2, seed) * 0.9 + 0.2;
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
  float hair = 0.5 + 0.5 * sin(ang * 110.0 - gWay * 5.0 + x * 3.0);
  float band = smoothstep(L * 0.04, 0.0, d) * smoothstep(-gPx, gPx, d);
  float fine = 110.0 / (TAU * L * 0.3) * gPx * TAU; // the hairs' phase change across one pixel
  gOut = band * mix(hair, 0.5, smoothstep(0.6, 1.6, fine)) * 0.55;
  if (d < gSkin) gIn = jelly(q / L * 2.0, seed) * 0.9 + soft(length((q - vec2(-0.1 * L, 0.0)) * vec2(1.0, 1.6)) - L * 0.12, L * 0.02) * 0.6;
  return d;
}

// a euglena: a green spindle with a red eyespot, its flagellum whipping ahead of it
float euglena(vec2 q, float L, float seed) {
  float x = q.x / L;
  float w = L * 0.2 * pow(max(0.0, 1.0 - x * x), 0.8) * (1.0 + 0.1 * sin(gWay * 0.9 + seed));
  float d = spindle(q, L, w);
  float fx = q.x - L;
  float wave = L * 0.08 * sin(fx / L * 9.0 - gWay * 2.6) * smoothstep(0.0, 0.3 * L, fx);
  float fl = fx > 0.0 && fx < L * 1.2 ? soft(abs(q.y - wave) - 0.0006, gPx * 0.8) * (1.0 - fx / (L * 1.2)) : 0.0;
  gOut = fl * 0.8;
  if (d < gSkin) gIn = jelly(q / L * 2.4, seed) * 0.8 + 0.2;
  return d;
}

// a pennate diatom: a long pointed boat of glass with a midrib and fine ribs across it
float diatom(vec2 q, float len, float seed) {
  gOut = 0.0;
  if (abs(q.y) > 0.17 * len + gSkin * 3.0) return 1.0;
  float x = q.x / len;
  float w = 0.17 * len * pow(max(0.0, 1.0 - x * x), 0.7);
  float d = spindle(q, len, w);
  float u = q.y / max(w, 1e-4);
  float k = 70.0 / len;
  float fine = k * gPx;
  float rib = mix(0.5 + 0.5 * cos(q.x * k + seed), 0.5, smoothstep(0.6, 1.6, fine)) * smoothstep(0.12, 0.25, abs(u));
  if (d < gSkin) gIn = max(rib, smoothstep(0.08, 0.0, abs(u)) * 0.8);
  gOut = 0.0;
  return d;
}

// a radiolarian: a round body of clear jelly with long spines
float radio(vec2 q, float r, float seed) {
  float l = length(q), a = atan(q.y, q.x);
  float ak = floor((a - seed) / TAU * 12.0 + 0.5) * TAU / 12.0 + seed, along = l - r * 0.98;
  float len = r * (1.0 + 0.35 * hash11(floor((a - seed) / TAU * 12.0 + 0.5) + 20.0 * step(PI, a - seed) + seed));
  float skin = l - r * (0.96 + 0.08 * noise3(vec3(q / max(l, 1e-4) * 2.0 + seed, gWay * 0.13)));
  float d = skin;
  float half_ = r * 0.035 * max(0.0, 1.0 - along / len); // a glassy needle, thick at its foot
  float nd = abs(l * sin(a - ak));
  if (d < gSkin) gIn = (jelly(q / r, seed) * 1.2 + organs(q / r, seed)) * smoothstep(r * 0.02, -r * 0.08, skin) + 0.08;
  gOut = along > 0.0 && along < len ? (soft(nd - half_, gPx) * 0.6 + smoothstep(half_ + gPx, half_ - gPx, nd) * 0.22) * smoothstep(1.0, 0.7, along / len) : 0.0;
  return d;
}

vec3 scene(vec2 p) {
  p /= uZoom;
  gPx = 1.0 / min(uRes.x, uRes.y) / uZoom;
  float line = max(0.0011, gPx * 1.1); // the membrane: a thin bright line, with only a breath of glow
  gSkin = line * 1.5;
  vec3 col = vec3(0.004, 0.006, 0.003);
  for (int i = 0; i < ${N}; i++) {
    vec2 c = uC[i].xy;
    if (uV[i] < 0.01) continue;
    gWay = uC[i].w;
    float kind = uK[i].x, sz = uK[i].y, seed = uK[i].z;
    // what it is, and how far its light can reach
    float bound = kind < 0.22 ? 0.27 : kind < 0.33 ? 0.25 : kind < 0.43 ? 0.14 : kind < 0.52 ? 0.16 : kind < 0.63 ? 0.15 : kind < 0.73 ? 0.16 : kind < 0.9 ? 0.25 : 0.2;
    float far = length(p - c);
    if (far > bound) continue;
    float whole = smoothstep(bound, bound * 0.86, far); // its light is gone before we stop looking: never a cut
    vec2 q = rot(uC[i].z) * (p - c);
    gIn = 0.0;
    float d;
    if (kind < 0.22) d = amoeba(q, 0.06 + 0.035 * sz, seed, 0.0);
    else if (kind < 0.33) d = amoeba(q, 0.055 + 0.025 * sz, seed, 1.0);
    else if (kind < 0.43) d = helio(q, 0.028 + 0.018 * sz, seed);
    else if (kind < 0.52) d = vase(q, 0.06 + 0.025 * sz, seed);
    else if (kind < 0.63) d = slipper(q, 0.09 + 0.04 * sz, seed);
    else if (kind < 0.73) d = euglena(q, 0.055 + 0.025 * sz, seed);
    else if (kind < 0.9) d = diatom(q, 0.12 + 0.11 * sz, seed);
    else d = radio(q, 0.05 + 0.03 * sz, seed);
    if (d > 0.9) continue;
    // darkfield: the edges and whatever is inside scatter the light; the body is nearly clear
    float edge = exp(-d * d / (line * line)) ;
    float body = smoothstep(line, -line, d);
    vec3 tint = mix(vec3(0.55, 0.66, 0.46), vec3(0.74, 0.62, 0.42), uK[i].w);
    if (kind > 0.63 && kind < 0.73) tint = mix(tint, vec3(0.4, 0.68, 0.38), 0.5); // euglena's green
    col += tint * (edge * 0.34 + body * (0.02 + 0.2 * gIn) + gOut * 0.5) * whole * uV[i];
    // the hats glint the granules: soft specks, never pixels
    if (body > 0.0) col += vec3(1.0, 0.95, 0.8) * body * specks(q * 120.0 + seed, seed + 9.0, 0.93 - 0.08 * uHats) * 0.1 * uV[i];
    if (kind > 0.63 && kind < 0.73) col += vec3(1.0, 0.25, 0.1) * body * soft(length(q - vec2(0.7 * (0.055 + 0.025 * sz), 0.0)) - 0.004, 0.002) * 0.4 * uV[i]; // the eyespot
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
