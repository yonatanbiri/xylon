import { loadPeople, makePerson, program, dance, reach, standing, give } from "../people.js";

// Someone dancing, never seen themselves: only the shadow they throw. Bare human bodies moved by real dancers' recorded
// routines (people.js), nothing added to what they did but the hair that swings after them, drawn from where the light
// stands into a small picture (red: how much of the light is taken; green: that times how far from the light), which the
// rock then reads. Its smaller and smaller copies are the soft edge a shadow gets, the further it falls behind the body.
// each dances their own dance all the way through: one real person's routine to each of them, no two the same, danced across
// two kicks so it flows, and coming round again where its pose returns; and a moment of it is how they stand at last, cut into the rock
const PACE = 0.5, ROUND = 8, KNEES = 0.16, SOLO = "gJB_d08_mJB5_ch13", SOLO_LAST = 54;
const OWN = [["gJS_d03", 22], ["gHO_d19", 22], ["gLH_d18", 26], ["gJB_d08_mJB5_ch14", 30], ["gLH_d17", 54], ["gWA_d26", 22], ["gHO_d21", 34], ["gJB_d07", 42], ["gWA_d25", 38], ["gMH_d22", 14]];
export const SHADE = Math.min(window.screen.width, window.screen.height) < 600 ? 2048 : 2560, SPAN = 1.5; // the picture's width (it is half as high: nothing falls higher or lower), and how much room round the body's middle it covers (metres)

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

// at the end each of them dances up to the rock and stays in it, cut into it. The figure is taken from the light's own
// picture of them at that moment and turned into a map of distances (how far, in metres, to the nearest edge; below
// nothing inside), once, by jump flooding; the rock cuts its lines from that (cave.js)
const FLAT = "varying vec2 vQ; void main() { vQ = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const SEED = "varying vec2 vQ; uniform sampler2D uA; uniform float uN; void main() { float e = 1.0 / uN, m = step(0.5, texture2D(uA, vQ).r); bool on = m != step(0.5, texture2D(uA, vQ + vec2(e, 0.0)).r) || m != step(0.5, texture2D(uA, vQ - vec2(e, 0.0)).r) || m != step(0.5, texture2D(uA, vQ + vec2(0.0, e)).r) || m != step(0.5, texture2D(uA, vQ - vec2(0.0, e)).r); gl_FragColor = vec4(on ? vec2(0.0) : vec2(9000.0), 0.0, 1.0); }";
const FLOOD = "varying vec2 vQ; uniform sampler2D uA; uniform float uN, uStep; void main() { vec2 best = vec2(9000.0); float l = 1e9; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 n = vec2(float(x), float(y)) * uStep, at = vQ + n / uN; if (at.x < 0.0 || at.y < 0.0 || at.x > 1.0 || at.y > 1.0) continue; vec2 o = texture2D(uA, at).rg; if (o.x > 8000.0) continue; o += n; float d = dot(o, o); if (d < l) { l = d; best = o; } } gl_FragColor = vec4(best, 0.0, 1.0); }";
const DIST_ = "varying vec2 vQ; uniform sampler2D uA, uB, uC; uniform float uN, uM, uId; float at(vec2 q) { vec2 o = texture2D(uA, q).rg; return min(length(o), 4000.0) * (texture2D(uB, q).r > 0.5 ? -1.0 : 1.0); } void main() { float d = 0.0, w = 0.0; for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { float k = exp(-0.4 * float(x * x + y * y)); d += k * at(vQ + vec2(float(x), float(y)) / uN); w += k; } d *= uM / w; vec2 o = texture2D(uC, vQ).rg; gl_FragColor = vec4(d, uId < 0.0 || d < o.r - 0.0005 ? abs(uId) - 1.0 : o.g, 0.0, 1.0); }"; // and whose it is: whoever came nearest (uId: from 1; less than nothing, nobody before them)
export const FIGURES = 11;
const NARROW = window.innerWidth < window.innerHeight * 0.7 ? 0.8 : 1, PLACES = [[-1.25, 2.45], [1.25, 2.55], [-3.6, 2.30], [3.6, 2.40], [-1.45, 0.22], [1.45, 0.26], [-4.75, 0.24], [4.75, 0.20], [-3.05, 0.18], [3.05, 0.22]].map(([x, y]) => [x * NARROW, y]); // where on the wall each ends (metres from its middle, and off the floor)
const SETS = (i) => 0.64 + 0.016 * i, WALKS = 0.095, LAST = 0.93; // when each sets off, how long it takes, and when the one who watches joins them (of the track)

