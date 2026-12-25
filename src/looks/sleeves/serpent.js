// Specimen's living matter: one tiny cell that divides, and divides again, into a ball of cells; more swim in
// from the dark and join it; the ball draws out into a body, and by the end it is a feathered serpent (horns,
// whiskers, a mane, wings of long cells), every part of it a living cell, swimming through the water.
// All of it follows the track's progress, so any moment can be reached directly. Cells are glass, as under a
// darkfield microscope: a thin pale rim, grainy insides, no glow.
const DIVIDE = [0.05, 0.1, 0.145, 0.185, 0.22, 0.25, 0.28, 0.31, 0.34]; // when the 1, 2, 4... cells divide
const BORN = 1 << DIVIDE.length; // 512 come from the first; the rest swim in
const TAU = Math.PI * 2;
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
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
  float reach = 1.18 + length(aBro.xy) * step(0.5, aBro.z);
  vQ = position.xy * 2.0 * reach; // in the cell's own radii
  float c = cos(aHow.x), s = sin(aHow.x);
  vec2 q = vec2(vQ.x * aHow.y, vQ.y) * aAt.w;
  vec2 p = (aAt.xy + vec2(c * q.x - s * q.y, s * q.x + c * q.y)) * uZoom;
  gl_Position = vec4(p * 2.0 * min(uRes.x, uRes.y) / uRes, 0.0, 1.0);
}`;
const fsFor = (prelude) => `${prelude.replace("varying vec2 vUv;", "")}
varying vec2 vQ;
varying vec4 vIs, vBro, vHow; // is: seed, tint, kind, how solid; bro: the twin it is parting from; how: heading, length, light, open
vec2 lens(vec2 q, float r) { float l = length(q); return vec2(l - r, l); }
void main() {
  vec2 q = vQ;
  float seed = vIs.x, kind = vIs.z;
  float l = length(q);
  vec2 dir = q / max(l, 1e-3);
  float wob = 0.075 * (noise3(vec3(dir * 1.3 + seed, uT * 0.35 + seed)) - 0.5) * (kind < 0.5 ? 1.6 : 0.4);
  float d = l - 1.0 + wob;
  if (kind > 0.5 && kind < 1.5) { // a long cell: pointed at its far end, like a feather's barb
    float w = sqrt(max(0.0, 1.0 - q.x * q.x)) * (0.72 - 0.38 * q.x);
    d = (abs(q.y) - w) * 0.8;
  }
  if (vBro.z > 0.5) { // dividing: one skin round both, pinching between them; each draws its own half
    float d2 = length(q - vBro.xy) - 1.0;
    float gap = length(vBro.xy);
    d = smin(d, d2, 0.55 * smoothstep(2.3, 0.6, gap) + 0.02);
    float half_ = dot(q - 0.5 * vBro.xy, vBro.xy / max(gap, 1e-3));
    if (half_ > 0.0) discard;
  }
  float px = fwidth(l) + 1e-4;
  float cov = smoothstep(px, -px, d);
  if (cov < 0.004) discard;
  float deep = clamp(-d, 0.0, 1.0);
  // the insides: folds of jelly, fine grains, a nucleus
  vec2 s = q * 0.9 + seed * 3.7;
  float w0 = noise3(vec3(s * 1.4, uT * 0.12 + seed)) - 0.5;
  float a = noise3(vec3(s * 2.2 + w0 * 2.0, uT * 0.1));
  float fold = pow(1.0 - abs(2.0 * a - 1.0), 5.0);
  float big = smoothstep(0.012, 0.004, px * 0.1);      // only as much detail as the pixels can hold
  float grain = noise2(q * 17.0 + seed * 9.0) * 0.6 + noise2(q * 37.0 + seed) * 0.4;
  vec3 back = vec3(0.24, 0.5, 0.44), belly = vec3(0.7, 0.52, 0.28), pale = vec3(0.66, 0.74, 0.6);
  vec3 tint = vIs.y < 0.5 ? mix(belly, back, vIs.y * 2.0) : mix(back, pale, vIs.y * 2.0 - 1.0);
  tint *= 0.85 + 0.3 * hash11(seed * 3.1);
  vec3 n = vec3(q, sqrt(max(0.0, 1.0 - min(l * l, 1.0))));
  float lit = 0.62 + 0.38 * dot(normalize(n + 0.001), normalize(vec3(-0.5, 0.65, 0.55)));
  float rim = exp(-deep * deep / 0.012);
  vec3 col = tint * (0.15 + 0.2 * fold + 0.13 * grain * big + 0.05 * (1.0 - deep)) * lit;
  vec2 nq = q - 0.22 * vec2(cos(seed * 5.0), sin(seed * 5.0));
  float nd = length(nq) - 0.3;
  col += (kind < 0.5 ? 1.0 : 0.0) * tint * (smoothstep(0.1, -0.12, nd) * 0.1 + exp(-nd * nd / 0.0035) * 0.13);
  col += tint * rim * 0.38 * lit;
  if (kind > 0.5 && kind < 1.5) col += tint * exp(-q.y * q.y / 0.006) * 0.16 * smoothstep(1.0, 0.2, q.x); // the barb's quill
  float solid = vIs.w;
  if (kind > 1.5) { // an eye: amber, a slit that narrows and widens
    float open = vHow.w;
    float lid = abs(q.y) - 0.92 * open * sqrt(max(0.0, 1.0 - q.x * q.x));
    float ir = noise2(vec2(atan(q.y, q.x) * 5.0, l * 3.0 + seed));
    vec3 iris = mix(vec3(0.95, 0.5, 0.08), vec3(0.5, 0.72, 0.16), smoothstep(0.35, 0.85, l)) * (0.45 + 0.6 * ir);
    float slit = smoothstep(0.05, -0.03, abs(q.y) - 0.2 * sqrt(max(0.0, 1.0 - q.x * q.x)));
    vec3 eye = mix(iris, vec3(0.006), slit) + vec3(0.8) * smoothstep(0.16, 0.08, length(q - vec2(0.3, 0.32)));
    col = mix(col, eye * 0.85, smoothstep(0.06, -0.06, lid) * step(0.02, open));
    solid = 1.0;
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

  // the ball: where each cell is (kept from frame to frame, pushed apart and drawn together)
  const X = new Float32Array(CELLS), Y = new Float32Array(CELLS), Z = new Float32Array(CELLS), R = new Float32Array(CELLS);
  const axis = Array.from({ length: CELLS }, (_, i) => { const c = 2 * rnd(i, 1) - 1, a = rnd(i, 2) * TAU, q = Math.sqrt(1 - c * c); return i < 4 ? [Math.cos(i * 1.2), Math.sin(i * 1.2), 0.05] : [q * Math.cos(a), q * Math.sin(a), c]; });
  const level = Array.from({ length: CELLS }, (_, i) => (i === 0 ? -1 : 31 - Math.clz32(i)));
  // when each cell comes to be
  const birth = Array.from({ length: CELLS }, (_, i) => (i === 0 ? -1 : i < BORN ? DIVIDE[level[i]] + 0.014 * rnd(i, 3) * Math.min(1, level[i] / 3) : 0.33 + 0.17 * ((i - BORN) / (CELLS - BORN))));
  const PART = 0.017; // how long a division takes
  let last = -1, n = 0, way = 0, pace = 0.5, flap = 0, bass = 0;
  const order = Array.from({ length: CELLS }, (_, i) => i);
  const S = Array.from({ length: CELLS }, () => ({ x: 0, y: 0, z: 0, r: 0, turn: 0, long: 1, light: 1, solid: 1, open: 0 }));
  const SP = 150, sx = new Float32Array(SP), sy = new Float32Array(SP), sz = new Float32Array(SP);

  const sizeAt = (prog) => { // one cell's radius while they are a ball
    let count = 1;
    for (const d of DIVIDE) count *= 1 + smooth(d, d + 0.025, prog);
    const ball = 0.0035 + 0.045 * smooth(0, 0.055, prog) + 0.034 * smooth(0.05, 0.2, prog) + 0.085 * smooth(0.15, 0.42, prog);
    return (ball * 1.12) / Math.cbrt(count);
  };

  // the way it swims: a long wandering curve; the body follows where the head has been
  const path = (t, hx, hy) => {
    const r = 0.56 + 0.1 * Math.sin(t * 0.37 + 1), a = t * 0.8 + 0.35 * Math.sin(t * 0.29);
    const wide = Math.min(hx, hy * 1.7), tall = Math.min(hy, hx * 1.7);
    return [wide * (r * Math.cos(a) + 0.12 * Math.sin(a * 2 + 0.6)), tall * (r * Math.sin(a) + 0.2 * Math.sin(a * 2)), 0.1 * Math.sin(t * 0.61)];
  };

  return function frame(sec) {
    const prog = U.uProg.value, live = U.uLive.value;
    const m = Math.min(U.uRes.value.x, U.uRes.value.y) || 1;
    const hx = U.uRes.value.x / m / 2, hy = U.uRes.value.y / m / 2;
    const jump = Math.abs(prog - last) > 0.006 || last < 0;
    last = prog;
    pace += ((0.35 + 0.8 * U.uBass.value + 0.5 * U.uHeat.value) * (0.12 + 0.88 * live) - pace) * Math.min(1, sec / 2);
    bass += (U.uBass.value * live - bass) * Math.min(1, sec / 0.5);
    way += sec * pace;
    flap += sec * (0.5 + pace * 1.1) * (0.15 + 0.85 * live);
    const rBall = sizeAt(prog);
    n = 0;
    while (n < CELLS && birth[n] <= prog) n += 1; // births run in order but for the small jitter within a level
    for (let i = n; i < Math.min(CELLS, n + BORN / 2); i += 1) if (birth[i] <= prog) n = i + 1;
    const ballR = 1.02 * rBall * Math.cbrt(Math.min(n, BORN));
    if (jump) for (let i = 0; i < CELLS; i += 1) {
      const q = Math.cbrt((i % BORN + 0.5) / Math.max(1, Math.min(n, BORN))) * ballR * (n > 1 ? 1 : 0), a = axis[i];
      X[i] = a[0] * q; Y[i] = a[1] * q; Z[i] = a[2] * q;
    }
    // the ball, while there is one: apart where they overlap, together toward the middle
    if (prog < 0.66) {
      for (let i = 0; i < n; i += 1) {
        const age = (prog - birth[i]) / PART;
        R[i] = rBall * (0.9 + 0.2 * rnd(i, 5));
        if (i > 0 && i < BORN && age < 1 && !jump) {
          // parting from its mother: held to her, the gap opening smoothly
          const mum = i - (1 << level[i]), gap = 2 * rBall * smooth(0, 1, age) * 0.98, a = axis[i];
          const cx = (X[i] + X[mum]) / 2, cy = (Y[i] + Y[mum]) / 2, cz = (Z[i] + Z[mum]) / 2;
          if (age < 0.08 && S[i].r === 0) { X[i] = X[mum]; Y[i] = Y[mum]; Z[i] = Z[mum]; }
          else { X[i] = cx + (a[0] * gap) / 2; X[mum] = cx - (a[0] * gap) / 2; Y[i] = cy + (a[1] * gap) / 2; Y[mum] = cy - (a[1] * gap) / 2; Z[i] = cz + (a[2] * gap) / 2; Z[mum] = cz - (a[2] * gap) / 2; }
        }
      }
      const nb = Math.min(n, BORN), pull = Math.min(1, sec * 1.3), push = Math.min(0.5, sec * 9);
      for (let i = 0; i < nb; i += 1) {
        X[i] -= X[i] * pull * 0.5; Y[i] -= Y[i] * pull * 0.5; Z[i] -= Z[i] * pull * 0.5;
        for (let j = i + 1; j < nb; j += 1) {
          const dx = X[i] - X[j], w = R[i] + R[j];
          if (dx > w || dx < -w) continue;
          const dy = Y[i] - Y[j], dz = Z[i] - Z[j], q = dx * dx + dy * dy + dz * dz, near = w * 0.86;
          if (q > near * near || q < 1e-12) continue;
          if (j < 8 && (prog - birth[j]) / PART < 1) continue; // still one skin
          const dd = Math.sqrt(q), f = ((near - dd) / dd) * push * 0.5;
          X[i] += dx * f; Y[i] += dy * f; Z[i] += dz * f; X[j] -= dx * f; Y[j] -= dy * f; Z[j] -= dz * f;
        }
      }
    }
    // the spine: the head's way, walked back along by even steps
    const t0 = way * 0.42 + 2.2, breathe = 1 + 0.05 * bass;
    if (prog > 0.4) {
      let tt = t0, [px, py, pz] = path(tt, hx, hy), k = 1, run = 0;
      sx[0] = px; sy[0] = py; sz[0] = pz;
      const step = LONG / (SP - 1);
      for (let g = 0; g < 2400 && k < SP; g += 1) {
        tt -= 0.004;
        const [qx, qy, qz] = path(tt, hx, hy);
        run += Math.hypot(qx - px, qy - py);
        px = qx; py = qy; pz = qz;
        if (run >= step) { run -= step; sx[k] = px; sy[k] = py; sz[k] = pz; k += 1; }
      }
      for (; k < SP; k += 1) { sx[k] = sx[k - 1]; sy[k] = sy[k - 1]; sz[k] = sz[k - 1]; }
      for (let i = 1; i < SP; i += 1) { // the swim's own wave, growing toward the tail
        const f = i / SP, amp = 0.034 * smooth(0.04, 0.45, f), j = Math.min(SP - 1, i + 1);
        const dx = sx[i - 1] - sx[j], dy = sy[i - 1] - sy[j], l = Math.hypot(dx, dy) || 1, w = amp * Math.sin(f * 17 - way * 2.4);
        sx[i] += (-dy / l) * w; sy[i] += (dx / l) * w;
      }
    }
    const spin = way * 0.12, cs = Math.cos(spin), sn = Math.sin(spin), ct = Math.cos(0.4), st = Math.sin(0.4);
    const opened = smooth(0.76, 0.82, prog) * (1 - 0.94 * Math.max(0, Math.sin(way * 0.9) ** 40)); // it wakes, and blinks
    const spread = smooth(0.6, 0.8, prog);
    for (let i = 0; i < n; i += 1) {
      const c = S[i], b = BODY[i];
      // in the ball, slowly turning
      const x1 = X[i] * cs + Z[i] * sn, z1 = Z[i] * cs - X[i] * sn;
      let bx = x1, by = Y[i] * ct - z1 * st, bz = Y[i] * st + z1 * ct, br = R[i] || rBall;
      if (n < 12) { bx = X[i]; by = Y[i]; bz = Z[i]; } // the first few face us
      if (i >= BORN) { // a stranger, swimming in from the dark on a curling way
        const a = rnd(i, 1) * TAU, q = clamp((prog - birth[i]) / 0.13), far = (1 - q * q * (3 - 2 * q)) * (Math.hypot(hx, hy) + 0.1);
        const curl = a + far * 1.6, rest = ballR * (0.35 + 0.75 * rnd(i, 10)); // each settles at its own depth
        bx = Math.cos(curl) * (far + rest); by = Math.sin(curl) * (far + rest); bz = ballR * (rnd(i, 4) - 0.5);
        br = 0.013;
      }
      const w = smooth(DELAY[i], DELAY[i] + 0.16, prog);
      let turn = rnd(i, 6) * TAU, long = 1, light = 1;
      if (w > 0) {
        // its place on the serpent
        const fu = b.u * (SP - 1), k = Math.min(SP - 2, Math.floor(fu)), f = fu - k, k0 = Math.max(0, k - 1), k2 = Math.min(SP - 1, k + 2);
        let ox = sx[k] + (sx[k + 1] - sx[k]) * f, oy = sy[k] + (sy[k + 1] - sy[k]) * f;
        const oz = sz[k] + (sz[k + 1] - sz[k]) * f;
        let dx = sx[k0] - sx[k2], dy = sy[k0] - sy[k2]; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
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
        ox += dx * along + nx * side; oy += dy * along + ny * side;
        const heading = Math.atan2(dy, dx) + tn;
        const away = Math.sin(Math.PI * w) * 0.07; // they swirl into place
        const e = w;
        bx += (ox - bx) * e + away * Math.cos(i * 2.4 + w * 4); by += (oy - by) * e + away * Math.sin(i * 2.4 + w * 4);
        bz = bz * (1 - e) + (oz * 0.4 + b.z) * e;
        br += (b.r * 1.1 * (b.part === 0 ? breathe : 1) - br) * e;
        long = 1 + (b.long - 1) * e;
        turn = heading;
        light = 1 - e * (b.part === 0 ? 0.55 * (0.5 - 0.5 * (b.z / girth(b.u))) : 0);
      }
      c.x = bx; c.y = by; c.z = bz; c.r = br; c.turn = turn; c.long = long; c.light = light; c.open = opened;
      c.solid = 0.62 + 0.3 * w;
    }
    for (let i = n; i < CELLS; i += 1) S[i].r = 0;
    // far to near
    order.sort((a, b) => (S[a].r === 0) - (S[b].r === 0) || S[a].z - S[b].z);
    const ballLight = 1 - smooth(0.4, 0.6, prog);
    for (let k = 0; k < n; k += 1) {
      const i = order[k], c = S[i], b = BODY[i], w = smooth(DELAY[i], DELAY[i] + 0.16, prog);
      const deep = ballLight * 0.45 * clamp(0.5 - c.z / Math.max(0.02, ballR * 2)) * (n > 8 ? 1 : 0);
      at.setXYZW(k, c.x, c.y, c.z, c.r);
      is.setXYZW(k, rnd(i, 7) * 17 + 1, w > 0.02 ? 0.55 + (b.tint - 0.55) * w : 0.35 + 0.4 * rnd(i, 9), w > 0.5 ? b.kind : 0, c.solid);
      how.setXYZW(k, w > 0.02 ? c.turn : 0, c.long, c.light * (1 - deep) * 1.25, c.open);
      // still parting from a twin?
      let twin = -1;
      if (i > 0 && i < BORN && prog - birth[i] < PART) twin = i - (1 << level[i]);
      else if (i < BORN) for (let q = 0; q < DIVIDE.length; q += 1) { const kid = i + (1 << q); if (i < 1 << q && kid < n && prog - birth[kid] < PART && prog >= birth[kid]) twin = kid; }
      if (twin >= 0 && w < 0.01) bro.setXYZW(k, (S[twin].x - c.x) / c.r, (S[twin].y - c.y) / c.r, 1, 0);
      else bro.setXYZW(k, 0, 0, 0, 0);
    }
    for (const a of [at, is, bro, how]) a.needsUpdate = true;
    geo.instanceCount = n;
  };
}
