// Vertigo (Future Prophecy): in orbit at sunrise, Earth's limb curving across the frame, its thin air lit
// in bands of red, gold and blue where the sun comes over the edge, clouds and oceans below, the cities
// still lit on the night side; the view rolls slowly as if falling. The kick nudges the roll, the bass
// brings the sun up over the limb, the pads widen the glow of the air.
export default {
  name: "Vertigo",
  scale: 0.9,
  fs: /* glsl */ `
vec2 sph(vec3 ro, vec3 rd, float r) {
  float b = dot(ro, rd), c = dot(ro, ro) - r * r, h = b * b - c;
  if (h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}
vec3 earth(vec3 n, out float land, out float cloud) {
  vec3 q = n * 2.4 + 3.0;
  q += (vec3(noise3(q * 1.3), noise3(q * 1.3 + 5.2), noise3(q * 1.3 + 9.1)) - 0.5) * 0.9;
  float e = fbm3(q);
  land = smoothstep(0.515, 0.53, e);
  float lat = abs(n.y);
  vec3 ocean = mix(vec3(0.01, 0.04, 0.13), vec3(0.03, 0.12, 0.27), smoothstep(0.4, 0.515, e));
  float dry = sat(smoothstep(0.1, 0.3, lat) * smoothstep(0.6, 0.4, lat) * 1.3 + (fbm3(q * 2.5 + 3.0) - 0.5) * 1.2);
  vec3 lc = mix(mix(vec3(0.1, 0.18, 0.07), vec3(0.27, 0.29, 0.15), fbm3(q * 4.0)), vec3(0.66, 0.54, 0.36), dry);
  vec3 col = mix(ocean, lc, land);
  col = mix(col, vec3(0.9, 0.93, 0.96), smoothstep(0.84, 0.9, lat));
  vec3 cq = n * 3.0 + vec3(uT * 0.01, 0.0, 0.0);
  cq += (vec3(fbm3(cq + 1.0), fbm3(cq + 4.0), fbm3(cq + 7.0)) - 0.5) * 1.8;
  cloud = smoothstep(0.5, 0.75, fbm3(cq * 1.7));
  return mix(col, vec3(0.95), cloud * 0.9);
}
vec3 scene(vec2 p) {
  // the roll: slow, nudged on by the kicks
  float roll = 0.18 * sin(uT * 0.05) + uBeats * 0.0015 + 0.04 * uKick;
  p = rot(roll + 0.12) * p;
  // high over the night side, looking out along the curve toward the dawn: the horizon dips 37 degrees
  float alt = 0.25 / mix(1.0, uZoom, 0.5);
  vec3 ro = vec3(0.0, 1.0 + alt, 0.0);
  vec3 fw = normalize(vec3(0.0, -0.52, -1.0));
  vec3 rt = vec3(1.0, 0.0, 0.0);
  vec3 up = cross(rt, fw);
  vec3 rd = normalize(fw + 1.05 * (p.x * rt - p.y * up));
  // the sun just over the limb, rising with the bass and the passage
  float hz = sqrt(1.0 - 1.0 / ((1.0 + alt) * (1.0 + alt)));
  float rise = -0.01 + 0.06 * uHeat + 0.04 * uBass;
  vec3 sun = normalize(vec3(-0.12, -hz / sqrt(1.0 - hz * hz) + rise, -1.0));
  vec3 col = vec3(0.0);
  // a few faint stars only
  vec2 sg = rd.xz / (abs(rd.y) + 1.0) * 140.0;
  col += vec3(0.8, 0.85, 1.0) * step(0.9994, hash21(floor(sg))) * 0.22;
  float R = 1.0, A = 1.022;
  vec2 hA = sph(ro, rd, A);
  vec2 hE = sph(ro, rd, R);
  if (hE.x > 0.0) {
    vec3 pos = ro + rd * hE.x;
    vec3 n = normalize(pos);
    vec3 m = n;
    m.xz = rot(uT * 0.004) * m.xz;
    float land, cloud;
    vec3 sf = earth(m, land, cloud);
    float ndl = dot(n, sun);
    float day = smoothstep(-0.12, 0.25, ndl);
    col = sf * (0.02 + 1.2 * max(ndl, 0.0) * day);
    // the sun glints off the open sea; the cities glow on the night side
    vec3 h = normalize(sun - rd);
    col += vec3(1.0, 0.8, 0.55) * pow(max(dot(n, h), 0.0), 60.0) * (1.0 - land) * (1.0 - cloud) * day * 0.8;
    float city = land * (1.0 - cloud) * smoothstep(0.7, 0.85, noise3(m * 700.0)) * smoothstep(0.5, 0.75, fbm3(m * 8.0 + 9.0));
    col += vec3(1.0, 0.62, 0.28) * city * (1.0 - smoothstep(-0.2, 0.05, ndl)) * 0.9;
  }
  if (hA.x > 0.0 || hA.y > 0.0) {
    // the air: how far the ray runs through it, near the limb most; lit in bands where the sun
    // grazes it, red low, gold, then blue above
    float tEnd = hE.x > 0.0 ? hE.x : hA.y;
    float tS = max(hA.x, 0.0);
    vec3 mid = ro + rd * (tS + tEnd) * 0.5;
    float hgt = (length(mid) - R) / (A - R);
    float path = (tEnd - tS) / 0.25;
    float sunSide = smoothstep(-0.35, 0.25, dot(normalize(mid), sun));
    vec3 band = mix(vec3(1.0, 0.25, 0.05), vec3(1.0, 0.7, 0.25), smoothstep(0.0, 0.25, hgt));
    band = mix(band, vec3(0.3, 0.55, 1.0), smoothstep(0.2, 0.7, hgt));
    band = mix(band, vec3(0.05, 0.1, 0.4), smoothstep(0.7, 1.0, hgt));
    float glow = sat(path) * (0.25 + 1.4 * sunSide) * (0.8 + 0.4 * uPad);
    col = col * (1.0 - 0.35 * sat(path)) + band * glow * 0.75;
  }
  // the sun itself, a hard white point with a soft bloom where it touches the air
  float sd = max(dot(rd, sun), 0.0);
  col += vec3(1.0, 0.92, 0.8) * (pow(sd, 3000.0) * 6.0 + pow(sd, 120.0) * 0.4 * (0.5 + uBass));
  return aces(col * 1.05);
}
`,
};
