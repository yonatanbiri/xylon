// Specimen's living matter: one creature, from its first cell to the last sound. The first cell already is the whole animal.
// It divides into a front and a back, those into four in a row, eight, sixteen: a little chain that swims; and every
// cell goes on dividing where it is, over the whole body at once, the two daughters moving apart to their own places,
// so the same animal is always there, only finer and finer, till each cell is one scale of its skin. Nothing joins it from
// outside, and at no time is it a heap of cells. What it grows after that buds out of the body: legs, wings, a crest, a frill, a fringe
// of cilia, a second pair of wings, reaching arms, gills, a great tail with an eye on every plume, spines, a third eye.
// The family is worked out once (family(): the finished skin halved again and again, always across its longer
// side); when each cell divides is in seconds of the track, on a beat (SPLIT). Every kind of part moves on its own channel of the
// spectrum (ear, listed in specimen.js), and its strokes keep the beat. Any moment can be reached directly.
// The first divisions go as real ones do: the nucleus dissolves, the chromosomes line up across the middle and part, a
// furrow closes round the waist, the last thread lets go; each daughter keeps its mother's insides and only slowly becomes itself.
// Its colours are the sleeve's (olive, sage, moss, amber, rust, oxblood, plum, bone).
const BEAT = 0.4722, DROP = 57.88; // the beat, and when the first drop lands (seconds into the track)
const SPLIT = [8, 18, 27, 35, 42, 48, 53, DROP, 64, 72, 82, 94, 104]; // when the 1, 2, 4, 8... cells begin to divide
const LASTS = [9, 8, 7, 6, 5, 4.2, 3.8, 4.5, 6, 8, 10, 10, 10]; // how long each takes
const TAU = Math.PI * 2;
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const smoother = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10); };
const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

// the sleeve's colours
const OX = [0.31, 0.085, 0.055], PLUM = [0.33, 0.17, 0.19], CRIM = [0.47, 0.2, 0.18], RUST = [0.55, 0.31, 0.14], AMBER = [0.7, 0.54, 0.24];
const OLIV = [0.36, 0.35, 0.17], MOSS = [0.4, 0.44, 0.2], SAGE = [0.56, 0.565, 0.45], PERI = [0.42, 0.5, 0.64], BONE = [0.76, 0.72, 0.6], SILV = [0.8, 0.83, 0.77], DARK = [0.05, 0.025, 0.02];
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const ramp = (list, f) => { const g = clamp(f) * (list.length - 1), k = Math.min(list.length - 2, Math.floor(g)); return mix(list[k], list[k + 1], g - k); };

