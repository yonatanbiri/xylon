import { fetchData } from "../core/util.js";

// People who can really dance: human bodies (analysis/people-bake.mjs, from MakeHuman, CC0) moved by real dancers'
// recorded routines (analysis/dances-bake.py, from AIST++, CC BY 4.0). The routines are kept by the beat, not by the second,
// so a dancer who landed on their own beat lands on ours.
export const V = 8; // data/people version

const loading = {}, bodies_ = () => (loading.bodies ||= Promise.all([fetchData(`data/people/people.json?v=${V}`), fetchData(`data/people/people.bin?v=${V}`, "arrayBuffer")]));
// from: the folder their routines are in (people: those of the cave and of Sunshine; solo: the lone dancer's)
export const loadPeople = (from = "people") => (loading[`/${from}`] ||= Promise.all([bodies_(), fetchData(`data/${from}/dances.json?v=${V}`), fetchData(`data/${from}/dances.bin?v=${V}`, "arrayBuffer")]).then(([[people, bodies], dances, moves]) => calm({ ...people, bodies, ...dances, moves: new Int16Array(moves) })));

// the camera's reading of the quick, small parts (wrists, forearms) shakes: they are drawn smoother than the legs, whose
// steps have to stay where they fell. How wide each joint is evened, in frames (16 to a beat of the routine)
const EVEN = [2.2, 1.6, 1.6, 2.6, 1.6, 1.6, 2.6, 1.6, 1.6, 2.6, 2, 2, 2.8, 3, 3, 3, 3.6, 3.6, 4.2, 4.2, 4.6, 4.6];
function calm(d) {
  const M = d.moves, W = 3 + d.joints * 3;
  for (const c of d.dances) for (let j = -1; j < d.joints; j += 1) {
    const s = j < 0 ? 1.8 : EVEN[j], R = Math.ceil(s * 2.6), K = Array.from({ length: 2 * R + 1 }, (_, i) => Math.exp(-0.5 * ((i - R) / s) ** 2)), n = c.frames, q = new Float32Array(n * 4), at = c.at + 3 + j * 3;
    for (let i = 0; i < n; i += 1) { const o = at + i * W, x = M[o] / 32767, y = M[o + 1] / 32767, z = M[o + 2] / 32767, w = j < 0 ? 0 : Math.sqrt(Math.max(0, 1 - x * x - y * y - z * z)), p = i * 4, f = j >= 0 && i && x * q[p - 4] + y * q[p - 3] + z * q[p - 2] + w * q[p - 1] < 0 ? -1 : 1; q[p] = x * f; q[p + 1] = y * f; q[p + 2] = z * f; q[p + 3] = w * f; }
    for (let i = 0; i < n; i += 1) {
      let x = 0, y = 0, z = 0, w = 0, t = 0; for (let k = -R; k <= R; k += 1) { const p = Math.max(0, Math.min(n - 1, i + k)) * 4, g = K[k + R]; x += q[p] * g; y += q[p + 1] * g; z += q[p + 2] * g; w += q[p + 3] * g; t += g; }
      const l = (j < 0 ? t : Math.hypot(x, y, z, w)) * (w < 0 ? -1 : 1), o = at + i * W; M[o] = Math.round((x / l) * 32767); M[o + 1] = Math.round((y / l) * 32767); M[o + 2] = Math.round((z / l) * 32767);
    }
  }
  return d;
}

