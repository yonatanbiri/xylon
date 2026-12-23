// Sunshine: after the "California Sunshine" cover. Four robot dancers in liquid skins (ice chrome with
// dark veins, yellow paint with magenta blots, a chrome mosaic, magenta camo) dance on a glossy liquid
// floor that mirrors them, under a magenta sunset with a white sun on the horizon and a rainbow; two PA
// stacks with gold cones stand behind them and teal dolphins leap out of the floor.
// Built with Three.js (vendor/three, loaded only when this look is picked) from code and one baked file
// (data/sunshine: the robot body and CMU motion-capture dances, see analysis/sunshine-bake.mjs).
//
// Music: every dancer steps from beat mark to beat mark of its dance, one mark per kick (or two, or half,
// whatever keeps the dance near its own pace), phase-locked to the kicks, so the steps land on the kick.
// How much they dance follows the passage's intensity: a breakdown eases them toward a slow idle sway,
// a build brings them back, full sections dance all out, and every kick drops their hips and nods their
// heads. The cones pump on the kick (woofers) and the hats (tweeters); the floor's pools breathe with the
// bass and its pattern flows toward the viewer with the drive; the coloured rims swell with the bass;
// the rainbow shimmers on the beat and glows with the pads and leads; the clouds drift with the energy.
// Dolphins leap on drops and every eight bars of a full section, landing on the bar. The camera holds a
// shot per phrase and eases to the next (front, low looking up at the sky, three-quarter, high wide);
// a drop pushes in.
// Pause: the dancers settle into the idle, the camera eases back to a wide calm shot, the rims dim.

import { log, describeError } from "../core/log.js";
import { fetchData, SECTION } from "../core/util.js";

const V = 2; // data/sunshine version
const TAU = Math.PI * 2;
const SPOTS = [
  { x: -2.5, z: 0.25 },
  { x: -0.85, z: -0.7 },
  { x: 0.95, z: 0.05 },
  { x: 2.6, z: -0.95 },
];
const SHOTS = [
  { pos: [0, 1.05, 6.1], look: [0, 1.5, -2] }, // front, like the cover
  { pos: [-1.7, 0.42, 4.9], look: [0.3, 1.95, -3] }, // low, looking up at the sky
  { pos: [3.1, 1.4, 5.3], look: [-0.4, 1.25, -2] }, // three-quarter
  { pos: [0.3, 2.5, 8.6], look: [0, 1.05, -3] }, // high wide
];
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
const REST_SHOT = { pos: [0, 1.6, 10.5], look: [0, 1.35, -2] };

let shared = null;
let loading = null;

