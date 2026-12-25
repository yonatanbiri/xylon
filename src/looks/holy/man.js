// Holy Men's chrome man: a real body (MakeHuman's, CC0), young and muscular, already in the sleeve's pose
// (analysis/holy-man-bake.mjs), poured in chrome. The studio lies on him, the arch behind shows in his edges,
// the hollows between the muscles hold the sleeve's red and violet.
import { fetchData } from "../../core/util.js";
import { ARCH_SEEN } from "./place.js";
import { reliefMap, RELIEF } from "./relief.js";

const V = 1; // bump when data/holy/man.bin changes
let data = null;
export function loadMan() {
  data = data || fetchData(`data/holy/man.bin?v=${V}`, "arrayBuffer").then((b) => b || ((data = null), null));
  return data;
}

const HALO_VS = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
uniform float uWide;
varying vec3 vN, vP;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  vec3 transformed = position;
  #include <skinning_vertex>
  vN = normalize(mat3(modelMatrix) * objectNormal);
  vec4 w = modelMatrix * vec4(transformed + objectNormal * uWide * mix(1.0, 0.5, smoothstep(-0.95, -0.7, position.y) * step(abs(position.x), 0.6)), 1.0);
  vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const HALO_FS = /* glsl */ `
uniform vec3 uCol;
varying vec3 vN, vP;
void main() {
  float k = abs(dot(normalize(vN), normalize(cameraPosition - vP)));
  gl_FragColor = vec4(uCol * k * k * smoothstep(-2.9, -2.6, vP.y), 1.0);
}`;

// { root, bone(name), uniforms, dispose() }; the bones rest at identity in the sleeve's pose
export function createMan(THREE, bin, env) {
  const jl = new Uint32Array(bin, 0, 1)[0];
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, jl)));
  const { nv, ni } = meta;
  let o = 4 + jl;
  const take = (T, n) => { const a = new T(bin, o, n); o += Math.ceil((n * T.BYTES_PER_ELEMENT) / 4) * 4; return a; };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(take(Float32Array, nv * 3), 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(take(Int16Array, nv * 3), 3, true));
  geo.setAttribute("skinIndex", new THREE.BufferAttribute(take(Uint8Array, nv * 4), 4));
  geo.setAttribute("skinWeight", new THREE.BufferAttribute(take(Uint8Array, nv * 4), 4, true));
  geo.setAttribute("ao", new THREE.BufferAttribute(take(Uint8Array, nv), 1, true));
  geo.setIndex(new THREE.BufferAttribute(take(Uint16Array, ni), 1));

  const U = { uArchCol: { value: new THREE.Color() }, uVein: { value: 0 }, uGlow: { value: 1 }, uRelief: { value: reliefMap(THREE) } };
  const chrome = new THREE.MeshStandardMaterial({ color: 0xfcfaf4, metalness: 1, roughness: 0.13, envMap: env.soft, envMapIntensity: 1.5 });
  chrome.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float ao;\nvarying float vAo;\nvarying vec3 vPw, vRest, vFront;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvAo = ao;\nvRest = position;\nvFront = normal;\nvPw = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying float vAo;\nvarying vec3 vPw, vRest, vFront;\nuniform float uVein, uGlow;\n${ARCH_SEEN}\n${RELIEF}`)
      .replace("#include <normal_fragment_maps>", `
        // the fine modelling, from the front only
        vec2 ruv = reliefAt(vRest);
        float facing = smoothstep(0.05, 0.45, normalize(vFront).z) * step(0.0, ruv.y) * step(ruv.y, 1.0) * step(0.0, ruv.x);
        vec3 rel = texture2D(uRelief, ruv).rgb;
        {
          const vec2 E = vec2(1.0 / 280.0, 1.0 / 340.0); // one of the sleeve's pixels
          float hx = texture2D(uRelief, ruv + vec2(E.x, 0.0)).r - texture2D(uRelief, ruv - vec2(E.x, 0.0)).r;
          float hy = texture2D(uRelief, ruv + vec2(0.0, E.y)).r - texture2D(uRelief, ruv - vec2(0.0, E.y)).r;
          vec3 g = vec3(vRest.x > -0.05 ? -hx : hx, -hy, 0.0) * 3.0 * facing;
          normal = normalize(normal - (g - dot(g, normal) * normal));
        }`)
      .replace("#include <opaque_fragment>", `
        vec3 Nw = inverseTransformDirection(normal, viewMatrix);
        vec3 Vw = normalize(vPw - cameraPosition);
        float nv = max(0.0, -dot(Nw, Vw));
        float hollow = 1.0 - smoothstep(0.25, 0.8, vAo);
        // chrome sees only itself in the hollows: they go dark, violet, then red where they are deepest
        // polished metal: the darks stay dark, the whites burn
        outgoingLight = mix(outgoingLight, outgoingLight * outgoingLight * 1.1, 0.5);
        outgoingLight = outgoingLight * 1.25 / (1.0 + 0.28 * outgoingLight);
        outgoingLight *= mix(vec3(1.0), vec3(0.3, 0.24, 0.42), hollow * 0.85);
        outgoingLight += vec3(0.75, 0.06, 0.02) * hollow * hollow * (0.25 + 0.75 * uVein) * (0.4 + 0.6 * nv);
        float stream = rel.g * facing, vio = rel.b * facing;
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.4, 0.4, 0.75) + vec3(0.05, 0.05, 0.16), vio * 0.75);
        outgoingLight = mix(outgoingLight, vec3(0.62, 0.055, 0.012) * (0.3 + 0.7 * uVein + 0.75 * min(1.5, dot(outgoingLight, vec3(0.33)))), smoothstep(0.2, 0.8, stream + 0.25 * (rel.b - 0.3)) * 0.92);
        outgoingLight += archSeen(vPw, reflect(Vw, Nw)) * (0.4 + 0.6 * vAo);
        outgoingLight += vec3(0.8, 0.85, 1.1) * pow(1.0 - nv, 4.0) * 0.5;
        outgoingLight *= uGlow * smoothstep(-2.9, -2.6, vPw.y);
        #include <opaque_fragment>`);
  };
  chrome.customProgramCacheKey = () => "holy-man";
  const bones = meta.bones.map((b) => Object.assign(new THREE.Bone(), { name: b.name }));
  const root = new THREE.Group();
  meta.bones.forEach((b, i) => {
    const p = b.parent < 0 ? [0, 0, 0] : meta.bones[b.parent].pos;
    bones[i].position.set(b.pos[0] - p[0], b.pos[1] - p[1], b.pos[2] - p[2]);
    (b.parent < 0 ? root : bones[b.parent]).add(bones[i]);
  });
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const halo = new THREE.ShaderMaterial({ vertexShader: HALO_VS, fragmentShader: HALO_FS, uniforms: { uWide: { value: 0.075 }, uCol: { value: new THREE.Color() } }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const [m, order] of [[chrome, 0], [halo, 1]]) {
    const mesh = new THREE.SkinnedMesh(geo, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    root.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
  }
  const by = new Map(bones.map((b) => [b.name, b]));
  return { root, bone: (n) => by.get(n), uniforms: U, halo: halo.uniforms, dispose() { geo.dispose(); chrome.dispose(); halo.dispose(); U.uRelief.value.dispose(); skeleton.dispose(); } };
}
