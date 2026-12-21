// Relic: a lit 3D object that keeps changing shape. Shapes come from relic-shapes.js: six families
// (rings, smooth forms, boxes and pyramids, spike balls, knots and coils, blooms) with random
// proportions, so no two repeat. A new one lands on a kick every 1.5-3.2 s (sooner when it's
// intense), and at once on a new section or drop. It is always the candidate closest to the shape on
// screen that the music asks for, so every morph is similar to similar, while over a track the form
// wanders through every family. The sigil points flow between shapes, turn in 3D with yaw/pitch/roll
// kicked by the beat, and are drawn as Lambert-lit pixel squares in three shells at screen
// resolution, centred and sized to always fit the screen.
// Locked to the hits the way Portal is: the form puffs out where its band's accents hit (what just
// changed, not the steady loudness) and those shells light up; the turn steps on each kick and settles
// between, instead of turning at a steady rate. The intro and the pause are unchanged by it.

import { clamp01 } from "../core/util.js";

// sine table for the per-point colour waves (Math.sin per point per frame was a large share of the frame)
const SIN_N = 4096;
const SIN_M = SIN_N - 1;
const SIN_K = SIN_N / (Math.PI * 2);
const SIN_Q = SIN_N / 4;
const ST = new Float32Array(SIN_N);
for (let i = 0; i < SIN_N; i += 1) ST[i] = Math.sin(i / SIN_K);
const fsin = (x) => ST[((x * SIN_K) | 0) & SIN_M];
const fcos = (x) => ST[(((x * SIN_K) | 0) + SIN_Q) & SIN_M];
import { spectrum } from "../core/spectrum.js";
import { pointNet } from "../core/sigil.js";
import { driveLook } from "../core/drive.js";
import { createAccents } from "../core/accents.js";
import { createFlavour } from "../gfx/flavour.js";
import { createShapePool, makeGenome, makeShape, pickFamily } from "./relic-shapes.js";

