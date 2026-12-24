// Sunshine: after the "California Sunshine" cover (Miko & Har-El). Four robot dancers in seamless
// patterned skins (ice chrome with dark veins, yellow paint with magenta blots, a fine chrome mosaic,
// magenta camo) dance on a pink floor with dark green spots under a magenta sunset with a white sun; two
// tall black PA cabinets with silver horns and cones stand behind them and big teal dolphins leap past them.
// Built with Three.js (vendor/three, loaded only when this look is picked) from code and one baked file
// (data/sunshine: the robot body and CMU motion-capture dances, see analysis/sunshine-bake.mjs).
//
// Music: every dancer steps from beat mark to beat mark of its dance, locked to the kick grid. The music
// map knows the next kick, so the lock is a gentle continuous pull, never a jump. Every kick the knees
// bend into the hit (down on the kick, up over half a beat), the chest dips and the head nods. How much
// they dance follows the passage's intensity; a breakdown eases them toward a slow sway. They dance in
// formations that change with the phrases: spread out like the cover, together in a circle (always in a
// breakdown), in couples facing each other, apart again; the drop after a break bursts them apart.
// The speakers work like an Evo 6 system: woofers and the mid-bass cone pump with the kick, the sub and
// the rolling bass, by how low their band is; the floor's spots breathe with the bass
// and slowly change shape with the drive; the rims swell with the bass; the clouds drift with the energy.
// Dolphins leap past the speakers on drops and every eight bars of a full section. The camera holds a
// shot per phrase and eases to the next (front like the cover, low looking up, three-quarter, high wide);
// a drop pushes in. P puts you on the floor instead: walk with W A S D or the arrows, look with the mouse.
// Smooth by construction: the motion capture is read with cubic interpolation, the beat marks are warped
// along a smooth curve and every input to a pose is continuous, so nothing on the dancers pops or flashes.
// Pause: the dancers settle into the idle, the camera eases back to a wide calm shot, the rims dim.

import { log, describeError } from "../core/log.js";
import { watchCanvas, unavailable, webglWorks } from "../gfx/gpu-guard.js";
import { fetchData, SECTION } from "../core/util.js";

const V = 2; // data/sunshine version
const SHOTS = [
  { pos: [0.15, 1.35, 6.1], look: [0.25, 1.55, -3] }, // front, like the cover
  { pos: [-1.0, 0.5, 5.3], look: [0.4, 2.2, -4] }, // low, looking up at the sky
  { pos: [5.0, 2.0, 7.6], look: [-0.4, 1.5, -2.5] }, // three-quarter
  { pos: [0.3, 3.4, 10.2], look: [0, 1.0, -3.5] }, // high wide
];
const REST_SHOT = { pos: [0, 1.6, 10.5], look: [0, 1.35, -2] }; // the calm wide shot of a pause
const SHOT_FOR = { spread: [0, 1, 2], circle: [3, 2, 0], couples: [0, 2, 1] };
// the kick's knee bend, in each leg bone's own frame: [animated bone index, share of phi]
// (anim order: 14 LeftUpLeg, 15 LeftLeg, 16 LeftFoot, 18 RightUpLeg, 19 RightLeg, 20 RightFoot)
const BOUNCE = [
  [14, -1],
  [15, 2],
  [16, -1],
  [18, -1],
  [19, 2],
  [20, -1],
];
// with no beat they float: the dance slows to half speed and each moves on long waves of eight beats in
// its own way, so a breakdown never stands still. arms: how the arms move (wave: rise and fall together;
// reach: one arm up to the sky, then the other; robot: held poses that change in quick eased steps; wide:
// low and open); lift: arm height from low to high (radians from the T-pose); swing: forward; bend: the
// elbows; side, twist: the torso's wave; look: up to the sky; spin: a slow turn (rad/s); rate: the wave's
// speed; knees: how low it stands; hips: the hips' circle (cm)
const FLOAT = [
  { arms: "wave", lift: [-0.95, 1.2], swing: 0.55, bend: 0.55, side: 1.0, twist: 0.8, look: 0.45, spin: 0.22, rate: 1.0, knees: 0.12, hips: 4 }, // ice: tai chi
  { arms: "reach", lift: [-1.05, 1.45], swing: 0.25, bend: 0.3, side: 0.65, twist: 0.5, look: 0.85, spin: -0.08, rate: 1.25, knees: 0.1, hips: 3 }, // yellow: reaches up
  { arms: "robot", lift: [-0.75, 0.55], swing: 0.95, bend: 1.45, side: 0.35, twist: 1.1, look: 0.25, spin: 0, rate: 1.0, knees: 0.22, hips: 0 }, // mosaic: isolations
  { arms: "wide", lift: [-0.55, 0.3], swing: 0.3, bend: 0.7, side: 0.8, twist: 0.6, look: 0.1, spin: 0.12, rate: 0.7, knees: 0.6, hips: 9 }, // camo: low and wide
];
const hash1 = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// formations (metres). The circle: its centre, radius and each dancer's place around it, in the order
// they already stand in, so nobody crosses on the way in. The couples: ice with yellow on the left, the
// mosaic with magenta on the right, side by side and facing each other.
const CIRCLE = { x: 0.35, z: -0.15, r: 1.65, at: [-Math.PI / 4, (-3 * Math.PI) / 4, Math.PI / 4, (3 * Math.PI) / 4] };
const COUPLES = { half: 0.8, centres: [{ x: -1.45, z: 0.4 }, { x: 1.65, z: -0.5 }] };
const SEQUENCE = ["circle", "spread", "couples", "spread"];

// each dancer's own style, kept whatever the music does, and moving with it. reps: the dances it
// likes (CMU clip names and weights; the music's energy picks among them by how lively each dance is);
// halfBelow: under this energy it takes a new dance at half time (two kicks to a step); bob: how deep
// the knees go on the beat; snap: how sharp that bounce is (0 a round swing, 1 a quick hit on the kick
// that eases up, still smooth); hop: how much it jumps in a driving section; sway: hips side to side
// over two beats (metres); amp: how much of the dance it shows; nod: head and chest on the beat;
// turn: how much of the dance's quick turns it keeps
const STYLES = [
  // ice: smooth and flowing; half time unless the music drives hard; a wide hip sway; turns into moves
  { reps: { "60_01": 3, "55_02": 2, "94_01": 2 }, halfBelow: 0.62, bob: 0.65, snap: 0, hop: 0.25, sway: 0.08, amp: 0.92, nod: 0.5, turn: 1.4 },
  // yellow: the jumper; bouncy on every kick, hops whenever the music drives
  { reps: { "93_03": 3, "93_08": 3, "60_03": 1 }, halfBelow: 0, bob: 1.25, snap: 0.35, hop: 1.7, sway: 0.015, amp: 1, nod: 1.1, turn: 0.7 },
  // mosaic: the hitter; sharp knee hits on the kick, big nods, few hops, faces front
  { reps: { "94_01": 2, "93_08": 2, "55_02": 1 }, halfBelow: 0, bob: 1.05, snap: 0.7, hop: 0.35, sway: 0, amp: 1, nod: 1.5, turn: 0.4 },
  // camo: the low groove; deep knees and slow hips, half time in calm stretches, rarely jumps
  { reps: { "55_02": 3, "60_03": 2, "60_01": 1 }, halfBelow: 0.38, bob: 1.55, snap: 0.15, hop: 0.15, sway: 0.055, amp: 0.95, nod: 0.75, turn: 0.9 },
];
// one day (sunrise, noon, the cover's dusk, night with the moon) per seven minutes of playing; it starts
// at the cover's dusk and stands still while paused
const DAY_SECONDS = 420;
const DUSK = 0.527;
// paused (and before the first play) the dancers stand in a front row facing the viewer
const ROW = [
  { x: -2.5, z: 0.25 },
  { x: -0.85, z: -0.7 },
  { x: 0.95, z: 0.05 },
  { x: 2.6, z: -0.95 },
];

