// A library of pagan objects and antiquities as bas-relief height maps (0..1), drawn from primitives:
// domes, slabs, rings and carved grooves. Each is a 128 x 128 plaque, front view, raised out of the field.
// After objects like those in Freud's collection of antiquities and the psychedelic sleeves: Venus figures,
// Cycladic idols, Egyptian amulets, Celtic and solar signs, masks and idols.
import { MORE } from "./more.js";
import { DEITIES } from "./deities.js";

export const RES = 192;

function kit(h) {
  const N = RES;
  const P = (x) => (x * 0.5 + 0.5) * (N - 1); // plaque units (-1..1) to pixels
  const put = (i, j, v, mode) => {
    if (i < 0 || j < 0 || i >= N || j >= N) return;
    const k = j * N + i;
    if (mode === "max") h[k] = Math.max(h[k], v);
    else if (mode === "cut") h[k] = Math.max(0, Math.min(h[k], v));
    else h[k] = Math.max(0, h[k] + v);
  };
  const each = (x0, y0, x1, y1, f) => {
    const i0 = Math.max(0, Math.floor(P(Math.min(x0, x1)) - 1));
    const i1 = Math.min(N - 1, Math.ceil(P(Math.max(x0, x1)) + 1));
    const j0 = Math.max(0, Math.floor(P(Math.min(y0, y1)) - 1));
    const j1 = Math.min(N - 1, Math.ceil(P(Math.max(y0, y1)) + 1));
    for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) f(i, j, (i / (N - 1)) * 2 - 1, (j / (N - 1)) * 2 - 1);
  };
  const rot = (x, y, a) => [x * Math.cos(a) + y * Math.sin(a), -x * Math.sin(a) + y * Math.cos(a)];
  return {
    // a dome: an ellipsoid cap of height z
    dome(cx, cy, rx, ry, z, a = 0) {
      const R = Math.max(rx, ry);
      each(cx - R, cy - R, cx + R, cy + R, (i, j, x, y) => {
        const [u, v] = rot(x - cx, y - cy, a);
        const d = (u / rx) ** 2 + (v / ry) ** 2;
        if (d < 1) put(i, j, z * Math.sqrt(1 - d), "max");
      });
    },
    // a flat slab with a soft edge
    slab(cx, cy, w, hgt, z, a = 0, round = 0.02) {
      const R = Math.hypot(w, hgt);
      each(cx - R, cy - R, cx + R, cy + R, (i, j, x, y) => {
        const [u, v] = rot(x - cx, y - cy, a);
        const d = Math.max(Math.abs(u) - w, Math.abs(v) - hgt);
        if (d < 0) put(i, j, z * Math.min(1, -d / round), "max");
      });
    },
    // a raised ring
    ring(cx, cy, r, w, z) {
      each(cx - r - w, cy - r - w, cx + r + w, cy + r + w, (i, j, x, y) => {
        const d = Math.abs(Math.hypot(x - cx, y - cy) - r);
        if (d < w) put(i, j, z * Math.sqrt(1 - (d / w) ** 2), "max");
      });
    },
    // a raised line (a ridge) from a to b
    ridge(x0, y0, x1, y1, w, z) {
      each(x0 - w, y0 - w, x1 + w, y1 + w, (i, j, x, y) => {
        const vx = x1 - x0;
        const vy = y1 - y0;
        const t = Math.max(0, Math.min(1, ((x - x0) * vx + (y - y0) * vy) / (vx * vx + vy * vy || 1)));
        const d = Math.hypot(x - x0 - vx * t, y - y0 - vy * t);
        if (d < w) put(i, j, z * Math.sqrt(1 - (d / w) ** 2), "max");
      });
    },
    // a carved groove from a to b (cuts down by depth)
    groove(x0, y0, x1, y1, w, depth) {
      each(x0 - w, y0 - w, x1 + w, y1 + w, (i, j, x, y) => {
        const vx = x1 - x0;
        const vy = y1 - y0;
        const t = Math.max(0, Math.min(1, ((x - x0) * vx + (y - y0) * vy) / (vx * vx + vy * vy || 1)));
        const d = Math.hypot(x - x0 - vx * t, y - y0 - vy * t);
        if (d < w) put(i, j, -depth * (1 - (d / w) ** 2));
      });
    },
    // cut away to the field (an ellipse)
    erase(cx, cy, rx, ry) {
      each(cx - rx, cy - ry, cx + rx, cy + ry, (i, j, x, y) => {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) put(i, j, 0, "cut");
      });
    },
    // a carved hole (a round well)
    well(cx, cy, r, depth) {
      each(cx - r, cy - r, cx + r, cy + r, (i, j, x, y) => {
        const d = Math.hypot(x - cx, y - cy) / r;
        if (d < 1) put(i, j, -depth * (1 - d * d));
      });
    },
    path(pts, w, z, carve = false) {
      for (let k = 0; k + 1 < pts.length; k += 1) {
        if (carve) this.groove(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], w, z);
        else this.ridge(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], w, z);
      }
    },
    spiral(cx, cy, r0, r1, turns, w, z, dir = 1, a0 = 0) {
      const pts = [];
      for (let k = 0; k <= 80; k += 1) {
        const t = k / 80;
        const a = a0 + dir * t * turns * Math.PI * 2;
        const r = r0 + (r1 - r0) * t;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      this.path(pts, w, z);
    },
  };
}

