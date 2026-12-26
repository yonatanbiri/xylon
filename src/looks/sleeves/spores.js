// Spores (Kundalini, "Cow Den"; the sleeve's magic plants): a grove of mushrooms at night, their caps
// in candy colours and their gills glowing from beneath, moss on the ground, spores drifting up through
// the dark. The gills breathe with the kick, the bass sways the grove, the hats lift the spores, the pads
// turn the colours, a drop sets every cap aglow.
export default {
  still: 1,
  name: "Spores",
  scale: 0.8,
  fs: /* glsl */ `
float gId;
vec3 gCell;
float gFloor = 1.0; // 0 while marching: the floor is met exactly, not marched toward
float shroom(vec3 p, vec2 id, out float part) {
  float h = 0.45 + 0.6 * hash21(id + 1.3);
  float r = 0.22 + 0.2 * hash21(id + 2.7);
  vec2 o = (hash22(id + 5.1) - 0.5) * 0.5;
  p.xz -= o;
  // sway: bent a little from the root, more with the bass
  float sway = (0.05 + 0.08 * uBass) * sin(uT * 1.1 + hash21(id) * 6.0);
  p.x -= sway * p.y * p.y;
  float y = p.y;
  float rs = 0.05 + 0.04 * hash21(id + 9.0);
  float stem = max(length(p.xz) - rs * (1.15 - 0.35 * sat(y / h)), abs(y - h * 0.5) - h * 0.5);
  vec3 c = p - vec3(0.0, h, 0.0);
  float cap = length(c / vec3(r, r * 0.55, r)) - 1.0;
  cap *= min(r * 0.55, r);
  cap = max(cap, -(c.y + r * 0.06));
  part = cap < stem ? 1.0 : 0.0;
  return min(stem, cap);
}
float map(vec3 p) {
  gId = -1.0;
  vec2 id = floor(p.xz / 1.1);
  float d = gFloor > 0.5 ? p.y : 9.0;
  float part;
  for (int j = 0; j <= 1; j++) for (int i = 0; i <= 1; i++) {
    vec2 c = id + vec2(float(i), float(j)) - 0.5 + step(0.5, fract(p.xz / 1.1)) - 0.5;
    c = floor(c + 0.5);
    if (hash21(c + 4.4) < 0.25 || abs(c.x) < 0.5) continue; // column 0 is the path we walk down
    vec3 q = p;
    q.xz -= (c + 0.5) * 1.1;
    float s = shroom(q, c, part);
    if (s < d) { d = s; gId = part; gCell = vec3(c, 0.0); }
  }
  return d;
}
vec3 scene(vec2 p) {
  float t = uT * 0.25;
  vec3 ro = vec3(0.55 + 0.12 * sin(t * 0.3), 0.5 + 0.05 * sin(t), -2.0 + t * 1.2);
  vec3 rd = normalize(vec3(p.x, p.y - 0.1, 1.2 / uZoom));
  rd.xz = rot(0.25 * sin(t * 0.4)) * rd.xz;
  float tt = 0.0;
  float d = 1.0;
  gId = -1.0;
  float tFloor = rd.y < 0.0 ? -ro.y / rd.y : 99.0;
  gFloor = 0.0;
  for (int i = 0; i < 64; i++) {
    vec3 q = ro + rd * tt;
    if (q.y > 1.4 && rd.y > 0.0) { tt = 99.0; break; } // above the caps, only night
    d = map(q);
    if (d < 0.0015 * tt) break;
    tt += d * 0.85;
    if (tt > min(tFloor, 9.0)) { tt = tFloor; break; }
  }
  gFloor = 1.0;
  vec3 col = vec3(0.005, 0.004, 0.012);
  vec3 glowAcc = vec3(0.0);
  if (tt < 9.0) {
    vec3 pos = ro + rd * tt;
    vec2 e = vec2(0.002, 0.0);
    vec3 n = normalize(vec3(map(pos + e.xyy) - map(pos - e.xyy), map(pos + e.yxy) - map(pos - e.yxy), map(pos + e.yyx) - map(pos - e.yyx)));
    float id = gId;
    vec2 cell = gCell.xy;
    float hue = hash21(cell + 8.8) + uPad * 0.2 + floor(uSeed) * 0.13;
    vec3 capC = hsv(hue, 0.75, 0.9);
    float h = 0.45 + 0.6 * hash21(cell + 1.3);
    vec3 lc = pos;
    lc.xz -= (cell + 0.5) * 1.1 + (hash22(cell + 5.1) - 0.5) * 0.5;
    float under = smoothstep(0.02, -0.06, n.y) * id; // the cap's underside: the gills
    float gills = 0.5 + 0.5 * sin(atan(lc.z, lc.x) * 48.0);
    float breathe = 0.55 + 0.6 * uKick + 0.35 * uDrop + 0.2 * uHeat;
    vec3 base;
    if (id > 0.5) {
      float spots = smoothstep(0.75, 0.8, noise2(lc.xz * 18.0 + cell * 7.0)) * smoothstep(0.0, 0.3, n.y);
      base = mix(capC, vec3(1.0, 0.95, 0.85), spots);
    } else if (id > -0.5) base = vec3(0.85, 0.8, 0.7);
    else base = mix(vec3(0.03, 0.06, 0.03), vec3(0.08, 0.12, 0.05), fbm2(pos.xz * 6.0));
    vec3 L = normalize(vec3(0.3, 0.8, -0.4));
    float dif = max(dot(n, L), 0.0) * 0.25;
    col = base * (0.04 + dif);
    col += hsv(hue + 0.1, 0.8, 1.0) * under * (0.35 + 0.65 * gills) * breathe * 1.4;
    // the cap's rim and the stem catch the glow from beneath
    if (id > -0.5 && id < 0.5) col += hsv(hue + 0.1, 0.7, 1.0) * smoothstep(h * 0.3, h, lc.y) * 0.22 * breathe;
    // the ground lit by the gills around it
    if (id < -0.5) col += hsv(hue, 0.7, 1.0) * 0.06 * breathe / (1.0 + 6.0 * dot(lc.xz, lc.xz));
    col = mix(col, vec3(0.01, 0.008, 0.02), sat(tt / 9.0));
  }
  // spores drifting up, lit by the gills
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    vec2 g = p * (14.0 + fk * 10.0) + vec2(sin(uT * 0.3 + fk) * 2.0, -uT * (0.6 + 0.3 * fk));
    vec2 id = floor(g), f = fract(g) - 0.5;
    vec2 o = (hash22(id + fk) - 0.5) * 0.7;
    float sp = smoothstep(0.12, 0.0, length(f - o)) * step(0.95 - 0.12 * uHats - 0.08 * uDrop, hash21(id + 2.0 + fk));
    col += hsv(hash21(id) + uPad * 0.2, 0.6, 1.0) * sp * 0.4 * smoothstep(0.35, -0.1, p.y);
  }
  return aces(col * 1.2);
}
`,
};
