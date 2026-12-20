// Live spectrum: 24 log-spaced bands from 28 Hz to 16 kHz, fast attack and slower fall.
// spectrum.at(r) reads it continuously (0 = sub, 1 = air), so a look can map frequency to radius.
// Filled from the analyser (update) or, where the browser has no listening copy, from the music map's
// six bands (fromBands), spread across the 24 by log frequency.

const N = 24;
const edges = new Float32Array(N + 1);
const values = new Float32Array(N);
const smooth = new Float32Array(N);
const log0 = Math.log(28);
// the music map's six bands (sub, bass, lowmid, mid, presence, high) by their centre frequency
const MAP_CENTRES = [46, 128, 445, 1775, 5123, 10954].map(Math.log);
// what the analyser reads across this mix (measured against the map): a steady tilt from full lows to
// soft highs, moving a little with each band, more so toward the top
const TILT = [0.92, 0.94, 0.96, 0.96, 0.95, 0.91, 0.86, 0.84, 0.82, 0.78, 0.75, 0.73, 0.71, 0.69, 0.68, 0.66, 0.64, 0.61, 0.59, 0.56, 0.52, 0.48, 0.42, 0.33];
const span = Math.log(16000) - log0;
for (let i = 0; i <= N; i += 1) edges[i] = Math.exp(log0 + span * (i / N));

export const spectrum = {
  n: N,
  values,
  update(freq, sampleRate) {
    const nyquist = sampleRate / 2;
    const bins = freq.length;
    for (let b = 0; b < N; b += 1) {
      const i0 = Math.max(0, Math.min(bins - 1, Math.floor((edges[b] / nyquist) * bins)));
      const i1 = Math.max(i0 + 1, Math.min(bins - 1, Math.ceil((edges[b + 1] / nyquist) * bins)));
      let sum = 0;
      let peak = 0;
      for (let i = i0; i <= i1; i += 1) {
        const v = freq[i];
        sum += v;
        if (v > peak) peak = v;
      }
      const raw = Math.max(0, Math.min(1, (sum / ((i1 - i0 + 1) * 255)) * 0.62 + (peak / 255) * 0.38));
      smooth[b] += (raw - smooth[b]) * (raw > smooth[b] ? 0.62 : 0.2);
      values[b] = smooth[b];
    }
  },
  fromBands(six) {
    for (let b = 0; b < N; b += 1) {
      const f = (Math.log(edges[b]) + Math.log(edges[b + 1])) / 2;
      let k = 0;
      while (k < 4 && f > MAP_CENTRES[k + 1]) k += 1;
      const u = Math.max(0, Math.min(1, (f - MAP_CENTRES[k]) / (MAP_CENTRES[k + 1] - MAP_CENTRES[k])));
      const x = six[k] + (six[k + 1] - six[k]) * u;
      const gain = 0.1 + 0.3 * Math.pow(b / (N - 1), 3);
      const heard = Math.min(1, Math.max(0, (x - 0.02) / 0.28));
      const raw = Math.max(0, Math.min(1, (TILT[b] + gain * (x - 0.53)) * heard * heard * (3 - 2 * heard)));
      smooth[b] += (raw - smooth[b]) * (raw > smooth[b] ? 0.62 : 0.2);
      values[b] = smooth[b];
    }
  },
  at(t01) {
    const x = Math.max(0, Math.min(1, t01)) * (N - 1);
    const i = Math.min(N - 2, x | 0);
    return values[i] + (values[i + 1] - values[i]) * (x - i);
  },
};
