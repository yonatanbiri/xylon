// Audio: playback, listening and timing.
// The mix plays straight out of the <audio> element, never through Web Audio, so it keeps playing with
// the phone locked or the browser in the background, and the lock screen can show and control it.
// The visuals listen to a copy of the sound (captureStream: Chrome, Edge, Android) through a delay
// equal to the output latency, so the live texture matches what you hear; Safari and Firefox have no
// copy and draw that texture from the music map instead (music.texture).
// The element's own clock already allows for the output device's latency (Bluetooth ~170 ms), so the
// music map is read at currentTime, plus a hair of lead for the display, plus a by-ear offset
// ([ / ] keys) saved per machine.
// Pause and play ramp the volume over a few frames so the sound never clicks or catches, and a
// watchdog reopens a stream that stalls or drops, at the moment it stopped.
// A jump (another track, the timeline) goes through jump(): on an iPhone, in every browser, the old sound
// would go on until the new place has loaded, while the picture is there at once. So it is stopped first.
// Only one tab plays: when another XYLON tab starts, this one pauses.

import { spectrum } from "./spectrum.js";
import { store } from "./util.js";
import { log, describeError } from "./log.js";

export const VISUAL_LEAD = 0.03; // s: show hits slightly early to cancel display latency
const SYNC_KEY = "zenon:syncOffset";
const FADE_OUT = 0.14; // s
const FADE_IN = 0.2; // s
const HUSH = 0.35; // s of the new place played unheard after a jump, where the last of the old sound could still slip out
const JUMP_LIMIT = 6000; // ms a jump may take before the stream is opened afresh at that moment
const STALL_LIMIT = 9000; // ms without progress, while it should be playing, before the stream is reopened

// iOS keeps element volume at 1 (the hardware buttons own it): there pause and play are the system's own
function volumeSettable(el) {
  const before = el.volume;
  try {
    el.volume = 0.5;
  } catch (error) {
    return false;
  }
  const ok = Math.abs(el.volume - 0.5) < 0.01;
  el.volume = before;
  return ok;
}

