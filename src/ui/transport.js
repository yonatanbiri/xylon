// Transport: previous / play-pause / next and full screen.

import { $ } from "./dom.js";

export function createTransport(app) {
  const el = app.audio.el;
  const tracks = app.tracks;
  const playBtn = $("#playBtn");
  const fullBtn = $("#fullBtn");

  const seekToTrack = (index) => {
    const track = tracks.list[index];
    if (track && Number.isFinite(el.duration)) el.currentTime = Math.max(0, track.start);
  };
  const step = (delta) => seekToTrack(Math.max(0, Math.min(tracks.list.length - 1, tracks.indexAt(el.currentTime || 0) + delta)));

  function syncPlay() {
    const playing = app.audio.wanted;
    playBtn.classList.toggle("is-alt", playing);
    playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
  }

  function syncFull() {
    const on = Boolean(document.fullscreenElement);
    fullBtn.classList.toggle("is-alt", on);
    fullBtn.dataset.tip = on ? "Exit full" : "Full";
  }

  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen());

  playBtn.addEventListener("click", () => app.toggle());
  $("#prevBtn").addEventListener("click", () => step(-1));
  $("#nextBtn").addEventListener("click", () => step(1));
  fullBtn.addEventListener("click", toggleFull);
  el.addEventListener("play", syncPlay);
  el.addEventListener("pause", syncPlay);
  app.on("intent", syncPlay);
  document.addEventListener("fullscreenchange", syncFull);
  syncPlay();
  syncFull();

  return { seekToTrack, step, toggleFull };
}
