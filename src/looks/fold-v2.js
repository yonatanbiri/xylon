// Fold V2: a real folded sheet in 3D. A Miura-ori built as a mesh: every face a flat parallelogram,
// because each vertex is a column term plus a row term (x = X[col] + S[row], z = Z[col] + T[row]), so the
// sheet can fold, bend, ripple and pump in any way and its faces never warp. Folding follows the paper:
// with fixed facet sides and angle, the fold height sets the column width, the zigzag and the row pitch,
// so the sheet folds up and opens out like a real one. A low lamp casts the folds' shadows over each other;
// a thin dark hairline draws every crease; each fold's two faces take two inks a little apart.
// Music: every column listens to one band (bass in the middle, air at the edges) and stands taller when
// its band hits; each kick sends a fold wave across the sheet and squeezes it like an accordion; the lead
// bends the zigzag; pads make the columns meander; builds fold it tighter, a drop opens it wide. Each bar
// the lamp swings to a new place (eased), each phrase the sheet turns and takes new inks. Calm: a slow
// floating leaf. Pause: it folds up into a small packet turning slowly under the lamp; play unfolds it.

import { threeStage, createBeat, spring, freeScene } from "../gfx/three-stage.js";
import { createAccents } from "../core/accents.js";
import { createFlavour } from "../gfx/flavour.js";
import { SECTION } from "../core/util.js";

const COLS = 34; // faces across (even, so the sheet ends on a valley both sides)
const ROWS = 26; // faces up
const A = 0.12; // facet side along the zigzag
const B = 0.1; // facet side across
const GAMMA = (58 * Math.PI) / 180; // the facet's angle

// UV inks (body, deep) per set, as Fold's prints
const INKS = [
  [0xff2fa8, 0x2a1cff],
  [0x18ffc0, 0x3a1cff],
  [0xffd21e, 0xff2a5a],
  [0x1ecbff, 0x9a2cff],
  [0xb4ff1e, 0x1a46ff],
  [0xff7a14, 0xff1e8c],
  [0x9a2cff, 0x14e6d6],
  [0xff3a50, 0x1ecbff],
];

