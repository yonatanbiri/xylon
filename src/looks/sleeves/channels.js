// A track's twenty-four channels (data/channels/NN.bin, made by analysis/channels.mjs) made ready for a scene: how each one sounds as light, how far the thing
// it feeds has grown at every moment, and a small picture of the last seconds of sound that a shader can look back into (a column a channel, and one for the kick).
import { fetchData } from "../../core/util.js";

const N = 24, RATE = 40, V = 1; export const COLS = 25, ROWS = 128, PER = 100;
export const ease = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const table = (T, x) => { let i = 1; while (i < T.length - 1 && T[i][0] < x) i += 1; const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * ease(x, a, b); };
// for a shader: snd(channel, how long ago), channel 24 the kick itself
export const SND = /* glsl */ `uniform sampler2D uSnd; float snd(float c, float ago) { return texture2D(uSnd, vec2((c + 0.5) / ${COLS}.0, (clamp(ago * ${PER}.0, 0.0, ${ROWS - 2}.0) + 0.5) / ${ROWS}.0)).r; }`;

export function channels(THREE, { number, start, length, urge, wake }) {
  const data = new Uint16Array(COLS * ROWS), h = THREE.DataUtils.toHalfFloat, tex = Object.assign(new THREE.DataTexture(data, COLS, ROWS, THREE.RedFormat, THREE.HalfFloatType), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), grown = new Float32Array(N), level = new Float32Array(N); let map = null, kicks = null;
  fetchData(`data/channels/${String(number).padStart(2, "0")}.bin?v=${V}`, "arrayBuffer").then((buf) => { const b = new Uint8Array(buf), S = Math.floor(b.length / N), lit = new Float32Array(S * N), G = new Float32Array(S * N);
    for (let k = 0; k < N; k += 1) { const many = new Uint32Array(256); for (let s = 0; s < S; s += 1) many[b[s * N + k]] += 1; let top = 255, seen = 0; while (top > 0 && (seen += many[top]) < S * 0.03) top -= 1;
      let slow = 0, sum = 0; for (let s = 0; s < S; s += 1) { const u = Math.max(0, Math.min(1.1, 1 - (top - b[s * N + k]) / 60)), a = u * u, t = s / RATE; slow += (a - slow) * 0.09; lit[s * N + k] = Math.min(1, 0.30 * a * a + 1.5 * Math.max(0, a - slow)); sum += (0.12 + a) * (0.08 + a) * table(urge, t) * ease(t, wake[k], wake[k] + 9); G[s * N + k] = sum; }
      for (let s = 0; s < S; s += 1) G[s * N + k] /= sum; }
    map = { S, lit, G }; }).catch(() => {});
  fetchData("data/music.json", "json").then((j) => { kicks = j.kicks.map((k) => k[0] - start).filter((t) => t > -3 && t < length + 8); }).catch(() => {});
  return { tex, grown, level, get ready() { return !!map; },
    at(t, live) { // t: seconds into the track; live: 1 playing, 0 at rest. Gives back the kick as it is now
      if (map) { const at = (A, q, k) => { const x = Math.max(0, Math.min(map.S - 1.01, q)), i = Math.floor(x), f = x - i; return A[i * N + k] * (1 - f) + A[(i + 1) * N + k] * f; }; for (let k = 0; k < N; k += 1) { grown[k] = at(map.G, t * RATE, k); level[k] = at(map.lit, t * RATE, k); }
        for (let j = 0; j < ROWS; j += 1) { const q = (t + 0.012 - j / PER) * RATE; for (let k = 0; k < N; k += 1) data[j * COLS + k] = h(q < 0 || q > map.S - 1 ? 0 : at(map.lit, q, k) * (0.35 + 0.65 * live)); } }
      let now = 0; if (kicks) { let a = 0, b = kicks.length; while (a < b) { const m = (a + b) >> 1; if (kicks[m] <= t + 0.05) a = m + 1; else b = m; } for (let j = 0; j < ROWS; j += 1) { const q = t - j / PER; let v = 0; for (let k = a - 1; k >= 0 && q - kicks[k] < 1; k -= 1) { const w = q - kicks[k]; if (w > -0.02) v = Math.max(v, Math.min(1, (w + 0.02) / 0.034) * Math.exp(-Math.max(0, w - 0.014) / 0.085)); } if (!j) now = v; data[j * COLS + 24] = h(v * (0.25 + 0.75 * live)); } }
      tex.needsUpdate = true; return now * (0.25 + 0.75 * live); } };
}
