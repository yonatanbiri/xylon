// Ember V2 (draft): one huge field of tiny voxels, a pin screen in the Electric Universe colours. Nothing
// stands on it: everything is the field. Ember's forms (ring = kick and bass, spiral = the lead, ribbon =
// the pads, burst = the hats) rise out of it as relief and morph into one another as the music moves; now
// and then a pagan object, from a library of antiquities and idols, presses up out of the same surface and
// sinks back. Kicks send rings out across the whole field, the bass rolls swells over it, every distance
// listens to its band, the hats glint. The camera hovers right above, and some phrases drops to a low angle.
import { threeStage, createBeat, spring, freeScene } from "../gfx/three-stage.js";
import { createAccents } from "../core/accents.js";
import { createFlavour } from "../gfx/flavour.js";
import { driveLook } from "../core/drive.js";
import { buildAtlas, COUNT, NAMES } from "./pagan/reliefs.js";

const FIELD = 240; // columns a side
const RIPS = 6;

const VS = /* glsl */ `
attribute vec2 aCell; // the column's cell, centred
uniform sampler2D uAtlas;
uniform float uCols, uObjA, uObjB, uObjMix, uObjOn, uObjSize, uObjH, uObjTurn;
uniform vec4 uW;
uniform float uT, uScale, uGrid, uBass, uPop, uHats, uFormH, uSpin, uFar;
uniform vec4 uRip[${RIPS}];
uniform float uBands[24];
varying vec3 vN;
varying float vHeat;
varying vec3 vLocal;
varying float vFade;
const float TAU = 6.2831853;
float bandAt(float t) {
  float x = clamp(t, 0.0, 1.0) * 23.0;
  int i = int(min(22.0, floor(x)));
  return mix(uBands[i], uBands[i + 1], x - float(i));
}
float relief(float idx, vec2 lc) {
  if (lc.x < 0.0 || lc.y < 0.0 || lc.x > 1.0 || lc.y > 1.0) return 0.0;
  vec2 cell = vec2(mod(idx, uCols), floor(idx / uCols));
  return texture2D(uAtlas, (cell + clamp(lc, 0.004, 0.996)) / uCols).r;
}
float sq(float x) { return x * x; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 q = aCell * uGrid;
  float R = length(q);
  // Ember's forms as relief, in the field's own polar frame (turning slowly)
  vec2 f = q / max(uScale, 1e-3);
  float r = length(f);
  float th = atan(f.y, f.x) + uSpin;
  float ringR = 0.75 + 0.25 * pow(abs(cos(th * 1.5)), 2.0);
  float hRing = exp(-sq((r - ringR) / 0.08));
  float u = clamp((r - 0.2) / 0.7, 0.0, 1.0);
  float dS = mod(th - u * 9.42478 - uT * 0.4 + 3.14159, TAU) - 3.14159;
  float hSpiral = exp(-sq(dS * r / 0.09)) * step(0.15, r) * step(r, 0.95);
  float ribR = 0.6 + 0.2 * sin(2.0 * th + uT * 0.5);
  float hRibbon = exp(-sq((r - ribR) / 0.07)) * (0.7 + 0.3 * sin(3.0 * th - uT * 0.6));
  float hBurst = pow(max(0.0, cos(th * 5.0)), 18.0) * smoothstep(0.3, 0.45, r) * (1.0 - smoothstep(0.9, 1.15, r));
  vec4 W = uW / max(1e-3, uW.x + uW.y + uW.z + uW.w);
  float forms = hRing * W.x + hSpiral * W.y + hRibbon * W.z + hBurst * W.w;
  forms *= 1.0 + bandAt(r * 0.8) * uPop * 4.0;
  // a pagan object pressing up out of the same surface
  float ct = cos(uObjTurn), st = sin(uObjTurn);
  vec2 lq = vec2(ct * q.x + st * q.y, -st * q.x + ct * q.y) / uObjSize + 0.5;
  float obj = mix(relief(uObjA, lq), relief(uObjB, lq), uObjMix);
  float h = mix(forms * uFormH, obj * uObjH, uObjOn);
  // the field's own music: kick rings out across it, bass swells rolling over it, each distance its band
  float vib = 0.0;
  for (int i = 0; i < ${RIPS}; i++) {
    float d = (R - uRip[i].x) / 0.22;
    vib += uRip[i].y * exp(-d * d);
  }
  vib += uBass * (0.5 + 0.5 * sin(q.x * 1.1 + uT * 1.3) * sin(q.y * 0.9 - uT * 1.05));
  vib += bandAt(R / 3.4) * 0.08;
  // the focus stays at the centre: the field's own motion calms toward the edges
  vib *= 1.0 - 0.65 * smoothstep(0.9, 2.8, R);
  float glint = 0.0;
  h += vib;
  h = max(0.0, floor(h / uGrid + 0.5) * uGrid) + uGrid;
  vFade = 1.0 - smoothstep(uFar * 0.55, uFar, R);
  vHeat = clamp(h * 1.15 + vib * 1.5 + glint * 0.6, 0.0, 1.0);
  vN = normalize(normalMatrix * normal);
  vLocal = position;
  vec3 world = vec3(q + position.xy * uGrid * 0.86, (position.z + 0.5) * h);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(world, 1.0);
}`;

