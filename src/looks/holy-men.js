// Holy Men (sketch 2, closer to the cover): a broad fibrous gothic arch (blue as on the CD, turning red as
// on the sleeve, phrase by phrase); the man in chrome with red veins and muscle lines, arms out, fists
// holding orbs of light; glowing cords of lightning from the great head's ears out and down to his
// fists; stacks of pink glass discs at his sides, struck from his arms.
// Holy Men (sketch): the cover of Holymen's "C4" in 3D. Under a blue arch of twisted plasma strands, a
// chrome man stands with his arms raised, head thrown back, gripping two cords of lightning that run up to
// a great floating head in thermal colours; ribbed pink spheres hang at his sides. The music: light runs
// up the arch's strands with each kick, the lightning strikes anew on every kick and crackles on the hats,
// the man's chest heaves with the kick and his arms pull with the bass, the head glows with the lead,
// the spheres turn and swell. Pause: everything held, the arch breathing slowly.
import { threeStage, createBeat, spring, freeScene } from "../gfx/three-stage.js";
import { fetchData } from "../core/util.js";
import { driveLook } from "../core/drive.js";

const V = 2; // data/sunshine version (the figure is Sunshine's)
const STRANDS = 34;

const ARCH_VS = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const ARCH_FS = /* glsl */ `
uniform float uT, uPulse, uPulseAge, uGlow, uBreath, uRed;
varying vec2 vUv;
float h1(float x) { return fract(sin(x * 127.1) * 43758.5453); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
void main() {
  float s = vUv.x; // along: 0 the left foot, 0.5 the apex, 1 the right foot
  float a = vUv.y; // across
  float across = a * 2.0 - 1.0;
  float edge = 1.0 - smoothstep(0.6, 1.0, abs(across));
  // fibres: many fine streaks across the band, each wandering slowly along it, drifting with the music
  float f = n1(a * 55.0 + n1(s * 7.0 + 3.1) * 3.0) * 0.45;
  f += n1(a * 150.0 + s * 3.0 + n1(s * 25.0 + a * 9.0) * 2.0) * 0.35;
  f += n1(a * 21.0 - uT * 0.15 + s * 1.5) * 0.3;
  float fib = pow(clamp(f, 0.0, 1.0), 1.5);
  float core = exp(-across * across * 2.2);
  vec3 base = mix(vec3(0.08, 0.3, 1.0), vec3(0.92, 0.05, 0.03), uRed);
  vec3 hi = mix(vec3(0.6, 0.85, 1.0), vec3(1.0, 0.5, 0.4), uRed);
  vec3 c = mix(base * 0.3, base, fib) + hi * pow(fib, 4.0) * 0.9;
  c *= (0.5 + 0.5 * core) * uBreath;
  // light runs up from the feet on the kick
  float up = 1.0 - abs(s - 0.5) * 2.0;
  float pd = (up - uPulseAge * 1.4) / 0.08;
  c += hi * exp(-pd * pd) * uPulse * 1.2;
  gl_FragColor = vec4(c * uGlow, edge);
}`;

// the lightning: each piece a ribbon on screen, a white-hot core inside a violet glow
const BOLT_VS = /* glsl */ `
attribute vec3 aA;
attribute vec3 aB;
uniform vec2 uRes;
uniform float uW;
varying float vSide;
void main() {
  vec4 ca = projectionMatrix * modelViewMatrix * vec4(aA, 1.0);
  vec4 cb = projectionMatrix * modelViewMatrix * vec4(aB, 1.0);
  vec2 sd = cb.xy / cb.w * uRes - ca.xy / ca.w * uRes;
  vec2 dir = normalize(sd + 1e-6);
  vec2 n2 = vec2(-dir.y, dir.x);
  // a little past each end, so the joints close
  vec4 c = mix(ca, cb, position.x);
  c.xy += (n2 * position.y + dir * (position.x * 2.0 - 1.0) * 0.5) * uW / (uRes * 0.5) * c.w;
  gl_Position = c;
  vSide = position.y;
}`;
const BOLT_FS = /* glsl */ `
uniform float uCore, uHalo;
varying float vSide;
void main() {
  float d = abs(vSide);
  vec3 col = vec3(1.0) * smoothstep(0.24, 0.08, d) * uCore + vec3(0.62, 0.58, 1.0) * exp(-d * d * 6.0) * uHalo;
  gl_FragColor = vec4(col, 1.0);
}`;

