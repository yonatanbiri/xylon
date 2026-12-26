import { loadPeople, makePerson, program, standing, give, reach, melted } from "../people.js";

// Outline (Man With No Name, "Seratonin Sunrise"): plain white, and on it one line, the outer contour of a man dancing alone. The dancing is real:
// eight dancers' whole routines (data/solo, from AIST++), one after another for the whole track, never the same twice, each left
// and the next entered where the two are most alike. They are kept by the beat, so every landing falls on ours.
const START = 6386, BPM = 143.73;
// the routines in their order, and how many of their beats go to one of ours: those danced to fast music at 1, the slower at a half
const DANCES = [["gPO_sFM_cAll_d10", 0.5], ["gLH_sFM_cAll_d16", 1], ["gBR_sFM_cAll_d04", 0.5], ["gHO_sFM_cAll_d21", 1], ["gKR_sFM_cAll_d29", 0.5], ["gKR_sFM_cAll_d28", 0.5], ["gWA_sFM_cAll_d27", 0.5], ["gLO_sFM_cAll_d14", 0.5]];
const DRIVE = 0.6, GIVE = 0.2; // how much his steps are thrown at the kick; how deep his knees give on it (radians)
const WHO = 4, TALL = 2.72; // which of the people he is; how many metres of height we see
const SKIN = /* glsl */ `#include <common>
#include <skinning_pars_vertex>
uniform vec2 uRes, uAt; uniform float uSpan, uLine; varying vec3 vP;
void main() {
#include <skinbase_vertex>
#include <begin_vertex>
#include <beginnormal_vertex>
#include <skinning_vertex>
#include <skinnormal_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.0); vec3 n = mat3(modelMatrix) * objectNormal; vP = w.xyz;
  vec2 s = vec2(w.x - uAt.x, w.y - uAt.y) / (0.5 * uSpan); 
#ifdef LINE
  s += normalize(n.xy + 1e-5) * uLine * smoothstep(0.0, 0.12, length(n.xy)); // the line: the body itself, a line's width larger, seen from behind itself
#endif
  gl_Position = vec4(s.x * uRes.y / uRes.x, s.y, -w.z * 0.2, 1.0);
}`;
export default {
  name: "Outline",
  scale: 2,
  samples: 8,
  still: 1,
  white: true,
  uniforms: { uAt: (T) => new T.Vector2(0, 1), uSpan: TALL, uLine: 0.006, uDrawn: 1 },
  build(THREE, scene, U, state) {
    const own = scene.children[0].material.uniforms, mat = (line) => new THREE.ShaderMaterial({ defines: line ? { LINE: 1 } : {}, depthTest: false, depthWrite: false, uniforms: { uRes: U.uRes, uAt: own.uAt, uSpan: own.uSpan, uLine: own.uLine, uDrawn: own.uDrawn }, side: line ? THREE.BackSide : THREE.DoubleSide, toneMapped: false, vertexShader: SKIN,
      fragmentShader: line ? "varying vec3 vP; uniform float uDrawn; void main() { if (vP.y > uDrawn + 0.10 * sin(vP.x * 5.0 + 1.0)) discard; gl_FragColor = vec4(vec3(0.012), 1.0); }" : "void main() { gl_FragColor = vec4(1.0); }" });
    loadPeople("solo").then((d) => {
      const man = makePerson(THREE, d, WHO, mat(false)); for (const m of [...man.meshes]) { const l = new THREE.SkinnedMesh(m.geometry, state.line ||= mat(true)); l.frustumCulled = false; l.renderOrder = 1; m.renderOrder = 2; // the whole body laid over the whole line: only what is outside him is left of it, one contour
        l.bind(m.skeleton, new THREE.Matrix4()); man.root.add(l); }
      scene.add(man.root); const Q = () => Array.from({ length: d.joints }, () => new THREE.Quaternion());
      Object.assign(state, { d, man, show: program(THREE, d, DANCES, 6), q: Q(), easy: standing(THREE, d), h: new THREE.Vector3(), v: new THREE.Vector3(), t: new THREE.Quaternion(), side: [], THREE });
      state.show.play(0, state.q, state.h);
    }).catch(() => {});
  },
  frame(own, U, L, sec, state) {
    if (!state.man) return; const { man, q, h, easy } = state, live = U.uLive.value, len = 60 / BPM, now = (L.now ?? START) - START;
    // which beat it is: counted on from frame to frame and held to the kicks themselves, so it never drifts from them
    const f = Math.max(0, Math.min(1, L.beatPhase ?? 0)), jump = state.now === undefined || Math.abs(now - state.now) > 1, step = jump ? 0 : Math.max(0, now - state.now); state.now = now;
    if (jump) { state.b = Math.round(now / len - f) + f; state.side.length = 0; } else { state.b += step / (L.beatLen > 0.3 && L.beatLen < 0.6 ? L.beatLen : len); const e = state.b - f; state.b -= (e - Math.round(e)) * (1 - Math.exp(-step / 0.6)); }
    const b = Math.max(0, state.b);
    // he moves on the kick: his time runs quickest into it and eases off between, so every step is thrown at the beat and still flows
    const on = b + (DRIVE * live * Math.sin(2 * Math.PI * (b + 0.1))) / (2 * Math.PI);
    state.show.play(Math.max(0, on), q, h); const wake = Math.min(1, b / 8), still = 1 - live * wake * wake * (3 - 2 * wake), m = still * still * (3 - 2 * still); // out of standing, in the first two bars
    for (let j = 0; j < q.length; j += 1) melted(state.THREE, q[j], easy[j], m, state.side, j); h.multiplyScalar(1 - m); give(q, b, GIVE * (1 - m), state.t);
    for (let j = 0; j < q.length; j += 1) man.bones[j].quaternion.copy(q[j]);
    man.bones[0].position.set(0, 0, 0); man.root.position.set(0, 0, 0); man.root.updateMatrixWorld(true); const low = -reach(man, state.v) + h.y; state.low = jump || state.low === undefined ? low : Math.max(low - 0.012, state.low + (low - state.low) * (1 - Math.exp(-sec / 0.045)));
    // the foot he stands on stays where it is: he is carried by it, and only drifts back to where the routine has him
    const feet = (state.feet ||= ["footL", "footR", "toesL", "toesR"].map((w) => ({ b: man.named(w), x: 0, z: 0, y: 0 }))); let mx = 0, mz = 0, firm = 0;
    for (const f of feet) { const v = f.b.getWorldPosition(state.v), y = v.y + state.low, w = Math.max(0, 1 - Math.max(0, y - (f.rest ??= man.person.rest[man.bones.indexOf(f.b)][1])) / 0.05); if (!jump) { mx += w * (f.x - v.x); mz += w * (f.z - v.z); firm += w; } f.x = v.x; f.z = v.z; }
    if (jump || state.px === undefined) { state.px = h.x; state.pz = h.z; } else { const stand = Math.min(1, firm * 2), go = 1 - Math.exp(-sec * 0.5), dx = h.x - state.gx, dz = h.z - state.gz; state.px += firm > 0.001 ? (mx / firm) * stand + dx * (1 - stand) : dx; state.pz += firm > 0.001 ? (mz / firm) * stand + dz * (1 - stand) : dz; state.px += (h.x - state.px) * go; state.pz += (h.z - state.pz) * go; }
    state.gx = h.x; state.gz = h.z; man.root.position.set(state.px, state.low, state.pz); man.root.updateMatrixWorld(true);
    // he stays in the middle of the page without being held there; on a narrow one it shows less of what is above and below
    const w = U.uRes.value.x / U.uRes.value.y; state.x = jump || state.x === undefined ? state.px : state.x + (state.px - state.x) * (1 - Math.exp(-sec / 0.9)); own.uSpan.value = Math.max(TALL, 2.15 / w) / U.uZoom.value; own.uAt.value.set(state.x, w < 0.8 ? 0.95 : 1.06);
    own.uLine.value = Math.max(0.0030, 2.6 / U.uRes.value.y) * (TALL / own.uSpan.value) ** 0.5; // a fine pen line, always the same: only he moves
    own.uDrawn.value = now < 6 && live > 0.5 ? -0.2 + 2.9 * Math.max(0, now / 5) : 9; // it draws itself, from the ground up, as the track comes in
  },
  fs: "vec3 scene(vec2 p) { return vec3(1.0); }",
};
