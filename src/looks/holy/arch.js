// Holy Men's arch: two solid legs of red fibre (or blue, as on the CD) meeting in a point, as on the sleeve:
// long grain that parts round knots, glossy, with real thickness, lit by the studio and the lightning.
import { at, size, LEG, ARCH_X, ARCH_Z, ARCH_HALF } from "./place.js";

// the grain is drawn once into a texture: x across a leg, y along both legs one after the other
const GRAIN = /* glsl */ `
varying vec2 vUv;
float ah(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float an(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ah(i), ah(i + vec2(1, 0)), f.x), mix(ah(i + vec2(0, 1)), ah(i + vec2(1, 1)), f.x), f.y); }
// the grain: x across the leg (-1..1), y along it (units); height 0..1
float grain(vec2 p) {
  // knots push the grain aside
  float bend = 0.0;
  for (int i = 0; i < 5; i++) {
    vec2 k = vec2(ah(vec2(float(i), 3.0)) * 1.4 - 0.7, float(i) * 1.5 + ah(vec2(float(i), 7.0)));
    vec2 d = (p - k) / vec2(0.3, 0.42);
    bend += sign(d.x) * 0.16 * exp(-dot(d, d)) * smoothstep(0.0, 0.25, abs(d.x));
  }
  float x = p.x - bend + 0.22 * (an(vec2(p.x * 1.5, p.y * 0.7)) - 0.5) + 0.05 * (an(p * vec2(5.0, 2.2)) - 0.5);
  float h = 0.5 * an(vec2(x * 7.0, p.y * 0.35)) + 0.27 * an(vec2(x * 20.0 + 7.0, p.y * 0.6));
  h += 0.15 * an(vec2(x * 50.0, p.y * 1.3)) + 0.08 * an(vec2(x * 80.0, p.y * 2.0));
  return h;
}
void main() { gl_FragColor = vec4(grain(vec2(vUv.x * 2.0 - 1.0, vUv.y * 22.0)), 0.0, 0.0, 1.0); }`;

const PARS = /* glsl */ `
varying vec2 vAcross;
varying vec3 vT, vB;
uniform float uT, uPulse, uAge, uRed, uGlow;
uniform sampler2D uGrain;
float grain(vec2 p) { return texture2D(uGrain, vec2(p.x * 0.5 + 0.5, p.y / 22.0)).r; }`;

export function createArch(THREE, env, renderer) {
  const rt = new THREE.WebGLRenderTarget(512, 4096, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: GRAIN, depthTest: false }));
  quad.frustumCulled = false;
  renderer.setRenderTarget(rt);
  renderer.render(quad, new THREE.Camera());
  renderer.setRenderTarget(null);
  quad.geometry.dispose();
  quad.material.dispose();
  const U = { uT: { value: 0 }, uPulse: { value: 0 }, uAge: { value: 9 }, uRed: { value: 1 }, uGlow: { value: 1 }, uGrain: { value: rt.texture } };
  const curve = new THREE.CatmullRomCurve3(LEG.map(([x, y]) => new THREE.Vector3(...at(x, y, ARCH_Z))), false, "centripetal");
  const N = 260, M = 20;
  const hw = size(ARCH_HALF, ARCH_Z), th = hw * 0.55;
  const total = curve.getLength();
  const mid = at(ARCH_X, 0, ARCH_Z)[0];
  const pos = [], nor = [], uv = [], tan = [], idx = [];
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= N; i += 1) {
      const p = curve.getPointAt(i / N), t = curve.getTangentAt(i / N);
      const nx = -t.y, ny = t.x; // across, in the arch's plane
      for (let j = 0; j <= M; j += 1) {
        // a rounded slab: flat in the middle, turning away at the edges
        const a = -1 + (2 * j) / M, e = Math.sign(a) * (1 - (1 - Math.abs(a)) ** 1.6);
        const z = Math.sqrt(Math.max(0, 1 - Math.abs(e) ** 3.2));
        const slope = z > 1e-3 ? (1.6 * Math.abs(e) ** 2.2 * Math.sign(e)) / z : Math.sign(e) * 50;
        const n = new THREE.Vector3(nx * slope * (th / hw), ny * slope * (th / hw), 1).normalize();
        pos.push(mid + side * (p.x - mid + nx * e * hw), p.y + ny * e * hw, p.z + z * th);
        nor.push(side * n.x, n.y, n.z);
        uv.push(e, (i / N) * total + (side < 0 ? 11 : 0));
        tan.push(side * t.x, t.y, 0);
        if (i < N && j < M) {
          const q = base + i * (M + 1) + j, r = q + M + 1;
          idx.push(...(side > 0 ? [q, r, q + 1, q + 1, r, r + 1] : [q, q + 1, r, q + 1, r + 1, r]));
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("aAcross", new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute("aAlong", new THREE.Float32BufferAttribute(tan, 3));
  geo.setIndex(idx);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, envMap: env.soft, envMapIntensity: 0.22, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 aAcross;\nattribute vec3 aAlong;\nvarying vec2 vAcross;\nvarying vec3 vT, vB;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvAcross = aAcross;\nvT = normalize(normalMatrix * aAlong);\nvB = normalize(normalMatrix * vec3(aAlong.y, -aAlong.x, 0.0));");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${PARS}`)
      .replace("#include <color_fragment>", `
        vec2 gp = vAcross;
        float g0 = grain(gp);
        float deep = smoothstep(0.32, 0.68, g0);
        vec3 red = mix(vec3(0.24, 0.003, 0.001), vec3(0.72, 0.016, 0.005), deep) + vec3(0.3, 0.05, 0.015) * smoothstep(0.66, 0.82, g0);
        vec3 blu = mix(vec3(0.0, 0.018, 0.09), vec3(0.02, 0.24, 0.72), deep) + vec3(0.12, 0.35, 0.4) * smoothstep(0.66, 0.82, g0);
        diffuseColor.rgb = mix(blu, red, uRed);`)
      .replace("#include <normal_fragment_maps>", `
        float gx = (grain(gp + vec2(0.012, 0.0)) - g0) / 0.012, gy = (grain(gp + vec2(0.0, 0.03)) - g0) / 0.03;
        normal = normalize(normal - 0.05 * (vB * gx + vT * gy * 0.4));`)
      .replace("#include <clearcoat_normal_fragment_maps>", "clearcoatNormal = normalize(mix(clearcoatNormal, normal, 0.7));")
      .replace("#include <emissivemap_fragment>", `
        // it holds a little light of its own; on the kick a pulse climbs from the feet through the fibres
        float climb = 1.0 - clamp((mod(gp.y, 11.0)) / ${total.toFixed(3)}, 0.0, 1.0);
        float pd = (climb - uAge * 1.1) / 0.13;
        totalEmissiveRadiance += diffuseColor.rgb * (0.16 + 1.5 * uPulse * exp(-pd * pd) * (0.3 + deep));`)
      .replace("#include <opaque_fragment>", "outgoingLight *= uGlow;\n#include <opaque_fragment>");
  };
  mat.customProgramCacheKey = () => "holy-arch";
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms: U, dispose() { rt.dispose(); } };
}
