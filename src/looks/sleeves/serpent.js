// Specimen's living matter: one tiny cell that divides, and divides again, into a ball of cells; more swim in
// from the dark and join it; the ball draws out into a body, and by the end it is a feathered serpent (horns,
// whiskers, a mane, wings of long cells), every part of it a living cell, swimming through the water.
// All of it follows the track's progress, so any moment can be reached directly. Cells are glass, as under a
// darkfield microscope: a thin pale rim, grainy insides, no glow.
// A division goes as a real one does: the cell rounds up and its nucleus dissolves, the chromosomes line up
// across the middle and part, the cell draws out long, a furrow closes round its waist, the last thread lets
// go, and the two settle against each other. The volume never changes, each daughter keeps its mother's
// insides and only slowly becomes itself, and no two cells keep quite the same time.
// The whole growth of the ball is worked out once, beforehand, and played back between its moments, so it is
// the same at any frame rate.
const DIVIDE = [0.036, 0.086, 0.13, 0.17, 0.207, 0.243, 0.278, 0.312, 0.345]; // when the 1, 2, 4... cells begin to divide
const LASTS = [0.045, 0.039, 0.034, 0.031, 0.028, 0.026, 0.025, 0.024, 0.024]; // how long each takes
const LOOSE = DIVIDE.map((d, i) => Math.max(0, (DIVIDE[i + 1] || d + 0.034) - d - LASTS[i])); // how far they fall out of step
const BORN = 1 << DIVIDE.length; // 512 come from the first; the rest swim in
const TAU = Math.PI * 2;
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const smoother = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10); };
const apart = (f) => 2 * smoother(0.14, 0.88, f); // how far two daughters' middles are, in radii, f through the division
const shrink = (d) => Math.cbrt(4 / 3 / (8 / 3 - ((4 + d) * (2 - d) * (2 - d)) / 12)); // their radius, so the volume of both stays the mother's
const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

