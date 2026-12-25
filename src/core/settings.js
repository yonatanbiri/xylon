// Per-look settings: the Visuals panel's sliders (0-100 positions) and the Dynamic switch, saved per
// look. CONTROLS converts between slider positions and the values the engines use.
// Dynamic on: the engine drives every value with the music around the slider position, and the
// sliders move live. Dynamic off: the engine holds the slider values.
// Every visit starts on each look's own defaults: changes last for the visit only (session storage), so
// a slider moved once never hides the chosen defaults later. (The old saved settings are not read.)

import { visit } from "./util.js";

const KEY = "xylon:lookSettings";
const FOLDS = [0, 4, 6, 8, 10, 12, 16];
const mix = (v) => 0.25 + (v / 100) * 1.5;
const unmix = (x) => ((x - 0.25) / 1.5) * 100;

export const CONTROLS = {
  glow: { label: "Glow", to: mix, from: unmix },
  pixel: { label: "Pixel", min: 1, max: 6, step: 1, to: (v) => v, from: (x) => Math.round(x) },
  zoom: { label: "Zoom", to: (v) => 0.55 + (v / 100) * 0.9, from: (x) => ((x - 0.55) / 0.9) * 100 },
  spin: { label: "Spin", to: (v) => v / 50, from: (x) => x * 50 },
  folds: { label: "Folds", min: 0, max: 6, step: 1, to: (v) => FOLDS[v] || 0, from: (x) => Math.max(0, FOLDS.indexOf(x)) },
  trail: { label: "Trail", to: (v) => v / 50, from: (x) => x * 50 },
  motion: { label: "Motion", to: mix, from: unmix },
  morph: { label: "Morph", to: mix, from: unmix },
  color: { label: "Color", to: (v) => v / 50, from: (x) => x * 50 },
  depth: { label: "Depth", to: (v) => v / 50, from: (x) => x * 50 },
  // Relic V2's own: the core's light, the skin's chrome, the warp behind it, the crystals' size
  core: { label: "Core", to: (v) => v / 50, from: (x) => x * 50 },
  chrome: { label: "Chrome", to: (v) => v / 50, from: (x) => x * 50 },
  warp: { label: "Warp", to: (v) => v / 50, from: (x) => x * 50 },
  facets: { label: "Facets", to: (v) => 0.5 + v / 100, from: (x) => (x - 0.5) * 100 },
  // how often planets pass: 0 none, the middle about one a phrase (two a minute), the top every four bars
  planets: { label: "Planets", to: (v) => v / 50, from: (x) => x * 50 },
};

const BASE = { dynamic: true, glow: 50, pixel: 4, zoom: 50, spin: 50, folds: 0, trail: 50, motion: 50, morph: 50, color: 50, depth: 50, core: 50, chrome: 50, warp: 50, facets: 50, planets: 50 };

export function createSettings() {
  const all = visit.get(KEY, {}) || {};

  function get(look) {
    const s = all[look.key] || (all[look.key] = { ...BASE, ...look.defaults });
    if (s.dynamic == null) s.dynamic = true;
    // settings saved before a look gained a slider: fill the new slider in at its default
    const base = { ...BASE, ...look.defaults };
    for (const name in CONTROLS) if (!Number.isFinite(Number(s[name])) || s[name] === null || s[name] === "") s[name] = base[name];
    return s;
  }

  return {
    get,
    set(look, patch) {
      Object.assign(get(look), patch);
      visit.set(KEY, all);
    },
    reset(look) {
      all[look.key] = { ...BASE, ...look.defaults };
      visit.set(KEY, all);
    },
    // engine values for the slider positions
    user(look, out = {}) {
      const s = get(look);
      for (const name in CONTROLS) out[name] = CONTROLS[name].to(Number(s[name]));
      return out;
    },
  };
}
