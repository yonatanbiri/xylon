// The heaped detail of the cloud (Cow Den): a block of 96 x 96 x 96 that repeats, made of round bumps with sharp creases between them, in three sizes.
//   node analysis/cloud-noise.mjs   ->   data/cloud/noise.bin (one byte a point, x fastest)
import { mkdirSync, writeFileSync } from "node:fs";
const S = 96, out = new Uint8Array(S ** 3), sum = new Float32Array(S ** 3); let sd = 11; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
for (const [cells, share] of [[4, 0.56], [8, 0.28], [16, 0.16]]) {
  const at = new Float32Array(cells ** 3 * 3).map(() => 0.08 + 0.84 * rnd()), w = S / cells;
  for (let z = 0, o = 0; z < S; z += 1) for (let y = 0; y < S; y += 1) for (let x = 0; x < S; x += 1, o += 1) { const px = (x + 0.5) / w, py = (y + 0.5) / w, pz = (z + 0.5) / w, ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz); let near = 9;
    for (let c = -1; c < 2; c += 1) for (let b = -1; b < 2; b += 1) for (let a = -1; a < 2; a += 1) { const k = ((((iz + c + cells) % cells) * cells + ((iy + b + cells) % cells)) * cells + ((ix + a + cells) % cells)) * 3, dx = ix + a + at[k] - px, dy = iy + b + at[k + 1] - py, dz = iz + c + at[k + 2] - pz; near = Math.min(near, dx * dx + dy * dy + dz * dz); }
    sum[o] += share * Math.max(0, 1 - near * 1.05); } // a dome round each point: 1 - distance squared
}
let lo = 9, hi = 0; for (const v of sum) { lo = Math.min(lo, v); hi = Math.max(hi, v); } let mean = 0; for (let i = 0; i < sum.length; i += 1) { out[i] = Math.round(255 * (sum[i] - lo) / (hi - lo)); mean += out[i] / sum.length; }
mkdirSync("data/cloud", { recursive: true }); writeFileSync("data/cloud/noise.bin", out); console.log(out.length, "bytes, mean", (mean / 255).toFixed(3));
