// Splinters (Bamboo Forest, "Sadhu"): the dark is a wall of black glass, and it has broken open along an eight-sided hole. Its splinters hang in
// the air; each still holds a sky of its own. We are somebody walking at it through the dark. They wake one by one, for a minute; when the
// kick stops (1:44) they draw together until the way is all but shut; on the drop (1:56.6) the wall bursts and we go through. Beyond is a
// sky with a planet in it, and the glass gathers again round it, wider: a new wall every 64 beats, passed on the first beat of the next
// phrase, four times, the planet nearer each time. When the kick stops for good (3:44) there is no more glass: the planet, whole, and quiet.
// Then night comes over it, to a thin crescent.
//   Every splinter is one of the 24 channels and its sky lights when that channel sounds (the score, notes.js); so do the clouds, part by part. The kick is a light on the
// edges that starts at the opening and runs outward, and pushes each splinter a little as it passes. The bass is the light in the thickness of
// the glass, the pads the sky beyond. The camera follows a table of its own and never the music.
import { fetchData } from "../../core/util.js";
import { pastOf, listen, HEARD } from "./notes.js";

const START = 3817, DROP = 116.62, BEAT = 26.474 / 64, STOP = 104.21, END = 224.19, FOC = 0.95, SIDE = Math.PI / 4;
const PASS = [DROP + 16 * BEAT, 1, 2, 3, 4].map((v, i) => (i ? DROP + 64 * BEAT * v : v)); // when we go through each wall
const HOLE = [1.62, 2.5, 3.0, 3.6, 4.3]; // how wide each is, middle to side
const ease = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const table = (T, x) => { let i = 1; while (i < T.length - 1 && T[i][0] < x) i += 1; const [a, p] = T[i - 1], [b, q] = T[i]; return p + (q - p) * ease(x, a, b); };

// our pace, metres a second, and from it the whole way
const PACE = [[0, 0.24], [90, 0.24], [STOP + 3, 0.08], [DROP, 0.10], [DROP + 4.5, 2.0], [DROP + 9, 1.6], [DROP + 30, 1.35], [218, 1.5], [225, 1.3], [236, 0.12], [260, 0.10]];
const STEP = 0.05, WAY = (() => { const o = [0]; for (let i = 1; i < 6000; i += 1) o.push(o[i - 1] + table(PACE, i * STEP) * STEP); return o; })();
const way = (t) => { const x = Math.max(0, Math.min(5990, t / STEP)), i = Math.floor(x); return WAY[i] + (WAY[i + 1] - WAY[i]) * (x - i); };
const AT = PASS.map(way);
const PLANET = [[0, 0.012], [100, 0.050], [DROP, 0.055], [122, 0.085], [143, 0.115], [170, 0.150], [196, 0.190], [222, 0.235], [241, 0.300]]; // how large it is seen
const PX = [[0, 0.010], [100, 0.030], [122, 0.060], [170, 0.080], [222, 0.050], [238, 0.0]], PY = [[0, -0.008], [100, -0.026], [122, -0.045], [196, -0.050], [238, 0.0]];

