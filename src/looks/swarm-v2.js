// Prism V2, Canopy V2 and Ember V2: the swarm in 3D. Every lit pixel of the sigil becomes a small lit
// crystal (a cube with its own turn), and all of them are placed on the GPU every frame, so nothing lags:
// the four music forms of the originals in space: a torus on the kick and bass, a galaxy helix on the
// lead, a twisting ribbon on the pads, a sphere burst on the hats, and the sigil itself as the home form.
// Each crystal listens to one band of the 24 (bass at the middle, air at the rim) and answers that band's
// accent: it pushes out and lights up, so every hit pops its own shell. The kick pumps the whole form and
// pushes the camera in, timed from the kick itself; the forms' blend eases in about a tenth of a second.
// Folds: a 3D kaleidoscope (copies turned round the view axis, every other one mirrored).
// Prism: spectral colour flowing by angle and band. Canopy: UV canopy inks laid in bands with black
// keylines, flowing outward. Ember: fewer, bigger voxels in the sigil's own warm colours, compact, with a
// kaleidoscope that flashes in on strong kicks and drops.
// Pause: the form stays as it was, small and slow, turning under the light. First load: the heartbeat.

import { threeStage, createBeat, freeScene } from "../gfx/three-stage.js";
import { createAccents } from "../core/accents.js";
import { createFlavour } from "../gfx/flavour.js";
import { pointNet } from "../core/sigil.js";

const PRESETS = {
  prism: { step: 3, size: 0.0105, ink: false, warm: false, spin: 1, folds: true, sat: [1.18, 1.12, 0.5], glow: 1, camZ: 3.7, flash: false },
  canopy: { step: 3, size: 0.012, ink: true, warm: false, spin: 0.45, folds: false, sat: [0.86, 0.78, 0.58], glow: 0.9, camZ: 3.6, flash: false },
  ember: { step: 5, size: 0.02, ink: false, warm: true, spin: 0.8, folds: false, sat: [0.86, 0.78, 0.58], glow: 1.1, camZ: 4.2, flash: true },
};

// UV canopy ink sets (as Canopy's), three inks each
const INKS = [
  [[20, 255, 185], [40, 70, 255], [255, 35, 175]],
  [[150, 45, 255], [255, 40, 190], [175, 255, 30]],
  [[40, 70, 255], [255, 125, 20], [175, 255, 30]],
  [[255, 110, 25], [25, 235, 215], [55, 80, 255]],
  [[30, 205, 255], [150, 45, 255], [20, 255, 185]],
  [[255, 35, 175], [255, 225, 35], [40, 70, 255]],
  [[255, 45, 80], [30, 205, 255], [150, 45, 255]],
  [[175, 255, 30], [40, 70, 255], [255, 35, 175]],
];

