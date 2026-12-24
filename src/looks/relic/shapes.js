// Relic's shapes. Six families: superellipsoids (sphere <-> cube <-> gem), supertori (round /
// square / twisted rings), n-sided prisms and pyramids, spike balls on platonic directions, torus
// knots and coils, and lobed blooms. A shape is a genome: its family plus 12 numbers in [0, 1) that
// set its proportions. Shapes evolve: most steps nudge the numbers a little (mutate), and on phrase
// boundaries, new sections and drops the family hops to a neighbour that looks alike (NEIGHBOURS),
// chosen by the music (kick -> rings, pads -> smooth forms, drops and breaks -> pyramids, hats ->
// spikes, lead -> knots). Every shape is centred and scaled to the same size.

import { SECTION } from "../../core/util.js";

const TAU = Math.PI * 2;
const TARGET_R = 0.55; // every shape fits this radius (99% of its points)
const spow = (c, e) => (c < 0 ? -Math.pow(-c, e) : Math.pow(c, e));
const range = (r, lo, hi) => lo + r() * (hi - lo);
const pickOf = (r, list) => list[Math.floor(r() * list.length) % list.length];

const unit = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const PHI = (1 + Math.sqrt(5)) / 2;
const AXES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const CORNERS = [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((c) => unit([a, b, c]))));
const TETRA = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(unit);
const ICOSA = [[0, 1, PHI], [0, -1, PHI], [0, 1, -PHI], [0, -1, -PHI], [1, PHI, 0], [-1, PHI, 0], [1, -PHI, 0], [-1, -PHI, 0], [PHI, 0, 1], [-PHI, 0, 1], [PHI, 0, -1], [-PHI, 0, -1]].map(unit);
const SPIKE_SETS = [TETRA, AXES, CORNERS, ICOSA, [...AXES, ...CORNERS]];
const KNOTS = [[2, 3], [3, 2], [2, 5], [3, 4], [3, 5], [4, 3], [5, 2], [2, 7], [5, 3], [3, 7]];

// exponent for a superquadric: boxy (< 1), round (~1) or pinched (> 1)
const exponent = (r, mood) => (mood === "box" ? range(r, 0.14, 0.45) : mood === "gem" ? range(r, 1.5, 2.3) : range(r, 0.7, 1.25));

