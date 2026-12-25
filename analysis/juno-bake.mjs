// the maps Juno's head is drawn from: r (256 x 384, 16 bit, in 1/256 mm), its slopes and hollows, and the paint
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const rb = readFileSync("M.bin"); const M = new Float32Array(rb.buffer.slice(rb.byteOffset, rb.byteOffset + rb.length));
const W = 1024, H = 1536, T = 75, RAD = Math.PI / 180, clamp = (x) => Math.max(0, Math.min(1, x)), sm = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const phi = (y) => 90 - ((y + 0.5) / H) * 170, th = (x) => ((x + 0.5) / W) * 2 * T - T;
// a curve through points (x falls or rises, y looked up), smooth
const curve = (P) => (x) => { const p = P[0][0] > P[P.length - 1][0] ? [...P].reverse() : P; if (x <= p[0][0]) return p[0][1]; if (x >= p[p.length - 1][0]) return p[p.length - 1][1]; let i = 0; while (x > p[i + 1][0]) i++; const t = (x - p[i][0]) / (p[i + 1][0] - p[i][0]), a = p[Math.max(0, i - 1)][1], b = p[i][1], c = p[i + 1][1], d = p[Math.min(p.length - 1, i + 2)][1]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
const hairline = curve([[514, 514], [470, 496], [420, 489], [350, 505], [300, 535], [250, 566], [200, 602], [150, 655], [100, 725], [60, 778], [0, 800]]);
const C = 514; // the middle of the face
const left = (x) => (x > C ? 2 * C - x : x); // the undamaged side, mirrored
let A = new Float32Array(W * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const lx = left(x), a = M[y * W + Math.max(0, Math.round(lx))]; A[y * W + x] = a; }
// the stone's scratches out of the face: a median, then a breath of smoothing; the hair keeps its carving
const hair = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) hair[y * W + x] = sm(3, -3, y - hairline(left(x)));
const med = A.slice(), buf = new Float32Array(81);
for (let y = 4; y < 1440; y++) for (let x = 4; x < W - 4; x++) { if (hair[y * W + x] > 0.99) continue; let n = 0; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) buf[n++] = A[(y + j) * W + x + i]; buf.sort(); med[y * W + x] = buf[40]; }
const blur = (S, r) => { const g = [], out = new Float32Array(S.length), t = new Float32Array(S.length); let s = 0; for (let i = -Math.ceil(r * 3); i <= Math.ceil(r * 3); i++) { const v = Math.exp(-i * i / (2 * r * r)); g.push([i, v]); s += v; } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let q = 0; for (const [i, v] of g) q += v * S[y * W + Math.max(0, Math.min(W - 1, x + i))]; t[y * W + x] = q / s; } for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let q = 0; for (const [i, v] of g) q += v * t[Math.max(0, Math.min(H - 1, y + i)) * W + x]; out[y * W + x] = q / s; } return out; };
// the cracks across the cheeks and chin, wider than the scratches: filled from both sides
for (let pass = 0; pass < 2; pass++) { const from = med.slice(); for (let y = 12; y < 1420; y++) for (let x = 12; x < W - 12; x++) { const lx = left(x); const plain = sm(300, 270, lx) * sm(830, 850, y) + sm(400, 380, lx) * sm(1060, 1080, y) + sm(1125, 1140, y) + sm(228, 210, lx) * sm(700, 720, y) + sm(655, 645, y) * sm(200, 210, lx); if (plain < 0.02 || hair[y * W + x] > 0.5) continue; let n = 0; for (let j = -12; j <= 12; j += 3) for (let i = -12; i <= 12; i += 3) buf[n++] = from[(y + j) * W + x + i]; buf.sort(); const k = y * W + x; med[k] += (buf[40] - med[k]) * Math.min(1, plain); } }
// the urna: its broken setting filled, a low round boss in its place
{ const at = (x, y) => med[y * W + x]; for (let y = 588; y < 710; y++) { const w = Math.sqrt(Math.max(0, 1 - ((y - 648) / 60) ** 2)) * 52; if (w < 1) continue; const a = Math.round(C - w), b = Math.round(C + w), ra = at(a - 3, y), rb = at(b + 3, y); for (let x = a; x <= b; x++) { const d = Math.hypot(x - C, (y - 648) * 0.95) / 34; med[y * W + x] = ra + (rb - ra) * (x - a) / (b - a) + 0.9 * Math.sin((x - a) / (b - a) * Math.PI) * 0.6 + (d < 1 ? 2.0 * Math.sqrt(1 - d * d) : 0); } } }
const soft = blur(med, 1.8), fine = blur(A, 0.7);
const N = new Float32Array(W * H);
for (let y = 0; y < H; y++) { const p = phi(y), neckR = 40, ny = neckR * Math.tan(p * RAD);
  const fold = p < -40 ? 2.2 * Math.pow(Math.abs(Math.sin((ny + 52) / 26 * Math.PI)), 0.6) : 0, neck = (neckR + fold) / Math.cos(Math.max(-80, p) * RAD);
  for (let x = 0; x < W; x++) { const k = y * W + x, lx = left(x); let r = soft[k] + (fine[k] - soft[k]) * hair[k];
    // it falls away behind, where the other faces take over
    r *= 1 - 0.13 * sm(46, 74, Math.abs(th(lx)));
    if (p < -38) { r *= 1 - 0.4 * sm(-57, -66, p); const t = 1.4, m = Math.max(r, neck); r = m + t * Math.log(Math.exp((r - m) / t) + Math.exp((neck - m) / t)); }
    N[k] = r; } }
