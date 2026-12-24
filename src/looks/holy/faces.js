// Holy Men's two hundred holy faces, as numbers: each face is a set of 24 (headwear, hair, beard, the shape
// of the face, its age, the marks on its brow), which the ray-marched head (holy/head.js) builds into form.
//
// The faces are archetypes, not portraits: icon, prophet, druid, Orthodox priest, rabbi, imam, Sikh guru,
// Sufi, sadhu, Taoist sage, Zen master, monk, Buddha, lama, Hindu deity, pharaoh, shaman, bishop, friar.
// They come in that order, round after round with new features each time, so each face leads into one
// that shares something with it.

export const FACE_COUNT = 200;
const NP = 24;

// headwear, hair and brow marks, as the shader reads them
const HAT = { none: 0, dastar: 1, turban: 2, kippah: 3, brim: 4, crown: 5, nemes: 6, hood: 7, mitre: 8, kamilavka: 9, sikke: 10, lama: 11, feathers: 12, kufi: 13 };
const HAIR = { bald: 0, long: 1, curls: 2, jata: 3, wild: 4, topknot: 5, tonsure: 6, short: 7 };
const MARK = { none: 0, urna: 1, tilak: 2, tripundra: 3 };

const ARCHETYPES = [
  ["icon", (r) => ({ hair: HAIR.long, bl: 0.28 + 0.15 * r(), bf: 0.45 + 0.2 * r(), fork: r() < 0.6 ? 1 : 0, mo: 0.55 + 0.2 * r(), open: 0.65 + 0.2 * r(), age: 0.12 + 0.15 * r(), brow: 0.4, bush: 0.3, vol: 0.3 + 0.3 * r() })],
  ["prophet", (r) => ({ hat: r() < 0.3 ? HAT.hood : HAT.none, hair: HAIR.wild, bl: 0.8 + 0.2 * r(), bf: 0.75 + 0.2 * r(), fork: r() < 0.2 ? 1 : 0, mo: 0.9, open: 0.85 + 0.15 * r(), age: 0.75 + 0.2 * r(), brow: 0.85, bush: 0.75 + 0.25 * r(), vol: 0.8 + 0.2 * r(), smile: -0.12 })],
  ["druid", (r) => ({ hat: HAT.hood, hair: HAIR.wild, bl: 0.85 + 0.15 * r(), bf: 0.65, mo: 0.85, age: 0.85, brow: 0.9, bush: 0.8, open: 0.5 + 0.2 * r(), vol: 0.5 })],
  ["orthodox", (r) => ({ hat: HAT.kamilavka, hair: HAIR.long, vol: 0.25, bl: 0.6 + 0.25 * r(), bf: 0.7 + 0.2 * r(), mo: 0.8, age: 0.5 + 0.3 * r(), open: 0.6, brow: 0.5 })],
  ["rabbi", (r) => ({ hat: r() < 0.6 ? HAT.brim : HAT.kippah, hair: HAIR.short, payot: 1, bl: 0.5 + 0.3 * r(), bf: 0.65 + 0.25 * r(), mo: 0.7, age: 0.4 + 0.4 * r(), open: 0.7, brow: 0.55, bush: 0.5 })],
  ["imam", (r) => ({ hat: r() < 0.65 ? HAT.turban : HAT.kufi, hair: HAIR.short, bl: 0.35 + 0.3 * r(), bf: 0.6 + 0.25 * r(), mo: 0.35 + 0.3 * r(), age: 0.35 + 0.4 * r(), open: 0.65, smile: 0.08 })],
  ["sikh", (r) => ({ hat: HAT.dastar, bl: 0.75 + 0.25 * r(), bf: 0.8 + 0.2 * r(), mo: 0.8, age: 0.55 + 0.4 * r(), open: 0.45 + 0.2 * r(), smile: 0.1, brow: 0.5, bush: 0.5 })],
  ["sufi", (r) => ({ hat: HAT.sikke, hair: HAIR.short, bl: 0.3 + 0.3 * r(), bf: 0.45 + 0.2 * r(), mo: 0.45, open: 0.04 + 0.12 * r(), smile: 0.18, age: 0.3 + 0.4 * r() })],
  ["sadhu", (r) => ({ hair: HAIR.jata, bl: 0.6 + 0.3 * r(), bf: 0.55, mo: 0.7, mark: MARK.tripundra, age: 0.5 + 0.4 * r(), open: 0.4 + 0.3 * r(), brow: 0.6, bush: 0.6 })],
  ["sage", (r) => ({ hair: HAIR.topknot, dome: 0.8 + 0.2 * r(), bl: 0.8 + 0.2 * r(), bf: 0.15 + 0.15 * r(), mo: 0.5, bush: 1, age: 0.85 + 0.15 * r(), smile: 0.4, open: 0.35 })],
  ["zen", (r) => ({ hair: HAIR.bald, bl: 0.35 + 0.15 * r(), bf: 0.9, mo: 0.85, brow: 1, bush: 0.85, open: 1, ring: 1, age: 0.55, smile: -0.15, nw: 1.3 })],
  ["monk", (r) => ({ hair: HAIR.bald, open: 0.2 + 0.4 * r(), age: 0.1 + 0.8 * r(), smile: 0.15 + 0.1 * r(), lob: 0.3 })],
  ["buddha", (r) => ({ hair: HAIR.curls, lob: 1, mark: MARK.urna, open: 0.04 + 0.12 * r(), smile: 0.25, W: 1.04, J: 1.02, age: 0, brow: 0.3 })],
  ["lama", (r) => ({ hat: HAT.lama, open: 0.55, smile: 0.3, age: 0.3 + 0.4 * r() })],
  ["deity", (r) => ({ hat: HAT.crown, hair: HAIR.long, vol: 0.4, mark: MARK.tilak, ring: 1, lob: 0.5, smile: 0.3, open: 0.6 + 0.15 * r(), age: 0 })],
  ["pharaoh", () => ({ hat: HAT.nemes, fbeard: 1, open: 0.8, age: 0, smile: 0.05, brow: 0.3 })],
  ["shaman", (r) => ({ hat: HAT.feathers, hair: HAIR.long, vol: 0.5, paint: 1, open: 0.7, age: 0.4 + 0.4 * r(), brow: 0.7 })],
  ["bishop", (r) => ({ hat: HAT.mitre, hair: HAIR.short, bl: r() < 0.5 ? 0 : 0.25, bf: 0.5, mo: 0.3, age: 0.6 + 0.3 * r(), open: 0.6 })],
  ["friar", (r) => ({ hat: r() < 0.5 ? HAT.hood : HAT.none, hair: HAIR.tonsure, bl: r() < 0.5 ? 0 : 0.2, bf: 0.6, mo: 0.2, age: 0.4 + 0.3 * r(), smile: 0.25 })],
];
const KEYS = ["hat", "hair", "bl", "bf", "fork", "mo", "payot", "fbeard", "W", "J", "nl", "nw", "brow", "open", "age", "smile", "lob", "mark", "dome", "bush", "seed", "paint", "ring", "vol"];

