// Pull to refresh on touch screens. The page never scrolls (the visual fills it), so the browser's own
// pull-down can't start: drag down anywhere on the visual and let go past the line to reload. The mix
// picks up where it was (main.js keeps the position across reloads).

import { h } from "./dom.js";

export function createPull() {
  if (!(navigator.maxTouchPoints > 0 || "ontouchstart" in window)) return;
  const text = h("span", {}, "Pull to refresh");
  const root = h("div", { class: "pull label", "aria-hidden": "true" }, text, h("i", { class: "pull-bar" }));
  document.body.append(root);
  let x0 = 0;
  let y0 = 0;
  let tracking = false;
  let armed = false;

  const reach = () => Math.max(96, Math.min(170, window.innerHeight * 0.16));

  function reset() {
    tracking = false;
    armed = false;
    root.classList.remove("on", "armed");
    root.style.setProperty("--pull", "0");
  }

  window.addEventListener(
    "touchstart",
    (event) => {
      // controls, panels and the seek bar keep their own drags
      if (event.touches.length !== 1 || event.target.closest(".panel, .dock, button, a, input")) {
        reset();
        return;
      }
      tracking = true;
      x0 = event.touches[0].clientX;
      y0 = event.touches[0].clientY;
    },
    { passive: true }
  );
  window.addEventListener(
    "touchmove",
    (event) => {
      if (!tracking) return;
      if (event.touches.length !== 1) return reset();
      const dx = event.touches[0].clientX - x0;
      const dy = event.touches[0].clientY - y0;
      if (dy < -12 || Math.abs(dx) > Math.max(40, dy * 0.8)) return reset();
      const p = Math.max(0, Math.min(1, dy / reach()));
      armed = p >= 1;
      text.textContent = armed ? "Release to refresh" : "Pull to refresh";
      root.style.setProperty("--pull", p.toFixed(3));
      root.classList.toggle("on", p > 0.15);
      root.classList.toggle("armed", armed);
    },
    { passive: true }
  );
  window.addEventListener("touchend", () => {
    if (!tracking) return;
    if (!armed) return reset();
    tracking = false;
    text.textContent = "Refreshing";
    location.reload();
  });
  window.addEventListener("touchcancel", reset);
}
