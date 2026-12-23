// Pass 2: musical structure from band envelopes.
// Tempo per window, kick vs rolling-bass separation by beat-folding, breakdowns / builds / drops.
import fs from "node:fs";

const [, , dir, tracksPath] = process.argv;
const meta = JSON.parse(fs.readFileSync(`${dir}/bands.json`, "utf8"));
const raw = fs.readFileSync(`${dir}/bands.bin`);
const N = meta.count, HZ = meta.hz;
const band = {};
meta.order.forEach((n, k) => (band[n] = new Float32Array(raw.buffer, raw.byteOffset + k * N * 4, N)));
const tracks = JSON.parse(fs.readFileSync(tracksPath, "utf8")).tracks;

const dB = (x) => 20 * Math.log10(x + 1e-7);
const toDB = (arr) => Float32Array.from(arr, dB);
const D = {}; for (const n of meta.order) D[n] = toDB(band[n]);

// onset envelope: positive log-energy rise over ~10 ms
function onset(d) { const o = new Float32Array(N); for (let t = 2; t < N; t++) o[t] = Math.max(0, d[t] - d[t - 2]); return o; }
const oSub = onset(D.sub), oPres = onset(D.presence), oMid = onset(D.mid), oHigh = onset(D.high);
const oBeat = new Float32Array(N); for (let t = 0; t < N; t++) oBeat[t] = oHigh[t] + 0.7 * oPres[t] + 0.3 * oSub[t];

const sec = (s) => Math.round(s * HZ);
const fmt = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? `${h}:${String(m).padStart(2, "0")}` : `${m}`) + `:${String(x).padStart(2, "0")}`; };

// ---- local tempo (8 s windows, 1 s hop) via autocorrelation of oBeat, 118-165 BPM ----
const W = sec(8), H = sec(1);
const nWin = Math.floor((N - W) / H);
const winBpm = new Float32Array(nWin), winClar = new Float32Array(nWin);
const lagMin = Math.floor((60 / 160) * HZ), lagMax = Math.ceil((60 / 115) * HZ);
for (let w = 0; w < nWin; w++) {
  const s = w * H; let mean = 0;
  for (let t = s; t < s + W; t++) mean += oBeat[t]; mean /= W;
  let r0 = 0; for (let t = s; t < s + W; t++) { const v = oBeat[t] - mean; r0 += v * v; }
  let best = -1, bestLag = 0; const r = {};
  for (let L = lagMin - 1; L <= lagMax + 1; L++) {
    let acc = 0; for (let t = s; t < s + W - L; t++) acc += (oBeat[t] - mean) * (oBeat[t + L] - mean);
    r[L] = acc; if (L >= lagMin && L <= lagMax && acc > best) { best = acc; bestLag = L; }
  }
  const a = r[bestLag - 1], b = r[bestLag], c = r[bestLag + 1];
  const shift = (a - c) / (2 * (a - 2 * b + c) || 1);
  const lag = bestLag + Math.max(-0.5, Math.min(0.5, shift));
  winBpm[w] = (60 * HZ) / lag; winClar[w] = r0 > 0 ? best / r0 : 0;
}
const winAt = (tSec) => Math.max(0, Math.min(nWin - 1, Math.round(tSec - 4)));

// ---- per-track tempo: median over confident windows ----
function median(a) { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; }
for (const tr of tracks) {
  const a = tr.start + 10, b = tr.start + tr.duration - 10; const vals = [];
  for (let s = a; s < b; s++) { const w = winAt(s); if (winClar[w] > 0.12) vals.push(winBpm[w]); }
  tr.bpm = median(vals); tr.tempoConf = vals.length / Math.max(1, b - a);
}

// ---- per-second beat-folded profiles: kick vs rolling bass ----
// For each 1 s step, take a 3 s window, fold sub & bass linear energy by the local beat period into 16 bins.
const nSec = Math.floor(N / HZ);
const kickRatio = new Float32Array(nSec), bassRoll = new Float32Array(nSec), subLvl = new Float32Array(nSec),
  bassLvl = new Float32Array(nSec), fullLvl = new Float32Array(nSec), highLvl = new Float32Array(nSec),
  midLvl = new Float32Array(nSec), presLvl = new Float32Array(nSec), lowmidLvl = new Float32Array(nSec), snareDens = new Float32Array(nSec);