const FS = /* glsl */ `
uniform float uGlow, uHot, uColor;
uniform vec3 uLight;
varying vec3 vN;
varying float vHeat;
varying vec3 vLocal;
varying float vFade;
vec3 ember(float h) {
  // the Electric Universe cover: deep ultramarine and violet, heating to its scarlet disc, hot pink-white
  vec3 c = mix(vec3(0.03, 0.01, 0.16), vec3(0.2, 0.1, 0.85), smoothstep(0.0, 0.3, h));
  c = mix(c, vec3(1.0, 0.06, 0.04), smoothstep(0.32, 0.62, h));
  c = mix(c, vec3(1.0, 0.55, 0.5), smoothstep(0.8, 1.0, h));
  return c;
}
void main() {
  vec3 n = normalize(vN);
  float lit = max(0.0, dot(n, normalize(uLight)));
  float h = clamp(vHeat + uHot, 0.0, 1.0);
  vec3 c = ember(h);
  vec3 e = abs(vLocal) * 2.0;
  float edge = max(max(min(e.x, e.y), min(e.y, e.z)), min(e.x, e.z));
  float rim = 1.0 - smoothstep(0.86, 0.95, edge);
  vec3 col = c * (0.25 + 0.9 * lit) * (0.55 + 0.7 * h) * uGlow;
  col *= (0.4 + 0.6 * rim) * vFade;
  col = max(mix(vec3(dot(col, vec3(0.3, 0.59, 0.11))), col, uColor), 0.0);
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
  const sm = { scale: { x: 0.5, v: 0 }, w: [1, 0.3, 0.3, 0.1], spin: 0, spinV: 0, tilt: { x: 0.08, v: 0 }, tiltGoal: 0.08, orbit: 0, on: { x: 0, v: 0 }, objA: -1, objB: -1, mix: 1, turn: 0 };
  const rips = Array.from({ length: RIPS }, () => ({ r: 99, s: 0 }));
  let ripNext = 0;
  let clock = 0;
  let wake = 0;
  // a shuffled bag, so every object comes round before any repeats
  let bag = [];
  const nextObject = () => {
    if (!bag.length) {
      bag = Array.from({ length: COUNT }, (_, i) => i);
      for (let i = bag.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
    }
    return bag.pop();
  };

  threeStage(app).then((stage) => {
    if (!alive || !stage) return;
    st = stage;
    const { THREE } = stage;
    const box = new THREE.BoxGeometry(1, 1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = box.index;
    geo.setAttribute("position", box.getAttribute("position"));
    geo.setAttribute("normal", box.getAttribute("normal"));
    const cells = new Float32Array(FIELD * FIELD * 2);
    for (let i = 0; i < FIELD; i += 1) for (let j = 0; j < FIELD; j += 1) cells.set([i - (FIELD - 1) / 2, j - (FIELD - 1) / 2], (i * FIELD + j) * 2);
    geo.setAttribute("aCell", new THREE.InstancedBufferAttribute(cells, 2));
    geo.instanceCount = FIELD * FIELD;
    const atlas = buildAtlas();
    const tex = new THREE.DataTexture(atlas.data, atlas.size, atlas.size, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    const U = {
      uAtlas: { value: tex }, uCols: { value: atlas.cols },
      uObjA: { value: 0 }, uObjB: { value: 0 }, uObjMix: { value: 1 }, uObjOn: { value: 0 }, uObjSize: { value: 2.75 }, uObjH: { value: 0.75 }, uObjTurn: { value: 0 },
      uW: { value: new THREE.Vector4(1, 0.3, 0.3, 0.1) }, uT: { value: 0 }, uScale: { value: 1 }, uGrid: { value: 0.028 }, uBass: { value: 0 }, uPop: { value: 0.1 }, uHats: { value: 0 },
      uFormH: { value: 0.45 }, uSpin: { value: 0 }, uFar: { value: 3.3 },
      uRip: { value: Array.from({ length: RIPS }, () => new THREE.Vector4(99, 0, 0, 0)) },
      uBands: { value: new Float32Array(24) },
      uGlow: { value: 1 }, uHot: { value: 0 }, uColor: { value: 1 }, uLight: { value: new THREE.Vector3(0.4, 0.5, 0.8) },
    };
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, toneMapped: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 50);
    world = { THREE, scene, camera, mesh, U, tex };
    if (window.xylon) window.xylon.emberV2 = Object.assign(world, { names: NAMES });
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
    const { camera, U } = world;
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

    // the forms morph with the music, as Ember's always did
    const goals = [
      0.25 + 1.2 * Math.max(L.bass || 0, beat.thump) * (fl.ring || 1),
      0.1 + 1.3 * (L.lead || 0) * (fl.spiral || 1),
      0.1 + 1.1 * (L.pad || 0) * (fl.ribbon || 1),
      0.02 + 1.3 * Math.max(0, (L.hats || 0) - 0.25) * (fl.burst || 1),
    ];
    const morph = Math.min(2, look.morph || 1);
    for (let i = 0; i < 4; i += 1) sm.w[i] += (goals[i] * live + (i === 2 ? rest : 0) - sm.w[i]) * Math.min(1, sec * (0.8 + 1.5 * morph));
    const goal = (0.5 + live * (0.5 + 0.6 * beat.energy * beat.energy)) * (0.6 + 0.4 * (look.zoom || 1));
    spring(sm.scale, goal + beat.thump * 0.04 * live, 3, sec);
    if (L.beat && live > 0.5) sm.spinV += (0.25 + 0.35 * beat.energy) * (look.spin || 0.5) * (Math.random() < 0.8 ? 1 : -1);
    sm.spinV *= Math.exp(-sec * 2.5);
    sm.spin += (sm.spinV + 0.03 * live + 0.01) * sec;

    // kicks: a ring out across the whole field
    if (L.beat && live > 0.5) {
      const rp = rips[ripNext];
      ripNext = (ripNext + 1) % RIPS;
      rp.r = 0.1;
      rp.s = (0.06 + 0.12 * beat.energy) * beat.amp * motion;
    }
    for (let i = 0; i < RIPS; i += 1) {
      rips[i].r += sec * (1.8 + 1.4 * beat.energy);
      rips[i].s *= Math.exp(-sec * 1.1);
      U.uRip.value[i].set(rips[i].r, rips[i].s, 0, 0);
    }

    // a deity always stands in the middle of the field; on the kick that starts each phrase it melts into
    // the next (every four bars when the music is up, eight in the calm; Morph halves or doubles that), the
    // melt taking two beats; a drop or a new section melts at once, in one beat. A shuffled bag, so every
    // figure comes round before any repeats
    if (sm.objA < 0) sm.objA = sm.objB = nextObject();
    const mk = Math.max(0.25, Math.min(2, look.morph || 1));
    const period = mk < 0.6 ? 64 : mk > 1.3 ? 8 : beat.energy > 0.55 ? 16 : 32;
    const newSection = sm.section != null && (L.section || 0) !== sm.section;
    sm.section = L.section || 0;
    if (L.beat && live > 0.5 && (beat.kicks % period === 0 || beat.drop || newSection) && sm.mix >= 1) {
      sm.objA = sm.objB;
      sm.objB = nextObject();
      sm.mix = 0;
      sm.melt = (beat.drop || newSection ? 1 : 2) * Math.max(0.25, L.beatLen || 0.43);
      sm.turn = (Math.random() - 0.5) * 0.25;
    }
    sm.mix = Math.min(1, sm.mix + sec / (sm.melt || 1));
    spring(sm.on, 1, 1.4, sec);
    const on = Math.max(0, Math.min(1, sm.on.x));

    // the camera never holds a fixed frame: each phrase it either rises right above the surface or drops
    // to the lower angle, and always keeps circling, drifting over the surface and breathing with the music
    if (L.beat && live > 0.5 && beat.kicks % 32 === 0) sm.tiltGoal = Math.random() < 0.5 ? 0.1 + Math.random() * 0.15 : 0.55 + Math.random() * 0.15;
    spring(sm.tilt, rest > 0.5 ? 0.15 : Math.min(sm.tiltGoal, 0.7), 0.5, sec);
    if (L.beat && live > 0.5) sm.orbitV = (sm.orbitV || 0) + (0.05 + 0.08 * beat.energy) * motion;
    sm.orbitV = (sm.orbitV || 0) * Math.exp(-sec * 1.5);
    sm.orbit += sec * (0.04 + 0.06 * live + sm.orbitV);

    U.uT.value = clock;
    U.uW.value.set(sm.w[0], sm.w[1], sm.w[2], sm.w[3]);
    for (let b = 0; b < 24; b += 1) U.uBands.value[b] = accents.values[b] * (0.2 + 0.8 * live);
    U.uPop.value = (0.1 + 0.14 * beat.energy) * motion;
    U.uScale.value = sm.scale.x * 1.35;
    U.uGrid.value = 0.028 * Math.max(1, Math.min(4, look.pixel || 1));
    U.uFormH.value = (0.22 + 0.4 * live * (0.5 + beat.energy)) * (1 + 0.25 * beat.thump);
    U.uSpin.value = sm.spin;
    U.uBass.value = (0.02 + 0.12 * (L.bass || 0) * live) * motion;
    U.uHats.value = Math.max(0, (L.hats || 0) - 0.2) * live;
    U.uObjA.value = sm.objA;
    U.uObjB.value = sm.objB;
    U.uObjMix.value = sm.mix * sm.mix * (3 - 2 * sm.mix);
    U.uObjOn.value = on * on * (3 - 2 * on);
    U.uObjH.value = 0.7 * (1 + 0.08 * beat.thump * live) * (1 - 0.3 * Math.sin(Math.PI * sm.mix)); // it sinks a little as it melts
    U.uObjTurn.value = sm.turn + Math.sin(clock * 0.2) * 0.08;
    U.uGlow.value = (0.85 + 0.2 * live + 0.3 * beat.thump) * Math.min(1.6, look.glow || 1);
    U.uHot.value = beat.thump * 0.12 * live + (beat.drop ? 0.3 : 0);
    U.uColor.value = Math.max(0, Math.min(1.8, look.color ?? 1));
    U.uLight.value.set(Math.cos(sm.orbit * 2 + 1) * 0.6, Math.sin(sm.orbit * 2 + 1) * 0.6, 0.8);

    const tilt = sm.tilt.x;
    // fully zoomed out, so the whole figure is always in frame (Zoom brings it closer); the kick a small push
    const d = (6.4 - 0.25 * live * beat.energy) * (1 + 0.03 * Math.sin(clock * 0.31)) / Math.max(0.7, Math.min(1.5, look.zoom || 1)) - beat.thump * 0.12 * live;
    // the point it looks at wanders a little round the centre, so overhead frames slide too
    const fx = Math.sin(clock * 0.13) * 0.25 * live;
    const fy = Math.cos(clock * 0.11) * 0.25 * live;
    // the camera swings to and fro in front of the figure's feet (never round behind its head, where it
    // would stand on its head), the kicks pushing the swing along; "up" keeps the figure upright
    const th = -Math.PI / 2 + 0.38 * Math.sin(sm.orbit * 0.8);
    camera.position.set(fx + Math.cos(th) * Math.sin(tilt) * d, fy + Math.sin(th) * Math.sin(tilt) * d, Math.cos(tilt) * d);
    camera.up.set(-Math.cos(th) * Math.cos(tilt), -Math.sin(th) * Math.cos(tilt), Math.sin(tilt));
    camera.lookAt(fx, fy, 0.15);
    const r = st.renderer;
    r.toneMapping = world.THREE.NoToneMapping;
    r.shadowMap.enabled = false;
    r.setClearColor(0x000000, 1);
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
      if (world) {
        freeScene(world.scene);
        world.tex.dispose();
      }
      world = null;
    },
  };
}