function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// every face, in the order they are shown
export function makeFaces() {
  const r = rng(1993);
  const params = new Float32Array(FACE_COUNT * NP);
  const names = [];
  const clamp = (v) => Math.max(0, Math.min(1, v));
  for (let i = 0; i < FACE_COUNT; i += 1) {
    const [name, make] = ARCHETYPES[i % ARCHETYPES.length];
    const base = { hat: 0, hair: 0, bl: 0, bf: 0.5, fork: 0, mo: 0, payot: 0, fbeard: 0, W: 1, J: 1, nl: 1, nw: 1, brow: 0.5, open: 0.6, age: 0.3, smile: 0, lob: 0.15, mark: 0, dome: 0, bush: 0.4, seed: 0, paint: 0, ring: 0, vol: 0.5 };
    const f = Object.assign(base, make(r));
    // the face itself varies from round to round
    f.W *= 0.94 + 0.12 * r();
    f.J *= 0.88 + 0.24 * r();
    f.nl *= 0.9 + 0.25 * r();
    f.nw *= 0.88 + 0.3 * r();
    f.age = clamp(f.age + (r() - 0.5) * 0.2);
    f.open = clamp(f.open + (r() - 0.5) * 0.14);
    f.smile += (r() - 0.5) * 0.1;
    if (f.bl > 0) f.bl = clamp(f.bl + (r() - 0.5) * 0.15);
    f.seed = r() * 97;
    KEYS.forEach((k, j) => (params[i * NP + j] = f[k]));
    names.push(name);
  }
  return { params, names };
}
