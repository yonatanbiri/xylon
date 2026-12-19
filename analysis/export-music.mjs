// Build the music map the page reads in sync with playback.
// Input: bands.bin/json from bands.mjs (200 Hz band RMS) + tracks.json
// Output: music.bin (6 band envelopes, uint8, 100 Hz) + music.json (kicks, sections, drops, tempo grid)
//
//   node analysis/bands.mjs ../mixV1.wav <workdir>
//   node analysis/export-music.mjs <workdir> data/tracks.json data
import fs from "node:fs";

const [, , bandsDir, tracksPath, outDir] = process.argv;
const meta = JSON.parse(fs.readFileSync(`${bandsDir}/bands.json`, "utf8"));
const raw = fs.readFileSync(`${bandsDir}/bands.bin`);
const N = meta.count, HZ = meta.hz;
const band = {};
meta.order.forEach((n, k) => (band[n] = new Float32Array(raw.buffer, raw.byteOffset + k * N * 4, N)));
const tracks = JSON.parse(fs.readFileSync(tracksPath, "utf8")).tracks;

const dB = (x) => 20 * Math.log10(x + 1e-7);
const sec = (s) => Math.round(s * HZ);
const median = (a) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) * p)]; };
const nSec = Math.floor(N / HZ);
const trackAt = (s) => { let k = 0; for (let i = 0; i < tracks.length; i++) if (s >= tracks[i].start) k = i; return k; };

// ---------- onset curves ----------
const lowPow = new Float32Array(N); for (let t = 0; t < N; t++) lowPow[t] = Math.sqrt(band.sub[t] ** 2 + band.bass[t] ** 2);
function onset(arr) { const o = new Float32Array(N); for (let t = 2; t < N; t++) o[t] = Math.max(0, dB(arr[t]) - dB(arr[t - 2])); return o; }
const oSub = onset(band.sub), oLow = onset(lowPow), oPres = onset(band.presence), oHigh = onset(band.high);
// kick onset = raw energy jump in the low end (the kick is the biggest low-frequency event; dB jumps overweight quiet hats)
const fSub = new Float32Array(N), fLow = new Float32Array(N);
for (let t = 2; t < N; t++) { fSub[t] = Math.max(0, band.sub[t] - band.sub[t - 2]); fLow[t] = Math.max(0, lowPow[t] - lowPow[t - 2]); }
const oKick = new Float32Array(N); // filled per kick run, normalised locally
const oTempo = new Float32Array(N); for (let t = 0; t < N; t++) oTempo[t] = oHigh[t] + 0.7 * oPres[t] + 0.3 * oSub[t];

// ---------- tempo per track (hats are the steadiest clock in psytrance) ----------
function acfTempo(a, b, lo = 115, hi = 160) {
  let mean = 0; for (let t = a; t < b; t++) mean += oTempo[t]; mean /= b - a;
  const lagMin = Math.floor((60 / hi) * HZ), lagMax = Math.ceil((60 / lo) * HZ); const r = {};
  let best = -Infinity, bestLag = lagMin;
  for (let L = lagMin - 1; L <= lagMax + 1; L++) {
    let acc = 0; for (let t = a; t < b - L; t++) acc += (oTempo[t] - mean) * (oTempo[t + L] - mean);
    r[L] = acc; if (L >= lagMin && L <= lagMax && acc > best) { best = acc; bestLag = L; }
  }
  const x = r[bestLag - 1], y = r[bestLag], z = r[bestLag + 1];
  const shift = (x - z) / (2 * (x - 2 * y + z) || 1);
  return (60 * HZ) / (bestLag + Math.max(-0.5, Math.min(0.5, shift)));
}
for (const tr of tracks) {
  const vals = [];
  for (let s = tr.start + 10; s + 8 < tr.start + tr.duration - 10; s += 4) vals.push(acfTempo(sec(s), sec(s + 8)));
  tr.bpm = median(vals);
}