const VERT = /* glsl */ `
attribute vec3 aHome;
attribute vec4 aPolar; // angle, radius, seed, seed2
attribute vec3 aColor;
uniform float uBands[24];
uniform vec4 uW; // ring, spiral, ribbon, burst
uniform float uHomeW, uTime, uRingTurn, uRingR, uSpin, uTwist, uRibbonT, uBurst, uPump, uPop, uSize, uFolds, uFoldMix, uTumble;
varying vec3 vN;
varying vec3 vCol;
varying float vAcc;
varying float vR;
varying float vA;
varying float vDepth;
varying float vForm;
float bandAt(float t) {
  float x = clamp(t, 0.0, 1.0) * 23.0;
  int i = int(min(22.0, floor(x)));
  return mix(uBands[i], uBands[i + 1], x - float(i));
}
mat3 turn(vec3 ax, float a) {
  ax = normalize(ax);
  float s = sin(a), c = cos(a), o = 1.0 - c;
  return mat3(o*ax.x*ax.x + c, o*ax.x*ax.y + ax.z*s, o*ax.z*ax.x - ax.y*s,
              o*ax.x*ax.y - ax.z*s, o*ax.y*ax.y + c, o*ax.y*ax.z + ax.x*s,
              o*ax.z*ax.x + ax.y*s, o*ax.y*ax.z - ax.x*s, o*ax.z*ax.z + c);
}
void main() {
  float a = aPolar.x, r = aPolar.y, s = aPolar.z, s2 = aPolar.w;
  float acc = bandAt(r);
  // ring: a crisp torus round the view axis
  float ra = a + uRingTurn;
  float tube = s2 * 6.2832;
  float tr = 0.025 + 0.07 * r;
  float R = uRingR + 0.05 * (r - 0.5);
  vec3 ring = vec3(cos(ra) * (R + tr * cos(tube)), sin(ra) * (R + tr * cos(tube)), tr * sin(tube));
  // spiral: a galaxy of five arms, tilted back into space, rising into a helix toward the rim
  float arm = floor(s * 5.0);
  float sa = arm * 1.2566 + uSpin + r * uTwist + (s2 - 0.5) * 0.25;
  float sr = 0.1 + r * 0.78;
  vec3 spiral = vec3(cos(sa) * sr, sin(sa) * sr * 0.45, sin(sa) * sr * 0.89 + (r - 0.4) * 0.3 * sin(uTime * 0.5 + arm));
  // ribbon: a long band that twists through the form
  float u = (aHome.x + 1.0) * 0.5;
  float tw = u * 4.4 + uRibbonT;
  float wid = aHome.y * 0.16;
  vec3 ribbon = vec3((u - 0.5) * 1.8, wid * cos(tw) + sin(u * 6.2832 + uRibbonT * 0.7) * 0.18, wid * sin(tw) + cos(u * 4.0 + uRibbonT * 0.5) * 0.22);
  // burst: a sphere shell, spiked by the hats
  float th = acos(clamp(2.0 * s2 - 1.0, -1.0, 1.0));
  vec3 dir = vec3(sin(th) * cos(a), sin(th) * sin(a), cos(th));
  vec3 burst = dir * (0.3 + uBurst * pow(r, 3.0) + s * 0.03);
  // home: the sigil on its shallow dome
  vec3 home = vec3(aHome.x, -aHome.y, aHome.z * 0.3) * 0.95;
  // the crystals are shared out among the forms by their seed, in the music's proportions; those near a
  // border travel between two forms as the proportions move, so every form stays crisp and nothing jumps
  float wsum = uW.x + uW.y + uW.z + uW.w + uHomeW + 1e-4;
  float c1 = uW.x / wsum;
  float c2 = c1 + uW.y / wsum;
  float c3 = c2 + uW.z / wsum;
  float c4 = c3 + uW.w / wsum;
  float e = 0.04;
  float f1 = smoothstep(c1 - e, c1 + e, s2);
  float f2 = smoothstep(c2 - e, c2 + e, s2);
  float f3 = smoothstep(c3 - e, c3 + e, s2);
  float f4 = smoothstep(c4 - e, c4 + e, s2);
  vec3 p = ring * (1.0 - f1) + spiral * (f1 - f2) + ribbon * (f2 - f3) + burst * (f3 - f4) + home * f4;
  vForm = (1.0 - f1) * 0.0 + (f1 - f2) * 1.0 + (f2 - f3) * 2.0 + (f3 - f4) * 3.0 + f4 * 4.0;
  // every crystal answers its band: out and up toward you; the kick pumps the whole form
  p *= 1.0 + acc * uPop * (0.35 + 0.65 * r) + uPump * (0.05 + 0.06 * r);
  p.z += acc * uPop * 0.18;
  // the kaleidoscope: copies turned round the view axis, every other one mirrored
  if (uFolds > 0.5) {
    float k = floor(s * uFolds);
    vec3 q = p;
    if (mod(k, 2.0) > 0.5) q.y = -q.y;
    float ang = k * 6.2832 / uFolds;
    q.xy = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * q.xy;
    p = mix(p, q, uFoldMix);
  }
  // the crystal: its own turn, tumbling slowly
  mat3 rot = turn(vec3(s - 0.5, s2 - 0.5, 0.3 + s * s2), s * 40.0 + uTumble * (0.5 + s2));
  float size = uSize * (0.55 + 0.9 * s) * (1.0 + acc * 0.7);
  vec3 world = p + rot * position * size;
  vN = normalize(normalMatrix * (rot * normal));
  vec4 mv = modelViewMatrix * vec4(world, 1.0);
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
  vCol = aColor;
  vAcc = acc;
  vR = r;
  vA = a;
}
`;

