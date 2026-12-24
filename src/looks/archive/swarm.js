// Swarm engine (Prism, Canopy): ~107k sigil points simulated on the CPU, each pulled toward a blend
// of four music-driven forms (ring = kick/bass, spiral = lead, ribbon = pads, burst = hats), folded
// into a kaleidoscope and drawn natively on the GPU as nested copies.
// Locked to the music map: a beat clock snapped to real kicks drives the morph (widest on the kick),
// bar-locked zoom breathing, a kick flash/pop and colour flow; builds close in, peaks and drops flood.
// Locked to the hits the way Portal is: every radius listens to its band's accents (what just changed,
// not the steady loudness), so each hit pops its own ring of points and lights it; the turn and the
// forms' travel surge on each kick and settle between, instead of drifting at a steady rate. The intro
// and the pause are unchanged by it.
// Canopy ink ("c" key): fluorescent UV-canopy inks laid on the form as bands with black keylines that
// flow outward like lights in a tunnel; each band keeps the ink set it was born with.
// Prism and Canopy are two presets of this engine (colour, spin, dot size and ink default differ).

import { hash01, visit } from "../../core/util.js";
import { spectrum } from "../../core/spectrum.js";
import { pointNet } from "../../core/sigil.js";
import { driveLook } from "../../core/drive.js";
import { createFlavour } from "../../gfx/flavour.js";
import { createAccents } from "../../core/accents.js";
import { pointsGL } from "./points-gl.js";

const PRESETS = {
  prism: {
    fieldScale: 1, // field resolution, x device pixel ratio
    calm: false, // calm spin and speed cap
    sat: [1.18, 1.12, 0.5],
    satDefault: 1.28,
    hue: { time: 18, evo: 50, treble: 28, lead: 36, ang: 22, spec: 36, map: 12 },
    satK: [2.2, 1.35, 1],
    chrome: [28, 34, 18, 24, 32, 36],
    band: [0.58, 0.32, 0.1], // spectrum, music-map band, raw FFT bin
    dot: (cp, dpr) => Math.max(1, Math.round(dpr)),
    ink: { key: "xylon:ink:prism", on: false },
    idle: { hue: 9, bands: 0, form: "frame" }, // paused: itself in slow motion, small
  },
  canopy: {
    fieldScale: 0.5,
    calm: true,
    sat: [0.86, 0.78, 0.58],
    satDefault: 1,
    hue: { time: 1.45, evo: 16, treble: 18, lead: 52, ang: 16, spec: 28, map: 0 },
    satK: [0.35, 2.25, 1.12], // Colour 0 is muted, 50 the house saturation (2.6), 100 vivid
    chrome: [40, 46, 30, 36, 44, 48],
    band: [0.72, 0, 0.28],
    dot: (cp, dpr) => Math.max(1, Math.round(1.5 * dpr * cp.scale)),
    ink: { key: "xylon:ink:canopy", on: true },
    idle: { hue: 4, bands: 0.16, form: "galaxy" }, // paused: spiral galaxy, bands drift outward
  },
};

// UV canopy ink sets, three inks each
const INKS = [
  [[20, 255, 185], [40, 70, 255], [255, 35, 175]], // aqua / UV blue / hot pink
  [[150, 45, 255], [255, 40, 190], [175, 255, 30]], // violet / magenta / chartreuse
  [[40, 70, 255], [255, 125, 20], [175, 255, 30]], // UV blue / orange / chartreuse
  [[255, 110, 25], [25, 235, 215], [55, 80, 255]], // orange / teal / blue
  [[30, 205, 255], [150, 45, 255], [20, 255, 185]], // cyan / violet / aqua
  [[255, 35, 175], [255, 225, 35], [40, 70, 255]], // pink / yellow / UV blue
  [[255, 45, 80], [30, 205, 255], [150, 45, 255]], // red / cyan / violet
  [[175, 255, 30], [40, 70, 255], [255, 35, 175]], // chartreuse / UV blue / pink
];

// fast sine table for the per-point loop
const SIN_N = 4096;
const SIN_M = SIN_N - 1;
const SIN_K = SIN_N / (Math.PI * 2);
const SIN_Q = SIN_N / 4;
const ST = new Float32Array(SIN_N);
for (let k = 0; k < SIN_N; k += 1) ST[k] = Math.sin((k / SIN_N) * Math.PI * 2);

