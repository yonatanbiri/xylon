// Relic V2: the relic as a real lit sculpture. Its shapes come from relic/shapes.js as in Relic (six
// families with random proportions; a new one lands on a kick every 1.5-3.2 s, sooner when intense, at
// once on a new section or drop; always the candidate closest to the shape on screen, so every morph goes
// similar to similar). Each sigil point is a small crystal placed on the GPU, morphing from shape to shape;
// a key light casts the object's own shadows across it, a rim light draws its edge, and it turns in 3D
// with yaw, pitch and roll kicked by the beat. Each crystal listens to its band (sub at the core, air at the
// rim): the form puffs out where its band hits, and the kick pumps it.
// Alien: the shell is dark, oil-slick iridescent glass-metal whose colour turns with the angle; inside it a
// light in the track's ink flares on every kick and leaks out between the crystals, and a glow wave runs
// from the core to the skin. On each kick thin rays shoot out from the core through the shell (some in
// jets, the rest scattered; more and longer as it builds, a storm on a drop), and fainter ones on the
// off-beat hats. Around it, deep space: nebula gas in the track's inks and fine dust streaming past, the
// flight speeding up with the energy and surging on the kick. Pause: it drifts slowly into close
// neighbours, turning, the flight slowed to a drift.

import { threeStage, createBeat, spring, freeScene } from "../gfx/three-stage.js";
import { log } from "../core/log.js";
import { createAccents } from "../core/accents.js";
import { createFlavour } from "../gfx/flavour.js";
import { pointNet } from "../core/sigil.js";
import { createShapePool, makeGenome, makeShape, pickFamily } from "./relic/shapes.js";
import { createSpace } from "../gfx/space.js";
import { createPlanets, createStars } from "../gfx/planets.js";
import { createDeepSky } from "../gfx/deep-sky.js";
import { driveLook } from "../core/drive.js";
import { loadXBot, xbotGeometries, xbotFigure } from "../gfx/xbot.js";
import { clipProgress } from "../core/clips.js";
import { createCrash, crashTimes } from "./relic/crash.js";
import { createFallingStar, handoff, FALL } from "../gfx/sky-arrival.js";

const PILOT_ARM = 1.42; // how far the pilot's arms hang down from the X Bot's T-pose

// the glass ball round the core and its pilot: a cool rim and two soft window highlights on the front,
// the core's red catching the inside of the back; added light only, so the fire shows through
const GLASS_VS = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const GLASS_FS = /* glsl */ `
uniform vec3 uRim, uInner;
uniform float uGain, uBack;
varying vec3 vN;
varying vec3 vV;
void main() {
  vec3 n = normalize(vN) * (uBack > 0.5 ? -1.0 : 1.0);
  vec3 v = normalize(vV);
  float f = pow(1.0 - abs(dot(n, v)), 3.0);
  vec3 r = reflect(-v, n);
  float s = pow(max(dot(r, normalize(vec3(-0.45, 0.6, 0.66))), 0.0), 90.0) * 1.1 + pow(max(dot(r, normalize(vec3(0.55, -0.35, 0.76))), 0.0), 300.0) * 0.5;
  vec3 col = uBack > 0.5 ? uInner * f * 0.3 : uRim * f * 0.6 + vec3(1.0) * s;
  gl_FragColor = vec4(col * uGain, 1.0);
}`;

const HEAD = /* glsl */ `
attribute vec3 aA;
attribute vec3 aB;
attribute vec2 aSeed; // radius, seed
uniform float uT, uPop, uPump, uSize;
uniform float uBands[24];
varying float vRelicAcc;
varying float vRelicR;
varying float vRelicSeed;
float bandAt(float t) {
  float x = clamp(t, 0.0, 1.0) * 23.0;
  int i = int(min(22.0, floor(x)));
  return mix(uBands[i], uBands[i + 1], x - float(i));
}
vec3 relicPlace(out float acc) {
  acc = bandAt(aSeed.x);
  vec3 p = mix(aA, aB, uT);
  vRelicAcc = acc;
  vRelicR = length(p);
  vRelicSeed = aSeed.y;
  return p * (1.0 + acc * uPop + uPump);
}
mat3 relicTurn() {
  float a = aSeed.y * 31.0;
  float c = cos(a), s = sin(a);
  float b = aSeed.y * 17.0;
  float cb = cos(b), sb = sin(b);
  return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0) * mat3(1.0, 0.0, 0.0, 0.0, cb, sb, 0.0, -sb, cb);
}
`;

// the warp behind it, after the Beyond Third Spring "Oasis of Memorys" cover: soft light trails streaming
// out from the vanishing point behind the relic, mostly electric blue, a few cyan, green, red and yellow.
// Each is a ribbon from its head to its tail, a few px wide on screen, soft across, fading down its tail
const WARP = 170;
const WARP_INKS = [[0.62, 0.76, 1], [0.62, 0.76, 1], [0.62, 0.76, 1], [0.62, 0.76, 1], [0.62, 0.76, 1]]; // one ink: all alike, starlight white-blue
const WARP_VS = /* glsl */ `
attribute vec4 aW; // angle, radius, phase, ink
uniform float uTravel, uSpan, uNear, uLen, uWidth, uGain;
uniform vec2 uRes;
uniform vec3 uInks[5];
varying vec3 vCol;
varying float vSide;
varying float vAlong;
void main() {
  float f = fract(aW.z + uTravel / uSpan);
  float z = mix(-uSpan, uNear, f);
  float len = uLen;
  vec3 head = vec3(cos(aW.x) * aW.y, sin(aW.x) * aW.y, z);
  vec3 tail = head - vec3(0.0, 0.0, len);
  vec3 P = mix(head, tail, position.x);
  vec4 c = projectionMatrix * modelViewMatrix * vec4(P, 1.0);
  vec4 ch = projectionMatrix * modelViewMatrix * vec4(head, 1.0);
  vec4 ct = projectionMatrix * modelViewMatrix * vec4(tail, 1.0);
  vec2 sd = ch.xy / ch.w * uRes - ct.xy / ct.w * uRes;
  vec2 n2 = normalize(vec2(-sd.y, sd.x) + 1e-6);
  float w = uWidth * (1.0 - 0.5 * position.x); // a little finer down the trail
  c.xy += n2 * position.y * w / (uRes * 0.5) * c.w;
  gl_Position = c;
  vSide = position.y;
  vAlong = position.x;
  float fade = smoothstep(0.0, 0.25, f) * (1.0 - smoothstep(uNear - 1.5, uNear, z));
  // the wide trails are the soft, out-of-focus ones: dimmer per pixel
  vCol = uInks[int(aW.w + 0.5)] * fade * uGain;
}`;
const WARP_FS = /* glsl */ `
varying vec3 vCol;
varying float vSide;
varying float vAlong;
void main() {
  // a star streaking past, as in a long exposure: a fine line, brightest at its leading end and fading
  // evenly down its length, every one pointing back to the vanishing point
  float across = exp(-vSide * vSide * 2.4);
  float trail = pow(1.0 - vAlong, 1.3);
  float head = exp(-vAlong * 30.0);
  vec3 c = vCol * trail + vec3(dot(vCol, vec3(0.33))) * head * 0.5;
  gl_FragColor = vec4(c * across, 1.0);
}`;

