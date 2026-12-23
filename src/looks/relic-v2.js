// Relic V2: the relic as a real lit sculpture. Its shapes come from relic-shapes.js as in Relic (six
// families with random proportions; a new one lands on a kick every 1.5-3.2 s, sooner when intense, at
// once on a new section or drop; always the candidate closest to the shape on screen, so every morph goes
// similar to similar). Each sigil point is a small crystal placed on the GPU, morphing from shape to shape;
// a key light casts the object's own shadows across it, a rim light draws its edge, and it turns in 3D
// with yaw, pitch and roll kicked by the beat. Each crystal listens to its band (sub at the core, air at the
// rim): the form puffs out where its band hits, and the kick pumps it. Colour is the house's near
// monochrome (Color brings in the track's ink). Pause: it drifts slowly into close neighbours, turning.

import { threeStage, createBeat, freeScene } from "../gfx/three-stage.js";
import { createAccents } from "../core/accents.js";
import { createFlavour } from "../gfx/flavour.js";
import { pointNet } from "../core/sigil.js";
import { createShapePool, makeGenome, makeShape, pickFamily } from "./relic-shapes.js";

const HEAD = /* glsl */ `
attribute vec3 aA;
attribute vec3 aB;
attribute vec2 aSeed; // radius, seed
uniform float uT, uPop, uPump, uSize;
uniform float uBands[24];
float bandAt(float t) {
  float x = clamp(t, 0.0, 1.0) * 23.0;
  int i = int(min(22.0, floor(x)));
  return mix(uBands[i], uBands[i + 1], x - float(i));
}
vec3 relicPlace(out float acc) {
  acc = bandAt(aSeed.x);
  vec3 p = mix(aA, aB, uT);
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
  let scale = 0.6;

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
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    mat.onBeforeCompile = (shader) => hook(shader, false);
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
    const rim = new THREE.DirectionalLight(0xffffff, 1.6);
    rim.position.set(3, -1, -3);
    scene.add(rim);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x101018, 0.35);
    scene.add(hemi);
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 30);
    world = { THREE, scene, camera, mesh, holder, mat, key, rim, hemi, u, aA, aB, n };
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
    const user = app.lookUser;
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
    scale += ((held ? 0.62 : intro ? 0.72 : 1) - scale) * Math.min(1, sec * 1.2);
    const zoom = Math.max(0.55, Math.min(1.45, user.zoom || 1));
    holder.scale.setScalar(scale * zoom * 1.6);

    // colour: near monochrome, the Color slider brings in the track's ink; glow lifts the light
    const hue = (((flavour.cur.hueShift || 0) / 360) % 1 + 1) % 1;
    const sat = Math.max(0, Math.min(1, (user.color ?? 0.28) * 0.9));
    mat.color.setHSL(hue, sat, 0.62);
    const glow = Math.max(0.4, Math.min(1.8, user.glow || 1));
    key.intensity = (1.8 + 1.6 * live) * glow;
    world.rim.intensity = (0.8 + 1.2 * live + beat.thump * 1.2) * glow;

    const aspect = camera.aspect;
    camera.fov = aspect < 1 ? (2 * Math.atan(Math.tan((32 * Math.PI) / 360) / Math.max(0.5, aspect)) * 180) / Math.PI : 32;
    camera.updateProjectionMatrix();
    camera.position.set(0, 0, 4.6 - beat.thump * 0.1 * motion);
    camera.lookAt(0, 0, 0);
    st.renderer.toneMapping = THREE.NeutralToneMapping;
    st.renderer.toneMappingExposure = 1;
    st.renderer.shadowMap.enabled = true;
    st.renderer.render(world.scene, camera);
  }

  return {
    look: { glow: 1, pixel: 1, zoom: 1, spin: 0.08, folds: 0, trail: 0, motion: 1, morph: 1, color: 0.28, depth: 1 },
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
      if (world) freeScene(world.scene);
      world = null;
      ready = false;
    },
  };
}
