// Deep space as an astrophotograph, for the 3D looks (Three.js and the renderer passed in).
//
// Drawn after real telescope pictures (ESO's Milky Way panoramas and Rho Ophiuchi field, Webb's Carina,
// Pillars, Stephan's Quintet and first deep field, Hubble's Ultra Deep Field, Orion and Westerlund 2, the
// Omega Nebula): what makes those read as real is
// - stars: tens of thousands of pin-sharp points, very many faint and very few bright (a steep power law),
//   blue-white to amber, the brightest with diffraction spikes; more of them toward the galactic band;
// - the Milky Way: a soft band of unresolved stars, warm at the bulge, cut by brown-black dust lanes with
//   fine filaments;
// - nebulae: layered gas with sharp bright ridges and soft glow (pink hydrogen, teal oxygen, Webb's
//   orange dust with blue haze), dark knots in front of them;
// - distant galaxies: tiny amber smudges in the black;
// - the black itself is never flat: a faint tint and grain.
//
// The gas and the stars are kept apart, each star with its own rank, so a sky can be cleaned of stars one by one, the
// faint first, down to a handful (clean: 0 all of them, 1 none).
//
// It is worked out once per sky, at screen resolution (a little more, for drift), into a texture, a strip
// at a time over a few dozen frames so nothing stutters, then drawn behind everything as one image. A new
// sky (another region, another palette) is baked into the second texture and crossfaded in.

const BAKE_VS = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const BAKE_FS = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;       // texels
uniform float uSeed;
uniform vec4 uBand;      // angle, offset, width, strength
uniform float uBulge;    // where along the band the bulge sits
uniform vec4 uNebP[3];   // x, y, radius, strength
uniform vec3 uNebA[3];
uniform vec3 uNebB[3];
uniform vec4 uBright[20]; // x, y, brightness, temperature
uniform float uGalaxies;
uniform float uDust;
uniform float uPart;     // 0 the gas, 1 the stars (their ranks in alpha)

