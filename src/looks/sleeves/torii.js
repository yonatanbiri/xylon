// Torii (Charm, "Spiritual Chaos"): a path of gates running into the night, each gate's two pillars and
// double beam lit from within in ultraviolet, cyan light pooling on the wet stone path between them, mist
// on the ground. You walk through one gate each beat, the kick brightens the gate as you pass under it,
// the bass breathes the mist, a breakdown slows the walk to a stroll, a drop floods the path with cyan.
export default {
  name: "Torii",
  scale: 0.85,
  fs: /* glsl */ `
float box(vec3 p, vec3 b) { vec3 d = abs(p) - b; return min(max(d.x, max(d.y, d.z)), 0.0) + length(max(d, 0.0)); }
float gGate;
float gate(vec3 p) {
  p.x = abs(p.x);
  float d = box(p - vec3(0.62, 0.8, 0.0), vec3(0.055, 0.8, 0.055));              // the pillars
  d = min(d, box(p - vec3(0.0, 1.62, 0.0), vec3(0.95 + 0.06 * p.y, 0.05, 0.07))); // the top beam, sweeping up at its ends
  d = min(d, box(p - vec3(0.0, 1.38, 0.0), vec3(0.78, 0.035, 0.045)));           // the tie beam
  d = min(d, box(p - vec3(0.0, 1.5, 0.0), vec3(0.04, 0.1, 0.03)));               // the strut between
  return d;
}
float bendX(float z) { return 1.3 * sin(z * 0.11); }
float map(vec3 p) {
  p.x -= bendX(p.z);
  float sp = 1.6;
  float k = floor(p.z / sp + 0.5);
  vec3 q = p;
  q.z -= k * sp;
  // the top beam curves up toward its tips
  q.y -= 0.05 * q.x * q.x * step(1.5, q.y);
  gGate = k;
  float g = gate(q);
  return min(g, p.y + 0.0);
}
vec3 scene(vec2 p) {
  float walk = uBeats * 1.6;
  vec3 ro = vec3(0.0, 0.55, walk - 0.8);
  ro.x = bendX(ro.z) + 0.25;
  vec3 rd = normalize(vec3(p.x, p.y + 0.12, 1.1 / uZoom));
  // look along the path ahead as it bends away
  float yaw = atan(bendX(ro.z + 3.0) - ro.x, 3.0);
  rd.xz = rot(-yaw + 0.04 * sin(uT * 0.1)) * rd.xz;
  float t = 0.0, d;
  vec3 glow = vec3(0.0);
  for (int i = 0; i < 90; i++) {
    vec3 q = ro + rd * t;
    d = map(q);
    float bx = q.x - bendX(q.z);
    float g = gate(vec3(bx, q.y - 0.05 * bx * bx * step(1.5, q.y), q.z - floor(q.z / 1.6 + 0.5) * 1.6));
    // each gate glows ultraviolet, the one you pass under brightest
    float passing = exp(-pow((floor(q.z / 1.6 + 0.5) * 1.6 - ro.z - 0.8) / 1.2, 2.0));
    glow += vec3(0.55, 0.15, 1.0) * exp(-g * 24.0) * 0.022 * (0.7 + 1.2 * uKick * passing + 0.3 * uHeat) / (1.0 + t * 0.2);
    if (d < 0.001 || t > 30.0) break;
    t += d * 0.8;
  }
  vec3 col = vec3(0.005, 0.0, 0.02);
  if (t < 30.0) {
    vec3 pos = ro + rd * t;
    if (pos.y < 0.002) {
      // the wet stone path: dark, mirroring the gates' glow, cyan light pooling down its middle
      vec2 st = pos.xz * 3.0;
      float slab = smoothstep(0.02, 0.06, abs(fract(st.x) - 0.5)) * smoothstep(0.02, 0.06, abs(fract(st.y + 0.5 * floor(st.x)) - 0.5));
      float wet = 0.5 + 0.5 * noise2(pos.xz * 4.0);
      col = vec3(0.02, 0.02, 0.03) * (0.6 + 0.4 * slab);
      float px = pos.x - bendX(pos.z);
      float pool = exp(-px * px * 2.0) * (0.45 + 0.7 * uDrop + 0.2 * uPad);
      col += vec3(0.0, 0.85, 1.0) * pool * wet * 0.35 * (0.6 + 0.4 * slab);
      // the gates mirrored in the wet stone
      vec3 rr = reflect(rd, vec3(0.0, 1.0, 0.0));
      float rt = 0.02;
      vec3 rg = vec3(0.0);
      for (int j = 0; j < 30; j++) {
        vec3 q = pos + rr * rt;
        float g = gate(vec3(q.x - bendX(q.z), q.y, q.z - floor(q.z / 1.6 + 0.5) * 1.6));
        rg += vec3(0.55, 0.15, 1.0) * exp(-g * 30.0) * 0.02;
        rt += max(g * 0.8, 0.03);
        if (rt > 6.0) break;
      }
      col += rg * wet * 0.4;
    } else {
      vec2 e = vec2(0.002, 0.0);
      vec3 n = normalize(vec3(map(pos + e.xyy) - map(pos - e.xyy), map(pos + e.yxy) - map(pos - e.yxy), map(pos + e.yyx) - map(pos - e.yyx)));
      // the gate's lacquer: lit violet from within its edges, cyan from the path below
      col = vec3(0.35, 0.08, 0.7) * (0.25 + 0.5 * pow(1.0 - abs(dot(n, rd)), 2.0)) + vec3(0.0, 0.6, 0.8) * max(-n.y, 0.0) * 0.4;
    }
    col *= exp(-t * 0.06);
  }
  col += glow;
  // mist on the ground, breathing with the bass
  float mist = fbm2(vec2(p.x * 3.0 + uT * 0.05, p.y * 6.0)) * smoothstep(0.1, -0.35, p.y);
  col += vec3(0.25, 0.4, 0.6) * mist * (0.12 + 0.12 * uBass);
  return aces(col * 1.2);
}
`,
};
