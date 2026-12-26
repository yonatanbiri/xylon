import { HEARD, pastOf, listen, DT } from "../sleeves/notes.js";
import { fetchData } from "../../core/util.js";

// The ride (Future Prophecy, "Vertigo"): we are on the water, eyes just over it. The sunset sea draws in to a river between wild
// cliffs. The track loses its kick twice, and both times the water goes to glass and ends in an edge; when the kick comes back we
// go over it. The first (1:22 to 1:32) is a small fall, into rapids that only get faster and steeper; the second (4:08 to 4:17) is
// the great one, and we are poured down the mountain, steeper than a stair, to the end of the track.
// The way is written against the track's clock (WAY), so any moment of it can be come to at once. The camera only follows the
// water. What is played is in the river: a wave stands wherever we shall be on a kick, a chute wherever a bar begins, and each of
// the 24 channels lights its own strand of the current as it sounds, running away down the river ahead of us.
// Drawn to a picture of its own (premultiplied) which canopy-v2 lays over its sky and sea.
const A = 6091, LEN = 295, BEAT = 60 / 144, N = 256;
const SHORE = 340; // the land begins here, so far along the way: it stands on the horizon from the first second, so far off that it is hardly there, and grows without a break until we sail in between
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const way = (list, t) => { let i = 0; while (i < list.length - 2 && list[i + 1][0] <= t) i += 1; const [a, x] = list[i], [b, y] = list[i + 1]; return x + (y - x) * sm(a, b, t); };
// the kick, in the track's own seconds (node analysis/moments.mjs 27): when it stops and when it comes back
const STILL = 81.7, OVER = 91.7, HUSH = 248.2, FALL = 256.7;
const WAY = {
  pace: [[0, 2], [28, 5.5], [70, 8], [STILL + 1, 5.5], [OVER, 6], [96, 14], [104, 11], [160, 15], [242, 25], [250, 8], [FALL, 9], [264, 32], [276, 46], [295, 60]], // eye heights a second: faster and faster, but for the two still waters
  slope: [[0, 0], [OVER - 0.3, 0.01], [94, 0.55], [97, 0.45], [101, 0.07], [130, 0.11], [190, 0.22], [240, 0.34], [249, 0.01], [FALL - 0.2, 0.02], [261, 0.82], [265, 0.94], [295, 1.05]], // how far down for each step on
  half: [[0, 150], [36, 110], [80, 20], [OVER, 14], [98, 13], [112, 15], [180, 12], [244, 10.5], [252, 15], [263, 11], [295, 15]], // half the river's width
  wall: [[0, 3], [36, 9], [80, 30], [OVER, 38], [130, 41], [200, 54], [244, 60], [FALL, 44], [268, 62], [295, 68]], // how high the cliffs stand
  wild: [[0, 0], [58, 0.04], [77, 0.16], [STILL + 1.5, 0.03], [OVER, 0.04], [94.5, 0.85], [103, 0.42], [150, 0.55], [205, 0.72], [241, 0.88], [HUSH + 1.3, 0.04], [FALL, 0.05], [260, 1], [295, 1]], // how broken the water is
};
const NOISE = /* glsl */ `
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + 1.0), f.x), f.y); }
float rid(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * (1.0 - abs(2.0 * vn(p) - 1.0)); p = p * 2.07 + vec2(3.7, 1.9); a *= 0.5; } return s; }
uniform float uNear, uFar; uniform vec3 uHaze, uFire, uViolet, uMag; uniform float uClock, uS, uWild, uPitch, uAsp, uEye, uRide, uMist, uHit, uB, uHead, uRoll;
`;
const PATH = /* glsl */ `
uniform sampler2D uWay; const float FOC = 1.6, HOR = -0.16;
void at(float v, out float ds, out vec4 a, out vec4 b) { float f = clamp(v, 0.0, 1.0) * ${N - 1}.0, i = min(floor(f), ${N - 2}.0), k = f - i; ds = v * v * uFar - 5.0 * (1.0 - v); a = mix(texelFetch(uWay, ivec2(int(i), 0), 0), texelFetch(uWay, ivec2(int(i) + 1, 0), 0), k); b = mix(texelFetch(uWay, ivec2(int(i), 1), 0), texelFetch(uWay, ivec2(int(i) + 1, 1), 0), k); }
vec4 seen(vec3 w) { w.y -= uEye; vec2 p = vec2((w.x - uHead * w.z) * FOC, w.y * FOC + uPitch * w.z); float c = cos(uRoll), s = sin(uRoll); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y); return vec4(p.x / uAsp, p.y + HOR * w.z, (w.z - 0.3) / (w.z + 0.3) * w.z * 0.9999 - 0.0, w.z); }
`;
export function createRide(THREE, U) {
  const tab = new Float32Array(N * 2 * 4), tex = Object.assign(new THREE.DataTexture(tab, N, 2, THREE.RGBAFormat, THREE.FloatType), { needsUpdate: true });
  const own = { uAsp: { value: 1.6 }, uWay: { value: tex }, uClock: { value: 0 }, uS: { value: 0 }, uWild: { value: 0 }, uPitch: { value: 0 }, uEye: { value: 1 }, uRide: { value: 0 }, uNear: { value: 0 }, uFar: { value: 640 }, uMist: { value: 0 }, uSurge: { value: 0 }, uHit: { value: 0 }, uB: { value: 0 }, uHead: { value: 0 }, uRoll: { value: 0 }, uPast: { value: pastOf(THREE) }, uNow: { value: 0 }, uRock: { value: null }, uHaze: U.uSkyHaze, uFire: U.uSkyFire, uViolet: U.uSkyViolet, uMag: U.uSkyMag };
  const scene = new THREE.Scene(), cam = new THREE.Camera(), rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4 }), state = {}, size = new THREE.Vector2();
  new THREE.TextureLoader().load("data/cave/rock-near.jpg", (t) => { t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.anisotropy = 8; own.uRock.value = t; });
  state.per = 200; fetchData("data/vertigo/score.bin?v=2", "arrayBuffer").then((b) => (state.score = new Uint8Array(b))).catch(() => {});
  // where we are at each moment, a tenth of a second apart, and a little past the end
  const T = 10, P = new Float32Array((LEN + 60) * T + 1); for (let i = 1; i < P.length; i += 1) P[i] = P[i - 1] + way(WAY.pace, Math.min(LEN, i / T)) / T;
  const when = (s) => { let a = 0, b = P.length - 1; if (s <= 0) return s / 2; if (s >= P[b]) return b / T; while (b - a > 1) { const m = (a + b) >> 1; if (P[m] <= s) a = m; else b = m; } return (a + (s - P[a]) / (P[b] - P[a])) / T; };
  const bend = (s, t) => sm(48, 110, t) * (13 * Math.sin(s / 83) + 6 * Math.sin(s / 37 + 1)) * (1 - 0.8 * sm(FALL + 1, FALL + 14, t)) + (0.45 * sm(120, 220, t) + 0.55 * sm(FALL + 2, FALL + 15, t)) * (31 * Math.sin(s / 56) + 10 * Math.sin(s / 24 + 1)); // it winds harder and harder in the rapids, and hardest down the mountain, one way and the other
  const grid = (nx, ny) => { const p = new Float32Array((nx + 1) * (ny + 1) * 3), ix = []; for (let j = 0; j <= ny; j += 1) for (let i = 0; i <= nx; i += 1) { const o = (j * (nx + 1) + i) * 3; p[o] = (i / nx) * 2 - 1; p[o + 1] = j / ny; if (i < nx && j < ny) { const a = j * (nx + 1) + i, b = a + nx + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setIndex(ix); return g; };
  const over = { transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  const add = (g, vs, fs, m = {}) => { const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: own, vertexShader: NOISE + PATH + vs, fragmentShader: NOISE + fs, side: THREE.DoubleSide, toneMapped: false, ...over, ...m })); o.frustumCulled = false; scene.add(o); return o; };
  const AIR = /* glsl */ `
vec4 air(vec3 col, vec3 w) { // the distance: hazed, and gone before the far end, so what is there is the sky and the sea
  float d = w.z, h = 1.0 - exp(-d * mix(0.0030, 0.0060, uMist)); vec3 hz = mix(mix(uViolet, uMag, 0.3), uHaze, 0.45 + 0.25 * uMist) + uFire * 0.25 * exp(-abs(w.x) / (20.0 + d * 0.3));
  float a = (1.0 - smoothstep(uFar * 0.62, uFar * 0.97, d)) * uRide; return vec4(mix(col, hz, h) * a, a); }
`;
  // the cliffs and the bed: one land, lying along the river
  add(grid(300, 420), /* glsl */ `
varying vec3 vW, vP; varying vec3 vN; varying float vA;
float land(vec2 q, float half_, float wall) { // q: across from the river's middle, and how far along the whole way
  float a = abs(q.x) - half_ * (0.86 + 0.30 * vn(vec2(q.y * 0.06, sign(q.x) * 7.0))), r = rid(q * 0.035 + 5.0), f = rid(q * vec2(0.16, 0.13) + 2.0);
  float bank = smoothstep(-2.0, 9.0 + wall * 0.22, a), up = bank * wall * (0.30 + 0.95 * r) + smoothstep(8.0, 70.0, a) * wall * 0.9 * r;
  float lv = 7.0 + 5.0 * vn(q * vec2(0.02, 0.013) + 9.0), st_ = up / lv, fl = floor(st_), fr_ = st_ - fl; up = mix(up, (fl + smoothstep(0.25, 0.85, fr_)) * lv, 0.75 * smoothstep(0.0, 4.0, a)); // ledges
  up += (f - 0.45) * 7.5 * smoothstep(-1.5, 5.0, a) * min(1.0, wall / 20.0); float stone = smoothstep(0.70, 0.90, vn(q * vec2(0.42, 0.30) + 3.0)) * smoothstep(half_ * 0.42, half_ * 0.85, abs(q.x)); // boulders, never in the middle
  return -1.6 + 1.6 * smoothstep(-3.0, 0.5, a) + up + stone * 2.7 * min(1.0, wall / 25.0);
}
void main() {
  float ds; vec4 a, b; at(position.y, ds, a, b); float x = sign(position.x) * (abs(position.x) * a.z * 1.02 + pow(abs(position.x), 2.6) * (130.0 + ds * 0.70 * uAsp)), e = 0.35 + ds * 0.004; vec2 q = vec2(x, uS + ds);
  float h = land(q, a.z, b.y); vec3 n = normalize(vec3(h - land(q + vec2(e, 0.0), a.z, b.y), e, h - land(q + vec2(0.0, e), a.z, b.y)));
  // the first headlands climb out of the sea; and the farther off, the more of it lies below the horizon still
  float shore = smoothstep(-10.0, 95.0, q.y - ${SHORE}.0 - 50.0 * (vn(vec2(q.x * 0.018, 3.0)) - 0.5)), rise = shore * (1.0 - smoothstep(0.90, 0.995, ds / uFar)); h = mix(-2.5 * uNear, h > 0.0 ? h * uNear : h, rise); vA = rise;
  vN = n; vP = vec3(q.x, h, q.y); vW = vec3(a.x + x, a.y + h, ds); gl_Position = seen(vW);
}`, /* glsl */ `
varying vec3 vW, vP; varying vec3 vN; varying float vA; uniform sampler2D uRock; uniform float uSurge; ${AIR}
float lum(vec2 p) { return dot(texture2D(uRock, p).rgb, vec3(0.33)); }
void main() {
  vec3 n = normalize(vN), b = pow(abs(n), vec3(3.0)); b /= b.x + b.y + b.z; vec3 q = vP * 0.045;
  float a = lum(q.xy) * b.z + lum(q.zy + 0.3) * b.x + lum(q.xz + 0.7) * b.y, f = lum(q.xy * 4.3) * b.z + lum(q.zy * 4.3 + 0.1) * b.x + lum(q.xz * 4.3) * b.y; a = a * 0.55 + f * 0.45;
  vec3 dx = dFdx(vP), dy = dFdy(vP); float ha = dFdx(a), hb = dFdy(a); vec3 r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1); vec3 smooth_ = n; n = normalize(abs(det) * n - 0.8 * exp(-vW.z * 0.012) * sign(det) * (ha * r1 + hb * r2));
  float bed = vn(vec2(vP.y * 0.55 + 2.0 * vn(vP.xz * 0.05), vP.z * 0.03)) * 0.6 + vn(vec2(vP.y * 1.9 + 3.0 * vn(vP.xz * 0.09), 4.0)) * 0.4; vec3 col = mix(vec3(0.045, 0.032, 0.06), vec3(0.36, 0.27, 0.31), smoothstep(0.10, 0.60, a) * (0.45 + 0.75 * bed)); // laid down in beds
  float wet = smoothstep(2.6, 0.2, vP.y - 0.8 * vn(vP.zx * 0.6)); col *= 1.0 - 0.55 * wet;
  vec3 V = normalize(vec3(-vW.x, uEye - vW.y, -vW.z)), S = normalize(vec3(-vW.x * 0.004, 0.16, 1.0)), H = normalize(V + S), dusk = mix(uViolet, vec3(dot(uViolet, vec3(0.3, 0.5, 0.2))), 0.35);
  vec3 lit = dusk * (0.30 + 0.75 * max(0.0, n.y)) + uMag * 0.16 * max(0.0, -n.z) + uFire * (0.95 * pow(max(0.0, dot(n, S)), 1.2)) * (1.0 - 0.6 * wet); col *= lit * 1.25;
  col += (uFire * 0.6 + 0.1) * wet * pow(max(0.0, dot(normalize(smooth_ + (n - smooth_) * 0.25), H)), 24.0) * 0.30;
  // solid, always: distance only takes its colour, never its body (only its lowest edge melts into the sea)
  vec4 o = air(col, vW); float far = smoothstep(0.30, 0.95, vW.z / uFar), solid = max(smoothstep(0.1, 1.6, vP.y), o.a); vec3 hz = mix(mix(uViolet, uMag, 0.3), uHaze, 0.45 + 0.25 * uMist) + uFire * 0.25 * exp(-abs(vW.x) / (20.0 + vW.z * 0.3)), k = mix(col, hz, max(1.0 - exp(-vW.z * mix(0.0030, 0.0060, uMist)), 0.90 * far)); if (vA < 0.004) discard;
  gl_FragColor = vec4(k * solid, solid);
}`);
  // the water
  add(grid(170, 640), /* glsl */ `
varying vec3 vW; varying vec4 vQ, vB; varying float vA; varying vec3 vG;
vec3 surface(float u, float y, out vec4 q_, out vec4 b_, out float boil) {
  float ds; vec4 a, b; at(y, ds, a, b); float x = u * a.z * 1.26, s = uS + ds, mid = 1.0 - u * u * 0.6, near = smoothstep(-3.0, 9.0, ds);
  float ph = a.w + 0.10 * sin(x * 0.5 + s * 0.1) , crest = pow(max(0.0, 0.5 + 0.5 * cos(6.28318 * ph)), 2.2); // a wave wherever we shall be on a kick
  float lump = (vn(vec2(x * 0.45, s * 0.22 - uClock * 0.5)) - 0.5) * 1.5 + (vn(vec2(x * 1.1 + 4.0, s * 0.6 - uClock * 0.9)) - 0.5) * 0.6;
  boil = pow(max(0.0, 0.5 + 0.5 * cos(6.28318 * (a.w - 1.35) / 8.0)), 8.0) * smoothstep(0.6, 1.0, b.z); lump *= 1.0 + 1.5 * boil; // the foot of a fall, just after it
  float lap = uHit * exp(-max(0.0, ds - 4.0) / 30.0); float h = b.z * (0.55 * crest * mid * (0.70 + 1.9 * lap) + 0.75 * lump * (0.85 + 0.45 * lap)) * mix(0.25, 1.0, near) * smoothstep(0.05, 0.22, b.z) * (1.0 - smoothstep(0.70, 0.98, abs(u))) - 1.3 * b.z * smoothstep(0.80, 1.0, abs(u)); // at the banks it lies down between the stones
  q_ = vec4(x, s, u, ds); b_ = vec4(b.x, crest, b.z, h); return vec3(a.x + x, a.y + h, ds);
}
void main() {
  vec4 q, b; float k; vW = surface(position.x, position.y, vQ, vB, vA);
  float ey = 1.5 / 640.0; vec3 across = surface(position.x + 0.018, position.y, q, b, k) - surface(position.x - 0.018, position.y, q, b, k), ahead = surface(position.x, position.y + ey, q, b, k) - vW; // the way it faces, from its own shape: no triangle shows
  vG = cross(ahead, across); gl_Position = seen(vW);
}`, /* glsl */ `
varying vec3 vW, vG; varying vec4 vQ, vB; varying float vA; uniform float uSurge; ${HEARD} ${AIR}
float hgt(vec2 q) { // each layer lies at its own angle and is bent by the one before: no grid shows
  float a = vn(mat2(0.94, 0.34, -0.34, 0.94) * q * vec2(0.9, 0.42)), b = vn(mat2(0.80, -0.60, 0.60, 0.80) * (q * vec2(2.1, 1.0) + a * 0.9) + 7.0), c = vn(mat2(0.87, 0.50, -0.50, 0.87) * (q * vec2(5.3, 2.4) + b * 1.1) + 3.0);
  return a * 0.5 + b * 0.27 + c * 0.13 + vn(mat2(0.70, -0.71, 0.71, 0.70) * (q * vec2(12.0, 5.0) + c)) * 0.06; }
void main() {
  float s = vQ.y, ds = vQ.w, u = vQ.z, wild = vB.z, foot = max(length(dFdx(vQ.xy)), length(dFdy(vQ.xy)));
  vec2 q = vec2(vQ.x, s - uClock * 1.6); float e = 0.05 + foot * 0.5, h0 = hgt(q); vec2 g = vec2(hgt(q + vec2(e, 0.0)) - h0, hgt(q + vec2(0.0, e)) - h0) / e; g *= mix(0.16, 0.75, wild) * (1.0 - 0.72 * wild * smoothstep(34.0, 6.0, ds)) / (1.0 + foot * 2.0);
  vec3 gn = normalize(vG); if (gn.y < 0.0) gn = -gn; vec3 n = normalize(gn + vec3(-g.x, 0.0, -g.y)), V = normalize(vec3(vW.x, vW.y - uEye, vW.z)), R = reflect(V, n); R.y = abs(R.y);
  // what it mirrors: the sunset ahead, the sky above, the dark of the cliffs at the sides
  float el = R.y, side = abs(R.x); vec3 sky = mix(uHaze * mix(0.58, 0.95, smoothstep(0.1, 0.5, wild)), mix(uMag, uFire, 0.35), smoothstep(0.02, 0.28, el)); sky = mix(sky, uViolet, smoothstep(0.22, 0.7, el)); sky = mix(sky, uViolet * 0.10 + 0.02, smoothstep(0.25, 0.75, side) * 0.85 * smoothstep(60.0, 15.0, abs(vQ.x / max(0.05, abs(u)))));
  float fr = 0.03 + 0.97 * pow(1.0 - max(0.0, dot(n, -V)), 5.0); vec3 deep = vec3(0.035, 0.022, 0.085) + uViolet * 0.10 * (0.5 + h0), col = mix(deep, sky, clamp(fr * 1.1, 0.0, 1.0));
  float sd = max(0.0, dot(R, normalize(vec3(0.0, 0.05, 1.0)))); col += mix(uFire, vec3(1.0, 0.8, 0.55), 0.5) * (pow(sd, 260.0) * mix(1.5, 0.35, wild * smoothstep(40.0, 8.0, ds)) + pow(sd, 40.0) * 0.18);
  // white water: torn along the current, thick on the back of every wave, down every chute and round the stones
  float st = vn(vec2(vQ.x * 2.6, s * 0.34 - uClock * 1.1)) * 0.5 + vn(vec2(vQ.x * 6.3 + 5.0, s * 0.95 - uClock * 2.0)) * 0.3 + vn(vec2(vQ.x * 15.0, s * 2.6 - uClock * 3.0)) * 0.2;
  float c = clamp(u * 0.5 + 0.5, 0.0, 1.0) * 23.0, note = heard(c, max(0.0, ds) / 34.0 / ${DT}) * smoothstep(105.0, 20.0, ds);
  float want = wild * (0.12 + 0.50 * vB.y * (0.55 + 0.45 * uSurge) + 0.20 * smoothstep(0.3, 1.4, vB.x) + 0.34 * smoothstep(1.1, 2.4, vB.x) + 0.30 * vA) + 0.34 * wild * smoothstep(0.72, 1.0, abs(u)) + 0.22 * note * (0.25 + wild) + 0.34 * wild * uHit * exp(-max(0.0, ds) / 45.0) * (0.4 + 0.6 * abs(u));
  float close = smoothstep(26.0, 3.0, ds), lace = vn(vec2(vQ.x * 9.0 + g.x, s * 4.2 - uClock * 3.4)) * 0.55 + vn(vec2(vQ.x * 23.0, s * 11.0 - uClock * 5.0)) * 0.45; // close by, foam is a net with holes in it
  float torn = st + 0.20 + (lace - 0.5) * 0.42 * close, foam = smoothstep(1.0 - want, 1.34 - want, torn);
  float lift = clamp(0.10 + 1.15 * (torn - 0.42) + 0.42 * vB.y - 0.30 * (1.0 - n.y) + 0.35 * (h0 - 0.4), 0.0, 1.0);
  vec3 fc = mix(mix(uViolet, uMag, 0.22) * 0.30 + 0.03, mix(uHaze, vec3(1.0), 0.10) * 0.66, lift * lift * (3.0 - 2.0 * lift)) + uFire * 0.16 * max(0.0, dot(n, normalize(vec3(0.0, 0.35, 1.0))));
  col = mix(col, fc, foam * 0.94); col += mix(uMag, uFire, u * 0.5 + 0.5) * note * (0.20 + 0.55 * st) * (0.35 + 0.65 * wild); // the notes, running on ahead
  gl_FragColor = air(col, vW);
}`);
  // the spray: on every kick the water is thrown up off the stones, along both banks and off the backs of the waves, and falls again
  const M = 7000, R = new Float32Array(M * 4), I = new Float32Array(M * 3), G = new THREE.BufferGeometry(); for (let i = 0; i < M * 4; i += 1) R[i] = Math.random(); for (let i = 0; i < M; i += 1) I[i * 3] = i % 4;
  G.setAttribute("position", new THREE.BufferAttribute(I, 3)); G.setAttribute("r", new THREE.BufferAttribute(R, 4)); const drops = new THREE.Points(G, new THREE.ShaderMaterial({ uniforms: { ...own, uPx: (state.px = { value: 900 }), uGo: (state.go = { value: 10 }) }, vertexShader: NOISE + PATH + /* glsl */ `
attribute vec4 r; varying float vA; varying vec3 vW; uniform float uPx, uGo;
void main() {
  float k = floor(uB) - position.x, age = (uB - k) * ${BEAT.toFixed(5)}, knot = floor(r.x * 7.0), h1 = h21(vec2(k, knot)), h2 = h21(vec2(knot + 3.0, k)); // seven bursts to a kick
  float ds = 9.0 + h1 * (52.0 + 0.8 * uGo) + (r.y - 0.5) * 4.0 + (r.z - 0.5) * 2.0 - uGo * age * 0.82, v = sqrt(clamp((ds + 5.0) / uFar, 0.0, 1.0)), d; vec4 a, b; at(v, d, a, b); float side = h2 < 0.5 ? -1.0 : 1.0, mid = step(0.78, h1);
  vec3 up = vec3(-side * (0.5 + 2.6 * r.z) * (1.0 - mid) + (r.z - 0.5) * 3.0 * mid, (2.2 + 5.2 * r.w * r.w) * (0.6 + 0.6 * h2) * (1.0 + 0.55 * smoothstep(20.0, 45.0, uGo)), 0.0); float x = side * a.z * mix(0.90, 0.35 * h2, mid) + (r.w - 0.5) * 1.6;
  vW = vec3(a.x + x + up.x * age, a.y + 0.2 + up.y * age - 5.2 * age * age, max(0.6, ds)); vA = b.z * smoothstep(0.0, 0.05, age) * smoothstep(1.5, 0.35, age) * smoothstep(1.2, 5.0, ds) * step(-0.8, up.y * age - 5.2 * age * age) * uRide;
  gl_Position = seen(vW); gl_PointSize = clamp((0.025 + 0.075 * r.y * r.y) * (1.0 + age * 1.2) * 1.6 * uPx * 0.5 / vW.z, 1.3, 13.0);
}`, fragmentShader: NOISE + "varying float vA; varying vec3 vW; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float a = exp(-dot(q, q) * 3.4) * vA * 0.8; if (a < 0.004) discard; vec3 c = mix(mix(uViolet, uHaze, 0.72), vec3(1.0), 0.12) * 0.86 + uFire * 0.18; gl_FragColor = vec4(c * a, a); }", toneMapped: false, depthWrite: false, ...over })); drops.frustumCulled = false; scene.add(drops);
  return { rt, own, state, WAY,
    frame(renderer, L, sec, live, far) { // far: how much of the track is behind us (paused, there is no music time to go by)
      const now = Math.max(0, Math.min(LEN, L.now ? L.now - A : far * LEN)), o = own; renderer.getDrawingBufferSize(size).multiplyScalar(0.8).floor(); /* everything here streams past: four fifths of the pixels are enough, and it stays smooth */ if (rt.width !== size.x || rt.height !== size.y) rt.setSize(size.x, size.y);
      const FAR = o.uFar.value = 640 - 220 * sm(76, 135, now); // how far we see: right out to the land from the open sea, less between the cliffs
      const jump = state.t === undefined || Math.abs(now - state.t) > 1, dt = jump ? 0 : Math.max(0, now - state.t); state.t = now; const f = Math.max(0, Math.min(1, L.beatPhase ?? 0));
      if (jump) state.b = Math.round(now / BEAT - f) + f; else { state.b += dt / BEAT; if ((L.sinceKick ?? 9) < 0.6) { const e = state.b - f; state.b -= (e - Math.round(e)) * (1 - Math.exp(-dt / 0.6)); } }
      const i = Math.min(P.length - 2, Math.floor(now * T)), s0 = P[i] + (P[i + 1] - P[i]) * (now * T - i), x0 = bend(s0, now); listen(state, o, now);
      const turn = (d) => (bend(s0 + d + 13, now) - bend(s0 + d - 13, now)) / 26; o.uHead.value = 0.5 * turn(13) + 0.5 * turn(27); o.uRoll.value = Math.max(-0.17, Math.min(0.17, (turn(30) - turn(4)) * 0.26)); // we look into the bend, and lean with it
      // the way ahead, from here: across, down, how wide, which beat we shall be there on; and how steep, how high its walls, how wild
      const fall = (t, b) => { const w = way(WAY.wild, t), m = Math.max(0.5 * sm(165, 238, t) * (1 - sm(242, 248, t)), sm(FALL + 1.5, FALL + 7, t)), c = 0.5 + 0.5 * Math.cos((2 * Math.PI * b) / 8); return (1 - m) * (1 + 0.55 * w * Math.cos((2 * Math.PI * b) / 4)) + m * (0.38 + 2.75 * c ** 6); }; // chutes in the rapids, which turn to falls as they steepen; on the mountain a true fall on every second bar
      let y = 0, was = null; const steep = (d, t) => way(WAY.slope, t) * Math.exp(-Math.max(0, d) / 95) * fall(t, state.b + (t - now) / BEAT); let zero = 0;
      for (let k = 0; k < N; k += 1) { const v = k / (N - 1), d = v * v * FAR - 5 * (1 - v), t = Math.min(LEN + 50, when(s0 + d)), tt = Math.min(LEN, t), m = steep(d, tt), p = k * 4, r = (N + k) * 4; if (was) y -= ((m + was.m) / 2) * (d - was.d); if (was && was.d < 0 && d >= 0) zero = y + m * d; was = { d, m }; tab[p] = bend(s0 + d, tt) - x0; tab[p + 1] = y; tab[p + 2] = way(WAY.half, tt); tab[p + 3] = state.b + (t - now) / BEAT; tab[r] = m; tab[r + 1] = way(WAY.wall, tt); tab[r + 2] = way(WAY.wild, tt); tab[r + 3] = 0; }
      for (let k = 0; k < N; k += 1) tab[k * 4 + 1] -= zero; tex.needsUpdate = true;
      // we look where the water goes, a little way ahead
      let look = 0; for (let k = 0; k < N; k += 1) { const v = k / (N - 1); if (v * v * FAR >= 13 && !look) look = (-tab[k * 4 + 1] / 13) * 0.5 + 1e-6; if (v * v * FAR >= 34) { look += (-tab[k * 4 + 1] / 34) * 0.5; break; } } state.look = jump || state.look === undefined ? look : state.look + (look - state.look) * (1 - Math.exp(-sec / (0.7 - 0.38 * Math.max(sm(FALL, FALL + 6, now), sm(OVER - 1, OVER + 1, now) * (1 - sm(99, 108, now))))));
      const wild = way(WAY.wild, now); o.uPitch.value = 1.6 * state.look * 0.80; o.uEye.value = 1 + 0.75 * sm(0.2, 1, wild) + 0.35 * sm(OVER, 112, now); o.uS.value = s0; o.uWild.value = wild; o.uAsp.value = size.x / size.y; o.uClock.value += sec * (0.10 + 0.9 * live); o.uRide.value = sm(32, 54, now); o.uNear.value = Math.exp(-2.75 * (1 - Math.min(1, now / 74)) ** 1.25); // how far off the land looks: its height as seen grows at one steady rate
      o.uMist.value = sm(FALL + 2, FALL + 16, now) * 0.55 + 0.35 * sm(FALL + 18, 290, now);
      state.surge = (state.surge || 0) + ((L.sinceKick < 0.7 ? 1 : 0) * live - (state.surge || 0)) * (1 - Math.exp(-sec / 0.8)); o.uSurge.value = state.surge; o.uB.value = state.b; state.px.value = size.y; state.go.value = way(WAY.pace, now);
      const hit = (0.5 + 0.5 * Math.cos(2 * Math.PI * Math.min(0.5, Math.max(0, f - 0.04) * 0.62))) * (f < 0.9 ? 1 : 0); state.hit = (state.hit || 0) + (hit * hit * state.surge - (state.hit || 0)) * (1 - Math.exp(-sec / 0.035)); o.uHit.value = state.hit;
      renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
      return { yaw: o.uHead.value * 1.6, roll: o.uRoll.value, pitch: o.uPitch.value, high: 1 + 70 * sm(OVER, 190, now) };
    },
    dispose() { rt.dispose(); tex.dispose(); own.uPast.value.dispose(); own.uRock.value?.dispose(); scene.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); },
  };
}