// y grows downward in the plaque (row 0 is the top)
const OBJECTS = [
  ["Venus of Willendorf", (k) => {
    k.dome(0, -0.62, 0.2, 0.22, 0.75); // head, its braids carved round it
    for (let r = 0; r < 4; r += 1) k.ring(0, -0.62, 0.08 + r * 0.045, 0.012, 0.8);
    k.dome(0, -0.12, 0.42, 0.34, 0.85); // shoulders and breasts
    k.dome(-0.17, -0.08, 0.17, 0.2, 1);
    k.dome(0.17, -0.08, 0.17, 0.2, 1);
    k.dome(0, 0.28, 0.4, 0.3, 0.95); // the belly
    k.well(0, 0.25, 0.035, 0.15);
    k.dome(-0.16, 0.66, 0.15, 0.25, 0.8); // thighs
    k.dome(0.16, 0.66, 0.15, 0.25, 0.8);
    k.groove(0, 0.48, 0, 0.9, 0.02, 0.3);
    k.ridge(-0.36, -0.2, -0.3, 0.1, 0.05, 0.6); // the thin arms over the breasts
    k.ridge(0.36, -0.2, 0.3, 0.1, 0.05, 0.6);
  }],
  ["Ankh", (k) => {
    k.ring(0, -0.48, 0.28, 0.1, 0.9);
    k.slab(0, -0.06, 0.62, 0.09, 0.9);
    k.slab(0, 0.42, 0.1, 0.48, 0.9);
  }],
  ["Eye of Horus", (k) => {
    k.path([[-0.7, -0.05], [-0.35, -0.3], [0.1, -0.32], [0.5, -0.12], [0.75, -0.05]], 0.05, 0.8);
    k.path([[-0.7, -0.05], [-0.3, 0.12], [0.2, 0.12], [0.5, -0.05]], 0.05, 0.8);
    k.dome(-0.08, -0.08, 0.17, 0.17, 1);
    k.path([[-0.7, -0.45], [-0.2, -0.58], [0.3, -0.55], [0.7, -0.38]], 0.05, 0.85); // the brow
    k.path([[-0.05, 0.12], [-0.08, 0.5], [-0.15, 0.75]], 0.05, 0.8); // the falcon's cheek mark
    k.path([[0.1, 0.12], [0.3, 0.5], [0.5, 0.62], [0.6, 0.5], [0.52, 0.4]], 0.045, 0.8); // the spiral tail
  }],
  ["Scarab", (k) => {
    k.dome(0, 0.12, 0.42, 0.55, 0.95);
    k.groove(0, -0.3, 0, 0.66, 0.02, 0.35);
    k.dome(0, -0.52, 0.28, 0.15, 0.8);
    k.dome(0, -0.72, 0.18, 0.1, 0.7);
    for (const s of [-1, 1]) {
      k.path([[0.36 * s, -0.25], [0.7 * s, -0.45], [0.8 * s, -0.7]], 0.035, 0.6);
      k.path([[0.4 * s, 0.05], [0.78 * s, 0.1], [0.88 * s, -0.05]], 0.035, 0.6);
      k.path([[0.36 * s, 0.4], [0.7 * s, 0.6], [0.72 * s, 0.85]], 0.035, 0.6);
    }
    k.ring(0, -0.88, 0.1, 0.03, 0.8); // the sun it pushes
  }],
  ["Cycladic idol", (k) => {
    k.dome(0, -0.66, 0.2, 0.24, 0.8, 0.15);
    k.ridge(0, -0.78, 0, -0.56, 0.035, 0.95); // the long nose
    k.slab(0, -0.4, 0.07, 0.08, 0.7);
    k.dome(0, -0.08, 0.36, 0.32, 0.8);
    k.groove(-0.3, 0.06, 0.3, 0.02, 0.025, 0.3); // the folded arms
    k.groove(-0.28, 0.16, 0.28, 0.12, 0.025, 0.3);
    k.dome(0, 0.35, 0.26, 0.22, 0.7);
    k.dome(-0.1, 0.68, 0.11, 0.26, 0.65);
    k.dome(0.1, 0.68, 0.11, 0.26, 0.65);
  }],
  ["Mushroom", (k) => {
    k.dome(0, -0.25, 0.85, 0.42, 1);
    for (let s = 0; s < 14; s += 1) k.well(-0.6 + (s % 7) * 0.2, -0.45 + Math.floor(s / 7) * 0.22 + (s % 2) * 0.05, 0.05, 0.25);
    k.slab(0, 0.12, 0.7, 0.03, 0.55);
    k.dome(0, 0.48, 0.18, 0.42, 0.75);
    k.dome(0, 0.85, 0.28, 0.12, 0.7);
  }],
  ["Sun idol", (k) => {
    k.slab(0, 0.15, 0.42, 0.72, 0.75);
    for (let r = 0; r < 14; r += 1) {
      const a = Math.PI * (1.05 + (r / 13) * 0.9);
      k.ridge(Math.cos(a) * 0.48, -0.42 + Math.sin(a) * 0.48, Math.cos(a) * 0.78, -0.42 + Math.sin(a) * 0.78, 0.05, 0.85);
    }
    k.slab(-0.17, -0.38, 0.1, 0.07, 1); // square eyes
    k.slab(0.17, -0.38, 0.1, 0.07, 1);
    k.well(-0.17, -0.38, 0.04, 0.4);
    k.well(0.17, -0.38, 0.04, 0.4);
    k.ridge(0, -0.32, 0, -0.08, 0.05, 1);
    k.slab(0, 0.08, 0.24, 0.07, 0.95);
    for (let t = -2; t <= 2; t += 1) k.groove(t * 0.09, 0.02, t * 0.09, 0.14, 0.012, 0.4);
    k.spiral(0, 0.48, 0.02, 0.2, 2.2, 0.025, 0.95);
    for (let z = 0; z < 6; z += 1) k.path([[-0.4 + z * 0.14, 0.78], [-0.33 + z * 0.14, 0.86], [-0.26 + z * 0.14, 0.78]], 0.02, 0.95);
  }],
  ["Triskele", (k) => {
    k.ring(0, 0, 0.88, 0.05, 0.7);
    for (let a = 0; a < 3; a += 1) {
      const an = (a * Math.PI * 2) / 3;
      k.spiral(Math.cos(an) * 0.38, Math.sin(an) * 0.38, 0.02, 0.36, 1.6, 0.06, 1, 1, an + Math.PI);
    }
  }],
  ["Hamsa", (k) => {
    k.dome(0, 0.28, 0.48, 0.5, 0.85);
    for (let f = 0; f < 3; f += 1) k.dome(-0.2 + f * 0.2, -0.38, 0.09, 0.4, 0.85);
    k.dome(-0.5, 0.05, 0.08, 0.3, 0.8, -0.5);
    k.dome(0.5, 0.05, 0.08, 0.3, 0.8, 0.5);
    k.path([[-0.28, 0.3], [0, 0.15], [0.28, 0.3], [0, 0.45], [-0.28, 0.3]], 0.03, 1); // the eye in the palm
    k.dome(0, 0.3, 0.09, 0.09, 1.0);
    k.ring(0, 0.3, 0.42, 0.015, 0.95);
  }],
  ["Labrys", (k) => {
    k.slab(0, 0, 0.05, 0.92, 0.9);
    for (const s of [-1, 1]) {
      k.dome(0.42 * s, -0.35, 0.36, 0.42, 0.85);
      k.slab(0.12 * s, -0.35, 0.1, 0.18, 0.85);
    }
    k.ring(0, -0.35, 0.08, 0.03, 1);
  }],
  ["Owl of Athena", (k) => {
    k.dome(0, 0.15, 0.55, 0.75, 0.8);
    k.ring(-0.22, -0.3, 0.17, 0.05, 1);
    k.ring(0.22, -0.3, 0.17, 0.05, 1);
    k.dome(-0.22, -0.3, 0.07, 0.07, 1);
    k.dome(0.22, -0.3, 0.07, 0.07, 1);
    k.path([[0, -0.2], [0, -0.05]], 0.04, 1);
    for (let r = 0; r < 5; r += 1) for (let c = -2; c <= 2; c += 1) k.path([[c * 0.13 - 0.05, 0.1 + r * 0.12], [c * 0.13, 0.15 + r * 0.12], [c * 0.13 + 0.05, 0.1 + r * 0.12]], 0.018, 0.95);
    k.dome(-0.42, -0.72, 0.1, 0.15, 0.7, -0.4); // the ear tufts
    k.dome(0.42, -0.72, 0.1, 0.15, 0.7, 0.4);
  }],
  ["Horned god", (k) => {
    k.dome(0, 0.25, 0.36, 0.5, 0.85);
    k.well(-0.14, 0.12, 0.07, 0.35);
    k.well(0.14, 0.12, 0.07, 0.35);
    k.ridge(0, 0.1, 0, 0.38, 0.045, 1);
    k.groove(-0.13, 0.52, 0.13, 0.52, 0.025, 0.35);
    for (const s of [-1, 1]) {
      k.path([[0.25 * s, -0.15], [0.45 * s, -0.45], [0.55 * s, -0.75], [0.5 * s, -0.95]], 0.05, 0.9);
      k.path([[0.45 * s, -0.45], [0.75 * s, -0.5]], 0.035, 0.85);
      k.path([[0.52 * s, -0.68], [0.82 * s, -0.8]], 0.035, 0.85);
      k.path([[0.38 * s, -0.3], [0.2 * s, -0.6]], 0.03, 0.85);
    }
  }],
  ["Snake goddess", (k) => {
    k.dome(0, -0.6, 0.13, 0.15, 0.85);
    k.slab(0, -0.75, 0.15, 0.05, 0.75); // the crown
    k.dome(0, -0.25, 0.22, 0.22, 0.85);
    k.dome(-0.1, -0.22, 0.08, 0.09, 1);
    k.dome(0.1, -0.22, 0.08, 0.09, 1);
    k.dome(0, 0.45, 0.42, 0.5, 0.8); // the flounced skirt
    for (let r = 0; r < 5; r += 1) k.groove(-0.4, 0.1 + r * 0.15, 0.4, 0.1 + r * 0.15, 0.015, 0.25);
    for (const s of [-1, 1]) {
      k.path([[0.2 * s, -0.3], [0.45 * s, -0.4], [0.55 * s, -0.7]], 0.04, 0.85); // raised arms
      const pts = [];
      for (let t = 0; t <= 20; t += 1) pts.push([0.55 * s + 0.06 * Math.sin(t * 0.9), -0.95 + t * 0.03]);
      k.path(pts, 0.025, 1);
    }
  }],
  ["Moai", (k) => {
    k.slab(0, 0.05, 0.36, 0.85, 0.75, 0, 0.12);
    k.slab(0, -0.38, 0.38, 0.06, 0.95); // the heavy brow
    k.well(-0.17, -0.27, 0.08, 0.3);
    k.well(0.17, -0.27, 0.08, 0.3);
    k.ridge(0, -0.32, 0, 0.18, 0.08, 1);
    k.dome(0, 0.2, 0.14, 0.06, 0.95);
    k.groove(-0.17, 0.42, 0.17, 0.42, 0.03, 0.3);
    k.slab(0, 0.65, 0.2, 0.1, 0.85);
  }],
  ["Ouroboros", (k) => {
    const pts = [];
    for (let t = 0; t <= 90; t += 1) {
      const a = (t / 90) * Math.PI * 1.85 + 0.25;
      pts.push([Math.cos(a) * 0.68, Math.sin(a) * 0.68]);
    }
    k.path(pts, 0.11, 0.85);
    for (let t = 0; t < 30; t += 1) {
      const a = (t / 30) * Math.PI * 1.85 + 0.3;
      k.well(Math.cos(a) * 0.68, Math.sin(a) * 0.68, 0.035, 0.2);
    }
    k.dome(Math.cos(0.15) * 0.68, Math.sin(0.15) * 0.68, 0.17, 0.13, 1, 0.9); // the head biting the tail
    k.well(Math.cos(0.1) * 0.72, Math.sin(0.1) * 0.72 - 0.05, 0.03, 0.4);
  }],
  ["Green man", (k) => {
    k.dome(0, 0.05, 0.42, 0.52, 0.8);
    for (let l = 0; l < 10; l += 1) {
      const a = Math.PI * (0.9 + (l / 9) * 1.2);
      k.dome(Math.cos(a) * 0.62, 0.05 + Math.sin(a) * 0.65, 0.12, 0.24, 0.85, a + Math.PI / 2);
      k.groove(Math.cos(a) * 0.5, 0.05 + Math.sin(a) * 0.53, Math.cos(a) * 0.75, 0.05 + Math.sin(a) * 0.78, 0.015, 0.25);
    }
    k.well(-0.15, -0.05, 0.07, 0.35);
    k.well(0.15, -0.05, 0.07, 0.35);
    k.ridge(0, -0.05, 0, 0.2, 0.05, 1);
    k.path([[-0.2, 0.32], [0, 0.4], [0.2, 0.32]], 0.03, 0.5, true);
    for (const s of [-1, 1]) k.path([[0.1 * s, 0.4], [0.35 * s, 0.6], [0.5 * s, 0.85]], 0.04, 0.85); // vines from the mouth
  }],
];

