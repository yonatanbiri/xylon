// Sunshine's world, built once with Three.js, after the California Sunshine cover: a magenta sunset
// with streaky cloud bands, olive mottling high up and a white sun glowing through; a pink floor with
// dark green spots that takes the dancers' shadows; two tall black PA cabinets with gold horns and cones;
// big teal dolphins arcing in front of them; four dancers, each one seamless patterned skin.
// Everything is drawn from code and the baked dancer file: no textures. Sharp by design: MSAA, crisp
// pattern edges (fwidth), no blur passes.
// buildWorld() returns the pieces the look moves every frame.

const NOISE = /* glsl */ `
float xyH31(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float xyNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(xyH31(i), xyH31(i + vec3(1, 0, 0)), f.x), mix(xyH31(i + vec3(0, 1, 0)), xyH31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(xyH31(i + vec3(0, 0, 1)), xyH31(i + vec3(1, 0, 1)), f.x), mix(xyH31(i + vec3(0, 1, 1)), xyH31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float xyFbm(vec3 p) {
  return xyNoise(p) * 0.57 + xyNoise(p * 2.03 + 7.1) * 0.29 + xyNoise(p * 4.11 + 3.3) * 0.14;
}
// a liquid pattern: fbm on warped space
float xyLiquid(vec3 p) {
  vec3 q = p + 0.75 * vec3(xyNoise(p + vec3(1.7, 9.2, 3.1)), xyNoise(p + vec3(8.3, 2.8, 5.5)), xyNoise(p + vec3(4.1, 6.6, 0.4)));
  return xyFbm(q);
}
// cells (3D Voronoi): x the distance to the nearest seed, y to the second nearest, z the nearest
// cell's id (0..1). y - x is about twice the distance to the cell's border.
vec3 xyCells(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  float id = 0.0;
  for (int z = -1; z <= 1; z++)
    for (int y = -1; y <= 1; y++)
      for (int x = -1; x <= 1; x++) {
        vec3 g = vec3(float(x), float(y), float(z));
        vec3 c = i + g;
        vec3 r = g + 0.05 + 0.9 * vec3(xyH31(c), xyH31(c + 17.1), xyH31(c + 31.7)) - f;
        float d = dot(r, r);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          id = xyH31(c + 5.3);
        } else if (d < d2) d2 = d;
      }
  return vec3(sqrt(d1), sqrt(d2), id);
}
// a crisp step: as sharp as the pixel allows, never jagged
float xyEdge(float t, float x) {
  float w = max(fwidth(x), 1e-4) * 0.9;
  return smoothstep(t - w, t + w, x);
}
`;

// ---------- the robots' skins ----------
// style 0 veins (pale chrome with dark cracks), 1 patches (paint with blots and flecks), 2 mosaic
// (chrome fragments in several inks), 3 camo (two inks in liquid blots)
export const SKINS = [
  { style: 0, a: 0xa6d6ff, b: 0x0a1640, c: 0xe8f6ff, rough: [0.2, 0.42, 0.22], metal: [0.35, 0.2, 0.5], env: 0.7, scale: 6.5 },
  { style: 1, a: 0xffe03a, b: 0xd0147a, c: 0x12b0a0, rough: [0.22, 0.26, 0.24], metal: [0.05, 0.05, 0.1], env: 0.45, scale: 3.0 },
  { style: 2, a: 0xf2f0e4, b: 0xe0203c, c: 0x22c050, d: 0xffc81e, e: 0x101420, rough: [0.22, 0.4, 0.3], metal: [0.6, 0.2, 0.75], env: 0.7, scale: 30 },
  { style: 3, a: 0xd0187a, b: 0x0a3c26, c: 0x5ad07e, rough: [0.24, 0.34, 0.26], metal: [0.05, 0.05, 0.1], env: 0.45, scale: 3.4 },
];

function skinMaterial(THREE, skin, shared) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.5, clearcoat: 0.8, clearcoatRoughness: 0.18, envMapIntensity: skin.env });
  const col = (hex) => new THREE.Color(hex == null ? 0x000000 : hex);
  const u = {
    uStyle: { value: skin.style },
    uA: { value: col(skin.a) },
    uB: { value: col(skin.b) },
    uC: { value: col(skin.c) },
    uD: { value: col(skin.d != null ? skin.d : skin.a) },
    uE: { value: col(skin.e != null ? skin.e : skin.b) },
    uRough: { value: new THREE.Vector3(...skin.rough) },
    uMetal: { value: new THREE.Vector3(...skin.metal) },
    uScale: { value: skin.scale },
    uFlow: { value: new THREE.Vector3() },
    uGlow: { value: 0 },
    uSat: shared.uSat,
  };
  mat.userData.u = u;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vPat;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPat = position;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vPat;
