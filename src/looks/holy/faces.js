// Holy Men's great head: two hundred holy faces worn by the head that is already there, in its own thermal
// colours. Each face is a set of 24 numbers (headwear, hair, beard, the shape of the face, its age, the
// marks on its brow); a shader turns them into a relief and a heat pattern and bakes them into a texture,
// which the head's own material reads (FACE_GLSL): the relief bends its normals and the heat shifts its
// thermal colours. The silhouette stays the head's. The next face rises through the current one as a wave of heat, chin to crown, on the bar.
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

const BAKE_VS = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// a face in face units: x -1..1 across, y -1.25..1.25 up, the eyes on y = 0.1. Heights are depth toward
// the viewer, and layers composite by height (what stands nearer covers), so hair and hats only need to
// stand a little above the skull, and what hangs behind the head simply sits lower.
const BAKE_FS = /* glsl */ `
precision highp float;
uniform float uP[24];
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { s += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
float sat(float x) { return clamp(x, 0.0, 1.0); }
float g2(vec2 p, vec2 c, vec2 s) { vec2 d = (p - c) / s; return exp(-dot(d, d)); }
float ell(vec2 p, vec2 c, vec2 r) { vec2 d = (p - c) / r; return sqrt(max(0.0, 1.0 - dot(d, d))); }
float smax(float a, float b, float k) { float h = sat(0.5 + 0.5 * (a - b) / k); return mix(b, a, h) + k * h * (1.0 - h); }
float seg(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float h = sat(dot(pa, ba) / dot(ba, ba)); return length(pa - ba * h); }
float band(float x, float a, float b, float s) { return smoothstep(a - s, a + s, x) * smoothstep(b + s, b - s, x); }

// lay a layer over what is there: it covers where it stands nearer; heat (an offset to the head's own
// thermal colour) and whether it is hair or cloth rather than skin follow what is seen
void lay(inout vec4 s, float h, float heat, float m, float cloth) {
  m = sat(m);
  float w = m * smoothstep(-0.006, 0.006, h - s.r);
  s.r = mix(s.r, max(s.r, h), m);
  s.g = mix(s.g, heat, w);
  s.b = mix(s.b, cloth, w);
}

vec4 face(vec2 p) {
  float hat = uP[0], hair = uP[1];
  float bl = uP[2], bf = uP[3], fork = uP[4], mo = uP[5], payot = uP[6], fbeard = uP[7];
  float W = uP[8], J = uP[9], nl = uP[10], nw = uP[11], brow = uP[12], open = uP[13], age = uP[14], smile = uP[15];
  float lob = uP[16], mark = uP[17], dome = uP[18], bush = uP[19], seed = uP[20], paint = uP[21], ring = uP[22], vol = uP[23];
  float ax = abs(p.x);
  vec2 q = vec2(ax, p.y);
  vec4 s = vec4(0.0);

  // ---- the head: skull and jaw, a floating head whose neck fades away
  float skY = 0.2 + 0.08 * dome;
  vec2 skR = vec2(0.6 * W, 0.68 + 0.16 * dome);
  float sk = ell(p, vec2(0.0, skY), skR);
  vec2 jwR = vec2(0.47 * W * J, 0.56);
  float jw = ell(p, vec2(0.0, -0.2), jwR);
  float skH = 0.56 * pow(sk, 0.55);
  float headH = max(0.0, smax(skH, 0.52 * pow(jw, 0.55), 0.06) - 0.015);
  float headM = smoothstep(0.0, 0.025, headH);
  float sw = skR.x * sqrt(sat(1.0 - pow((p.y - skY) / skR.y, 2.0)));
  float jwW = jwR.x * sqrt(sat(1.0 - pow((p.y + 0.2) / jwR.y, 2.0)));
  float fe = max(sw, jwW); // the face's half width at this height
  float neckW = 0.29 * W;
  float neck = 0.34 * pow(sat(1.0 - pow(ax / neckW, 2.0)), 0.6);
  float neckM = smoothstep(neckW, neckW - 0.02, ax) * step(p.y, -0.3) * smoothstep(-1.02, -0.66, p.y);

  float h = headH;
  float E = 0.1;
  vec2 eC = vec2(0.205 * W, E);
  // brow ridge, sockets, eyeballs
  h += (0.03 + 0.04 * brow) * g2(q, vec2(0.2 * W, E + 0.105), vec2(0.17 * W, 0.04));
  h += 0.02 * g2(p, vec2(0.0, E + 0.085), vec2(0.05, 0.05));
  h -= 0.09 * g2(q, eC, vec2(0.12 * W, 0.068));
  h += 0.055 * ell(q, eC, vec2(0.092 * W, 0.062));
  vec2 e = q - eC;
  float aw = 0.088 * W;
  float alm = sat(1.0 - (e.x * e.x) / (aw * aw));
  float lowL = -0.026 * alm;
  float upL = lowL + (0.004 + 0.062 * open) * alm;
  float inEye = smoothstep(0.0, 0.15, alm) * smoothstep(lowL - 0.003, lowL + 0.003, e.y) * smoothstep(upL + 0.003, upL - 0.003, e.y);
  h += 0.016 * exp(-pow((e.y - upL - 0.01) / 0.009, 2.0)) * sat(alm * 2.5);
  h -= 0.012 * exp(-pow((e.y - upL - 0.028 - 0.01 * age) / 0.005, 2.0)) * sat(alm * 2.5);
  h -= 0.013 * exp(-pow((e.y - upL) / 0.0035, 2.0)) * sat(alm * 4.0);
  h -= 0.008 * exp(-pow((e.y - lowL) / 0.003, 2.0)) * sat(alm * 4.0);
  h += 0.006 * exp(-pow((e.y - lowL + 0.012) / 0.006, 2.0)) * sat(alm * 2.0);
  h -= 0.006 * inEye;
  h -= 0.008 * inEye * smoothstep(0.026, 0.018, length(e - vec2(-0.004, (upL + lowL) * 0.5)));
  h += 0.008 * age * g2(e, vec2(0.0, -0.045), vec2(0.06, 0.012));
  // nose
  float tipY = E - 0.27 * nl;
  float al = sat((E + 0.03 - p.y) / (E + 0.03 - tipY));
  float bw = (0.03 + 0.03 * al * al) * nw;
  float nr = smoothstep(E + 0.07, E, p.y) * smoothstep(tipY - 0.07, tipY - 0.02, p.y);
  h += (0.04 + 0.1 * al) * exp(-(p.x * p.x) / (bw * bw)) * nr;
  h += 0.055 * g2(p, vec2(0.0, tipY), vec2(0.045 * nw, 0.04));
  h += 0.04 * g2(q, vec2(0.058 * nw, tipY - 0.012), vec2(0.035 * nw, 0.03));
  h -= 0.018 * exp(-pow(seg(q, vec2(0.05 * nw, tipY + 0.022), vec2(0.088 * nw, tipY - 0.022)) / 0.006, 2.0));
  h -= 0.028 * g2(q, vec2(0.03 * nw, tipY - 0.036), vec2(0.016 * nw, 0.009));
  // mouth, chin, cheeks
  float mY = tipY - 0.145;
  float mw = 0.125 * W;
  float cur = smile * 0.035 * (q.x * q.x) / (mw * mw);
  float my = p.y - mY - cur;
  float mm = smoothstep(mw * 1.12, mw * 0.65, q.x);
  h += 0.028 * exp(-pow((my - 0.016) / 0.013, 2.0)) * mm;
  h += 0.034 * exp(-pow((my + 0.021) / 0.016, 2.0)) * mm;
  h -= 0.02 * exp(-pow(my / 0.0042, 2.0)) * smoothstep(mw * 1.18, mw * 0.55, q.x);
  h -= 0.008 * g2(q, vec2(mw * 1.1, mY + smile * 0.035 * 1.2), vec2(0.012, 0.012));
  h += 0.008 * exp(-pow((q.x - 0.016) / 0.006, 2.0)) * band(p.y, mY + 0.03, tipY - 0.05, 0.01);
  float chY = mY - 0.21 * J;
  h += 0.04 * g2(p, vec2(0.0, chY), vec2(0.1 * J, 0.065));
  h -= 0.014 * g2(p, vec2(0.0, mY - 0.085), vec2(0.075, 0.022));
  h += 0.035 * g2(q, vec2(0.32 * W, E - 0.11), vec2(0.1, 0.06));
  h -= 0.03 * age * g2(q, vec2(0.28 * W, E - 0.3), vec2(0.07, 0.1));
  float nlf = seg(q, vec2(0.085 * nw, tipY - 0.005), vec2(mw * 1.2, mY - 0.04));
  h -= 0.014 * (0.35 + age) * exp(-pow(nlf / 0.007, 2.0));
  float fh = band(p.y, E + 0.17, E + 0.36 + 0.1 * dome, 0.03) * smoothstep(0.34 * W, 0.12, q.x);
  h -= 0.005 * age * fh * (0.5 + 0.5 * sin(p.y * 80.0 + sin(p.x * 7.0 + seed) * 1.2));
  vec2 cf = q - vec2(eC.x + 0.12 * W, E);
  h -= 0.004 * age * exp(-dot(cf, cf) / 0.003) * (0.5 + 0.5 * sin(atan(cf.y, cf.x) * 14.0));

  // heat, as the head already wears it: a warm nose, cheeks and brow; the eyes and the mouth line cold
  float heat = 0.0;
  heat += 0.5 * max(g2(p, vec2(0.0, tipY), vec2(0.06 * nw, 0.06)), 0.8 * exp(-(p.x * p.x) / (bw * bw * 2.0)) * nr);
  heat += 0.35 * g2(q, vec2(0.3 * W, E - 0.2), vec2(0.12, 0.12));
  heat += 0.25 * g2(q, vec2(0.2 * W, E + 0.11), vec2(0.2, 0.05));
  heat -= 0.7 * inEye;
  heat -= 0.3 * g2(q, eC, vec2(0.09 * W, 0.05)) * (0.4 + 0.6 * open);
  heat -= 0.5 * exp(-pow(my / 0.02, 2.0)) * smoothstep(mw * 1.15, mw * 0.6, q.x);
  heat -= 0.15 * age * fh;
  // marks on the brow: paste and paint are cool, the urna warm
  if (mark > 0.5 && mark < 1.5) {
    float u = g2(p, vec2(0.0, E + 0.14), vec2(0.017));
    h += 0.016 * u;
    heat += 0.25 * u;
  } else if (mark > 1.5 && mark < 2.5) {
    float d = min(seg(q, vec2(0.032, E + 0.13), vec2(0.036, E + 0.42)), seg(q, vec2(0.0, E + 0.095), vec2(0.032, E + 0.13)));
    float tl = exp(-pow(d / 0.008, 2.0));
    float red = exp(-pow(seg(p, vec2(0.0, E + 0.13), vec2(0.0, E + 0.33)) / 0.006, 2.0));
    h += 0.003 * max(tl, red);
    heat += 0.25 * red - 0.35 * tl;
  } else if (mark > 2.5) {
    float tl = 0.0;
    for (int k = 0; k < 3; k++) tl = max(tl, exp(-pow((p.y - E - 0.19 - 0.05 * float(k)) / 0.009, 2.0)));
    tl *= smoothstep(0.32 * W, 0.26 * W, q.x);
    float dot1 = g2(p, vec2(0.0, E + 0.24), vec2(0.014));
    h += 0.003 * tl;
    heat += 0.25 * dot1 - 0.35 * tl;
  }
  if (paint > 0.5) {
    float pl = 0.0;
    for (int k = 0; k < 3; k++) {
      float o = 0.045 * float(k);
      pl = max(pl, exp(-pow(seg(q, vec2(0.17 * W, E - 0.1 - o), vec2(0.38 * W, E - 0.07 - o)) / 0.01, 2.0)));
    }
    pl = max(pl, exp(-pow(seg(p, vec2(0.0, E + 0.08), vec2(0.0, chY + 0.05)) / 0.006, 2.0)) * smoothstep(tipY + 0.02, tipY + 0.04, p.y));
    h += 0.003 * pl;
    heat -= 0.35 * pl;
  }
  lay(s, neck, 0.0, neckM, 0.0);
  lay(s, h, heat, headM, 0.0);
  // ears, with long lobes for the Buddha and the deities
  float earX = 0.6 * W + 0.01;
  vec2 ec = vec2(earX, E - 0.03 - 0.07 * lob);
  vec2 er = vec2(0.07, 0.15 + 0.1 * lob);
  float ear = ell(q, ec, er);
  float earH = 0.26 * pow(ear, 0.4) - 0.05 * ell(q, ec + vec2(0.006, 0.025 + 0.03 * lob), er * vec2(0.5, 0.55));
  earH -= 0.04 * lob * g2(q, ec - vec2(-0.005, er.y * 0.6), vec2(0.015, 0.03));
  lay(s, earH, -0.1, smoothstep(0.0, 0.05, ear), 0.0);
  if (ring > 0.5) {
    vec2 ep = vec2(earX - 0.005, ec.y - er.y - 0.035);
    float ee = ell(q, ep, vec2(0.03, 0.045));
    lay(s, 0.3 + 0.04 * ee, -0.55, smoothstep(0.0, 0.1, ee), 1.0);
  }

  // ---- eyebrows: the sage's fall at the ends
  float bx = (q.x - 0.07 * W) / (0.27 * W);
  float droop = smoothstep(0.5, 1.0, bush) * smoothstep(0.85, 1.6, bx);
  float byy = E + 0.115 + 0.03 * sin(clamp(bx, 0.0, 1.0) * 2.8) - 0.012 * bx - droop * (bx - 0.85) * 0.3;
  float bth = (0.013 + 0.014 * bush) * (1.0 - 0.45 * sat(bx));
  float bend = mix(1.12, 1.7, smoothstep(0.5, 1.0, bush) * step(0.9, bush));
  float brM = smoothstep(-0.05, 0.05, bx) * smoothstep(bend, bend - 0.15, bx) * smoothstep(bth, bth * 0.4, abs(p.y - byy));
  float bstr = noise(vec2(q.x * 90.0 + p.y * 40.0, p.y * 200.0 + seed));
  lay(s, h + 0.012 + 0.01 * bush + 0.006 * bstr, -0.15, brM, 0.0);

  // ---- moustache
  if (mo > 0.01) {
    float mx = q.x / (mw * (1.35 + 0.5 * mo));
    float mcy = mY + 0.04 - 0.07 * mx * mx * (0.6 + mo);
    float mth = (0.018 + 0.02 * mo) * (1.0 - 0.45 * sat(mx));
    float mM = smoothstep(1.08, 0.92, mx) * smoothstep(mth, mth * 0.55, abs(p.y - mcy)) * smoothstep(tipY - 0.03, tipY - 0.05, p.y);
    float str = noise(vec2((q.x - (p.y - mcy) * 1.5) * 110.0, p.y * 12.0 + seed));
    lay(s, h + 0.022 + 0.012 * mo + 0.01 * str, -0.25, mM, 1.0);
  }
  // ---- beard: from the sideburns down the cheeks, under the lip, hanging from the chin; some forked
  if (bl > 0.01) {
    float tx = sat((q.x - mw * 1.05) / (earX - 0.06 - mw * 1.05));
    float yTop = mix(mY - 0.045, E - 0.02, pow(tx, 0.8));
    float yBot = chY - 0.06 - 0.72 * bl;
    float len = max(0.05, chY - yBot);
    float below = sat((chY - p.y) / len);
    float wHang = (0.13 + 0.33 * bf) * (1.0 - 0.75 * pow(below, 1.6 - 0.8 * bf));
    float wB = max(jwW + 0.02 + 0.05 * bf, wHang);
    float bm = smoothstep(wB, wB - 0.06, q.x) * smoothstep(yTop + 0.03, yTop - 0.08, p.y) * smoothstep(yBot - 0.02, yBot + 0.05, p.y);
    float nh = 0.06 * sat((below - 0.5) * 2.0);
    bm *= 1.0 - fork * smoothstep(nh, nh - 0.015, q.x) * step(0.5, below);
    float under = max(h, 0.46 - 0.2 * below);
    float thick = ((0.05 + 0.05 * bf) * sqrt(sat(1.0 - pow(q.x / max(wB, 0.01), 2.0))) + 0.02) * smoothstep(yTop + 0.02, yTop - 0.12, p.y);
    float wave = sin(p.y * 9.0 + seed) * (0.3 + 0.7 * age);
    float str = noise(vec2((p.x + 0.05 * wave) * 70.0, p.y * 5.0 + seed));
    float locks = 0.5 + 0.5 * sin(p.x * 26.0 + sin(p.y * 6.0 + seed) * 2.0);
    lay(s, under + thick + 0.02 * str + 0.012 * locks, -0.32 + 0.12 * (1.0 - below) + 0.05 * str, bm, 1.0);
  }
  if (payot > 0.5) {
    float px = earX - 0.085 + 0.012 * sin(p.y * 38.0 + seed);
    float d = q.x - px;
    float prof = sat(1.0 - d * d / (0.034 * 0.034));
    float pm = smoothstep(0.034, 0.024, abs(d)) * band(p.y, -0.48, E + 0.06, 0.03);
    lay(s, max(h, 0.3) + 0.06 * sqrt(prof) + 0.012 * sin(p.y * 75.0 + d * 40.0), -0.3, pm, 1.0);
  }
  if (fbeard > 0.5) {
    float fy0 = chY + 0.02;
    float fb = sat((fy0 - p.y) / 0.36);
    float fw = 0.055 + 0.015 * fb;
    float fm = smoothstep(fw, fw - 0.01, q.x) * band(p.y, fy0 - 0.36, fy0, 0.01);
    float tube = sqrt(sat(1.0 - q.x * q.x / (fw * fw)));
    lay(s, 0.5 + 0.06 * fb + 0.04 * tube + 0.008 * sin(p.y * 110.0), -0.4, fm, 1.0);
  }

  // ---- hair
  float hl = E + 0.32 + 0.08 * dome + 0.1 * pow(q.x / (0.6 * W), 2.0);
  vec2 crown = vec2(0.0, skY + skR.y);
  if ((hair > 0.5 && hair < 1.5) || (hair > 3.5 && hair < 4.5)) {
    float wild = step(3.5, hair);
    float v = 0.08 + 0.1 * vol + 0.06 * wild;
    float capE = ell(p, vec2(0.0, skY), skR + vec2(v, v * 0.6));
    float capM = smoothstep(0.0, 0.05, capE) * smoothstep(hl - 0.04, hl + 0.09, p.y);
    float part = atan(p.x, p.y - crown.y - 0.05);
    float str = noise(vec2(part * 34.0 + seed, length(p - crown) * 5.0 + wild * sin(part * 5.0) * 2.0));
    float capH = 0.56 * pow(capE, 0.55) + 0.03 + 0.02 * str - 0.02 * exp(-pow(p.x / 0.012, 2.0)) * (1.0 - wild);
    lay(s, capH, -0.3 + 0.05 * str, capM, 1.0);
    // the falls: down both sides of the face to the shoulders
    float inner = max(fe - 0.05 - 0.02 * vol, 0.22 * W);
    float outer = fe + v + 0.1 + 0.25 * sat((E - p.y) / 1.0) * (0.5 + vol + wild);
    outer = max(outer, inner + 0.14 + 0.1 * vol);
    float bottom = -0.92 - 0.22 * vol + 0.07 * noise(vec2(q.x * 18.0, seed));
    float fm = smoothstep(inner - 0.01, inner + 0.02, q.x) * smoothstep(outer, outer - 0.03, q.x) * smoothstep(bottom, bottom + 0.06, p.y) * step(p.y, hl + 0.05);
    float ft = sat((q.x - inner) / max(outer - inner, 0.01));
    float wav = sin(p.y * 7.0 + seed) * (0.3 + 0.9 * wild);
    float str2 = noise(vec2(q.x * 40.0 + wav, p.y * 2.5 + seed));
    lay(s, 0.17 + 0.13 * sqrt(sin(ft * 3.1416)) + 0.02 * str2, -0.32 + 0.06 * str2, fm, 1.0);
  } else if (hair > 1.5 && hair < 2.5) {
    // the Buddha: snail-shell curls over the skull and the ushnisha
    float capE = ell(p, vec2(0.0, skY), skR + vec2(0.025, 0.02));
    float capM = smoothstep(0.0, 0.05, capE) * smoothstep(hl - 0.03, hl + 0.07, p.y);
    float us = ell(p, crown - vec2(0.0, 0.03), vec2(0.21, 0.17));
    float base = max(0.56 * pow(capE, 0.55), 0.38 * pow(us, 0.5));
    vec2 g = p / 0.052;
    g.x += 0.5 * mod(floor(g.y), 2.0);
    vec2 c = fract(g) - 0.5;
    float r = length(c);
    float curl = sqrt(sat(1.0 - r * r * 4.0)) * (0.8 + 0.2 * sin(atan(c.y, c.x) * 2.0 + r * 20.0 + hash(floor(g)) * 6.0));
    lay(s, base + 0.025 + 0.022 * curl, -0.25 + 0.08 * curl, max(capM, smoothstep(0.0, 0.05, us)), 1.0);
  } else if (hair > 2.5 && hair < 3.5) {
    // the sadhu: coiled locks in a bun on the crown, ropes down both sides
    vec2 bd = (p - crown - vec2(0.0, 0.05)) / vec2(0.34, 0.24);
    float bun = sqrt(sat(1.0 - dot(bd, bd)));
    float coil = 0.5 + 0.5 * sin(length(bd) * 26.0 + atan(bd.y, bd.x) * 2.0);
    float capE = ell(p, vec2(0.0, skY), skR + vec2(0.04, 0.03));
    float capM = smoothstep(0.0, 0.05, capE) * smoothstep(hl - 0.04, hl + 0.09, p.y);
    float up = noise(vec2(p.x * 40.0 / (0.3 + sat(p.y - hl)), seed));
    lay(s, 0.56 * pow(capE, 0.55) + 0.03 + 0.015 * up, -0.3, capM, 1.0);
    lay(s, 0.25 + 0.2 * bun + 0.03 * coil, -0.3 + 0.06 * coil, smoothstep(0.0, 0.08, bun), 1.0);
    float x0 = max(fe - 0.04, 0.24);
    float k = (q.x - x0) / 0.07;
    float id = floor(k);
    float f = fract(k) - 0.5;
    float ropes = sqrt(sat(1.0 - f * f * 4.4));
    float ybot = -0.85 + 0.25 * hash(vec2(id, seed));
    float dm = step(0.0, k) * step(k, 4.0) * smoothstep(ybot, ybot + 0.05, p.y) * smoothstep(hl + 0.05, hl - 0.05, p.y) * smoothstep(0.0, 0.15, ropes);
    lay(s, 0.2 + 0.06 * ropes + 0.01 * sin(p.y * 45.0 + id * 2.0) - 0.02 * id, -0.32, dm, 1.0);
  } else if (hair > 4.5 && hair < 5.5) {
    // the sage: a high bald dome, white hair above the ears, a small topknot with a pin
    float sm = smoothstep(fe - 0.08, fe - 0.04, q.x) * smoothstep(fe + 0.05, fe + 0.02, q.x) * band(p.y, E - 0.05, E + 0.25, 0.03);
    lay(s, max(h, 0.1) + 0.035 + 0.01 * noise(vec2(p.x * 20.0, p.y * 120.0)), -0.25, sm, 1.0);
    vec2 tk = crown + vec2(0.0, 0.02);
    float knot = ell(p, tk, vec2(0.1, 0.08));
    lay(s, 0.32 + 0.1 * pow(knot, 0.5) + 0.01 * sin(atan(p.y - tk.y, p.x) * 9.0), -0.28, smoothstep(0.0, 0.08, knot), 1.0);
    float pin = exp(-pow(seg(p, tk + vec2(-0.17, 0.01), tk + vec2(0.17, -0.01)) / 0.01, 2.0));
    lay(s, 0.45, -0.55, smoothstep(0.3, 0.6, pin), 1.0);
  } else if (hair > 5.5) {
    // short hair, or the friar's ring round a bald crown
    float tons = step(6.5, hair) < 0.5 ? 1.0 : 0.0;
    float capE = ell(p, vec2(0.0, skY), skR + vec2(0.02, 0.015));
    float capM = smoothstep(0.0, 0.05, capE) * smoothstep(hl - 0.03, hl + 0.07, p.y);
    capM *= 1.0 - tons * smoothstep(skY + skR.y * 0.5, skY + skR.y * 0.6, p.y);
    float str = noise(vec2(p.x * 70.0, p.y * 30.0 + seed));
    lay(s, 0.56 * pow(capE, 0.55) + 0.022 + 0.01 * str, -0.25 + 0.05 * str, capM, 1.0);
  }

  // ---- headwear
  float hb = E + 0.3; // where a hat sits on the brow
  if (hat > 0.5 && hat < 1.5) {
    // the dastar: layers crossing at the front in Vs, up to a peak
    float ylow = E + 0.22 + 0.12 * q.x;
    float tE = ell(p, vec2(0.0, skY + 0.3), vec2(0.7 * W, 0.62));
    float tm = smoothstep(0.0, 0.05, tE) * smoothstep(ylow - 0.01, ylow + 0.01, p.y);
    float t = (p.y - ylow) - 0.8 * q.x;
    float f = fract(t * 7.5);
    float fold = smoothstep(0.0, 0.85, f) - smoothstep(0.85, 1.0, f);
    lay(s, 0.66 * pow(tE, 0.5) + 0.035 * fold - 0.01 * exp(-pow(p.x / 0.01, 2.0)), -0.42 + 0.08 * fold, tm, 1.0);
  } else if (hat > 1.5 && hat < 2.5) {
    // the round turban, wrapped in bands, a cap showing at the top
    float ylow = E + 0.25 + 0.05 * q.x * q.x;
    float tE = ell(p, vec2(0.0, skY + 0.3), vec2(0.78 * W, 0.5));
    float tm = smoothstep(0.0, 0.05, tE) * smoothstep(ylow - 0.01, ylow + 0.01, p.y);
    float t = p.y + 0.5 * q.x;
    float f = fract(t * 9.0);
    float fold = smoothstep(0.0, 0.8, f) - smoothstep(0.8, 1.0, f);
    lay(s, 0.66 * pow(tE, 0.5) + 0.03 * fold, -0.42 + 0.07 * fold, tm, 1.0);
    float cap = ell(p, vec2(0.0, skY + 0.72), vec2(0.26, 0.12));
    lay(s, 0.6 + 0.08 * pow(cap, 0.5), -0.45, smoothstep(0.0, 0.08, cap), 1.0);
  } else if (hat > 2.5 && hat < 3.5) {
    // the kippah
    float capE = ell(p, vec2(0.0, skY), skR + vec2(0.015, 0.012));
    float km = smoothstep(0.0, 0.05, capE) * smoothstep(crown.y - 0.2, crown.y - 0.17, p.y);
    lay(s, 0.56 * pow(capE, 0.55) + 0.04, -0.42, km, 1.0);
  } else if (hat > 3.5 && hat < 4.5) {
    // the broad-brimmed hat
    float by = E + 0.36 + 0.05 * dome - 0.05 * p.x * p.x;
    float brimM = smoothstep(0.98, 0.94, q.x) * smoothstep(0.05, 0.035, abs(p.y - by));
    lay(s, 0.72 - 0.25 * q.x * q.x + 0.1 * (p.y - by), -0.5, brimM, 1.0);
    float cw = 0.56 * W;
    vec2 cb = vec2(q.x / cw, (p.y - by) / 0.55);
    float topE = 1.0 - 0.08 * exp(-cb.x * cb.x / 0.1) - 0.15 * pow(cb.x, 6.0);
    float cm = smoothstep(1.0, 0.96, cb.x) * smoothstep(0.0, 0.05, cb.y) * smoothstep(topE, topE - 0.04, cb.y);
    float hbd = band(cb.y, 0.04, 0.2, 0.01);
    lay(s, 0.5 + 0.12 * sqrt(sat(1.0 - cb.x * cb.x)) + 0.012 * hbd, -0.5 + 0.06 * hbd, cm, 1.0);
  } else if (hat > 4.5 && hat < 5.5) {
    // the crown: a jewelled band, tiers narrowing upward with scalloped edges, a peacock feather
    float bandM = smoothstep(0.62 * W, 0.58 * W, q.x) * band(p.y, hb, hb + 0.09, 0.008);
    vec2 jc = vec2(mod(p.x + 0.04, 0.08) - 0.04, p.y - hb - 0.045);
    float jewel = sqrt(sat(1.0 - dot(jc, jc) / 0.0006));
    lay(s, max(skH, 0.45) + 0.06 + 0.02 * jewel, -0.55 + 0.12 * jewel, bandM, 1.0);
    for (int k = 0; k < 4; k++) {
      float y0 = hb + 0.09 + float(k) * 0.19;
      float hw0 = (0.56 - 0.11 * float(k)) * W;
      float tt = sat((p.y - y0) / 0.19);
      float hw = hw0 * (1.0 - 0.25 * tt);
      float top = y0 + 0.19 + 0.035 * abs(sin(p.x * 26.0));
      float tm = smoothstep(hw, hw - 0.012, q.x) * step(y0, p.y) * smoothstep(top, top - 0.012, p.y);
      vec2 jd = vec2(p.x, p.y - y0 - 0.1);
      float jw2 = sqrt(sat(1.0 - dot(jd, jd) / 0.0012));
      lay(s, 0.6 - 0.02 * float(k) + 0.06 * sqrt(sat(1.0 - pow(q.x / hw0, 2.0))) + 0.025 * jw2 + 0.006 * sin(p.x * 90.0), -0.55 + 0.12 * jw2, tm, 1.0);
    }
    float fin = ell(p, vec2(0.0, hb + 0.09 + 0.76 + 0.06), vec2(0.04, 0.08));
    lay(s, 0.62 + 0.04 * fin, -0.55, smoothstep(0.0, 0.1, fin), 1.0);
    vec2 fp = p - vec2(0.24, hb + 0.78);
    vec2 fr = vec2(fp.x * 0.94 + fp.y * 0.34, -fp.x * 0.34 + fp.y * 0.94);
    float fe2 = ell(fr, vec2(0.0), vec2(0.07, 0.2));
    float eye = smoothstep(0.035, 0.025, length(fr - vec2(0.0, 0.08)));
    lay(s, 0.55 + 0.03 * fe2 + 0.02 * eye + 0.006 * sin(fr.x * 200.0), -0.45 + 0.2 * eye, smoothstep(0.0, 0.1, fe2), 1.0);
  } else if (hat > 5.5 && hat < 6.5) {
    // the nemes: striped headcloth, lappets over the shoulders, the cobra on the brow
    float nE = ell(p, vec2(0.0, skY + 0.06), skR + vec2(0.1, 0.06));
    float nm = smoothstep(0.0, 0.05, nE) * smoothstep(hb - 0.01, hb + 0.01, p.y);
    float rays = smoothstep(0.3, 0.6, abs(fract(atan(p.x, p.y - hb + 0.3) * 4.5) - 0.5) * 2.0);
    lay(s, 0.6 * pow(nE, 0.5) + 0.04 + 0.008 * rays, -0.42 + 0.1 * rays, nm, 1.0);
    float lx0 = max(fe - 0.02, 0.3 * W);
    float t = sat((hb - p.y) / 1.1);
    float lx1 = 0.7 * W + 0.12 + 0.18 * t;
    float lm = step(p.y, hb + 0.02) * smoothstep(lx0 - 0.01, lx0 + 0.01, q.x) * smoothstep(lx1, lx1 - 0.02, q.x) * smoothstep(-0.97, -0.92, p.y + 0.15 * (q.x - lx0));
    float stripes = smoothstep(0.3, 0.6, abs(fract(p.y * 13.0) - 0.5) * 2.0);
    lay(s, 0.3 + 0.08 * sin(sat((q.x - lx0) / max(lx1 - lx0, 0.01)) * 3.1416) + 0.008 * stripes, -0.42 + 0.1 * stripes, lm, 1.0);
    float bandN = smoothstep(fe + 0.04, fe, q.x) * band(p.y, hb - 0.03, hb + 0.03, 0.006);
    lay(s, max(h, skH) + 0.04, -0.5, bandN, 1.0);
    float hood = ell(p, vec2(0.0, hb + 0.11), vec2(0.04, 0.06));
    float body = exp(-pow(seg(p, vec2(0.0, hb - 0.02), vec2(0.0, hb + 0.08)) / 0.016, 2.0));
    lay(s, 0.68 + 0.04 * hood, -0.55, max(smoothstep(0.0, 0.1, hood), smoothstep(0.3, 0.6, body)), 1.0);
  } else if (hat > 6.5 && hat < 7.5) {
    // the hood: a heavy cowl framing the face, a rolled rim, folds falling outward
    float oE = ell(p, vec2(0.0, 0.05), vec2(0.98, 1.2));
    vec2 oD = (p - vec2(0.0, -0.02)) / vec2(0.55 * W + 0.02, 0.76 + 0.1 * dome);
    float od = length(oD);
    float hm = smoothstep(0.0, 0.04, oE) * smoothstep(0.96, 1.04, od);
    float rim = exp(-pow((od - 1.12) / 0.1, 2.0));
    float ang = atan(oD.x, oD.y);
    float folds = 0.5 + 0.5 * sin(ang * 9.0 + fbm(p * 3.0 + seed) * 3.0);
    lay(s, 0.25 + 0.2 * rim + 0.06 * pow(oE, 0.5) + 0.03 * folds * (1.0 - rim), -0.45 + 0.15 * exp(-pow((od - 1.0) / 0.08, 2.0)) + 0.05 * folds, hm, 1.0);
  } else if (hat > 7.5 && hat < 8.5) {
    // the mitre: a pointed arch with a band down the middle and a circlet, split at the top
    float yy = (p.y - hb) / 0.85;
    float mwid = 0.58 * W * (1.0 - pow(sat(yy), 2.2));
    float mm2 = smoothstep(mwid, mwid - 0.015, q.x) * smoothstep(-0.02, 0.0, yy) * step(yy, 1.0);
    float hM = 0.58 + 0.1 * sqrt(sat(1.0 - pow(q.x / 0.58, 2.0)));
    hM += 0.014 * exp(-pow(p.x / 0.045, 4.0)) + 0.014 * band(yy, 0.0, 0.13, 0.01);
    hM -= 0.01 * exp(-pow(p.x / 0.004, 2.0)) * step(0.55, yy);
    lay(s, hM, -0.45, mm2, 1.0);
  } else if (hat > 8.5 && hat < 9.5) {
    // the kamilavka, its veil falling behind to the shoulders
    float kw = (0.58 + 0.05 * sat((p.y - hb) / 0.6)) * W;
    float km = smoothstep(kw, kw - 0.015, q.x) * band(p.y, hb, hb + 0.6, 0.01);
    float cyl = sqrt(sat(1.0 - pow(q.x / kw, 2.0)));
    lay(s, 0.5 + 0.13 * cyl + 0.02 * band(p.y, hb + 0.56, hb + 0.62, 0.01), -0.5, km, 1.0);
    float vm = band(q.x, kw * 0.8, kw + 0.22 + 0.12 * sat((hb - p.y) / 1.2), 0.02) * band(p.y, -1.1, hb + 0.6, 0.02);
    lay(s, 0.15 + 0.03 * sin(q.x * 40.0), -0.5, vm, 1.0);
  } else if (hat > 9.5 && hat < 10.5) {
    // the sikke: a tall felt hat
    float sy = (p.y - hb) / 0.95;
    float swd = (0.5 - 0.08 * sat(sy)) * W;
    float top = 1.0 - 0.12 * (1.0 - sqrt(sat(1.0 - pow(q.x / swd, 2.0))));
    float sm2 = smoothstep(swd, swd - 0.015, q.x) * smoothstep(-0.02, 0.0, sy) * smoothstep(top, top - 0.02, sy);
    lay(s, 0.5 + 0.12 * sqrt(sat(1.0 - pow(q.x / swd, 2.0))) + 0.006 * fbm(p * 8.0 + seed), -0.45, sm2, 1.0);
  } else if (hat > 10.5 && hat < 11.5) {
    // the pandita hat: a pointed crest with a fringe, flaps down the sides
    float ly = (p.y - hb) / 0.95;
    float lw = 0.62 * W * (1.0 - pow(sat(ly), 1.5));
    float lm = smoothstep(lw, lw - 0.015, q.x) * smoothstep(-0.02, 0.0, ly) * step(ly, 1.0);
    float fringe = 0.5 + 0.5 * sin(p.x * 110.0 / (0.4 + 0.6 * (1.0 - sat(ly))));
    lay(s, 0.56 + 0.1 * sqrt(sat(1.0 - pow(q.x / 0.62, 2.0))) + 0.012 * fringe, -0.4 + 0.06 * fringe, lm, 1.0);
    float fx0 = max(fe - 0.03, 0.3);
    float fm = band(q.x, fx0, fx0 + 0.16, 0.01) * band(p.y, E - 0.45, hb + 0.05, 0.02);
    lay(s, 0.3 + 0.03 * sin((q.x - fx0) / 0.16 * 3.1416), -0.4, fm, 1.0);
  } else if (hat > 11.5 && hat < 12.5) {
    // feathers fanned behind the head, on a beaded band
    float bm = smoothstep(0.62 * W, 0.58 * W, q.x) * band(p.y, hb, hb + 0.07, 0.006);
    vec2 bc = vec2(mod(p.x, 0.06) - 0.03, p.y - hb - 0.035);
    float bead = sqrt(sat(1.0 - dot(bc, bc) / 0.0005));
    lay(s, max(skH, 0.45) + 0.05 + 0.015 * bead, -0.4 - 0.1 * bead, bm, 1.0);
    vec2 o = vec2(0.0, hb - 0.25);
    for (int i = 0; i < 13; i++) {
      float a = (float(i) / 12.0 - 0.5) * 2.6;
      vec2 dir = vec2(sin(a), cos(a));
      vec2 rel = p - o;
      float along = dot(rel, dir);
      float across = dot(rel, vec2(dir.y, -dir.x));
      float L1 = 1.25 - 0.15 * abs(a);
      float u = (along - 0.55) / (L1 - 0.55);
      float fw = 0.075 * pow(sin(sat(u) * 3.1416), 0.6) + 0.01;
      float fm = step(0.0, u) * step(u, 1.0) * smoothstep(fw, fw - 0.01, abs(across));
      float quill = exp(-pow(across / 0.006, 2.0));
      float barbs = 0.5 + 0.5 * sin(abs(across) * 160.0 - along * 120.0);
      lay(s, 0.12 + 0.02 * float(i - (i / 2) * 2) + 0.03 * quill + 0.008 * barbs + 0.02 * (1.0 - abs(a)), -0.45 + 0.08 * (1.0 - u), fm, 1.0);
    }
  } else if (hat > 12.5) {
    // the kufi: a low round cap with fine embroidery
    vec2 kb = vec2(q.x / (0.58 * W), (p.y - hl + 0.04) / (crown.y + 0.06 - hl + 0.04));
    float km = smoothstep(1.0, 0.96, kb.x) * smoothstep(0.0, 0.04, kb.y) * smoothstep(1.0 - 0.1 * pow(kb.x, 4.0), 0.96 - 0.1 * pow(kb.x, 4.0), kb.y);
    float emb = 0.5 + 0.5 * sin(p.x * 120.0) * sin(p.y * 120.0);
    lay(s, max(skH + 0.04, 0.34 * sqrt(sat(1.0 - kb.x * kb.x))) + 0.005 * emb + 0.012 * band(kb.y, 0.0, 0.15, 0.01), -0.42 + 0.04 * emb, km, 1.0);
  }
  s.a = max(headH, neck * neckM);
  return s;
}

void main() {
  vec4 c = face(vec2(vUv.x * 2.0 - 1.0, (vUv.y * 2.0 - 1.0) * 1.25));
  // relief over the plain head, heat offset, hair or cloth (1) or skin (0)
  gl_FragColor = vec4(clamp(c.r - c.a, -0.1, 0.16), c.g, c.b, 1.0);
}`;