export function createSwarm(app, presetName) {
  const acc = createAccents();
  let kp = 0; // the kick's surge: 1 on the beat, gone in about a fifth of a second
  const P = PRESETS[presetName];
  const audio = app.audio.el;
  const { wave, freq } = app.audio;
  const glr = pointsGL(app.stage);
  if (glr) glr.show(true);
  const flavour = createFlavour({ sat: P.sat, satDefault: P.satDefault });
  const fl = flavour.cur;
  const look = { glow: 1, pixel: 1, zoom: 1, spin: 1, folds: 0, trail: 1, motion: 1, morph: 1, color: 1, depth: 1 };
  const waveS = new Float32Array(wave.length); // the waveform smoothed over ~10 ms
  const contrastLut = new Uint8ClampedArray(1024);
  let contrastKey = -1;
  let pixels = null;
  let glX = null;
  let glY = null;
  let glC = null;
  let fieldDpr = 1;
  let size = 1;

  let time = 0;
  let idleT = 0; // seconds, drives the paused animation
  let phase = 0;
  let punch = 0;
  let zoom = 1;
  let spin = 0;
  let zoomPhase = 0;
  let frameDt = 1;
  let rest = 1;
  let opening = true; // the first frame: switched to while paused, it starts at its pause size
  let placed = false; // and its points start in their pause form, not travelling into it
  const sm = { heat: 0, live: 0 };
  let flood = 0;
  let breathLock = 0;
  let hueFlow = 0; // colour rotation that advances on the beat
  let hueFlowTarget = 0;
  let kickBeats = 0;
  let sinceKickT = 9;
  let beatPos = 0; // beat clock: free-runs at the tempo, snapped to every real kick

  const bandInk = new Float32Array(256); // ink-set position each band was born with
  const bandRGB = new Float32Array(64 * 3); // this frame's colour of the visible bands
  let bandPhase = 0;
  let bandTarget = 0;
  let inkPos = 0;
  let inkTarget = 0;
  let inkTrack = -2;
  let canopyMode = visit.get(P.ink.key, P.ink.on ? 1 : 0) === 1;

  pointNet(2).then((net) => {
    pixels = net;
    seedLive();
  });

  function buildContrastLut(strength, boost) {
    // deeper darks, brights kept; boost lifts everything for a frame-exact flash on the kick
    const key = Math.round(strength * 100) * 1000 + Math.round((boost || 1) * 100);
    if (key === contrastKey) return;
    contrastKey = key;
    const gamma = (1 + strength * 0.55) / (boost || 1);
    const gain = (1 + strength * 0.22) * (boost || 1);
    for (let v = 0; v < 1024; v += 1) contrastLut[v] = Math.min(255, Math.pow(v / 1023, gamma) * 255 * gain);
  }

  // On play, start from a lively morph instead of the still sigil (only if the net is still at home).
  function seedLive() {
    if (!pixels || audio.paused) return;
    app.rest = rest = 0;
    let drift = 0;
    const n = Math.min(48, pixels.count);
    for (let i = 0; i < n; i += 1) drift += Math.abs(pixels.px[i] - pixels.hx[i]) + Math.abs(pixels.py[i] - pixels.hy[i]);
    if (n && drift / n > 0.1) return;
    // the v121 morph at a lively moment (heat 0.72, kick 0.45 ...)
    const heat = 0.72;
    const pace = fl.pace;
    const wKick = Math.pow((0.12 + 0.45 * 1.2 + 0.5 * 0.32) * fl.ring, 1.9);
    const wLead = Math.pow((0.06 + 0.4 * 1.85) * fl.spiral, 1.9);
    const wPad = Math.pow((0.08 + 0.42 * 1.28) * fl.ribbon, 1.9);
    const wHat = Math.pow((0.05 + 0.32 * 1.35) * fl.burst, 1.9);
    const wSpike = Math.pow(0.015 * fl.burst, 1.45);
    const wSum = wKick + wLead + wPad + wHat + wSpike;
    const ringC = Math.cos(time * 0.62 * pace);
    const ringS = Math.sin(time * 0.62 * pace);
    const spiralSpin = time * (0.72 + 0.4 * 0.42) * pace;
    const spiralR1 = 0.62 + heat * 0.12 + 0.4 * 0.16;
    const ribbonX = 0.86 + heat * 0.12 + 0.42 * 0.28;
    const ribbonY = 0.48 + heat * 0.12;
    const ribbonSin = 0.06 + heat * 0.1 + 0.42 * 0.08;
    const ribbonPhase = time * 3.4 * pace;
    const burstR0 = 0.24 + heat * 0.08;
    const burstR1 = 0.54 + heat * 0.16 + 0.32 * 0.18;
    const keep = 1 - 0.46;
    const { hx: H, hy: V, angle: A, radius: R, seed: S, cosa: C, sina: N } = pixels;
    for (let i = 0; i < pixels.count; i += 1) {
      const c = C[i];
      const s = N[i];
      const rad = R[i];
      const seed = S[i];
      const ringR = 0.3 + rad * 0.58 + heat * 0.1 + 0.45 * 0.12 + 0.5 * 0.1;
      const spiralAng = A[i] + spiralSpin + rad * (2.8 + 0.5 * 1.4);
      const spiralR = 0.14 + rad * spiralR1;
      const burstR = burstR0 + rad * burstR1 + seed * 0.08;
      const bc = Math.cos(seed);
      const bs = Math.sin(seed);
      const spikeR = 0.3 + rad * 0.58 + heat * 0.08;
      const tx = ((c * ringC - s * ringS) * ringR * wKick + Math.cos(spiralAng) * spiralR * wLead + H[i] * ribbonX * wPad + (c * bc - s * bs) * burstR * wHat + c * spikeR * wSpike) / wSum;
      const ty = ((s * ringC + c * ringS) * ringR * wKick + Math.sin(spiralAng) * spiralR * wLead + (V[i] * ribbonY + Math.sin(H[i] * 7 + ribbonPhase) * ribbonSin) * wPad + (s * bc + c * bs) * burstR * wHat + s * spikeR * wSpike) / wSum;
      pixels.px[i] = H[i] * keep + tx * (1 - keep);
      pixels.py[i] = V[i] * keep + ty * (1 - keep);
      pixels.vx[i] = (seed - 0.5) * 0.04;
      pixels.vy[i] = (rad - 0.5) * 0.03;
    }
  }

  function resize() {
    fieldDpr = Math.max(1, app.view.dpr * P.fieldScale);
    size = Math.ceil(Math.min(app.view.width, app.view.height) * fieldDpr * Math.SQRT2 * 1.2);
  }
  resize();

  function frame(L) {
    frameDt = app.frameDt;
    rest = app.rest;
    idleT += frameDt / 60;
    driveLook(look, app.lookUser, L, { dynamic: app.lookDynamic, rest, punch, variant: "swarm" });
    if (!pixels || !glr) return;
    const width = app.view.width;
    const paused = audio.paused;

    // While playing the levels pass straight through (no lag); on pause they ease down with the scene.
    // frame mode (Prism): on pause the look keeps the music's last state and plays on in slow motion,
    // so the pause is a small, living frame of what was on screen (a typical groove before any play)
    const frameMode = P.idle.form === "frame";
    // before the first play: the look lives small on the intro heartbeat (Prism and Canopy alike)
    const introMode = paused && !!app.intro;
    const moving = !paused || introMode;
    const hold = frameMode && paused && !introMode;
    // Pause shrinks Prism, but the scene stays the same living form instead of falling to rest.
    const sceneRest = introMode ? rest * 0.3 : frameMode ? rest * 0.18 : rest;
    const lvRate = moving ? 1 : hold ? 0 : Math.min(1, 0.085 * frameDt);
    const lv = sm.lv || (sm.lv = frameMode
      ? { kick: 0, bass: 0.5, pad: 0.42, lead: 0.4, hats: 0.32, treble: 0.3, leadPitch: 0.5, leadFlash: 0, beatLen: 60 / 145 }
      : { kick: 0, bass: 0, pad: 0, lead: 0, hats: 0, treble: 0, leadPitch: 0.5, leadFlash: 0, beatLen: 60 / 145 });
    lv.kick += ((hold ? 0 : L.kick || 0) - lv.kick) * (hold ? Math.min(1, 0.085 * frameDt) : lvRate);
    lv.bass += ((L.bass || 0) - lv.bass) * lvRate;
    lv.pad += ((L.pad || 0) - lv.pad) * lvRate;
    lv.lead += ((L.lead || 0) - lv.lead) * lvRate;
    lv.hats += ((L.hats || 0) - lv.hats) * lvRate;
    lv.treble += ((L.treble || 0) - lv.treble) * lvRate;
    lv.leadPitch += ((L.leadPitch == null ? 0.5 : L.leadPitch) - lv.leadPitch) * lvRate;
    lv.leadFlash += ((L.leadFlash || 0) - lv.leadFlash) * lvRate;
    if (L.beatLen) lv.beatLen = L.beatLen;
    const kickL = lv.kick;
    const bassL = lv.bass;
    const padL = lv.pad;
    const leadL = lv.lead;
    const hatsL = lv.hats;
    const trebleL = lv.treble;
    const leadPitch = lv.leadPitch;
    const leadNote = !!L.leadNote;
    const beatNow = !!L.beat && moving;
    sinceKickT = beatNow ? 0 : sinceKickT + frameDt / 60;
    acc.update(frameDt, moving, introMode ? 0.7 : sceneRest);
    kp = beatNow && !introMode ? 1 : kp * Math.pow(0.88, frameDt);
    // motion concentrates on the beat: fast right after each kick, slow in between (same average)
    const surge = moving && !introMode && sinceKickT < 1.5 ? 0.3 + 2.4 * kp : 1; // without kicks: a steady drift
    // the hit lock is live only while the music plays: the intro and the pause stay as they were
    const accLive = moving && !introMode ? 1 - sceneRest : 0;
    const popAmt = 0.16 * Math.min(1.6, look.motion) * accLive;
    const hatAcc = acc.mean(20, 23); // the hats' own accents: the hat points sparkle and shake on each hit

    const progress = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.currentTime / audio.duration : 0;
    // the intro walks through the tracks' forms: a new one every 8 heartbeats, its fold count
    // changing on the beat itself
    const tl = app.tracks;
    if (introMode && L.beat && L.count > 0 && L.count % 8 === 0 && tl.list.length > 1) {
      sm.introTrack = ((sm.introTrack == null ? Math.max(0, tl.current) : sm.introTrack) + 1) % tl.list.length;
      flavour.setTrack(tl.list[sm.introTrack], sm.introTrack, false);
      flavour.snap(["folds"]);
    }
    flavour.blend(Math.min(1, (introMode ? 0.03 : paused ? 0.14 : 0.1) * frameDt));
    const glide = hold ? 0 : Math.min(1, (introMode ? 0.2 : paused ? 0.085 : 0.4) * frameDt);
    if (frameMode && !sm.played && !introMode) {
      if (paused) {
        sm.heat = 0.55;
        sm.live = 0.5;
      } else sm.played = true;
    }
    sm.heat += ((L.intensity || 0) - sm.heat) * glide;
    sm.live += ((L.drive || 0) - sm.live) * glide;
    const heat = sm.heat * (1 - sceneRest * 0.82);
    const live = sm.live * (1 - sceneRest * 0.86);
    const motion = 1 - sceneRest * 0.72; // at rest it is the look in a quiet breakdown: calm, never frozen
    const wait = sceneRest;

    // beat clock, frozen on pause; each real kick pulls it onto the beat over ~0.15 s
    beatPos += (frameDt / 60 / lv.beatLen) * (introMode ? 0.25 : moving ? 1 : 0.3);
    if (beatNow && !introMode) sm.beatCorr = -(beatPos - Math.round(beatPos)) * 0.7;
    if (sm.beatCorr) {
      const c = sm.beatCorr * Math.min(1, 0.12 * frameDt);
      beatPos += c;
      sm.beatCorr -= c;
    }
    // the form is at its widest on the kick and gathers in between
    const morphCycle = 0.5 - 0.5 * Math.cos(beatPos * Math.PI * 2);
    const evolution = Math.min(1, (0.18 + morphCycle * (0.04 + motion * 0.44) + heat * 0.22 + progress * 0.12) * look.morph) * (1 - sceneRest * 0.45);
    time += ((0.048 + heat * 0.078 + live * 0.038 + leadL * 0.032) * (1 - sceneRest) * surge + 0.014 * wait) * frameDt;

    // kick: punch, colour step, band surge; a bigger colour turn and a new ink set every 16 beats
    if (beatNow) {
      phase += 1;
      punch = 0.55 + heat * 0.45;
      kickBeats += 1;
      hueFlowTarget += 3 + heat * 9 + (kickBeats % 16 === 0 ? 38 + heat * 30 : 0);
      bandTarget += 0.7 + heat * 0.35;
      if (kickBeats % 16 === 0 && heat > 0.35) inkTarget += 1;
    }
    if ((L.dropFlash || 0) > 0.97 && !sm.dropLatched) {
      sm.dropLatched = true;
      hueFlowTarget += 110; // a drop turns the whole colour field
      inkTarget = Math.round(inkTarget) + 2;
    } else if ((L.dropFlash || 0) < 0.5) sm.dropLatched = false;
    // between kicks (breakdowns) the colour keeps flowing with the pads and lead
    hueFlowTarget += (0.05 + padL * 0.25 + leadL * 0.35) * (1 - sceneRest) * frameDt;
    hueFlow += (hueFlowTarget - hueFlow) * Math.min(1, 0.09 * frameDt);
    punch *= Math.pow(moving ? 0.76 : 0.28, frameDt);

    // zoom breathing, phase-locked to the bar (out on the downbeat) while kicks play
    const beatLen = lv.beatLen;
    const barsPerBreath = heat > 0.55 ? 1 : 2;
    const breathRate = (Math.PI * 2) / (beatLen * 4 * barsPerBreath);
    const freeRate = (0.038 + heat * 0.052) * 60;
    const locked = L.music && (L.beatPhase || 1) < 1 && heat > 0.3;
    breathLock += ((locked ? 1 : 0) - breathLock) * Math.min(1, 0.05 * frameDt);
    if (moving) zoomPhase += (breathRate * breathLock + freeRate * (1 - breathLock)) * (frameDt / 60);
    if (beatNow && locked) {
      const quarter = Math.PI / (2 * barsPerBreath);
      zoomPhase += (Math.round(zoomPhase / quarter) * quarter - zoomPhase) * 0.35;
    }
    const breath = Math.sin(zoomPhase);
    // intense parts stay large; a sustained peak (or a drop) opens the mandala toward the edges
    const dropBloom = (L.dropFlash || 0) * (1 - sceneRest);
    const floodT = Math.max(Math.min(1, Math.max(0, (heat - 0.74) / 0.2)), dropBloom) * (1 - sceneRest);
    flood += (floodT - flood) * Math.min(1, (floodT > flood ? 0.03 : 0.012) * frameDt);
    const breathAmt = breath * (0.3 + heat * 0.18) * fl.breathMul * (breath < 0 ? 1 - 0.6 * heat : 1);
    // envelopes rise instantly and only ease on the way down, so nothing lags
    const kbRaw = Math.max(bassL, kickL);
    sm.kbS = sm.kbS == null || kbRaw >= sm.kbS ? kbRaw : sm.kbS + (kbRaw - sm.kbS) * Math.min(1, 0.45 * frameDt);
    sm.hatS = sm.hatS == null || hatsL >= sm.hatS ? hatsL : sm.hatS + (hatsL - sm.hatS) * Math.min(1, 0.16 * frameDt);
    sm.bassS = sm.bassS == null || bassL >= sm.bassS ? bassL : sm.bassS + (bassL - sm.bassS) * Math.min(1, 0.45 * frameDt);
    const kickBass = sm.kbS;
    const playZoom = (0.68 + heat * 0.14 + breathAmt + kickBass * 0.1 + punch * (0.14 + heat * 0.16) + flood * 0.34 - (L.tension || 0) * 0.2) * look.zoom;
    // paused: ease once, straight down to a small calm size (a fixed target, so it never swells back)
    const idleZoom = (introMode || frameMode ? 0.24 * Math.max(look.zoom, 0.9) : 0.5 * look.zoom) * (1 + 0.035 * Math.sin(idleT * 0.8)); // a slow breath
    // switched to while paused: appear at the pause size, a touch smaller, and bloom into it (no big
    // start shrinking down)
    if (opening) {
      if (paused && app.switching) zoom = idleZoom * 0.86;
      opening = false;
    }
    if (paused) zoom += (idleZoom - zoom) * Math.min(1, 0.09 * frameDt);
    else zoom += (playZoom * (1 - rest) + idleZoom * rest - zoom) * Math.min(1, (0.28 + heat * 0.12) * frameDt);
    const calm = P.calm;
    // at rest it keeps turning slowly even with the spin slider at 0
    spin += ((calm
      ? (0.0038 + heat * 0.0085 + leadL * 0.0065 + punch * (0.005 + heat * 0.005) + (L.tension || 0) * 0.016) * (1 - sceneRest)
      : (0.007 + heat * 0.018 + leadL * 0.014 + punch * (0.028 + heat * 0.024) + (L.tension || 0) * 0.03) * (1 - sceneRest)) * look.spin +
      (calm ? 0.0012 : 0.0015) * wait * Math.max(look.spin, 0.6)) * fl.spinMul * frameDt * surge;

    const body = size * (0.5 + heat * 0.18 + kickBass * 0.06 + padL * 0.03);
    const homePull = 0.3 - heat * 0.06 + (1 - evolution) * 0.05 + sceneRest * 0.48;
    const damping = (0.74 - heat * 0.08 - leadL * 0.03) * (1 + sceneRest * 0.22);
    const speedCap = (calm ? 0.075 + heat * 0.045 : 0.14 + heat * 0.07) * (1 - sceneRest * 0.78); // per 60 fps frame
    // waveform motion follows the energy: calm in breakdowns, full in the peaks
    const ampGain = app.music.ready ? 0.4 + 0.6 * Math.min(1, heat * 1.25) : 1;

    // morph constants
    const pace = Math.max(motion, sceneRest * 0.22) * fl.pace;
    const ringBase = 0.3 + heat * 0.1 + kickL * 0.12 + bassL * 0.1;
    const ringRot = time * 0.62 * pace;
    const ringC = Math.cos(ringRot);
    const ringS = Math.sin(ringRot);
    const spiralRot = time * (0.72 + leadL * 0.42) * pace;
    const spiralTw = 2.8 + leadPitch * 1.4;
    const spiralK = 0.62 + heat * 0.12 + leadL * 0.16;
    const spiralAmp = 0.08 + heat * 0.14;
    const ribX = 0.86 + heat * 0.12 + padL * 0.28;
    const ribY = 0.48 + heat * 0.12;
    const ribAmp = 0.22 + heat * 0.28;
    const ribWave = 0.06 + heat * 0.1 + padL * 0.08;
    const ribT = beatPos * Math.PI * 2; // one ribbon wave per beat
    const burstK = 0.42 + heat * 0.22 + hatsL * 0.28;
    const wKick = Math.pow((0.12 + kickL * 1.2 + bassL * 0.32) * fl.ring, 1.9);
    const wLead = Math.pow((0.06 + leadL * 1.85) * fl.spiral, 1.9);
    const wPad = Math.pow((0.08 + padL * 1.28) * fl.ribbon, 1.9);
    const wHat = Math.pow((0.05 + hatsL * 1.35) * fl.burst, 1.9);
    // at rest (paused or silent) the points leave the picture for an abstract form: a slowly turning
    // spiral galaxy with a soft ripple running outward
    const wInv = (frameMode || introMode ? 1 : 1 - rest) / (wKick + wLead + wPad + wHat);
    const nKick = wKick * wInv;
    const nLead = wLead * wInv;
    const nPad = wPad * wInv;
    const nHat = wHat * wInv;
    const restRot = idleT * 0.12;
    const restRip = idleT * 1.1;
    const keep = frameMode || introMode ? 1 - evolution * 0.82 : (1 - evolution * 0.82) * (1 - rest) + 0.04 * rest;


    // per-role forces
    const still = frameMode || introMode ? 1 - sceneRest * 0.35 : 1; // pause stays crisp, still slowly alive
    const swirlBase = (0.01 + heat * 0.024) * motion * look.motion * fl.swirlMul * still * surge;
    const swirlLead = leadL * 0.032 * motion * look.motion * fl.swirlMul;
    const swirlPad = padL * 0.012 * motion * look.motion * fl.swirlMul;
    // (the intro heartbeat bursts nothing: it shows as glow, colour and a small turn)
    const burstBass = beatNow && !introMode ? (0.03 + heat * 0.045) * look.motion : 0;
    const burstAll = beatNow && !introMode ? (0.016 + heat * 0.024) * look.motion : 0;
    const leadKick = leadNote ? (0.016 + leadL * 0.024) * look.motion : 0;
    const noiseBase = (0.005 + heat * 0.01) * motion * look.motion * still * (1 + (0.9 * kp - 0.65) * accLive); // jitter mostly on the hit
    const crisp = introMode ? 0.3 : 1; // the intro keeps clean lines: little hi-hat jitter
    const noiseHat = (hatsL * 0.055 + (hatAcc * 0.05 - hatsL * 0.055) * accLive) * motion * look.motion * crisp; // the hats shake their points on each hit, then still
    const noiseTreb = trebleL * 0.014 * motion * look.motion * crisp;
    const radK = motion * look.motion * fl.radialMul * still;
    const radKick = (kickL - 0.32) * (0.024 + heat * 0.034);
    const radBass = (bassL - 0.32) * (0.024 + heat * 0.034);
    const ampK = 0.042 + heat * 0.05;
    const hStep = Math.min(2, frameDt); // frame length in 60 fps frames
    const dampH = Math.pow(damping, hStep);

    // colour
    const restDim = 1 - sceneRest * 0.38;
    const glowBase = (0.78 - 0.04 * accLive + heat * 0.24 + live * 0.12 + punch * 0.12 + kp * 0.28) * restDim * look.glow * (introMode ? 1 + (L.pulse || 0) * 0.22 : 1);
    const glowLead = Math.max(leadL, 0.28) * 0.16 * restDim * look.glow;
    const glowHat = Math.max(hatsL, 0.22) * 0.12 * restDim * look.glow;
    const glowBand = 0.12 * restDim * look.glow;
    const Hc = P.hue;
    const hueBase = idleT * P.idle.hue * rest + time * Hc.time * fl.hueSpeed + evolution * Hc.evo + trebleL * Hc.treble + leadL * Hc.lead + (leadNote ? 26 : 0) + fl.hueShift + hueFlow;
    // kick ripple: a ring of shifted colour travels outward from the centre on every kick
    const rippleR = sinceKickT * (1.6 + heat * 1.4);
    const rippleAmt = sinceKickT < 0.7 ? (1 - sinceKickT / 0.7) * (70 + heat * 70) * (1 - sceneRest) : 0;
    const radialHue = 55 + heat * 45;
    const shimmer = (1 - sceneRest) * look.color;
    const satAmt = (P.satK[0] + look.color * P.satK[1]) * fl.satMul * P.satK[2];
    const ch = P.chrome;
    const chromeR = (ch[0] + heat * ch[1]) * shimmer;
    const chromeG = (ch[2] + heat * ch[3]) * shimmer;
    const chromeB = (ch[4] + heat * ch[5]) * shimmer;
    const leadR = leadL * 30 * shimmer;
    const hatG = hatsL * 24 * shimmer;
    const leadB = leadL * (18 + heat * 24) * shimmer;
    const kickPop = kickL * (1 - sceneRest);
    buildContrastLut(0.55 + heat * 0.45, 1 + kickPop * (0.3 + heat * 0.35));
    // kick flare: the centre flashes hot on each kick and fades with the punch
    const flare = punch * (0.35 + heat * 0.4) * (1 - sceneRest) * (introMode ? 0.4 : 1); // the heartbeat glows, never flashes

    // canopy inks and bands
    const nInk = INKS.length;
    const tracks = app.tracks;
    if (tracks.current !== inkTrack) {
      const tr = tracks.list[tracks.current];
      const want = Math.floor(hash01(tr && tr.number ? tr.number : tracks.current + 1, 21) * nInk);
      if (inkTrack === -2) inkPos = inkTarget = want;
      else {
        let base = Math.ceil(inkTarget - 0.001);
        while (((base % nInk) + nInk) % nInk !== want) base += 1;
        inkTarget = base;
      }
      inkTrack = tracks.current;
    }
    // bands flow outward like lights in a tunnel: slow in breakdowns, fast in peaks, accelerating
    // through builds, with an eased surge on each kick
    const tensionL = (L.tension || 0) * (1 - sceneRest);
    if (moving || P.idle.bands) {
      if (moving) inkPos += (inkTarget - inkPos) * Math.min(1, 0.03 * frameDt);
      bandTarget += ((moving ? 0.2 + heat * 1.1 + padL * 0.25 + leadL * 0.15 + tensionL * 1.1 : P.idle.bands) / 60) * frameDt;
      const prevPhase = bandPhase;
      bandPhase += (bandTarget - bandPhase) * Math.min(1, 0.2 * frameDt);
      sm.bandSpeed = ((bandPhase - prevPhase) / Math.max(0.5, frameDt)) * 60; // bands per second
      if (bandPhase > 768) {
        bandPhase -= 768;
        bandTarget -= 768;
        if (sm.lastBand != null) sm.lastBand -= 768;
      }
    }
    // each band keeps the ink set it was born with, so a new set flows outward band by band
    const bNew = Math.ceil(1.5 + bandPhase);
    if (sm.lastBand == null) {
      bandInk.fill(inkPos);
      sm.lastBand = bNew;
    }
    for (let b = sm.lastBand + 1; b <= bNew; b += 1) bandInk[b & 255] = inkPos;
    bandInk[bNew & 255] = inkPos;
    sm.lastBand = Math.max(sm.lastBand, bNew);
    const kLo = Math.floor(-1.6 - bandPhase);
    // Colour: how saturated the inks are, from the slider's own position (Dynamic leaves it steady);
    // 0 muted, 50 the inks as they are, 100 vivid
    const cU = app.lookUser.color == null ? 1 : app.lookUser.color;
    const inkSat = cU <= 1 ? 0.3 + 0.7 * cU : 1 + (cU - 1) * 0.6;
    for (let q = 0; q < 64; q += 1) {
      const kk = kLo + q;
      const sp = bandInk[-kk & 255];
      const s0 = Math.floor(sp);
      let sf = sp - s0;
      sf = sf * sf * (3 - 2 * sf);
      const A = INKS[((s0 % nInk) + nInk) % nInk];
      const B = INKS[(((s0 + 1) % nInk) + nInk) % nInk];
      const j = ((kk % 3) + 3) % 3;
      for (let c = 0; c < 3; c += 1) bandRGB[q * 3 + c] = A[j][c] + (B[j][c] - A[j][c]) * sf;
      if (inkSat !== 1) {
        const o = q * 3;
        const avg = (bandRGB[o] + bandRGB[o + 1] + bandRGB[o + 2]) / 3;
        for (let c = 0; c < 3; c += 1) bandRGB[o + c] = Math.max(0, Math.min(255, avg + (bandRGB[o + c] - avg) * inkSat));
      }
    }
    // passing lights: a thin bright line on each band's leading edge, streaking a little with speed
    const lightW = 0.075 + Math.min(0.06, Math.abs(sm.bandSpeed || 0) * 0.01);
    const lightAmt = (0.55 + heat * 0.3 + kickPop * 0.85 + hatsL * 0.15) * (1 - sceneRest * 0.45);
    // more, finer bands as the energy rises (eased, so the pattern never jumps)
    if (!sm.bandF) sm.bandF = 6;
    if (moving) sm.bandF += (5 + heat * 4 - sm.bandF) * Math.min(1, 0.006 * frameDt);
    const bandF = sm.bandF;
    const keyW = 0.17 - heat * 0.07; // black keyline between bands, thinner when hot
    const canopy = canopyMode;

    const pixelSize = Math.max(1, Math.round((look.pixel * fieldDpr) / app.view.dpr));
    const folds = Math.max(6, Math.round(fl.folds / 2) * 2); // per-track geometry
    // only the dots inside the kaleidoscope wedge are coloured and sent; positions in field units
    const bodyK = (body * 0.5) / size;
    const tanHalf = Math.tan(((Math.PI * 2) / folds) * 0.52);
    const edgeK = 0.5 - pixelSize / size;
    if (!glX || glX.length < pixels.count) {
      glX = new Float32Array(pixels.count);
      glY = new Float32Array(pixels.count);
      glC = new Uint32Array(pixels.count);
    }
    let gm = 0;
    const wl = wave.length - 1;
    // the live waveform smoothed over ~2 frames, at the same overall strength (raw, it reads as fuzz)
    {
      const wA = Math.min(1, 0.7 * frameDt);
      let rr = 0;
      let rs = 0;
      for (let k = 0; k <= wl; k += 1) {
        const v = (wave[k] - 128) / 128;
        const sv = waveS[k] + (v - waveS[k]) * wA;
        waveS[k] = sv;
        rr += v * v;
        rs += sv * sv;
      }
      const gT = rs > 1e-7 ? Math.min(3, 0.9 * Math.sqrt(rr / rs)) : 1;
      sm.wGain = sm.wGain == null ? gT : sm.wGain + (gT - sm.wGain) * Math.min(1, 0.06 * frameDt);
    }
    const waveK = motion * ampGain * sm.wGain;
    const fl1 = freq.length - 1;
    const fScale = freq.length * 0.75;
    const [bSpec, bMap, bLive] = P.band;
    const X = pixels;
    const n = X.count;
    const aAng = X.angle, aSeed = X.seed, aRad = X.radius, aHx = X.hx, aHy = X.hy, aCos = X.cosa, aSin = X.sina;
    const aCb = X.cosb, aSb = X.sinb, aWash = X.washK, aPx = X.px, aPy = X.py, aVx = X.vx, aVy = X.vy;
    const aR = X.r, aG = X.g, aB = X.b;
    const LUT = contrastLut;
    for (let i = 0; i < n; i += 1) {
      const ang = aAng[i];
      const seed = aSeed[i];
      const rad = aRad[i];
      const hx = aHx[i];
      const hy = aHy[i];
      const cosA = aCos[i];
      const sinA = aSin[i];
      const amp = waveS[((ang + Math.PI) * 0.15915494 * wl) | 0] * waveK;
      const fi = (rad * fScale) | 0;
      const liveBand = freq[fi < fl1 ? fi : fl1] / 255;
      const specBand = accLive > 0 ? acc.at(rad) : spectrum.at(rad);
      const mapBand = rad < 0.18 ? kickL : rad < 0.36 ? bassL : rad < 0.55 ? padL : rad < 0.74 ? leadL : hatsL;
      const band = (specBand * bSpec + mapBand * bMap + liveBand * bLive) * motion;

      // morph target (ring / spiral / ribbon / burst)
      const ringR = (ringBase + rad * 0.58) * nKick;
      const saI = ((ang + spiralRot + rad * spiralTw) * SIN_K) | 0;
      const sR = (0.14 + rad * spiralK + amp * spiralAmp) * nLead;
      const ribbonY = hy * ribY + amp * ribAmp + ST[((hx * 7 + ribT) * SIN_K) & SIN_M] * ribWave;
      const bR = (0.16 + rad * burstK + seed * 0.08) * nHat;
      let tx0 = (cosA * ringC - sinA * ringS) * ringR + ST[(saI + SIN_Q) & SIN_M] * sR + hx * ribX * nPad + aCb[i] * bR;
      let ty0 = (sinA * ringC + cosA * ringS) * ringR + ST[saI & SIN_M] * sR + ribbonY * nPad + aSb[i] * bR;
      if (rest > 0.002 && !frameMode && !introMode) {
        const gI = ((ang + restRot + rad * 2.4) * SIN_K) | 0;
        const gR = (0.08 + rad * 0.84) * (1 + 0.045 * ST[((rad * 9 - restRip) * SIN_K) & SIN_M]) * rest;
        tx0 += ST[(gI + SIN_Q) & SIN_M] * gR;
        ty0 += ST[gI & SIN_M] * gR;
      }
      const mx = hx * keep + tx0 * (1 - keep);
      const my = hy * keep + ty0 * (1 - keep);
      const tx = mx;
      const ty = my;

      const roleLead = seed > 0.58 && seed <= 0.86;
      const roleHat = seed > 0.86;
      const roleBass = seed <= 0.3;
      const swirl = (swirlBase + (roleLead ? swirlLead : swirlPad)) * (seed > 0.5 ? 1 : -1);
      const burst = roleBass ? burstBass : burstAll;
      const noise = (seed - 0.5) * (noiseBase + (roleHat ? noiseHat : noiseTreb));
      // forces scale with the frame length (same motion at 60 or 120 fps); kick bursts are impulses
      const radial = ((roleBass ? radKick : radBass) + amp * ampK + (band - 0.28) * 0.02) * radK * hStep + (burst + (roleLead ? leadKick : 0)) * radK;

      if (!placed && paused && app.switching) {
        aPx[i] = tx;
        aPy[i] = ty;
        aVx[i] = aVy[i] = 0;
      }
      let px = aPx[i];
      let py = aPy[i];
      let vx = aVx[i] + ((tx - px) * homePull - sinA * swirl + noise) * hStep + cosA * radial;
      let vy = aVy[i] + ((ty - py) * homePull + cosA * swirl - noise) * hStep + sinA * radial;
      vx *= dampH;
      vy *= dampH;
      const sp2 = vx * vx + vy * vy;
      if (sp2 > speedCap * speedCap) {
        const k = speedCap / Math.sqrt(sp2);
        vx *= k;
        vy *= k;
      }
      aVx[i] = vx;
      aVy[i] = vy;
      px += vx * hStep;
      py += vy * hStep;
      px = px < -1.2 ? -1.2 : px > 1.2 ? 1.2 : px;
      py = py < -1.2 ? -1.2 : py > 1.2 ? 1.2 : py;
      aPx[i] = px;
      aPy[i] = py;
      // each band's hit pops its own ring outward on the frame it lands, straight in the drawing (not
      // through the physics), so it is exact and leaves nothing behind
      const popK = bodyK * (1 + (specBand - 0.3) * popAmt);
      const fx = px * popK;
      const fy = py * popK;
      if (fx <= 0 || fx > edgeK || (fy < 0 ? -fy : fy) > fx * tanHalf || fy > edgeK || fy < -edgeK) continue;

      // colour
      const glow = glowBase * (1 + (0.9 * specBand - 0.38) * accLive) + (band > 0.3 ? band : 0.3) * glowBand + (roleLead ? glowLead : 0) + (roleHat ? glowHat * (1 + (2.2 * hatAcc - 0.6) * accLive) : 0);
      let hue = hueBase + ang * Hc.ang + rad * radialHue + specBand * Hc.spec + mapBand * Hc.map;
      if (rippleAmt > 0) {
        const d = rad - rippleR;
        if (d > -0.25 && d < 0.25) hue += rippleAmt * (1 - d * d * 16);
      }
      const r0 = aR[i];
      const g0 = aG[i];
      const b0 = aB[i];
      let cr;
      let cg;
      let cb;
      let flR = 255;
      let flG = 226;
      let flB = 170;
      if (canopy) {
        // band of this bit of material; bands are finer toward the centre and widen outward
        const radP = rad * 0.5 + Math.sqrt(rad) * 0.5;
        const u = radP * bandF + ang * 0.477465 - bandPhase;
        const fu = Math.floor(u);
        const uf = u - fu;
        if (uf < keyW) continue; // black keyline
        const eIn = (uf - keyW) * 24;
        const eOut = (1 - uf) * 55;
        let fade = eIn < eOut ? eIn : eOut;
        if (fade > 1) fade = 1;
        let q = fu - kLo;
        q = q < 0 ? 0 : q > 63 ? 63 : q;
        const ki = q * 3;
        const lum = (r0 + g0 + b0) * 0.0013072;
        if (uf > 1 - lightW) {
          const bl = (1.15 + lum * 0.2) * glow * lightAmt;
          cr = (bandRGB[ki] * 0.45 + 140) * bl;
          cg = (bandRGB[ki + 1] * 0.45 + 140) * bl;
          cb = (bandRGB[ki + 2] * 0.45 + 140) * bl;
        } else {
          const br = (0.78 + lum * 0.4) * glow;
          cr = bandRGB[ki] * br;
          cg = bandRGB[ki + 1] * br;
          cb = bandRGB[ki + 2] * br;
        }
        if (fade < 1) {
          cr *= fade;
          cg *= fade;
          cb *= fade;
        }
        // the sigil's brightest threads glow toward a pale tint of their ink, hotter on the kick
        if (lum > 0.66) {
          const h = (lum - 0.66) * (0.3 + kickPop * 0.55);
          cr += (255 - cr) * h;
          cg += (255 - cg) * h;
          cb += (255 - cb) * h;
        }
        flR = bandRGB[ki] * 0.7 + 75;
        flG = bandRGB[ki + 1] * 0.7 + 75;
        flB = bandRGB[ki + 2] * 0.7 + 75;
      } else {
        const wash = aWash[i] * shimmer;
        const avg = (r0 + g0 + b0) / 3;
        const hk = hue * SIN_K;
        cr = (avg + (r0 - avg) * satAmt) * glow + ST[(hk * 0.023) & SIN_M] * chromeR + ST[(hk * 0.031) & SIN_M] * 26 * wash + (roleLead ? leadR : 0);
        cg = (avg + (g0 - avg) * satAmt) * glow + ST[(hk * 0.018 + 1368) & SIN_M] * chromeG + ST[(hk * 0.027 + 1434) & SIN_M] * 18 * wash + (roleHat ? hatG : 0);
        cb = (avg + (b0 - avg) * satAmt) * glow + ST[(hk * 0.02 + SIN_Q) & SIN_M] * chromeB + ST[(hk * 0.029 + SIN_Q) & SIN_M] * 30 * wash + leadB;
      }
      if (flare > 0.01) {
        const rr2 = px * px + py * py;
        if (rr2 < 0.36) {
          const f = flare * (1 - rr2 / 0.36) * (canopy ? 0.85 : 1);
          cr += (flR - cr) * f * 0.55;
          cg += (flG - cg) * f * 0.5;
          cb += (flB - cb) * f * 0.45;
        }
      }
      if (cr < 0) cr = 0;
      if (cg < 0) cg = 0;
      if (cb < 0) cb = 0;
      const peak = cr > cg ? (cr > cb ? cr : cb) : cg > cb ? cg : cb;
      if (peak > 255) {
        const k = 255 / peak;
        cr *= k;
        cg *= k;
        cb *= k;
      }
      glX[gm] = fx;
      glY[gm] = fy;
      glC[gm] = 0xff000000 | (LUT[(cb * 4.01) | 0] << 16) | (LUT[(cg * 4.01) | 0] << 8) | LUT[(cr * 4.01) | 0];
      gm += 1;
    }
    placed = true;

    // the mandala pops out on each kick, rising over 2-3 frames (inside the 30 ms visual lead)
    if (sm.popS == null) sm.popS = 0;
    if (!calm) sm.popS = kickL >= sm.popS ? kickL : sm.popS + (kickL - sm.popS) * Math.min(1, 0.55 * frameDt);
    else sm.popS += (kickL - sm.popS) * Math.min(1, (kickL > sm.popS ? 1.2 : 0.55) * frameDt);
    const zoomP = zoom * (1 + sm.popS * (1 - sceneRest) * (0.05 + heat * 0.075));
    // nested copies: inner (hats), mid (pads), lead (only while a lead plays), outer (bass)
    const copies = [
      { scale: zoomP * (0.38 + heat * 0.05 + sm.hatS * 0.04), rot: -spin * 1.25, alpha: (0.38 + heat * 0.16 + sm.hatS * 0.16) * (1 - sceneRest * 0.18) },
      { scale: zoomP * (0.68 + heat * 0.06 + padL * 0.06), rot: spin * 0.5, alpha: (0.58 + heat * 0.16 + padL * 0.16) * (1 - sceneRest * 0.12) },
    ];
    if (leadL > 0.2) copies.push({ scale: zoomP * (0.48 + leadPitch * 0.14 + leadL * 0.12), rot: -spin * (1.45 + leadL * 0.55), alpha: 0.04 + leadL * 0.5 + lv.leadFlash * 0.2 });
    copies.push({ scale: zoomP * (0.96 + heat * 0.06 + sm.bassS * 0.04), rot: spin, alpha: (0.88 + heat * 0.1) * (1 - sceneRest * 0.08) });
    const dpr = app.view.pxW / width;
    glr.resize(app.view.pxW, app.view.pxH);
    glr.upload(glX, glY, glC, gm);
    glr.render({ n: gm, folds, fieldPx: (size / fieldDpr) * dpr, dot: (cp) => P.dot(cp, dpr), copies });
  }

  return {
    look,
    frame,
    resize,
    play: seedLive,
    track(index, first) {
      flavour.setTrack(app.tracks.list[index], index, first);
    },
    key(k) {
      if (k !== "c") return null;
      canopyMode = !canopyMode;
      visit.set(P.ink.key, canopyMode ? 1 : 0);
      return canopyMode ? "Canopy colour" : "Original colour";
    },
    dispose() {
      if (glr) glr.show(false);
    },
  };
}
