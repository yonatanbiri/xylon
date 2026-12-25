// Music map, precomputed from the mix (analysis/export-music.mjs): kick hits on a phase-locked beat
// clock, six band envelopes at 100 Hz, sections (full / break / build / groove / fill), drops and a
// tempo grid. Plus the older loudness envelope (envelope.bin) used for waveform shaping.
// levels() turns the map into this frame's musical levels, read at the audible time, so hits land
// exactly with the sound. texture() stands in for the live analyser where the browser has no
// listening copy (Safari, Firefox): spectrum, lead pitch, lead notes and loudness from the same bands.

import { SECTION, clamp01, smoothstep, lastIndexAtOrBefore, fetchData } from "./util.js";
import { spectrum } from "./spectrum.js";
import { log, describeError } from "./log.js";

export function createMusic() {
  let map = null;
  let env = null;
  let rmsCeil = 0.704;
  let primed = false;
  let lastKickSeen = -1;
  let lastDropSeen = -1;
  let energyNow = 0.1;
  let dropFlash = 0;

  const loaded = Promise.all([fetchData("data/music.json?v=13"), fetchData("data/music.bin?v=13", "arrayBuffer")])
    .then(([meta, buffer]) => {
      const view = new DataView(buffer);
      if (String.fromCharCode(...new Uint8Array(buffer, 0, 4)) !== "ZMU1") return;
      const hz = view.getUint32(4, true);
      const count = view.getUint32(8, true);
      const bands = {};
      meta.bands.forEach((name, k) => {
        bands[name] = new Uint8Array(buffer, 16 + k * count, count);
      });
      const seconds = Math.ceil(count / hz) + 2;
      const secType = new Uint8Array(seconds);
      const secIdx = new Int16Array(seconds).fill(-1);
      meta.sections.forEach((section, i) => {
        for (let s = section.start; s < section.end && s < seconds; s += 1) {
          secType[s] = SECTION[section.type] || 0;
          secIdx[s] = i;
        }
      });
      map = {
        hz,
        count,
        bands,
        kickT: Float64Array.from(meta.kicks, (k) => k[0]),
        kickS: Float32Array.from(meta.kicks, (k) => k[1]),
        sections: meta.sections,
        drops: Float64Array.from(meta.drops),
        tempo: meta.tempo,
        secType,
        secIdx,
      };
      log("music-map-ready", { kicks: map.kickT.length, sections: map.sections.length });
    })
    .catch((error) => {
      map = null;
      log("music-map-failed", describeError(error));
    });

  Promise.all([fetchData("data/envelope.json?v=13"), fetchData("data/envelope.bin?v=13", "arrayBuffer")])
    .then(([meta, buffer]) => {
      const view = new DataView(buffer);
      if (String.fromCharCode(...new Uint8Array(buffer, 0, 4)) !== "GVZ1") return;
      const hz = view.getUint32(4, true);
      const count = view.getUint32(8, true);
      const channels = view.getUint32(12, true);
      env = {
        hz,
        count,
        rms: new Uint8Array(buffer, 16, count),
        peak: new Uint8Array(buffer, 16 + count, count),
        low: new Uint8Array(buffer, 16 + count * Math.min(2, channels - 1), count),
      };
      if (meta && meta.rmsCeil) rmsCeil = meta.rmsCeil;
    })
    .catch(() => {
      env = null;
    });

  function band(name, t) {
    const arr = map.bands[name];
    const x = Math.max(0, t * map.hz);
    const i = Math.min(map.count - 2, Math.floor(x));
    const f = x - i;
    return (arr[i] + (arr[i + 1] - arr[i]) * f) / 255;
  }

  function bpm(t) {
    let value = 144;
    for (let i = 0; i < map.tempo.length; i += 1) {
      if (t >= map.tempo[i].start) value = map.tempo[i].bpm || value;
      else break;
    }
    return value;
  }

  // loudness shape of the waveform at time t, relative to the current track's own range
  function waveShape(time, track) {
    if (!env) return null;
    const x = Math.max(0, time) * env.hz;
    const i = Math.max(0, Math.min(env.count - 2, Math.floor(x)));
    const f = x - i;
    const lerp = (arr) => (arr[i] + (arr[i + 1] - arr[i]) * f) / 255;
    const e = { rms: lerp(env.rms), peak: lerp(env.peak), low: lerp(env.low) };
    const lo = ((track && track.rmsLo) || 0.08) / rmsCeil;
    const hi = ((track && track.rmsHi) || 0.34) / rmsCeil;
    const local = clamp01((e.rms - lo) / Math.max(0.035, hi - lo));
    const global = clamp01(e.rms);
    return { env: e, local, global, energy: clamp01(global * 0.7 + local * 0.3) };
  }

  // musical levels for this frame; `live` (from the analyser) supplies texture only:
  // waveform, lead pitch and lead-note flashes
  function levels(live, t, frameDt) {
    const beatLen = 60 / bpm(t);

    // kick: instant attack, ~100 ms decay; every kick is visible, strong ones hit harder
    let kick = 0;
    let sinceKick = 9;
    let beat = false;
    const ki = lastIndexAtOrBefore(map.kickT, t);
    if (ki >= 0) {
      sinceKick = t - map.kickT[ki];
      if (sinceKick < beatLen * 1.25) kick = (0.5 + 0.5 * map.kickS[ki]) * Math.exp(-sinceKick / 0.1);
      if (ki !== lastKickSeen) {
        beat = sinceKick < 0.09;
        lastKickSeen = ki;
      }
    }
    const beatPhase = clamp01(sinceKick / beatLen);
    // the next kick, from the map: lets a look move into a hit instead of only reacting to it
    const toKick = ki + 1 < map.kickT.length ? map.kickT[ki + 1] - t : 9;

    const second = Math.max(0, Math.floor(t));
    const type = map.secType[second] || SECTION.none;
    const section = map.sections[map.secIdx[second]];
    const progress = section ? clamp01((t - section.start) / Math.max(1, section.end - section.start)) : 0;

    const sub = band("sub", t);
    const bass = band("bass", t);
    const lowmid = band("lowmid", t);
    const mid = band("mid", t);
    const presence = band("presence", t);
    const high = band("high", t);
    const loud = clamp01(sub * 0.3 + bass * 0.25 + lowmid * 0.15 + mid * 0.15 + high * 0.15);
    const padsAndLeads = lowmid * 0.5 + mid * 0.5;

    // intensity comes from what the music is doing, not from loudness alone
    let tension = 0;
    let target;
    if (type === SECTION.full) target = 0.08 + 0.92 * smoothstep(0.12, 0.82, loud);
    else if (type === SECTION.fill) target = 0.08 + 0.44 * smoothstep(0.15, 0.75, loud);
    else if (type === SECTION.break) target = 0.04 + 0.34 * smoothstep(0.15, 0.85, padsAndLeads);
    else if (type === SECTION.build) {
      tension = Math.pow(progress, 1.6);
      const from = 0.08 + 0.22 * smoothstep(0.2, 0.85, padsAndLeads);
      target = from + (0.86 - from) * tension;
    } else if (type === SECTION.groove) target = 0.06 + 0.56 * smoothstep(0.15, 0.85, (sub + bass) * 0.5);
    else target = 0.02 + 0.22 * loud;
    const heard = clamp01(loud * 1.55 + kick * 0.7 + (live.rms || 0) * 12);
    target *= smoothstep(0.02, 0.16, heard);

    // drop: jump straight to full energy and fire a bloom
    const di = lastIndexAtOrBefore(map.drops, t);
    if (di >= 0 && di !== lastDropSeen && t - map.drops[di] < 0.25) {
      lastDropSeen = di;
      dropFlash = 1;
      energyNow = Math.max(energyNow, 0.95);
    }
    if (!primed) {
      primed = true;
      energyNow = Math.max(energyNow, target);
      lastKickSeen = ki;
      lastDropSeen = di;
    }
    dropFlash *= Math.exp(-(frameDt / 60) / 0.9);
    const rate = target > energyNow ? 0.12 : energyNow - target > 0.3 ? 0.16 : 0.05;
    energyNow += (target - energyNow) * Math.min(1, rate * frameDt);

    // rolling bass: the gallop between kicks (masked right after each kick)
    const offbeat = type === SECTION.full || type === SECTION.fill ? smoothstep(0.1, 0.24, beatPhase) : 1;

    return {
      ...live,
      intensity: energyNow,
      drive: clamp01(energyNow * 0.72 + kick * 0.28),
      kick,
      bass: bass * offbeat,
      sub,
      pad: lowmid,
      lead: clamp01(mid * 0.7 + presence * 0.3),
      hats: high,
      air: presence,
      treble: clamp01(high * 0.7 + presence * 0.3),
      mid,
      presence,
      high,
      volume: loud,
      beat,
      section: type,
      tension,
      dropFlash,
      beatPhase,
      beatLen,
      sinceKick,
      toKick,
      music: true,
      now: t, // the audible time, for looks that play a score of their own
    };
  }

  // the live analyser's extras, drawn from the map: what Safari and Firefox see instead of a listening
  // copy. Fills the shared spectrum, and the raw FFT bins and waveform the looks read directly: a
  // stand-in waveform of four voices (sub, bass, low-mid, mid) at the bands' levels plus hat noise,
  // rolling on in phase from frame to frame like the real one
  const tex = { leadAvg: 0.1, leadHold: 0, leadFlash: 0, leadPitch: 0.5 };
  const six = new Float32Array(6);
  const VOICES = [52, 118, 420, 1500]; // Hz
  const phase = new Float64Array(4);
  const amps = new Float32Array(4);
  const RATE = 48000;
  const TAU = Math.PI * 2;
  const logLo = Math.log(28);
  const logSpan = Math.log(16000) - logLo;
  function texture(t, frameDt, wave, freq) {
    six[0] = band("sub", t);
    six[1] = band("bass", t);
    six[2] = band("lowmid", t);
    six[3] = band("mid", t);
    six[4] = band("presence", t);
    six[5] = band("high", t);
    spectrum.fromBands(six);
    if (freq) {
      const hzPerBin = RATE / 2 / freq.length;
      for (let i = 0; i < freq.length; i += 1) {
        const r = (Math.log((i + 0.5) * hzPerBin) - logLo) / logSpan;
        const v = r < 0 ? spectrum.at(0) * 0.7 : r > 1 ? spectrum.at(1) * Math.max(0, 1 - (r - 1) * 6) : spectrum.at(r);
        freq[i] = Math.round(v * 255);
      }
    }
    if (wave) {
      const ki = lastIndexAtOrBefore(map.kickT, t);
      const kick = ki >= 0 && t - map.kickT[ki] < 0.5 ? Math.exp(-(t - map.kickT[ki]) / 0.1) : 0;
      amps[0] = 0.4 * six[0] + 0.3 * kick;
      amps[1] = 0.26 * six[1];
      amps[2] = 0.12 * six[2];
      amps[3] = 0.07 * six[3];
      const dt = frameDt / 60;
      for (let v = 0; v < 4; v += 1) phase[v] = (phase[v] + TAU * VOICES[v] * dt) % TAU;
      const noise = 0.1 * six[5];
      for (let i = 0; i < wave.length; i += 1) {
        let x = (Math.random() - 0.5) * noise;
        for (let v = 0; v < 4; v += 1) x += amps[v] * Math.sin(phase[v] + (TAU * VOICES[v] * i) / RATE);
        wave[i] = 128 + Math.max(-127, Math.min(127, Math.round(x * 127)));
      }
    }
    const loud = clamp01(six[0] * 0.3 + six[1] * 0.25 + six[2] * 0.15 + six[3] * 0.15 + six[5] * 0.15);
    const lead = clamp01(six[3] * 0.7 + six[4] * 0.3);
    tex.leadAvg += (lead - tex.leadAvg) * Math.min(1, 0.12 * frameDt);
    const leadNote = tex.leadHold <= 0 && lead > tex.leadAvg * 1.12 && lead > 0.14;
    if (leadNote) {
      tex.leadHold = 3;
      tex.leadFlash = 0.55 + lead * 0.45;
    }
    if (tex.leadHold > 0) tex.leadHold -= frameDt;
    tex.leadFlash *= Math.pow(0.86, frameDt);
    tex.leadPitch += (clamp01(0.5 + (six[4] - six[3]) * 0.9) - tex.leadPitch) * Math.min(1, 0.3 * frameDt);
    return { rms: 0.03 + loud * 0.3, leadPitch: tex.leadPitch, leadFlash: tex.leadFlash, leadNote, wave: loud };
  }

  return {
    loaded,
    get ready() {
      return Boolean(map);
    },
    // the map itself (kick times, sections, drops), for a look that plans a track ahead
    get map() {
      return map;
    },
    waveShape,
    levels,
    texture,
  };
}
