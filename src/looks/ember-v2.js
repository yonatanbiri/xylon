// Ember V2 (sketch): Ember's compact, sharp swarm as a sculpture of glowing voxels. Solid cubes snapped
// to one grid (Ember's solid squares, in depth) take the places of its points: pulled toward a blend of
// its forms (ring = kick and bass, spiral = the lead, ribbon = the pads, burst = the hats), turned
// into six copies round the axis. The voxels burn like embers: white-hot where their band hits, through
// yellow and orange to a deep red at rest, their faces lit hot on one side and dark on the other. Each
// hit pops its own ring of voxels out a step on the grid; the turn surges on each kick. Pause: a small
// cluster smouldering.
import { threeStage, createBeat, spring, freeScene } from "../gfx/three-stage.js";
import { createAccents } from "../core/accents.js";
import { createFlavour } from "../gfx/flavour.js";
import { driveLook } from "../core/drive.js";

const BASE = 900;
const COPIES = 6;

const VS = /* glsl */ `
const float TAU = 6.2831853;
attribute vec4 aSeed; // u, v, w, extra
attribute float aCopy;
uniform float uT, uPop, uPump, uScale, uGrid, uSpin, uCopies;
uniform vec4 uW;
uniform float uBands[24];
varying vec3 vN;
varying float vHeat;
varying vec3 vLocal;
float bandAt(float t) {
  float x = clamp(t, 0.0, 1.0) * 23.0;
  int i = int(min(22.0, floor(x)));
  return mix(uBands[i], uBands[i + 1], x - float(i));
}
vec3 form(vec4 s) {
  float u = fract(s.x + uT * 0.01 * (0.4 + s.z)), v = s.y, w = s.z;
  float aR = u * TAU;
  float rR = 0.75 + 0.25 * pow(abs(cos(aR * 1.5)), 2.0);
  vec3 ring = vec3(cos(aR) * rR, sin(aR) * rR, (v - 0.5) * 0.3);
  float aS = u * TAU * 1.5 + uT * 0.4;
  vec3 spiral = vec3(cos(aS) * (0.2 + 0.7 * u), sin(aS) * (0.2 + 0.7 * u), (u - 0.5) * 1.4);
  float aB = u * TAU;
  vec3 ribbon = vec3(cos(aB) * (0.6 + 0.2 * sin(2.0 * aB + uT * 0.5)), sin(aB) * (0.6 + 0.2 * sin(2.0 * aB + uT * 0.5)), 0.5 * sin(3.0 * aB - uT * 0.6) + (v - 0.5) * 0.2);
  float zb = v * 2.0 - 1.0;
  float rb = sqrt(max(0.0, 1.0 - zb * zb));
  vec3 burst = vec3(cos(u * TAU * 5.0) * rb, sin(u * TAU * 5.0) * rb, zb) * (0.35 + 0.75 * w);
  vec4 W = uW / max(1e-3, uW.x + uW.y + uW.z + uW.w);
  return ring * W.x + spiral * W.y + ribbon * W.z + burst * W.w;
}
void main() {
  vec3 p = form(aSeed);
  float a = aCopy * TAU / uCopies + uSpin;
  float c = cos(a), sn = sin(a);
  p = vec3(c * p.x - sn * p.y, sn * p.x + c * p.y, p.z);
  float acc = bandAt(length(p) * 0.8);
  p *= 1.0 + acc * uPop + uPump;
  p *= uScale;
  // Ember's solid squares, in depth: every voxel snaps to one grid
  vec3 g = floor(p / uGrid + 0.5) * uGrid;
  vHeat = clamp(acc * 1.15 + 0.25 * (1.0 - length(p) / max(uScale, 1e-3)) + aSeed.w * 0.15, 0.0, 1.0);
  vN = normalize(normalMatrix * normal);
  vLocal = position;
  vec3 world = g + position * uGrid * 0.9;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
}`;