uniform float uStyle, uScale, uGlow, uSat;
uniform vec3 uA, uB, uC, uD, uE, uRough, uMetal, uFlow;
${NOISE}
float patB, patC;
vec3 skinColor() {
  vec3 p = vPat * uScale + uFlow;
  patB = 0.0;
  patC = 0.0;
  vec3 c = uA;
  if (uStyle < 0.5) {
    // pale blue plates split by dark cracks of varying width, like the cover's ice dancer
    vec3 q = p + 0.4 * vec3(xyNoise(p * 0.8), xyNoise(p * 0.8 + 3.0), xyNoise(p * 0.8 + 6.0));
    vec3 cl = xyCells(q);
    float width = 0.1 + 0.16 * xyNoise(p * 1.7 + 9.0);
    patB = 1.0 - xyEdge(width, cl.y - cl.x);
    patC = xyEdge(0.62, cl.z) * (1.0 - patB);
    float lit = xyEdge(width + 0.18, cl.y - cl.x);
    c = mix(mix(uA * 0.82, uA, lit), uC, patC * 0.5);
    c = mix(c, uB, patB);
  } else if (uStyle < 1.5) {
    float n = xyLiquid(p);
    patB = xyEdge(0.56, n);
    patC = xyEdge(0.7, xyLiquid(p * 2.2 + 11.0)) * (1.0 - patB);
    c = mix(mix(uA, uC, patC), uB, patB);
  } else if (uStyle < 2.5) {
    // fine irregular shards in five inks with thin dark seams, like crumpled chrome in a coloured room
    vec3 cl = xyCells(p);
    float pick = cl.z;
    c = pick < 0.24 ? uA : pick < 0.44 ? uB : pick < 0.64 ? uC : pick < 0.82 ? uD : uE;
    c *= 0.72 + 0.56 * fract(pick * 7.13);
    patB = 1.0 - xyEdge(0.07, cl.y - cl.x);
    patC = step(0.5, fract(pick * 3.7));
    c = mix(c, uE, patB * 0.85);
  } else {
    float n = xyLiquid(p);
    patB = xyEdge(0.47, n);
    patC = xyEdge(0.72, n);
    c = mix(mix(uA, uB, patB), uC, patC * 0.6);
  }
  float grey = dot(c, vec3(0.299, 0.587, 0.114));
  return mix(vec3(grey), c, uSat);
}`
      )
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = skinColor();")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(mix(uRough.x, uRough.z, patC), uRough.y, patB);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = mix(mix(uMetal.x, uMetal.z, patC), uMetal.y, patB);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGlow * (0.35 + 0.65 * (1.0 - patB));");
  };
  mat.customProgramCacheKey = () => "xy-skin";
  return mat;
}

// ---------- the dancers' body ----------
function bodyGeometries(THREE, meta, bin) {
  return meta.parts.map((p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(bin, p.position, p.vertices * 3), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Int16Array(bin, p.normal, p.vertices * 3), 3, true));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(bin, p.joints, p.vertices * 4), 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(new Uint8Array(bin, p.weights, p.vertices * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, p.index, p.triangles * 3), 1));
    g.computeBoundingSphere();
    return { g, joints: /Joints/.test(p.name) };
  });
}

function makeDancer(THREE, meta, geos, skin) {
  const root = new THREE.Group();
  const arm = new THREE.Group();
  arm.scale.setScalar(meta.armatureScale);
  root.add(arm);
  const bones = meta.bones.map((name) => {
    const b = new THREE.Bone();
    b.name = name;
    return b;
  });
  bones.forEach((b, k) => {
    b.position.fromArray(meta.rest[k]);
    const p = meta.parents[k];
    (p >= 0 ? bones[p] : arm).add(b);
  });
  const inverses = bones.map((_, k) => new THREE.Matrix4().fromArray(meta.inverseBind, k * 16));
  const skeleton = new THREE.Skeleton(bones, inverses);
  const meshes = geos.map(({ g }) => {
    const m = new THREE.SkinnedMesh(g, skin);
    m.frustumCulled = false;
    m.castShadow = true;
    arm.add(m);
    return m;
  });
  root.updateMatrixWorld(true);
  meshes.forEach((m) => m.bind(skeleton, new THREE.Matrix4()));
  // a relaxed hand: the fingers curl a little instead of standing straight out of the T-pose
  bones.forEach((b) => {
    const m = /^(Left|Right)Hand(Index|Middle|Ring|Pinky)(\d)$/.exec(b.name);
    if (m) b.rotation.z = (m[1] === "Left" ? 1 : -1) * (m[3] === "1" ? 0.35 : 0.55);
    const t = /^(Left|Right)HandThumb(\d)$/.exec(b.name);
    if (t) b.rotation.y = (t[1] === "Left" ? -1 : 1) * 0.25;
  });
  const animated = meta.anim.map((name) => bones[meta.bones.indexOf(name)]);
  // the feet (ankles first, then toes) with their height above the floor at rest, for grounding
  root.updateMatrixWorld(true);
  const at = new THREE.Vector3();
  const feet = ["LeftFoot", "RightFoot", "LeftToeBase", "RightToeBase"].map((name) => {
    const bone = bones[meta.bones.indexOf(name)];
    return { bone, rest: bone.getWorldPosition(at).y, x: 0, z: 0, h: 0 };
  });
  return { root, arm, bones, animated, hips: animated[0], feet, skin };
}

// ---------- sky ----------
const SKY_VS = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const SKY_FS = /* glsl */ `
varying vec3 vDir;
uniform float uTime, uSun, uCloud, uSunVis, uMoon;
uniform vec3 uZenith, uMid, uHorizon, uStreak, uDeep, uSunDir, uMoonDir;
${NOISE}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.18, h));
  col = mix(col, uZenith, smoothstep(0.2, 0.8, h));
  vec3 sun = normalize(uSunDir);
  float s = max(dot(d, sun), 0.0);
  if (h > -0.02) {
    // streaky bands lying over the horizon: long across, thin in depth
    vec2 sp = d.xz / max(h + 0.1, 0.05);
    float band = smoothstep(0.0, 0.05, h) * (1.0 - smoothstep(0.3, 0.55, h));
    float n = xyFbm(vec3(sp * vec2(0.28, 2.4) + vec2(uCloud, 0.0), uTime * 0.008));
    float streak = xyEdge(0.52, n) * band;
    float deep = xyEdge(0.64, n) * band;
    // the sun lights the clouds around it from behind
    float near = pow(s, 20.0) * uSunVis;
    col = mix(col, mix(uStreak, vec3(1.0, 0.72, 0.86), near * 0.4), streak);
    col = mix(col, mix(uDeep, uStreak, near * 0.6), deep);
  }
  // the sun: a white core and its halo through the cloud bands
  col += vec3(1.0, 0.86, 0.94) * pow(s, 120.0) * 0.6 * uSun * uSunVis;
  col += vec3(1.0, 0.45, 0.75) * pow(s, 18.0) * 0.1 * uSun * uSunVis;
  col = mix(col, vec3(1.6, 1.55, 1.5), smoothstep(0.99935, 0.9996, s) * uSunVis);
  // the moon: a pale disk with soft grey seas and a cool halo
  float mo = max(dot(d, normalize(uMoonDir)), 0.0);
  col += vec3(0.55, 0.6, 1.0) * (pow(mo, 400.0) * 0.25 + pow(mo, 40.0) * 0.05) * uMoon;
  float seas = 0.8 + 0.2 * xyEdge(0.5, xyNoise(d * 700.0));
  col = mix(col, vec3(1.0, 1.02, 1.1) * seas, smoothstep(0.99962, 0.99976, mo) * uMoon);
  col = mix(col, uHorizon * 0.8, smoothstep(0.0, -0.08, h));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function makeSky(THREE) {
  const uniforms = {
    uTime: { value: 0 },
    uSun: { value: 1 },
    uCloud: { value: 0 },
    uZenith: { value: new THREE.Color(0x2c0a2a) },
    uMid: { value: new THREE.Color(0x940f62) },
    uHorizon: { value: new THREE.Color(0xd83a8e) },
    uStreak: { value: new THREE.Color(0xd8489a) },
    uDeep: { value: new THREE.Color(0x5a0c3c) },
    uSunDir: { value: new THREE.Vector3(0.06, 0.15, -1).normalize() },
    uMoonDir: { value: new THREE.Vector3(-0.2, 0.5, -1).normalize() },
    uSunVis: { value: 1 },
    uMoon: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 64, 32), mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

// ---------- the floor: pink with dark green spots, matte, takes the shadows ----------
function makeFloor(THREE) {
  const u = {
    uTime: { value: 0 },
    uMorph: { value: 0 },
    uBreath: { value: 0 },
    uKick: { value: 0 },
    uPink: { value: new THREE.Color(0xd8247c) },
    uHot: { value: new THREE.Color(0xf060b4) },
    uOlive: { value: new THREE.Color(0x3c4a1e) },
    uDark: { value: new THREE.Color(0x07160c) },
    uFeet: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 1, 0)) },
  };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, envMapIntensity: 0.25 });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFloorW;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFloorW = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vFloorW;
