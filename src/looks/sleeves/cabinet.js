// Cabinet (Amanite FX, "Alfalfa"; the sleeve's collection of found things): a tray of curiosities seen
// from above under a single lamp: glass marbles, old coins, polished stones, brass bells, cowries, all
// resting in a bed of dark cloth. The lamp drifts across the tray a little every bar, the kick sets the
// glass glinting, the bass warms the light, the pads draw colour from the marbles.
export default {
  still: 1,
  name: "Cabinet",
  scale: 0.7,
  fs: /* glsl */ `
float gK;
vec2 gC;
float gFloor = 1.0; // 0 while marching: the cloth is met exactly
float objects(vec3 p) {
  vec2 g = p.xz * 3.4;
  vec2 id = floor(g);
  float d = gFloor > 0.5 ? p.y : 9.0; // the cloth (its folds are in the shading)
  gK = -1.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = id + vec2(float(i), float(j));
    vec2 o = (hash22(c) - 0.5) * 0.4 + 0.5;
    vec3 q = vec3((g.x - c.x - o.x) / 3.4, p.y, (g.y - c.y - o.y) / 3.4);
    float k = hash21(c + 11.0);
    float s;
    float r = 0.06 + 0.05 * hash21(c + 3.0);
    if (k < 0.3) s = length(q - vec3(0.0, r, 0.0)) - r;                                         // a marble
    else if (k < 0.5) { vec2 w = vec2(length(q.xz) - r * 1.1, abs(q.y - 0.012) - 0.01); s = min(max(w.x, w.y), 0.0) + length(max(w, 0.0)) - 0.004; } // a coin
    else if (k < 0.7) s = (length((q - vec3(0.0, r * 0.45, 0.0)) / vec3(1.3, 0.55, 1.0)) - r) * 0.55; // a flat stone
    else if (k < 0.85) { vec3 b = q - vec3(0.0, r * 0.9, 0.0); s = max(length(b) - r * 0.9, -b.y - r * 0.5); s = max(s, -(length(b + vec3(0.0, 0.03, 0.0)) - r * 0.75)); } // a bell, open below
    else s = (length((q - vec3(0.0, r * 0.4, 0.0)) / vec3(1.0, 0.5, 0.65)) - r) * 0.5;         // a cowrie
    if (s < d) { d = s; gK = k; gC = c; }
  }
  return d;
}
vec3 scene(vec2 p) {
  vec3 ro = vec3(0.3 * sin(uT * 0.02), 1.5 / uZoom, -0.5);
  vec3 ta = vec3(0.0, 0.0, 0.0);
  vec3 fw = normalize(ta - ro), rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw)), up = cross(fw, rt);
  vec3 rd = normalize(fw * 1.6 + p.x * rt + p.y * up);
  float t = 0.0, d;
  float tCloth = -ro.y / min(rd.y, -1e-3);
  t = (ro.y - 0.3) / max(-rd.y, 1e-3); // nothing stands taller than this
  gFloor = 0.0;
  for (int i = 0; i < 48; i++) {
    d = objects(ro + rd * t);
    if (d < 0.001) break;
    t += d * 0.9;
    if (t > tCloth) { t = tCloth; break; }
  }
  gFloor = 1.0;
  vec3 pos = ro + rd * t;
  vec2 e = vec2(0.0015, 0.0);
  vec3 n = normalize(vec3(objects(pos + e.xyy) - objects(pos - e.xyy), objects(pos + e.yxy) - objects(pos - e.yxy), objects(pos + e.yyx) - objects(pos - e.yyx)));
  objects(pos);
  float k = gK;
  vec2 c = gC;
  // the lamp drifts across the tray a step every bar
  float la = uBeats / 4.0 * 0.15 + uT * 0.02;
  vec3 lp = vec3(0.7 * sin(la), 1.2, 0.5 * cos(la * 0.7));
  vec3 L = normalize(lp - pos);
  float dl = length(lp - pos);
  float dif = max(dot(n, L), 0.0);
  // soft shadow from the lamp
  float sh = 1.0, st = 0.02;
  for (int i = 0; i < 14; i++) {
    float h = objects(pos + n * 0.002 + L * st);
    sh = min(sh, 10.0 * h / st);
    st += clamp(h, 0.02, 0.15);
    if (sh < 0.01 || st > 1.5) break;
  }
  sh = sat(sh);
  vec3 lampC = vec3(1.0, 0.82, 0.6) * (1.0 + 0.4 * uBass) / (dl * dl * 0.7);
  vec3 H = normalize(L - rd);
  float glint = 1.0 + 1.2 * uKick;
  vec3 col;
  if (k < 0.0) {
    // dark velvet
    float fold = fbm2(pos.xz * 6.0);
    col = vec3(0.07, 0.04, 0.05) * (0.3 + 0.7 * dif * sh) * lampC * (0.8 + 0.4 * noise2(pos.xz * 200.0)) * (0.75 + 0.5 * fold);
  } else {
    vec3 base;
    float sp = 30.0, ks = 0.4;
    if (k < 0.3) { base = hsv(hash21(c + 1.0) + uPad * 0.2, 0.7, 0.8); sp = 200.0; ks = 1.5; }
    else if (k < 0.5) { base = hash21(c) < 0.5 ? vec3(0.8, 0.6, 0.35) : vec3(0.7, 0.72, 0.75); sp = 60.0; ks = 0.9; base *= 0.7 + 0.3 * noise2(pos.xz * 90.0); }
    else if (k < 0.7) { base = mix(vec3(0.25, 0.22, 0.2), vec3(0.55, 0.45, 0.38), hash21(c + 4.0)) * (0.7 + 0.4 * fbm2(pos.xz * 40.0)); sp = 40.0; ks = 0.3; }
    else if (k < 0.85) { base = vec3(0.75, 0.55, 0.25); sp = 80.0; ks = 1.0; }
    else { base = vec3(0.92, 0.86, 0.75) * (0.85 + 0.15 * sin(pos.x * 300.0)); sp = 90.0; ks = 0.6; }
    float spec = pow(max(dot(n, H), 0.0), sp) * ks * glint;
    col = base * (0.06 + dif * sh) * lampC + lampC * spec * sh;
    if (k < 0.3) col += base * 0.35 * pow(max(dot(-rd, n), 0.0), 2.0) * lampC * 0.4; // light inside the glass
  }
  col *= exp(-0.3 * length(pos.xz));
  return aces(col * 1.1);
}
`,
};