OBJECTS.push(...MORE);
export const PAGAN = OBJECTS;
// Ember shows the deities (the pagan set stays here, unused, for another look)
// left out after a review of every figure: these fell apart into loose pieces, read as rings or a slab, or
// had no many-armed figure at their heart (their drawings stay in deities.js)
const LEFT_OUT = new Set(["Kurma", "Lingodbhava", "Somaskanda", "Pashupati seal", "Elephanta Trimurti", "Ranganatha", "Kaliya Mardana", "Adishesha", "Navagunjara", "Kamadhenu"]);
const LIBRARY = DEITIES.filter(([name]) => !LEFT_OUT.has(name));

export const NAMES = LIBRARY.map((o) => o[0]);
export const COUNT = LIBRARY.length;

// every relief into one atlas, a grid of COLS x COLS plaques of RES pixels, values 0..255
// a box blur of radius r (two passes, rows then columns)
function boxBlur(src, r) {
  const N = RES;
  const tmp = new Float32Array(N * N);
  const out = new Float32Array(N * N);
  for (let j = 0; j < N; j += 1)
    for (let i = 0; i < N; i += 1) {
      let a = 0, n = 0;
      for (let d = -r; d <= r; d += 1) { const x = i + d; if (x >= 0 && x < N) { a += src[j * N + x]; n += 1; } }
      tmp[j * N + i] = a / n;
    }
  for (let j = 0; j < N; j += 1)
    for (let i = 0; i < N; i += 1) {
      let a = 0, n = 0;
      for (let d = -r; d <= r; d += 1) { const y = j + d; if (y >= 0 && y < N) { a += tmp[y * N + i]; n += 1; } }
      out[j * N + i] = a / n;
    }
  return out;
}