// a wall: Voronoi cells of a plane, small at the opening and large far out, cut to the eight sides, each a slab of glass
function wall(THREE, w) {
  let sd = 11 + w * 977; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), seeds = [];
  for (const [n, r, j] of [[13, 2.05, 0.25], [15, 3.0, 0.5], [17, 4.6, 0.9], [19, 7.0, 1.4], [20, 11.0, 2.0]]) for (let i = 0; i < n; i += 1) seeds.push([((i + 0.75 * rnd()) / n) * 2 * Math.PI, Math.log(r + (rnd() - 0.5) * j)]);
  const xy = ([a, l]) => [Math.sin(a) * Math.exp(l), Math.cos(a) * Math.exp(l)], P = [], F = [], C = [], K = [], N = [];
  seeds.forEach((S, i) => {
    const c0 = xy(S); let poly = [[-15, -15], [15, -15], [15, 15], [-15, 15]].map((p) => [...p, 0]);
    const cut = (nx, ny, d, tag) => { const o = []; for (let k = 0; k < poly.length; k += 1) { const A = poly[k], B = poly[(k + 1) % poly.length], a = A[0] * nx + A[1] * ny - d, b = B[0] * nx + B[1] * ny - d; if (a <= 0) o.push(A); if (a * b < 0) { const t = a / (a - b); o.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, a <= 0 ? tag : A[2]]); } } poly = o; };
    seeds.forEach((T, j) => { if (j === i) return; const q = xy(T), nx = q[0] - c0[0], ny = q[1] - c0[1], l = Math.hypot(nx, ny); cut(nx / l, ny / l, (q[0] ** 2 + q[1] ** 2 - c0[0] ** 2 - c0[1] ** 2) / 2 / l, 1); });
    const k = Math.floor(S[0] / SIDE) + 0.5; cut(-Math.sin(k * SIDE), -Math.cos(k * SIDE), -1.62, 2);
    const n = poly.length, cx = poly.reduce((s, p) => s + p[0], 0) / n, cy = poly.reduce((s, p) => s + p[1], 0) / n, far = Math.max(0, Math.hypot(cx, cy) - 2);
    // each side drawn in a little, by its own line: a gap all round
    const inset = 0.010 + 0.026 * far, L = poly.map((A, q) => { const B = poly[(q + 1) % n]; let nx = B[1] - A[1], ny = A[0] - B[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; let d = nx * (A[0] - cx) + ny * (A[1] - cy); if (d < 0) { nx = -nx; ny = -ny; d = -d; } return { nx, ny, d: d - inset, rim: A[2] === 2 ? 1 : 0, l }; }).filter((e) => e.l > 0.04 && e.d > 0.02), m = L.length; if (m < 3) return;
    const pt = L.map((A, q) => { const B = L[(q + 1) % m], D = A.nx * B.ny - A.ny * B.nx || 1e-6; return [(A.d * B.ny - B.d * A.ny) / D, (A.nx * B.d - B.nx * A.d) / D]; }), kind = [far, i % 24, rnd(), rnd()], turn = [(rnd() - 0.5) * 0.24 * Math.min(3.5, far) + cx * 0.018, (rnd() - 0.5) * 0.24 * Math.min(3.5, far) + cy * 0.018, (rnd() - 0.7) * 0.42 * far], thick = 0.07 + 0.05 * rnd();
    const put = (x, y, z, e, rim, side, nx, ny) => { P.push(x, y, z); F.push(e, rim, side); C.push(cx, cy, turn[2]); K.push(...kind); N.push(nx, ny, turn[0], turn[1]); };
    L.forEach((e, q) => { const A = pt[(q + m - 1) % m], B = pt[q]; put(0, 0, 0, e.d, e.rim, 0, 0, 0); put(A[0], A[1], 0, 0, e.rim, 0, 0, 0); put(B[0], B[1], 0, 0, e.rim, 0, 0, 0); for (const [p, z] of [[A, 0], [A, thick], [B, 0], [B, 0], [A, thick], [B, thick]]) put(p[0], p[1], z, z, e.rim, 1, e.nx, e.ny); });
  });
  const g = new THREE.BufferGeometry(), set = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)); set("position", P, 3); set("aEdge", F, 3); set("aMid", C, 3); set("aKind", K, 4); set("aTurn", N, 4); return g;
}

const SKY = /* glsl */ `
float h1_(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vn_(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h1_(i), h1_(i + vec3(1,0,0)), f.x), mix(h1_(i + vec3(0,1,0)), h1_(i + vec3(1,1,0)), f.x), f.y), mix(mix(h1_(i + vec3(0,0,1)), h1_(i + vec3(1,0,1)), f.x), mix(h1_(i + vec3(0,1,1)), h1_(i + vec3(1,1,1)), f.x), f.y), f.z); }
const mat3 TR = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
float cloud(vec3 p, int n) { float s = 0.0, a = 0.5; for (int i = 0; i < n; i++) { s += a * vn_(p); p = TR * p * 2.03 + 1.7; a *= 0.5; } return s; }
vec3 heat(float t) { t = clamp(t, 0.0, 1.0) * 4.0; vec3 a = vec3(0.30, 0.72, 1.0), b = vec3(0.24, 0.20, 1.0), c = vec3(0.86, 0.10, 0.72), d = vec3(1.0, 0.24, 0.10), e = vec3(1.0, 0.47, 0.13); return t < 1.0 ? mix(a, b, t) : t < 2.0 ? mix(b, c, t - 1.0) : t < 3.0 ? mix(c, d, t - 2.0) : mix(d, e, t - 3.0); }
uniform float uFlow;
// a sky: clouds of gas lit from inside, k says which
vec3 space(vec3 d, float k) { vec3 q = d * 2.6 + k * 7.0 + vec3(0.0, 0.0, uFlow); float a = cloud(q, 4), b = cloud(q * 1.7 + 3.0 * a, 4), f = cloud(q * 3.1 + 2.0 * b + 5.0, 6); return heat(0.12 + 0.45 * fract(k * 0.37) + 0.55 * smoothstep(0.3, 0.7, b)) * pow(max(0.0, f * 1.55 - 0.41), 2.2) * (0.35 + 1.6 * smoothstep(0.35, 0.72, a)) * 0.9; }
vec3 tone(vec3 c) { c *= 1.55; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
`;

