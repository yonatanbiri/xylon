// bakes Holy Men's chrome man from MakeHuman's base body (Cbust, see data/holy/CREDITS.txt) into data/holy/man.bin:
//   node analysis/holy-man-bake.mjs <folder with the MakeHuman files> <compiled holy-ao> data/holy <studio.hdr>
// The body is made young and muscular, cut at the hips, and put in the sleeve's pose (arms out and drawn
// back, fists closed, head thrown back) with every joint where it is on the sleeve; then its muscles are
// carved deeper and it is smoothed (Catmull-Clark). The bones keep identity rotations in that pose.
// man.bin: uint32 length of the JSON, the JSON {nv, ni, bones: [{name, parent, pos}]} padded to 4, then
// float pos[3nv]; int16 nrm[3nv] (padded to 4); uint8 joints[4nv], weights[4nv], ao[nv] (padded); uint16 idx[ni]
import { readFileSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { join } from "node:path";

const [src, aoBin, out] = process.argv.slice(2);
const read = (f) => readFileSync(join(src, f), "utf8");

// the look's camera: 7.4 back, 40 degrees; the sleeve (600 square) fills the height. A sleeve pixel at depth z:
const PX = (7.4 * Math.tan((20 * Math.PI) / 180)) / 300;
const at = (x, y, z) => [(x - 300) * PX * ((7.4 - z) / 7.4), (300 - y) * PX * ((7.4 - z) / 7.4), z];

// --- vectors
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => mul(a, 1 / (len(a) || 1));
const mv = (m, v) => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
const tr = (m) => [0, 1, 2].map((i) => [m[0][i], m[1][i], m[2][i]]);
const mm = (a, b) => { const t = tr(b); return a.map((r) => t.map((c) => dot(r, c))); };
const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const rot = (axis, deg) => {
  const [x, y, z] = unit(axis), t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t), k = 1 - c;
  return [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]];
};
const between = (a, b) => { const c = cross(unit(a), unit(b)); return len(c) < 1e-6 ? I3 : rot(c, (Math.atan2(len(c), dot(unit(a), unit(b))) * 180) / Math.PI); };
const frame = (u, f) => { const a = unit(u), n = unit(cross(u, f)); return tr([a, n, cross(a, n)]); };

// --- the body
const V = [], faces = [];
let group = "";
for (const l of read("base.obj").split("\n")) {
  const w = l.trim().split(/\s+/);
  if (w[0] === "v") V.push([+w[1], +w[2], +w[3]]);
  else if (w[0] === "g") group = w[1];
  else if (w[0] === "f" && (group === "body" || /^helper-[lr]-eye$/.test(group))) faces.push(w.slice(1).map((s) => parseInt(s, 10) - 1));
}
for (const [f, k] of [
  ["caucasian-male-young", 1], ["universal-male-young-maxmuscle-averageweight", 1.1], ["male-young-maxmuscle-averageweight-idealproportions", 0.8],
  ["torso-muscle-dorsi-incr", 0.0], ["torso-muscle-pectoral-incr", 0.8], ["torso-vshape-incr", 0.25],
]) for (const l of read(`${f}.target`).split("\n")) {
  if (!l || l[0] === "#") continue;
  const [i, x, y, z] = l.trim().split(/\s+/).map(Number);
  V[i] = add(V[i], [x * k, y * k, z * k]);
}

// --- the skeleton, only the bones that move
const rig = JSON.parse(read("default.mhskel"));
const side = (s) => ["clavicle", "shoulder01", "upperarm01", "upperarm02", "lowerarm01", "lowerarm02", "wrist", ...[1, 2, 3, 4, 5].flatMap((f) => [1, 2, 3].map((k) => `finger${f}-${k}`))].map((n) => `${n}.${s}`);
const names = ["root", "spine04", "spine03", "spine02", "spine01", "neck01", "neck02", "neck03", "head", ...side("L"), ...side("R")];
const id = new Map(names.map((n, i) => [n, i]));
const kept = (n) => { while (!id.has(n)) n = rig.bones[n].parent; return id.get(n); };
const joint = (j) => mul(rig.joints[j].reduce((a, i) => add(a, V[i]), [0, 0, 0]), 1 / rig.joints[j].length);
const headOf = names.map((n) => joint(rig.bones[n].head));
const tailOf = names.map((n) => joint(rig.bones[n].tail));
const parent = names.map((n) => (n === "root" ? -1 : kept(rig.bones[n].parent)));

