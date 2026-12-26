// The land (Mindsphere, "Painful Stories"): we fly low through a country made of steps, thin black plates one on another, each with a line of light
// along its edge. Nothing behind it: no sky, no horizon, the land goes off into black.
//   Every kick is a swell that starts under us and runs away down the valley: it lifts the ground a little and lights the edges it passes. The plates
// are the 24 channels, the low ones on the valley's floor, the high ones up on the ridges, each lit by its own sound, which runs away from us too
// (data/terrace/sound.bin, made by analysis/hear.mjs). When the kick stops (1:47, 2:55, 3:58) we slow down, the swells run out, and the land sinks and
// waits; at each drop (2:17, 3:08, 4:38) it stands up higher than it ever was, from low steps at the start to a canyon at the end.
//   How it is drawn: the smooth land is worked out once a frame into a picture of heights (with the swells in it), a mesh of it says where each line of
// sight comes near it, and from there the steps themselves are found exactly.
import { fetchData } from "../../core/util.js";

const START = 4460, LEN = 293, HEAR0 = 4458, CH = 26, COLS = 27, ROWS = 256, PER = 60, V = 1, FOC = 0.95, HW = 1024, HH = 1280, WIDE = 44, DEEP = 52, SPEED = 15;
const ease = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const table = (T, x) => { let i = 1; while (i < T.length - 1 && T[i][0] < x) i += 1; const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * ease(x, a, b); };
const TALL = [[0, 0.30], [60, 0.44], [104, 0.52], [122, 0.26], [136.4, 0.24], [138.6, 0.86], [172, 0.94], [181, 0.52], [187.6, 0.50], [189.8, 1.22], [236, 1.34], [252, 0.62], [277, 0.52], [279.6, 1.62], [293, 1.75]]; // how high the land stands
const PACE = [[0, 1.5], [100, 2.0], [110, 0.75], [136.5, 0.75], [138, 2.5], [173, 2.5], [177, 1.0], [187.6, 1.0], [189, 2.9], [236, 2.9], [241, 0.8], [277, 0.7], [279, 3.6], [300, 3.6]]; // metres a second
const STEP = 0.05, WAY = (() => { const o = [0]; for (let i = 1; i < 6200; i += 1) o.push(o[i - 1] + table(PACE, i * STEP) * STEP); return o; })(), way = (t) => { const x = Math.max(0, Math.min(6190, t / STEP)), i = Math.floor(x); return WAY[i] + (WAY[i + 1] - WAY[i]) * (x - i); };

