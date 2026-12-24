// Smoke (Mystica, "Age of Innocence"): dark sepia smoke curling over pale parchment, gathering now and
// then into a face (brow, the hollows of the eyes, the bridge of the nose, the mouth) that holds for a
// phrase and dissolves back into the drift. The kick releases a fresh puff from below, the bass thickens
// the smoke, the pads curl it, a breakdown slows it almost to stillness.
export default {
  name: "Smoke",
  scale: 1.0,
  fs: /* glsl */ `
float plume(vec2 q, float t) {
  vec2 w = vec2(fbm2(q * 1.3 + vec2(0.0, -t * 0.6)), fbm2(q * 1.3 + vec2(4.1, -t * 0.5)));
  vec2 w2 = vec2(fbm2(q * 2.0 + 2.5 * w + vec2(1.3, -t * 0.9)), fbm2(q * 2.0 + 2.5 * w + vec2(7.7, -t * 0.7)));
  float base = fbm2(q * 1.6 + (2.2 + 1.2 * uPad) * w2 + vec2(0.0, -t * 0.4));
  // fine curling filaments where the smoke shears
  float fil = 1.0 - abs(2.0 * fbm2(q * 4.5 + 3.0 * w2 + vec2(2.0, -t)) - 1.0);
  return base + 0.22 * (fil - 0.5);
}
float face(vec2 q) {
  // where the face's shadows lie: the brow, the eye hollows, the nose's side, the mouth, the cheekbones
  float f = 0.0;
  f += exp(-pow(length((q - vec2(-0.16, 0.06)) * vec2(1.0, 1.6)) / 0.1, 2.0));
  f += exp(-pow(length((q - vec2(0.16, 0.06)) * vec2(1.0, 1.6)) / 0.1, 2.0));
  f += 0.6 * exp(-pow(length((q - vec2(0.04, -0.07)) * vec2(2.4, 1.0)) / 0.1, 2.0));
  f += 0.7 * exp(-pow(length((q - vec2(0.0, -0.24)) * vec2(1.0, 3.5)) / 0.1, 2.0));
  f += 0.45 * exp(-pow(length((q - vec2(0.0, 0.2)) * vec2(0.5, 2.2)) / 0.12, 2.0));
  f -= 0.35 * exp(-pow(length((q - vec2(0.0, -0.02)) * vec2(2.0, 0.6)) / 0.12, 2.0)); // the lit nose
  return f;
}
vec3 scene(vec2 p) {
  float t = uT * 0.55;
  vec2 q = p / uZoom;
  // parchment, lit unevenly
  vec3 paper = vec3(0.86, 0.8, 0.68) * (0.88 + 0.12 * fbm2(q * 4.0)) * (1.05 - 0.45 * dot(q, q));
  paper *= 0.94 + 0.06 * noise2(q * 120.0);
  float d = plume(q, t);
  // the smoke rises from below; each kick releases a puff that climbs over the beat
  float rise = smoothstep(0.9, -0.6, q.y) * 0.6 + 0.4;
  float puff = uPunch * exp(-pow((q.y + 0.5 - uBeat * 0.6) / 0.25, 2.0)) * smoothstep(0.6, 0.0, abs(q.x + 0.1 * sin(t)));
  // the face gathers once a phrase, holds, and drifts apart
  float ph = fract(uBeats / 64.0);
  float fk = smoothstep(0.2, 0.45, ph) * smoothstep(0.95, 0.7, ph) * (1.0 - 0.6 * uCalm);
  float fa = face(q * 1.2 + (vec2(fbm2(q * 3.0 + t), fbm2(q * 3.0 - t)) - 0.5) * 0.12);
  float dens = smoothstep(0.34, 0.72, d * rise + puff * 0.5 + fa * 0.3 * fk) * (0.85 + 0.45 * uBass);
  dens = sat(dens);
  vec3 ink = vec3(0.17, 0.11, 0.07);
  vec3 col = mix(paper, ink, pow(dens, 0.8) * 0.95);
  // thin smoke shows its warm edge
  col += vec3(0.25, 0.14, 0.05) * smoothstep(0.0, 0.3, dens) * smoothstep(0.6, 0.3, dens) * 0.35;
  return col;
}
`,
};