const W = V.map(() => new Map());
const chest = new Float32Array(V.length);
for (const [b, list] of Object.entries(JSON.parse(read("default_weights.mhw")).weights)) {
  if (!rig.bones[b]) continue;
  const k = kept(b);
  for (const [i, w] of list) if (b.startsWith("breast")) chest[i] = w;
  for (const [i, w] of list) W[i].set(k, (W[i].get(k) || 0) + w);
}

// --- the sleeve's pose
const H = (n) => headOf[id.get(n)];
const S = (1.0 * (len(sub(at(216, 445, 0), at(377, 445, 0))))) / len(sub(H("upperarm01.L"), H("upperarm01.R"))); // the shoulders as wide as on the sleeve
for (const list of [V, headOf, tailOf]) list.forEach((p, i) => { list[i] = mul(p, S); });
const G = [], T = [];
const X = [1, 0, 0], Z = [0, 0, 1];
const local = {
  spine04: rot(X, 2), spine03: rot(X, -3), spine02: rot(X, -5), spine01: rot(X, -5),
  neck01: rot(X, -7), neck02: rot(X, -9), neck03: rot(X, -11), head: rot(X, -21),
  "clavicle.L": rot(Z, 2), "clavicle.R": rot(Z, -2), "shoulder01.L": rot(Z, 6), "shoulder01.R": rot(Z, -6),
};
// the pit of the neck where the sleeve has it, before the arms reach for their places
let shift = [0, 0, 0];
const place = (i) => { const p = parent[i]; T[i] = p < 0 ? add(headOf[i], shift) : add(T[p], mv(G[p], sub(headOf[i], headOf[p]))); };
// where the joint after S must be: L away from it, on the sleeve's pixel, drawn back
const reach = (from, L, px) => {
  let best = null;
  for (let z = from[2] + 0.02; z > from[2] - L; z -= 0.002) {
    const e = at(px[0], px[1], z), d = Math.abs(len(sub(e, from)) - L);
    if (!best || d < best.d) best = { e, d };
  }
  if (best.d > 0.02) console.log("a joint misses its place by", best.d.toFixed(3));
  return add(from, mul(unit(sub(best.e, from)), L));
};
const POSE = { L: { E: [470, 437], W: [545, 387] }, R: { E: [122, 437], W: [47, 387] } };
const goal = {};
for (const n of ["root", "spine04", "spine03", "spine02", "spine01", "neck01"]) {
  const i = id.get(n);
  place(i);
  G[i] = parent[i] < 0 ? I3 : mm(G[parent[i]], local[n]);
}
shift = sub(at(296, 428, 0), T[id.get("neck01")]);
names.forEach((n, i) => {
  place(i);
  const P = parent[i] < 0 ? I3 : G[parent[i]];
  G[i] = local[n] ? mm(P, local[n]) : P;
  const [b, s] = n.split(".");
  if (!s) return;
  const u = sub(H(`lowerarm01.${s}`), H(`upperarm01.${s}`)), f = sub(H(`wrist.${s}`), H(`lowerarm01.${s}`));
  if (b === "upperarm01") {
    const E = reach(T[i], len(u), POSE[s].E), w = reach(E, len(f), POSE[s].W);
    const full = mm(frame(sub(E, T[i]), sub(w, E)), tr(frame(u, f)));
    goal[s] = { full, f1: sub(w, E) };
    G[i] = mm(between(mv(P, u), sub(E, T[i])), P);
    console.log(s, "elbow", E.map((v) => v.toFixed(2)).join(" "), "wrist", w.map((v) => v.toFixed(2)).join(" "));
  } else if (b === "upperarm02") G[i] = goal[s].full;
  else if (b === "lowerarm01") G[i] = mm(between(mv(P, f), goal[s].f1), P);
  else if (b === "lowerarm02") G[i] = mm(rot(goal[s].f1, (s === "L" ? 1 : -1) * 35), P);
  else if (b === "wrist") G[i] = mm(rot(goal[s].f1, (s === "L" ? 1 : -1) * 35), P);
  else if (b.startsWith("finger")) {
    // each finger closes about its own natural hinge
    const F = b.split("-")[0];
    const a = H(`${F}-1.${s}`), m = H(`${F}-2.${s}`), e = tailOf[id.get(`${F}-3.${s}`)];
    let ax = cross(sub(m, a), sub(e, m));
    G[i] = mm(P, rot(ax, F === "finger1" ? 28 : [0, 62, 88, 62][+b.at(-1)]));
  }
});
const hip = headOf[id.get("root")][1] - 0.22;
const used = new Map(), P = [], B = [], bust = [];
const F = [];
for (const f of faces) {
  if (f.every((i) => V[i][1] < hip)) continue;
  F.push(f.map((i) => {
    if (!used.has(i)) {
      used.set(i, P.length);
      let p = [0, 0, 0], sum = 0;
      if (!W[i].size) W[i].set(id.get("head"), 1); // the eyes
      for (const [b, w] of W[i]) { p = add(p, mul(add(T[b], mv(G[b], sub(V[i], headOf[b]))), w)); sum += w; }
      P.push(mul(p, 1 / sum));
      B.push(new Map([...W[i]].map(([b, w]) => [b, w / sum])));
      bust.push(chest[i]);
    }
    return used.get(i);
  }));
}

