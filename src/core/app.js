// The app: owns audio, music map, tracks, settings and the current look, and runs the frame loop.
// Each frame: levels (map at the audible time + live texture) -> rest (0 playing, 1 paused/silent)
// -> look.frame -> track change -> "tick" for the UI. Looks swap with setLook(id).
// Render scale: full device resolution (up to 2x) unless the device can't keep up. While playing,
// frames slower than ~40 fps step the canvas resolution down until they aren't; a step that doesn't
// help (a 30 fps cap, a busy processor) is undone and the scale stays put. A new look starts sharp.

import { createAudio } from "./audio.js";
import { createMusic } from "./music.js";
import { createTracks } from "./tracks.js";
import { createSettings } from "./settings.js";
import { createListener, PAUSED_LEVELS } from "./listen.js";
import { createIntro } from "./intro.js";
import { clamp, clamp01 } from "./util.js";
import { log, describeError } from "./log.js";

const SCALES = [1, 0.85, 0.72, 0.6, 0.5];
const SLOW_FRAME = 25; // ms: median frame time that counts as falling behind
const JUDGE_FRAMES = 90;
import { frameTime } from "../gfx/gpu-guard.js";
import { LOOKS, lookById } from "../looks/index.js";

// how "at rest" the scene should be: 1 when paused or silent, 0 when the music is heard
function restGoal(el, levels) {
  if (el.paused || el.ended) return 1;
  const body = Math.max(levels.kick || 0, levels.bass || 0, levels.pad || 0, levels.lead || 0, levels.hats || 0);
  const heard = clamp01((levels.rms || 0) * 14 + (levels.volume || 0) * 1.6 + body * 1.05);
  if (heard < 0.055) return 1;
  if (heard < 0.2) return 1 - (heard - 0.055) / 0.145;
  return 0;
}

