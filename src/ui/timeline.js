// Timeline: elapsed | seek bar | total, with even gaps either side; a hairline that fills as the
// mix plays and one plain tick wherever a new track starts.

import { $, h, range, setRange, time } from "./dom.js";

export function createTimeline(app) {
  const el = app.audio.el;
  const root = $("#timeline");
  const nowEl = $("#timeNow", root);
  const totalEl = $("#timeTotal", root);
  const ticks = $(".ticks", root);
  const clockNow = $("#clockNow");
  const clockTotal = $("#clockTotal");
  const seek = range({ min: 0, max: 1000, step: 1, value: 0, label: "Seek" });
  let seeking = false;
  let shown = "";
  $(".seek", root).prepend(seek);

  const duration = () => (Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0);

  function showTime(seconds) {
    const text = time(seconds);
    if (text === shown) return;
    shown = text;
    nowEl.textContent = text;
    clockNow.textContent = text;
  }

  function drawTicks() {
    const total = duration();
    ticks.replaceChildren();
    if (!total) return;
    for (const track of app.tracks.list) {
      if (track.start > 0.5) ticks.append(h("i", { style: `left:${(track.start / total) * 100}%` }));
    }
  }

  function syncDuration() {
    const total = duration();
    if (!total) return;
    totalEl.textContent = time(total);
    clockTotal.textContent = time(total);
    drawTicks();
  }

  seek.addEventListener("input", () => {
    seeking = true;
    showTime((Number(seek.value) / 1000) * duration());
  });
  seek.addEventListener("change", () => {
    if (duration()) el.currentTime = (Number(seek.value) / 1000) * duration();
    seeking = false;
  });
  el.addEventListener("loadedmetadata", syncDuration);
  app.tracks.loaded.then(syncDuration);
  syncDuration();

  app.on("tick", () => {
    if (seeking || !duration()) return;
    setRange(seek, Math.round((app.audio.position() / duration()) * 1000));
    showTime(app.audio.position());
  });
}
