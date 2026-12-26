import { fetchData } from "../../core/util.js";
import { PRELUDE } from "../sleeves.js";
import { pastOf, listen, HEARD } from "./notes.js";

// Pearls (X-Cabs, "Infectious"; the sleeve says "beats, chance & liquid trance", and behind its fish stand columns of pale
// beads, large below and small above). Here they are arms: a grove of them standing out of still water under a clear sky, the
// tallest in the middle. Neither the sky nor the water ever changes; all that lives is the arms.
// Their skin is a squid arm's, after published anatomy (e.g. PMC11736069): two rows of suckers, set in turn, smaller and smaller
// to the tip, each a soft rim round a cup with a toothed horny ring in it; and in the skin its own colour cells, fine specks that
// lie thick on its back and thin beside the suckers, and open when a note comes by.
// On the music: beads and suckers climb a place on every kick. Each arm is one of the track's 24 channels: a note goes in at its
// foot and travels up it, swelling what it passes. Only shapes move with the music; no light does.
// They are meshes (tubes, and suckers set along them, both shaped in the vertex shader), drawn at the screen's full resolution.
const START = 2565, ARMS = 24; // the track's start; one arm a channel
const LENS = 1.28;
const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

// where they stand: a spiral out from the tallest, so none hides another for long
const GROVE = Array.from({ length: ARMS }, (_, i) => {
  const r = i ? 1.25 + 4.9 * Math.sqrt((i - 0.4) / (ARMS - 1)) : 0, a = i * 2.39996 + 0.5 * (rnd(i, 1) - 0.5);
  const z = r * Math.sin(a); return { x: 1.12 * r * Math.cos(a), z: z > 0 ? z * 0.42 : z * 1.15, tall: 4.55 - 0.42 * r + 0.8 * (rnd(i, 2) - 0.5) * (i ? 1 : 0), channel: (i * 7 + 5) % 24, seed: rnd(i, 3), turn: i / ARMS };
});