// each family returns point(ang, rad, seed, crust, out) for its random parameters
const FAMILIES = {
  ellipsoid(r) {
    const moods = ["round", "box", "round", "gem"];
    const e1 = exponent(r, pickOf(r, moods));
    const e2 = exponent(r, pickOf(r, moods));
    const ax = range(r, 0.78, 1.22);
    const ay = range(r, 0.78, 1.22);
    const az = range(r, 0.7, 1.3);
    return (ang, rad, seed, crust, o) => {
      const lat = (rad - 0.5) * Math.PI;
      const cl = spow(Math.cos(lat), e1);
      o[0] = ax * cl * spow(Math.cos(ang), e2) * crust;
      o[1] = ay * cl * spow(Math.sin(ang), e2) * crust;
      o[2] = az * spow(Math.sin(lat), e1) * crust;
    };
  },
  torus(r) {
    const tubeR = range(r, 0.24, 0.5);
    const ringE = pickOf(r, [1, 1, 0.35, 1.7]); // round, square or diamond ring
    const tubeE = pickOf(r, [1, 1, 0.3, 1.8]); // round, square or diamond tube
    const twist = pickOf(r, [0, 0, 0.5, 1, 1.5]); // half-turns of the tube around the ring
    const lift = range(r, 0, 0.18) * (r() < 0.5 ? 1 : 0); // a gentle saddle
    return (ang, rad, seed, crust, o) => {
      const v = seed * TAU;
      const tube = tubeR * (seed < 0.18 ? 0.35 + seed * 2.2 : 1);
      const a = v + twist * ang;
      const cv = spow(Math.cos(a), tubeE);
      const sv = spow(Math.sin(a), tubeE);
      const ring = 1 + tube * cv;
      o[0] = spow(Math.cos(ang), ringE) * ring;
      o[1] = spow(Math.sin(ang), ringE) * ring;
      o[2] = tube * sv + Math.cos(ang * 2) * lift;
    };
  },
  poly(r) {
    const n = 3 + Math.floor(r() * 7); // 3..9 sides
    const seg = TAU / n;
    const profile = pickOf(r, ["pyramid", "bipyramid", "bipyramid", "prism", "frustum", "hourglass"]);
    const height = range(r, 0.9, 1.6);
    const twist = r() < 0.4 ? range(r, 0.3, 1.2) * seg : 0; // twisted prisms
    const width = (h) =>
      profile === "pyramid" ? 1 - h : profile === "bipyramid" ? 1 - Math.abs(2 * h - 1) : profile === "prism" ? 1 : profile === "frustum" ? 1 - 0.62 * h : 0.32 + 0.68 * Math.abs(2 * h - 1);
    const capped = profile === "prism" || profile === "frustum" || profile === "hourglass";
    return (ang, rad, seed, crust, o) => {
      let h = Math.min(1, Math.max(0, rad));
      let fill = seed < 0.22 ? 0.2 + seed * 2.2 : 0.92 + seed * 0.08;
      if (capped && seed < 0.12) {
        h = seed < 0.06 ? 0 : 1; // end caps
        fill = (seed % 0.06) / 0.06;
      }
      const th = ang + twist * h;
      const a = (((th % seg) + seg) % seg) - seg / 2;
      const poly = Math.cos(seg / 2) / Math.cos(a);
      const w = width(h) * poly * fill;
      o[0] = Math.cos(th) * w;
      o[1] = Math.sin(th) * w;
      o[2] = (h - 0.5) * height;
    };
  },
  star(r) {
    const dirs = pickOf(r, SPIKE_SETS);
    const sharp = range(r, 5, 14);
    const base = range(r, 0.24, 0.4);
    const reach = range(r, 0.55, 0.9);
    return (ang, rad, seed, crust, o) => {
      const lat = (rad - 0.5) * Math.PI;
      const dx = Math.cos(lat) * Math.cos(ang);
      const dy = Math.cos(lat) * Math.sin(ang);
      const dz = Math.sin(lat);
      let m = 0;
      for (const d of dirs) {
        const dot = dx * d[0] + dy * d[1] + dz * d[2];
        if (dot > m) m = dot;
      }
      const R = (base + reach * Math.pow(m, sharp)) * crust;
      o[0] = dx * R;
      o[1] = dy * R;
      o[2] = dz * R;
    };
  },
  knot(r) {
    const coil = r() < 0.35;
    const [P, Q] = pickOf(r, KNOTS);
    const turns = 3 + Math.floor(r() * 4);
    const amp = range(r, 0.34, 0.48);
    const tubeR = range(r, 0.13, 0.2);
    const height = range(r, 1.2, 1.7);
    const curve = (s, out) => {
      if (coil) {
        const t = s * turns * TAU;
        out[0] = Math.cos(t) * 0.6;
        out[1] = Math.sin(t) * 0.6;
        out[2] = (s - 0.5) * height;
      } else {
        const p = s * TAU;
        const ring = 1 + amp * Math.cos(Q * p);
        out[0] = ring * Math.cos(P * p);
        out[1] = ring * Math.sin(P * p);
        out[2] = -amp * Math.sin(Q * p);
      }
    };
    const c0 = [0, 0, 0];
    const c1 = [0, 0, 0];
    return (ang, rad, seed, crust, o) => {
      const s2 = (seed * 61.7) % 1;
      const s = coil ? Math.min(1, rad) * 0.8 + s2 * 0.2 : rad * 0.75 + s2 * 0.25;
      curve(s, c0);
      curve(s + 0.0015, c1);
      const t = unit([c1[0] - c0[0], c1[1] - c0[1], c1[2] - c0[2]]);
      let n1 = [t[1], -t[0], 0]; // tangent x up
      const nl = Math.hypot(n1[0], n1[1]);
      n1 = nl > 1e-3 ? [n1[0] / nl, n1[1] / nl, 0] : [1, 0, 0];
      const n2 = [t[1] * n1[2] - t[2] * n1[1], t[2] * n1[0] - t[0] * n1[2], t[0] * n1[1] - t[1] * n1[0]];
      const v = seed * TAU;
      const tube = seed < 0.18 ? tubeR * (0.3 + seed * 2) : tubeR;
      const cv = Math.cos(v) * tube;
      const sv = Math.sin(v) * tube;
      o[0] = c0[0] + n1[0] * cv + n2[0] * sv;
      o[1] = c0[1] + n1[1] * cv + n2[1] * sv;
      o[2] = c0[2] + n1[2] * cv + n2[2] * sv;
    };
  },
  bloom(r) {
    const m = 2 + Math.floor(r() * 7); // petals around
    const l = 1 + Math.floor(r() * 4); // bands top to bottom
    const a = range(r, 0.14, 0.32);
    const b = range(r, 0, 0.2);
    const phase = r() * TAU;
    return (ang, rad, seed, crust, o) => {
      const lat = (rad - 0.5) * Math.PI;
      const cl = Math.cos(lat);
      const R = (1 + a * Math.cos(m * ang + phase) * cl + b * Math.cos(2 * l * lat)) * crust;
      o[0] = R * cl * Math.cos(ang);
      o[1] = R * cl * Math.sin(ang);
      o[2] = R * Math.sin(lat);
    };
  },
};