uniform float uTime, uMorph, uBreath, uKick;
uniform vec3 uPink, uHot, uOlive, uDark;
uniform vec4 uFeet[8];
${NOISE}
float floorSpot;`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
vec2 fp = vFloorW.xz;
vec3 q = vec3(fp * 1.05, uMorph);
vec3 wq = q + 0.75 * vec3(xyNoise(q + vec3(1.7, 9.2, 3.1)), 0.0, xyNoise(q + vec3(8.3, 2.8, 5.5)));
float n = xyNoise(wq) * 0.66 + xyNoise(wq * 2.03 + 7.1) * 0.34;
float rim = xyEdge(0.585 - uBreath * 0.04, n);
floorSpot = xyEdge(0.62 - uBreath * 0.04, n);
float shine = 1.0 - xyEdge(0.4, xyNoise(q * 0.6 + 9.0));
vec3 fc = mix(uPink, uHot, shine * 0.7);
fc = mix(fc, uOlive, rim);
fc = mix(fc, uDark, floorSpot);
fc += uHot * uKick * 0.06 * (1.0 - rim);
float far = smoothstep(16.0, 60.0, length(vFloorW.xz - cameraPosition.xz));
fc = mix(fc, mix(uPink, uDark, 0.22), far * 0.75);
float shade = 0.0;
for (int i = 0; i < 8; i++) {
  vec2 o = (fp - uFeet[i].xy) / max(uFeet[i].z, 0.01);
  shade = max(shade, uFeet[i].w * (1.0 - smoothstep(0.3, 1.0, length(o))));
}
diffuseColor.rgb = fc * (1.0 - shade * 0.9);`
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.72, 0.9, floorSpot);");
  };
  mat.customProgramCacheKey = () => "xy-floor";
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return { mesh, uniforms: u };
}

