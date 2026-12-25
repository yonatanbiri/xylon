// Holy Men's spheres: at each side of the man a ball of pink glass, and behind it a ridged tail running off
// the frame, as on the sleeve. The glass bends what is behind it (the arch, the studio) as a real ball does,
// upside down, tints it by how far the light went through, and mirrors the studio on its face.
import { at, size, ARCH_SEEN } from "./place.js";

const VS = /* glsl */ `
varying vec3 vW, vN, vC;
varying float vS;
attribute float aS;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  vC = modelMatrix[3].xyz;
  vS = aS;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FS = /* glsl */ `
uniform samplerCube uEnv;
uniform float uT, uGlow, uKick, uR, uBall;
uniform vec3 uBolt; // where the lightning touches it
uniform float uFlash;
varying vec3 vW, vN, vC;
varying float vS;
${ARCH_SEEN}
float gh(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float gn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gh(i), gh(i + vec3(1, 0, 0)), f.x), mix(gh(i + vec3(0, 1, 0)), gh(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(gh(i + vec3(0, 0, 1)), gh(i + vec3(1, 0, 1)), f.x), mix(gh(i + vec3(0, 1, 1)), gh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
vec3 env(vec3 d, float l) { return textureLod(uEnv, d, l).rgb; }
vec3 soft(vec3 c) { return c / (1.0 + 0.35 * max(c.r, max(c.g, c.b))); }
void main() {
  vec3 N = normalize(vN), V = normalize(vW - cameraPosition);
  if (dot(N, V) > 0.0) N = -N;
  float nv = max(0.0, -dot(N, V));
  float F = 0.045 + 0.955 * pow(1.0 - nv, 5.0);
  vec3 R = reflect(V, N);
  vec3 mirror = soft(env(R, 1.0)) + archSeen(vW, R) * 0.35;
  vec3 L = uBolt - vW;
  float near = uFlash / (0.25 + dot(L, L) * 6.0);
  vec3 col;
  if (uBall > 0.5) {
    // through the ball: bent in, across, bent out
    vec3 d = refract(V, N, 1.0 / 1.45);
    float run = -2.0 * dot(vW - vC, d);
    vec3 P = vW + d * run;
    vec3 M = normalize(P - vC);
    vec3 e = refract(d, -M, 1.45);
    if (dot(e, e) < 0.01) e = reflect(d, -M);
    vec3 seen = soft(env(e, 1.5)) * 0.55 + archSeen(P, e) * 0.28;
    // veils in the glass
    vec3 q = (vW - vC + d * run * 0.45) / uR;
    float veil = gn(q * 2.1 + vec3(0.0, uT * 0.12, 0.0) + 1.6 * gn(q * 1.7 - uT * 0.07));
    veil = smoothstep(0.38, 0.8, veil);
    float deep = run / (2.0 * uR);
    vec3 tint = exp(-vec3(0.5, 1.5, 0.85) * deep);
    col = seen * tint * 1.1 + vec3(0.34, 0.08, 0.17) * (0.1 + 0.5 * veil) * (0.35 + 0.65 * deep);
    // the far wall's inner shine
    vec3 IR = reflect(d, -M);
    col += soft(env(IR, 2.0)) * tint * 0.12;
  } else {
    // the tail: the same glass in ridges, light gathering in each edge
    vec3 d = refract(V, N, 1.0 / 1.3);
    float edge = vS;
    col = (soft(env(d, 3.0)) * 0.4 + archSeen(vW, d) * 0.12) * vec3(0.85, 0.36, 0.56);
    col += vec3(0.4, 0.11, 0.24) * (0.16 + 0.5 * pow(edge, 3.0)) * (0.35 + 0.65 * nv);
    col *= 0.4 + 0.6 * vS;
  }
  col += mirror * F;
  col += vec3(1.0, 0.62, 0.85) * pow(1.0 - nv, 3.0) * 0.32; // the bright line of its rim
  col += (vec3(0.85, 0.7, 1.2) * (0.25 + pow(max(0.0, dot(N, normalize(L))), 3.0))) * near;
  col *= uGlow * (1.0 + 0.25 * uKick);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// [{ group, ball, tail, r, uniforms, face: where the lightning meets it }], left then right
export function createGlass(THREE, env) {
  const Z = 0.35;
  return [[96, 526, 47, 1], [491, 524, 52, -1]].map(([x, y, r, out]) => {
    // out: 1 when the tail runs off to the left
    const R = size(r, Z);
    const u = () => ({ uEnv: { value: env.cube }, uT: { value: 0 }, uGlow: { value: 1 }, uKick: { value: 0 }, uR: { value: R }, uBall: { value: 1 }, uBolt: { value: new THREE.Vector3() }, uFlash: { value: 0 }, uArchCol: { value: new THREE.Color() } });
    const mat = (uniforms, side) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms, side });
    const group = new THREE.Group();
    group.position.set(...at(x, y, Z));
    const sg = new THREE.SphereGeometry(R, 96, 64);
    sg.setAttribute("aS", new THREE.Float32BufferAttribute(new Float32Array(sg.attributes.position.count), 1));
    const ball = new THREE.Mesh(sg, mat(u(), THREE.FrontSide));
    ball.renderOrder = 2;
    // the tail: a horn of cut facets, ring after ring turned half a step, wide and narrow in turn
    const RINGS = 17, SEG = 11, tp = [], tn = [], ts = [];
    const ringAt = (i, k) => {
      const wide = i % 2 === 0, rad = R * (wide ? 0.97 : 0.74) * (1 - 0.014 * i), a = ((k + (wide ? 0 : 0.5)) / SEG) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * rad, i * R * 0.27, Math.sin(a) * rad);
    };
    const face = (p, q, r0, s) => {
      const n = q.clone().sub(p).cross(r0.clone().sub(p)).normalize();
      [p, q, r0].forEach((v, j) => { tp.push(v.x, v.y, v.z); tn.push(n.x, n.y, n.z); ts.push(s[j]); });
    };
    for (let i = 0; i < RINGS; i += 1) for (let k = 0; k < SEG; k += 1) {
      const a = ringAt(i, k), b2 = ringAt(i, k + 1), c = ringAt(i + 1, i % 2 === 0 ? k : k + 1), d = ringAt(i + 1, i % 2 === 0 ? k - 1 : k);
      const s0 = i % 2 === 0 ? 1 : 0, s1 = 1 - s0;
      face(a, c, b2, [s0, s1, s0]);
      face(a, d, c, [s0, s1, s1]);
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute("position", new THREE.Float32BufferAttribute(tp, 3));
    tg.setAttribute("normal", new THREE.Float32BufferAttribute(tn, 3));
    tg.setAttribute("aS", new THREE.Float32BufferAttribute(ts, 1));
    const tu = u();
    tu.uBall.value = 0;
    const tail = new THREE.Mesh(tg, mat(tu, THREE.DoubleSide));
    tail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-out, -0.17, -0.3).normalize());
    tail.renderOrder = 1;
    group.add(tail, ball);
    return { group, ball, tail, r: R, out, uniforms: [ball.material.uniforms, tail.material.uniforms], base: group.position.clone() };
  });
}