float h21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21) + uSeed * 0.013);
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
vec2 h22(vec2 p) {
  float a = h21(p);
  return vec2(a, h21(p + a + 17.1));
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) { s += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return s;
}
float ridged(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) { s += a * (1.0 - abs(noise(p) * 2.0 - 1.0)); p = p * 2.07 + 5.3; a *= 0.5; }
  return s;
}
vec3 starCol(float t) {
  vec3 c = mix(vec3(1.0, 0.6, 0.36), vec3(1.0, 0.93, 0.84), smoothstep(0.0, 0.45, t));
  return mix(c, vec3(0.72, 0.82, 1.0), smoothstep(0.55, 1.0, t));
}
float gRank = 0.0; // the rank of the star here: 0 goes first, 1 last
// one layer of stars: a star in each cell, kept clear of the cell's edge, so no neighbours need checking
vec3 stars(vec2 p, float cells, float density, float gain, float px) {
  vec2 g = p * cells;
  vec2 id = floor(g);
  vec2 r = h22(id);
  float lum = pow(h21(id + 3.7), 28.0) * gain;
  if (h21(id + 9.1) > density) return vec3(0.0);
  vec2 pos = (id + 0.2 + r * 0.6) / cells;
  float d = length(p - pos) * px; // texels
  float sig = 0.42 + 0.6 * sqrt(min(1.0, lum));
  float faint = 0.003 + 0.022 * pow(h21(id + 8.3), 4.0);
  if (d < 4.0) gRank = max(gRank, 0.05 + 0.90 * pow(h21(id + 6.1), 1.0 / (1.0 + 2.0 * min(1.0, lum))));
  return starCol(h21(id + 5.5)) * (lum + faint) * exp(-d * d / (2.0 * sig * sig));
}
// distant galaxies: tiny amber smudges
vec3 galaxies(vec2 p, float px, float dust) {
  vec2 gg = p * 34.0, gid = floor(gg);
  if (h21(gid + 2.2) >= uGalaxies) return vec3(0.0);
  vec2 gp = (gid + 0.25 + h22(gid + 4.4) * 0.5) / 34.0, gd = (p - gp) * px;
  float ga = h21(gid + 6.6) * 3.1416;
  gd = mat2(cos(ga), -sin(ga), sin(ga), cos(ga)) * gd;
  float sz = 1.2 + 3.0 * h21(gid + 8.8), e = 0.35 + 0.6 * h21(gid + 1.9);
  float gl = exp(-(gd.x * gd.x + gd.y * gd.y / (e * e)) / (sz * sz));
  return mix(vec3(1.0, 0.72, 0.42), vec3(0.85, 0.85, 1.0), h21(gid + 0.7)) * gl * 0.09 * (1.0 - dust);
}
void main() {
  float aspect = uRes.x / uRes.y;
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0); // units of the texture's height
  float px = uRes.y;
  // the black: faint tint and large soft grain
  vec3 col = mix(vec3(0.006, 0.007, 0.016), vec3(0.012, 0.008, 0.007), fbm(p * 0.7 + 3.0));

  // the galactic band
  vec2 bd = vec2(cos(uBand.x), sin(uBand.x));
  float along = dot(p, bd);
  float d = dot(p, vec2(-bd.y, bd.x)) - uBand.y + (fbm(vec2(along * 1.3, uSeed)) - 0.5) * 0.22;
  float band = exp(-d * d / (uBand.z * uBand.z));
  float bulge = exp(-pow(along - uBulge, 2.0) / 0.35) * exp(-d * d / (uBand.z * uBand.z * 2.5));
  float clump = 0.45 + 0.75 * fbm(p * 5.0 + 7.0) + 0.35 * fbm(p * 22.0);
  vec3 mw = mix(vec3(0.62, 0.68, 0.82), vec3(1.0, 0.84, 0.6), clamp(bulge * 1.4, 0.0, 1.0));
  col += mw * (band * 0.5 + bulge * 0.9) * clump * uBand.w * 0.2;
  // dust lanes, along the band, filaments off them
  vec2 q = vec2(along, d) * vec2(2.2, 5.0);
  q += vec2(fbm(q * 1.5 + 2.0), fbm(q * 1.5 + 9.0)) * 0.9;
  float lane = smoothstep(0.58, 0.86, ridged(q)) * smoothstep(1.6, 0.0, abs(d) / uBand.z);
  float fil = smoothstep(0.7, 0.95, ridged(p * 9.0 + q)) * band;
  float dust = clamp((lane + fil * 0.5) * uDust, 0.0, 1.0);

  // nebulae
  for (int i = 0; i < 3; i++) {
    vec4 P = uNebP[i];
    if (P.w <= 0.0) continue;
    vec2 n = (p - P.xy) / P.z;
    vec2 w = vec2(fbm(n * 1.6 + float(i) * 7.0), fbm(n * 1.6 + 31.0 + float(i)));
    vec2 nw = n + (w - 0.5) * 1.6;
    float mask = smoothstep(1.15, 0.15, length(nw * vec2(1.0, 1.25)));
    float gas = fbm(nw * 2.2 + 4.0);
    float glow = pow(smoothstep(0.35, 0.85, gas), 1.8) * mask;
    float ridge = pow(1.0 - abs(fbm(nw * 3.4 + 12.0) * 2.0 - 1.0), 10.0) * mask;
    vec3 ink = mix(uNebA[i], uNebB[i], smoothstep(0.3, 0.7, fbm(nw * 1.3 + 50.0)));
    col += ink * (glow * 0.7 + ridge * 0.4) * P.w;
    // dark knots and pillars in front of the gas
    float knot = smoothstep(0.6, 0.72, fbm(nw * 3.0 + 77.0)) * mask;
    dust = max(dust, knot * 0.85 * P.w);
  }
  // the dust swallows the light behind it and browns what it lets through
  col *= 1.0 - dust * 0.88;
  col += vec3(0.05, 0.028, 0.014) * dust * (1.0 - dust) * band * uBand.w;

  // stars: denser toward the band, dimmed behind dust
  float dens = 0.35 + 0.65 * band;
  // airy: most of the sky is black between them, the band fuller
  if (uPart < 0.5) { gl_FragColor = vec4(max(col + galaxies(p, px, dust) + (h21(vUv * uRes + 0.5) - 0.5) / 255.0, 0.0), 1.0); return; }
  col = vec3(0.0); gRank = 0.0;
  vec3 s = stars(p, 260.0, 0.12 + 0.38 * dens, 1.8, px);
  s += stars(p + 3.1, 150.0, 0.18 + 0.3 * dens, 3.0, px);
  s += stars(p + 7.7, 70.0, 0.42, 5.0, px);
  s += stars(p + 1.3, 520.0, 0.03 + 0.4 * band, 0.8, px) * 0.7;
  col += s * (1.0 - dust * 0.85);

  // the brightest stars: a core, a soft halo and Webb's six spikes
  for (int i = 0; i < 20; i++) {
    vec4 B = uBright[i];
    if (B.z <= 0.0) continue;
    vec2 v = (p - B.xy) * px;
    float r = length(v);
    vec3 c = starCol(B.w);
    float core = exp(-r * r / (2.0 * pow(1.0 + 1.6 * B.z, 2.0)));
    float halo = exp(-r / (6.0 + 14.0 * B.z)) * 0.12;
    float sp = 0.0;
    for (int k = 0; k < 3; k++) {
      float a = float(k) * 1.0472 + 1.5708;
      vec2 dir = vec2(cos(a), sin(a));
      float t = abs(dot(v, dir));
      float o = abs(dot(v, vec2(-dir.y, dir.x)));
      sp += exp(-o * o / 0.6) * exp(-t / (18.0 + 70.0 * B.z));
    }
    float hz = exp(-v.y * v.y / 0.4) * exp(-abs(v.x) / (8.0 + 30.0 * B.z)) * 0.5;
    vec3 b = c * (core * 1.6 + halo + (sp + hz) * 0.45) * B.z; if (b.g > max(col.g, 0.004)) gRank = 0.80 + 0.012 * float(i) * step(0.3, B.z); col += b;
  }
  gl_FragColor = vec4(max(col, 0.0), gRank);
}`;

const SHOW_VS = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`;

