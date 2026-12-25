// Holy Men's electricity, where the sleeve has it: from each side of the head out to a bend, then down to
// the fist; and from the man's flanks to the spheres. The cords are always there and alive: they crawl and
// kink without ever jumping, thin threads winding round them. On a strike they burn brighter, take a new
// course, and throw branches. A white-hot core in violet air; the light falls off as real light does.
import { at } from "./place.js";

const MAX = 2000;
const VS = /* glsl */ `
attribute vec3 aA;
attribute vec3 aB;
attribute vec3 aC; // width, brightness, kind: 0 branch, 1 cord, 2 the cord's glow
uniform vec2 uRes;
uniform float uDpr;
varying vec2 vP;
varying float vL;
varying vec3 vC;
void main() {
  vec4 ca = projectionMatrix * modelViewMatrix * vec4(aA, 1.0);
  vec4 cb = projectionMatrix * modelViewMatrix * vec4(aB, 1.0);
  vec2 sa = ca.xy / ca.w * 0.5 * uRes, sb = cb.xy / cb.w * 0.5 * uRes;
  vec2 d = sb - sa;
  float L = length(d);
  vec2 dir = L > 1e-4 ? d / L : vec2(1.0, 0.0);
  float hw = (aC.z > 1.5 ? 64.0 : aC.z > 0.5 ? 9.0 : 12.0) * uDpr;
  float along = mix(-hw, L + hw, position.x), across = position.y * hw;
  vec4 c = mix(ca, cb, position.x);
  gl_Position = vec4((sa + dir * along + vec2(-dir.y, dir.x) * across) / (0.5 * uRes) * c.w, c.z, c.w);
  vP = vec2(along, across) / uDpr;
  vL = L / uDpr;
  vC = aC;
}`;
const FS = /* glsl */ `
uniform float uMain, uBranch, uScale;
varying vec2 vP;
varying float vL;
varying vec3 vC;
void main() {
  float d = length(vec2(vP.x - clamp(vP.x, 0.0, vL), vP.y));
  vec3 col;
  if (vC.z > 1.5) {
    // the lit air: bright by the cord, a long faint skirt
    float r = d / uScale;
    float g = 0.5 / (1.0 + r * r * 0.09) * smoothstep(64.0, 20.0, d);
    col = mix(vec3(0.42, 0.38, 1.0), vec3(0.8, 0.78, 1.0), g * 1.6) * g * g * 7.5 * uMain * vC.y;
  } else {
    float lit = (vC.z > 0.5 ? uMain : uBranch) * vC.y;
    float w = vC.x * uScale;
    float core = smoothstep(w + 0.8, w - 0.4, d);
    float sheath = exp(-d / (w * 1.1 + 0.6));
    col = (vec3(1.0, 0.985, 1.0) * core * 1.5 + vec3(0.78, 0.74, 1.0) * sheath * 0.6) * lit;
  }
  gl_FragColor = vec4(col, 1.0);
}`;

const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const noise = (x, seed) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (hash(i + seed * 57.3) * (1 - u) + hash(i + 1 + seed * 57.3) * u) * 2 - 1; };

