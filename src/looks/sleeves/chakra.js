// Chakra (Martin Cooper, "Polivoks"; the sleeve's meditating figure seen as heat): a figure seated in
// meditation, its body made of slow molten light in heat colours, the warmth gathering at seven points up
// the spine as the music builds, a soft glow of heat around it, the cool field behind flowing like a lava
// lamp. The kick beats at the heart, the build climbs the spine, the pads move the field, a drop opens
// the crown.
export default {
  name: "Chakra",
  scale: 0.85,
  fs: /* glsl */ `
float ell(vec3 p, vec3 r) { float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / k1; }
float cap(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
float body(vec3 p) {
  p.x = abs(p.x);
  float d = ell(p - vec3(0.0, 0.62, 0.0), vec3(0.11, 0.135, 0.12)); // head
  d = smin(d, cap(p, vec3(0.0, 0.42, 0.0), vec3(0.0, 0.52, 0.0), 0.045), 0.04); // neck
  d = smin(d, ell(p - vec3(0.0, 0.22, 0.0), vec3(0.2, 0.26, 0.13)), 0.08); // torso
  d = smin(d, cap(p, vec3(0.17, 0.4, 0.0), vec3(0.24, 0.16, 0.04), 0.05), 0.05); // upper arm
  d = smin(d, cap(p, vec3(0.24, 0.16, 0.04), vec3(0.06, -0.02, 0.12), 0.045), 0.04); // forearm to the lap
  d = smin(d, ell(p - vec3(0.0, -0.06, 0.06), vec3(0.42, 0.1, 0.24)), 0.08); // crossed legs
  d = smin(d, ell(p - vec3(0.2, -0.04, 0.2), vec3(0.14, 0.07, 0.1)), 0.05); // knees and feet
  return d;
}
vec3 heat(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = mix(vec3(0.05, 0.0, 0.35), vec3(0.75, 0.0, 0.55), smoothstep(0.0, 0.25, t));
  c = mix(c, vec3(1.0, 0.1, 0.05), smoothstep(0.2, 0.45, t));
  c = mix(c, vec3(1.0, 0.6, 0.0), smoothstep(0.45, 0.7, t));
  return mix(c, vec3(1.0, 1.0, 0.75), smoothstep(0.75, 1.0, t));
}
vec3 scene(vec2 p) {
  vec3 ro = vec3(0.0, 0.25, -1.9 / uZoom);
  vec3 rd = normalize(vec3(p.x, p.y, 1.6));
  float a = 0.25 * sin(uT * 0.05);
  ro.xz = rot(a) * ro.xz;
  rd.xz = rot(a) * rd.xz;
  float t = 0.0, d = 1.0, near = 9.0;
  for (int i = 0; i < 80; i++) {
    d = body(ro + rd * t);
    near = min(near, d);
    if (d < 0.0015 || t > 4.0) break;
    t += d;
  }
  // the field behind: cool blues and violets flowing like a lava lamp
  vec2 fq = p * 2.0;
  float f = fbm2(fq + vec2(fbm2(fq + uT * 0.12), fbm2(fq - uT * 0.1)) * 2.0 + uPad);
  vec3 col = mix(vec3(0.0, 0.25, 0.55), vec3(0.0, 0.75, 0.8), smoothstep(0.35, 0.7, f));
  col = mix(col, vec3(0.1, 0.05, 0.4), smoothstep(0.65, 0.85, f)) * 0.55;
  // the aura: heat glowing out around the figure
  col += heat(0.55) * exp(-near * 9.0) * (0.35 + 0.25 * uPad + 0.3 * uDrop);
  if (t < 4.0) {
    vec3 pos = ro + rd * t;
    vec2 e = vec2(0.002, 0.0);
    vec3 n = normalize(vec3(body(pos + e.xyy) - body(pos - e.xyy), body(pos + e.yxy) - body(pos - e.yxy), body(pos + e.yyx) - body(pos - e.yyx)));
    float facing = max(dot(n, -rd), 0.0);
    // molten light flowing through the body
    float flow = fbm3(pos * 7.0 + vec3(0.0, -uT * 0.4, 0.0));
    float temp = 0.35 + 0.35 * facing + 0.25 * (flow - 0.5);
    // the seven points up the spine warm as the music builds; the heart beats with the kick
    float climb = sat(0.25 + 0.55 * uHeat + 0.6 * uBuild + 0.4 * uDrop);
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      float y = -0.06 + fi * 0.12;
      float on = smoothstep(fi / 7.0, fi / 7.0 + 0.12, climb);
      float beat = i == 3 ? 0.5 * uKick : 0.0;
      temp += (0.22 * on + beat) * exp(-dot(pos.xy - vec2(0.0, y), pos.xy - vec2(0.0, y)) / 0.0025);
    }
    col = heat(temp) * (0.85 + 0.3 * facing);
  }
  return aces(col * 1.05);
}
`,
};