const FS = /* glsl */ `
uniform float uGlow, uHot, uHue;
uniform vec3 uLight;
varying vec3 vN;
varying float vHeat;
varying vec3 vLocal;
vec3 ember(float h) {
  // deep red, orange, yellow, white-hot
  vec3 c = mix(vec3(0.25, 0.01, 0.0), vec3(0.95, 0.12, 0.01), smoothstep(0.0, 0.35, h));
  c = mix(c, vec3(1.0, 0.5, 0.05), smoothstep(0.3, 0.65, h));
  c = mix(c, vec3(1.0, 0.92, 0.6), smoothstep(0.65, 0.95, h));
  return c;
}
void main() {
  vec3 n = normalize(vN);
  float lit = max(0.0, dot(n, normalize(uLight)));
  float h = clamp(vHeat + uHot, 0.0, 1.0);
  vec3 c = ember(h);
  // a hint of the track's colour in the cooler voxels
  c = mix(c, c.bgr * vec3(0.6, 0.4, 1.0), uHue * (1.0 - h) * 0.4);
  // hot on the lit faces, dark on the far ones, a black edge round each face so the grid stays sharp
  vec3 e = abs(vLocal) * 2.0;
  float edge = max(max(min(e.x, e.y), min(e.y, e.z)), min(e.x, e.z));
  float rim = 1.0 - smoothstep(0.86, 0.94, edge);
  vec3 col = c * (0.18 + 0.95 * lit) * (0.45 + 0.9 * h) * uGlow;
  col *= 0.35 + 0.65 * rim;
  gl_FragColor = vec4(col, 1.0);
}`;

