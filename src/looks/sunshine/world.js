// Sunshine's world, built once with Three.js, after the California Sunshine cover: a magenta sunset
// with streaky cloud bands, olive mottling high up and a white sun glowing through; a pink floor with
// dark green spots that takes the dancers' shadows; two tall black PA cabinets with silver horns and cones;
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
// 2D cells whose points drift slowly with t: (nearest distance, second nearest, id). 9 cells a pixel
vec3 xyCells2(vec2 p, float t) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  float id = 0.0;
  for (int y = -1; y <= 1; y++)
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 c = i + g;
      float h1 = xyH31(vec3(c, 1.3));
      float h2 = xyH31(vec3(c, 7.9));
      vec2 o = 0.5 + 0.38 * vec2(sin(t + 6.2831 * h1), cos(t * 0.8 + 6.2831 * h2));
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = h1;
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
// (fine glitter flecks in five inks), 3 camo (two inks in liquid blots)
export const SKINS = [
  // pale cyan plates, thin black cracks, white gloss
  { style: 0, a: 0x62ecff, b: 0x040609, c: 0xe6fff8, rough: [0.15, 0.4, 0.12], metal: [0.06, 0.05, 0.12], env: 0.3, scale: 6.0 },
  // pale lemon with magenta patches, a teal edge where they meet
  { style: 1, a: 0xe4f44e, b: 0xc0187a, c: 0x10b090, rough: [0.2, 0.24, 0.22], metal: [0.04, 0.04, 0.06], env: 0.3, scale: 2.6 },
  // fine glitter flecks: green, white, red, yellow, black
  { style: 2, a: 0xf2f0e6, b: 0xe02858, c: 0x26b446, d: 0xffcc22, e: 0x08090c, rough: [0.2, 0.32, 0.24], metal: [0.55, 0.3, 0.7], env: 0.6, scale: 58 },
  // magenta with dark teal-green blots marbled lighter inside
  { style: 3, a: 0xc81c78, b: 0x0c3a2a, c: 0x3a9862, rough: [0.22, 0.3, 0.26], metal: [0.04, 0.04, 0.06], env: 0.4, scale: 3.0 },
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
    float width = 0.05 + 0.1 * xyNoise(p * 1.7 + 9.0);
    patB = 1.0 - xyEdge(width, cl.y - cl.x);
    patC = xyEdge(0.7, cl.z) * (1.0 - patB);
    float lit = xyEdge(width + 0.2, cl.y - cl.x);
    c = mix(mix(uA * 0.86, uA, lit), uC, patC * 0.45);
    c = mix(c, uB, patB);
  } else if (uStyle < 1.5) {
    float n = xyLiquid(p);
    patB = xyEdge(0.6, n);
    patC = xyEdge(0.545, n) * (1.0 - patB);
    c = mix(mix(uA, uC, patC * 0.85), uB, patB);
  } else if (uStyle < 2.5) {
    // fine irregular shards in five inks with thin dark seams, like crumpled chrome in a coloured room
    vec3 q = p * vec3(1.0, 0.55, 1.0);
    q += 0.5 * vec3(xyNoise(p * 0.15), xyNoise(p * 0.15 + 4.0), xyNoise(p * 0.15 + 8.0));
    vec3 cl = xyCells(q);
    float pick = cl.z;
    c = pick < 0.3 ? uC : pick < 0.52 ? uA : pick < 0.7 ? uB : pick < 0.82 ? uD : uE;
    c *= 0.78 + 0.44 * fract(pick * 7.13);
    patB = 1.0 - xyEdge(0.03, cl.y - cl.x);
    patC = step(0.5, fract(pick * 3.7));
    c = mix(c, uE, patB * 0.5);
  } else {
    float n = xyLiquid(p);
    patB = xyEdge(0.55, n);
    patC = xyEdge(0.6, xyLiquid(p * 2.6 + 5.0)) * patB;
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
export function bodyGeometries(THREE, meta, bin) {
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

// the cover's figures are slender, smooth mannequins; the X Bot is curvier. Pull the mesh in toward each
// bone (hips, thighs, chest) before skinning, weighted by the skin weights so the joins stay smooth.
// Factors per bone: [across (x), front to back (z)]; torso bones only move sideways and front to back
const SLIM = {
  // a straighter torso: narrower hips, a fuller waist, a flatter chest; a smaller head
  Hips: [0.8, 0.8],
  Spine: [1.2, 1.12],
  Spine1: [1.06, 1.0],
  Spine2: [0.96, 0.86],
  Neck: [0.9, 0.9],
  Head: [0.86, 0.86],
  LeftUpLeg: [0.83, 0.83],
  RightUpLeg: [0.83, 0.83],
  LeftLeg: [0.92, 0.92],
  RightLeg: [0.92, 0.92],
  LeftArm: [0.93, 0.93],
  RightArm: [0.93, 0.93],
};
export function slimBody(THREE, meta, geos) {
  const m4 = new THREE.Matrix4();
  const head = meta.bones.map((_, k) => new THREE.Vector3().setFromMatrixPosition(m4.fromArray(meta.inverseBind, k * 16).invert()));
  const child = meta.bones.map((_, k) => meta.parents.indexOf(k));
  const torso = /^(Hips|Spine\d?)$/;
  const p = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  geos.forEach(({ g }) => {
    const pos = g.attributes.position;
    const si = g.attributes.skinIndex;
    const sw = g.attributes.skinWeight;
    for (let v = 0; v < pos.count; v += 1) {
      p.fromBufferAttribute(pos, v);
      let dx = 0;
      let dy = 0;
      let dz = 0;
      for (let k = 0; k < 4; k += 1) {
        const w = sw.getComponent(v, k);
        const b = si.getComponent(v, k);
        const f = SLIM[meta.bones[b]];
        if (!w || !f) continue;
        if (torso.test(meta.bones[b])) {
          // around the body's vertical line through this bone
          dx += w * (f[0] - 1) * (p.x - head[b].x);
          dz += w * (f[1] - 1) * (p.z - head[b].z);
          continue;
        }
        // limbs: toward the nearest point of the bone's segment
        const a = head[b];
        const e = child[b] >= 0 ? head[child[b]] : a;
        ab.subVectors(e, a);
        const t = ab.lengthSq() > 0 ? Math.max(0, Math.min(1, c.subVectors(p, a).dot(ab) / ab.lengthSq())) : 0;
        c.copy(a).addScaledVector(ab, t);
        dx += w * (f[0] - 1) * (p.x - c.x);
        dy += w * (f[0] - 1) * (p.y - c.y);
        dz += w * (f[1] - 1) * (p.z - c.z);
      }
      pos.setXYZ(v, p.x + dx, p.y + dy, p.z + dz);
    }
    pos.needsUpdate = true;
    g.computeBoundingSphere();
  });
}

export function makeDancer(THREE, meta, geos, skin) {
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
  const feet = [["LeftFoot"], ["RightFoot"], ["LeftToeBase"], ["RightToeBase"], ["LeftLeg", 0.07], ["RightLeg", 0.07], ["LeftHand", 0.05], ["RightHand", 0.05], ["Hips", 0.13]].map(([name, r]) => {
    const bone = bones[meta.bones.indexOf(name)]; // a knee, a hand or the seat can come down too: how thick it is there
    return { bone, rest: r ?? bone.getWorldPosition(at).y, x: 0, z: 0, h: 0 };
  });
  return { root, arm, bones, animated, hips: animated[0], stand: animated[0].position.y, feet, skin };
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
    uDark: { value: new THREE.Color(0x060607) },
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
uniform vec3 uPink, uHot, uDark;
uniform vec4 uFeet[8];
${NOISE}
float floorSpot;`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
vec2 fp = vFloorW.xz;
// spots: one per cell of a slowly drifting 3D cell field, so they sit evenly spread and change shape
vec3 q = vec3(fp.x * 0.62, uMorph * 0.35, fp.y * 0.78);
vec2 wq = q.xz + 0.42 * vec2(xyNoise(q * 1.3 + vec3(1.7, 9.2, 3.1)), xyNoise(q * 1.3 + vec3(8.3, 2.8, 5.5)));
vec3 cl = xyCells2(wq, uMorph * 1.2);
// half the cell's shape, half a circle round its centre: rounded polygons, like the cover's
float inner = 0.6 * (cl.y - cl.x) + 0.55 * (0.62 - cl.x) + 0.1 * (xyNoise(vec3(wq * 3.0, 3.0)) - 0.5);
float t = 0.5 + 0.14 * (cl.z - 0.5) - uBreath * 0.03;
floorSpot = smoothstep(t - 0.025, t + 0.025, inner);
float halo = smoothstep(t - 0.42, t, inner);
// the pink: long soft streaks, lighter and darker, like a glossy liquid
float shine = xyNoise(vec3(fp.x * 0.22, uMorph * 0.2, fp.y * 0.9) + 9.0);
vec3 fc = mix(uPink * 0.86, uHot, smoothstep(0.35, 0.8, shine) * 0.6);
fc = mix(fc, uPink * 0.38, halo * 0.85);
fc = mix(fc, uDark, floorSpot);
fc += uHot * uKick * 0.06 * (1.0 - halo);
float far = smoothstep(16.0, 60.0, length(vFloorW.xz - cameraPosition.xz));
fc = mix(fc, mix(uPink, uDark, 0.22), far * 0.75);
float shade = 0.0;
for (int i = 0; i < 8; i++) {
  vec2 o = (fp - uFeet[i].xy) / max(uFeet[i].z, 0.01);
  shade = max(shade, uFeet[i].w * (1.0 - smoothstep(0.3, 1.0, length(o))));
}
diffuseColor.rgb = fc * (1.0 - shade * 0.9);`
      )
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.72, 0.9, floorSpot);")
      // the spots stay black under any light (the teal stage light would tint them green at night)
      .replace("#include <opaque_fragment>", "outgoingLight *= 1.0 - 0.85 * floorSpot;\n#include <opaque_fragment>");
  };
  mat.customProgramCacheKey = () => "xy-floor";
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return { mesh, uniforms: u };
}