// ---------- speakers ----------
function driverGeometry(THREE, R) {
  // a cone with its dust cap, facing +z (lathe around y, turned)
  const pts = [];
  pts.push(new THREE.Vector2(0.0001, -0.18 * R));
  for (let i = 1; i <= 6; i += 1) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.sin(a) * 0.26 * R, -0.18 * R - (1 - Math.cos(a)) * 0.12 * R));
  }
  for (let i = 1; i <= 10; i += 1) {
    const t = i / 10;
    const r = 0.26 * R + t * (0.86 * R - 0.26 * R);
    pts.push(new THREE.Vector2(r, -0.3 * R + Math.pow(t, 1.4) * 0.3 * R));
  }
  const g = new THREE.LatheGeometry(pts, 48);
  g.rotateX(Math.PI / 2);
  return g;
}

function hornGeometry(THREE, size, depth) {
  // a square flare: a four-sided frustum, open, mouth at z = 0, throat at z = -depth
  const g = new THREE.CylinderGeometry(size * 0.7071, size * 0.16, depth, 4, 1, true);
  g.rotateY(Math.PI / 4);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, -depth / 2);
  return g;
}

// the cover's inks, for the speakers' lights: magenta, teal, gold, violet, round and round (t in turns)
const INKS = [
  [1.0, 0.08, 0.55],
  [0.05, 0.95, 0.8],
  [1.0, 0.78, 0.08],
  [0.55, 0.15, 1.0],
];
export function coverInk(t, out) {
  const x = (((t % 1) + 1) % 1) * 4;
  const k = Math.floor(x);
  const f = x - k;
  const e = f * f * (3 - 2 * f);
  const a = INKS[k % 4];
  const b = INKS[(k + 1) % 4];
  return out.setRGB(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e);
}
const INK_GLSL = /* glsl */ `
vec3 coverInk(float t) {
  t = fract(t) * 4.0;
  vec3 a = vec3(1.0, 0.08, 0.55);
  vec3 b = vec3(0.05, 0.95, 0.8);
  vec3 c = vec3(1.0, 0.78, 0.08);
  vec3 d = vec3(0.55, 0.15, 1.0);
  if (t < 1.0) return mix(a, b, smoothstep(0.0, 1.0, t));
  if (t < 2.0) return mix(b, c, smoothstep(1.0, 2.0, t));
  if (t < 3.0) return mix(c, d, smoothstep(2.0, 3.0, t));
  return mix(d, a, smoothstep(3.0, 4.0, t));
}`;

// a cone's light show, drawn on the gold: rays turning round it, rings running outward, the dust cap
// glowing. One material per kind of driver (woofer, mid, tweeter); each cone offsets the pattern by
// where it stands, so no two look the same
function coneMaterial(THREE, spokes) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xf2c63a, roughness: 0.26, metalness: 0.65, clearcoat: 0.7, clearcoatRoughness: 0.1, envMapIntensity: 0.65, side: THREE.DoubleSide });
  const u = { uRays: { value: 0 }, uRings: { value: 0 }, uRing: { value: 0 }, uSpin: { value: 0 }, uHue: { value: 0 }, uCap: { value: 0 }, uSpokes: { value: spokes } };
  mat.userData.u = u;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vConeUv;\nvarying float vSeed;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvConeUv = uv;\nvSeed = fract(modelMatrix[3].x * 0.37 + modelMatrix[3].y * 0.71 + modelMatrix[3].z * 0.13);");
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec2 vConeUv;
varying float vSeed;
uniform float uRays, uRings, uRing, uSpin, uHue, uCap, uSpokes;
float coneEdge(float t, float x) {
  float w = max(fwidth(x), 1e-4) * 0.9;
  return smoothstep(t - w, t + w, x);
}
${INK_GLSL}`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
{
  float r = vConeUv.y; // 0 at the centre, 1 at the rim
  float ray = abs(fract(vConeUv.x * uSpokes + uSpin + vSeed) - 0.5) * 2.0;
  float rays = 1.0 - coneEdge(0.16 + 0.3 * r, ray);
  float ringX = abs(fract(r * 2.6 - uRing - vSeed * 0.3) - 0.5) * 2.0;
  float rings = 1.0 - coneEdge(0.22, ringX);
  float cap = 1.0 - coneEdge(0.36, r);
  vec3 inkA = coverInk(uHue + vSeed * 0.25);
  vec3 inkB = coverInk(uHue + 0.5 + vSeed * 0.25);
  totalEmissiveRadiance += (inkA * rays * uRays + inkB * rings * uRings) * (1.0 - cap) + inkA * cap * uCap;
}`
      );
  };
  mat.customProgramCacheKey = () => "xy-cone";
  return mat;
}

