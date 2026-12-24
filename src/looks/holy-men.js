// Holy Men (sketch 3): a broad fibrous gothic arch (blue as on the CD, turning red as on the sleeve, phrase
// by phrase); the man in chrome with red veins and muscle lines, arms out, fists holding orbs of light;
// above him a great head in thermal colours that is two hundred holy faces, one rising through the next on
// the bar (holy/faces.js); branching lightning from the head's jaw down to his fists, striking on every
// kick with quick return strokes; stacks of pink glass discs at his sides, struck from his arms.
// Holy Men (sketch): the cover of Holymen's "C4" in 3D. Under a blue arch of twisted plasma strands, a
// chrome man stands with his arms raised, head thrown back, gripping two cords of lightning that run up to
// a great floating head in thermal colours; ribbed pink spheres hang at his sides. The music: light runs
// up the arch's strands with each kick, the lightning strikes anew on every kick and crackles on the hats,
// the man's chest heaves with the kick and his arms pull with the bass, the head glows with the lead,
// the spheres turn and swell. Pause: everything held, the arch breathing slowly.
import { threeStage, createBeat, spring, freeScene } from "../gfx/three-stage.js";
import { SECTION } from "../core/util.js";
import { loadXBot, xbotGeometries, xbotFigure } from "../gfx/xbot.js";
import { driveLook } from "../core/drive.js";
import { createFaces, FACE_GLSL } from "./holy/faces.js";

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

