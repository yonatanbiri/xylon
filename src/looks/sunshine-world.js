// Sunshine's world, built once with Three.js: a magenta sunset sky with posterised cloud bands and a
// white sun on the horizon, a rainbow, a glossy liquid floor that mirrors everything, two PA stacks with
// gold cones, leaping teal dolphins and four robot dancers, each in its own liquid skin.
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
  { style: 0, a: 0xbfe6ff, b: 0x0a1a46, c: 0x6fb2e8, rough: [0.12, 0.38, 0.16], metal: [0.35, 0.2, 0.5], env: 0.7, scale: 3.4 },
  { style: 1, a: 0xffe03a, b: 0xd0147a, c: 0x12b0a0, rough: [0.22, 0.26, 0.24], metal: [0.05, 0.05, 0.1], env: 0.45, scale: 3.0 },
  { style: 2, a: 0xf2f0e4, b: 0xe0203c, c: 0x22c050, d: 0xffc81e, e: 0x101420, rough: [0.16, 0.18, 0.2], metal: [0.45, 0.45, 0.45], env: 0.6, scale: 8.5 },
  { style: 3, a: 0xd0187a, b: 0x0a3c26, c: 0x5ad07e, rough: [0.24, 0.34, 0.26], metal: [0.05, 0.05, 0.1], env: 0.45, scale: 2.8 },
];

function skinMaterial(THREE, skin, shared) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.5, clearcoat: 0.9, clearcoatRoughness: 0.08, envMapIntensity: skin.env });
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
    float n = xyLiquid(p);
    float ridge = 1.0 - abs(2.0 * n - 1.0);
    patB = xyEdge(0.84, ridge);
    patC = xyEdge(0.62, xyLiquid(p * 0.6 + 4.0)) * (1.0 - patB);
    c = mix(mix(uA, uC, patC * 0.55), uB, patB);
  } else if (uStyle < 1.5) {
    float n = xyLiquid(p);
    patB = xyEdge(0.56, n);
    patC = xyEdge(0.7, xyLiquid(p * 2.2 + 11.0)) * (1.0 - patB);
    c = mix(mix(uA, uC, patC), uB, patB);
  } else if (uStyle < 2.5) {
    vec3 q = p + 0.35 * vec3(xyNoise(p * 0.7), xyNoise(p * 0.7 + 3.0), xyNoise(p * 0.7 + 6.0));
    vec3 cell = floor(q);
    vec3 f = fract(q);
    float pick = xyH31(cell + 0.5);
    c = pick < 0.24 ? uA : pick < 0.46 ? uB : pick < 0.66 ? uC : pick < 0.84 ? uD : uE;
    vec3 d = min(f, 1.0 - f);
    float grout = min(min(d.x, d.y), d.z);
    patB = 1.0 - xyEdge(0.07, grout);
    c = mix(c, uE * 0.6, patB);
  } else {
    float n = xyLiquid(p);
    patB = xyEdge(0.52, n);
    patC = xyEdge(0.76, n) ;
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

function makeDancer(THREE, meta, geos, skin, jointMat) {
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
  const meshes = geos.map(({ g, joints }) => {
    const m = new THREE.SkinnedMesh(g, joints ? jointMat : skin);
    m.frustumCulled = false;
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
  return { root, arm, bones, animated, hips: animated[0], skin };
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
uniform float uTime, uSun, uCloud, uHue;
uniform vec3 uZenith, uMid, uHorizon, uCloudA, uCloudB, uSunDir;
${NOISE}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.2, h));
  col = mix(col, uZenith, smoothstep(0.18, 0.75, h));
  // posterised cloud bands, lying flat over the horizon
  if (h > -0.02) {
    vec2 sp = d.xz / max(h + 0.12, 0.05);
    float band = smoothstep(0.015, 0.07, h) * (1.0 - smoothstep(0.22, 0.55, h));
    float n = xyFbm(vec3(sp * vec2(0.8, 2.6) + vec2(uCloud, 0.0), uTime * 0.01));
    n = n * band + (1.0 - band) * 0.2;
    float c1 = xyEdge(0.56, n);
    float c2 = xyEdge(0.64, n);
    float rim = xyEdge(0.535, n) - c1;
    col = mix(col, uCloudA, c1);
    col = mix(col, uCloudB, c2);
    float toward = pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0), 6.0);
    col = mix(col, mix(vec3(0.95, 0.3, 0.62), vec3(1.0, 0.75, 0.85), toward), rim * (0.55 + 0.45 * toward));
  }
  // the sun: a hot white core on the horizon and its glow over the clouds
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  col += vec3(1.0, 0.8, 0.92) * pow(s, 60.0) * 0.8 * uSun;
  col += vec3(1.0, 0.35, 0.7) * pow(s, 10.0) * 0.16 * uSun;
  col = mix(col, vec3(1.7, 1.6, 1.55), smoothstep(0.99935, 0.9996, s));
  // below the horizon (seen only in the mirror's edges): the horizon colour
  col = mix(col, uHorizon * 0.7, smoothstep(0.0, -0.08, h));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function makeSky(THREE) {
  const uniforms = {
    uTime: { value: 0 },
    uSun: { value: 1 },
    uCloud: { value: 0 },
    uHue: { value: 0 },
    uZenith: { value: new THREE.Color(0x30062e) },
    uMid: { value: new THREE.Color(0xa8126a) },
    uHorizon: { value: new THREE.Color(0xe0368a) },
    uCloudA: { value: new THREE.Color(0x3a4a22) },
    uCloudB: { value: new THREE.Color(0x0c2012) },
    uSunDir: { value: new THREE.Vector3(0.05, 0.06, -1).normalize() },
  };
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 64, 32), mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