const SHAPE = /* glsl */ `
${HEARD}uniform float uClimb, uSide, uTall[24]; uniform vec3 uEye, uAt; // uSide: 1 the arms, -1 their image in the water
const float PER = 3.6, SU = 2.6, LENS = ${LENS}; // beads for each time an arm falls to 1/e of itself; suckers a bead
vec4 look_(vec3 P) { // seen from the eye
  vec3 f = normalize(uAt - uEye), r = normalize(cross(f, vec3(0.0, 1.0, 0.0))), u = cross(r, f), q = P * vec3(1.0, uSide, 1.0) - uEye; float z = dot(q, f);
  return vec4(dot(q, r) * LENS * 2.0 * min(uRes.x, uRes.y) / uRes.x * uZoom, dot(q, u) * LENS * 2.0 * min(uRes.x, uRes.y) / uRes.y * uZoom, (z - 0.6) / 40.0 * z * 1.0 + 0.0, z);
}
float grown(float h) { return smoothstep(h * 0.36 - 0.12, h * 0.36 + 0.12, uProg) * (1.0 - smoothstep(0.88 + 0.05 * h, 0.95 + 0.05 * h, uProg)); } // out of the water one after another, and back into it at the end
float foot(vec2 seed) { return -uClimb * 0.5 - seed.x * 9.0; } // the bead now at the foot
// an arm at bead u: how far out its skin is (x), how high (y), the note passing (z), what is left of the arm above (w)
vec4 at_(float u, vec4 arm, vec2 seed) {
  float g = grown(seed.y), H = arm.z * g * (1.0 + 0.16 * uTall[int(arm.w)]) + 0.02, s = max(0.0, (u - foot(seed)) / PER), left = exp(-s), y = H * (1.0 - left) - 0.28, n = heard(arm.w, max(y, 0.0) * 18.0), f = fract(u), b = sin(3.14159265 * f);
  return vec4(0.100 * arm.z * sqrt(g) * pow(left, 0.86) * mix(0.34, 1.0, sqrt(sqrt(0.012 + b * b))) * (0.78 + 0.42 * n), y, n, left * H);
}
vec2 lean(float y, vec2 seed) { return 0.075 * max(y, 0.0) * vec2(sin(uT * 0.35 + seed.x * 40.0 + y * 0.9), cos(uT * 0.29 + seed.x * 70.0 + y * 0.8)); }
float side(float u, vec2 seed, vec4 arm) { return atan(6.5 - arm.y, 4.0 * (seed.x - 0.5) - arm.x) + 0.30 * sin(u * 0.40 + seed.x * 20.0); } // which way its suckers look
`;
const ARM_VS = `${SHAPE}
attribute vec2 ring; attribute vec4 arm; attribute vec2 seed;
varying vec3 vP, vN; varying vec4 vS; varying vec4 vK;
void main() {
  float u = floor(foot(seed)) + ring.y, e = 0.03; vec4 k = at_(u, arm, seed), a = at_(u - e, arm, seed), b = at_(u + e, arm, seed);
  if (u < foot(seed)) k.y -= 0.2; float th = ring.x; vec2 t = normalize(vec2(b.x - a.x, b.y - a.y) + vec2(0.0, 1e-6)), o = vec2(cos(th), sin(th));
  vP = vec3(arm.xy, 0.0).xzy + vec3(o.x * k.x, k.y, o.y * k.x); vP.xz += lean(k.y, seed); vN = vec3(o.x * t.y, -t.x, o.y * t.y);
  float d = th - side(u, seed, arm); d -= TAU * floor(d / TAU + 0.5); vS = vec4(d, u, k.z, k.x); vK = vec4(seed.x, k.w, arm.w, 0.0); gl_Position = look_(vP);
}`;
const CUP_VS = `${SHAPE}
attribute vec4 lathe; attribute float round_; attribute vec4 arm; attribute vec2 seed; attribute vec2 place; // lathe: out, up and the way it faces
varying vec3 vP, vN; varying vec4 vS; varying vec4 vK;
void main() {
  float u0 = foot(seed), u = (floor(u0 * SU) + place.x + 0.5 * place.y + 0.5) / SU, e = 0.03; vec4 k = at_(u, arm, seed), a = at_(u - e, arm, seed), b = at_(u + e, arm, seed);
  float th = side(u, seed, arm) + (place.y > 0.5 ? 0.47 : -0.47) * 1.05, R = min(0.36 * k.x, 0.42 * k.w / (PER * SU)) * (1.0 + 0.25 * k.z) * step(u0, u); vec2 t = normalize(vec2(b.x - a.x, b.y - a.y) + vec2(0.0, 1e-6)), o = vec2(cos(th), sin(th));
  vec3 n = vec3(o.x * t.y, -t.x, o.y * t.y); n = normalize(mix(n, vec3(o.x, 0.0, o.y), 0.35)); vec3 x = vec3(-o.y, 0.0, o.x), y = cross(n, x), c = vec3(arm.x + o.x * k.x, k.y, arm.y + o.y * k.x); c.xz += lean(k.y, seed); vec3 w = x * cos(round_) + y * sin(round_);
  vP = c + (w * lathe.x + n * lathe.y) * R; vN = w * lathe.z + n * lathe.w; vS = vec4(lathe.x, round_, k.z, R); vK = vec4(seed.x, lathe.y, u, 1.0); gl_Position = look_(vP);
}`;
// the sky and the water: they stand still
const AIR = /* glsl */ `
vec3 sky(vec3 d) { float h = max(d.y, 0.0); return mix(vec3(0.200, 0.470, 0.700), mix(vec3(0.050, 0.255, 0.580), vec3(0.016, 0.115, 0.370), smoothstep(0.15, 0.9, h)), 1.0 - exp(-h * 4.6)); }
vec3 water(vec3 d) { float f = pow(1.0 - min(1.0, -d.y), 5.0); return mix(vec3(0.008, 0.050, 0.110), sky(vec3(d.x, -d.y, d.z)), 0.10 + 0.86 * f); }
vec3 shown(vec3 c) { c = c / (1.0 + 0.22 * max(c.r, max(c.g, c.b))); return pow(max(c, 0.0), vec3(0.4545)); }
`;
const SKIN_FS = `uniform vec3 uEye, uAt; uniform float uSide;
varying vec3 vP, vN; varying vec4 vS; varying vec4 vK;
${AIR}
const vec3 FLESH = vec3(0.70, 0.69, 0.68), PALE = vec3(0.83, 0.815, 0.79), ROSE = vec3(0.60, 0.085, 0.190), WINE = vec3(0.225, 0.022, 0.085), TEAL = vec3(0.022, 0.255, 0.310), HORN = vec3(0.62, 0.47, 0.31);
// one layer of colour cells: uneven little blots, each its own size, some shut
float cells(vec2 g, float wrap, float open_, float seed, out float who) {
  vec2 id = floor(g), f = fract(g), q, bend = vec2(noise2(g * 2.7 + seed), noise2(g * 2.7 + seed + 9.0)) - 0.5; float best = 0.0; who = 0.0; float wide = 0.75 * fwidth(g.y) + 0.75 * min(fwidth(g.x), 0.5); if (wide > 0.7) return 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = id + vec2(float(i), float(j)), h = vec2(mod(c.x, wrap), c.y) + seed; vec2 at = vec2(float(i), float(j)) + 0.5 + 0.7 * (hash22(h) - 0.5) - f; float k = hash21(h + 3.3), r = (0.12 + 0.26 * k * k) * open_; q = at * mat2(cos(k * 40.0), sin(k * 40.0), -sin(k * 40.0), cos(k * 40.0)); at = q * vec2(1.0 + 0.45 * hash21(h + 5.1), 1.0) + bend * r;
    float aa = max(0.05, wide), v = smoothstep(r + aa, r - aa, length(at)) * step(0.18, hash21(h + 7.7)); if (v > best) { best = v; who = hash21(h + 1.9); } }
  return best;
}
void main() {
  if (vP.y < 0.0) discard;
  vec3 n = normalize(vN), eye = uEye * vec3(1.0, uSide, 1.0), v = normalize(eye - vP); if (dot(n, v) < 0.0 && vK.w < 0.5) n = -n; float far = length(eye - vP), note = vS.z; vec3 skin; float ao, wet = 1.0, thin;
  if (vK.w < 0.5) { // the arm
    float back_ = smoothstep(0.62, 1.7, abs(vS.x)), f = fract(vS.y), waist = sin(3.14159265 * f), w1, w2, w3, open_ = 0.72 + 0.55 * note; vec2 g = vec2(vS.x / TAU, vS.y);
    skin = mix(PALE, FLESH, back_); skin = mix(skin, mix(ROSE, FLESH, 0.62), 0.40 * back_ * noise2(vec2(vS.x * 2.0, vS.y * 3.0)));
    float s1 = cells(g * vec2(22.0, 9.0), 22.0, open_, 1.0, w1), s2 = cells(g * vec2(48.0, 20.0), 48.0, open_, 17.0, w2), s3 = 0.0, lie = mix(0.42, 1.0, back_); if (uSide > 0.0 && far < 11.0) s3 = cells(g * vec2(96.0, 40.0), 96.0, open_ * 0.9, 41.0, w3); // the finest only where it can be seen

    skin = mix(skin, mix(ROSE, TEAL, step(0.72, w3)), s3 * 0.42 * lie); skin = mix(skin, mix(ROSE, WINE, w2), s2 * 0.62 * lie); skin = mix(skin, mix(mix(ROSE, WINE, w1), TEAL, step(0.70, w1)), s1 * 0.74 * lie);
    ao = mix(0.42, 1.0, pow(waist, 0.55)); // where two beads meet
    float su = vS.y * 2.6 - (vS.x > 0.0 ? 0.5 : 0.0), dv = (fract(su) - 0.5) / (3.6 * 2.6) * vK.y, dh = (abs(vS.x) - 0.4935) * vS.w, R = min(0.36 * vS.w, 0.42 * vK.y / 9.36); ao *= 1.0 - 0.50 * smoothstep(1.75, 0.85, length(vec2(dh, dv)) / max(R, 1e-4)) * step(abs(vS.x), 1.6);
    thin = 0.35;
  } else { // a sucker: the rim, the ring with its teeth, the cup
    float r = vS.x, h = vK.y, in_ = smoothstep(0.66, 0.56, r) * step(0.05, h), ring = smoothstep(0.62, 0.575, r) * smoothstep(0.40, 0.47, r) * step(0.05, h), teeth = smoothstep(-0.25, 0.35, cos(vS.y * 26.0));
    skin = mix(PALE, mix(PALE, ROSE, 0.34), smoothstep(0.10, 0.50, h) * smoothstep(0.75, 0.55, h)); skin = mix(skin, mix(PALE, ROSE, 0.50), in_); skin = mix(skin, WINE * 1.5, smoothstep(0.44, 0.10, r) * step(0.05, h) * (0.70 + 0.2 * note)); skin = mix(skin, mix(HORN * 0.42, HORN * 1.15, teeth), ring * smoothstep(0.004, 0.011, vS.w));
    ao = mix(0.50, 1.0, smoothstep(0.0, 0.45, h)) * mix(1.0, 0.55, smoothstep(0.55, 0.15, r) * step(0.05, h)); thin = 0.55;
  }
  ao *= mix(0.55, 1.0, smoothstep(0.0, 0.28, vP.y));
  vec3 sun = normalize(vec3(-0.55, 0.72, 0.42)), h_ = normalize(sun + v); float nl = dot(n, sun), nv = max(dot(n, v), 0.0), fr = 0.03 + 0.97 * pow(1.0 - nv, 5.0);
  vec3 soft = smoothstep(vec3(-0.45, -0.22, -0.18), vec3(1.0), vec3(nl)); // light goes a little way into it, red the farthest
  vec3 c = skin * (soft * vec3(1.16, 1.06, 0.94) * mix(0.75, 1.0, ao) + (mix(vec3(0.075, 0.150, 0.200), vec3(0.235, 0.345, 0.450), 0.5 + 0.5 * n.y) + vec3(0.10, 0.030, 0.040) * max(0.0, dot(n, normalize(vec3(0.9, 0.0, 0.3))))) * ao);
  c += skin * vec3(0.34, 0.13, 0.15) * thin * pow(1.0 - nv, 2.0) * (0.35 + 0.65 * max(0.0, dot(v, -sun) * 0.5 + 0.5)) * ao;
  c += (vec3(1.0, 0.97, 0.92) * (0.34 * pow(max(dot(n, h_), 0.0), 90.0) + 0.07 * pow(max(dot(n, h_), 0.0), 14.0)) * step(0.0, nl) + sky(reflect(-v, n)) * fr * 0.55) * mix(0.35, 1.0, ao); // it is wet
  vec3 d = normalize(vP * vec3(1.0, uSide, 1.0) - uEye); c = mix(c, sky(vec3(d.x, 0.02, d.z)), 0.72 * (1.0 - exp(-max(0.0, far - 10.0) * 0.10)));
  if (uSide < 0.0) { float f = pow(1.0 - min(1.0, -d.y), 5.0); c = mix(water(d), c, (0.30 + 0.60 * f) * exp(-vP.y * 0.16)); }
  gl_FragColor = vec4(shown(c) + (hash21(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
}`;

