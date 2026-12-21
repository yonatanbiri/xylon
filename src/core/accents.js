// Band accents: each of the 24 spectrum bands against its own recent level, so a look sees what just
// changed (a hat, an acid squelch, a lead note), not the loudness that is always there. A hit lands on
// the frame it arrives; only the release eases. This is what makes Portal and Fold feel locked to the
// music; Prism, Ember, Relic and Canopy read it too.

import { spectrum } from "./spectrum.js";

export function createAccents() {
  const avg = new Float32Array(24);
  const out = new Float32Array(24);
  return {
    values: out,
    // dt in 60 Hz frames; moving: playing (or the intro); damp: 0 live, 1 fully at rest
    update(dt, moving, damp = 0) {
      for (let b = 0; b < 24; b += 1) {
        const v = spectrum.values[b] || 0;
        if (!moving) {
          out[b] += (0.2 - out[b]) * Math.min(1, 0.04 * dt);
          continue;
        }
        avg[b] += (v - avg[b]) * Math.min(1, 0.012 * dt);
        const want = Math.max(0, Math.min(1, (v - avg[b]) * 2.6 + v * 0.35)) * (1 - damp);
        out[b] = want > out[b] ? want : out[b] + (want - out[b]) * Math.min(1, 0.12 * dt);
      }
    },
    // read continuously: 0 = sub, 1 = air
    at(t01) {
      const x = Math.max(0, Math.min(1, t01)) * 23;
      const i = Math.min(22, x | 0);
      return out[i] + (out[i + 1] - out[i]) * (x - i);
    },
    mean(a, b) {
      let s = 0;
      for (let i = a; i <= b; i += 1) s += out[i];
      return s / (b - a + 1);
    },
  };
}