// ---------- the floor: a liquid pattern that mirrors the scene ----------
const FLOOR_VS = /* glsl */ `
uniform mat4 textureMatrix;
varying vec4 vUv;
varying vec3 vWorld;
void main() {
  vUv = textureMatrix * vec4(position, 1.0);
  vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FLOOR_FS = /* glsl */ `
uniform vec3 color;
uniform sampler2D tDiffuse;
uniform float uTime, uFlow, uBreath, uMirror, uKick;
uniform vec3 uPink, uHot, uDeep, uDark, uHorizon;
uniform vec4 uFeet[6];
varying vec4 vUv;
varying vec3 vWorld;
${NOISE}
void main() {
  vec2 p = vWorld.xz;
  vec3 q = vec3(p.x * 0.55, p.y * 0.55 - uFlow, uTime * 0.03);
  float n = xyLiquid(q);
  float pools = xyEdge(0.585 - uBreath * 0.05, n);
  float deep = xyEdge(0.67 - uBreath * 0.04, n);
  float shine = 1.0 - xyEdge(0.36, n);
  vec3 base = mix(uPink, uHot, shine);
  base = mix(base, uDeep, pools);
  base = mix(base, uDark, deep);
  // the dancers' contact shadows
  float shade = 0.0;
  for (int i = 0; i < 6; i++) {
    vec2 o = (p - uFeet[i].xy) / max(uFeet[i].z, 0.01);
    shade = max(shade, uFeet[i].w * (1.0 - smoothstep(0.35, 1.0, length(o))));
  }
  base *= 1.0 - shade * 0.75;
  // the mirror: glossy on the pink, dull in the pools
  vec3 toEye = normalize(cameraPosition - vWorld);
  float fres = 0.25 + 0.75 * pow(1.0 - max(toEye.y, 0.0), 4.0);
  vec2 wob = vec2(xyNoise(q * 3.0) - 0.5, xyNoise(q * 3.0 + 5.0) - 0.5) * 0.004;
  vec4 uvp = vUv;
  uvp.xy += wob * uvp.w;
  vec3 refl = texture2DProj(tDiffuse, uvp).rgb;
  float gloss = mix(0.62, 0.12, pools) * uMirror;
  vec3 col = base * (1.0 - gloss * fres * 0.6) + refl * gloss * fres;
  col += uHot * uKick * 0.08 * (1.0 - pools);
  // into the haze at the horizon
  float dist = length(vWorld.xz - cameraPosition.xz);
  col = mix(col, uHorizon, smoothstep(22.0, 90.0, dist));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function makeFloor(THREE, Reflector, size) {
  const shader = {
    name: "XylonFloor",
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      uTime: { value: 0 },
      uFlow: { value: 0 },
      uBreath: { value: 0 },
      uMirror: { value: 1 },
      uKick: { value: 0 },
      uPink: { value: new THREE.Color(0xd6237a) },
      uHot: { value: new THREE.Color(0xf25cb0) },
      uDeep: { value: new THREE.Color(0x1c3a22) },
      uDark: { value: new THREE.Color(0x06140c) },
      uHorizon: { value: new THREE.Color(0xe0368a) },
      uFeet: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 1, 0)) },
    },
    vertexShader: FLOOR_VS,
    fragmentShader: FLOOR_FS,
  };
  const mirror = new Reflector(new THREE.PlaneGeometry(240, 240), { textureWidth: size.w, textureHeight: size.h, multisample: size.msaa, shader, clipBias: 0.002 });
  mirror.rotation.x = -Math.PI / 2;
  return { mesh: mirror, uniforms: mirror.material.uniforms };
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