// the lightning: each segment a capsule on screen, a white-hot core in a violet glow, drawn with MAX so
// joints and crossings never double up into beads
const BOLT_VS = /* glsl */ `
attribute vec3 aA;
attribute vec3 aB;
attribute vec3 aC; // width, brightness, main channel (1) or branch (0)
uniform vec2 uRes;
uniform float uHalf;
varying vec2 vP;
varying float vL;
varying vec3 vC;
void main() {
  vec4 ca = projectionMatrix * modelViewMatrix * vec4(aA, 1.0);
  vec4 cb = projectionMatrix * modelViewMatrix * vec4(aB, 1.0);
  vec2 sa = ca.xy / ca.w * 0.5 * uRes;
  vec2 sb = cb.xy / cb.w * 0.5 * uRes;
  vec2 d = sb - sa;
  float L = length(d);
  vec2 dir = L > 1e-4 ? d / L : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float hw = uHalf * (0.55 + 0.45 * aC.x);
  float along = mix(-hw, L + hw, position.x);
  float across = position.y * hw;
  vec4 c = mix(ca, cb, position.x);
  gl_Position = vec4((sa + dir * along + nrm * across) / (0.5 * uRes) * c.w, c.z, c.w);
  vP = vec2(along, across);
  vL = L;
  vC = aC;
}`;
const BOLT_FS = /* glsl */ `
uniform float uMain, uBranch, uCoreW, uGlowR;
varying vec2 vP;
varying float vL;
varying vec3 vC;
void main() {
  float d = length(vec2(vP.x - clamp(vP.x, 0.0, vL), vP.y));
  float lit = mix(uBranch, uMain, vC.z) * vC.y;
  float cw = uCoreW * (0.35 + 0.65 * vC.x);
  float core = smoothstep(cw + 0.9, cw - 0.3, d);
  float inner = exp(-d / (cw * 2.2 + 0.8));
  float glow = exp(-d / (uGlowR * (0.5 + 0.5 * vC.x)));
  vec3 col = vec3(1.0, 0.98, 1.0) * core + vec3(0.78, 0.72, 1.0) * inner * 0.55 + vec3(0.42, 0.34, 1.0) * glow * 0.4;
  gl_FragColor = vec4(col * lit, 1.0);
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

// a lightning channel from a to b: midpoint displacement with uneven splits, finer kinks at each level
function channel(a, b, depth, rough) {
  let pts = [a, b];
  for (let d = 0; d < depth; d += 1) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i += 1) {
      const p = pts[i];
      const q = pts[i + 1];
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      const len = Math.hypot(dx, dy) || 1e-6;
      const t = 0.35 + 0.3 * Math.random();
      const off = (Math.random() - 0.5) * len * rough;
      next.push([p[0] + dx * t - (dy / len) * off, p[1] + dy * t + (dx / len) * off, p[2] + (q[2] - p[2]) * t], q);
    }
    pts = next;
    rough *= 0.58;
  }
  return pts;
}

// segments of a channel; a branch fades and thins toward its tip
function emit(pts, w, lit, main, out) {
  const n = pts.length - 1;
  for (let k = 0; k < n; k += 1) {
    const f = main ? 1 : Math.pow(1 - k / n, 0.8);
    out.push(pts[k], pts[k + 1], [w * (main ? 1 : 0.4 + 0.6 * f), lit * f, main]);
  }
}

// branches leave a channel at an angle, more of them near where it starts, and fork again now and then
function forks(pts, count, w, lit, depth, out) {
  let total = 0;
  for (let k = 0; k < pts.length - 1; k += 1) total += Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
  for (let f = 0; f < count; f += 1) {
    const k = 1 + Math.floor(Math.pow(Math.random(), 1.3) * (pts.length - 3));
    const p = pts[k];
    const q = pts[Math.min(pts.length - 1, k + 3)];
    let dx = q[0] - p[0];
    let dy = q[1] - p[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const ang = (Math.random() < 0.5 ? -1 : 1) * (0.35 + 0.55 * Math.random());
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const L = total * (0.07 + 0.2 * Math.random());
    const br = channel(p, [p[0] + (dx * c - dy * s) * L, p[1] + (dx * s + dy * c) * L, p[2]], depth, 0.6);
    emit(br, w * 0.55, lit * (0.6 + 0.3 * Math.random()), 0, out);
    if (depth > 3 && Math.random() < 0.45) forks(br, 1, w * 0.55, lit * 0.7, depth - 1, out);
  }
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
  let lastFrac = 0;
  const cam = { push: { x: 0, v: 0 } };

  Promise.all([threeStage(app), loadXBot()]).then(([stage, xbot]) => {
    if (!alive || !stage || !xbot) return;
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
    const geos = xbotGeometries(THREE, xbot);
    const figure = (material) => xbotFigure(THREE, xbot, geos, material);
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
    // the head: a second figure, only its head drawn, huge, in thermal colours. It wears two hundred holy
    // faces (holy/faces.js) one after another: their relief bends its normals and their heat shifts its
    // colours; a new face rises through the old on the bar.
    const faces = createFaces(THREE, st.renderer);
    const thermal = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6, metalness: 0 });
    const headU = { uHeat: { value: 0.5 }, uHeadGlow: { value: 1 }, ...faces.uniforms };
    thermal.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, headU);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBind;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBind = position;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vBind;\nuniform float uHeat, uHeadGlow;\n" + FACE_GLSL)
        .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nvec2 fUv = faceUv(vBind);\nvec4 F = faceAt(fUv);\nfloat fFront = smoothstep(-0.04, 0.03, vBind.z);")
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
          normal = faceNormal(normal, fUv, F.r, -vViewPosition, fFront);
          if (vBind.y < 1.53) discard; // only the head`
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          // a thermal image: the face hot, orange and red; its edges and the skull cool, blue and violet
          float facing = clamp(dot(normal, vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
          float t = clamp(pow(facing, 1.6) * 0.85 + uHeat * 0.3 - (vBind.y - 1.64) * 1.6 + F.g * fFront + 0.3 * faceSeam(fUv), 0.0, 1.0);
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
    const MAXSEG = 1400;
    const quad = new Float32Array([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0]);
    const boltGeo = new THREE.InstancedBufferGeometry();
    boltGeo.setAttribute("position", new THREE.BufferAttribute(quad, 3));
    boltGeo.setIndex([0, 1, 2, 1, 3, 2]);
    boltGeo.setAttribute("aA", new THREE.InstancedBufferAttribute(new Float32Array(MAXSEG * 3), 3).setUsage(THREE.DynamicDrawUsage));
    boltGeo.setAttribute("aB", new THREE.InstancedBufferAttribute(new Float32Array(MAXSEG * 3), 3).setUsage(THREE.DynamicDrawUsage));
    boltGeo.setAttribute("aC", new THREE.InstancedBufferAttribute(new Float32Array(MAXSEG * 3), 3).setUsage(THREE.DynamicDrawUsage));
    boltGeo.instanceCount = 0;
    const boltU = { uRes: { value: new THREE.Vector2(1, 1) }, uHalf: { value: 22 }, uMain: { value: 1 }, uBranch: { value: 0 }, uCoreW: { value: 1.6 }, uGlowR: { value: 7 } };
    const boltMat = new THREE.ShaderMaterial({ vertexShader: BOLT_VS, fragmentShader: BOLT_FS, uniforms: boltU, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false, toneMapped: false });
    const bolts = new THREE.Mesh(boltGeo, boltMat);
    bolts.frustumCulled = false;
    bolts.renderOrder = 5;
    scene.add(bolts);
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
    world = { THREE, scene, camera, arch, archU, man, head, headU, faces, balls, bolts, boltGeo, boltMat, boltU, orbs, veinU, envRT, blue, mains: [] };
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

  // a new strike: fresh main channels from the head's jaw to his fists and from his forearms to the discs
  function restrike() {
    const { THREE, man, head } = world;
    const v = new THREE.Vector3();
    const handL = man.bone("LeftHand").getWorldPosition(new THREE.Vector3());
    const handR = man.bone("RightHand").getWorldPosition(new THREE.Vector3());
    const jawL = head.root.localToWorld(v.set(0.088, 1.64, -0.01)).clone();
    const jawR = head.root.localToWorld(v.set(-0.088, 1.64, -0.01)).clone();
    const mains = [];
    // from each side of the head: out sideways, then down to the fist, angular like the cover's
    for (const [jaw, hand] of [[jawL, handL], [jawR, handR]]) {
      const knee = [jaw.x + (hand.x - jaw.x) * 0.75, jaw.y - 0.05, 0];
      mains.push({ pts: channel([jaw.x, jaw.y, jaw.z], knee, 5, 0.42), w: 1 });
      mains.push({ pts: channel(knee, [hand.x, hand.y, hand.z], 5, 0.5), w: 1 });
    }
    // and from his forearms down to the discs
    const elL = man.bone("LeftForeArm").getWorldPosition(new THREE.Vector3());
    const elR = man.bone("RightForeArm").getWorldPosition(new THREE.Vector3());
    for (const [el, ball] of [[elL, world.balls[1]], [elR, world.balls[0]]]) {
      mains.push({ pts: channel([el.x, el.y - 0.15, el.z], [ball.position.x, ball.position.y + 0.1, ball.position.z], 5, 0.6), w: 0.8 });
    }
    world.mains = mains;
    flicker();
  }

  // a return stroke down the same channels: new branches each time
  function flicker() {
    const out = [];
    for (const m of world.mains) emit(m.pts, m.w, 1, 1, out);
    for (const m of world.mains) forks(m.pts, 3 + Math.floor(Math.random() * 3), m.w, 1, 4, out);
    const { aA, aB, aC } = world.boltGeo.attributes;
    const n = Math.min(aA.count, out.length / 3);
    for (let i = 0; i < n; i += 1) {
      aA.array.set(out[i * 3], i * 3);
      aB.array.set(out[i * 3 + 1], i * 3);
      aC.array.set(out[i * 3 + 2], i * 3);
    }
    world.boltGeo.instanceCount = n;
    aA.needsUpdate = aB.needsUpdate = aC.needsUpdate = true;
  }

  function frame(L) {
    if (!world || !alive) return;
    const { camera, archU, man, head, headU, faces, balls, blue } = world;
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
    // the great head: a new holy face rises through the old on the bar, every two bars (every four in a
    // break, every bar in a build); it warms with the lead and the kick, drifts a little
    const section = L.section || 0;
    const every = section === SECTION.break ? 16 : section === SECTION.build ? 4 : 8;
    const beatLen = Math.max(0.25, Math.min(1, L.beatLen || 0.43));
    if (L.beat && live > 0.5 && beat.kicks % every === 0) faces.start(beatLen * (section === SECTION.break ? 4 : 2));
    faces.update(sec * (0.15 + 0.85 * live), clock);
    // it looks down on him, turning slightly with the lead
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

    // the lightning: a strike on every kick with two quick return strokes down the same channel (new
    // branches each time), a smaller one on the off-beat hats; between them the cords glow, as on the cover
    man.root.updateMatrixWorld(true);
    head.root.updateMatrixWorld(true);
    if ((L.beat && live > 0.5) || !world.struck) {
      restrike();
      world.struck = true;
      world.strokeT = 0;
      world.strokes = [[0, 1], [0.075, 0.6], [0.18, 0.38]];
      world.nextStroke = 1;
    }
    if (lastFrac < 0.5 && beat.frac >= 0.5 && live > 0.5 && (L.hats || 0) > 0.4) {
      world.strokeT = 0;
      world.strokes = [[0, 0.4], [0.06, 0.25]];
      world.nextStroke = 0;
    }
    lastFrac = beat.frac;
    world.strokeT = (world.strokeT ?? 9) + sec;
    const strokes = world.strokes || [];
    while (world.nextStroke < strokes.length && world.strokeT >= strokes[world.nextStroke][0]) {
      flicker();
      world.nextStroke += 1;
    }
    let env = 0;
    for (const [t0, a] of strokes) if (world.strokeT >= t0) env += a * Math.exp(-(world.strokeT - t0) * 22);
    strike = Math.min(1, env);
    const dpr = app.view.dpr || 1;
    const bu = world.boltU;
    bu.uMain.value = Math.min(1.3, (0.42 + 0.15 * beat.energy * live) * (0.4 + 0.6 * live) + env * live) * glow;
    bu.uBranch.value = Math.min(1.2, env * live * 1.1) * glow;
    bu.uHalf.value = 22 * dpr;
    bu.uCoreW.value = (1.3 + 0.9 * strike) * dpr;
    bu.uGlowR.value = (6 + 4 * strike) * dpr;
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
        world.faces.dispose();
        freeScene(world.scene);
        world.envRT.dispose();
      }
      world = null;
    },
  };
}
