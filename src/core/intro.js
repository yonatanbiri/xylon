// Before the first play the looks hear this instead of the mix: a slow heartbeat (lub-dub at 60 bpm)
// under voices that take turns (pads, lead, hats, bass, each on its own slow cycle). Every look
// renders it in its own way, small and calm, and keeps re-forming with it. The heartbeat is `pulse`
// (glow) and `beat` (a colour step, a small turn); the kick level stays low and steady, so nothing
// swells on the beat. A later pause is different: it holds the moment the music stopped.

import { clamp01 } from "./util.js";

const PERIOD = 1; // seconds per heartbeat
const DUB = 0.3; // the second, softer beat
const TAU = Math.PI * 2;

export function createIntro() {
  let t = 0;
  let count = -1;
  const L = {
    bass: 0, sub: 0, mid: 0, treble: 0, high: 0, presence: 0, air: 0,
    kick: 0.08, pad: 0, lead: 0, hats: 0, pulse: 0,
    leadPitch: 0.5, leadFlash: 0, leadNote: false,
    volume: 0.3, rms: 0.03, intensity: 0.4, drive: 0.35,
    beat: false, beatPhase: 0, beatLen: PERIOD,
    section: 0, tension: 0, dropFlash: 0,
    music: true,
    intro: true,
    count: 0, // heartbeats so far
  };
  // 0..1 wave with its own period (seconds) and offset
  const wave = (period, offset) => 0.5 + 0.5 * Math.sin((t / period) * TAU + offset);

  return function intro(frameDt) {
    t += frameDt / 60;
    const n = Math.floor(t / PERIOD);
    const ph = t - n * PERIOD;
    L.beat = n !== count; // only the lub is a beat
    count = n;
    L.count = n;
    L.beatPhase = ph / PERIOD;
    const lub = Math.exp(-ph / 0.12);
    const dub = ph >= DUB ? 0.55 * Math.exp(-(ph - DUB) / 0.14) : 0;
    L.pulse = Math.max(lub, dub);

    const pad = wave(17, 1.1);
    const lead = wave(23, 2.6);
    const hats = wave(13, 4.2);
    const low = wave(29, 0.4);
    L.intensity = 0.28 + 0.3 * wave(26, 3.9);
    L.drive = clamp01(L.intensity * 0.72 + 0.02);
    L.pad = 0.12 + 0.62 * pad * pad;
    L.lead = 0.08 + 0.6 * lead * lead;
    L.hats = 0.06 + 0.5 * hats * hats;
    L.bass = 0.12 + 0.3 * low;
    L.sub = L.bass * 0.8;
    L.mid = L.lead * 0.8;
    L.treble = clamp01(L.hats * 0.7 + L.lead * 0.2);
    L.high = L.hats;
    L.presence = L.lead * 0.5;
    L.air = L.presence;
    L.leadPitch = 0.5 + 0.3 * Math.sin(t * 0.13);
    return L;
  };
}