// ---------- speakers: shaped like the cover, working like an Evo 6 ----------
// The cover's cabinet: a plain black box (the scan tints its blacks green; they are black) with a fine
// vertical rib, two horn boxes on top, a mid cone and a tweeter ring under them, two big woofers below.
// The metal is painted in the cover's colours (sampled, below), high gloss.
// Each driver does the job of its part of a Funktion-One Evo 6 system: the woofers are the bass
// enclosures (below 85 Hz: the kick's body and the sub), the mid cone the Evo 6E's 15" mid-bass
// (85-220 Hz: the kick's punch and the rolling bass), the horns its 10" mid (220 Hz-4 kHz, with the phase
// plug) and 1.4" compression driver (4-18 kHz), and the tweeter the top end. Horns and phase plugs never
// move; cones move by how low their band is (excursion grows as frequency falls). Lengths in metres.

// a cone with its dome and fine concentric ridges, facing +z; the profile runs centre to rim
function driverGeometry(THREE, R, depth = 0.3, ridges = 7) {
  const pts = [];
  pts.push(new THREE.Vector2(0.0001, -0.16 * R));
  for (let i = 1; i <= 6; i += 1) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(Math.sin(a) * 0.24 * R, -0.16 * R - (1 - Math.cos(a)) * 0.08 * R));
  }
  for (let i = 1; i <= 36; i += 1) {
    const t = i / 36;
    const r = 0.24 * R + t * (0.87 * R - 0.24 * R);
    const ridge = ridges ? Math.sin(t * Math.PI * 2 * ridges) * 0.006 * R : 0;
    pts.push(new THREE.Vector2(r, -depth * R + Math.pow(t, 1.35) * depth * R + ridge));
  }
  const g = new THREE.LatheGeometry(pts, 64);
  g.rotateX(Math.PI / 2);
  return g;
}