export default {
  name: "Pearls",
  still: 1, // no zoom and no colour from the music: neither sky nor water may flicker
  scale: 1.7,
  samples: 4,
  uniforms: {
    uPast: pastOf,
    uNow: 0, uClimb: 0, uTall: () => new Array(24).fill(0), uEye: (T) => new T.Vector3(0, 1.5, 9), uAt: (T) => new T.Vector3(0, 1.7, 0),
  },
  build(THREE, scene, U, state) {
    fetchData("data/infectious/score.bin", "arrayBuffer").then((b) => { state.score = new Uint8Array(b); }).catch(() => {});
    const own = scene.children[0].material.uniforms, share = {}; for (const k of ["uPast", "uNow", "uClimb", "uTall", "uEye", "uAt"]) share[k] = own[k];
    const mat = (vs, s) => new THREE.ShaderMaterial({ vertexShader: PRELUDE + vs, fragmentShader: PRELUDE + SKIN_FS, uniforms: { ...U, ...share, uSide: { value: s } }, side: THREE.DoubleSide, toneMapped: false });
    const add = (geo, m, order) => { const o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); };
    const inst = (geo, name, size, list) => geo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size));
    const grid = (geo, A, B) => { const ix = []; for (let j = 0; j < B - 1; j += 1) for (let i = 0; i < A; i += 1) { const a = j * (A + 1) + i, b = a + A + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } geo.setIndex(ix); };
    const tube = (round, per) => { // rings that ride on the beads, so each keeps its shape as it climbs
      const g = new THREE.InstancedBufferGeometry(), v = [], rows = 17 * per + 1; for (let j = 0; j < rows; j += 1) for (let i = 0; i <= round; i += 1) { const k = (j % per) / per; v.push((i / round) * Math.PI * 2, Math.floor(j / per) + k - (0.35 * Math.sin(k * Math.PI * 2)) / (Math.PI * 2)); }
      g.setAttribute("ring", new THREE.Float32BufferAttribute(v, 2)); g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array((v.length / 2) * 3), 3)); grid(g, round, rows); inst(g, "arm", 4, GROVE.flatMap((a) => [a.x, a.z, a.tall, a.channel])); inst(g, "seed", 2, GROVE.flatMap((a) => [a.seed, a.turn])); g.instanceCount = ARMS; return g;
    };
    const PROFILE = [[1.05, -0.45], [0.86, -0.02], [0.75, 0.16], [0.83, 0.32], [0.97, 0.45], [0.99, 0.57], [0.90, 0.67], [0.76, 0.66], [0.655, 0.56], [0.60, 0.50], [0.52, 0.50], [0.45, 0.42], [0.36, 0.26], [0.20, 0.14], [0.0, 0.10]].map(([x, y]) => new THREE.Vector2(x, y));
    const cups = (from, to, round, along) => {
      const g = new THREE.InstancedBufferGeometry(), line = new THREE.SplineCurve(PROFILE), v = [], r = []; for (let j = 0; j < along; j += 1) { const p = line.getPoint(j / (along - 1)), t = line.getTangent(j / (along - 1)); for (let i = 0; i <= round; i += 1) { v.push(Math.max(0, p.x), p.y, t.y, -t.x); r.push((i / round) * Math.PI * 2); } }
      g.setAttribute("lathe", new THREE.Float32BufferAttribute(v, 4)); g.setAttribute("round_", new THREE.Float32BufferAttribute(r, 1)); g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(r.length * 3), 3)); grid(g, round, along);
      const all = GROVE.flatMap((a) => Array.from({ length: (to - from) * 2 }, (_, i) => ({ a, k: from + (i >> 1), s: i & 1 }))); inst(g, "arm", 4, all.flatMap(({ a }) => [a.x, a.z, a.tall, a.channel])); inst(g, "seed", 2, all.flatMap(({ a }) => [a.seed, a.turn])); inst(g, "place", 2, all.flatMap(({ k, s }) => [k, s])); g.instanceCount = all.length; return g;
    };
    const image = [mat(ARM_VS, -1), mat(CUP_VS, -1)], real = [mat(ARM_VS, 1), mat(CUP_VS, 1)];
    add(tube(28, 10), image[0], 1); add(cups(0, 26, 14, 12), image[1], 1);
    add(tube(48, 16), real[0], 2); add(cups(0, 11, 36, 24), real[1], 2); add(cups(11, 36, 16, 12), real[1], 2);
  },
  frame(own, U, L, sec, state) {
    const live = U.uLive.value, env = listen(state, own, (L.now ?? START) - START);
    const tall = own.uTall.value; for (let c = 0; c < 24; c += 1) tall[c] += (env[c] * live - tall[c]) * (1 - Math.exp(-sec / 1.4));
    // the beads climb a place on every kick, quick off it and slowing into the next
    const f = Math.max(0, Math.min(1, L.beatPhase ?? 0)), step = U.uBeats.value - f + 1 - (1 - f) ** 2.4; state.c = state.c === undefined || Math.abs(step - state.c) > 3 ? step : state.c + (step - state.c) * (1 - Math.exp(-sec / 0.03)); own.uClimb.value = state.c;
    // the eye goes a slow part of the way round them, by the track's own clock, and rises a little
    const p = U.uProg.value, a = 1.571 - 0.42 + 0.84 * p, res = U.uRes.value, far = 9.6 * (res.x < res.y ? 0.80 : 1); own.uEye.value.set(far * Math.cos(a), 1.25 + 0.75 * p, far * Math.sin(a)); own.uAt.value.set(0, 1.72, 0);
  },
  fs: /* glsl */ `
uniform vec3 uEye, uAt;
${AIR}
vec3 scene(vec2 p) {
  vec3 f = normalize(uAt - uEye), r = normalize(cross(f, vec3(0.0, 1.0, 0.0))), u = cross(r, f), d = normalize(f * ${LENS} + (r * p.x + u * p.y) / uZoom);
  return shown(mix(water(d), sky(d), smoothstep(-0.0012, 0.0012, d.y)));
}
`,
};
