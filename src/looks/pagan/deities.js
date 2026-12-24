// Ember's library: Indian deities with many arms and many heads, as bronze and stone reliefs - the Chola
// bronzes of Tamil Nadu (Nataraja in his ring of fire, Murugan with six heads and twelve arms, Somaskanda,
// Bhikshatana), temple stone (Durga on her lion, Trivikrama, Gajasamhara), the Mother goddesses, Vishnu's
// avatars, and the many-armed protectors of Nepal and Tibet. One figure kit (poses, arms fanned from the
// shoulders, rows and tiers of heads, crowns, the things the hands hold, halos, mounts) and a line for each
// deity; a few scenes are drawn on their own. Each draws a 128 x 128 relief with the primitives in
// reliefs.js; y grows down, the plaque runs -1..1.

const PI = Math.PI;

// the kit seen through a placement: shifted, scaled and (m = -1) mirrored
function place(k, ox = 0, oy = 0, s = 1, m = 1) {
  const X = (x) => ox + x * s * m;
  const Y = (y) => oy + y * s;
  const t = {
    dome: (cx, cy, rx, ry, z, a = 0) => k.dome(X(cx), Y(cy), rx * s, ry * s, z, a * m),
    slab: (cx, cy, w, h, z, a = 0, r = 0.02) => k.slab(X(cx), Y(cy), w * s, h * s, z, a * m, r * s),
    ring: (cx, cy, r, w, z) => k.ring(X(cx), Y(cy), r * s, w * s, z),
    ridge: (x0, y0, x1, y1, w, z) => k.ridge(X(x0), Y(y0), X(x1), Y(y1), w * s, z),
    groove: (x0, y0, x1, y1, w, d) => k.groove(X(x0), Y(y0), X(x1), Y(y1), w * s, d),
    erase: (cx, cy, rx, ry) => k.erase(X(cx), Y(cy), rx * s, ry * s),
    well: (cx, cy, r, d) => k.well(X(cx), Y(cy), r * s, d),
    path(pts, w, z) {
      for (let i = 0; i + 1 < pts.length; i += 1) t.ridge(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], w, z);
    },
    sub: (x, y, s2 = 1, m2 = 1) => place(k, X(x), Y(y), s * s2, m * m2),
  };
  return t;
}

// ---- what the hands hold: drawn at the hand (x, y), its long axis at angle ang (PI / 2 = up) ----
function item(t, name, x, y, ang, z, sc = 1, side = 1) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const P = (a, b) => [x + (c * a + s * b * side) * sc, y + (-s * a + c * b * side) * sc];
  const L = (a0, b0, a1, b1, w, zz = z) => {
    const p = P(a0, b0);
    const q = P(a1, b1);
    t.ridge(p[0], p[1], q[0], q[1], w * sc, zz);
  };
  const D = (a, b, ra, rb, zz = z) => {
    const p = P(a, b);
    t.dome(p[0], p[1], ra * sc, rb * sc, zz, -ang);
  };
  const O = (a, b, r, w, zz = z) => {
    const p = P(a, b);
    t.ring(p[0], p[1], r * sc, w * sc, zz);
  };
  switch (name) {
    case "trident":
      L(-0.14, 0, 0.34, 0, 0.017);
      L(0.3, 0, 0.45, 0, 0.016);
      for (const b of [-1, 1]) {
        L(0.3, 0, 0.32, 0.06 * b, 0.015);
        L(0.32, 0.06 * b, 0.43, 0.07 * b, 0.015);
      }
      D(0.46, 0, 0.03, 0.018);
      break;
    case "vel": // Murugan's spear, its leaf-shaped head
      L(-0.32, 0, 0.36, 0, 0.018);
      D(0.47, 0, 0.12, 0.055);
      D(0.47, 0, 0.07, 0.02, z + 0.04);
      break;
    case "drum":
      L(-0.06, 0, 0.06, 0, 0.012);
      D(0.07, 0, 0.03, 0.055);
      D(-0.07, 0, 0.03, 0.055);
      break;
    case "fire":
      D(0.02, 0, 0.03, 0.05);
      D(0.1, 0, 0.08, 0.042);
      D(0.18, 0, 0.045, 0.02);
      D(0.12, 0.04, 0.04, 0.015);
      D(0.12, -0.04, 0.04, 0.015);
      break;
    case "conch":
      D(0.07, 0, 0.075, 0.048);
      O(0.05, 0, 0.026, 0.008, z + 0.04);
      D(0.14, 0, 0.025, 0.016);
      break;
    case "discus":
      O(0.09, 0, 0.068, 0.017);
      for (let j = 0; j < 4; j += 1) {
        const a = (j / 4) * PI;
        L(0.09 + Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0.09 - Math.cos(a) * 0.06, -Math.sin(a) * 0.06, 0.008);
      }
      D(0.09, 0, 0.022, 0.022, z + 0.03);
      break;
    case "mace":
      L(-0.12, 0, 0.22, 0, 0.017);
      D(0.27, 0, 0.065, 0.055);
      break;
    case "lotus":
      L(-0.02, 0, 0.14, 0, 0.012);
      for (let j = -2; j <= 2; j += 1) {
        const p = P(0.17 + 0.03 * (1 - Math.abs(j) / 2), j * 0.028);
        t.dome(p[0], p[1], 0.05 * sc, 0.018 * sc, z, -ang - j * 0.35 * side);
      }
      D(0.18, 0, 0.022, 0.022, z + 0.03);
      break;
    case "bow": {
      const pts = [];
      for (let j = 0; j <= 8; j += 1) {
        const a = -0.32 + (0.64 * j) / 8;
        pts.push(P(a, 0.08 * (1 - (a / 0.32) ** 2)));
      }
      t.path(pts, 0.015 * sc, z);
      L(-0.32, 0, 0.32, 0, 0.006);
      break;
    }
    case "arrow":
      L(-0.16, 0, 0.26, 0, 0.01);
      D(0.28, 0, 0.04, 0.025);
      L(-0.16, 0, -0.2, 0.03, 0.008);
      L(-0.16, 0, -0.2, -0.03, 0.008);
      break;
    case "sword": {
      const p = P(0.2, 0);
      t.slab(p[0], p[1], 0.17 * sc, 0.022 * sc, z, -ang, 0.02 * sc);
      L(0.03, -0.05, 0.03, 0.05, 0.014);
      D(-0.05, 0, 0.022, 0.022);
      break;
    }
    case "chopper":
      L(-0.06, 0, 0.1, 0, 0.012);
      D(0.13, 0, 0.03, 0.065);
      break;
    case "shield":
      D(0, 0, 0.09, 0.09, z + 0.02);
      O(0, 0, 0.085, 0.012, z + 0.04);
      D(0, 0, 0.025, 0.025, z + 0.07);
      break;
    case "noose":
      L(0, 0, 0.04, 0, 0.01);
      O(0.09, 0, 0.05, 0.011);
      break;
    case "goad":
      L(-0.1, 0, 0.24, 0, 0.013);
      t.path([P(0.18, 0), P(0.2, 0.045), P(0.15, 0.07)], 0.012 * sc, z);
      break;
    case "axe":
      L(-0.12, 0, 0.22, 0, 0.015);
      D(0.18, 0.065, 0.06, 0.045);
      break;
    case "skullcup":
      D(0.03, 0, 0.04, 0.065);
      break;
    case "pot":
      D(0.02, 0, 0.065, 0.065);
      D(0.09, 0, 0.025, 0.035);
      O(0.11, 0, 0.032, 0.008);
      break;
    case "book": {
      const p = P(0.02, 0);
      t.slab(p[0], p[1], 0.035 * sc, 0.065 * sc, z + 0.02, -ang, 0.01 * sc);
      L(0.02, -0.06, 0.02, 0.06, 0.006, z + 0.05);
      break;
    }
    case "rosary":
      for (let j = 0; j < 10; j += 1) {
        const a = (j / 10) * PI * 2;
        D(-0.07 + Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.013, 0.013);
      }
      break;
    case "bell":
      L(0, 0, 0.1, 0, 0.01);
      D(-0.04, 0, 0.05, 0.045);
      break;
    case "vajra":
      L(-0.06, 0, 0.06, 0, 0.01);
      D(0.07, 0, 0.035, 0.03);
      D(-0.07, 0, 0.035, 0.03);
      D(0, 0, 0.018, 0.018, z + 0.03);
      break;
    case "deer": // a small deer leaping from the fingers
      D(0.09, 0, 0.055, 0.028);
      D(0.15, 0.025, 0.022, 0.018);
      L(0.16, 0.03, 0.22, 0.06, 0.008);
      L(0.16, 0.02, 0.21, -0.01, 0.008);
      L(0.06, 0.02, 0.03, 0.06, 0.008);
      L(0.11, 0.02, 0.09, 0.065, 0.008);
      break;
    case "snake": {
      const pts = [];
      for (let j = 0; j <= 8; j += 1) pts.push(P(j * 0.04, 0.03 * Math.sin(j * 1.3)));
      t.path(pts, 0.012 * sc, z);
      D(0.35, 0, 0.03, 0.045);
      break;
    }
    case "abhaya": // the open palm, raised: do not fear
    case "varada": {
      const p = P(0.035, 0);
      t.slab(p[0], p[1], 0.035 * sc, 0.03 * sc, z, -ang, 0.012 * sc);
      for (const b of [-0.022, -0.008, 0.008, 0.022]) L(0.06, b, 0.1, b, 0.008);
      L(0.02, 0.03, 0.06, 0.05, 0.008);
      break;
    }
    case "head": // a severed head held by its hair
      L(0, 0, -0.06, 0, 0.008);
      D(-0.1, 0, 0.045, 0.04);
      break;
    case "flag":
      L(-0.12, 0, 0.34, 0, 0.012);
      {
        const p = P(0.28, 0.06);
        t.slab(p[0], p[1], 0.05 * sc, 0.045 * sc, z, -ang, 0.01 * sc);
      }
      break;
    case "ladle":
      L(-0.06, 0, 0.2, 0, 0.01);
      D(0.23, 0, 0.032, 0.037);
      break;
    case "bowl":
      D(0.02, 0, 0.035, 0.07);
      break;
    case "tusk":
      t.path([P(0, 0), P(0.06, 0.02), P(0.12, 0)], 0.013 * sc, z);
      break;
    case "modak":
      D(0.05, 0, 0.04, 0.035);
      D(0.09, 0, 0.015, 0.012);
      break;
    case "mirror":
      L(-0.06, 0, 0.08, 0, 0.01);
      O(0.13, 0, 0.042, 0.011);
      break;
    case "parrot":
      D(0.06, 0, 0.05, 0.03);
      D(0.11, 0.01, 0.022, 0.02);
      L(0.02, 0, -0.06, 0.01, 0.01);
      break;
    case "staff": // a khatvanga: a staff topped with skulls and a trident
      L(-0.25, 0, 0.32, 0, 0.012);
      for (let j = 0; j < 3; j += 1) D(0.24 + j * 0.035, 0, 0.018, 0.02);
      L(0.35, 0, 0.42, 0, 0.01);
      L(0.36, 0, 0.41, 0.03, 0.008);
      L(0.36, 0, 0.41, -0.03, 0.008);
      break;
    case "herb":
      L(0, 0, 0.12, 0, 0.008);
      D(0.14, 0.02, 0.03, 0.015);
      D(0.1, -0.02, 0.03, 0.015);
      break;
    case "flowers":
      for (let j = -2; j <= 2; j += 1) L(0, 0, 0.18, j * 0.025, 0.007);
      for (let j = -2; j <= 2; j += 1) D(0.19, j * 0.026, 0.017, 0.017);
      break;
    case "plough":
      L(-0.1, 0, 0.22, 0, 0.012);
      L(0.22, 0, 0.18, 0.08, 0.014);
      break;
    case "pestle":
      L(-0.12, 0, 0.2, 0, 0.018);
      break;
    case "hide": // the flayed elephant held up behind (Gajasamhara, Chakrasamvara): just the hand
    case "veena":
    case "fist":
    case "kati":
    case "cross":
    default:
      break;
  }
}

