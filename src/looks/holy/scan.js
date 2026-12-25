// Holy Men's great head: a real scanned head ("Infinite, 3D Head Scan" by Lee Perry-Smith, CC BY 3.0, see
// data/holy/CREDITS.txt) worn by two hundred different men (holy/men.js), bald and beardless as on the
// sleeve. The skin is lit as skin: light spreads under it (red furthest), the scan's own pores and lines
// catch it, two layers of shine lie on it, and it shadows itself from a soft key light. Its colours are the
// sleeve's, melted into it. The next man rises through the current one from the chin to the crown: the
// bones flow from one into the other, and his colours run up ahead through the old like ink.
import { fetchData } from "../../core/util.js";
import { makeMen, shape, FACE_COUNT } from "./men.js";

const V = 3; // data/holy version: bump when the bake changes

let data = null;
const image = (src) =>
  new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error(`${src} did not load`));
    im.src = src;
  });

// resolves to the scan's data, fetched once per visit, or null if it could not be (the next call tries again)
export function loadScan() {
  if (!data) {
    const d = "data/holy/";
    data = Promise.all([fetchData(`${d}head.bin?v=${V}`, "arrayBuffer"), ...["skin.jpg", "normal.jpg", "spec.jpg", "mask.png"].map((f) => image(`${d}${f}?v=${V}`))])
      .then(([bin, skin, normal, spec, mask]) => ({ bin, skin, normal, spec, mask }))
      .catch(() => {
        data = null;
        return null;
      });
  }
  return data;
}

const COMMON = /* glsl */ `
uniform float uWave, uOn;
// how much of the next man is here: all of him below the wave, none above
float share(float y) { return uOn * (1.0 - smoothstep(uWave - 0.45, uWave + 0.45, y)); }`;

const SKIN_VS = /* glsl */ `
attribute vec3 posB, norB;
attribute float ao;
uniform mat4 uLight;
varying vec3 vN, vW, vS, vBase;
varying vec2 vUv;
varying float vAo, vK;
${COMMON}
void main() {
  vK = share(position.y);
  vec3 p = mix(position, posB, vK);
  vec3 n = normalize(mix(normal, norB, vK));
  vUv = uv;
  vAo = ao;
  vBase = p;
  vN = normalize(mat3(modelMatrix) * n);
  vec4 w = modelMatrix * vec4(p, 1.0);
  vW = w.xyz;
  vS = (uLight * vec4(p + n * 0.02, 1.0)).xyz * 0.5 + 0.5;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const LIGHT = /* glsl */ `