// families that look alike, so a hop between them reads as one shape turning into the next
export const NEIGHBOURS = {
  ellipsoid: ["bloom", "poly", "star"],
  bloom: ["ellipsoid", "star", "torus"],
  star: ["bloom", "ellipsoid"],
  poly: ["ellipsoid", "bloom"],
  torus: ["knot", "bloom"],
  knot: ["torus"],
};

export function weights(levels) {
  const kick = levels.kick || 0;
  const bass = levels.bass || 0;
  const pad = levels.pad || 0;
  const lead = levels.lead || 0;
  const section = levels.section || 0;
  return {
    torus: 0.2 + kick * 1.85 + bass * 0.65,
    ellipsoid: 0.31 + pad * 1.75 + (levels.intensity || 0) * 0.32 + bass * 0.78,
    poly: 0.16 + (levels.dropFlash || 0) * 2.35 + (section === SECTION.break ? 1.15 : 0) + kick * 0.28 + pad * 0.32 + lead * 0.48 + (section === SECTION.full ? 0.38 : 0),
    star: 0.12 + (levels.hats || 0) * 1.95 + (levels.beat ? 0.5 : 0),
    knot: 0.14 + lead * 2.05 + (section === SECTION.build ? 0.6 : 0),
    bloom: 0.15 + pad * 0.8 + lead * 0.6,
  };
}

// the family the music asks for: any family to start, else one of the current one's neighbours
export function pickFamily(levels, current, r = Math.random) {
  const w = weights(levels);
  const options = current ? NEIGHBOURS[current] : Object.keys(FAMILIES);
  let total = 0;
  for (const k of options) total += w[k];
  let x = r() * total;
  for (const k of options) {
    x -= w[k];
    if (x <= 0) return k;
  }
  return options[0];
}

export function makeGenome(family, r = Math.random) {
  const u = new Float64Array(12);
  for (let i = 0; i < u.length; i += 1) u[i] = r();
  return { family, u };
}

// a near relative: every number moves by up to `amount`; a new family keeps the numbers
export function mutate(genome, amount, family = genome.family, r = Math.random) {
  const u = genome.u.map((v) => Math.min(0.9999, Math.max(0, v + (r() * 2 - 1) * amount)));
  return { family, u };
}

