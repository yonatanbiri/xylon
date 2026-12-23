// Portal V2: the dome, built. You lie under a real geodesic dome and look up into it (made for the
// ceiling). Every triangle of the dome is a cell; where the music reaches, a cell rises toward you as a
// three-faced pyramid in UV ink, its faces lit by a lamp that orbits inside the dome, a dark ridge
// between them and black leading round every cell. Rendered with Three.js on the shared 3D stage.
//
// Music, as in Portal: every cell listens to one band of the 24 (bass at the zenith, air at the rim) and
// answers that band's accent (what just changed), so each hit raises its own ring of cells. The lit zone
// grows out from the zenith with the energy, ragged cell by cell; builds close it in, a drop floods it to
// the rim. Every kick pumps the cells and pushes you up into the dome, timed from the kick itself.
// The lamp travels faster with the lead; hats make the lit cells shimmer; colour comes per track.
// Pause: you sink away and the dome becomes a small bowl overhead, flat and dim, turning slowly; play
// lifts you back inside.

import { threeStage, createBeat, spring, freeScene } from "../gfx/three-stage.js";
import { createAccents } from "../core/accents.js";
import { createFlavour } from "../gfx/flavour.js";
import { inkSetsRich } from "../gfx/inks.js";
import { SECTION } from "../core/util.js";

const DETAIL = 13; // icosphere subdivision: about 2000 cells over the dome
const NSETS = 4;
const GAP = 0.9; // a cell's base, shrunk toward its centre: the black leading between cells

const VERT_HEAD = /* glsl */ `
attribute vec3 aA;
attribute vec3 aB;
attribute vec3 aC;
attribute vec4 aCell; // band 0..1, seed, face 0..2, apex 0/1
attribute vec3 aBary;
uniform float uBands[24];
uniform float uZone, uRagged, uLift, uPump, uTime, uHats, uGlow;
uniform vec3 uInks[${NSETS * 3}];
varying vec3 vInk;
varying float vGlow;
varying vec3 vBary;
float bandAt(float t) {
  float x = clamp(t, 0.0, 1.0) * 23.0;
  int i = int(min(22.0, floor(x)));
  return mix(uBands[i], uBands[i + 1], x - float(i));
}
void cellShape(out vec3 P, out vec3 N) {
  vec3 n = normalize(aC);
  float band = aCell.x;
  float seed = aCell.y;
  float acc = bandAt(band);
  float polar = acos(clamp(n.y, -1.0, 1.0)) / 1.5708; // 0 at the zenith, 1 at the rim
  float zone = 1.0 - smoothstep(uZone - 0.1 - seed * uRagged, uZone + 0.02, polar);
  float h = (0.012 + zone * (0.05 + 0.11 * acc) + acc * 0.07 + uPump * (0.25 + 0.75 * zone) * 0.045) * uLift;
  vec3 apex = aC - n * h; // toward the middle of the dome, where you are
  P = aCell.w > 0.5 ? apex : position;
  N = normalize(cross(aB - aA, apex - aA));
  if (dot(N, -n) < 0.0) N = -N;
  float az = atan(n.z, n.x) / 6.2832 + 0.5;
  int set = int(mod(floor(band * 3.0 + az * 4.0), ${NSETS}.0));
  int face = int(aCell.z + 0.5);
  vInk = uInks[set * 3 + face];
  float shimmer = uHats * smoothstep(0.55, 1.0, sin(uTime * (2.0 + seed * 3.0) + seed * 40.0) * 0.5 + 0.5);
  vGlow = uGlow * zone * (0.12 + 0.88 * acc) + shimmer * zone * 0.5;
  vBary = aBary;
}
`;