const HEAD = /* glsl */ `
uniform highp sampler2D uSnd, uLand; uniform float uZ, uX, uTurn, uTall, uAwake; uniform vec3 uRo; uniform mat3 uEye;
const float ST = 0.082, WIDE = ${WIDE}.0, DEEP = ${DEEP}.0, NEAR = 2.0;
float h2_(vec2 p) { p = fract(p * vec2(0.1031, 0.0973)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float vn_(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); return mix(mix(h2_(i), h2_(i + vec2(1, 0)), f.x), mix(h2_(i + vec2(0, 1)), h2_(i + 1.0), f.x), f.y); }
float snd(int c, float ago) { float y = clamp(ago * ${PER}.0, 0.0, ${ROWS - 2}.0); int i = int(y); return mix(texelFetch(uSnd, ivec2(c, i), 0).r, texelFetch(uSnd, ivec2(c, i + 1), 0).r, y - float(i)); } // 0..23 the channels, 24 all, 25 all softened, 26 the kick
vec3 heat(float t) { t = clamp(t, 0.0, 1.0) * 5.0; vec3 a = vec3(0.12, 0.42, 1.0), b = vec3(0.16, 0.18, 1.0), c = vec3(0.50, 0.10, 0.98), d = vec3(1.0, 0.07, 0.42), e = vec3(1.0, 0.27, 0.05), f = vec3(1.0, 0.70, 0.18); return t < 1.0 ? mix(a, b, t) : t < 2.0 ? mix(b, c, t - 1.0) : t < 3.0 ? mix(c, d, t - 2.0) : t < 4.0 ? mix(d, e, t - 3.0) : mix(e, f, t - 4.0); }
vec3 tone(vec3 c) { c *= 1.875; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
vec2 onLand(vec2 x) { return vec2((x.x - uX) / WIDE + 0.5, (x.y - uZ + NEAR) / DEEP); }
float land(vec2 x) { vec2 h = textureLod(uLand, onLand(x), 0.0).rg; return h.x + h.y; }
uniform vec2 uRes; uniform float uZoom;
`;
// the heights: a wide valley that winds, hills of three sizes, and the swell of each kick. In two parts (whole sixteenths and the rest), so that half floats hold it finely
const LAND_FS = /* glsl */ `${HEAD}
varying vec2 vUv;
float bump(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vn_(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.13; a *= 0.42; } return s; }
void main() { vec2 x = vec2((vUv.x - 0.5) * WIDE + uX, vUv.y * DEEP - NEAR + uZ); float bend = 1.5 * sin(x.y * 0.085) + 0.9 * sin(x.y * 0.041 + 1.7) + 0.0, a = bump(x * 0.17 + 3.0), b = bump(x * 0.30 + 2.2 * a + 9.0), side = (x.x - bend) / 3.3, val = 1.0 - exp(-side * side);
  float h = (0.30 + 0.75 * a) * val * 5.4 * uTall + 1.9 * (b - 0.45) * (0.30 + 0.9 * val) * (0.45 + 0.55 * uTall), d = max(0.0, x.y - uZ), k = snd(26, d / ${SPEED}.0);
  h += 0.34 * k * (0.35 + 0.8 * val + 0.5 * a) * smoothstep(0.0, 1.5, d) * smoothstep(48.0, 20.0, d) + 0.5; float hi = floor(h * 16.0) / 16.0; gl_FragColor = vec4(hi, h - hi, 0.0, 1.0); }`;
