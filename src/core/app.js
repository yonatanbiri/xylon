// The app: owns audio, music map, tracks, settings and the current look, and runs the frame loop.
// Each frame: levels (map at the audible time + live texture) -> rest (0 playing, 1 paused/silent)
// -> look.frame -> track change -> "tick" for the UI. Looks swap with setLook(id).
// Render scale: full device resolution (up to 2x) unless the device can't keep up. While playing,
// frames slower than ~50 fps step the canvas resolution down until they aren't; a step that doesn't
// help (a 30 fps cap, a busy processor) is undone and the scale stays put. A new look starts sharp, and so does
// each track (they differ in weight), unless it was already found to need less.

import { createAudio } from "./audio.js";
import { createMusic } from "./music.js";
import { createTracks } from "./tracks.js";
import { createSettings } from "./settings.js";
import { createListener, PAUSED_LEVELS } from "./listen.js";
import { createIntro } from "./intro.js";
import { clamp, clamp01 } from "./util.js";
import { log, describeError } from "./log.js";

const SCALES = [1, 0.85, 0.72, 0.6, 0.5];
const SLOW_FRAME = 20; // ms: median frame time that counts as falling behind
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
    view: { width: 1, height: 1, dpr: 1, pxW: 1, pxH: 1, quality: 1 }, // quality: the step the resolution is at, for looks that choose their own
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
  const perf = { level: 0, floor: 0, locked: false, pending: false, before: 0, from: 0, frames: [], known: new Map(), key: "" };
  const judged = () => { // what this look and track turned out to need: taken up again when they come back
    const key = `${app.look && app.look.id}/${app.tracks ? app.tracks.current : -1}`;
    if (key === perf.key) return false;
    if (perf.key && !perf.pending) perf.known.set(perf.key, { level: perf.level, locked: perf.locked });
    const was = perf.known.get(key);
    Object.assign(perf, { key, level: Math.max(perf.floor, was ? was.level : 0), locked: !!was && was.locked, pending: false });
    perf.frames.length = 0;
    return true;
  };
  let lookStart = 0; // when what is on the screen last changed: a new look, or a new track's scene. The seconds after it go on building it
  const baseDpr = () => Math.min(window.devicePixelRatio || 1, 2);

  // one look gives way to another while the mix plays: the last picture of the first stays on top and melts into the second, so
  // nothing cuts or flashes. (It can only be copied right after it was drawn, which is when a new track is noticed.)
  let drawn = false;
  function dissolve() {
    if (!drawn || audioEl.paused || document.hidden) return;
    const from = [...document.querySelectorAll("canvas.stage")].filter((c) => !c.hidden && c.width > 1).pop();
    if (!from) return;
    const over = document.createElement("canvas");
    over.width = from.width; over.height = from.height;
    over.className = "stage stage-gl";
    over.setAttribute("aria-hidden", "true");
    over.style.pointerEvents = "none";
    try { over.getContext("2d").drawImage(from, 0, 0); } catch (error) { return; }
    [...document.querySelectorAll("canvas.stage")].pop().insertAdjacentElement("afterend", over);
    const gone = () => over.remove();
    if (over.animate) over.animate([{ opacity: 1 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { duration: 1700, easing: "ease-in-out" }).finished.then(gone, gone);
    else gone();
  }

  app.setLook = (id) => {
    const look = lookById(id) || LOOKS[0];
    if (app.look === look) return;
    app.switching = !!app.engine; // a switch, not the page's first look (that one rises out of the loader)
    if (app.engine) { if (!(app.dive && look.id === "ember-v2")) dissolve(); app.engine.dispose(); } // (out of the dive it is the same field going on: a melt would lay a still copy over it)
    lookStart = performance.now();
    app.look = look;
    judged();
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
    Object.assign(v, { width, height, dpr, pxW: Math.floor(width * dpr), pxH: Math.floor(height * dpr), quality: dpr / baseDpr() });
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
    if (judged()) resize();
    lookStart = performance.now();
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
        // frames are shown on the screen's own beat, so a step can help and not show yet: one more before giving up
        const more = perf.level + 1;
        if (perf.level === perf.from + 1 && more < SCALES.length && baseDpr() * SCALES[more] >= 1) {
          perf.level = more;
          perf.pending = true;
        } else {
          perf.level = perf.from;
          perf.locked = true;
        }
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
    perf.from = perf.level;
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
    drawn = true;
    app.tracks.update(app.audio.position(), onTrack);
    drawn = false;
    app.emit("tick", levels);
  }

  app.start = (lookId) => {
    app.setLook(lookId);
    requestAnimationFrame(frame);
  };

  return app;
}