function buildDome(THREE) {
  const ico = new THREE.IcosahedronGeometry(1, DETAIL);
  const src = ico.attributes.position;
  const pos = [];
  const A = [];
  const B = [];
  const C = [];
  const cell = [];
  const bary = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const m = new THREE.Vector3();
  let cells = 0;
  for (let t = 0; t < src.count; t += 3) {
    a.fromBufferAttribute(src, t);
    b.fromBufferAttribute(src, t + 1);
    c.fromBufferAttribute(src, t + 2);
    m.copy(a).add(b).add(c).divideScalar(3);
    if (m.y < -0.04) continue; // the dome: the upper half
    cells += 1;
    const centre = m.clone();
    const corners = [a, b, c].map((v) => v.clone().sub(centre).multiplyScalar(GAP).add(centre));
    const polar = Math.acos(Math.max(-1, Math.min(1, centre.clone().normalize().y))) / (Math.PI / 2);
    const seed = (Math.sin(centre.x * 127.1 + centre.y * 311.7 + centre.z * 74.7) * 43758.5453) % 1;
    const s = Math.abs(seed);
    for (let f = 0; f < 3; f += 1) {
      const p0 = corners[f];
      const p1 = corners[(f + 1) % 3];
      // base corner, base corner, apex, wound to face the middle of the dome (where you are)
      const inward = new THREE.Vector3().subVectors(p1, p0).cross(new THREE.Vector3().subVectors(centre.clone().multiplyScalar(0.97), p0)).dot(centre) < 0;
      const order = inward ? [p0, p1, centre] : [p1, p0, centre];
      const kk = inward ? [0, 1, 2] : [1, 0, 2];
      order.forEach((p, j) => {
        const k = kk[j];
        pos.push(p.x, p.y, p.z);
        A.push(p0.x, p0.y, p0.z);
        B.push(p1.x, p1.y, p1.z);
        C.push(centre.x, centre.y, centre.z);
        cell.push(Math.min(1, polar), s, f, k === 2 ? 1 : 0);
        bary.push(k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0);
      });
    }
  }
  ico.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aA", new THREE.Float32BufferAttribute(A, 3));
  g.setAttribute("aB", new THREE.Float32BufferAttribute(B, 3));
  g.setAttribute("aC", new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute("aCell", new THREE.Float32BufferAttribute(cell, 4));
  g.setAttribute("aBary", new THREE.Float32BufferAttribute(bary, 3));
  g.computeVertexNormals();
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.2);
  return { geometry: g, cells };
}

function domeMaterial(THREE, u) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.12, iridescence: 0.25, side: THREE.FrontSide });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERT_HEAD}`)
      .replace("#include <beginnormal_vertex>", "vec3 cellP;\nvec3 cellN;\ncellShape(cellP, cellN);\nvec3 objectNormal = cellN;")
      .replace("#include <begin_vertex>", "vec3 transformed = cellP;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vInk;\nvarying float vGlow;\nvarying vec3 vBary;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
// the ridges (apex to each base corner) dark, the base edge a fine dark keyline
float wR = fwidth(min(vBary.x, vBary.y)) * 1.2;
float ridge = 1.0 - smoothstep(0.0, wR + 0.012, min(vBary.x, vBary.y));
float wB = fwidth(vBary.z) * 1.2;
float keyline = 1.0 - smoothstep(0.0, wB + 0.01, vBary.z);
float dark = max(ridge * 0.85, keyline * 0.7);
diffuseColor.rgb = vInk * (1.0 - dark);`
      )
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vInk * vGlow * (1.0 - dark);");
  };
  mat.customProgramCacheKey = () => "xy-portal-v2";
  return mat;
}

