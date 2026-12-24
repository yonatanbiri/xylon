// Filigree (Mystica, "Ever Rest"; the sleeve's gold tracery on dark): an endless relief of gold filigree,
// fine looping tracery chased into a dark ground, the camera gliding over it while a lamp moves across.
// The pattern grows from one fractal, so it never repeats; the pads slowly change its rule, the bass
// raises the relief, each bar the lamp sweeps on, the hats glint along the wires.
export default {
  name: "Filigree",
  scale: 1.0,
  fs: /* glsl */ `
// the tracery: an orbit-trap fractal (each fold leaves a fine wire); x the wire, y its depth in the fold
vec2 trace(vec2 q) {
  vec2 z = q;
  float m = 9.0, acc = 0.0;
  vec2 c = vec2(-0.86, -0.42) + 0.05 * vec2(sin(uT * 0.03 + uPad), cos(uT * 0.025));
  for (int i = 0; i < 11; i++) {
    z = abs(z) / dot(z, z) + c;
    float w = min(abs(z.x), abs(z.y));
    m = min(m, w);
    acc += exp(-w * 60.0);
  }
  return vec2(exp(-m * 70.0), acc / 11.0);
}
float relief(vec2 q) {
  vec2 tr = trace(q);
  return tr.x * 0.85 + tr.y * 0.4;
}
vec3 scene(vec2 p) {
  float t = uT * 0.03;
  vec2 q = p * 0.9 / uZoom;
  q = rot(t * 0.4) * q + vec2(0.4 * sin(t), 0.3 * cos(t * 0.8)) + vec2(0.3, 0.0);
  q *= 0.85 + 0.1 * sin(t * 0.7);
  float e = 0.0015;
  float h = relief(q);
  float hx = relief(q + vec2(e, 0.0));
  float hy = relief(q + vec2(0.0, e));
  float depth = 0.012 * (1.0 + 0.8 * uBass);
  vec3 n = normalize(vec3(-(hx - h) / e * depth, -(hy - h) / e * depth, 1.0));
  // the lamp sweeps on each bar
  float la = uBeats / 4.0 * 0.6 + uT * 0.05;
  vec3 L = normalize(vec3(cos(la), sin(la), 0.9));
  vec3 V = vec3(0.0, 0.0, 1.0);
  float dif = max(dot(n, L), 0.0);
  float spec = pow(max(dot(reflect(-L, n), V), 0.0), 40.0);
  // gold where the wire stands, a dark lacquered ground between
  float wire = smoothstep(0.35, 0.6, h);
  vec3 gold = vec3(1.0, 0.72, 0.32);
  vec3 ground = vec3(0.05, 0.03, 0.02);
  vec3 env = mix(vec3(0.25, 0.12, 0.04), vec3(1.0, 0.85, 0.6), sat(n.y * 0.5 + 0.5)); // a warm room in the gold
  vec3 col = mix(ground * (0.4 + 0.6 * dif), gold * (0.25 * env + 0.9 * dif) + vec3(1.0, 0.9, 0.7) * spec * 1.4, wire);
  // glints running along the wires with the hats
  float gl = step(0.985 - 0.03 * uHats, hash21(floor(q * 220.0) + floor(uT * 3.0))) * wire * spec;
  col += vec3(1.0, 0.95, 0.8) * gl * 2.0;
  col *= 0.8 + 0.4 * exp(-dot(p, p) * 1.2);
  return aces(col * 1.1);
}
`,
};
