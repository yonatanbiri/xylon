// Look registry: what the Visuals menu lists. `key` is where its saved settings live (a new key gives
// everyone the new defaults), `controls` the sliders that actually change the look, `listen` the live-audio tuning.

import { createSwarm } from "./swarm.js";
import { createEmber } from "./ember.js";
import { createRelic } from "./relic.js";
import { createPortal } from "./portal.js";
import { createFold } from "./fold.js";
import { createSunshine } from "./sunshine.js";

const SWARM = ["glow", "zoom", "spin", "motion", "morph", "color"];

const ALL = [
  // Prism, Ember, Relic and Canopy: their own storage keys since their defaults changed, so the new defaults
  // show on every device
  { id: "prism", key: "prism", name: "Prism", listen: "standard", controls: SWARM, defaults: { dynamic: true, glow: 64, pixel: 1, zoom: 0, spin: 0, folds: 0, trail: 0, motion: 100, morph: 28, color: 100 }, create: (app) => createSwarm(app, "prism") },
  { id: "ember", key: "ember", name: "Ember", listen: "ember", controls: ["glow", "pixel", "zoom", "spin", "folds", "motion", "morph", "color"], defaults: { dynamic: false, glow: 100, pixel: 1, zoom: 0, spin: 0, folds: 6, trail: 50, motion: 1, morph: 54, color: 100, depth: 50 }, create: createEmber },
  { id: "relic", key: "relic", name: "Relic", listen: "standard", controls: ["glow", "pixel", "zoom", "spin", "trail", "motion", "morph", "color", "depth"], defaults: { dynamic: false, glow: 100, pixel: 1, zoom: 0, spin: 4, folds: 1, trail: 0, motion: 100, morph: 100, color: 14, depth: 100 }, create: createRelic },
  { id: "canopy", key: "canopy", name: "Canopy", listen: "standard", controls: SWARM, defaults: { dynamic: false, glow: 39, pixel: 4, zoom: 17, spin: 5, folds: 0, trail: 50, motion: 7, morph: 16, color: 100, depth: 50 }, create: (app) => createSwarm(app, "canopy") },
  { id: "portal", key: "portal", name: "Portal", listen: "standard", controls: ["glow", "zoom", "spin", "folds", "motion", "morph", "color"], defaults: { dynamic: true, glow: 50, pixel: 1, zoom: 50, spin: 50, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 0 }, create: createPortal },
  { id: "fold", key: "fold", name: "Fold", listen: "standard", controls: ["glow", "zoom", "spin", "folds", "motion", "morph", "color", "depth"], defaults: { dynamic: true, glow: 50, pixel: 1, zoom: 50, spin: 50, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 50 }, create: createFold },
  // Sunshine: in progress, listed only on this computer (or with ?sunshine) until it is approved
  { id: "sunshine", key: "sunshine", name: "Sunshine", listen: "standard", controls: ["glow", "zoom", "motion", "color"], defaults: { dynamic: false, glow: 50, pixel: 1, zoom: 50, spin: 0, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 50 }, create: createSunshine, preview: true },
];

const previewing = typeof location !== "undefined" && (/^(127\.0\.0\.1|localhost)$/.test(location.hostname) || /[?&]sunshine\b/.test(location.search));
export const LOOKS = ALL.filter((look) => !look.preview || previewing);

export const DEFAULT_LOOK = "prism";

// old ?build= and V2 links still open the right look (Prism, Ember and Canopy V2 replaced their
// originals; Relic kept its original engine, whose shapes change more)
const LEGACY = { 106: "ember", 149: "relic", 171: "canopy", 172: "prism", now: "prism", prism2: "prism", ember2: "ember", relic2: "relic", canopy2: "canopy" };

export function lookById(id) {
  return LOOKS.find((look) => look.id === id) || LOOKS.find((look) => look.id === LEGACY[id]) || null;
}