// ---------- kick presence per second (beat-folded: kick bin vs the other three 16ths) ----------
const kickRatio = new Float32Array(nSec), lowLvl = new Float32Array(nSec);
for (let s = 0; s < nSec; s++) {
  const P = (60 * HZ) / tracks[trackAt(s)].bpm;
  const a = Math.max(0, sec(s - 1)), b = Math.min(N, sec(s + 2));
  const pS = new Float64Array(16), pL = new Float64Array(16), c = new Float64Array(16);
  let acc = 0;
  for (let t = a; t < b; t++) {
    const bin = Math.min(15, Math.floor((((t - a) % P) / P) * 16));
    pS[bin] += band.sub[t] ** 2; pL[bin] += lowPow[t] ** 2; c[bin]++;
    if (t >= sec(s) && t < sec(s + 1)) acc += lowPow[t] ** 2;
  }
  for (let i = 0; i < 16; i++) { pS[i] /= c[i] || 1; pL[i] /= c[i] || 1; }
  const at = (p, i) => p[(i + 16) % 16] + 0.5 * (p[(i + 15) % 16] + p[(i + 17) % 16]);
  const test = (p) => { let k = 0, v = -1; for (let i = 0; i < 16; i++) { const w = at(p, i); if (w > v) { v = w; k = i; } } return v / (Math.max(at(p, k + 4), at(p, k + 8), at(p, k + 12)) + 1e-12); };
  kickRatio[s] = Math.max(test(pS), test(pL));
  lowLvl[s] = dB(Math.sqrt(acc / Math.max(1, sec(s + 1) - sec(s))));
}
const kickOn = new Uint8Array(nSec);
for (let s = 0; s < nSec; s++) kickOn[s] = kickRatio[s] > 1.8 && lowLvl[s] > -36 ? 1 : 0;
for (const val of [0, 1]) { // remove runs shorter than 4 s (fills / blips)
  let i = 0;
  while (i < nSec) { let j = i; while (j < nSec && kickOn[j] === kickOn[i]) j++; if (kickOn[i] === val && j - i < 4 && i > 0 && j < nSec) kickOn.fill(1 - val, i, j); i = j; }
}

// ---------- kick events: tempo-following tracker inside kick-on runs ----------
const kicks = [];
const peakNear = (t0, rad) => { let bt = -1, bv = -1; for (let t = Math.max(2, t0 - rad); t <= Math.min(N - 1, t0 + rad); t++) if (oKick[t] > bv) { bv = oKick[t]; bt = t; } return [bt, bv]; };
let s = 0;
while (s < nSec) {
  if (!kickOn[s]) { s++; continue; }
  let e = s; while (e < nSec && kickOn[e]) e++;
  const tr = tracks[trackAt(s)];
  let P = (60 * HZ) / tr.bpm;
  const a = sec(Math.max(0, s - 0.5)), b = sec(Math.min(nSec, e + 0.5));
  { // normalise both low-end flux curves by their 95th percentile inside this run, keep the stronger
    const sS = [], sL = []; for (let t = a; t < b; t += 3) { if (fSub[t] > 0) sS.push(fSub[t]); if (fLow[t] > 0) sL.push(fLow[t]); }
    const nS = pct(sS, 0.95) || 1, nL = pct(sL, 0.95) || 1;
    for (let t = a; t < b; t++) oKick[t] = Math.max(fSub[t] / nS, fLow[t] / nL);
  }
  // anchor: phase that maximises a comb of kick onsets over the first 8 beats
  let bestPh = 0, bestScore = -1;
  for (let ph = 0; ph < P; ph++) { let sc = 0; for (let n = 0; n < 8; n++) sc += peakNear(Math.round(a + ph + n * P), 2)[1]; if (sc > bestScore) { bestScore = sc; bestPh = ph; } }
  // phase-locked beat clock: ticks stay on a steady grid, nudged toward real kick onsets
  let t = a + bestPh, missed = 0;
  while (t < b) {
    const [pt, pv] = peakNear(Math.round(t), Math.round(P * 0.1));
    if (pv > 0.25) {
      const err = pt - t; t += err * 0.4; P += err * 0.02;
      kicks.push([t / HZ, lowPow[Math.min(N - 1, Math.round(t) + 4)], 1, Math.abs(pt - t) / HZ]); missed = 0;
    } else if (pv > 0.1) {
      kicks.push([t / HZ, lowPow[Math.min(N - 1, Math.round(t) + 4)] * 0.6, 0, 1]);
    } else if (++missed > 8) break;
    t += P;
  }
  s = e;
}
// normalise kick strength globally (dB, p10..p98 -> 0..1)
const kdb = kicks.map((k) => dB(k[1]));
const k10 = pct(kdb, 0.1), k98 = pct(kdb, 0.98);
const kickList = kicks.map((k, i) => [+k[0].toFixed(3), +Math.max(0, Math.min(1, (kdb[i] - k10) / (k98 - k10))).toFixed(2)]);