// ---- heads ----
function head(t, x, y, o = {}) {
  const s = o.s || 1;
  const z = o.z ?? 0.9;
  const H = t.sub(x, y, s);
  const kind = o.kind || "human";
  const fierce = o.fierce;
  const eyes = () => {
    if (fierce) {
      for (const e of [-1, 1]) H.dome(e * 0.04, -0.02, 0.026, 0.022, z + 0.05);
    } else for (const e of [-1, 1]) H.groove(e * 0.06, -0.012, e * 0.02, -0.012, 0.012, 0.14);
  };
  if (kind === "elephant") {
    for (const e of [-1, 1]) {
      H.dome(e * 0.16, 0.0, 0.1, 0.13, z - 0.12);
      H.ring(e * 0.16, 0.0, 0.09, 0.012, z - 0.08);
    }
    H.dome(0, 0, 0.11, 0.12, z);
    H.path([[0, 0.06], [0.01, 0.15], [0.03, 0.22], [0.09, 0.27], [0.13, 0.23]], 0.032, z + 0.04);
    H.ridge(-0.05, 0.08, -0.09, 0.14, 0.013, z + 0.03);
    for (const e of [-1, 1]) H.groove(e * 0.065, -0.02, e * 0.03, -0.02, 0.01, 0.12);
  } else if (kind === "lion") {
    for (let j = 0; j < 14; j += 1) {
      const a = (j / 14) * PI * 2;
      H.dome(Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0.04, 0.04, z - 0.06);
    }
    H.dome(0, 0, 0.11, 0.12, z);
    H.dome(0, 0.03, 0.05, 0.035, z + 0.04);
    H.well(0, 0.08, 0.035, 0.25);
    for (const e of [-1, 1]) H.ridge(e * 0.025, 0.06, e * 0.02, 0.1, 0.008, z + 0.02);
    for (const e of [-1, 1]) H.dome(e * 0.045, -0.03, 0.022, 0.02, z + 0.05);
  } else if (kind === "boar") {
    H.dome(0, 0, 0.1, 0.11, z);
    H.dome(0.03, 0.08, 0.07, 0.11, z + 0.02, -0.3);
    H.dome(0.06, 0.17, 0.04, 0.03, z + 0.06);
    H.ridge(-0.01, 0.12, -0.06, 0.08, 0.012, z + 0.05);
    for (const e of [-1, 1]) H.dome(e * 0.08, -0.11, 0.03, 0.045, z - 0.03);
  } else if (kind === "horse") {
    H.dome(0, 0.03, 0.075, 0.16, z);
    H.dome(0, 0.15, 0.06, 0.04, z + 0.03);
    for (const e of [-1, 1]) H.dome(e * 0.05, -0.15, 0.022, 0.05, z - 0.02);
    for (let j = 0; j < 4; j += 1) H.ridge(0, -0.12 + j * 0.05, -0.1, -0.08 + j * 0.05, 0.012, z - 0.04);
    eyes();
  } else if (kind === "monkey") {
    H.dome(0, 0, 0.1, 0.12, z);
    H.dome(0, 0.06, 0.075, 0.055, z + 0.04);
    for (const e of [-1, 1]) H.dome(e * 0.11, 0, 0.03, 0.045, z - 0.05);
    eyes();
  } else if (kind === "eagle") {
    H.dome(0, 0, 0.09, 0.11, z);
    H.path([[0, 0], [0.05, 0.06], [0.03, 0.13]], 0.028, z + 0.05);
    eyes();
  } else if (kind === "buffalo") {
    H.dome(0, 0.02, 0.1, 0.13, z);
    H.dome(0, 0.1, 0.07, 0.05, z + 0.03);
    for (const e of [-1, 1]) H.path([[e * 0.07, -0.08], [e * 0.2, -0.13], [e * 0.29, -0.06], [e * 0.3, 0.05]], 0.03, z);
    for (const e of [-1, 1]) H.dome(e * 0.045, -0.02, 0.025, 0.022, z + 0.05);
  } else {
    // a human face: ears with great round earrings, eyes, nose, mouth
    for (const e of [-1, 1]) {
      H.dome(e * 0.097, 0.01, 0.028, 0.05, z - 0.08);
      H.ring(e * 0.1, 0.085, 0.026, 0.008, z - 0.04);
    }
    H.dome(0, 0, 0.1, 0.12, z);
    eyes();
    H.ridge(0, -0.03, 0, 0.03, 0.014, z + 0.04);
    if (fierce) {
      H.well(0, 0.07, 0.035, 0.2);
      for (const e of [-1, 1]) H.ridge(e * 0.025, 0.055, e * 0.025, 0.1, 0.008, z + 0.02);
    } else H.groove(-0.03, 0.065, 0.03, 0.065, 0.01, 0.1);
    if (o.tongue) H.ridge(0, 0.08, 0, 0.18, 0.022, z + 0.04);
    if (o.third) H.dome(0, -0.06, 0.012, 0.02, z + 0.04);
    if (o.namam) H.path([[-0.04, -0.11], [-0.03, -0.03], [0, 0.0], [0.03, -0.03], [0.04, -0.11]], 0.012, z + 0.05);
  }
  crown(H, o.crown, z, kind === "elephant" ? 0.04 : 0);
}

function crown(H, kind, z, lift = 0) {
  const y0 = -lift;
  switch (kind) {
    case "kirita": // Vishnu's tall cylinder of tiers
      H.slab(0, y0 - 0.15, 0.088, 0.035, z);
      H.slab(0, y0 - 0.22, 0.077, 0.035, z + 0.03);
      H.slab(0, y0 - 0.29, 0.064, 0.035, z);
      H.slab(0, y0 - 0.355, 0.052, 0.03, z + 0.03);
      H.dome(0, y0 - 0.41, 0.036, 0.045, z);
      for (const e of [-1, 1]) H.dome(e * 0.09, y0 - 0.17, 0.03, 0.04, z - 0.03);
      break;
    case "karanda": // the goddess's crown of stacked pots
      H.dome(0, y0 - 0.17, 0.085, 0.07, z);
      H.dome(0, y0 - 0.26, 0.064, 0.055, z + 0.02);
      H.dome(0, y0 - 0.33, 0.045, 0.045, z);
      H.dome(0, y0 - 0.39, 0.026, 0.032, z + 0.02);
      break;
    case "jata": // Shiva's piled matted locks, the crescent moon, a fan of locks behind
      for (let j = 0; j < 9; j += 1) {
        const a = 0.25 + (j / 8) * (PI - 0.5);
        H.ridge(0, y0 - 0.17, Math.cos(a) * 0.22, y0 - 0.17 - Math.sin(a) * 0.2, 0.013, z - 0.2);
      }
      H.dome(0, y0 - 0.19, 0.09, 0.11, z);
      for (const e of [-0.04, 0, 0.04]) H.groove(e, y0 - 0.27, e * 1.5, y0 - 0.11, 0.008, 0.08);
      H.ring(0.06, y0 - 0.24, 0.025, 0.007, z + 0.05);
      break;
    case "flame": // fierce hair standing up in flames
      for (let j = 0; j < 7; j += 1) {
        const a = PI * (0.12 + (0.76 * j) / 6);
        H.dome(Math.cos(a) * 0.11, y0 - 0.08 - Math.sin(a) * 0.14, 0.024, 0.065, z - 0.02, -(a - PI / 2));
      }
      H.slab(0, y0 - 0.11, 0.1, 0.022, z + 0.02);
      break;
    case "skulls": // a band of five skulls, flames above
      crown(H, "flame", z - 0.05, lift);
      for (let j = -2; j <= 2; j += 1) H.dome(j * 0.045, y0 - 0.15 + 0.008 * Math.abs(j), 0.022, 0.026, z + 0.04);
      break;
    case "bun":
      H.dome(0, y0 - 0.15, 0.07, 0.06, z);
      H.dome(0, y0 - 0.22, 0.04, 0.04, z + 0.02);
      break;
    case "five": // a five-leaved crown
      H.slab(0, y0 - 0.12, 0.1, 0.02, z);
      for (let j = -2; j <= 2; j += 1) H.dome(j * 0.045, y0 - 0.17 + 0.01 * Math.abs(j), 0.022, 0.04, z + 0.02);
      break;
    case "horns": // the buffalo-horn headdress of the Pashupati seal
      for (const e of [-1, 1]) H.path([[0, y0 - 0.12], [e * 0.13, y0 - 0.17], [e * 0.24, y0 - 0.3], [e * 0.26, y0 - 0.42]], 0.028, z);
      H.slab(0, y0 - 0.25, 0.025, 0.12, z + 0.02);
      break;
    default:
      break;
  }
}