// --- the trunk's outline brought to the sleeve's: half as wide as [height, half-width] says, in its pixels
{
  const WANT = [[480, 80], [500, 74], [525, 67], [560, 63], [600, 63], [700, 66]];
  const px = (p) => [300 + (p[0] / PX) * (7.4 / (7.4 - p[2])), 300 - (p[1] / PX) * (7.4 / (7.4 - p[2]))];
  const trunk = B.map((m) => { let s = 0; for (const [b, w] of m) if (/spine|root/.test(names[b])) s += w; return s; });
  const now = new Float32Array(100);
  const cur = (y) => { const k = Math.max(0, Math.min(99, (y - 400) / 6 - 0.5)); let m = 0, n = 0; for (let j = Math.floor(k) - 1; j <= k + 2; j += 1) if (now[j] > 0) { m += now[j]; n += 1; } return n ? m / n : 0; };
  const want = (y) => { let i = 0; while (i < WANT.length - 2 && WANT[i + 1][0] < y) i += 1; const [a, b] = [WANT[i], WANT[i + 1]], t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * t; };
  const mid = at(295, 0, 0)[0];
  // the chest sits higher on the sleeve than on a standing man: below the shoulders everything moves up
  let low = 0;
  P.forEach((p, i) => { const y = px(p)[1]; low = Math.max(low, y); if (trunk[i] > 0 && y > 448) p[1] += (y - 448) * 0.3 * trunk[i] * PX * ((7.4 - p[2]) / 7.4); });
  console.log("the trunk ends at", low.toFixed(0), "->", (low - (low - 448) * 0.3).toFixed(0));
  now.fill(0);
  P.forEach((p, i) => { if (trunk[i] > 0.7) { const [x, y] = px(p), k = Math.floor((y - 400) / 6); if (k >= 0 && k < 100) now[k] = Math.max(now[k], Math.abs(x - 295)); } });
  P.forEach((p, i) => {
    const y = px(p)[1], c = cur(Math.max(484, y));
    if (!c || trunk[i] <= 0) return;
    const e = Math.max(0, Math.min(1, (y - 432) / 52)), k = 1 + (Math.min(1, want(y) / c) - 1) * e * e * (3 - 2 * e) * trunk[i];
    p[0] = mid + (p[0] - mid) * k;
    p[2] *= 1 + (k - 1) * 0.4;
  });
}

