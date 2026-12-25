// Visuals panel: pick a look, then tune it. Only the sliders that change the current look are shown.
// With Dynamic on, the sliders move live with the music around your setting.

import { $, h, range, setRange, toggle } from "./dom.js";
import { CONTROLS } from "../core/settings.js";

const LIVE_AMP = 1.15; // live slider movement is shown a little larger than it is

export function createVisuals(app, chrome) {
  const panel = $("#visualsPanel");
  const picks = $(".picks", panel);
  const tune = $(".tune", panel);
  const sliders = {};
  let dragging = false;
  let dynamic = null;

  picks.replaceChildren(
    ...app.looks.filter((look) => !look.hidden).map((look) => h("li", { "data-id": look.id }, h("button", { type: "button", onclick: () => app.setLook(look.id) }, look.name)))
  );

  function build() {
    const look = app.look;
    const s = app.settings.get(look);
    dynamic = toggle("Dynamic", s.dynamic !== false, (on) => {
      app.settings.set(app.look, { dynamic: on });
      app.applySettings();
      fill();
    });
    const rows = look.controls.map((name) => {
      const c = CONTROLS[name];
      const input = range({ min: c.min ?? 0, max: c.max ?? 100, step: c.step ?? 1, value: s[name], label: c.label });
      input.addEventListener("input", () => {
        app.settings.set(app.look, { [name]: Number(input.value) });
        app.applySettings();
      });
      input.addEventListener("pointerdown", () => (dragging = true));
      input.addEventListener("pointerup", () => (dragging = false));
      input.addEventListener("pointercancel", () => (dragging = false));
      sliders[name] = input;
      return h("label", { class: "field" }, h("span", { class: "label" }, c.label), input);
    });
    for (const key of Object.keys(sliders)) if (!look.controls.includes(key)) delete sliders[key];
    const reset = h("button", { class: "btn", type: "button", onclick: () => {
      app.settings.reset(app.look);
      app.applySettings();
      build();
    } }, "Reset");
    tune.replaceChildren(dynamic.el, ...rows, reset);
    [...picks.children].forEach((li) => li.classList.toggle("current", li.dataset.id === look.id));
  }

  // back to the saved slider positions
  function fill() {
    const s = app.settings.get(app.look);
    dynamic.input.checked = s.dynamic !== false;
    for (const [name, input] of Object.entries(sliders)) setRange(input, s[name]);
  }

  // sliders follow the live, music-driven values
  function pushLive() {
    if (panel.hidden || dragging || !app.lookDynamic || !app.engine) return;
    const live = app.engine.look;
    const user = app.lookUser;
    for (const [name, input] of Object.entries(sliders)) {
      if (name === "folds") continue;
      const c = CONTROLS[name];
      const value = name === "pixel" ? live.pixel : user[name] + (live[name] - user[name]) * LIVE_AMP;
      setRange(input, Math.max(Number(input.min), Math.min(Number(input.max), Math.round(c.from(value)))));
    }
  }

  chrome.panel("visuals", panel, $("#visualsBtn"), fill);
  app.on("look", build);
  app.on("tick", pushLive);
}