// the serpent, seen from above: each cell's place on it. u runs along the spine (0 the brow, 1 the tail's
// end), x across it, z toward us, all in screen units; ahead is how far before the brow it lies
const LONG = 2.05;
const girth = (u) => (0.03 + 0.03 * smooth(0.03, 0.26, u)) * (1 - 0.93 * smooth(0.36, 1, u)) + 0.004;
function anatomy() {
  const out = [];
  const add = (o) => out.push({ u: 0, x: 0, z: 0, ahead: 0, r: 0.02, long: 1, turn: 0, tint: 0, kind: 0, part: 0, k: 0, ...o });
  // the body: rings of cells, each ring set between the cells of the last
  const RINGS = 96, ROUND = 7;
  for (let j = 0; j < RINGS; j += 1) for (let i = 0; i < ROUND; i += 1) {
    const u = 0.015 + 0.97 * (j / RINGS) ** 1.06, a = ((i + (j % 2) * 0.5) / ROUND) * TAU, g = girth(u);
    add({ u, x: Math.sin(a) * g, z: Math.cos(a) * g, r: Math.max(0.0098, g * 0.46), tint: 0.5 + 0.5 * Math.cos(a), part: 0, long: 1.12 + 0.5 * smooth(0.6, 0.9, u) });
  }
  // the head: a brow, a long muzzle, two cheeks
  for (let i = 0; i < 74; i += 1) {
    const f = (i + 0.5) / 74, along = f * 0.15, a = i * 2.39996;
    const wide = 0.05 * (1 - smooth(0.25, 1, f) * 0.55) * Math.sqrt(1 - Math.max(0, f - 0.86) / 0.15) + 0.004;
    add({ ahead: along - 0.012, x: Math.sin(a) * wide, z: Math.cos(a) * wide * 0.7 + 0.012, r: 0.0165 - 0.006 * f, tint: 0.75, part: 1 });
  }
  for (const s of [-1, 1]) {
    add({ ahead: 0.042, x: s * 0.034, z: 0.075, r: 0.0125, kind: 2, part: 2, turn: s * 0.35 }); // the eyes
    for (let i = 0; i < 3; i += 1) add({ ahead: 0.03 + i * 0.013, x: s * (0.05 - i * 0.003), z: 0.06, r: 0.009, tint: 1, part: 1 }); // their lids
    // horns: a long one sweeping back with two tines
    for (let i = 0; i < 13; i += 1) { const f = i / 12; add({ ahead: -0.005 - 0.17 * f, x: s * (0.03 + 0.085 * f ** 0.8 + 0.02 * Math.sin(f * 5)), z: 0.08, r: 0.011 * (1 - 0.65 * f), tint: 1, part: 3, k: f, long: 1.3, turn: s * -0.45 }); }
    for (let n = 0; n < 2; n += 1) for (let i = 1; i < 5; i += 1) { const f = i / 5; add({ ahead: -0.055 - 0.055 * n - 0.018 * f, x: s * (0.062 + 0.032 * n + 0.045 * f), z: 0.085, r: 0.0075 * (1 - 0.5 * f), tint: 1, part: 3, k: 0.4 + f * 0.4, long: 1.3, turn: s * -1.1 }); }
    // whiskers, trailing from the muzzle
    for (let i = 0; i < 22; i += 1) add({ ahead: 0.125, x: s * 0.02, z: 0.05, r: 0.0055 * (1 - 0.6 * (i / 22)), tint: 1, part: 4, k: (i + 1) / 22, side: s, long: 1.5 });
    // the mane: long cells round the neck, two rows
    for (let i = 0; i < 26; i += 1) { const f = i / 26, row = i % 2; add({ u: 0.012 + 0.1 * f, x: s * (0.035 + 0.012 * row), z: 0.03 - 0.03 * row, r: 0.0085, long: 4.4 - 1.4 * f + row, turn: s * (0.55 + 0.35 * row), tint: 0.9, part: 5, k: f, side: s, kind: 1 }); }
    // the wings: long feathers fanned from the shoulder, each a chain of cells, coverts over their roots
    for (let q = 0; q < 13; q += 1) for (let i = 0; i < 7; i += 1) { const f = (i + 0.5) / 7; add({ u: 0.17, x: 0, z: 0.05 + 0.002 * (11 - q), r: 0.0125 * (1 - 0.35 * f) * (1 - 0.03 * q), long: 3.6, tint: 0.25 + 0.6 * f, part: 6, k: f, q: q / 12, side: s, kind: 1 }); }
    // feathers along the flanks
    for (let i = 0; i < 40; i += 1) { const f = i / 40, u = 0.26 + 0.66 * f; add({ u, x: s * girth(u) * 0.95, z: -0.012, r: 0.0068 * (1 - 0.45 * f), long: 3.9, turn: s * 0.62, tint: 0.6, part: 5, k: 0.3 + 0.7 * f, side: s, kind: 1 }); }
  }
  // the tail's plume
  for (let q = 0; q < 7; q += 1) for (let i = 0; i < 6; i += 1) { const f = (i + 0.5) / 6; add({ u: 0.985, z: 0, r: 0.0095 * (1 - 0.3 * f), long: 3.8, tint: 0.4 + 0.6 * f, part: 7, k: f, q: q / 6 - 0.5, kind: 1 }); }
  return out;
}
const BODY = anatomy();
export const CELLS = BODY.length;
// which cell takes which place: the first-born go to the spine, the late comers to the feathers
const DELAY = BODY.map((c, i) => (c.part === 0 ? 0.42 + 0.13 * c.u : c.part <= 2 ? 0.45 : c.part === 3 ? 0.56 : c.part === 4 ? 0.6 : c.part === 6 ? 0.58 + 0.07 * c.k : 0.55 + 0.06 * c.k) + 0.03 * rnd(i, 8));

