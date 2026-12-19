// Volume: the icon mutes and unmutes, the fader sets the level; both are remembered.

import { $, range, setRange } from "./dom.js";
import { store } from "../core/util.js";

const KEY = "zenonVolume";

export function createVolume(app) {
  const el = app.audio.el;
  const root = $("#volume");
  const button = $("button", root);
  const saved = store.get(KEY, null) || {};
  let level = Number.isFinite(saved.level) ? Math.max(0, Math.min(1, saved.level)) : 0.9;
  let muted = Boolean(saved.muted);
  const fader = range({ min: 0, max: 1, step: 0.01, value: level, label: "Volume" });
  root.append(fader);

  function apply() {
    el.volume = muted ? 0 : level;
    setRange(fader, muted ? 0 : level);
    const silent = muted || level === 0;
    button.classList.toggle("is-alt", silent);
    button.setAttribute("aria-label", silent ? "Unmute" : "Mute");
    store.set(KEY, { level, muted });
  }

  function toggleMute() {
    if (muted || level === 0) {
      muted = false;
      if (level === 0) level = 0.9;
    } else muted = true;
    apply();
  }

  button.addEventListener("click", toggleMute);
  fader.addEventListener("input", () => {
    level = Math.max(0, Math.min(1, Number(fader.value)));
    muted = level === 0;
    apply();
  });
  apply();
  return { toggleMute };
}