export function createBolts(THREE) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 1, 3, 2]);
  const [aA, aB, aC] = ["aA", "aB", "aC"].map((n) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(n, a);
    return a;
  });
  const U = { uRes: { value: new THREE.Vector2(1, 1) }, uDpr: { value: 1 }, uMain: { value: 1 }, uBranch: { value: 0 }, uScale: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false, toneMapped: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;

  let n = 0;
  const seg = (p, q, w, lit, kind) => {
    if (n >= MAX) return;
    const k = n * 3;
    aA.array[k] = p[0]; aA.array[k + 1] = p[1]; aA.array[k + 2] = p[2];
    aB.array[k] = q[0]; aB.array[k + 1] = q[1]; aB.array[k + 2] = q[2];
    aC.array[k] = w; aC.array[k + 1] = lit; aC.array[k + 2] = kind;
    n += 1;
  };
  // the bends, on the sleeve's pixels; the ends are given each frame
  const cords = [
    { via: [[127, 243], [103, 300]], w: 1.5, wild: 1 },
    { via: [[404, 250], [476, 253]], w: 1.5, wild: 1 },
    { via: [[172, 531]], w: 1.15, wild: 0.7 },
    { via: [[418, 503]], w: 1.15, wild: 0.7 },
  ];
  cords.forEach((c, i) => { c.seed = i * 13 + 1; c.shift = c.via.map(() => [0, 0]); c.goal = c.via.map(() => [0, 0]); });
  let branches = [];
  // a cord's course now: straight runs between its bends, kinked at every size, fixed at the ends
  const course = (c, a, b, t, count, seed, spread) => {
    const stops = [a, ...c.via.map(([x, y], i) => { const z = a[2] + ((b[2] - a[2]) * (i + 1)) / (c.via.length + 1); return at(x + c.shift[i][0], y + c.shift[i][1], z); }), b];
    const L = [0];
    for (let i = 1; i < stops.length; i += 1) L.push(L[i - 1] + Math.hypot(stops[i][0] - stops[i - 1][0], stops[i][1] - stops[i - 1][1]));
    const total = L[L.length - 1], pts = [];
    let k = 0;
    for (let i = 0; i <= count; i += 1) {
      const s = (i / count) * total;
      while (k < stops.length - 2 && L[k + 1] < s) k += 1;
      const p = stops[k], q = stops[k + 1], f = (s - L[k]) / (L[k + 1] - L[k] || 1);
      const dx = (q[0] - p[0]) / (L[k + 1] - L[k] || 1), dy = (q[1] - p[1]) / (L[k + 1] - L[k] || 1);
      const ends = Math.min(1, s / 0.15, (total - s) / 0.15);
      const o = ends * (spread * noise(s * 2.3 + t * 0.5, seed) + 0.014 * noise(s * 9 - t * 1.1, seed + 3) + 0.009 * noise(s * 27 + t * 2.3, seed + 5) + 0.005 * noise(s * 70 - t * 4, seed + 7));
      pts.push([p[0] + (q[0] - p[0]) * f - dy * o, p[1] + (q[1] - p[1]) * f + dx * o, p[2] + (q[2] - p[2]) * f]);
    }
    return pts;
  };
  // a branch: midpoint displacement, thinning to its tip, forking now and then
  const branch = (p, ang, L, w, lit, depth) => {
    let pts = [p, [p[0] + Math.cos(ang) * L, p[1] + Math.sin(ang) * L, p[2]]];
    let rough = 0.5;
    for (let d = 0; d < depth; d += 1) {
      const nx = [pts[0]];
      for (let i = 0; i + 1 < pts.length; i += 1) {
        const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], o = (Math.random() - 0.5) * rough, t = 0.35 + 0.3 * Math.random();
        nx.push([a[0] + dx * t - dy * o, a[1] + dy * t + dx * o, a[2]], b);
      }
      pts = nx;
      rough *= 0.8;
    }
    const m = pts.length - 1;
    for (let i = 0; i < m; i += 1) branches.push([pts[i], pts[i + 1], w * (1 - (0.75 * i) / m), lit * (1 - i / m) ** 0.7]);
    if (depth > 3) for (let f = 0; f < 2; f += 1) if (Math.random() < 0.6) branch(pts[2 + Math.floor(Math.random() * (m - 3))], ang + (Math.random() - 0.5) * 1.6, L * (0.3 + 0.3 * Math.random()), w * 0.6, lit * 0.6, depth - 1);
  };
  return {
    mesh,
    uniforms: U,
    // ends: [[from, to], ...] for the four cords, in the scene
    update(ends, t, sec) {
      n = 0;
      cords.forEach((c, i) => {
        c.shift.forEach((s, k) => { for (const a of [0, 1]) s[a] += (c.goal[k][a] - s[a]) * Math.min(1, sec * 7); });
        const [a, b] = ends[i];
        const pts = course(c, a, b, t, 84, c.seed, 0.02 * c.wild);
        c.pts = pts;
        for (let k = 0; k < 84; k += 1) seg(pts[k], pts[k + 1], c.w * (0.8 + 0.35 * noise(k * 0.35 + t * 2, c.seed + 9)), 1, 1);
        for (let k = 0; k < 84; k += 6) seg(pts[k], pts[k + 6], 1, i < 2 ? 1 : 0.8, 2);
        for (const th of [1, 2]) {
          const q = course(c, a, b, t * 1.5, 48, c.seed + th * 31, 0.085 * c.wild);
          for (let k = 0; k < 48; k += 1) seg(q[k], q[k + 1], 0.32, 0.42 * Math.max(0, 0.5 + noise(k * 0.2 - t * 1.7, th + c.seed)), 1);
        }
      });
      for (const [p, q, w, lit] of branches) seg(p, q, w, lit, 0);
      geo.instanceCount = n;
      for (const a of [aA, aB, aC]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 3); a.needsUpdate = true; }
    },
    // a strike: new branches; hard also bends the cords a new way
    strike(hard) {
      branches = [];
      for (const c of cords) {
        if (hard) c.goal = c.via.map(() => [(Math.random() - 0.5) * 22, (Math.random() - 0.5) * 18]);
        if (!c.pts) continue;
        const count = hard ? 5 : 2;
        for (let f = 0; f < count; f += 1) {
          const k = 4 + Math.floor(Math.random() * 74), p = c.pts[k], q = c.pts[k + 3];
          const ang = Math.atan2(q[1] - p[1], q[0] - p[0]) + (Math.random() < 0.5 ? -1 : 1) * (0.4 + 0.6 * Math.random());
          branch(p, ang, (0.25 + 0.6 * Math.random()) * c.wild, 0.75, 0.6 + 0.4 * Math.random(), 4);
        }
      }
    },
  };
}
