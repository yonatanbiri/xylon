import { fetchData } from "../../core/util.js";
import { V, BOUNCE, decodeClips, sample, frameAt } from "../sunshine/dance.js";
import { bodyGeometries, makeDancer, slimBody } from "../sunshine/world.js";

// Someone dancing, never seen themselves: only the shadow they throw. Sunshine's body and motion-captured dances,
// in a loose shirt and wide trousers, with wild hair, all of it swinging after them, drawn from where the light stands into a small
// picture (red: how much of the light is taken; green: that times how far from the light), which the rock then
// reads. Its smaller and smaller copies are the soft edge a shadow gets, the further it falls behind the body.
const DANCES = ["55_02", "60_01", "94_01", "60_03", "93_08", "94_01"], KICKS = { "60_01": 4, "60_03": 4, "93_08": 4, "55_02": 2, "94_01": 4 }, LONG = 64, BLEND = 24;
export const SHADE = Math.min(window.screen.width, window.screen.height) < 600 ? 2048 : 3072, SPAN = 1.5; // the picture's side, and how much room round the body's middle it covers (metres)

const DEPTH = "varying float vD; void main() { gl_FragColor = vec4(1.0, vD, 0.0, 1.0); }";
const STRANDS = /* glsl */ `
attribute vec4 aS, aR; uniform mat4 uBone; uniform vec3 uLag, uShape; uniform float uSway; varying float vD;
void main() { // aS: where it grows (cm, from the bone), how long; aR: along it, around it, its own number, thickness
  vec3 root = (uBone * vec4(aS.xyz, 1.0)).xyz, out_ = normalize(root - (uBone * vec4(uShape.x * vec3(0.0, 1.0, 0.0), 1.0)).xyz);
  float t = aR.x, l = aS.w * 0.01, k = 1.0 - exp(-t * uShape.y);
  vec3 way = vec3(0.0, -1.0, 0.0) + uLag * (0.7 + 0.6 * aR.z) + 0.12 * vec3(sin(uSway + aR.z * 40.0), 0.0, cos(uSway * 0.8 + aR.z * 70.0));
  vec3 at = root + out_ * l * uShape.z * k + normalize(way) * l * t * mix(0.35, 1.0, t);
  vec3 u = normalize(cross(way, vec3(0.31, 0.2, 0.93))), v = normalize(cross(way, u));
  at += (u * cos(aR.y) + v * sin(aR.y)) * aR.w * 0.01 * (1.0 - 0.75 * t * t);
  vD = distance(at, cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;

// clothes: a light top and close leggings, so the legs keep a dancer's own line (centimetres off the skin)
const LOOSE = { Spine: 1.0, Spine1: 0.8, Spine2: 0.6, Hips: 0.7, LeftUpLeg: 0.4, RightUpLeg: 0.4, LeftLeg: 0.3, RightLeg: 0.3, LeftArm: 0.8, RightArm: 0.8, LeftForeArm: 0.5, RightForeArm: 0.5 };
function dress(meta, geos) {
  for (const { g } of geos) {
    const p = g.attributes.position, n = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    for (let v = 0; v < p.count; v += 1) {
      let k = 0; for (let j = 0; j < 4; j += 1) k += sw.getComponent(v, j) * (LOOSE[meta.bones[si.getComponent(v, j)]] || 0);
      if (k > 0) p.setXYZ(v, p.getX(v) + n.getX(v) * k * 0.01, p.getY(v), p.getZ(v) + n.getZ(v) * k * 0.01);
    }
    p.needsUpdate = true;
  }
}
// the top: one piece of cloth from under the arms to the hips, falling in folds and swinging
const CLOTH = /* glsl */ `
attribute vec2 aR; uniform mat4 uChest, uBone; uniform vec3 uLag; uniform vec2 uHem; uniform float uSway; varying float vD;
void main() { // aR: round it, down it; uHem: how far it falls below the hips, how much it opens
  float t = aR.y, a = aR.x, low = max(0.0, (t - 0.45) / 0.55), folds = sin(a * 7.0 + 0.6 * sin(uSway * 0.7)) * 0.5 + sin(a * 11.0 + 2.0) * 0.3;
  vec3 c0 = (uChest * vec4(0.0, 4.0, 0.0, 1.0)).xyz, c1 = (uBone * vec4(0.0, 2.0, 0.0, 1.0)).xyz;
  vec3 x = normalize(mix((uChest * vec4(1.0, 0.0, 0.0, 0.0)).xyz, (uBone * vec4(1.0, 0.0, 0.0, 0.0)).xyz, min(1.0, t * 2.0))), z = normalize(mix((uChest * vec4(0.0, 0.0, 1.0, 0.0)).xyz, (uBone * vec4(0.0, 0.0, 1.0, 0.0)).xyz, min(1.0, t * 2.0)));
  vec3 at = t < 0.45 ? mix(c0, c1, t / 0.45) : c1 + (vec3(0.0, -uHem.x, 0.0) + uLag * uHem.x * low) * low;
  vec2 r = mix(mix(vec2(0.156, 0.132), vec2(0.138, 0.120), smoothstep(0.05, 0.4, t)), vec2(0.196, 0.162) * uHem.y, smoothstep(0.40, 1.0, t)) * (1.0 + 0.12 * folds * low);
  at += x * sin(a) * r.x + z * cos(a) * r.y; at.y += 0.05 * low * sin(a * 2.0 + 1.0) + 0.03 * low * folds;
  vD = distance(at, cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;

// at the end each of them dances up to the rock and stays in it, cut into it. The figure is taken from the light's own
// picture of them at that moment and turned into a map of distances (how far, in metres, to the nearest edge; below
// nothing inside), once, by jump flooding; the rock cuts its lines from that (cave.js)
const FLAT = "varying vec2 vQ; void main() { vQ = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const SEED = "varying vec2 vQ; uniform sampler2D uA; uniform float uN; void main() { float e = 1.0 / uN, m = step(0.5, texture2D(uA, vQ).r); bool on = m != step(0.5, texture2D(uA, vQ + vec2(e, 0.0)).r) || m != step(0.5, texture2D(uA, vQ - vec2(e, 0.0)).r) || m != step(0.5, texture2D(uA, vQ + vec2(0.0, e)).r) || m != step(0.5, texture2D(uA, vQ - vec2(0.0, e)).r); gl_FragColor = vec4(on ? vec2(0.0) : vec2(9000.0), 0.0, 1.0); }";
const FLOOD = "varying vec2 vQ; uniform sampler2D uA; uniform float uN, uStep; void main() { vec2 best = vec2(9000.0); float l = 1e9; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 n = vec2(float(x), float(y)) * uStep, at = vQ + n / uN; if (at.x < 0.0 || at.y < 0.0 || at.x > 1.0 || at.y > 1.0) continue; vec2 o = texture2D(uA, at).rg; if (o.x > 8000.0) continue; o += n; float d = dot(o, o); if (d < l) { l = d; best = o; } } gl_FragColor = vec4(best, 0.0, 1.0); }";
const DIST_ = "varying vec2 vQ; uniform sampler2D uA, uB; uniform float uN, uM; float at(vec2 q) { vec2 o = texture2D(uA, q).rg; return min(length(o), 4000.0) * (texture2D(uB, q).r > 0.5 ? -1.0 : 1.0); } void main() { float d = 0.0, w = 0.0; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { float k = exp(-0.4 * float(x * x + y * y)); d += k * at(vQ + vec2(float(x), float(y)) / uN); w += k; } gl_FragColor = vec4(d / w * uM, 0.0, 0.0, 1.0); }";
export const FIGURES = 11;
const PLACES = [[-1.25, 2.45], [1.25, 2.55], [-3.6, 2.30], [3.6, 2.40], [-1.45, 0.22], [1.45, 0.26], [-4.75, 0.24], [4.75, 0.20], [-3.05, 0.18], [3.05, 0.22]]; // where on the wall each ends (metres from its middle, and off the floor)
const SETS = (i) => 0.64 + 0.016 * i, WALKS = 0.125, LAST = 0.93; // when each sets off, how long it takes, and when the one who watches joins them (of the track)

export async function createShade(THREE) {
  const [meta, bin] = await Promise.all([fetchData(`data/sunshine/sunshine.json?v=${V}`), fetchData(`data/sunshine/sunshine.bin?v=${V}`, "arrayBuffer")]);
  const geos = bodyGeometries(THREE, meta, bin); slimBody(THREE, meta, geos); dress(meta, geos);
  const clips = decodeClips(meta, bin), skin = new THREE.ShaderMaterial({
    vertexShader: "#include <common>\n#include <skinning_pars_vertex>\nvarying float vD; void main() {\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n vec4 w = modelMatrix * vec4(transformed, 1.0); vD = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: DEPTH, side: THREE.DoubleSide,
  });
  const body = makeDancer(THREE, meta, geos, skin), A = body.animated, bone = (n) => body.bones[meta.bones.indexOf(n)], scene = new THREE.Scene();
  scene.add(body.root);
  const strands = (n, from, long, thick, on, shape) => {
    const S = [], R = [], X = [], N = 9, M = 5; let c = 0;
    for (let i = 0; i < n; i += 1) {
      const [x, y, z] = from(i, n), l = long * (0.65 + 0.5 * ((i * 0.618) % 1)), own = (i * 0.754) % 1;
      for (let j = 0; j <= N; j += 1) for (let k = 0; k < M; k += 1) { S.push(x, y, z, l); R.push(j / N, (k / M) * Math.PI * 2, own, thick * (0.7 + 0.6 * own)); if (j < N) { const a = c + j * M + k, b = c + j * M + ((k + 1) % M); X.push(a, b, a + M, b, b + M, a + M); } }
      c += (N + 1) * M;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(c * 3), 3)); g.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(S), 4)); g.setAttribute("aR", new THREE.BufferAttribute(new Float32Array(R), 4)); g.setIndex(X);
    const uniforms = { uBone: { value: on.matrixWorld }, uLag: { value: new THREE.Vector3() }, uShape: { value: new THREE.Vector3(...shape) }, uSway: { value: 0 } };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader: STRANDS, fragmentShader: DEPTH, side: THREE.DoubleSide })); m.frustumCulled = false; scene.add(m);
    return { mesh: m, uniforms, on, at: null, now: new THREE.Vector3(), v: new THREE.Vector3(), swing: 0 };
  };
  const cloth = (chest, hips, hem, open, n = 72, m = 18) => { // a tunic
      const R = [], X = []; for (let j = 0; j <= m; j += 1) for (let i = 0; i <= n; i += 1) { R.push((i / n) * Math.PI * 2, j / m); if (i < n && j < m) { const a = j * (n + 1) + i, b = a + n + 1; X.push(a, b, a + 1, a + 1, b, b + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((R.length / 2) * 3), 3)); g.setAttribute("aR", new THREE.BufferAttribute(new Float32Array(R), 2)); g.setIndex(X);
      const uniforms = { uChest: { value: chest.matrixWorld }, uBone: { value: hips.matrixWorld }, uLag: { value: new THREE.Vector3() }, uHem: { value: new THREE.Vector2(hem, open) }, uSway: { value: 0 } };
      const c = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader: CLOTH, fragmentShader: DEPTH, side: THREE.DoubleSide })); c.frustumCulled = false; scene.add(c);
      return { uniforms, mesh: c, on: hips, at: null, now: new THREE.Vector3(), v: new THREE.Vector3() };
  };
  const head = bone("Head"), swinging = [
    strands(44, (i, n) => { const y = 1 - 1.25 * ((i + 0.5) / n), r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; const z = Math.cos(a) * r; return [Math.sin(a) * r * 7.6, 9 + y * 9.4, (z > 0.45 && y < 0.55 ? -z : z) * 8.6]; }, 30, 0.8, head, [6, 5, 0.22]),
    cloth(bone("Spine2"), body.hips, 0.25, 1.05),
  ];
  // the others, who come later: more dancers, some with a hoop
  const flat = new THREE.ShaderMaterial({ vertexShader: "varying float vD; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vD = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: DEPTH, side: THREE.DoubleSide });
  const stick = (pts, r) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 14, r, 5), flat);
  const PEOPLE = [ // when they come (of the track), where on the wall (m from the middle), how far from the light, the channel that moves them, what they carry, which way they half turn
    [0.05, -3.4, 10.6, 5, "", 0.9], [0.11, 3.5, 10.2, 8, "", -0.9], [0.18, -6.3, 9.2, 11, "", 0.7], [0.25, 6.2, 8.6, 14, "hoop", -0.6], [0.36, -1.7, 6.6, 3, "", -0.8], [0.42, 1.9, 7.2, 17, "", 0.9],
    [0.52, -8.2, 7.8, 20, "", 1.0], [0.58, 8.0, 7.6, 13, "hoop", -1.0], [0.68, -4.7, 6.1, 16, "hoop", 0.4], [0.74, 4.7, 6.0, 9, "", -0.5]];
  const people = PEOPLE.map(([from, x, far, ch, prop, turn], i) => {
    const d = makeDancer(THREE, meta, geos, skin), on = (n) => d.bones[meta.bones.indexOf(n)], add = (n, m) => { m.traverse((o) => { o.frustumCulled = false; }); on(n).add(m); };
    if (prop === "hoop") { const g = new THREE.Mesh(new THREE.TorusGeometry(38, 1.5, 10, 96), flat); g.position.set(8, -34, 0); add("LeftHand", g); }
    d.root.visible = false; scene.add(d.root);
    const hair = strands(26, (k, n) => { const y = 1 - 1.2 * ((k + 0.5) / n), r = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.39996, z = Math.cos(a) * r; return [Math.sin(a) * r * 7.6, 9 + y * 9.4, (z > 0.45 && y < 0.55 ? -z : z) * 8.6]; }, 12 + 24 * ((i * 0.618) % 1), 0.9, on("Head"), [6, 5, 0.2]), wrap = cloth(on("Spine2"), d.hips, [0.22, 0.42, 0.30, 0.16, 0.50][i % 5], [1.05, 1.35, 1.1, 1.0, 1.5][i % 5]);
    return { ...d, from, x, far, ch, turn, i, side: Math.sign(x), phi: 0, hit: 0, size: 0.92 + 0.14 * ((i * 0.377) % 1), swings: [hair, wrap], now: d.animated.map(() => new THREE.Quaternion()), was: d.animated.map(() => new THREE.Quaternion()) };
  });
  const rt = new THREE.WebGLRenderTarget(SHADE, SHADE, { type: THREE.HalfFloatType, format: THREE.RGFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  // the cut figures: the light's picture of each as it stopped, and the distances made from them all
  const CUT = SHADE < 3000 ? 1024 : 2048, sheet = (type, filter, mips) => new THREE.WebGLRenderTarget(CUT, CUT, { type, format: THREE.RGFormat, depthBuffer: !!mips, minFilter: filter, magFilter: filter });
  let cuts = null; const cutCam = new THREE.PerspectiveCamera(30, 1, 0.2, 60), cutAt = new THREE.Matrix4(), figs = Array.from({ length: FIGURES }, () => new THREE.Vector4(0, 0, 0, 0)), done = new Float32Array(FIGURES).fill(-1); // -1 still loose; then how far its lines are cut, 0..1
  const flatScene = new THREE.Scene(), flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mats = Object.fromEntries(Object.entries({ SEED, FLOOD, DIST_ }).map(([k, f]) => [k, new THREE.ShaderMaterial({ vertexShader: FLAT, fragmentShader: f, depthTest: false, depthWrite: false, uniforms: { uA: { value: null }, uB: { value: null }, uN: { value: CUT }, uStep: { value: 1 }, uM: { value: 1 } } })])), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mats.SEED);
  quad.frustumCulled = false; flatScene.add(quad);
  const cam = new THREE.PerspectiveCamera(60, 1, 0.2, 60), V3 = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  const now = A.map(Q), was = A.map(Q), h = V3(), h2 = V3(), at = V3(), q = Q(), q2 = Q(), eu = new THREE.Euler(), X1 = new THREE.Vector3(1, 0, 0), clear = new THREE.Color();
  const dance = DANCES.map((n) => clips.find((c) => c.name === n)), st = { phi: 0, up: [0, 0] };
  // the others, at a moment: q how far through their track, b the beat clock, eye and yaw of the one who watches, wall: how far
  // the light is from the rock; kick 0..1, hits: the 24 channels' notes, dying away
  const ease = (a, b_, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b_ - a))); return k * k * (3 - 2 * k); }, tq = V3();
  const gather = (q_, b_, light, yaw, wall, floor, kick, hits, heat, sec) => {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), K = wall / 19.5, put = (o, x, f_, y) => { const l = (x * f_) / wall; o.position.set(light.x + fx * f_ - fz * l, y, light.z + fz * f_ + fx * l); };
    for (const d of people) {
      const a = ease(d.from, d.from + 0.045, q_), go = Math.max(0, Math.min(1, (q_ - SETS(d.i)) / WALKS)), near = go * go * (3 - 2 * go), hold = ease(0.90, 1, go), here = a > 0 && done[d.i] < 1; d.go = go; d.root.visible = here; for (const s of d.swings) s.mesh.visible = here;
      if (d.clock === undefined || Math.abs(b_ - d.last) > 8) d.clock = b_; else d.clock += (b_ - d.last) * (1 - hold); d.last = b_; if (!here) continue; // at the rock they come to a stop
      const b = d.clock;
      pose(b + d.i * 23, d.now, h, d.i); const into = (((b + d.i * 23) % LONG) + LONG) % LONG;
      if (into < BLEND) { const k = into / BLEND; pose(b + d.i * 23 - 1e-3 - into, d.was, h2, d.i, into); const m = k * k * (3 - 2 * k); for (let i = 0; i < d.now.length; i += 1) d.now[i].slerpQuaternions(d.was[i], d.now[i], m); h.lerpVectors(h2, h, m); }
      const B = d.animated; for (let i = 0; i < B.length; i += 1) B[i].quaternion.copy(d.now[i]);
      const f = eu.setFromQuaternion(B[0].quaternion, "YXZ").y; B[0].quaternion.premultiply(q.setFromAxisAngle(at.set(0, 1, 0), -f + 0.4 * Math.sin(f)));
      d.hit += (hits[d.ch] * (1 - hold) - d.hit) * (1 - Math.exp(-sec / 0.025)); // already round: it rises before its note and is highest on it
      for (let s = 0; s < 2; s += 1) { // their own voice throws the arms up; between its notes they sway
        const g = s ? -1 : 1, arm = s ? 11 : 7, w = 0.5 + 0.5 * Math.sin((b * Math.PI) / 16 + d.i * 1.9 + s * 2.4), up = Math.min(0.94, 0.62 * w * (0.4 + 0.6 * heat) + 0.62 * d.hit * (s === d.i % 2 ? 1 : 0.55) + 0.50 * near * (0.55 + 0.45 * w)), wave = Math.sin((b * Math.PI) / 2 + s * 1.6 + d.i) * 0.22;
        B[arm].quaternion.slerp(q.setFromEuler(eu.set(-0.25 + wave * 0.5, 0, g * (0.95 + wave + 0.25 * d.hit))), up); B[arm + 1].quaternion.slerp(q.setFromEuler(eu.set(0, 0, g * (0.6 - wave - 0.35 * d.hit))), up * 0.85);
      }
      d.phi += (0.34 * kick * (1 - hold) - d.phi) * (1 - Math.exp(-sec / 0.02)); for (const [i, k] of BOUNCE) B[i].quaternion.multiply(q2.setFromAxisAngle(X1, d.phi * k)); B[4].quaternion.multiply(q2.setFromAxisAngle(X1, 0.45 * d.phi));
      d.hips.position.set(0, h.y, 0); d.root.scale.setScalar(d.size); d.root.position.set(0, 0, 0); d.root.rotation.y = yaw + d.turn + 0.5 * Math.sin((b * Math.PI) / 32 + d.i); d.root.rotation.y += (yaw + 0.35 * Math.sign(d.turn) - d.root.rotation.y) * near; d.root.updateMatrixWorld(true);
      let low = 9; for (const t of d.feet) low = Math.min(low, t.bone.getWorldPosition(at).y - t.rest * d.size);
      const x0 = d.x * a + d.side * 15 * (1 - a) + 0.35 * Math.sin((b * Math.PI) / 16 + d.i * 2) * (1 - near), up_ = ease(0.55, 1, go); // the last of the way is up the rock
      put(d.root, x0 + (PLACES[d.i][0] - x0) * near, d.far * K + (wall - 0.75 - d.far * K) * near, floor - low + 0.10 * d.hit + PLACES[d.i][1] * up_); d.root.updateMatrixWorld(true);
      for (const s of d.swings) { s.on.getWorldPosition(at); if (!s.at || s.at.distanceTo(at) > 0.6) s.at = at.clone(); const dt = Math.max(1e-3, sec);
      for (const e of ["x", "y", "z"]) { const pull = Math.max(-1.3, Math.min(1.3, (-(at[e] - s.at[e]) / dt) * (e === "y" ? 0.25 : 0.75))); s.v[e] += ((pull - s.now[e]) * 90 - s.v[e] * 9) * Math.min(0.03, dt); s.now[e] += s.v[e] * Math.min(0.03, dt); } s.at.copy(at); s.uniforms.uLag.value.copy(s.now); s.uniforms.uSway.value += sec * 1.7; }
    }
    const k = ease(0.845, 0.925, q_); // the one who watches goes last
    if (k > 0) { const r = body.root.position, gone = Math.hypot(r.x - light.x, r.z - light.z), on = (wall - 0.75 - gone) * k; r.x += fx * on; r.z += fz * on; r.y += 0.34 * ease(0.6, 1, k); body.root.updateMatrixWorld(true); }
  };
  // which dance, and how far into it: a new one every sixteen bars, each melting into the next over six; at half the beat, so it flows
  const pose = (b, out, hip, shift = 0, past = 0) => { // the dances run there and back, so they never jump at their ends
    const n = Math.floor(b / LONG), c = dance[(((n + shift) % dance.length) + dance.length) % dance.length], span = c.marks.length - 1.01, u = ((b - n * LONG + past) / KICKS[c.name]) + (n % 3) * 1.0, w = ((u % (span * 2)) + span * 2) % (span * 2);
    sample(c, frameAt(c, w < span ? w : span * 2 - w), out, hip);
  };
  // at rest: standing easy, arms down by the sides, weight a little on one leg, quite still
  const EASE = { 1: [0.03, 0, 0.02], 2: [0.02, 0, -0.02], 4: [0.06, 0, 0], 5: [0.04, 0.10, 0.03], 7: [0.06, 0, -1.27], 8: [0, -0.24, -0.04], 9: [0, -0.1, -0.05], 11: [0.10, 0, 1.24], 12: [0, 0.30, 0.04], 13: [0, 0.1, 0.05], 14: [-0.02, 0.10, 0.07], 15: [0.04, 0, 0], 16: [-0.02, 0, -0.07], 18: [-0.10, -0.14, -0.09], 19: [0.20, 0, 0], 20: [-0.10, 0, 0.09] };
  const stand = A.map((_, i) => Q().setFromEuler(new THREE.Euler(...(EASE[i] || [0, 0, 0]))));
  const state = { quick: 0 }, show = (on) => { body.root.visible = on; for (const s of swinging) s.mesh.visible = on; };
  return {
    gather, figs, cutAt, get cut() { return cuts ? cuts[3].texture : null; },
    alone() { for (const d of people) { d.root.visible = false; for (const s of d.swings) s.mesh.visible = false; } show(true); done.fill(-1); },
    // whoever has reached the rock is cut into it, one a frame; q as above, jump: we have just been moved to this moment
    settle(renderer, q_, light, yaw, wall, floor, hits, jump, sec) {
      const there = (i) => (i < 10 ? q_ >= SETS(i) + WALKS : q_ >= LAST); let next = -1, any = false;
      for (let i = 0; i < FIGURES; i += 1) { if (done[i] >= 0 && !there(i)) { done.fill(-1); cuts = cuts && (cuts.fresh = true, cuts); break; } }
      for (let i = 0; i < FIGURES; i += 1) { if (done[i] >= 0) { any = true; done[i] = Math.min(1, done[i] + (state.quick ? 1 : sec / 3.6)); } else if (next < 0 && there(i)) next = i; }
      if (jump) state.quick = 30; else if (state.quick) state.quick -= 1;
      show(done[10] < 1);
      for (let i = 0; i < FIGURES; i += 1) { figs[i].z = Math.max(0, done[i]); figs[i].w = i < 10 ? hits[people[i].ch] : hits[2]; }
      if (next < 0) return any;
      if (!cuts) { cuts = [sheet(THREE.HalfFloatType, THREE.NearestFilter, true), sheet(THREE.HalfFloatType, THREE.NearestFilter), sheet(THREE.HalfFloatType, THREE.NearestFilter), sheet(THREE.HalfFloatType, THREE.LinearFilter)]; cuts.fresh = true; }
      const half = 6.4 / wall, rise = 2.75; // the piece of wall they share: 12.8 metres of it
      cutCam.position.copy(light); cutCam.fov = (Math.atan(half) * 360) / Math.PI; cutCam.lookAt(at.set(light.x + Math.sin(yaw) * wall, floor + rise, light.z + Math.cos(yaw) * wall)); cutCam.updateProjectionMatrix(); cutCam.updateMatrixWorld(true); cutAt.multiplyMatrices(cutCam.projectionMatrix, cutCam.matrixWorldInverse);
      const who = people.map((d) => d.root.visible); people.forEach((d, i) => { const on = i === next; d.root.visible = on; for (const s of d.swings) s.mesh.visible = on; }); show(next === 10);
      const mid = next < 10 ? people[next].hips.getWorldPosition(h2) : body.hips.getWorldPosition(h2), p = h2.clone().applyMatrix4(cutAt); figs[next].x = p.x * 0.5 + 0.5; figs[next].y = p.y * 0.5 + 0.5; void mid;
      renderer.getClearColor(clear); const a = renderer.getClearAlpha(), target = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false; renderer.setClearColor(0x000000, 0);
      renderer.setRenderTarget(cuts[0]); if (cuts.fresh) { renderer.clear(); cuts.fresh = false; } else renderer.clearDepth(); renderer.render(scene, cutCam);
      const pass = (m, from, to, k = 1) => { quad.material = m; m.uniforms.uA.value = from; m.uniforms.uStep.value = k; renderer.setRenderTarget(to); renderer.render(flatScene, flatCam); };
      pass(mats.SEED, cuts[0].texture, cuts[1]); let from = 1; for (let k = CUT / 4; k >= 1; k /= 2) { pass(mats.FLOOD, cuts[from].texture, cuts[3 - from], k); from = 3 - from; }
      mats.DIST_.uniforms.uB.value = cuts[0].texture; mats.DIST_.uniforms.uM.value = (2 * half * wall) / CUT; pass(mats.DIST_, cuts[from].texture, cuts[3]);
      renderer.setRenderTarget(target); renderer.setClearColor(clear, a); renderer.autoClear = auto;
      people.forEach((d, i) => { d.root.visible = who[i]; for (const s of d.swings) s.mesh.visible = who[i]; }); show(true); done[next] = state.quick ? 1 : 0; figs[next].z = done[next];
      return true;
    },
    texture: rt.texture, matrix: new THREE.Matrix4(), near: 3, wide: 1.2,
    // b: the beat clock; eye: where the head is; yaw: the way they face; floor; lift: how far off it; kick 0..1; heat 0..1; rest: 1 standing
    update(b, eye, yaw, floor, lift, kick, heat, sec, rest = 0) {
      pose(b, now, h);
      const into = (b / LONG - Math.floor(b / LONG)) * LONG;
      if (into < BLEND) { // still leaving the last one
        const k = into / BLEND, m = k * k * k * (k * (6 * k - 15) + 10), n = Math.floor(b / LONG) - 1, c = dance[((n % dance.length) + dance.length) % dance.length], span = c.marks.length - 1.01, u = (b - n * LONG) / KICKS[c.name] + (((n % 3) + 3) % 3), w = u % (span * 2);
        sample(c, frameAt(c, w < span ? w : span * 2 - w), was, h2);
        for (let i = 0; i < A.length; i += 1) now[i].slerpQuaternions(was[i], now[i], m);
        h.lerpVectors(h2, h, m);
      }
      for (let i = 0; i < A.length; i += 1) A[i].quaternion.copy(now[i]);
      // the capture turns about the room; here they face the way they travel, with a third of that turning left in
      const f = eu.setFromQuaternion(A[0].quaternion, "YXZ").y;
      A[0].quaternion.premultiply(q.setFromAxisAngle(at.set(0, 1, 0), -f + 0.5 * Math.sin(f) + 0.55 * Math.sin(b * Math.PI / 24)));
      // arms thrown up: one, the other, both, by the phrase; swaying on the beat, more of it the hotter the track
      const ph = b * Math.PI / 32, want = [0.5 + 0.5 * Math.sin(ph), 0.5 + 0.5 * Math.sin(ph * 1.37 + 2)];
      for (let s = 0; s < 2; s += 1) {
        const g = s ? -1 : 1, arm = s ? 11 : 7, up = Math.min(0.92, (0.45 + 0.6 * heat) * Math.min(1, want[s] * 1.5)), wave = Math.sin(b * Math.PI / 2 + s * 1.6) * 0.24;
        A[arm].quaternion.slerp(q.setFromEuler(eu.set(-0.25 + wave * 0.6, 0, g * (1.0 + wave))), up);
        A[arm + 1].quaternion.slerp(q.setFromEuler(eu.set(0, 0, g * (0.55 - wave * 1.3))), up * 0.85);
        A[arm + 2].quaternion.slerp(q.setFromEuler(eu.set(0, 0, -g * (0.25 + wave * 1.6))), up * 0.6);
      }
      if (rest > 0.001) {
        const m = rest * rest * (3 - 2 * rest);
        for (let i = 0; i < A.length; i += 1) A[i].quaternion.slerp(stand[i], m);
      }
      st.phi += (0.26 * kick - st.phi) * Math.min(1, sec * 9);
      for (const [i, k] of BOUNCE) A[i].quaternion.multiply(q2.setFromAxisAngle(X1, st.phi * k));
      A[4].quaternion.multiply(q2.setFromAxisAngle(X1, 0.4 * st.phi));
      body.hips.position.set(0, h.y, 0);
      body.root.rotation.y = yaw; body.root.position.set(0, 0, 0); body.root.updateMatrixWorld(true);
      let low = 9; for (const t of body.feet) low = Math.min(low, t.bone.getWorldPosition(at).y - t.rest);
      head.getWorldPosition(at);
      body.root.position.set(eye.x - at.x, floor - low + Math.max(0, lift), eye.z - at.z); body.root.updateMatrixWorld(true);
      for (const s of swinging) { // hair and skirt: pulled back by the way they move, springing after
        s.on.getWorldPosition(at);
        if (!s.at || s.at.distanceTo(at) > 0.6) s.at = at.clone();
        const dt = Math.max(1e-3, sec);
        for (const a of ["x", "y", "z"]) { const pull = Math.max(-1.3, Math.min(1.3, (-(at[a] - s.at[a]) / dt) * (a === "y" ? 0.25 : 0.75))); s.v[a] += ((pull - s.now[a]) * 90 - s.v[a] * 9) * Math.min(0.03, dt); s.now[a] += s.v[a] * Math.min(0.03, dt); }
        s.at.copy(at); s.uniforms.uLag.value.copy(s.now); s.uniforms.uSway.value += sec * 1.7 * (1 - rest);
      }
    },
    // open: how far the picture has widened from the one dancer to the whole wall (way: where it lies)
    render(renderer, light, eye, floor, open = 0, way = null, K = 1) {
      cam.position.copy(light); cam.lookAt(at.set(eye.x, (eye.y + floor) / 2 + 0.25, eye.z)); this.near = cam.position.distanceTo(at); if (open > 0) cam.lookAt(at.lerp(tq.copy(light).addScaledVector(way, this.near).setY(light.y + (0.24 / K) * this.near), open)); const half = (SPAN / this.near) * (1 - open) + (0.62 / K) * open; this.wide = 2 * half; cam.fov = (Math.atan(half) * 360) / Math.PI; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      this.matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      renderer.getClearColor(clear); const a = renderer.getClearAlpha(), target = renderer.getRenderTarget(), auto = renderer.autoClear;
      renderer.autoClear = true; renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(rt); renderer.render(scene, cam);
      renderer.setRenderTarget(target); renderer.setClearColor(clear, a); renderer.autoClear = auto;
    },
  };
}