const WING = [0.125, 0.33, 0.225]; // where each pair of wings stands
// the creature, seen from above: each cell's place on it. u runs along the spine (0 the brow, 1 the tail's
// end), x across it, z toward us, all in screen units; ahead is how far before the brow it lies. nx, nz: the
// way its skin faces. Cells with a from grow out of the body itself, over the part of the track from..from+over
const LONG = 1.95;
const line = (list, x) => { let i = 1; while (i < list.length - 1 && x > list[i][0]) i += 1; const [a, p] = list[i - 1], [b, q] = list[i]; return p + (q - p) * smooth(a, b, x); };
const GIRTH = Float32Array.from({ length: 513 }, (_, i) => line([[0, 0.05], [0.05, 0.053], [0.19, 0.092], [0.3, 0.084], [0.385, 0.056], [0.46, 0.044], [0.7, 0.021], [1, 0.003]], i / 512)); // neck, belly, hips, and a long whip of a tail
const girth = (u) => GIRTH[Math.round(clamp(u) * 512)];
const headWide = (f) => line([[0, 0.052], [0.2, 0.082], [0.42, 0.071], [0.62, 0.05], [0.86, 0.034], [1, 0.013]], f); // broad at the jaw, blunt at the snout
// its legs, in the order they come: where along it, fore or hind, how long; then hands on long arms
const LEGS = [[0.085, 0, 1, 0.3], [0.372, 1, 1.12, 0.32], [0.235, 0, 0.92, 0.5], [0.305, 1, 0.96, 0.6], [0.16, 0, 0.9, 0.7], [0.44, 1, 0.86, 0.79]];
function anatomy() {
  const out = [];
  const add = (o) => out.push({ u: 0, x: 0, z: 0, ahead: 0, r: 0.02, long: 1, turn: 0, ink: BONE, kind: 0, part: 0, k: 0, nx: 0, from: 0, over: 0.1, shine: 0.3, ...o });
  // the body: rings of scales, each ring set between those of the last; a saddle of diamonds down the back
  const RINGS = 118, ROUND = 12, skin = [];
  for (let j = 0; j < RINGS; j += 1) for (let i = 0; i < ROUND; i += 1) {
    const u = 0.008 + 0.98 * (j / RINGS) ** 1.12, a = ((i + (j % 2) * 0.5) / ROUND - 0.5) * 1.42 * Math.PI, g = girth(u); // the back and flanks: the belly is never seen
    const side = Math.abs(a) / Math.PI * 2; // 0 the ridge, 1 the flank
    // its marking: bands across the back, and down each flank a row of eyes, pale in a dark ring, as an ocellated lizard has
    const band = Math.sin(u * 82 + 0.9 * Math.sin(side * 3.2)), row = u * 21, near = Math.hypot((row - Math.round(row)) / 21 * LONG, (side - 0.74) * g * 1.45) / (0.018 + 0.18 * g);
    let ink = ramp([OLIV, OLIV, SAGE, SAGE, BONE], side * 0.8 + 0.22 * rnd(j * 12 + i, 3));
    if (side < 0.5 && band > 0.25) ink = mix(OX, PLUM, rnd(j * 12 + i, 5) * 0.7); else if (side < 0.56 && band > -0.05) ink = mix(RUST, AMBER, 0.55);
    if (u < 0.62) { if (near < 0.5) ink = mix(PERI, BONE, 0.45); else if (near < 1.05) ink = mix(OX, DARK, 0.25); }
    skin.push({ u, x: Math.sin(a) * g, z: Math.cos(a) * g, nx: Math.sin(a), r: Math.max(0.0068, g * 0.3), ink, part: 0, long: 1.15 + 0.6 * smooth(0.6, 0.9, u), kind: -1, shine: 0.7, key: (skin.length * 0.61803) % 1 });
  }
  skin.sort((a, b) => a.key - b.key).forEach(add); // the first-born are spread along the whole of it, the late comers fill in between
  // the head: large plates over the crown, small scales round them, a jaw edged with lip scales
  const HEAD = 0.235;
  for (let j = 0; j < 23; j += 1) {
    const f = (j + 0.3) / 23, wide = Math.max(0.01, headWide(f)), n = Math.max(2, Math.round((wide * 2) / 0.0148)) + (j % 2);
    for (let i = 0; i < n; i += 1) {
      const v = (i / (n - 1)) * 2 - 1, dome = Math.sqrt(1 - 0.85 * v * v), mid = Math.abs(v) < 0.42 && f > 0.12;
      add({ ahead: f * HEAD - 0.018, x: v * wide * 0.95, z: 0.1 + 0.03 * dome * (1 - 0.35 * f) - 0.0004 * j, nx: v * 0.85, r: (mid ? 0.0142 : 0.0112) - 0.0034 * f, long: 1.12, ink: mid ? ramp([PLUM, OX, RUST, OLIV], f + 0.15 * rnd(j * 9 + i, 3)) : ramp([OLIV, MOSS, SAGE, BONE], Math.abs(v) * 0.7 + 0.2 * f), kind: -1, part: 1, shine: 0.7 });
    }
  }
  for (const s of [-1, 1]) {
    add({ ahead: 0.108, x: s * 0.054, z: 0.16, r: 0.0205, kind: 2, part: 2, turn: s * 0.32, ink: AMBER, from: 0.16, over: 0.06 }); // the eyes, standing out at the sides
    for (let i = 0; i < 15; i += 1) { const a = (i / 15) * TAU; add({ ahead: 0.108 + 0.0235 * Math.cos(a), x: s * (0.054 + 0.0225 * Math.sin(a)), z: 0.158, r: 0.0052, long: 1.5, turn: s * (a + 1.57), ink: i % 2 ? BONE : mix(OX, RUST, 0.3), part: 3, from: 0.27 + 0.003 * i, over: 0.05, shine: 0.6 }); } // each in its ring of beads
    for (let i = 0; i < 8; i += 1) { const f = i / 7; add({ ahead: 0.15 - 0.105 * f, x: s * (0.029 + 0.024 * f), z: 0.151, r: 0.0088 + 0.0012 * Math.sin(f * 3), long: 1.7, turn: Math.PI - s * (0.1 + 0.35 * f), ink: mix(BONE, AMBER, f * 0.6), part: 3, kind: -1, from: 0.28 + 0.01 * f, over: 0.05 }); } // brows
    add({ ahead: 0.2, x: s * 0.017, z: 0.152, r: 0.0056, long: 1.5, turn: s * 0.6, ink: DARK, part: 3, shine: 0.9, from: 0.27, over: 0.06 }); // nostrils
    add({ ahead: 0.018, x: s * 0.068, z: 0.142, r: 0.0125, long: 1.35, turn: s * 0.3, ink: mix(OX, DARK, 0.5), part: 3, shine: 0.8, from: 0.29, over: 0.05 }); // the drum of its ear
    for (let i = 0; i < 17; i += 1) { const f = i / 16; add({ ahead: 0.022 + 0.19 * f, x: s * (headWide(0.16 + 0.83 * f) + 0.0015), z: 0.09, r: 0.0082 - 0.0018 * f, long: 1.5, turn: Math.PI - s * (0.1 + 0.3 * f), ink: i % 3 ? mix(BONE, SAGE, 0.4) : mix(OX, RUST, 0.4), part: 3, kind: -1, from: 0.29 + 0.004 * i, over: 0.05, shine: 0.8 }); } // lips
    // horns round the back of the head, short as a horned lizard's; more of them, and longer, as it goes on
    for (let n = 0; n < 7; n += 1) for (let i = 0; i < 6; i += 1) {
      const f = i / 5, dir = Math.PI - 0.12 - 0.27 * n, len = (0.052 - 0.004 * Math.abs(n - 3)) * (n % 2 ? 0.72 : 1), a0 = -0.016 + 0.0085 * n, x0 = 0.012 + 0.0115 * n;
      add({ ahead: a0 + Math.cos(dir) * len * f, x: s * (x0 + Math.sin(dir) * len * f), z: 0.146 - 0.001 * n + 0.001 * i, r: 0.0098 * (1 - 0.8 * f), long: 1.35, turn: s * dir, ink: ramp([RUST, BONE, SILV], f), part: 3, from: (n % 2 ? 0.52 : 0.36) + 0.02 * n + 0.03 * f, over: 0.07, shine: 0.6 });
    }
    // its tongue, forked, tasting the water
    for (let i = 0; i < 16; i += 1) add({ ahead: 0.21, x: 0, z: 0.088, r: 0.0042 * (1 - 0.35 * (i / 16)), long: 1.9, ink: ramp([CRIM, PLUM], i / 16), part: 4, k: (i + 1) / 16, side: s, from: 0.33 + 0.02 * (i / 16), over: 0.05, shine: 0.9 });
    // the frill: a fan of rays behind each cheek
    for (let w = 0; w < 2; w += 1) for (let q = 0; q < 12; q += 1) for (let i = 0; i < 5; i += 1) { const f = (i + 0.5) / 5; add({ ahead: -0.01 - 0.012 * w, z: 0.085 - 0.001 * q - 0.02 * w, r: 0.0118 * (1.1 - 0.22 * f), long: 2.9, ink: ramp(w ? [OX, PLUM, RUST, AMBER] : [OX, CRIM, SAGE, BONE], f + 0.1 * (q % 2)), part: 10, w, k: f, q: q / 11, side: s, kind: 1, from: (w ? 0.66 : 0.42) + 0.01 * q + 0.05 * f, over: 0.08 }); }
    // spikes along the neck and flanks, as a bearded dragon has
    for (let i = 0; i < 26; i += 1) { const f = i / 26; add({ u: 0.004 + 0.075 * f, x: s * (0.03 + 0.02 * (i % 2)), z: 0.08 - 0.02 * (i % 2), r: 0.0078, long: 2.7, turn: s * (0.45 + 0.35 * (i % 2)), ink: ramp([RUST, BONE, OLIV], rnd(i, 6)), part: 5, k: f, side: s, kind: 1, from: 0.33 + 0.07 * f, over: 0.09 }); }
    // the wings: long feathers fanned from the shoulder, each a chain of cells, coverts over their roots; a
    // second, smaller pair behind them later
    for (let w = 0; w < 3; w += 1) {
      const Q = [13, 11, 11][w], inks = [[OX, PLUM, RUST, AMBER], [OLIV, MOSS, SAGE], [PLUM, RUST, SAGE]][w], late = [0.43, 0.56, 0.72][w];
      for (let q = 0; q < Q; q += 1) for (let i = 0; i < 9; i += 1) { const f = (i + 0.5) / 9; add({ u: WING[w], z: 0.012 + 0.0012 * (Q - q) - 0.01 * w, r: (w ? 0.0125 : 0.0155) * (1.15 - 0.35 * f) * (1 - 0.02 * q), long: 5.6 - 1.2 * f, ink: ramp(inks, f * 0.95 + 0.06 * (q % 2)), part: 6, w, k: f, q: q / (Q - 1), side: s, kind: 1, from: late + 0.05 * (q / Q) + 0.09 * f, over: 0.12, shine: 0.45 }); }
      for (let q = 0; q < Q; q += 1) for (let i = 0; i < 3; i += 1) { const f = 0.1 + 0.13 * i; add({ u: WING[w], z: 0.036 + 0.001 * (Q - q) - 0.004 * i - 0.01 * w, r: (w ? 0.0095 : 0.0125) * (1 - 0.12 * i), long: 2.7, ink: ramp(w ? [PLUM, OLIV, SAGE] : [OLIV, SAGE, MOSS], i / 2 + 0.1 * (q % 2)), part: 6, w, k: f, q: (q + 0.5) / Q, side: s, kind: 1, from: late + 0.08 + 0.05 * (q / Q), over: 0.1, shine: 0.6 }); }
    }
    // and the comb of points along each side
    for (let i = 0; i < 70; i += 1) { const f = i / 70, u = 0.09 + 0.8 * f; add({ u, x: s * girth(u) * 0.93, z: -0.012, r: 0.0072 * (1 - 0.4 * f), long: 2.8 - 0.6 * f, turn: s * 0.62, ink: ramp([MOSS, AMBER, OLIV], rnd(i, 4)), part: 5, k: 0.3 + 0.7 * f, side: s, kind: 1, from: 0.36 + 0.16 * f, over: 0.08 }); }
    // legs, sprawled: upper arm, forearm, and a foot of five long toes with claws; two pairs at first, six by the end
    LEGS.forEach(([u, hind, size, from], l) => {
      const root = { u, part: 8, l, hind, size, side: s, from };
      for (let i = 0; i < 10; i += 1) for (let j = -1; j < 2; j += 1) { const f = i / 9, w = (hind ? 0.0215 : 0.018) * size * (1 - 0.42 * f); add({ ...root, z: -0.012 - 0.0012 * i + 0.006 * (1 - Math.abs(j)), k: f, bone: 0, x: j * w * 0.85, r: w * 0.62, long: 1.25, nx: s * 0.35 * j, ink: j === 0 && i % 3 === 0 ? mix(OX, PLUM, 0.4) : ramp([OLIV, SAGE, MOSS], f + 0.3 * rnd(i * 3 + j, 7)), kind: -1, shine: 0.6 }); }
      for (let i = 0; i < 10; i += 1) for (let j = -1; j < 2; j += 1) { const f = i / 9, w = (hind ? 0.0132 : 0.0115) * size * (1 - 0.35 * f); add({ ...root, z: -0.026 - 0.0008 * i + 0.004 * (1 - Math.abs(j)), k: f, bone: 1, x: j * w * 0.85, r: w * 0.64, long: 1.3, nx: s * 0.35 * j, ink: j === 0 && i % 3 === 1 ? mix(OX, RUST, 0.4) : ramp([SAGE, OLIV, BONE], f * 0.7 + 0.3 * rnd(i * 3 + j, 8)), kind: -1, shine: 0.6, from: from + 0.025 }); }
      for (let t = 0; t < 5; t += 1) for (let i = 0; i < 7; i += 1) { const f = (i + 1) / 7, tip = i === 6; add({ ...root, z: -0.03 - 0.0004 * i, k: f, bone: 2, q: t - 2, r: (tip ? 0.0046 : 0.0056 * (1 - 0.06 * i)) * size, long: tip ? 2.6 : 1.45, ink: tip ? DARK : ramp([OLIV, SAGE, BONE], f), kind: tip ? 1 : -1, shine: tip ? 1 : 0.5, from: from + 0.045 + 0.004 * i }); }
    });
  }
  // the crest: flames of long cells down the ridge
  for (let i = 0; i < 90; i += 1) { const f = i / 90, u = 0.02 + 0.92 * f; add({ u, x: 0, z: girth(u) + 0.012, r: 0.0092 * (1 - 0.55 * f) * (0.8 + 0.35 * rnd(i, 2)), long: 3.6, ink: ramp([AMBER, RUST, OX], rnd(i, 5) * 0.6 + 0.4 * f), part: 9, k: f, side: i % 2 ? 1 : -1, kind: 1, from: 0.36 + 0.16 * f, over: 0.08, shine: 0.6 }); }
  // the tail: a great fan, opening late
  for (let q = 0; q < 17; q += 1) for (let i = 0; i < 9; i += 1) { const f = (i + 0.5) / 9, on = q % 2 === 0; add({ u: 0.985, z: 0.004 - 0.0004 * Math.abs(q - 8), r: 0.0125 * (i ? 1.1 - 0.35 * f : 0.6), long: 5.2 - f, ink: ramp(on ? [PLUM, RUST, AMBER] : [OLIV, MOSS, SAGE], f), part: 7, k: f, q: q / 16 - 0.5, kind: 1, from: (on ? 0.52 : 0.68) + 0.1 * f + 0.05 * Math.abs(q / 16 - 0.5), over: 0.12, shine: 0.5 }); }
  // the third eye, on the brow
  add({ ahead: 0.052, x: 0, z: 0.165, r: 0.0145, kind: 2, part: 2, turn: 0, ink: PERI, from: 0.7, over: 0.08, third: 1 });
  // what it has eaten: balls of algae and amber grains, drifting down inside it as they do in the cells
  for (let i = 0; i < 46; i += 1) { const f = i / 46, h = rnd(i, 11); add({ u: f, x: (rnd(i, 12) - 0.5) * 1.15, r: 0.0085 + 0.0075 * h, ink: h < 0.42 ? MOSS : h < 0.7 ? AMBER : h < 0.87 ? RUST : OX, part: 14, k: f, from: 0.29 + 0.45 * rnd(i, 13), over: 0.03, shine: 0.7 }); }
  // the heart, behind the shoulders: three chambers
  for (let i = 0; i < 3; i += 1) add({ u: 0.1 + 0.014 * i, x: [0, 0.011, -0.009][i], z: 0.112 - 0.001 * i, r: [0.0165, 0.0125, 0.0115][i], long: 1.15, ink: mix(CRIM, RUST, 0.15 * i), part: 18, k: i, from: 0.33 + 0.02 * i, over: 0.04, shine: 0.9 });
  for (const s of [-1, 1]) {
    // a fringe of cilia down the whole of each flank, a wave running along them
    for (let i = 0; i < 130; i += 1) { const f = i / 130, u = 0.1 + 0.86 * f; add({ u, z: -0.02, r: 0.0029 * (1 - 0.25 * f), long: 15 - 6 * f, ink: mix(SILV, SAGE, 0.4), part: 13, k: f, side: s, kind: 1, from: 0.42 + 0.14 * f, over: 0.015, shine: 0.8 }); }
    // the lateral line: small lit pits, one after another
    for (let i = 0; i < 42; i += 1) { const f = i / 42, u = 0.05 + 0.8 * f; add({ u, x: s * girth(u) * 0.66, z: girth(u) * 0.8 + 0.006, r: 0.0052 * (1 - 0.35 * f), ink: mix(BONE, AMBER, 0.35), part: 17, k: f, side: s, from: 0.5 + 0.17 * f, over: 0.012, shine: 1 }); }
    // long thin arms, four a side, each with a hand of four fingers that opens as it reaches
    for (let q = 0; q < 4; q += 1) { const root = { u: 0.13 + 0.075 * q, z: -0.034 - 0.002 * q, part: 15, q, side: s, from: 0.56 + 0.09 * q };
      for (let i = 0; i < 18; i += 1) { const f = (i + 1) / 18; add({ ...root, r: 0.0092 * (1 - 0.35 * f), long: 1.5, ink: i % 4 === 2 ? mix(OX, RUST, 0.5) : ramp([OLIV, SAGE, SAGE], f), kind: -1, k: f, from: root.from + 0.03 * f, over: 0.04, shine: 0.6 }); }
      for (let t = 0; t < 4; t += 1) for (let i = 0; i < 6; i += 1) { const f = (i + 1) / 6; add({ ...root, z: root.z - 0.002, r: 0.0046 * (1 - 0.3 * f), long: 1.7, ink: i === 5 ? DARK : ramp([SAGE, BONE], f), kind: i === 5 ? 1 : -1, k: 1, w: t - 1.5, bone: f, from: root.from + 0.035 + 0.02 * f, over: 0.04, shine: 0.6 }); }
    }
    // gills: three plumes behind the frill, each barbed on both sides
    for (let q = 0; q < 3; q += 1) for (let i = 0; i < 9; i += 1) for (const b of [-1, 1]) { const f = (i + 1) / 9; add({ ahead: -0.012 - 0.014 * q, z: 0.062 - 0.003 * q, r: 0.0052 * (1 - 0.35 * f), long: 4.4 - 1.6 * f, ink: ramp([CRIM, mix(CRIM, BONE, 0.45), BONE], f), part: 16, k: f, q, w: b, side: s, kind: 1, from: 0.66 + 0.025 * q + 0.03 * f, over: 0.02, shine: 0.6 }); }
    // spines, hooked back, in a row on each side of the crest
    for (let i = 0; i < 26; i += 1) { const f = i / 26, u = 0.05 + 0.62 * f; add({ u, x: s * girth(u) * 0.42, z: girth(u) + 0.008, r: 0.0072 * (1 - 0.45 * f), long: 3, turn: Math.PI - s * 0.75, ink: mix(BONE, SILV, 0.4), part: 3, kind: 1, from: 0.76 + 0.12 * f, over: 0.015, shine: 1 }); }
    // an eye on each long feather of the wings
    for (let q = 0; q < 7; q += 1) for (let i = 0; i < 2; i += 1) add({ u: WING[0], z: 0.05 - 0.0005 * q + 0.001 * i, r: (i ? 0.0052 : 0.0105) * (1 - 0.03 * q), long: 1.35, ink: i ? OX : mix(MOSS, AMBER, 0.45), part: 6, w: 0, k: 0.82, q: (2 * q) / 12, side: s, from: 0.8 + 0.012 * q + 0.004 * i, over: 0.015, shine: 1 });
  }
  // and on each plume of the tail
  for (let q = 0; q < 17; q += 2) for (let i = 0; i < 3; i += 1) add({ u: 0.985, z: 0.02 + 0.001 * i, r: [0.0125, 0.0085, 0.0042][i], long: 1.3, ink: [mix(MOSS, AMBER, 0.35), PERI, DARK][i], part: 7, k: 0.86, q: q / 16 - 0.5, from: 0.7 + 0.18 * Math.abs(q / 16 - 0.5) + 0.006 * i, over: 0.015, shine: 1 });
  return [...out.filter((c) => !c.from), ...out.filter((c) => c.from)];
}
const BODY = anatomy();
export const CELLS = BODY.length;
const COME = BODY.findIndex((c) => c.from); // those before it are the skin, the last daughters of the first cell; the rest grow out of the body

