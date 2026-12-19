// Pass 1: stream the mix WAV and compute band RMS envelopes at ~200 Hz.
// Output: bands.bin (Float32 per band, interleaved by band blocks) + bands.json meta.
import fs from "node:fs";

const [, , wavPath, outDir] = process.argv;
const fd = fs.openSync(wavPath, "r");

// --- parse WAV header ---
const head = Buffer.alloc(4096);
fs.readSync(fd, head, 0, 4096, 0);
if (head.toString("ascii", 0, 4) !== "RIFF" || head.toString("ascii", 8, 12) !== "WAVE") throw new Error("not wav");
let off = 12, fmt = null, dataOff = 0, dataLen = 0;
while (off < 4096 - 8) {
  const id = head.toString("ascii", off, off + 4);
  const len = head.readUInt32LE(off + 4);
  if (id === "fmt ") fmt = { ch: head.readUInt16LE(off + 10), sr: head.readUInt32LE(off + 12), bits: head.readUInt16LE(off + 22) };
  if (id === "data") { dataOff = off + 8; dataLen = len; break; }
  off += 8 + len + (len & 1);
}
if (!fmt || fmt.bits !== 16 || fmt.ch !== 2) throw new Error("expect 16-bit stereo, got " + JSON.stringify(fmt));
const SR = fmt.sr;
const HOP = 220; // ~200.45 Hz frames
const totalFrames = Math.floor(dataLen / 4);
const nHops = Math.floor(totalFrames / HOP);

// --- RBJ biquads ---
function biquad(type, f0, q = Math.SQRT1_2) {
  const w = (2 * Math.PI * f0) / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q);
  let b0, b1, b2, a0, a1, a2;
  if (type === "lp") { b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; }
  else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; }
  a0 = 1 + al; a1 = -2 * c; a2 = 1 - al;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0, z1: 0, z2: 0 };
}
function run(f, x) { // transposed direct form II
  const y = f.b0 * x + f.z1;
  f.z1 = f.b1 * x - f.a1 * y + f.z2;
  f.z2 = f.b2 * x - f.a2 * y;
  return y;
}
// Bands chosen for psytrance: sub/kick body, bass line, low-mid (pads/acid body),
// mid (leads, acid squelch, snare body), presence (kick click, lead bite), high (hats, rides, noise sweeps)
const chains = {
  sub:      [biquad("hp", 28), biquad("lp", 75), biquad("lp", 75)],
  bass:     [biquad("hp", 75), biquad("hp", 75), biquad("lp", 220), biquad("lp", 220)],
  lowmid:   [biquad("hp", 220), biquad("lp", 900)],
  mid:      [biquad("hp", 900), biquad("lp", 3500)],
  presence: [biquad("hp", 3500), biquad("lp", 7500)],
  high:     [biquad("hp", 7500), biquad("hp", 7500)],
};
const names = Object.keys(chains);
const out = {}; names.forEach((n) => (out[n] = new Float32Array(nHops)));
out.full = new Float32Array(nHops);
const acc = {}; [...names, "full"].forEach((n) => (acc[n] = 0));

const CHUNK = 1 << 22; // 4 MiB
const buf = Buffer.alloc(CHUNK);
let pos = 0, hopIdx = 0, inHop = 0;
const t0 = Date.now();
while (pos < totalFrames * 4 && hopIdx < nHops) {
  const want = Math.min(CHUNK, totalFrames * 4 - pos);
  const got = fs.readSync(fd, buf, 0, want, dataOff + pos);
  if (got <= 0) break;
  pos += got;
  for (let i = 0; i + 3 < got; i += 4) {
    const x = (buf.readInt16LE(i) + buf.readInt16LE(i + 2)) / 65536; // mono, [-1,1]
    acc.full += x * x;
    for (let k = 0; k < names.length; k++) {
      const ch = chains[names[k]];
      let y = x;
      for (let j = 0; j < ch.length; j++) y = run(ch[j], y);
      acc[names[k]] += y * y;
    }
    if (++inHop === HOP) {
      if (hopIdx < nHops) {
        for (const n of [...names, "full"]) { out[n][hopIdx] = Math.sqrt(acc[n] / HOP); acc[n] = 0; }
      }
      hopIdx++; inHop = 0;
    }
  }
  if ((pos / CHUNK) % 32 === 0) process.stderr.write(`${((pos / (totalFrames * 4)) * 100).toFixed(0)}% `);
}
fs.closeSync(fd);
const order = [...names, "full"];
const blob = Buffer.alloc(nHops * 4 * order.length);
order.forEach((n, k) => Buffer.from(out[n].buffer).copy(blob, k * nHops * 4));
fs.writeFileSync(`${outDir}/bands.bin`, blob);
fs.writeFileSync(`${outDir}/bands.json`, JSON.stringify({ sr: SR, hop: HOP, hz: SR / HOP, count: nHops, order, duration: totalFrames / SR }, null, 1));
console.error(`\ndone ${nHops} hops in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