export function createApp({ stage, audioEl }) {
  const handlers = {};
  const listeners = {};
  const app = {
    stage,
    looks: LOOKS,
    audio: createAudio(audioEl, () => app.emit("intent")),
    music: createMusic(),
    tracks: createTracks(),
    settings: createSettings(),
    view: { width: 1, height: 1, dpr: 1, pxW: 1, pxH: 1 },
    frameDt: 1,
    rest: audioEl.paused ? 1 : 0,
    intro: 1, // 1 until the first play: the looks hear a slow heartbeat instead of the mix
    look: null, // registry entry
    engine: null, // running look
    lookUser: {}, // slider values in engine units
    lookDynamic: true,
    levels: PAUSED_LEVELS,
    on(type, fn) {
      (handlers[type] || (handlers[type] = [])).push(fn);
    },
    emit(type, ...args) {
      (handlers[type] || []).forEach((fn) => fn(...args));
    },
  };

  app.applySettings = () => {
    app.settings.user(app.look, app.lookUser);
    app.lookDynamic = app.settings.get(app.look).dynamic !== false;
  };

  // floor: the lowest level the session has been pushed to by the GPU guard (lost contexts, stalls); a new
  // look starts there instead of at full resolution
  const perf = { level: 0, floor: 0, locked: false, pending: false, before: 0, frames: [] };
  let lookStart = 0;
  const baseDpr = () => Math.min(window.devicePixelRatio || 1, 2);

  app.setLook = (id) => {
    const look = lookById(id) || LOOKS[0];
    if (app.look === look) return;
    app.switching = !!app.engine; // a switch, not the page's first look (that one rises out of the loader)
    if (app.engine) app.engine.dispose();
    Object.assign(perf, { level: perf.floor, locked: false, pending: false });
    lookStart = performance.now();
    perf.frames.length = 0;
    app.look = look;
    app.applySettings();
    log("look", { id: look.id });
    app.engine = look.create(app);
    resize(true);
    // switched while paused: the new look fades up quickly where it stands
    if (!app.audio.wanted && stage.animate && !app.intro) stage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: "ease-out" });
    if (app.tracks.current >= 0) app.engine.track(app.tracks.current, true);
    app.emit("look", look);
  };

  // "intent" fires the moment play or pause is asked for, so the button answers before the fade ends
  app.play = () => {
    const started = app.audio.play();
    app.emit("intent");
    return started.then(
      () => app.emit("started"),
      (error) => {
        app.emit("intent");
        throw error;
      }
    );
  };
  app.pause = () => {
    app.audio.pause();
    app.emit("intent");
  };
  // by what was asked, not el.paused, which trails a pause by its short fade
  app.toggle = () => (app.audio.wanted ? (app.pause(), Promise.resolve()) : app.play().catch(() => {}));

  function resize(force) {
    const v = app.view;
    // layout size, not the bounding rect: the loader scales the canvas with a transform, and that
    // scaled rect must not become the drawing-buffer size
    const width = Math.max(1, Math.round(stage.clientWidth));
    const height = Math.max(1, Math.round(stage.clientHeight));
    const dpr = Math.max(1, baseDpr() * SCALES[perf.level]);
    const changed = width !== v.width || height !== v.height || dpr !== v.dpr;
    if (!changed && !force) return;
    Object.assign(v, { width, height, dpr, pxW: Math.floor(width * dpr), pxH: Math.floor(height * dpr) });
    if (stage.width !== v.pxW || stage.height !== v.pxH) {
      stage.width = v.pxW;
      stage.height = v.pxH;
    }
    if (changed && app.engine) app.engine.resize();
  }
  // for the GPU guard: one step down for the rest of the session (or straight to the bottom), kept
  app.lowerScale = (why, bottom) => {
    const canStep = (lv) => lv < SCALES.length && baseDpr() * SCALES[lv] >= 1;
    if (bottom) while (canStep(perf.floor + 1)) perf.floor += 1;
    else if (canStep(perf.floor + 1)) perf.floor += 1;
    perf.level = Math.max(perf.level, perf.floor);
    perf.locked = true;
    perf.pending = false;
    perf.frames.length = 0;
    log("render-floor", { why, level: perf.level, scale: SCALES[perf.level] });
    resize(true);
  };
  window.addEventListener("resize", () => resize());
  document.addEventListener("fullscreenchange", () => resize());
  if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);

  audioEl.addEventListener("play", () => {
    app.rest = 0;
    if (app.intro) {
      app.intro = 0;
      // the intro walked through other tracks' forms: come back to the one that is playing
      if (app.engine && app.tracks.current >= 0) app.engine.track(app.tracks.current, false);
    }
    if (app.engine) app.engine.play();
  });
  const intro = createIntro();

  const onTrack = (index, first) => {
    log("track", { index, number: app.tracks.list[index] && app.tracks.list[index].number, pos: Math.round(app.audio.position()) });
    app.engine.track(index, first);
    app.emit("track", index, first);
  };
  // with the screen locked or the tab hidden there are no frames: follow the tracks from the element's
  // own clock so the lock screen still names the one playing
  audioEl.addEventListener("timeupdate", () => {
    if (document.hidden) app.tracks.update(app.audio.position(), onTrack);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) last = 0; // the first frame back is not one long frame
  });

  function listen() {
    const profile = app.look.listen || "standard";
    return (listeners[profile] || (listeners[profile] = createListener(app, profile)))();
  }

  // falling behind while playing? step the resolution down, and keep the step only if it helped
  function judge(interval) {
    if (perf.locked || audioEl.paused || document.hidden || interval > 250) {
      perf.frames.length = 0;
      return;
    }
    perf.frames.push(interval);
    if (perf.frames.length < JUDGE_FRAMES) return;
    const median = perf.frames.sort((a, b) => a - b)[JUDGE_FRAMES >> 1];
    perf.frames.length = 0;
    if (perf.pending) {
      perf.pending = false;
      const kept = median <= perf.before * 0.9;
      log("render-scale", { level: perf.level, scale: SCALES[perf.level], before: Math.round(perf.before), after: Math.round(median), kept });
      if (!kept) {
        perf.level -= 1;
        perf.locked = true;
        resize(true);
      }
      return;
    }
    const next = perf.level + 1;
    if (median < SLOW_FRAME) return;
    log("slow-frames", { median: Math.round(median), look: app.look.id, level: perf.level });
    if (next >= SCALES.length || baseDpr() * SCALES[next] < 1) {
      perf.locked = true;
      return;
    }
    perf.before = median;
    perf.level = next;
    perf.pending = true;
    resize(true);
  }

  // a look that throws must not stop the loop: the next frame is booked first, the error is logged
  // (the first one in full, then a count every 10 s)
  let last = 0;
  let crashes = 0;
  let crashLoggedAt = -1e9;
  function crashed(where, error, now) {
    crashes += 1;
    if (now - crashLoggedAt < 10000) return;
    crashLoggedAt = now;
    log("frame-crash", { where, look: app.look && app.look.id, count: crashes, ...describeError(error) });
  }

  function frame(now) {
    requestAnimationFrame(frame);
    try {
      step(now);
    } catch (error) {
      crashed("loop", error, now);
    }
  }

  function step(now) {
    const interval = last ? now - last : 0;
    if (interval > 400 && !document.hidden && !audioEl.paused) log("long-frame", { ms: Math.round(interval), look: app.look.id });
    if (last) frameTime(interval, now - lookStart);
    if (last) judge(interval);
    app.frameDt = last ? clamp(interval / (1000 / 60), 0.5, 3.2) : 1;
    last = now;
    let levels = app.intro ? intro(app.frameDt) : PAUSED_LEVELS;
    if (!audioEl.paused) {
      const live = listen();
      levels = app.music.ready ? app.music.levels(live, app.audio.audibleTime(), app.frameDt) : live;
    }
    app.levels = levels;
    const goal = restGoal(audioEl, levels);
    app.rest += (goal - app.rest) * Math.min(1, (goal < app.rest ? 0.42 : goal > 0.6 ? 0.18 : 0.16) * app.frameDt);
    // the look draws on its own: if it throws, the clock, tracks and controls carry on
    try {
      app.engine.frame(levels);
    } catch (error) {
      crashed("look", error, now);
    }
    app.tracks.update(app.audio.position(), onTrack);
    app.emit("tick", levels);
  }

  app.start = (lookId) => {
    app.setLook(lookId);
    requestAnimationFrame(frame);
  };

  return app;
}