// heads: rows and tiers, the side and upper ones smaller and set back; returns the head spots
const LAYOUT = {
  1: [[0, 0, 1, 0]],
  2: [[-0.11, 0, 0.88, 0], [0.11, 0, 0.88, 0]],
  3: [[-0.17, 0.02, 0.82, 1], [0.17, 0.02, 0.82, 1], [0, 0, 1, 0]],
  4: [[-0.17, 0.02, 0.82, 1], [0.17, 0.02, 0.82, 1], [0, -0.23, 0.7, 2], [0, 0, 1, 0]],
  5: [[-0.3, 0.05, 0.66, 2], [0.3, 0.05, 0.66, 2], [-0.16, 0.02, 0.82, 1], [0.16, 0.02, 0.82, 1], [0, 0, 1, 0]],
  6: [[-0.13, -0.21, 0.66, 2], [0.13, -0.21, 0.66, 2], [0, -0.25, 0.72, 2], [-0.17, 0.02, 0.82, 1], [0.17, 0.02, 0.82, 1], [0, 0, 1, 0]],
  8: [[-0.12, -0.36, 0.55, 3], [0.12, -0.36, 0.55, 3], [-0.15, -0.19, 0.66, 2], [0.15, -0.19, 0.66, 2], [0, -0.21, 0.7, 2], [-0.17, 0.02, 0.82, 1], [0.17, 0.02, 0.82, 1], [0, 0, 1, 0]],
  9: [[-0.13, -0.37, 0.55, 3], [0.13, -0.37, 0.55, 3], [0, -0.39, 0.58, 3], [-0.15, -0.19, 0.66, 2], [0.15, -0.19, 0.66, 2], [0, -0.21, 0.7, 2], [-0.17, 0.02, 0.82, 1], [0.17, 0.02, 0.82, 1], [0, 0, 1, 0]],
  11: [[0, -0.62, 0.42, 5], [0, -0.51, 0.48, 4], [-0.13, -0.37, 0.55, 3], [0.13, -0.37, 0.55, 3], [0, -0.39, 0.58, 3], [-0.15, -0.19, 0.66, 2], [0.15, -0.19, 0.66, 2], [0, -0.21, 0.7, 2], [-0.17, 0.02, 0.82, 1], [0.17, 0.02, 0.82, 1], [0, 0, 1, 0]],
};

function heads(t, x, y, S) {
  const n = S.heads || 1;
  const L = LAYOUT[n] || LAYOUT[1];
  const tiers = L.some((h) => h[1] < -0.1);
  const top = Math.min(...L.map((h) => h[1]));
  L.forEach(([dx, dy, s, depth], i) => {
    const kind = (S.headKinds && S.headKinds[i]) || S.head || "human";
    const showCrown = !tiers || dy === top;
    head(t, x + dx, y + dy, { s, z: 0.9 - depth * 0.07, kind, crown: showCrown ? S.crown : "bun", fierce: S.fierce, tongue: S.tongue && i === L.length - 1, third: S.third, namam: S.namam });
  });
}

// ---- poses: the legs, and the floor the figure stands or sits on ----
const POSES = {
  stand: { legs: [[[-0.08, 0.14], [-0.08, 0.5], [-0.075, 0.82]], [[0.08, 0.14], [0.08, 0.5], [0.075, 0.82]]] },
  tribhanga: { hip: 0.05, legs: [[[-0.03, 0.15], [-0.09, 0.5], [-0.1, 0.82]], [[0.13, 0.15], [0.1, 0.5], [0.04, 0.82]]] },
  dance: { hip: 0.03, legs: [[[0, 0.16], [0.06, 0.5], [0.02, 0.8]], [[0.1, 0.14], [0.3, 0.2], [-0.3, 0.38]]] },
  urdhva: { legs: [[[-0.05, 0.15], [-0.06, 0.5], [-0.06, 0.82]], [[0.1, 0.12], [0.24, -0.3], [0.3, -0.72]]] },
  lunge: { legs: [[[-0.08, 0.15], [-0.3, 0.48], [-0.5, 0.8]], [[0.09, 0.15], [0.32, 0.36], [0.3, 0.78]]] },
  walk: { legs: [[[-0.06, 0.15], [-0.11, 0.5], [-0.17, 0.83]], [[0.08, 0.15], [0.13, 0.5], [0.21, 0.8]]] },
  seat: { seat: true },
  lalita: { seat: true, pendant: true },
};

function legs(t, S) {
  const P = POSES[S.pose || "stand"];
  if (P.seat) {
    t.dome(0, 0.27, 0.34, 0.1, 0.8);
    if (P.pendant) {
      t.ridge(-0.32, 0.3, 0.1, 0.26, 0.055, 0.86);
      t.dome(-0.03, 0.24, 0.05, 0.03, 0.9);
      t.ridge(0.08, 0.2, 0.3, 0.3, 0.06, 0.86);
      t.ridge(0.3, 0.3, 0.28, 0.6, 0.048, 0.84);
      t.dome(0.31, 0.64, 0.06, 0.03, 0.86);
    } else {
      t.ridge(-0.3, 0.31, 0.16, 0.25, 0.055, 0.86);
      t.ridge(0.3, 0.31, -0.16, 0.25, 0.055, 0.88);
      for (const e of [-1, 1]) t.dome(e * 0.17, 0.22, 0.05, 0.03, 0.92);
    }
    return 0.38;
  }
  if (S.tail === "fish") {
    t.path([[0, 0.15], [0.08, 0.4], [0.12, 0.6], [0.02, 0.76], [-0.12, 0.82]], 0.09, 0.84);
    t.dome(-0.2, 0.82, 0.1, 0.04, 0.82, 0.5);
    t.dome(-0.18, 0.9, 0.1, 0.035, 0.82, -0.4);
    for (let j = 0; j < 6; j += 1) t.ring(0.05 + 0.02 * Math.sin(j), 0.25 + j * 0.09, 0.03, 0.007, 0.92);
    return 0.86;
  }
  if (S.tail === "tortoise") {
    t.dome(0, 0.48, 0.42, 0.3, 0.8);
    for (let j = -2; j <= 2; j += 1) t.groove(j * 0.14, 0.24, j * 0.18, 0.74, 0.012, 0.15);
    t.groove(-0.38, 0.48, 0.38, 0.48, 0.012, 0.15);
    t.dome(0.46, 0.62, 0.07, 0.05, 0.75);
    return 0.86;
  }
  if (S.tail === "dagger") {
    // the ritual dagger: a three-edged blade rising from a makara mouth
    t.dome(0, 0.28, 0.12, 0.07, 0.85);
    t.path([[-0.1, 0.33], [0, 0.95]], 0.03, 0.88);
    t.path([[0.1, 0.33], [0, 0.95]], 0.03, 0.88);
    t.path([[0, 0.33], [0, 0.95]], 0.035, 0.95);
    return 0.95;
  }
  const hip = P.hip || 0;
  for (const leg of P.legs) {
    t.ridge(leg[0][0] + hip * 0.5, leg[0][1], leg[1][0], leg[1][1], 0.068, 0.84);
    t.ridge(leg[1][0], leg[1][1], leg[2][0], leg[2][1], 0.05, 0.84);
    t.dome(leg[1][0], leg[1][1], 0.045, 0.04, 0.86);
    const end = leg[2];
    t.dome(end[0], end[1] + 0.02, 0.055, 0.028, 0.86);
    t.dome(end[0], end[1] - 0.03, 0.04, 0.012, 0.9); // anklet
  }
  if (S.legs3) t.ridge(0, 0.15, 0.02, 0.82, 0.05, 0.8);
  if (S.extraLegs) {
    for (const e of [-1, 1]) for (let j = 0; j < S.extraLegs; j += 1) {
      const a = 0.25 + j * 0.22;
      t.path([[e * 0.08, 0.15], [e * (0.2 + 0.12 * j), 0.3 + j * 0.02], [e * (0.3 + 0.16 * j), 0.55 + 0.1 * Math.sin(a)]], 0.032, 0.7 - j * 0.03);
    }
  }
  return 0.86;
}

// ---- arms: fanned from the shoulders; items listed front pair first, deity's right (viewer left) first ----
function armsOf(t, S, tx) {
  const n = S.arms || 4;
  const mL = Math.ceil(n / 2);
  const mR = Math.floor(n / 2);
  const many = Math.max(mL, mR) >= 5;
  const w = S.armW || (many ? 0.028 : Math.max(mL, mR) >= 3 ? 0.034 : 0.04);
  const isc = S.itemScale || (many ? 0.62 : Math.max(mL, mR) >= 3 ? 0.8 : 1);
  const items = S.items || [];
  const spread = S.front === "spread";
  for (const side of [-1, 1]) {
    const m = side < 0 ? mL : mR;
    for (let i = 0; i < m; i += 1) {
      const name = items[i * 2 + (side < 0 ? 0 : 1)] || (i === 0 && !spread ? (side < 0 ? "abhaya" : "varada") : "fist");
      const sx = tx + side * 0.16;
      const sy = -0.33 + (many ? 0.012 * i : 0);
      let ex;
      let ey;
      let hx;
      let hy;
      let ang = PI / 2 - side * 0.2;
      let z = 0.82 - 0.03 * i;
      if (i === 0 && !spread) {
        z = 0.97;
        const f = (S.front && S.front[side < 0 ? 0 : 1]) || (name === "varada" ? "down" : name === "kati" ? "hip" : name === "cross" ? "cross" : name === "veena" ? (side < 0 ? "veenaTop" : "veenaLow") : "up");
        const A = {
          up: [0.29, -0.12, 0.27, -0.3, PI / 2],
          down: [0.28, -0.1, 0.33, 0.1, -PI / 2],
          hip: [0.31, -0.12, 0.2, 0.05, -PI / 2],
          cross: [-0.02, -0.15, -0.3, -0.05, -PI / 2],
          out: [0.3, -0.22, 0.48, -0.2, PI / 2 - side * 0.5],
          raise: [0.3, -0.42, 0.36, -0.62, PI / 2 - side * 0.3],
          veenaTop: [0.3, -0.16, 0.24, -0.3, PI / 2],
          veenaLow: [0.25, -0.05, 0.12, 0.02, -PI / 2],
        }[f];
        ex = tx + side * A[0];
        ey = A[1];
        hx = tx + side * A[2];
        hy = A[3];
        ang = side < 0 ? PI - A[4] : A[4];
        if (f === "up" || f === "down" || f === "hip") ang = A[4];
      } else {
        const j = spread ? i : i - 1;
        const mm = spread ? m : m - 1;
        const lo = S.lo ?? -0.7;
        const hi = S.hi ?? (many ? 1.35 : 1.1);
        const a = mm <= 1 ? (S.one ?? 0.5) : lo + ((hi - lo) * j) / (mm - 1);
        const L1 = S.l1 || 0.2;
        const L2 = S.l2 || 0.18;
        const b = a + (PI / 2 - a) * (S.bend ?? 0.55);
        ex = sx + side * Math.cos(a) * L1;
        ey = sy - Math.sin(a) * L1;
        hx = ex + side * Math.cos(b) * L2;
        hy = ey - Math.sin(b) * L2;
      }
      t.ridge(sx, sy, ex, ey, w, z);
      t.ridge(ex, ey, hx, hy, w * 0.85, z);
      t.dome(sx + (ex - sx) * 0.35, sy + (ey - sy) * 0.35, w * 1.2, w * 1.2, z + 0.02);
      t.dome(ex + (hx - ex) * 0.85, ey + (hy - ey) * 0.85, w * 1.0, w * 1.0, z + 0.02);
      t.dome(hx, hy, w * 1.1, w * 1.1, z + 0.01);
      item(t, name, hx, hy, ang, z + 0.03, isc * (name === "vel" ? 1.4 : 1), side);
    }
  }
}

