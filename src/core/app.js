// The app: owns audio, music map, tracks, settings and the current look, and runs the frame loop.
// Each frame: levels (map at the audible time + live texture) -> rest (0 playing, 1 paused/silent)
// -> look.frame -> track change -> "tick" for the UI. Looks swap with setLook(id).

import { createAudio } from "./audio.js";
import { createMusic } from "./music.js";
import { createTracks } from "./tracks.js";
import { createSettings } from "./settings.js";
import { createListener, PAUSED_LEVELS } from "./listen.js";
import { createIntro } from "./intro.js";
import { clamp, clamp01 } from "./util.js";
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
    audio: createAudio(audioEl),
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

  app.setLook = (id) => {
    const look = lookById(id) || LOOKS[0];
    if (app.look === look) return;
    if (app.engine) app.engine.dispose();
    app.look = look;
    app.applySettings();
    app.engine = look.create(app);
    resize(true);
    if (app.tracks.current >= 0) app.engine.track(app.tracks.current, true);
    app.emit("look", look);
  };

  app.play = async () => {
    await app.audio.play();
    app.emit("started");
  };

  app.toggle = () => (audioEl.paused ? app.play() : audioEl.pause());

  function resize(force) {
    const rect = stage.getBoundingClientRect();
    const v = app.view;
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const changed = width !== v.width || height !== v.height || dpr !== v.dpr;
    if (!changed && !force) return;
    Object.assign(v, { width, height, dpr, pxW: Math.floor(width * dpr), pxH: Math.floor(height * dpr) });
    if (stage.width !== v.pxW || stage.height !== v.pxH) {
      stage.width = v.pxW;
      stage.height = v.pxH;
    }
    if (changed && app.engine) app.engine.resize();
  }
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

  function listen() {
    const profile = app.look.listen || "standard";
    return (listeners[profile] || (listeners[profile] = createListener(app, profile)))();
  }

  let last = 0;
  function frame(now) {
    app.frameDt = last ? clamp((now - last) / (1000 / 60), 0.5, 3.2) : 1;
    last = now;
    let levels = app.intro ? intro(app.frameDt) : PAUSED_LEVELS;
    if (!audioEl.paused) {
      const live = listen();
      levels = app.music.ready ? app.music.levels(live, app.audio.audibleTime(), app.frameDt) : live;
    }
    app.levels = levels;
    const goal = restGoal(audioEl, levels);
    app.rest += (goal - app.rest) * Math.min(1, (goal < app.rest ? 0.42 : goal > 0.6 ? 0.18 : 0.16) * app.frameDt);
    app.engine.frame(levels);
    app.tracks.update(audioEl.currentTime || 0, (index, first) => {
      app.engine.track(index, first);
      app.emit("track", index, first);
    });
    app.emit("tick", levels);
    requestAnimationFrame(frame);
  }

  app.start = (lookId) => {
    app.setLook(lookId);
    requestAnimationFrame(frame);
  };

  return app;
}
