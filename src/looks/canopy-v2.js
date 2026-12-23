// Canopy V2 (sketch): a real UV party canopy stretched over you. A star-shaped sheet of fabric, pinned
// at its points and sagging between them, painted in Canopy's fluorescent inks: bands with black
// keylines flowing outward from the centre like lights in a tunnel, each band keeping the ink set it
// was born with. The bass billows it, every kick sends a ripple out through the cloth and steps the
// bands, the pads sway it, the hats split the bands finer, each band lights with its own part of the
// spectrum, and a drop floods every band at once. Pause: it hangs small and still.
import { threeStage, createBeat, spring, freeScene } from "../gfx/three-stage.js";
import { createAccents } from "../core/accents.js";
import { createFlavour } from "../gfx/flavour.js";
import { driveLook } from "../core/drive.js";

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
const RING_N = 6; // ripple fronts in flight

const VS = /* glsl */ `
uniform float uT, uPoints, uSag, uBillow, uSway, uScale;
uniform vec4 uRip[${RING_N}]; // front radius, strength, -, -
varying vec3 vP;
varying vec2 vPol;
float edgeR(float a) {
  // the star outline: pinned at the points, cut in between in soft scallops
  float k = 0.5 + 0.5 * cos(a * uPoints);
  return 1.0 - 0.2 * (1.0 - pow(k, 0.7));
}
void main() {
  vec2 q = position.xy;
  float r = length(q);
  float a = atan(q.y, q.x);
  float er = edgeR(a);
  float rn = r / er; // 0 at the centre, 1 at the outline
  vPol = vec2(rn, a);
  // the cloth hangs from its points and its centre ring: it sags between the points and toward the rim
  float pin = pow(0.5 + 0.5 * cos(a * uPoints), 3.0);
  float z = -uSag * (rn * rn) * (1.0 - 0.75 * pin) - uSag * 0.35 * sin(3.14159 * rn) * (1.0 - pin);
  // the bass billows it in slow broad swells; the pads sway it round
  z += uBillow * (sin(a * 2.0 + uT * 0.7) * 0.5 + sin(rn * 5.0 - uT * 1.1) * 0.5) * rn * (1.0 - 0.6 * pin);
  z += uSway * sin(a * 3.0 - uT * 0.4 + rn * 2.0) * rn;
  // every kick: a ripple runs out through the cloth
  for (int i = 0; i < ${RING_N}; i++) {
    float d = (rn - uRip[i].x) / 0.07;
    z += uRip[i].y * exp(-d * d) * (0.35 + 0.65 * rn);
  }
  vec3 p = vec3(q * uScale, z * uScale);
  vP = p;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const FS = /* glsl */ `