// ---- halos behind the figure, bases and mounts below ----
function halo(t, kind, S, hy) {
  if (!kind) return;
  if (kind === "fire") {
    // Nataraja's ring of fire, its flames all round but the foot
    t.ring(0, 0.04, 0.86, 0.035, 0.6);
    t.ring(0, 0.04, 0.8, 0.012, 0.5);
    for (let j = 0; j <= 22; j += 1) {
      const a = -0.35 + ((PI + 0.7) * j) / 22;
      const cx = Math.cos(a) * 0.93;
      const cy = 0.04 - Math.sin(a) * 0.93;
      t.dome(cx, cy, 0.06, 0.022, 0.6, -a);
      t.dome(Math.cos(a + 0.05) * 0.9, 0.04 - Math.sin(a + 0.05) * 0.9, 0.035, 0.012, 0.55, -a - 0.6);
      t.dome(Math.cos(a - 0.05) * 0.9, 0.04 - Math.sin(a - 0.05) * 0.9, 0.035, 0.012, 0.55, -a + 0.6);
    }
  } else if (kind === "arch") {
    // a temple bronze's prabhavali: pillars, an arch of flames, a lion face at the top
    for (const e of [-1, 1]) t.ridge(e * 0.74, 0.88, e * 0.74, -0.15, 0.03, 0.5);
    for (let j = 0; j <= 24; j += 1) {
      const a = (PI * j) / 24;
      const cx = Math.cos(a) * 0.74;
      const cy = -0.15 - Math.sin(a) * 0.74;
      const nx = Math.cos(a + PI / 24) * 0.74;
      const ny = -0.15 - Math.sin(a + PI / 24) * 0.74;
      if (j < 24) t.ridge(cx, cy, nx, ny, 0.03, 0.5);
      if (j % 2 === 0) t.dome(Math.cos(a) * 0.8, -0.15 - Math.sin(a) * 0.8, 0.05, 0.018, 0.5, -a);
    }
    t.dome(0, -0.9, 0.08, 0.065, 0.62);
    for (const e of [-1, 1]) t.well(e * 0.03, -0.91, 0.014, 0.1);
  } else if (kind === "disc") {
    t.dome(S.tx || 0, hy, 0.27, 0.27, 0.32);
    t.ring(S.tx || 0, hy, 0.27, 0.014, 0.42);
    for (let j = 0; j < 16; j += 1) {
      const a = (j / 16) * PI * 2;
      t.dome((S.tx || 0) + Math.cos(a) * 0.31, hy - Math.sin(a) * 0.31, 0.03, 0.015, 0.38, -a);
    }
  } else if (kind === "hood") {
    const n = S.hoods || 7;
    for (let j = 0; j < n; j += 1) {
      const a = PI / 2 + (j - (n - 1) / 2) * 0.33;
      const cx = Math.cos(a) * 0.24;
      const cy = hy + 0.02 - Math.sin(a) * 0.24;
      t.ridge(cx * 0.4, hy + 0.25, cx, cy, 0.04, 0.48);
      t.dome(cx, cy, 0.065, 0.085, 0.58, -(a - PI / 2));
      for (const e of [-1, 1]) t.well(cx + e * 0.022, cy - 0.01, 0.01, 0.1);
    }
  } else if (kind === "mandorla") {
    // the flame aureole of the Tibetan protectors
    for (let j = 0; j < 30; j += 1) {
      const a = (j / 30) * PI * 2;
      const cx = Math.cos(a) * 0.78;
      const cy = -0.02 - Math.sin(a) * 0.9;
      if (cy > 0.82) continue;
      t.dome(cx, cy, 0.07, 0.03, 0.5, -a);
      t.dome(cx * 1.08, cy * 1.06, 0.035, 0.014, 0.45, -a + 0.7);
    }
    t.ring(0, -0.02, 0.0, 0.0, 0);
  } else if (kind === "peacock") {
    for (let j = 0; j < 15; j += 1) {
      const a = 0.12 * PI + (0.76 * PI * j) / 14;
      const ex = Math.cos(a) * 0.88;
      const ey = 0.4 - Math.sin(a) * 1.18;
      t.ridge(0, 0.4, ex, ey, 0.012, 0.42);
      t.dome(ex, ey, 0.045, 0.045, 0.5);
      t.ring(ex, ey, 0.065, 0.01, 0.46);
    }
  } else if (kind === "wheel") {
    // the thousand arms: a wheel of small hands behind the figure
    for (let j = 0; j < 44; j += 1) {
      const a = (j / 44) * PI * 2;
      const r0 = 0.42;
      const r1 = 0.82;
      const cy = -0.15;
      t.ridge(Math.cos(a) * r0, cy - Math.sin(a) * r0, Math.cos(a) * r1, cy - Math.sin(a) * r1, 0.011, 0.42);
      t.dome(Math.cos(a) * r1, cy - Math.sin(a) * r1, 0.024, 0.024, 0.46);
    }
    t.ring(0, -0.15, 0.88, 0.014, 0.4);
  } else if (kind === "tree") {
    // Dakshinamurti's banyan
    t.ridge(0.55, 0.9, 0.5, -0.5, 0.05, 0.4);
    for (let j = 0; j < 14; j += 1) {
      const a = (j / 13) * PI;
      t.dome(Math.cos(a) * 0.6, -0.72 - Math.sin(a) * 0.18 + 0.08 * Math.sin(j * 2.3), 0.13, 0.09, 0.42);
    }
  } else if (kind === "hide") {
    // the elephant skin held up behind in an arch, its head at the top and its legs hanging
    const pts = [];
    for (let j = 0; j <= 20; j += 1) {
      const a = (PI * j) / 20;
      pts.push([Math.cos(a) * 0.72, 0.25 - Math.sin(a) * 1.12]);
    }
    t.path(pts, 0.07, 0.5);
    t.dome(0, -0.86, 0.12, 0.09, 0.56);
    t.path([[0, -0.8], [0.02, -0.66], [0.07, -0.6]], 0.025, 0.58);
    for (const e of [-1, 1]) t.ridge(e * 0.7, 0.25, e * 0.75, 0.45, 0.035, 0.5);
  } else if (kind === "wings") {
    for (const e of [-1, 1]) for (let j = 0; j < 7; j += 1) {
      const a = 0.15 + j * 0.2;
      t.ridge(e * 0.14, -0.28, e * (0.14 + Math.cos(a) * (0.62 - j * 0.03)), -0.28 - Math.sin(a) * (0.62 - j * 0.03), 0.03 - j * 0.002, 0.5 - j * 0.02);
    }
  }
}

