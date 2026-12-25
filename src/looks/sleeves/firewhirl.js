// The burning bush (Underhead, "Whirlrain of Fire"; the sleeve is a plain label, so the scene is the
// title): far out in a sand desert at night, under the Milky Way, a low thorn bush burns and is not consumed.
// It grows straight out of the sand; the fire is blue at its root, where it is hottest, then white and gold,
// its tongues reaching up off every branch; a warm glow stands round it and lies on the rippled sand and the
// near dunes. Embers fly up out of it as from a real fire: thrown, carried on the hot air, cooling red.
// On the music: the flames climb with the heat and the bass, surge up on each kick, grow taller in a
// build and bloom on a drop; a breakdown burns low and steady; the hats throw embers.
// The bush is drawn once in the browser (branches, twigs and thorns on a canvas, with two blurred copies
// of it as the flames' source); the shader carries that source upward through turbulence, so the fire
// is real fire-shaped, smooth at any resolution.

export function makeBush(THREE) {
  const N = 1024;
  const cv = document.createElement("canvas");
  cv.width = cv.height = N;
  const g = cv.getContext("2d");
  let s = 20011;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = "#fff";
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  g.lineJoin = "round";
  const thorn = (x, y, a, len, w) => {
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
    const nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
    g.beginPath();
    g.moveTo(x + nx, y + ny);
    g.lineTo(ex, ey);
    g.lineTo(x - nx, y - ny);
    g.closePath();
    g.fill();
  };
  // a crooked branch: short bent segments, thorns along it, forks along the way and at its end
  const branch = (x, y, a, len, w, depth) => {
    const steps = 6;
    let cx = x, cy = y, ca = a;
    for (let i = 0; i < steps; i += 1) {
      ca += (rnd() - 0.5) * 0.4 + (-Math.PI / 2 - ca) * 0.04; // crooked, leaning a little back toward the sky
      const nx = cx + (Math.cos(ca) * len) / steps, ny = cy + (Math.sin(ca) * len) / steps;
      const ww = Math.max(1.1, w * (1 - (i / steps) * 0.45));
      g.lineWidth = ww;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(nx, ny);
      g.stroke();
      const tn = Math.floor(len / steps / 8);
      for (let k = 0; k < tn; k += 1) {
        if (rnd() < 0.6) {
          const f = rnd();
          const side = rnd() < 0.5 ? -1 : 1;
          thorn(cx + (nx - cx) * f, cy + (ny - cy) * f, ca + side * (0.75 + rnd() * 0.5), 5 + ww * 1.1 + rnd() * 7, ww * 0.32 + 0.6);
        }
      }
      cx = nx;
      cy = ny;
      if (depth > 0 && i >= 2 && i < steps - 1 && rnd() < 0.4) branch(cx, cy, ca + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5), len * (0.4 + rnd() * 0.25), ww * 0.6, depth - 1);
    }
    if (depth > 0) {
      const k = 2 + (rnd() < 0.45 ? 1 : 0);
      for (let j = 0; j < k; j += 1) branch(cx, cy, ca + (j - (k - 1) / 2) * (0.45 + rnd() * 0.35) + (rnd() - 0.5) * 0.3, len * (0.55 + rnd() * 0.2), w * 0.56, depth - 1);
    }
  };
  const bx = N / 2, by = N * 0.96;
  // many stems straight out of the sand, the outer ones low along the ground, into a wide crown
  const stems = 11;
  for (let i = 0; i < stems; i += 1) {
    const f = i / (stems - 1) - 0.5;
    branch(bx + f * 120, by + 6, -Math.PI / 2 + f * 2.5 + (rnd() - 0.5) * 0.2, N * (0.135 + 0.045 * (1 - Math.abs(f)) + rnd() * 0.03), 13 + rnd() * 6, 4);
  }
  // the silhouette, and two blurred copies of it: the flames' source near the wood and further out
  const img = g.getImageData(0, 0, N, N);
  const a = new Float32Array(N * N);
  for (let i = 0; i < N * N; i += 1) a[i] = img.data[i * 4 + 3] / 255;
  const blur = (src, r) => {
    const tmp = new Float32Array(N * N), out = new Float32Array(N * N);
    const pass = (from, to, horiz) => {
      for (let line = 0; line < N; line += 1) {
        let acc = 0;
        const at = (k) => (horiz ? line * N + k : k * N + line);
        for (let k = -r; k <= r; k += 1) acc += from[at(Math.min(N - 1, Math.max(0, k)))];
        for (let k = 0; k < N; k += 1) {
          to[at(k)] = acc / (2 * r + 1);
          acc += from[at(Math.min(N - 1, k + r + 1))] - from[at(Math.max(0, k - r))];
        }
      }
    };
    pass(src, tmp, true);
    pass(tmp, out, false);
    pass(out, tmp, true);
    pass(tmp, out, false);
    return out;
  };
  const near = blur(a, 10);
  const far = blur(a, 34);
  for (let i = 0; i < N * N; i += 1) {
    img.data[i * 4] = Math.round(a[i] * 255);
    img.data[i * 4 + 1] = Math.round(Math.min(1, near[i] * 2.4) * 255);
    img.data[i * 4 + 2] = Math.round(Math.min(1, far[i] * 4.5) * 255);
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

// a square of sand that repeats: the wind's ripples, forking and wandering, and the grain. Its slopes across
// and away (r, g), and light and dark grains (b)
const TILE = 1.3; // ground units it covers
function makeSand(THREE) {
  const N = 512;
  const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  // smooth noise that repeats every `n` cells across the square
  const noise = (u, v, n, seed) => {
    const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
    const h = (p, q) => hash((((p % n) + n) % n) + seed * 17, (((q % n) + n) % n) + seed * 31);
    return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b;
  };
  const H = new Float32Array(N * N);
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
    const u = x / N, v = y / N;
    const warp = noise(u, v, 4, 1) * 1.5 + noise(u, v, 11, 2) * 0.42;
    const r = Math.sin(Math.PI * 2 * (v * 17 + u * 3 + warp));
    H[y * N + x] = (0.62 * r + 0.22 * r * r) * (0.45 + 0.55 * noise(u, v, 6, 3)) * 0.0052 + noise(u, v, 5, 4) * 0.014 + noise(u, v, 128, 5) * 0.0006;
  }
  const px = new Uint8Array(N * N * 4), cell = TILE / N;
  const c = (v) => Math.max(0, Math.min(255, v));
  for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
    const at = (i, j) => H[((j + N) % N) * N + ((i + N) % N)];
    px.set([c(127.5 + (127 * (at(x + 1, y) - at(x - 1, y))) / (2 * cell)), c(127.5 + (127 * (at(x, y + 1) - at(x, y - 1))) / (2 * cell)), c(255 * (0.35 + 0.65 * hash(x + 0.5, y + 9.1))), 255], (y * N + x) * 4);
  }
  const t = new THREE.DataTexture(px, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 16;
  t.needsUpdate = true;
  return t;
}

