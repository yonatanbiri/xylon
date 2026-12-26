// People: real human bodies, dressed, ready to dance. From MakeHuman's body, shapes, clothes and hair (all CC0):
//   node analysis/people-bake.mjs <core folder> <system assets folder> <out folder>
// core: base.obj, default.mhskel, default_weights.mhw, targets/ (named with __ for /). Each person is shaped, dressed,
// their fingers eased, and stood in the pose the dances are measured from (arms straight out), on 24 joints, so a
// recorded dance (analysis/dances-bake.py) can be put on them as it is.
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";
const [core, sys, out] = process.argv.slice(2);
const text = (f) => readFileSync(f, "utf8"), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(...a), unit = (a) => { const l = len(a) || 1; return a.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function obj(file) { // points, and faces with the group each is in
  const P = [], F = []; let g = "";
  for (const l of text(file).split("\n")) { const w = l.trim().split(/\s+/); if (w[0] === "v") P.push(+w[1], +w[2], +w[3]); else if (w[0] === "g") g = w[1]; else if (w[0] === "f") F.push([g, ...w.slice(1).map((q) => parseInt(q, 10) - 1)]); }
  return { P: new Float64Array(P), F };
}
const base = obj(`${core}/base.obj`), skel = JSON.parse(text(`${core}/default.mhskel`)), wts = JSON.parse(text(`${core}/default_weights.mhw`)).weights, NB = base.P.length / 3;
const have = new Set(readdirSync(`${core}/targets`)), cache = new Map();
const target = (name) => { if (!cache.has(name)) { const f = `${name.replace(/\//g, "__")}.target`; cache.set(name, have.has(f) ? text(`${core}/targets/${f}`).split("\n").filter((l) => l && l[0] !== "#").map((l) => l.trim().split(/\s+/).map(Number)) : null); } return cache.get(name); };
const at = (P, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
// the shape: how much of each measured extreme; MakeHuman's own sums. male, muscle, weight, height, form: 0..1
function shape(o) {
  const P = base.P.slice(), add = (n, k) => { const t = k > 1e-4 && target(n); if (k > 1e-4 && !t && !/average.*average.*average/.test(n)) console.log("  no shape", n); if (t) for (const [i, x, y, z] of t) { P[i * 3] += x * k; P[i * 3 + 1] += y * k; P[i * 3 + 2] += z * k; } };
  const tri = (v, a, b, c) => [[a, Math.max(0, 1 - 2 * v)], [b, 1 - Math.abs(2 * v - 1)], [c, Math.max(0, 2 * v - 1)]].filter((q) => q[1] > 0), ages = o.old ? [["young", 1 - o.old], ["old", o.old]] : [["young", 1]];
  for (const [g, kg] of [["female", 1 - o.male], ["male", o.male]]) if (kg > 0) for (const [a, ka] of ages) {
    for (const [r, kr] of Object.entries(o.from)) add(`macrodetails/${r}-${g}-${a}`, kg * ka * kr);
    for (const [m, km] of tri(o.muscle, "minmuscle", "averagemuscle", "maxmuscle")) for (const [w, kw] of tri(o.weight, "minweight", "averageweight", "maxweight")) {
      const k = kg * ka * km * kw; add(`macrodetails/universal-${g}-${a}-${m}-${w}`, k);
      for (const [h, kh] of tri(o.height, "minheight", "", "maxheight")) if (h) add(`macrodetails/height/${g}-${a}-${m}-${w}-${h}`, k * kh);
      for (const [f, kf] of tri(o.form, "uncommonproportions", "", "idealproportions")) if (f) add(`macrodetails/proportions/${g}-${a}-${m}-${w}-${f}`, k * kf);
    }
  }
  return P;
}
// the 24 joints a recorded dance turns, which of the body's own bones follow each, and where each lies in the measuring pose
const J = ["hips", "thighL", "thighR", "waist", "shinL", "shinR", "belly", "footL", "footR", "chest", "toesL", "toesR", "neck", "collarL", "collarR", "head", "armL", "armR", "foreL", "foreR", "handL", "handR", "fingersL", "fingersR"];
const UP = [-1, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 12, 13, 14, 16, 17, 18, 19, 20, 21];
const HEADS = ["root", "upperleg01.L", "upperleg01.R", "spine04", "lowerleg01.L", "lowerleg01.R", "spine03", "foot.L", "foot.R", "spine02", "toe2-1.L", "toe2-1.R", "neck01", "clavicle.L", "clavicle.R", "head", "upperarm01.L", "upperarm01.R", "lowerarm01.L", "lowerarm01.R", "wrist.L", "wrist.R", "finger3-1.L", "finger3-1.R"];
const TEMPLATE = [[-0.0018, -0.2233, 0.0282], [0.0695, -0.3139, 0.0239], [-0.0677, -0.3147, 0.0214], [-0.0043, -0.1144, 0.0015], [0.1023, -0.6899, 0.0169], [-0.1078, -0.6964, 0.0150], [0.0011, 0.0208, 0.0026], [0.0884, -1.0879, -0.0268], [-0.0920, -1.0951, -0.0273], [0.0026, 0.0737, 0.0280], [0.1148, -1.1437, 0.0925], [-0.1174, -1.1430, 0.0961], [-0.0002, 0.2876, -0.0148], [0.0815, 0.1955, -0.0060], [-0.0791, 0.1926, -0.0106], [0.0050, 0.3526, 0.0365], [0.1724, 0.2260, -0.0149], [-0.1752, 0.2251, -0.0197], [0.4320, 0.2132, -0.0424], [-0.4289, 0.2118, -0.0411], [0.6813, 0.2222, -0.0435], [-0.6842, 0.2196, -0.0467], [0.7653, 0.2140, -0.0585], [-0.7688, 0.2106, -0.0557]];
const joint = (bone) => { const s = /\.([LR])$/.exec(bone)?.[1], i = s === "R" ? 1 : 0, b = bone.replace(/\.[LR]$/, "");
  if (/^toe/.test(b)) return 10 + i; if (/^foot/.test(b)) return 7 + i; if (/^lowerleg/.test(b)) return 4 + i; if (/^upperleg/.test(b)) return 1 + i; if (/^(finger|metacarpal)/.test(b)) return 22 + i; if (/^wrist/.test(b)) return 20 + i; if (/^lowerarm/.test(b)) return 18 + i; if (/^upperarm/.test(b)) return 16 + i; if (/^(clavicle|shoulder)/.test(b)) return 13 + i;
  if (/^neck/.test(b)) return 12; if (/^(spine01|spine02|breast)/.test(b)) return 9; if (/^spine03/.test(b)) return 6; if (/^spine04/.test(b)) return 3; if (/^(root|pelvis|spine05)/.test(b)) return 0; return 15; };
// each point's bones (the body's own, for the fingers) and joints (the dance's)
const FINE = Array.from({ length: NB }, () => []); for (const [b, list] of Object.entries(wts)) for (const [i, w] of list) FINE[i].push([b, w]);
const COARSE = FINE.map((l) => { const m = new Map(); let s = 0; for (const [b, w] of l) { const j = joint(b); m.set(j, (m.get(j) || 0) + w); s += w; } if (!s) return [[15, 1]]; return [...m].map(([j, w]) => [j, w / s]); });
// the back and the side of the chest belong to the chest: the body's own weights tie them partly to the arm, and an arm held
// out or up would then draw them out like wings. What is well below the shoulder and not clearly arm is given back, then evened out
{ const near = Array.from({ length: NB }, () => new Set()); for (const [g, ...f] of base.F) if (g === "body") f.forEach((v, i) => { near[v].add(f[(i + 1) % f.length]); near[v].add(f[(i + f.length - 1) % f.length]); });
  const ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, D = COARSE.map((l) => { const a = new Float64Array(24); for (const [j, w] of l) a[j] = w; return a; }), mine = [];
  for (const [arm, collar, bone] of [[16, 13, "upperarm01.L"], [17, 14, "upperarm01.R"]]) { const y = (() => { const l = skel.joints[skel.bones[bone].head]; return l.reduce((c, i) => c + base.P[i * 3 + 1], 0) / l.length; })();
    for (let i = 0; i < NB; i += 1) { const w = D[i]; if (!near[i].size || w[arm] + w[collar] < 0.01 || w[arm] > 0.97 || w[arm + 2] > 0) continue; const low = ease(0.15, 1.0, y - base.P[i * 3 + 1]); if (low <= 0) continue; mine.push([i, low]); const keep = 1 - low * (1 - ease(0.55, 0.95, w[arm])), kc = 1 - 0.85 * low, off = w[arm] * (1 - keep) + w[collar] * (1 - kc); w[arm] *= keep; w[collar] *= kc; w[9] += off; } }
  for (let k = 0; k < 6; k += 1) { const to = mine.map(([i, low]) => { const c = new Float64Array(24); for (const j of near[i]) for (let q = 0; q < 24; q += 1) c[q] += D[j][q] / near[i].size; return D[i].map((x, q) => x + (c[q] - x) * 0.5 * low); }); mine.forEach(([i], n) => { D[i] = to[n]; }); }
  for (const [i] of mine) { const l = [...D[i]].map((w, j) => [j, w]).filter((q) => q[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), t = l.reduce((a, b) => a + b[1], 0); COARSE[i] = l.map(([j, w]) => [j, w / t]); } }
const spot = (P, n) => { const l = skel.joints[n], c = [0, 0, 0]; for (const i of l) for (let k = 0; k < 3; k += 1) c[k] += P[i * 3 + k] / l.length; return c; };
const turn = (axis, a) => { const [x, y, z] = axis, c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; };
const go = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]], mul = (A, B) => { const C = []; for (let r = 0; r < 3; r += 1) for (let c = 0; c < 3; c += 1) C.push(A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]); return C; };
const between = (a, b) => { const x = cross(a, b), s = len(x), c = dot(a, b); return s < 1e-6 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : turn(unit(x), Math.atan2(s, c)); };
// clothes and hair are fitted to the body point by point (.mhclo), and move with the points they hang on
function wear(file, P) {
  const L = text(file).split("\n"), S = [1, 1, 1], R = [], gone = new Set(); let mode = "", mesh = "";
  for (const l of L) { const w = l.trim().split(/\s+/); if (!w[0] || w[0][0] === "#") continue;
    if (w[0] === "obj_file") mesh = w[1]; else if (/^[xyz]_scale$/.test(w[0])) { const k = "xyz".indexOf(w[0][0]); S[k] = Math.abs(P[w[1] * 3 + k] - P[w[2] * 3 + k]) / +w[3]; } else if (w[0] === "verts") mode = "v"; else if (w[0] === "delete_verts") mode = "d"; else if (/^[a-z_]+$/i.test(w[0])) mode = "";
    else if (mode === "v") R.push(w.length < 6 ? [[+w[0], 1]] : [[+w[0], +w[3]], [+w[1], +w[4]], [+w[2], +w[5]], [w[6] * S[0], w[7] * S[1], w[8] * S[2]]]);
    else if (mode === "d") for (let i = 0; i < w.length; i += 1) { if (w[i + 1] === "-") { for (let k = +w[i]; k <= +w[i + 2]; k += 1) gone.add(k); i += 2; } else gone.add(+w[i]); } }
  const o = obj(file.replace(/[^/]*$/, mesh)), Q = [], W = [];
  for (const r of R) { const p = [0, 0, 0], m = new Map(); for (const [i, w] of r.slice(0, 3)) { for (let k = 0; k < 3; k += 1) p[k] += P[i * 3 + k] * w; for (const [j, q] of COARSE[i]) m.set(j, (m.get(j) || 0) + q * Math.max(0, w)); } if (r[3]) for (let k = 0; k < 3; k += 1) p[k] += r[3][k]; Q.push(...p); const s = [...m.values()].reduce((a, b) => a + b, 0) || 1; W.push([...m].map(([j, w]) => [j, w / s])); }
  return { P: Q, F: o.F, W, gone };
}
export function person(o) {
  const P = shape(o);
  // the fingers, eased: each a little more bent than the last
  for (const s of ["L", "R"]) {
    const h = (n) => spot(P, skel.bones[`${n}.${s}`].head), palm = unit(cross(sub(h("finger2-1"), h("wrist")), sub(h("finger5-1"), h("wrist")))), in_ = s === "L" ? 1 : -1;
    for (let f = 2; f <= 5; f += 1) for (let k = 1; k <= 3; k += 1) { const from = h(`finger${f}-${k}`), along = unit(sub(spot(P, skel.bones[`finger${f}-${k}.${s}`].tail), from)), M = turn(unit(cross(along, palm)), in_ * (o.fist ?? 0.22) * (0.6 + 0.16 * f)), mine = new Set(); for (let q = k; q <= 3; q += 1) mine.add(`finger${f}-${q}.${s}`);
      const move = new Map(); for (let i = 0; i < NB; i += 1) { let w = 0; for (const [b, x] of FINE[i]) if (mine.has(b)) w += x; if (w > 0) { const v = sub(at(P, i), from), t = go(M, v); move.set(i, [0, 1, 2].map((c) => from[c] + v[c] + (t[c] - v[c]) * Math.min(1, w))); } }
      for (const l of [skel.joints]) for (const n of Object.keys(l)) if ([...mine].some((b) => n.startsWith(b))) for (const i of l[n]) if (!move.has(i)) { const v = sub(at(P, i), from), t = go(M, v); move.set(i, [0, 1, 2].map((c) => from[c] + t[c])); }
      for (const [i, p] of move) P.set(p, i * 3); }
  }
  // a plain chest, as on a shop's figure
  { const near = Array.from({ length: NB }, () => new Set()), soft = []; for (const [g, ...f] of base.F) if (g === "body") f.forEach((v, i) => { near[v].add(f[(i + 1) % f.length]); near[v].add(f[(i + f.length - 1) % f.length]); }); for (let i = 0; i < NB; i += 1) { let w = 0; for (const [b, x] of FINE[i]) if (/^breast/.test(b)) w += x; if (w > 0.25 && near[i].size) soft.push([i, Math.min(1, (w - 0.25) * 2.5)]); }
    for (let k = 0; k < 26; k += 1) { const to = soft.map(([i, w]) => { const c = [0, 0, 0], p = at(P, i); for (const j of near[i]) for (let q = 0; q < 3; q += 1) c[q] += P[j * 3 + q] / near[i].size; return p.map((x, q) => x + (c[q] - x) * 0.6 * w); }); soft.forEach(([i], n) => P.set(to[n], i * 3)); } }
  // the side of the chest under the arm, drawn in to a natural line from the armpit to the waist
  if (o.lean) { const h = (n) => spot(P, skel.bones[n].head), top = h("upperarm01.L")[1], foot = h("spine04")[1]; for (let i = 0; i < NB; i += 1) { let arm = 0; for (const [j, w] of COARSE[i]) if (j >= 16 && j <= 23) arm += w; const u = (top - P[i * 3 + 1]) / (top - foot), x = Math.abs(P[i * 3]); if (u <= 0 || u >= 1.05 || arm > 0.6) continue; const k = Math.sin(Math.PI * Math.min(1, u / 0.85) ** 0.7) ** 0.9, over = Math.max(0, x - o.lean[0]); P[i * 3] -= Math.sign(P[i * 3]) * over * o.lean[1] * k * (1 - arm / 0.6); } }
  const parts = [], gone = new Set(); for (const f of o.wears) { const c = wear(`${sys}/${f}`, P); for (const i of c.gone) gone.add(i); parts.push(c); }
  // the body itself, without what is covered
  parts.unshift({ P, F: base.F.filter((f) => f[0] === "body" && !f.slice(1).every((i) => gone.has(i))), W: COARSE });
  // stood in the measuring pose: every limb laid along the template's
  const H = HEADS.map((b) => spot(P, skel.bones[b].head)), N = H.map((v) => [...v]), T = J.map(() => [1, 0, 0, 0, 1, 0, 0, 0, 1]), next = { 1: 4, 2: 5, 4: 7, 5: 8, 13: 16, 14: 17, 16: 18, 17: 19, 18: 20, 19: 21, 20: 22, 21: 23 };
  for (const [a, b] of Object.entries(next)) T[a] = between(unit(sub(H[b], H[a])), unit(sub(TEMPLATE[b], TEMPLATE[a]))); T[22] = T[20]; T[23] = T[21];
  for (let j = 1; j < 24; j += 1) { const v = go(T[UP[j]], sub(H[j], H[UP[j]])); N[j] = N[UP[j]].map((x, k) => x + v[k]); }
  const pos = [], ski = [], skw = [], tri = [];
  for (const c of parts) { const id = new Map(), put = (i) => { if (!id.has(i)) { id.set(i, pos.length / 3); const v = at(c.P, i), p = [0, 0, 0]; const w = [...c.W[i]].sort((a, b) => b[1] - a[1]).slice(0, 4), s = w.reduce((a, b) => a + b[1], 0);
        for (const [j, k] of w) { const t = go(T[j], sub(v, H[j])); for (let q = 0; q < 3; q += 1) p[q] += (N[j][q] + t[q]) * (k / s); } pos.push(...p); for (let q = 0; q < 4; q += 1) { ski.push(w[q]?.[0] ?? 0); skw.push((w[q]?.[1] ?? 0) / s); } } return id.get(i); };
    for (const [, ...f] of c.F) { const q = f.map(put); for (let k = 2; k < q.length; k += 1) tri.push(q[0], q[k - 1], q[k]); } }
  // metres, feet on the ground
  let low = 1e9; for (let i = 1; i < pos.length; i += 3) low = Math.min(low, pos[i]); const m = (v) => [v[0] * 0.1, (v[1] - low) * 0.1, v[2] * 0.1];
  const Q = []; for (let i = 0; i < pos.length; i += 3) Q.push(...m(pos.slice(i, i + 3)));
  // the armpits, high and close as they are on a body: no web of flesh between the ribs and the arm, or it spreads like a wing when
  // the arms go up. Under the arm and out from the ribs there is only a small round corner
  const n0 = N.map(m), arm = o.male ? 0.060 : 0.046, ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < Q.length; i += 3) for (let k = 0; k < 3; k += 1) {
    const sd = Q[i] > 0 ? 1 : -1, sh = n0[sd > 0 ? 16 : 17], dx = Math.abs(Q[i]) - Math.abs(sh[0]) * (o.male ? 0.95 : 0.99), dy = sh[1] - arm - Q[i + 1], c = 0.045; if (dx < -c || dy < -c || dx > 0.24 || dy > 0.46) continue;
    const h = Math.max(0, c - Math.abs(dx - dy)) / c, f = Math.min(dx, dy) - h * h * c * 0.25; if (f <= 0) continue;
    const g = ease(-c, c, dy - dx), by = f * 0.75 * ease(0.46, 0.12, dy) * ease(0.24, 0.15, dx); Q[i] -= sd * g * by; Q[i + 1] += (1 - g) * by;
  }
  return { pos: Q, ski, skw, tri, joints: n0 };
}
export { J, UP, base, skel, FINE, NB, shape, spot, at, go, mul, turn, sub, len, unit, cross, dot };