let shared = null;
let loading = null;

// beat marks with their spacing evened out (70% the local average of five, 30% as detected), so the
// playback speed barely changes from beat to beat
function steadyMarks(m, frames) {
  if (!m || m.length < 4) return m;
  const gaps = m.slice(1).map((v, k) => v - m[k]);
  const out = [m[0]];
  for (let k = 0; k < gaps.length; k += 1) {
    let sum = 0;
    let n = 0;
    for (let j = Math.max(0, k - 2); j <= Math.min(gaps.length - 1, k + 2); j += 1) {
      sum += gaps[j];
      n += 1;
    }
    out.push(Math.min(frames - 1, out[k] + (sum / n) * 0.7 + gaps[k] * 0.3));
  }
  return out;
}

// a clip's rotations as floats, each bone's track kept in one hemisphere and lightly smoothed over time
// (a 1-4-6-4-1 filter), which takes out the capture's small tremor before the spline reads it
function smoothQuats(raw, frames, nb) {
  const q = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) q[i] = raw[i] / 32767;
  for (let b = 0; b < nb; b += 1) {
    for (let f = 1; f < frames; f += 1) {
      const o = (f * nb + b) * 4;
      const p = o - nb * 4;
      if (q[o] * q[p] + q[o + 1] * q[p + 1] + q[o + 2] * q[p + 2] + q[o + 3] * q[p + 3] < 0) for (let k = 0; k < 4; k += 1) q[o + k] = -q[o + k];
    }
  }
  // capture glitches: a frame that jumps away from both neighbours (by more than ~25 degrees) while
  // they agree with each other is replaced by their midpoint; up to two frames in a row
  const dot = (a, b) => q[a] * q[b] + q[a + 1] * q[b + 1] + q[a + 2] * q[b + 2] + q[a + 3] * q[b + 3];
  const jump = 0.976; // cos(12.5 degrees): a quaternion dot below this is a turn over ~25 degrees
  for (let pass = 0; pass < 2; pass += 1) {
    for (let b = 0; b < nb; b += 1) {
      for (let f = 1; f < frames - 1; f += 1) {
        const o = (f * nb + b) * 4;
        const p = o - nb * 4;
        const n = o + nb * 4;
        const far = Math.min(f + 2, frames - 1);
        const n2 = (far * nb + b) * 4;
        if (dot(o, p) < jump && dot(o, n) < jump && dot(p, n) > jump) {
          for (let k = 0; k < 4; k += 1) q[o + k] = (q[p + k] + q[n + k]) / 2;
        } else if (far > f + 1 && dot(o, p) < jump && dot(n2, p) > jump && dot(n2, o) < jump) {
          // two bad frames: f and f + 1 both go, from p to n2
          for (let k = 0; k < 4; k += 1) {
            q[o + k] = (2 * q[p + k] + q[n2 + k]) / 3;
            q[n + k] = (q[p + k] + 2 * q[n2 + k]) / 3;
          }
        } else continue;
        let len = Math.hypot(q[o], q[o + 1], q[o + 2], q[o + 3]) || 1;
        for (let k = 0; k < 4; k += 1) q[o + k] /= len;
        len = Math.hypot(q[n], q[n + 1], q[n + 2], q[n + 3]) || 1;
        for (let k = 0; k < 4; k += 1) q[n + k] /= len;
      }
    }
  }
  const out = new Float32Array(q.length);
  const W = [1, 4, 6, 4, 1];
  for (let f = 0; f < frames; f += 1) {
    for (let b = 0; b < nb; b += 1) {
      const o = (f * nb + b) * 4;
      for (let k = 0; k < 4; k += 1) {
        let sum = 0;
        for (let t = -2; t <= 2; t += 1) sum += W[t + 2] * q[(Math.max(0, Math.min(frames - 1, f + t)) * nb + b) * 4 + k];
        out[o + k] = sum / 16;
      }
    }
  }
  return out;
}

function decodeClips(meta, bin) {
  const nb = meta.anim.length;
  return meta.clips.map((c) => ({
    name: c.name,
    frames: c.frames,
    q: smoothQuats(new Int16Array(bin, c.quats, c.frames * nb * 4), c.frames, nb),
    h: new Float32Array(bin, c.hips, c.frames * 3),
    marks: steadyMarks(c.marks || null, c.frames),
    period: c.period || 0,
  }));
}

// how lively each dance is: the mean turn of all bones per frame, scaled so the dances span 0..1
function rateClips(clips, nb) {
  clips.forEach((c) => {
    let sum = 0;
    for (let f = 1; f < c.frames; f += 1) {
      for (let b = 0; b < nb; b += 1) {
        const o = (f * nb + b) * 4;
        const p = o - nb * 4;
        sum += 1 - Math.abs(c.q[o] * c.q[p] + c.q[o + 1] * c.q[p + 1] + c.q[o + 2] * c.q[p + 2] + c.q[o + 3] * c.q[p + 3]);
      }
    }
    c.lively = sum / Math.max(1, c.frames - 1);
  });
  const dances = clips.slice(1);
  const lo = Math.min(...dances.map((c) => c.lively));
  const hi = Math.max(...dances.map((c) => c.lively));
  clips.forEach((c) => (c.energy = hi > lo ? Math.max(0, Math.min(1, (c.lively - lo) / (hi - lo))) : 0.5));
  return clips;
}

function load(app) {
  if (loading) return loading;
  const canvas = document.createElement("canvas");
  canvas.className = "stage stage-gl";
  canvas.setAttribute("aria-hidden", "true");
  canvas.hidden = true;
  app.stage.insertAdjacentElement("afterend", canvas);
  const started = performance.now();
  loading = Promise.all([
    import("../../vendor/three/three.module.js"),
    import("./sunshine/world.js"),
    fetchData(`data/sunshine/sunshine.json?v=${V}`),
    fetchData(`data/sunshine/sunshine.bin?v=${V}`, "arrayBuffer"),
  ])
    .then(([THREE, { buildWorld, STAGE, SPEAKER }, meta, bin]) => {
      if (!webglWorks()) throw new Error("WebGL unavailable");
      const world = buildWorld(THREE, meta, bin, canvas);
      watchCanvas(canvas, world.renderer);
      shared = { THREE, world, STAGE, SPEAKER, canvas, meta, clips: rateClips(decodeClips(meta, bin), meta.anim.length) };
      if (window.xylon) window.xylon.sunshine = shared; // debug handle
      log("sunshine-ready", { ms: Math.round(performance.now() - started), clips: meta.clips.length });
      return shared;
    })
    .catch((error) => {
      log("sunshine-failed", describeError(error));
      if (!webglWorks()) unavailable(error);
      canvas.remove();
      loading = null;
      return null;
    });
  return loading;
}

function kicksPerMark(period, beatLen) {
  let best = 1;
  let err = 9;
  for (const k of [0.5, 1, 2, 4]) {
    const e = Math.abs(Math.log(period / (beatLen * k)));
    if (e < err) {
      err = e;
      best = k;
    }
  }
  return best;
}

const wrapHalf = (x) => x - Math.round(x);
const wrapAngle = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

// the groove: knees most bent on the kick, straightest halfway to the next, on a plain cosine of the
// beat, so the body bobs with the music without any sudden drop
const bobShape = (beatFrac) => 0.5 + 0.5 * Math.cos(2 * Math.PI * beatFrac);

