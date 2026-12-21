// Re-time the music map's kicks against the sound itself.
// export-music.mjs finds where the kick plays and roughly when; its beat clock follows the kick
// at 5 ms resolution and adapts its tempo from one kick to the next, so in some stretches it wanders
// up to 150 ms off the real kicks and comes back. Here every run of kicks is tracked again at 2 ms
// resolution with a dynamic-programming beat tracker (Ellis 2007): the kick sequence that best
// sits on real low-end attacks while keeping a steady pulse. Kick strengths are carried over
// from the old map.
//
//   node analysis/kicks.mjs ../mixV1.wav data/music.json [--write]
import { openSync, readSync, fstatSync, readFileSync, writeFileSync } from "node:fs";

const [wavPath, mapPath, flag] = process.argv.slice(2);
const write = flag === "--write";

// ---------- read the wav and make 2 ms envelopes: low end (< 120 Hz) ----------
const fd = openSync(wavPath, "r");
const head = Buffer.alloc(4096);
readSync(fd, head, 0, 4096, 0);
let pos = 12;
let ch = 2;
let rate = 44100;
let bits = 16;
let dataStart = 0;
let dataLen = 0;
while (pos < 4088) {
  const id = head.toString("ascii", pos, pos + 4);
  const len = head.readUInt32LE(pos + 4);
  if (id === "fmt ") {
    ch = head.readUInt16LE(pos + 10);
    rate = head.readUInt32LE(pos + 12);
    bits = head.readUInt16LE(pos + 22);
  }
  if (id === "data") {
    dataStart = pos + 8;
    dataLen = Math.min(len, fstatSync(fd).size - dataStart);
    break;
  }
  pos += 8 + len + (len & 1);
}
if (bits !== 16) throw new Error("16-bit wav only");
const HOP = Math.round(rate * 0.002);
const ER = rate / HOP; // envelope frames a second
const lowpass = (fc) => {
  const w = (2 * Math.PI * fc) / rate;
  const al = Math.sin(w) / (2 * Math.SQRT1_2);
  const c = Math.cos(w);
  const a0 = 1 + al;
  return { b0: (1 - c) / 2 / a0, b1: (1 - c) / a0, b2: (1 - c) / 2 / a0, a1: (-2 * c) / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
};
const run = (f, x) => {
  const y = f.b0 * x + f.b1 * f.x1 + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2;
  f.x2 = f.x1;
  f.x1 = x;
  f.y2 = f.y1;
  f.y1 = y;
  return y;
};
// the kick is the biggest event of the low end: its body in the sub (28-75 Hz) and its pitch sweep
// in the bass band (75-220 Hz), the bands the map's envelopes use
const highpass = (fc) => {
  const w = (2 * Math.PI * fc) / rate;
  const al = Math.sin(w) / (2 * Math.SQRT1_2);
  const c = Math.cos(w);
  const a0 = 1 + al;
  return { b0: (1 + c) / 2 / a0, b1: -(1 + c) / a0, b2: (1 + c) / 2 / a0, a1: (-2 * c) / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
};
const BANDS = [
  { chain: [highpass(28), lowpass(75), lowpass(75)], w: 1 },
  { chain: [highpass(75), highpass(75), lowpass(220), lowpass(220)], w: 1 },
];
const filters = BANDS.map((bd) => bd.chain);
const frames = Math.floor(dataLen / (2 * ch));
const N = Math.floor(frames / HOP);
const NB = BANDS.length;
const energy = BANDS.map(() => new Float32Array(N));
{
  const CH = 1 << 22;
  const buf = Buffer.alloc(CH * 2 * ch);
  const acc = new Float64Array(NB);
  let done = 0;
  let cnt = 0;
  let k = 0;
  while (done < frames) {
    const want = Math.min(CH, frames - done);
    readSync(fd, buf, 0, want * 2 * ch, dataStart + done * 2 * ch);
    for (let i = 0; i < want; i++) {
      let s = 0;
      for (let c = 0; c < ch; c++) s += buf.readInt16LE((i * ch + c) * 2);
      const x = s / (ch * 32768);
      for (let q = 0; q < NB; q++) {
        let y = x;
        for (const f of filters[q]) y = run(f, y);
        acc[q] += y * y;
      }
      if (++cnt === HOP) {
        if (k < N) {
          for (let q = 0; q < NB; q++) energy[q][k] = acc[q] / HOP;
        }
        k++;
        acc.fill(0);
        cnt = 0;
      }
    }
    done += want;
  }
}

// the low end's level over the last 12 ms (a 2 ms slice ripples with a 50 Hz wave); the attack is
// its rise over 6 ms, in plain amplitude: a rise in dB favours the bass notes that start out of the
// silent gap before each kick over the kick itself, which lands on a louder floor
const WIN = 6;
const attack = new Float32Array(N);
{
  const lvl = new Float32Array(N);
  let e = 0;
  for (let i = 0; i < N; i++) {
    let sum = 0;
    let prev = 0;
    for (let q = 0; q < NB; q++) {
      sum += BANDS[q].w * energy[q][i];
      if (i >= WIN) prev += BANDS[q].w * energy[q][i - WIN];
    }
    e += sum - prev;
    lvl[i] = Math.sqrt(Math.max(0, e / WIN));
  }
  for (let i = 3; i < N; i++) attack[i] = Math.max(0, lvl[i] - lvl[i - 3]);
}

// ---------- runs of kicks in the old map ----------
const map = JSON.parse(readFileSync(mapPath, "utf8"));
const old = map.kicks.map((k) => k[0]);
const oldS = map.kicks.map((k) => k[1]);
const runs = [];
{
  let a = 0;
  for (let i = 1; i <= old.length; i++) {
    const gap = i < old.length ? old[i] - old[i - 1] : Infinity;
    const local = i >= 2 ? old[i - 1] - old[i - 2] : gap;
    if (gap > 1.6 * Math.min(local, 0.6) || i === old.length) {
      runs.push([a, i - 1]);
      a = i;
    }
  }
}

// ---------- track each run again ----------
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};
const fresh = [];
const ALPHA = 900; // how firmly the pulse holds its tempo
for (const [a, b] of runs) {
  if (b - a < 3) {
    for (let i = a; i <= b; i++) fresh.push([old[i], oldS[i]]);
    continue;
  }
  const ivs = [];
  for (let i = a + 1; i <= b; i++) ivs.push(old[i] - old[i - 1]);
  const P = median(ivs) * ER;
  const s0 = Math.max(2, Math.floor(old[a] * ER - 0.45 * P));
  const s1 = Math.min(N - 1, Math.ceil(old[b] * ER + 0.45 * P));
  const L = s1 - s0 + 1;
  // onset strength, normalised in this run
  const O = new Float32Array(L);
  let mean = 0;
  for (let i = 0; i < L; i++) mean += attack[s0 + i];
  mean /= L;
  let sd = 0;
  for (let i = 0; i < L; i++) sd += (attack[s0 + i] - mean) ** 2;
  sd = Math.sqrt(sd / L) || 1;
  for (let i = 0; i < L; i++) O[i] = (attack[s0 + i] - mean) / sd;
  const C = new Float64Array(L);
  const from = new Int32Array(L).fill(-1);
  const lo = Math.round(P * 0.88);
  const hi = Math.round(P * 1.12);
  for (let t = 0; t < L; t++) {
    let best = 0;
    let arg = -1;
    for (let tau = t - hi; tau <= t - lo; tau++) {
      if (tau < 0) continue;
      const pen = Math.log((t - tau) / P);
      const v = C[tau] - ALPHA * pen * pen;
      if (arg < 0 || v > best) {
        best = v;
        arg = tau;
      }
    }
    if (arg >= 0 && best > 0) {
      C[t] = O[t] + best;
      from[t] = arg;
    } else C[t] = O[t];
  }
  // end on the best-scoring beat near the end of the run, then walk back
  let end = L - 1;
  for (let t = Math.max(0, L - Math.ceil(P)); t < L; t++) if (C[t] > C[end]) end = t;
  const beats = [];
  for (let t = end; t >= 0; t = from[t]) beats.push(t);
  beats.reverse();
  // keep the stretch of beats the old map had (the tracker may run one beat past either end)
  const first = old[a] - 0.5 * (P / ER);
  const last = old[b] + 0.5 * (P / ER);
  for (const t of beats) {
    const sec = (s0 + t) / ER;
    if (sec < first || sec > last) continue;
    // strength from the nearest old kick
    let j = a;
    while (j < b && Math.abs(old[j + 1] - sec) < Math.abs(old[j] - sec)) j++;
    fresh.push([sec, oldS[j]]);
  }
}
fresh.sort((x, y) => x[0] - y[0]);

// ---------- choose, stretch by stretch, between the old kicks and the re-tracked ones ----------
// The old map has the right kick almost everywhere (where a bass note or the off-beat hat rivals the
// kick, its anchoring chose well), but its clock wanders in places and sits in the gaps between
// kicks. Keep the old kicks wherever they sit on attacks as solid as the re-tracked ones; take the
// re-tracked kicks only where the old ones have clearly drifted off (half the attack or less).
const evidence = (t) => {
  const c = Math.round(t * ER);
  let m = 0;
  for (let j = c - 4; j <= c + 4; j++) m = Math.max(m, attack[j] || 0);
  return m;
};
const WINDOW = 8;
const merged = [];
const replaced = [];
let shifts = [];
{
  let io = 0;
  let inw = 0;
  const end = Math.max(old[old.length - 1], fresh.length ? fresh[fresh.length - 1][0] : 0) + WINDOW;
  for (let w0 = 0; w0 < end; w0 += WINDOW) {
    const oIn = [];
    while (io < old.length && old[io] < w0 + WINDOW) oIn.push(io++);
    const nIn = [];
    while (inw < fresh.length && fresh[inw][0] < w0 + WINDOW) nIn.push(fresh[inw++]);
    if (!oIn.length && !nIn.length) continue;
    const mO = oIn.length ? oIn.reduce((acc, i) => acc + evidence(old[i]), 0) / oIn.length : 0;
    const mN = nIn.length ? nIn.reduce((acc, k) => acc + evidence(k[0]), 0) / nIn.length : 0;
    if (nIn.length >= 0.75 * oIn.length && mN > 2 * mO) {
      replaced.push(w0);
      for (const k of nIn) merged.push({ t: k[0], s: k[1], from: "new" });
    } else {
      for (const i of oIn) {
        // settle each old kick on the attack peak within 12 ms (it was placed at 5 ms resolution)
        const c = Math.round(old[i] * ER);
        let best = attack[c] || 0;
        let arg = c;
        for (let j = c - 6; j <= c + 6; j++) if ((attack[j] || 0) > best * 1.15) { best = attack[j]; arg = j; }
        const t = arg / ER;
        shifts.push(old[i] - t);
        merged.push({ t, s: oldS[i], from: "old" });
      }
    }
  }
}
merged.sort((x, y) => x.t - y.t);
// where a re-tracked stretch meets a kept one, drop the weaker of two kicks closer than half a beat
for (let i = 1; i < merged.length; i++) {
  const gap = merged[i].t - merged[i - 1].t;
  if (gap < 0.2) {
    const drop = evidence(merged[i].t) > evidence(merged[i - 1].t) ? i - 1 : i;
    merged.splice(drop, 1);
    i--;
  }
}
// keep the old timing reference: undo the median settling shift, so the sync calibrated against the
// old kicks stays as it was
const bias = shifts.length > 100 ? median(shifts) : 0;
for (const k of merged) k.t += bias;
const diffs = shifts;

// ---------- report ----------
const offs = [];
{
  let j = 0;
  for (const { t } of merged) {
    while (j < old.length - 1 && Math.abs(old[j + 1] - t) < Math.abs(old[j] - t)) j++;
    offs.push(Math.abs(old[j] - t));
  }
}
const pctOver = (ms) => ((100 * offs.filter((d) => d > ms / 1000).length) / offs.length).toFixed(1);
console.log(`runs ${runs.length}, kicks old ${old.length} -> new ${merged.length}; timing reference kept (median settle ${(bias * 1000).toFixed(1)} ms over ${diffs.length} kept kicks)`);
console.log(`re-tracked stretches (${WINDOW} s): ${replaced.length} of ${Math.ceil(old[old.length - 1] / WINDOW)}: ${replaced.map((w) => `${Math.floor(w / 60)}:${String(w % 60).padStart(2, "0")}`).join(" ")}`);
console.log(`moved: > 10 ms ${pctOver(10)}%, > 25 ms ${pctOver(25)}%, > 50 ms ${pctOver(50)}%, > 100 ms ${pctOver(100)}%`);
// how well each set sits on attacks: share of kicks with a real attack within 6 ms
const onAttack = (list) => {
  let hit = 0;
  for (const t of list) {
    const c = Math.round((t - bias) * ER);
    let m = 0;
    for (let j = c - 3; j <= c + 3; j++) m = Math.max(m, attack[j] || 0);
    let ref = 0;
    for (let j = c - 60; j <= c + 60; j++) ref = Math.max(ref, attack[j] || 0);
    if (m >= 0.6 * ref) hit++;
  }
  return ((100 * hit) / list.length).toFixed(1);
};
console.log(`kicks on the strongest nearby attack: old ${onAttack(old)}%, re-tracked ${onAttack(fresh.map((k) => k[0]))}%, chosen ${onAttack(merged.map((k) => k.t))}%`);

if (write) {
  map.kicks = merged.map(({ t, s }) => [+t.toFixed(3), s]);
  writeFileSync(mapPath, JSON.stringify(map));
  console.log(`wrote ${mapPath}`);
}