function makeSpeaker(THREE, mats, w, h, d) {
  // drivers sit in a grid with room around each, so none overlaps another or the cabinet's edge
  const group = new THREE.Group();
  const cones = [];
  const cab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats.cabinet);
  cab.position.y = h / 2;
  group.add(cab);
  const front = d / 2;
  const bolts = []; // where the bolts go: [x, y]
  const driver = (R, x, y, kind) => {
    const holder = new THREE.Group();
    holder.position.set(x, y, front);
    const lift = 0.31 * R; // the cone's deepest point sits on the baffle
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(R * 0.95, R * 0.05, 10, 64), mats.goldDark);
    rimRing.position.z = lift;
    holder.add(rimRing);
    const surround = new THREE.Mesh(new THREE.TorusGeometry(R * 0.88, R * 0.05, 10, 64), mats.rubber);
    surround.position.z = lift - 0.01 * R;
    holder.add(surround);
    const cone = new THREE.Mesh(driverGeometry(THREE, R), mats.cones[kind]);
    cone.position.z = lift;
    holder.add(cone);
    group.add(holder);
    cones.push({ cone, surround, R, lift, kind, woofer: kind === 0 });
    const n = kind === 2 ? 4 : 8;
    for (let k = 0; k < n; k += 1) {
      const a = ((k + 0.5) / n) * Math.PI * 2;
      bolts.push([x + Math.cos(a) * R * 1.03, y + Math.sin(a) * R * 1.03, lift]);
    }
  };
  const horn = (size, x, y) => {
    const depth = size * 0.42;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(size * 1.04, size * 1.04, 0.04), mats.goldDark);
    frame.position.set(x, y, front + 0.02);
    group.add(frame);
    const flare = new THREE.Mesh(hornGeometry(THREE, size * 0.98, depth), mats.gold);
    flare.position.set(x, y, front + 0.04 + depth);
    group.add(flare);
    const throat = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.24, size * 0.24), mats.throat);
    throat.position.set(x, y, front + 0.045);
    group.add(throat);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bolts.push([x + sx * size * 0.47, y + sy * size * 0.47, 0.05]);
  };
  // the cover's layout, top to bottom: two square horns side by side, a level meter, a mid cone and a
  // small tweeter, then two rows of two woofers
  const m = w * 0.06;
  const Rw = (w - 3 * m) / 4; // two woofers side by side with margins
  const col = (w - 3 * m) / 4 + m / 2; // centre offset of each column
  driver(Rw * 0.96, -col, m + Rw, 0);
  driver(Rw * 0.96, col, m + Rw, 0);
  driver(Rw * 0.96, -col, 2 * m + 3 * Rw, 0);
  driver(Rw * 0.96, col, 2 * m + 3 * Rw, 0);
  const hs = (w - 3 * m) / 2; // horn mouth size
  const topY = h - m - hs / 2;
  horn(hs, -col, topY);
  horn(hs, col, topY);
  const lo = 3 * m + 4 * Rw; // the mid row sits between the woofers and the horns
  const hi = topY - hs / 2 - m;
  const Rm = Math.min(Rw, (hi - lo) / 2);
  driver(Rm * 0.96, -col, (lo + hi) / 2, 1);
  driver(Rm * 0.4, col, (lo + hi) / 2, 2);

  // the level meter: a row of small lights under the horns
  const segs = 14;
  const segW = (w - 2 * m) / segs;
  const meterY = Math.min(topY - hs / 2 - m * 0.5, (lo + hi) / 2 + Rm * 0.96 + (topY - hs / 2 - ((lo + hi) / 2 + Rm * 0.96)) / 2);
  const meter = new THREE.InstancedMesh(new THREE.BoxGeometry(segW * 0.78, m * 0.42, 0.03), mats.meter, segs);
  const place = new THREE.Matrix4();
  for (let k = 0; k < segs; k += 1) {
    place.makeTranslation(-w / 2 + m + segW * (k + 0.5), meterY, front + 0.016);
    meter.setMatrixAt(k, place);
    meter.setColorAt(k, new THREE.Color(0, 0, 0));
  }
  group.add(meter);

  // hardware: bolts round every driver and horn, metal corners, a trim round the front, side handles
  const bolt = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.017, 0.017, 0.03, 10).rotateX(Math.PI / 2), mats.metal, bolts.length);
  bolts.forEach(([x, y, z], k) => {
    place.makeTranslation(x, y, front + Math.min(z, 0.05) * 0.4 + 0.012);
    bolt.setMatrixAt(k, place);
  });
  group.add(bolt);
  const cs = 0.13;
  const corners = new THREE.InstancedMesh(new THREE.BoxGeometry(cs, cs, cs), mats.metal, 8);
  let c = 0;
  for (const sx of [-1, 1]) for (const sy of [0, 1]) for (const sz of [-1, 1]) {
    place.makeTranslation(sx * (w / 2 - cs / 2 + 0.012), sy * h + (sy ? -cs / 2 + 0.012 : cs / 2 - 0.012), sz * (d / 2 - cs / 2 + 0.012));
    corners.setMatrixAt(c, place);
    c += 1;
  }
  group.add(corners);
  const t = 0.035;
  for (const [sx, sy, bx, by] of [[0, h - t / 2, w, t], [0, t / 2, w, t], [-w / 2 + t / 2, h / 2, t, h], [w / 2 - t / 2, h / 2, t, h]]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(bx, by, 0.02), mats.metal);
    trim.position.set(sx, sy, front + 0.01);
    group.add(trim);
  }
  for (const side of [-1, 1]) {
    const recess = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.16, 0.46), mats.rubber);
    recess.position.set(side * (w / 2 + 0.006), h * 0.66, 0);
    group.add(recess);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 10).rotateX(Math.PI / 2), mats.metal);
    bar.position.set(side * (w / 2 + 0.05), h * 0.66, 0);
    group.add(bar);
    for (const z of [-0.17, 0.17]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.05, 8).rotateZ(Math.PI / 2), mats.metal);
      post.position.set(side * (w / 2 + 0.025), h * 0.66, z);
      group.add(post);
    }
  }
  return { group, cones, meter, segs };
}