function makeSpeaker(THREE, mats, w, h, d) {
  const group = new THREE.Group();
  const cones = [];
  const lowH = h * 0.62;
  const box = (bw, bh, bd, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mats.cabinet);
    m.position.y = y;
    group.add(m);
    return m;
  };
  box(w, lowH, d, lowH / 2);
  box(w * 0.92, h - lowH - 0.02, d * 0.94, lowH + (h - lowH) / 2 + 0.01);
  const driver = (R, x, y, z) => {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.97, R * 0.06, 12, 64), mats.chrome);
    holder.add(ring);
    const surround = new THREE.Mesh(new THREE.TorusGeometry(R * 0.89, R * 0.045, 10, 64), mats.rubber);
    surround.position.z = -0.01 * R;
    holder.add(surround);
    const cone = new THREE.Mesh(driverGeometry(THREE, R), mats.gold);
    holder.add(cone);
    const lift = 0.31 * R; // the cone's deepest point sits on the baffle
    ring.position.z = lift;
    surround.position.z = lift - 0.01 * R;
    cone.position.z = lift;
    group.add(holder);
    cones.push({ cone, surround, ring, R, lift });
  };
  const front = d / 2 + 0.005;
  driver(w * 0.36, -w * 0.0, lowH * 0.3, front);
  driver(w * 0.36, 0, lowH * 0.74, front);
  const topY = lowH + (h - lowH) / 2;
  driver(w * 0.19, -w * 0.22, topY, front * 0.94 + 0.01);
  driver(w * 0.19, w * 0.22, topY, front * 0.94 + 0.01);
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
    if (s < 0.1) return 0.035 + (s / 0.1) * 0.05;
    if (s < 0.55) return 0.085 + Math.sin(((s - 0.1) / 0.45) * (Math.PI / 2)) * 0.15;
    if (s < 0.82) return 0.235 - Math.pow((s - 0.55) / 0.27, 1.6) * 0.07;
    if (s < 0.9) return 0.165 - ((s - 0.82) / 0.08) * 0.1;
    return Math.max(0.012, 0.065 - ((s - 0.9) / 0.1) * 0.052);
  };
  const pos = [];
  const col = [];
  const idx = [];
  const back = new THREE.Color(0x0f6f73);
  const belly = new THREE.Color(0x9cf0dc);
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
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.2 });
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