// a horn: a wide rectangular mouth (z = 0) flaring back to a round throat (z = -depth), the flare
// opening late like an exponential horn; uv.y runs throat (0) to mouth (1). The mouth keeps sharp corners.
function hornGeometry(THREE, mouthW, mouthH, throatR, depth, flare = 2.2) {
  const hw = mouthW / 2;
  const hh = mouthH / 2;
  const corner = Math.atan2(hh, hw);
  const angles = [];
  const n = 96;
  for (let i = 0; i < n; i += 1) angles.push((i / n) * Math.PI * 2);
  for (const a of [corner, Math.PI - corner, Math.PI + corner, 2 * Math.PI - corner]) angles.push(a);
  angles.sort((a, b) => a - b);
  angles.push(angles[0] + Math.PI * 2);
  const steps = 22;
  const pos = [];
  const uv = [];
  const idx = [];
  const cols = angles.length;
  for (let k = 0; k <= steps; k += 1) {
    const sk = k / steps;
    const f = Math.pow(sk, flare);
    const z = -depth * (1 - sk);
    angles.forEach((a, j) => {
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const m = 1 / Math.max(Math.abs(c) / hw, Math.abs(sn) / hh); // out to the rectangle
      pos.push(c * (throatR + (m - throatR) * f), sn * (throatR + (m - throatR) * f), z);
      uv.push(j / (cols - 1), sk);
    });
  }
  for (let k = 0; k < steps; k += 1)
    for (let j = 0; j < cols - 1; j += 1) {
      const a = k * cols + j;
      const b = a + cols;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// the cover's speaker metal, sampled from the cover (both scans, the scan's black point taken out, then
// each part's colours clustered): an olive gold on the cones (#b7ad42 lit, #918338 in shade), a lime olive
// on the mid (#bdb53c), salmon coral rims (#cd8b5f), coral red in the horn throats (#954d31), the tweeter
// ring a touch greener (#a5a643). The base colours below are set, by measuring renders the same way, so
// that under the studio reflection and the scene's light they render those tones. Paint runs along the part's v (centre or throat 0, rim or mouth 1):
// a woofer has a coral ring round its dust cap; a mid a thin coral edge; a horn goes coral red in the throat
// and paler toward the mouth.
const GOLD = 0xe8ee5a;
const GOLD_PALE = 0xf4e6a6;
const LIME = 0xb0c048;
const CORAL = 0xffc890;
const CORAL_DEEP = 0xc85a3a;
function coverMetal(THREE, kind, opts) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.6, clearcoat: 1, ...opts });
  const u = { uGold: { value: new THREE.Color(GOLD) }, uPale: { value: new THREE.Color(GOLD_PALE) }, uCoral: { value: new THREE.Color(CORAL) }, uDeep: { value: new THREE.Color(CORAL_DEEP) } };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vPartV;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPartV = uv.y;");
    const paint = {
      woofer: `float t = vPartV;
float capRing = smoothstep(0.135, 0.15, t) * (1.0 - smoothstep(0.3, 0.32, t));
vec3 metal = mix(uGold, uCoral, capRing);
metal = mix(metal, uPale, (1.0 - smoothstep(0.1, 0.135, t)) * 0.7);`,
      mid: `float t = vPartV;
vec3 metal = mix(uGold * vec3(0.86, 0.98, 0.8), uCoral, smoothstep(0.9, 0.97, t) * 0.85);
metal = mix(metal, uPale, (1.0 - smoothstep(0.1, 0.135, t)) * 0.5);`,
      horn: `float t = vPartV;
vec3 metal = mix(uDeep, uGold, smoothstep(0.3, 0.56, t));
metal = mix(metal, uPale, smoothstep(0.72, 1.0, t) * 0.45);`,
    }[kind];
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vPartV;\nuniform vec3 uGold, uPale, uCoral, uDeep;")
      .replace("#include <color_fragment>", `#include <color_fragment>\n${paint}\ndiffuseColor.rgb = metal;`);
  };
  mat.customProgramCacheKey = () => "xy-metal-" + kind;
  mat.userData.u = u;
  return mat;
}