// a soft Gaussian, one direction at a time: the faces are seen through a thermal camera, never sharp
const BLUR_FS = /* glsl */ `
uniform sampler2D uSrc;
uniform vec2 uDir;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(uSrc, vUv) * 0.19648255;
  c += (texture2D(uSrc, vUv + uDir * 1.41176471) + texture2D(uSrc, vUv - uDir * 1.41176471)) * 0.29690696;
  c += (texture2D(uSrc, vUv + uDir * 3.29411765) + texture2D(uSrc, vUv - uDir * 3.29411765)) * 0.09447040;
  c += (texture2D(uSrc, vUv + uDir * 5.17647059) + texture2D(uSrc, vUv - uDir * 5.17647059)) * 0.01038136;
  gl_FragColor = c;
}`;

// for the head's own material: where a point of the head (bind pose, metres) falls on the baked face, the
// face there (mid-morph), the seam of the morph, and the head's normal bent by the relief
export const FACE_GLSL = /* glsl */ `
uniform sampler2D uFaceA, uFaceB;
uniform float uFaceM, uFaceT, uRelief;
vec2 faceUv(vec3 b) {
  vec2 p = vec2(b.x / 0.147, 0.1 + (b.y - 1.668) / 0.166);
  return vec2(p.x * 0.5 + 0.5, p.y / 2.5 + 0.5);
}
float faceY(vec2 uv) { return uv.y + 0.035 * sin(uv.x * 11.0 + uFaceT * 0.7) + 0.02 * sin(uv.x * 27.0 - uFaceT * 1.3); }
vec4 faceAt(vec2 uv) {
  float fr = mix(-0.15, 1.15, uFaceM);
  return mix(texture2D(uFaceA, uv), texture2D(uFaceB, uv), smoothstep(fr + 0.07, fr - 0.07, faceY(uv)));
}
float faceSeam(vec2 uv) {
  float fr = mix(-0.15, 1.15, uFaceM);
  return exp(-pow((faceY(uv) - fr) / 0.035, 2.0)) * step(0.001, uFaceM) * step(uFaceM, 0.999);
}
vec3 faceNormal(vec3 n, vec2 uv, float h, vec3 pos, float amt) {
  vec2 dH = vec2(faceAt(uv + dFdx(uv)).r - h, faceAt(uv + dFdy(uv)).r - h) * uRelief * amt;
  vec3 sx = dFdx(pos);
  vec3 sy = dFdy(pos);
  vec3 r1 = cross(sy, n);
  vec3 r2 = cross(n, sx);
  float det = dot(sx, r1);
  return normalize(abs(det) * n - sign(det) * (dH.x * r1 + dH.y * r2));
}`;