// the family: the finished skin halved again and again, always across its longer side. s: how far back from the neck; x, z:
// across and up; r, long: the size and shape of a cell that covers all its daughters will
function family() {
  const nodes = [], cells = BODY.slice(0, COME).map((b, i) => ({ i, b, s: b.u * LONG - b.ahead, x: b.x, a: b.part ? b.x : Math.atan2(b.x, b.z) * girth(b.u) }));
  const grow = (own, depth, mum) => {
    const n = own.length, id = nodes.length, mean = (f) => own.reduce((v, c) => v + f(c), 0) / n, span = (k) => { let a = 1e9, b = -1e9; for (const c of own) { a = Math.min(a, c[k]); b = Math.max(b, c[k]); } return b - a; };
    const leaf = n === 1 ? own[0].b : null, S1 = span("s"), A1 = span("a"), round = mean((c) => (c.b.part ? 0.066 : girth(c.b.u)));
    const wide = Math.min(round * 1.04, A1 * 0.56 + 0.008), v = rnd(id, 7), o = nodes[mum];
    const node = {
      depth, mum, kids: null, leaf, head: mean((c) => (c.b.part ? 1 : 0)), s: mean((c) => c.s), x: mean((c) => c.x), z: mean((c) => c.b.z), nx: mean((c) => c.b.nx), ink: [0, 1, 2].map((q) => mean((c) => c.b.ink[q])),
      r: leaf ? leaf.r * 1.1 : wide, long: leaf ? leaf.long : Math.max(0.85, Math.min(3.4, (S1 * 0.58 + 0.006) / wide)), shine: 0.7,
      seed: o ? o.seed + (v - 0.5) * 1.1 : 4.3, tint: o ? 0.2 + 0.6 * rnd(id, 9) : 0.55, start: 1e9, lasts: 1, at: { s: 0, x: 0, z: 0, nx: 0, r: 0, long: 1, seed: 0, tint: 0, ink: [0, 0, 0], turn: 0 },
    };
    nodes.push(node);
    if (n > 1) {
      const d = Math.min(depth, SPLIT.length - 1), gap = (SPLIT[d + 1] || SPLIT[d] + 10) - SPLIT[d], loose = depth < 2 ? 0 : depth < 6 ? Math.max(0, gap - LASTS[d] * 0.75) : gap * 0.95;
      const t = SPLIT[d] + loose * rnd(id, 20); node.start = Math.max(o ? o.start + o.lasts * (depth < 6 ? 1 : 0.6) : 0, DROP + Math.round((t - DROP) / BEAT) * BEAT); node.lasts = LASTS[d];
      const key = S1 >= A1 ? "s" : "a"; own.sort((p, q) => p[key] - q[key]);
      node.kids = [grow(own.slice(0, n >> 1), depth + 1, id), grow(own.slice(n >> 1), depth + 1, id)];
    }
    return id;
  };
  grow(cells, 0, -1);
  return nodes;
}