// an animal in profile facing +x (dir = -1 faces left), body centred at (x, y)
function animal(t, kind, x, y, s = 1, dir = 1, z = 0.7) {
  const A = t.sub(x, y, s, dir);
  const legs4 = (len, w, sp = 0.18) => {
    for (const lx of [-sp, -sp + 0.07, sp - 0.07, sp]) A.ridge(lx, 0.04, lx + 0.01, 0.04 + len, w, z - 0.05);
  };
  const eye = (ex, ey) => A.well(ex, ey, 0.012, 0.1);
  switch (kind) {
    case "lion":
      A.dome(0, 0, 0.27, 0.1, z);
      legs4(0.2, 0.032);
      for (let j = 0; j < 12; j += 1) {
        const a = (j / 12) * PI * 2;
        A.dome(0.3 + Math.cos(a) * 0.1, -0.08 + Math.sin(a) * 0.1, 0.04, 0.04, z);
      }
      A.dome(0.3, -0.08, 0.09, 0.085, z + 0.05);
      A.well(0.36, -0.05, 0.025, 0.12);
      A.path([[-0.27, -0.02], [-0.38, -0.1], [-0.36, -0.2], [-0.3, -0.19]], 0.016, z);
      break;
    case "bull":
      A.dome(0, 0, 0.3, 0.11, z);
      A.dome(0.14, -0.1, 0.08, 0.06, z + 0.03);
      A.dome(0.34, -0.02, 0.07, 0.1, z + 0.03, -0.4);
      for (const e of [-1, 1]) A.path([[0.32, -0.1], [0.32 + e * 0.05, -0.18], [0.33 + e * 0.07, -0.23]], 0.015, z);
      for (const lx of [-0.2, 0.15]) A.dome(lx, 0.1, 0.08, 0.035, z - 0.03);
      eye(0.35, -0.04);
      break;
    case "buffalo":
      A.dome(0, 0, 0.3, 0.12, z);
      legs4(0.16, 0.035);
      A.dome(0.33, 0.03, 0.08, 0.09, z + 0.03);
      for (const e of [-1, 1]) A.path([[0.32, -0.04], [0.32 + e * 0.12, -0.1], [0.32 + e * 0.17, -0.02]], 0.024, z + 0.04);
      eye(0.36, 0.0);
      break;
    case "elephant":
      A.dome(0, 0, 0.32, 0.17, z);
      legs4(0.18, 0.055, 0.2);
      A.dome(0.34, -0.06, 0.13, 0.14, z + 0.03);
      A.dome(0.26, -0.04, 0.09, 0.13, z + 0.06);
      A.path([[0.44, -0.02], [0.47, 0.12], [0.44, 0.25], [0.5, 0.3]], 0.035, z + 0.04);
      A.ridge(0.42, 0.06, 0.52, 0.08, 0.015, z + 0.05);
      eye(0.38, -0.08);
      break;
    case "elephant3": // Airavata with three heads and trunks
      animal(t, "elephant", x, y, s, dir, z);
      for (const off of [-0.12, 0.12]) {
        A.dome(0.3, -0.06 + off, 0.1, 0.11, z - 0.04);
        A.path([[0.38, off], [0.44, 0.12 + off], [0.5, 0.22 + off]], 0.03, z - 0.02);
      }
      break;
    case "horse":
    case "mule":
      A.dome(0, 0, 0.27, 0.1, z);
      legs4(0.24, 0.026);
      A.path([[0.2, -0.04], [0.3, -0.16], [0.36, -0.22]], 0.06, z);
      A.dome(0.4, -0.2, 0.09, 0.045, z + 0.03, 0.5);
      A.dome(0.33, -0.3, 0.015, kind === "mule" ? 0.06 : 0.035, z);
      for (let j = 0; j < 4; j += 1) A.ridge(0.22 + j * 0.03, -0.08 - j * 0.04, 0.17 + j * 0.03, -0.12 - j * 0.04, 0.012, z - 0.03);
      A.path([[-0.27, -0.02], [-0.34, 0.1], [-0.33, 0.2]], 0.02, z);
      break;
    case "dog":
      A.dome(0, 0, 0.2, 0.07, z);
      legs4(0.16, 0.022, 0.15);
      A.dome(0.22, -0.08, 0.06, 0.05, z + 0.03);
      A.dome(0.28, -0.06, 0.04, 0.025, z + 0.03);
      A.dome(0.2, -0.13, 0.015, 0.03, z);
      A.path([[-0.2, -0.02], [-0.27, -0.1]], 0.012, z);
      break;
    case "mouse":
      A.dome(0, 0, 0.11, 0.065, z);
      A.dome(0.12, 0.0, 0.05, 0.035, z + 0.02);
      A.dome(0.08, -0.06, 0.022, 0.022, z);
      A.path([[-0.11, 0.02], [-0.2, 0.0], [-0.27, 0.05]], 0.01, z);
      break;
    case "peacock":
      A.dome(0, 0, 0.16, 0.085, z);
      A.path([[0.1, -0.04], [0.16, -0.15], [0.15, -0.26], [0.2, -0.32]], 0.03, z + 0.03);
      A.dome(0.21, -0.33, 0.035, 0.03, z + 0.05);
      for (let j = -1; j <= 1; j += 1) A.ridge(0.2, -0.35, 0.2 + j * 0.03, -0.42, 0.007, z + 0.03);
      for (let j = 0; j < 5; j += 1) A.ridge(-0.14, 0.0, -0.5, -0.06 + j * 0.04, 0.012, z - 0.05);
      for (const lx of [-0.03, 0.04]) A.ridge(lx, 0.07, lx, 0.2, 0.012, z - 0.05);
      break;
    case "swan":
      A.dome(0, 0, 0.24, 0.085, z);
      A.path([[0.18, -0.03], [0.26, -0.12], [0.22, -0.22], [0.26, -0.28]], 0.03, z + 0.03);
      A.dome(0.28, -0.29, 0.04, 0.03, z + 0.05);
      A.ridge(0.31, -0.28, 0.37, -0.26, 0.012, z + 0.05);
      for (let j = 0; j < 4; j += 1) A.ridge(-0.15 + j * 0.08, -0.02, -0.25 + j * 0.08, -0.1, 0.014, z + 0.02);
      break;
    case "makara":
      A.dome(0, 0, 0.28, 0.08, z);
      A.path([[0.26, -0.02], [0.4, -0.06], [0.46, -0.16], [0.4, -0.2]], 0.035, z + 0.03);
      A.path([[-0.27, 0], [-0.38, -0.06], [-0.4, -0.16], [-0.33, -0.2], [-0.3, -0.14]], 0.03, z);
      for (const lx of [-0.12, 0.14]) A.ridge(lx, 0.05, lx + 0.03, 0.14, 0.025, z - 0.05);
      eye(0.33, -0.05);
      break;
    case "tortoise":
      A.dome(0, 0, 0.26, 0.13, z);
      for (let j = -1; j <= 1; j += 1) A.groove(j * 0.1, -0.12, j * 0.12, 0.12, 0.01, 0.12);
      A.dome(0.3, 0.02, 0.06, 0.04, z - 0.05);
      for (const lx of [-0.18, 0.18]) A.dome(lx, 0.12, 0.05, 0.03, z - 0.05);
      break;
    case "ram":
      A.dome(0, 0, 0.24, 0.1, z);
      legs4(0.16, 0.025, 0.16);
      A.dome(0.27, -0.08, 0.07, 0.06, z + 0.03);
      A.ring(0.24, -0.1, 0.05, 0.016, z + 0.05);
      break;
    case "boar":
      A.dome(0, 0, 0.18, 0.08, z);
      legs4(0.1, 0.02, 0.12);
      A.dome(0.2, 0.0, 0.06, 0.05, z + 0.02);
      A.dome(0.26, 0.02, 0.03, 0.025, z + 0.04);
      break;
    case "cow":
      animal(t, "bull", x, y, s, dir, z);
      break;
    case "deer":
      A.dome(0, 0, 0.16, 0.06, z);
      legs4(0.16, 0.014, 0.12);
      A.path([[0.12, -0.03], [0.18, -0.12]], 0.025, z);
      A.dome(0.2, -0.14, 0.045, 0.03, z + 0.02);
      A.path([[0.19, -0.17], [0.16, -0.26], [0.12, -0.3]], 0.008, z);
      A.path([[0.21, -0.17], [0.24, -0.26], [0.28, -0.29]], 0.008, z);
      break;
    case "corpse": // a figure lying on its back
      A.dome(0, 0, 0.34, 0.06, z);
      A.dome(-0.38, -0.01, 0.07, 0.06, z + 0.02);
      A.ridge(0.3, 0.0, 0.48, 0.02, 0.035, z);
      A.ridge(-0.2, 0.04, 0.1, 0.06, 0.025, z + 0.02);
      break;
    case "garuda":
      A.dome(0, 0, 0.12, 0.1, z);
      for (const e of [-1, 1]) for (let j = 0; j < 5; j += 1) A.ridge(e * 0.1, -0.02, e * (0.3 + j * 0.05), -0.1 - j * 0.04, 0.02, z - 0.04);
      A.dome(0, -0.13, 0.06, 0.06, z + 0.02);
      A.path([[0, -0.12], [0.04, -0.06], [0.02, -0.02]], 0.02, z + 0.05);
      break;
    default:
      break;
  }
}

// animal mounts are left out (they read badly at this size): only the lotus, the dwarf and the figure
// trodden underfoot are drawn, and a figure that stood on an animal stands on a lotus instead
const HUMAN = new Set(["corpse"]);
function base(t, kind, floor) {
  if (!kind) return;
  let kinds = (Array.isArray(kind) ? kind : [kind]).filter((k) => typeof k !== "object" || HUMAN.has(k.a));
  if (!kinds.some((k) => typeof k === "string")) kinds = ["lotus", ...kinds];
  for (const k of kinds) {
    if (k === "lotus") {
      const y = floor + 0.06;
      t.slab(0, y + 0.04, 0.44, 0.04, 0.55);
      for (let j = -5; j <= 5; j += 1) t.dome(j * 0.078, y - 0.02, 0.042, 0.036, 0.62);
      for (let j = -5; j <= 5; j += 1) t.dome(j * 0.078 + 0.039, y + 0.1, 0.04, 0.03, 0.58);
    } else if (k === "dwarf") {
      // Apasmara, the dwarf of ignorance, under the dancer's foot
      t.dome(0.04, floor + 0.05, 0.24, 0.06, 0.72);
      t.dome(-0.22, floor + 0.03, 0.065, 0.06, 0.74);
      t.ridge(0.2, floor + 0.04, 0.32, floor - 0.02, 0.03, 0.7);
      t.slab(0, floor + 0.13, 0.5, 0.03, 0.5);
    } else if (typeof k === "object") animal(t, k.a, k.x ?? 0, k.y ?? floor + 0.16, k.s ?? 1, k.d ?? 1, k.z ?? 0.7);
  }
}

// ---- a whole figure ----
function figure(t0, S) {
  const t = t0.sub(S.x || 0, S.y || 0, S.s ?? 0.92);
  const P = POSES[S.pose || "stand"];
  const tx = (P.hip || 0) * -0.4;
  const hy = -0.56;
  halo(t, S.halo, { ...S, tx }, hy);
  // torso: chest, waist, hips, jewels and the sacred thread
  const fem = S.female;
  t.dome(tx, -0.2, 0.19, 0.21, 0.88);
  for (const e of [-1, 1]) {
    const f = fem || (S.half && e > 0);
    t.dome(tx + e * 0.085, f ? -0.23 : -0.25, f ? 0.1 : 0.085, f ? 0.095 : 0.07, f ? 0.98 : 0.93);
    t.dome(tx + e * 0.17, -0.34, 0.06, 0.05, 0.86);
  }
  t.dome(tx * 0.5, 0.0, fem ? 0.09 : 0.11, 0.1, 0.86);
  t.dome((P.hip || 0) * 0.5, 0.13, fem ? 0.22 : 0.19, 0.1, 0.86);
  t.path([[tx - 0.12, -0.37], [tx, -0.28], [tx + 0.12, -0.37]], 0.014, 0.96);
  t.dome(tx, -0.27, 0.022, 0.026, 0.98);
  t.path([[tx - 0.13, -0.36], [tx + 0.03, -0.15], [tx + 0.13, 0.05]], 0.011, 0.94);
  t.path([[-0.19, 0.08], [0, 0.11], [0.19, 0.08]], 0.018, 0.92);
  for (const e of [-1, 1]) t.path([[e * 0.15, 0.1], [e * 0.2, 0.3], [e * 0.16, 0.45]], 0.012, 0.9);
  t.slab(tx, -0.43, 0.04, 0.04, 0.84);
  if (S.belly) {
    t.dome(0, -0.04, 0.21, 0.2, 0.98);
    t.path([[-0.2, 0.0], [0, 0.06], [0.2, 0.0]], 0.014, 1);
  }
  if (S.skeletal) {
    for (let j = 0; j < 5; j += 1) t.groove(tx - 0.13, -0.32 + j * 0.05, tx + 0.13, -0.32 + j * 0.05, 0.01, 0.16);
    t.well(tx, 0.0, 0.07, 0.2);
  }
  if (S.garland) {
    for (let j = 0; j <= 14; j += 1) {
      const u = (j / 14) * 2 - 1;
      t.dome(tx + u * 0.2, -0.33 + 0.72 * (1 - u * u), 0.032, 0.03, 0.97);
    }
  }
  if (S.veena) {
    t.ridge(tx - 0.42, -0.4, tx + 0.3, 0.12, 0.018, 0.99);
    t.dome(tx - 0.38, -0.36, 0.055, 0.055, 0.97);
    t.dome(tx + 0.3, 0.12, 0.09, 0.085, 0.98);
  }
  if (S.wings) halo(t, "wings", S, hy);
  heads(t, tx, hy, S);
  if (S.locks) {
    // Nataraja's locks flying out as he whirls
    for (const e of [-1, 1]) for (let j = 0; j < 6; j += 1) {
      const pts = [];
      for (let q = 0; q <= 6; q += 1) {
        const u = q / 6;
        pts.push([tx + e * (0.1 + 0.48 * u), hy - 0.08 + (j - 2.5) * 0.045 * (0.4 + u) + 0.025 * Math.sin(u * 7 + j)]);
      }
      t.path(pts, 0.011, 0.72);
      t.dome(pts[6][0], pts[6][1], 0.018, 0.018, 0.74);
    }
    t.path([[0.15, 0.06], [0.36, 0.0], [0.58, 0.1]], 0.02, 0.8); // the sash flying out
  }
  armsOf(t, S, tx);
  const floor = legs(t, S);
  base(t, S.base, floor);
  if (S.yoga) t.path([[-0.32, 0.3], [0, 0.12], [0.32, 0.3]], 0.016, 0.95);
}

