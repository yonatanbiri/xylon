// Start overlay: one play button (browsers only start sound after a click). Gone once playing.
// If the mix can't be loaded from the site, the visitor can pick the file from their own computer.

import { $, bodyState } from "./dom.js";

export function createOverlay(app) {
  const root = $("#overlay");
  const error = $(".overlay-error", root);
  const fileBtn = $(".overlay-file", root);
  const input = $(".overlay-input", root);
  const el = app.audio.el;
  $(".overlay-play", root).addEventListener("click", () => app.play().catch(() => {}));
  app.on("started", () => bodyState("live", true));
  // however playback starts (button, Space, resume after reload), the overlay goes
  el.addEventListener("playing", () => bodyState("live", true));
  const showMissing = () => {
    error.hidden = false;
    error.textContent = "The mix is not on this site";
    fileBtn.hidden = false;
  };
  el.addEventListener("error", showMissing);
  // the mix request can fail before this overlay is wired, so a missed error still offers the file picker
  if (el.error) showMissing();
  fileBtn.addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    const file = input.files && input.files[0];
    if (!file) return;
    el.src = URL.createObjectURL(file);
    error.hidden = true;
    fileBtn.hidden = true;
    app.play().catch(() => {});
  });
  root.hidden = false;
}
