// exact distance to each mask's edge (Felzenszwalb), halved to N/2; a byte is 128 + distance in half pixels, inside positive
import { readFileSync, writeFileSync } from "node:fs";
const [, , src, out, n, count] = process.argv, N = +n, H = N / 2, M = readFileSync(src), O = new Uint8Array(H * H * count), INF = 1e12;
const line = (f, d, v, z, n) => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < n; q += 1) { let s; do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k > -1); v[++k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q += 1) { while (z[k + 1] < q) k += 1; d[q] = (q - v[k]) ** 2 + f[v[k]]; } };
const edt = (g) => { const f = new Float64Array(N), d = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1); for (let x = 0; x < N; x += 1) { for (let y = 0; y < N; y += 1) f[y] = g[y * N + x]; line(f, d, v, z, N); for (let y = 0; y < N; y += 1) g[y * N + x] = d[y]; } for (let y = 0; y < N; y += 1) { f.set(g.subarray(y * N, y * N + N)); line(f, d, v, z, N); g.set(d, y * N); } return g; };
for (let c = 0; c < count; c += 1) {
  const m = M.subarray(c * N * N, (c + 1) * N * N), a = edt(Float64Array.from(m, (v) => (v > 127 ? 0 : INF))), b = edt(Float64Array.from(m, (v) => (v > 127 ? INF : 0)));
  for (let y = 0; y < H; y += 1) for (let x = 0; x < H; x += 1) { let s = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = (2 * y + j) * N + 2 * x + i; s += Math.sqrt(b[k]) - Math.sqrt(a[k]); } O[c * H * H + y * H + x] = Math.max(0, Math.min(255, Math.round(128 + (s / 4)))); } // N pixels = half cell pixels
}
writeFileSync(out, O);
