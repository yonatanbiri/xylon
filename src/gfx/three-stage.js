// The shared 3D stage for the V2 looks: one Three.js renderer on one canvas, loaded the first time a V2
// is picked and kept, so switching between V2s never makes a second WebGL context (Sunshine keeps its
// own). Each look keeps its own scene and camera, sets the renderer the way it needs every frame, and
// shows or hides the canvas.
//
// The beat clock: what every V2 moves with. From the music map it knows the time since the last kick
// and until the next, so "where in the beat" is exact and continuous (frac 0..1, 0 on the kick) and a
// look can lean into a hit instead of reacting late. thump is the kick as a speaker cone moves: out
// within milliseconds, back through rest, settled before the next one, timed from the kick itself.

import { log, describeError } from "../core/log.js";
import { SECTION, clamp01 } from "../core/util.js";
import { watchCanvas, unavailable, webglWorks } from "./gpu-guard.js";

let pending = null;

export function threeStage(app) {
  if (pending) return pending;
  const canvas = document.createElement("canvas");
  canvas.className = "stage stage-gl";
  canvas.setAttribute("aria-hidden", "true");
  canvas.hidden = true;
  app.stage.insertAdjacentElement("afterend", canvas);
  pending = import("../../vendor/three/three.module.js")
    .then((THREE) => {
      if (!webglWorks()) throw new Error("WebGL unavailable");
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", alpha: false });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.setClearColor(0x000000, 1);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      watchCanvas(canvas, renderer);
      const stage = {
        THREE,
        renderer,
        canvas,
        size(view) {
          renderer.setPixelRatio(view.dpr);
          renderer.setSize(view.width, view.height, false);
        },
        show(on) {
          canvas.hidden = !on;
        },
      };
      if (window.xylon) window.xylon.stage3d = stage;
      return stage;
    })
    .catch((error) => {
      log("stage3d-failed", describeError(error));
      unavailable(error);
      canvas.remove();
      pending = null;
      return null;
    });
  return pending;
}


export function createBeat() {
  const b = {
    frac: 0, // where in the beat, 0 on the kick
    on: 0, // kicks present (eased in and out, so nothing jumps when they stop or return)
    thump: 0, // the kick as a cone moves: out at once, back through rest
    amp: 1, // how hard the last kick hit
    kicks: 0, // kicks counted while playing
    bar: 0, // where in the bar (four kicks), 0..1
    energy: 0.3, // the passage's intensity, eased
    drive: 0.3,
    calm: 0, // 1 in a breakdown or a quiet stretch
    beatLen: 60 / 145,
    section: SECTION.none,
    sectionChanged: false,
    drop: false, // true on the frame a drop lands
    live: 0, // 1 playing, 0 paused or silent (eased)
    update(L, sec, rest) {
      const live = 1 - rest;
      b.live = live;
      b.beatLen = L.beatLen || b.beatLen;
      const since = L.sinceKick == null ? 9 : L.sinceKick;
      const until = L.toKick == null ? 9 : L.toKick;
      const known = since < b.beatLen * 1.25 && until < b.beatLen * 1.25;
      if (known) b.frac = since / Math.max(1e-3, since + until);
      b.on += ((known && live > 0.5 ? 1 : 0) - b.on) * Math.min(1, sec * 1.5);
      if (L.beat && live > 0.5) {
        b.kicks += 1;
        b.amp = 0.55 + 0.45 * Math.min(1, L.kick || 0);
      }
      b.bar = ((b.kicks % 4) + b.frac) / 4;
      const tk = since;
      b.thump = tk > 0.6 ? 0 : ((1 - Math.exp(-tk / 0.004)) * Math.exp(-tk / 0.08) - 0.24 * Math.exp(-(((tk - 0.15) / 0.05) ** 2))) / 0.86;
      b.thump *= b.amp * b.on * live;
      const e = clamp01(L.intensity || 0);
      b.energy += (e - b.energy) * Math.min(1, sec * 0.8);
      b.drive += (clamp01(L.drive || 0) - b.drive) * Math.min(1, sec * 0.8);
      const quiet = L.section === SECTION.break || b.energy < 0.3;
      b.calm += ((quiet ? 1 : 0) - b.calm) * Math.min(1, sec * 0.5);
      b.sectionChanged = L.section !== b.section;
      b.section = L.section;
      b.drop = (L.dropFlash || 0) > 0.95;
      return b;
    },
  };
  return b;
}

// a critically damped spring toward a goal (no overshoot, eases in and out); w in rad/s
export function spring(state, goal, w, sec) {
  state.v += (w * w * (goal - state.x) - 2 * w * state.v) * sec;
  state.x += state.v * sec;
  return state.x;
}

// free what a look built on the shared stage (geometry, materials, shadow maps) when it is switched away,
// so switching back and forth all night never piles up GPU memory
export function freeScene(scene) {
  if (!scene) return;
  scene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    for (const m of [].concat(o.material || [], o.customDepthMaterial || [])) {
      // the textures a look made for its materials (sprite glows, atlases) go too; three uploads a
      // disposed texture again if anything still uses it, so a shared one is safe
      for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose();
      if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) v.dispose(); }
      m.dispose();
    }
    if (o.shadow && o.shadow.map) o.shadow.map.dispose();
    if (o.isSkinnedMesh && o.skeleton) o.skeleton.dispose(); // its bone texture
  });
}