// the Milky Way's clouds (r) and dark lanes (g), in its own frame: x along it, y across; worked out once
function makeWay(THREE) {
  const W = 256, H = 160, px = new Uint8Array(W * H * 4);
  const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
  const fbm = (x, y) => { let s = 0, a = 0.5; for (let k = 0; k < 5; k += 1) { s += a * noise(x, y); [x, y] = [1.6 * x - 1.2 * y + 7.1, 1.2 * x + 1.6 * y + 7.1]; a *= 0.5; } return s; };
  for (let j = 0; j < H; j += 1) for (let i = 0; i < W; i += 1) {
    const x = (i / W - 0.5) * 2.4, y = (j / H - 0.5) * 0.8;
    const l = Math.max(0, Math.min(1, (fbm(x * 3.2 + 20, y * 13 + 9) - 0.4) / 0.24));
    px.set([255 * fbm(x * 5 + 12, y * 5 + 2), 255 * l * l * (3 - 2 * l), 0, 255], (j * W + i) * 4);
  }
  const t = new THREE.DataTexture(px, W, H, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// the embers: thrown up out of the crown, carried by the hot air (fast over the fire, slowing above it),
// jostled by it, cooling as they go
const EMBERS = 56;
function throwEmbers(own, U, sec, state) {
  const A = own.uEmA.value, B = own.uEmB.value;
  const list = state.list || (state.list = Array.from({ length: EMBERS }, () => ({ age: 9, life: 1 })));
  const live = U.uLive.value, t = U.uTime.value;
  state.due = (state.due || 0) + sec * live * (5 + 13 * U.uHeat.value + 16 * U.uHats.value + 22 * U.uDrop.value) + (U.uPunch.value > (state.last || 0) + 0.2 ? 3 : 0);
  state.last = U.uPunch.value;
  list.forEach((e, i) => {
    e.age += sec;
    if (e.age >= e.life && state.due >= 1) {
      state.due -= 1;
      const r = Math.random;
      Object.assign(e, { age: 0, life: 1.1 + 2.4 * r() ** 1.5, x: (r() - 0.5) * 0.3, y: -0.2 + 0.2 * r(), vx: (r() - 0.5) * 0.12, vy: 0.1 + 0.16 * r(), size: 0.35 + 0.65 * r() ** 2, ph: r() * 40 });
    }
    if (e.age >= e.life) { B[i].set(0, 0, 0, 0); return; }
    const lift = 0.62 * Math.exp(-Math.max(0, e.y + 0.05) * 3.4) * Math.exp(-Math.abs(e.x) * 3) + 0.05;
    const ax = 1.5 * Math.sin(e.y * 23 + t * 2.1 + e.ph) + 1.1 * Math.sin(e.y * 51 - t * 3.7 + e.ph * 2) - e.x * 0.6 + 0.12;
    e.vx += (ax * 0.55 - e.vx * 2.2) * sec;
    e.vy += (lift * (1 + 0.5 * U.uPunch.value) - e.vy) * 2.4 * sec;
    e.x += e.vx * sec;
    e.y += e.vy * sec;
    const k = e.age / e.life;
    A[i].set(e.x, e.y, e.x - e.vx * 0.007, e.y - e.vy * 0.007);
    B[i].set(e.size * (1 - 0.5 * k), 1 - k, Math.min(1, e.age * 12) * (1 - k) ** 0.7 * (0.7 + 0.3 * Math.sin(t * (11 + (e.ph % 9)) + e.ph)), 1);
  });
}

export default {
  name: "Burning Bush",
  scale: 1.5,
  uniforms: {
    uBush: (THREE) => makeBush(THREE),
    uSand: (THREE) => makeSand(THREE),
    uWay: (THREE) => makeWay(THREE),
    uEmA: (THREE) => Array.from({ length: EMBERS }, () => new THREE.Vector4()),
    uEmB: (THREE) => Array.from({ length: EMBERS }, () => new THREE.Vector4()),
  },
  frame(own, U, L, sec, state) {
    throwEmbers(own, U, sec, state);
  },
  fs: /* glsl */ `
uniform sampler2D uBush, uSand, uWay;
uniform vec4 uEmA[${EMBERS}], uEmB[${EMBERS}];
const vec2 S = vec2(0.42, 0.33);     // the bush's square, in screen units
const vec2 BASE = vec2(0.0, -0.225); // where it stands
const float HZ = -0.075;             // the horizon
const float EYE = 0.16;              // the eye's height over the sand
vec3 blackbody(float t) {
  t = clamp(t, 0.0, 2.0);
  vec3 c = vec3(0.9, 0.12, 0.01) * smoothstep(0.0, 0.3, t);
  c = mix(c, vec3(1.0, 0.42, 0.06), smoothstep(0.25, 0.7, t));
  c = mix(c, vec3(1.0, 0.78, 0.3), smoothstep(0.65, 1.2, t));
  c = mix(c, vec3(1.0, 0.95, 0.82), smoothstep(1.15, 1.8, t));
  return c;
}
vec4 bush(vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  vec2 m = smoothstep(0.0, 0.04, uv) * smoothstep(1.0, 0.96, uv);
  return texture2D(uBush, uv) * vec4(1.0, vec3(m.x * m.y));
}
// one size of stars: a point in some of the cells, few bright and many faint, twinkling a little
vec3 starField(vec2 p, float cells, float share, float px, float gain) {
  vec2 g = p * cells, id = floor(g);
  if (hash21(id + 9.1) > share) return vec3(0.0);
  vec2 pos = (id + 0.2 + 0.6 * hash22(id)) / cells;
  float lum = 0.12 + pow(hash21(id + 3.7), 9.0);
  float d = length(p - pos) / px, r = 0.62 + 0.55 * lum;
  float tw = 0.85 + 0.15 * sin(uTime * (1.0 + 2.0 * hash21(id + 1.3)) + 40.0 * hash21(id));
  return mix(vec3(1.0, 0.8, 0.62), vec3(0.72, 0.83, 1.0), hash21(id + 5.5)) * lum * gain * tw * exp(-d * d / (2.0 * r * r));
}
float dune(float x, float seed) { return noise2(vec2(x + seed, seed)) * 0.7 + noise2(vec2(x * 2.3 + seed, 4.0)) * 0.25; }
vec3 scene(vec2 p) {
  p /= uZoom;
  float tm = uTime;
  float H = (0.85 + 0.32 * uHeat + 0.3 * uBass + 0.25 * uBuild + 0.4 * uDrop) * (1.0 - 0.25 * uCalm) * (0.7 + 0.3 * uLive);
  float surge = uPunch;
  float flick = 0.84 + 0.1 * noise2(vec2(tm * 7.0, 1.0)) + 0.07 * noise2(vec2(tm * 17.0, 4.0)) + 0.13 * surge;
  float px = 1.0 / min(uRes.x, uRes.y) / uZoom;
  vec2 heart = BASE + vec2(0.0, 0.13);
  float fd = length((p - heart) * vec2(1.0, 0.85));

  // the desert night: the Milky Way standing over the dunes, stars down to the horizon
  float up = p.y - HZ;
  vec3 col = mix(vec3(0.03, 0.032, 0.06), vec3(0.006, 0.008, 0.022), smoothstep(0.0, 0.42, up));
  if (up > -0.02) {
    vec2 q = rot(-0.62) * (p - vec2(0.12, 0.24));
    float bend = q.y + 0.07 * (noise2(vec2(q.x * 2.2, 3.0)) - 0.5);
    float band = exp(-bend * bend / 0.013);
    vec2 way = texture2D(uWay, vec2(q.x / 2.4, bend / 0.8) + 0.5).rg;
    float cloud = way.r, lane = way.g * exp(-bend * bend / 0.0035);
    col += (vec3(0.17, 0.16, 0.22) * cloud + vec3(0.17, 0.1, 0.055) * exp(-dot(q, q) * 7.0) * cloud) * band * (0.35 + 1.3 * smoothstep(0.3, 0.75, cloud)) * (1.0 - 0.6 * lane) * 0.42;
    vec3 st = starField(p, 46.0, 0.3, px, 1.1) + starField(p + 3.3, 95.0, 0.34 + 0.2 * band, px, 0.75) + starField(p + 7.1, 210.0, 0.16 + 0.55 * band * (1.0 - lane), px, 0.42);
    col += st * smoothstep(0.0, 0.1, up) * (1.0 - 0.75 * exp(-fd * 5.0));
  }
  // the fire's light in the air round it
  float aura = (0.62 * exp(-fd * 9.5) + 0.12 * exp(-fd * 4.8)) * H * flick;
  vec3 warm = vec3(1.0, 0.4, 0.1);
  col += warm * aura * 0.85;

  // dunes: far ones only outlines against the stars, a nearer one catching the fire
  vec3 near = vec3(0.0);
  if (abs(p.y - HZ) < 0.1) {
  float d1 = HZ + 0.004 + 0.1 * pow(dune(p.x * 2.4, 3.0), 1.7), d2 = HZ - 0.004 + 0.06 * pow(dune(p.x * 1.9, 11.0), 1.4) * smoothstep(0.08, 0.5, abs(p.x + 0.05));
  col = mix(col, vec3(0.017, 0.017, 0.03) + warm * 0.018 * H * flick * exp(-abs(p.x) * 2.0), sat((d1 - p.y) / px + 0.5));
  float slope = (dune((p.x + 0.004) * 1.9, 11.0) - dune((p.x - 0.004) * 1.9, 11.0)) / 0.008;
  near = vec3(0.022, 0.02, 0.028) + warm * 0.11 * H * flick * exp(-abs(p.x) * 2.6) * sat(0.45 + 0.25 * slope * sign(p.x)) * smoothstep(-0.02, 0.02, p.y - HZ + 0.02);
  col = mix(col, near, sat((d2 - p.y) / px + 0.5));
  }

  // the sand
  float edge = HZ - 0.004;
  if (p.y < edge) {
    float z = EYE / (HZ - p.y), zb = EYE / (HZ - BASE.y);
    vec2 g = vec2(p.x * z, z);
    vec4 sd = texture2D(uSand, g / ${TILE.toFixed(2)});
    vec3 n = normalize(vec3(1.0 - 2.0 * sd.r + 0.004, 1.0, 1.0 - 2.0 * sd.g + 0.004));
    // fire a little above the sand, wavering; what its light reaches falls off with distance
    vec3 L = vec3(0.03 * sin(tm * 5.0), 0.17 + 0.03 * surge, zb) - vec3(g.x, 0.0, g.y);
    float d2f = dot(L, L);
    L *= inversesqrt(d2f);
    float nl = max(0.0, dot(n, L));
    float grain = 0.72 + 0.42 * sd.b;
    vec3 tone = vec3(0.86, 0.66, 0.46) * grain;
    // the branches' shadows, thrown outward and swaying with the flames
    vec2 away = normalize(vec2(g.x, g.y - zb) + 1e-4);
    float rays = 0.7 + 0.3 * smoothstep(0.25, 0.7, noise2(away * 5.0 + vec2(0.3 * sin(tm * 2.7), tm * 0.3)));
    vec3 lit = vec3(1.0, 0.53, 0.21) * nl * rays * H * flick * 0.4 / (0.1 + d2f * 1.9);
    vec3 night = vec3(0.06, 0.068, 0.11) * (0.4 + 0.6 * max(0.0, dot(n, normalize(vec3(-0.5, 0.75, 0.4)))));
    vec3 earth = tone * (lit + night);
    float foot = length(vec2(g.x * 0.8, (g.y - zb) * 1.2));
    earth *= 1.0 - 0.55 * exp(-foot * foot * 160.0); // it stands in the sand
    earth += vec3(1.0, 0.25, 0.04) * step(0.93, hash21(floor(g * 85.0))) * exp(-foot * 11.0) * (0.4 + 0.6 * noise2(vec2(tm * 1.3, hash21(floor(g * 85.0)) * 90.0))) * 0.8; // fallen embers
    col = mix(earth, near, smoothstep(edge - 0.01, edge, p.y));
    col += warm * aura * 0.22;
  }

  vec2 uv = (p - BASE) / S + vec2(0.5, 0.035);
  vec4 b0 = bush(uv);
  b0.r *= smoothstep(0.03, 0.05, uv.y + 0.008 * sin(uv.x * 60.0)); // the sand covers its foot
  // the fire: the branches' glow carried upward and torn into tongues by turbulence
  float fire = 0.0, root = 0.0;
  if (uv.x > -0.2 && uv.x < 1.2 && uv.y > 0.0 && uv.y < 2.1) {
    vec2 q = vec2(uv.x * 5.0, uv.y * 3.0 - tm * (1.5 + 0.7 * H));
    float w1 = fbm2(q * 0.8 + vec2(0.0, -tm * 0.3));
    vec2 warp = vec2(fbm2(q * 1.3 + 4.0) - 0.5, 0.0) * (0.06 + 0.13 * uv.y);
    warp.x += (uv.x - 0.5) * 0.1 * uv.y; // the hot air draws the tongues together
    float hgt = 0.05 + 0.05 * H + 0.04 * surge;
    float src = 0.0;
    for (int i = 0; i < 9; i++) {
      float fi = float(i);
      vec2 su = uv + warp * (0.4 + 0.15 * fi) - vec2(0.0, fi * hgt);
      vec4 bb = bush(su);
      float twig = su.x > 0.0 && su.x < 1.0 && su.y > 0.0 && su.y < 1.0 ? texture2D(uBush, su, 2.5).r : 0.0; // the twigs carry flame too
      src += (bb.g * 0.55 + twig * 0.6 + bb.b * 0.16) * exp(-fi * 0.33);
    }
    src /= 2.6;
    float tongues = fbm2(q * 1.7 + vec2(w1 * 1.6, 0.0));
    fire = src * smoothstep(0.38, 0.92, tongues + src * 0.32) * H * 1.75;
    // the root of the fire: clear and blue where it is hottest, licking up between the stems
    float lick = 0.6 + 0.8 * fbm2(vec2(uv.x * 16.0, uv.y * 7.0 - tm * 2.6));
    root = (bush(uv + vec2(warp.x * 0.3, 0.0)).b * 0.8 + 0.5 * exp(-pow((uv.x - 0.5) / 0.17, 2.0))) * smoothstep(0.36 * lick, 0.03, uv.y) * smoothstep(0.015, 0.05, uv.y) * H * flick;
  }
  // the wood: charred, embers breathing in it, rimmed by the fire's light; never consumed
  float ember = (0.25 + 0.75 * noise2(uv * 14.0 + vec2(0.0, -tm * 0.2))) * (0.7 + 0.3 * noise2(vec2(tm * 1.5, uv.x * 5.0)));
  vec3 wood = vec3(0.016, 0.01, 0.008) + vec3(0.9, 0.16, 0.02) * ember * 0.26 * (0.5 + 0.5 * H) * smoothstep(0.4, 0.9, b0.g);
  col = mix(col, wood, b0.r);
  float blue = sat(root * 1.25);
  vec3 flame = blackbody(fire * 1.25) * fire * 1.35 * (1.0 - 0.86 * blue);
  flame += (vec3(0.0, 0.2, 1.0) * root * 0.75 + vec3(0.1, 0.6, 1.0) * pow(root, 3.0) * 0.32);
  col += flame * (1.0 - 0.9 * b0.r); // the wood stays dark against its own fire

  // embers: each one thrown out of the fire, carried up on the hot air, wandering, cooling from gold to red
  if (p.y > BASE.y - 0.02 && abs(p.x) < 0.6) {
    vec3 em = vec3(0.0);
    for (int i = 0; i < ${EMBERS}; i++) {
      vec4 e = uEmB[i];
      vec2 w = p - uEmA[i].zw;
      if (e.z <= 0.0 || dot(w, w) > 0.0012) continue;
      vec2 v = uEmA[i].xy - uEmA[i].zw;
      float d = length(w - v * sat(dot(w, v) / max(1e-8, dot(v, v))));
      float sz = 0.0011 * e.x + px * 0.45;
      em += mix(vec3(1.0, 0.13, 0.015), vec3(1.0, 0.72, 0.3), e.y * e.y) * (exp(-d * d / (sz * sz)) * 1.9 + 0.11 * exp(-d / (sz * 3.2))) * e.z;
    }
    col += em * (0.85 + 0.4 * surge);
  }
  // a little smoke above, lit from beneath
  if (p.y > BASE.y + S.y * 0.8 && abs(p.x) < 0.7) {
    float sm = fbm2(vec2(p.x * 3.4, p.y * 2.2 - tm * 0.12)) * smoothstep(0.05, 0.3, p.y - BASE.y - S.y * 0.8) * exp(-abs(p.x) * 3.2);
    col = mix(col, col * 0.6 + vec3(0.3, 0.12, 0.035) * 0.14 * H, smoothstep(0.45, 0.85, sm) * 0.4);
  }
  return aces(col * 1.12);
}
`,
};