uniform float uT, uPoints, uFlow, uBands, uKey, uGlow, uFlood, uSat, uLamp;
uniform float uSpec[24];
uniform vec3 uInk[24];
uniform float uSetOf[64]; // ink set of each band ring (wraps)
uniform vec3 uEye;
varying vec3 vP;
varying vec2 vPol;
float specAt(float x) {
  float f = clamp(x, 0.0, 1.0) * 23.0;
  int i = int(min(22.0, floor(f)));
  return mix(uSpec[i], uSpec[i + 1], f - float(i));
}
void main() {
  float rn = vPol.x;
  if (rn > 1.0) discard;
  float a = vPol.y;
  // bands flow outward; each keeps the ink set it was born with
  float s = rn * uBands - uFlow;
  float k = floor(s);
  float f = s - k;
  int ki = int(mod(k, 64.0));
  float set = uSetOf[ki];
  // the gores between the points: alternate inks of the band's set
  float gx = (a / 6.2831853) * uPoints * 2.0;
  float gore = floor(gx);
  int gi = int(mod(gore + k + 30.0, 3.0));
  vec3 ink = uInk[int(set) * 3 + gi];
  // black keylines between the bands and along the seams, a hairline at any size
  float fw = fwidth(s);
  float key = smoothstep(0.0, fw * 1.5, f - uKey) * smoothstep(0.0, fw * 1.5, 1.0 - uKey - f);
  float gw = fwidth(gx);
  float gd = min(fract(gx), 1.0 - fract(gx));
  float seamLine = 1.0 - smoothstep(gw * 0.6, gw * 1.8, gd);
  // each band lights with its part of the spectrum (bass at the centre, air at the rim)
  float band = specAt(rn * 0.95 + 0.02);
  float lit = 0.22 + 0.78 * clamp(band * 1.6, 0.0, 1.0);
  lit = mix(lit, 1.0, uFlood);
  // the cloth: a UV lamp below lights the folds, the fluorescent ink glows on its own
  vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
  vec3 V = normalize(uEye - vP);
  if (dot(n, V) < 0.0) n = -n;
  vec3 Ldir = normalize(vec3(0.75 * cos(uT * 0.2), 0.75 * sin(uT * 0.2), -1.0));
  float diff = max(0.0, dot(n, -Ldir));
  float fold = 0.12 + 0.88 * pow(diff, 1.8);
  float grey = dot(ink, vec3(0.299, 0.587, 0.114));
  ink = mix(vec3(grey), ink, uSat);
  vec3 col = ink * (fold * uLamp * 1.4 + lit * uGlow * 0.55) * (0.35 + 0.65 * lit);
  // a glow inside each band toward its leading edge, like the lights in a tunnel
  col *= 0.7 + 0.6 * smoothstep(0.0, 1.0, f);
  col *= key * (1.0 - seamLine * 0.9);
  // the rim: a black hem
  col *= smoothstep(1.0, 0.985, rn);
  gl_FragColor = vec4(col, 1.0);
}`;

export function createCanopyV2(app) {
  let alive = true;
  let st = null;
  let world = null;
  const beat = createBeat();
  const accents = createAccents();
  const flavour = createFlavour({ sat: [0.86, 0.78, 0.58], satDefault: 1 });
  const look = { glow: 1, pixel: 1, zoom: 1, spin: 1, folds: 0, trail: 1, motion: 1, morph: 1, color: 1, depth: 1 };
  const rip = [];
  for (let i = 0; i < RING_N; i += 1) rip.push({ r: 9, s: 0 });
  let ripNext = 0;
  const sm = { scale: { x: 0.5, v: 0 }, billow: 0.05, sway: 0.03, flow: 0, bands: 7, spin: 0, flood: 0 };
  let clock = 0;
  let wake = 0;
  let setCounter = 0;
  const setOf = new Float32Array(64);
  let bornK = null;
  let trackSet = 0;
  const camState = { a: 0 };

  threeStage(app).then((stage) => {
    if (!alive || !stage) return;
    st = stage;
    const { THREE } = stage;
    const U = {
      uT: { value: 0 },
      uPoints: { value: 6 },
      uSag: { value: 0.45 },
      uBillow: { value: 0.05 },
      uSway: { value: 0.03 },
      uScale: { value: 1 },
      uRip: { value: Array.from({ length: RING_N }, () => new THREE.Vector4(9, 0, 0, 0)) },
      uFlow: { value: 0 },
      uBands: { value: 7 },
      uKey: { value: 0.06 },
      uGlow: { value: 1 },
      uFlood: { value: 0 },
      uSat: { value: 1 },
      uLamp: { value: 0.6 },
      uSpec: { value: new Float32Array(24) },
      uInk: { value: new Float32Array(24 * 3) },
      uSetOf: { value: setOf },
      uEye: { value: new THREE.Vector3() },
    };
    INKS.forEach((set, i) => set.forEach((c, j) => c.forEach((v, k) => (U.uInk.value[(i * 3 + j) * 3 + k] = (v / 255) ** 2.2))));
    const geo = new THREE.CircleGeometry(1.0, 320, 0, Math.PI * 2);
    // more rings: a circle geometry is a fan; use a fine polar grid instead
    const R = 200;
    const A = 384;
    const pos = new Float32Array((R + 1) * (A + 1) * 3);
    const idx = [];
    for (let i = 0; i <= R; i += 1) {
      for (let j = 0; j <= A; j += 1) {
        const r = (i / R) ** 1.15;
        const a = (j / A) * Math.PI * 2;
        const o = (i * (A + 1) + j) * 3;
        pos[o] = r * Math.cos(a);
        pos[o + 1] = r * Math.sin(a);
        pos[o + 2] = 0;
        if (i < R && j < A) {
          const p = i * (A + 1) + j;
          idx.push(p, p + 1, p + A + 2, p, p + A + 2, p + A + 1);
        }
      }
    }
    geo.dispose();
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setIndex(idx);
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, side: THREE.DoubleSide, toneMapped: false });
    const mesh = new THREE.Mesh(g, mat);
    mesh.frustumCulled = false;
    const holder = new THREE.Group();
    holder.add(mesh);
    const scene = new THREE.Scene();
    scene.add(holder);
    const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 50);
    world = { THREE, scene, camera, holder, mesh, U };
    if (window.xylon) window.xylon.canopyV2 = world;
    resize();
    st.show(true);
  });

  function resize() {
    if (!st || !world) return;
    st.size(app.view);
    world.camera.aspect = app.view.width / Math.max(1, app.view.height);
    world.camera.updateProjectionMatrix();
  }

  function newSet() {
    setCounter += 1;
    return (trackSet + Math.floor(setCounter / 3)) % INKS.length;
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
    clock += sec * (0.25 + 0.75 * live);
    beat.update(L, sec, rest);
    accents.update(dt, !paused || intro, rest * 0.7);
    flavour.blend(Math.min(1, 0.06 * dt));
    driveLook(look, app.lookUser, L, { dynamic: app.lookDynamic, rest, punch: beat.thump, variant: "swarm" });
    const motion = Math.max(0.2, Math.min(2, look.motion));

    // size: small and hanging in the pause, wide in the calm, flooding past the edges at the peaks
    const goal = (0.55 + live * (0.35 + 0.55 * beat.energy * beat.energy)) * (0.6 + 0.4 * look.zoom);
    spring(sm.scale, goal, 2.2, sec);
    // kicks: a ripple out through the cloth, the bands step outward
    if (L.beat && live > 0.5) {
      const r = rip[ripNext];
      ripNext = (ripNext + 1) % RING_N;
      r.r = 0;
      r.s = (0.05 + 0.09 * beat.energy) * beat.amp * motion;
      sm.flowKick = (sm.flowKick || 0) + 1;
    }
    for (const r of rip) {
      r.r += sec * (0.9 + 0.8 * beat.energy);
      r.s *= Math.exp(-sec * 1.6);
    }
    // the bands flow outward, surging on each kick and settling between
    const surge = Math.exp(-(L.sinceKick == null ? 9 : L.sinceKick) / 0.12);
    sm.flow += sec * (0.12 + live * (0.25 + 1.6 * surge * beat.on) * (0.6 + 0.6 * beat.energy)) * motion;
    // the hats split the bands finer, the calm opens them wide
    const bandsGoal = 5 + 6 * Math.min(1, (L.hats || 0) * 1.3) * live + 3 * beat.energy * live;
    sm.bands += (bandsGoal - sm.bands) * Math.min(1, sec * 0.6);
    // bands newly born at the centre take the ink set of this moment
    const kNow = Math.floor(0 * sm.bands - sm.flow);
    if (bornK === null) {
      for (let k = kNow; k < kNow + 64; k += 1) setOf[((k % 64) + 64) % 64] = trackSet;
      bornK = kNow;
    }
    while (bornK > kNow) {
      bornK -= 1;
      setOf[((bornK % 64) + 64) % 64] = newSet();
    }
    sm.billow += ((0.02 + live * (0.04 + 0.14 * (L.bass || 0))) * motion - sm.billow) * Math.min(1, sec * 4);
    sm.sway += ((0.02 + live * 0.06 * (L.pad || 0)) * motion - sm.sway) * Math.min(1, sec * 1.5);
    const dropGoal = beat.drop ? 1 : 0;
    sm.flood = Math.max(dropGoal, sm.flood * Math.exp(-sec * 1.2));
    sm.spin += sec * (0.02 + 0.06 * live * (look.spin || 0)) * (1 + surge * 0.5);

    U.uT.value = clock;
    U.uScale.value = sm.scale.x * 1.55;
    U.uBillow.value = sm.billow;
    U.uSway.value = sm.sway;
    U.uSag.value = 0.62 - 0.12 * live * beat.energy;
    for (let i = 0; i < RING_N; i += 1) U.uRip.value[i].set(rip[i].r, rip[i].s, 0, 0);
    U.uFlow.value = sm.flow % 64;
    U.uBands.value = sm.bands;
    U.uKey.value = 0.05 + 0.04 * (1 - beat.energy);
    for (let b = 0; b < 24; b += 1) U.uSpec.value[b] = accents.values[b] * (0.25 + 0.75 * live);
    U.uFlood.value = sm.flood * 0.8;
    U.uGlow.value = (0.55 + 0.25 * live + 0.35 * beat.thump) * Math.min(1.6, look.glow);
    U.uSat.value = Math.min(1.2, 0.5 + 0.5 * look.color);
    U.uLamp.value = 0.75 + 0.15 * live;
    holder.rotation.z = sm.spin;

    // the camera lies below, looking up; it drifts and leans so the cloth's sag and folds read
    camState.a += sec * (0.05 + 0.08 * live);
    const lean = 0.5 + 0.2 * Math.sin(camState.a * 0.7);
    camera.position.set(Math.sin(camState.a) * lean, Math.cos(camState.a * 0.8) * lean * 0.7, -2.1 + beat.thump * 0.06 * live);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0, 0.6);
    U.uEye.value.copy(camera.position).applyMatrix4(holder.matrixWorld.clone().invert());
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
      trackSet = index % INKS.length;
      if (first) bornK = null;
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
