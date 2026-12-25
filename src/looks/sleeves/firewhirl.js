// The burning bush (Underhead, "Whirlrain of Fire"; the sleeve is a plain label, so the scene is the
// title): far out in a sand desert at night, under a clear dark sky, a low thorn bush burns and is not consumed.
// It grows straight out of the sand; the fire holds to every branch and streams up off it in threads and
// tongues, gold at the wood and red at the tips, with a trace of blue where the stems leave the ground (as
// in photographs of wood fires); a warm glow stands round it and lies on the flat grainy sand. Embers fly up out of it as from a real fire: thrown, carried on the hot air, cooling red.
// On the music: the flames climb with the heat and the bass, surge up on each kick, grow taller in a
// build and bloom on a drop; a breakdown burns low and steady; the hats throw embers.
// The bush is drawn once in the browser (branches, twigs and thorns on a canvas, with the hot
// gas standing off them); the shader waves and tears that gas, smooth at any resolution.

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
  // the silhouette (r), and the hot gas standing off every branch, thickest at the wood and thinning upward:
  // a short plume (g) and a tall one (b). It starts on the wood itself, never beneath it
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
  const plume = (len, gain, soft) => {
    const up = new Float32Array(N * N), keep = Math.exp(-1 / (N * len));
    for (let x = 0; x < N; x += 1) {
      let v = 0;
      for (let y = N - 1; y >= 0; y -= 1) {
        v = v * keep + a[y * N + x] * gain * (1 - v);
        up[y * N + x] = v;
      }
    }
    return blur(up, soft);
  };
  const near = plume(0.055, 0.075, 2);
  const far = plume(0.2, 0.02, 4);
  for (let i = 0; i < N * N; i += 1) {
    img.data[i * 4] = Math.round(a[i] * 255);
    img.data[i * 4 + 1] = Math.round(Math.min(1, near[i]) * 255);
    img.data[i * 4 + 2] = Math.round(Math.min(1, far[i]) * 255);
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

// a square of sand that repeats: flat, only its grains. Their slopes across and away (r, g), and light
// and dark grains (b)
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
    H[y * N + x] = noise(u, v, 128, 5) * 0.0011 + noise(u, v, 256, 6) * 0.0012 + noise(u, v, 24, 7) * 0.0016;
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
  scale: 1.35,
  uniforms: {
    uBush: (THREE) => makeBush(THREE),
    uSand: (THREE) => makeSand(THREE),
    uEmA: (THREE) => Array.from({ length: EMBERS }, () => new THREE.Vector4()),
    uEmB: (THREE) => Array.from({ length: EMBERS }, () => new THREE.Vector4()),
  },
  frame(own, U, L, sec, state) {
    throwEmbers(own, U, sec, state);
  },
  fs: /* glsl */ `
uniform sampler2D uBush, uSand;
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
// the plumes; above the drawing they go on thinning
vec2 plume(vec2 uv) {
  float over = max(0.0, uv.y - 0.985);
  vec2 m = vec2(smoothstep(0.0, 0.03, uv.x) * smoothstep(1.0, 0.97, uv.x));
  return texture2D(uBush, vec2(uv.x, clamp(uv.y, 0.004, 0.985))).gb * m * exp(-over / vec2(0.07, 0.24));
}
// one size of stars: a point in some of the cells, few bright and many faint, twinkling a little
vec3 starField(vec2 p, float cells, float share, float px, float gain) {
  vec2 g = p * cells, id = floor(g);
  if (hash21(id + 9.1) > share) return vec3(0.0);
  vec2 pos = (id + 0.2 + 0.6 * hash22(id)) / cells;
  float lum = 0.1 + pow(hash21(id + 3.7), 7.0);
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

  // the desert night: near black, a breath paler low down, a few stars of very different brightness, drowned
  // by the haze near the ground and by the fire's glare
  float up = max(p.y - HZ, 0.0);
  vec3 col = mix(vec3(0.0125, 0.0135, 0.023), vec3(0.0022, 0.0028, 0.0068), 1.0 - exp(-up * 6.0));
  if (p.y > HZ) {
    vec3 st = starField(p, 15.0, 0.42, px * 1.2, 1.5) + starField(p + 3.3, 40.0, 0.3, px * 1.05, 0.8);
    col += st * smoothstep(0.03, 0.3, up) * (1.0 - 0.95 * exp(-fd * fd * 7.0));
  }
  // the fire's light in the air round it
  float aura = (0.5 * exp(-fd * 11.0) + 0.075 * exp(-fd * 4.6)) * H * flick;
  vec3 warm = vec3(1.0, 0.4, 0.1);
  col += warm * aura * 0.85;

  // dunes: far ones only outlines against the stars, a nearer one catching the fire
  vec3 near = vec3(0.0);
  if (abs(p.y - HZ) < 0.1) {
  float d1 = HZ + 0.002 + 0.03 * pow(dune(p.x * 2.0, 3.0), 1.5), d2 = HZ - 0.004;
  col = mix(col, vec3(0.0075, 0.0075, 0.012) + warm * 0.012 * H * flick * exp(-abs(p.x) * 2.4), sat((d1 - p.y) / 0.004 + 0.5) * 0.8);
  near = vec3(0.009, 0.0085, 0.012) + warm * aura * 0.5 + warm * 0.035 * H * flick * exp(-abs(p.x) * 2.6);
  col = mix(col, near, sat((d2 - p.y) / px + 0.5));
  }

  // the sand
  float edge = HZ - 0.004;
  if (p.y < edge) {
    float z = EYE / (HZ - p.y), zb = EYE / (HZ - BASE.y);
    vec2 g = vec2(p.x * z, z);
    vec4 sd = mix(texture2D(uSand, g * 3.1 / ${TILE.toFixed(2)}), texture2D(uSand, rot(0.7) * g * 1.3 / ${TILE.toFixed(2)}), 0.4); // fine grains among coarser
    vec3 n = normalize(vec3((1.0 - 2.0 * sd.r + 0.004) * 0.8, 1.0, (1.0 - 2.0 * sd.g + 0.004) * 0.8));
    // fire a little above the sand, wavering; what its light reaches falls off with distance
    vec3 L = vec3(0.03 * sin(tm * 5.0), 0.2 + 0.03 * surge, zb) - vec3(g.x, 0.0, g.y);
    float d2f = dot(L, L);
    L *= inversesqrt(d2f);
    float nl = max(0.0, dot(n, L));
    float grain = (0.5 + 0.75 * sd.b) * (0.86 + 0.28 * fbm2(g * 2.3)); // and the ground's own faint patches
    vec3 tone = vec3(0.86, 0.66, 0.46) * grain;
    // the branches' shadows, thrown outward and swaying with the flames
    vec2 away = normalize(vec2(g.x, g.y - zb) + 1e-4);
    float rays = 0.9 + 0.1 * smoothstep(0.25, 0.7, noise2(away * 5.0 + vec2(0.3 * sin(tm * 2.7), tm * 0.3)));
    vec3 lit = vec3(1.0, 0.53, 0.21) * nl * rays * H * flick * 0.4 / (0.1 + d2f * 1.9);
    vec3 night = vec3(0.022, 0.025, 0.042) * (0.4 + 0.6 * max(0.0, dot(n, normalize(vec3(-0.5, 0.75, 0.4)))));
    vec3 earth = tone * (lit + night);
    float foot = length(vec2(g.x * 0.8, (g.y - zb) * 1.2));
    earth *= 1.0 - 0.55 * exp(-foot * foot * 160.0); // it stands in the sand
    earth += vec3(1.0, 0.25, 0.04) * step(0.93, hash21(floor(g * 85.0))) * exp(-foot * 11.0) * (0.4 + 0.6 * noise2(vec2(tm * 1.3, hash21(floor(g * 85.0)) * 90.0))) * 0.8; // fallen embers
    col = mix(earth, near, smoothstep(edge - 0.03, edge, p.y));
    col += warm * aura * 0.22;
  }

  vec2 uv = (p - BASE) / S + vec2(0.5, 0.035);
  vec4 b0 = bush(uv);
  b0.r *= smoothstep(0.03, 0.05, uv.y + 0.008 * sin(uv.x * 60.0)); // the sand covers its foot
  // the fire: gas burning off every branch. It holds to the wood, streams up in long threads, waves more the
  // higher it climbs, and tears into tongues where it thins
  float fire = 0.0, root = 0.0, body = 0.0;
  if (uv.x > -0.25 && uv.x < 1.25 && uv.y > 0.0 && uv.y < 2.4) {
    float tall = 0.55 + 0.75 * H + 0.35 * surge;
    float rise = tm * (1.35 + 0.45 * H);
    // how far over the wood this point stands (0 on it), read from the plume itself
    float d0 = sat(-log(max(plume(uv).y, 0.004)) * 0.2) + 0.35 * max(0.0, uv.y - 0.6);
    float wide = fbm2(vec2(uv.x * 2.6, uv.y * 1.5 - rise * 0.75)) - 0.5;
    float fine = fbm2(vec2(uv.x * 8.0 + wide * 2.0, uv.y * 3.2 - rise * 1.9) + 4.0) - 0.5;
    vec2 su = uv + vec2(wide * 0.42 + fine * 0.16 + (uv.x - 0.5) * 0.16, fine * 0.1) * d0;
    vec2 pl = plume(su);
    float v = max(pow(pl.y, 1.0 / tall) * 0.92, pl.x);
    float n = fbm2(vec2(uv.x * 9.0 + wide * 5.0 * d0, uv.y * 2.3 - rise * 1.55));
    float thread = fbm2(vec2(uv.x * 26.0 + fine * 7.0 * d0, uv.y * 3.4 - rise * 2.4) + 9.0);
    n = sat((n * 0.72 + thread * 0.28 - 0.2) / 0.55);
    fire = smoothstep(0.02, 0.6, v * 1.12 - n * (0.95 - 0.35 * v));
    body = v * (1.25 - 0.95 * thread) * smoothstep(1.35, 0.25, uv.y);
    fire *= min(1.0, H) * smoothstep(0.02, 0.06, uv.y);
    // its root: a thin clear blue only where the stems leave the sand, before the flame turns yellow
    float lick = 0.55 + 0.9 * fbm2(vec2(uv.x * 22.0, uv.y * 6.0 - tm * 2.2));
    root = plume(uv).x * smoothstep(0.13 * lick, 0.035, uv.y) * smoothstep(0.02, 0.045, uv.y) * smoothstep(0.24, 0.1, abs(uv.x - 0.5)) * flick;
  }
  // the wood: charred, embers breathing in it, rimmed by the fire's light; never consumed
  float ember = (0.25 + 0.75 * noise2(uv * 14.0 + vec2(0.0, -tm * 0.2))) * (0.7 + 0.3 * noise2(vec2(tm * 1.5, uv.x * 5.0)));
  vec3 wood = vec3(0.016, 0.01, 0.008) + vec3(0.9, 0.16, 0.02) * ember * 0.26 * (0.5 + 0.5 * H) * smoothstep(0.2, 0.8, b0.g);
  col = mix(col, wood, b0.r);
  vec3 flame = blackbody(fire * (0.42 + 1.15 * body)) * fire * (0.75 + 0.85 * body) * (1.0 - 0.6 * sat(root * 1.4));
  flame += vec3(0.05, 0.2, 0.95) * root * 0.62;
  col = mix(col, vec3(0.0), sat(fire * 1.1) * 0.9 * (1.0 - b0.r)); // the flame hides what stands behind it
  col += flame * (1.0 - 0.85 * b0.r); // the wood stays dark against its own fire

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
    col = mix(col, col * 0.6 + vec3(0.3, 0.12, 0.035) * 0.05 * H, smoothstep(0.5, 0.9, sm) * 0.2);
  }
  return aces(col * 1.12);
}
`,
};
