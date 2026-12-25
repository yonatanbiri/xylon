import { readFileSync, writeFileSync } from "node:fs";
const f32 = (f) => { const b = readFileSync(f); return new Float32Array(b.buffer, b.byteOffset, b.length / 4); };
const V = f32("V.bin"), C = readFileSync("C.bin"), fb = readFileSync("F.bin"), F = new Uint32Array(fb.buffer, fb.byteOffset, fb.length / 4);
const X0 = +(process.argv[2] ?? 0), Y0 = +(process.argv[3] ?? 0), Z0 = +(process.argv[4] ?? -20);
const W = 1024, H = 1536, T = 75 * Math.PI / 180, P0 = -80 * Math.PI / 180, P1 = Math.PI / 2;
const n = V.length / 3, A = new Float32Array(n), B = new Float32Array(n), R = new Float32Array(n);
for (let i = 0; i < n; i++) { const x = V[i*3]-X0, y = V[i*3+1]-Y0, z = V[i*3+2]-Z0, h = Math.hypot(x, z); A[i] = (Math.atan2(x, z) + T) / (2*T) * W; B[i] = (P1 - Math.atan2(y, h)) / (P1 - P0) * H; R[i] = Math.hypot(h, y); }
const M = new Float32Array(W * H), L = new Float32Array(W * H);
for (let t = 0; t < F.length; t += 3) {
  const a = F[t], b = F[t+1], c = F[t+2], x0 = A[a], x1 = A[b], x2 = A[c]; if (Math.max(x0,x1,x2) - Math.min(x0,x1,x2) > 60) continue;
  const y0 = B[a], y1 = B[b], y2 = B[c], D = (x1-x0)*(y2-y0)-(x2-x0)*(y1-y0); if (Math.abs(D) < 1e-9) continue;
  for (let y = Math.max(0, Math.ceil(Math.min(y0,y1,y2)-0.5)); y <= Math.min(H-1, Math.max(y0,y1,y2)-0.5); y++) for (let x = Math.max(0, Math.ceil(Math.min(x0,x1,x2)-0.5)); x <= Math.min(W-1, Math.max(x0,x1,x2)-0.5); x++) {
    const px = x+0.5, py = y+0.5, u = ((px-x0)*(y2-y0)-(x2-x0)*(py-y0))/D, v = ((x1-x0)*(py-y0)-(px-x0)*(y1-y0))/D; if (u < 0 || v < 0 || u+v > 1) continue;
    const r = R[a]+(R[b]-R[a])*u+(R[c]-R[a])*v, k = y*W+x; if (r > M[k]) { M[k] = r; L[k] = (C[a*3]+C[a*3+1]+C[a*3+2])/3; }
  }
}
let holes = 0; for (let k = 0; k < M.length; k++) if (!M[k]) holes++; console.log("holes", holes);
for (let g = 0; g < 400 && holes; g++) { holes = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y*W+x; if (M[k]) continue; let s = 0, m = 0, l = 0; for (const [i,j] of [[1,0],[-1,0],[0,1],[0,-1]]) { const X = x+i, Y = y+j; if (X<0||Y<0||X>=W||Y>=H) continue; const q = Y*W+X; if (M[q] > 0) { s += M[q]; l += L[q]; m++; } } if (m) { M[k] = s/m; L[k] = l/m; } else holes++; } }
writeFileSync("M.bin", M); writeFileSync("L.bin", L);
// shaded view of the unwrapped relief, and its colour beside it
const im = Buffer.alloc(W * 2 * H * 3); let mx = 0; for (const v of M) mx = Math.max(mx, v);
for (let y = 1; y < H-1; y++) for (let x = 1; x < W-1; x++) { const k = y*W+x, gx = (M[k+1]-M[k-1])*2, gy = (M[k+W]-M[k-W])*2, s = Math.max(0, Math.min(255, 130 + (gx*0.7+gy) * 60)); for (let c = 0; c < 3; c++) { im[(y*W*2+x)*3+c] = s; im[(y*W*2+W+x)*3+c] = L[k]; } }
// a grid every 15 degrees
for (let d = -75; d <= 75; d += 15) { const x = Math.min(W-1, Math.max(0, Math.round((d+75)/150*W))); for (let y = 0; y < H; y += 1) im[(y*W*2+x)*3] = 255; }
for (let d = -75; d <= 90; d += 15) { const y = Math.min(H-1, Math.round((90-d)/170*H)); for (let x = 0; x < W; x++) im[(y*W*2+x)*3] = 255; }
writeFileSync("u.ppm", Buffer.concat([Buffer.from(`P6 ${W*2} ${H} 255\n`), im])); console.log("max r", mx);