const VS = /* glsl */ `
attribute vec4 aAt, aIs, aBro, aHow, aInk;
uniform vec2 uRes;
uniform float uZoom;
varying vec2 vQ;
varying vec4 vIs, vBro, vHow, vInk;
void main() {
  vInk = aInk; vIs = aIs; vBro = aBro; vHow = aHow;
  float reach = 1.3;
  vQ = position.xy * 2.0 * reach; // in the cell's own radii
  if (aIs.z < -0.98) vQ *= 0.81; else if (aIs.z > 0.98 && aIs.z < 1.5) vQ *= vec2(0.81, 0.66); // no more than its shape needs
  float c = cos(aHow.x), s = sin(aHow.x);
  vec2 q = vec2(vQ.x * aHow.y, vQ.y) * aAt.w;
  vec2 p = (aAt.xy + vec2(c * q.x - s * q.y, s * q.x + c * q.y)) * uZoom;
  gl_Position = vec4(p * 2.0 * min(uRes.x, uRes.y) / uRes, 0.0, 1.0);
}`;
const fsFor = (prelude) => `${prelude.replace("varying vec2 vUv;", "")}
varying vec2 vQ;
varying vec4 vIs, vBro, vHow, vInk; // is: seed, how far it has moulted, kind (0 round to 1 a barb, to -1 a scale; 2 to 3 an eye), how solid; bro: the twin it is parting from, how far through, the axis, or else the way the body faces there; how: heading, length, light, open; ink: its colour, its gloss
// grains in relief, as in the other cells
vec2 beads(vec2 g, float r, vec2 L) {
  vec2 i = floor(g), f = fract(g), b = vec2(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y)), h = hash22(i + o), c = (f - o - 0.12 - 0.76 * h) / (r * (0.3 + 0.7 * h.y * h.y)); float d = dot(c, c);
    if (d < 1.0) { float w = smoothstep(1.0, 0.55, d); if (w > b.y) b = vec2(w * dot(c, L), w); }
  }
  return b;
}
void main() {
  vec2 q = vQ;
  float seed = vIs.x, kind = vIs.z;
  float l = length(q);
  vec2 dir = q / max(l, 1e-3);
  float barb = kind > 0.0 && kind < 1.5 ? kind : 0.0, scale = max(0.0, -kind), eyed = max(0.0, kind - 2.0), f = vBro.z;
  float calm = f > 0.0 ? smoothstep(0.0, 0.12, f) * smoothstep(1.0, 0.9, f) : 0.0; // it rounds up to divide
  float wob = 0.12 * (sin(dir.x * 1.9 + dir.y * 1.1 + uT * 0.4 + seed * 5.0) * 0.22 + sin(dir.y * 2.7 - dir.x * 1.6 - uT * 0.31 + seed * 9.0) * 0.16) * (1.0 - 0.9 * max(max(barb, eyed), scale)) * (1.0 - calm);
  float d = l - 1.0 + wob, h = -9.0;
  if (barb > 0.0) { // a long cell: pointed at its far end, like a feather's barb
    float w = sqrt(max(0.0, 1.0 - q.x * q.x)) * (0.72 - 0.38 * q.x);
    d = mix(d, (abs(q.y) - w) * 0.8, barb);
  }
  if (scale > 0.0) { // a scale: round at its root, drawn to a point toward the tail
    float y = q.y * (1.0 + 0.55 * max(q.x, 0.0));
    d = mix(d, length(vec2(q.x, y)) - 1.0 + 0.05 * smoothstep(0.4, 1.0, q.x) * abs(q.y), scale);
  }
  vec2 s0 = q; // where we are in its insides
  if (f > 0.0) { // dividing: one skin round both, its waist closing; each draws its own half
    vec2 ax = vec2(cos(vBro.w), sin(vBro.w));
    float k = clamp((f - 0.14) / 0.74, 0.0, 1.0), gap = 2.0 * k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
    h = dot(q - 0.5 * vBro.xy, ax);
    if (h > 1.4 * smoothstep(0.88, 1.0, f)) discard;
    if (h < 0.0) d = smin(d, length(q - vBro.xy) - 1.0, 0.62 * smoothstep(0.0, 1.1, gap) * smoothstep(2.0, 1.35, gap) + 1e-3);
    s0 -= 0.5 * vBro.xy * exp(-h * h * 5.0) * smoothstep(0.95, 0.7, f); // at the seam both read the same insides
  }
  float px = fwidth(l) + 1e-4;
  float cov = smoothstep(px, -px, d);
  if (cov < 0.004) discard;
  float deep = clamp(-d, 0.0, 1.0);
  // the insides: folds of jelly, fine grains, a nucleus
  vec2 s = s0 * 0.9 + seed * 3.7;
  float jelly = 1.0 - max(max(barb, eyed), scale), a = 0.5; // scales and feathers hide it
  float w0 = 0.2 * sin(s.x * 2.3 + 1.7 * sin(s.y * 1.9 + uT * 0.1)) + 0.15 * sin(s.y * 3.1 - s.x * 1.3 + uT * 0.13);
  if (jelly > 0.02) a = noise3(vec3(s * 2.2 + w0 * 2.0, uT * 0.1));
  float fold = jelly > 0.02 ? pow(1.0 - abs(2.0 * a - 1.0), 5.0) : 0.0;
  float big = smoothstep(0.012, 0.004, px * 0.1);      // only as much detail as the pixels can hold
  float grain = big > 0.0 && barb < 0.98 ? noise2(s0 * 17.0 + seed * 9.0) * 0.6 + noise2(s0 * 37.0 + seed * 9.0) * 0.4 : 0.5;
  vec3 tint = vInk.rgb * (1.0 + 0.1 * sin(seed * 3.1));
  vec3 n = vec3(s0, sqrt(max(0.0, 1.0 - min(dot(s0, s0), 1.0))));
  float lit = 0.62 + 0.38 * dot(normalize(n + 0.001), normalize(vec3(-0.5, 0.65, 0.55)));
  float rim = exp(-deep * deep / 0.012);
  vec3 col = tint * (0.48 + 0.3 * fold + 0.16 * grain * big + 0.08 * (1.0 - deep)) * lit;
  vec2 nq = q - 0.22 * vec2(cos(seed * 5.0), sin(seed * 5.0));
  float nd = length(nq) - 0.3;
  float whole = f > 0.0 ? smoothstep(0.16, 0.02, f) + smoothstep(0.7, 0.98, f) : 1.0; // the nucleus dissolves, and forms again in each
  col += (1.0 - max(max(barb, eyed), scale)) * whole * (vec3(0.8, 0.75, 0.64) * 0.6 + tint * 0.4) * (smoothstep(0.1, -0.12, nd) * 0.14 + exp(-nd * nd / 0.0012) * 0.1);
  if (f > 0.0) { // the chromosomes: a plate across the middle that parts in two
    vec2 ax = vec2(cos(vBro.w), sin(vBro.w));
    float k = smoothstep(0.24, 0.72, f), across = dot(q, vec2(-ax.y, ax.x));
    float at = h + k * 0.5 * length(vBro.xy) + 0.12 * k * (1.0 - k) - 0.25 * across * across * k;
    float plate = exp(-at * at / (0.004 + 0.02 * smoothstep(0.6, 0.95, f))) * exp(-across * across / 0.07);
    col += tint * plate * (0.7 + 0.5 * grain) * 0.42 * smoothstep(0.05, 0.22, f) * smoothstep(0.96, 0.66, f);
  }
  col += (tint * 0.7 + 0.04) * rim * 0.2 * lit * (1.0 - 0.6 * scale); // the bright line inside its edge
  float plain = 1.0 - max(max(barb, eyed), scale);
  if (plain > 0.01 && px < 0.05) { // jelly full of grains, its edge bright toward the lamp and dark away from it
    vec2 L = vec2(cos(vHow.x) * -0.6 + sin(vHow.x) * 0.8, sin(vHow.x) * 0.6 + cos(vHow.x) * 0.8);
    float seen = plain * smoothstep(0.05, 0.02, px) * smoothstep(0.05, 0.16, deep);
    vec2 bd = beads(s0 * 23.0 + seed * 2.0, 0.55, L); col += tint * (bd.x * 0.42 - bd.y * 0.05) * seen * smoothstep(0.03, 0.012, px);
    bd = beads(s0 * 11.0 + seed * 3.0, 0.5, L); col += tint * (bd.x * 0.5 - bd.y * 0.04) * seen;
    bd = beads(s0 * 5.0 + seed * 5.0, 0.36, L); col += tint * (bd.x * 0.45 + bd.y * 0.1) * seen;
    col += (tint * 0.6 + 0.08) * dot(dir, L) * (0.5 * exp(-deep / 0.035) + 0.16 * exp(-deep / 0.2)) * plain;
  }
  float line = max(0.028, px * 1.3), edge = exp(-deep * deep / (line * line));
  col *= 1.0 - 0.6 * edge; // and the thin dark one
  // the skin, lit as the round of the body faces the lamp; the gloss slides over it
  float ca = cos(vHow.x), sa = sin(vHow.x), moult = vIs.y;
  vec2 tilt = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y);
  vec2 face = f > 0.0 ? vec2(0.0) : vBro.xy;
  if (barb > 0.0) { // a feather: a pale quill, barbs combed out from it, dark bars across
    float comb = px < 0.09 ? sin((abs(q.y) * 2.2 - q.x * 1.6) * 26.0 + seed) * smoothstep(0.09, 0.03, px) : 0.0;
    vec3 fe = tint * (0.5 + 0.13 * comb + 0.25 * smoothstep(0.7, 0.0, abs(q.y)) - 0.16 * smoothstep(0.3, 1.0, sin(q.x * 6.0 + 0.8))) * (0.8 + 0.3 * q.y * (sa > 0.0 ? -1.0 : 1.0) * 0.5);
    fe += (tint * 0.4 + 0.18) * exp(-q.y * q.y / 0.004) * smoothstep(1.0, 0.1, q.x);
    fe *= (1.0 - 0.5 * edge) * mix(0.62, 1.0, smoothstep(-1.0, -0.3, q.x));
    col = mix(col, fe, barb);
  }
  if (scale > 0.0) { // a scale: a keel down it, growth lines, the shadow of the one before it over its root
    float ln = px < 0.12 ? sin(length(vec2(q.x + 0.9, q.y * 1.15)) * 24.0) * smoothstep(0.12, 0.04, px) : 0.0;
    vec3 sc = tint * (0.6 + 0.05 * ln + 0.12 * grain * big) + (tint * 0.5 + 0.06) * exp(-q.y * q.y / 0.012) * 0.3 * (0.4 + 0.6 * moult);
    sc *= mix(0.32, 1.0, smoothstep(-0.75, 0.15, q.x + 0.25 * abs(q.y)));
    sc += (tint * 0.5 + vec3(0.2, 0.17, 0.1)) * smoothstep(0.17, 0.05, deep) * smoothstep(0.0, 0.7, q.x) * (0.3 + 0.35 * moult); // its lit lip
    sc *= 1.0 - 0.6 * exp(-deep * deep / 0.0016);
    col = mix(col, sc, scale);
  }
  vec3 N = vec3(face * 0.9 + tilt * (0.3 + 0.1 * scale), 0.0); N.z = sqrt(max(0.05, 1.0 - dot(N.xy, N.xy))); N = normalize(N);
  float sun = dot(N, normalize(vec3(-0.5, 0.65, 0.6)));
  float worn = max(scale, barb * 0.4);
  col *= mix(1.0, 0.5 + 0.72 * max(sun, 0.0), worn);
  float hi = max(dot(N, normalize(vec3(-0.28, 0.36, 1.0))), 0.0);
  vec3 sheen = mix(vec3(0.36, 0.48, 0.72), vec3(0.8, 0.84, 0.81), 0.35 + 0.4 * moult); // the periwinkle of the sleeve's chrome
  float fine = 0.7 + 0.6 * (grain - 0.5) * big;
  col += sheen * (pow(hi, 26.0) * 0.55 + pow(hi, 7.0) * 0.1 * moult) * vInk.w * worn * fine;
  col += vec3(0.8, 0.84, 0.81) * (1.0 - worn) * vInk.w * 0.5 * smoothstep(0.24, 0.05, length(q - vec2(ca, -sa) * -0.33 - vec2(sa, ca) * 0.4)); // round cells: a small wet light
  float solid = vIs.w;
  if (eyed > 0.0) { // an eye: amber, a slit that narrows and widens
    float open = vHow.w;
    float lid = abs(q.y) - 0.92 * open * sqrt(max(0.0, 1.0 - q.x * q.x));
    float ir = noise2(vec2(atan(q.y, q.x) * 5.0, l * 3.0 + seed));
    vec3 iris = mix(tint * 1.25, tint * vec3(0.75, 0.6, 0.5), smoothstep(0.3, 0.85, l)) * (0.5 + 0.75 * ir);
    float slit = smoothstep(0.05, -0.03, abs(q.y) - 0.2 * sqrt(max(0.0, 1.0 - q.x * q.x)));
    vec3 eye = mix(iris, vec3(0.006), slit) + vec3(0.8) * smoothstep(0.16, 0.08, length(q - vec2(0.3, 0.32)));
    col = mix(col, eye * 0.85, smoothstep(0.06, -0.06, lid) * smoothstep(0.0, 0.08, open) * eyed);
    solid = mix(solid, 1.0, eyed);
  }
  float al = cov * mix(solid, 1.0, rim * 0.35);
  gl_FragColor = vec4(col * vHow.z * al, al); // laid over the water, as much of it as is there
}`;