const MESH_VS = /* glsl */ `${HEAD}
varying vec3 vX;
void main() { float z = position.y * (DEEP - NEAR - 0.5) - 0.8 * (1.0 - position.y); vec2 x = vec2(uX + clamp(uTurn * max(z, 0.0) + position.x * (4.2 + 1.15 * z), -0.49 * WIDE, 0.49 * WIDE), uZ + z); vX = vec3(x.x, land(x) + 0.02 + 0.03 * position.y, x.y); vec3 q = (vX - uRo) * uEye; gl_Position = vec4(q.xy * ${FOC} * uZoom * 2.0 * min(uRes.x, uRes.y) / uRes, q.z * 1.0006 - 0.10006, q.z); }`;
const MESH_FS = /* glsl */ `${HEAD}
varying vec3 vX;
void main() { vec3 see = vX - uRo; float t0 = length(see), t = max(0.05, t0 - 0.10 - 0.03 * t0), was = t, k = 0.0; vec3 rd = see / t0, x; int hit = 0;
  for (int i = 0; i < 90; i++) { x = uRo + rd * t; float L = land(x.xz); k = floor(x.y / ST); if (L >= (k + 1.0) * ST) { hit = 2; break; } was = t; float up = x.y - L, s = up > 0.0 ? max(up * 0.45, 0.006 + 0.0012 * t) : max(0.35 * ((k + 1.0) * ST - L), 0.006 + 0.0010 * t);
    if (rd.y < 0.0) { float tp = (k * ST - uRo.y) / rd.y; if (tp <= t + s) { vec3 y = uRo + rd * tp; if (land(y.xz) >= k * ST) { t = tp; x = y; hit = 1; k -= 1.0; break; } t = tp + 2e-4; continue; } } t += s; if (t > 56.0) break; }
  if (hit == 0) discard;
  if (hit == 2) { for (int i = 0; i < 7; i++) { float m = 0.5 * (t + was); vec3 y = uRo + rd * m; if (land(y.xz) >= (floor(y.y / ST) + 1.0) * ST) t = m; else was = m; } x = uRo + rd * t; k = floor(x.y / ST); }
  float lev = k + 1.0, raw = land(x.xz), d = max(0.0, x.z - uZ), px = t / (${FOC} * min(uRes.x, uRes.y)); vec2 e = vec2(0.045 + 0.003 * t, 0.0), gr = vec2(land(x.xz + e) - land(x.xz - e), land(x.xz + e.yx) - land(x.xz - e.yx)) / (2.0 * e.x); float sl = max(length(gr), 0.04), inn = max(0.0, raw - lev * ST) / sl, lean = max(0.10, abs(rd.y));
  float across = abs(dot(normalize(gr + 1e-5), normalize(rd.xz))), foot = px * mix(1.0, 1.0 / lean, across), gap = ST / sl / foot; // how much ground one pixel covers here, across the line
  float line = hit == 1 ? smoothstep(1.9 * foot + 0.006, 0.5 * foot, inn) : smoothstep(1.5 * px + 0.004, 0.5 * px, lev * ST - x.y); line *= mix(0.35, 1.0, smoothstep(1.5, 6.0, gap));
  int ch = int(clamp(floor(23.0 * pow(clamp((lev * ST - 0.55) / (0.8 + 3.2 * uTall), 0.0, 1.0), 0.75) + 1.8 * (h2_(vec2(lev, 3.0)) - 0.5)), 0.0, 23.0)); float ago = d / 24.0 + 0.10 * h2_(vec2(lev, 8.0)), own = snd(ch, ago), kick = snd(26, d / ${SPEED}.0), vein = 0.35 + 1.1 * vn_(vec2(x.x * 0.8 + lev * 3.1, x.z * 0.55)), far_ = clamp(d / 27.0, 0.0, 1.0);
  vec3 col = heat(0.02 + 0.98 * pow(far_, 0.85)); float grain = 0.55 + 0.9 * vn_(x.xz * 70.0) * (0.6 + 0.8 * vn_(x.xz * 23.0)), fog = exp(-pow(length(vec2(d, 0.8 * (x.x - uX))) / 22.5, 2.6)) * smoothstep(21.0, 14.0, abs(x.x - uX));
  float lit = 0.028 + uAwake * (0.62 * own * own * vein + 1.45 * kick * kick * (0.45 + 0.75 * vein)) ; vec3 n = hit == 2 ? normalize(vec3(-gr.x, 0.0, -gr.y)) : vec3(0.0, 1.0, 0.0);
  vec3 c = vec3(0.0030, 0.0038, 0.0080) * grain * (hit == 2 ? 0.45 : 1.0) * (0.5 + 1.2 * max(0.0, dot(normalize(vec3(-gr.x, 1.0, -gr.y)), normalize(vec3(0.1, 0.6, 0.8))))); // black slate
  c += col * line * lit + mix(col, vec3(0.85, 0.93, 1.0), 0.75) * line * 0.5 * smoothstep(0.55, 1.0, kick) * vein * uAwake;
  if (hit == 1) c += col * exp(-inn * 8.0) * (0.003 + 0.085 * lit) * grain; else c += col * (0.004 + 0.15 * lit * exp(-(lev * ST - x.y) * 14.0)) * (0.7 + 0.5 * vein); // the edge's own light on the plate, and down its side
  gl_FragColor = vec4(tone(c * fog), 1.0); }`;

