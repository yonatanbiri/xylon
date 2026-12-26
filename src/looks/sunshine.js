// Sunshine: after the "California Sunshine" cover (Miko & Har-El). Four robot dancers in seamless
// patterned skins (ice chrome with dark veins, yellow paint with magenta blots, a fine chrome mosaic,
// magenta camo) dance on a pink floor with dark green spots under a magenta sunset with a white sun; two
// tall black PA cabinets with silver horns and cones stand behind them and big teal dolphins leap past them.
// Built with Three.js (vendor/three, loaded only when this look is picked) from code, the robot body (data/sunshine,
// see analysis/sunshine-bake.mjs) and real dancers' recorded routines (data/people, see looks/people.js).
//
// Music: each dancer has one dance of their own, a real person's whole routine, for the whole track: nobody dances
// what another does, and nobody changes dance on the way. The routine is kept by the beat, and one beat of it takes two
// kicks, so it flows; the music map knows the next kick, so it is held there by a gentle continuous pull, never a jump.
// On every kick the knees give a little, the chest dips and the head nods. A passage with no beat slows the dance to
// half. They stand in formations that change with the phrases: spread out like the cover, in a circle, in couples.
// The speakers work like an Evo 6 system: woofers and the mid-bass cone pump with the kick, the sub and
// the rolling bass, by how low their band is; the floor's spots breathe with the bass
// and slowly change shape with the drive; the rims swell with the bass; the clouds drift with the energy.
// Dolphins leap past the speakers on drops and every eight bars of a full section. The camera holds a
// shot per phrase and eases to the next (front like the cover, low looking up, three-quarter, high wide);
// a drop pushes in. P puts you on the floor instead: walk with W A S D or the arrows, look with the mouse.
// Pause: the dancers stand easy, the camera eases back to a wide calm shot, the rims dim.

import { log, describeError } from "../core/log.js";
import { watchCanvas, unavailable, webglWorks } from "../gfx/gpu-guard.js";
import { fetchData, SECTION } from "../core/util.js";
import { loadPeople, program, standing, give } from "./people.js";

const V = 3; // data/sunshine version

const SHOTS = [
  { pos: [0.15, 1.40, 7.3], look: [0.25, 1.45, -3] }, // front, like the cover
  { pos: [-1.0, 0.6, 6.7], look: [0.4, 1.95, -4] }, // low, looking up at the sky
  { pos: [5.0, 2.0, 7.6], look: [-0.4, 1.5, -2.5] }, // three-quarter
  { pos: [0.3, 3.4, 10.2], look: [0, 1.0, -3.5] }, // high wide
];
const REST_SHOT = { pos: [0, 1.6, 10.5], look: [0, 1.35, -2] }; // the calm wide shot of a pause
const SHOT_FOR = { spread: [0, 1, 2], circle: [3, 2, 0], couples: [0, 2, 1] };
// formations (metres). The circle: its centre, radius and each dancer's place around it, in the order
// they already stand in, so nobody crosses on the way in. The couples: ice with yellow on the left, the
// mosaic with magenta on the right, side by side and facing each other.
const CIRCLE = { x: 0.35, z: -0.15, r: 1.65, at: [-Math.PI / 4, (-3 * Math.PI) / 4, Math.PI / 4, (3 * Math.PI) / 4] };
const COUPLES = { half: 0.8, centres: [{ x: -1.45, z: 0.4 }, { x: 1.65, z: -0.5 }] };
const SEQUENCE = ["circle", "spread", "couples", "spread"];