// a phase plug: a bullet pointing out of the throat
function bulletGeometry(THREE, r, len) {
  const pts = [];
  for (let i = 0; i <= 14; i += 1) {
    const t = i / 14;
    pts.push(new THREE.Vector2(Math.max(0.0001, r * Math.sqrt(1 - t * t)), t * len));
  }
  const g = new THREE.LatheGeometry(pts, 40);
  g.rotateX(Math.PI / 2);
  return g;
}

// a rectangular frame with bevelled edges, for a horn's mouth
function rectFrameGeometry(THREE, innerW, innerH, rim, depth) {
  const ox = innerW / 2 + rim;
  const oy = innerH / 2 + rim;
  const shape = new THREE.Shape([new THREE.Vector2(-ox, -oy), new THREE.Vector2(ox, -oy), new THREE.Vector2(ox, oy), new THREE.Vector2(-ox, oy)]);
  const ix = innerW / 2;
  const iy = innerH / 2;
  shape.holes.push(new THREE.Path([new THREE.Vector2(-ix, -iy), new THREE.Vector2(-ix, iy), new THREE.Vector2(ix, iy), new THREE.Vector2(ix, -iy)]));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
}

// a flat ring standing a little proud of the face, rounded at both edges (a tweeter's or a port's ring)
function flatRingGeometry(THREE, r0, r1, height) {
  const pts = [];
  const e = Math.min(height, (r1 - r0) * 0.3);
  for (let i = 0; i <= 6; i += 1) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r0 + e - Math.cos(a) * e, Math.sin(a) * height));
  }
  for (let i = 0; i <= 6; i += 1) {
    const a = (i / 6) * (Math.PI / 2);
    pts.push(new THREE.Vector2(r1 - e + Math.sin(a) * e, Math.cos(a) * height));
  }
  const g = new THREE.LatheGeometry(pts, 64);
  g.rotateX(Math.PI / 2);
  return g;
}

