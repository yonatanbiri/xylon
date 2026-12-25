// Look registry: what the Visuals menu lists. `key` is where its saved settings live (a new key gives
// everyone the new defaults), `controls` the sliders that actually change the look, `listen` the live-audio tuning.
// `load` fetches the look's module only when the look is first picked (create() wraps it), so the page
// opens with the one look it shows; once the first look is up, the rest arrive quietly (prefetchLooks).

import { log, describeError } from "../core/log.js";

const SWARM = ["glow", "zoom", "spin", "motion", "morph", "color"];

const ALL = [
  // Prism, Ember, Relic and Canopy: their own storage keys since their defaults changed, so the new defaults
  // show on every device
  { id: "prism", key: "prism", archived: true, name: "Prism", listen: "standard", controls: SWARM, defaults: { dynamic: true, glow: 64, pixel: 1, zoom: 0, spin: 0, folds: 0, trail: 0, motion: 100, morph: 28, color: 100 }, load: () => import("./archive/swarm.js").then((m) => (app) => m.createSwarm(app, "prism")) },
  { id: "ember", key: "ember", archived: true, name: "Ember", listen: "ember", controls: ["glow", "pixel", "zoom", "spin", "folds", "motion", "morph", "color"], defaults: { dynamic: false, glow: 100, pixel: 1, zoom: 0, spin: 0, folds: 6, trail: 50, motion: 1, morph: 54, color: 100, depth: 50 }, load: () => import("./archive/ember.js").then((m) => m.createEmber) },
  { id: "relic", key: "relic", archived: true, name: "Relic", listen: "standard", controls: ["glow", "pixel", "zoom", "spin", "trail", "motion", "morph", "color", "depth"], defaults: { dynamic: false, glow: 100, pixel: 1, zoom: 0, spin: 4, folds: 1, trail: 0, motion: 100, morph: 100, color: 14, depth: 100 }, load: () => import("./archive/relic.js").then((m) => m.createRelic) },
  { id: "canopy", key: "canopy", archived: true, name: "Canopy", listen: "standard", controls: SWARM, defaults: { dynamic: false, glow: 39, pixel: 4, zoom: 17, spin: 5, folds: 0, trail: 50, motion: 7, morph: 16, color: 100, depth: 50 }, load: () => import("./archive/swarm.js").then((m) => (app) => m.createSwarm(app, "canopy")) },
  { id: "portal", key: "portal", archived: true, name: "Portal", listen: "standard", controls: ["glow", "zoom", "spin", "folds", "motion", "morph", "color"], defaults: { dynamic: true, glow: 50, pixel: 1, zoom: 50, spin: 50, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 0 }, load: () => import("./archive/portal.js").then((m) => m.createPortal) },
  { id: "fold", key: "fold", archived: true, name: "Fold", listen: "standard", controls: ["glow", "zoom", "spin", "folds", "motion", "morph", "color", "depth"], defaults: { dynamic: true, glow: 50, pixel: 1, zoom: 50, spin: 50, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 50 }, load: () => import("./archive/fold.js").then((m) => m.createFold) },
  // the V2s: each look rebuilt in 3D on Sunshine's engine (Three.js, loaded only when one is picked); the
  // originals are archived in ./archive and open only with ?v1
  { id: "prism-v2", key: "prism-v2", name: "Prism V2", listen: "standard", controls: ["glow", "zoom", "spin", "folds", "motion", "morph", "color"], defaults: { dynamic: true, glow: 50, pixel: 1, zoom: 50, spin: 50, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 50 }, load: () => import("./prism-v2.js").then((m) => m.createPrismV2) },
  { id: "ember-v2", key: "ember-v2", name: "Ember V2", listen: "standard", controls: ["glow", "pixel", "zoom", "spin", "motion", "morph", "color"], defaults: { dynamic: true, glow: 50, pixel: 1, zoom: 50, spin: 50, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 50 }, load: () => import("./ember-v2.js").then((m) => m.createEmberV2) },
  { id: "canopy-v2", key: "canopy-v2", name: "Canopy V2", listen: "standard", controls: ["glow", "zoom", "spin", "motion", "morph", "color"], defaults: { dynamic: true, glow: 50, pixel: 1, zoom: 50, spin: 50, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 50 }, load: () => import("./canopy-v2.js").then((m) => m.createCanopyV2) },
  { id: "relic-v2", key: "relic-v2", name: "Relic V2", listen: "standard", controls: ["glow", "zoom", "spin", "motion", "morph", "color", "core", "chrome", "warp", "facets", "planets"], defaults: { dynamic: true, glow: 50, pixel: 1, zoom: 50, spin: 4, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 50, core: 50, chrome: 50, warp: 50, facets: 50, planets: 50 }, load: () => import("./relic-v2.js").then((m) => m.createRelicV2) },
  { id: "fold-v2", key: "fold-v2", name: "Fold V2", listen: "standard", controls: ["glow", "zoom", "spin", "folds", "motion", "morph", "color", "depth"], defaults: { dynamic: true, glow: 50, pixel: 1, zoom: 50, spin: 50, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 50 }, load: () => import("./fold-v2.js").then((m) => m.createFoldV2) },
  { id: "portal-v2", key: "portal-v2", name: "Portal V2", listen: "standard", controls: ["glow", "zoom", "spin", "folds", "motion", "morph", "color"], defaults: { dynamic: true, glow: 50, pixel: 1, zoom: 50, spin: 50, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 0 }, load: () => import("./portal-v2.js").then((m) => m.createPortalV2) },
  // Sunshine: 3D, after the California Sunshine cover (Three.js loads only when it is picked; P walks)
  { id: "sunshine", key: "sunshine", name: "Sunshine", listen: "standard", controls: ["glow", "zoom", "motion", "color"], defaults: { dynamic: false, glow: 50, pixel: 1, zoom: 50, spin: 0, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 50 }, load: () => import("./sunshine.js").then((m) => m.createSunshine) },
  // Zen: a moonlit night sea after Infinite Zen's "Goa Generator" sleeve; over its track the moon sinks into the sea
  { id: "zen", key: "zen", name: "Zen", listen: "standard", controls: ["glow", "zoom", "motion", "color"], defaults: { dynamic: true, glow: 50, pixel: 1, zoom: 50, spin: 50, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 50 }, load: () => import("./zen.js").then((m) => m.createZen) },
  // Sleeves: a world for every track, after its sleeve (one scene per track; ./sleeves). hidden: not in the
  // menu, it plays only as the tracks' clips
  { id: "sleeves", key: "sleeves", hidden: true, name: "Sleeves", listen: "standard", controls: ["glow", "zoom", "motion", "color"], defaults: { dynamic: true, glow: 50, pixel: 1, zoom: 50, spin: 50, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 50 }, load: () => import("./sleeves.js").then((m) => m.createSleeves) },
  { id: "holy-men", key: "holy-men", name: "Holy Men", listen: "standard", controls: ["glow", "zoom", "motion"], defaults: { dynamic: true, glow: 50, pixel: 1, zoom: 50, spin: 50, folds: 0, trail: 0, motion: 50, morph: 50, color: 50, depth: 50 }, load: () => import("./holy-men.js").then((m) => m.createHolyMen) },
];