const VS = /* glsl */ `
attribute vec4 aAt, aIs, aBro, aHow;
uniform vec2 uRes;
uniform float uZoom;
varying vec2 vQ;
varying vec4 vIs, vBro, vHow;
void main() {
  vIs = aIs; vBro = aBro; vHow = aHow;
  float reach = 1.3;
  vQ = position.xy * 2.0 * reach; // in the cell's own radii
  float c = cos(aHow.x), s = sin(aHow.x);
  vec2 q = vec2(vQ.x * aHow.y, vQ.y) * aAt.w;
  vec2 p = (aAt.xy + vec2(c * q.x - s * q.y, s * q.x + c * q.y)) * uZoom;
  gl_Position = vec4(p * 2.0 * min(uRes.x, uRes.y) / uRes, 0.0, 1.0);
}`;
const fsFor = (prelude) => `${prelude.replace("varying vec2 vUv;", "")}
varying vec2 vQ;
varying vec4 vIs, vBro, vHow; // is: seed, tint, kind (0 round to 1 a barb; 2 to 3 an eye), how solid; bro: the twin it is parting from, how far through, the axis; how: heading, length, light, open
vec2 lens(vec2 q, float r) { float l = length(q); return vec2(l - r, l); }
void main() {
  vec2 q = vQ;
  float seed = vIs.x, kind = vIs.z;
  float l = length(q);
  vec2 dir = q / max(l, 1e-3);
  float barb = kind < 1.5 ? kind : 0.0, eyed = max(0.0, kind - 2.0), f = vBro.z;
  float calm = f > 0.0 ? smoothstep(0.0, 0.12, f) * smoothstep(1.0, 0.9, f) : 0.0; // it rounds up to divide
  float wob = 0.12 * (sin(dir.x * 1.9 + dir.y * 1.1 + uT * 0.4 + seed * 5.0) * 0.22 + sin(dir.y * 2.7 - dir.x * 1.6 - uT * 0.31 + seed * 9.0) * 0.16) * (1.0 - 0.75 * max(barb, eyed)) * (1.0 - calm);
  float d = l - 1.0 + wob, h = -9.0;
  if (barb > 0.0) { // a long cell: pointed at its far end, like a feather's barb
    float w = sqrt(max(0.0, 1.0 - q.x * q.x)) * (0.72 - 0.38 * q.x);
    d = mix(d, (abs(q.y) - w) * 0.8, barb);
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
  float w0 = 0.2 * sin(s.x * 2.3 + 1.7 * sin(s.y * 1.9 + uT * 0.1)) + 0.15 * sin(s.y * 3.1 - s.x * 1.3 + uT * 0.13);
  float a = noise3(vec3(s * 2.2 + w0 * 2.0, uT * 0.1));
  float fold = pow(1.0 - abs(2.0 * a - 1.0), 5.0);
  float big = smoothstep(0.012, 0.004, px * 0.1);      // only as much detail as the pixels can hold
  float grain = big > 0.0 ? noise2(s0 * 17.0 + seed * 9.0) * 0.6 + noise2(s0 * 37.0 + seed * 9.0) * 0.4 : 0.5;
  vec3 back = vec3(0.24, 0.5, 0.44), belly = vec3(0.7, 0.52, 0.28), pale = vec3(0.66, 0.74, 0.6);
  vec3 tint = vIs.y < 0.5 ? mix(belly, back, vIs.y * 2.0) : mix(back, pale, vIs.y * 2.0 - 1.0);
  tint *= 1.0 + 0.15 * sin(seed * 3.1);
  vec3 n = vec3(s0, sqrt(max(0.0, 1.0 - min(dot(s0, s0), 1.0))));
  float lit = 0.62 + 0.38 * dot(normalize(n + 0.001), normalize(vec3(-0.5, 0.65, 0.55)));
  float rim = exp(-deep * deep / 0.012);
  vec3 col = tint * (0.15 + 0.2 * fold + 0.13 * grain * big + 0.05 * (1.0 - deep)) * lit;
  vec2 nq = q - 0.22 * vec2(cos(seed * 5.0), sin(seed * 5.0));
  float nd = length(nq) - 0.3;
  float whole = f > 0.0 ? smoothstep(0.16, 0.02, f) + smoothstep(0.7, 0.98, f) : 1.0; // the nucleus dissolves, and forms again in each
  col += (1.0 - max(barb, eyed)) * whole * tint * (smoothstep(0.1, -0.12, nd) * 0.1 + exp(-nd * nd / 0.0035) * 0.13);
  if (f > 0.0) { // the chromosomes: a plate across the middle that parts in two
    vec2 ax = vec2(cos(vBro.w), sin(vBro.w));
    float k = smoothstep(0.24, 0.72, f), across = dot(q, vec2(-ax.y, ax.x));
    float at = h + k * 0.5 * length(vBro.xy) + 0.12 * k * (1.0 - k) - 0.25 * across * across * k;
    float plate = exp(-at * at / (0.004 + 0.02 * smoothstep(0.6, 0.95, f))) * exp(-across * across / 0.07);
    col += tint * plate * (0.7 + 0.5 * grain) * 0.42 * smoothstep(0.05, 0.22, f) * smoothstep(0.96, 0.66, f);
  }
  col += tint * rim * 0.38 * lit;
  if (barb > 0.0) col += barb * tint * exp(-q.y * q.y / 0.006) * 0.16 * smoothstep(1.0, 0.2, q.x); // the barb's quill
  float solid = vIs.w;
  if (eyed > 0.0) { // an eye: amber, a slit that narrows and widens
    float open = vHow.w;
    float lid = abs(q.y) - 0.92 * open * sqrt(max(0.0, 1.0 - q.x * q.x));
    float ir = noise2(vec2(atan(q.y, q.x) * 5.0, l * 3.0 + seed));
    vec3 iris = mix(vec3(0.95, 0.5, 0.08), vec3(0.5, 0.72, 0.16), smoothstep(0.35, 0.85, l)) * (0.45 + 0.6 * ir);
    float slit = smoothstep(0.05, -0.03, abs(q.y) - 0.2 * sqrt(max(0.0, 1.0 - q.x * q.x)));
    vec3 eye = mix(iris, vec3(0.006), slit) + vec3(0.8) * smoothstep(0.16, 0.08, length(q - vec2(0.3, 0.32)));
    col = mix(col, eye * 0.85, smoothstep(0.06, -0.06, lid) * smoothstep(0.0, 0.08, open) * eyed);
    solid = mix(solid, 1.0, eyed);
  }
  col *= vHow.z * 1.2;
  float al = cov * mix(solid * 0.72, 1.0, rim * 0.4) ;
  gl_FragColor = vec4(col * cov, al);
}`;

