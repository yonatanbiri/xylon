// Ember: the early 2D swarm (Grok v106), compact and sharp. Sigil points pulled toward a blend of
// ring / spiral / ribbon / burst forms, written into a pixel field as solid squares (brightest
// channel wins) and drawn centred; a faint kaleidoscope flashes over it on strong kicks and drops.
// Motion runs per frame, as in the original.
// Locked to the hits the way Portal is: every point listens to its band's accents (what just changed,
// not the steady loudness), so each hit pushes and lights its own ring; the turn, the swirl and the
// jitter surge on each kick and settle between. The intro and the pause are unchanged by it.

import { clamp01 } from "../../core/util.js";
import { spectrum } from "../../core/spectrum.js";
import { pointNet } from "../../core/sigil.js";
import { driveLook } from "../../core/drive.js";
import { createAccents } from "../../core/accents.js";

// sine table for the per-point waves (Math.sin per point per frame was a large share of the frame)
const SIN_N = 4096;
const SIN_M = SIN_N - 1;
const SIN_K = SIN_N / (Math.PI * 2);
const SIN_Q = SIN_N / 4;
const ST = new Float32Array(SIN_N);
for (let i = 0; i < SIN_N; i += 1) ST[i] = Math.sin(i / SIN_K);
const fsin = (x) => ST[((x * SIN_K) | 0) & SIN_M];
const fcos = (x) => ST[(((x * SIN_K) | 0) + SIN_Q) & SIN_M];

