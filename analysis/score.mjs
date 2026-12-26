// A track's score: every note and hit in it, by the 24 channels of the live spectrum (src/core/spectrum.js), so a
// look can play them on the very frame they sound instead of guessing them from the analyser.
//   node analysis/score.mjs "../mixtape V3.wav" <from s> <to s> <out.bin> [steps a second, 250]
// out.bin: 4 bytes a note, in order of time: Uint16 time since <from> in those steps (4 ms ones reach 262 s: a longer track
// takes 200 a second, which reaches 327, and its scene sets state.per to the same), Uint8 channel, Uint8 strength.
import fs from "node:fs";
const [, , wav, from_, to_, out, per_] = process.argv, per = +(per_ || 250), from = +from_, to = +to_, fd = fs.openSync(wav, "r"), head = Buffer.alloc(4096); fs.readSync(fd, head, 0, 4096, 0);
let off = 12, sr = 0, data = 0; while (off < 4088) { const id = head.toString("ascii", off, off + 4), len = head.readUInt32LE(off + 4); if (id === "fmt ") { sr = head.readUInt32LE(off + 12); if (head.readUInt16LE(off + 22) !== 16 || head.readUInt16LE(off + 10) !== 2) throw new Error("expects 16-bit stereo"); } if (id === "data") { data = off + 8; break; } off += 8 + len + (len & 1); }
const HOP = Math.round(sr * 0.004), pad = 4096, n = Math.ceil((to - from) * sr) + 2 * pad, raw = Buffer.alloc(n * 4); fs.readSync(fd, raw, 0, raw.length, data + (Math.round(from * sr) - pad) * 4);
const x = new Float32Array(n); for (let i = 0; i < n; i += 1) x[i] = (raw.readInt16LE(i * 4) + raw.readInt16LE(i * 4 + 2)) / 65536;
const edges = Array.from({ length: 25 }, (_, i) => Math.exp(Math.log(28) + (Math.log(16000) - Math.log(28)) * (i / 24))), frames = Math.floor((to - from) * 250);
function fft(re, im) { const N = re.length; for (let i = 1, j = 0; i < N; i += 1) { let b = N >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let L = 2; L <= N; L <<= 1) { const a = (-2 * Math.PI) / L, cw = Math.cos(a), sw = Math.sin(a); for (let i = 0; i < N; i += L) { let c = 1, s = 0; for (let k = 0; k < L / 2; k += 1) { const p = i + k, q = p + L / 2, r = re[q] * c - im[q] * s, m = re[q] * s + im[q] * c; re[q] = re[p] - r; im[q] = im[p] - m; re[p] += r; im[p] += m; const t = c * cw - s * sw; s = c * sw + s * cw; c = t; } } } }
// low channels need a long look to tell them apart, high ones a short one to catch the moment
const E = Array.from({ length: 24 }, () => new Float32Array(frames));
for (const [N, b0, b1] of [[4096, 0, 6], [2048, 6, 11], [1024, 11, 24]]) { const re = new Float32Array(N), im = new Float32Array(N), win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * (i + 0.5)) / N));
  for (let f = 0; f < frames; f += 1) { const c = pad + f * HOP * 1 + Math.round(f * (sr * 0.004 - HOP)) - N / 2; for (let i = 0; i < N; i += 1) { re[i] = x[c + i] * win[i]; im[i] = 0; } fft(re, im); for (let b = b0; b < b1; b += 1) { const i0 = Math.max(1, Math.round((edges[b] / sr) * N)), i1 = Math.max(i0 + 1, Math.round((edges[b + 1] / sr) * N)); let e = 0; for (let i = i0; i < i1; i += 1) e += re[i] * re[i] + im[i] * im[i]; E[b][f] = 10 * Math.log10(e / N + 1e-7); } } }
const kicks = JSON.parse(fs.readFileSync(new URL("../data/music.json", import.meta.url))).kicks.map((k) => k[0] - from).filter((t) => t > 0 && t < to - from), notes = [], report = [];
for (let b = 0; b < 24; b += 1) {
  const e = E[b], lag = b < 6 ? 9 : b < 11 ? 6 : 4, top = Float32Array.from(e).sort()[Math.floor(frames * 0.97)], flux = new Float32Array(frames);
  for (let f = lag; f < frames; f += 1) { let was = -99; for (let k = lag; k < lag + 3; k += 1) was = Math.max(was, e[f - k] ?? -99); flux[f] = Math.max(0, Math.min(e[f], top) - Math.max(was, top - 30)); }
  const strong = Float32Array.from(flux).sort()[Math.floor(frames * 0.985)] || 1; let last = -99;
  // the moment itself: the middle of the rise is the attack, seen by a window centred on it
  const found = []; for (let f = 2; f < frames - 2; f += 1) { const v = flux[f]; if (v < 0.3 * strong || v < 2.2 || v < flux[f - 1] || v < flux[f + 1] || v < flux[f - 2] || v < flux[f + 2]) continue; let mean = 0; for (let k = -40; k <= 40; k += 1) mean += flux[Math.max(0, Math.min(frames - 1, f + k))] / 81; if (v < 1.7 * mean) continue; const loud = Math.max(0, Math.min(1, (e[Math.min(frames - 1, f + 2)] - top + 26) / 26)), s = Math.min(1, v / (strong * 1.15)) * (0.35 + 0.65 * loud); if (f - last < 17) { if (found.length && s > found[found.length - 1][1]) { found[found.length - 1] = [f - lag / 2, s]; last = f; } continue; } found.push([f - lag / 2, s]); last = f; }
  // where it stands against the kick map, which is exact: the channel's own delay, taken off
  const near = found.map(([f]) => { const t = f * 0.004; let d = 9; for (const k of kicks) if (Math.abs(t - k) < Math.abs(d)) d = t - k; return d; }).filter((d) => Math.abs(d) < 0.045).sort((p, q) => p - q), late = b > 3 && b < 7 ? 0.015 : near.length > 40 ? near[near.length >> 1] : 0; // (4 to 6 carry the bass line, which runs between the kicks)
  for (const [f, s] of found) notes.push([Math.max(0, f * 0.004 - late), b, s]); report.push(`${b}: ${found.length}, ${((near[near.length >> 1] || 0) * 1000).toFixed(0)} ms`);
}
notes.sort((a, b) => a[0] - b[0]); const B = Buffer.alloc(notes.length * 4); notes.forEach(([t, b, s], i) => { const at = Math.round(t * per); if (at > 65535) throw new Error("too long for this many steps a second"); B.writeUInt16LE(at, i * 4); B[i * 4 + 2] = b; B[i * 4 + 3] = Math.round(s * 255); }); fs.writeFileSync(out, B);
console.log(`${notes.length} notes, ${(notes.length / (to - from)).toFixed(1)} a second, ${kicks.length} kicks\nchannel: notes, middle distance from the kick\n${report.join("\n")}`);
