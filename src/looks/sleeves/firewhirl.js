// Fire whirl (Underhead, "Whirlrain of Fire"; the sleeve is a plain yellow label, so the scene is the
// title): a column of fire twisting up out of a dark plain at night, embers spiralling round it, the
// ground lit orange beneath. The bass tightens the whirl and burns it hotter, each kick sends a surge of
// heat climbing the column, the hats throw embers, a build draws it taller and a drop opens it wide.
export default {
  name: "Fire Whirl",
  scale: 0.55,
  fs: /* glsl */ `
float fbm3s(vec3 p) { return 0.57 * noise3(p) + 0.29 * noise3(p * 2.03 + 7.3) + 0.14 * noise3(p * 4.1 + 3.1); }
vec3 blackbody(float t) {
  t = clamp(t, 0.0, 1.6);
  vec3 c = vec3(1.0, 0.18, 0.02) * smoothstep(0.0, 0.35, t);
  c = mix(c, vec3(1.0, 0.55, 0.08), smoothstep(0.3, 0.7, t));
  c = mix(c, vec3(1.0, 0.88, 0.45), smoothstep(0.65, 1.1, t));
  return mix(c, vec3(1.0, 0.97, 0.9), smoothstep(1.05, 1.6, t)) * t * 2.2;
}
// the whirl's fuel at a point: a twisting, narrowing column of turbulent flame
float whirl(vec3 p, out float heat) {
  float y = p.y;
  float H = 2.1 + 0.5 * uBuild + 0.4 * uDrop;
  // a thin column at the ground flaring as it climbs, swaying
  vec2 c = p.xz - vec2(0.12 * sin(y * 1.3 - uT * 0.7), 0.1 * cos(y * 1.1 - uT * 0.6)) * sat(y / H);
  float R = mix(0.13, 0.36, pow(sat(y / H), 0.8)) * (1.0 + 0.45 * uDrop) * (1.0 - 0.15 * uBass);
  // the twist turns vertical streaks of flame into helices round the column
  float tw = y * (3.4 + 2.0 * uBass) - uT * 4.0;
  vec2 cw = rot(tw) * c;
  float n = fbm3s(vec3(cw.x * 7.0, y * 0.9 - uT * 2.6, cw.y * 7.0));
  float ridge = 1.0 - abs(2.0 * fbm3s(vec3(cw.x * 5.0 + 3.0, y * 1.4 - uT * 3.0, cw.y * 5.0)) - 1.0);
  n = mix(n, ridge, 0.6);
  float r = length(c) + (n - 0.5) * 0.28 * (0.5 + y);
  float d = smoothstep(R, R * 0.45, r) * smoothstep(H + 0.4, H * 0.55, y) * smoothstep(-0.05, 0.12, y);
  d *= smoothstep(0.18, 0.48, n);
  // a surge of heat climbs the column on each kick
  float surge = exp(-pow((y - uBeat * H * 1.3) / 0.3, 2.0)) * uPunch;
  heat = d * (0.6 + 1.3 * n + 0.45 * uBass + 0.7 * surge) * (1.15 - 0.5 * sat(y / H));
  return d * (0.4 + 1.2 * n);
}
vec3 scene(vec2 p) {
  vec3 ro = vec3(0.0, 1.05, -2.9 / uZoom);
  vec3 rd = normalize(vec3(p.x, p.y + 0.05, 1.45));
  rd.yz = rot(-0.06) * rd.yz;
  float ca = uT * 0.08;
  ro.xz = rot(ca) * ro.xz;
  rd.xz = rot(ca) * rd.xz;
  vec3 col = vec3(0.0);
  float trans = 1.0;
  // march only through the cylinder the whirl lives in
  float b = dot(ro.xz, rd.xz), c = dot(ro.xz, ro.xz) - 0.75 * 0.75, a = dot(rd.xz, rd.xz);
  float disc = b * b - a * c;
  if (disc > 0.0) {
    float t0 = max(0.0, (-b - sqrt(disc)) / a), t1 = (-b + sqrt(disc)) / a;
    float dt = (t1 - t0) / 40.0;
    float t = t0 + dt * hash21(p * 913.0 + fract(uTime));
    for (int i = 0; i < 40; i++) {
      vec3 q = ro + rd * t;
      if (q.y > -0.05) {
        float heat;
        float d = whirl(q, heat);
        if (d > 0.01) {
          float k = d * dt * 7.0 * 1.4;
          col += trans * blackbody(heat) * k;
          trans *= exp(-k * 0.55);
          if (trans < 0.03) break;
        }
      }
      t += dt;
    }
  }
  // the plain: dark earth lit orange by the fire, fading into the night
  vec3 bg = mix(vec3(0.012, 0.01, 0.02), vec3(0.03, 0.02, 0.035), sat(rd.y * 3.0 + 0.5));
  if (rd.y < 0.0) {
    float tg = -ro.y / rd.y;
    vec3 g = ro + rd * tg;
    float r = length(g.xz);
    float lit = (0.5 + 0.6 * uBass + 0.4 * uPunch) / (1.0 + r * r * 3.0);
    float grain = 0.6 + 0.5 * fbm2(g.xz * 6.0);
    bg = vec3(0.02, 0.014, 0.012) * grain + vec3(1.0, 0.42, 0.1) * lit * grain * 0.55;
    bg *= exp(-tg * 0.08);
  }
  // embers: sparks spiralling up and out
  vec3 emb = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 g = p * (6.0 + fi * 3.0) + vec2(sin(uT * 0.6 + fi) * 0.8 + p.y * (1.5 + fi), -uT * (1.2 + 0.5 * fi));
    vec2 id = floor(g), f = fract(g) - 0.5;
    vec2 o = (hash22(id + fi * 7.1) - 0.5) * 0.6;
    float sp = smoothstep(0.06, 0.0, length(f - o)) * step(0.9 - 0.35 * uHats - 0.2 * uDrop, hash21(id + fi * 3.3));
    emb += vec3(1.0, 0.6, 0.2) * sp * (0.7 - 0.15 * fi) * smoothstep(0.9, 0.1, abs(p.x)) * smoothstep(-0.5, 0.0, p.y);
  }
  col = col + bg * trans + emb * 0.6;
  return aces(col * 0.9);
}
`,
};
