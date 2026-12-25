import { readFileSync, writeFileSync } from "node:fs";
const b = readFileSync(process.argv[2]); let p = b.indexOf("end_header") + 10;
const NV = 800090, NF = 1600176, V = new Float32Array(NV * 3), C = new Uint8Array(NV * 3), F = new Uint32Array(NF * 3);
const num = () => { while (b[p] <= 32) p++; let s = 1; if (b[p] === 45) { s = -1; p++; } let v = 0; while (b[p] >= 48 && b[p] <= 57) v = v * 10 + b[p++] - 48; if (b[p] === 46) { p++; let k = 0.1; while (b[p] >= 48 && b[p] <= 57) { v += (b[p++] - 48) * k; k /= 10; } } if (b[p] === 101) { p++; let es = 1; if (b[p] === 45) { es = -1; p++; } else if (b[p] === 43) p++; let e = 0; while (b[p] >= 48 && b[p] <= 57) e = e * 10 + b[p++] - 48; v *= 10 ** (es * e); } return s * v; };
for (let i = 0; i < NV; i++) { for (let k = 0; k < 3; k++) V[i * 3 + k] = num(); for (let k = 0; k < 3; k++) C[i * 3 + k] = num(); }
for (let i = 0; i < NF; i++) { if (num() !== 3) throw 1; for (let k = 0; k < 3; k++) F[i * 3 + k] = num(); }
const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < V.length; i++) { lo[i % 3] = Math.min(lo[i % 3], V[i]); hi[i % 3] = Math.max(hi[i % 3], V[i]); }
console.log("lo", lo, "hi", hi);
writeFileSync("V.bin", V); writeFileSync("C.bin", C); writeFileSync("F.bin", F);
// colour splats seen along each axis
const out = []; const W = 300;
for (const [a, bb, d, s] of [[0, 1, 2, 1], [0, 1, 2, -1], [0, 2, 1, 1], [0, 2, 1, -1], [1, 2, 0, 1], [1, 2, 0, -1]]) {
  const im = Buffer.alloc(W * W * 3), z = new Float32Array(W * W).fill(-1e9), sc = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  for (let i = 0; i < NV; i++) { const x = Math.floor((V[i * 3 + a] - lo[a]) / sc * (W - 1)), y = W - 1 - Math.floor((V[i * 3 + bb] - lo[bb]) / sc * (W - 1)), q = V[i * 3 + d] * s, k = y * W + x; if (q > z[k]) { z[k] = q; for (let c = 0; c < 3; c++) im[k * 3 + c] = C[i * 3 + c]; } }
  out.push(im);
}
const all = Buffer.alloc(W * 6 * W * 3); for (let y = 0; y < W; y++) for (let i = 0; i < 6; i++) out[i].copy(all, (y * W * 6 + i * W) * 3, y * W * 3, (y + 1) * W * 3);
writeFileSync("views.ppm", Buffer.concat([Buffer.from(`P6 ${W * 6} ${W} 255\n`), all]));
