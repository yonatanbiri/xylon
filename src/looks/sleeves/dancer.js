import { fetchData } from "../../core/util.js";
import { V, BOUNCE, decodeClips, sample, frameAt } from "../sunshine/dance.js";
import { bodyGeometries, makeDancer, slimBody } from "../sunshine/world.js";

// Someone dancing, never seen themselves: only the shadow they throw. Sunshine's body and motion-captured dances,
// in a loose shirt and wide trousers, with wild hair, all of it swinging after them, drawn from where the light stands into a small
// picture (red: how much of the light is taken; green: that times how far from the light), which the rock then
// reads. Its smaller and smaller copies are the soft edge a shadow gets, the further it falls behind the body.
const DANCES = ["55_02", "60_01", "94_01", "60_03", "93_08", "94_01"], KICKS = { "60_01": 4, "60_03": 4, "93_08": 4, "55_02": 2, "94_01": 4 }, LONG = 64, BLEND = 24;
export const SHADE = 1024, SPAN = 1.5; // the picture's side, and how much room round the body's middle it covers (metres)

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

// clothes: the body let out into a loose shirt with wide sleeves and wide trousers (centimetres off the skin)
const LOOSE = { Spine: 3.5, Spine1: 3.5, Spine2: 2.5, Hips: 4, LeftUpLeg: 4, RightUpLeg: 4, LeftLeg: 5, RightLeg: 5, LeftArm: 3.2, RightArm: 3.2, LeftForeArm: 2.4, RightForeArm: 2.4 };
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
// the shirt's long skirts and body: one piece of cloth from under the arms to the thighs, falling in folds and swinging
const CLOTH = /* glsl */ `
attribute vec2 aR; uniform mat4 uChest, uBone; uniform vec3 uLag; uniform float uSway; varying float vD;
void main() { // aR: round it, down it
  float t = aR.y, a = aR.x, low = max(0.0, (t - 0.45) / 0.55), folds = sin(a * 7.0 + 0.6 * sin(uSway * 0.7)) * 0.5 + sin(a * 11.0 + 2.0) * 0.3;
  vec3 c0 = (uChest * vec4(0.0, 4.0, 0.0, 1.0)).xyz, c1 = (uBone * vec4(0.0, 2.0, 0.0, 1.0)).xyz;
  vec3 x = normalize(mix((uChest * vec4(1.0, 0.0, 0.0, 0.0)).xyz, (uBone * vec4(1.0, 0.0, 0.0, 0.0)).xyz, min(1.0, t * 2.0))), z = normalize(mix((uChest * vec4(0.0, 0.0, 1.0, 0.0)).xyz, (uBone * vec4(0.0, 0.0, 1.0, 0.0)).xyz, min(1.0, t * 2.0)));
  vec3 at = t < 0.45 ? mix(c0, c1, t / 0.45) : c1 + (vec3(0.0, -0.24, 0.0) + uLag * 0.24 * low) * low;
  vec2 r = mix(vec2(0.18, 0.15), vec2(0.225, 0.19), smoothstep(0.1, 1.0, t)) * (1.0 + 0.12 * folds * low);
  at += x * sin(a) * r.x + z * cos(a) * r.y; at.y += 0.05 * low * sin(a * 2.0 + 1.0) + 0.03 * low * folds;
  vD = distance(at, cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;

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
    return { uniforms, on, at: null, now: new THREE.Vector3(), v: new THREE.Vector3(), swing: 0 };
  };
  const head = bone("Head"), swinging = [
    strands(44, (i, n) => { const y = 1 - 1.25 * ((i + 0.5) / n), r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996; const z = Math.cos(a) * r; return [Math.sin(a) * r * 7.6, 9 + y * 9.4, (z > 0.45 && y < 0.55 ? -z : z) * 8.6]; }, 30, 0.8, head, [6, 5, 0.22]),
    ((n, m) => { // the shirt
      const R = [], X = []; for (let j = 0; j <= m; j += 1) for (let i = 0; i <= n; i += 1) { R.push((i / n) * Math.PI * 2, j / m); if (i < n && j < m) { const a = j * (n + 1) + i, b = a + n + 1; X.push(a, b, a + 1, a + 1, b, b + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array((R.length / 2) * 3), 3)); g.setAttribute("aR", new THREE.BufferAttribute(new Float32Array(R), 2)); g.setIndex(X);
      const uniforms = { uChest: { value: bone("Spine2").matrixWorld }, uBone: { value: body.hips.matrixWorld }, uLag: { value: new THREE.Vector3() }, uSway: { value: 0 } };
      const c = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader: CLOTH, fragmentShader: DEPTH, side: THREE.DoubleSide })); c.frustumCulled = false; scene.add(c);
      return { uniforms, on: body.hips, at: null, now: new THREE.Vector3(), v: new THREE.Vector3() };
    })(72, 18),
  ];
  const rt = new THREE.WebGLRenderTarget(SHADE, SHADE, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  const cam = new THREE.PerspectiveCamera(60, 1, 0.2, 12), V3 = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  const now = A.map(Q), was = A.map(Q), h = V3(), h2 = V3(), at = V3(), q = Q(), q2 = Q(), eu = new THREE.Euler(), X1 = new THREE.Vector3(1, 0, 0), clear = new THREE.Color();
  const dance = DANCES.map((n) => clips.find((c) => c.name === n)), st = { phi: 0, up: [0, 0] };
  // which dance, and how far into it: a new one every sixteen bars, each melting into the next over six; at half the beat, so it flows
  const pose = (b, out, hip) => { // the dances run there and back, so they never jump at their ends
    const n = Math.floor(b / LONG), c = dance[((n % dance.length) + dance.length) % dance.length], span = c.marks.length - 1.01, u = ((b - n * LONG) / KICKS[c.name]) + (n % 3) * 1.0, w = ((u % (span * 2)) + span * 2) % (span * 2);
    sample(c, frameAt(c, w < span ? w : span * 2 - w), out, hip);
  };
  // at rest: standing easy, arms down by the sides, weight a little on one leg, breathing
  const EASE = { 1: [0.03, 0, 0.02], 2: [0.02, 0, -0.02], 4: [0.06, 0, 0], 5: [0.04, 0.10, 0.03], 7: [0.06, 0, -1.27], 8: [0, -0.24, -0.04], 9: [0, -0.1, -0.05], 11: [0.10, 0, 1.24], 12: [0, 0.30, 0.04], 13: [0, 0.1, 0.05], 14: [-0.02, 0.10, 0.07], 15: [0.04, 0, 0], 16: [-0.02, 0, -0.07], 18: [-0.10, -0.14, -0.09], 19: [0.20, 0, 0], 20: [-0.10, 0, 0.09] };
  const stand = A.map((_, i) => Q().setFromEuler(new THREE.Euler(...(EASE[i] || [0, 0, 0]))));
  let air = 0;
  return {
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
        air += sec * 1.3; const m = rest * rest * (3 - 2 * rest), breath = 0.012 * Math.sin(air);
        for (let i = 0; i < A.length; i += 1) A[i].quaternion.slerp(q.copy(stand[i]).multiply(q2.setFromAxisAngle(X1, i === 2 || i === 3 ? -breath : i === 4 ? breath : 0)), m);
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
        s.at.copy(at); s.uniforms.uLag.value.copy(s.now); s.uniforms.uSway.value += sec * 1.7;
      }
    },
    render(renderer, light, eye, floor) {
      cam.position.copy(light); cam.lookAt(at.set(eye.x, (eye.y + floor) / 2 + 0.25, eye.z)); this.near = cam.position.distanceTo(at); this.wide = (2 * SPAN) / this.near; cam.fov = (Math.atan(SPAN / this.near) * 360) / Math.PI; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      this.matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      renderer.getClearColor(clear); const a = renderer.getClearAlpha(), target = renderer.getRenderTarget(), auto = renderer.autoClear;
      renderer.autoClear = true; renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(rt); renderer.render(scene, cam);
      renderer.setRenderTarget(target); renderer.setClearColor(clear, a); renderer.autoClear = auto;
    },
  };
}
