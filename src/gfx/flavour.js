// Per-track flavour: every track gets its own hue, speeds, shape mix and fold count (hashed from the
// track number), blended smoothly when the track changes. `sat` = [intro, base, range] of the
// saturation multiplier, which differs between looks.

import { hash01 } from "../core/util.js";

const KEYS = ["hueShift", "hueSpeed", "satMul", "spinMul", "swirlMul", "breathMul", "radialMul", "ring", "spiral", "ribbon", "burst", "pace", "folds", "trailMul"];

function make(track, index, sat) {
  const n = track && track.number ? track.number : index + 1;
  const energy = track && track.rmsMed ? track.rmsMed : 0.18;
  const intro = n === 1;
  return {
    hueShift: intro ? 18 : ((n - 2) * (360 / 28) + 8) % 360,
    hueSpeed: intro ? 0.72 : 0.62 + hash01(n, 2) * 1.08,
    satMul: intro ? sat[0] : sat[1] + hash01(n, 3) * sat[2],
    spinMul: intro ? 0.58 : 0.52 + hash01(n, 4) * 1.08 + energy * 0.35,
    swirlMul: intro ? 0.62 : 0.58 + hash01(n, 5) * 1.12,
    breathMul: intro ? 0.58 : 0.55 + hash01(n, 6) * 1.0,
    radialMul: intro ? 0.72 : 0.76 + hash01(n, 7) * 0.58,
    ring: intro ? 1 : 0.52 + hash01(n, 8) * 1.15,
    spiral: intro ? 1 : 0.5 + hash01(n, 9) * 1.2,
    ribbon: intro ? 1 : 0.52 + hash01(n, 10) * 1.15,
    burst: intro ? 1 : 0.5 + hash01(n, 11) * 1.2,
    pace: intro ? 0.74 : 0.7 + hash01(n, 12) * 0.72,
    folds: intro ? 6 : [6, 8, 10, 12][Math.floor(hash01(n, 13) * 4)],
    trailMul: intro ? 0.78 : 0.7 + hash01(n, 14) * 0.62,
  };
}

export function createFlavour({ sat = [0.86, 0.78, 0.58], satDefault = 1 } = {}) {
  const cur = { hueShift: 0, hueSpeed: 1, satMul: satDefault, spinMul: 1, swirlMul: 1, breathMul: 1, radialMul: 1, ring: 1, spiral: 1, ribbon: 1, burst: 1, pace: 1, folds: 0, trailMul: 1 };
  let target = { ...cur };
  return {
    cur,
    setTrack(track, index, instant) {
      target = make(track, index, sat);
      if (instant) KEYS.forEach((key) => (cur[key] = target[key]));
    },
    // jump these keys to the target now (a fold count change landing on a beat)
    snap(keys) {
      keys.forEach((key) => (cur[key] = target[key]));
    },
    blend(amount) {
      KEYS.forEach((key) => {
        if (key === "hueShift") {
          const delta = ((target.hueShift - cur.hueShift + 540) % 360) - 180;
          cur.hueShift = (cur.hueShift + delta * amount + 360) % 360;
        } else cur[key] += (target[key] - cur[key]) * amount;
      });
    },
  };
}