export function createFoldV2(app) {
  let alive = true;
  let ready = false;
  let st = null;
  let world = null;
  const beat = createBeat();
  const accents = createAccents();
  const flavour = createFlavour({ sat: [0.86, 0.78, 0.58], satDefault: 1 });
  let clock = 0;
  let wake = app.audio.el.paused ? 0 : 1;
  const fold = { x: 0.85, v: 0 }; // 0 flat .. 1 folded flat
  const size = { x: 0.5, v: 0 };
  const turn = { x: 0, v: 0 };
  const lamp = { x: 0.6, v: 0 };
  const colH = new Float32Array(COLS + 1);
  let wave = 9; // the kick's fold wave: its front, in columns from the middle
  let squeeze = 0;
  let inkSet = 0;
  let inkMix = 1;
  let prevSet = 0;
  let phrase = 0;
  let lastBar = -1;
  let lampGoal = 0.6;
  let turnGoal = 0;
  let packet = 0;

  threeStage(app).then((stage) => {
    if (!alive || !stage) return;
    st = stage;
    const { THREE } = stage;
    // the sheet: one quad per face, two triangles, non-indexed so each face has its own normal
    const quads = COLS * ROWS;
    const pos = new Float32Array(quads * 6 * 3);
    const col = new Float32Array(quads * 6 * 3);
    const quad = new Float32Array(quads * 6 * 2);
    const corners = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ];
    for (let q = 0; q < quads; q += 1) {
      for (let k = 0; k < 6; k += 1) {
        quad[(q * 6 + k) * 2] = corners[k][0];
        quad[(q * 6 + k) * 2 + 1] = corners[k][1];
      }
    }
    const geo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("position", posAttr);
    geo.setAttribute("color", colAttr);
    geo.setAttribute("aQuad", new THREE.BufferAttribute(quad, 2));
    geo.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(quads * 6 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4);
    const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.35, side: THREE.DoubleSide, flatShading: true });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec2 aQuad;\nvarying vec2 vQuad;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvQuad = aQuad;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vQuad;")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          // a hairline on every crease, one pixel wide whatever the distance
          vec2 qd = min(vQuad, 1.0 - vQuad) / max(fwidth(vQuad), vec2(1e-4));
          float crease = smoothstep(0.4, 1.3, min(qd.x, qd.y));
          diffuseColor.rgb *= mix(0.08, 1.0, crease);`
        );
    };
    mat.customProgramCacheKey = () => "xy-fold-v2";
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const holder = new THREE.Group();
    holder.add(mesh);
    const scene = new THREE.Scene();
    scene.add(holder);
    const key = new THREE.DirectionalLight(0xfff6ee, 3.4);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 0.5, far: 14 });
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.012;
    scene.add(key);
    scene.add(key.target);
    const fill = new THREE.HemisphereLight(0xc8c0ff, 0x100818, 0.55);
    scene.add(fill);
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 40);
    world = { THREE, scene, camera, mesh, holder, mat, key, fill, posAttr, colAttr, geo, tmp: new THREE.Color(), tmp2: new THREE.Color(), inks: INKS.map((s) => s.map((c) => new THREE.Color(c))) };
    if (window.xylon) window.xylon.foldV2 = world;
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

  // the sheet's vertices from the fold (paper-true), the music's column heights and the row shifts
  const X = new Float32Array(COLS + 1);
  const Z = new Float32Array(COLS + 1);
  const S = new Float32Array(ROWS + 1);
  const T = new Float32Array(ROWS + 1);
  const Y = new Float32Array(ROWS + 1);
  function build(L, f, live) {
    const Hmax = B * Math.sin(GAMMA) * 0.96;
    const H = f * Hmax;
    const w = Math.sqrt(B * B - H * H);
    const d = Math.min(A * 0.985, (A * B * Math.cos(GAMMA)) / w);
    const h = Math.sqrt(A * A - d * d);
    const mid = COLS / 2;
    // columns: the accordion squeezes on the kick, each column stands with its band, the wave rides across
    let x = 0;
    for (let c = 0; c <= COLS; c += 1) {
      const fromMid = Math.abs(c - mid) / mid;
      const waveBump = Math.exp(-(((fromMid * mid - wave) / 1.6) ** 2)) * 0.9 * live;
      colH[c] = 1 + accents.at(fromMid) * 1.3 * live + waveBump;
      Z[c] = c % 2 ? H * colH[c] : 0;
      if (c > 0) x += w * (1 - 0.12 * squeeze);
      X[c] = x;
    }
    const xMid = X[COLS] / 2;
    for (let c = 0; c <= COLS; c += 1) X[c] -= xMid;
    // rows: the zigzag (bent by the lead), the meander (pads), a slow sway along the sheet
    const lead = (L.lead || 0) * live;
    const pad = (L.pad || 0) * live;
    let y = 0;
    for (let r = 0; r <= ROWS; r += 1) {
      S[r] = (r % 2 ? d : 0) * (1 + 0.35 * lead) + Math.sin(r * 0.35 + clock * 0.6) * pad * 0.08;
      if (r > 0) y += h;
      Y[r] = y;
    }
    const yMid = Y[ROWS] / 2;
    for (let r = 0; r <= ROWS; r += 1) {
      Y[r] -= yMid;
      // the leaf: the sheet curls a little, more when calm
      T[r] = -((Y[r] / Math.max(0.5, yMid)) ** 2) * (0.12 + 0.18 * beat.calm) * (1 - packet);
    }
    for (let c = 0; c <= COLS; c += 1) Z[c] -= ((X[c] / Math.max(0.5, xMid)) ** 2) * 0.1 * (1 - packet);
  }

  function writeMesh() {
    const { posAttr, colAttr, geo, inks, tmp, tmp2 } = world;
    const p = posAttr.array;
    const cArr = colAttr.array;
    const cur = inks[inkSet];
    const old = inks[prevSet];
    let k = 0;
    let kc = 0;
    const mid = COLS / 2;
    for (let r = 0; r < ROWS; r += 1) {
      for (let c = 0; c < COLS; c += 1) {
        const x00 = X[c] + S[r];
        const x10 = X[c + 1] + S[r];
        const x11 = X[c + 1] + S[r + 1];
        const x01 = X[c] + S[r + 1];
        const z00 = Z[c] + T[r];
        const z10 = Z[c + 1] + T[r];
        const z11 = Z[c + 1] + T[r + 1];
        const z01 = Z[c] + T[r + 1];
        const y0 = Y[r];
        const y1 = Y[r + 1];
        p[k++] = x00; p[k++] = y0; p[k++] = z00;
        p[k++] = x10; p[k++] = y0; p[k++] = z10;
        p[k++] = x11; p[k++] = y1; p[k++] = z11;
        p[k++] = x00; p[k++] = y0; p[k++] = z00;
        p[k++] = x11; p[k++] = y1; p[k++] = z11;
        p[k++] = x01; p[k++] = y1; p[k++] = z01;
        // the face's ink: body on one face of the fold, deep on the other, each column running toward the
        // other ink with its band, and the new phrase's inks washing in from the middle
        const face = c % 2;
        const fromMid = Math.abs(c + 0.5 - mid) / mid;
        const wash = Math.min(1, Math.max(0, inkMix * 1.6 - fromMid * 0.6));
        tmp.copy(old[face]).lerp(cur[face], wash);
        tmp2.copy(old[1 - face]).lerp(cur[1 - face], wash);
        tmp.lerp(tmp2, Math.min(0.6, accents.at(fromMid) * 0.5) + 0.08 * Math.sin(r * 0.5 + c * 0.3 + clock * 0.4));
        for (let v = 0; v < 6; v += 1) {
          cArr[kc++] = tmp.r;
          cArr[kc++] = tmp.g;
          cArr[kc++] = tmp.b;
        }
      }
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    geo.computeVertexNormals();
  }

  function frame(L) {
    if (!ready || !alive) return;
    const { THREE, camera, holder, key, mat } = world;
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
    clock += sec * (held ? 0.3 : 1);
    beat.update(L, sec, rest);
    accents.update(dt, !paused || intro, rest * 0.7);
    flavour.blend(Math.min(1, 0.06 * dt));

    // the bar and the phrase: the lamp swings each bar, the sheet turns and takes new inks each phrase
    const bar = Math.floor(beat.kicks / 4);
    if (bar !== lastBar && live > 0.5) {
      lastBar = bar;
      lampGoal += (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.7);
      if (bar % 8 === 0 || beat.drop) {
        phrase += 1;
        prevSet = inkSet;
        inkSet = (inkSet + 1 + Math.floor(Math.random() * (INKS.length - 1))) % INKS.length;
        inkMix = 0;
        turnGoal += (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.5);
      }
    }
    if (beat.sectionChanged && live > 0.5 && inkMix >= 1) {
      prevSet = inkSet;
      inkSet = (inkSet + 3) % INKS.length;
      inkMix = 0;
    }
    inkMix = Math.min(1, inkMix + sec / 1.6);

    // the fold: calm opens it to a floating leaf, intensity folds it, builds tighten it, a drop opens it
    // wide; the pause folds it into a packet. The kick squeezes it and sends a wave across.
    const building = beat.section === SECTION.build;
    let goal = 0.5 + 0.3 * beat.energy - 0.25 * beat.calm + (building ? 0.15 : 0);
    if (beat.drop) fold.v -= 2.4;
    if (held) goal = 0.97;
    if (intro) goal = 0.75 + 0.08 * Math.sin(clock * 2.2);
    goal = Math.max(0.05, Math.min(0.97, goal));
    spring(fold, goal, held ? 1.6 : 2.6, sec);
    fold.x = Math.max(0.02, Math.min(0.97, fold.x));
    packet += ((held ? 1 : 0) - packet) * Math.min(1, sec * 1.2);
    if (L.beat && live > 0.5) wave = 0;
    wave += sec * (18 + 14 * beat.energy) * (held ? 0 : 1);
    squeeze = beat.thump * motion * (0.6 + 0.5 * beat.energy);
    build(L, fold.x, live);
    writeMesh();

    // the sheet: size follows the passage (eased), the pause makes it a small packet; it turns per phrase,
    // floats when calm, and turns slowly when paused
    const zoom = Math.max(0.55, Math.min(1.45, user.zoom || 1));
    spring(size, (held ? 0.5 : intro ? 0.5 : 0.56 + 0.06 * (1 - beat.calm)) * zoom, 2, sec);
    holder.scale.setScalar(size.x);
    const spin = user.spin ?? 1;
    if (held) turnGoal += sec * 0.25;
    spring(turn, turnGoal, held ? 1.5 : 1.1, sec);
    // paused, the packet tips toward you so its pleats show
    holder.rotation.set(Math.sin(clock * 0.21) * 0.08 * (0.4 + beat.calm) - 0.55 * packet, Math.sin(clock * 0.17) * 0.06 * (0.4 + beat.calm), turn.x * spin);
    holder.position.z = Math.sin(clock * 0.5) * 0.04 * beat.calm;

    // the lamp: low across the sheet so every fold throws its shadow; it swings each bar
    spring(lamp, lampGoal, 3.2, sec);
    const elev = held ? 0.62 : 0.55 + 0.25 * beat.calm;
    key.position.set(Math.cos(lamp.x) * 4 * Math.cos(elev), Math.sin(lamp.x) * 4 * Math.cos(elev), 4 * Math.sin(elev));
    key.target.position.set(0, 0, 0);
    const glow = Math.max(0.4, Math.min(1.8, user.glow || 1));
    key.intensity = (2.2 + 1.8 * live + beat.thump * 0.8) * glow;
    world.fill.intensity = 0.35 + 0.25 * live;
    const satUser = Math.max(0, Math.min(1.6, user.color ?? 1));
    mat.color.setScalar(1);
    mat.userData.sat = satUser;

    // the camera: seen from below at a slant, as from the floor under a ceiling
    const aspect = camera.aspect;
    const fov = aspect < 1 ? (2 * Math.atan(Math.tan((34 * Math.PI) / 360) / Math.max(0.5, aspect)) * 180) / Math.PI : 34;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.position.set(Math.sin(clock * 0.07) * 0.4, -1.5 + Math.sin(clock * 0.05) * 0.2, 4.2 - beat.thump * 0.08 * motion);
    camera.up.set(0, 1, 0);
    camera.lookAt(0, 0.05, 0);
    st.renderer.toneMapping = THREE.NeutralToneMapping;
    st.renderer.toneMappingExposure = 1;
    st.renderer.shadowMap.enabled = true;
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
