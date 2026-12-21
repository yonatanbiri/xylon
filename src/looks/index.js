// Look registry: what the Visuals menu lists. `key` is the legacy storage id (saved settings carry
// over), `controls` the sliders that actually change the look, `listen` the live-audio tuning.

import { createSwarm } from "./swarm.js";
import { createEmber } from "./ember.js";
import { createRelic } from "./relic.js";
import { createPortal } from "./portal.js";
import { createFold } from "./fold.js";

const SWARM = ["glow", "zoom", "spin", "motion", "morph", "color"];

export const LOOKS = [
  { id: "prism", key: "now", name: "Prism", listen: "standard", controls: SWARM, defaults: { dynamic: false, glow: 64, pixel: 1, zoom: 0, spin: 0, folds: 0, trail: 0, motion: 100, morph: 28, color: 100 }, create: (app) => createSwarm(app, "prism") },
  { id: "ember", key: "106", name: "Ember", listen: "ember", controls: ["glow", "pixel", "zoom", "spin", "folds", "motion", "morph", "color"], defaults: { dynamic: true, glow: 50, pixel: 2, zoom: 50, spin: 50, folds: 0, trail: 50, motion: 50, morph: 50, color: 50, depth: 50 }, create: createEmber },
  { id: "relic", key: "149", name: "Relic", listen: "standard", controls: ["glow", "pixel", "zoom", "spin", "trail", "motion", "morph", "color", "depth"], defaults: { dynamic: false, glow: 35, pixel: 2, zoom: 100, spin: 100, folds: 1, trail: 0, motion: 100, morph: 100, color: 24, depth: 0 }, create: createRelic },
  { id: "canopy", key: "171", name: "Canopy", listen: "standard", controls: SWARM, defaults: { dynamic: true, glow: 50, pixel: 4, zoom: 50, spin: 50, folds: 0, trail: 50, motion: 50, morph: 50, color: 50, depth: 50 }, create: (app) => createSwarm(app, "canopy") },
  { id: "portal", key: "portal", name: "Portal", listen: "standard", controls: ["glow", "zoom", "spin", "folds", "motion", "morph", "color"], defaults: { dynamic: true, glow: 50, pixel: 1, zoom: 50, spin: 50, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 0 }, create: createPortal },
  { id: "fold", key: "fold", name: "Fold", listen: "standard", controls: ["glow", "zoom", "spin", "folds", "motion", "morph", "color", "depth"], defaults: { dynamic: true, glow: 50, pixel: 1, zoom: 50, spin: 50, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 50 }, create: createFold },
];

export const DEFAULT_LOOK = "prism";

// old ?build= links still open the right look
const LEGACY = { 106: "ember", 149: "relic", 171: "canopy", 172: "prism", now: "prism" };

export function lookById(id) {
  return LOOKS.find((look) => look.id === id) || LOOKS.find((look) => look.id === LEGACY[id]) || null;
}