// ---------- sections, drops, tension ----------
const sections = [];
for (const tr of tracks) {
  const a = Math.floor(tr.start), b = Math.min(nSec, Math.floor(tr.start + tr.duration));
  let kickSecs = 0; for (let x = a; x < b; x++) kickSecs += kickOn[x];
  const groovy = kickSecs / Math.max(1, b - a) < 0.2; // track without a steady 4/4 kick
  let x = a;
  while (x < b) {
    let y = x; while (y < b && kickOn[y] === kickOn[x]) y++;
    if (kickOn[x]) sections.push({ type: "full", start: x, end: y });
    else if (groovy) sections.push({ type: "groove", start: x, end: y });
    else if (y - x >= 8) {
      const drop = y < b || (y === b && b < nSec && kickOn[b]) ? y : null;
      if (drop !== null) {
        const buildLen = Math.min(16, Math.max(4, Math.round((y - x) * 0.45)));
        if (y - x - buildLen >= 3) sections.push({ type: "break", start: x, end: y - buildLen });
        sections.push({ type: "build", start: Math.max(x, y - buildLen), end: y, drop });
      } else sections.push({ type: "break", start: x, end: y });
    } else sections.push({ type: "fill", start: x, end: y });
    x = y;
  }
}
// merge adjacent identical
const merged = [];
for (const sct of sections) { const last = merged[merged.length - 1]; if (last && last.type === sct.type && last.end === sct.start && sct.type !== "build") last.end = sct.end; else merged.push({ ...sct }); }
const drops = merged.filter((x) => x.type === "build").map((x) => x.drop);

// ---------- band envelopes at 100 Hz, global dB normalisation ----------
const OUT_HZ = 100;
const names = ["sub", "bass", "lowmid", "mid", "presence", "high"];
const outCount = Math.floor((N / HZ) * OUT_HZ);
const body = Buffer.alloc(outCount * names.length);
const ranges = {};
names.forEach((n, k) => {
  const d = new Float32Array(outCount);
  for (let i = 0; i < outCount; i++) {
    const t0 = Math.floor((i / OUT_HZ) * HZ), t1 = Math.max(t0 + 1, Math.floor(((i + 1) / OUT_HZ) * HZ));
    let acc = 0; for (let t = t0; t < Math.min(N, t1); t++) acc += band[n][t] ** 2;
    d[i] = dB(Math.sqrt(acc / (t1 - t0)));
  }
  const sample = []; for (let i = 0; i < outCount; i += 50) if (d[i] > -80) sample.push(d[i]);
  const lo = pct(sample, 0.05), hi = pct(sample, 0.995);
  ranges[n] = [+lo.toFixed(1), +hi.toFixed(1)];
  for (let i = 0; i < outCount; i++) body[k * outCount + i] = Math.round(Math.max(0, Math.min(1, (d[i] - lo) / (hi - lo))) * 255);
});
const header = Buffer.alloc(16);
header.write("ZMU1", 0, "ascii"); header.writeUInt32LE(OUT_HZ, 4); header.writeUInt32LE(outCount, 8); header.writeUInt32LE(names.length, 12);
fs.writeFileSync(`${outDir}/music.bin`, Buffer.concat([header, body]));

const tempo = tracks.map((tr) => ({ number: tr.number, start: tr.start, bpm: +tr.bpm.toFixed(2) }));
fs.writeFileSync(`${outDir}/music.json`, JSON.stringify({
  version: 1, hz: OUT_HZ, count: outCount, bands: names, ranges, tempo,
  sections: merged, drops, kicks: kickList,
}));

// ---------- report ----------
const by = {}; for (const x of merged) by[x.type] = (by[x.type] || 0) + (x.end - x.start);
console.log(`kicks: ${kickList.length}  drops: ${drops.length}  sections: ${merged.length}`);
console.log(`seconds by section: ${JSON.stringify(by)}`);
console.log(`music.bin ${(16 + body.length) / 1e6} MB`);
// sanity: inter-kick intervals vs tempo
let good = 0, total = 0;
for (let i = 1; i < kickList.length; i++) {
  const dt = kickList[i][0] - kickList[i - 1][0]; if (dt > 1) continue;
  const bpm = tracks[trackAt(kickList[i][0])].bpm; total++; if (Math.abs(dt - 60 / bpm) < 0.02) good++;
}
console.log(`kick spacing within 20 ms of the beat: ${((good / total) * 100).toFixed(1)}% of ${total}`);
const real = kicks.filter((k) => k[2] === 1);
console.log(`clock ticks with a real kick onset under them: ${((real.length / kicks.length) * 100).toFixed(1)}%; of those, onset within 15 ms of tick: ${((real.filter((k) => k[3] < 0.015).length / real.length) * 100).toFixed(1)}%`);
