// Relic V2: the relic as a real lit sculpture. Its shapes come from relic-shapes.js as in Relic (six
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
import { createAccents } from "../core/accents.js";
import { createFlavour } from "../gfx/flavour.js";
import { pointNet } from "../core/sigil.js";
import { createShapePool, makeGenome, makeShape, pickFamily } from "./relic-shapes.js";
import { createSpace, createRays } from "../gfx/space.js";
import { driveLook } from "../core/drive.js";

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

const BEAMS = 14;
const BEAM_VS = /* glsl */ `
attribute vec3 aDir;
attribute vec3 aCorner; // along (0 core, 1 tip), side (-1, 1), beam index
uniform float uEnv[${BEAMS}];
uniform float uLen[${BEAMS}];
uniform float uWidth;
uniform vec2 uView;
varying float vSide;
varying float vAlong;
varying float vI;
void main() {
  int i = int(aCorner.z);
  vec4 a = projectionMatrix * modelViewMatrix * vec4(aDir * 0.03, 1.0);
  vec4 b = projectionMatrix * modelViewMatrix * vec4(aDir * uLen[i], 1.0);
  // a beam toward the camera stops short of it
  if (b.w < 0.3) b = mix(a, b, (a.w - 0.3) / max(a.w - b.w, 1e-3));
  vec2 sa = a.xy / a.w;
  vec2 sb = b.xy / b.w;
  vec2 d = (sb - sa) * uView;
  d = length(d) > 1e-4 ? normalize(d) : vec2(1.0, 0.0);
  vec2 n = vec2(-d.y, d.x);
  vec4 p = mix(a, b, aCorner.x);
  float w = uWidth * (1.0 - 0.6 * aCorner.x);
  p.xy += n * aCorner.y * w / uView * 2.0 * p.w;
  vSide = aCorner.y * w / max(uWidth * 0.09, 1e-3); // in core half-widths
  vAlong = aCorner.x;
  vI = uEnv[i];
  gl_Position = p;
}`;
const BEAM_FS = /* glsl */ `
varying float vSide;
varying float vAlong;
varying float vI;
void main() {
  if (vI < 0.002) discard;
  float x = abs(vSide);
  float core = clamp(1.4 - x, 0.0, 1.0);
  float halo = exp(-x * 0.45) * 0.28;
  float along = pow(1.0 - vAlong, 0.7) * smoothstep(0.0, 0.04, vAlong);
  float v = (core + halo) * along * vI;
  gl_FragColor = vec4(vec3(v), 1.0);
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
  const turn = { yaw: 0, pitch: 0.3, roll: 0, vy: 0, vp: 0, vr: 0 };
  let travel = 0; // distance flown through space
  let flight = 0.4; // its speed
  let waveAge = 9; // the glow wave from the core, since the last kick
  let core = 0;
  let lastFrac = 0;
  let storm = 0;
  let scale = 0.6;
  const look = { glow: 1, pixel: 1, zoom: 1, spin: 0.08, folds: 0, trail: 0, motion: 1, morph: 1, color: 1, depth: 1 };
  const beamEnv = new Float32Array(BEAMS);
  const beamLen = new Float32Array(BEAMS).fill(2);
  let envTurn = 0;
  let envTurnV = 0;
  let size = { x: 0.8, v: 0 };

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
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xb4b4b8, roughness: 0.34, metalness: 0.78, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 1.1 });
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
          float wave = uWaveE * exp(-pow((vRelicR - uWaveR) / 0.035, 2.0));
          float core = uCore * smoothstep(0.2, 0.0, vRelicR);
          float hit = pow(vRelicAcc, 3.0) * 0.45 * uLive;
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
    // the light inside, flaring on the kick; it lights the inner faces, which show between the crystals
    const inner = new THREE.PointLight(0xffffff, 0, 0, 0);
    holder.add(inner);
    const space = createSpace(THREE);
    scene.add(space.group);
    const rays = createRays(THREE, 240);
    holder.add(rays.mesh);
    // the studio the metal reflects: black, with a few soft white panels (rendered once)
    const envScene = new THREE.Scene();
    const panelMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    for (const [x, y, z, w, h, k] of [[0, 6, 2, 9, 2.2, 1], [-7, 1, 3, 2, 7, 0.7], [7, -1, -2, 1.4, 6, 0.55], [0, -6, -3, 6, 1.2, 0.35], [3, 2, -7, 3, 3, 0.45]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), panelMat.clone());
      m.material.color.setScalar(k * 3);
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      envScene.add(m);
    }
    const pmrem = new THREE.PMREMGenerator(st.renderer);
    const envRT = pmrem.fromScene(envScene, 0.035);
    pmrem.dispose();
    freeScene(envScene);
    scene.environment = envRT.texture;
    // beams: long thin white beams from the core, strobing with the beat like a ship's lights
    const bPos = new Float32Array(BEAMS * 4 * 3);
    const bDir = new Float32Array(BEAMS * 4 * 3);
    const bCorner = new Float32Array(BEAMS * 4 * 3);
    const bIdx = [];
    for (let i = 0; i < BEAMS; i += 1) {
      const zz = 1 - (2 * (i + 0.5)) / BEAMS;
      const rr = Math.sqrt(1 - zz * zz);
      const ph = i * 2.399963;
      const d = [Math.cos(ph) * rr, Math.sin(ph) * rr, zz];
      for (let c = 0; c < 4; c += 1) {
        const o = (i * 4 + c) * 3;
        bDir.set(d, o);
        bCorner.set([c >> 1, c & 1 ? 1 : -1, i], o);
      }
      const q = i * 4;
      bIdx.push(q, q + 1, q + 3, q, q + 3, q + 2);
    }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute("position", new THREE.BufferAttribute(bPos, 3));
    bGeo.setAttribute("aDir", new THREE.BufferAttribute(bDir, 3));
    bGeo.setAttribute("aCorner", new THREE.BufferAttribute(bCorner, 3));
    bGeo.setIndex(bIdx);
    const beamU = { uEnv: { value: beamEnv }, uLen: { value: beamLen }, uWidth: { value: 14 }, uView: { value: new THREE.Vector2(1, 1) } };
    const beams = new THREE.Mesh(bGeo, new THREE.ShaderMaterial({ vertexShader: BEAM_VS, fragmentShader: BEAM_FS, uniforms: beamU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }));
    beams.frustumCulled = false;
    beams.renderOrder = 6;
    holder.add(beams);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
    world = { THREE, scene, camera, mesh, holder, mat, key, rim, hemi, inner, space, rays, beams, beamU, envRT, u, aA, aB, n, glowA: new THREE.Color(), glowB: new THREE.Color(), tmp: new THREE.Color() };
    upload(aA, shapeA);
    upload(aB, shapeB);
    if (window.xylon) window.xylon.relicV2 = world;
    resize();
    st.show(true);
    ready = true;
  });

  function upload(attr, shape) {
    const a = attr.array;
    for (let i = 0; i < shape.x.length; i += 1) {
      a[i * 3] = shape.x[i];
      a[i * 3 + 1] = -shape.y[i];
      a[i * 3 + 2] = shape.z[i];
    }
    attr.needsUpdate = true;
  }

  // a new shape: bake the half-done morph into A so the new one starts from what is on screen
  function arrive(next, sec) {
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
    arrive(next, drop ? beatLen : Math.min(1.4, beatLen * (heat > 0.6 ? 1.5 : 2.5)));
    hold = 1.5 + (1 - heat) * 1.7;
  }

  function resize() {
    if (!st || !world) return;
    st.size(app.view);
    world.camera.aspect = app.view.width / Math.max(1, app.view.height);
    world.camera.updateProjectionMatrix();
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
    const t = blend * blend * (3 - 2 * blend);
    u.uT.value = t;
    for (let b = 0; b < 24; b += 1) u.uBands.value[b] = accents.values[b] * (0.2 + 0.8 * live);
    u.uPop.value = (0.06 + 0.08 * beat.energy) * motion;
    u.uPump.value = beat.thump * 0.05 * motion;

    // the turn: yaw, pitch and roll, each kicked on the beat and easing between (Spin scales it)
    const spin = user.spin ?? 0.08;
    if (L.beat && live > 0.5) {
      const k = (0.25 + 0.75 * beat.energy) * motion;
      turn.vy += (0.5 + Math.random() * 0.4) * k;
      turn.vp += (Math.random() - 0.5) * 0.5 * k;
      turn.vr += (Math.random() - 0.5) * 0.35 * k;
    }
    const damp = Math.exp(-sec * 2.2);
    turn.vy *= damp;
    turn.vp *= damp;
    turn.vr *= damp;
    turn.yaw += (turn.vy + 0.08 + spin * 0.6) * sec * (held ? 0.4 : 1);
    turn.pitch += turn.vp * sec + (0.3 - turn.pitch) * sec * 0.3;
    turn.roll += turn.vr * sec - turn.roll * sec * 0.3;
    holder.rotation.set(turn.pitch, turn.yaw, turn.roll);
    // size breathes with the music: small and close in the calm, swelling as it builds, a kick at a time
    scale += ((held ? 0.62 : intro ? 0.72 : 0.78 + 0.32 * beat.energy * beat.energy) - scale) * Math.min(1, sec * 1.2);
    spring(size, Math.max(0.5, Math.min(1.6, user.zoom || 1)), 5, sec);
    const zoom = size.x;
    holder.scale.setScalar(scale * zoom * 1.6 * (1 + Math.max(0, beat.thump) * 0.035 * live * motion));

    // colour: none. Grey metal, white light, black and grey space
    u.uGlowA.value.setRGB(1, 1, 1);
    u.uGlowB.value.setRGB(0.72, 0.74, 0.78);
    world.rays.inkA.setRGB(1, 1, 1);
    world.rays.inkB.setRGB(0.8, 0.82, 0.86);
    world.space.inkA.setRGB(0.05, 0.05, 0.055);
    world.space.inkB.setRGB(0.022, 0.022, 0.026);
    world.rim.color.setRGB(1, 1, 1);
    world.hemi.color.setRGB(0.3, 0.3, 0.33);
    mat.color.setRGB(0.7, 0.7, 0.72);
    const glow = Math.max(0.4, Math.min(1.8, user.glow || 1));
    key.intensity = (2.2 + 0.5 * live) * glow;
    world.rim.intensity = (0.8 + 0.6 * live + Math.max(0, beat.thump) * 1.4) * glow;
    // the studio's reflections turn on each kick and settle, so the bright and dark bands sweep over the
    // skin with the beat; the key light walks round once every few bars
    if (L.beat && live > 0.5) envTurnV += (0.5 + 0.7 * beat.energy) * motion;
    envTurnV *= Math.exp(-sec * 3);
    envTurn += (envTurnV + 0.05) * sec;
    world.scene.environmentRotation.set(0.3 * Math.sin(envTurn * 0.37), envTurn, 0);
    world.scene.environmentIntensity = (0.75 + 0.35 * live + 0.25 * Math.max(0, beat.thump) * live) * glow;
    const ka = clock * 0.11;
    key.position.set(-3 * Math.cos(ka) + 2 * Math.sin(ka), 4, 4 * Math.cos(ka * 0.7));

    // the light inside and the glow wave: both from the kick, frame-exact
    if (L.beat && live > 0.5) waveAge = 0;
    waveAge += sec;
    const waveR = waveAge * 2.2;
    u.uWaveR.value = waveR;
    u.uWaveE.value = Math.exp(-waveAge * 3) * beat.amp * live * (0.5 + 0.6 * beat.energy) * glow;
    core += ((0.25 + 0.5 * beat.energy) * live + (held ? 0.18 : intro ? 0.3 : 0) - core) * Math.min(1, sec * 2);
    u.uCore.value = (core + beat.thump * 0.9 * live) * glow;
    u.uLive.value = 0.3 + 0.7 * live;
    world.inner.color.setRGB(1, 1, 1);
    world.inner.intensity = (0.4 + 2.2 * Math.max(0, beat.thump) + 0.8 * beat.energy) * live * glow + (held ? 0.25 : 0);

    // beams: a ship's lights. On every kick a few long thin white beams strobe out of the core, a new set
    // each kick so the light walks round; more of them as it builds, on the off-beats too at the peaks,
    // all of them flaring on a drop. Only the biggest hits splash a few white sparks.
    const rays = world.rays;
    if (beat.drop) storm = 1;
    storm = Math.max(0, storm - sec * 0.7);
    const heat = beat.energy;
    for (let i = 0; i < BEAMS; i += 1) beamEnv[i] *= Math.exp(-sec / (0.05 + 0.1 * (1 - heat) + 0.25 * storm));
    const flash = (count, strength, offset) => {
      for (let j = 0; j < count; j += 1) {
        const i = (offset + j * Math.floor(BEAMS / Math.max(1, count))) % BEAMS;
        beamEnv[i] = Math.max(beamEnv[i], strength);
        beamLen[i] = 1.1 + 1.1 * Math.random() * (0.5 + heat);
      }
    };
    if (live > 0.5) {
      if (L.beat) {
        flash(Math.round(2 + 5 * heat * heat + 7 * storm), (0.55 + 0.6 * beat.amp) * glow, beat.kicks * 3);
        if (beat.amp > 0.92 && heat > 0.55) rays.spawn(Math.round((3 + 6 * heat) * motion), { speed: 2.2, length: 0.12, strength: 0.6 * glow, jets: 0, spread: 0.6 });
      }
      const frac = beat.frac;
      if (lastFrac < 0.5 && frac >= 0.5 && beat.on > 0.5 && heat > 0.6 && (L.hats || 0) > 0.4) flash(2, 0.4 * glow, beat.kicks * 5 + 1);
      lastFrac = frac;
      if (beat.drop) {
        flash(BEAMS, 1.3 * glow, 0);
        rays.spawn(Math.round(24 * motion), { speed: 2.6, length: 0.16, strength: 0.8 * glow, jets: 0, spread: 0.8 });
      }
    } else if (intro && L.beat) {
      flash(2, 0.35, beat.kicks * 3);
    }
    world.beamU.uWidth.value = 13 * app.view.dpr;
    world.beamU.uView.value.set(st.renderer.domElement.width, st.renderer.domElement.height);
    rays.uniforms.uDecay.value = 7 - 1.5 * beat.energy;
    rays.uniforms.uWidth.value = 1.5 * app.view.dpr;
    rays.uniforms.uGain.value = 1.3;
    rays.update(sec * (held ? 0.25 : 1), { w: st.renderer.domElement.width, h: st.renderer.domElement.height });

    // the flight through space: faster with the energy, a surge on each kick, a rush on a drop; a drift
    // when paused
    const flightGoal = held ? 0.15 : intro ? 0.3 : 0.5 + 2.2 * beat.energy * beat.energy + 3 * storm;
    flight += (flightGoal - flight) * Math.min(1, sec * 1.2);
    travel += sec * (flight + Math.max(0, beat.thump) * 2.4 * live * motion);
    world.space.update({ travel, px: (st.renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360))) * 0.009, bright: 0.55 + 0.25 * beat.energy, nebula: 0.45 * (0.6 + 0.4 * glow), stretch: storm * 0.6 });

    const aspect = camera.aspect;
    camera.fov = aspect < 1 ? (2 * Math.atan(Math.tan((32 * Math.PI) / 360) / Math.max(0.5, aspect)) * 180) / Math.PI : 32;
    camera.updateProjectionMatrix();
    camera.position.set(Math.sin(clock * 0.06) * 0.25, Math.sin(clock * 0.045) * 0.15, 4.6 - beat.thump * 0.1 * motion);
    camera.lookAt(0, 0, 0);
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
    },
    key() {
      return null;
    },
    dispose() {
      alive = false;
      if (st) st.show(false);
      if (world) {
        freeScene(world.scene);
        world.envRT.dispose();
      }
      world = null;
      ready = false;
    },
  };
}