// ---------- dolphins ----------
function dolphinGeometry(THREE) {
  // body along +x (snout at +x, flukes at -x), length 2.2 m; ellipse rings, then fins
  const L = 2.2;
  const rings = 44;
  const seg = 28;
  const radius = (s) => {
    // s 0 tail .. 1 snout
    // chunky like the cover's: a full body, a round melon, a short beak
    if (s < 0.1) return 0.04 + (s / 0.1) * 0.06;
    if (s < 0.55) return 0.1 + Math.sin(((s - 0.1) / 0.45) * (Math.PI / 2)) * 0.2;
    if (s < 0.84) return 0.3 - Math.pow((s - 0.55) / 0.29, 1.6) * 0.08;
    if (s < 0.92) return 0.22 - ((s - 0.84) / 0.08) * 0.14;
    return Math.max(0.015, 0.08 - ((s - 0.92) / 0.08) * 0.065);
  };
  const pos = [];
  const col = [];
  const idx = [];
  const back = new THREE.Color(0x1fa198);
  const belly = new THREE.Color(0xaaf6e2);
  const tmp = new THREE.Color();
  for (let i = 0; i <= rings; i += 1) {
    const s = i / rings;
    const r = radius(s);
    const x = (s - 0.5) * L;
    const lift = s > 0.82 ? -(s - 0.82) * 0.25 : 0; // the beak sits a little low
    for (let j = 0; j <= seg; j += 1) {
      const a = (j / seg) * Math.PI * 2;
      const cy = Math.cos(a);
      const sz = Math.sin(a);
      const flat = cy < 0 ? 0.86 : 1.0; // a fuller back, a flatter belly
      const narrow = s < 0.12 ? 0.55 : 0.88; // the tail stock is thin side to side
      pos.push(x, cy * r * flat + lift, sz * r * narrow);
      tmp.copy(belly).lerp(back, Math.min(1, Math.max(0, cy * 0.9 + 0.55)));
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let i = 0; i < rings; i += 1)
    for (let j = 0; j < seg; j += 1) {
      const a = i * (seg + 1) + j;
      const b = a + seg + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const body = new THREE.BufferGeometry();
  body.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  body.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  body.setIndex(idx);
  const parts = [body.toNonIndexed()];
  const fin = (points, depth, place, colour) => {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: depth * 0.5, bevelSegments: 2, curveSegments: 10 });
    g.translate(0, 0, -depth / 2);
    place(g);
    const n = g.attributes.position.count;
    const c = new Float32Array(n * 3);
    for (let k = 0; k < n; k += 1) c.set([colour.r, colour.g, colour.b], k * 3);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    g.deleteAttribute("uv");
    parts.push(g.index ? g.toNonIndexed() : g);
  };
  // dorsal fin, swept back
  fin([[0, 0], [-0.32, 0.02], [-0.42, 0.3], [-0.3, 0.26], [-0.12, 0.08]], 0.035, (g) => g.translate(0.18, 0.2, 0), back);
  // flukes, flat and wide
  fin([[0, 0], [-0.1, 0.34], [-0.32, 0.4], [-0.2, 0.12], [-0.24, 0], [-0.2, -0.12], [-0.32, -0.4], [-0.1, -0.34]], 0.03, (g) => {
    g.rotateX(Math.PI / 2);
    g.translate(-1.04, 0, 0);
  }, back);
  // pectoral fins, down and back
  for (const side of [1, -1])
    fin([[0, 0], [-0.08, -0.26], [-0.2, -0.3], [-0.14, -0.06]], 0.025, (g) => {
      g.rotateX(side * 0.6);
      g.translate(0.42, -0.08, side * 0.17);
    }, back);
  // merge
  let count = 0;
  parts.forEach((g) => (count += g.attributes.position.count));
  const P = new Float32Array(count * 3);
  const C = new Float32Array(count * 3);
  let o = 0;
  parts.forEach((g) => {
    P.set(g.attributes.position.array, o * 3);
    C.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
  });
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(P, 3));
  merged.setAttribute("color", new THREE.BufferAttribute(C, 3));
  merged.computeVertexNormals();
  return merged;
}

