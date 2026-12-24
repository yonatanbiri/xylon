// Gilded (Zig Zag, "Juno Transportation"; the sleeve's golden Buddha): a gilt bronze head of the Buddha
// in a dark shrine, eyes lowered, the cranial knot and its rows of snail-shell curls, the long lobes, a
// warm oil lamp moving round it and incense drifting through. The lamp travels a little each bar, the
// kick sets the gold glinting, the bass warms the lamp, the hats stir the smoke, the drop lights the
// shrine behind; a breakdown leaves the head almost in darkness, lit only from below.
export default {
  name: "Gilded",
  scale: 0.75,
  fs: /* glsl */ `
float ellB(vec3 p, vec3 r) { return (length(p / r) - 1.0) * min(r.x, min(r.y, r.z)); }
float ell(vec3 p, vec3 r) { float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-5); }
float cap(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h) - r; }
float gHair;
float head(vec3 p) {
  vec3 q = p;
  q.x = abs(q.x);
  float neck = cap(p, vec3(0.0, -0.4, 0.08), vec3(0.0, -3.0, 0.12), 0.21);
  float bnd = ellB(p - vec3(0.0, 0.0, 0.05), vec3(0.62, 1.15, 0.7));
  if (bnd > 0.1) { gHair = 0.0; return min(bnd, neck); }
  float d = ellB(p - vec3(0.0, 0.12, 0.06), vec3(0.4, 0.46, 0.44)); // the cranium
  d = smin(d, ell(p - vec3(0.0, -0.12, -0.05), vec3(0.31, 0.42, 0.35)), 0.14); // the face's oval
  d = smin(d, ell(q - vec3(0.15, -0.1, -0.2), vec3(0.14, 0.13, 0.12)), 0.08); // full cheeks
  d = smin(d, ell(p - vec3(0.0, -0.42, -0.19), vec3(0.11, 0.08, 0.1)), 0.08); // the chin
  // the brow arches flowing into the nose
  vec3 b = q - vec3(0.13, 0.13 - 0.25 * (q.x - 0.13) * (q.x - 0.13), -0.31);
  d = smin(d, ell(b, vec3(0.14, 0.035, 0.05)), 0.05);
  d = smin(d, cap(p, vec3(0.0, 0.08, -0.35), vec3(0.0, -0.11, -0.43), 0.03), 0.05); // the bridge
  d = smin(d, ell(p - vec3(0.0, -0.13, -0.425), vec3(0.055, 0.04, 0.045)), 0.03); // the tip
  d = smin(d, ell(q - vec3(0.04, -0.15, -0.395), vec3(0.035, 0.025, 0.03)), 0.02); // the wings
  // the eyes: the socket eased in, the heavy upper lid, the long downcast slit
  d = smax(d, -ell(q - vec3(0.135, 0.035, -0.37), vec3(0.085, 0.035, 0.04)), 0.03);
  d = smin(d, ell(q - vec3(0.135, 0.04, -0.335), vec3(0.082, 0.03, 0.04)), 0.02);
  float slit = q.y - (0.022 - 1.4 * (q.x - 0.135) * (q.x - 0.135));
  d = smax(d, -max(abs(slit) - 0.003, ell(q - vec3(0.135, 0.022, -0.36), vec3(0.075, 0.02, 0.05))), 0.006);
  // the lips: a small full mouth with the faintest smile
  d = smin(d, ell(p - vec3(0.0, -0.235, -0.37), vec3(0.075, 0.022, 0.03)), 0.02);
  d = smin(d, ell(p - vec3(0.0, -0.275, -0.36), vec3(0.06, 0.024, 0.03)), 0.02);
  float mouth = p.y + 0.256 - 0.9 * p.x * p.x;
  d = smax(d, -max(abs(mouth) - 0.003, ell(p - vec3(0.0, -0.256, -0.38), vec3(0.085, 0.02, 0.05))), 0.006);
  d = smax(d, -ell(p - vec3(0.0, -0.325, -0.335), vec3(0.04, 0.01, 0.025)), 0.025); // the hollow under the lip
  // the ears, their long lobes
  d = smin(d, ell(q - vec3(0.4, -0.02, 0.03), vec3(0.04, 0.2, 0.09)), 0.03);
  d = smin(d, ell(q - vec3(0.4, -0.3, 0.01), vec3(0.04, 0.12, 0.065)), 0.04);
  d = smin(d, neck, 0.12); // the neck
  // the urna between the brows
  d = smin(d, length(p - vec3(0.0, 0.155, -0.39)) - 0.016, 0.006);
  // the knot of the crown
  float u = ellB(p - vec3(0.0, 0.55, 0.1), vec3(0.22, 0.17, 0.22));
  d = smin(d, u, 0.08);
  float hl = q.y - (0.25 - 0.35 * q.x * q.x) - 0.25 * smoothstep(-0.25, 0.2, p.z);
  gHair = smoothstep(-0.01, 0.02, hl);
  d -= 0.012 * gHair; // the curls stand proud of the skin
  return d;
}
float hmap(vec3 p) {
  float a = 0.25 * sin(uT * 0.03) + 0.1 * uCalm;
  p.xz = rot(a) * p.xz;
  p.yz = rot(0.08) * p.yz;
  return head(p);
}
vec3 env(vec3 r, vec3 L) {
  vec3 c = mix(vec3(0.03, 0.015, 0.01), vec3(0.18, 0.09, 0.04), sat(r.y * 0.5 + 0.5));
  c += vec3(1.0, 0.7, 0.4) * pow(max(dot(r, L), 0.0), 18.0) * 3.0;
  return c;
}
vec3 scene(vec2 p) {
  vec3 ro = vec3(0.0, 0.02, -3.2 / uZoom);
  vec3 rd = normalize(vec3(p.x, p.y, 2.0));
  float t = 1.2, d = 1.0, dMin = 9.0, tMin = 0.0;
  bool hit = false;
  for (int i = 0; i < 110; i++) {
    d = hmap(ro + rd * t);
    if (!(d < 1e5)) d = 0.004;
    if (d < dMin) { dMin = d; tMin = t; }
    if (d < 0.0008) { hit = true; break; }
    if (t > 5.0) break;
    t += d * 0.85;
  }
  if (!hit && dMin < 0.003) { hit = true; t = tMin; }
  // the lamp: travels round the head a step each bar; low and warm in a breakdown
  float la = -0.9 + 0.5 * sin(uBeats / 16.0 * 0.8) + 0.15 * sin(uT * 0.1);
  vec3 L = normalize(vec3(sin(la), mix(0.55, -0.45, uCalm), -cos(la)));
  vec3 smoke = vec3(0.0);
  // incense drifting across the shrine
  float sm = fbm2(p * 3.0 + vec2(uT * 0.05, -uT * 0.12) + vec2(fbm2(p * 5.0 - uT * 0.1), 0.0) * (0.6 + uHats));
  smoke = vec3(0.35, 0.25, 0.18) * smoothstep(0.5, 0.85, sm) * 0.18;
  vec3 col = vec3(0.012, 0.007, 0.005) + vec3(0.6, 0.3, 0.1) * exp(-dot(p - vec2(0.0, 0.1), p - vec2(0.0, 0.1)) * 3.0) * (0.06 + 0.35 * uDrop + 0.06 * uPad);
  if (hit) {
    vec3 pos = ro + rd * t;
    vec2 e = vec2(0.0012, 0.0);
    vec3 n = normalize(vec3(hmap(pos + e.xyy) - hmap(pos - e.xyy), hmap(pos + e.yxy) - hmap(pos - e.yxy), hmap(pos + e.yyx) - hmap(pos - e.yyx)));
    hmap(pos);
    float hair = gHair;
    // the curls: rows of small domes in the hair, in shading only
    vec3 hp = pos * 34.0;
    vec3 cf = fract(hp) - 0.5;
    vec3 ci = floor(hp);
    cf += (vec3(hash31(ci), hash31(ci + 3.0), hash31(ci + 7.0)) - 0.5) * 0.25;
    float cr = length(cf);
    n = normalize(n + hair * cf * 1.4 * smoothstep(0.5, 0.2, cr));
    float crev = hair * smoothstep(0.3, 0.5, cr);
    float ao = 0.0;
    for (int k = 1; k <= 4; k++) { float h = 0.03 * float(k); ao += (h - hmap(pos + n * h)) / h; }
    ao = sat(1.0 - ao * 0.3);
    vec3 gold = vec3(1.0, 0.72, 0.3);
    vec3 V = -rd;
    vec3 R = reflect(rd, n);
    float ndv = max(dot(n, V), 0.0);
    vec3 F = gold + (1.0 - gold) * pow(1.0 - ndv, 5.0);
    float dif = max(dot(n, L), 0.0);
    vec3 H = normalize(L + V);
    float glint = 1.0 + 0.8 * uKick + 0.4 * uDrop;
    float spec = pow(max(dot(n, H), 0.0), 70.0) * 2.5 * glint + pow(max(dot(n, H), 0.0), 12.0) * 0.4;
    vec3 lamp = vec3(1.0, 0.66, 0.32) * (1.0 + 0.4 * uBass) * (0.92 + 0.08 * noise2(vec2(uTime * 7.0, 1.0)));
    col = F * (env(R, L) * 0.6 + lamp * (dif * 0.6 + spec)) * ao;
    // patina darkening the hollows and between the curls
    col *= mix(1.0, 0.35, sat((1.0 - ao) * 1.5 + crev * 0.7));
    col += vec3(0.05, 0.03, 0.02) * gold * ao * 0.4;
    col *= smoothstep(-1.5, -0.55, pos.y); // the lamp does not reach far down the neck
  }
  col += smoke * (1.0 - 0.6 * float(hit));
  return aces(col * 1.2);
}
`,
};