// build a shape for every point of the net in steps, then centre it and scale it to TARGET_R
export function builder(net, genome) {
  const { family } = genome;
  let draw = 0;
  const r = () => genome.u[draw++ % genome.u.length];
  const n = net.count;
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  const z = new Float32Array(n);
  const point = FAMILIES[family](r);
  const o = [0, 0, 0];
  let i = 0;
  let mx = 0;
  let my = 0;
  let mz = 0;
  function finish() {
    mx /= n;
    my /= n;
    mz /= n;
    const dist = [];
    for (let k = 0; k < n; k += 7) dist.push(Math.hypot(x[k] - mx, y[k] - my, z[k] - mz));
    dist.sort((a, b) => a - b);
    const k = TARGET_R / Math.max(1e-3, dist[Math.floor(dist.length * 0.99)]);
    for (let j = 0; j < n; j += 1) {
      x[j] = (x[j] - mx) * k;
      y[j] = (y[j] - my) * k;
      z[j] = (z[j] - mz) * k;
    }
    return { family, x, y, z };
  }
  return {
    // work on up to `count` points; returns the shape once it is done
    step(count = n) {
      const end = Math.min(n, i + count);
      for (; i < end; i += 1) {
        const seed = net.seed[i];
        const crust = seed < 0.2 ? 0.38 + seed * 1.4 : 0.9 + seed * 0.1; // a few points fill the inside
        point(net.angle[i], net.radius[i], seed, crust, o);
        x[i] = o[0];
        y[i] = o[1];
        z[i] = o[2];
        mx += o[0];
        my += o[1];
        mz += o[2];
      }
      return i >= n ? finish() : null;
    },
  };
}

export function makeShape(net, genome) {
  return builder(net, genome).step();
}

// How far the points travel from shape a to shape b (mean, on every 13th point): the "contrast" of
// a morph. Similar shapes are close even across families (a round torus and a bloom ring).
export function travel(a, b) {
  let sum = 0;
  let k = 0;
  for (let i = 0; i < a.x.length; i += 13, k += 1) {
    const dx = a.x[i] - b.x[i];
    const dy = a.y[i] - b.y[i];
    const dz = a.z[i] - b.z[i];
    sum += Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  return sum / Math.max(1, k);
}

// A pool of ready candidates, built a slice per frame: near relatives of the shape on screen, its
// family's neighbours and now and then any family. next() picks the closest candidate the music
// asks for, so shapes always flow into similar ones but wander through every family over time.
export function createShapePool(net, size = 10) {
  const ready = [];
  let job = null;
  let anchor = null; // genome of the shape on screen

  function propose(levels) {
    const roll = Math.random();
    if (!anchor || roll < 0.1) return makeGenome(pickFamily(levels, null));
    if (roll < 0.55) return mutate(anchor, 0.25 + Math.random() * 0.35);
    if (roll < 0.8) return makeGenome(anchor.family);
    return mutate(anchor, 0.1, pickFamily(levels, anchor.family));
  }

  return {
    setAnchor(genome) {
      anchor = genome;
    },
    // builds only while the pool is short (each change drops the oldest few, so it stays fresh
    // without building every frame)
    work(levels, count = 3000) {
      if (!job && ready.length >= size) return;
      if (!job) job = { genome: propose(levels), b: null };
      if (!job.b) job.b = builder(net, job.genome);
      const shape = job.b.step(count);
      if (shape) {
        ready.push({ genome: job.genome, shape });
        if (ready.length > size) ready.shift();
        job = null;
      }
    },
    // the next shape: similar to `current`, liked by the music, never (almost) the same; null when
    // nothing ready is close enough (unless forced)
    next(current, levels, reach, force) {
      const w = weights(levels);
      let best = -1;
      let bestScore = -1;
      let bestNear = 0;
      for (let i = 0; i < ready.length; i += 1) {
        const c = ready[i];
        const d = travel(current, c.shape);
        const near = Math.exp(-((d / reach) ** 2));
        const fresh = Math.min(1, Math.max(0, (d - 0.02) / 0.04));
        const score = near * fresh * Math.pow(w[c.genome.family], 0.7) * (0.85 + Math.random() * 0.3);
        if (score > bestScore) {
          bestScore = score;
          bestNear = near * fresh;
          best = i;
        }
      }
      if (best < 0 || (!force && bestNear < 0.1)) return null;
      const picked = ready.splice(best, 1)[0];
      ready.splice(0, Math.min(3, Math.max(0, ready.length - 4))); // the oldest were made for older shapes
      return picked;
    },
    get size() {
      return ready.length;
    },
  };
}