// onWant(): called when the wish to play changes from outside play()/pause() (a system pause, a
// blocked autoplay), so the play button and lock screen can follow
export function createAudio(el, onWant = () => {}) {
  const freq = new Uint8Array(1024);
  const wave = new Uint8Array(2048);
  const canFade = volumeSettable(el);
  const canListen = typeof el.captureStream === "function" && typeof window.AudioContext === "function";
  let ctx = null;
  let analyser = null;
  let delay = null;
  let captured = null;
  let source = null;
  let sourceTrack = null;
  let lag = 0;
  let lagCheckedAt = 0;
  let syncMs = Number(store.get(SYNC_KEY, 0)) || 0;

  let level = el.volume; // the listener's volume (fader, mute)
  let gain = 1; // the fade on top of it
  let fadeTimer = 0;
  let want = false; // what the listener asked for: playing or not
  let ownPause = false;
  let reopenAt = -1; // while a dropped stream is reopened, the moment to come back to
  let lastTime = -1;
  let lastProgressAt = 0;
  let lastReopen = 0;
  let onReopened = null;
  let reopens = 0;
  let jumpTo = -1; // while a jump is under way, where to
  let jumpedAt = 0;
  let awaited = -1; // the place a jump went to, until the sound really runs on from there
  let hushed = -1; // unheard until the playhead is past here

  function setGain(g) {
    gain = g;
    if (canFade) el.volume = Math.max(0, Math.min(1, level * g));
  }

  // mute through `muted` as well, which iOS honours even though it ignores volume
  function setLevel(value) {
    level = Math.max(0, Math.min(1, value));
    el.muted = level === 0 || hushed >= 0;
    setGain(gain);
  }

  function unhush() {
    if (hushed < 0) return;
    hushed = -1;
    el.muted = level === 0;
  }

  // raised-cosine ramp of the fade; immediate when hidden (timers are slowed) or where volume is fixed
  function ramp(to, seconds, done) {
    clearInterval(fadeTimer);
    fadeTimer = 0;
    const from = gain;
    if (!canFade || document.hidden || Math.abs(from - to) < 0.001) {
      setGain(to);
      if (done) done();
      return;
    }
    const t0 = performance.now();
    const ms = seconds * 1000 * Math.abs(to - from);
    fadeTimer = setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / ms);
      setGain(from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * p)));
      if (p < 1) return;
      clearInterval(fadeTimer);
      fadeTimer = 0;
      if (done) done();
    }, 8);
  }

  // the listening copy: element -> captureStream -> delay -> analyser (never to the speakers)
  function attach() {
    if (!ctx) return;
    if (!captured) {
      captured = el.captureStream();
      captured.addEventListener("addtrack", attach);
    }
    const track = captured.getAudioTracks().find((t) => t.readyState === "live");
    if (!track || track === sourceTrack) return;
    if (source) source.disconnect();
    source = ctx.createMediaStreamSource(new MediaStream([track]));
    source.connect(delay);
    sourceTrack = track;
    log("listen-attached", { outputLatency: ctx.outputLatency, baseLatency: ctx.baseLatency });
  }

  function listen() {
    if (!canListen) return;
    try {
      if (!ctx) {
        ctx = new AudioContext();
        ctx.addEventListener("statechange", () => log("listen-state", { state: ctx.state }));
        analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.28;
        delay = ctx.createDelay(1);
        delay.connect(analyser);
      }
      if (ctx.state !== "running") ctx.resume().catch((error) => log("listen-resume-failed", describeError(error)));
      attach();
    } catch (error) {
      // no listening copy: the music map carries the visuals on its own
      log("listen-failed", describeError(error));
    }
  }

  // delay the analyser by the output latency so its texture lands with the sound
  function tuneDelay() {
    const now = performance.now();
    if (now - lagCheckedAt < 500) return;
    lagCheckedAt = now;
    const measured = Math.min(0.5, Math.max(0, (ctx.outputLatency || 0) + (ctx.baseLatency || 0)));
    lag = lag ? lag + (measured - lag) * 0.5 : measured;
    delay.delayTime.setTargetAtTime(Math.max(0, Math.min(0.95, lag - syncMs / 1000)), ctx.currentTime, 0.1);
  }

  // the stream dropped or stalled: load it again and carry on from the same moment
  function reopen() {
    const at = reopenAt >= 0 ? reopenAt : jumpTo >= 0 ? jumpTo : el.currentTime || 0;
    log("stream-reopen", { pos: Math.round(at * 100) / 100, error: el.error && el.error.code, ready: el.readyState, network: el.networkState });
    lastReopen = performance.now();
    lastProgressAt = lastReopen;
    reopenAt = at;
    jumpTo = awaited = -1;
    if (onReopened) el.removeEventListener("loadedmetadata", onReopened);
    onReopened = () => {
      onReopened = null;
      log("stream-reopened", { pos: Math.round(reopenAt * 100) / 100 });
      el.currentTime = reopenAt; // (it may have been moved meanwhile)
      reopenAt = -1;
      if (want) start().catch(() => {});
    };
    el.addEventListener("loadedmetadata", onReopened, { once: true });
    // ask for the stream afresh: the browser can hold on to a failed response for the same address
    const src = el.currentSrc || el.src;
    if (/^https?:/.test(src)) {
      const url = new URL(src);
      url.searchParams.set("r", String(++reopens));
      el.src = url.href;
    } else el.load();
  }

  function start() {
    let promise;
    try {
      promise = el.play();
    } catch (error) {
      promise = Promise.reject(error);
    }
    return Promise.resolve(promise).then(
      () => {
        if (want) ramp(1, FADE_IN);
      },
      (error) => {
        log("play-rejected", describeError(error));
        // the browser wants a tap first (autoplay after a reload): stay paused, at full volume
        if (error && error.name === "NotAllowedError") {
          want = false;
          setGain(1);
          onWant();
        }
        throw error;
      }
    );
  }

  function play() {
    log("play-request", { pos: Math.round((el.currentTime || 0) * 100) / 100, ready: el.readyState });
    // the stream opens after the page has loaded (index.html); a play before that opens it now
    if (!el.getAttribute("src") && el.dataset.src) el.src = el.dataset.src;
    want = true;
    lastProgressAt = jumpedAt = performance.now();
    if (tabs) tabs.postMessage({ playing: me });
    listen();
    if (reopenAt >= 0) return Promise.resolve();
    // the stream dropped while paused: reopen it, and play once it is back
    if (el.error) {
      reopen();
      return Promise.resolve();
    }
    // caught mid-fade on the way to a pause: just come back up
    if (!el.paused) {
      ramp(1, FADE_IN);
      return Promise.resolve();
    }
    setGain(canFade ? 0 : 1);
    return start();
  }

  // to another moment of the mix. Where the browser gives no copy of the sound (iPhone, Safari, Firefox) the old sound is stopped
  // first and comes back at the new place. Not when out of sight: a paused page may not be let play again from there.
  // Before the stream has opened there is nothing to move yet: the place is kept, and taken as soon as it has
  function jump(t) {
    log("jump", { from: Math.round((el.currentTime || 0) * 100) / 100, to: Math.round(t * 100) / 100, ready: el.readyState });
    lastProgressAt = performance.now();
    if (reopenAt >= 0) {
      reopenAt = t;
      return;
    }
    jumpTo = awaited = t;
    jumpedAt = lastProgressAt;
    if (el.readyState < 1) {
      if (!el.getAttribute("src") && el.dataset.src) el.src = el.dataset.src;
      return;
    }
    if (!canListen && want && !el.paused && !document.hidden) {
      ownPause = true;
      el.pause();
      hushed = t + HUSH;
      el.muted = true;
    } else if (hushed >= 0) hushed = t + HUSH;
    el.currentTime = t;
  }
  setInterval(() => {
    if (hushed >= 0 && jumpTo < 0 && (el.currentTime > hushed || !want || document.hidden)) unhush();
  }, 40);
  el.addEventListener("loadedmetadata", () => {
    if (jumpTo >= 0 && reopenAt < 0) el.currentTime = jumpTo;
  });
  el.addEventListener("seeked", () => {
    if (jumpTo < 0 || el.seeking) return;
    jumpTo = -1;
    lastProgressAt = performance.now();
    if (want && el.paused) start().catch(() => {});
  });

  // one tab at a time
  const tabs = typeof window.BroadcastChannel === "function" ? new BroadcastChannel("xylon") : null;
  const me = Math.random();
  if (tabs)
    tabs.onmessage = (event) => {
      if (!event.data || event.data.playing === me || !want) return;
      log("other-tab-plays");
      pause();
      onWant();
    };

  function pause() {
    awaited = -1;
    log("pause-request", { pos: Math.round((el.currentTime || 0) * 100) / 100 });
    want = false;
    if (el.paused) return;
    ramp(0, FADE_OUT, () => {
      if (want || el.paused) return;
      ownPause = true;
      el.pause();
    });
  }

  el.addEventListener("play", () => {
    // started by something else (media keys, the system's own controls): follow it
    if (!want) {
      log("system-play");
      want = true;
      listen();
      onWant();
    }
  });
  el.addEventListener("playing", () => {
    lastProgressAt = performance.now();
    if (want && !fadeTimer && gain < 1) ramp(1, FADE_IN);
  });
  el.addEventListener("pause", () => {
    const own = ownPause;
    ownPause = false;
    if (own || reopenAt >= 0 || !want) return;
    // paused by something else (a call, unplugged headphones, the system's controls): stay paused.
    // A pause that comes with a stream error is not one of those: the stream is reopened instead.
    setTimeout(() => {
      if (!want || !el.paused || el.error || reopenAt >= 0) return;
      log("system-pause");
      want = false;
      onWant();
    }, 60);
  });
  el.addEventListener("timeupdate", () => {
    const t = el.currentTime;
    if (t === lastTime) return;
    lastTime = t;
    lastProgressAt = performance.now();
    if (awaited >= 0 && !el.seeking && Math.abs(t - awaited) > 0.1) awaited = -1;
  });
  el.addEventListener("error", () => {
    log("stream-error", { code: el.error && el.error.code, message: el.error && el.error.message, src: (el.currentSrc || "").slice(0, 80), want });
    if (want && performance.now() - lastReopen > 4000) reopen();
  });
  // the element's own story, minus the every-frame noise
  const pos = () => Math.round((el.currentTime || 0) * 100) / 100;
  // seconds buffered ahead of the playhead
  const ahead = () => {
    const t = el.currentTime || 0;
    for (let i = 0; i < el.buffered.length; i += 1) if (el.buffered.start(i) <= t && t <= el.buffered.end(i)) return Math.round(el.buffered.end(i) - t);
    return 0;
  };
  for (const type of ["playing", "waiting", "stalled", "ended", "emptied", "seeked", "loadedmetadata"]) {
    el.addEventListener(type, () => log(`media-${type}`, { pos: pos(), ready: el.readyState, ahead: ahead() }));
  }
  log("audio-mode", { listen: canListen ? "capture" : "map", fade: canFade });
  // watchdog: a failed stream is retried every 4 s, a stalled one after 9 s without progress
  setInterval(() => {
    if (!want || el.ended) return;
    const now = performance.now();
    const since = now - lastReopen;
    if ((jumpTo >= 0 && now - jumpedAt > JUMP_LIMIT) || (awaited >= 0 && now - jumpedAt > STALL_LIMIT)) {
      reopen();
      return;
    }
    if (el.error ? since > 4000 : since > STALL_LIMIT && now - lastProgressAt > STALL_LIMIT && el.readyState < 3) reopen();
  }, 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && ctx && want && ctx.state !== "running") ctx.resume().catch(() => {});
  });

  return {
    el,
    freq,
    wave,
    canListen,
    get ready() {
      return Boolean(analyser);
    },
    get sampleRate() {
      return ctx ? ctx.sampleRate : 48000;
    },
    get syncMs() {
      return syncMs;
    },
    // true from the play request until the pause request (el.paused trails it by the fade)
    get wanted() {
      return want;
    },
    // playhead, held steady while a dropped stream is reopened
    position() {
      return reopenAt >= 0 ? reopenAt : jumpTo >= 0 ? jumpTo : el.currentTime || 0;
    },
    audibleTime() {
      return this.position() + VISUAL_LEAD + syncMs / 1000;
    },
    play,
    pause,
    jump,
    toggle() {
      return want ? (pause(), Promise.resolve()) : play();
    },
    setVolume: setLevel,
    // fill wave/freq from the listening copy; false where there is none (the map supplies texture)
    read() {
      if (!analyser || !sourceTrack || ctx.state !== "running") return false;
      tuneDelay();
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