export function createPortalV2(app) {
  let alive = true;
  let ready = false;
  let st = null;
  let world = null;
  const beat = createBeat();
  const accents = createAccents();
  const flavour = createFlavour({ sat: [0.86, 0.78, 0.58], satDefault: 1 });
  const inks = new Float32Array(NSETS * 9);
  let clock = 0;
  let wake = app.audio.el.paused ? 0 : 1;
  const camY = { x: -2.6, v: 0 };
  const camFov = { x: 46, v: 0 };
  const zone = { x: 0.3, v: 0 };
  let flood = 0;
  let spin = 0;
  let lampA = 0;
  let inkTimer = 0;

  threeStage(app).then((stage) => {
    if (!alive || !stage) return;
    st = stage;
    const { THREE } = stage;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(70, 1, 0.01, 50);
    camera.up.set(0, 0, -1);
    const u = {
      uBands: { value: new Float32Array(24) },
      uZone: { value: 0.3 },
      uRagged: { value: 0.12 },
      uLift: { value: 1 },
      uPump: { value: 0 },
      uTime: { value: 0 },
      uHats: { value: 0 },
      uGlow: { value: 0.6 },
      uInks: { value: Array.from({ length: NSETS * 3 }, () => new THREE.Color()) },
    };
    const dome = buildDome(THREE);
    const mesh = new THREE.Mesh(dome.geometry, domeMaterial(THREE, u));
    mesh.frustumCulled = false;
    scene.add(mesh);
    // the lamp orbiting inside the dome, a dim fill so the shaded faces keep their ink
    const lamp = new THREE.PointLight(0xfff4ea, 3, 0, 0);
    scene.add(lamp);
    const fill = new THREE.HemisphereLight(0xb8b0ff, 0x302040, 0.7);
    scene.add(fill);
    world = { THREE, scene, camera, mesh, lamp, fill, u, cells: dome.cells };
    if (window.xylon) window.xylon.portalV2 = world;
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

  function frame(L) {
    if (!ready || !alive) return;
    const { THREE, camera, u, lamp, mesh } = world;
    const dt = app.frameDt;
    const sec = Math.min(0.1, dt / 60);
    clock += sec;
    const paused = app.audio.el.paused;
    const wakeGoal = paused ? 0 : 1;
    wake += (wakeGoal - wake) * Math.min(1, (wakeGoal < wake ? 0.05 : 0.035) * dt);
    const rest = Math.max(app.rest, 1 - wake);
    const live = 1 - rest;
    const user = app.lookUser;
    beat.update(L, sec, rest);
    accents.update(dt, !paused || !!app.intro, rest * 0.8);

    // colour: the track's hue, the inks voiced like a print
    flavour.blend(Math.min(1, 0.06 * dt));
    inkTimer -= sec;
    if (inkTimer <= 0) {
      inkTimer = 0.1;
      const hue = (flavour.cur.hueShift + clock * 1.5 * flavour.cur.hueSpeed) % 360;
      inkSetsRich(inks, NSETS, 34 + 24 * beat.energy, hue);
      const sat = Math.max(0, Math.min(1.4, user.color || 1));
      for (let i = 0; i < NSETS * 3; i += 1) {
        const r = inks[i * 3];
        const g = inks[i * 3 + 1];
        const b = inks[i * 3 + 2];
        const grey = r * 0.3 + g * 0.59 + b * 0.11;
        u.uInks.value[i].setRGB(grey + (r - grey) * sat, grey + (g - grey) * sat, grey + (b - grey) * sat, THREE.SRGBColorSpace);
      }
    }

    // the cells: each band's accent; the lit zone grows with the energy, a drop floods it
    for (let b = 0; b < 24; b += 1) u.uBands.value[b] = accents.values[b] * (0.25 + 0.75 * live);
    if (beat.drop) flood = 1;
    flood = Math.max(0, flood - sec * 0.18);
    const build = L.section === SECTION.build ? 0.72 : 1;
    const zoneGoal = live > 0.5 ? Math.min(1.1, (0.22 + 0.62 * beat.energy) * build + flood * 0.6) : 0.35;
    u.uZone.value = spring(zone, zoneGoal, 1.6, sec);
    u.uRagged.value = 0.06 + 0.22 * Math.max(0, Math.min(1.5, user.morph || 1)) * (0.5 + 0.5 * beat.energy);
    u.uLift.value = (0.3 + 0.7 * live) * Math.max(0.2, Math.min(1.6, user.motion || 1));
    u.uPump.value = beat.thump;
    u.uTime.value = clock;
    u.uHats.value = (L.hats || 0) * live;
    u.uGlow.value = (0.12 + 0.55 * live) * Math.max(0.5, Math.min(1.6, user.glow || 1));

    // the dome turns slowly with the music; the lamp orbits faster with the lead
    spin += sec * (0.012 + 0.05 * beat.energy * live) * Math.max(0, Math.min(2, (user.spin ?? 50) / 50 || 1));
    mesh.rotation.y = spin;
    lampA += sec * (0.15 + 0.6 * (L.lead || 0) * live + 0.05 * rest);
    lamp.position.set(Math.cos(lampA) * 0.62, 0.32 + 0.12 * Math.sin(lampA * 0.7), Math.sin(lampA) * 0.62);
    lamp.intensity = 1.4 + 2.2 * live;

    // the camera: inside under the zenith while playing, sunk away (the dome a small bowl) at rest;
    // every kick pushes you up into it
    const zoom = Math.max(0.6, Math.min(1.5, user.zoom || 1));
    const y = spring(camY, -0.28 - rest * 2.4, 1.8, sec) / zoom + beat.thump * 0.05 * live;
    const fov = spring(camFov, 78 - rest * 32, 1.8, sec);
    const aspect = camera.aspect;
    camera.fov = aspect < 1 ? Math.min(110, (2 * Math.atan(Math.tan((fov * Math.PI) / 360) / Math.max(0.45, aspect)) * 180) / Math.PI) : fov;
    camera.updateProjectionMatrix();
    camera.position.set(0, y, 0);
    camera.lookAt(0, 5, 0);
    st.renderer.toneMappingExposure = 1.0;
    st.renderer.shadowMap.enabled = false;
    st.renderer.render(world.scene, camera);
  }

  return {
    look: { glow: 1, pixel: 1, zoom: 1, spin: 50, folds: 0, trail: 0, motion: 1, morph: 1, color: 1, depth: 1 },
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
