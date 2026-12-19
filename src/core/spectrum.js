// Live spectrum: 24 log-spaced bands from 28 Hz to 16 kHz, fast attack and slower fall.
// spectrum.at(r) reads it continuously (0 = sub, 1 = air), so a look can map frequency to radius.

const N = 24;
const edges = new Float32Array(N + 1);
const values = new Float32Array(N);
const smooth = new Float32Array(N);
const log0 = Math.log(28);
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
  at(t01) {
    const x = Math.max(0, Math.min(1, t01)) * (N - 1);
    const i = Math.min(N - 2, x | 0);
    return values[i] + (values[i + 1] - values[i]) * (x - i);
  },
};