const FRAG = /* glsl */ `
uniform float uTime, uHue, uSat, uGlow, uInk, uWarm, uInkT, uDim, uCamZ;
uniform vec3 uInks[24];
uniform vec3 uKey, uRim;
varying vec3 vN;
varying vec3 vCol;
varying float vAcc;
varying float vR;
varying float vA;
varying float vDepth;
varying float vForm;
vec3 hsv(float h, float s, float v) {
  vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return v * mix(vec3(1.0), k, s);
}
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  float key = max(0.0, dot(n, normalize(uKey)));
  float rim = pow(max(0.0, dot(n, normalize(uRim))), 2.0);
  float light = 0.28 + 0.62 * key + 0.35 * rim;
  vec3 ink;
  float keyline = 1.0;
  if (uInk > 0.5) {
    // bands flowing outward, each its own ink, a black keyline between them
    float b = vR * 7.0 - uInkT;
    float band = floor(b);
    float f = fract(b);
    keyline = smoothstep(0.0, 0.08, f) * smoothstep(1.0, 0.92, f);
    int set = int(mod(band + floor(uInkT / 7.0) * 3.0, 8.0));
    int which = int(mod(band, 3.0));
    ink = uInks[set * 3 + which];
  } else if (uWarm > 0.5) {
    // the sigil's own hue at full strength (the brightest channel wins), turned a little with the track
    vec3 c = vCol;
    float mx = max(c.r, max(c.g, c.b));
    float mn = min(c.r, min(c.g, c.b));
    float d = max(1e-3, mx - mn);
    float h = mx == c.r ? mod((c.g - c.b) / d, 6.0) : mx == c.g ? (c.b - c.r) / d + 2.0 : (c.r - c.g) / d + 4.0;
    ink = hsv(fract(h / 6.0 + uHue * 0.5 + vForm * 0.06), 0.9, 1.0);
  } else {
    // each form its own hue round the wheel, turned by angle and band
    float h = uHue + vForm * 0.21 + vA / 6.2832 * 0.12 + vR * 0.18;
    ink = hsv(fract(h), 0.86, 1.0);
  }
  ink = mix(vec3(dot(ink, vec3(0.3, 0.59, 0.11))), ink, uSat);
  vec3 col = ink * light * keyline;
  // a hit lights its crystals, toward white at the peak
  col += ink * uGlow * (0.12 + 0.9 * vAcc) * keyline + vec3(0.9) * pow(vAcc, 3.0) * 0.35 * uGlow;
  // depth: the far side a little darker, so the form reads in space
  col *= mix(1.0, 0.55, smoothstep(uCamZ - 0.6, uCamZ + 1.2, vDepth));
  gl_FragColor = vec4(col * uDim, 1.0);
}
`;

