// Shaft (Earthbound, "The Secret"; the sleeve's lift door in brushed steel): riding a glass lift up an
// endless shaft, facing its brushed-steel wall as the landings slide down past: a pair of steel doors on
// every floor, a warm lamp over each, the floor number glowing beside it. One landing passes each bar
// (the doors meet your eye on the downbeat), the kick lights the lamps, a build quickens the climb, and at
// a drop the doors part as they pass and light pours out of the floor beyond.
export default {
  still: 1,
  name: "Shaft",
  scale: 0.9,
  fs: /* glsl */ `
vec3 scene(vec2 p) {
  float climb = uBeats / 4.0;
  vec3 ro = vec3(0.0, climb * 2.4 - 0.9, -1.2);
  vec3 rd = normalize(vec3(p.x * 1.25 / uZoom, p.y * 1.25 / uZoom, 1.0));
  rd.yz = rot(-0.12 - 0.04 * sin(uT * 0.05)) * rd.yz;
  rd.xz = rot(0.08 * sin(uT * 0.03)) * rd.xz;
  // the shaft: the wall ahead at z = 1.2, the side walls at x = +-1.3
  float tw = (1.2 - ro.z) / rd.z;
  float ts = (sign(rd.x) * 1.3 - ro.x) / rd.x;
  bool side = ts < tw;
  float t = side ? ts : tw;
  vec3 pos = ro + rd * t;
  float u = side ? pos.z : pos.x;
  float y = pos.y;
  float grain = 0.85 + 0.15 * noise2(vec2(u * 300.0, y * 3.0));
  float seamU = smoothstep(0.006, 0.0, abs(fract(u * 1.2 + 0.5) - 0.5) - 0.494);
  vec3 steel = vec3(0.62, 0.65, 0.7) * grain * (1.0 - 0.5 * seamU);
  float lf = mod(y, 2.4); // height above this floor's landing
  float floorN = floor(y / 2.4);
  vec3 c = steel;
  float emit = 0.0;
  vec3 lampC = vec3(1.0, 0.72, 0.42);
  float on = 0.5 + 0.7 * uKick + 0.3 * uHeat;
  if (!side) {
    // the doors: a pair of panels in a frame, parting from the middle at a drop
    float inDoor = step(abs(u), 0.5) * step(lf, 1.9) * step(0.02, lf);
    float part = 0.5 * uDrop;
    float gapC = step(abs(u), part) * inDoor;
    float seam = smoothstep(0.006, 0.0, abs(abs(u) - part) - 0.002) * inDoor;
    float frame = (smoothstep(0.035, 0.0, abs(abs(u) - 0.53) - 0.03) * step(lf, 1.96) + smoothstep(0.035, 0.0, abs(lf - 1.93) - 0.03) * step(abs(u), 0.56));
    c = mix(c, vec3(0.6, 0.62, 0.64) * (0.9 + 0.1 * noise2(vec2(u * 500.0, y * 2.0))), inDoor);
    c *= 1.0 - 0.6 * seam;
    c = mix(c, vec3(0.16, 0.16, 0.18), sat(frame));
    // the floor beyond, glimpsed through the parted doors
    c = mix(c, lampC * 1.8 * (0.7 + 0.3 * noise2(vec2(u * 6.0, lf * 3.0))), gapC);
    emit += gapC * 1.5;
    // the landing's sill and the floor slab between landings
    float slab = smoothstep(0.02, 0.0, abs(lf - 0.0) - 0.12);
    c = mix(c, vec3(0.08, 0.08, 0.09), slab);
    // the lamp above the doors, and the floor number beside them, as a short glowing bar code
    float lamp = exp(-pow((lf - 2.12) / 0.035, 2.0)) * smoothstep(0.32, 0.25, abs(u));
    c += lampC * lamp * on * 4.0;
    float digit = step(abs(u - 0.78), 0.05) * step(abs(lf - 1.2), 0.12);
    float bits = step(0.5, hash11(floorN * 7.0 + floor((lf - 1.08) / 0.06)));
    c = mix(c, vec3(1.0, 0.5, 0.2) * 1.4, digit * bits * 0.8);
  }
  // the lamps' light falling on the steel, strongest just under each lamp
  float near = exp(-pow((lf - 2.0) / 0.8, 2.0)) + exp(-pow((lf + 0.4) / 0.8, 2.0));
  vec3 lit = lampC * near * on * 0.9 * (side ? 0.6 : 1.0) * (1.0 - 0.4 * smoothstep(0.6, 1.4, abs(u))) + vec3(0.16, 0.18, 0.22);
  vec3 col = c * lit + c * emit * 0.3;
  // a long sheen down the brushed steel, moving with the lamps
  col += vec3(0.9, 0.85, 0.8) * pow(sat(1.0 - abs(u - p.x * 0.3) * 1.5), 6.0) * near * on * 0.08;
  col *= exp(-t * 0.05);
  return aces(col * 1.15);
}
`,
};
