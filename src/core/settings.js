// Per-look settings: the Visuals panel's sliders (0-100 positions) and the Dynamic switch, saved per
// look. CONTROLS converts between slider positions and the values the engines use.
// Dynamic on: the engine drives every value with the music around the slider position, and the
// sliders move live. Dynamic off: the engine holds the slider values.

import { store } from "./util.js";

const KEY = "zenon:lookSettings";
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
};

const BASE = { dynamic: true, glow: 50, pixel: 4, zoom: 50, spin: 50, folds: 0, trail: 50, motion: 50, morph: 50, color: 50, depth: 50 };

export function createSettings() {
  const all = store.get(KEY, {}) || {};

  function get(look) {
    const s = all[look.key] || (all[look.key] = { ...BASE, ...look.defaults });
    if (s.dynamic == null) s.dynamic = true;
    return s;
  }

  return {
    get,
    set(look, patch) {
      Object.assign(get(look), patch);
      store.set(KEY, all);
    },
    reset(look) {
      all[look.key] = { ...BASE, ...look.defaults };
      store.set(KEY, all);
    },
    // engine values for the slider positions
    user(look, out = {}) {
      const s = get(look);
      for (const name in CONTROLS) out[name] = CONTROLS[name].to(Number(s[name]));
      return out;
    },
  };
}
