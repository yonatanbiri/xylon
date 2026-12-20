// Live listening: shapes the analyser's spectrum and waveform into levels. With the music map loaded,
// the map supplies kick/bass/sections and these only add texture (lead pitch, lead notes, waveform);
// without it they drive everything. Two profiles: "standard" (Prism, Canopy, Relic) and "ember",
// Ember's original, earlier tuning.

import { clamp01, smoothstep, follow } from "./util.js";

export const PAUSED_LEVELS = Object.freeze({
  bass: 0.01,
  mid: 0.01,
  treble: 0.008,
  kick: 0.01,
  pad: 0.01,
  lead: 0.008,
  hats: 0.008,
  air: 0.006,
  leadPitch: 0.5,
  leadFlash: 0,
  volume: 0.01,
  intensity: 0.04,
  drive: 0.02,
  beat: false,
  leadNote: false,
});

const SILENT = Object.freeze({
  bass: 0,
  mid: 0,
  treble: 0,
  kick: 0,
  pad: 0,
  lead: 0,
  hats: 0,
  air: 0,
  leadPitch: 0.5,
  leadFlash: 0,
  volume: 0,
  intensity: 0.2,
  drive: 0.2,
  beat: false,
  leadNote: false,
});

export function createListener(app, profile = "standard") {
  const { audio, music, tracks } = app;
  const { freq, wave } = audio;
  const ember = profile === "ember";
  let beatHold = 0;
  let leadHold = 0;
  let kickAvg = 0.1;
  let bassAvg = 0.12;
  let padAvg = 0.1;
  let leadAvg = 0.08;
  let hatAvg = 0.06;
  let energyAvg = 0.16;
  let kickEnv = 0.2;
  let bassEnv = 0.2;
  let padEnv = 0.2;
  let leadEnv = 0.18;
  let hatEnv = 0.14;
  let airEnv = 0.12;
  let leadPitch = 0.5;
  let leadFlash = 0;
  let intensity = 0.55;
  let drive = 0.55;

  function bandStats(fromHz, toHz) {
    const nyquist = audio.sampleRate / 2;
    const start = Math.max(0, Math.floor((fromHz / nyquist) * freq.length));
    const end = Math.min(freq.length - 1, Math.ceil((toHz / nyquist) * freq.length));
    let sum = 0;
    let peak = 0;
    let peakIndex = start;
    for (let i = start; i <= end; i += 1) {
      const value = freq[i];
      sum += value;
      if (value > peak) {
        peak = value;
        peakIndex = i;
      }
    }
    const count = Math.max(1, end - start + 1);
    const avg = sum / (count * 255);
    const peakN = peak / 255;
    const peakiness = avg > 0.02 ? clamp01((peakN / Math.max(avg, 0.02) - 1) / 2.8) : 0;
    const peakPos = count > 1 ? (peakIndex - start) / (end - start) : 0.5;
    return { avg, peak: peakN, peakiness, peakPos };
  }

  return function read() {
    // no listening copy (Safari, Firefox, or not started yet): the map draws the texture
    if (!audio.read()) return music.ready ? { ...SILENT, ...music.texture(audio.audibleTime(), app.frameDt, wave, freq) } : SILENT;
    const frameDt = app.frameDt;
    const kickBand = bandStats(35, 110);
    const bassBand = bandStats(80, 240);
    const padBand = bandStats(240, 680);
    const leadBand = bandStats(680, 3200);
    const airBand = bandStats(3200, 7500);
    const hatBand = bandStats(7500, 14000);
    let sumSq = 0;
    for (let i = 0; i < wave.length; i += 1) {
      const sample = (wave[i] - 128) / 128;
      sumSq += sample * sample;
    }
    const rms = Math.sqrt(sumSq / wave.length);
    const rmsN = smoothstep(0.045, 0.4, rms);
    let kickN;
    let bassN;
    let padN;
    let leadN;
    let hatN;
    let airN;
    let leadRaw;
    let kickRel;
    let hatRel;
    if (ember) {
      const kickAbs = smoothstep(0.34, 0.98, kickBand.avg);
      const bassAbs = smoothstep(0.32, 0.96, bassBand.avg);
      padN = smoothstep(0.22, 0.78, padBand.avg);
      leadRaw = leadBand.avg * (0.55 + leadBand.peakiness * 0.7);
      leadN = smoothstep(0.16, 0.68, leadRaw);
      airN = smoothstep(0.1, 0.58, airBand.avg);
      const hatAbs = smoothstep(0.1, 0.7, hatBand.avg);
      kickAvg = kickAvg * 0.9 + kickBand.avg * 0.1;
      leadAvg = leadAvg * 0.88 + leadRaw * 0.12;
      hatAvg = hatAvg * 0.86 + hatBand.avg * 0.14;
      energyAvg = energyAvg * 0.88 + rms * 0.12;
      kickRel = clamp01(0.28 + (kickBand.avg - kickAvg) * 7.5);
      hatRel = clamp01(0.24 + (hatBand.avg - hatAvg) * 6.5);
      kickN = clamp01(kickAbs * 0.38 + kickRel * 0.62);
      bassN = clamp01(bassAbs * 0.55 + kickRel * 0.45);
      hatN = clamp01(hatAbs * 0.4 + hatRel * 0.6);
    } else {
      const kickAbs = smoothstep(0.7, 0.99, kickBand.avg);
      const bassAbs = smoothstep(0.64, 0.98, bassBand.avg);
      const padAbs = smoothstep(0.5, 0.9, padBand.avg);
      leadRaw = leadBand.avg * (0.78 + leadBand.peakiness * 0.9);
      const leadAbs = smoothstep(0.3, 0.8, leadRaw);
      airN = smoothstep(0.18, 0.7, airBand.avg);
      const hatAbs = smoothstep(0.16, 0.74, hatBand.avg);
      const kickMix = 1 - Math.pow(0.9, frameDt);
      const leadMix = 1 - Math.pow(0.88, frameDt);
      const hatMix = 1 - Math.pow(0.86, frameDt);
      const energyMix = 1 - Math.pow(0.88, frameDt);
      kickAvg += (kickBand.avg - kickAvg) * kickMix;
      bassAvg += (bassBand.avg - bassAvg) * kickMix;
      padAvg += (padBand.avg - padAvg) * kickMix;
      leadAvg += (leadRaw - leadAvg) * leadMix;
      hatAvg += (hatBand.avg - hatAvg) * hatMix;
      energyAvg += (rms - energyAvg) * energyMix;
      kickRel = clamp01(0.2 + (kickBand.avg - kickAvg) * 10.5);
      const bassRel = clamp01(0.2 + (bassBand.avg - bassAvg) * 9.2);
      const padRel = clamp01(0.22 + (padBand.avg - padAvg) * 8.4);
      const leadRel = clamp01(0.18 + (leadRaw - leadAvg) * 8.2);
      hatRel = clamp01(0.16 + (hatBand.avg - hatAvg) * 8.4);
      kickN = clamp01(kickAbs * 0.32 + kickRel * 0.68);
      bassN = clamp01(bassAbs * 0.34 + bassRel * 0.66);
      padN = clamp01(padAbs * 0.38 + padRel * 0.62);
      leadN = clamp01(leadAbs * 0.36 + leadRel * 0.64);
      hatN = clamp01(hatAbs * 0.34 + hatRel * 0.66);
    }
    const raw = clamp01(rmsN * 0.74 + kickRel * 0.12 + leadN * 0.08 + hatRel * 0.06);
    const now = audio.position();
    const shaped = music.waveShape(now, tracks.list[tracks.indexAt(now)]);
    const waveN = shaped ? shaped.energy : raw;
    let instant;
    if (ember) {
      instant = clamp01(0.14 + (waveN * 0.62 + raw * 0.38) * 0.86);
      intensity += (instant - intensity) * 0.22;
      drive += ((shaped ? clamp01(shaped.env.peak * 0.55 + waveN * 0.45) : instant) - drive) * 0.42;
      kickEnv = follow(kickEnv, kickN, 0.68, 0.28);
      bassEnv = follow(bassEnv, bassN, 0.48, 0.22);
      padEnv = follow(padEnv, padN, 0.28, 0.14);
      leadEnv = follow(leadEnv, leadN, 0.52, 0.2);
      hatEnv = follow(hatEnv, hatN, 0.68, 0.3);
      airEnv = follow(airEnv, airN, 0.46, 0.22);
      leadPitch += (leadBand.peakPos - leadPitch) * 0.32;
    } else {
      const k = (rate) => Math.min(1, rate * frameDt);
      instant = clamp01(0.12 + (raw * 0.74 + waveN * 0.26) * 0.88);
      intensity += (instant - intensity) * k(0.62);
      drive += ((shaped ? clamp01(shaped.env.peak * 0.28 + raw * 0.72) : instant) - drive) * k(0.72);
      kickEnv = follow(kickEnv, kickN, k(0.92), k(0.55));
      bassEnv = follow(bassEnv, bassN, k(0.78), k(0.42));
      padEnv = follow(padEnv, padN, k(0.58), k(0.3));
      leadEnv = follow(leadEnv, leadN, k(0.84), k(0.4));
      hatEnv = follow(hatEnv, hatN, k(0.92), k(0.55));
      airEnv = follow(airEnv, airN, k(0.74), k(0.4));
      leadPitch += (leadBand.peakPos - leadPitch) * k(0.46);
    }
    const wavePeak = shaped ? shaped.env.peak : 0;
    const beat =
      beatHold <= 0 &&
      ((rms > energyAvg * 1.12 && rms > 0.055) ||
        (kickBand.avg > kickAvg + 0.028 && kickBand.avg > 0.22) ||
        (hatBand.avg > hatAvg + 0.04 && rms > energyAvg * 1.04) ||
        (wavePeak > 0.42 && shaped && shaped.local > 0.55 && rms > energyAvg * 1.06));
    const leadNote = leadHold <= 0 && leadRaw > leadAvg * 1.12 && leadRaw > 0.12 && leadBand.peakiness > 0.22;
    if (beat) beatHold = 4;
    if (leadNote) {
      leadHold = 3;
      leadFlash = 0.55 + leadEnv * 0.45;
    }
    if (beatHold > 0) beatHold -= 1;
    if (leadHold > 0) leadHold -= 1;
    leadFlash *= 0.86;
    return {
      bass: bassEnv,
      mid: clamp01(padEnv * 0.45 + leadEnv * 0.55),
      treble: clamp01(hatEnv * 0.7 + airEnv * 0.3),
      kick: kickEnv,
      pad: padEnv,
      lead: leadEnv,
      hats: hatEnv,
      air: airEnv,
      leadPitch,
      leadFlash,
      volume: instant,
      intensity,
      drive,
      rms,
      beat,
      leadNote,
      wave: waveN,
    };
  };
}