// the signed distance (pixels) to a figure's outline: negative inside, positive outside (two chamfer
// passes each way, 1 and 1.414 steps)
function signedDistance(h) {
  const N = RES;
  const BIG = 1e4;
  const pass = (inside) => {
    const d = new Float32Array(N * N);
    for (let k = 0; k < N * N; k += 1) d[k] = (h[k] > 0.02) === inside ? 0 : BIG;
    const at = (i, j) => (i < 0 || j < 0 || i >= N || j >= N ? BIG : d[j * N + i]);
    for (let j = 0; j < N; j += 1)
      for (let i = 0; i < N; i += 1) {
        const k = j * N + i;
        if (d[k] === 0) continue;
        d[k] = Math.min(d[k], at(i - 1, j) + 1, at(i, j - 1) + 1, at(i - 1, j - 1) + 1.414, at(i + 1, j - 1) + 1.414);
      }
    for (let j = N - 1; j >= 0; j -= 1)
      for (let i = N - 1; i >= 0; i -= 1) {
        const k = j * N + i;
        if (d[k] === 0) continue;
        d[k] = Math.min(d[k], at(i + 1, j) + 1, at(i, j + 1) + 1, at(i + 1, j + 1) + 1.414, at(i - 1, j + 1) + 1.414);
      }
    return d;
  };
  const toIn = pass(true); // outside pixels: distance to the figure
  const toOut = pass(false); // inside pixels: distance to the outside
  const sd = new Float32Array(N * N);
  for (let k = 0; k < N * N; k += 1) sd[k] = toIn[k] > 0 ? toIn[k] - 0.5 : -(toOut[k] - 0.5);
  return sd;
}