export function buildSerpent(THREE, scene, U, prelude) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const attr = (name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CELLS * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(name, a); return a; };
  const at = attr("aAt"), is = attr("aIs"), bro = attr("aBro"), how = attr("aHow");
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: fsFor(prelude), uniforms: U, depthTest: false, depthWrite: false, toneMapped: false, transparent: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // the light is already weighed by its own coverage
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  scene.add(mesh);

  // the family: who divides when, and whose daughter each cell is
  const level = Array.from({ length: BORN }, (_, i) => (i === 0 ? -1 : 31 - Math.clz32(i)));
  const starts = Array.from({ length: BORN }, (_, i) => DIVIDE.map((d, q) => (q > level[i] ? d + LOOSE[q] * rnd(i, 20 + q) : 0)));
  const mum = level.map((l, i) => (i ? i - (1 << l) : 0));
  const birth = Array.from({ length: CELLS }, (_, i) => (i === 0 ? -1 : i < BORN ? starts[mum[i]][level[i]] : 0.33 + 0.17 * ((i - BORN) / (CELLS - BORN))));
  const phase = (i, q, p) => clamp((p - starts[i][q]) / LASTS[q]);
  const sizeOf = (i, p) => { // its radius, the first cell's being 1
    let r = 1;
    if (i) r = Math.pow(2, -level[i] / 3) * shrink(apart(phase(mum[i], level[i], p)));
    for (let q = level[i] + 1; q < DIVIDE.length && p > starts[i][q]; q += 1) r *= shrink(apart(phase(i, q, p)));
    return r;
  };
  // each keeps its mother's insides and drifts only slowly to its own
  const nature = Array.from({ length: CELLS }, () => ({ seed: 0, tint: 0, ds: 0, dt: 0, t: 0 }));
  const drift = (i, p) => smooth(nature[i].t, nature[i].t + 0.07, p);
  for (let i = 0; i < CELLS; i += 1) {
    const c = nature[i];
    if (i === 0) { c.seed = 4.3; c.tint = 0.55; } else if (i >= BORN) { c.seed = rnd(i, 7) * 17 + 1; c.tint = 0.35 + 0.4 * rnd(i, 9); } else {
      const o = nature[mum[i]], k = drift(mum[i], birth[i]);
      c.seed = o.seed + o.ds * k; c.tint = o.tint + o.dt * k; c.ds = (rnd(i, 7) - 0.5) * 1.1; c.dt = 0.35 + 0.4 * rnd(i, 9) - c.tint;
      c.t = birth[i] + LASTS[level[i]] * 0.6;
    }
  }

  // the ball's growth, worked out once: apart where they overlap, together toward the middle, a pair held by
  // its waist while it divides. A few milliseconds at a time, or all at once if it is needed now
  const FROM = 0.03, STEP = 0.002, KEYS = 205, SUB = 4;
  const keys = new Float32Array(KEYS * BORN * 3);
  function* grow() {
    const X = new Float32Array(BORN), Y = new Float32Array(BORN), Z = new Float32Array(BORN), R = new Float32Array(BORN), W = new Float32Array(BORN);
    const A = Array.from({ length: BORN }, () => null);
    for (let k = 1; k < KEYS; k += 1) {
      for (let b = 0; b < SUB; b += 1) {
        const p = FROM + (k - 1 + (b + 1) / SUB) * STEP;
        let n = 1;
        while (n < BORN && p > DIVIDE[level[n]]) n = Math.min(BORN, n * 2);
        for (let i = 0; i < n; i += 1) {
          W[i] = i && p < birth[i] ? 0 : 1;
          if (!W[i]) continue;
          R[i] = sizeOf(i, p);
          if (!i) continue;
          const m = mum[i], f = phase(m, level[i], p);
          if (!A[i]) { // across the way its mother last divided, and along the ball's skin
            const l = level[i];
            let a;
            if (l === 0) a = [Math.cos(0.35), Math.sin(0.35), 0.05];
            else if (l === 1) a = [-Math.sin(0.35), Math.cos(0.35), m ? -0.5 : 0.5];
            else {
              const o = A[m], v = [X[m] + 0.5 * R[m] * (rnd(i, 1) - 0.5), Y[m] + 0.5 * R[m] * (rnd(i, 2) - 0.5), Z[m] + 0.5 * R[m] * (rnd(i, 4) - 0.5)];
              a = [o[1] * v[2] - o[2] * v[1], o[2] * v[0] - o[0] * v[2], o[0] * v[1] - o[1] * v[0]];
            }
            const g = Math.hypot(...a) || 1;
            A[i] = A[m] = a.map((v) => v / g);
            X[i] = X[m]; Y[i] = Y[m]; Z[i] = Z[m];
          }
          if (f < 1) {
            const g = apart(f) * R[i], a = A[i], cx = (X[i] + X[m]) / 2, cy = (Y[i] + Y[m]) / 2, cz = (Z[i] + Z[m]) / 2;
            // its neighbours may turn it a little as they part
            let ex = X[i] - X[m], ey = Y[i] - Y[m], ez = Z[i] - Z[m];
            const e = Math.hypot(ex, ey, ez);
            if (e > 0.4 * R[i]) { a[0] += 0.1 * (ex / e - a[0]); a[1] += 0.1 * (ey / e - a[1]); a[2] += 0.1 * (ez / e - a[2]); const q = Math.hypot(...a); a[0] /= q; a[1] /= q; a[2] /= q; }
            ex = (a[0] * g) / 2; ey = (a[1] * g) / 2; ez = (a[2] * g) / 2;
            X[i] = cx + ex; Y[i] = cy + ey; Z[i] = cz + ez; X[m] = cx - ex; Y[m] = cy - ey; Z[m] = cz - ez;
            W[i] = Math.min(1, apart(f));
          }
        }
        const pull = (STEP / SUB) * 110;
        for (let i = 0; i < n; i += 1) { X[i] -= X[i] * pull; Y[i] -= Y[i] * pull; Z[i] -= Z[i] * pull; }
        for (let i = 0; i < n; i += 1) {
          if (!W[i]) continue;
          for (let j = i + 1; j < n; j += 1) {
            const w = (R[i] + R[j]) * 0.87, dx = X[i] - X[j];
            if (dx > w || dx < -w || !W[j]) continue;
            const dy = Y[i] - Y[j], dz = Z[i] - Z[j], q = dx * dx + dy * dy + dz * dz;
            if (q > w * w || q < 1e-12 || (mum[j] === i && phase(i, level[j], p) < 1)) continue;
            const dd = Math.sqrt(q), g = ((w - dd) / dd) * 0.16 * W[i] * W[j];
            X[i] += dx * g; Y[i] += dy * g; Z[i] += dz * g; X[j] -= dx * g; Y[j] -= dy * g; Z[j] -= dz * g;
          }
        }
      }
      for (let i = 0; i < BORN; i += 1) {
        let o = i; while (o && FROM + k * STEP < birth[o]) o = mum[o]; // the unborn wait where their mothers are
        const at = (k * BORN + i) * 3; keys[at] = X[o]; keys[at + 1] = Y[o]; keys[at + 2] = Z[o];
      }
      yield;
    }
    const old = keys.slice(), row = BORN * 3; // and what is left of the jostling smoothed away
    for (let k = row * 2; k < keys.length - row * 2; k += 1) keys[k] = (old[k - 2 * row] + 4 * old[k - row] + 6 * old[k] + 4 * old[k + row] + old[k + 2 * row]) / 16;
  }
  let growing = grow();
  const some = () => {
    const t = performance.now();
    while (growing && performance.now() - t < 5) if (growing.next().done) growing = null;
    if (growing) setTimeout(some, 12);
  };
  setTimeout(some, 60);
  const spot = [0, 0, 0];
  const where = (i, p) => { // between its moments, on a smooth curve
    const f = Math.max(0, Math.min(KEYS - 1.001, (p - FROM) / STEP)), k = Math.floor(f), t = f - k;
    const a = Math.max(0, k - 1), d = Math.min(KEYS - 1, k + 2);
    for (let q = 0; q < 3; q += 1) {
      const v = (g) => keys[(g * BORN + i) * 3 + q], p0 = v(a), p1 = v(k), p2 = v(k + 1), p3 = v(d);
      spot[q] = p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
    }
  };
  const ballAt = (p) => (0.0035 + 0.045 * smooth(0, 0.055, p) + 0.034 * smooth(0.05, 0.2, p) + 0.085 * smooth(0.15, 0.42, p)) * 1.12;

  let last = -1, prog = 0, mid = 0, way = 0, pace = 0.5, flap = 0, bass = 0;
  const order = Array.from({ length: CELLS }, (_, i) => i);
  const S = Array.from({ length: CELLS }, () => ({ x: 0, y: 0, z: 0, r: 0, turn: 0, long: 1, light: 1, solid: 1, w: 0 }));
  const SP = 150, sx = new Float64Array(SP), sy = new Float64Array(SP), sz = new Float64Array(SP), tx = new Float64Array(SP), ty = new Float64Array(SP);
  const CORE = 45 / (SP - 1); // the body is drawn out of the ball from here, both ways along the spine

  // the way it swims: a long wandering curve; the body follows where the head has been
  const path = (t, hx, hy) => {
    const r = 0.54 + 0.05 * Math.sin(t * 0.37 + 1), a = t * 0.8 + 0.35 * Math.sin(t * 0.29);
    const wide = Math.min(hx, hy * 1.7), tall = Math.min(hy, hx * 1.7);
    return [wide * (r * Math.cos(a) + 0.05 * Math.sin(a * 2 + 0.6)), tall * (r * Math.sin(a) + 0.09 * Math.sin(a * 2)), 0.1 * Math.sin(t * 0.61)];
  };

  function frame(sec) {
    const live = U.uLive.value;
    const m = Math.min(U.uRes.value.x, U.uRes.value.y) || 1;
    const hx = U.uRes.value.x / m / 2, hy = U.uRes.value.y / m / 2;
    const goal = U.uProg.value, jump = Math.abs(goal - last) > 0.006 || last < 0;
    last = goal;
    // the player's clock ticks unevenly: the story follows it through two soft springs
    const soft = 1 - Math.exp(-sec / 0.22);
    if (jump) { mid = goal; prog = goal; } else { mid += (goal - mid) * soft; prog += (mid - prog) * soft; }
    if (growing && prog > FROM) { while (!growing.next().done); growing = null; }
    pace += ((0.35 + 0.8 * U.uBass.value + 0.5 * U.uHeat.value) * (0.12 + 0.88 * live) - pace) * Math.min(1, sec / 2);
    bass += (U.uBass.value * live - bass) * Math.min(1, sec / 0.5);
    way += sec * pace;
    flap += sec * (0.5 + pace * 1.1) * (0.15 + 0.85 * live);
    const ball = ballAt(prog);
    // the spine: the head's way, walked back along by even steps
    const t0 = way * 0.42 + 2.2, drawn = smoother(0.38, 0.5, prog), breathe = 1 + 0.05 * bass;
    if (prog > 0.37) {
      let tt = t0, [px, py, pz] = path(tt, hx, hy), k = 1, run = 0;
      sx[0] = px; sy[0] = py; sz[0] = pz;
      const step = LONG / (SP - 1);
      for (let g = 0; g < 2400 && k < SP; g += 1) {
        tt -= 0.004;
        const [qx, qy, qz] = path(tt, hx, hy);
        const d = Math.hypot(qx - px, qy - py);
        run += d;
        while (run >= step && k < SP) { run -= step; const b = run / d; sx[k] = qx + (px - qx) * b; sy[k] = qy + (py - qy) * b; sz[k] = qz + (pz - qz) * b; k += 1; } // exactly at each step
        px = qx; py = qy; pz = qz;
      }
      for (; k < SP; k += 1) { sx[k] = sx[k - 1]; sy[k] = sy[k - 1]; sz[k] = sz[k - 1]; }
      const lean = () => { for (let i = 0; i < SP; i += 1) { const a = Math.max(0, i - 2), b = Math.min(SP - 1, i + 2), dx = sx[a] - sx[b], dy = sy[a] - sy[b], l = Math.hypot(dx, dy) || 1; tx[i] = dx / l; ty[i] = dy / l; } };
      lean();
      for (let i = 1; i < SP; i += 1) { // the swim's own wave, growing toward the tail
        const f = i / SP, w = 0.034 * smooth(0.04, 0.45, f) * Math.sin(f * 17 - way * 2.4);
        sx[i] -= ty[i] * w; sy[i] += tx[i] * w;
      }
      lean();
    }
    const spin = 3.6 * prog * prog + 0.12 * Math.sin(way * 0.35), tip = 0.42 * smooth(0.06, 0.24, prog), cs = Math.cos(spin), sn = Math.sin(spin), ct = Math.cos(tip), st = Math.sin(tip);
    const c0 = Math.round(CORE * (SP - 1)), mx = sx[c0] * drawn, my = sy[c0] * drawn; // the ball sets off along the way it will swim
    const opened = smooth(0.76, 0.82, prog) * (1 - 0.94 * Math.max(0, Math.sin(way * 0.9) ** 40)); // it wakes, and blinks
    const spread = smooth(0.6, 0.8, prog);
    const body = 0.5 + 0.36 * smooth(0.1, 0.27, prog); // the more of them, the less they shine through one another
    let n = 0;
    for (let i = 0; i < CELLS; i += 1) {
      const c = S[i], b = BODY[i];
      if (prog < birth[i]) { c.r = 0; continue; }
      let bx = 0, by = 0, bz = 0, br;
      if (i < BORN) { // in the ball, slowly turning
        where(i, prog);
        const x = spot[0] * ball, y = spot[1] * ball, z = spot[2] * ball, z1 = z * cs - x * sn;
        bx = x * cs + z * sn; by = y * ct - z1 * st; bz = y * st + z1 * ct; br = ball * sizeOf(i, prog);
      } else { // a stranger, swimming in from the dark on a curling way
        const a = rnd(i, 1) * TAU, far = (1 - smoother(0, 0.16, prog - birth[i])) * (Math.hypot(hx, hy) + 0.1);
        const curl = a + far * 1.6, rest = ball * (0.35 + 0.75 * rnd(i, 10)); // each settles at its own depth
        bx = Math.cos(curl) * (far + rest); by = Math.sin(curl) * (far + rest); bz = ball * (rnd(i, 4) - 0.5);
        br = 0.013;
      }
      const w = smoother(DELAY[i], DELAY[i] + 0.17, prog);
      let long = 1, light = 1;
      if (jump) c.turn = 0;
      if (w > 0) {
        // its place on the serpent
        const e = w, fu = (CORE + (b.u - CORE) * e) * (SP - 1), k = Math.min(SP - 2, Math.floor(fu)), f = fu - k; // it travels along the spine to its place
        let ox = sx[k] + (sx[k + 1] - sx[k]) * f, oy = sy[k] + (sy[k + 1] - sy[k]) * f;
        const oz = sz[k] + (sz[k + 1] - sz[k]) * f;
        let dx = tx[k] + (tx[k + 1] - tx[k]) * f, dy = ty[k] + (ty[k + 1] - ty[k]) * f; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
        let along = b.ahead, side = b.x, tn = 0;
        const beat = Math.sin(flap - 0.6);
        if (b.part === 0) { const g = 1 + 0.07 * Math.sin(b.u * 26 - way * 2.4) + 0.05 * bass; side *= g * breathe; }
        else if (b.part === 4) { // a whisker: streaming back in a loose curve
          const kk = b.k; side = b.side * (0.02 + 0.13 * Math.sin(kk * 2.1) + 0.018 * Math.sin(kk * 8 - way * 3 + b.side)); along = 0.125 + 0.05 * Math.sin(kk * 3) - 0.3 * kk * kk; tn = b.side * (kk < 0.4 ? 1.1 : 2.4);
        } else if (b.part === 5) { const o = 0.75 + 0.25 * spread + 0.12 * Math.sin(way * 1.6 - b.k * 7); tn = Math.PI - b.turn * o * 1.3; side += Math.sin(tn) * b.r * b.long * 0.8; along += Math.cos(tn) * b.r * b.long * 0.8; }
        else if (b.part === 6) { // a wing: its feathers fan from the shoulder, and it beats slowly
          const fan = 0.95 + b.q * 1.6 * (0.35 + 0.65 * spread) + 0.16 * beat * (1 - b.q * 0.4) + 0.12 * Math.sin(flap - 1.4 - b.k * 1.3) * b.k;
          const len = (0.34 - 0.17 * b.q) * (0.4 + 0.6 * spread) * (1 - 0.1 * beat), a = fan + b.k * 0.32;
          side = b.side * (girth(0.17) * 0.6 + Math.sin(a) * len * b.k); along = Math.cos(a) * len * b.k; tn = b.side * (a + 0.12);
        } else if (b.part === 7) { const a = Math.PI + b.q * 1.15 * (0.8 + 0.2 * Math.sin(way * 1.3)) + 0.25 * Math.sin(way * 2.4 - 3 - b.k * 1.5) * b.k; side = Math.sin(a) * 0.17 * b.k; along = Math.cos(a) * 0.17 * b.k; tn = a; }
        else tn = b.turn;
        const nx = -dy, ny = dx; // to its left
        const away = Math.sin(Math.PI * w) ** 2 * 0.03, heading = Math.atan2(dy, dx) + tn;
        // from the ball's own shape to the body's, both carried by the spine
        const sm = mx - sx[c0], sn2 = my - sy[c0];
        ox += (sm + bx) * (1 - e) + (dx * along + nx * side) * e + away * Math.cos(i * 2.4 + w * 4);
        oy += (sn2 + by) * (1 - e) + (dy * along + ny * side) * e + away * Math.sin(i * 2.4 + w * 4);
        bx = ox - mx; by = oy - my;
        bz = bz * (1 - e) + (oz * 0.4 + b.z) * e;
        br += (b.r * 1.1 * (b.part === 0 ? breathe : 1) - br) * e;
        long = 1 + (b.long - 1) * e;
        const off = Math.atan2(Math.sin(heading - c.turn), Math.cos(heading - c.turn));
        c.turn += off * (jump || e > 0.999 ? 1 : 1 - Math.exp((-sec * 5 * e) / (1.001 - e)));
        light = 1 - e * (b.part === 0 ? 0.55 * (0.5 - 0.5 * (b.z / girth(b.u))) : 0);
      }
      c.x = bx + mx; c.y = by + my; c.z = bz; c.r = br; c.long = long; c.light = light; c.w = w;
      c.solid = body + (0.92 - body) * w;
      // those wholly behind the others need not be drawn
      const hidden = b.part === 0 && w > 0.99 ? b.z < -0.55 * girth(b.u) : i < BORN && w === 0 && prog > 0.29 && bz < -0.35 * ball && bx * bx + by * by < 0.45 * ball * ball;
      if (hidden) c.r = 0; else n += 1;
    }
    // far to near
    order.sort((a, b) => (S[a].r === 0) - (S[b].r === 0) || S[a].z - S[b].z);
    const ballLight = 1 - smooth(0.4, 0.6, prog);
    for (let k = 0; k < n; k += 1) {
      const i = order[k], c = S[i], b = BODY[i], w = c.w, own = nature[i], g = drift(i, prog), tint = own.tint + own.dt * g;
      const deep = ballLight * 0.8 * clamp(0.55 - c.z / Math.max(0.02, ball * 1.9)) * smooth(0.13, 0.24, prog);
      at.setXYZW(k, c.x, c.y, c.z, c.r);
      is.setXYZW(k, own.seed + own.ds * g, tint + (b.tint - tint) * w, b.kind > 1 ? 2 + w : b.kind * w, c.solid);
      how.setXYZW(k, c.turn, c.long, c.light * (1 - deep) * 1.25, opened);
      // still parting from a twin?
      let twin = -1, f = 0;
      if (i < BORN && prog < 0.42) {
        if (i && (f = phase(mum[i], level[i], prog)) < 1) twin = mum[i];
        else for (let q = level[i] + 1; q < DIVIDE.length; q += 1) if ((f = phase(i, q, prog)) > 0 && f < 1) { twin = i + (1 << q); break; }
      }
      if (twin >= 0) {
        // the axis they part along, seen from where we are
        const lead = Math.max(prog, birth[Math.max(i, twin)] + 0.5 * LASTS[level[Math.max(i, twin)]]);
        where(twin, lead); const ax = spot[0], ay = spot[1], az = spot[2];
        where(i, lead);
        const x = ax - spot[0], y = ay - spot[1], z = az - spot[2];
        bro.setXYZW(k, (S[twin].x - c.x) / c.r, (S[twin].y - c.y) / c.r, Math.max(f, 1e-4), Math.atan2(y * ct - (z * cs - x * sn) * st, x * cs + z * sn));
      } else bro.setXYZW(k, 0, 0, 0, 0);
    }
    for (const a of [at, is, bro, how]) a.needsUpdate = true;
    geo.instanceCount = n;
  }
  frame.cells = S; // for the checks
  return frame;
}