function dolphinMaterial(THREE) {
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.14, envMapIntensity: 0.8 });
  const u = { uBend: { value: 0 }, uSwim: { value: 0 } };
  mat.userData.u = u;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uBend, uSwim;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
float s = clamp((transformed.x + 1.1) / 2.2, 0.0, 1.0);
float tail = pow(1.0 - s, 2.0);
transformed.y += uBend * (transformed.x * transformed.x) * 0.22 + sin(uSwim - s * 3.0) * 0.16 * tail;`
      );
  };
  mat.customProgramCacheKey = () => "xy-dolphin";
  return mat;
}

// ---------- the world ----------
// where things stand (metres; the camera looks down -z)
export const STAGE = {
  dancers: [
    { x: -1.3, z: 1.25 }, // ice, big in the left foreground
    { x: -0.35, z: -1.4 }, // yellow, further back
    { x: 0.85, z: 0.7 }, // mosaic, big in the right foreground
    { x: 2.25, z: -1.6 }, // magenta, in front of the right speaker
  ],
  speakers: [
    { x: -3.7, z: -5.8, yaw: 0.32, scale: 0.88 },
    { x: 3.5, z: -3.9, yaw: -0.36, scale: 1.0 },
  ],
};

export function buildWorld(THREE, meta, bin, canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xd83a8e, 24, 95);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 600);

  const sky = makeSky(THREE);
  sky.mesh.material.fog = false;
  scene.add(sky.mesh);

  // reflections for the gloss: the sky over a pink floor, rendered once
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(sky.mesh.geometry, sky.mesh.material));
  const envFloor = new THREE.Mesh(new THREE.CircleGeometry(120, 48), new THREE.MeshBasicMaterial({ color: 0x8a1450 }));
  envFloor.rotation.x = -Math.PI / 2;
  envFloor.position.y = -1.2;
  envScene.add(envFloor);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(envScene, 0, 0.1, 500);
  scene.environment = envRT.texture;
  pmrem.dispose();

  const floor = makeFloor(THREE);
  scene.add(floor.mesh);

  // light: a key from the front left that casts the dancers' shadows, the sun behind for rims, the sky's
  // colour from above (it also stands in for a fill)
  const hemi = new THREE.HemisphereLight(0xff9ad0, 0x2a0a24, 0.85);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.5);
  key.position.set(-5, 9, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -5.5, right: 5.5, top: 5.5, bottom: -5.5, near: 4, far: 24 });
  key.shadow.bias = -0.0004;
  key.shadow.intensity = 1;
  key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  const sun = new THREE.DirectionalLight(0xfff0f6, 1.6);
  sun.position.set(0.5, 5, -18);
  scene.add(sun);
  const rimA = new THREE.SpotLight(0x34e8d4, 20, 30, 0.42, 0.5, 1.2);
  rimA.position.set(-6, 8, -6);
  rimA.target.position.set(0.2, 1.0, 0);
  scene.add(rimA, rimA.target);
  const rimB = new THREE.SpotLight(0xffd23a, 20, 30, 0.42, 0.5, 1.2);
  rimB.position.set(6, 8, -5);
  rimB.target.position.set(0.2, 1.0, 0);
  scene.add(rimB, rimB.target);

  // speakers: glossy black cabinets, gold horns and cones
  const mats = {
    cabinet: new THREE.MeshPhysicalMaterial({ color: 0x0a0c08, roughness: 0.55, metalness: 0.0, clearcoat: 0.3, clearcoatRoughness: 0.3, envMapIntensity: 0.2 }),
    gold: new THREE.MeshPhysicalMaterial({ color: 0xf2c63a, roughness: 0.24, metalness: 0.7, clearcoat: 0.7, clearcoatRoughness: 0.08, envMapIntensity: 0.7, side: THREE.DoubleSide }),
    goldDark: new THREE.MeshStandardMaterial({ color: 0x8a6a1a, roughness: 0.35, metalness: 0.8, envMapIntensity: 0.6 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x15131a, roughness: 0.6, metalness: 0 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x3a3a40, roughness: 0.32, metalness: 0.9, envMapIntensity: 0.6 }),
    throat: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    meter: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    cones: [coneMaterial(THREE, 12), coneMaterial(THREE, 10), coneMaterial(THREE, 6)],
  };
  const speakers = STAGE.speakers.map((at) => {
    const sp = makeSpeaker(THREE, mats, 2.2, 4.4, 1.3);
    sp.group.position.set(at.x, 0, at.z);
    sp.group.rotation.y = at.yaw;
    sp.group.scale.setScalar(at.scale);
    scene.add(sp.group);
    return sp;
  });

  // dolphins, about a dancer's size
  const dGeo = dolphinGeometry(THREE);
  const dolphins = [0, 1, 2].map(() => {
    const mat = dolphinMaterial(THREE);
    const mesh = new THREE.Mesh(dGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.scale.setScalar(1.5);
    scene.add(mesh);
    return { mesh, mat, u: mat.userData.u, t: 1, dur: 2, from: new THREE.Vector3(), to: new THREE.Vector3(), apex: 3 };
  });

  // dancers, one seamless patterned skin each
  const shared = { uSat: { value: 1 } };
  const geos = bodyGeometries(THREE, meta, bin);
  const dancers = SKINS.map((skin, i) => {
    const d = makeDancer(THREE, meta, geos, skinMaterial(THREE, skin, shared));
    const at = STAGE.dancers[i];
    d.root.position.set(at.x, 0, at.z);
    scene.add(d.root);
    return d;
  });

  // ---- the day: the sun rises on the right, crosses high, sets on the left; the moon follows. The sky's
  // colours blend between three palettes by the sun's height (day, the cover's dusk, night) and every
  // light follows. tod is the time of day, 0..1.
  const PAL = {
    day: { zenith: 0x34165e, mid: 0x86186e, horizon: 0xc0388a, streak: 0xc4489a, deep: 0x561250 }, // no brighter than the cover, more violet
    dusk: { zenith: 0x2c0a2a, mid: 0x940f62, horizon: 0xd03488, streak: 0xc8388c, deep: 0x5a0c3c },
    night: { zenith: 0x04030c, mid: 0x150a32, horizon: 0x341458, streak: 0x281450, deep: 0x0b0620 },
  };
  const pal = {};
  for (const [name, p] of Object.entries(PAL)) pal[name] = Object.fromEntries(Object.entries(p).map(([k, hex]) => [k, new THREE.Color(hex)]));
  const C = { white: new THREE.Color(0xffffff), keyDusk: new THREE.Color(0xffe0ee), keyNight: new THREE.Color(0x9aa8ff), sun: new THREE.Color(0xfff0f6), moon: new THREE.Color(0xb8c8ff), tmp: new THREE.Color() };
  const smooth = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const dirOf = (out, el, az) => out.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  const weights = { day: 0, dusk: 1, night: 0 };
  const mix3 = (out, a, b, c) => {
    out.r = a.r * weights.day + b.r * weights.dusk + c.r * weights.night;
    out.g = a.g * weights.day + b.g * weights.dusk + c.g * weights.night;
    out.b = a.b * weights.day + b.b * weights.dusk + c.b * weights.night;
    return out;
  };
  const blend = (key, out) => mix3(out, pal.day[key], pal.dusk[key], pal.night[key]);
  function setTimeOfDay(tod) {
    const th = tod * Math.PI * 2;
    const sunEl = 0.7 * Math.sin(th) + 0.22;
    const moonEl = 0.6 * Math.sin(th + Math.PI) + 0.2;
    const su = sky.uniforms;
    dirOf(su.uSunDir.value, sunEl, 0.3 * Math.cos(th));
    dirOf(su.uMoonDir.value, moonEl, 0.3 * Math.cos(th + Math.PI));
    weights.day = smooth(0.12, 0.6, sunEl);
    weights.night = 1 - smooth(-0.22, -0.02, sunEl);
    weights.dusk = Math.max(0, 1 - weights.day - weights.night);
    blend("zenith", su.uZenith.value);
    blend("mid", su.uMid.value);
    blend("horizon", su.uHorizon.value);
    blend("streak", su.uStreak.value);
    blend("deep", su.uDeep.value);
    su.uSunVis.value = smooth(-0.12, 0.03, sunEl);
    su.uMoon.value = smooth(-0.05, 0.1, moonEl) * (1 - smooth(-0.15, 0.02, sunEl));
    scene.fog.color.copy(su.uHorizon.value);
    hemi.color.copy(su.uHorizon.value).lerp(C.white, 0.3);
    hemi.groundColor.copy(su.uDeep.value);
    hemi.intensity = 0.85 * weights.day + 0.85 * weights.dusk + 0.45 * weights.night;
    mix3(key.color, C.white, C.keyDusk, C.keyNight);
    key.intensity = 2.3 * weights.day + 2.3 * weights.dusk + 1.1 * weights.night;
    // the back light is the sun while it is up, the moon once it is down (both dim at the change)
    if (sunEl > -0.06) {
      dirOf(sun.position, sunEl, 0.3 * Math.cos(th)).multiplyScalar(20);
      sun.color.copy(C.sun);
      sun.intensity = 1.6 * smooth(-0.06, 0.1, sunEl);
    } else {
      dirOf(sun.position, Math.max(0.1, moonEl), 0.3 * Math.cos(th + Math.PI)).multiplyScalar(20);
      sun.color.copy(C.moon);
      sun.intensity = 0.7 * (1 - smooth(-0.2, -0.06, sunEl));
    }
    scene.environmentIntensity = weights.day + weights.dusk + 0.35 * weights.night;
    return weights;
  }
  setTimeOfDay(0.527);

  return { THREE, renderer, scene, camera, sky, floor, hemi, sun, key, rimA, rimB, setTimeOfDay, speakerMats: mats, speakers, dolphins, dancers, shared, envRT };
}
