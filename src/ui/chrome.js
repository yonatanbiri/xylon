// Chrome: shows the controls on mouse/touch and hides them 2.2 s later while playing; one side panel
// open at a time (Visuals left, Tracks right); a short status note under the clock.

import { $, bodyState } from "./dom.js";

export function createChrome(app) {
  const el = app.audio.el;
  const noteEl = $("#note");
  const panels = {};
  let open = null;
  let hideTimer = 0;
  let noteTimer = 0;

  function show() {
    bodyState("chrome-on", true);
    clearTimeout(hideTimer);
    if (!el.paused && !open) hideTimer = setTimeout(() => bodyState("chrome-on", false), 2200);
  }

  function setPanel(name) {
    const next = name && name !== open ? name : null;
    for (const [key, p] of Object.entries(panels)) {
      const on = key === next;
      p.el.hidden = !on;
      p.button.classList.toggle("is-on", on);
      bodyState(`${key}-open`, on);
      if (on && p.onOpen) p.onOpen();
    }
    open = next;
    bodyState("panel-open", Boolean(open));
    show();
  }

  function note(text) {
    noteEl.textContent = text;
    noteEl.classList.add("on");
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => noteEl.classList.remove("on"), 1600);
  }

  // a captured pointer (looking around in a 3D look) moves without meaning to call the controls
  window.addEventListener("mousemove", () => {
    if (!document.pointerLockElement) show();
  });
  window.addEventListener("touchstart", show, { passive: true });
  app.stage.parentElement.addEventListener("click", (event) => {
    if (event.target.closest(".panel, .dock, .ident")) return;
    if (open) setPanel(null);
    show();
  });
  el.addEventListener("play", show);
  el.addEventListener("pause", () => {
    if (document.body.classList.contains("live")) bodyState("chrome-on", true);
    clearTimeout(hideTimer);
  });

  return {
    show,
    note,
    // register a side panel and the button that toggles it
    panel(name, panelEl, button, onOpen) {
      panels[name] = { el: panelEl, button, onOpen };
      button.addEventListener("click", () => setPanel(name));
      $(".panel-close", panelEl).addEventListener("click", () => setPanel(null));
    },
    toggle: (name) => setPanel(name),
    close: () => setPanel(null),
    get open() {
      return open;
    },
  };
}