// the very top closes evenly
for (let y = 0; y < 90; y++) { let s = 0; for (let x = 0; x < W; x++) s += N[y * W + x] / W; const w = sm(88, 20, y); for (let x = 0; x < W; x++) N[y * W + x] += (s - N[y * W + x]) * w; }
const wide = blur(N, 12), dT = 2 * T * RAD / W, dP = -170 * RAD / H, enc = (s) => Math.round(127.5 + 127.5 * Math.sign(s) * Math.sqrt(Math.abs(s) / (1 + Math.abs(s)))); // finest where the skin is nearly flat, for clean reflections
const rel = Buffer.alloc(W * H * 3), paint = Buffer.alloc(W * H * 3);
const brow = curve([[487, 706], [470, 684], [445, 668], [415, 661], [370, 663], [325, 682], [285, 712], [250, 752]]);
const lash = curve([[446, 797], [425, 782], [395, 773], [365, 771], [330, 779], [300, 793], [276, 812]]), low = curve([[446, 798], [420, 806], [380, 809], [340, 807], [300, 800], [276, 812]]);
const cut = curve([[514, 1043], [492, 1037], [470, 1038], [440, 1053], [402, 1064]]), top = curve([[514, 1008], [494, 1000], [470, 1006], [430, 1036], [402, 1062]]), bot = curve([[514, 1104], [470, 1102], [440, 1090], [415, 1072], [402, 1064]]);
const band = (d, w) => sm(w + 1.2, w - 1.2, Math.abs(d));
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x, l = Math.max(0, x - 1), r = Math.min(W - 1, x + 1), u = Math.max(0, y - 1), d = Math.min(H - 1, y + 1), cp = Math.max(0.05, Math.cos(phi(y) * RAD));
  const st = (N[y * W + r] - N[y * W + l]) / ((r - l) * dT) / N[k] / cp, sp = (N[d * W + x] - N[u * W + x]) / ((d - u) * dP) / N[k];
  rel[k * 3] = enc(st * (hair[k] > 0.5 ? sm(0, 9, Math.abs(x - C)) : 1)); rel[k * 3 + 1] = enc(sp); rel[k * 3 + 2] = Math.round(255 * clamp(0.5 + (N[k] - wide[k]) / 7));
  const lx = left(x); let ink = 0, red = 0;
  if (lx > 246 && lx < 489) ink = Math.max(ink, band(y - brow(lx), 5.2 * sm(246, 330, lx) * (0.55 + 0.45 * sm(489, 440, lx)) + 0.4));
  if (lx > 272 && lx < 450) { ink = Math.max(ink, band(y - lash(lx) - 1, 3.4)); if (y > lash(lx) && y < low(lx)) red = 1; ink = Math.max(ink, 0.6 * band(y - low(lx), 1.2)); }
  if (lx > 402 && y > top(lx) && y < bot(lx)) red = 1; if (lx > 396 && y > 950) ink = Math.max(ink, band(y - cut(lx), 2.6 * sm(396, 420, lx)));
  paint[k * 3] = Math.round(255 * hair[k]); paint[k * 3 + 1] = red * 255; paint[k * 3 + 2] = Math.round(255 * ink); }
const w2 = 256, h2 = 384, R = new Uint16Array(w2 * h2); for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { let s = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) s += N[(y * 4 + j) * W + x * 4 + i]; R[y * w2 + x] = Math.round(s / 16 * 256); }
writeFileSync(out + "/relief.bin", Buffer.from(R.buffer));
writeFileSync("rel.ppm", Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), rel])); writeFileSync("paint.ppm", Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), paint]));