const shapes = new WeakMap();
function shape(THREE, d, i) { // a person's skin and hair, made once however many of them there are
  if (!shapes.has(d)) shapes.set(d, []); const all = shapes.get(d); if (all[i]) return all[i];
  const p = d.people[i], geo = (at, points, index, corners, joints, weights) => {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(points * 3), raw = new Int16Array(d.bodies, at, points * 3); for (let k = 0; k < pos.length; k += 1) pos[k] = raw[k] / 10000;
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(d.bodies, joints, points * 4), 4)); g.setAttribute("skinWeight", new THREE.BufferAttribute(new Uint8Array(d.bodies, weights, points * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(d.bodies, index, corners), 1)); g.computeVertexNormals(); return g;
  };
  const b = d.body, h = p.hair, geos = [geo(p.body, b.points, b.index, b.corners, b.joints, b.weights)]; if (h) geos.push(geo(h.at, h.points, h.index, h.corners, h.joints, h.weights));
  return (all[i] = geos);
}
export function makePerson(THREE, d, i, skin) {
  const p = d.people[i], root = new THREE.Group(), bones = p.rest.map(() => new THREE.Bone());
  bones.forEach((b, k) => { const u = d.up[k], r = p.rest[k]; if (u < 0) { b.position.fromArray(r); root.add(b); } else { const s = p.rest[u]; b.position.set(r[0] - s[0], r[1] - s[1], r[2] - s[2]); bones[u].add(b); } });
  root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton(bones), meshes = shape(THREE, d, i).map((g) => { const m = new THREE.SkinnedMesh(g, skin); m.frustumCulled = false; root.add(m); m.bind(skeleton, new THREE.Matrix4()); return m; });
  return { root, bones, meshes, person: p, legs: p.rest[0][1], named: (n) => bones[d.names.indexOf(n)] };
}
// a routine at a beat: q gets the 22 turns, hip where they are: x and z round their own spot, y how far off the floor
const wrap = (x, n) => ((x % n) + n) % n;
export function dance(d, name, beat, q, hip) {
  const c = d.dances.find((x) => x.name === name), M = d.moves, W = 3 + d.joints * 3, f = Math.min(c.frames - 1.001, Math.max(0, beat * d.steps)), i = Math.floor(f), k = f - i, a = c.at + i * W, b = a + W;
  hip.set(M[a] + (M[b] - M[a]) * k, M[a + 1] + (M[b + 1] - M[a + 1]) * k, M[a + 2] + (M[b + 2] - M[a + 2]) * k).multiplyScalar(1 / 2000);
  for (let j = 0; j < d.joints; j += 1) {
    const o = a + 3 + j * 3, e = o + W, S = 1 / 32767, ax = M[o] * S, ay = M[o + 1] * S, az = M[o + 2] * S, aw = Math.sqrt(Math.max(0, 1 - ax * ax - ay * ay - az * az)); let bx = M[e] * S, by = M[e + 1] * S, bz = M[e + 2] * S, bw = Math.sqrt(Math.max(0, 1 - bx * bx - by * by - bz * bz));
    if (ax * bx + ay * by + az * bz + aw * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; }
    q[j].set(ax + (bx - ax) * k, ay + (by - ay) * k, az + (bz - az) * k, aw + (bw - aw) * k).normalize();
  }
  return wrap(beat, c.beats);
}