// the fine vertical rib of the cabinets, as a normal map (uv in metres, 4 cm a rib)
function ribTexture(THREE) {
  const n = 64;
  const data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i += 1) {
    const slope = Math.sin((i / n) * Math.PI * 2);
    const x = -slope * 0.7;
    const len = Math.hypot(x, 1);
    data[i * 4] = Math.round(((x / len) * 0.5 + 0.5) * 255);
    data[i * 4 + 1] = 128;
    data[i * 4 + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, n, 1);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;
  tex.repeat.set(25, 1);
  tex.needsUpdate = true;
  return tex;
}

// ancient gold: a full metal in gold's own colour, burnished rather than polished, worn and a little
// darkened with age. One small texture of soft mottling (made once) dulls it here and there and roughens
// it unevenly, like old temple gold
const OLD_GOLD = 0xf6d692; // gold's own reflectance (linear 1.0, 0.71, 0.29 is #ffdb94), a shade duller
let goldWear = null;
function wearTexture(THREE) {
  if (goldWear) return goldWear;
  const n = 128;
  const data = new Uint8Array(n * n * 4); // colour: grey, darker in the worn hollows
  const rough = new Uint8Array(n * n * 4); // roughness in green (three reads it there): 0.35-0.75
  // value noise in three octaves, tiling
  const lat = (f, x, y) => {
    const h = (i, j) => {
      const k = Math.sin(((i % f) + f) % f * 127.1 + (((j % f) + f) % f) * 311.7 + f * 13.3) * 43758.5453;
      return k - Math.floor(k);
    };
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
  };
  for (let y = 0; y < n; y += 1)
    for (let x = 0; x < n; x += 1) {
      let w = 0;
      for (const [f, a] of [[4, 0.55], [12, 0.3], [32, 0.15]]) w += a * lat(f, (x / n) * f, (y / n) * f);
      const c = Math.round(255 * (0.8 + 0.2 * w));
      const r = Math.round(255 * (0.35 + 0.4 * (1 - w)));
      data.set([c, c, c, 255], (y * n + x) * 4);
      rough.set([r, r, r, 255], (y * n + x) * 4);
    }
  const tex = (d, srgb) => {
    const t = new THREE.DataTexture(d, n, n);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  goldWear = { color: tex(data, true), rough: tex(rough, false) };
  return goldWear;
}
function pureGold(THREE, roughness, envMapIntensity, opts = {}) {
  const wear = wearTexture(THREE);
  return new THREE.MeshPhysicalMaterial({ color: OLD_GOLD, metalness: 1, roughness: 0.36 + roughness, roughnessMap: wear.rough, map: wear.color, clearcoat: 0, envMapIntensity: envMapIntensity * 0.7, side: THREE.DoubleSide, ...opts });
}

export function speakerMaterials(THREE) {
  const metal = { metalness: 0.6, clearcoat: 1 };
  return {
    cabinet: new THREE.MeshPhysicalMaterial({ color: 0x0a0a0b, roughness: 0.46, metalness: 0.05, clearcoat: 0.3, clearcoatRoughness: 0.3, envMapIntensity: 0.15, normalMap: ribTexture(THREE), normalScale: new THREE.Vector2(0.24, 0.24) }),
    hidden: new THREE.MeshBasicMaterial({ visible: false }),
    // every driver in ancient gold (the cabinet stays black): horn frames, horn walls, phase plugs, the
    // tweeter ring, rims and surrounds burnished; the cones a touch softer, so their ridges read
    gold: pureGold(THREE, 0.1, 1.7),
    lime: pureGold(THREE, 0.12, 1.6),
    horn: pureGold(THREE, 0.16, 1.9),
    woofer: pureGold(THREE, 0.26, 1.5),
    mid: pureGold(THREE, 0.22, 1.5),
    coral: pureGold(THREE, 0.1, 1.7),
    coralDeep: pureGold(THREE, 0.18, 1.4, { side: THREE.FrontSide }),
    throat: new THREE.MeshStandardMaterial({ color: 0x030303, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }),
  };
}

// box uvs in metres, so the rib keeps one size on every face
function boxInMetres(THREE, w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  g.groups.forEach((grp, f) => {
    for (let k = grp.start; k < grp.start + grp.count; k += 1) {
      const v = g.index.getX(k);
      uv.setXY(v, (uv.getX(v) % 1.0001) * size[f][0], (uv.getY(v) % 1.0001) * size[f][1]);
    }
  });
  return g;
}

// The cover's speakers, measured off both scans in woofer diameters (D): a cabinet 2.6 D wide and 2.9 D
// tall; on top, two separate horn boxes, each 0.43 of the width, half a D tall, the horn mouth a wide
// rectangle (about 2:1) round a round throat. The front is symmetrical (on the cover a dolphin hides one
// side of each speaker, and the perspective skews the rest): two woofers side by side, their centres 1.39 D
// under the top; above each a mid cone 0.56 D across, half a D under the top; a tweeter ring 0.26 D across
// in each top corner, a quarter D under the top. Six circles; the two horns alike.
export const SPEAKER = { w: 2.4, h: 2.64, d: 0.95, hornH: 0.5, hornD: 0.72 };
const LAYOUT = {
  left: { wooferRim: "gold" }, // its woofers' rims are gold on the cover
  right: { wooferRim: "coral" },
};

function makeSpeaker(THREE, mats, layoutName) {
  const { w, h, d, hornH, hornD } = SPEAKER;
  const lay = LAYOUT[layoutName] || LAYOUT.right;
  const D = 0.38 * w; // woofer diameter, rim included
  const group = new THREE.Group();
  const cones = [];
  const cab = new THREE.Mesh(boxInMetres(THREE, w, h, d), mats.cabinet);
  cab.position.y = h / 2;
  group.add(cab);
  const front = d / 2;

  // the horn boxes on top, flush with the front: a box without its front, a front plate with the mouth
  // cut out, the gold frame, the flare back to a round throat with a coral red ring, a gold phase plug
  const boxW = 0.43 * w;
  const mouthW = boxW * 0.86;
  const mouthH = hornH * 0.72;
  const rim = 0.035;
  const hornAt = (x, throatR, plugR) => {
    const y = h + hornH / 2;
    const boxMesh = new THREE.Mesh(boxInMetres(THREE, boxW, hornH, hornD), [mats.cabinet, mats.cabinet, mats.cabinet, mats.cabinet, mats.hidden, mats.cabinet]);
    boxMesh.position.set(x, y, front - hornD / 2);
    group.add(boxMesh);
    const plate = new THREE.Shape([new THREE.Vector2(-boxW / 2, -hornH / 2), new THREE.Vector2(boxW / 2, -hornH / 2), new THREE.Vector2(boxW / 2, hornH / 2), new THREE.Vector2(-boxW / 2, hornH / 2)]);
    plate.holes.push(new THREE.Path([new THREE.Vector2(-mouthW / 2, -mouthH / 2), new THREE.Vector2(-mouthW / 2, mouthH / 2), new THREE.Vector2(mouthW / 2, mouthH / 2), new THREE.Vector2(mouthW / 2, -mouthH / 2)]));
    const plateMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(plate, { depth: 0.03, bevelEnabled: false }), mats.cabinet);
    plateMesh.position.set(x, y, front - 0.03);
    group.add(plateMesh);
    const frame = new THREE.Mesh(rectFrameGeometry(THREE, mouthW, mouthH, rim, 0.025), mats.gold);
    frame.position.set(x, y, front);
    group.add(frame);
    const depth = hornD - 0.1;
    const flare = new THREE.Mesh(hornGeometry(THREE, mouthW, mouthH, throatR, depth, 2.0), mats.horn);
    flare.position.set(x, y, front);
    group.add(flare);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(throatR * 1.02, throatR * 0.16, 10, 48), mats.coralDeep);
    ring.position.set(x, y, front - depth + throatR * 0.1);
    group.add(ring);
    const back = new THREE.Mesh(new THREE.CircleGeometry(throatR * 1.05, 40), mats.throat);
    back.position.set(x, y, front - depth - 0.002);
    group.add(back);
    const plug = new THREE.Mesh(bulletGeometry(THREE, plugR, plugR * 2.6), mats.gold);
    plug.position.set(x, y, front - depth);
    group.add(plug);
  };
  // the two horns alike (the Evo 6E's mid and high horns, as one pair)
  hornAt(-0.265 * w, mouthH * 0.25, mouthH * 0.1);
  hornAt(0.265 * w, mouthH * 0.25, mouthH * 0.1);

  // a cone driver: the rim, then the cone that moves along z (its surround moves half as far)
  const driver = (Rout, x, y, kind) => {
    const holder = new THREE.Group();
    holder.position.set(x, y, front);
    const woofer = kind === "sub";
    const R = Rout * (woofer ? 0.88 : 0.84); // the cone, inside the rim
    const depth = woofer ? 0.34 : 0.46;
    const lift = depth * R + 0.02;
    // a deep dish, as the cover draws them: a short wall out from the cabinet to a rolled rim at the
    // front, the cone recessed inside it; coral on the right speaker's woofers, gold elsewhere
    const rimMat = woofer && lay.wooferRim === "coral" ? mats.coral : mats.gold;
    const tube = (Rout - R) * 0.55;
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(Rout - tube * 0.6, Rout - tube * 0.3, lift, 72, 1, true), rimMat);
    wall.rotation.x = Math.PI / 2;
    wall.position.z = lift / 2;
    holder.add(wall);
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(Rout - tube, tube, 14, 80), rimMat);
    rimRing.position.z = lift;
    holder.add(rimRing);
    const surround = new THREE.Mesh(new THREE.TorusGeometry(R * 0.96, R * 0.045, 10, 72), mats.gold);
    surround.position.z = lift - 0.005;
    holder.add(surround);
    const cone = new THREE.Mesh(driverGeometry(THREE, R, depth, woofer ? 9 : 5), woofer ? mats.woofer : mats.mid);
    cone.position.z = lift;
    holder.add(cone);
    group.add(holder);
    cones.push({ cone, surround, R, lift, kind, x: 0, v: 0 });
  };
  // a flat ring with a dark middle and a small dome: the tweeter (gold-lime) and the small coral ring
  const ringDriver = (Rout, x, y, mat, dome) => {
    const holder = new THREE.Group();
    holder.position.set(x, y, front);
    const ring = new THREE.Mesh(flatRingGeometry(THREE, Rout * 0.46, Rout, Rout * 0.16), mat);
    holder.add(ring);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(Rout * 0.47, 40), mats.throat);
    hole.position.z = 0.003;
    holder.add(hole);
    if (dome) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(Rout * 0.17, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat);
      cap.rotation.x = Math.PI / 2;
      cap.position.z = 0.004;
      holder.add(cap);
    }
    group.add(holder);
  };
  const top = h;
  for (const side of [-1, 1]) {
    ringDriver((0.26 * D) / 2, side * 0.41 * w, top - 0.25 * D, mats.lime, true);
    driver((0.56 * D) / 2, side * 0.25 * w, top - 0.48 * D, "midbass");
    driver(D / 2, side * 0.25 * w, top - 1.39 * D, "sub");
  }
  return { group, cones };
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
    { x: -1.85, z: 1.2 }, // ice, big in the left foreground
    { x: -0.95, z: -1.6 }, // yellow, further back
    { x: 0.95, z: 0.7 }, // mosaic, big in the right foreground
    { x: 2.55, z: -1.5 }, // magenta, in front of the right speaker
  ],
  speakers: [
    { x: -3.7, z: -5.8, yaw: 0.32, scale: 1.0, layout: "left" },
    { x: 3.5, z: -3.9, yaw: -0.36, scale: 1.1, layout: "right" },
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
  // a studio for the speaker metal: dark grey room, white softboxes above and to the sides, a little of
  // the stage's pink low down, so silver reads as silver
  const studio = new THREE.Scene();
  const studioRoom = new THREE.MeshBasicMaterial({ color: 0x74747a, side: THREE.BackSide });
  studio.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), studioRoom));
  const box = (w, h, x, y, z, c) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    studio.add(m);
  };
  box(36, 14, 0, 30, 10, 0xffffff);
  box(20, 10, 0, 6, 34, 0xf4f4f4);
  box(8, 26, -30, 8, 12, 0xd8dce4);
  box(8, 26, 30, 8, 12, 0xd8dce4);
  box(40, 6, 0, 10, -30, 0x9aa0aa);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(45, 45, 10, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x5a1638, side: THREE.BackSide }));
  band.position.y = -8;
  studio.add(band);
  // the gold drivers reflect the same studio with a warm umber floor band instead of the magenta one, so
  // the gold reads as gold, not copper
  band.material.color.setHex(0x3c2a16);
  const goldRT = pmrem.fromScene(studio, 0, 0.1, 200);
  band.material.color.setHex(0x5a1638);
  const studioRT = pmrem.fromScene(studio, 0, 0.1, 200);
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

  // speakers: the cover's two cabinets
  const speakerMats = speakerMaterials(THREE);
  // all of the speaker reflects the neutral studio, the black cabinets too (the pink sky in their gloss
  // turned them plum)
  speakerMats.cabinet.envMap = studioRT.texture;
  for (const k of ["gold", "lime", "horn", "woofer", "mid", "coral", "coralDeep"]) speakerMats[k].envMap = goldRT.texture;
  const speakers = STAGE.speakers.map((at) => {
    const sp = makeSpeaker(THREE, speakerMats, at.layout);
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
  slimBody(THREE, meta, geos);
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

  return { THREE, renderer, scene, camera, sky, floor, hemi, sun, key, rimA, rimB, setTimeOfDay, speakerMats, speakers, dolphins, dancers, shared, envRT };
}