// the atlas of all the figures, one cell each. Built a figure at a time (a few milliseconds each), so the
// look can open with a few and draw the rest in over its first second or so: drawFigure(i) fills cell i
export function createAtlas() {
  const cols = Math.ceil(Math.sqrt(LIBRARY.length));
  const W = cols * RES;
  const data = new Uint8Array(W * W * 4);
  const built = new Set();
  function drawFigure(idx) {
    if (built.has(idx)) return;
    built.add(idx);
    const [, draw] = LIBRARY[idx];
    const h = new Float32Array(RES * RES);
    draw(kit(h));
    // soften by one pixel so the voxels step smoothly
    const s = new Float32Array(RES * RES);
    for (let j = 0; j < RES; j += 1) {
      for (let i = 0; i < RES; i += 1) {
        let a = 0;
        let n = 0;
        for (let dj = -1; dj <= 1; dj += 1) for (let di = -1; di <= 1; di += 1) {
          const x = i + di;
          const y = j + dj;
          if (x < 0 || y < 0 || x >= RES || y >= RES) continue;
          a += h[y * RES + x] * (di === 0 && dj === 0 ? 4 : 1);
          n += di === 0 && dj === 0 ? 4 : 1;
        }
        s[j * RES + i] = a / n;
      }
    }
    // sculpt: lift what stands out from its surroundings (limbs off the body, ornaments, attributes, crowns)
    // and settle the broad masses, so the figure reads crisp instead of as one block
    const b = boxBlur(s, 3);
    for (let k = 0; k < s.length; k += 1) s[k] = s[k] > 0.004 ? Math.max(0.02, Math.min(1, s[k] * 0.85 + (s[k] - b[k]) * 0.85)) : 0;
    const sd = signedDistance(s);
    const ox = (idx % cols) * RES;
    const oy = Math.floor(idx / cols) * RES;
    for (let j = 0; j < RES; j += 1) {
      for (let i = 0; i < RES; i += 1) {
        const v = Math.max(0, Math.min(255, Math.round(s[j * RES + i] * 255)));
        const k = ((oy + (RES - 1 - j)) * W + ox + i) * 4; // flipped so the plaque's top is up in the field
        data[k] = v;
        // green: the figure's outline as a signed distance (inside below 128, a third of a pixel a step),
        // so one figure's outline can flow into the next
        data[k + 1] = Math.max(0, Math.min(255, Math.round(128 + sd[j * RES + i] * 3)));
        data[k + 2] = v;
        data[k + 3] = 255;
      }
    }
  }
  return { data, size: W, cols, built, drawFigure, count: LIBRARY.length };
}

export function buildAtlas() {
  const a = createAtlas();
  for (let i = 0; i < a.count; i += 1) a.drawFigure(i);
  return a;
}