// a program: routines one after another, each left and the next entered where the two poses are most alike (looked for once),
// melting over a few beats; or only one, their own, that comes round again where its pose returns. pace: beats of the routine to a beat of the music (1, or 1/2 for those danced to slower music)
// Only how the two differ at that moment is carried over, and dies away: a dancer half way round a turn is never thrown across by it
const links = new Map(), MELT = 4;
function link(THREE, d, a, b, pa, pb) {
  const key = `${a}>${b}>${pa}>${pb}`; if (links.has(key)) return links.get(key);
  const poses = (n) => { const all = new Map(); return (beat) => { if (!all.has(beat)) { const p = { q: Array.from({ length: d.joints }, () => new THREE.Quaternion()), h: new THREE.Vector3() }; dance(d, n, beat, p.q, p.h); all.set(beat, p); } return all.get(beat); }; }, A = poses(a), B = poses(b);
  let best = null; for (let i = 46; i <= 59; i += 1) for (let k = 1; k <= 12; k += 1) {
    let c = 0; for (let m = -1; m <= 1; m += 1) { const x = A(i + m * 0.25 * pa), y = B(k + m * 0.25 * pb); // and moving alike
      c += 4 * x.h.distanceToSquared(y.h); for (let j = 0; j < d.joints; j += 1) c += (j === 0 ? 3 : 1) * x.q[j].angleTo(y.q[j]) ** 2; }
    if (!best || c < best[2]) best = [i, k, c]; }
  links.set(key, best); return best;
}
// a toward b by t, always round the same way: two poses that face nearly opposite ways have two ways round, and the shorter one can
// change while they melt, which would throw the whole body across in one frame. ways: an empty list to begin with, which way each joint went;
// emptied (length 0) when a melt begins anew. (A turn and its negative are the same turn: a source may change between them, so both are watched)
export function melted(THREE, a, b, t, ways, j) {
  const dot = (p, q) => p.x * q.x + p.y * q.y + p.z * q.z + p.w * q.w; let w = ways[j], c = dot(a, b);
  if (!w) w = ways[j] = { s: c < 0 ? -1 : 1, a: a.clone(), b: b.clone() }; else { if (dot(a, w.a) < 0) w.s = -w.s; if (dot(b, w.b) < 0) w.s = -w.s; w.a.copy(a); w.b.copy(b); }
  c = Math.max(-1, Math.min(1, c * w.s)); const o = Math.acos(c), n = Math.sin(o), u = n < 1e-3 ? 1 - t : Math.sin((1 - t) * o) / n, v = (n < 1e-3 ? t : Math.sin(t * o) / n) * w.s;
  return a.set(a.x * u + b.x * v, a.y * u + b.y * v, a.z * u + b.z * v, a.w * u + b.w * v).normalize();
}
export function program(THREE, d, list, melt = MELT) {
  const n = list.length, segs = list.map(([name, pace], i) => { const full = d.dances.find((c) => c.name.includes(name)).name; return { name: full, pace, i }; }); let at = 0;
  segs.forEach((s, i) => { const p = segs[(i + n - 1) % n], q = segs[(i + 1) % n]; s.from = link(THREE, d, p.name, s.name, p.pace, s.pace)[1]; s.to = link(THREE, d, s.name, q.name, s.pace, q.pace)[0]; });
  for (const s of segs) { s.at = at; s.len = Math.round((s.to - s.from) / s.pace); at += s.len; }
  const Q = () => Array.from({ length: d.joints }, () => new THREE.Quaternion()), one = new THREE.Quaternion(), o = new THREE.Quaternion(), h2 = new THREE.Vector3();
  segs.forEach((s, i) => { const p = segs[(i + n - 1) % n], was = Q(), h = new THREE.Vector3(); s.off = Q(); s.hop = new THREE.Vector3(); dance(d, p.name, p.from + p.len * p.pace, was, s.hop); dance(d, s.name, s.from, s.off, h); s.off.forEach((q, j) => { q.invert().premultiply(was[j]); if (q.w < 0) q.set(-q.x, -q.y, -q.z, -q.w); }); s.hop.sub(h); });
  return { segs, total: at,
    play(b, q, hip) {
      const u = wrap(b, at); let i = segs.length - 1; while (i > 0 && segs[i].at > u) i -= 1; const s = segs[i], into = u - s.at; dance(d, s.name, s.from + into * s.pace, q, hip);
      if (into < melt && b >= melt) { const k = into / melt, m = 1 - k * k * k * (k * (6 * k - 15) + 10); for (let j = 0; j < d.joints; j += 1) q[j].premultiply(o.copy(one).slerp(s.off[j], m)); hip.addScaledVector(s.hop, m); }
    } };
}
// the kick in the knees: a soft give of the whole body, down on the beat and up between, a (radians) deep; q as from dance()
export function give(q, b, a, t) { const f = a * (0.5 + 0.5 * Math.cos(2 * Math.PI * b)); for (const [j, k] of [[1, -1], [2, -1], [4, 2], [5, 2], [7, -1], [8, -1]]) q[j].multiply(t.set(Math.sin((k * f) / 2), 0, 0, Math.cos((k * f) / 2))); }
// standing easy, for when the music stops: arms down, weight a little on one leg
const EASY = { 0: [0, 0, 0.025], 1: [0.02, 0.10, -0.03], 2: [-0.08, -0.14, 0.03], 4: [0.02, 0, 0], 5: [0.20, 0, 0], 8: [-0.12, 0, 0], 3: [0.03, 0, -0.03], 9: [-0.02, 0, -0.01], 12: [0.03, 0.05, 0], 13: [0, 0, -0.17], 14: [0, 0, 0.17], 16: [0.12, 0.1, -1.22], 17: [0.14, -0.1, 1.23], 18: [0, -0.34, 0.06], 19: [0, 0.38, -0.06], 20: [0, 0, -0.06], 21: [0, 0, 0.06] };
export const standing = (THREE, d) => Array.from({ length: d.joints }, (_, i) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...(EASY[i] || [0, 0, 0]))));
// how low they reach with their turns as they are, the hips at nothing: what to lift them by so they stand on the floor
const TOUCH = [["footL"], ["footR"], ["toesL"], ["toesR"], ["shinL", 0.05], ["shinR", 0.05], ["handL", 0.04], ["handR", 0.04], ["hips", 0.11]];
export function reach(p, v) { p.touch ||= TOUCH.map(([n, r]) => { const b = p.named(n); return [b, r ?? p.person.rest[p.bones.indexOf(b)][1]]; }); let low = 1e9; const s = p.root.scale.y; for (const [b, r] of p.touch) low = Math.min(low, b.getWorldPosition(v).y - r * s); return low; }