// ---------- rainbow ----------
const RAINBOW_FS = /* glsl */ `
varying vec2 vUv;
uniform float uGlow, uShimmer;
void main() {
  float r = vUv.y; // 0 inside .. 1 outside
  float k = floor(r * 7.0);
  float f = fract(r * 7.0);
  vec3 c = k < 1.0 ? vec3(0.55, 0.2, 1.0) : k < 2.0 ? vec3(0.25, 0.35, 1.0) : k < 3.0 ? vec3(0.1, 0.8, 1.0) : k < 4.0 ? vec3(0.2, 1.0, 0.45) : k < 5.0 ? vec3(1.0, 0.95, 0.2) : k < 6.0 ? vec3(1.0, 0.55, 0.12) : vec3(1.0, 0.18, 0.3);
  float w = fwidth(r * 7.0) * 1.2;
  float stripe = smoothstep(0.0, w, f) * smoothstep(0.0, w, 1.0 - f);
  float along = vUv.x;
  float shimmer = 0.75 + 0.25 * sin(along * 40.0 - uShimmer);
  float ends = smoothstep(0.0, 0.05, along) * smoothstep(0.0, 0.12, 1.0 - along);
  gl_FragColor = vec4(c * (0.7 + 0.3 * shimmer) * uGlow, 0.78 * stripe * ends);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function makeRainbow(THREE) {
  // a flat band of seven inks; uv.x runs along the arc, uv.y across it
  const inner = 46;
  const outer = 51;
  const seg = 160;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= seg; i += 1) {
    const a = 0.05 + (i / seg) * 1.45;
    for (let j = 0; j <= 1; j += 1) {
      const r = j ? outer : inner;
      pos.push(Math.cos(a) * r, Math.sin(a) * r, 0);
      uv.push(i / seg, j);
    }
  }
  for (let i = 0; i < seg; i += 1) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const uniforms = { uGlow: { value: 1 }, uShimmer: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: RAINBOW_FS,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, mat);
  mesh.position.set(-34, -26, -100);
  mesh.rotation.set(0, 0.25, 0);
  return { mesh, uniforms };
}

// ---------- the world ----------
export function buildWorld(THREE, Reflector, meta, bin, canvas, opts) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x000000, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 600);

  const sky = makeSky(THREE);
  scene.add(sky.mesh);

  // reflections for the chrome: the sky over a pink floor, rendered once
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

  const floor = makeFloor(THREE, Reflector, opts.mirror);
  scene.add(floor.mesh);

  const rainbow = makeRainbow(THREE);
  scene.add(rainbow.mesh);
  const mirrorDraw = floor.mesh.onBeforeRender;
  floor.mesh.onBeforeRender = function (...args) {
    rainbow.mesh.visible = false;
    mirrorDraw.apply(this, args);
    rainbow.mesh.visible = true;
  };

  // light: the sun behind (rims), a soft key from the front left, two coloured rims, the sky's fill
  const hemi = new THREE.HemisphereLight(0xff8ac8, 0x1a0618, 0.55);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0f6, 1.8);
  sun.position.set(0.5, 5, -18);
  scene.add(sun);
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(-4, 6, 9);
  const fill = new THREE.DirectionalLight(0xffe8f4, 0.8);
  fill.position.set(5, 2, 8);
  scene.add(fill);
  scene.add(key);
  const rimA = new THREE.SpotLight(0x34e8d4, 30, 30, 0.36, 0.5, 1.2);
  rimA.position.set(-7, 6, -4);
  rimA.target.position.set(0, 1.1, -0.3);
  scene.add(rimA, rimA.target);
  const rimB = new THREE.SpotLight(0xffd23a, 30, 30, 0.36, 0.5, 1.2);
  rimB.position.set(7, 6, -3);
  rimB.target.position.set(0, 1.1, -0.3);
  scene.add(rimB, rimB.target);

  // speakers
  const mats = {
    cabinet: new THREE.MeshPhysicalMaterial({ color: 0x0b0a0d, roughness: 0.62, metalness: 0.05, clearcoat: 0.25, clearcoatRoughness: 0.35, envMapIntensity: 0.45 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 1 }),
    gold: new THREE.MeshPhysicalMaterial({ color: 0xffc62e, roughness: 0.3, metalness: 0.55, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 0.6, side: THREE.DoubleSide }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x15131a, roughness: 0.6, metalness: 0 }),
  };
  const speakers = [makeSpeaker(THREE, mats, 2.0, 3.9, 1.4), makeSpeaker(THREE, mats, 2.0, 3.9, 1.4)];
  speakers[0].group.position.set(-4.3, 0, -3.9);
  speakers[0].group.rotation.y = 0.3;
  speakers[1].group.position.set(4.2, 0, -3.4);
  speakers[1].group.rotation.y = -0.32;
  speakers.forEach((s) => scene.add(s.group));

  // dolphins
  const dGeo = dolphinGeometry(THREE);
  const dolphins = [0, 1, 2].map(() => {
    const mat = dolphinMaterial(THREE);
    const mesh = new THREE.Mesh(dGeo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, mat, u: mat.userData.u, t: 1, dur: 2, from: new THREE.Vector3(), to: new THREE.Vector3(), apex: 3 };
  });

  // dancers
  const shared = { uSat: { value: 1 } };
  const jointMat = new THREE.MeshPhysicalMaterial({ color: 0x1a1720, roughness: 0.22, metalness: 1, clearcoat: 0.5, envMapIntensity: 1.3 });
  const geos = bodyGeometries(THREE, meta, bin);
  const dancers = SKINS.map((skin) => makeDancer(THREE, meta, geos, skinMaterial(THREE, skin, shared), jointMat));
  dancers.forEach((d) => scene.add(d.root));

  return { THREE, renderer, scene, camera, sky, floor, rainbow, hemi, sun, key, rimA, rimB, speakers, dolphins, dancers, shared, envRT };
}