uniform sampler2D uShadow;
uniform vec3 uKeyDir, uKeyCol, uRimCol, uAmb;
uniform float uFlash, uGlow;
const vec3 RIM_L = vec3(-0.86, 0.12, -0.5);
const vec3 RIM_R = vec3(0.86, 0.12, -0.5);
const vec3 BOLT = vec3(0.0, -0.62, 0.78);
const vec3 BOLT_COL = vec3(0.75, 0.72, 1.25);
// the key light's shadow, soft: 16 taps on a spiral
const int TAPS = 16;
float shadow(vec3 s, float spread) {
  if (s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) return 1.0;
  float a = 0.0;
  for (int i = 0; i < TAPS; i++) {
    float r = sqrt((float(i) + 0.5) / float(TAPS)) * spread, t = float(i) * 2.39996;
    a += smoothstep(-0.006, 0.0, texture2D(uShadow, s.xy + r * vec2(cos(t), sin(t))).r - s.z + 0.002);
  }
  return a / float(TAPS);
}`;

const SKIN_FS = /* glsl */ `
uniform sampler2D uSkin, uNormal, uSpec, uMask;
uniform vec4 uManA, uManB;   // tone (how deep the colours), redness, age, mark
uniform vec3 uPalA[4], uPalB[4];
uniform float uFlow, uStir;
uniform float uSeedA, uSeedB, uHeat, uTex;
varying vec3 vN, vW, vS, vBase;
varying vec2 vUv;
varying float vAo, vK;
${LIGHT}
${COMMON}
float h1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
float el(vec2 p, vec2 c, vec2 r) { p = (p - c) / r; return exp(-dot(p, p)); }
// the lines age draws: across the brow, at the eyes' corners, from the nose to the mouth. t: texture pixels, y down
float lines(vec2 t, float seed) {
  float x = abs(t.x - 512.0);
  float h = 0.0;
  float wob = 9.0 * n2(vec2(t.x * 0.014, seed)) + 5.0 * n2(vec2(t.x * 0.04, t.y * 0.03 + seed));
  float f = abs(fract((t.y + wob + x * x * 0.0006) / 17.0) - 0.5) * 2.0;
  h -= pow(1.0 - f, 3.5) * el(vec2(x, t.y), vec2(0.0, 196.0), vec2(105.0, 38.0)) * (0.35 + 0.65 * n2(vec2(t.x * 0.02 + seed, floor((t.y + wob) / 17.0) * 3.7)));
  vec2 c = vec2(x - 118.0, t.y - 303.0);
  float an = atan(c.y, c.x + 14.0);
  h -= 0.6 * pow(0.5 + 0.5 * cos(an * 13.0 + 3.0 * n2(c * 0.04 + seed)), 5.0) * el(c, vec2(22.0, 4.0), vec2(20.0, 26.0));
  float nl = x - mix(50.0, 92.0, smoothstep(405.0, 505.0, t.y));
  h -= 0.9 * exp(-nl * nl / 26.0) * smoothstep(398.0, 425.0, t.y) * smoothstep(515.0, 480.0, t.y);
  h -= 0.5 * pow(1.0 - abs(fract((t.y + wob) / 9.0) - 0.5) * 2.0, 3.0) * el(vec2(x, t.y), vec2(76.0, 334.0), vec2(38.0, 13.0));
  return h;
}
// the sleeve's head as a map of the face: warm on the forehead, down the nose, on the lips and the chin; cool
// round the eyes and the mouth, with a pale edge; the cheeks between; the temples, jaw and crown dark. The
// borders drift, and run while one man turns into the next. P: warm, cool, cheeks, dark
vec3 paint(vec2 t, vec3 P[4], float seed) {
  vec2 w = vec2(n2(t * 0.011 + vec2(seed, uFlow)), n2(t * 0.011 + vec2(uFlow * 0.8, seed + 40.0))) - 0.5;
  w += 0.14 * (vec2(n2(t * 0.035 + seed), n2(t * 0.035 + seed + 9.0)) - 0.5);
  t += w * (60.0 + 90.0 * uStir);
  vec2 q = vec2(abs(t.x - 512.0), t.y);
  float dark = smoothstep(105.0, 225.0, q.x + 0.3 * max(0.0, 210.0 - t.y)) * (1.0 - 0.7 * el(q, vec2(262.0, 375.0), vec2(60.0, 90.0)));
  dark = max(dark, smoothstep(140.0, 10.0, t.y));
  dark = max(dark, smoothstep(585.0, 700.0, t.y));
  float cool = max(el(q, vec2(82.0, 312.0), vec2(74.0, 40.0)), el(q, vec2(0.0, 458.0), vec2(98.0, 86.0)));
  float warm = el(q, vec2(0.0, 176.0), vec2(135.0, 72.0));
  warm = max(warm, 0.9 * el(q, vec2(0.0, 318.0), vec2(24.0, 105.0)));
  warm = max(warm, 0.85 * el(q, vec2(0.0, 480.0), vec2(62.0, 22.0)));
  warm = max(warm, el(q, vec2(0.0, 566.0), vec2(62.0, 42.0)));
  // every colour melts into the next, as light would
  vec3 c = mix(P[2], P[3], dark * 0.9);
  float cs = smoothstep(0.08, 1.0, cool), ws = smoothstep(0.12, 0.95, warm);
  c = mix(c, vec3(0.5, 0.5, 0.68), 0.5 * smoothstep(0.1, 0.4, cool) * smoothstep(0.85, 0.4, cool) * (1.0 - dark)); // a pale bloom at the cool's edge
  c = mix(c, P[1], cs);
  return mix(c, P[0] * (1.0 + 0.35 * uHeat), ws);
}
float ggx(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.0) + 1.0; return a2 / (3.14159 * d * d); }
vec3 gN, gG, gV, gAlb;
float gSp, gRo;
vec3 lit(vec3 L, vec3 col, vec3 sh) {
  // under the skin red travels furthest: its light wraps round the form and ignores the pores
  vec3 nl = vec3(dot(normalize(mix(gN, gG, 0.75)), L), dot(normalize(mix(gN, gG, 0.4)), L), dot(normalize(mix(gN, gG, 0.2)), L));
  const vec3 w = vec3(0.32, 0.13, 0.07);
  vec3 d = max(vec3(0.0), (nl + w) / (1.0 + w));
  d *= d * 0.35 + 0.65;
  vec3 H = normalize(L + gV);
  float nh = max(0.0, dot(gN, H)), n0 = max(0.0, dot(gN, L)), nv = max(0.05, dot(gN, gV));
  float F = 0.028 + 0.972 * pow(1.0 - max(0.0, dot(gV, H)), 5.0);
  float k = (gRo + 1.0) * (gRo + 1.0) / 8.0;
  float G = 1.0 / ((n0 * (1.0 - k) + k) * (nv * (1.0 - k) + k)) * 0.25;
  float s = (0.7 * ggx(nh, gRo * gRo) + 0.3 * ggx(nh, gRo * gRo * 0.35)) * F * G * n0 * gSp;
  return col * (gAlb * d * sh / 3.14159 + s * sh.g);
}
void main() {
  vec4 M = mix(uManA, uManB, vK);
  vec2 t = vec2(vUv.x, 1.0 - vUv.y) * 1024.0;
  gG = normalize(vN);
  gV = normalize(cameraPosition - vW);
  // the pores and lines, stronger with age
  vec2 nm = texture2D(uNormal, vUv).xy * 2.0 - 1.0;
  nm *= 0.9 + 1.0 * M.z;
  nm *= 1.0 - 0.8 * clamp(2.0 * el(vec2(abs(t.x - 512.0), t.y), vec2(72.0, 268.0), vec2(70.0, 20.0)), 0.0, 1.0); // the brows' relief goes with them
  const float e = 1.2;
  float l0 = mix(lines(t, uSeedA) * uManA.z, lines(t, uSeedB) * uManB.z, vK);
  float lx = mix(lines(t + vec2(e, 0.0), uSeedA) * uManA.z, lines(t + vec2(e, 0.0), uSeedB) * uManB.z, vK);
  float ly = mix(lines(t - vec2(0.0, e), uSeedA) * uManA.z, lines(t - vec2(0.0, e), uSeedB) * uManB.z, vK);
  nm -= vec2(lx - l0, ly - l0) / e * 3.2;
  // fine pores beyond the texture's own detail
  vec2 q = t * 1.7;
  float p0 = n2(q) + 0.5 * n2(q * 2.1);
  nm += 0.1 * vec2(n2(q + vec2(0.6, 0.0)) + 0.5 * n2(q * 2.1 + vec2(0.6, 0.0)) - p0, n2(q - vec2(0.0, 0.6)) + 0.5 * n2(q * 2.1 - vec2(0.0, 0.6)) - p0);
  vec3 dx = dFdx(vW), dy = dFdy(vW);
  vec2 ux = dFdx(vUv), uy = dFdy(vUv);
  vec3 T = dx * uy.y - dy * ux.y, B = dy * ux.x - dx * uy.x;
  float inv = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)) * sign(ux.x * uy.y - ux.y * uy.x);
  gN = normalize(gG + (T * nm.x + B * nm.y) * inv);
  // the skin's colour: the sleeve's, laid over the scan's own fine light and dark (its broad colours, its
  // brows and its stubble taken out)
  float run = vBase.y - 0.55 * uStir + 2.6 * (n2(t * 0.013 + uFlow * 1.5) - 0.5) + 0.9 * (n2(t * 0.04 - uFlow) - 0.5);
  float kc = uOn * (1.0 - smoothstep(uWave - 0.35, uWave + 0.35, run)); // the new man's colours, running ahead of his bones
  float front = uOn * exp(-pow((run - uWave) / 0.5, 2.0));
  float bare = max(max(el(vec2(abs(t.x - 512.0), t.y), vec2(0.0, 512.0), vec2(48.0, 24.0)), clamp(2.2 * el(vec2(abs(t.x - 512.0), t.y), vec2(74.0, 270.0), vec2(82.0, 30.0)), 0.0, 1.0)), smoothstep(0.02, 0.4, texture2D(uMask, vUv).r + texture2D(uMask, vUv).g));
  float fine = dot(pow(texture2D(uSkin, vUv).rgb, vec3(2.2)), vec3(0.3, 0.6, 0.1)) / max(0.02, dot(pow(textureLod(uSkin, vUv, 4.5).rgb, vec3(2.2)), vec3(0.3, 0.6, 0.1)));
  fine = mix(clamp(fine, 0.45, 1.4), 1.0, bare * 0.93);
  vec3 ink = mix(paint(t, uPalA, uSeedA), paint(t, uPalB, uSeedB), kc);
  ink = mix(ink, uPalB[0] * 1.3, front * 0.55); // his warmest ink at the running edge
  // the ink lives in the skin, not on it: a share of the real skin's own colour stays, blood in the thin places
  vec3 own = pow(textureLod(uSkin, vUv, 3.0).rgb, vec3(2.2));
  own = mix(own, vec3(0.5, 0.27, 0.2), bare);
  vec3 c = mix(ink, own * (0.35 + 1.1 * dot(ink, vec3(0.3, 0.6, 0.1))), 0.36) * fine;
  c *= 1.0 - 0.3 * M.x;
  c *= 1.0 + 0.12 * l0; // the lines hold a little dark
  // age spots
  c *= 1.0 - 0.2 * M.z * smoothstep(0.62, 0.95, n2(t * 0.11 + 11.0)) * smoothstep(0.35, 0.8, n2(t * 0.013));
  // marks on the brow: ash lines, a red tilak
  float x = abs(t.x - 512.0);
  float worn = 0.55 + 0.45 * n2(t * 0.35);
  float ash = smoothstep(4.6, 3.0, abs(mod(t.y - 158.0 + x * x * 0.0009, 17.0) - 8.5)) * smoothstep(156.0, 160.0, t.y + x * x * 0.0009) * smoothstep(210.0, 206.0, t.y + x * x * 0.0009) * smoothstep(88.0, 66.0, x);
  float til = smoothstep(6.5, 4.0, x) * smoothstep(165.0, 180.0, t.y) * smoothstep(262.0, 250.0, t.y);
  float ma = mix(uManA.w == 1.0 ? 1.0 : 0.0, uManB.w == 1.0 ? 1.0 : 0.0, vK), mt = mix(uManA.w == 2.0 ? 1.0 : 0.0, uManB.w == 2.0 ? 1.0 : 0.0, vK);
  c = mix(c, vec3(0.62, 0.6, 0.56), ash * ma * worn * 0.85);
  c = mix(c, vec3(0.5, 0.03, 0.02), til * mt * worn * 0.9);
  gAlb = c;
  gSp = (0.35 + 1.5 * texture2D(uSpec, vUv).r) * (1.0 - 0.7 * ash * ma);
  gRo = mix(0.5, 0.42, M.x);
  float ao = pow(vAo, 1.15);
  vec3 aoC = pow(vec3(ao), vec3(0.75, 1.0, 1.1)); // the hollows glow a little red
  float s = shadow(vS, 0.011);
  vec3 sh = vec3(pow(s, 0.6), s, s * (0.75 + 0.25 * s)) * mix(vec3(1.0), aoC, 0.5);
  vec3 col = lit(uKeyDir, uKeyCol, sh);
  col += lit(normalize(RIM_L), uRimCol, aoC) + lit(normalize(RIM_R), uRimCol, aoC);
  col += lit(normalize(BOLT), BOLT_COL * uFlash, aoC);
  col += gAlb * uAmb * aoC * (0.65 + 0.35 * gN.y);
  // the ears and nostrils let the rim light through
  float thin = smoothstep(1.35, 1.6, abs(vBase.x)) * smoothstep(0.6, 0.9, vBase.y) * smoothstep(2.3, 2.0, vBase.y);
  col += thin * gAlb * vec3(1.0, 0.22, 0.12) * dot(uRimCol, vec3(0.12));
  float cut = vBase.y + 0.36 * vBase.z;
  if (cut < -0.12) discard; // no neck, as on the sleeve: the head ends under the jaw
  col *= smoothstep(-0.12, 0.3, cut);
  gl_FragColor = vec4(col * uGlow, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const DEPTH_VS = /* glsl */ `
attribute vec3 posB;
uniform mat4 uLight;
${COMMON}
void main() { gl_Position = uLight * vec4(mix(position, posB, share(position.y)), 1.0); }`;
const DEPTH_FS = "void main() { gl_FragColor = vec4(1.0); }";

// createHead: { mesh (add it to the scene), uniforms, prepare(renderer) before each render, jaw(side) in the
// mesh's space, start(seconds) begins the next man's rise, update(sec) moves it on, show(i) sets one }
export function createHead(THREE, src, { start } = {}) {
  const men = makeMen();
  const [nv, ni] = new Int32Array(src.bin, 0, 2);
  let o = 8;
  const pos0 = new Float32Array(src.bin, o, nv * 3); o += nv * 12;
  const nor0 = new Float32Array(src.bin, o, nv * 3); o += nv * 12;
  const uv = new Float32Array(src.bin, o, nv * 2); o += nv * 8;
  const ao = new Uint8Array(src.bin, o, nv); o += Math.ceil(nv / 4) * 4;
  const idx = new Uint16Array(src.bin, o, ni);

  const tex = (im, srgb) => {
    const t = new THREE.Texture(im);
    t.anisotropy = 8;
    t.colorSpace = THREE.NoColorSpace; // decoded in the shader
    t.needsUpdate = true;
    return t;
  };
  const maps = [tex(src.skin), tex(src.normal), tex(src.spec), tex(src.mask)];

  // one man's bones: the scan's points and normals moved to his
  function* build(m) {
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3);
    const p = [0, 0, 0], a = [0, 0, 0], b = [0, 0, 0];
    for (let i = 0; i < nv; i += 1) {
      if (i % 1500 === 1499) yield;
      const j = i * 3;
      const x = pos0[j], y = pos0[j + 1], z = pos0[j + 2], nx = nor0[j], ny = nor0[j + 1], nz = nor0[j + 2];
      let tx = Math.abs(nx) < 0.9 ? 1 : 0, ty = tx ? 0 : 1, tz = 0;
      const d = tx * nx + ty * ny;
      tx -= d * nx; ty -= d * ny; tz -= d * nz;
      const l = 1 / Math.hypot(tx, ty, tz);
      tx *= l; ty *= l; tz *= l;
      const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
      const e = 0.02;
      p[0] = x; p[1] = y; p[2] = z;
      a[0] = x + tx * e; a[1] = y + ty * e; a[2] = z + tz * e;
      b[0] = x + bx * e; b[1] = y + by * e; b[2] = z + bz * e;
      shape(p, m); shape(a, m); shape(b, m);
      P[j] = p[0]; P[j + 1] = p[1]; P[j + 2] = p[2];
      const ux = a[0] - p[0], uy = a[1] - p[1], uz = a[2] - p[2], vx = b[0] - p[0], vy = b[1] - p[1], vz = b[2] - p[2];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
      const c = 1 / (Math.hypot(cx, cy, cz) || 1);
      N[j] = cx * c; N[j + 1] = cy * c; N[j + 2] = cz * c;
    }
    return { P, N };
  }
  const built = (m) => {
    const g = build(m);
    let s = g.next();
    while (!s.done) s = g.next();
    return s.value;
  };

  const geo = new THREE.BufferGeometry();
  const dyn = (n) => new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", dyn(nv));
  geo.setAttribute("normal", dyn(nv));
  geo.setAttribute("posB", dyn(nv));
  geo.setAttribute("norB", dyn(nv));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setAttribute("ao", new THREE.BufferAttribute(ao, 1, true));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  const pal = () => [0, 1, 2, 3].map(() => new THREE.Vector3());
  const v4 = () => ({ value: new THREE.Vector4() });
  const rt = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: true });
  rt.depthTexture = new THREE.DepthTexture(1024, 1024, THREE.UnsignedIntType);
  const U = {
    uSkin: { value: maps[0] }, uNormal: { value: maps[1] }, uSpec: { value: maps[2] }, uMask: { value: maps[3] }, uShadow: { value: rt.depthTexture },
    uWave: { value: 0 }, uOn: { value: 0 }, uLight: { value: new THREE.Matrix4() },
    uManA: v4(), uManB: v4(), uSeedA: { value: 0 }, uSeedB: { value: 0 },
    uKeyDir: { value: new THREE.Vector3(-0.55, 0.62, 0.72).normalize() }, uKeyCol: { value: new THREE.Vector3(5.0, 4.5, 4.0) },
    uRimCol: { value: new THREE.Vector3(1, 2, 5) }, uAmb: { value: new THREE.Vector3(0.1, 0.11, 0.16) },
    uFlash: { value: 0 }, uHeat: { value: 0.5 }, uGlow: { value: 1 }, uFlow: { value: 0 }, uStir: { value: 0 }, uPalA: { value: pal() }, uPalB: { value: pal() },
  };
  const mk = (vs, fs, extra = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: U, ...extra });
  const skinMat = mk(SKIN_VS, SKIN_FS);
  const depthMat = mk(DEPTH_VS, DEPTH_FS, { side: THREE.DoubleSide });
  const mesh = new THREE.Group();
  const body = new THREE.Mesh(geo, skinMat);
  mesh.add(body);
  const shadowScene = new THREE.Scene();
  shadowScene.add(new THREE.Mesh(geo, depthMat));
  for (const m of [body, ...shadowScene.children]) m.frustumCulled = false;

  const sun = new THREE.OrthographicCamera(-3.4, 3.4, 3.4, -3.4, 0.1, 14);
  const dir = new THREE.Vector3(), qt = new THREE.Quaternion(), clear = new THREE.Color();

  let cur = start ?? Math.floor(Math.random() * FACE_COUNT);
  let k = 0;
  let rate = 0;
  let next = null;
  let making = null; // the man after this one, built a little each frame
  const wear = (i, S, b) => {
    const m = men[i];
    U[`uMan${S}`].value.set(m.tone, m.red, m.age, m.mark);
    m.pal.forEach((c, j) => U[`uPal${S}`].value[j].set(...c));
    U[`uSeed${S}`].value = m.seed;
    const [p, n] = S === "A" ? ["position", "normal"] : ["posB", "norB"];
    geo.attributes[p].array.set(b.P);
    geo.attributes[n].array.set(b.N);
    geo.attributes[p].needsUpdate = geo.attributes[n].needsUpdate = true;
  };
  const set = (ready) => {
    wear(cur, "A", ready || built(men[cur]));
    next = null;
    making = build(men[(cur + 1) % FACE_COUNT]);
  };
  set();
  return {
    mesh,
    men,
    uniforms: U,
    get index() {
      return cur;
    },
    jaw: (side) => new THREE.Vector3(1.5 * side, 1.05, 0.3),
    // the shadow: seen from the key light, in the head's own space
    prepare(renderer) {
      mesh.updateWorldMatrix(true, false);
      mesh.getWorldQuaternion(qt).invert();
      dir.copy(U.uKeyDir.value).applyQuaternion(qt);
      sun.position.set(0, 1.1, 0.4).addScaledVector(dir, 7);
      sun.lookAt(0, 1.1, 0.4);
      sun.updateMatrixWorld(true);
      sun.updateProjectionMatrix();
      U.uLight.value.multiplyMatrices(sun.projectionMatrix, sun.matrixWorldInverse);
      const prev = renderer.getRenderTarget();
      renderer.getClearColor(clear);
      const alpha = renderer.getClearAlpha();
      U.uShadow.value = null; // never read while it is drawn
      renderer.setRenderTarget(rt);
      renderer.clear(true, true, false);
      renderer.render(shadowScene, sun);
      renderer.setRenderTarget(prev);
      renderer.setClearColor(clear, alpha);
      U.uShadow.value = rt.depthTexture;
    },
    start(seconds) {
      if (rate > 0 || !next) return false;
      rate = 1 / Math.max(0.2, seconds);
      return true;
    },
    show(i) {
      cur = ((i % FACE_COUNT) + FACE_COUNT) % FACE_COUNT;
      k = rate = 0;
      U.uOn.value = 0;
      set();
    },
    update(sec) {
      if (making) {
        const s = making.next();
        if (s.done) {
          making = null;
          next = s.value;
          wear((cur + 1) % FACE_COUNT, "B", next);
        }
      }
      if (rate > 0) {
        k += sec * rate;
        if (k >= 1) {
          k = rate = 0;
          cur = (cur + 1) % FACE_COUNT;
          set(next);
        }
      }
      // the colours drift slowly, and run while the men change
      const e = k * k * (3 - 2 * k);
      const stir = rate > 0 ? Math.sin(Math.PI * k) : 0;
      U.uStir.value = stir;
      U.uFlow.value += sec * (0.12 + 0.9 * stir);
      U.uOn.value = rate > 0 ? 1 : 0;
      U.uWave.value = -3.2 + e * 8;
    },
    dispose() {
      for (const x of [geo, skinMat, depthMat, rt, rt.depthTexture, ...maps]) x.dispose();
    },
  };
}