export function createSunshine(app) {
  const audio = app.audio.el;
  let alive = true;
  let S = null; // shared, once loaded
  let ready = false;
  // music, smoothed for the slow movers; the cones' kick stays instant
  const sm = { bass: 0, sub: 0, pad: 0, lead: 0, hats: 0, energy: 0.3, drive: 0.3 };
  let rest = app.rest;
  let wake = audio.paused ? 0 : 1;
  let clock = 0;
  let kicks = 0;
  let shotIndex = 0;
  let shotSince = 0;
  let section = -1;
  let push = 0;
  let lastDrop = 0;
  let trackNow = -1;
  let leaps = 0;
  // formation: which one, the kick count when it began, the circle's turn, a breakdown with hysteresis
  let form = "spread";
  let formKicks = 0;
  let formStep = 0;
  let orbit = 0;
  let inBreak = false;
  let breakFor = 0;
  let paused = audio.paused; // the front row while paused
  let hopAmt = 0;
  let kickOn = 0;
  let lastFrac = 0;
  let kickAmp = 1; // how hard the last kick hit, for the speakers
  let tod = DUSK;
  let calm = 0; // 1 in a calm passage: dancers dance slowly
  let flow = 0; // 1 with no beat: they float (FLOAT), the formation drifts
  const cam = { pos: null, look: null };

  // walk mode (P): you stand on the dance floor and steer yourself, W A S D or the arrows to walk, the
  // mouse to look (the pointer is captured; Esc frees it, then drag to look). The show camera keeps its
  // place in the background and eases back from where you stood when you leave
  const pov = { on: false, x: 0, z: 0, eye: 1.6, yaw: 0, pitch: 0, yawGoal: 0, pitchGoal: 0, vx: 0, vz: 0, keys: new Set(), drag: false };
  const MOVE = { w: [0, 1], arrowup: [0, 1], s: [0, -1], arrowdown: [0, -1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
  const onKeyDown = (e) => {
    if (!pov.on || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    const k = e.key.toLowerCase();
    if (k in MOVE) {
      pov.keys.add(k);
      e.preventDefault();
    } else if (k === "escape") leavePov();
  };
  const onKeyUp = (e) => pov.keys.delete(e.key.toLowerCase());
  const onBlur = () => {
    pov.keys.clear();
    pov.drag = false;
  };
  const onMouseMove = (e) => {
    if (!pov.on || !S) return;
    if (document.pointerLockElement !== S.canvas && !pov.drag) return;
    pov.yawGoal -= e.movementX * 0.0022;
    pov.pitchGoal = Math.max(-1.2, Math.min(1.2, pov.pitchGoal - e.movementY * 0.0022));
  };
  const onMouseDown = (e) => {
    if (!pov.on || e.button !== 0 || (e.target.closest && e.target.closest(".panel, .dock, button, a, input"))) return;
    pov.drag = true;
    lockPointer();
  };
  const onMouseUp = () => (pov.drag = false);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("mousedown", onMouseDown);
  window.addEventListener("mouseup", onMouseUp);

  // per dancer: which dance, where in it (u in beat marks), the one it is leaving, its idle clock, and
  // where it stands (x, z, yaw) with the velocities of the spring that walks it to its formation place
  const dancers = [0, 1, 2, 3].map((i) => ({ clip: 1 + i, u: 0, kpb: 1, prev: null, fade: 1, idleT: i * 1.7, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, vyaw: 0, offX: 0, offZ: 0 }));

  let tmp = null;
  function setup() {
    const { THREE } = S;
    const nb = S.meta.anim.length;
    const mk = () => Array.from({ length: nb }, () => new THREE.Quaternion());
    tmp = {
      nod: new THREE.Quaternion(),
      axisX: new THREE.Vector3(1, 0, 0),
      axisY: new THREE.Vector3(0, 1, 0),
      axisZ: new THREE.Vector3(0, 0, 1),
      qa: new THREE.Quaternion(),
      qb: new THREE.Quaternion(),
      idle: mk(),
      dance: mk(),
      old: mk(),
      idleH: new THREE.Vector3(),
      danceH: new THREE.Vector3(),
      oldH: new THREE.Vector3(),
      v: new THREE.Vector3(),
      col: new THREE.Color(),
      place: { x: 0, z: 0, yaw: 0 },
    };
    cam.pos = new THREE.Vector3(...REST_SHOT.pos);
    cam.look = new THREE.Vector3(...REST_SHOT.look);
    cam.vel = new THREE.Vector3();
    cam.lookVel = new THREE.Vector3();
    dancers.forEach((d, i) => {
      placeOf(i, tmp.place);
      d.x = tmp.place.x;
      d.z = tmp.place.z;
      d.yaw = tmp.place.yaw;
      pickClip(d, i, true); // each dancer starts on a different dance
    });
    resize();
    S.canvas.hidden = false;
    ready = true;
  }

  // where dancer i belongs in the current formation
  function placeOf(i, out) {
    if (paused) {
      const at = ROW[i];
      out.x = at.x;
      out.z = at.z;
      out.yaw = Math.atan2(-at.x, 8 - at.z) * 0.55;
    } else if (form === "circle") {
      const a = CIRCLE.at[i] + orbit;
      out.x = CIRCLE.x + CIRCLE.r * Math.sin(a);
      out.z = CIRCLE.z + CIRCLE.r * Math.cos(a);
      out.yaw = Math.atan2(CIRCLE.x - out.x, CIRCLE.z - out.z); // facing the middle
    } else if (form === "couples") {
      const c = COUPLES.centres[i >> 1];
      const b = (i % 2 ? Math.PI / 2 : -Math.PI / 2) + 0.55 * Math.sin(clock * 0.21 + (i >> 1) * 2);
      out.x = c.x + COUPLES.half * Math.sin(b);
      out.z = c.z + COUPLES.half * Math.cos(b);
      const toPartner = Math.atan2(c.x - out.x, c.z - out.z);
      const toCamera = Math.atan2(-out.x, 8 - out.z);
      out.yaw = toPartner + wrapAngle(toCamera - toPartner) * 0.2;
    } else {
      const at = S.STAGE.dancers[i];
      out.x = at.x;
      out.z = at.z;
      out.yaw = Math.atan2(-at.x, 8 - at.z) * 0.55; // roughly toward the viewer, like the cover
    }
    if (!paused && flow > 0.001) {
      // floating: each drifts round its place on slow loops of its own, and turns slowly
      const d = dancers[i];
      out.x += flow * 0.5 * Math.sin(clock * 0.13 + i * 1.7);
      out.z += flow * 0.4 * Math.sin(clock * 0.1 + i * 2.3 + 1);
      out.yaw += d.spinYaw || 0;
    }
    return out;
  }

  // no beat: the float layer on top of the slowed dance. The arms ease toward a pose of their own (slerped,
  // so the dance still shows through), the torso waves, the head looks up, the knees settle low, the hips
  // circle; all on long waves, each dancer its own way and speed
  function floatLayer(d, i, body, w, beatLen, sec) {
    const f = FLOAT[i % FLOAT.length];
    const A = body.animated;
    d.flowT = (d.flowT || i * 1.9) + ((sec * Math.PI * 2) / (beatLen * 8)) * f.rate * (0.92 + 0.05 * i);
    d.spinYaw = (d.spinYaw || 0) + sec * f.spin * w;
    const ph = d.flowT;
    const s1 = Math.sin(ph);
    const c1 = Math.cos(ph);
    let liftL;
    let liftR;
    let swingL = f.swing * (0.5 + 0.5 * Math.sin(ph * 0.5 + 1));
    let swingR = f.swing * (0.5 + 0.5 * Math.sin(ph * 0.5 + 2.2));
    let bendL = f.bend * (0.6 + 0.4 * Math.sin(ph + 2));
    let bendR = f.bend * (0.6 + 0.4 * Math.sin(ph + 0.6));
    let side = s1;
    let twist = Math.sin(ph * 0.7 + 0.5);
    let look = 0.5 + 0.5 * Math.sin(ph * 0.5 - 1);
    const mix = (a, b, t) => a + (b - a) * t;
    if (f.arms === "wave") {
      const t = 0.5 + 0.5 * Math.sin(ph - Math.PI / 2);
      liftL = mix(f.lift[0], f.lift[1], t);
      liftR = mix(f.lift[0], f.lift[1], 0.5 + 0.5 * Math.sin(ph - Math.PI / 2 - 0.5));
    } else if (f.arms === "reach") {
      liftL = mix(f.lift[0], f.lift[1], Math.pow(Math.max(0, s1), 1.4));
      liftR = mix(f.lift[0], f.lift[1], Math.pow(Math.max(0, -s1), 1.4));
      look = Math.max(0, Math.abs(s1)) * 0.9;
    } else if (f.arms === "robot") {
      // a new held pose every quarter wave, eased in over a third of it
      const q = ph / (Math.PI / 2);
      const k = Math.floor(q);
      const e = Math.min(1, (q - k) / 0.33);
      const t = e * e * (3 - 2 * e);
      const pose = (n, j) => hash1(n * 7.31 + j * 1.93 + i * 17.7);
      const at = (j) => mix(pose(k, j), pose(k + 1, j), t);
      liftL = mix(f.lift[0], f.lift[1], at(1));
      liftR = mix(f.lift[0], f.lift[1], at(2));
      swingL = f.swing * at(3);
      swingR = f.swing * at(4);
      bendL = f.bend * at(5);
      bendR = f.bend * at(6);
      side = (at(7) - 0.5) * 1.6;
      twist = (at(8) - 0.5) * 2;
      look = at(9);
    } else {
      liftL = mix(f.lift[0], f.lift[1], 0.5 + 0.5 * s1);
      liftR = mix(f.lift[0], f.lift[1], 0.5 - 0.5 * s1);
    }
    // the arms (the rig's rest is the T-pose: the left arm along +x, the right along -x, facing +z): up is a
    // turn about z, forward about y; the elbow bends forward about y
    const k = w * 0.7;
    const arm = (bi, lift, swing, sign) => {
      tmp.qa.setFromAxisAngle(tmp.axisZ, sign * lift);
      tmp.qb.setFromAxisAngle(tmp.axisY, -sign * swing);
      tmp.qa.multiply(tmp.qb);
      A[bi].quaternion.slerp(tmp.qa, k);
    };
    arm(7, liftL, swingL, 1);
    arm(11, liftR, swingR, -1);
    tmp.qa.setFromAxisAngle(tmp.axisY, -bendL);
    A[8].quaternion.slerp(tmp.qa, k);
    tmp.qa.setFromAxisAngle(tmp.axisY, bendR);
    A[12].quaternion.slerp(tmp.qa, k);
    // the torso's wave over three spine bones, the head against it and up to the sky
    for (const b of [1, 2, 3]) {
      A[b].quaternion.multiply(tmp.qa.setFromAxisAngle(tmp.axisZ, side * f.side * 0.075 * w));
      A[b].quaternion.multiply(tmp.qa.setFromAxisAngle(tmp.axisY, twist * f.twist * 0.08 * w));
    }
    A[5].quaternion.multiply(tmp.qa.setFromAxisAngle(tmp.axisZ, -side * f.side * 0.1 * w));
    A[5].quaternion.multiply(tmp.qa.setFromAxisAngle(tmp.axisX, -look * f.look * 0.35 * w));
    // low: the knees settle (a slow breath in it); the grounding keeps the feet down
    const phi = (f.knees * 0.42 + 0.05 * (0.5 + 0.5 * c1)) * w;
    for (const [b, kk] of BOUNCE) A[b].quaternion.multiply(tmp.qa.setFromAxisAngle(tmp.axisX, phi * kk));
    body.hips.position.x += f.hips * s1 * w;
    body.hips.position.z += f.hips * 0.6 * c1 * w;
  }

  function setForm(next) {
    if (next === form) return;
    form = next;
    formKicks = kicks;
    nextShot(SHOT_FOR[form]);
  }

  // one pose of a dance at fractional frame f: a uniform cubic B-spline over four samples (quaternions in
  // one hemisphere, then normalised). It glides near the samples rather than through them, which smooths
  // the capture's small noise, and it has no corner at any sample, so nothing jolts at any frame rate
  function sample(clip, f, outQ, outH) {
    const nb = outQ.length;
    const last = clip.frames - 1;
    const x = Math.max(0, Math.min(last - 0.001, f));
    const i = Math.floor(x);
    const t = x - i;
    const t2 = t * t;
    const t3 = t2 * t;
    const u1 = 1 - t;
    const w0 = (u1 * u1 * u1) / 6;
    const w1 = (3 * t3 - 6 * t2 + 4) / 6;
    const w2 = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6;
    const w3 = t3 / 6;
    const r0 = Math.max(0, i - 1) * nb * 4;
    const r1 = i * nb * 4;
    const r2 = Math.min(last, i + 1) * nb * 4;
    const r3 = Math.min(last, i + 2) * nb * 4;
    const q = clip.q;
    for (let b = 0; b < nb; b += 1) {
      const o = b * 4;
      const a0 = r0 + o;
      const a1 = r1 + o;
      const a2 = r2 + o;
      const a3 = r3 + o;
      const dot = (p) => q[p] * q[a1] + q[p + 1] * q[a1 + 1] + q[p + 2] * q[a1 + 2] + q[p + 3] * q[a1 + 3];
      const s0 = dot(a0) < 0 ? -w0 : w0;
      const s2 = dot(a2) < 0 ? -w2 : w2;
      const s3 = dot(a3) < 0 ? -w3 : w3;
      outQ[b]
        .set(
          s0 * q[a0] + w1 * q[a1] + s2 * q[a2] + s3 * q[a3],
          s0 * q[a0 + 1] + w1 * q[a1 + 1] + s2 * q[a2 + 1] + s3 * q[a3 + 1],
          s0 * q[a0 + 2] + w1 * q[a1 + 2] + s2 * q[a2 + 2] + s3 * q[a3 + 2],
          s0 * q[a0 + 3] + w1 * q[a1 + 3] + s2 * q[a2 + 3] + s3 * q[a3 + 3]
        )
        .normalize();
    }
    const h = clip.h;
    const h0 = Math.max(0, i - 1) * 3;
    const h1 = i * 3;
    const h2 = Math.min(last, i + 1) * 3;
    const h3 = Math.min(last, i + 2) * 3;
    outH.set(
      w0 * h[h0] + w1 * h[h1] + w2 * h[h2] + w3 * h[h3],
      w0 * h[h0 + 1] + w1 * h[h1 + 1] + w2 * h[h2 + 1] + w3 * h[h3 + 1],
      w0 * h[h0 + 2] + w1 * h[h1 + 2] + w2 * h[h2 + 2] + w3 * h[h3 + 2]
    );
  }

  // frame of a dance at beat position u (marks are frame numbers): a monotone cubic through the marks,
  // so the playback speed glides from one beat's length to the next instead of jumping at each mark
  function frameAt(clip, u) {
    const m = clip.marks;
    const n = m.length;
    const k = Math.max(0, Math.min(n - 2, Math.floor(u)));
    const t = Math.max(0, Math.min(1, u - k));
    const p0 = m[k];
    const p1 = m[k + 1];
    const d = p1 - p0;
    const m0 = Math.min(3 * d, k > 0 ? (m[k + 1] - m[k - 1]) / 2 : d);
    const m1 = Math.min(3 * d, k + 2 < n ? (m[k + 2] - m[k]) / 2 : d);
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * p1 + (t3 - t2) * m1;
  }

  // a new dance from the dancer's own repertoire: its favourites, weighted toward dances as lively as
  // the music is now, and away from what the others are dancing; half time if its style says so
  function pickClip(d, i, first) {
    const style = STYLES[i % STYLES.length];
    const taken = new Set(dancers.filter((o) => o !== d).map((o) => o.clip));
    const options = [];
    S.clips.forEach((clip, c) => {
      const like = style.reps[clip.name];
      if (!c || !like) return;
      const fit = 1 - Math.abs(clip.energy - sm.energy);
      options.push([c, like * (0.3 + fit * fit * 1.7) * (taken.has(c) ? 0.25 : 1)]);
    });
    let pick = Math.random() * options.reduce((t, o) => t + o[1], 0);
    let c = options[0][0];
    for (const [k, w] of options) {
      c = k;
      if ((pick -= w) <= 0) break;
    }
    if (!first && c !== d.clip && Math.random() < 0.35) c = d.clip; // sometimes it carries on with the same dance
    if (!first) d.prev = { clip: d.clip, u: d.u, kpb: d.kpb };
    d.clip = c;
    const clip = S.clips[c];
    d.kpb = kicksPerMark(clip.period, 60 / 145) * (sm.energy < style.halfBelow ? 2 : 1);
    d.u = first ? Math.random() * (clip.marks.length - 3) : c === d.prev?.clip ? Math.random() * clip.marks.length * 0.3 : 0;
    d.fade = first ? 1 : 0;
  }

  function resize() {
    if (!S) return;
    const { world } = S;
    const v = app.view;
    world.renderer.setPixelRatio(v.dpr);
    world.renderer.setSize(v.width, v.height, false);
    const aspect = v.width / Math.max(1, v.height);
    world.camera.aspect = aspect;
    // keep the scene in frame on a tall screen: at least ~56 degrees across
    const vFov = Math.max(38, Math.min(74, (2 * Math.atan(Math.tan((28 * Math.PI) / 180) / aspect) * 180) / Math.PI));
    world.camera.fov = vFov;
    world.camera.updateProjectionMatrix();
  }

  load(app).then((s) => {
    if (!alive || !s) return;
    S = s;
    setup();
  });

  function frame(L) {
    if (!ready || !alive) return;
    const { world } = S;
    const dt = app.frameDt;
    const sec = Math.min(0.1, dt / 60);
    clock += sec;
    paused = audio.paused;
    const intro = paused && !!app.intro;
    const hold = paused && !intro;
    const wakeGoal = hold ? 0 : 1;
    wake += (wakeGoal - wake) * Math.min(1, (wakeGoal < wake ? 0.06 : 0.04) * dt);
    rest = Math.max(app.rest, 1 - wake);
    const live = 1 - rest;
    const user = app.lookUser;
    const motionUser = Math.max(0.2, Math.min(1.6, user.motion || 1));

    const kick = hold ? 0 : L.kick || 0;
    const ease = (k, v) => (sm[k] += (v - sm[k]) * Math.min(1, 0.12 * dt));
    ease("bass", (L.bass || 0) * live);
    ease("sub", (L.sub || 0) * live);
    ease("pad", (L.pad || 0) * live);
    ease("lead", (L.lead || 0) * live);
    ease("hats", (L.hats || 0) * live);
    sm.energy += ((L.intensity || 0) * live - sm.energy) * Math.min(1, 0.05 * dt);
    sm.drive += ((L.drive || 0) * live - sm.drive) * Math.min(1, 0.08 * dt);
    const beatLen = L.beatLen || 60 / 145;
    // where we are between two kicks (0 on a kick), when there are kicks around
    let beatFrac = -1;
    if (L.sinceKick !== undefined) {
      if (L.sinceKick < beatLen * 1.25 && L.toKick < beatLen * 1.25) beatFrac = L.sinceKick / Math.max(0.05, L.sinceKick + L.toKick);
    } else if (intro) beatFrac = L.beatPhase || 0;

    // ---- formations: they change with the phrases; a breakdown gathers them, its drop spreads them ----
    const breakdown = L.section === SECTION.break || (L.section === SECTION.none && sm.energy < 0.2);
    breakFor = breakdown === inBreak ? 0 : breakFor + sec;
    if (breakFor > (inBreak ? 1.0 : 1.5)) {
      inBreak = !inBreak;
      breakFor = 0;
    }
    calm += ((inBreak || sm.energy < 0.32 ? 1 : 0) - calm) * Math.min(1, sec * 0.5);
    if (L.beat && !hold) {
      kicks += 1;
      // new places only while the music drives; in a calm passage everyone stays put
      if (calm < 0.2 && sm.energy > 0.45 && kicks - formKicks >= 32 && kicks % 16 === 0) setForm(SEQUENCE[formStep++ % SEQUENCE.length]);
    }
    orbit += sec * ((0.08 + 0.14 * sm.energy) * (1 - calm) + 0.07 * flow) * live;

    // ---- dancers ----
    const hopGoal = !paused && (L.section === SECTION.full || L.section === SECTION.groove) ? Math.max(0, Math.min(1, (sm.energy - 0.5) * 3)) : 0;
    hopAmt += (hopGoal - hopAmt) * Math.min(1, sec * 0.8);
    // the bob fades in and out with the kicks (no jump when they stop or return)
    kickOn += ((beatFrac >= 0 && !hold ? 1 : 0) - kickOn) * Math.min(1, sec * 1.5);
    // no beat: they float (a calm passage with a beat floats a little)
    const flowGoal = hold ? 0 : beatFrac < 0 ? 1 : calm * 0.35;
    flow += (flowGoal - flow) * Math.min(1, sec * (flowGoal > flow ? 0.7 : 1.2));
    const amp = Math.min(1, Math.max(live * (0.28 + 0.85 * sm.energy) * (1 - 0.35 * calm), live * 0.85 * flow) * motionUser);
    if (beatFrac >= 0) lastFrac = beatFrac;
    const hit = bobShape(lastFrac) * kickOn * (0.35 + 0.65 * amp) * (1 - 0.5 * calm) * live;
    const groove = kickOn * (0.35 + 0.65 * amp) * (1 - 0.5 * calm) * live;
    // two beats, for the hips' sway (continuous across the kick)
    const twoBeat = (kicks % 2) + lastFrac;
    const walk = 1.3; // the formation spring's rate (rad/s): about three seconds to a new place
    dancers.forEach((d, i) => {
      const body = world.dancers[i];
      const clip = S.clips[d.clip];
      const kpb = d.kpb;
      // a calm passage plays the dance at half speed; the beat lock lets go meanwhile
      const pace = (hold ? 0.25 : intro ? 0.5 : 1) * (1 - 0.5 * Math.max(calm, flow));
      d.u += (sec / (beatLen * kpb)) * pace;
      if (beatFrac >= 0 && !hold && calm < 0.99) {
        // lock: on a kick the dance should sit on a mark (or half a mark, two kicks to a mark); a steady
        // pull toward that, never a jump
        const err = wrapHalf(d.u * kpb - beatFrac);
        d.u -= (err / kpb) * Math.min(1, sec * 2.5 * (1 - calm));
      }
      if (d.prev) {
        d.prev.u += (sec / (beatLen * d.prev.kpb)) * pace;
        d.fade = Math.min(1, d.fade + sec / (beatLen * 4));
        if (d.fade >= 1) d.prev = null;
      }
      // change early enough that the old dance still has four beats to play while it fades
      if (!d.prev && d.u >= clip.marks.length - 1 - Math.max(1, 4 / kpb)) pickClip(d, i, false);
      const now = S.clips[d.clip];
      sample(now, frameAt(now, d.u), tmp.dance, tmp.danceH);
      if (d.prev) {
        const was = S.clips[d.prev.clip];
        sample(was, frameAt(was, Math.min(d.prev.u, was.marks.length - 1.001)), tmp.old, tmp.oldH);
        const f = d.fade * d.fade * d.fade * (d.fade * (d.fade * 6 - 15) + 10); // smootherstep
        for (let b = 0; b < tmp.dance.length; b += 1) tmp.dance[b].slerp(tmp.old[b], 1 - f);
        tmp.danceH.lerp(tmp.oldH, 1 - f);
      }
      d.idleT += sec * (0.6 + 0.4 * live);
      const idle = S.clips[0];
      const span = idle.frames - 1;
      sample(idle, span * (0.5 - 0.5 * Math.cos((Math.PI * d.idleT * S.meta.fps) / span)), tmp.idle, tmp.idleH);
      const style = STYLES[i % STYLES.length];
      const a = Math.min(1, amp * style.amp);
      for (let b = 0; b < tmp.dance.length; b += 1) body.animated[b].quaternion.slerpQuaternions(tmp.idle[b], tmp.dance[b], a);
      body.hips.position.lerpVectors(tmp.idleH, tmp.danceH, a);
      // its sway: the hips go side to side over two beats (hips in centimetres, the rig's units)
      body.hips.position.x += style.sway * 100 * Math.sin(Math.PI * twoBeat) * groove;
      // the dance's heading (its turn about the vertical): followed only for quick sways, at most ~23
      // degrees; long turns and spins fade out, so a dancer keeps facing its place in the formation
      const hq = body.animated[0].quaternion;
      const yawRaw = 2 * Math.atan2(hq.y, hq.w);
      if (d.headLast === undefined) d.headLast = d.head = d.headAvg = yawRaw;
      d.head += wrapAngle(yawRaw - d.headLast);
      d.headLast = yawRaw;
      d.headAvg += (d.head - d.headAvg) * Math.min(1, sec * 1.5);
      const keep = 0.4 * style.turn * Math.tanh((d.head - d.headAvg) / (0.4 * style.turn));
      hq.premultiply(tmp.nod.setFromAxisAngle(tmp.axisY, keep - yawRaw));
      if (S.trace && i === S.trace.who) S.trace.rows.push([clock, d.clip, d.u, d.prev ? d.prev.clip : -1, d.prev ? d.prev.u : -1, d.fade, beatFrac, hit, yawRaw, keep, a]); // debug
      // the groove: the knees bend (thigh forward, shin back, foot level; the grounding below keeps the
      // feet on the floor, so the hips drop), the chest dips and the head nods
      // each in its own way: a sharper bounce is the same round swing raised to a power (peakier on the
      // kick, still smooth)
      const myHit = Math.pow(bobShape(lastFrac), 1 + 2.2 * style.snap) * groove;
      const phi = 0.3 * myHit * style.bob;
      for (const [b, k] of BOUNCE) body.animated[b].quaternion.multiply(tmp.nod.setFromAxisAngle(tmp.axisX, phi * k));
      body.animated[2].quaternion.multiply(tmp.nod.setFromAxisAngle(tmp.axisX, myHit * 0.05 * style.nod));
      body.animated[4].quaternion.multiply(tmp.nod.setFromAxisAngle(tmp.axisX, myHit * 0.1 * style.nod));
      if (flow > 0.002) floatLayer(d, i, body, flow * live, beatLen, sec);
      // no joint turns faster than a quick real move (900 degrees a second): the odd capture flip (a foot
      // spinning round, a hip jolt) is carried through smoothly instead of in a frame or two
      if (!d.lastQ) d.lastQ = body.animated.map((b) => b.quaternion.clone());
      const maxTurn = Math.min(Math.PI, 15.7 * sec);
      for (let k = 0; k < body.animated.length; k += 1) {
        const q = body.animated[k].quaternion;
        const last = d.lastQ[k];
        const ang = last.angleTo(q);
        if (ang > maxTurn) q.copy(last.slerp(q, maxTurn / ang));
        else last.copy(q);
      }
      // walk to the formation place: a critically damped spring on x, z and the facing
      const p = placeOf(i, tmp.place);
      const ax = walk * walk * (p.x - d.x) - 2 * walk * d.vx;
      const az = walk * walk * (p.z - d.z) - 2 * walk * d.vz;
      const ay = walk * walk * wrapAngle(p.yaw - d.yaw) - 2 * walk * d.vyaw;
      d.vx += ax * sec;
      d.vz += az * sec;
      d.vyaw += ay * sec;
      d.x += d.vx * sec;
      d.z += d.vz * sec;
      d.yaw += d.vyaw * sec;
      // a hop between kicks: off the floor as the knees straighten, down on the next kick
      let lift = 0;
      if (lastFrac > 0.15 && lastFrac < 0.85 && hopAmt > 0.01) lift = Math.min(1, hopAmt * style.hop) * kickOn * 0.075 * (0.5 - 0.5 * Math.cos((2 * Math.PI * (lastFrac - 0.15)) / 0.7));
      // feet on the floor: the whole body moves up or down so the lower foot rests on the floor (the
      // dance's own height is kept only as far as it is right), then the hop lifts it
      body.root.position.set(d.x + d.offX, 0, d.z + d.offZ);
      body.root.rotation.y = d.yaw;
      body.root.updateMatrixWorld(true);
      let low = 9;
      for (let f = 0; f < body.feet.length; f += 1) {
        const foot = body.feet[f];
        foot.bone.getWorldPosition(tmp.v);
        const h = tmp.v.y - foot.rest;
        low = Math.min(low, h);
        foot.x = tmp.v.x;
        foot.z = tmp.v.z;
        foot.h = h;
      }
      // a foot below the floor is lifted out quickly; feet in the air (a jump in the dance) are let be
      // and only slowly brought back down, so jumps read as jumps instead of being pulled down at once
      if (d.ground === undefined) d.ground = -low;
      else d.ground += (-low - d.ground) * Math.min(1, sec * (-low > d.ground ? 18 : 2.5));
      body.root.position.y = d.ground + lift;
      if (S.trace && i === S.trace.who) S.trace.rows[S.trace.rows.length - 1].push(d.ground, lift, low, d.offX, d.offZ, d.x, d.z); // debug
      // a soft contact shade under each foot, fading as it lifts (the key light casts the real shadows)
      for (let f = 0; f < 2; f += 1) {
        const foot = body.feet[f];
        const up = foot.h - low + lift;
        world.floor.uniforms.uFeet.value[i * 2 + f].set(foot.x, foot.z, 0.24 + up * 0.5, 0.95 * Math.max(0.35, 1 - up * 2.5));
      }
    });

    // ---- personal space: no two dancers' parts closer than SPACE; they ease apart, then drift back ----
    keepApart(sec);

    // ---- skins: the patterns flow slowly with the bass and the drive ----
    world.dancers.forEach((d, i) => {
      const u = d.skin.userData.u;
      u.uFlow.value.x += sec * (0.03 + sm.bass * 0.2) * (i % 2 ? 1 : -1);
      u.uFlow.value.y += sec * (0.04 + sm.drive * 0.22);
      u.uGlow.value = 0;
    });
    world.shared.uSat.value = Math.max(0, Math.min(1.4, user.color || 1));

    // the time of day; the stage lights matter most at night
    tod = (tod + (sec / DAY_SECONDS) * live) % 1;
    if (S.force && S.force.tod != null) tod = S.force.tod;
    const day = world.setTimeOfDay(tod);
    // ---- speakers: each driver moves as its part of an Evo 6 system would. The kick throws the woofers
    // (the bass enclosures) and the mid cone (the 15" mid-bass) out within milliseconds, then they swing
    // back through rest and settle; the woofers go furthest (lower band, more travel). The motion is
    // timed from the kick itself (the music map's time since the kick, on the audible clock), so it
    // lands with the sound and never trails it. Between kicks the mid cone flutters with the rolling
    // bass and the woofers hold the sub. Horns, phase plugs and the tweeter stay still
    if (L.beat) kickAmp = 0.55 + 0.45 * Math.min(1, L.kick || 0);
    const tk = L.sinceKick == null ? 9 : L.sinceKick;
    const thump = tk > 0.6 ? 0 : ((1 - Math.exp(-tk / 0.004)) * Math.exp(-tk / 0.08) - 0.24 * Math.exp(-(((tk - 0.15) / 0.05) ** 2))) / 0.86;
    const throwOut = thump * kickAmp * kickOn * live;
    const goalSub = throwOut * 0.36 + (L.sub || 0) * 0.06 * live;
    const goalMid = throwOut * 0.18 + (L.bass || 0) * 0.13 * live;
    const coneEase = Math.min(1, sec * 90); // only takes the edge off frame steps of the bass levels
    world.speakers.forEach((sp) => {
      sp.cones.forEach((c) => {
        if (c.kind === "high") return;
        if (c.kind === "sub") c.x = goalSub; // the kick part is already a smooth curve of time
        else c.x += (goalMid - c.x) * coneEase;
        c.cone.position.z = c.lift + c.R * c.x;
        c.surround.position.z = c.lift - 0.005 + c.R * c.x * 0.5;
      });
    });

    // ---- floor, sky, lights ----
    const fl = world.floor.uniforms;
    fl.uTime.value = clock;
    fl.uMorph.value += sec * (0.02 + sm.drive * 0.16) * (hold ? 0.2 : 1);
    fl.uBreath.value = sm.bass;
    fl.uKick.value = hit * 0.6;
    const sky = world.sky.uniforms;
    sky.uTime.value = clock;
    sky.uCloud.value += sec * (0.01 + sm.energy * 0.05);
    sky.uSun.value = 0.85 + sm.sub * 0.3 * live;
    const rim = (12 + 26 * sm.bass * live) * (0.6 * day.day + day.dusk + 1.8 * day.night);
    world.rimA.intensity = rim;
    world.rimB.intensity = rim * 0.9;
    world.renderer.toneMappingExposure = (0.84 + 0.18 * live) * (0.97 * day.day + day.dusk + 0.95 * day.night) * Math.max(0.6, Math.min(1.5, user.glow || 1));

    // ---- dolphins: on drops (both sides), and every eight bars of a full section ----
    const dropNow = (L.dropFlash || 0) > 0.95 && clock - lastDrop > 4;
    if (dropNow) {
      lastDrop = clock;
      push = 1;
      launch(0, beatLen * 8, 6.2);
      launch(1, beatLen * 8, 5.4);
    } else if (L.beat && !hold && L.section === SECTION.full && kicks % 32 === 0) launch(leaps, beatLen * 8, 4.6 + Math.random() * 1.4);
    world.dolphins.forEach((dp) => {
      if (dp.t >= 1) {
        dp.mesh.visible = false;
        return;
      }
      dp.t = Math.min(1, dp.t + (sec / dp.dur) * (hold ? 0.4 : 1));
      const t = dp.t;
      const x = dp.from.x + (dp.to.x - dp.from.x) * t;
      const z = dp.from.z + (dp.to.z - dp.from.z) * t;
      const y = -1.4 + (dp.apex + 1.4) * 4 * t * (1 - t);
      dp.mesh.position.set(x, y, z);
      const vx = dp.to.x - dp.from.x;
      const vz = dp.to.z - dp.from.z;
      const vy = (dp.apex + 1.4) * 4 * (1 - 2 * t);
      const yaw = Math.atan2(-vz, vx);
      const pitch = Math.atan2(vy, Math.hypot(vx, vz));
      dp.mesh.rotation.set(0, yaw, pitch, "YZX");
      dp.u.uBend.value = -(t - 0.5) * 0.9;
      dp.u.uSwim.value += sec * 9;
      dp.mesh.visible = true;
    });

    // ---- camera ----
    const force = S.force; // debug: { shot, form, snap } from the console or a test
    if (force) {
      if (force.form && force.form !== form) setForm(force.form);
      if (force.shot != null) shotIndex = force.shot;
    }
    if (L.section !== section) {
      section = L.section;
      if (live > 0.5 && clock - shotSince > 6) nextShot(SHOT_FOR[form]);
    }
    if (live > 0.5 && clock - shotSince > beatLen * 64) nextShot(SHOT_FOR[form]);
    push = Math.max(0, push - sec * 0.35);
    const shot = SHOTS[shotIndex];
    const w = Math.min(1, rest * 1.4);
    const gx = shot.pos[0] + (REST_SHOT.pos[0] - shot.pos[0]) * w;
    const gy = shot.pos[1] + (REST_SHOT.pos[1] - shot.pos[1]) * w;
    const gz = shot.pos[2] + (REST_SHOT.pos[2] - shot.pos[2]) * w;
    const zoomUser = Math.max(0.6, Math.min(1.5, user.zoom || 1));
    const pushK = 1 - 0.12 * Math.sin(Math.min(1, push) * Math.PI);
    const drift = clock * 0.045;
    const tx = gx + Math.sin(drift) * 0.6;
    const ty = gy + Math.sin(drift * 1.3) * 0.12;
    const upright = S.world.camera.aspect < 0.9 ? 0.82 : 1; // a phone held upright: a little closer
    const tz = (gz * pushK * upright) / zoomUser;
    const snap = force && force.snap;
    follow(cam.pos, cam.vel, tx, ty, tz, sec, snap);
    const lx = shot.look[0] + (REST_SHOT.look[0] - shot.look[0]) * w;
    const ly = shot.look[1] + (REST_SHOT.look[1] - shot.look[1]) * w;
    const lz = shot.look[2] + (REST_SHOT.look[2] - shot.look[2]) * w;
    follow(cam.look, cam.lookVel, lx, ly, lz, sec, snap);
    if (pov.on) stepPov(sec);
    else {
      world.camera.position.copy(cam.pos);
      world.camera.position.y -= hit * 0.008;
      world.camera.lookAt(cam.look);
    }
    world.sky.mesh.position.copy(world.camera.position);

    world.renderer.render(world.scene, world.camera);
  }

  // personal space: head, hands, elbows, feet and hips of every pair are checked; where two come closer
  // than SPACE (or two bodies closer than BODY), both dancers get pushed apart along that line. The push
  // builds a small offset from their places that fades once there is room again
  const SPACE = 0.36;
  const BODY = 1.15;
  const PARTS = ["Head", "LeftHand", "RightHand", "LeftForeArm", "RightForeArm", "LeftFoot", "RightFoot", "Hips"];
  let parts = null;
  function keepApart(sec) {
    const bodies = S.world.dancers;
    if (!parts) parts = bodies.map((b) => PARTS.map((n) => ({ bone: b.bones.find((x) => x.name === n), p: new S.THREE.Vector3() })));
    parts.forEach((list) => list.forEach((o) => o.bone.getWorldPosition(o.p)));
    const push = dancers.map(() => [0, 0]);
    for (let i = 0; i < parts.length; i += 1) {
      for (let j = i + 1; j < parts.length; j += 1) {
        let near = 9;
        let dx = 0;
        let dz = 0;
        for (const a of parts[i]) {
          for (const b of parts[j]) {
            const dd = a.p.distanceTo(b.p);
            if (dd < near) {
              near = dd;
              dx = a.p.x - b.p.x;
              dz = a.p.z - b.p.z;
            }
          }
        }
        const hi = parts[i][7].p;
        const hj = parts[j][7].p;
        const apart = Math.hypot(hi.x - hj.x, hi.z - hj.z);
        const need = Math.max(SPACE - near, BODY - apart, 0);
        if (need <= 0) continue;
        let len = Math.hypot(dx, dz);
        if (len < 0.05) {
          dx = hi.x - hj.x;
          dz = hi.z - hj.z;
          len = Math.hypot(dx, dz) || 1;
        }
        push[i][0] += (dx / len) * need * 0.5;
        push[i][1] += (dz / len) * need * 0.5;
        push[j][0] -= (dx / len) * need * 0.5;
        push[j][1] -= (dz / len) * need * 0.5;
      }
    }
    const k = Math.min(1, sec * 20);
    const back = Math.min(1, sec * 0.25);
    const cap = 1.1 * sec; // at most 1.1 m/s: a quick step aside, never a slide in one frame
    dancers.forEach((d, i) => {
      let mx = push[i][0] * k - d.offX * back;
      let mz = push[i][1] * k - d.offZ * back;
      const m = Math.hypot(mx, mz);
      if (m > cap) {
        mx *= cap / m;
        mz *= cap / m;
      }
      d.offX += mx;
      d.offZ += mz;
    });
  }

  function lockPointer() {
    if (!S || document.pointerLockElement === S.canvas || !S.canvas.requestPointerLock) return;
    try {
      const r = S.canvas.requestPointerLock();
      if (r && r.catch) r.catch(() => {});
    } catch (e) {
      // no capture: dragging still looks around
    }
  }

  function enterPov() {
    const c = S.world.camera;
    const dir = c.getWorldDirection(new S.THREE.Vector3());
    pov.on = true;
    pov.x = c.position.x;
    pov.z = c.position.z;
    pov.eye = c.position.y;
    pov.yaw = pov.yawGoal = Math.atan2(-dir.x, -dir.z);
    pov.pitch = pov.pitchGoal = Math.asin(Math.max(-1, Math.min(1, dir.y)));
    pov.vx = 0;
    pov.vz = 0;
    lockPointer();
  }

  function leavePov() {
    if (!pov.on) return;
    pov.on = false;
    pov.keys.clear();
    pov.drag = false;
    if (S && document.pointerLockElement === S.canvas) document.exitPointerLock();
    if (!S) return;
    // the show camera eases back from where you stood, looking where you looked
    const c = S.world.camera;
    cam.pos.copy(c.position);
    cam.vel.set(0, 0, 0);
    cam.look.copy(c.position).addScaledVector(c.getWorldDirection(new S.THREE.Vector3()), 6);
    cam.lookVel.set(0, 0, 0);
  }

  // one step of walking: eased speed, eased look, kept out of the dancers and the cabinets
  const WALK = 2.6; // m/s
  const EYE = 1.62;
  function stepPov(sec) {
    let fx = 0;
    let fz = 0;
    for (const k of pov.keys) {
      fx += MOVE[k][0];
      fz += MOVE[k][1];
    }
    const len = Math.hypot(fx, fz) || 1;
    const sy = Math.sin(pov.yaw);
    const cy = Math.cos(pov.yaw);
    const gx = ((-sy * fz + cy * fx) / len) * WALK;
    const gz = ((-cy * fz - sy * fx) / len) * WALK;
    const a = 1 - Math.exp(-sec * 7);
    pov.vx += (gx - pov.vx) * a;
    pov.vz += (gz - pov.vz) * a;
    pov.x += pov.vx * sec;
    pov.z += pov.vz * sec;
    collide();
    const l = 1 - Math.exp(-sec * 24);
    pov.yaw += (pov.yawGoal - pov.yaw) * l;
    pov.pitch += (pov.pitchGoal - pov.pitch) * l;
    pov.eye += (EYE - pov.eye) * (1 - Math.exp(-sec * 2.5));
    const c = S.world.camera;
    c.position.set(pov.x, pov.eye, pov.z);
    c.rotation.set(pov.pitch, pov.yaw, 0, "YXZ");
  }

  function collide() {
    const R = 0.35;
    S.world.dancers.forEach((b) => {
      const dx = pov.x - b.root.position.x;
      const dz = pov.z - b.root.position.z;
      const d = Math.hypot(dx, dz);
      const need = 0.45 + R;
      if (d < need) {
        const k = d > 1e-4 ? need / d : 0;
        pov.x = b.root.position.x + (k ? dx * k : need);
        pov.z = b.root.position.z + (k ? dz * k : 0);
      }
    });
    S.world.speakers.forEach((sp) => {
      const g = sp.group;
      const sc = g.scale.x;
      const hx = (S.SPEAKER.w / 2) * sc + R;
      const hz = (S.SPEAKER.d / 2) * sc + 0.25 * sc + R; // the cones stand proud of the front
      const c = Math.cos(g.rotation.y);
      const sn = Math.sin(g.rotation.y);
      const dx = pov.x - g.position.x;
      const dz = pov.z - g.position.z;
      const lx = c * dx - sn * dz;
      const lz = sn * dx + c * dz;
      if (Math.abs(lx) < hx && Math.abs(lz) < hz) {
        let nx = lx;
        let nz = lz;
        if (hx - Math.abs(lx) < hz - Math.abs(lz)) nx = Math.sign(lx || 1) * hx;
        else nz = Math.sign(lz || 1) * hz;
        pov.x = g.position.x + c * nx + sn * nz;
        pov.z = g.position.z - sn * nx + c * nz;
      }
    });
    const r = Math.hypot(pov.x, pov.z);
    if (r > 22) {
      pov.x *= 22 / r;
      pov.z *= 22 / r;
    }
  }

  // the camera's spring: it eases into a move and out of it, never starting at full speed
  const CAM_RATE = 1.15; // rad/s: about four seconds from shot to shot
  function follow(p, v, tx, ty, tz, sec, snap) {
    if (snap) {
      p.set(tx, ty, tz);
      v.set(0, 0, 0);
      return;
    }
    const w = CAM_RATE;
    v.x += (w * w * (tx - p.x) - 2 * w * v.x) * sec;
    v.y += (w * w * (ty - p.y) - 2 * w * v.y) * sec;
    v.z += (w * w * (tz - p.z) - 2 * w * v.z) * sec;
    p.x += v.x * sec;
    p.y += v.y * sec;
    p.z += v.z * sec;
  }

  function nextShot(prefer) {
    const list = (prefer || [0, 1, 2, 3]).filter((s) => s !== shotIndex);
    shotIndex = list[Math.floor(Math.random() * list.length)];
    shotSince = clock;
  }

  // a dolphin leaps far out behind the speakers, from one side toward the middle, out of the floor and
  // back in
  function launch(n, dur, apex) {
    const dp = S.world.dolphins.find((o) => o.t >= 1);
    if (!dp) return;
    leaps += 1;
    const side = n % 2 ? 1 : -1;
    const z = -13 - Math.random() * 6;
    dp.from.set(side * (7 + Math.random() * 3), 0, z + 1);
    dp.to.set(side * (0.5 + Math.random() * 2), 0, z - 1);
    dp.dur = dur;
    dp.apex = apex;
    dp.t = 0;
  }

  return {
    look: { glow: 1, pixel: 1, zoom: 1, spin: 0, folds: 0, trail: 0, motion: 1, morph: 1, color: 1, depth: 1 },
    frame,
    resize,
    play() {},
    track(index) {
      if (index === trackNow) return;
      trackNow = index;
      if (ready && !audio.paused) nextShot(SHOT_FOR[form]);
    },
    key(k) {
      if (k !== "p" || !ready) return null;
      if (pov.on) {
        leavePov();
        return "back to the show";
      }
      enterPov();
      return "walk: W A S D or arrows · look: mouse · P to leave";
    },
    dispose() {
      leavePov();
      alive = false;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      if (S) S.canvas.hidden = true;
    },
  };
}