const fig = (S) => (k) => figure(place(k), S);

export const DEITIES = [
  ["Nataraja", fig({ pose: "dance", arms: 4, items: ["abhaya", "cross", "drum", "fire"], one: 0.2, bend: 0.75, crown: "jata", third: true, locks: true, halo: "fire", base: "dwarf", s: 0.86, y: -0.04 })],
  ["Shanmukha (Murugan)", fig({ heads: 6, arms: 12, items: ["abhaya", "varada", "vel", "vajra", "sword", "shield", "bow", "arrow", "goad", "noose", "lotus", "flag"], crown: "kirita", halo: "peacock", base: ["lotus", { a: "peacock", x: 0.48, y: 0.66, s: 0.9 }], s: 0.86, y: 0.06 })],
  ["Subramanya with the vel", fig({ pose: "tribhanga", arms: 4, items: ["abhaya", "kati", "vel", "vajra"], crown: "kirita", halo: "arch", base: ["lotus", { a: "peacock", x: 0.42, y: 0.68, s: 0.8, d: -1 }] })],
  ["Arumugam on the peacock", fig({ pose: "lalita", heads: 6, arms: 12, items: ["abhaya", "varada", "vel", "vajra", "sword", "shield", "bow", "arrow", "goad", "noose", "lotus", "flag"], crown: "kirita", halo: "peacock", base: [{ a: "peacock", x: 0, y: 0.6, s: 1.6 }], s: 0.82, y: -0.04 })],
  ["Durga Mahishasuramardini", fig({ pose: "lunge", arms: 10, female: true, items: ["trident", "sword", "discus", "shield", "conch", "bow", "goad", "noose", "bell", "axe"], crown: "karanda", halo: "disc", base: [{ a: "lion", x: -0.42, y: 0.66, s: 0.8, d: -1 }, { a: "buffalo", x: 0.46, y: 0.74, s: 0.7, d: 1 }], s: 0.88 })],
  ["Kali", fig({ arms: 4, female: true, items: ["sword", "head", "abhaya", "varada"], front: ["raise", "down"], crown: "skulls", fierce: true, tongue: true, garland: true, base: [{ a: "corpse", x: 0, y: 0.9, s: 1.1 }] })],
  ["Ganesha", fig({ pose: "lalita", head: "elephant", belly: true, arms: 4, items: ["abhaya", "modak", "axe", "noose"], crown: "karanda", halo: "arch", base: ["lotus", { a: "mouse", x: -0.32, y: 0.62, s: 1.1 }] })],
  ["Nritya Ganapati", fig({ pose: "dance", head: "elephant", belly: true, arms: 8, items: ["abhaya", "cross", "axe", "noose", "modak", "lotus", "tusk", "goad"], crown: "karanda", halo: "arch", base: ["lotus", { a: "mouse", x: 0.34, y: 0.86, s: 0.8 }] })],
  ["Heramba Ganapati", fig({ pose: "lalita", head: "elephant", heads: 5, belly: true, arms: 10, items: ["abhaya", "varada", "axe", "noose", "modak", "tusk", "rosary", "goad", "mace", "lotus"], crown: "karanda", base: [{ a: "lion", x: 0, y: 0.66, s: 1.3 }], s: 0.86 })],
  ["Vishnu", fig({ arms: 4, items: ["abhaya", "mace", "discus", "conch"], front: ["up", "down"], crown: "kirita", halo: "arch", base: "lotus" })],
  ["Venkateswara", fig({ arms: 4, items: ["varada", "kati", "discus", "conch"], crown: "kirita", namam: true, halo: "arch", base: "lotus", one: 0.75 })],
  ["Brahma", fig({ pose: "seat", heads: 4, arms: 4, items: ["abhaya", "pot", "rosary", "book"], crown: "jata", halo: "disc", base: [{ a: "swan", x: 0, y: 0.62, s: 1.5 }] })],
  ["Saraswati", fig({ pose: "lalita", female: true, arms: 4, veena: true, items: ["veena", "veena", "rosary", "book"], crown: "karanda", halo: "disc", base: ["lotus", { a: "swan", x: -0.38, y: 0.68, s: 0.9, d: -1 }] })],
  ["Gaja Lakshmi", (k) => {
    const t = place(k);
    figure(t, { pose: "seat", female: true, arms: 4, items: ["abhaya", "varada", "lotus", "lotus"], crown: "karanda", base: "lotus", s: 0.82, y: 0.12 });
    for (const e of [-1, 1]) item(t, "pot", e * 0.4, -0.58, PI / 2 + e * 0.8, 0.66, 0.9, 1);
  }],
  ["Ardhanarishvara", fig({ pose: "tribhanga", half: true, arms: 4, items: ["abhaya", "mirror", "axe", "lotus"], crown: "jata", third: true, halo: "arch", base: ["lotus", { a: "bull", x: -0.42, y: 0.72, s: 0.7, d: -1 }] })],
  ["Harihara", fig({ arms: 4, items: ["abhaya", "kati", "trident", "discus"], crown: "kirita", third: true, halo: "arch", base: "lotus" })],
  ["Yoga Narasimha", fig({ pose: "seat", head: "lion", arms: 4, items: ["abhaya", "varada", "discus", "conch"], crown: "kirita", yoga: true, halo: "arch", base: "lotus" })],
  ["Ugra Narasimha", fig({ pose: "lalita", head: "lion", arms: 16, items: ["down", "down", "discus", "conch", "mace", "lotus", "sword", "shield", "bow", "arrow", "goad", "noose", "axe", "trident", "vajra", "bell"], front: ["down", "down"], crown: "kirita", fierce: true, halo: "arch", base: [{ a: "corpse", x: 0, y: 0.28, s: 0.9, z: 0.96 }, "lotus"], s: 0.88 })],
  ["Varaha", (k) => {
    const t = place(k);
    figure(t, { pose: "lunge", head: "boar", arms: 4, items: ["kati", "abhaya", "discus", "conch"], crown: "kirita", base: [{ a: "makara", x: 0.1, y: 0.92, s: 0.9 }] });
    figure(t, { pose: "seat", female: true, arms: 2, items: ["lotus", "abhaya"], crown: "karanda", s: 0.3, x: 0.42, y: -0.36 });
  }],
  ["Matsya", fig({ arms: 4, tail: "fish", items: ["abhaya", "varada", "discus", "conch"], crown: "kirita", halo: "arch" })],
  ["Kurma", fig({ arms: 4, tail: "tortoise", items: ["abhaya", "varada", "discus", "conch"], crown: "kirita", halo: "arch", s: 0.9 })],
  ["Hayagriva", fig({ pose: "seat", head: "horse", arms: 4, items: ["abhaya", "book", "discus", "conch"], crown: "kirita", halo: "disc", base: "lotus" })],
  ["Trivikrama", fig({ pose: "urdhva", arms: 8, items: ["abhaya", "cross", "discus", "conch", "sword", "shield", "bow", "mace"], crown: "kirita", base: "lotus", s: 0.88, y: 0.04 })],
  ["Vishvarupa", fig({ heads: 11, arms: 20, items: ["abhaya", "varada", "discus", "conch", "mace", "lotus", "sword", "shield", "bow", "arrow", "goad", "noose", "trident", "axe", "vajra", "bell", "drum", "fire", "pot", "book"], crown: "kirita", halo: "wheel", base: "lotus", s: 0.88, y: 0.06 })],
  ["Vaikuntha Chaturmurti", fig({ heads: 3, headKinds: ["lion", "boar", "human"], arms: 4, items: ["abhaya", "mace", "discus", "conch"], front: ["up", "down"], crown: "kirita", halo: "disc", base: "lotus" })],
  ["Dhanvantari", fig({ arms: 4, items: ["pot", "herb", "discus", "conch"], front: ["up", "up"], crown: "kirita", halo: "arch", base: "lotus" })],
  ["Garuda", fig({ head: "eagle", arms: 4, wings: true, items: ["abhaya", "pot", "snake", "snake"], crown: "kirita", base: "lotus" })],
  ["Bhairava", fig({ arms: 4, items: ["trident", "skullcup", "drum", "noose"], crown: "flame", fierce: true, garland: true, base: ["lotus", { a: "dog", x: 0.38, y: 0.72, s: 0.9 }] })],
  ["Virabhadra", fig({ pose: "lunge", arms: 8, items: ["sword", "shield", "bow", "arrow", "trident", "skullcup", "mace", "bell"], front: ["out", "up"], crown: "flame", fierce: true, garland: true, halo: "arch" })],
  ["Bhikshatana", fig({ pose: "walk", arms: 4, items: ["abhaya", "skullcup", "drum", "trident"], crown: "jata", third: true, base: [{ a: "deer", x: -0.4, y: 0.66, s: 0.9 }, { a: "dog", x: 0.42, y: 0.74, s: 0.7, d: -1 }] })],
  ["Tripurantaka", fig({ pose: "tribhanga", arms: 4, items: ["arrow", "bow", "axe", "deer"], front: ["out", "up"], crown: "jata", third: true, halo: "arch", base: "lotus" })],
  ["Vinadhara Shiva", fig({ pose: "tribhanga", arms: 4, veena: true, items: ["veena", "veena", "axe", "deer"], crown: "jata", third: true, halo: "arch", base: "lotus" })],
  ["Dakshinamurti", fig({ pose: "lalita", arms: 4, items: ["abhaya", "book", "rosary", "fire"], crown: "jata", third: true, halo: "tree", base: [{ a: "corpse", x: 0.2, y: 0.72, s: 0.5 }, { a: "deer", x: -0.42, y: 0.66, s: 0.7 }] })],
  ["Gangadhara", (k) => {
    const t = place(k);
    figure(t, { pose: "tribhanga", arms: 4, items: ["abhaya", "cross", "axe", "deer"], crown: "jata", third: true, halo: "arch", base: "lotus" });
    figure(t, { pose: "seat", female: true, arms: 2, items: ["abhaya", "abhaya"], crown: "bun", s: 0.2, x: 0.28, y: -0.82 });
  }],
  ["Lingodbhava", (k) => {
    const t = place(k);
    t.slab(0, 0.05, 0.36, 0.9, 0.55, 0, 0.05);
    t.dome(0, -0.82, 0.36, 0.12, 0.6);
    t.erase(0, -0.08, 0.27, 0.52);
    figure(t, { arms: 4, items: ["abhaya", "varada", "axe", "deer"], crown: "jata", third: true, s: 0.58, y: -0.02 });
    animal(t, "swan", 0.5, -0.78, 0.7);
    animal(t, "boar", -0.5, 0.86, 0.8);
  }],
  ["Gajasamhara", fig({ pose: "dance", arms: 8, items: ["trident", "cross", "hide", "hide", "drum", "noose", "sword", "skullcup"], crown: "jata", fierce: true, halo: "hide", base: "lotus", hi: 1.5, s: 0.84, y: 0.08 })],
  ["Kalantaka", fig({ pose: "dance", arms: 4, items: ["trident", "cross", "axe", "noose"], crown: "jata", third: true, fierce: true, halo: "arch", base: [{ a: "corpse", x: -0.1, y: 0.9, s: 0.9 }] })],
  ["Somaskanda", (k) => {
    const t = place(k);
    t.slab(0, 0.6, 0.94, 0.05, 0.55);
    for (let j = -10; j <= 10; j += 1) t.dome(j * 0.09, 0.69, 0.045, 0.035, 0.58);
    figure(t, { pose: "lalita", arms: 4, items: ["abhaya", "varada", "axe", "deer"], crown: "jata", third: true, s: 0.62, x: -0.46, y: -0.18 });
    figure(t, { pose: "lalita", female: true, arms: 2, items: ["lotus", "kati"], crown: "karanda", s: 0.55, x: 0.5, y: -0.08 });
    figure(t, { pose: "dance", arms: 2, items: ["abhaya", "cross"], crown: "bun", s: 0.34, x: 0.04, y: 0.25 });
  }],
  ["Sadashiva", fig({ pose: "seat", heads: 5, arms: 10, items: ["abhaya", "varada", "trident", "drum", "axe", "deer", "noose", "goad", "snake", "fire"], crown: "jata", third: true, halo: "disc", base: "lotus" })],
  ["Pashupati seal", (k) => {
    const t = place(k);
    t.slab(0, 0, 0.94, 0.94, 0.3, 0, 0.04);
    t.erase(0, 0.05, 0.86, 0.8);
    for (let j = 0; j < 6; j += 1) t.slab(-0.6 + j * 0.24, -0.82, 0.05, 0.07, 0.5);
    figure(t, { pose: "seat", heads: 3, arms: 2, items: ["varada", "varada"], front: ["down", "down"], crown: "horns", s: 0.66, y: 0.02 });
    animal(t, "elephant", -0.62, -0.38, 0.5, 1);
    animal(t, "lion", 0.62, -0.38, 0.5, -1);
    animal(t, "buffalo", -0.62, 0.55, 0.5, 1);
    animal(t, "bull", 0.62, 0.55, 0.5, -1);
  }],
  ["Elephanta Trimurti", (k) => {
    const t = place(k);
    t.dome(0, 0.78, 0.92, 0.26, 0.7);
    t.dome(0, 0.6, 0.5, 0.2, 0.8);
    head(t, -0.5, 0.18, { s: 1.45, z: 0.72, crown: "jata", fierce: true });
    head(t, 0.5, 0.18, { s: 1.45, z: 0.72, crown: "karanda" });
    head(t, 0, 0.12, { s: 1.85, z: 0.95, crown: "kirita" });
  }],
  ["Mahakala", fig({ pose: "lunge", arms: 6, items: ["chopper", "skullcup", "drum", "trident", "noose", "rosary"], front: ["up", "up"], crown: "skulls", fierce: true, belly: true, garland: true, halo: "mandorla", base: [{ a: "corpse", x: 0, y: 0.92, s: 1.1 }] })],
  ["Palden Lhamo", fig({ pose: "lalita", female: true, arms: 4, items: ["staff", "skullcup", "sword", "noose"], crown: "skulls", fierce: true, halo: "mandorla", base: [{ a: "mule", x: 0, y: 0.6, s: 1.4 }], s: 0.86, y: -0.06 })],
  ["Yamantaka", fig({ pose: "lunge", heads: 9, headKinds: [0, 0, 0, 0, 0, 0, 0, 0, "buffalo"], arms: 34, extraLegs: 3, fierce: true, crown: "flame", items: ["chopper", "skullcup"], halo: "mandorla", base: [{ a: "corpse", x: 0, y: 0.92, s: 1.1 }], armW: 0.022, l1: 0.22, l2: 0.22, lo: -0.9, hi: 1.6, s: 0.84, y: 0.08 })],
  ["Hevajra", fig({ pose: "dance", heads: 8, arms: 16, items: Array(16).fill("skullcup"), crown: "skulls", fierce: true, halo: "mandorla", base: [{ a: "corpse", x: 0, y: 0.9, s: 1 }], s: 0.84, y: 0.08 })],
  ["Chakrasamvara", fig({ pose: "lunge", heads: 4, arms: 12, items: ["vajra", "bell", "hide", "hide", "drum", "axe", "chopper", "trident", "skullcup", "noose", "staff", "head"], crown: "skulls", fierce: true, halo: "hide", base: [{ a: "corpse", x: 0, y: 0.92, s: 1.1 }], s: 0.86, y: 0.08 })],
  ["Kalachakra", fig({ pose: "lunge", heads: 4, arms: 24, items: ["vajra", "bell"], crown: "five", fierce: true, halo: "mandorla", base: "lotus", s: 0.86, y: 0.04 })],
  ["Thousand-armed Avalokiteshvara", fig({ heads: 11, arms: 8, items: ["abhaya", "abhaya", "rosary", "lotus", "discus", "bow", "pot", "arrow"], front: ["up", "up"], crown: "five", halo: "wheel", base: "lotus", s: 0.88, y: 0.06 })],
  ["Marichi", fig({ pose: "lunge", heads: 3, headKinds: ["boar", "human", "human"], female: true, arms: 8, items: ["vajra", "noose", "goad", "bow", "arrow", "flowers", "sword", "bell"], crown: "five", halo: "disc", base: [{ a: "boar", x: -0.32, y: 0.92, s: 0.8 }, { a: "boar", x: 0.32, y: 0.92, s: 0.8 }, { a: "boar", x: 0, y: 0.95, s: 0.7 }] })],
  ["Ushnishavijaya", fig({ pose: "seat", heads: 3, female: true, arms: 8, items: ["vajra", "pot", "discus", "bow", "arrow", "noose", "lotus", "abhaya"], crown: "five", halo: "disc", base: "lotus" })],
  ["Manjushri, four-armed", fig({ pose: "seat", arms: 4, items: ["abhaya", "book", "sword", "bow"], crown: "five", halo: "disc", base: [{ a: "lion", x: 0, y: 0.62, s: 1.4 }] })],
  ["Kurukulla", fig({ pose: "dance", female: true, arms: 4, items: ["bow", "arrow", "goad", "flowers"], front: ["out", "up"], crown: "skulls", halo: "mandorla", base: [{ a: "corpse", x: 0, y: 0.9, s: 1 }] })],
  ["Vajrakilaya", fig({ heads: 3, arms: 6, wings: true, tail: "dagger", items: ["vajra", "vajra", "vajra", "fire", "staff", "trident"], crown: "skulls", fierce: true, halo: "mandorla", s: 0.86 })],
  ["Gayatri", fig({ pose: "seat", heads: 5, female: true, arms: 10, items: ["abhaya", "varada", "goad", "noose", "skullcup", "lotus", "conch", "discus", "book", "mace"], crown: "karanda", halo: "disc", base: "lotus" })],
  ["Panchamukha Hanuman", fig({ heads: 5, headKinds: ["boar", "eagle", "lion", "horse", "monkey"], arms: 10, items: ["abhaya", "mace", "sword", "shield", "trident", "noose", "goad", "axe", "book", "pot"], crown: "kirita", halo: "arch", base: "lotus", s: 0.88 })],
  ["Dattatreya", fig({ heads: 3, arms: 6, items: ["rosary", "pot", "drum", "trident", "discus", "conch"], crown: "jata", halo: "disc", base: [{ a: "cow", x: -0.45, y: 0.7, s: 0.7, d: 1 }, { a: "dog", x: 0.42, y: 0.74, s: 0.6, d: -1 }] })],
  ["Mariamman", fig({ pose: "lalita", female: true, arms: 4, items: ["sword", "skullcup", "drum", "trident"], crown: "flame", halo: "hood", hoods: 5, base: "lotus" })],
  ["Kamakshi", fig({ pose: "seat", female: true, arms: 4, items: ["flowers", "bow", "noose", "goad"], front: ["up", "up"], crown: "karanda", halo: "arch", base: "lotus" })],
  ["Bhadrakali", fig({ pose: "lalita", female: true, arms: 8, items: ["sword", "skullcup", "trident", "drum", "shield", "bell", "noose", "head"], crown: "flame", fierce: true, halo: "arch", base: [{ a: "corpse", x: 0, y: 0.72, s: 0.9 }] })],
  ["Chamunda", fig({ pose: "lalita", female: true, skeletal: true, arms: 4, items: ["chopper", "skullcup", "trident", "head"], crown: "skulls", fierce: true, garland: true, base: [{ a: "corpse", x: 0, y: 0.72, s: 1 }] })],
  ["Varahi", fig({ pose: "seat", head: "boar", female: true, arms: 4, items: ["abhaya", "varada", "plough", "pestle"], crown: "karanda", halo: "disc", base: [{ a: "buffalo", x: 0, y: 0.64, s: 1.4 }] })],
  ["Indrani", fig({ pose: "lalita", female: true, arms: 4, items: ["abhaya", "varada", "vajra", "goad"], crown: "kirita", base: [{ a: "elephant", x: 0, y: 0.62, s: 1.2 }] })],
  ["Agni", fig({ heads: 2, arms: 7, legs3: true, items: ["abhaya", "ladle", "fire", "rosary", "pot", "fire", "book"], crown: "flame", halo: "mandorla", base: [{ a: "ram", x: 0.4, y: 0.74, s: 0.9 }] })],
  ["Indra on Airavata", fig({ pose: "lalita", arms: 4, items: ["abhaya", "goad", "vajra", "bow"], crown: "kirita", third: true, base: [{ a: "elephant3", x: 0, y: 0.6, s: 1.3 }], s: 0.88, y: -0.04 })],
  ["Yama", fig({ pose: "lalita", arms: 4, items: ["mace", "noose", "sword", "shield"], front: ["up", "up"], crown: "kirita", fierce: true, base: [{ a: "buffalo", x: 0, y: 0.62, s: 1.4 }] })],
  ["Ganga on the makara", fig({ pose: "tribhanga", female: true, arms: 4, items: ["pot", "lotus", "abhaya", "varada"], front: ["down", "up"], crown: "karanda", halo: "arch", base: [{ a: "makara", x: 0, y: 0.9, s: 1.2 }] })],
  ["Annapurna", fig({ pose: "seat", female: true, arms: 4, items: ["ladle", "bowl", "rosary", "book"], front: ["up", "up"], crown: "karanda", halo: "disc", base: "lotus" })],
  ["Bhuvaneshvari", fig({ pose: "seat", female: true, arms: 4, items: ["abhaya", "varada", "noose", "goad"], crown: "karanda", third: true, halo: "arch", base: "lotus" })],
  ["Jagaddhatri", fig({ pose: "lalita", female: true, arms: 4, items: ["conch", "bow", "discus", "arrow"], front: ["up", "out"], crown: "karanda", base: [{ a: "lion", x: 0, y: 0.6, s: 1.3 }, { a: "elephant", x: 0.4, y: 0.88, s: 0.5 }] })],
  ["Kalki", fig({ pose: "lalita", arms: 4, items: ["sword", "shield", "discus", "conch"], front: ["raise", "up"], crown: "kirita", base: [{ a: "horse", x: 0, y: 0.56, s: 1.5 }] })],
  ["Vishnu on Garuda", fig({ pose: "lalita", arms: 4, items: ["abhaya", "mace", "discus", "conch"], crown: "kirita", base: [{ a: "garuda", x: 0, y: 0.64, s: 1.6 }] })],
  ["Urdhva Tandava", fig({ pose: "urdhva", arms: 8, items: ["abhaya", "cross", "drum", "fire", "trident", "noose", "bell", "skullcup"], crown: "jata", third: true, halo: "fire", base: "dwarf", s: 0.84 })],
  ["Chandrashekhara", fig({ arms: 4, items: ["abhaya", "varada", "axe", "deer"], crown: "jata", third: true, halo: "arch", base: "lotus" })],
  ["Ranganatha", (k) => {
    // Vishnu asleep on the serpent Adishesha, its seven hoods over his head
    const t = place(k);
    for (let r = 0; r < 3; r += 1) t.dome(0.05, 0.55 + r * 0.12, 0.8 - r * 0.05, 0.07, 0.62 - r * 0.03);
    for (let j = 0; j < 7; j += 1) {
      const a = PI / 2 + (j - 3) * 0.3;
      t.dome(-0.66 + Math.cos(a) * 0.22, 0.15 - Math.sin(a) * 0.3, 0.07, 0.09, 0.62, -(a - PI / 2));
    }
    const R = t.sub(0, 0.4, 0.9);
    R.dome(0.05, 0, 0.55, 0.08, 0.86); // the body lying along the coils
    head(R, -0.6, -0.08, { crown: "kirita", z: 0.9, s: 0.9 });
    for (const [x0, y0, x1, y1] of [[-0.42, -0.02, -0.4, -0.3], [-0.3, -0.02, -0.15, -0.28], [-0.2, 0.0, 0.1, -0.1], [-0.1, 0.0, 0.25, 0.04]]) R.path([[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2 - 0.05], [x1, y1]], 0.035, 0.92);
    item(R, "discus", -0.4, -0.32, PI / 2, 0.95, 0.9);
    item(R, "conch", -0.15, -0.3, PI / 2, 0.95, 0.9);
    R.ridge(0.6, 0.0, 0.8, 0.02, 0.04, 0.88);
    R.dome(0.82, 0.02, 0.04, 0.03, 0.9);
    const lotus = [[0.05, -0.05], [0.12, -0.35], [0.1, -0.55]];
    t.path(lotus.map(([x, y]) => [x, 0.4 + y]), 0.012, 0.8);
    figure(t, { pose: "seat", heads: 4, arms: 4, items: ["abhaya", "pot", "rosary", "book"], crown: "jata", s: 0.3, x: 0.12, y: -0.38 });
  }],
  ["Kaliya Mardana", (k) => {
    // the child Krishna dancing on the five-headed serpent Kaliya
    const t = place(k);
    for (let j = 0; j < 4; j += 1) t.ring(0, 0.7, 0.2 + j * 0.12, 0.04, 0.6 - j * 0.03);
    for (let j = 0; j < 5; j += 1) {
      const a = PI / 2 + (j - 2) * 0.35;
      t.ridge(0, 0.6, Math.cos(a) * 0.5, 0.6 - Math.sin(a) * 0.65, 0.045, 0.6);
      t.dome(Math.cos(a) * 0.5, 0.6 - Math.sin(a) * 0.65, 0.08, 0.1, 0.66, -(a - PI / 2));
    }
    figure(t, { pose: "dance", arms: 4, items: ["abhaya", "snake", "flowers", "lotus"], crown: "bun", s: 0.62, y: -0.12 });
  }],
  ["Adishesha", (k) => {
    // the cosmic serpent, coiled, with a thousand hoods (here eleven)
    const t = place(k);
    for (let j = 0; j < 5; j += 1) t.ring(0, 0.48, 0.12 + j * 0.1, 0.045, 0.6 + j * 0.05);
    for (let j = 0; j < 11; j += 1) {
      const a = PI / 2 + (j - 5) * 0.27;
      t.path([[0, 0.3], [Math.cos(a) * 0.3, 0.1 - Math.sin(a) * 0.4], [Math.cos(a) * 0.55, -0.1 - Math.sin(a) * 0.6]], 0.05, 0.62 + 0.02 * (5 - Math.abs(j - 5)));
      const hx = Math.cos(a) * 0.58;
      const hy = -0.12 - Math.sin(a) * 0.64;
      t.dome(hx, hy, 0.075, 0.1, 0.72, -(a - PI / 2));
      for (const e of [-1, 1]) t.well(hx + e * 0.025, hy - 0.02, 0.012, 0.1);
    }
  }],
  ["Navagunjara", (k) => {
    // Krishna as a beast of nine creatures: a rooster's head, a peacock's neck, a bull's hump, a lion's waist,
    // feet of an elephant, a tiger, a horse, a human arm with a lotus and a serpent for a tail
    const t = place(k);
    t.dome(0, 0.05, 0.42, 0.16, 0.7);
    t.dome(0.22, -0.1, 0.1, 0.08, 0.75);
    t.path([[0.35, -0.05], [0.45, -0.25], [0.44, -0.45]], 0.06, 0.74);
    t.dome(0.46, -0.52, 0.07, 0.06, 0.8);
    for (let j = 0; j < 4; j += 1) t.dome(0.42 + j * 0.03, -0.62 - 0.01 * j, 0.02, 0.035, 0.82);
    t.ridge(0.53, -0.52, 0.6, -0.5, 0.015, 0.82);
    t.ridge(-0.25, 0.15, -0.28, 0.7, 0.07, 0.66); // the elephant's foot
    t.ridge(-0.1, 0.15, -0.08, 0.72, 0.035, 0.66); // the tiger's
    t.ridge(0.12, 0.15, 0.14, 0.72, 0.028, 0.66); // the horse's
    t.path([[0.3, 0.05], [0.45, -0.05], [0.62, -0.2]], 0.035, 0.85); // the human arm
    item(t, "lotus", 0.62, -0.2, PI / 2 - 0.4, 0.88, 1.1);
    t.path([[-0.42, 0.0], [-0.6, -0.15], [-0.55, -0.35], [-0.7, -0.5], [-0.62, -0.62]], 0.03, 0.7);
    t.dome(-0.62, -0.66, 0.05, 0.065, 0.74);
    t.slab(0, 0.82, 0.6, 0.04, 0.5);
  }],
  ["Kamadhenu", (k) => {
    // the wish-granting cow: a woman's crowned head, wings, a peacock's tail
    const t = place(k);
    halo(t, "wings", {}, 0);
    animal(t, "bull", 0, 0.25, 1.5, 1, 0.72);
    for (let j = 0; j < 7; j += 1) {
      const a = 0.65 * PI + j * 0.1;
      t.ridge(-0.42, 0.18, -0.42 + Math.cos(a) * 0.45, 0.18 - Math.sin(a) * 0.5, 0.012, 0.6);
      t.dome(-0.42 + Math.cos(a) * 0.45, 0.18 - Math.sin(a) * 0.5, 0.035, 0.035, 0.64);
    }
    head(t, 0.52, -0.18, { s: 1.4, crown: "karanda", z: 0.9 });
    t.slab(0, 0.82, 0.62, 0.04, 0.5);
  }],
];
