// Probe a time point: periodicity of sub/bass/presence onsets and beat-folded profiles.
import fs from "node:fs";
const [, , dir, ...times] = process.argv;
const meta = JSON.parse(fs.readFileSync(`${dir}/bands.json`, "utf8"));
const raw = fs.readFileSync(`${dir}/bands.bin`);
const N = meta.count, HZ = meta.hz;
const band = {}; meta.order.forEach((n, k) => (band[n] = new Float32Array(raw.buffer, raw.byteOffset + k * N * 4, N)));
const dB = (x) => 20 * Math.log10(x + 1e-7);
function onsetSeg(arr, a, b) { const o = []; for (let t = a; t < b; t++) o.push(Math.max(0, dB(arr[t]) - dB(arr[t - 2]))); return o; }
function acf(o, L) { const m = o.reduce((x, y) => x + y, 0) / o.length; let r0 = 0, r = 0; for (let i = 0; i < o.length; i++) r0 += (o[i] - m) ** 2; for (let i = 0; i + L < o.length; i++) r += (o[i] - m) * (o[i + L] - m); return r / (r0 || 1); }
for (const ts of times) {
  const t = Number(ts); const a = Math.round((t - 4) * HZ), b = Math.round((t + 4) * HZ);
  console.log(`\n== t=${t}s (${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, "0")})`);
  for (const name of ["sub", "bass", "presence", "high"]) {
    const o = onsetSeg(band[name], a, b);
    const peaks = [];
    for (let L = 40; L <= 220; L++) peaks.push([L, acf(o, L)]);
    peaks.sort((x, y) => y[1] - x[1]);
    const top = peaks.slice(0, 4).map(([L, r]) => `${((60 * HZ) / L).toFixed(1)}bpm:${r.toFixed(2)}`).join("  ");
    let lvl = 0; for (let i = a; i < b; i++) lvl += band[name][i] ** 2;
    console.log(`  ${name.padEnd(8)} lvl ${dB(Math.sqrt(lvl / (b - a))).toFixed(1)}dB  acf top: ${top}`);
  }
  // fold sub+bass by a candidate bpm list
  for (const bpm of [120, 140, 142, 144, 145]) {
    const P = (60 * HZ) / bpm; const ps = new Float64Array(16), pb = new Float64Array(16), c = new Float64Array(16);
    for (let i = a; i < b; i++) { const bin = Math.min(15, Math.floor((((i - a) % P) / P) * 16)); ps[bin] += band.sub[i] ** 2; pb[bin] += band.bass[i] ** 2; c[bin]++; }
    const norm = (p) => { const mx = Math.max(...p.map((v, i) => v / c[i])); return p.map((v, i) => Math.round((v / c[i] / mx) * 9)).join(""); };
    console.log(`  fold@${bpm}: sub ${norm([...ps])}  bass ${norm([...pb])}`);
  }
}
