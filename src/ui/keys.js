// Keyboard: Space play/pause, F full screen, V visuals, L tracks, M mute, Esc close,
// [ ] sync -/+10 ms, { } -/+50 ms, \ reset sync, C the look's own key (canopy colour, fold's new colour),
// Shift+D download the event log.

import { saveLog } from "../core/log.js";

export function createKeys(app, { chrome, transport, volume }) {
  const sync = { "]": 10, "[": -10, "}": 50, "{": -50 };
  window.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (event.shiftKey && event.code === "KeyD") {
      saveLog();
      chrome.note("log saved");
    } else if (event.code === "Space") {
      event.preventDefault();
      app.toggle();
    } else if (key === "f") transport.toggleFull();
    else if (key === "v") chrome.toggle("visuals");
    else if (key === "l") chrome.toggle("tracks");
    else if (key === "m") volume.toggleMute();
    else if (key === "Escape" && chrome.open) chrome.close();
    else if (key in sync || key === "\\") {
      const ms = app.audio.nudgeSync(sync[key] || 0, key === "\\");
      chrome.note(ms === 0 ? "sync 0 ms" : `sync ${ms > 0 ? "+" : ""}${ms} ms`);
    } else if (app.engine) {
      const message = app.engine.key(key);
      if (message) chrome.note(message);
    }
  });
}