// the V1s are archived: hidden everywhere unless the address has ?v1; anything still marked preview shows
// only on this computer (or with ?sunshine)
const previewing = typeof location !== "undefined" && (/^(127\.0\.0\.1|localhost)$/.test(location.hostname) || /[?&]sunshine\b/.test(location.search));
const showV1 = typeof location !== "undefined" && /[?&]v1\b/.test(location.search);
export const LOOKS = ALL.filter((look) => (!look.preview || previewing) && (!look.archived || showV1));
export const DEFAULT_LOOK = LOOKS.some((look) => look.id === "prism") ? "prism" : "prism-v2";

// old ?build= and V2 links still open the right look (Prism, Ember and Canopy V2 replaced their
// originals; Relic kept its original engine, whose shapes change more)
const LEGACY = { 106: "ember", 149: "relic", 171: "canopy", 172: "prism", now: "prism", prism2: "prism", ember2: "ember", relic2: "relic", canopy2: "canopy" };

export function lookById(id) {
  const found = LOOKS.find((look) => look.id === id) || LOOKS.find((look) => look.id === LEGACY[id]);
  if (found) return found;
  // an archived V1 (a saved choice or an old link) opens its V2
  const v1 = LEGACY[id] || id;
  return LOOKS.find((look) => look.id === `${v1}-v2`) || null;
}

// A look's engine while its module is on its way: it draws nothing, keeps the last track the app gave
// it, and hands over to the real engine the moment the module arrives (a first pick only: after that
// the module is kept and the engine is made at once).
function lazyEngine(app, look) {
  let real = null;
  let gone = false;
  let track = null;
  const idle = {};
  look.loading = look.loading || look.load();
  look.loading.then(
    (make) => {
      look.make = make;
      if (gone) return;
      real = make(app);
      real.resize();
      if (track) real.track(...track);
    },
    (error) => {
      look.loading = null; // the next pick tries again
      log("look-failed", { id: look.id, ...describeError(error) });
    }
  );
  return {
    get look() {
      return real ? real.look : idle;
    },
    frame: (levels) => real && real.frame(levels),
    resize: () => real && real.resize(),
    play: () => real && real.play(),
    track: (index, first) => (real ? real.track(index, first) : (track = [index, first])),
    key: (k) => (real && real.key ? real.key(k) : undefined),
    dispose: () => {
      gone = true;
      if (real) real.dispose();
    },
  };
}

for (const look of ALL) look.create = (app) => (look.make ? look.make(app) : lazyEngine(app, look));

// after the first look is up: fetch the other listed looks' modules one by one while the page is idle,
// so a switch (or a track's clip) never waits on the network
export function prefetchLooks() {
  const queue = LOOKS.filter((look) => !look.make && !look.loading);
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
  const next = () => {
    const look = queue.shift();
    if (!look) return;
    if (look.make || look.loading) return idle(next);
    look.loading = look.load().then(
      (make) => (look.make = make),
      () => (look.loading = null)
    );
    look.loading.finally(() => idle(next));
  };
  idle(next);
}