function archPath(THREE, s) {
  // a tall pointed arch: s 0..1 from the left foot over the apex to the right foot
  const side = s < 0.5 ? -1 : 1;
  const u = s < 0.5 ? s * 2 : (1 - s) * 2; // 0 at a foot, 1 at the apex
  const a = (u * Math.PI) / 2;
  const x = side * (3.7 - 3.7 * (1 - Math.cos(a)) * 0.98) * (1 - 0.12 * u * u);
  const y = -3.4 + 7.2 * Math.sin(a) ** 0.85;
  return new THREE.Vector3(x * (1 - u * 0.02), y, -1.8 - 0.6 * Math.sin(u * Math.PI));
}

function bolt(a, b, depth, rough, out) {
  // midpoint displacement: a jagged zigzag from a to b
  const pts = [a, b];
  for (let d = 0; d < depth; d += 1) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i += 1) {
      const p = pts[i];
      const q = pts[i + 1];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const nx = -(q[1] - p[1]) / (len || 1);
      const ny = (q[0] - p[0]) / (len || 1);
      const k = (Math.random() - 0.5) * len * rough;
      next.push([(p[0] + q[0]) / 2 + nx * k, (p[1] + q[1]) / 2 + ny * k, (p[2] + q[2]) / 2], q);
    }
    pts.length = 0;
    pts.push(...next);
    rough *= 0.62;
  }
  for (let i = 0; i < pts.length - 1; i += 1) out.push(...pts[i], ...pts[i + 1]);
}