export function createFaces(THREE, renderer, { width = 320, height = 400, blur = 2.4, start } = {}) {
  const { params, names } = makeFaces();
  const opts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
  const rt = [new THREE.WebGLRenderTarget(width, height, opts), new THREE.WebGLRenderTarget(width, height, opts)];
  const raw = new THREE.WebGLRenderTarget(width, height, opts);
  const tmp = new THREE.WebGLRenderTarget(width, height, opts);
  const bakeU = { uP: { value: new Float32Array(NP) } };
  const bakeMat = new THREE.ShaderMaterial({ vertexShader: BAKE_VS, fragmentShader: BAKE_FS, uniforms: bakeU, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const bakeScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bakeMat);
  quad.frustumCulled = false;
  bakeScene.add(quad);
  const bakeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const blurU = { uSrc: { value: null }, uDir: { value: new THREE.Vector2() } };
  const blurMat = new THREE.ShaderMaterial({ vertexShader: BAKE_VS, fragmentShader: BLUR_FS, uniforms: blurU, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  // the head's material reads these (with FACE_GLSL)
  const uniforms = { uFaceA: { value: rt[0].texture }, uFaceB: { value: rt[1].texture }, uFaceM: { value: 0 }, uFaceT: { value: 0 }, uRelief: { value: 0.9 } };

  // draw a face, then soften it across and down
  function bake(target, i) {
    bakeU.uP.value.set(params.subarray(i * NP, i * NP + NP));
    const prev = renderer.getRenderTarget();
    quad.material = bakeMat;
    renderer.setRenderTarget(raw);
    renderer.render(bakeScene, bakeCam);
    quad.material = blurMat;
    blurU.uSrc.value = raw.texture;
    blurU.uDir.value.set(blur / width, 0);
    renderer.setRenderTarget(tmp);
    renderer.render(bakeScene, bakeCam);
    blurU.uSrc.value = tmp.texture;
    blurU.uDir.value.set(0, blur / height);
    renderer.setRenderTarget(target);
    renderer.render(bakeScene, bakeCam);
    renderer.setRenderTarget(prev);
  }

  let at = start ?? Math.floor(Math.random() * FACE_COUNT);
  let cur = 0;
  let m = 0;
  let rate = 0;
  bake(rt[0], at);
  bake(rt[1], (at + 1) % FACE_COUNT);

  return {
    uniforms,
    names,
    get index() {
      return at;
    },
    // read back a baked texel (for checking)
    probe(x, y, which = 0) {
      const buf = new Uint16Array(4);
      renderer.readRenderTargetPixels(rt[which], x, y, 1, 1, buf);
      return Array.from(buf, (v) => +THREE.DataUtils.fromHalfFloat(v).toFixed(3));
    },
    // begin the morph to the next face, taking this many seconds
    start(seconds) {
      if (rate > 0) return false;
      rate = 1 / Math.max(0.2, seconds);
      return true;
    },
    // jump straight to a face (for checking them)
    show(i) {
      at = ((i % FACE_COUNT) + FACE_COUNT) % FACE_COUNT;
      m = 0;
      rate = 0;
      bake(rt[cur], at);
      bake(rt[1 - cur], (at + 1) % FACE_COUNT);
    },
    update(sec, t = 0) {
      if (rate > 0) {
        m += sec * rate;
        if (m >= 1) {
          m = 0;
          rate = 0;
          cur = 1 - cur;
          at = (at + 1) % FACE_COUNT;
          bake(rt[1 - cur], (at + 1) % FACE_COUNT);
        }
      }
      uniforms.uFaceA.value = rt[cur].texture;
      uniforms.uFaceB.value = rt[1 - cur].texture;
      uniforms.uFaceM.value = m * m * (3 - 2 * m);
      uniforms.uFaceT.value = t;
    },
    dispose() {
      [...rt, raw, tmp].forEach((r) => r.dispose());
      bakeMat.dispose();
      blurMat.dispose();
      quad.geometry.dispose();
    },
  };
}