const trackAt = (s) => { let k = 0; for (let i = 0; i < tracks.length; i++) if (s >= tracks[i].start) k = i; return k; };
for (let s = 0; s < nSec; s++) {
  const tr = tracks[trackAt(s)];
  let bpm = winBpm[winAt(s)]; if (!(Math.abs(bpm - tr.bpm) < 3)) bpm = tr.bpm || bpm; // trust track tempo unless local agrees
  const P = (60 * HZ) / bpm;
  const a = Math.max(0, sec(s - 1)), b = Math.min(N, sec(s + 2));
  const pSub = new Float64Array(16), pSubOnly = new Float64Array(16), pBass = new Float64Array(16), cnt = new Float64Array(16);
  for (let t = a; t < b; t++) {
    const ph = ((t - a) % P) / P; const bin = Math.min(15, Math.floor(ph * 16));
    pSub[bin] += band.sub[t] ** 2 + band.bass[t] ** 2; pSubOnly[bin] += band.sub[t] ** 2; pBass[bin] += band.bass[t] ** 2; cnt[bin]++;
  }
  for (let i = 0; i < 16; i++) { pSub[i] /= cnt[i] || 1; pSubOnly[i] /= cnt[i] || 1; pBass[i] /= cnt[i] || 1; }
  // kick bin = strongest sub bin (smoothed over neighbours); compare against the other three 16th positions
  const at = (p, i) => p[(i + 16) % 16] + 0.5 * (p[(i + 15) % 16] + p[(i + 17) % 16]);
  // kick may sit in the sub (28-75 Hz) or higher (75-220 Hz) depending on the mix-down: test both, keep the stronger
  const kickTest = (p) => { let kk = 0, kv = -1; for (let i = 0; i < 16; i++) { const v = at(p, i); if (v > kv) { kv = v; kk = i; } } const others = Math.max(at(p, kk + 4), at(p, kk + 8), at(p, kk + 12)); return { k: kk, r: kv / (others + 1e-12) }; };
  const tSub = kickTest(pSubOnly), tLow = kickTest(pSub);
  const best = tSub.r >= tLow.r ? tSub : tLow;
  const k = best.k;
  kickRatio[s] = best.r;
  // rolling bass: bass energy on the three off-16ths vs the trough between them
  const offs = (at(pBass, k + 4) + at(pBass, k + 8) + at(pBass, k + 12)) / 3;
  const troughs = (at(pBass, k + 2) + at(pBass, k + 6) + at(pBass, k + 10) + at(pBass, k + 14)) / 4;
  bassRoll[s] = offs / (troughs + 1e-12);
  // levels (dB, 1 s mean of power)
  const lvl = (arr) => { let acc = 0; for (let t = sec(s); t < Math.min(N, sec(s + 1)); t++) acc += arr[t] ** 2; return dB(Math.sqrt(acc / (sec(s + 1) - sec(s)))); };
  subLvl[s] = lvl(band.sub); bassLvl[s] = lvl(band.bass); fullLvl[s] = lvl(band.full); highLvl[s] = lvl(band.high);
  midLvl[s] = lvl(band.mid); presLvl[s] = lvl(band.presence); lowmidLvl[s] = lvl(band.lowmid);
  let dens = 0; for (let t = sec(s); t < Math.min(N, sec(s + 1)); t++) if (oMid[t] > 3) dens++; snareDens[s] = dens;
}

// ---- kick-on with hysteresis + min run, per track-relative level gate ----
const kickOn = new Uint8Array(nSec);
for (let s = 0; s < nSec; s++) {
  const tr = tracks[trackAt(s)];
  const lowLvl = 10 * Math.log10(10 ** (subLvl[s] / 10) + 10 ** (bassLvl[s] / 10));
  kickOn[s] = kickRatio[s] > 1.8 && lowLvl > -36 ? 1 : 0;
}
// fill short gaps (<3 s) and drop short blips (<3 s)
function cleanRuns(arr, minLen) {
  for (const val of [0, 1]) {
    let i = 0;
    while (i < arr.length) { let j = i; while (j < arr.length && arr[j] === arr[i]) j++; if (arr[i] === val && j - i < minLen && i > 0 && j < arr.length) arr.fill(1 - val, i, j); i = j; }
  }
}
cleanRuns(kickOn, 4);