export default {
  name: "Terrace", scale: 2, still: 1,
  uniforms: { uZ: 0, uX: 0, uTurn: 0, uTall: 0.3, uAwake: 1, uLand: null, uRo: (T) => new T.Vector3(), uEye: (T) => new T.Matrix3(), uSnd: (T) => Object.assign(new T.DataTexture(new Float32Array(COLS * ROWS), COLS, ROWS, T.RedFormat, T.FloatType), { minFilter: T.NearestFilter, magFilter: T.NearestFilter }) },
  build(THREE, scene, U, state) {
    fetchData(`data/terrace/sound.bin?v=${V}`, "arrayBuffer").then((b) => { state.sound = new Uint8Array(b); }).catch(() => {});
    fetchData("data/music.json", "json").then((j) => { state.kicks = j.kicks.map((k) => k[0] - START).filter((t) => t > -3 && t < LEN + 8); }).catch(() => {});
    const own = scene.children[0].material.uniforms; state.rt = new THREE.WebGLRenderTarget(HW, HH, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }); own.uLand.value = state.rt.texture;
    const P = [], I = [], A = 420, B = 420; for (let j = 0; j <= B; j += 1) for (let i = 0; i <= A; i += 1) { P.push((i / A) * 2 - 1, Math.pow(j / B, 1.6), 0); if (i < A && j < B) { const a = j * (A + 1) + i, b = a + A + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: MESH_VS, fragmentShader: MESH_FS, uniforms: own, side: THREE.DoubleSide, toneMapped: false })); m.frustumCulled = false; scene.add(m);
    const { uLand, ...rest } = own; state.map = new THREE.Scene(); state.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: LAND_FS, uniforms: { ...rest, uLand: { value: null } }, depthTest: false, depthWrite: false, toneMapped: false })); q.frustumCulled = false; state.map.add(q);
  },
  frame(own, U, L, sec, state, renderer) {
    const t = L.now === undefined ? U.uProg.value * LEN : L.now - START, live = U.uLive.value, d = own.uSnd.value.image.data, S = state.sound, K = state.kicks, z = way(Math.max(0, t)), tall = table(TALL, t);
    const bend = (y) => 1.5 * Math.sin(y * 0.085) + 0.9 * Math.sin(y * 0.041 + 1.7), at = z + 1.2, snap = DEEP / HH; own.uZ.value = Math.round(z / snap) * snap; own.uTall.value = tall; own.uX.value = Math.round(bend(at + 1.5) / (WIDE / HW)) * (WIDE / HW); own.uAwake.value = 0.25 + 0.75 * ease(t, 0, 5);
    // the eye: low over the floor of the valley, following its bends from a little ahead
    const x = bend(at + 1.5), y = 0.5 + 2.35 + 0.55 * tall, f = [bend(z + 9) * 0.75 + x * 0.25 - x, -(1.55 + 0.05 * tall), 9], l = Math.hypot(...f); f.forEach((v, i) => { f[i] = v / l; }); const rl = Math.hypot(f[2], f[0]), roll = 0.05 * Math.cos(z * 0.085), r0 = [f[2] / rl, 0, -f[0] / rl], u0 = [f[1] * r0[2], f[2] * r0[0] - f[0] * r0[2], -f[1] * r0[0]], c = Math.cos(roll), s = Math.sin(roll), r = r0.map((v, i) => v * c + u0[i] * s), u = u0.map((v, i) => v * c - r0[i] * s);
    own.uTurn.value = f[0] / f[2]; own.uRo.value.set(x, y, z); own.uEye.value.set(r[0], u[0], f[0], r[1], u[1], f[1], r[2], u[2], f[2]);
    if (S) { const n = S.length / CH; for (let j = 0; j < ROWS; j += 1) { const q = (t + START - HEAR0 + 0.012 - j / PER) * 40, a = Math.floor(q), w = q - a; for (let k = 0; k < CH; k += 1) d[j * COLS + k] = a < 0 || a + 1 >= n ? 0 : (S[a * CH + k] * (1 - w) + S[(a + 1) * CH + k] * w) / 255 * (0.3 + 0.7 * live); } }
    if (K) { let a = 0, b = K.length; while (a < b) { const m = (a + b) >> 1; if (K[m] <= t + 0.05) a = m + 1; else b = m; } for (let j = 0; j < ROWS; j += 1) { const q = t - j / PER; let v = 0; for (let k = a - 1; k >= 0 && q - K[k] < 1.2; k -= 1) { const w = q - K[k]; if (w > -0.02) v = Math.max(v, Math.min(1, (w + 0.02) / 0.034) * Math.exp(-Math.max(0, w - 0.014) / 0.085)); } d[j * COLS + 26] = v * (0.2 + 0.8 * live); } }
    own.uSnd.value.needsUpdate = true; const was = renderer.getRenderTarget(); renderer.setRenderTarget(state.rt); renderer.render(state.map, state.eye); renderer.setRenderTarget(was);
  },
  fs: "vec3 scene(vec2 p) { return vec3(0.0); }",
};