export function createEmberV2(app) {
  let alive = true;
  let st = null;
  let world = null;
  const beat = createBeat();
  const accents = createAccents();
  const flavour = createFlavour({ sat: [0.86, 0.78, 0.58], satDefault: 1 });
  const fl = flavour.cur;
  const look = { glow: 1, pixel: 1, zoom: 1, spin: 1, folds: 0, trail: 1, motion: 1, morph: 1, color: 1, depth: 1 };
  const sm = { scale: { x: 0.4, v: 0 }, w: [1, 0.3, 0.3, 0.1], spin: 0, spinV: 0, orbit: 0, pitch: { x: 0.9, v: 0 }, pitchGoal: 0.9 };
  let clock = 0;
  let wake = 0;

  threeStage(app).then((stage) => {
    if (!alive || !stage) return;
    st = stage;
    const { THREE } = stage;
    const box = new THREE.BoxGeometry(1, 1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = box.index;
    geo.setAttribute("position", box.getAttribute("position"));
    geo.setAttribute("normal", box.getAttribute("normal"));
    const n = BASE * COPIES;
    const seed = new Float32Array(n * 4);
    const copy = new Float32Array(n);
    let rnd = 7654321;
    const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
    for (let b = 0; b < BASE; b += 1) {
      const s = [rand(), rand(), rand(), rand()];
      for (let c = 0; c < COPIES; c += 1) {
        seed.set(s, (b * COPIES + c) * 4);
        copy[b * COPIES + c] = c;
      }
    }
    geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4));
    geo.setAttribute("aCopy", new THREE.InstancedBufferAttribute(copy, 1));
    geo.instanceCount = n;
    const U = {
      uT: { value: 0 },
      uPop: { value: 0.1 },
      uPump: { value: 0 },
      uScale: { value: 1 },
      uGrid: { value: 0.05 },
      uSpin: { value: 0 },
      uCopies: { value: COPIES },
      uW: { value: new THREE.Vector4(1, 0.3, 0.3, 0.1) },
      uBands: { value: new Float32Array(24) },
      uGlow: { value: 1 },
      uHot: { value: 0 },
      uHue: { value: 0 },
      uLight: { value: new THREE.Vector3(0.5, 0.7, 0.6) },
    };
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, toneMapped: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    const holder = new THREE.Group();
    holder.add(mesh);
    const scene = new THREE.Scene();
    scene.add(holder);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 50);
    world = { THREE, scene, camera, holder, mesh, U };
    if (window.xylon) window.xylon.emberV2 = world;
    resize();
    st.show(true);
  });

  function resize() {
    if (!st || !world) return;
    st.size(app.view);
    world.camera.aspect = app.view.width / Math.max(1, app.view.height);
    world.camera.updateProjectionMatrix();
  }

  function frame(L) {
    if (!world || !alive) return;
    const { camera, holder, U } = world;
    const dt = app.frameDt;
    const sec = Math.min(0.1, dt / 60);
    const paused = app.audio.el.paused;
    const intro = paused && !!app.intro;
    const held = paused && !intro;
    wake += ((held ? 0 : 1) - wake) * Math.min(1, (held ? 0.05 : 0.035) * dt);
    const rest = Math.max(app.rest, 1 - wake);
    const live = 1 - rest;
    beat.update(L, sec, rest);
    accents.update(dt, !paused || intro, rest * 0.7);
    flavour.blend(Math.min(1, 0.06 * dt));
    driveLook(look, app.lookUser, L, { dynamic: app.lookDynamic, rest, punch: beat.thump, variant: "ember" });
    const motion = Math.max(0.2, Math.min(2, look.motion));
    const surge = Math.exp(-(L.sinceKick == null ? 9 : L.sinceKick) / 0.12) * beat.on;
    clock += sec * (0.15 + live * (0.5 + 1.6 * surge) * motion);

    const goals = [
      0.25 + 1.2 * Math.max(L.bass || 0, beat.thump) * (fl.ring || 1),
      0.1 + 1.3 * (L.lead || 0) * (fl.spiral || 1),
      0.1 + 1.1 * (L.pad || 0) * (fl.ribbon || 1),
      0.02 + 1.3 * Math.max(0, (L.hats || 0) - 0.25) * (fl.burst || 1),
    ];
    const morph = Math.min(2, look.morph || 1);
    for (let i = 0; i < 4; i += 1) sm.w[i] += (goals[i] * live + (i === 2 ? rest : 0) - sm.w[i]) * Math.min(1, sec * (0.8 + 1.5 * morph));
    const goal = (0.4 + live * (0.4 + 0.6 * beat.energy * beat.energy)) * (0.6 + 0.4 * (look.zoom || 1));
    spring(sm.scale, goal + beat.thump * 0.04 * live, 3, sec);
    if (L.beat && live > 0.5) sm.spinV += (0.3 + 0.4 * beat.energy) * (look.spin || 0.5) * (Math.random() < 0.8 ? 1 : -1);
    sm.spinV *= Math.exp(-sec * 2.5);
    sm.spin += (sm.spinV + 0.04 * live + 0.01) * sec;
    if (L.beat && live > 0.5 && beat.kicks % 16 === 0) sm.pitchGoal = 0.5 + Math.random() * 0.7;
    spring(sm.pitch, rest > 0.5 ? 0.8 : sm.pitchGoal, 1.0, sec);
    sm.orbit += sec * (0.03 + 0.07 * live);

    U.uT.value = clock;
    U.uW.value.set(sm.w[0], sm.w[1], sm.w[2], sm.w[3]);
    for (let b = 0; b < 24; b += 1) U.uBands.value[b] = accents.values[b] * (0.2 + 0.8 * live);
    U.uPop.value = (0.1 + 0.14 * beat.energy) * motion;
    U.uPump.value = beat.thump * 0.07 * motion;
    U.uScale.value = sm.scale.x * 1.25;
    U.uGrid.value = 0.042 * Math.max(1, Math.min(4, look.pixel || 1));
    U.uSpin.value = sm.spin;
    U.uGlow.value = (0.85 + 0.2 * live + 0.35 * beat.thump) * Math.min(1.6, look.glow || 1);
    U.uHot.value = beat.thump * 0.25 * live + (beat.drop ? 0.4 : 0) + 0.22 * rest; // it smoulders in the pause
    U.uHue.value = Math.min(1, (look.color || 1) * 0.5);
    U.uLight.value.set(Math.cos(sm.orbit * 2 + 1), Math.sin(sm.orbit * 2 + 1), 0.8);
    // the camera circles the sculpture at a three-quarter view, nudged in on each kick
    const d = 4.4 - beat.thump * 0.12 * live;
    const pitch = sm.pitch.x;
    camera.position.set(Math.cos(sm.orbit) * Math.sin(pitch) * d, Math.sin(sm.orbit) * Math.sin(pitch) * d, Math.cos(pitch) * d);
    camera.up.set(0, 0, 1);
    camera.lookAt(0, 0, 0);
    const r = st.renderer;
    r.toneMapping = world.THREE.NoToneMapping;
    r.shadowMap.enabled = false;
    r.render(world.scene, camera);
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
      if (world) freeScene(world.scene);
      world = null;
    },
  };
}