// ---- sections per track ----
const report = [];
for (const tr of tracks) {
  const a = Math.floor(tr.start), b = Math.min(nSec, Math.floor(tr.start + tr.duration));
  let kickSecs = 0, rollSecs = 0; const lv = [], hv = [];
  for (let s = a; s < b; s++) { kickSecs += kickOn[s]; if (bassRoll[s] > 1.6 && bassLvl[s] > -36) rollSecs++; lv.push(fullLvl[s]); hv.push(highLvl[s] - fullLvl[s]); }
  const breaks = [];
  let s = a;
  while (s < b) {
    if (!kickOn[s]) { let e = s; while (e < b && !kickOn[e]) e++; if (e - s >= 8) breaks.push({ from: s, to: e, len: e - s, endsWithDrop: e < b }); s = e; } else s++;
  }
  // build detection: last 16 s before each drop — high/presence slope and snare-roll density trend
  for (const br of breaks) {
    if (!br.endsWithDrop) continue;
    const w0 = Math.max(br.from, br.to - 16), w1 = br.to;
    const slope = (arr) => { const n = w1 - w0; if (n < 4) return 0; let sx = 0, sy = 0, sxy = 0, sxx = 0; for (let i = 0; i < n; i++) { const y = arr[w0 + i]; sx += i; sy += y; sxy += i * y; sxx += i * i; } return (n * sxy - sx * sy) / (n * sxx - sx * sx); };
    br.buildHighSlope = +slope(highLvl).toFixed(2); // dB per second
    br.buildSnareSlope = +slope(snareDens).toFixed(2);
    br.hasBuild = br.buildHighSlope > 0.25 || br.buildSnareSlope > 0.4;
  }
  const sorted = [...lv].sort((x, y) => x - y);
  report.push({
    n: tr.number, title: tr.title, artist: tr.artist || "", start: fmt(tr.start), dur: fmt(tr.duration),
    bpm: +tr.bpm.toFixed(1), tempoConf: +tr.tempoConf.toFixed(2),
    kickPct: Math.round((kickSecs / (b - a)) * 100), rollPct: Math.round((rollSecs / (b - a)) * 100),
    loudP10: +sorted[Math.floor(sorted.length * 0.1)].toFixed(1), loudP90: +sorted[Math.floor(sorted.length * 0.9)].toFixed(1),
    bright: +median(hv).toFixed(1),
    breaks: breaks.map((x) => ({ at: fmt(x.from), len: x.len, drop: x.endsWithDrop ? fmt(x.to) : null, build: x.hasBuild ?? null, hs: x.buildHighSlope, ss: x.buildSnareSlope })),
  });
}
fs.writeFileSync(`${dir}/structure.json`, JSON.stringify(report, null, 1));
// per-second timeline for charts / later use
fs.writeFileSync(`${dir}/timeline.json`, JSON.stringify({
  hz: 1, kickOn: [...kickOn], kickRatio: [...kickRatio].map((v) => +v.toFixed(2)), bassRoll: [...bassRoll].map((v) => +v.toFixed(2)),
  full: [...fullLvl].map((v) => +v.toFixed(1)), sub: [...subLvl].map((v) => +v.toFixed(1)), bass: [...bassLvl].map((v) => +v.toFixed(1)),
  lowmid: [...lowmidLvl].map((v) => +v.toFixed(1)), mid: [...midLvl].map((v) => +v.toFixed(1)), presence: [...presLvl].map((v) => +v.toFixed(1)),
  high: [...highLvl].map((v) => +v.toFixed(1)), snare: [...snareDens],
}));
for (const r of report) {
  console.log(`${String(r.n).padStart(2)} ${r.start.padStart(7)} ${r.dur.padStart(5)} ${String(r.bpm).padStart(6)}bpm c${r.tempoConf} kick${String(r.kickPct).padStart(3)}% roll${String(r.rollPct).padStart(3)}% loud ${r.loudP10}..${r.loudP90} bright ${r.bright}  ${r.artist} - ${r.title}`);
  for (const br of r.breaks) console.log(`      break @${br.at} ${br.len}s -> ${br.drop ? "drop @" + br.drop + (br.build ? " (build)" : "") + ` hs${br.hs} ss${br.ss}` : "(no drop in track)"}`);
}