// where a splinter is now: the wall's own place, how far it has gathered, its turn, and the push of the last kick as it goes by
const VS_ = /* glsl */ `
attribute vec3 aEdge, aMid; attribute vec4 aKind, aTurn; uniform vec2 uRes; uniform float uZoom, uAhead, uHole, uGather, uShut, uBurst, uSway; ${HEARD}
varying vec3 vRay, vEdge; varying vec4 vKind; varying vec3 vNor; varying vec2 vIn; varying float vHit, vBeat;
void main() { float r = length(aMid.xy), far = aKind.x; vec2 out_ = aMid.xy / max(r, 1e-3); float big = uHole / 1.62, wave = (r - 1.6) * 1.7;
  vBeat = max(heard(0.0, wave), heard(1.0, wave)); vHit = heard(aKind.y, 0.4 * far);
  vec2 tilt = aTurn.zw * (1.0 - 0.85 * uShut) + out_ * (0.10 * vBeat + uBurst * (0.5 + 1.1 * aKind.z)) + 0.03 * vec2(sin(uSway * 0.40 + aKind.z * 40.0), cos(uSway * 0.33 + aKind.w * 40.0)) * (1.0 - uShut) + uGather * 0.03 * (aKind.wz - 0.5);
  vec3 n = normalize(vec3(tilt, -1.0)), u = normalize(vec3(1.0, 0.0, 0.0) - n * n.x), v = cross(u, n); if (v.y < 0.0) v = -v;
  vec2 mid = aMid.xy * (1.0 + 0.035 * far * (1.0 - uShut)) * big; mid += out_ * (uGather * (1.0 + 0.5 * aKind.z) + uBurst * (2.4 + 3.6 * aKind.w));
  float z = aMid.z * big * (1.0 - 0.9 * uShut) + 0.05 * far * sin(uSway * 0.5 + aKind.z * 30.0) * (1.0 - uShut) - 0.16 * vBeat * (1.0 - 0.7 * uShut) - uBurst * (0.4 + 3.4 * aKind.z);
  vec2 q = position.xy * big * (1.0 + 0.07 * uShut); vec3 x = vec3(mid, uAhead + z) + u * q.x + v * q.y - n * position.z * big;
  float R = length(x.xy); x.xy *= 1.0 - uShut * 1.22 * big * exp(-max(0.0, R / big - 1.62) * 0.42) / max(R, 1e-3); // the way in shuts: the whole wall is drawn to the middle as one, so its pieces still fit
  vRay = x; vEdge = aEdge * vec3(big, 1.0, 1.0); vKind = aKind; vNor = aEdge.z > 0.5 ? u * aTurn.x + v * aTurn.y : n; vIn = aMid.xy * big + q; // (its place in the finished wall: its pattern and its light stay its own while it travels)
  vec2 s = x.xy * uZoom * ${FOC.toFixed(2)} * 2.0 * min(uRes.x, uRes.y) / uRes; gl_Position = vec4(s, x.z * 1.0004 - 0.10, x.z); }`;
const FS_ = /* glsl */ `
uniform float uAwake, uBass, uPad, uWorld, uHole, uShut, uCrack; ${SKY}
varying vec3 vRay, vEdge; varying vec4 vKind; varying vec3 vNor; varying vec2 vIn; varying float vHit, vBeat;
void main() { vec3 rd = normalize(vRay); float far = vKind.x, face = exp(-far * 0.36), woke = smoothstep(0.0, 0.06, uAwake - fract(vKind.z * 7.3) * 0.62 - 0.034 * far), t = length(vRay); if (t < 0.4) discard;
  float r = length(vIn) / max(uHole, 0.1) * 1.62, toward = exp(-max(0.0, r - 1.7) * 0.75), px = fwidth(vEdge.x), rim = vEdge.y; vec3 ice = vec3(0.62, 0.86, 1.0), h = heat(0.02 + 0.24 * fract(vKind.z * 5.0) + 0.07 * far); vec3 c;
  if (vEdge.z > 0.5) c = mix(ice, h, 0.4) * (0.10 + 0.75 * toward) * face * (0.10 + 0.55 * uBass + 0.9 * vBeat + 0.25 * vHit + 1.2 * uCrack) * mix(0.55, 1.0, rim) * (0.16 + 0.84 * exp(-vEdge.x * 34.0));
  else { vec3 n = normalize(vNor); vec3 d = normalize(rd * vec3(1.0, 1.0, 0.6) + vec3(n.xy * 2.0, 0.0)); vec3 other = space(d, 2.0 + uWorld * 1.7 + floor(vKind.w * 7.0)); float slab = cloud(vec3(vIn * 1.3, vKind.z * 9.0), 4), e = vEdge.x;
    float line_ = smoothstep(1.7 * px + 0.0045, 0.4 * px, e), fres = pow(1.0 - abs(dot(n, rd)), 4.0);
    c = face * (other * (0.10 + 0.95 * smoothstep(0.35, 0.65, slab)) * (0.10 + 1.25 * vHit + 0.15 * uPad) * (1.0 - 0.7 * uShut) + ice * (0.010 * toward + 0.25 * fres) * (0.3 + uPad) + mix(ice, h, 0.35) * line_ * (0.05 + 0.85 * toward) * (0.16 + 0.95 * vBeat + 0.35 * vHit + 1.3 * uCrack) + ice * rim * smoothstep(2.4 * px + 0.010, 0.4 * px, e) * (0.35 + 0.9 * vBeat + uCrack)); }
  c *= woke * smoothstep(60.0, 22.0, t); gl_FragColor = vec4(tone(c), 1.0); }`;