export function createEmber(app) {
  const acc = createAccents();
  let kp = 0; // the kick's surge: 1 on the beat, gone in about a fifth of a second
  let sinceKick = 9;
  const audio = app.audio.el;
  const { wave, freq } = app.audio;
  const canvas = app.stage;
  const ctx = canvas.getContext("2d");
  const field = document.createElement("canvas");
  const fieldCtx = field.getContext("2d");
  const look = { glow: 1, pixel: 4, zoom: 1, spin: 1, folds: 0, trail: 1, motion: 1, morph: 1, color: 1, depth: 1 };
  const out = { x: 0, y: 0 };
  let fieldImage = null;
  let pixels = null;
  let time = 0;
  let phase = 0;
  let zoom = 1;
  let spin = 0;
  let zoomPhase = 0;
  let punch = 0;
  let rest = 1;
  let sceneRest = 1; // pause shrinks Ember, but the swarm stays itself
  let idleT = 0; // seconds, drives the paused bloom
  let held = null;
  let fitS = 1; // intro auto-fit: keeps the swirl one steady small size
  let played = false;

  pointNet(2).then((net) => {
    pixels = net;
    seedLive();
  });

  // The points are drawn straight into a screen-size field at 1:1 (a scaled square field showed its
  // square edges when it flooded and cost most of the frame). Only the area the points covered, this
  // frame and last, is cleared and uploaded.
  let field32 = null;
  let box = [0, 0, 0, 0];

  function resize() {
    field.width = app.view.pxW;
    field.height = app.view.pxH;
    fieldImage = fieldCtx.createImageData(field.width, field.height);
    field32 = new Uint32Array(fieldImage.data.buffer);
    box = [0, 0, field.width, field.height];
    fieldCtx.imageSmoothingEnabled = false;
  }
  resize();

  // per-point values that never change, built once per point set
  let cache = null;
  function pointCache() {
    if (cache && cache.net === pixels) return cache;
    const n = pixels.count;
    const c = { net: pixels, waveAt: new Int32Array(n), freqAt: new Int32Array(n), specAt: new Float32Array(n), washAt: new Float32Array(n), avgAt: new Float32Array(n) };
    for (let i = 0; i < n; i += 1) {
      const ang = pixels.angle[i];
      const rad = pixels.radius[i];
      c.waveAt[i] = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * (wave.length - 1));
      c.freqAt[i] = Math.min(freq.length - 1, Math.floor(rad * freq.length * 0.75));
      c.specAt[i] = rad;
      const r0 = pixels.r[i];
      const g0 = pixels.g[i];
      const b0 = pixels.b[i];
      c.washAt[i] = 1 - Math.min(1, (Math.max(r0, g0, b0) - Math.min(r0, g0, b0)) / 78);
      c.avgAt[i] = (r0 + g0 + b0) / 3;
    }
    cache = c;
    return c;
  }

  // what the morph needs that changes once per frame (not per point)
  const mc = {};
  function morphFrame(levels, evolution, tempo) {
    const pace = tempo == null ? 1 : tempo;
    const heat = levels.intensity || 0;
    const kick = levels.kick || 0;
    const bass = levels.bass || 0;
    const lead = levels.lead || 0;
    const pad = levels.pad || 0;
    const hats = levels.hats || 0;
    mc.ringBase = 0.3 + heat * 0.1 + kick * 0.12 + bass * 0.1;
    mc.ringRot = time * 0.62 * pace;
    mc.spiralRot = time * (0.72 + lead * 0.42) * pace;
    mc.spiralTw = 2.8 + (levels.leadPitch == null ? 0.5 : levels.leadPitch) * 1.4;
    mc.spiralK = 0.62 + heat * 0.12 + lead * 0.16;
    mc.spiralAmp = 0.08 + heat * 0.14;
    mc.ribX = 0.86 + heat * 0.12 + pad * 0.28;
    mc.ribY = 0.48 + heat * 0.12;
    mc.ribAmp = 0.22 + heat * 0.28;
    mc.ribT = time * 3.4 * pace;
    mc.ribWave = 0.06 + heat * 0.1 + pad * 0.08;
    mc.burstK = 0.42 + heat * 0.22 + hats * 0.28;
    const wKick = 0.28 + kick * 0.9 + bass * 0.45;
    const wLead = 0.12 + lead * 1.25;
    const wPad = 0.18 + pad * 0.95;
    const wHat = 0.08 + hats * 0.85;
    // pause keeps the swarm's own ring / spiral / ribbon / burst form, only smaller and slower
    const wInv = 1 / (wKick + wLead + wPad + wHat);
    mc.nKick = wKick * wInv;
    mc.nLead = wLead * wInv;
    mc.nPad = wPad * wInv;
    mc.nHat = wHat * wInv;
    mc.rest = 0;
    mc.keep = Math.max(0.06, 1 - evolution * 0.94);
    return mc;
  }

  function morphTarget(i, m, amp) {
    const hx = pixels.hx[i];
    const hy = pixels.hy[i];
    const ang = pixels.angle[i];
    const rad = pixels.radius[i];
    const seed = pixels.seed[i];
    const ringR = (m.ringBase + rad * 0.58) * m.nKick;
    const ringA = ang + m.ringRot;
    const spiralAng = ang + m.spiralRot + rad * m.spiralTw;
    const spiralR = (0.14 + rad * m.spiralK + amp * m.spiralAmp) * m.nLead;
    const ribbonY = hy * m.ribY + amp * m.ribAmp + fsin(hx * 7 + m.ribT) * m.ribWave;
    const burstR = (0.16 + rad * m.burstK + seed * 0.08) * m.nHat;
    const tx = fcos(ringA) * ringR + fcos(spiralAng) * spiralR + hx * m.ribX * m.nPad + fcos(ang + seed) * burstR;
    const ty = fsin(ringA) * ringR + fsin(spiralAng) * spiralR + ribbonY * m.nPad + fsin(ang + seed) * burstR;
    const keep = m.keep;
    out.x = hx * keep + tx * (1 - keep);
    out.y = hy * keep + ty * (1 - keep);
    return out;
  }

  function holdLevels(levels) {
    if (!held) {
      held = {
        intensity: 0.55, drive: 0.5, kick: 0, bass: 0.5, pad: 0.42, lead: 0.4, hats: 0.32,
        treble: 0.3, leadPitch: 0.5, leadFlash: 0, dropFlash: 0, beat: false, leadNote: false, music: false,
      };
    }
    if (!audio.paused) {
      played = true;
      held.intensity = levels.intensity || 0;
      held.drive = levels.drive || 0;
      held.kick = levels.kick || 0;
      held.bass = levels.bass || 0;
      held.pad = levels.pad || 0;
      held.lead = levels.lead || 0;
      held.hats = levels.hats || 0;
      held.treble = levels.treble || 0;
      held.leadPitch = levels.leadPitch == null ? 0.5 : levels.leadPitch;
      held.leadFlash = levels.leadFlash || 0;
      held.dropFlash = levels.dropFlash || 0;
      held.music = !!levels.music;
      return levels;
    }
    if (app.intro) return levels; // before the first play: the intro heartbeat
    if (!played) return held;
    held.kick += (0 - held.kick) * Math.min(1, 0.085 * app.frameDt);
    held.dropFlash += (0 - held.dropFlash) * Math.min(1, 0.085 * app.frameDt);
    held.leadFlash += (0 - held.leadFlash) * Math.min(1, 0.085 * app.frameDt);
    held.beat = false;
    held.leadNote = false;
    return held;
  }

  // on play, start from a lively morph instead of the still sigil
  function seedLive() {
    if (!pixels || audio.paused) return;
    app.rest = rest = 0;
    let drift = 0;
    const n = Math.min(48, pixels.count);
    for (let i = 0; i < n; i += 1) drift += Math.abs(pixels.px[i] - pixels.hx[i]) + Math.abs(pixels.py[i] - pixels.hy[i]);
    if (n && drift / n > 0.1) return;
    time = Math.max(time, (audio.currentTime || 0) * 0.55);
    const dummy = { intensity: 0.72, kick: 0.45, bass: 0.5, pad: 0.42, lead: 0.4, hats: 0.32, leadPitch: 0.5 };
    const savedRest = rest;
    rest = 0;
    const m0 = morphFrame(dummy, 1, 1);
    rest = savedRest;
    for (let i = 0; i < pixels.count; i += 1) {
      const m = morphTarget(i, m0, 0);
      pixels.px[i] = m.x;
      pixels.py[i] = m.y;
      pixels.vx[i] = (pixels.seed[i] - 0.5) * 0.06;
      pixels.vy[i] = (pixels.radius[i] - 0.5) * 0.05;
    }
  }

  function drawKaleido(width, height, scale, rotation, folds, alpha) {
    const dpr = canvas.width / width;
    const sw = field.width / dpr;
    const sh = field.height / dpr;
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(rotation);
    ctx.scale(scale, scale);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    const slice = (Math.PI * 2) / folds;
    for (let i = 0; i < folds; i += 1) {
      ctx.save();
      ctx.rotate(slice * i);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, sw, -slice * 0.52, slice * 0.52);
      ctx.closePath();
      ctx.clip();
      if (i % 2 === 1) ctx.scale(1, -1);
      ctx.drawImage(field, -sw / 2, -sh / 2, sw, sh);
      ctx.restore();
    }
    ctx.restore();
  }

  function frame(levels) {
    rest = app.rest;
    sceneRest = rest * (app.intro ? 0.3 : 0.18);
    levels = holdLevels(levels);
    if (levels.music && levels.beat) {
      phase += app.intro ? 0.25 : 1; // the intro re-forms gently, over four heartbeats
      punch = (0.55 + levels.kick * 0.5) * (app.intro ? 0.3 : 1); // the intro heartbeat stays soft
    }
    const { width, height } = app.view;
    const W = field.width;
    const H = field.height;
    if (box[3] > box[1]) field32.fill(0, box[1] * W, box[3] * W);
    const lastBox = box;
    let bx0 = W;
    let by0 = H;
    let bx1 = 0;
    let by1 = 0;
    if (!pixels) return;

    driveLook(look, app.lookUser, levels, { dynamic: app.lookDynamic, rest: sceneRest, punch, variant: "ember" });
    const progress = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.currentTime / audio.duration : 0;
    const heat = levels.intensity * (1 - sceneRest * 0.82);
    const live = levels.drive * (1 - sceneRest * 0.86);
    const motion = 1 - sceneRest * 0.75; // at rest it is the look in a quiet breakdown: calm, never frozen
    const morphCycle = 0.5 + 0.5 * Math.sin(time * (0.08 + motion * 2.32) + phase * 0.55);
    // (the intro stays fully in Ember's own forms: none of the picture shows through)
    const evolution = app.intro ? 1 : Math.min(1, (0.66 + morphCycle * 0.2 + heat * 0.16 + progress * 0.08) * look.morph) * (1 - sceneRest * 0.1);
    const dt = app.frameDt; // 1 at 60 fps: the same pace at any frame rate
    const playingLock = !audio.paused && !app.intro;
    acc.update(dt, !audio.paused || !!app.intro, app.intro ? 0.7 : sceneRest);
    sinceKick = levels.beat ? 0 : sinceKick + dt / 60;
    kp = levels.beat && playingLock ? 1 : kp * Math.pow(0.88, dt);
    // motion concentrates on the beat: fast right after each kick, slow in between (same average)
    const surge = playingLock && sinceKick < 1.5 ? 0.3 + 2.4 * kp : 1;
    const hatAcc = acc.mean(20, 23);
    // the hit lock is live only while the music plays: the intro and the pause stay as they were
    const accLive = playingLock ? 1 - sceneRest : 0;
    const popAmt = 0.16 * Math.min(1.6, look.motion) * accLive;
    time += ((0.03 + heat * 0.05 + live * 0.024 + (levels.lead || 0) * 0.02) * motion * surge + 0.004 * sceneRest) * dt * (app.intro ? 0.3 : 1); // the intro turns slowly
    zoomPhase += ((0.024 + heat * 0.034 + (levels.kick || 0) * 0.026) * motion + 0.014 * sceneRest) * dt;
    punch *= Math.pow(audio.paused && !app.intro ? 0.28 : 0.72, app.frameDt);
    const breath = Math.sin(zoomPhase);
    const kick = levels.kick || 0;
    const drop = levels.dropFlash || 0;
    // Zoom 0-100 spans 0.75-1.25 of the house size (50 is unchanged); Dynamic moves it from there
    const zoomU = app.lookUser.zoom || 1;
    const zoomK = 0.75 + ((zoomU - 0.55) / 0.9) * 0.5;
    const playZoom = Math.max(0.84 * zoomK, Math.min(1.24 * zoomK, (0.92 + heat * 0.14 + breath * (0.1 + heat * 0.08) + kick * 0.2 + (levels.bass || 0) * 0.1 + punch * 0.16 + drop * 0.12) * look.zoom * (zoomK / zoomU)));
    const idleZoom = Math.max(0.2, Math.min(0.3, (0.25 + breath * 0.012) * look.zoom)); // small, like the other pauses
    if (audio.paused) zoom += (idleZoom - zoom) * Math.min(1, 0.09 * dt);
    else zoom += (playZoom * (1 - rest) + idleZoom * rest - zoom) * Math.min(1, ((0.52 + heat * 0.28 + kick * 0.16) * (1 - rest) + 0.62 * rest) * dt);
    spin += ((0.007 + heat * 0.018 + (levels.lead || 0) * 0.014 + punch * (0.028 + heat * 0.024)) * motion * look.spin * surge + 0.0012 * sceneRest * Math.max(look.spin, 0.6)) * dt;

    // on screen: the old square field's size and dot size, now in screen pixels
    const side = Math.min(W, H) * zoom;
    let body = side * (0.56 + kick * 0.14 + heat * 0.1 + (levels.bass || 0) * 0.08 + punch * 0.1 + drop * 0.08);
    // Ember's ring, spiral, ribbon and burst turn at different speeds, so their sum swells and
    // shrinks; in the intro that would read as bubbling, so the size is held steady instead
    let fitGoal = 1;
    if (app.intro && audio.paused && lastBox[2] > lastBox[0]) {
      // what was drawn last frame (its box, at the current fit) is steered to one size
      const drawn = Math.max(lastBox[2] - lastBox[0], lastBox[3] - lastBox[1]) / 2;
      if (drawn > 4) fitGoal = Math.max(0.2, Math.min(4, (fitS * Math.min(W, H) * 0.09) / drawn));
    }
    fitS += (fitGoal - fitS) * Math.min(1, 0.05 * dt);
    body *= fitS;
    const cx = W / 2;
    const cy = H / 2;
    const homePull = 0.3 - heat * 0.06 + (1 - evolution) * 0.05 + sceneRest * 0.5;
    const damping = (0.74 - heat * 0.08 - (levels.lead || 0) * 0.03) * (1 + sceneRest * 0.22);
    const speedCap = (0.14 + heat * 0.07) * (1 - sceneRest * 0.92);
    const shimmer = look.color * (1 + sceneRest * 0.6); // a fuller colour flow at rest
    const sat = 1.55 + look.color * 1.05;
    const pixel = Math.max(1, Math.round((look.pixel * zoom) / 1.697 + sceneRest * 1.2));
    const limX = W - pixel;
    const limY = H - pixel;
    const { px: PX, py: PY, vx: VX, vy: VY, r: R, g: G, b: B } = pixels;

    idleT += app.frameDt / 60;
    const mframe = morphFrame(levels, evolution, motion);
    const C = pointCache(); // per-point values that never change
    const { waveAt, freqAt, specAt, washAt, avgAt } = C;
    // per-frame constants
    const lvLead = levels.lead || 0;
    const lvPad = levels.pad || 0;
    const lvHats = levels.hats || 0;
    const lvTreble = levels.treble || 0;
    const lvKick = levels.kick || 0;
    const lvBass = levels.bass || 0;
    const beatOn = !!levels.beat && !app.intro; // the intro heartbeat bursts nothing
    const leadOn = !!levels.leadNote;
    const mm = motion * look.motion * (1 - sceneRest * 0.9);
    const swirlLead = (0.01 + heat * 0.024 + lvLead * 0.032) * mm * surge;
    const swirlPad = (0.01 + heat * 0.024 + lvPad * 0.012) * mm * surge;
    const burstBass = beatOn ? (0.03 + heat * 0.045) * look.motion : 0;
    const burstAll = beatOn ? (0.016 + heat * 0.024) * look.motion : 0;
    const leadKickK = leadOn ? (0.016 + lvLead * 0.024) * look.motion : 0;
    const jit = 1 + (1.6 * kp - 0.75) * accLive; // jitter mostly on the hit
    const noiseHat = ((0.005 + heat * 0.01) * jit + lvHats * 0.055 + (hatAcc * 0.075 - lvHats * 0.055) * accLive) * mm * (app.intro ? 0.3 : 1); // the hats shake on each hit
    const noiseTreb = ((0.005 + heat * 0.01) * jit + lvTreble * 0.014) * mm;
    const radKick = (lvKick - 0.32) * (0.024 + heat * 0.034);
    const radBass = (lvBass - 0.32) * (0.024 + heat * 0.034);
    const ampK = 0.042 + heat * 0.05;
    const glowK = (1 + sceneRest * 0.6) * look.glow * (app.intro ? 1 + (levels.pulse || 0) * 0.22 : 1); // the intro heartbeat glows
    const glowBase = 0.66 - 0.04 * accLive + heat * 0.22 + live * 0.1 + punch * 0.12 + kp * 0.28;
    const hueBase = idleT * 6 * sceneRest + time * 18 + evolution * 50 + lvTreble * 28 + lvLead * 36;
    const shR = (28 + heat * 34) * shimmer;
    const shG = (18 + heat * 24) * shimmer;
    const shB = (32 + heat * 36) * shimmer;
    const leadR = lvLead * 30 * shimmer;
    const hatG = lvHats * 24 * shimmer;
    const leadB = lvLead * (18 + heat * 24) * shimmer;
    for (let i = 0; i < pixels.count; i += 1) {
      const ang = pixels.angle[i];
      const seed = pixels.seed[i];
      const amp = ((wave[waveAt[i]] - 128) / 128) * motion;
      const liveBand = freq[freqAt[i]] / 255;
      const specBand = accLive > 0 ? acc.at(specAt[i]) : spectrum.at(specAt[i]);
      const band = (specBand * 0.75 + liveBand * 0.25) * motion;
      const m = morphTarget(i, mframe, amp);
      const tx = m.x;
      const ty = m.y;
      const roleLead = seed > 0.58 && seed <= 0.86;
      const roleHat = seed > 0.86;
      const roleBass = seed <= 0.3;
      const swirl = (roleLead ? swirlLead : swirlPad) * (seed > 0.5 ? 1 : -1);
      const burst = roleBass ? burstBass : burstAll;
      const leadKick = roleLead ? leadKickK : 0;
      const noise = (seed - 0.5) * (roleHat ? noiseHat : noiseTreb);
      const radial = ((roleBass ? radKick : radBass) + amp * ampK + burst + leadKick + (band - 0.28) * 0.02) * mm;
      VX[i] += (tx - PX[i]) * homePull;
      VY[i] += (ty - PY[i]) * homePull;
      const cosA = fcos(ang);
      const sinA = fsin(ang);
      VX[i] += cosA * radial - sinA * swirl + noise;
      VY[i] += sinA * radial + cosA * swirl - noise;
      VX[i] *= damping;
      VY[i] *= damping;
      const sp2 = VX[i] * VX[i] + VY[i] * VY[i];
      if (sp2 > speedCap * speedCap) {
        const k = speedCap / Math.sqrt(sp2);
        VX[i] *= k;
        VY[i] *= k;
      }
      const nx = PX[i] + VX[i];
      const ny = PY[i] + VY[i];
      PX[i] = nx < -1.2 ? -1.2 : nx > 1.2 ? 1.2 : nx;
      PY[i] = ny < -1.2 ? -1.2 : ny > 1.2 ? 1.2 : ny;

      const glow = (glowBase * (1 + (0.9 * specBand - 0.38) * accLive) + band * 0.12 + (roleLead ? lvLead * 0.16 : 0) + (roleHat ? lvHats * 0.12 + (0.05 + hatAcc * 0.3 - lvHats * 0.12) * accLive : 0)) * glowK;
      const hue = hueBase + ang * 22 + specBand * 36;
      const r0 = R[i];
      const g0 = G[i];
      const b0 = B[i];
      const wash = washAt[i] * shimmer;
      const avg = avgAt[i];
      let cr = (avg + (r0 - avg) * sat) * glow + fsin(hue * 0.023) * shR + fsin(hue * 0.031) * 26 * wash + (roleLead ? leadR : 0);
      let cg = (avg + (g0 - avg) * sat) * glow + fsin(hue * 0.018 + 2.1) * shG + fsin(hue * 0.027 + 2.2) * 18 * wash + (roleHat ? hatG : 0);
      let cb = (avg + (b0 - avg) * sat) * glow + fcos(hue * 0.02) * shB + fcos(hue * 0.029) * 30 * wash + leadB;
      const peak = Math.max(cr, cg, cb);
      if (peak > 255) {
        const k = 255 / peak;
        cr *= k;
        cg *= k;
        cb *= k;
      }
      // a pixel-size square, brightest channel wins
      // each band's hit pops its own ring outward on the frame it lands, straight in the drawing
      const bodyP = body * (1 + (specBand - 0.3) * popAmt);
      const x = (cx + PX[i] * bodyP) | 0;
      const y = (cy + PY[i] * bodyP) | 0;
      if (x < 1 || y < 1 || x >= limX || y >= limY) continue;
      if (x < bx0) bx0 = x;
      if (x > bx1) bx1 = x;
      if (y < by0) by0 = y;
      if (y > by1) by1 = y;
      const r = cr < 0 ? 0 : cr > 255 ? 255 : cr | 0;
      const g = cg < 0 ? 0 : cg > 255 ? 255 : cg | 0;
      const b = cb < 0 ? 0 : cb > 255 ? 255 : cb | 0;
      const packed = (255 << 24) | (b << 16) | (g << 8) | r;
      for (let oy = 0; oy < pixel; oy += 1) {
        let idx = (y + oy) * W + x;
        for (let ox = 0; ox < pixel; ox += 1, idx += 1) {
          const prev = field32[idx];
          if (!prev) field32[idx] = packed;
          else {
            // brightest channel wins
            const pr = prev & 255;
            const pg = (prev >> 8) & 255;
            const pb = (prev >> 16) & 255;
            field32[idx] = (255 << 24) | ((pb > b ? pb : b) << 16) | ((pg > g ? pg : g) << 8) | (pr > r ? pr : r);
          }
        }
      }
    }

    box = bx1 >= bx0 ? [bx0, by0, bx1 + pixel, by1 + pixel] : [0, 0, 0, 0];
    const ux0 = Math.min(box[0], lastBox[0]);
    const uy0 = Math.min(box[1], lastBox[1]);
    const ux1 = Math.max(box[2], lastBox[2]);
    const uy1 = Math.max(box[3], lastBox[3]);
    if (ux1 > ux0 && uy1 > uy0) fieldCtx.putImageData(fieldImage, 0, 0, ux0, uy0, ux1 - ux0, uy1 - uy0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (ux1 > ux0 && uy1 > uy0) ctx.drawImage(field, ux0, uy0, ux1 - ux0, uy1 - uy0, ux0, uy0, ux1 - ux0, uy1 - uy0);
    if (kick > 0.45 || drop > 0.28) {
      const folds = look.folds || 6;
      const flash = clamp01(kick * 0.55 + drop * 0.7);
      const kScale = 1; // the field is already at screen scale
      const dpr = canvas.width / width;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawKaleido(width, height, kScale * (0.86 + kick * 0.1), -spin * 0.8, folds, 0.12 * flash);
      drawKaleido(width, height, kScale * (1.04 + punch * 0.08), spin * 0.35, folds, 0.18 * flash);
      if ((levels.lead || 0) > 0.08) {
        drawKaleido(width, height, kScale * (0.5 + (levels.leadPitch || 0.5) * 0.1 + levels.lead * 0.08), -spin * (1.45 + levels.lead * 0.35), folds, 0.1 + levels.lead * 0.34 + (levels.leadFlash || 0) * 0.12);
      }
      drawKaleido(width, height, kScale * (1.1 + drop * 0.06), spin, folds, 0.22 * flash);
    }
    ctx.globalAlpha = 1;
  }

  return {
    look,
    frame,
    resize,
    play: seedLive,
    track() {},
    key: () => null,
    dispose() {},
  };
}