// the antennae: fine quills out of the shell, along each outer crystal's line from the core, a pixel or
// so wide, dark metal with a glowing tip; they breathe out and in with the bar and the kick throws them out
const SPINE_VS = /* glsl */ `
${HEAD}
uniform float uSpineL, uSpineW, uSpineR;
uniform vec2 uSpineRes;
varying float vAlong;
varying float vSide;
varying float vShow;
void main() {
  float acc;
  vec3 base = relicPlace(acc);
  float r = length(base) / (1.0 + acc * uPop + uPump);
  float outer = smoothstep(0.74, 0.9, r / uSpineR) * step(0.94, fract(aSeed.y * 7.31));
  vec3 dir = normalize(base + 1e-4);
  float len = uSpineL * (0.45 + 0.9 * fract(aSeed.y * 13.7)) * (1.0 + acc * 0.6) * outer;
  vec3 tip = base * 1.04 + dir * len;
  vec3 P = mix(base, tip, position.x);
  vec4 c = projectionMatrix * modelViewMatrix * vec4(P, 1.0);
  vec4 cb = projectionMatrix * modelViewMatrix * vec4(base, 1.0);
  vec4 ct = projectionMatrix * modelViewMatrix * vec4(tip, 1.0);
  vec2 sd = ct.xy / ct.w * uSpineRes - cb.xy / cb.w * uSpineRes;
  vec2 n2 = normalize(vec2(-sd.y, sd.x) + 1e-6);
  c.xy += n2 * position.y * uSpineW * (1.0 - 0.6 * position.x) / (uSpineRes * 0.5) * c.w;
  gl_Position = outer > 0.01 && len > 0.002 ? c : vec4(2.0, 2.0, 2.0, 1.0);
  vAlong = position.x;
  vSide = position.y;
  vShow = outer;
}`;
const SPINE_FS = /* glsl */ `
uniform vec3 uSpineTip;
varying float vAlong;
varying float vSide;
varying float vShow;
void main() {
  float across = exp(-vSide * vSide * 2.0);
  vec3 c = mix(vec3(0.1, 0.1, 0.12), vec3(0.42, 0.44, 0.5), vAlong) * across;
  c += uSpineTip * smoothstep(0.9, 1.0, vAlong) * across;
  gl_FragColor = vec4(c, 1.0);
}`;