// who they are: grown men and women of different builds, bare, as a figure drawing is; hair is all they wear
export const WHO = [
  { name: "ada", male: 0, muscle: 0.62, weight: 0.36, height: 0.58, form: 0.80, from: { african: 0.6, caucasian: 0.4 }, wears: ["hair/ponytail01/ponytail01.mhclo"] },
  { name: "ben", male: 1, lean: [0.95, 0.42], muscle: 0.54, weight: 0.42, height: 0.56, form: 0.50, from: { caucasian: 1 }, wears: ["hair/short02/short02.mhclo"] },
  { name: "cleo", male: 0, muscle: 0.55, weight: 0.52, height: 0.54, form: 0.55, from: { african: 1 }, wears: ["hair/afro01/afro01.mhclo"] },
  { name: "dov", male: 1, lean: [0.95, 0.42], muscle: 0.46, weight: 0.36, height: 0.54, form: 0.50, from: { african: 0.5, asian: 0.5 }, wears: ["hair/long01/long01.mhclo"] },
  { name: "eli", male: 1, lean: [0.95, 0.42], muscle: 0.62, weight: 0.46, height: 0.52, form: 0.50, from: { african: 1 }, wears: ["hair/short01/short01.mhclo"] },
  { name: "fay", male: 0, muscle: 0.50, weight: 0.40, height: 0.62, form: 0.65, from: { asian: 0.5, caucasian: 0.5 }, wears: ["hair/long01/long01.mhclo"] },
];
if (out && process.argv[1].endsWith("people-bake.mjs")) {
  mkdirSync(out, { recursive: true }); const people = [], chunks = []; let size = 0, shared = null;
  const put = (a) => { const pad = (4 - (size % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); size += pad; } const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), at = size; chunks.push(b); size += b.length; return at; };
  const whole = (w) => { const o = new Uint8Array(w.map((x) => Math.round(x * 255))); for (let i = 0; i < o.length; i += 4) o[i] += 255 - o[i] - o[i + 1] - o[i + 2] - o[i + 3]; return o; }; // each point's shares add up to exactly one, or it is drawn away from its place
  for (const w of WHO) {
    const wears = w.wears.filter((f) => existsSync(`${sys}/${f}`)), bare = person({ ...w, wears: [] }), all = wears.length ? person({ ...w, wears }) : bare, n = bare.pos.length / 3, own = all === bare ? null : all;
    if (!shared) shared = { points: n, corners: bare.tri.length, index: put(new Uint16Array(bare.tri)), joints: put(new Uint8Array(bare.ski)), weights: put(whole(bare.skw)) };
    const mm = (a) => new Int16Array(a.map((x) => Math.round(x * 10000))), p = { name: w.name, rest: all.joints.map((v) => v.map((x) => +x.toFixed(5))), body: put(mm(bare.pos)), tall: Math.max(...bare.pos.filter((_, i) => i % 3 === 1)) };
    if (own) { const m = own.pos.length / 3 - n, tri = own.tri.slice(bare.tri.length).map((i) => i - n); p.hair = { points: m, corners: tri.length, at: put(mm(own.pos.slice(n * 3))), index: put(new Uint16Array(tri)), joints: put(new Uint8Array(own.ski.slice(n * 4))), weights: put(whole(own.skw.slice(n * 4))) }; }
    people.push(p); console.log(w.name, n, "points,", p.tall.toFixed(2), "m", p.hair ? `hair ${p.hair.points}` : "no hair");
  }
  writeFileSync(`${out}/people.bin`, Buffer.concat(chunks)); writeFileSync(`${out}/people.json`, JSON.stringify({ up: UP, names: J, body: shared, people })); console.log(size);
}