export async function createShade(THREE) {
  const data = await loadPeople(), skin = new THREE.ShaderMaterial({
    vertexShader: "#include <common>\n#include <skinning_pars_vertex>\nvarying float vD; void main() {\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\n vec4 w = modelMatrix * vec4(transformed, 1.0); vD = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: DEPTH, side: THREE.DoubleSide,
  });
  const body = makePerson(THREE, data, 0, skin), A = body.bones, scene = new THREE.Scene();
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
  // hair grows from the skull: found from the body itself, the top of the head and how wide it is there
  const hair = (p, n, long, thick) => {
    if (!p.person.skull) { const g = p.meshes[0].geometry, P = g.attributes.position, I = g.attributes.skinIndex; let top = 0, back = 9, wide = 0; for (let v = 0; v < P.count; v += 1) if (I.getX(v) === 15) { top = Math.max(top, P.getY(v)); back = Math.min(back, P.getZ(v)); } for (let v = 0; v < P.count; v += 1) if (I.getX(v) === 15 && P.getY(v) > top - 0.09) wide = Math.max(wide, Math.abs(P.getX(v))); p.person.skull = [top - 0.098 - p.person.rest[15][1], back + 0.099 - p.person.rest[15][2], wide]; }
    const [y0, z0, w] = p.person.skull; return strands(n, (i) => { const y = 1 - 1.25 * ((i + 0.5) / n), r_ = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, z = Math.cos(a) * r_; return [Math.sin(a) * r_ * w, y0 + y * 0.098, z0 + (z > 0.35 && y < 0.6 ? -z : z) * 0.099]; }, long, thick, p.named("head"), [y0, 5, 0.18]);
  };
  const head = body.named("head"), swinging = [hair(body, 60, 30, 0.7)];
  // the others, who come later: more dancers, some with a hoop
  const flat = new THREE.ShaderMaterial({ vertexShader: "varying float vD; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vD = distance(w.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: DEPTH, side: THREE.DoubleSide });
  const PEOPLE = [ // when they come (of the track), where on the wall (m from the middle), how far from the light, the channel whose notes light them once they are cut, which way they half turn, who they are
    // (no nearer the light than this: closer, the chest fills the rock while the legs run thin along the floor)
    [0.05, -3.5, 11.6, 5, 0.35, 1], [0.11, 3.6, 11.4, 8, -0.35, 5], [0.18, -6.7, 10.9, 11, 0.4, 2], [0.25, 6.7, 10.6, 14, -0.4, 3], [0.36, -1.8, 9.6, 3, -0.3, 4], [0.42, 1.9, 9.8, 17, 0.3, 0],
    [0.52, -8.3, 10.4, 20, 0.5, 5], [0.58, 8.3, 10.2, 13, -0.5, 1], [0.68, -5.1, 9.3, 16, 0.3, 3], [0.74, 5.1, 9.2, 9, -0.3, 2]];
  const LONG = [0, 0, 26, 22, 0, 34], people = PEOPLE.map(([from, x_, far, ch, turn, who], i) => { const x = x_ * (NARROW < 1 ? 0.58 : 0.92); // hair by person: none for those who shave it
    const d = makePerson(THREE, data, who, skin); d.root.visible = false; scene.add(d.root);
    return { ...d, from, x, far, ch, turn, i, side: Math.sign(x), size: 0.95 + 0.08 * ((i * 0.377) % 1), swings: LONG[who] || who === 0 ? [hair(d, 44, LONG[who] || 30, 0.7)] : [], show: program(THREE, data, [[OWN[i][0], PACE]], ROUND) };
  });
  const rt = new THREE.WebGLRenderTarget(SHADE, SHADE / 2, { type: THREE.HalfFloatType, format: THREE.RGFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  // the cut figures: the light's picture of each as it stopped, and the distances made from them all
  const CUT = SHADE < 2500 ? 1024 : 2048, sheet = (type, filter, mips) => new THREE.WebGLRenderTarget(CUT, CUT, { type, format: THREE.RGFormat, depthBuffer: !!mips, minFilter: filter, magFilter: filter });
  let cuts = null; const cutCam = new THREE.PerspectiveCamera(30, 1, 0.2, 60), cutAt = new THREE.Matrix4(), figs = Array.from({ length: FIGURES }, () => new THREE.Vector4(0, 0, 0, 0)), done = new Float32Array(FIGURES).fill(-1); // -1 still loose; then how far its lines are cut, 0..1
  const flatScene = new THREE.Scene(), flatCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mats = Object.fromEntries(Object.entries({ SEED, FLOOD, DIST_ }).map(([k, f]) => [k, new THREE.ShaderMaterial({ vertexShader: FLAT, fragmentShader: f, depthTest: false, depthWrite: false, uniforms: { uA: { value: null }, uB: { value: null }, uC: { value: null }, uId: { value: 1 }, uN: { value: CUT }, uStep: { value: 1 }, uM: { value: 1 } } })])), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mats.SEED);
  quad.frustumCulled = false; flatScene.add(quad);
  const cam = new THREE.PerspectiveCamera(60, 2, 0.2, 60), V3 = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
  const N = data.joints, now = Array.from({ length: N }, Q), was = Array.from({ length: N }, Q), h = V3(), h2 = V3(), at = V3(), q = Q(), clear = new THREE.Color(), solo = program(THREE, data, [[SOLO, PACE]], ROUND), easy = standing(THREE, data);
  // the others, at a moment: q how far through their track, b the beat clock, eye and yaw of the one who watches, wall: how far
  // the light is from the rock; rest: 1 standing easy
  const ease = (a, b_, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b_ - a))); return k * k * (3 - 2 * k); }, tq = V3();
  const gather = (q_, b_, light, yaw, wall, floor, rest, sec) => {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), K = wall / 19.5, put = (o, x, f_, y) => { const l = (x * f_) / wall; o.position.set(light.x + fx * f_ - fz * l, y, light.z + fz * f_ + fx * l); };
    for (const d of people) {
      const a = ease(d.from, d.from + 0.045, q_), go = Math.max(0, Math.min(1, (q_ - SETS(d.i)) / WALKS)), near = go * go * (3 - 2 * go), hold = ease(0.76, 0.99, go), here = a > 0 && done[d.i] < 1; d.go = go; d.root.visible = here; for (const s of d.swings) s.mesh.visible = here;
      if (!here) continue;
      d.show.play(b_ + d.i * 47, now, h);
      if (hold > 0) { dance(data, OWN[d.i][0], OWN[d.i][1], was, h2); for (let j = 0; j < N; j += 1) now[j].slerp(was[j], hold); h.lerp(h2.set(0, 0, 0), hold); } // at the rock they come to a stop, in a moment of their own
      if (rest > 0.001) { const m = rest * rest * (3 - 2 * rest) * (1 - hold); for (let j = 0; j < N; j += 1) now[j].slerp(easy[j], m); h.y *= 1 - m; }
      give(now, b_, KNEES * (1 - rest) * (1 - hold), q);
      for (let j = 0; j < N; j += 1) d.bones[j].quaternion.copy(now[j]);
      d.bones[0].position.set(0, 0, 0); d.root.scale.setScalar(d.size); d.root.position.set(0, 0, 0); d.root.rotation.y = yaw + d.turn * (1 - near); d.root.updateMatrixWorld(true);
      const low = reach(d, at), x0 = d.x * a + d.side * 15 * (1 - a), up_ = ease(0.55, 1, go), roam = 1 - near; // the last of the way is up the rock
      put(d.root, x0 + (PLACES[d.i][0] - x0) * near + 0.55 * h.x * d.size * roam, d.far * K + (wall - 0.75 - d.far * K) * near + 0.6 * h.z * d.size * roam, floor - low + h.y * d.size + PLACES[d.i][1] * up_); d.root.updateMatrixWorld(true);
      for (const s of d.swings) { s.on.getWorldPosition(at); if (!s.at || s.at.distanceTo(at) > 0.6) s.at = at.clone(); const dt = Math.max(1e-3, sec);
      for (const e of ["x", "y", "z"]) { const pull = Math.max(-1.3, Math.min(1.3, (-(at[e] - s.at[e]) / dt) * (e === "y" ? 0.25 : 0.75))); s.v[e] += ((pull - s.now[e]) * 90 - s.v[e] * 9) * Math.min(0.03, dt); s.now[e] += s.v[e] * Math.min(0.03, dt); } s.at.copy(at); s.uniforms.uLag.value.copy(s.now); s.uniforms.uSway.value += sec * 1.7; }
    }
    const k = ease(0.845, 0.925, q_); // the one who watches goes last
    if (k > 0) { const r = body.root.position, gone = Math.hypot(r.x - light.x, r.z - light.z), on = (wall - 0.75 - gone) * k; r.x += fx * on; r.z += fz * on; r.y += 0.34 * ease(0.6, 1, k); body.root.updateMatrixWorld(true); }
  };
  const state = { quick: 0 }, tq_ = Q(), show = (on) => { body.root.visible = on; for (const s of swinging) s.mesh.visible = on; };
  const brow = V3(), look = Q(), ey = new THREE.Euler();
  return {
    // through their own eyes: where the eyes are and which way the head is turned (yaw, pitch, roll, over the way they face)
    eyes(out, yaw) { const [y0, z0] = body.person.skull; head.updateWorldMatrix(true, false); out.at.copy(brow.set(0, y0 - 0.02, z0 + 0.09).applyMatrix4(head.matrixWorld)); head.getWorldQuaternion(look); ey.setFromQuaternion(look, "YXZ"); out.yaw = Math.atan2(Math.sin(ey.y - yaw), Math.cos(ey.y - yaw)); out.pitch = ey.x; out.roll = ey.z; return out; },
    // the same, a little ahead in the dance (what is drawn is set again by update)
    ahead(out, b, eye, yaw, floor, rest, q) { this.update(b, eye, yaw, floor, 0, rest, q, true); return this.eyes(out, yaw); },
    // and their own arms, from the shoulder down, to be drawn in the cave itself
    arms(material) {
      const g = body.meshes[0].geometry, I = g.attributes.skinIndex, W = g.attributes.skinWeight, X = g.index, keep = [], arm = (v) => { let w = 0; for (let j = 0; j < 4; j += 1) if (I.getComponent(v, j) >= 16) w += W.getComponent(v, j); return w > 0.6; };
      for (let i = 0; i < X.count; i += 3) { const a = X.getX(i), b = X.getX(i + 1), c = X.getX(i + 2); if (arm(a) && arm(b) && arm(c)) keep.push(a, b, c); }
      const o = new THREE.BufferGeometry(); for (const k of ["position", "normal", "skinIndex", "skinWeight"]) o.setAttribute(k, g.attributes[k]); o.setIndex(keep);
      const m = new THREE.SkinnedMesh(o, material); m.frustumCulled = false; m.bindMode = "detached"; m.bind(body.meshes[0].skeleton, new THREE.Matrix4()); return m;
    },
    gather, figs, cutAt, get cut() { return cuts ? cuts[3].texture : null; },
    alone() { for (const d of people) { d.root.visible = false; for (const s of d.swings) s.mesh.visible = false; } show(true); done.fill(-1); },
    // whoever has reached the rock is cut into it, one a frame; q as above, jump: we have just been moved to this moment
    settle(renderer, q_, light, yaw, wall, floor, hits, jump, sec) {
      const there = (i) => (i < 10 ? q_ >= SETS(i) + WALKS : q_ >= LAST); let next = -1, any = false;
      for (let i = 0; i < FIGURES; i += 1) { if (done[i] >= 0 && !there(i)) { done.fill(-1); cuts = cuts && (cuts.fresh = true, cuts); break; } }
      for (let i = 0; i < FIGURES; i += 1) { if (done[i] >= 0) { any = true; done[i] = Math.min(1, done[i] + (state.quick ? 1 : sec / 3.0)); } else if (next < 0 && there(i)) next = i; }
      if (jump) state.quick = 30; else if (state.quick) state.quick -= 1;
      show(done[10] < 1);
      for (let i = 0; i < FIGURES; i += 1) { figs[i].z = Math.max(0, done[i]); const w = i < 10 ? hits[people[i].ch] : hits[2]; figs[i].w += (w - figs[i].w) * (1 - Math.exp(-sec / (w > figs[i].w ? 0.22 : 0.9))); }
      if (next < 0) return any;
      if (!cuts) { cuts = [sheet(THREE.HalfFloatType, THREE.NearestFilter, true), sheet(THREE.HalfFloatType, THREE.NearestFilter), sheet(THREE.HalfFloatType, THREE.NearestFilter), sheet(THREE.HalfFloatType, THREE.LinearFilter), sheet(THREE.HalfFloatType, THREE.LinearFilter)]; cuts.fresh = true; }
      const half = 6.4 / wall, rise = 2.75; // the piece of wall they share: 12.8 metres of it
      cutCam.position.copy(light); cutCam.fov = (Math.atan(half) * 360) / Math.PI; cutCam.lookAt(at.set(light.x + Math.sin(yaw) * wall, floor + rise, light.z + Math.cos(yaw) * wall)); cutCam.updateProjectionMatrix(); cutCam.updateMatrixWorld(true); cutAt.multiplyMatrices(cutCam.projectionMatrix, cutCam.matrixWorldInverse);
      const who = people.map((d) => d.root.visible); people.forEach((d, i) => { const on = i === next; d.root.visible = on; for (const s of d.swings) s.mesh.visible = on; }); show(next === 10);
      const mid = next < 10 ? people[next].bones[0].getWorldPosition(h2) : A[0].getWorldPosition(h2), p = h2.clone().applyMatrix4(cutAt); figs[next].x = p.x * 0.5 + 0.5; figs[next].y = p.y * 0.5 + 0.5; void mid;
      renderer.getClearColor(clear); const a = renderer.getClearAlpha(), target = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = false; renderer.setClearColor(0x000000, 0);
      const first = cuts.fresh; renderer.setRenderTarget(cuts[0]); if (cuts.fresh) { renderer.clear(); cuts.fresh = false; } else renderer.clearDepth(); renderer.render(scene, cutCam);
      const pass = (m, from, to, k = 1) => { quad.material = m; m.uniforms.uA.value = from; m.uniforms.uStep.value = k; renderer.setRenderTarget(to); renderer.render(flatScene, flatCam); };
      pass(mats.SEED, cuts[0].texture, cuts[1]); let from = 1; for (let k = CUT / 4; k >= 1; k /= 2) { pass(mats.FLOOD, cuts[from].texture, cuts[3 - from], k); from = 3 - from; }
      mats.DIST_.uniforms.uB.value = cuts[0].texture; mats.DIST_.uniforms.uM.value = (2 * half * wall) / CUT; mats.DIST_.uniforms.uC.value = cuts[3].texture; mats.DIST_.uniforms.uId.value = first ? -next - 1 : next + 1; pass(mats.DIST_, cuts[from].texture, cuts[4]); [cuts[3], cuts[4]] = [cuts[4], cuts[3]];
      renderer.setRenderTarget(target); renderer.setClearColor(clear, a); renderer.autoClear = auto;
      people.forEach((d, i) => { d.root.visible = who[i]; for (const s of d.swings) s.mesh.visible = who[i]; }); show(true); done[next] = state.quick ? 1 : 0; figs[next].z = done[next];
      return true;
    },
    texture: rt.texture, matrix: new THREE.Matrix4(), near: 3, wide: 1.2,
    // b: the beat clock; eye: where they stand; yaw: the way they face; floor; rest: 1 standing easy; q: how far through the second track
    update(b, eye, yaw, floor, sec, rest = 0, q = -1, bare = false) {
      solo.play(b, now, h); const hold = ease(0.875, 0.922, q); if (hold > 0) { rest *= 1 - hold; dance(data, SOLO, SOLO_LAST, was, h2); for (let j = 0; j < N; j += 1) now[j].slerp(was[j], hold); h.multiplyScalar(1 - hold); }
      give(now, b, KNEES * ease(0, 0.03, q) * (1 - rest) * (1 - Math.max(0, hold)), tq_); // (alone, in the first track, they only do what the dancer did)
      const m = rest * rest * (3 - 2 * rest);
      for (let i = 0; i < N; i += 1) A[i].quaternion.slerpQuaternions(now[i], easy[i], m);
      A[0].position.set(0, 0, 0); body.root.rotation.y = yaw; body.root.position.set(0, 0, 0); body.root.updateMatrixWorld(true);
      const low = reach(body, at), c = Math.cos(yaw), n = Math.sin(yaw), k = 0.7 * (1 - m);
      body.root.position.set(eye.x + (h.x * c + h.z * n) * k, floor - low + h.y * (1 - m), eye.z + (h.z * c - h.x * n) * k); body.root.updateMatrixWorld(true);
      if (!bare) for (const s of swinging) { // hair: pulled back by the way they move, springing after
        s.on.getWorldPosition(at);
        if (!s.at || s.at.distanceTo(at) > 0.6) s.at = at.clone();
        const dt = Math.max(1e-3, sec);
        for (const a of ["x", "y", "z"]) { const pull = Math.max(-1.3, Math.min(1.3, (-(at[a] - s.at[a]) / dt) * (a === "y" ? 0.25 : 0.75))); s.v[a] += ((pull - s.now[a]) * 90 - s.v[a] * 9) * Math.min(0.03, dt); s.now[a] += s.v[a] * Math.min(0.03, dt); }
        s.at.copy(at); s.uniforms.uLag.value.copy(s.now); s.uniforms.uSway.value += sec * 1.7 * (1 - rest);
      }
    },
    // open: how far the picture has widened from the one dancer to the whole wall (way: where it lies)
    render(renderer, light, eye, floor, open = 0, way = null, K = 1) {
      cam.position.copy(light); cam.lookAt(at.set(eye.x, (eye.y + floor) / 2 + 0.25, eye.z)); this.near = cam.position.distanceTo(at); if (open > 0) cam.lookAt(at.lerp(tq.copy(light).addScaledVector(way, this.near).setY(light.y - (0.075 / K) * this.near), open)); const half = (SPAN / this.near) * (1 - open) + (0.325 / K) * open; this.wide = 4 * half; cam.fov = (Math.atan(half) * 360) / Math.PI; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      this.matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      renderer.getClearColor(clear); const a = renderer.getClearAlpha(), target = renderer.getRenderTarget(), auto = renderer.autoClear;
      renderer.autoClear = true; renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(rt); renderer.render(scene, cam);
      renderer.setRenderTarget(target); renderer.setClearColor(clear, a); renderer.autoClear = auto;
    },
  };
}