const SHOW_FS = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uA;
uniform sampler2D uB;
uniform sampler2D uAs;
uniform sampler2D uBs;
uniform float uClean, uGas;
uniform float uMix, uBright, uMargin;
uniform vec2 uScale;   // zoom of each sky (A, B)
uniform vec2 uShift;   // heading
uniform float uTurn;
vec2 place(vec2 uv, float scale) {
  vec2 c = uv - 0.5;
  float s = sin(uTurn), k = cos(uTurn);
  c = mat2(k, -s, s, k) * c;
  return c / (uMargin * scale) + 0.5 + uShift;
}
void main() {
  vec2 pa = place(vUv, uScale.x), pb = place(vUv, uScale.y);
  vec4 sa = texture2D(uAs, pa), sb = texture2D(uBs, pb);
  float w = 0.05, c = uClean * 1.1 - w; // a star goes out softly as the line passes its rank
  vec3 a = texture2D(uA, pa).rgb * uGas + sa.rgb * smoothstep(c, c + w, sa.a);
  vec3 b = texture2D(uB, pb).rgb * uGas + sb.rgb * smoothstep(c, c + w, sb.a);
  gl_FragColor = vec4(mix(a, b, uMix) * uBright, 1.0);
}`;

// palettes after the references
const PALETTES = [
  { name: "carina", inks: [[[0.85, 0.42, 0.16], [0.22, 0.38, 0.95]], [[0.7, 0.3, 0.12], [0.95, 0.7, 0.4]]], band: 0.5, dust: 0.8, galaxies: 0.08 },
  { name: "orion", inks: [[[0.95, 0.28, 0.42], [1.0, 0.62, 0.4]], [[0.55, 0.2, 0.5], [0.95, 0.4, 0.5]]], band: 0.4, dust: 0.6, galaxies: 0.06 },
  { name: "omega", inks: [[[0.18, 0.7, 0.66], [0.9, 0.35, 0.5]], [[0.3, 0.55, 0.45], [0.2, 0.45, 0.8]]], band: 0.6, dust: 0.7, galaxies: 0.05 },
  { name: "core", inks: [[[0.95, 0.35, 0.45], [0.95, 0.55, 0.35]], [[0.4, 0.5, 0.95], [0.95, 0.75, 0.45]]], band: 1.4, dust: 1.0, galaxies: 0.03 },
  { name: "deep", inks: [[[0.4, 0.45, 0.95], [0.8, 0.5, 0.9]], [[0.6, 0.4, 0.3], [0.3, 0.4, 0.8]]], band: 0.15, dust: 0.3, galaxies: 0.35 },
  { name: "ophiuchus", inks: [[[0.32, 0.5, 1.0], [1.0, 0.7, 0.3]], [[0.9, 0.25, 0.25], [0.95, 0.75, 0.45]]], band: 0.9, dust: 1.0, galaxies: 0.04 },
];

const STRIPS = 24;

export function createDeepSky(THREE, renderer) {
  const quad = new THREE.PlaneGeometry(2, 2);
  const bu = {
    uRes: { value: new THREE.Vector2(1, 1) },
    uSeed: { value: 0 },
    uBand: { value: new THREE.Vector4() },
    uBulge: { value: 0 },
    uNebP: { value: [0, 1, 2].map(() => new THREE.Vector4()) },
    uNebA: { value: [0, 1, 2].map(() => new THREE.Color()) },
    uNebB: { value: [0, 1, 2].map(() => new THREE.Color()) },
    uBright: { value: Array.from({ length: 20 }, () => new THREE.Vector4()) },
    uGalaxies: { value: 0.1 },
    uDust: { value: 1 },
    uPart: { value: 0 },
  };
  const bakeMesh = new THREE.Mesh(quad, new THREE.ShaderMaterial({ vertexShader: BAKE_VS, fragmentShader: BAKE_FS, uniforms: bu, depthTest: false, depthWrite: false }));
  bakeMesh.frustumCulled = false;
  const bakeScene = new THREE.Scene();
  bakeScene.add(bakeMesh);
  const bakeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const MARGIN = 1.1;
  const targets = [null, null], stars = [null, null]; // each sky: its gas, and its stars
  let size = [0, 0];
  const su = {
    uA: { value: null }, uB: { value: null }, uAs: { value: null }, uBs: { value: null }, uClean: { value: 0 }, uGas: { value: 1 }, uMix: { value: 0 }, uBright: { value: 0 }, uMargin: { value: MARGIN },
    uScale: { value: new THREE.Vector2(1, 1) }, uShift: { value: new THREE.Vector2() }, uTurn: { value: 0 },
  };
  const mesh = new THREE.Mesh(quad, new THREE.ShaderMaterial({ vertexShader: SHOW_VS, fragmentShader: SHOW_FS, uniforms: su, depthTest: false, depthWrite: false, toneMapped: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  let front = 0; // the target on show
  let baking = null; // { target index, strip }
  let fade = 1;
  let ages = [0, 0];
  let fadeIn = 0;

  function fit() {
    const c = renderer.domElement;
    const w = Math.min(4096, Math.max(1024, Math.ceil(c.width * MARGIN)));
    const h = Math.min(4096, Math.max(640, Math.ceil(c.height * MARGIN)));
    if (targets[0] && w <= size[0] * 1.15 && h <= size[1] * 1.15) return false;
    size = [w, h];
    for (let i = 0; i < 2; i += 1) {
      for (const list of [targets, stars]) {
        if (list[i]) list[i].dispose();
        list[i] = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      }
    }
    return true;
  }

  function design(seed) {
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const pal = PALETTES[Math.floor(rnd() * PALETTES.length)];
    const aspect = size[0] / size[1];
    bu.uSeed.value = rnd() * 1000;
    bu.uBand.value.set(rnd() * Math.PI, (rnd() - 0.5) * 0.7, 0.09 + rnd() * 0.08, pal.band * (0.7 + rnd() * 0.5));
    bu.uBulge.value = (rnd() - 0.5) * aspect;
    const nNeb = pal.name === "deep" ? 1 : 1 + Math.floor(rnd() * 3);
    for (let i = 0; i < 3; i += 1) {
      const ink = pal.inks[i % pal.inks.length];
      bu.uNebP.value[i].set((rnd() - 0.5) * aspect * 0.95, (rnd() - 0.5) * 0.85, 0.22 + rnd() * 0.35, i < nNeb ? (0.35 + rnd() * 0.55) * (i === 0 ? 1 : 0.6) : 0);
      bu.uNebA.value[i].setRGB(...ink[0]);
      bu.uNebB.value[i].setRGB(...ink[1]);
    }
    const nBright = 6 + Math.floor(rnd() * 10);
    for (let i = 0; i < 20; i += 1) bu.uBright.value[i].set((rnd() - 0.5) * aspect, rnd() - 0.5, i < nBright ? 0.15 + Math.pow(rnd(), 3) * 0.85 : 0, rnd());
    bu.uGalaxies.value = pal.galaxies;
    bu.uDust.value = pal.dust;
    return pal.name;
  }

  // start baking a new sky into the target not on show (the first one goes straight to the front)
  function next(seed = Math.floor(Math.random() * 1e6)) {
    fit();
    const into = su.uA.value ? 1 - front : front;
    design(seed);
    bu.uRes.value.set(size[0], size[1]);
    baking = { into, strip: 0 };
  }

  function bakeStrip() {
    const prevTarget = renderer.getRenderTarget();
    const prevAuto = renderer.autoClear;
    const h = Math.ceil(size[1] / STRIPS);
    const y = baking.strip * h;
    renderer.autoClear = false;
    [targets[baking.into], stars[baking.into]].forEach((t, k) => {
      bu.uPart.value = k;
      t.scissorTest = true;
      t.scissor.set(0, y, size[0], h);
      t.viewport.set(0, 0, size[0], size[1]);
      renderer.setRenderTarget(t);
      renderer.render(bakeScene, bakeCam);
      t.scissorTest = false;
    });
    renderer.setRenderTarget(prevTarget);
    renderer.autoClear = prevAuto;
    baking.strip += 1;
    if (baking.strip >= STRIPS) {
      const into = baking.into;
      baking = null;
      ages[into] = 0;
      if (!su.uA.value) {
        su.uA.value = su.uB.value = targets[into].texture;
        su.uAs.value = su.uBs.value = stars[into].texture;
        front = into;
        fade = 1;
      } else {
        // crossfade: A shows the old, B the new
        su.uA.value = targets[front].texture;
        su.uB.value = targets[into].texture;
        su.uAs.value = stars[front].texture;
        su.uBs.value = stars[into].texture;
        su.uScale.value.x = 1 + ages[front];
        front = into;
        fade = 0;
      }
    }
  }

  return {
    mesh,
    next,
    get baking() {
      return !!baking;
    },
    // each frame: bake a strip if a sky is on its way; the crossfade; a slow zoom as you travel; heading
    update({ sec, travel = 0, shiftX = 0, shiftY = 0, turn = 0, bright = 1, clean = 0, gas = 1 }) {
      if (baking) bakeStrip();
      if (fade < 1) {
        fade = Math.min(1, fade + sec / 8);
        su.uMix.value = fade * fade * (3 - 2 * fade);
        if (fade >= 1) {
          su.uA.value = su.uB.value;
          su.uAs.value = su.uBs.value;
          su.uMix.value = 0;
        }
      }
      // the sky grows very slowly as you fly into it (to 9% over a few minutes)
      ages[front] = Math.min(0.09, ages[front] + travel * 0.0004);
      if (fade >= 1) su.uScale.value.set(1 + ages[front], 1 + ages[front]);
      else su.uScale.value.y = 1 + ages[front];
      const lim = 0.5 - 0.5 / (MARGIN * Math.min(su.uScale.value.x, su.uScale.value.y)) - 0.002; // never past the picture's edge
      su.uShift.value.set(Math.max(-lim, Math.min(lim, shiftX)), Math.max(-lim, Math.min(lim, shiftY)));
      su.uTurn.value = turn;
      su.uClean.value = clean;
      su.uGas.value = gas;
      fadeIn = su.uA.value ? Math.min(1, fadeIn + sec / 1.5) : 0;
      su.uBright.value = bright * fadeIn;
    },
    resize() {
      if (fit() && su.uA.value) {
        su.uA.value = su.uB.value = su.uAs.value = su.uBs.value = null;
        next();
      }
    },
    dispose() {
      for (const t of [...targets, ...stars]) if (t) t.dispose();
      quad.dispose();
      bakeMesh.material.dispose();
      mesh.material.dispose();
    },
  };
}