// --- the muscles carved deeper: what a smoothed copy loses is given back more than once
const near = P.map(() => new Set());
for (const f of F) f.forEach((a, k) => { const b = f[(k + 1) % f.length]; near[a].add(b); near[b].add(a); });
const relax = (pts, n) => { for (let t = 0; t < n; t += 1) pts = pts.map((p, i) => { const q = [...near[i]].reduce((a, j) => add(a, pts[j]), [0, 0, 0]); return add(mul(p, 0.4), mul(q, 0.6 / near[i].size)); }); return pts; };
const normals = (pts, fs) => {
  const N = pts.map(() => [0, 0, 0]);
  for (const f of fs) for (let k = 1; k + 1 < f.length; k += 1) { const n = cross(sub(pts[f[k]], pts[f[0]]), sub(pts[f[k + 1]], pts[f[0]])); for (const i of [f[0], f[k], f[k + 1]]) N[i] = add(N[i], n); }
  return N.map(unit);
};
const isHand = (n) => /wrist|finger/.test(n);
const carve = B.map((m) => { let k = 0; for (const [b, w] of m) k += w * (isHand(names[b]) ? 0.1 : names[b] === "head" ? 0.3 : /shoulder|upperarm|clavicle/.test(names[b]) ? 0.35 : 1.0); return k; });
{
  // the joint of arm and shoulder, creased by the lifted arm, smoothed first
  const joints = B.map((m) => { let s = 0; for (const [b, w] of m) if (/shoulder|upperarm01/.test(names[b])) s += w; return Math.min(1, s * 1.8); }).map((s, i) => Math.max(s, Math.min(1, bust[i] * 1.5)));
  const even = relax(P, 24);
  P.forEach((p, i) => { P[i] = add(mul(p, 1 - joints[i] * 0.92), mul(even[i], joints[i] * 0.92)); });
  const soft = relax(P, 9), N = normals(P, F);
  P.forEach((p, i) => { P[i] = add(p, mul(N[i], dot(sub(p, soft[i]), N[i]) * carve[i])); });
}

// --- light in the hollows, on the plain mesh (its points outnumber nothing after this)
const tris = (fs) => fs.flatMap((f) => (f.length === 4 ? [f[0], f[1], f[2], f[0], f[2], f[3]] : f));
const N0 = normals(P, F);
const t0 = tris(F);
const input = Buffer.concat([Buffer.from(Int32Array.of(P.length, t0.length).buffer), Buffer.from(Float32Array.from(P.flat(), (v) => v * 1.6).buffer), Buffer.from(Float32Array.from(N0.flat()).buffer), Buffer.from(Uint16Array.from(t0).buffer)]);
const PARTS = 8;
const run = (k) => new Promise((ok, no) => {
  const c = spawn(aoBin, [String(k), String(PARTS)]), o = [];
  c.stdout.on("data", (d) => o.push(d));
  c.on("close", (e) => (e ? no(new Error("ao failed")) : ok(Buffer.concat(o))));
  c.stdin.end(input);
});
const aoBuf = process.env.FAST ? Buffer.from(new Float32Array(P.length).fill(1).buffer) : Buffer.concat(await Promise.all(Array.from({ length: PARTS }, (_, k) => run(k))));
const A = Array.from({ length: P.length }, (_, i) => aoBuf.readFloatLE(i * 4));

