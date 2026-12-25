// cuts each sculpture out of its studio backdrop (grown in from the borders), and makes a relief of it: a body
// swelling from its outline, with the carving's fine forms taken from its light and dark
import { readFileSync, writeFileSync } from "node:fs";
const [, , D, w0, h0] = process.argv, W = +w0, H = +h0, RAW = readFileSync(`${D}/in.bin`), S = readFileSync(`${D}/sizes.txt`, "utf8").trim().split("\n").map((l) => l.split(" ").map(Number));
const box = (a, w, h, r, times = 2) => { let s = Float32Array.from(a), d = new Float32Array(a.length); const run = (n, m, step, jump) => { for (let j = 0; j < m; j += 1) { let sum = 0; const o = j * jump, at = (i) => s[o + Math.max(0, Math.min(n - 1, i)) * step]; for (let i = -r; i <= r; i += 1) sum += at(i); for (let i = 0; i < n; i += 1) { d[o + i * step] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); } } [s, d] = [d, s]; }; for (let t = 0; t < times; t += 1) { run(w, h, 1, w); run(h, w, w, 1); } return s; };
const OUT = Buffer.alloc(W * H * 3 * S.length), DEP = Buffer.alloc(W * H * S.length); let off = 0;
S.forEach(([w, h], c) => {
  const n = w * h, px = RAW.subarray(off, off + n * 3); off += n * 3;
  const ch = [0, 1, 2].map((k) => box(Float32Array.from({ length: n }, (_, i) => px[i * 3 + k]), w, h, 1, 1)), lum = Float32Array.from({ length: n }, (_, i) => px[i * 3] * 0.3 + px[i * 3 + 1] * 0.59 + px[i * 3 + 2] * 0.11), L1 = box(lum, w, h, 1, 1);
  const rough = box(L1.map((v, i) => Math.abs(v - (L1[i + 2] ?? v)) + Math.abs(v - (L1[i + 2 * w] ?? v))), w, h, 2, 1); // the backdrop is smooth, stone is not
  const bg = new Uint8Array(n), q = []; for (let x = 0; x < w; x += 1) q.push(x, n - 1 - x); for (let y = 0; y < h; y += 1) q.push(y * w, y * w + w - 1); for (const i of q) bg[i] = 1;
  while (q.length) { const i = q.pop(), x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) { if (j < 0 || j >= n || bg[j] || rough[j] > 5.2) continue; let d = 0; for (const a of ch) d += Math.abs(a[i] - a[j]); if (d < 9) { bg[j] = 1; q.push(j); } } }
  // backdrop seen through the sculpture (between arms, under a raised foot): smooth, big enough, and the colour of the backdrop beside it
  { const row = Array.from({ length: h }, (_, y) => { const m = [0, 0, 0]; let k = 0; for (let x = 0; x < w; x += 1) if (bg[y * w + x]) { k += 1; for (let a = 0; a < 3; a += 1) m[a] += ch[a][y * w + x]; } return m.map((v) => v / Math.max(1, k)); }), like = (i) => { const m = row[(i / w) | 0]; return !bg[i] && rough[i] < 6 && Math.abs(ch[0][i] - m[0]) + Math.abs(ch[1][i] - m[1]) + Math.abs(ch[2][i] - m[2]) < 60; }, seen = new Uint8Array(n);
    for (let i = 0; i < n; i += 1) if (!seen[i] && like(i)) { const all = [i]; seen[i] = 1; for (let k = 0; k < all.length; k += 1) { const a = all[k]; for (const j of [a - 1, a + 1, a - w, a + w]) if (j >= 0 && j < n && !seen[j] && like(j)) { seen[j] = 1; all.push(j); } } if (all.length > n * 0.0012) for (const a of all) bg[a] = 1; } }
  // the largest piece left is the sculpture
  const id = new Int32Array(n); let best = 0, size = 0, next = 0;
  for (let i = 0; i < n; i += 1) if (!bg[i] && !id[i]) { next += 1; let k = 0; const st = [i]; id[i] = next; while (st.length) { const a = st.pop(), x = a % w; k += 1; for (const j of [x ? a - 1 : -1, x < w - 1 ? a + 1 : -1, a - w, a + w]) if (j >= 0 && j < n && !bg[j] && !id[j]) { id[j] = next; st.push(j); } } if (k > size) { size = k; best = next; } }
  const core = box(Float32Array.from(id, (v) => (v === best ? 1 : 0)), w, h, 3, 1).map((v) => (v > 0.62 ? 1 : 0)), wide = box(core, w, h, 6, 1); // hairs of shadow along the floor go
  let m = box(Float32Array.from(id, (v, i) => (v === best && wide[i] > 0.02 ? 1 : 0)), w, h, 2, 1).map((v) => Math.max(0, Math.min(1, (v - 0.55) * 5)));
  let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let i = 0; i < n; i += 1) if (m[i] > 0.5) { const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  // its sides are where there is real height of stone, not a hair of shadow on the table
  { const tall = new Float32Array(w); for (let i = 0; i < n; i += 1) if (m[i] > 0.5) tall[i % w] += 1; const real = (x) => tall[x] > 0.045 * (y1 - y0); while (x0 < x1 && !real(x0)) x0 += 1; while (x1 > x0 && !real(x1)) x1 -= 1; m = m.map((v, i) => (i % w >= x0 - 1 && i % w <= x1 + 1 ? v : 0)); }
  // onto its cell, standing on the bottom
  const k = Math.min((W - 24) / (x1 - x0), (H - 24) / (y1 - y0)), M = new Float32Array(W * H), T = new Float32Array(W * H), cx = (x0 + x1) / 2;
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { const u = cx + (x - W / 2) / k, v = y1 - (H - 10 - y) / k, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) continue; const a = u - i, b = v - j, o = j * w + i, g = (z) => (z[o] * (1 - a) + z[o + 1] * a) * (1 - b) + (z[o + w] * (1 - a) + z[o + w + 1] * a) * b; M[y * W + x] = g(m); T[y * W + x] = g(lum); }
  console.log(`[${(((x1 - x0) * k) / W).toFixed(3)}, ${(((y1 - y0) * k) / H).toFixed(3)}],`); // how much of its cell it fills
  let mean = 0, cnt = 0; for (let i = 0; i < W * H; i += 1) if (M[i] > 0.5) { mean += T[i]; cnt += 1; } mean /= cnt; for (let i = 0; i < W * H; i += 1) T[i] = T[i] * M[i] + mean * (1 - M[i]);
  const b1 = box(M, W, H, 5), b2 = box(M, W, H, 14), b3 = box(M, W, H, 32), low = box(T, W, H, 26), mid = box(T, W, H, 7), fine = box(T, W, H, 1, 1), dev = Math.sqrt(box(T.map((v, i) => (v - low[i]) ** 2), W, H, 40).reduce((a, v) => a + v, 0) / (W * H)) || 1;
  const Z = M.map((v, i) => v * (9 * Math.sqrt(Math.max(0, b1[i] * 2 - 1)) + 13 * Math.sqrt(Math.max(0, b2[i] * 1.5 - 0.5)) + 14 * b3[i] + 6.5 * (mid[i] - low[i]) / dev + 2.6 * (fine[i] - mid[i]) / dev));
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) { const i = y * W + x, dx = (Z[y * W + Math.min(W - 1, x + 1)] - Z[y * W + Math.max(0, x - 1)]) / 2, dy = (Z[Math.min(H - 1, y + 1) * W + x] - Z[Math.max(0, y - 1) * W + x]) / 2, l = 1 / Math.hypot(1, dx, dy), o = (c * W * H + i) * 3; OUT[o] = 128 - dx * l * 127; OUT[o + 1] = 128 + dy * l * 127; OUT[o + 2] = Math.max(0, Math.min(255, 128 + ((T[i] - low[i]) / dev) * 46 * M[i])); DEP[c * W * H + i] = Math.max(0, Math.min(255, Z[i] * 5)); }
});
writeFileSync(`${D}/relief.bin`, OUT); writeFileSync(`${D}/depth.bin`, DEP);
