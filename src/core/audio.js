// Audio graph and timing.
// Sound goes straight out; the analyser listens through a delay equal to the output latency
// (Bluetooth headphones are ~170 ms), so the live waveform matches what you hear. The music map is
// read at the audible time: currentTime minus that latency, plus a hair of lead for the display,
// plus a by-ear offset ([ / ] keys) saved per machine.

import { spectrum } from "./spectrum.js";
import { store } from "./util.js";

export const VISUAL_LEAD = 0.03; // s: show hits slightly early to cancel display latency
const SYNC_KEY = "zenon:syncOffset";

export function createAudio(el) {
  const freq = new Uint8Array(1024);
  const wave = new Uint8Array(2048);
  let ctx = null;
  let analyser = null;
  let delay = null;
  let lag = 0;
  let lagCheckedAt = 0;
  let syncMs = Number(store.get(SYNC_KEY, 0)) || 0;

  function ensure() {
    if (ctx) return;
    ctx = new AudioContext();
    const source = ctx.createMediaElementSource(el);
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.28;
    delay = ctx.createDelay(1);
    source.connect(ctx.destination);
    source.connect(delay);
    delay.connect(analyser);
  }

  // seconds by which the sound you hear trails el.currentTime (output device latency)
  function offset() {
    if (!ctx) return 0;
    const now = performance.now();
    if (now - lagCheckedAt > 500) {
      lagCheckedAt = now;
      const measured = Math.min(0.5, Math.max(0, (ctx.outputLatency || 0) + (ctx.baseLatency || 0)));
      lag = lag ? lag + (measured - lag) * 0.5 : measured;
      delay.delayTime.setTargetAtTime(Math.max(0, Math.min(0.95, lag - syncMs / 1000)), ctx.currentTime, 0.1);
    }
    return lag;
  }

  return {
    el,
    freq,
    wave,
    get ready() {
      return Boolean(analyser);
    },
    get sampleRate() {
      return ctx ? ctx.sampleRate : 48000;
    },
    get syncMs() {
      return syncMs;
    },
    ensure,
    offset,
    audibleTime() {
      return (el.currentTime || 0) - offset() + VISUAL_LEAD + syncMs / 1000;
    },
    async play() {
      ensure();
      if (ctx.state === "suspended") await ctx.resume();
      await el.play();
    },
    toggle() {
      return el.paused ? this.play() : el.pause();
    },
    // fill wave/freq from the analyser; false before the graph exists
    read() {
      if (!analyser) return false;
      analyser.getByteTimeDomainData(wave);
      analyser.getByteFrequencyData(freq);
      spectrum.update(freq, ctx.sampleRate);
      return true;
    },
    nudgeSync(deltaMs, reset) {
      syncMs = reset ? 0 : Math.max(-400, Math.min(400, syncMs + deltaMs));
      store.set(SYNC_KEY, syncMs);
      lagCheckedAt = 0; // re-apply the analyser delay now
      return syncMs;
    },
  };
}