export default {
  name: "Splinters", scale: 1.6, samples: 4, still: 1,
  uniforms: { uPast: pastOf, uNow: 0, uFlow: 0, uAhead: 30, uHole: 1.62, uGather: 0, uShut: 0, uBurst: 0, uSway: 0, uAwake: 0, uWorld: 0, uCrack: 0, uSky: 0, uDusk: 0, uMelt: 1, uBall: (T) => new T.Vector3(0, 0, 0.05), uSpin: 0 },
  build(THREE, scene, U, state) {
    state.walls = PASS.map((_, w) => wall(THREE, w)); fetchData("data/splinters/score.bin", "arrayBuffer").then((b) => { state.score = new Uint8Array(b); }).catch(() => {});
    state.make = (own) => { const m = new THREE.ShaderMaterial({ vertexShader: VS_, fragmentShader: FS_, uniforms: { ...U, ...own }, side: THREE.DoubleSide, toneMapped: false }); state.mesh = new THREE.Mesh(state.walls[0], m); state.mesh.frustumCulled = false; scene.add(state.mesh); };
  },
  frame(own, U, L, sec, state) {
    if (!state.mesh) state.make(own);
    const now = L.now === undefined ? U.uProg.value * 241 : L.now - START, t = Math.max(0, Math.min(262, now)), set = (k, v) => { own[k].value = v; };
    listen(state, own, now + 0.014);
    let w = 0; while (w < PASS.length && t > PASS[w] + (w ? 0.7 : 1.3)) w += 1; // the wall ahead of us: none after the last
    const last = w >= PASS.length, i = Math.min(w, PASS.length - 1), from = w ? PASS[w - 1] + (w > 1 ? 0.7 : 1.3) : 0, z = way(t); state.mesh.visible = !last; if (!last) state.mesh.geometry = state.walls[i];
    set("uAhead", AT[i] - z); set("uWorld", w); set("uMelt", w ? ease(t, from, from + 11) : 1); set("uHole", HOLE[i]); set("uSway", t); set("uFlow", t * 0.006);
    set("uGather", i ? 80 * (1 - ease(t, from, from + 13.5)) ** 2 : 0); // the glass comes in from all round and closes about the sky
    const shut = i ? 0 : ease(t, STOP - 1, DROP - 3) * (1 - ease(t, DROP - 0.02, DROP + 0.5)), burst = i ? 0 : Math.max(0, t - DROP) ** 0.85 * 0.24; set("uShut", shut); set("uBurst", burst);
    set("uCrack", i ? 0 : ease(t, DROP - 6, DROP - 0.2) * 0.8 * (1 - ease(t, DROP + 0.2, DROP + 2.5)));
    set("uAwake", i ? 1.2 : 0.05 + 1.15 * ease(t, -6, 74)); set("uSky", i || last ? 1 : 0.02 + 0.83 * ease(t, 3, 96) * (1 - 0.6 * shut) + 0.25 * Math.min(1, burst));
    own.uBall.value.set(table(PX, t), table(PY, t), table(PLANET, t)); set("uSpin", t * 0.012); set("uDusk", ease(t, END, 241.5)); 
  },
  fs: `${SKY}
${HEARD}
uniform float uAhead, uHole, uGather, uShut, uBurst, uWorld, uSky, uSpin, uDusk, uMelt; uniform vec3 uBall;
// the planet: half in its own night, belts of cloud, a thin blue air
vec3 ball(vec2 p, vec3 c) { vec2 q = (p - uBall.xy) / uBall.z; float r = length(q), px = 1.5 / (uBall.z * min(uRes.x, uRes.y)); if (r > 1.25) return c; vec3 sun = normalize(mix(vec3(-0.75, 0.62, -0.10), vec3(-0.42, 0.40, 0.92), uDusk)); vec3 n = vec3(q, -sqrt(max(0.0, 1.0 - r * r))); float day = dot(n, sun); vec3 m = n; m.xz = rot(uSpin) * m.xz; m.xy = rot(0.35) * m.xy;
  float w = cloud(m * 4.0, 5), g = cloud(m * vec3(3.0, 9.0, 3.0) + 2.0 * w, 6), f = cloud(m * vec3(9.0, 26.0, 9.0) + 3.0 * g, 5); vec3 land = mix(vec3(0.10, 0.16, 0.42), vec3(1.0, 0.62, 0.34), smoothstep(0.25, 0.75, g)) * (0.55 + 0.9 * f); vec3 s = land * pow(max(0.0, day), 1.2) * 0.62 + vec3(0.25, 0.55, 1.0) * pow(1.0 - max(0.0, -n.z), 3.5) * smoothstep(-0.15, 0.5, day) * 0.55;
  float air = exp(-max(0.0, r - 1.0) * 26.0) * smoothstep(-0.2, 0.7, dot(normalize(vec3(q, 0.0)), sun)); c += vec3(0.25, 0.55, 1.0) * air * 0.30 * step(1.0, r); return mix(s, c, smoothstep(1.0 - px, 1.0 + px, r)); }
vec3 scene(vec2 p) { p /= uZoom; vec3 rd = normalize(vec3(p / ${FOC.toFixed(2)}, 1.0)), c = vec3(0.0); float open = uHole + uGather * 1.1 + uBurst * 3.4 + uShut * 0.35 * uHole - uShut * 1.22 * uHole / 1.62;
  vec2 x = p / ${FOC.toFixed(2)} * max(uAhead, 0.02); float a = atan(x.x, x.y), s = TAU / 8.0; a -= s * (floor(a / s) + 0.5); float d = length(x) * cos(a) - open, w = uAhead * 1.5 / min(uRes.x, uRes.y), see = uAhead < 0.05 ? 1.0 : 1.0 - smoothstep(-w - 0.5 * min(uBurst, 1.0), w + 0.45 * uGather + 4.0 * min(uBurst, 1.0), d);
  if (see > 0.002) { float turn_ = smoothstep(0.0, 0.22, uMelt * 1.22 - smoothstep(0.25, 0.75, cloud(rd * 2.4 + uWorld * 5.0, 3))); // the next sky grows through the last, cloud by cloud
    if (turn_ < 1.0) c = space(rd, 4.0 + (uWorld - 1.0) * 1.31) * (1.0 - turn_); if (turn_ > 0.0) c += space(rd, 4.0 + uWorld * 1.31) * turn_; // each part of the clouds is a channel, softly: it glows with what that channel has just played
    float ch = 24.0 * smoothstep(0.22, 0.78, cloud(rd * 3.2 + 9.0, 3)) - 0.5, play = 0.0; for (int i = 0; i < 6; i++) play += heard(ch, float(i) * 2.2) * (1.0 - float(i) * 0.14); c *= (0.42 + 0.30 * uPad + 0.34 * play) * (1.0 - 0.55 * uDusk);
    vec3 g = rd * 95.0, id = floor(g); float k = h1_(id), l = length(fract(g) - 0.5 - 0.3 * (vec3(h1_(id + 1.0), h1_(id + 2.0), h1_(id + 3.0)) - 0.5)); c += vec3(0.85, 0.92, 1.0) * step(0.986, k) * smoothstep(0.10, 0.015, l) * 1.2;
    float beat_ = max(heard(0.0, 0.0), heard(1.0, 0.0)), rr = length(p - uBall.xy); c *= 1.0 + 1.5 * beat_ * exp(-max(0.0, rr - uBall.z) * 7.0) * step(0.5, uWorld + uBurst); // the kick: a light behind the planet, in the clouds round it
    c = ball(p, c) * see * uSky; c += vec3(0.25, 0.55, 1.0) * beat_ * 0.35 * smoothstep(0.02 + 6.0 / min(uRes.x, uRes.y), 0.0, abs(rr - uBall.z)) * smoothstep(-0.5, 0.8, dot(normalize(p - uBall.xy + 1e-5), vec2(-0.77, 0.64))) * uSky * see; }
  return tone(c); }`,
};