export function createHolyMen(app) {
  let alive = true;
  let st = null;
  let world = null;
  const beat = createBeat();
  const look = { glow: 1, pixel: 1, zoom: 1, spin: 1, folds: 0, trail: 1, motion: 1, morph: 1, color: 1, depth: 1 };
  let clock = 0;
  let wake = 0;
  let pulseAge = 9;
  let strike = 0;
  let crackle = 0;
  let lastFrac = 0;
  const cam = { push: { x: 0, v: 0 } };

  Promise.all([threeStage(app), fetchData(`data/sunshine/sunshine.json?v=${V}`), fetchData(`data/sunshine/sunshine.bin?v=${V}`, "arrayBuffer")]).then(([stage, meta, bin]) => {
    if (!alive || !stage || !meta || !bin) return;
    st = stage;
    const { THREE } = stage;
    const scene = new THREE.Scene();

    // the arch: one broad band of fibres along the pointed curve
    const archU = { uT: { value: 0 }, uPulse: { value: 0 }, uPulseAge: { value: 9 }, uGlow: { value: 1 }, uBreath: { value: 1 }, uRed: { value: 0 } };
    const archMat = new THREE.ShaderMaterial({ vertexShader: ARCH_VS, fragmentShader: ARCH_FS, uniforms: archU, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const N = 300;
    const ap = new Float32Array((N + 1) * 2 * 3);
    const auv = new Float32Array((N + 1) * 2 * 2);
    const aidx = [];
    for (let k = 0; k <= N; k += 1) {
      const sN = k / N;
      const p = archPath(THREE, sN);
      const t = archPath(THREE, Math.min(1, sN + 0.002)).sub(archPath(THREE, Math.max(0, sN - 0.002))).normalize();
      const w = 0.5 * (1 - 0.25 * (1 - Math.abs(sN - 0.5) * 2)); // a little narrower toward the apex
      ap.set([p.x - t.y * w, p.y + t.x * w, p.z, p.x + t.y * w, p.y - t.x * w, p.z], k * 6);
      auv.set([sN, 0, sN, 1], k * 4);
      if (k < N) aidx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
    }
    const archGeo = new THREE.BufferGeometry();
    archGeo.setAttribute("position", new THREE.BufferAttribute(ap, 3));
    archGeo.setAttribute("uv", new THREE.BufferAttribute(auv, 2));
    archGeo.setIndex(aidx);
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.frustumCulled = false;
    arch.renderOrder = -1;
    scene.add(arch);

    // the studio the chrome reflects: blue from the arch, a white light above, pink from the spheres
    const envScene = new THREE.Scene();
    const panel = (color, x, y, z, w, h) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      envScene.add(m);
    };
    panel(new THREE.Color(0.35, 0.55, 1.1), -6, 2, -2, 1.2, 9);
    panel(new THREE.Color(0.35, 0.55, 1.1), 6, 2, -2, 1.2, 9);
    panel(new THREE.Color(1.9, 1.9, 2.0), 0, 1, 7, 6, 4);
    panel(new THREE.Color(2.2, 2.2, 2.3), -3, 3, 6, 3, 5);
    panel(new THREE.Color(1.6, 0.5, 0.25), 3, -1, 6, 1.5, 4);
    panel(new THREE.Color(2.5, 2.5, 2.5), 0, 7, 3, 8, 2);
    panel(new THREE.Color(1.6, 1.7, 2.0), -4, -5, 3, 3, 2);
    panel(new THREE.Color(1.6, 1.7, 2.0), 4, -5, 3, 3, 2);
    panel(new THREE.Color(1.2, 0.5, 0.2), 0, 0, 7, 3, 3);
    const pmrem = new THREE.PMREMGenerator(st.renderer);
    const envRT = pmrem.fromScene(envScene, 0.03);
    pmrem.dispose();
    freeScene(envScene);
    scene.environment = envRT.texture;

    // the figure: Sunshine's X Bot, posed as the cover's man
    const geos = meta.parts.map((p) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(bin, p.position, p.vertices * 3), 3));
      g.setAttribute("normal", new THREE.BufferAttribute(new Int16Array(bin, p.normal, p.vertices * 3), 3, true));
      g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(bin, p.joints, p.vertices * 4), 4));
      g.setAttribute("skinWeight", new THREE.BufferAttribute(new Uint8Array(bin, p.weights, p.vertices * 4), 4, true));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, p.index, p.triangles * 3), 1));
      return g;
    });
    const figure = (material) => {
      const root = new THREE.Group();
      const armature = new THREE.Group();
      armature.scale.setScalar(meta.armatureScale);
      root.add(armature);
      const bones = meta.bones.map((name) => Object.assign(new THREE.Bone(), { name }));
      bones.forEach((b, k) => {
        b.position.fromArray(meta.rest[k]);
        const p = meta.parents[k];
        (p >= 0 ? bones[p] : armature).add(b);
      });
      const skeleton = new THREE.Skeleton(bones, bones.map((_, k) => new THREE.Matrix4().fromArray(meta.inverseBind, k * 16)));
      const meshes = geos.map((g) => {
        const m = new THREE.SkinnedMesh(g, material);
        m.frustumCulled = false;
        armature.add(m);
        return m;
      });
      root.updateMatrixWorld(true);
      meshes.forEach((m) => m.bind(skeleton, new THREE.Matrix4()));
      const bone = (name) => bones[meta.bones.indexOf(name)];
      return { root, bone, bones };
    };
    // the man: chrome, warm where the light of the head falls, blue in the shadows
    const chrome = new THREE.MeshStandardMaterial({ color: 0xf4f2f0, metalness: 0.92, roughness: 0.26, envMapIntensity: 1.25 });
    const veinU = { uVein: { value: 1 }, uVeinT: { value: 0 } };
    chrome.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, veinU);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBind;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBind = position;");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vBind;
          uniform float uVein, uVeinT;
          float hh3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
          float vn3(vec3 p) {
            vec3 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(mix(hh3(i), hh3(i + vec3(1, 0, 0)), f.x), mix(hh3(i + vec3(0, 1, 0)), hh3(i + vec3(1, 1, 0)), f.x), f.y),
                       mix(mix(hh3(i + vec3(0, 0, 1)), hh3(i + vec3(1, 0, 1)), f.x), mix(hh3(i + vec3(0, 1, 1)), hh3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
          }`
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          // the cover's man: silver skin over red veins and the lines of the muscles
          vec3 q = vBind * 16.0;
          float r1 = 1.0 - abs(vn3(q) * 2.0 - 1.0);
          float r2 = 1.0 - abs(vn3(q * 2.3 + 7.1) * 2.0 - 1.0);
          float vein = pow(r1, 9.0) * 0.9 + pow(r2, 14.0) * 0.6;
          float stri = pow(0.5 + 0.5 * sin(vBind.x * 240.0 + vn3(q * 0.6) * 7.0), 10.0) * 0.3 * smoothstep(0.9, 1.3, vBind.y);
          float vk = clamp((vein + stri) * uVein, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.08, 0.05), vk * 0.85);
          totalEmissiveRadiance += vec3(0.9, 0.07, 0.04) * vk * 0.8;`
        );
    };
    chrome.customProgramCacheKey = () => "holy-men-chrome";
    const man = figure(chrome);
    man.root.scale.setScalar(3.5);
    man.root.position.set(0, -6.3, 0.3);
    scene.add(man.root);
    for (const b of man.bones) {
      const m = /^(Left|Right)Hand(Index|Middle|Ring|Pinky)(\d)$/.exec(b.name);
      if (m) b.rotation.z = (m[1] === "Left" ? 1 : -1) * 1.1; // fists round the cords
    }
    // the head: a second figure, only its head drawn, huge, in thermal colours
    const thermal = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6, metalness: 0 });
    const headU = { uHeat: { value: 0.5 }, uHeadGlow: { value: 1 } };
    thermal.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, headU);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBind;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBind = position;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vBind;\nuniform float uHeat, uHeadGlow;")
        .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vBind.y < 1.53) discard;")
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          // a thermal image: the face hot, orange and red; its edges and the skull cool, blue and violet
          float facing = clamp(dot(normal, vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
          vec2 f = vec2(abs(vBind.x), vBind.y);
          float eyes = exp(-pow((f.x - 0.034) / 0.016, 2.0) - pow((f.y - 1.668) / 0.011, 2.0));
          float brow = exp(-pow((f.y - 1.69) / 0.008, 2.0)) * smoothstep(0.07, 0.02, f.x);
          float nose = exp(-pow(f.x / 0.012, 2.0) - pow((f.y - 1.632) / 0.025, 2.0));
          float mouth = exp(-pow(f.x / 0.03, 2.0) - pow((f.y - 1.6) / 0.006, 2.0));
          float cheek = exp(-pow((f.x - 0.045) / 0.02, 2.0) - pow((f.y - 1.635) / 0.02, 2.0));
          float t = clamp(pow(facing, 1.6) * 0.85 + uHeat * 0.3 - (vBind.y - 1.64) * 1.6 + nose * 0.5 + cheek * 0.35 - eyes * 0.7 - mouth * 0.6 + brow * 0.25, 0.0, 1.0);
          vec3 cold = vec3(0.05, 0.08, 0.45), mid = vec3(0.45, 0.25, 0.85), warm = vec3(0.95, 0.22, 0.06), hot = vec3(1.0, 0.55, 0.2);
          vec3 th = t < 0.4 ? mix(cold, mid, t / 0.4) : t < 0.75 ? mix(mid, warm, (t - 0.4) / 0.35) : mix(warm, hot, (t - 0.75) / 0.25);
          totalEmissiveRadiance += th * 0.9 * uHeadGlow;`
        );
    };
    const head = figure(thermal);
    head.root.scale.setScalar(5.4);
    head.root.position.set(0, 1.25 - 1.665 * 5.4, -1.6);
    scene.add(head.root);

    // the discs: at each side a stack of pink glass discs, fanning outward like coins on edge
    const discGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.09, 72, 1, false);
    const rimGeo = new THREE.TorusGeometry(0.5, 0.018, 8, 96);
    const discMat = new THREE.MeshStandardMaterial({ color: 0xff9ad6, emissive: 0x5a1048, roughness: 0.2, metalness: 0.05, envMapIntensity: 1.1, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
    const rimMat = new THREE.MeshBasicMaterial({ color: 0xffb8ee, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const balls = [-1, 1].map((side) => {
      const g = new THREE.Group();
      g.position.set(side * 2.2, -2.15, 0.9);
      g.scale.setScalar(0.85);
      g.userData.discs = [];
      for (let i = 0; i < 5; i += 1) {
        const d = new THREE.Group();
        const m = new THREE.Mesh(discGeo, discMat);
        m.rotation.x = Math.PI / 2;
        const rim = new THREE.Mesh(rimGeo, rimMat);
        d.add(m, rim);
        d.userData.base = new THREE.Vector3(side * i * 0.26, -i * 0.03, -i * 0.05);
        d.position.copy(d.userData.base);
        d.rotation.y = side * 0.6;
        g.add(d);
        g.userData.discs.push(d);
      }
      scene.add(g);
      return g;
    });

    // the lightning: ribbons on screen, a white core in a violet glow; orbs of light in his fists
    const MAXSEG = 640;
    const quad = new Float32Array([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0]);
    const boltGeo = new THREE.InstancedBufferGeometry();
    boltGeo.setAttribute("position", new THREE.BufferAttribute(quad, 3));
    boltGeo.setIndex([0, 1, 2, 1, 3, 2]);
    boltGeo.setAttribute("aA", new THREE.InstancedBufferAttribute(new Float32Array(MAXSEG * 3), 3).setUsage(THREE.DynamicDrawUsage));
    boltGeo.setAttribute("aB", new THREE.InstancedBufferAttribute(new Float32Array(MAXSEG * 3), 3).setUsage(THREE.DynamicDrawUsage));
    boltGeo.instanceCount = 0;
    const boltU = { uRes: { value: new THREE.Vector2(1, 1) }, uW: { value: 8 }, uCore: { value: 1 }, uHalo: { value: 0.6 } };
    const boltMat = new THREE.ShaderMaterial({ vertexShader: BOLT_VS, fragmentShader: BOLT_FS, uniforms: boltU, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false, toneMapped: false });
    const bolts = new THREE.Mesh(boltGeo, boltMat);
    bolts.frustumCulled = false;
    bolts.renderOrder = 5;
    scene.add(bolts);
    const glowMat = boltMat;
    const oc = document.createElement("canvas");
    oc.width = oc.height = 128;
    const o2 = oc.getContext("2d");
    const og = o2.createRadialGradient(64, 64, 0, 64, 64, 64);
    og.addColorStop(0, "rgba(255,255,255,1)");
    og.addColorStop(0.2, "rgba(255,255,255,0.9)");
    og.addColorStop(0.5, "rgba(180,160,255,0.3)");
    og.addColorStop(1, "rgba(120,100,255,0)");
    o2.fillStyle = og;
    o2.fillRect(0, 0, 128, 128);
    const orbTex = new THREE.CanvasTexture(oc);
    const orbs = [0, 1].map(() => {
      const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: orbTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, toneMapped: false }));
      o.renderOrder = 6;
      scene.add(o);
      return o;
    });
    scene.add(new THREE.HemisphereLight(0x9098b0, 0x180810, 0.5));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(0.5, 3, 4);
    scene.add(key);
    const blue = new THREE.PointLight(0x4090ff, 6, 0, 1.4);
    blue.position.set(0, 1.5, -1);
    scene.add(blue);

    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
    world = { THREE, scene, camera, arch, archU, man, head, headU, balls, bolts, boltGeo, boltMat, boltU, glowMat, orbs, veinU, envRT, blue };
    if (window.xylon) window.xylon.holyMen = world;
    resize();
    st.show(true);
  });

  function resize() {
    if (!st || !world) return;
    st.size(app.view);
    world.camera.aspect = app.view.width / Math.max(1, app.view.height);
    world.camera.updateProjectionMatrix();
  }

  function restrike() {
    const { THREE, man, head, boltGeo } = world;
    const v = new THREE.Vector3();
    const handL = man.bone("LeftHand").getWorldPosition(new THREE.Vector3());
    const handR = man.bone("RightHand").getWorldPosition(new THREE.Vector3());
    const jawL = head.root.localToWorld(v.set(0.088, 1.64, -0.01)).clone();
    const jawR = head.root.localToWorld(v.set(-0.088, 1.64, -0.01)).clone();
    const out = [];
    // from each side of the head: out sideways, then down to the fist, angular like the cover's
    for (const [jaw, hand] of [[jawL, handL], [jawR, handR]]) {
      const knee = [jaw.x + (hand.x - jaw.x) * 0.75, jaw.y - 0.05, 0];
      bolt([jaw.x, jaw.y, jaw.z], knee, 4, 0.35, out);
      bolt(knee, [hand.x, hand.y, hand.z], 4, 0.45, out);
    }
    // and from his forearms down to the discs
    const elL = man.bone("LeftForeArm").getWorldPosition(new THREE.Vector3());
    const elR = man.bone("RightForeArm").getWorldPosition(new THREE.Vector3());
    for (const [el, ball] of [[elL, world.balls[1]], [elR, world.balls[0]]]) {
      bolt([el.x, el.y - 0.15, el.z], [ball.position.x, ball.position.y + 0.1, ball.position.z], 4, 0.6, out);
    }
    const A = boltGeo.attributes.aA;
    const B = boltGeo.attributes.aB;
    const n = Math.min(A.count, out.length / 6);
    for (let i = 0; i < n; i += 1) {
      A.array.set(out.slice(i * 6, i * 6 + 3), i * 3);
      B.array.set(out.slice(i * 6 + 3, i * 6 + 6), i * 3);
    }
    boltGeo.instanceCount = n;
    A.needsUpdate = true;
    B.needsUpdate = true;
  }

  function frame(L) {
    if (!world || !alive) return;
    const { camera, archU, man, head, headU, balls, boltMat, glowMat, blue } = world;
    const dt = app.frameDt;
    const sec = Math.min(0.1, dt / 60);
    const paused = app.audio.el.paused;
    const intro = paused && !!app.intro;
    const held = paused && !intro;
    wake += ((held ? 0 : 1) - wake) * Math.min(1, (held ? 0.05 : 0.035) * dt);
    const rest = Math.max(app.rest, 1 - wake);
    const live = 1 - rest;
    beat.update(L, sec, rest);
    driveLook(look, app.lookUser, L, { dynamic: app.lookDynamic, rest, punch: Math.max(0, beat.thump), variant: "swarm" });
    const motion = Math.max(0.2, Math.min(2, look.motion));
    const glow = Math.max(0.4, Math.min(1.8, look.glow));
    clock += sec * (0.3 + 0.7 * live);

    // the man: chest heaves on the kick, the arms pull the cords with the bass, the head thrown back
    const th = Math.max(0, beat.thump) * live * motion;
    const bass = (L.bass || 0) * live;
    man.bone("LeftArm").rotation.z = 0.08 + 0.05 * bass + 0.04 * th;
    man.bone("RightArm").rotation.z = -(0.08 + 0.05 * bass + 0.04 * th);
    man.bone("LeftForeArm").rotation.z = 0.28 - 0.08 * bass;
    man.bone("RightForeArm").rotation.z = -(0.28 - 0.08 * bass);
    man.bone("LeftArm").rotation.y = -0.25;
    man.bone("RightArm").rotation.y = 0.25;
    man.bone("Spine1").rotation.x = -0.08 - 0.06 * th;
    man.bone("Spine2").rotation.x = -0.1 - 0.05 * th;
    man.bone("Neck").rotation.x = -0.25;
    man.bone("Head").rotation.x = -0.55 - 0.08 * (L.lead || 0) * live;
    // the great head looks down on him, turning slightly with the lead
    head.bone("Head").rotation.x = 0.18;
    head.bone("Head").rotation.y = Math.sin(clock * 0.3) * 0.12 * (0.3 + live);
    headU.uHeat.value = 0.35 + 0.5 * (L.lead || 0) * live + 0.3 * th;
    headU.uHeadGlow.value = (0.75 + 0.35 * live) * glow;

    // the arch: light runs up it from the feet on every kick
    if (L.beat && live > 0.5) pulseAge = 0;
    pulseAge += sec;
    archU.uT.value = clock;
    archU.uPulseAge.value = pulseAge;
    archU.uPulse.value = beat.amp * (0.6 + 0.6 * beat.energy) * live;
    archU.uBreath.value = 0.7 + 0.3 * Math.sin(clock * 0.8) * rest + 0.3 * live * (L.pad || 0.5);
    archU.uGlow.value = glow * (0.8 + 0.3 * beat.energy * live);
    blue.intensity = (4 + 6 * Math.exp(-pulseAge * 4) * live) * glow;

    // the lightning: a new strike on every kick, crackles on the off-beat hats, a glow between
    man.root.updateMatrixWorld(true);
    head.root.updateMatrixWorld(true);
    if ((L.beat && live > 0.5) || !world.struck) {
      restrike();
      world.struck = true;
      strike = 1;
    }
    if (lastFrac < 0.5 && beat.frac >= 0.5 && live > 0.5 && (L.hats || 0) > 0.4) {
      restrike();
      crackle = 0.6;
    }
    lastFrac = beat.frac;
    strike *= Math.exp(-sec * 9);
    crackle *= Math.exp(-sec * 12);
    const lit = Math.min(1.2, 0.35 + 0.2 * beat.energy * live + strike + crackle) * glow;
    const bu = world.boltU;
    bu.uCore.value = lit;
    bu.uHalo.value = lit * 0.55;
    bu.uW.value = (9 + 5 * strike) * (app.view.dpr || 1);
    bu.uRes.value.set(st.renderer.domElement.width, st.renderer.domElement.height);
    const hL = man.bone("LeftHand").getWorldPosition(new world.THREE.Vector3());
    const hR = man.bone("RightHand").getWorldPosition(new world.THREE.Vector3());
    world.orbs[0].position.copy(hL);
    world.orbs[1].position.copy(hR);
    for (const o of world.orbs) {
      o.scale.setScalar((0.42 + 0.2 * strike + 0.08 * beat.energy * live) * glow);
      o.material.opacity = Math.min(1, 0.7 + 0.3 * strike);
    }
    // the arch's colour: blue as on the CD, red as on the sleeve; it turns every sixteen bars
    if (L.beat && live > 0.5 && beat.kicks % 64 === 0) world.redGoal = world.redGoal ? 0 : 1;
    archU.uRed.value += ((world.redGoal || 0) - archU.uRed.value) * Math.min(1, sec * 0.6);
    world.veinU.uVein.value = (0.55 + 0.45 * live * beat.energy + 0.5 * th) * glow;

    // the discs: a ripple runs out along each stack on the kick, the stack fans with the bass
    world.discAge = L.beat && live > 0.5 ? 0 : (world.discAge ?? 9) + sec;
    balls.forEach((g, side) => {
      const sgn = side ? 1 : -1;
      g.userData.discs.forEach((d, i) => {
        const wave = Math.exp(-Math.pow((world.discAge * 6 - i) / 1.2, 2)) * live * motion;
        d.position.set(d.userData.base.x * (1 + 0.25 * bass), d.userData.base.y + wave * 0.12, d.userData.base.z);
        d.rotation.y = sgn * (0.6 - 0.15 * wave);
        d.rotation.z = Math.sin(clock * 0.5 + i) * 0.05;
      });
    });

    // the camera: framed on the cover, a slow drift, a push on the kick; Zoom frames it closer
    spring(cam.push, th * 0.25, 18, sec);
    const zoom = Math.max(0.6, Math.min(1.6, look.zoom || 1));
    camera.position.set(Math.sin(clock * 0.07) * 0.3, Math.sin(clock * 0.05) * 0.12 - 0.1, (7.4 - cam.push.x) / zoom);
    camera.lookAt(0, 0, 0);
    const aspect = camera.aspect;
    camera.fov = aspect < 1 ? (2 * Math.atan(Math.tan((40 * Math.PI) / 360) / Math.max(0.5, aspect)) * 180) / Math.PI : 40;
    camera.updateProjectionMatrix();
    const r = st.renderer;
    r.toneMapping = world.THREE.NeutralToneMapping;
    r.toneMappingExposure = 1;
    r.shadowMap.enabled = false;
    r.render(world.scene, camera);
  }

  return {
    look,
    frame,
    resize,
    play() {},
    track() {},
    key() {
      return null;
    },
    dispose() {
      alive = false;
      if (st) st.show(false);
      if (world) {
        world.scene.environment = null;
        freeScene(world.scene);
        world.envRT.dispose();
      }
      world = null;
    },
  };
}