export function buildSerpent(THREE, scene, U, prelude, heard = new Float32Array(24)) {
  const ear = new Float32Array(24), going = new Float32Array(24); // the channels, followed on soft springs so no part ever snaps
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const attr = (name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CELLS * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
  const at = attr("aAt"), is = attr("aIs"), bro = attr("aBro"), how = attr("aHow"), inkA = attr("aInk");
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: fsFor(prelude), uniforms: { ...U }, depthTest: false, depthWrite: false, toneMapped: false, transparent: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // the light is already weighed by its own coverage
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);

  const FAMILY = family(), own = BODY.map((_, i) => rnd(i, 7) * 17 + 1);
  const pass = (list_, x) => { let i = 0; while (i < list_.length - 2 && x > list_[i + 1][0]) i += 1; const [a, p] = list_[i], [b, q] = list_[i + 1]; return p + (q - p) * clamp((x - a) / (b - a)); };
  const cellsAt = (x) => { let v = 0; for (let d = 0; d < SPLIT.length; d += 1) v += smooth(SPLIT[d], SPLIT[d] + LASTS[d], x); return v; }; // how many times it has doubled
  const along = (x) => pass([[0, 0.15], [1, 0.27], [2, 0.44], [3, 0.74], [4, 1]], x); // how far it is drawn out: a cell, a bean, a worm
  let E = 0, T = 0, t = 0, mid = 0, way = 0, pace = 0.5, flap = 0, song = 0, slide = 0, beats = 0, push = 0, kicked = 0;
  const JELLY = [[0.8, 0.79, 0.6], [0.78, 0.7, 0.5], [0.7, 0.62, 0.52]]; // while it is young it is clear jelly
  const list = [];
  const S = Array.from({ length: CELLS }, () => ({ x: 0, y: 0, z: 0, r: 0, turn: 0, long: 1, light: 1, solid: 1, nx: 0, ny: 0, bx: 0, by: 0, f: 0, seed: 0, kind: 0, shine: 0, open: 1, moult: 0, ink: [0, 0, 0] }));
  const SP = 150, sx = new Float64Array(SP), sy = new Float64Array(SP), sz = new Float64Array(SP), tx = new Float64Array(SP), ty = new Float64Array(SP);

  // the way it swims: a long wandering loop, as large as its own body asks, so it lies open and never crosses itself; the
  // body follows where the head has been, and the view keeps the whole of it in the middle
  const path = (q, big, wide) => {
    const a = q * 0.8 + 0.22 * Math.sin(q * 0.29), A = big * (0.86 + 0.05 * Math.sin(q * 0.23)), B = big * (0.47 + 0.05 * Math.sin(q * 0.31 + 2)), x = A * (Math.cos(a) + 0.07 * Math.cos(a * 2 + 0.6)), y = B * (Math.sin(a) + 0.12 * Math.sin(a * 2 + 0.4));
    return wide ? [x, y, 0.1 * Math.sin(q * 0.61)] : [-y, x, 0.1 * Math.sin(q * 0.61)];
  };
  const eye = { x: 0, y: 0, k: 1 };

  let lash = 0;
  function frame(sec, clock, goal, big, jump) { // clock: seconds into the track; goal: how far its limbs have come; big: its size on the screen
    const live = U.uLive.value;
    for (let b = 0, n = Math.max(1, Math.ceil(sec * 120)); b < 24; b += 1) for (let k = 0; k < n; k += 1) { const h = sec / n; going[b] += ((heard[b] - ear[b]) * 324 - going[b] * 36) * h; ear[b] += going[b] * h; }
    const m = Math.min(U.uRes.value.x, U.uRes.value.y) || 1;
    const hx = U.uRes.value.x / m / 2 / U.uZoom.value, hy = U.uRes.value.y / m / 2 / U.uZoom.value;
    // the player's clock ticks unevenly: the story follows it through two soft springs
    const soft = 1 - Math.exp(-sec / 0.22);
    if (jump) { mid = goal; E = goal; t = clock; } else { mid += (goal - mid) * soft; E += (mid - E) * soft; t = Math.abs(clock - t) > 1 ? clock : t + sec * live + (clock - t) * Math.min(1, sec * 0.8); }
    pace += ((0.35 + 0.8 * U.uBass.value + 0.5 * U.uHeat.value) * (0.12 + 0.88 * live) - pace) * Math.min(1, sec / 3);
    song += (Math.max(U.uLead.value, U.uPad.value * 0.8) * live - song) * Math.min(1, sec / 1.2);
    slide += sec * (0.05 + 0.22 * pace);
    // its strokes keep the beat: the wave down its body takes four, a stroke of the wings two or four
    if (jump) beats = U.uBeats.value; else beats += (U.uBeats.value - beats) * (1 - Math.exp(-sec / 0.12));
    push += (Math.max(ear[1], 0.8 * U.uPunch.value) - push) * (1 - Math.exp(-sec / 0.09));
    way += sec * pace * (0.45 + 1.35 * push) * (1 - 0.35 * E) * (0.4 + 0.6 * smooth(8, 58, t)); // each stroke carries it on, and it glides
    kicked += ((1 - 0.65 * U.uCalm.value) * live - kicked) * Math.min(1, sec / 1.2);
    const stroke = beats + 0.13 * kicked * Math.sin((beats - 0.06) * TAU); // it pushes off on each kick and glides till the next
    flap = stroke * Math.PI * 0.5;
    const wave = stroke * Math.PI * 0.5;
    lash += sec * (2 + 15 * ear[22]) * (0.1 + 0.9 * live);
    { const bar = beats / 4, f = bar - Math.floor(bar); T = E + 0.005 * kicked * (1 - (1 - f) ** 3 - f) * clamp((1 - E) * 12); } // its limbs grow by the bar, most of each step on its first beat
    // the spine: the head's way, walked back along by even steps
    const t0 = way * 0.42 + 2.2;

    const wide = hx >= hy; big *= eye.k;
    {
      let tt = t0, [px, py, pz] = path(tt, big, wide), k = 1, run = 0;
      sx[0] = px; sy[0] = py; sz[0] = pz;
      const step = (LONG * big) / (SP - 1);
      for (let g = 0; g < 2400 && k < SP; g += 1) {
        tt -= 0.004;
        const [qx, qy, qz] = path(tt, big, wide);
        const d = Math.hypot(qx - px, qy - py);
        run += d;
        while (run >= step && k < SP) { run -= step; const b = run / d; sx[k] = qx + (px - qx) * b; sy[k] = qy + (py - qy) * b; sz[k] = qz + (pz - qz) * b; k += 1; } // exactly at each step
        px = qx; py = qy; pz = qz;
      }
      for (; k < SP; k += 1) { sx[k] = sx[k - 1]; sy[k] = sy[k - 1]; sz[k] = sz[k - 1]; }
      const lean = () => { for (let i = 0; i < SP; i += 1) { const a = Math.max(0, i - 2), b = Math.min(SP - 1, i + 2), dx = sx[a] - sx[b], dy = sy[a] - sy[b], l = Math.hypot(dx, dy) || 1; tx[i] = dx / l; ty[i] = dy / l; } };
      lean();
      for (let i = 1; i < SP; i += 1) { // the swim's own wave, growing toward the tail
        const f = i / SP, w = 0.038 * big * (0.7 + 0.55 * ear[0]) * (0.35 * smooth(0.02, 0.2, f) + 0.9 * smooth(0.35, 0.7, f)) * Math.sin(f * 12 - wave);
        sx[i] -= ty[i] * w; sy[i] += tx[i] * w;
      }
      lean();
    }
    const opened = smooth(0.2, 0.25, T) * (1 - 0.94 * Math.max(0, Math.sin(way * 0.9) ** 40)); // it wakes, and blinks
    const wings = [smooth(0.46, 0.7, T) + 0.18 * smooth(0.7, 0.98, T), smooth(0.58, 0.82, T) + 0.12 * smooth(0.8, 1, T), smooth(0.74, 0.95, T)], fan = smooth(0.4, 0.85, T);
    { // the view: on the middle of all of it, wings and tail too, and a little farther off if it would not fit
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const see = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
      for (let i = 0; i < SP; i += 6) see(sx[i], sy[i]);
      see(sx[0] + tx[0] * 0.23 * big, sy[0] + ty[0] * 0.23 * big); for (const e of [-1, 0, 1]) { const l = 0.32 * fan * big, dx = -tx[SP - 1], dy = -ty[SP - 1]; see(sx[SP - 1] + (dx * (1 - 0.5 * e * e) - dy * e * 0.85) * l, sy[SP - 1] + (dy * (1 - 0.5 * e * e) + dx * e * 0.85) * l); }
      for (let w = 0; w < 2; w += 1) for (const e of [-1, 1]) { const k = Math.round(WING[w] * (SP - 1)), l = (0.06 + [0.4, 0.3][w] * wings[w]) * big * e; see(sx[k] - ty[k] * l, sy[k] + tx[k] * l); }
      const fit = Math.min(1, (hx * 0.97) / ((x1 - x0) / 2 / eye.k), (hy * 0.97) / ((y1 - y0) / 2 / eye.k)), q = jump ? 1 : 1 - Math.exp(-sec / 1.6);
      eye.x += ((x0 + x1) / 2 - eye.x) * q; eye.y += ((y0 + y1) / 2 - eye.y) * q; eye.k += (fit - eye.k) * (jump ? 1 : 1 - Math.exp(-sec / 3));
      for (let i = 0; i < SP; i += 1) { sx[i] -= eye.x; sy[i] -= eye.y; }
    }
    // where on the screen a point of the body is: s back from the neck, x across
    const P = { x: 0, y: 0, z: 0, dx: 1, dy: 0 };
    const place = (at, x) => {
      const fu = (at / LONG) * (SP - 1), k = Math.max(0, Math.min(SP - 2, Math.floor(fu))), f = Math.max(0, Math.min(1, fu - k)), on = fu < 0 ? -at * big : 0;
      let dx = tx[k] + (tx[k + 1] - tx[k]) * f, dy = ty[k] + (ty[k + 1] - ty[k]) * f; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; P.dx = dx; P.dy = dy;
      P.x = sx[k] + (sx[k + 1] - sx[k]) * f + dx * on - dy * x * big; P.y = sy[k] + (sy[k + 1] - sy[k]) * f + dy * on + dx * x * big; P.z = sz[k] + (sz[k + 1] - sz[k]) * f;
    };
    let n = 0;
    // its skin: from the first cell down the family, each to where it now is on its way from its mother's place to its own
    const old = cellsAt(t), long_ = along(old), form = smooth(2, 4.2, old), pig = smooth(40, 66, t), hard = smooth(50, 63, t), fat = 1 + 0.55 * smooth(30, 44, t) * (1 - smooth(60, 104, t)), solid = 0.74 + 0.26 * smooth(16, 48, t), mid0 = 0.3 * LONG;
    const show = (id, f, k, twin) => {
      const N = FAMILY[id], a = N.at, o = N.mum < 0 ? null : FAMILY[N.mum].at, r = 0.22 * 2 ** (-N.depth / 3) * (1 - form) + N.r * form, l = 1 + (N.long - 1) * form, m = smooth(0.5, 1, f);
      a.s = o ? o.s + (N.s - o.s) * k : N.s; a.x = o ? o.x + (N.x - o.x) * k : N.x; a.z = o ? o.z + (N.z - o.z) * k : N.z; a.nx = o ? o.nx + (N.nx - o.nx) * k : N.nx;
      a.r = o ? o.r + (r - o.r) * k : r; a.long = o ? o.long + (l - o.long) * k : l; a.seed = o ? o.seed + (N.seed - o.seed) * m : N.seed; a.tint = o ? o.tint + (N.tint - o.tint) * m : N.tint;
      for (let q = 0; q < 3; q += 1) a.ink[q] = o ? o.ink[q] + (N.ink[q] - o.ink[q]) * k : N.ink[q];
      if (t > N.start) {
        const g = clamp((t - N.start) / N.lasts), h = smoother(0.1, 0.94, g);
        show(N.kids[0], g, h, true); const c = S[n - 1]; show(N.kids[1], g, h, true); const d = S[n - 1];
        if (g < 1 && N.start + N.lasts < 50 && FAMILY[N.kids[0]].start > t && FAMILY[N.kids[1]].start > t) for (const [e, w] of [[c, d], [d, c]]) { // parting: each knows where its twin is
          const ex = (w.x - e.x) / e.r, ey = (w.y - e.y) / e.r, cs = Math.cos(e.turn), sn = Math.sin(e.turn); e.bx = (cs * ex + sn * ey) / e.long; e.by = -sn * ex + cs * ey; e.f = Math.max(g, 1e-4); e.axis = Math.atan2(e.by, e.bx + (e === c ? -1e-5 : 1e-5));
        }
        return;
      }
      const u = a.s / LONG, back = 1 - N.head; if (form > 0.99 && back > 0.5 && a.z < -0.55 * girth(u)) { S[n].r = 0; S[n].f = 0; n += 1; return; } // under the others
      const c = S[n]; n += 1;
      place(mid0 + (a.s - mid0) * long_, a.x * fat * (1 + 0.05 * back * Math.sin(u * 26 - wave)));
      c.x = P.x; c.y = P.y; c.z = P.z * 0.4 + a.z - Math.max(0, u) * 0.2; c.r = a.r * big * (N.leaf ? 1 : 1.1) * fat; c.long = 1 + (a.long - 1) / fat; c.turn = Math.atan2(P.dy, P.dx) + Math.PI; c.nx = -P.dy * a.nx; c.ny = P.dx * a.nx; c.f = 0;
      const dim = 1 - 0.45 * hard * back * (0.5 - 0.5 * Math.max(-1, Math.min(1, a.z / girth(u))));
      c.light = dim * (1 + 0.35 * (1 - smooth(70, 110, t)) * pig) * (0.80 + 0.66 * ear[8 + Math.max(0, Math.min(11, Math.floor(u * 12)))]); c.solid = solid; c.seed = a.seed; c.kind = -hard; c.open = 1; c.moult = smoother(0.55 + 0.25 * rnd(id, 5), 0.68 + 0.25 * rnd(id, 5), T);
      const two = a.tint < 0.5 ? 0 : 1, tk = a.tint * 2 - two; for (let q = 0; q < 3; q += 1) { const j = JELLY[two][q] + (JELLY[two + 1][q] - JELLY[two][q]) * tk; c.ink[q] = j + (a.ink[q] - j) * pig; }
      const band = Math.sin(u * 9 - slide * 6); c.shine = 0.35 * (1 - pig) + pig * 0.7 * (0.45 + 0.4 * song + (0.25 + 0.5 * song) * Math.max(0, band) ** 3);
    };
    show(0, 1, 1);
    // and all that grows out of it
    for (let i = COME; i < CELLS; i += 1) {
      const b = BODY[i];
      if (b.part === 14) { const f = (b.k + way * 0.0035) % 1; b.u = 0.06 + 0.8 * f; b.z = girth(b.u) + 0.004; b.fit = smooth(0, 0.05, f) * smooth(1, 0.95, f) * (0.35 + 0.65 * girth(b.u) / 0.092); } // carried slowly down it, and round again
      const g = smoother(b.from, b.from + b.over, T);
      if (g < 0.002) continue;
      const c = S[n]; n += 1;
      let light = 0.92 + 0.3 * ear[8 + (i % 12)];
      {
        let along = b.ahead, side = b.x, tn = 0, dip = b.nx;
        const beat = Math.sin(b.w ? flap * 2 - 0.9 : flap - 0.3) * (0.5 + 1.1 * (b.w ? ear[6] : ear[2]));
        if (b.part === 4) { // the tongue: it flickers out with its channel
          const out = 0.35 + 0.65 * ear[20], at = (v) => [b.ahead + out * 0.105 * v, 0.03 * out * Math.max(0, v - 0.6) ** 1.2 * 2 + 0], sway = 0.012 * Math.sin(wave * 2 + b.k * 3) * b.k * out;
          const [a, x] = at(b.k), [a2, x2] = at(b.k + 0.02); along = a; side = b.side * x + sway; tn = b.side * Math.atan2(x2 - x, a2 - a);
        } else if (b.part === 5) { const o = 0.95 + 0.1 * Math.sin(way * 1.2 - b.k * 7); tn = Math.PI - b.turn * o * 1.3; const reach = b.r * b.long * 0.8 * g; side += Math.sin(tn) * reach; along += Math.cos(tn) * reach; }
        else if (b.part === 6) { // a wing: its feathers fan from the shoulder, and it beats slowly
          const open = wings[b.w], sweep = [0.95, 1.5, 1.2][b.w] + b.q * 1.5 * (0.3 + 0.62 * open) + 0.15 * beat * (1 - b.q * 0.4) + 0.12 * Math.sin(flap - 1.4 - b.k * 1.3) * b.k;
          const len = ([0.42, 0.33, 0.37][b.w] - [0.2, 0.15, 0.16][b.w] * b.q) * (0.35 + 0.65 * open) * (1 - 0.08 * beat), a = sweep + b.k * 0.36;
          side = b.side * (girth(b.u) * 0.6 + Math.sin(a) * len * b.k); along = Math.cos(a) * len * b.k; tn = b.side * (a + 0.13 + 0.1 * b.k);
        } else if (b.part === 7) { // the tail's fan
          const a = Math.PI + b.q * (0.9 + 1.1 * fan) * (0.86 + 0.26 * ear[4]) + 0.25 * Math.sin(wave - 3 - b.k * 1.5) * b.k, len = (0.17 + 0.15 * fan) * (1 - 0.5 * Math.abs(b.q));
          side = Math.sin(a) * len * b.k; along = Math.cos(a) * len * b.k; tn = a + b.q * 0.3;
        } else if (b.part === 8) { // a leg, one step to a kick: hip, knee, ankle, toes
          const ph = flap * 2 + (b.hind ? Math.PI : 0) + (b.side > 0 ? 0 : Math.PI) + b.l * 0.35, st = Math.sin(ph), lift = Math.cos(ph), go = 0.2 + 0.26 * ear[1];
          const a1 = (b.hind ? 1.3 : 1.62) - go * st, a2 = (b.hind ? 2.25 : 0.82) - 0.55 * go * st + (b.hind ? -0.3 : 0.3) * lift * go * 2, a3 = (b.hind ? 1.25 : 0.95) - 0.4 * go * st;
          const on = b.bone, L = b.size, a = on === 0 ? a1 : on === 1 ? a2 : a3 + b.q * (0.36 + 0.06 * lift);
          let px = 0, pa = 0;
          if (on > 0) { px += Math.sin(a1) * 0.09 * L; pa += Math.cos(a1) * 0.09 * L; }
          if (on > 1) { px += Math.sin(a2) * 0.082 * L; pa += Math.cos(a2) * 0.082 * L; }
          const len = [0.09, 0.082, 0.062 * (b.hind ? 1.2 : 1) * [0.72, 0.92, 1, 1.06, 0.7][b.q + 2]][on] * L * b.k, wide = on < 2 ? b.x : 0;
          side = b.side * (girth(b.u) * 0.72 + (px + Math.sin(a) * len + Math.cos(a) * wide) * g); along = (pa + Math.cos(a) * len - Math.sin(a) * wide) * g; tn = b.side * a;
        } else if (b.part === 9) { const a = Math.PI + 0.22 * Math.sin(wave - b.k * 16) + b.side * (0.24 + 0.5 * ear[21]); tn = a; side = Math.sin(a) * b.r * b.long * 0.7; along = Math.cos(a) * b.r * b.long * 0.7; }
        else if (b.part === 10) { // the frill, opening and closing a little
          const a = 1.0 + b.q * 1.75 * (0.8 + 0.28 * ear[7]) + 0.05 * Math.sin(wave - b.q * 4), len = (b.w ? 0.185 : 0.13) * (0.75 + 0.25 * Math.sin(b.q * Math.PI));
          side = b.side * (0.044 + Math.sin(a) * len * b.k); along = b.ahead + Math.cos(a) * len * b.k; tn = b.side * (a + 0.15 * b.k);
        } else if (b.part === 13) { // cilia, beating in a wave that runs down the flank
          tn = b.side * (1.75 + (0.22 + 0.5 * ear[22]) * Math.sin(b.k * 46 - lash)); const L = b.r * b.long * 0.9;
          side = b.side * girth(b.u) * 0.93 + Math.sin(tn) * L; along = Math.cos(tn) * L;
        } else if (b.part === 14) { side = b.x * girth(b.u) * 0.8; tn = i; dip = 0; }
        else if (b.part === 15) { // an arm, feeling out, and its hand
          const out = 0.62 + 0.14 * Math.sin(way * 0.5 + b.q * 2.1 + b.side) + 0.36 * ear[5], bend = 0.55 * Math.sin(way * 0.37 + b.q * 1.7), a = 1.05 + 0.3 * b.q + bend * b.k, L = 0.27 * out * b.k;
          let sx1 = Math.sin(a) * L, al1 = Math.cos(a) * L; tn = a + bend * b.k;
          if (b.bone) { tn = a + bend + b.w * (0.2 + 0.3 * ear[5]); const F = 0.052 * b.bone; sx1 += Math.sin(tn) * F; al1 += Math.cos(tn) * F; } // its fingers spread as it reaches
          side = b.side * (girth(b.u) * 0.7 + sx1); along = al1; tn *= b.side;
        } else if (b.part === 16) { // a gill, breathing
          const a = 1.75 + 0.36 * b.q + 0.2 * ear[7] + 0.35 * b.k + 0.08 * Math.sin(wave - b.k * 2 - b.q), L = (0.125 - 0.012 * b.q) * b.k; tn = a + b.w * 0.62;
          const R = b.r * b.long * 0.7; side = b.side * (0.036 + Math.sin(a) * L + Math.sin(tn) * R); along = b.ahead + Math.cos(a) * L + Math.cos(tn) * R; tn *= b.side;
        } else tn = b.turn;
        place(b.u * LONG, 0);
        const baby = b.part === 2 && !b.third ? fat ** 1.4 : 1; if (baby > 1) side *= fat; // the young have large eyes
        c.x = P.x + (P.dx * along - P.dy * side) * big; c.y = P.y + (P.dy * along + P.dx * side) * big; c.z = P.z * 0.4 + b.z - b.u * 0.2;
        c.r = b.r * 1.1 * baby * big * g * (b.part === 14 ? b.fit : 1); c.long = b.long; c.turn = Math.atan2(P.dy, P.dx) + tn; c.nx = -P.dy * dip; c.ny = P.dx * dip;
        if (b.part === 18) light = 0.75 + 0.75 * ear[3]; // the heart: it lights with its channel
        else if (b.part === 17) light = 0.5 + 1.1 * Math.max(0, Math.sin(beats * Math.PI * 0.5 - b.k * 9)) ** 4 * (0.35 + 0.65 * live); // a light runs down the line, once in four beats
      }
      c.light = light; c.solid = 1; c.f = 0; c.seed = own[i]; c.kind = b.kind; c.moult = smoother(0.6 + 0.17 * b.u, 0.68 + 0.17 * b.u, T); c.open = b.third ? opened * smooth(0.76, 0.8, T) : opened;
      for (let q = 0; q < 3; q += 1) c.ink[q] = b.ink[q];
      const band = Math.sin((b.u + (b.part < 5 ? -b.ahead * 0.5 : 0) + b.k * 0.05) * 9 - slide * 6); c.shine = b.shine * (1 + (b.kind > 1 ? 0.6 * ear[23] : 0)) * (0.45 + 0.4 * song + (0.25 + 0.5 * song) * Math.max(0, band) ** 3);
    }
    list.length = 0; for (let k = 0; k < n; k += 1) if (S[k].r > 0) list.push(S[k]);
    list.sort((a, b) => a.z - b.z); // far to near
    n = list.length;
    for (let k = 0; k < n; k += 1) {
      const c = list[k];
      at.setXYZW(k, c.x, c.y, c.z, c.r); is.setXYZW(k, c.seed, c.moult, c.kind, c.solid); how.setXYZW(k, c.turn, c.long, c.light, c.open); inkA.setXYZW(k, c.ink[0], c.ink[1], c.ink[2], c.shine);
      if (c.f > 0) bro.setXYZW(k, c.bx, c.by, c.f, c.axis); else bro.setXYZW(k, c.nx, c.ny, 0, 0);
    }
    for (const a of [at, is, bro, how, inkA]) a.needsUpdate = true;
    geo.instanceCount = n;
    return eye;
  }
  return frame;
}