export function createRelicV2(app) {
  let alive = true;
  let ready = false;
  let st = null;
  let world = null;
  let net = null;
  let pool = null;
  const beat = createBeat();
  const accents = createAccents();
  const flavour = createFlavour({ sat: [0.86, 0.78, 0.58], satDefault: 1 });
  let clock = 0;
  let wake = app.audio.el.paused ? 0 : 1;
  let shapeA = null;
  let shapeB = null;
  let blend = 1;
  let blendTime = 1;
  let hold = 0;
  let lastSection = -1;
  let lastDrop = -99;
  const turn = { w: 0, axis: null, goal: null, q: null, dq: null, bank: { x: 0, v: 0 }, head: { x: 0, y: 0, gx: 0, gy: 0 } };
  let travel = 0; // distance flown through space
  let flight = 0.4; // its speed
  let waveAge = 9; // the glow wave from the core, since the last kick
  let core = 0;
  let coreSwell = 0;
  let lastFrac = 0;
  let storm = 0;
  let scale = 0.6;
  const look = { glow: 1, pixel: 1, zoom: 1, spin: 0.08, folds: 0, trail: 0, motion: 1, morph: 1, color: 1, depth: 1, core: 1, chrome: 1, warp: 1, facets: 1 };
  let warpTravel = 0;
  let warpSpeed = 0.5;
  let envTurn = 0;
  let envTurnV = 0;
  let size = { x: 0.8, v: 0 };
  let crashAt = null; // the end of "Beyond Third Spring": when the planet rises and the relic strikes it
  let crashKey = "";
  let crashWob = 1; // the camera's wander, stilled for the strike

  Promise.all([threeStage(app), pointNet(3)]).then(([stage, pts]) => {
    if (!alive || !stage || !pts) return;
    st = stage;
    net = pts;
    pool = createShapePool(net);
    const { THREE } = stage;
    const n = net.count;
    const genome = makeGenome(pickFamily({}, null));
    shapeA = shapeB = makeShape(net, genome);
    pool.setAnchor(genome);
    const box = new THREE.BoxGeometry(1, 1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = box.index;
    geo.setAttribute("position", box.attributes.position);
    geo.setAttribute("normal", box.attributes.normal);
    const aA = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    const aB = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    aA.setUsage(THREE.DynamicDrawUsage);
    aB.setUsage(THREE.DynamicDrawUsage);
    const seed = new Float32Array(n * 2);
    for (let i = 0; i < n; i += 1) {
      seed[i * 2] = Math.min(1, net.radius[i]);
      seed[i * 2 + 1] = Math.abs(net.seed[i]) % 1;
    }
    geo.setAttribute("aA", aA);
    geo.setAttribute("aB", aB);
    geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 2));
    geo.instanceCount = n;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3);
    const u = {
      uT: { value: 1 },
      uPop: { value: 0 },
      uPump: { value: 0 },
      uSize: { value: 0.014 },
      uBands: { value: new Float32Array(24) },
    };
    const hook = (shader, depth) => {
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${HEAD}`);
      if (!depth) shader.vertexShader = shader.vertexShader.replace("#include <beginnormal_vertex>", "mat3 relicR = relicTurn();\nvec3 objectNormal = relicR * normal;");
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `float relicAcc;\nvec3 relicP = relicPlace(relicAcc);\n${depth ? "mat3 relicR = relicTurn();\n" : ""}vec3 transformed = relicP + relicR * position * uSize * (0.7 + 0.6 * aSeed.y) * (1.0 + relicAcc * 0.6);`
      );
    };
    // the skin: the pale lit stone of the first Relic V2 (its play of light and shadow kept whole), under a
    // thin pearly film whose colour turns only where the surface turns away
    // the skin: grey metal in black space. Soft white panels round it are reflected in every face, so
    // bands of bright and dark run over the surface; they turn with the music
    // (the Chrome slider takes it from the first V2's pale grey metal to the cover's black chrome)
    const mat = new THREE.MeshPhysicalMaterial({ color: 0x333336, roughness: 0.22, metalness: 0.9, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 1.3 });
    Object.assign(u, { uGlowA: { value: new THREE.Color(0xffffff) }, uGlowB: { value: new THREE.Color(0xb8bcc4) }, uWaveR: { value: 9 }, uWaveE: { value: 0 }, uCore: { value: 0 }, uLive: { value: 1 } });
    mat.onBeforeCompile = (shader) => {
      hook(shader, false);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          uniform vec3 uGlowA, uGlowB;
          uniform float uWaveR, uWaveE, uCore, uLive;
          varying float vRelicAcc;
          varying float vRelicR;
          varying float vRelicSeed;`
        )
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          // the light inside: crystals near the core glow, a wave runs out to the skin on the kick, and a
          // crystal whose band hits lights up in the track's ink
          vec3 glowInk = mix(uGlowA, uGlowB, smoothstep(0.2, 0.8, vRelicSeed));
          // no flashes over the body: only the core burns, white-hot at the centre, fading out through the
          // inner crystals with a faint blue halo, like a reactor's core
          float wave = 0.0;
          float coreF = smoothstep(0.2, 0.0, vRelicR);
          float core = uCore * coreF * coreF * 3.6;
          glowInk = mix(vec3(1.0, 0.06, 0.02), vec3(1.0, 0.4, 0.18), smoothstep(0.08, 0.0, vRelicR)); // burning red, hot at the centre
          float hit = 0.0;
          totalEmissiveRadiance += glowInk * (wave * 0.9 + core * 1.4 + hit);`
        );
    };
    mat.customProgramCacheKey = () => "xy-relic-v2";
    const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    depthMat.onBeforeCompile = (shader) => hook(shader, true);
    depthMat.customProgramCacheKey = () => "xy-relic-v2-depth";
    const mesh = new THREE.Mesh(geo, mat);
    mesh.customDepthMaterial = depthMat;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const holder = new THREE.Group();
    holder.add(mesh);
    const scene = new THREE.Scene();
    scene.add(holder);
    const key = new THREE.DirectionalLight(0xffffff, 3.2);
    key.position.set(-3, 4, 4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 1, far: 12 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.01;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffffff, 1.2);
    rim.position.set(3, -1, -3);
    scene.add(rim);
    const hemi = new THREE.HemisphereLight(0x505058, 0x000000, 0.25);
    scene.add(hemi);
    // the core: a light inside that lights the inner faces, and a glow at the centre that shows through
    // the gaps between the crystals (the crystals in front hide it)
    const inner = new THREE.PointLight(0xffffff, 0, 0, 1.2);
    holder.add(inner);
    const gc = document.createElement("canvas");
    gc.width = gc.height = 128;
    const g2 = gc.getContext("2d");
    const grd = g2.createRadialGradient(64, 64, 0, 64, 64, 64);
    grd.addColorStop(0, "rgba(255,190,150,1)");
    grd.addColorStop(0.12, "rgba(255,50,18,0.95)");
    grd.addColorStop(0.32, "rgba(210,6,0,0.45)");
    grd.addColorStop(0.55, "rgba(150,0,0,0)");
    grd.addColorStop(1, "rgba(0,0,0,0)");
    g2.fillStyle = grd;
    g2.fillRect(0, 0, 128, 128);
    const coreTex = new THREE.CanvasTexture(gc);
    const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: coreTex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, toneMapped: false }));
    coreGlow.renderOrder = 2; // burns through the lattice
    coreGlow.scale.setScalar(0.5);
    holder.add(coreGlow);
    // the cover's halo: a soft cyan-white glow behind the relic, so its silhouette stands out of the warp
    const hc = document.createElement("canvas");
    hc.width = hc.height = 256;
    const h2 = hc.getContext("2d");
    const hg = h2.createRadialGradient(128, 128, 0, 128, 128, 128);
    hg.addColorStop(0, "rgba(255,255,255,1)");
    hg.addColorStop(0.35, "rgba(200,240,255,0.75)");
    hg.addColorStop(0.6, "rgba(90,170,255,0.22)");
    hg.addColorStop(1, "rgba(20,60,255,0)");
    h2.fillStyle = hg;
    h2.fillRect(0, 0, 256, 256);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true, toneMapped: false }));
    halo.position.set(0, 0, -1.2);
    halo.renderOrder = -1;
    const space = createSpace(THREE);
    scene.add(space.group);
    // deep space: fine steady stars far off, and now and then a planet passing by on the flight
    const stars = createStars(THREE);
    space.group.add(stars.points);
    // the sky itself: an astrophotograph baked at screen resolution (a new region each track), in place of
    // the old nebula sphere and point stars; the dust and streaks still fly past in front of it
    const sky = createDeepSky(THREE, st.renderer);
    scene.add(sky.mesh);
    space.nebula.visible = false;
    stars.points.visible = false;
    const planets = createPlanets(THREE);
    space.group.add(planets.group);
    scene.add(halo);
    const wg = new THREE.InstancedBufferGeometry();
    const wp = new Float32Array(6 * 3);
    for (let j = 0; j <= 2; j += 1) wp.set([j / 2, -1, 0, j / 2, 1, 0], j * 6);
    wg.setAttribute("position", new THREE.BufferAttribute(wp, 3));
    wg.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4]);
    const wa = new Float32Array(WARP * 4);
    for (let i = 0; i < WARP; i += 1) {
      // evenly spread round the flight line (golden angle), all the same ink
      wa.set([i * 2.39996, 2.2 + 6 * Math.sqrt((i + 0.5) / WARP), Math.random(), 0], i * 4);
    }
    wg.setAttribute("aW", new THREE.InstancedBufferAttribute(wa, 4));
    wg.instanceCount = WARP;
    const wu = { uTravel: { value: 0 }, uSpan: { value: 28 }, uNear: { value: 3.6 }, uLen: { value: 1 }, uWidth: { value: 2 }, uGain: { value: 0.5 }, uRes: { value: new THREE.Vector2(1, 1) }, uInks: { value: WARP_INKS.map((c) => new THREE.Color(c[0], c[1], c[2])) } };
    const warp = new THREE.Mesh(wg, new THREE.ShaderMaterial({ vertexShader: WARP_VS, fragmentShader: WARP_FS, uniforms: wu, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, transparent: true, depthWrite: false, toneMapped: false }));
    warp.frustumCulled = false;
    scene.add(warp);
    // the antennae: a ribbon per crystal (only the outer ones show), sharing the crystals' places
    const sg = new THREE.InstancedBufferGeometry();
    const sp = new Float32Array(4 * 3);
    sp.set([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0]);
    sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    sg.setIndex([0, 1, 2, 1, 3, 2]);
    sg.setAttribute("aA", aA);
    sg.setAttribute("aB", aB);
    sg.setAttribute("aSeed", geo.getAttribute("aSeed"));
    sg.instanceCount = n;
    const su = { uT: u.uT, uPop: u.uPop, uPump: u.uPump, uSize: u.uSize, uBands: u.uBands, uSpineL: { value: 0.1 }, uSpineW: { value: 1.2 }, uSpineR: { value: 0.5 }, uSpineRes: { value: new THREE.Vector2(1, 1) }, uSpineTip: { value: new THREE.Color(1, 0.25, 0.1) } };
    const spines = new THREE.Mesh(sg, new THREE.ShaderMaterial({ vertexShader: SPINE_VS, fragmentShader: SPINE_FS, uniforms: su, side: THREE.DoubleSide, toneMapped: false }));
    spines.frustumCulled = false;
    holder.add(spines);
    // the pilot: the black figure of a man (Sunshine's X Bot) standing at the core, his back to us, arms at
    // his sides, looking ahead to where it flies. He does not tumble with the relic (he flies it), only
    // banks into the turns. The shells in front hide him (depth-tested); where the gaps open he is a
    // shadow against the fire
    const pilot = new THREE.Group();
    scene.add(pilot);
    loadXBot().then((xbot) => {
      if (!alive || !xbot) return;
      const black = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.97 });
      const man = xbotFigure(THREE, xbot, xbotGeometries(THREE, xbot), black, 3);
      const body = man.root;
      const bone = man.bone;
      // arms down at his sides, hands in by the thighs
      bone("LeftArm").rotation.z = -PILOT_ARM;
      bone("RightArm").rotation.z = PILOT_ARM;
      bone("LeftForeArm").rotation.z = -0.12;
      bone("RightForeArm").rotation.z = 0.12;
      // a man's build: the chest broader, the hips narrower
      if (man.has("Spine2")) bone("Spine2").scale.set(1.14, 1, 1.06);
      for (const n of ["LeftUpLeg", "RightUpLeg"]) if (man.has(n)) bone(n).position.x *= 0.82;
      body.position.y = -0.92; // his middle at the core
      body.rotation.y = Math.PI; // his back to us
      pilot.add(body);
    });
    // the glass ball the core and the pilot ride in
    const ballGeo = new THREE.SphereGeometry(1, 64, 40);
    const glass = (back) => {
      const gu = { uRim: { value: new THREE.Color(0.55, 0.8, 1) }, uInner: { value: new THREE.Color(1, 0.25, 0.1) }, uGain: { value: 1 }, uBack: { value: back ? 1 : 0 } };
      const m = new THREE.Mesh(ballGeo, new THREE.ShaderMaterial({ vertexShader: GLASS_VS, fragmentShader: GLASS_FS, uniforms: gu, side: back ? THREE.BackSide : THREE.FrontSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
      m.renderOrder = back ? 4 : 5;
      scene.add(m);
      return m;
    };
    const ball = [glass(true), glass(false)];
    // the studio the metal reflects: black, with a few soft white panels (rendered once)
    const envScene = new THREE.Scene();
    const panelMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    for (const [x, y, z, w, h, k, blue] of [[0, 6, 2, 9, 2.2, 1], [-7, 1, 3, 2, 7, 0.7], [7, -1, -2, 1.4, 6, 0.55], [0, -6, -3, 6, 1.2, 0.5, 1], [3, 2, -7, 3, 3, 0.45, 1]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), panelMat.clone());
      if (blue) m.material.color.setRGB(0.25 * k * 3, 0.5 * k * 3, k * 3);
      else m.material.color.setScalar(k * 3);
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      envScene.add(m);
    }
    const pmrem = new THREE.PMREMGenerator(st.renderer);
    const envRT = pmrem.fromScene(envScene, 0.035);
    pmrem.dispose();
    freeScene(envScene);
    scene.environment = envRT.texture;
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 160);
    world = { crash: createCrash(THREE), crashCore: new THREE.Color(), THREE, scene, camera, mesh, holder, mat, key, rim, hemi, inner, coreGlow, halo, space, stars, sky, planets, sincePlanet: 30, warp, wu, spines, su, pilot, ball, breath: 0, envRT, u, aA, aB, n, glowA: new THREE.Color(), glowB: new THREE.Color(), tmp: new THREE.Color() };
    upload(aA, shapeA);
    upload(aB, shapeB);
    if (window.xylon) window.xylon.relicV2 = world;
    resize();
    st.show(true);
    ready = true;
  });

  function upload(attr, shape) {
    const a = attr.array;
    let rmax = 0;
    for (let i = 0; i < shape.x.length; i += 1) {
      a[i * 3] = shape.x[i];
      a[i * 3 + 1] = -shape.y[i];
      a[i * 3 + 2] = shape.z[i];
      rmax = Math.max(rmax, shape.x[i] * shape.x[i] + shape.y[i] * shape.y[i] + shape.z[i] * shape.z[i]);
    }
    attr.rmax = Math.sqrt(rmax);
    attr.needsUpdate = true;
  }

  // a new shape: bake the half-done morph into A so the new one starts from what is on screen
  function arrive(next, sec) {
    if (world) world.arrivals = (world.arrivals || 0) + 1; // debug: shapes so far
    if (blend < 1) {
      const t = blend * blend * (3 - 2 * blend);
      const n = net.count;
      const x = new Float32Array(n);
      const y = new Float32Array(n);
      const z = new Float32Array(n);
      for (let i = 0; i < n; i += 1) {
        x[i] = shapeA.x[i] + (shapeB.x[i] - shapeA.x[i]) * t;
        y[i] = shapeA.y[i] + (shapeB.y[i] - shapeA.y[i]) * t;
        z[i] = shapeA.z[i] + (shapeB.z[i] - shapeA.z[i]) * t;
      }
      shapeA = { x, y, z };
    } else shapeA = shapeB;
    shapeB = next.shape;
    pool.setAnchor(next.genome);
    upload(world.aA, shapeA);
    upload(world.aB, shapeB);
    blend = 0;
    blendTime = sec;
  }

  function choose(L, sec, rest, intro) {
    pool.work(L);
    hold -= sec;
    blend = Math.min(1, blend + sec / blendTime);
    if (intro || rest > 0.55) {
      // first load or paused: drift into a close neighbour every few seconds
      if (hold > 0 || blend < 1 || pool.size < 3) return;
      const next = pool.next(shapeB, L, intro ? 0.1 : 0.06, false);
      if (next) arrive(next, intro ? 2 : 2.6);
      hold = intro ? 3.5 : 5.5;
      return;
    }
    const heat = L.intensity || 0;
    const section = L.section || 0;
    const drop = (L.dropFlash || 0) > 0.55 && clock - lastDrop > 6;
    const newSection = lastSection >= 0 && section !== lastSection;
    lastSection = section;
    const due = hold <= 0 && (L.beat || hold < -0.9);
    if (!(drop || newSection || due) || pool.size < 3) return;
    if (drop) lastDrop = clock;
    const reach = 0.07 + heat * 0.06 + (drop ? 0.08 : newSection ? 0.04 : 0);
    const next = pool.next(shapeB, L, reach, drop || newSection || hold < -2.5);
    if (!next) return;
    const beatLen = L.beatLen || 0.43;
    // Morph: 0.25..1.75 from the slider; above the middle the rate climbs steeply (top: about four times)
    const m = Math.max(0.3, look.morph || 1);
    const rate = m <= 1 ? m : 1 + (m - 1) * 4;
    arrive(next, (drop ? beatLen : Math.min(1.4, beatLen * (heat > 0.6 ? 1.5 : 2.5))) / Math.sqrt(rate));
    hold = (1.5 + (1 - heat) * 1.7) / rate;
  }

  // the planets' fly-ins, planned per track from the music map so they land on its structure: the first
  // on the first phrase a few seconds in, then on its drops and section changes, phrase starts filling the
  // rest (at the slider's middle about two a minute, never closer than 18 s; more and closer higher up)
  let plan = null;
  function planPlanets(index, pk) {
    const map = app.music.map;
    const tr = app.tracks.list[index];
    if (!map || !tr || !(tr.duration > 0)) return null;
    const start = tr.start;
    const end = tr.start + tr.duration;
    const out = { index, pk, times: [], next: 0 };
    if (pk < 0.02) return out;
    const kicks = [];
    for (let i = 0; i < map.kickT.length; i += 1) if (map.kickT[i] >= start && map.kickT[i] < end - 6) kicks.push(map.kickT[i]);
    if (!kicks.length) return out;
    const snap = (t) => kicks.reduce((b, k) => (Math.abs(k - t) < Math.abs(b - t) ? k : b), kicks[0]);
    const cand = [];
    let first = true;
    for (let i = 0; i < kicks.length; i += 32) {
      if (kicks[i] < start + 5) continue;
      cand.push({ t: kicks[i], w: first ? 3 : i % 64 === 0 ? 1 : 0.5 });
      first = false;
    }
    for (const sec of map.sections) if (sec.start > start + 4 && sec.start < end - 8) cand.push({ t: snap(sec.start), w: 2 });
    for (const d of map.drops) if (d > start + 4 && d < end - 8) cand.push({ t: snap(d), w: 4 });
    const minGap = 18 / (pk * pk);
    const want = Math.max(1, Math.round((tr.duration / 60) * 2 * pk * pk));
    cand.sort((a, b) => b.w - a.w || a.t - b.t);
    for (const c of cand) {
      if (out.times.length >= want) break;
      if (out.times.every((t) => Math.abs(t - c.t) >= minGap)) out.times.push(c.t);
    }
    out.times.sort((a, b) => a - b);
    log("relic-planets", { track: tr.number, times: out.times.map((t) => Math.round(t - start)) });
    return out;
  }

  function resize() {
    if (!st || !world) return;
    st.size(app.view);
    world.camera.aspect = app.view.width / Math.max(1, app.view.height);
    world.camera.updateProjectionMatrix();
    world.sky.resize();
  }

  function frame(L) {
    if (!ready || !alive) return;
    const { THREE, u, camera, holder, mat, key } = world;
    const dt = app.frameDt;
    const sec = Math.min(0.1, dt / 60);
    const paused = app.audio.el.paused;
    const intro = paused && !!app.intro;
    const held = paused && !intro;
    wake += ((held ? 0 : 1) - wake) * Math.min(1, (held ? 0.05 : 0.035) * dt);
    const rest = Math.max(app.rest, 1 - wake);
    const live = 1 - rest;
    driveLook(look, app.lookUser, L, { dynamic: app.lookDynamic, rest, punch: Math.max(0, beat.thump), variant: "relic" });
    const user = look;
    const motion = Math.max(0.2, Math.min(1.8, user.motion || 1));
    clock += sec;
    beat.update(L, sec, rest);
    accents.update(dt, !paused || intro, rest * 0.7);
    flavour.blend(Math.min(1, 0.06 * dt));
    choose(L, sec, rest, intro);
    // the end of "Beyond Third Spring" (its clip only): when the planet rises and the relic strikes it
    {
      const ti = app.tracks.current;
      const onClip = clipProgress(app, "relic-v2", "track") != null;
      const key2 = `${ti}:${onClip}:${!!app.music.map}`;
      if (key2 !== crashKey) {
        crashKey = key2;
        crashAt = onClip && app.tracks.list[ti] ? crashTimes(app, app.tracks.list[ti]) : null;
      }
    }
    const heard = app.audio.audibleTime();
    const ending = !!crashAt && heard >= crashAt.appear - 4 && heard < crashAt.end + 0.5;
    const struck = ending ? Math.max(0, Math.min(1, (heard - crashAt.impact) / 0.35)) : 0; // the flight stopped dead
    const t = blend * blend * (3 - 2 * blend);
    u.uT.value = t;
    for (let b = 0; b < 24; b += 1) u.uBands.value[b] = accents.values[b] * (0.2 + 0.8 * live);
    u.uPop.value = (0.06 + 0.08 * beat.energy) * motion;
    u.uPump.value = beat.thump * 0.05 * motion;

    // the turn: a tumble round the core about an axis that changes every four bars, so it spins one way,
    // then another; each kick pushes it round and it settles before the next (Spin scales it). In a
    // breakdown it floats round slowly on the pads
    const spin = user.spin ?? 0.08;
    if (!turn.axis) {
      turn.axis = new THREE.Vector3(0.2, 1, 0.1).normalize();
      turn.goal = turn.axis.clone();
      turn.dq = new THREE.Quaternion();
      holder.quaternion.setFromEuler(new THREE.Euler(0.3, 0, 0));
    }
    if (L.beat && live > 0.5 && beat.kicks % 16 === 0) {
      // a new axis, well away from the old one, and the way round chosen afresh
      const v = new THREE.Vector3();
      do v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
      while (v.lengthSq() > 1 || v.lengthSq() < 0.1 || Math.abs(v.clone().normalize().dot(turn.axis)) > 0.6);
      turn.goal.copy(v.normalize());
    }
    turn.axis.lerp(turn.goal, Math.min(1, sec * 1.6)).normalize();
    if (beat.drop) storm = 1;
    storm = Math.max(0, storm - sec * 0.7);
    const kickless = (L.sinceKick == null ? 9 : L.sinceKick) > 1.5;
    if (L.beat && live > 0.5) turn.w += (1.3 + Math.random() * 0.3) * (0.35 + 0.65 * beat.energy) * motion * (0.6 + spin * 2);
    turn.w *= Math.exp(-sec * 5);
    const drift = held ? 0.06 : kickless ? 0.1 + 0.25 * (L.pad || 0) : 0.02;
    turn.dq.setFromAxisAngle(turn.axis, (turn.w + drift + spin * 0.3) * sec);
    holder.quaternion.premultiply(turn.dq).normalize();
    // size breathes with the music: small and close in the calm, swelling as it builds, a kick at a time
    // (pulled back: its largest is what used to be its smallest while playing, and it breathes out from there)
    scale += ((held ? 0.44 : intro ? 0.5 : 0.52 + 0.26 * beat.energy * beat.energy) - scale) * Math.min(1, sec * 1.2);
    // the Zoom slider's middle is what used to be its farthest out (0.55); the slider moves around that
    spring(size, Math.max(0.25, Math.min(1.2, (user.zoom || 1) * 0.55)), 5, sec);
    const zoom = size.x;
    holder.scale.setScalar(scale * zoom * 1.6 * (1 + Math.max(0, beat.thump) * 0.06 * live * motion));
    u.uSize.value = 0.014 * Math.max(0.5, Math.min(1.5, user.facets || 1));

    // colour, after the "Oasis of Memorys" cover: black chrome with silver highlights, a cyan-white glow
    // round it, electric blue light behind. Color 0 is the grey metal in grey space; past 1 it deepens
    const col = Math.max(0, Math.min(2, user.color ?? 1));
    const ck = Math.min(1, col);
    const sat = 1 + Math.max(0, col - 1) * 0.6;
    const tint = (r, g, b, grey) => [grey + (r - grey) * ck * sat, grey + (g - grey) * ck * sat, grey + (b - grey) * ck * sat].map((v) => Math.max(0, v));
    u.uGlowA.value.setRGB(1, 1, 1);
    u.uGlowB.value.setRGB(0.72, 0.74, 0.78);
    world.space.inkA.setRGB(...tint(0.03, 0.09, 0.5, 0.05));
    world.space.inkB.setRGB(...tint(0.0, 0.015, 0.12, 0.022));
    world.rim.color.setRGB(...tint(0.55, 0.85, 1, 1));
    world.hemi.color.setRGB(...tint(0.12, 0.2, 0.5, 0.3));
    for (let i = 0; i < 5; i += 1) world.wu.uInks.value[i].setRGB(...tint(WARP_INKS[i][0], WARP_INKS[i][1], WARP_INKS[i][2], 0.75));
    // the skin: Chrome 0 pale grey metal, 1 the cover's black chrome, 2 a black mirror
    const chrome = Math.max(0, Math.min(2, user.chrome ?? 1));
    const g = 0.72 - 0.52 * Math.min(1, chrome) - 0.12 * Math.max(0, chrome - 1);
    mat.color.setRGB(g, g, g * 1.02);
    mat.roughness = 0.36 - 0.14 * Math.min(1, chrome) - 0.12 * Math.max(0, chrome - 1);
    mat.metalness = 0.78 + 0.12 * Math.min(1, chrome) + 0.08 * Math.max(0, chrome - 1);
    mat.clearcoat = 0.5 + 0.3 * Math.min(1, chrome) + 0.2 * Math.max(0, chrome - 1);
    mat.envMapIntensity = 1.1 + 0.2 * Math.min(1, chrome) + 0.5 * Math.max(0, chrome - 1);
    const glow = Math.max(0.4, Math.min(1.8, user.glow || 1));
    key.intensity = (2.2 + 0.5 * live) * glow;
    world.rim.intensity = (0.8 + 0.6 * live) * glow;
    // the studio's reflections turn on each kick and settle, so the bright and dark bands sweep over the
    // skin with the beat; the key light walks round once every few bars
    envTurnV = 0.04 + 0.1 * live * beat.energy;
    envTurn += (envTurnV + 0.05) * sec;
    world.scene.environmentRotation.set(0.3 * Math.sin(envTurn * 0.37), envTurn, 0);
    world.scene.environmentIntensity = (0.75 + 0.3 * live) * glow;
    const ka = clock * 0.11;
    key.position.set(-3 * Math.cos(ka) + 2 * Math.sin(ka), 4, 4 * Math.cos(ka * 0.7));

    // the light inside and the glow wave: both from the kick, frame-exact
    if (L.beat && live > 0.5) waveAge = 0;
    waveAge += sec;
    const waveR = waveAge * 2.2;
    u.uWaveR.value = waveR;
    u.uWaveE.value = 0;
    core += ((0.25 + 0.5 * beat.energy) * live + (held ? 0.18 : intro ? 0.3 : 0) - core) * Math.min(1, sec * 2);
    // the core swells with each kick and settles (no flash): it burns brighter as the music builds
    coreSwell += (Math.max(0, beat.thump) - coreSwell) * Math.min(1, sec * (beat.thump > coreSwell ? 14 : 3));
    const coreK = Math.max(0, Math.min(2, user.core ?? 1));
    u.uCore.value = (core * 1.3 + coreSwell * 0.6 * live) * glow * coreK;
    u.uLive.value = 0.3 + 0.7 * live;
    world.inner.color.setRGB(1, 0.16, 0.05);
    world.inner.intensity = ((2.2 + 2.2 * coreSwell + 1.6 * beat.energy) * live * glow + (held ? 1.2 : 0)) * coreK;
    world.coreGlow.scale.setScalar((0.16 + 0.04 * beat.energy * live + 0.05 * coreSwell * live + (held ? 0.02 : 0)) * glow * (0.4 + 0.6 * coreK));
    world.coreGlow.material.opacity = Math.min(1, 0.5 + 0.2 * live + 0.2 * coreSwell) * Math.min(1, coreK * 1.5);
    world.coreGlow.visible = coreK > 0.02;

    // the flight through space (paced by the tempo, see above); a drift
    // when paused
    // the flight: its speed is the tempo (a 145 bpm track flies faster than a 135), steady between kicks;
    // a breakdown coasts, a drop jumps; the heading swings every four bars, quickly, the relic banking into
    // the turn
    const bpm = Math.max(90, Math.min(180, 60 / Math.max(0.25, L.beatLen || 0.43)));
    const tempo = (bpm / 140) ** 2;
    const flightGoal = held ? 0.15 : intro ? 0.3 : (kickless ? 0.45 : 1) * (0.7 + 1.1 * tempo) * 4.4 + 5 * storm;
    flight += (flightGoal - flight) * Math.min(1, sec * 1.1);
    flight *= 1 - struck;
    // one speed for everything in flight: the dust, the streaks and (each at its own pace) the planets
    travel += sec * flight * 3;
    const hd = turn.head;
    if (L.beat && live > 0.5 && beat.kicks % 16 === 8) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.08 + Math.random() * 0.12;
      hd.gx = Math.cos(a) * r;
      hd.gy = Math.sin(a) * r * 0.7;
    }
    if (held || intro || ending) {
      hd.gx *= ending ? 0.9 : 0.98; // the end: straight on at the planet
      hd.gy *= ending ? 0.9 : 0.98;
    }
    const hx0 = hd.x;
    hd.x += (hd.gx + 0.03 * Math.sin(clock * 0.42) - hd.x) * Math.min(1, sec * 1.0);
    hd.y += (hd.gy + 0.02 * Math.sin(clock * 0.34 + 1) - hd.y) * Math.min(1, sec * 1.0);
    spring(turn.bank, Math.max(-0.25, Math.min(0.25, ((hd.x - hx0) / Math.max(1e-3, sec)) * 1.6)), 4.5, sec);
    // the streaks all run from the vanishing point straight behind the core; it only leans a little with
    // the heading
    world.warp.rotation.set(hd.y * 0.2, hd.x * 0.2, 0);
    world.space.group.rotation.set(hd.y * 0.6, hd.x * 0.6, 0);
    // a planet comes up out of the distance on the kick that starts a phrase (or after a long breakdown),
    // one at a time, and passes by at the speed of the flight
    world.sincePlanet += sec * live;
    const pk = Math.max(0, Math.min(2, user.planets ?? 1));
    const room = pk > 1.5 ? 3 : pk > 0.9 ? 2 : 1;
    const now = app.audio.audibleTime();
    const ti = app.tracks.current;
    if (!plan || plan.index !== ti || Math.abs(plan.pk - pk) > 0.15) plan = planPlanets(ti, pk);
    if (plan) {
      // a seek: start from the next planned fly-in after now
      if (plan.last == null || now < plan.last - 0.5 || now > plan.last + 2) {
        const i = plan.times.findIndex((t) => t > now - 0.05);
        plan.next = i < 0 ? plan.times.length : i;
      }
      plan.last = now;
      while (plan.next < plan.times.length && plan.times[plan.next] <= now) {
        const clear = !crashAt || plan.times[plan.next] < crashAt.appear - 6; // none in the way of the end
        if (clear && now - plan.times[plan.next] < 0.5 && live > 0.5 && world.planets.active < room && world.planets.launch()) world.sincePlanet = 0;
        plan.next += 1;
      }
    } else if (pk > 0.02 && live > 0.5 && L.beat && world.sincePlanet > 27 / (pk * pk) && world.planets.active < room) {
      // no music map (yet): one now and then on a kick
      if (world.planets.launch()) world.sincePlanet = 0;
    }
    world.planets.update(sec * flight * 1.6, sec); // they pass a little slower than the dust, so each is seen
    if (!world.sky.started) {
      world.sky.started = true;
      world.sky.next();
    }
    // the end: the black planet, the strike and the glide (the camera, the sky and the core follow it)
    const camBase = world.camBase || (world.camBase = new THREE.Vector3());
    camBase.set(Math.sin(clock * 0.06) * 0.25 * crashWob, Math.sin(clock * 0.045) * 0.15 * crashWob, 4.6 - beat.thump * 0.1 * motion * crashWob);
    world.crashCore.setRGB(1, 0.2, 0.06).multiplyScalar(0.3 * world.inner.intensity);
    const cr = world.crash.step(world.scene, heard, ending ? crashAt : null, camBase, world.crashCore, Math.max(0, Math.min(1, beat.thump)));
    crashWob = cr.wobble;
    world.coreGlow.material.opacity *= cr.core;
    const skyNow = world.skyNow || (world.skyNow = {});
    Object.assign(skyNow, { shiftX: hd.x * 0.035, shiftY: -hd.y * 0.035 - cr.up1 * 0.03, turn: turn.bank.x * 0.25, bright: 0.85 + 0.15 * glow });
    world.sky.update({ sec, travel: sec * flight, ...skyNow });
    // looking up: one of the stars begins to brighten. It is the next track's Portal, coming down
    world.upLast = cr.up1 > 0.5;
    if (cr.on) {
      if (!world.fall) {
        world.fall = createFallingStar(THREE);
        world.scene.add(world.fall.mesh);
        import("./portal-v2.js").catch(() => {}); // ready before the cut
      }
      world.fall.update((heard - crashAt.end) / FALL, camera.aspect, Math.max(0, Math.min(1, beat.thump)), clock);
    } else if (world.fall) world.fall.mesh.visible = false;
    world.stars.u.uPx.value = app.view.dpr || 1;
    world.stars.u.uBright.value = (0.55 + 0.25 * glow) * (1 - cr.up1);
    world.space.update({ travel, px: (st.renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360))) * 0.009, bright: (0.55 + 0.25 * beat.energy) * (1 - cr.up1) * (1 - 0.5 * cr.stop), nebula: (0.8 + 0.5 * live * beat.energy) * (0.6 + 0.4 * glow) * (0.5 + 0.5 * ck) * (1 - cr.up1), stretch: storm * 0.6 });
    // the warp: a slow drift in the calm and the breakdowns, streaming faster as it builds, every kick a
    // the warp: one even stream of light paced by the tempo, a jump on a drop (the Warp slider scales it)
    const warpK = Math.max(0, Math.min(2, user.warp ?? 1));
    const wGoal = held ? 0.25 : intro ? 0.5 : (kickless ? 0.4 : 1) * (2.5 + 5.5 * tempo) * 2.2 * (0.6 + 0.4 * motion) + 24 * storm;
    warpSpeed += (wGoal - warpSpeed) * Math.min(1, sec * 0.8);
    const wu = world.wu;
    // the streaks ride with the dust; their trails are as long as the speed (a short exposure)
    wu.uTravel.value = travel;
    wu.uLen.value = (0.45 + 0.22 * flight * 3) * (0.5 + 0.5 * warpK);
    wu.uGain.value = (0.3 + 0.12 * live) * Math.min(1.5, warpK) * (0.6 + 0.4 * glow) * (1 - cr.stop);
    wu.uWidth.value = 1.1 * (app.view.dpr || 1);
    wu.uRes.value.set(st.renderer.domElement.width, st.renderer.domElement.height);
    world.warp.visible = warpK > 0.01;
    // the halo follows the relic's size, swells with the kick, tinted with the palette
    const hs = holder.scale.x * 1.35;
    world.halo.scale.setScalar(hs * 1.5);
    world.halo.material.color.setRGB(...tint(0.55, 0.75, 1, 0.7));
    world.halo.material.opacity = (0.1 + 0.06 * live * beat.energy) * (0.6 + 0.4 * glow) * cr.core;

    const aspect = camera.aspect;
    camera.fov = aspect < 1 ? (2 * Math.atan(Math.tan((32 * Math.PI) / 360) / Math.max(0.5, aspect)) * 180) / Math.PI : 32;
    camera.updateProjectionMatrix();
    // the antennae breathe: out and in once a bar (a smooth clock at the bar's rate), thrown further out by
    // the kick; drawn in when paused
    world.breath += (sec / (4 * Math.max(0.25, L.beatLen || 0.43))) * (0.15 + 0.85 * live);
    const inhale = 0.5 - 0.5 * Math.cos(world.breath * Math.PI * 2);
    world.su.uSpineL.value = (0.04 + 0.1 * inhale * live + 0.012 * coreSwell * live * motion) * (0.6 + 0.4 * Math.min(1.5, user.warp ?? 1));
    world.su.uSpineW.value = 1.0 * (app.view.dpr || 1);
    world.su.uSpineR.value = Math.max(0.05, (world.aA.rmax || 0.5) * (1 - u.uT.value) + (world.aB.rmax || 0.5) * u.uT.value);
    world.su.uSpineRes.value.set(st.renderer.domElement.width, st.renderer.domElement.height);
    world.su.uSpineTip.value.setRGB(1, 0.22, 0.08).multiplyScalar(0.7 + 0.25 * coreSwell * live);
    // the pilot: tiny, a shadow inside the core's fire, banking into the turns; the glass ball round him
    world.pilot.scale.setScalar(holder.scale.x * 0.052);
    world.pilot.position.set(0, -0.004 * holder.scale.x, 0);
    world.pilot.rotation.set(0, 0, -turn.bank.x * 1.2);
    for (const b of world.ball) {
      b.scale.setScalar(holder.scale.x * 0.1);
      b.material.uniforms.uGain.value = (0.55 + 0.25 * live) * Math.min(1.4, glow) * cr.core;
    }
    world.ball[0].material.uniforms.uInner.value.setRGB(1, 0.25, 0.1).multiplyScalar(0.5 + 0.8 * Math.min(1.5, u.uCore.value));
    if (cr.on && cr.rise > 0) {
      // after the strike: the glide over the crater and the look up
      camera.position.copy(cr.pos);
      camera.up.copy(cr.up);
      camera.lookAt(cr.target);
    } else {
      camera.position.copy(camBase);
      camera.up.set(Math.sin(turn.bank.x * crashWob), Math.cos(turn.bank.x * crashWob), 0);
      camera.lookAt(0, 0, 0);
    }
    st.renderer.toneMapping = THREE.NeutralToneMapping;
    st.renderer.toneMappingExposure = 1;
    st.renderer.shadowMap.enabled = true;
    st.renderer.render(world.scene, camera);
  }

  return {
    look,
    frame,
    resize,
    play() {},
    track(index, first) {
      flavour.setTrack(app.tracks.list[index], index, first);
      // a new track, a new region of the sky, crossfaded in
      if (!first && world && world.sky.started && !world.upLast) world.sky.next();
    },
    key() {
      return null;
    },
    dispose() {
      alive = false;
      if (st) st.show(false);
      if (world) {
        if (world.upLast) { // kept for Portal, which comes next
          world.scene.remove(world.sky.mesh);
          if (handoff.sky) handoff.sky.dispose();
          Object.assign(handoff, world.skyNow, { sky: world.sky });
        } else world.sky.dispose();
        freeScene(world.scene);
        world.envRT.dispose();
      }
      world = null;
      ready = false;
    },
  };
}