// --- Catmull-Clark: positions smoothed, weights and light averaged
function subdivide(p, w, a, fs) {
  const np = [], nw = [], na = [], nf = [];
  const mix = (ids) => { const m = new Map(); for (const i of ids) for (const [b, v] of w[i]) m.set(b, (m.get(b) || 0) + v / ids.length); return m; };
  const mean = (list) => mul(list.reduce(add, [0, 0, 0]), 1 / list.length);
  const n = p.length;
  const fp = fs.map((f) => mean(f.map((i) => p[i])));
  const E = new Map();
  const key = (i, j) => (i < j ? i * 65536 + j : j * 65536 + i);
  fs.forEach((f, q) => f.forEach((i, k) => { const j = f[(k + 1) % f.length], e = key(i, j); if (!E.has(e)) E.set(e, { i, j, f: [] }); E.get(e).f.push(q); }));
  const vf = p.map(() => []), ve = p.map(() => []), rim = p.map(() => []);
  fs.forEach((f, q) => f.forEach((i) => vf[i].push(fp[q])));
  for (const e of E.values()) { const m = mean([p[e.i], p[e.j]]); for (const i of [e.i, e.j]) { ve[i].push(m); if (e.f.length < 2) rim[i].push(m); } }
  for (let i = 0; i < n; i += 1) {
    const k = vf[i].length;
    np.push(rim[i].length ? add(mul(p[i], 0.5), mul(mean(rim[i]), 0.5)) : mul(add(add(mean(vf[i]), mul(mean(ve[i]), 2)), mul(p[i], k - 3)), 1 / k));
    nw.push(w[i]); na.push(a[i]);
  }
  for (const e of E.values()) { e.id = np.length; np.push(e.f.length < 2 ? mean([p[e.i], p[e.j]]) : mean([p[e.i], p[e.j], fp[e.f[0]], fp[e.f[1]]])); nw.push(mix([e.i, e.j])); na.push((a[e.i] + a[e.j]) / 2); }
  fs.forEach((f, q) => {
    const c = np.length;
    np.push(fp[q]); nw.push(mix(f)); na.push(f.reduce((s, i) => s + a[i], 0) / f.length);
    f.forEach((i, k) => nf.push([i, E.get(key(i, f[(k + 1) % f.length])).id, c, E.get(key(f[(k + f.length - 1) % f.length], i)).id]));
  });
  return [np, nw, na, nf];
}
const [p1, w1, a1, f1] = subdivide(P, B, A, F);
const N1 = normals(p1, f1);
const idx = tris(f1);
const nv = p1.length;
if (nv > 65535) throw new Error(`too many points: ${nv}`);
const pad = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
const J = new Uint8Array(nv * 4), Q = new Uint8Array(nv * 4);
w1.forEach((m, i) => {
  const top = [...m].sort((x, y) => y[1] - x[1]).slice(0, 4), sum = top.reduce((s, x) => s + x[1], 0);
  let left = 255;
  top.forEach(([b, w], k) => { J[i * 4 + k] = b; Q[i * 4 + k] = Math.round((w / sum) * 255); left -= Q[i * 4 + k]; });
  Q[i * 4] += left;
});
const meta = { nv, ni: idx.length, bones: names.map((name, i) => ({ name, parent: parent[i], pos: T[i].map((v) => +v.toFixed(5)) })) };
const json = pad(Buffer.from(JSON.stringify(meta).padEnd(Math.ceil(JSON.stringify(meta).length / 4) * 4)));
const parts = [
  Buffer.from(Uint32Array.of(json.length).buffer), json,
  Buffer.from(Float32Array.from(p1.flat()).buffer),
  pad(Buffer.from(Int16Array.from(N1.flat(), (v) => Math.round(v * 32767)).buffer)),
  Buffer.from(J), Buffer.from(Q), pad(Buffer.from(Uint8Array.from(a1, (v) => Math.max(0, Math.min(255, v * 255))))),
  Buffer.from(Uint16Array.from(idx).buffer),
];
// --- the studio the chrome and the glass reflect: Poly Haven's studio_small_09 (Cbust), halved, as raw RGBE
if (process.argv[5]) {
  const h = readFileSync(process.argv[5]);
  let o = h.indexOf("\n\n") + 2;
  const nl = h.indexOf("\n", o), [, H0, , W0] = h.toString("latin1", o, nl).split(" ").map((v) => +v || v);
  o = nl + 1;
  const img = new Float32Array(W0 * H0 * 3), row = new Uint8Array(W0 * 4);
  for (let y = 0; y < H0; y += 1) {
    if (h[o] !== 2 || h[o + 1] !== 2 || h[o + 2] * 256 + h[o + 3] !== W0) throw new Error("not the run-length HDR expected");
    o += 4;
    for (let c = 0; c < 4; c += 1) for (let x = 0; x < W0; ) {
      const n = h[o++];
      if (n > 128) { row.fill(h[o++], c * W0 + x, c * W0 + x + n - 128); x += n - 128; } else { for (let k = 0; k < n; k += 1) row[c * W0 + x++] = h[o++]; }
    }
    for (let x = 0; x < W0; x += 1) { const e = 2 ** (row[3 * W0 + x] - 136); for (let c = 0; c < 3; c += 1) img[(y * W0 + x) * 3 + c] = row[c * W0 + x] * e; }
  }
  const w = W0 / 2, g = H0 / 2, half = Buffer.alloc(w * g * 4);
  for (let y = 0; y < g; y += 1) for (let x = 0; x < w; x += 1) {
    const c = [0, 1, 2].map((k) => [0, 1, W0, W0 + 1].reduce((s, d) => s + img[(y * 2 * W0 + x * 2 + d) * 3 + k], 0) / 4);
    const m = Math.max(...c, 1e-9), e = Math.ceil(Math.log2(m) + 1e-6);
    c.forEach((v, k) => { half[(y * w + x) * 4 + k] = Math.min(255, (v / 2 ** e) * 256); });
    half[(y * w + x) * 4 + 3] = e + 128;
  }
  writeFileSync(join(out, "studio.bin"), half);
}
writeFileSync(join(out, "man.bin"), Buffer.concat(parts));
console.log("vertices", nv, "triangles", idx.length / 3, "bones", names.length, "bytes", Buffer.concat(parts).length);