// each dancer's own dance (data/people/dances.json) and how it takes the kick. knees: how deep they give (radians); nod: head
// and chest; spin: how fast it turns on its spot while there is no beat (rad/s)
const STYLES = [
  { dance: "gJS_d03", knees: 0.13, nod: 0.5, spin: 0.10 }, // ice: street jazz, long lines
  { dance: "gHO_d19", knees: 0.17, nod: 0.9, spin: -0.05 }, // yellow: house, quick on its feet
  { dance: "gLH_d17", knees: 0.18, nod: 1.0, spin: 0 }, // mosaic: hip hop, clear shapes
  { dance: "gLH_d18", knees: 0.24, nod: 0.7, spin: 0.06 }, // camo: hip hop, low and wide
];
const OPENING = 11; // seconds the view takes to draw back from the first dancer
const PACE = 0.5, ROUND = 8; // beats of a routine to a kick, and how many kicks it takes to come round again at its end
// the routines' joints in the order the robot's are kept (its anim list): both rigs rest in a T, facing +z, so the turns carry over
const JOINT = [0, 3, 6, 9, 12, 15, 13, 16, 18, 20, 14, 17, 19, 21, 1, 4, 7, 10, 2, 5, 8, 11];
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
    loadPeople(),
  ])
    .then(([THREE, { buildWorld, STAGE, SPEAKER }, meta, bin, people]) => {
      if (!webglWorks()) throw new Error("WebGL unavailable");
      const world = buildWorld(THREE, meta, bin, canvas);
      watchCanvas(canvas, world.renderer);
      shared = { THREE, world, STAGE, SPEAKER, canvas, meta, people };
      if (window.xylon) window.xylon.sunshine = shared; // debug handle
      log("sunshine-ready", { ms: Math.round(performance.now() - started) });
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
  let kickOn = 0;
  let lastFrac = 0;
  let kickAmp = 1; // how hard the last kick hit, for the speakers
  let tod = DUSK;
  let calm = 0; // 1 in a calm passage: the dance slows
  let flow = 0; // 1 with no beat: the dance at half its pace, the formation drifts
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

  // per dancer: their dance, where they are in it (b, in kicks; they start far apart), and where it stands (x, z, yaw) with the
  // velocities of the spring that walks it to its formation place
  const dancers = [0, 1, 2, 3].map((i) => ({ show: null, b: 9 + i * 29, x: 0, z: 0, yaw: 0, vx: 0, vz: 0, vyaw: 0, offX: 0, offZ: 0 }));

  let tmp = null;
  function setup() {
    const { THREE } = S;
    const mk = () => Array.from({ length: S.people.joints }, () => new THREE.Quaternion());
    tmp = {
      nod: new THREE.Quaternion(),
      axisX: new THREE.Vector3(1, 0, 0),
      axisY: new THREE.Vector3(0, 1, 0),
      q: mk(),
      easy: standing(THREE, S.people),
      h: new THREE.Vector3(),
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
      d.show = program(THREE, S.people, [[STYLES[i].dance, PACE]], ROUND);
      d.mid = new THREE.Vector3(); // the middle of where the routine goes: that is put on their place
      for (let k = 0; k < 64; k += 1) { d.show.play((d.show.total * k) / 64, tmp.q, tmp.h); d.mid.addScaledVector(tmp.h, 1 / 64); }
      d.mid.y = 0;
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
    if (S.world.camera.aspect < 0.9) out.x *= 0.52; // a phone held upright: closer together, so nobody is cut off
    if (!paused && flow > 0.001) {
      // floating: each drifts round its place on slow loops of its own, and turns slowly
      const d = dancers[i];
      out.x += flow * 0.5 * Math.sin(clock * 0.13 + i * 1.7);
      out.z += flow * 0.4 * Math.sin(clock * 0.1 + i * 2.3 + 1);
      out.yaw += d.spinYaw || 0;
    }
    return out;
  }

  function setForm(next) {
    if (next === form) return;
    form = next;
    formKicks = kicks;
    nextShot(SHOT_FOR[form]);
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
      if (calm < 0.2 && sm.energy > 0.45 && kicks - formKicks >= 64 && kicks % 16 === 0) setForm(SEQUENCE[formStep++ % SEQUENCE.length]);
    }
    orbit += sec * 0.03 * live; // so slow that no foot is seen to slide

    // ---- dancers ----
    // the bob fades in and out with the kicks (no jump when they stop or return)
    kickOn += ((beatFrac >= 0 && !hold ? 1 : 0) - kickOn) * Math.min(1, sec * 1.5);
    // no beat: the dance slows (a little in a calm passage with a beat)
    const flowGoal = hold ? 0 : beatFrac < 0 ? 1 : calm * 0.35;
    flow += (flowGoal - flow) * Math.min(1, sec * (flowGoal > flow ? 0.7 : 1.2));
    const amp = Math.min(1, Math.max(live * (0.72 + 0.5 * sm.energy), live * 0.85 * flow) * Math.min(1.2, 0.4 + 0.6 * motionUser));
    if (beatFrac >= 0) lastFrac = beatFrac;
    const hit = bobShape(lastFrac) * kickOn * (0.35 + 0.65 * amp) * (1 - 0.5 * calm) * live;
    const groove = kickOn * (0.35 + 0.65 * amp) * (1 - 0.5 * calm) * live;
    const walk = 0.75; // the formation spring's rate (rad/s): about five seconds to a new place, a walk
    dancers.forEach((d, i) => {
      const body = world.dancers[i];
      const style = STYLES[i];
      // a passage with no beat plays the dance at half its pace; the hold on the kick lets go meanwhile
      d.b += (sec / beatLen) * (hold ? 0.25 : intro ? 0.6 : 1) * (1 - 0.5 * Math.max(calm, flow));
      if (beatFrac >= 0 && !hold && calm < 0.99) d.b -= wrapHalf(d.b - beatFrac) * Math.min(1, sec * 2.5 * (1 - calm)); // a steady pull onto the kick, never a jump
      d.spinYaw = (d.spinYaw || 0) + sec * style.spin * flow * live;
      const q = tmp.q;
      const a = amp * amp * (3 - 2 * amp);
      d.show.play(d.b, q, tmp.h);
      for (let j = 0; j < q.length; j += 1) q[j].slerp(tmp.easy[j], 1 - a);
      tmp.h.sub(d.mid).multiplyScalar(a);
      give(q, lastFrac, style.knees * groove, tmp.nod); // down on the kick, up between
      for (let k = 0; k < JOINT.length; k += 1) body.animated[k].quaternion.copy(q[JOINT[k]]);
      body.animated[2].quaternion.multiply(tmp.nod.setFromAxisAngle(tmp.axisX, hit * 0.04 * style.nod));
      body.animated[4].quaternion.multiply(tmp.nod.setFromAxisAngle(tmp.axisX, hit * 0.08 * style.nod));
      if (S.trace && i === S.trace.who) S.trace.rows.push([clock, d.b, beatFrac, hit, a]); // debug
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
      // where the routine has carried them round their place, and as high as it lifts them; whatever is lowest rests on the floor
      const cy = Math.cos(d.yaw), sy = Math.sin(d.yaw);
      body.hips.position.set(0, body.stand, 0);
      const gx = d.x + d.offX + tmp.h.x * cy + tmp.h.z * sy, gz = d.z + d.offZ + tmp.h.z * cy - tmp.h.x * sy;
      body.root.position.set(0, 0, 0);
      body.root.rotation.y = d.yaw;
      body.root.updateMatrixWorld(true);
      let low = 9;
      for (const foot of body.feet) {
        foot.bone.getWorldPosition(tmp.v);
        foot.x = tmp.v.x;
        foot.z = tmp.v.z;
        foot.h = tmp.v.y - foot.rest;
        low = Math.min(low, foot.h);
      }
      const lift = tmp.h.y;
      // a foot that stands stays where it stands, and the body goes round it: the step between two frames is taken from the feet
      // on the floor (each by how firmly it stands), and what is left between that and where the routine and the formation
      // want them is walked off slowly. In the air they go as the routine goes
      let mx = 0, mz = 0, firm = 0;
      for (let f = 0; f < 4; f += 1) {
        const foot = body.feet[f], up = Math.max(0, foot.h - low + lift), w = Math.max(0, 1 - up / 0.05) ** 2;
        if (foot.px !== undefined) { mx += w * (foot.px - foot.x); mz += w * (foot.pz - foot.z); firm += w; }
        foot.px = foot.x;
        foot.pz = foot.z;
      }
      if (d.px === undefined || Math.hypot(gx - d.px, gz - d.pz) > 2.5) { d.px = gx; d.pz = gz; d.gx = gx; d.gz = gz; d.high = lift - low; }
      const stand = Math.min(1, firm * 2), far = Math.hypot(gx - d.px, gz - d.pz), go = Math.min(1, sec * (0.5 + 2.0 * Math.max(0, far - 0.35)));
      d.px += firm > 0.001 ? (mx / firm) * stand + (gx - d.gx) * (1 - stand) : gx - d.gx;
      d.pz += firm > 0.001 ? (mz / firm) * stand + (gz - d.gz) * (1 - stand) : gz - d.gz;
      d.gx = gx;
      d.gz = gz;
      d.px += (gx - d.px) * go;
      d.pz += (gz - d.pz) * go;
      d.high = Math.max(lift - low - 0.015, d.high + (lift - low - d.high) * Math.min(1, sec * 22)); // up and down without a corner
      body.root.position.set(d.px, d.high, d.pz);
      for (const foot of body.feet) { foot.x += d.px; foot.z += d.pz; }
      if (S.trace && i === S.trace.who) S.trace.rows[S.trace.rows.length - 1].push(d.high, 0, ...body.feet.flatMap((f) => [f.x, f.h - low + lift, f.z])); // debug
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
    // Breathe opens on the ice dancer's chest, where Age of Innocence's last engraving has just turned into its skin (sleeves/cave.js); the view draws back from it
    const clip = app.clip, since = clip && clip.look === "sunshine" ? audio.currentTime - clip.start : 99;
    if (since > -0.5 && since < OPENING && !pov.on) {
      const chest = (tmp.chest ||= world.dancers[0].bones.find((b) => /Spine2$/.test(b.name)) || world.dancers[0].hips), k = Math.max(0, since / OPENING), e = k * k * k * (k * (k * 6 - 15) + 10);
      const at = chest.getWorldPosition(tmp.at ||= tmp.v.clone()); at.y += 0.11 * (1 - e); const yaw = dancers[0].yaw, near = (tmp.near ||= tmp.v.clone()).set(at.x + Math.sin(yaw) * 0.42, at.y + 0.05, at.z + Math.cos(yaw) * 0.42), D = cam.pos.distanceTo(at);
      const far = Math.exp(Math.log(0.35) + (Math.log(D) - Math.log(0.35)) * e), way = (tmp.way ||= tmp.v.clone()).copy(near).sub(at).normalize().lerp(tmp.v.copy(cam.pos).sub(at).normalize(), e).normalize();
      world.camera.position.copy(at).addScaledVector(way, far); world.camera.lookAt(at.lerp(cam.look, e ** 1.6));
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