export function createRelic(app) {
  const acc = createAccents();
  let kp = 0; // the kick's surge: 1 on the beat, gone in about a fifth of a second
  let sinceKick = 9;
  let surge = 1;
  let accLive = 0;
  const audio = app.audio.el;
  const { wave, freq } = app.audio;
  const canvas = app.stage;
  const ctx = canvas.getContext("2d");
  const field = document.createElement("canvas");
  const fieldCtx = field.getContext("2d");
  const feedback = document.createElement("canvas");
  const feedbackCtx = feedback.getContext("2d");
  const flavour = createFlavour({ sat: [0.86, 0.78, 0.58], satDefault: 1 });
  const fl = flavour.cur;
  const look = { glow: 1, pixel: 4, zoom: 1, spin: 1, folds: 0, trail: 1, motion: 1, morph: 1, color: 1, depth: 1 };
  const morphOut = { x: 0, y: 0, z: 0 };
  const posed = { x: 0, y: 0, z: 0, persp: 1, vx: 0, vy: 0 };
  let fieldImage = null;
  let field32 = null;
  let W = 1;
  let H = 1;
  let box = [0, 0, 0, 0]; // drawn area this frame: x0, y0, x1, y1
  let lastBox = [0, 0, 0, 0];
  let pixels = null;
  let pool = null; // candidate shapes, built in the background
  let shapeHold = 0;
  let clock = 0; // seconds of play
  let lastDrop = -9;
  let shapeA = null;
  let shapeB = null;
  let shapeBlend = 1;
  let blendTime = 0.6;
  let pump = 1;
  let shapeSection = -1;
  let introTrack = -1; // the track whose colours the intro is showing
  let time = 0;
  let phase = 0;
  let frameDt = 1;
  let zoom = 1;
  let spin = 0;
  let yaw3 = 0.18;
  let pitch3 = 0.32;
  let roll3 = 0.08;
  let zoomPhase = 0;
  let punch = 0;
  let rest = 1;

  pointNet(3).then((net) => {
    pixels = net;
    pool = createShapePool(net);
    seedLive();
  });

  // the field is the screen at device resolution, drawn 1:1 (no rescale, so every square stays crisp)
  function resize() {
    W = field.width = app.view.pxW;
    H = field.height = app.view.pxH;
    fieldImage = fieldCtx.createImageData(W, H);
    field32 = new Uint32Array(fieldImage.data.buffer);
    box = [W, H, 0, 0];
    lastBox = [0, 0, W, H];
    feedback.width = app.view.pxW;
    feedback.height = app.view.pxH;
    fieldCtx.imageSmoothingEnabled = false;
    feedbackCtx.imageSmoothingEnabled = false;
  }
  resize();

  // A new shape every 1.5-3.2 s (sooner when it's intense), landing on a kick, and at once on a new
  // section or drop. The pool offers candidates; the one picked is the closest to the shape on screen
  // that the music asks for (reach: how far points may travel, wider when it's intense or on drops).
  function arrive(next, blendSec) {
    if (shapeB && shapeBlend < 1) {
      // bake the half-done morph so the new one starts from what is on screen
      const t = shapeBlend * shapeBlend * (3 - 2 * shapeBlend);
      const n = pixels.count;
      const x = new Float32Array(n);
      const y = new Float32Array(n);
      const z = new Float32Array(n);
      for (let i = 0; i < n; i += 1) {
        x[i] = shapeA.x[i] + (shapeB.x[i] - shapeA.x[i]) * t;
        y[i] = shapeA.y[i] + (shapeB.y[i] - shapeA.y[i]) * t;
        z[i] = shapeA.z[i] + (shapeB.z[i] - shapeA.z[i]) * t;
      }
      shapeA = { x, y, z };
    } else shapeA = shapeB;
    shapeB = next.shape;
    pool.setAnchor(next.genome);
    shapeBlend = 0;
    blendTime = blendSec;
  }

  function firstShape(levels) {
    const genome = makeGenome(pickFamily(levels, null));
    shapeA = shapeB = makeShape(pixels, genome);
    shapeBlend = 1;
    pool.setAnchor(genome);
  }

  function chooseShape(levels) {
    const heat = levels.intensity || 0;
    const step = (frameDt || 1) / 60;
    pool.work(levels);
    clock += step;
    shapeHold -= step;
    shapeBlend = Math.min(1, shapeBlend + step / blendTime);
    if (app.intro && audio.paused) {
      // before the first play: on the heartbeat, every four beats, a step to a neighbouring shape
      if (shapeHold > 0 || shapeBlend < 1 || pool.size < 3 || !levels.beat) return;
      const next = pool.next(shapeB, levels, 0.1, false);
      if (next) arrive(next, 2);
      shapeHold = 3.5;
      return;
    }
    if (rest > 0.55) {
      // paused or silent: drift slowly into a close neighbour every few seconds
      if (shapeHold > 0 || shapeBlend < 1 || pool.size < 3) return;
      const next = pool.next(shapeB, levels, 0.06, false);
      if (next) arrive(next, 2.6);
      shapeHold = 5.5;
      return;
    }
    const section = levels.section || 0;
    const drop = (levels.dropFlash || 0) > 0.55 && clock - lastDrop > 6;
    const newSection = shapeSection >= 0 && section !== shapeSection;
    shapeSection = section;
    const due = shapeHold <= 0 && (levels.beat || shapeHold < -0.9);
    if (!(drop || newSection || due) || pool.size < 3) return;
    if (drop) lastDrop = clock;
    const reach = 0.07 + heat * 0.06 + (drop ? 0.08 : newSection ? 0.04 : 0);
    const next = pool.next(shapeB, levels, reach, drop || newSection || shapeHold < -2.5);
    if (!next) return;
    const beatLen = levels.beatLen || 0.43;
    arrive(next, drop ? beatLen : Math.min(1.4, beatLen * (heat > 0.6 ? 1.5 : 2.5)));
    shapeHold = 1.5 + (1 - heat) * 1.7;
  }

  function morphTarget(i, levels, evolution, amp) {
    const rad = pixels.radius[i];
    const t = shapeBlend * shapeBlend * (3 - 2 * shapeBlend);
    // the form puffs out where its frequency band is loud (sub at the core, air at the rim) and
    // pumps with the kick and bass
    const inflate = accLive > 0
      ? (1 + ((acc.at(rad) - 0.25) * 0.11 * accLive + (spectrum.at(rad) - 0.28) * (0.02 + (levels.kick || 0) * 0.02) * (1 - accLive)) + amp * 0.012) * pump // each band's hit puffs out its shell
      : (1 + (spectrum.at(rad) - 0.28) * (0.02 + (levels.kick || 0) * 0.02) + amp * 0.012) * pump;
    const tx = (shapeA.x[i] + (shapeB.x[i] - shapeA.x[i]) * t) * inflate;
    const ty = (shapeA.y[i] + (shapeB.y[i] - shapeA.y[i]) * t) * inflate;
    const tz = (shapeA.z[i] + (shapeB.z[i] - shapeA.z[i]) * t) * inflate;
    const form = clamp01((0.96 + evolution * 0.06) * (0.9 + look.morph * 0.16));
    morphOut.x = pixels.hx[i] * (1 - form) * 0.04 + tx * (0.96 + form * 0.04);
    morphOut.y = pixels.hy[i] * (1 - form) * 0.04 + ty * (0.96 + form * 0.04);
    morphOut.z = tz;
    return morphOut;
  }

  function project3(x, y, z, yawC, yawS, pitchC, pitchS, rollC, rollS) {
    const x0 = x * rollC - y * rollS;
    const y0 = x * rollS + y * rollC;
    const x1 = x0 * yawC + z * yawS;
    const z1 = -x0 * yawS + z * yawC;
    const y1 = y0 * pitchC - z1 * pitchS;
    const z2 = y0 * pitchS + z1 * pitchC;
    const zSafe = Math.max(-1.2, Math.min(2.3, z2));
    const persp = (1.12 + punch * 0.2) / (1.12 + punch * 0.2 + zSafe + 0.26);
    posed.x = x1 * persp;
    posed.y = y1 * persp;
    posed.z = zSafe;
    posed.persp = persp;
    posed.vx = x1;
    posed.vy = y1;
  }

  function writePixel(x, y, r, g, b, pixel) {
    const px = x | 0;
    const py = y | 0;
    if (px < 0 || py < 0 || px > W - pixel || py > H - pixel) return;
    if (px < box[0]) box[0] = px;
    if (py < box[1]) box[1] = py;
    if (px + pixel > box[2]) box[2] = px + pixel;
    if (py + pixel > box[3]) box[3] = py + pixel;
    const packed = (255 << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
    for (let oy = 0; oy < pixel; oy += 1) {
      let idx = (py + oy) * W + px;
      for (let ox = 0; ox < pixel; ox += 1, idx += 1) {
        const prev = field32[idx];
        if (!prev) field32[idx] = packed;
        else {
          const nr = Math.max(prev & 255, r & 255);
          const ng = Math.max((prev >> 8) & 255, g & 255);
          const nb = Math.max((prev >> 16) & 255, b & 255);
          field32[idx] = (255 << 24) | (nb << 16) | (ng << 8) | nr;
        }
      }
    }
  }

  // on play, start mid-form instead of from the still sigil
  function seedLive() {
    if (!pixels || audio.paused) return;
    app.rest = rest = 0;
    let drift = 0;
    const n = Math.min(48, pixels.count);
    for (let i = 0; i < n; i += 1) drift += Math.abs(pixels.px[i] - pixels.hx[i]) + Math.abs(pixels.py[i] - pixels.hy[i]);
    if (n && drift / n > 0.1) return;
    time = Math.max(time, (audio.currentTime || 0) * 0.42);
    const dummy = { intensity: 0.74, kick: 0.48, bass: 0.52, pad: 0.4, lead: 0.42, hats: 0.3, dropFlash: 0, section: 1, beat: false };
    firstShape(dummy);
    for (let i = 0; i < pixels.count; i += 1) {
      const m = morphTarget(i, dummy, 1, 0);
      pixels.px[i] = m.x;
      pixels.py[i] = m.y;
      pixels.pz[i] = m.z;
      pixels.vx[i] = (pixels.seed[i] - 0.5) * 0.012;
      pixels.vy[i] = (pixels.radius[i] - 0.5) * 0.01;
      pixels.vz[i] = (pixels.seed[i] - 0.4) * 0.01;
    }
  }

  function frame(levels) {
    frameDt = app.frameDt;
    rest = app.rest;
    // before the first play the intro heartbeat drives it, gently
    const intro = app.intro && audio.paused;
    const beatK = intro ? 0.4 : 1;
    // the beat kicks the turn: yaw forward, pitch and roll alternate
    if (levels.music && levels.beat) {
      phase += 1;
      punch = (0.55 + levels.kick * 0.5) * beatK;
      yaw3 += (0.08 + levels.kick * 0.12) * beatK;
      pitch3 += (phase % 2 ? 1 : -1) * (0.05 + levels.kick * 0.07) * beatK;
      roll3 += (phase % 3 ? 1 : -1) * (0.04 + (levels.hats || 0) * 0.05) * beatK;
    }
    // and every eight heartbeats it takes on another track's colours
    if (intro && levels.beat && levels.count > 0 && levels.count % 8 === 0 && app.tracks.list.length > 1) {
      introTrack = ((introTrack < 0 ? Math.max(0, app.tracks.current) : introTrack) + 1) % app.tracks.list.length;
      flavour.setTrack(app.tracks.list[introTrack], introTrack, false);
    }
    if ((levels.dropFlash || 0) > 0.55) punch = Math.max(punch, 0.88);

    // clear what was drawn last frame
    if (box[2] > box[0]) field32.fill(0, box[1] * W, box[3] * W);
    lastBox = box;
    box = [W, H, 0, 0];
    if (!pixels) return;
    if (!shapeB) firstShape(levels);

    const progress = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.currentTime / audio.duration : 0;
    flavour.blend(Math.min(1, (intro ? 0.03 : audio.paused ? 0.14 : 0.1) * frameDt));
    driveLook(look, app.lookUser, levels, { dynamic: app.lookDynamic, rest, punch, variant: "relic" });
    const heat = levels.intensity * (1 - rest * 0.82);
    const live = levels.drive * (1 - rest * 0.86);
    const motion = 1 - rest * 0.72; // at rest it is the look in a quiet breakdown: calm, never frozen
    const wait = rest;
    const lead = levels.lead || 0;
    const kick = levels.kick || 0;
    const bass = levels.bass || 0;
    const hats = levels.hats || 0;
    const playingLock = !audio.paused && !intro;
    acc.update(frameDt, !audio.paused || intro, intro ? 0.7 : rest);
    sinceKick = levels.beat ? 0 : sinceKick + frameDt / 60;
    kp = levels.beat && playingLock ? 1 : kp * Math.pow(0.88, frameDt);
    surge = playingLock && sinceKick < 1.5 ? 0.3 + 2.4 * kp : 1; // the turn steps on the kick
    accLive = playingLock ? 1 - rest : 0; // the intro and the pause stay exactly the original
    const morphCycle = 0.5 + 0.5 * Math.sin(time * (0.12 + motion * 3.45) + phase * 0.72);
    const evolution = Math.min(1, (0.18 + morphCycle * (0.04 + motion * 0.44) + heat * 0.22 + progress * 0.12) * look.morph) * (1 - rest);
    time += ((0.048 + heat * 0.078 + live * 0.038 + lead * 0.032) * (1 - rest) + 0.0012 * wait) * frameDt;
    zoomPhase += ((0.038 + heat * 0.052 + kick * 0.04) * (1 - rest) + 0.001 * wait) * frameDt;
    punch *= Math.pow(audio.paused || rest > 0.55 ? 0.28 : 0.76, frameDt);
    const breath = Math.sin(zoomPhase);
    const playZoom = Math.max(0.78, Math.min(1.02, (0.82 + heat * 0.06 + breath * (0.08 + heat * 0.04) * fl.breathMul + Math.max(bass, kick) * 0.04 + punch * (0.05 + heat * 0.05)) * look.zoom));
    const idleZoom = Math.max(0.62, Math.min(0.8, (0.66 + breath * 0.02) * look.zoom));
    zoom += (playZoom * (1 - rest) + idleZoom * rest - zoom) * ((0.28 + heat * 0.12) * (1 - rest) + 0.62 * rest);
    spin += ((0.007 + heat * 0.018 + lead * 0.014 + punch * (0.028 + heat * 0.024)) * (1 - rest) * surge + 0.0015 * wait) * look.spin * fl.spinMul * frameDt;
    yaw3 += ((0.018 + heat * 0.028 + lead * 0.034 + punch * 0.045 + (levels.dropFlash || 0) * 0.07) * (1 - rest) * surge + 0.0028 * wait) * look.spin * fl.spinMul * frameDt;
    pitch3 += ((0.014 + bass * 0.022 + kick * 0.02 + punch * 0.024) * (1 - rest) * look.depth + 0.0012 * wait) * look.spin * frameDt;
    roll3 += ((0.01 + hats * 0.026 + lead * 0.016 + punch * 0.02) * (1 - rest) * surge + 0.0009 * wait) * look.spin * fl.spinMul * frameDt;
    const yawC = Math.cos(yaw3);
    const yawS = Math.sin(yaw3);
    const pitchC = Math.cos(pitch3);
    const pitchS = Math.sin(pitch3);
    const rollC = Math.cos(roll3);
    const rollS = Math.sin(roll3);

    // size on screen: the music swells it, a soft ceiling keeps the whole object on screen
    const swell = (0.52 + heat * 0.12 + Math.max(bass, kick) * 0.06 + (levels.pad || 0) * 0.04 + look.depth * 0.06) * zoom;
    const fit = swell <= 0.55 ? swell : 0.55 + 0.15 * Math.tanh((swell - 0.55) / 0.15);
    // the kick hits the whole object on its own frame (no spring in between), like the other looks
    const moveK = 0.15 + 0.85 * Math.min(1, look.motion / 1.75); // Motion: how hard the music moves the object
    const pop = kick * (1 - rest) * moveK;
    const body = Math.min(W, H) * fit * (1 + pop * (0.07 + heat * 0.09));
    const flare = 1 + pop * (0.3 + heat * 0.3) + (intro ? (levels.pulse || 0) * 0.22 : 0); // the intro heartbeat glows
    const pixelK = zoom / 1.697; // dots keep their old size on screen
    const cx = W / 2;
    const cy = H / 2;
    pump = 1 + (kick * (0.1 + heat * 0.08) + bass * 0.05 + (levels.pad || 0) * 0.03) * moveK;
    const homePull = 0.78 - heat * 0.04 + rest * 0.12;
    const damping = (0.52 - heat * 0.04 - lead * 0.015) * (1 + rest * 0.28);
    const speedCap = (0.18 + heat * 0.08) * (1 - rest * 0.8);
    chooseShape(levels);

    const shimmer = (intro ? 0.6 : 1 - rest) * look.color; // the intro keeps its colour; a pause goes quiet
    const satAmt = (1.55 + look.color * 1.05) * fl.satMul;
    const shellScale = 1 + (0.08 + look.depth * 0.1 + kick * 0.05) * (1 - rest * 0.4);
    const { px: PX, py: PY, pz: PZ, vx: VX, vy: VY, vz: VZ, r: R, g: G, b: B } = pixels;
    for (let i = 0; i < pixels.count; i += 1) {
      const ang = pixels.angle[i];
      const seed = pixels.seed[i];
      const rad = pixels.radius[i];
      const amp = ((wave[Math.floor(((ang + Math.PI) / (Math.PI * 2)) * (wave.length - 1))] - 128) / 128) * motion;
      const liveBand = freq[Math.min(freq.length - 1, Math.floor(rad * freq.length * 0.75))] / 255;
      const specBand = accLive > 0 ? acc.at(rad) : spectrum.at(rad);
      const band = (specBand * 0.75 + liveBand * 0.25) * motion;
      const m = morphTarget(i, levels, evolution, amp);
      const tx = m.x;
      const ty = m.y;
      const tz = m.z;
      const roleLead = seed > 0.58 && seed <= 0.86;
      const roleHat = seed > 0.86;
      const roleBass = seed <= 0.3;
      const swirl = (0.0015 + heat * 0.004 + (roleLead ? lead * 0.004 : 0)) * (seed > 0.5 ? 1 : -1) * motion * look.motion * fl.swirlMul;
      const burst = (levels.beat && roleBass ? 0.004 + heat * 0.006 : 0) * look.motion;
      const noise = (seed - 0.5) * (0.0008 + heat * 0.0016 + (roleHat ? hats * 0.006 : 0)) * motion * look.motion;
      const radial = (((roleBass ? kick : bass) - 0.32) * (0.004 + heat * 0.005) + amp * 0.006 + burst + (band - 0.28) * 0.003) * motion * look.motion * fl.radialMul * 0.18;
      VX[i] += (tx - PX[i]) * homePull;
      VY[i] += (ty - PY[i]) * homePull;
      VZ[i] += (tz - PZ[i]) * homePull;
      const cosA = fcos(ang);
      const sinA = fsin(ang);
      VX[i] += cosA * radial - sinA * swirl + noise;
      VY[i] += sinA * radial + cosA * swirl - noise;
      VZ[i] += amp * (0.012 + heat * 0.016) * motion * look.depth;
      VX[i] *= damping;
      VY[i] *= damping;
      VZ[i] *= damping;
      const sp2 = VX[i] * VX[i] + VY[i] * VY[i] + VZ[i] * VZ[i];
      if (sp2 > speedCap * speedCap) {
        const k = speedCap / Math.sqrt(sp2);
        VX[i] *= k;
        VY[i] *= k;
        VZ[i] *= k;
      }
      PX[i] += VX[i];
      PY[i] += VY[i];
      PZ[i] += VZ[i];
      // a round limit far off screen (a box limit drew straight edges where points piled up)
      const reach = PX[i] * PX[i] + PY[i] * PY[i] + PZ[i] * PZ[i];
      if (reach > 4.84) {
        const k = 2.2 / Math.sqrt(reach);
        PX[i] *= k;
        PY[i] *= k;
        PZ[i] *= k;
      }

      const hue = time * 1.45 * fl.hueSpeed + evolution * 16 + levels.treble * 18 + lead * 52 + (levels.leadNote ? 26 : 0) + ang * 16 + fl.hueShift + specBand * 28;
      const r0 = R[i];
      const g0 = G[i];
      const b0 = B[i];
      const wash = (1 - Math.min(1, (Math.max(r0, g0, b0) - Math.min(r0, g0, b0)) / 78)) * shimmer;
      const avg = (r0 + g0 + b0) / 3;
      const tr = avg + (r0 - avg) * satAmt;
      const tg = avg + (g0 - avg) * satAmt;
      const tb = avg + (b0 - avg) * satAmt;
      const hueR = fsin(hue * 0.023) * (28 + heat * 34) * shimmer + fsin(hue * 0.031) * 26 * wash + (roleLead ? lead * 30 : 0) * shimmer;
      const hueG = fsin(hue * 0.018 + 2.1) * (18 + heat * 24) * shimmer + fsin(hue * 0.027 + 2.2) * 18 * wash + (roleHat ? hats * 24 : 0) * shimmer;
      const hueB = fcos(hue * 0.02) * (32 + heat * 36) * shimmer + fcos(hue * 0.029) * 30 * wash + lead * (18 + heat * 24) * shimmer;
      const glowBase = (0.78 + heat * 0.24 + live * 0.12 + Math.max(band, 0.3) * 0.12 + (specBand * 0.42 - 0.08 - Math.max(band, 0.3) * 0.12) * accLive + punch * 0.12 + kp * 0.22 + (roleLead ? Math.max(lead, 0.28) * 0.16 : 0) + (roleHat ? Math.max(hats, 0.22) * 0.12 : 0)) * (1 - rest * 0.38) * look.glow * flare;
      // three shells: the surface, a slightly larger echo (lit side only) and a bright inner core
      for (let s = 0; s < 3; s += 1) {
        const scale = s === 0 ? 1 : s === 1 ? shellScale : 0.58;
        project3(PX[i] * scale, PY[i] * scale, PZ[i] * scale, yawC, yawS, pitchC, pitchS, rollC, rollS);
        const nlen = Math.sqrt(posed.vx * posed.vx + posed.vy * posed.vy + posed.z * posed.z) || 1;
        const lambert = clamp01((posed.vx * 0.28 + posed.vy * -0.36 + posed.z * -0.9) / nlen);
        const rim1 = clamp01(1 - Math.abs(posed.z) / 1.35);
        const lam2 = lambert * lambert;
        const shade = 0.22 + lambert * 1.22 + rim1 * rim1 * 0.42 + lam2 * lam2 * lam2 * 0.46 + (s === 0 ? 0.1 : s === 1 ? -0.04 : 0.16) + posed.persp * 0.22;
        if (s === 1 && shade < 0.38) continue;
        if (s === 2 && shade < 0.3) continue;
        const pixelSize = Math.max(1, Math.round(Math.max(2, Math.min(6, look.pixel * (0.68 + posed.persp * 0.62 + (s === 2 ? 0.12 : 0)))) * pixelK));
        const glow = glowBase * shade * (0.82 + posed.persp * 0.34);
        let cr = tr * glow + hueR * 1.18;
        let cg = tg * glow + hueG * 1.18;
        let cb = tb * glow + hueB * 1.18;
        const peak = Math.max(cr, cg, cb);
        if (peak > 255) {
          const k = 255 / peak;
          cr *= k;
          cg *= k;
          cb *= k;
        }
        cr = Math.max(0, Math.min(255, cr));
        cg = Math.max(0, Math.min(255, cg));
        cb = Math.max(0, Math.min(255, cb));
        if (Math.max(cr, cg, cb) < 22) continue;
        writePixel(cx + posed.x * body, cy + posed.y * body, cr, cg, cb, pixelSize);
      }
    }

    // upload only the area drawn this frame or last frame
    const x0 = Math.min(box[0], lastBox[0]);
    const y0 = Math.min(box[1], lastBox[1]);
    const x1 = Math.max(box[2], lastBox[2]);
    const y1 = Math.max(box[3], lastBox[3]);
    if (x1 > x0 && y1 > y0) fieldCtx.putImageData(fieldImage, 0, 0, x0, y0, x1 - x0, y1 - y0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (look.trail > 0.02) {
      // trail: a faint, slightly zoomed and turned copy of the last frame
      const feedbackScale = 1 + (breath * (0.012 + heat * 0.028) + live * 0.01 + punch * (0.008 + heat * 0.016)) * motion;
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.scale(feedbackScale, feedbackScale);
      ctx.rotate(spin * (0.04 + heat * 0.08) * look.spin);
      // how much of the last frame survives: none at Trail 0, a clear echo at 100 (per 60 Hz frame)
      const tr = Math.min(1, look.trail / 2);
      const keep60 = Math.min(0.72, (0.25 + 0.4 * tr) * tr * (1 - rest * 0.72) * fl.trailMul);
      ctx.globalAlpha = Math.pow(keep60, Math.min(2, frameDt));
      ctx.drawImage(feedback, -canvas.width / 2, -canvas.height / 2);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    if (x1 > x0 && y1 > y0) ctx.drawImage(field, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    if (look.trail > 0.02) {
      feedbackCtx.setTransform(1, 0, 0, 1, 0, 0);
      feedbackCtx.clearRect(0, 0, feedback.width, feedback.height);
      feedbackCtx.drawImage(canvas, 0, 0);
    }
  }

  return {
    look,
    frame,
    resize,
    play: seedLive,
    track(index, first) {
      flavour.setTrack(app.tracks.list[index], index, first);
    },
    key: () => null,
    dispose() {},
  };
}