function decodeClips(meta, bin) {
  const nb = meta.anim.length;
  return meta.clips.map((c) => ({
    name: c.name,
    frames: c.frames,
    q: new Int16Array(bin, c.quats, c.frames * nb * 4),
    h: new Float32Array(bin, c.hips, c.frames * 3),
    marks: c.marks || null,
    period: c.period || 0,
  }));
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
    import("../../vendor/three/addons/Reflector.js"),
    import("./sunshine-world.js"),
    fetchData(`data/sunshine/sunshine.json?v=${V}`),
    fetchData(`data/sunshine/sunshine.bin?v=${V}`, "arrayBuffer"),
  ])
    .then(([THREE, { Reflector }, { buildWorld }, meta, bin]) => {
      const small = Math.min(innerWidth, innerHeight) < 600;
      const world = buildWorld(THREE, Reflector, meta, bin, canvas, { mirror: { w: 512, h: 512, msaa: small ? 0 : 4 } });
      shared = { THREE, world, canvas, meta, clips: decodeClips(meta, bin), small };
      if (window.xylon) window.xylon.sunshine = shared; // debug handle
      log("sunshine-ready", { ms: Math.round(performance.now() - started), clips: meta.clips.length });
      return shared;
    })
    .catch((error) => {
      log("sunshine-failed", describeError(error));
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

export function createSunshine(app) {
  const audio = app.audio.el;
  let alive = true;
  let S = null; // shared, once loaded
  let ready = false;
  // music, smoothed for the slow movers; the kick stays instant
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
  let shimmer = 0;
  let trackNow = -1;
  const cam = { pos: null, look: null };

  // per dancer: which dance, where in it (u in beat marks), the one it is leaving, its idle clock
  const dancers = SPOTS.map((spot, i) => ({ spot, clip: 1 + i, u: 0, kpb: 1, prev: null, fade: 1, idleT: i * 1.7, yaw: 0 }));

  let tmp = null;
  function setup() {
    const { THREE, world } = S;
    const nb = S.meta.anim.length;
    const mk = () => Array.from({ length: nb }, () => new THREE.Quaternion());
    tmp = {
      qa: new THREE.Quaternion(),
      qb: new THREE.Quaternion(),
      nod: new THREE.Quaternion(),
      axisX: new THREE.Vector3(1, 0, 0),
      idle: mk(),
      dance: mk(),
      old: mk(),
      idleH: new THREE.Vector3(),
      danceH: new THREE.Vector3(),
      oldH: new THREE.Vector3(),
      v: new THREE.Vector3(),
      look: new THREE.Vector3(),
    };
    cam.pos = new THREE.Vector3(...REST_SHOT.pos);
    cam.look = new THREE.Vector3(...REST_SHOT.look);
    world.dancers.forEach((d, i) => {
      const spot = SPOTS[i];
      d.root.position.set(spot.x, 0, spot.z);
      d.root.rotation.y = Math.atan2(-spot.x, 8 - spot.z) * 0.55;
    });
    // each dancer starts on a different dance
    dancers.forEach((d, i) => pickClip(d, i, true));
    resize();
    S.canvas.hidden = false;
    ready = true;
  }

  function sample(clip, f, outQ, outH) {
    const nb = outQ.length;
    const x = Math.max(0, Math.min(clip.frames - 1.001, f));
    const i = Math.floor(x);
    const t = x - i;
    const q = clip.q;
    for (let b = 0; b < nb; b += 1) {
      const o = (i * nb + b) * 4;
      const p = o + nb * 4;
      tmp.qa.set(q[o] / 32767, q[o + 1] / 32767, q[o + 2] / 32767, q[o + 3] / 32767).normalize();
      tmp.qb.set(q[p] / 32767, q[p + 1] / 32767, q[p + 2] / 32767, q[p + 3] / 32767).normalize();
      outQ[b].slerpQuaternions(tmp.qa, tmp.qb, t);
    }
    const h = clip.h;
    outH.set(h[i * 3] + (h[i * 3 + 3] - h[i * 3]) * t, h[i * 3 + 1] + (h[i * 3 + 4] - h[i * 3 + 1]) * t, h[i * 3 + 2] + (h[i * 3 + 5] - h[i * 3 + 2]) * t);
  }

  // frame of a dance at beat position u (marks are frame numbers)
  function frameAt(clip, u) {
    const m = clip.marks;
    const k = Math.max(0, Math.min(m.length - 2, Math.floor(u)));
    return m[k] + (m[k + 1] - m[k]) * (u - k);
  }

  function pickClip(d, i, first) {
    const n = S.clips.length - 1; // clip 0 is the idle
    const taken = new Set(dancers.filter((o) => o !== d).map((o) => o.clip));
    let c = 1 + ((d.clip + i + Math.floor(Math.random() * n)) % n);
    for (let tries = 0; tries < n && taken.has(c); tries += 1) c = 1 + (c % n);
    if (!first) d.prev = { clip: d.clip, u: d.u, kpb: d.kpb };
    d.clip = c;
    const clip = S.clips[c];
    d.kpb = kicksPerMark(clip.period, 60 / 145);
    d.u = first ? Math.random() * (clip.marks.length - 3) : 0;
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
    // keep the dancers in frame on a tall screen: at least ~54 degrees across
    const vFov = Math.max(40, Math.min(78, (2 * Math.atan(Math.tan((27 * Math.PI) / 180) / aspect) * 180) / Math.PI));
    world.camera.fov = vFov;
    world.camera.updateProjectionMatrix();
    const rt = world.floor.mesh.getRenderTarget();
    const scale = S.small ? 0.5 : 0.6;
    rt.setSize(Math.max(256, Math.round(v.pxW * scale)), Math.max(256, Math.round(v.pxH * scale)));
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
    const sec = dt / 60;
    clock += sec;
    const paused = audio.paused;
    const intro = paused && !!app.intro;
    const hold = paused && !intro;
    const wakeGoal = hold ? 0 : 1;
    wake += (wakeGoal - wake) * Math.min(1, (wakeGoal < wake ? 0.06 : 0.04) * dt);
    rest = Math.max(app.rest, 1 - wake);
    const live = 1 - rest;
    const user = app.lookUser;
    const motionUser = Math.max(0.2, Math.min(1.6, (user.motion || 1) / 1));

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
    if (L.beat && !hold) kicks += 1;

    // ---- dancers ----
    const amp = Math.min(1, live * (0.28 + 0.85 * sm.energy) * motionUser);
    const breakdown = L.section === SECTION.break || (L.section === SECTION.none && sm.energy < 0.2);
    dancers.forEach((d, i) => {
      const body = world.dancers[i];
      const clip = S.clips[d.clip];
      const kpb = d.kpb * (breakdown ? 2 : 1);
      const pace = hold ? 0.25 : intro ? 0.5 : 1;
      d.u += (sec / (beatLen * kpb)) * pace;
      if (L.beat && !hold) {
        // lock: on a kick the dance should sit on a mark (or half a mark, two kicks to a mark)
        const pos = d.u * kpb - (L.beatPhase || 0);
        const err = pos - Math.round(pos);
        d.u -= (err / kpb) * 0.7;
      }
      if (d.prev) {
        d.prev.u += (sec / (beatLen * d.prev.kpb * (breakdown ? 2 : 1))) * pace;
        d.fade = Math.min(1, d.fade + sec / (beatLen * 2));
        if (d.fade >= 1) d.prev = null;
      }
      if (d.u >= clip.marks.length - 2) pickClip(d, i, false);
      const now = S.clips[d.clip];
      sample(now, frameAt(now, d.u), tmp.dance, tmp.danceH);
      if (d.prev) {
        const was = S.clips[d.prev.clip];
        sample(was, frameAt(was, Math.min(d.prev.u, was.marks.length - 1.01)), tmp.old, tmp.oldH);
        const f = d.fade * d.fade * (3 - 2 * d.fade);
        for (let b = 0; b < tmp.dance.length; b += 1) tmp.dance[b].slerp(tmp.old[b], 1 - f);
        tmp.danceH.lerp(tmp.oldH, 1 - f);
      }
      d.idleT += sec * (0.6 + 0.4 * live);
      const idle = S.clips[0];
      sample(idle, (d.idleT * S.meta.fps) % (idle.frames - 1), tmp.idle, tmp.idleH);
      const a = amp * (0.92 + 0.08 * Math.sin(i * 1.7));
      for (let b = 0; b < tmp.dance.length; b += 1) body.animated[b].quaternion.slerpQuaternions(tmp.idle[b], tmp.dance[b], a);
      body.hips.position.lerpVectors(tmp.idleH, tmp.danceH, a);
      // every kick: the knees bend (thigh forward, shin back, foot level, so the feet stay planted and
      // the hips drop about 45 cm x phi^2), the chest dips and the head nods
      const hit = kick * (0.35 + 0.65 * amp);
      const phi = 0.42 * hit;
      for (const [b, k] of BOUNCE) body.animated[b].quaternion.multiply(tmp.nod.setFromAxisAngle(tmp.axisX, phi * k));
      body.hips.position.y -= 45 * (1 - Math.cos(phi)) * 2;
      body.animated[2].quaternion.multiply(tmp.nod.setFromAxisAngle(tmp.axisX, hit * 0.07));
      body.animated[4].quaternion.multiply(tmp.nod.setFromAxisAngle(tmp.axisX, hit * 0.16));
      // contact shadow under the hips
      const fu = world.floor.uniforms.uFeet.value[i];
      body.hips.getWorldPosition(tmp.v);
      fu.set(tmp.v.x, tmp.v.z, 0.5 + 0.1 * a, 0.7);
    });

    // ---- skins: the liquid patterns flow with the bass and catch the kick ----
    world.dancers.forEach((d, i) => {
      const u = d.skin.userData.u;
      u.uFlow.value.x += sec * (0.03 + sm.bass * 0.25) * (i % 2 ? 1 : -1);
      u.uFlow.value.y += sec * (0.05 + sm.drive * 0.3);
      u.uGlow.value = kick * 0.12 * live;
    });
    world.shared.uSat.value = Math.max(0, Math.min(1.4, (user.color || 1) * 1.0));

    // ---- speakers ----
    world.speakers.forEach((s) => {
      s.cones.forEach((c, k) => {
        const woofer = k < 2;
        const push = woofer ? kick * 0.11 + sm.sub * 0.03 : (L.hats || 0) * live * 0.05;
        c.cone.position.z = c.lift + c.R * push;
        c.surround.position.z = c.lift + c.R * (push * 0.5 - 0.01);
      });
    });

    // ---- floor, sky, rainbow, lights ----
    const fl = world.floor.uniforms;
    fl.uTime.value = clock;
    fl.uFlow.value += sec * (0.04 + sm.drive * 0.5) * (hold ? 0.2 : 1);
    fl.uBreath.value = sm.bass;
    fl.uKick.value = kick * live;
    const sky = world.sky.uniforms;
    sky.uTime.value = clock;
    sky.uCloud.value += sec * (0.01 + sm.energy * 0.05);
    sky.uSun.value = 0.85 + sm.sub * 0.35 * live;
    if (L.beat && !hold) shimmer += 1.2;
    shimmer += sec * (0.6 + sm.lead * 2);
    world.rainbow.uniforms.uShimmer.value = shimmer;
    world.rainbow.uniforms.uGlow.value = 0.55 + (sm.pad * 0.5 + sm.lead * 0.35) * live;
    const rim = 10 + 34 * sm.bass * live + 6 * kick * live;
    world.rimA.intensity = rim;
    world.rimB.intensity = rim * 0.9;
    world.renderer.toneMappingExposure = (0.82 + 0.2 * live) * Math.max(0.6, Math.min(1.5, user.glow || 1));

    // ---- dolphins: on drops, and every eight bars of a full section, landing on the bar ----
    const dropNow = (L.dropFlash || 0) > 0.95 && clock - lastDrop > 4;
    if (dropNow) {
      lastDrop = clock;
      push = 1;
      launch(0, beatLen * 8, 4.2);
      launch(1, beatLen * 8, 3.6);
    } else if (L.beat && !hold && L.section === SECTION.full && kicks % 32 === 0) launch(kicks % 3, beatLen * 8, 3 + Math.random());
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
    if (L.section !== section) {
      section = L.section;
      if (live > 0.5 && clock - shotSince > 6) nextShot();
    }
    if (live > 0.5 && clock - shotSince > beatLen * 64) nextShot();
    push = Math.max(0, push - sec * 0.35);
    const shot = SHOTS[shotIndex];
    const w = Math.min(1, rest * 1.4);
    const gx = shot.pos[0] + (REST_SHOT.pos[0] - shot.pos[0]) * w;
    const gy = shot.pos[1] + (REST_SHOT.pos[1] - shot.pos[1]) * w;
    const gz = shot.pos[2] + (REST_SHOT.pos[2] - shot.pos[2]) * w;
    const zoomUser = Math.max(0.6, Math.min(1.5, user.zoom || 1));
    const pushK = 1 - 0.16 * Math.sin(Math.min(1, push) * Math.PI * 0.5);
    const drift = clock * 0.045;
    const tx = gx + Math.sin(drift) * 0.9;
    const ty = gy + Math.sin(drift * 1.3) * 0.12 - kick * 0.02 * live;
    const tz = gz * pushK / zoomUser;
    const k = Math.min(1, sec * 0.55);
    cam.pos.x += (tx - cam.pos.x) * k;
    cam.pos.y += (ty - cam.pos.y) * k;
    cam.pos.z += (tz - cam.pos.z) * k;
    const lx = shot.look[0] + (REST_SHOT.look[0] - shot.look[0]) * w;
    const ly = shot.look[1] + (REST_SHOT.look[1] - shot.look[1]) * w;
    const lz = shot.look[2] + (REST_SHOT.look[2] - shot.look[2]) * w;
    cam.look.x += (lx - cam.look.x) * k;
    cam.look.y += (ly - cam.look.y) * k;
    cam.look.z += (lz - cam.look.z) * k;
    world.camera.position.copy(cam.pos);
    world.camera.position.y -= kick * 0.015 * live;
    world.camera.lookAt(cam.look);
    world.sky.mesh.position.copy(world.camera.position);

    world.renderer.render(world.scene, world.camera);
  }

  function nextShot() {
    shotIndex = (shotIndex + 1 + Math.floor(Math.random() * (SHOTS.length - 1))) % SHOTS.length;
    shotSince = clock;
  }

  function launch(n, dur, apex) {
    const dp = S.world.dolphins[n % S.world.dolphins.length];
    if (dp.t < 1) return;
    const side = Math.random() < 0.5 ? -1 : 1;
    const z = -8 - Math.random() * 6;
    dp.from.set(side * (3 + Math.random() * 3), 0, z - 1 + Math.random() * 2);
    dp.to.set(-side * (2 + Math.random() * 3), 0, z + (Math.random() - 0.5) * 3);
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
      if (ready && !audio.paused) nextShot();
    },
    key() {
      return null;
    },
    dispose() {
      alive = false;
      if (S) S.canvas.hidden = true;
    },
  };
}