export function createSwarmV2(app, presetName) {
  const P = PRESETS[presetName];
  let alive = true;
  let ready = false;
  let st = null;
  let world = null;
  const beat = createBeat();
  const accents = createAccents();
  const flavour = createFlavour({ sat: P.sat, satDefault: 1 });
  const fl = flavour.cur;
  let clock = 0;
  let wake = app.audio.el.paused ? 0 : 1;
  const w = { ring: 0.5, spiral: 0.3, ribbon: 0.3, burst: 0.2, home: 1 };
  const s = { ringTurn: 0, spin: 0, ribbonT: 0, turnY: 0, turnZ: 0, inkT: 0, tumble: 0, foldMix: 0, push: 0, flash: 0, scale: 0.6 };

  Promise.all([threeStage(app), pointNet(P.step)]).then(([stage, net]) => {
    if (!alive || !stage || !net) return;
    st = stage;
    const { THREE } = stage;
    const n = net.count;
    const box = new THREE.BoxGeometry(1, 1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = box.index;
    geo.setAttribute("position", box.attributes.position);
    geo.setAttribute("normal", box.attributes.normal);
    const home = new Float32Array(n * 3);
    const polar = new Float32Array(n * 4);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 1) {
      home[i * 3] = net.hx[i];
      home[i * 3 + 1] = net.hy[i];
      home[i * 3 + 2] = net.hz[i];
      polar[i * 4] = net.angle[i];
      polar[i * 4 + 1] = Math.min(1, net.radius[i]);
      polar[i * 4 + 2] = Math.abs(net.seed[i]) % 1;
      const h = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
      polar[i * 4 + 3] = h - Math.floor(h);
      col[i * 3] = net.r[i] / 255;
      col[i * 3 + 1] = net.g[i] / 255;
      col[i * 3 + 2] = net.b[i] / 255;
    }
    geo.setAttribute("aHome", new THREE.InstancedBufferAttribute(home, 3));
    geo.setAttribute("aPolar", new THREE.InstancedBufferAttribute(polar, 4));
    geo.setAttribute("aColor", new THREE.InstancedBufferAttribute(col, 3));
    geo.instanceCount = n;
    const inkCols = [];
    INKS.forEach((set) => set.forEach((c) => inkCols.push(new THREE.Vector3(c[0] / 255, c[1] / 255, c[2] / 255))));
    const u = {
      uBands: { value: new Float32Array(24) },
      uW: { value: new THREE.Vector4() },
      uHomeW: { value: 1 },
      uTime: { value: 0 },
      uRingTurn: { value: 0 },
      uRingR: { value: 0.62 },
      uSpin: { value: 0 },
      uTwist: { value: 3.2 },
      uRibbonT: { value: 0 },
      uBurst: { value: 0.6 },
      uPump: { value: 0 },
      uPop: { value: 0.3 },
      uSize: { value: P.size },
      uFolds: { value: 0 },
      uFoldMix: { value: 0 },
      uTumble: { value: 0 },
      uHue: { value: 0 },
      uSat: { value: 1 },
      uGlow: { value: 1 },
      uInk: { value: P.ink ? 1 : 0 },
      uWarm: { value: P.warm ? 1 : 0 },
      uInkT: { value: 0 },
      uDim: { value: 1 },
      uCamZ: { value: P.camZ },
      uInks: { value: inkCols },
      uKey: { value: new THREE.Vector3(-0.5, 0.7, 0.6) },
      uRim: { value: new THREE.Vector3(0.7, -0.2, -0.4) },
    };
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 40);
    world = { THREE, scene, camera, mesh, u, n };
    if (window.xylon) window.xylon.swarmV2 = world;
    resize();
    st.show(true);
    ready = true;
  });

  function resize() {
    if (!st || !world) return;
    st.size(app.view);
    world.camera.aspect = app.view.width / Math.max(1, app.view.height);
    world.camera.updateProjectionMatrix();
  }

  const ease = (key, goal, rate, sec) => (w[key] += (goal - w[key]) * Math.min(1, sec * rate));

  function frame(L) {
    if (!ready || !alive) return;
    const { u, camera, mesh } = world;
    const dt = app.frameDt;
    const sec = Math.min(0.1, dt / 60);
    const paused = app.audio.el.paused;
    const intro = paused && !!app.intro;
    const hold = paused && !intro;
    wake += ((hold ? 0 : 1) - wake) * Math.min(1, (hold ? 0.05 : 0.035) * dt);
    const rest = Math.max(app.rest, 1 - wake);
    const live = 1 - rest;
    const user = app.lookUser;
    const motion = Math.max(0.2, Math.min(1.8, user.motion || 1));
    const morph = Math.max(0.2, Math.min(1.8, user.morph || 1));
    const slow = hold ? 0.15 : 1; // the pause: the same form in slow motion
    clock += sec * slow;
    beat.update(L, sec, rest);
    accents.update(dt, !paused || intro, rest * 0.7);
    flavour.blend(Math.min(1, 0.06 * dt));

    // the forms: each weighed by its part of the music (the originals' weights), eased in ~0.12 s
    if (!hold) {
      const kick = L.kick || 0;
      ease("ring", (0.18 + (L.bass || 0) * 0.6 + beat.drive * 0.3) * fl.ring, 2.2, sec);
      ease("spiral", (0.12 + (L.lead || 0) * 0.9) * fl.spiral, 2.2, sec);
      ease("ribbon", (0.12 + (L.pad || 0) * 0.8) * fl.ribbon, 2.2, sec);
      ease("burst", (0.08 + (L.hats || 0) * 0.7) * fl.burst, 2.2, sec);
      // the sigil itself shows through in quiet stretches and on the first load
      ease("home", (intro ? 1.2 : 0.02 + 0.5 * beat.calm * (1 - beat.energy)) * morph, 1.5, sec);
    }
    u.uW.value.set(w.ring, w.spiral, w.ribbon, w.burst);
    u.uHomeW.value = w.home;
    const heat = beat.energy;
    // the turn and the forms' travel surge on each kick and settle between
    const surge = 1 + 2.2 * beat.thump;
    const pace = (0.6 + 0.6 * heat) * fl.pace * slow;
    s.ringTurn += sec * 0.35 * pace * surge;
    s.spin += sec * (0.72 + 0.42 * (L.lead || 0)) * pace;
    s.ribbonT += sec * 2.2 * pace;
    s.tumble += sec * (0.3 + 1.2 * heat) * slow * surge;
    s.inkT += sec * (0.25 + 0.5 * heat) * slow * surge;
    u.uTime.value = clock;
    u.uRingTurn.value = s.ringTurn;
    u.uRingR.value = 0.7 + heat * 0.06 + (L.bass || 0) * 0.05 * live;
    u.uSpin.value = s.spin;
    u.uTwist.value = 2.8 + 1.4 * (L.leadPitch || 0.4);
    u.uRibbonT.value = s.ribbonT;
    u.uBurst.value = 0.12 + heat * 0.2 + (L.hats || 0) * 0.35;
    u.uPump.value = beat.thump * motion;
    u.uPop.value = (0.22 + 0.25 * heat) * motion * (0.3 + 0.7 * live);
    u.uTumble.value = s.tumble;
    for (let b = 0; b < 24; b += 1) u.uBands.value[b] = accents.values[b] * (0.25 + 0.75 * live);

    // the kaleidoscope: Prism follows the track's fold count (or the Folds slider); Ember flashes one in
    // on strong kicks and drops
    let folds = user.folds || 0;
    if (!folds && P.folds) folds = fl.folds || 0;
    if (P.flash) {
      if (beat.drop || (L.beat && (L.kick || 0) > 0.85 && heat > 0.6)) s.flash = 1;
      s.flash = Math.max(0, s.flash - sec * 1.4);
      folds = folds || 6;
      s.foldMix = s.flash * 0.45;
    } else {
      s.foldMix += ((folds ? 1 : 0) - s.foldMix) * Math.min(1, sec * 1.5);
    }
    if (folds) u.uFolds.value = folds;
    u.uFoldMix.value = s.foldMix;

    // colour: the track's hue, drifting; Canopy's bands flow outward
    u.uHue.value = (((fl.hueShift || 0) / 360 + clock * 0.004 * (fl.hueSpeed || 1)) % 1 + 1) % 1;
    u.uSat.value = Math.max(0, Math.min(1.6, (user.color ?? 1) * (fl.satMul || 1)));
    u.uGlow.value = P.glow * Math.max(0.3, Math.min(1.8, user.glow || 1)) * (0.45 + 0.55 * live);
    u.uInkT.value = s.inkT;
    u.uDim.value = 0.55 + 0.45 * live;

    // the whole form turns (Spin), more on the kick; at rest it shrinks and turns slowly under the light
    const spinUser = user.spin ?? 1;
    s.turnY += sec * (0.05 + 0.25 * heat) * P.spin * spinUser * surge * (hold ? 0.4 : 1);
    s.turnZ += sec * 0.04 * P.spin * spinUser * slow;
    mesh.rotation.set(0.25 * Math.sin(s.turnY * 0.7), s.turnY, s.turnZ);
    s.scale += ((hold ? 0.55 : intro ? 0.7 : 1) - s.scale) * Math.min(1, sec * 1.2);
    mesh.scale.setScalar(s.scale);

    // the camera: straight on, a slow sway to show the depth, pushed in by each kick
    const zoom = Math.max(0.55, Math.min(1.45, user.zoom || 1));
    const z = P.camZ / zoom - beat.thump * 0.12 * motion;
    const aspect = camera.aspect;
    camera.fov = aspect < 1 ? (2 * Math.atan(Math.tan((40 * Math.PI) / 360) / Math.max(0.5, aspect)) * 180) / Math.PI : 40;
    camera.updateProjectionMatrix();
    camera.position.set(Math.sin(clock * 0.05) * 0.5, Math.sin(clock * 0.037) * 0.25, z);
    camera.lookAt(0, 0, 0);
    st.renderer.toneMapping = world.THREE.NoToneMapping;
    st.renderer.shadowMap.enabled = false;
    st.renderer.render(world.scene, camera);
  }

  return {
    look: { glow: 1, pixel: 1, zoom: 1, spin: 1, folds: 0, trail: 0, motion: 1, morph: 1, color: 1, depth: 1 },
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
