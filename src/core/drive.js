// Dynamic look: moves each look value with the music around the user's slider position.
// Shared by every engine; `variant` keeps each look's original zoom range and quirks.

import { clamp } from "./util.js";

export function driveLook(look, user, levels, { dynamic, rest, punch, variant }) {
  if (!dynamic) {
    Object.assign(look, user);
    return;
  }
  // values Dynamic doesn't move (a look's own sliders) pass straight through
  Object.assign(look, user);
  const live = 1 - rest;
  const heat = levels.intensity * live;
  const kick = levels.kick || 0;
  const bass = levels.bass || 0;
  const lead = levels.lead || 0;
  const hats = levels.hats || 0;
  look.glow = clamp(user.glow * (0.58 + live * (0.18 + kick * 0.7 + heat * 0.45 + punch * 0.32)), 0.2, 2.2);
  look.pixel = user.pixel;
  if (variant === "relic" && live > 0.45 && levels.beat && kick > 0.62) look.pixel = Math.min(6, user.pixel + 1);
  // the music moves zoom around the slider; the bounds follow the slider so its whole range works
  const zLo = Math.min(variant === "relic" ? 0.72 : variant === "ember" ? 0.8 : 0.88, user.zoom * 0.92);
  const zHi = Math.max(variant === "ember" ? 1.34 : 1.42, user.zoom * 1.15);
  look.zoom =
    variant === "ember"
      ? clamp(user.zoom * (0.96 + live * (heat * 0.22 + Math.max(bass, kick) * 0.2 + punch * 0.16 + (levels.dropFlash || 0) * 0.12)), zLo, zHi)
      : clamp(user.zoom * (0.9 + live * (0.06 + heat * 0.22 + Math.max(bass, kick) * 0.18 + punch * 0.12)), zLo, zHi);
  look.spin = clamp(user.spin * (0.48 + live * (0.18 + lead * 0.8 + hats * 0.4 + heat * 0.22)), 0, 2.7);
  look.folds = user.folds;
  if (user.folds && live > 0.5 && hats > 0.62) look.folds = user.folds === 16 ? 12 : Math.min(16, user.folds + 2);
  look.trail = clamp(user.trail * (0.42 + live * (0.2 + (levels.pad || 0) * 0.7 + heat * 0.3)), 0, 2.5);
  look.motion = clamp(user.motion * (0.52 + live * (0.16 + (levels.drive || 0) * 0.6 + kick * 0.28)), 0.2, 2.2);
  look.morph = clamp(user.morph * (0.5 + live * (0.16 + lead * 0.55 + heat * 0.32)), 0.2, 2.2);
  look.color = clamp(user.color * (0.48 + live * (0.16 + (levels.treble || 0) * 0.6 + lead * 0.4)), 0, 2.6);
  look.depth = clamp(user.depth * (0.5 + live * (0.14 + kick * 0.5 + bass * 0.28 + heat * 0.2)), 0, 2);
  // Relic V2's own sliders: the core burns with the bass, the warp streams with the drive, the chrome
  // darkens and the crystals grow as the music heats up (slow movers only, so nothing flickers)
  if (variant === "relic") {
    look.core = clamp(user.core * (0.55 + live * (0.2 + bass * 0.45 + heat * 0.4)), 0, 2);
    look.warp = clamp(user.warp * (0.5 + live * (0.3 + (levels.drive || 0) * 0.4 + heat * 0.45)), 0, 2);
    look.chrome = clamp(user.chrome * (0.85 + live * (heat * 0.3 + lead * 0.15)), 0, 2);
    look.facets = clamp(user.facets * (0.88 + live * heat * 0.3), 0.5, 1.5);
  }
}
