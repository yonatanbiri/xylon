import { spectrum } from "../../core/spectrum.js";
import { fetchData } from "../../core/util.js";
import { PRELUDE } from "../sleeves.js";
import { PER, PETALS, HALLWAY, LIDS, FOCUS, way as through, entry } from "./climb.js";

// Chakra (Martin Cooper, "Polivoks"): the sleeve's figure in meditation, dark as aubergine, shaped by thin electric blue light, before a slow blur of the sleeve's colours running into
// one another. The body is a real one (MakeHuman, seated by analysis/monk-bake.mjs: legs crossed, one
// hand in the other, the thumbs just touching).
// We sit straight in front of him, and all through the track draw nearer, slowly, to the third eye. It is an eye in the flesh of
// the brow, a little larger than his own two, with lids of its own; it opens as the track goes on, and inside it is deep: one square frame behind another, at the far end of them
// an ember. The frames stand in one line with the gates of the next track's hall (Virtuart, corridor.js), as far apart, and one camera goes
// through them all (way in climb.js): in the last half minute we go in, each frame is sharper, darker and more golden than the last, and
// the ninth is a gate, with the hall itself behind it (MOUTHS in sleeves.js; state.box: the part of the picture it is seen in).
// On the music: the light on the body never changes; it only breathes. In the eye the threads and the blocks play a channel each, and the kick goes
// down the frames as a glow. Behind, the colours run on: each kick pushes them a step further.
const LENGTH = 239, FAR = 2.28, LENS = 4.36, DOOR = 34, K = 0.54, METRE = 66, ACROSS = (METRE * LENS) / 2 / FOCUS; // seconds; how far off we begin; the lens; the temple is there for this long before the end; the third eye's size (1: a third of the brow); the eye's measures in the hall's metres, inward and (its lens being longer) across
const EDGE_ = through(-LIDS) + 0.075 * METRE, FIRST = HALLWAY - PETALS * PER; // where on the hall's own way the lids are, and the first petal
const EYE = /* glsl */ `
uniform vec3 uThird; uniform float uEar[24], uHeart, uSong, uTurn, uNear, uSight, uOpen, uDoor; // uNear: how far we are from the eye (under 0: inside it), uSight: how high we look
const vec3 AUB = vec3(0.040, 0.0, 0.020), ICE = vec3(0.62, 0.90, 0.95), CYAN = vec3(0.02, 0.62, 0.78), DEEP = vec3(0.012, 0.030, 0.16), GOLD = vec3(1.0, 0.52, 0.12), AMBER = vec3(1.0, 0.27, 0.03), HOT = vec3(1.0, 0.49, 0.10);
const float WIDE = 0.0265, K = ${K}; // all of the eye's own measures are for K = 1
float lids(vec2 q) { float b = WIDE * uOpen, R = (WIDE * WIDE + b * b) / (2.0 * b); return length(vec2(q.x, abs(q.y) + R - b)) - R; } // the edge of the opening (under 0: open)
`;
const INSIDE = /* glsl */ `
// down into it: way is where a sight line goes, across for each step in. Alpha: what hides the hall at the far end.
// Nine frames, one behind another where the hall's gates would stand, and square from the first: that one is soft at the corners, wide and
// blue; each is a little sharper, taller, darker and more golden than the one before, and the last is a gate: black, with threads of amber
vec4 within(vec2 way) {
  float gone = uNear / K; vec2 o = vec2(0.0, uSight - uThird.y) / K; float unit_ = 2.0 / (${LENS} * uZoom * min(uRes.x, uRes.y)), seen = 1.0, aim = max(0.03, gone + 0.03); vec3 c = vec3(0.0); // (the tunnel points at us, so its end is in the middle of the eye from wherever we look)
  for (int i = 0; i < ${PETALS}; i++) {
    float f = float(i), deep = ${((FIRST - EDGE_) / METRE).toFixed(5)} + ${(PER / METRE).toFixed(5)} * f, dist = gone + deep; if (dist < 0.0015) continue;
    float t = f / ${(PETALS - 1).toFixed(1)}, gate = smoothstep(0.25, 0.94, t), form = smoothstep(0.0, 0.85, t), px = unit_ * dist; // how far it has turned into a gate: its stone, its outline
    vec2 p = o * dist / aim + way * dist, half_ = mix(vec2(0.0092, 0.0112), vec2(${(2.34 / ACROSS).toFixed(5)}, ${(4.14 / ACROSS).toFixed(5)}), form), e = abs(p + vec2(0.0, ${(0.36 / ACROSS).toFixed(5)} * form)) - half_; float soft = 0.0050 * (1.0 - form) * (1.0 - form);
    vec2 m = max(e + soft, 1e-7); float big = max(m.x, m.y), sharp_ = 2.0 + 22.0 * form * form; // how square its corners are: 2 is round
    float out_ = (form > 0.96 ? max(e.x, e.y) + soft : big * pow(1.0 + pow(min(m.x, m.y) / big, sharp_), 1.0 / sharp_) + min(max(e.x, e.y) + soft, 0.0)) - soft, on = smoothstep(-px, px, out_) * smoothstep(0.0015, 0.008, dist);
    if (on > 0.001) {
      float near_ = exp(-out_ / 0.0030), beat = uHeart * exp(-abs(f - 1.5) * 0.25), far = exp(-pow(dist * ${METRE.toFixed(1)} / 42.0, 1.7));
      vec3 cold = mix(vec3(0.05, 0.26, 0.86), vec3(0.50, 0.03, 0.12), smoothstep(0.10, 0.50, t)), lit = mix(cold, AMBER, smoothstep(0.42, 0.80, t)), hot = mix(ICE, HOT, smoothstep(0.25, 0.65, t));
      // threads along its edge, a channel each: in the first frames wide apart and all the way out to the lids, in the last the hall's own six
      float gap_ = mix(0.00150, ${(0.12 / ACROSS).toFixed(6)}, form), n = floor(out_ / gap_ + 0.5), last = mix(17.0, 6.0, form), d = abs(out_ - n * gap_), w = uEar[(i * 5 + int(max(n, 0.0)) * 3) % 24], th = smoothstep(1.3 * px, 0.2 * px, d) * min(1.0, 0.00012 / px + 0.35 * (1.0 - gate)) * smoothstep(last + 0.6, last - 0.4 - 9.0 * (1.0 - form), n), step_ = fract(out_ / gap_);
      // and the wall: small square blocks, that light up one by one
      vec2 q = p * ${(ACROSS / 0.1).toFixed(1)}, id = floor(q), e2 = abs(q - id - 0.5), at = abs(p) * ${ACROSS.toFixed(1)}; float r1 = hash21(id + 9.0), r2 = hash21(id + 5.0), v = uEar[int(r2 * 23.9)], fine = smoothstep(0.9, 0.35, px * ${(ACROSS / 0.1).toFixed(1)}), stone = step(last * gap_ + 0.0004, out_), wall = mix(1.0, step(3.14, at.x) * step(at.x, 6.74) * step(at.y, 3.6), smoothstep(0.5, 0.9, form)), seam = smoothstep(0.40, 0.47, max(e2.x, e2.y)) * fine;
      vec3 k = mix(DEEP, lit * 0.16, 0.55) * (0.26 + 0.9 * near_ + 0.30 * step_ * smoothstep(0.5, 0.1, px / gap_) * (1.0 - stone)) + lit * near_ * (0.16 + 0.60 * beat) + mix(lit, hot, 0.25 + 0.6 * w) * th * (0.16 + 0.40 * near_ + 1.15 * w + 0.35 * beat) + hot * smoothstep(2.2 * px, 0.6 * px, abs(out_ - 1.4 * px)) * (0.40 + 0.55 * beat) + lit * mix(0.35, r1, fine) * mix(0.15, 1.0, stone) * (0.05 + 0.16 * v * v) + lit * seam * stone * (0.05 + 0.30 * v * r1);
      k *= exp(-max(0.0, dist - 0.05) * 1.1) * mix(1.0, 0.72, smoothstep(0.004, 0.03, out_));
      vec3 g_ = (AMBER * th * mix(0.95, 0.62, smoothstep(0.6, 1.0, t)) * (0.55 + 0.6 * w) + vec3(1.0, 0.19, 0.02) * wall * stone * (seam * r1 * 0.03 + gate * 0.011 * r2) + vec3(1.0, 0.19, 0.02) * 0.0007) * 2.7 * far;
      c += seen * on * mix(k, g_ + k * (1.0 - gate) * 0.5, smoothstep(0.0, 0.85, gate));
    }
    seen *= 1.0 - on; if (seen < 0.004) break;
  }
  return vec4(c + seen * (1.0 - uDoor) * AMBER * (0.34 + 0.30 * uHeart) * exp(-pow(length((o / aim + way) * (gone + ${((HALLWAY - PER - EDGE_) / METRE).toFixed(4)})) / 0.0068, 2.0)), 1.0 - seen * uDoor);
}
`;
const HEAD = PRELUDE.replace("varying vec2 vUv;", "");
const VS = /* glsl */ `${HEAD}${EYE}
attribute float aOpen; attribute float aEye; varying vec3 vN, vQ, vV; varying float vOpen, vEye;
void main() {
  float br = 0.5 + 0.5 * sin(uTurn * 0.55), chest = exp(-pow((position.y - 0.47) / 0.12, 2.0) - pow(position.x / 0.16, 4.0)), belly = exp(-pow((position.y - 0.27) / 0.11, 2.0) - pow(position.x / 0.15, 4.0));
  vec3 p = position + normal * (0.0050 * chest + 0.0065 * belly) * br * smoothstep(-0.05, 0.08, position.z); // it breathes, and that is all it does
  vQ = p; vN = normal; vOpen = aOpen; vEye = aEye; float w = uThird.z + uNear - p.z, s = ${LENS} * uZoom * min(uRes.x, uRes.y), y = p.y - uSight; vV = vec3(-p.x, -y, w); gl_Position = vec4(p.x * s / uRes.x, y * s / uRes.y, (w * 5.004 - 0.04) / 4.996, w);
}`;
const FS = /* glsl */ `${HEAD}${EYE}${INSIDE}
varying vec3 vN, vQ, vV; varying float vOpen, vEye; uniform vec3 uPair;
float ridge(vec2 q) { // the flesh round the third eye: full lids, and a fold over and under them
  float d = lids(q), ang = atan(q.y, q.x) * 24.0; float lid = 0.0030 * exp(-pow((d - 0.0036) / 0.0034, 2.0)), fold = -0.0016 * exp(-pow((d - 0.0098) / 0.0016, 2.0)) * smoothstep(0.004, 0.016, abs(q.y)); return lid + fold - 0.00045 * pow(0.5 + 0.5 * cos(ang), 10.0) * smoothstep(0.012, 0.018, d) * exp(-max(0.0, d - 0.016) / 0.020);
}
void main() {
  vec3 n = normalize(vN), v = normalize(vV); float w = vV.z, px = w * 2.0 / (${LENS} * uZoom * min(uRes.x, uRes.y)), ao = smoothstep(0.05, 0.95, vOpen), front = step(0.0, vN.z) * step(0.0, vQ.z);
  if (vEye > 0.5) { // almonds of light, a quiet blue ring in each
    vec2 q = vec2(vQ.x - sign(vQ.x) * uPair.x, vQ.y - uPair.y); float r = length(q) / 0.0062, s = px / 0.0062, a = atan(q.x, q.y); vec3 c = ICE * 0.80, ring = mix(vec3(0.03, 0.22, 0.60), vec3(0.25, 0.70, 0.86), smoothstep(1.0, 0.45, r) * (0.6 + 0.4 * noise2(vec2(a * 14.0, r * 2.0)))) ; c = mix(c, ring, smoothstep(1.0 + s, 1.0 - s, r)); c *= 1.0 - 0.6 * smoothstep(0.14 + s, 0.0, abs(r - 0.98)); c = mix(c, vec3(0.006, 0.02, 0.07), smoothstep(0.42 + s, 0.42 - s, r)); c = mix(c, ICE, 0.9 * smoothstep(0.15 + s, 0.10, length(q / 0.0062 - vec2(-0.30, 0.34)))); c *= mix(0.45, 1.0, smoothstep(0.0050, -0.001, q.y)); // the upper lid's shade
    c *= 0.55 + 0.45 * smoothstep(0.0, 0.5, vOpen); gl_FragColor = vec4(pow(c, vec3(0.4545)), 1.0); return;
  }
  vec2 q = (vQ.xy - uThird.xy) / K; float d = lids(q), pe = px / K, by = front * smoothstep(0.075, 0.045, length(q));
  if (front > 0.5 && d < -pe && abs(q.x) < WIDE) { gl_FragColor = within(-vV.xy / vV.z); float edge = smoothstep(-0.0030, 0.0, d); gl_FragColor.rgb *= 1.0 - 0.8 * edge * (1.0 - uDoor); gl_FragColor.rgb = pow(max(gl_FragColor.rgb, 0.0), vec3(0.4545)); return; }
  if (by > 0.0) { float e = max(0.0003, pe), h0 = ridge(q); vec2 g = vec2(ridge(q + vec2(e, 0.0)) - h0, ridge(q + vec2(0.0, e)) - h0) / e; n = normalize(n - vec3(g, 0.0) * by * 1.25); }
  { float near_ = smoothstep(0.9, 0.2, w); if (near_ > 0.0) { vec3 a = vQ * 1300.0; n = normalize(n + (vec3(noise3(a), noise3(a + 17.0), noise3(a + 41.0)) - 0.5) * 0.035 * near_); } } // the grain of skin, close by
  vec3 r = reflect(-v, n); float nv = max(dot(n, v), 0.0);
  vec3 key = normalize(vec3(-0.55, 0.62, 0.62)), c = AUB * (0.35 + 0.95 * ao); // form: cold light from above, warm from the other side, and every hollow dark
  c += vec3(0.050, 0.020, 0.135) * pow(max(dot(n, key), 0.0), 1.7) * ao * 0.50 + vec3(0.085, 0.004, 0.026) * pow(max(dot(n, normalize(vec3(0.80, -0.05, 0.42))), 0.0), 1.5) * ao * 0.55 + vec3(0.010, 0.030, 0.090) * max(n.y, 0.0) * ao * 0.5;
  float gloss = pow(max(dot(r, key), 0.0), 26.0) * 0.045 + pow(max(dot(r, key), 0.0), 90.0) * 0.10; c += vec3(0.40, 0.55, 1.0) * gloss * ao;
  // the sleeve's thin blue light: along every edge, and in every fold where flesh meets flesh
  float fr = pow(1.0 - nv, 3.6 + 2.0 * smoothstep(1.0, 0.25, w)) * smoothstep(0.10, 0.45, vOpen) * (1.0 - 0.80 * front * smoothstep(0.100, 0.045, length(q))), fold = smoothstep(0.52, 0.16, vOpen) * smoothstep(0.02, 0.16, vOpen); c += mix(vec3(0.05, 0.30, 0.86), ICE, 0.22 + 0.55 * fr) * (fr * 1.05 * (0.55 + 0.45 * ao) + 0.055 * fold);
  if (by > 0.0) { // the third eye's light in the flesh round it: it shines through the lids, lies in the folds, and runs out along 24 fine lines, a channel each
    float a = atan(q.x, q.y), s = fract(a / TAU) * 24.0, w_ = uEar[int(s)], ray = abs(fract(s) - 0.5) * TAU / 24.0 * length(q), out_ = max(d, 0.0);
    c += vec3(0.10, 0.34, 1.0) * (exp(-out_ / 0.0030) * (0.10 + 0.16 * uHeart) + exp(-out_ / 0.016) * (0.022 + 0.035 * uHeart)) * (0.4 + 0.6 * max(dot(n, normalize(vec3(-q, 0.012))), 0.0));
    c += mix(vec3(0.05, 0.36, 1.0), ICE, 0.25 + 0.6 * w_) * smoothstep(0.00022 + pe, 0.0, ray) * smoothstep(0.0110, 0.0150, d) * exp(-max(0.0, d - 0.013) / (0.004 + 0.016 * w_)) * (0.10 + 0.75 * w_) * by;
    c += ICE * smoothstep(0.00035 + pe, 0.0, abs(d)) * (0.40 + 0.35 * uHeart);
  }
  gl_FragColor = vec4(pow(max(c, 0.0), vec3(0.4545)), 1.0);
}`;
// once we are inside: only the eye, over the whole picture
const IN_FS = /* glsl */ `${HEAD}${EYE}${INSIDE}
void main() { vec4 c = within((gl_FragCoord.xy * 2.0 - uRes) / (${LENS} * uZoom * min(uRes.x, uRes.y))); gl_FragColor = vec4(pow(max(c.rgb, 0.0), vec3(0.4545)), c.a); }`;
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// how far from the eye, by the track's clock: the same share nearer every second, and at the end in and through
const IN = 203, AT = 0.075 * K, near = (t) => { const k = Math.log(FAR / AT) / (IN - 12); if (t < IN) return FAR * Math.exp(-k * (t < 24 ? (t * t) / 48 : t - 12)); return ((EDGE_ - through(t - LENGTH)) / METRE) * K; };
export default {
  name: "Chakra",
  scale: 2,
  samples: 4,
  still: 1,
  uniforms: { uThird: (T) => new T.Vector3(0, 0.75, 0.13), uPair: (T) => new T.Vector3(0.043, 0.7, 0), uNear: FAR, uSight: 0.45, uOpen: 0.3, uDoor: 0, uWide: 1, uEar: () => new Array(24).fill(0), uHeart: 0, uSong: 0, uFlow: 0, uTurn: 0 },
  build(THREE, scene, U, state) {
    const quad = scene.children[0], own = quad.material.uniforms; quad.material.depthTest = quad.material.depthWrite = false; quad.renderOrder = -1;
    fetchData("data/polivoks/monk.bin", "arrayBuffer").then((b) => {
      const [n, nb, m] = new Uint32Array(b, 0, 3), at = 16, open = at + ((n * 6 + 3) & ~3), idx = open + ((n + 3) & ~3), P = new Float32Array(new Int16Array(b, at, n * 3)).map((x) => x / 30000), g = new THREE.BufferGeometry(), eye = new Float32Array(n).fill(1, nb); let y = 0; for (let i = nb; i < n; i += 1) y += P[i * 3 + 1] / (n - nb);
      g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("aOpen", new THREE.BufferAttribute(new Uint8Array(b, open, n), 1, true)); g.setAttribute("aEye", new THREE.BufferAttribute(eye, 1)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b, idx, m), 1)); g.computeVertexNormals();
      let ex = 0; for (let i = nb; i < n; i += 1) ex += Math.abs(P[i * 3]) / (n - nb); own.uPair.value.set(ex, y, 0); const ty = y + 0.053; let tz = 0; for (let i = 0; i < nb; i += 1) if (Math.abs(P[i * 3]) < 0.006 && Math.abs(P[i * 3 + 1] - ty) < 0.006) tz = Math.max(tz, P[i * 3 + 2]); own.uThird.value.set(0, ty, tz);
      const inner = state.inner = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { ...U, ...own }, vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: IN_FS, depthTest: false, depthWrite: false, toneMapped: false })); inner.frustumCulled = false; inner.renderOrder = 5; inner.visible = false; scene.add(inner);
      const body = state.body = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, ...own }, vertexShader: VS, fragmentShader: FS, toneMapped: false })); body.frustumCulled = false; scene.add(body); state.ready = true;
    }).catch(() => {});
  },
  frame(own, U, L, sec, state) {
    const live = U.uLive.value, ear = own.uEar.value;
    // where we are, by the track's clock (held to it gently, so no frame can jump)
    const clock = U.uProg.value * LENGTH; state.t = state.t === undefined || Math.abs(clock - state.t) > 1 ? clock : state.t + sec * live + (clock - state.t) * Math.min(1, sec * 0.8);
    const w = near(state.t), third = own.uThird.value.y, part = Math.max(0, w) / FAR, sight = third + (0.437 - third) * part ** 1.35; own.uNear.value = w; own.uSight.value = sight; own.uWide.value = (Math.max(0.02, w) + 0.1) * 2 / LENS; own.uOpen.value = 0.16 + 0.50 * sm(8, 150, state.t); own.uDoor.value = sm(LENGTH - DOOR, LENGTH - DOOR + 12, state.t); entry.t = state.t - LENGTH;
    if (state.inner) { const in_ = w < 0.014 * K; state.inner.visible = in_; state.body.visible = !in_; }
    { const R = U.uRes.value, k = (LENS * U.uZoom.value * Math.min(R.x, R.y)) / 2, r = 0.024 * K, last = ((HALLWAY - PER - EDGE_) / METRE) * K, away = Math.max(0.004 * K, w + last), up = (third - sight) / away, half = r / away; state.box = away < 0.05 * K ? null : [0.5 - (half * k) / R.x, 0.5 + ((up - half) * k) / R.y, 0.5 + (half * k) / R.x, 0.5 + ((up + half) * k) / R.y].map((v) => Math.max(0, Math.min(1, v))); }
    state.hi ||= new Float32Array(24).fill(0.3); state.lo ||= new Float32Array(24);
    for (let b = 0; b < 24; b += 1) { // each channel against its own last few seconds
      const v = spectrum.values[b] || 0, k = Math.min(1, sec / 3.5); state.hi[b] = Math.max(v, state.hi[b] + (v - state.hi[b]) * k); state.lo[b] = Math.min(v, state.lo[b] + (v - state.lo[b]) * k);
      const x = Math.max(0, Math.min(1, (v - state.lo[b]) / Math.max(0.09, state.hi[b] - state.lo[b]))) ** 1.6 * live; ear[b] = x > ear[b] ? ear[b] + (x - ear[b]) * (1 - Math.exp(-sec / 0.015)) : x + (ear[b] - x) * Math.exp(-sec / 0.13);
    }
    const soft = (k, goal, s) => { own[k].value += (goal - own[k].value) * (1 - Math.exp(-sec / s)); };
    soft("uHeart", U.uPunch.value * live, U.uPunch.value > own.uHeart.value ? 0.02 : 0.2);
    soft("uSong", U.uLead.value * live, 0.2);
    own.uFlow.value += sec * live * (0.04 + 0.12 * U.uBass.value + 0.06 * U.uHeat.value + 1.25 * own.uHeart.value) * U.uMotion.value;
    own.uTurn.value += sec * live * U.uMotion.value;
  },
  fs: /* glsl */ `
uniform float uFlow, uWide, uSight, uNear;
const vec3 AUB = vec3(0.040, 0.0, 0.020), MAR = vec3(0.20, 0.006, 0.050), RED = vec3(0.80, 0.010, 0.022), ORA = vec3(0.92, 0.20, 0.010), YEL = vec3(0.94, 0.72, 0.02), GRN = vec3(0.16, 0.62, 0.05);
const vec3 CYAN = vec3(0.02, 0.62, 0.78), BLUE = vec3(0.020, 0.13, 0.55), ICE = vec3(0.62, 0.90, 0.95), NAVY = vec3(0.010, 0.020, 0.13);
// the colours behind: one soft field, bent slowly by itself, with nothing sharp anywhere in it
vec2 fold(vec2 p, out vec2 bend) {
  float t = uFlow; vec2 q = p * 0.98; bend = vec2(noise3(vec3(q * 0.9, t * 0.5)), noise3(vec3(q * 0.9 + 7.3, t * 0.5 + 4.0))) - 0.5; q += 1.5 * bend;
  vec2 b2 = vec2(noise3(vec3(q * 1.15 + 3.1, t * 0.6)), noise3(vec3(q * 1.15 + 11.0, t * 0.5 + 9.0))) - 0.5; q += 0.75 * b2;
  return vec2(noise3(vec3(q * 1.15, t * 0.4 + 20.0)), noise3(vec3(q * 0.6 + 31.0, t * 0.25)));
}
vec3 ink(float h, float m) { // from the cold through maroon and red to the burning heart, each melting into the next
  vec3 c = mix(NAVY * 1.6 + BLUE * 0.3, BLUE, smoothstep(0.02, 0.20, h)); c = mix(c, CYAN, smoothstep(0.12, 0.34, h) * (0.55 + 0.45 * m)); c = mix(c, BLUE * 0.75 + MAR * 0.35, smoothstep(0.30, 0.46, h));
  c = mix(c, MAR * 1.5, smoothstep(0.40, 0.52, h)); c = mix(c, RED, smoothstep(0.45, 0.62, h)); c = mix(c, ORA, smoothstep(0.58, 0.76, h)); c = mix(c, YEL, smoothstep(0.68, 0.88, h)); return mix(c, GRN, smoothstep(0.84, 1.0, h) * m);
}
vec3 field(vec2 p) { // looked at through a wide soft lens
  vec3 c = vec3(0.0); vec2 bend; for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708 + 0.6; vec2 f = fold(p + 0.05 * vec2(cos(a), sin(a)), bend); c += ink(smoothstep(0.20, 0.76, f.x), smoothstep(0.25, 0.75, f.y)); }
  return c * 0.25 * 0.84 + (hash21(gl_FragCoord.xy) - 0.5) * 0.004;
}
float oval(vec2 p, vec2 c, vec2 r) { p -= c; float a = length(p / r); return a * (a - 1.0) / max(length(p / (r * r)), 1e-4); }
vec3 scene(vec2 p) { // the colours deepen round the body, so that it stands clear of them
  if (uNear < ${(0.014 * K).toFixed(5)}) return vec3(0.0); p /= uZoom; vec2 q = vec2(p.x * uWide, p.y * uWide + uSight) - vec2(0.0, 0.443); float d = smin(smin(oval(q, vec2(0.0, 0.30), vec2(0.075, 0.105)), oval(q, vec2(0.0, 0.02), vec2(0.205, 0.215)), 0.16), oval(q, vec2(0.0, -0.30), vec2(0.365, 0.085)), 0.16);
  return pow(max(field(p) * (1.0 - 0.52 * smoothstep(0.20, -0.10, d)), 0.0), vec3(0.4545));
}
`,
};
