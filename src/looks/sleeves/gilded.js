import { PRELUDE } from "../sleeves.js";
import { SPEED, MOUTH, STEP, EDGE, FOCUS, OUT, ride } from "./climb.js";

// Juno (Zig Zag, "Juno Transportation"; the sleeve's lacquered Buddha): a head in the middle of the dark, nothing
// behind it, amber light coming in from the sides of an olive dark that goes to black. It begins before its own track
// does, on a summit above every other mountain, at the edge of a shrine over a sea of fog: the last hall climbed up to
// here, and the eye goes in to the head until there is nothing else.
// The head has four faces, one to a side, from first to last: one size, one distance, one slow turn. Every half a minute
// each of them slowly becomes somebody else: wider or finer, the eyes, brows, nose and mouth of another.
// The faces are a real sculpture's: a museum's scan of a Gandharan head (CC0, data/juno/CREDITS.txt),
// unwrapped into a relief round the head's axis, so any number of them can be laid round it and flow together.
// On the music: it sets how fast everything turns, eased over seconds; the melody carries the lamp round and
// slides its gloss over the lacquer; the bass warms the amber at the sides. Nothing flashes.
const FACES = 4, EVERY = 30, TAKES = 10; // seconds from one change to the next, and how long one takes
// the people: eyes open, eyes tilted, brows raised, nose longer; mouth wide, smile, cheeks full, chin out
const WHO = [
  [0, 0, 0, 0, 0, 0, 0, 0], [-0.9, 0.9, 0.9, 0.7, -0.6, 0.9, -1.0, 0.3], [0.9, -0.5, -0.7, -0.8, 1.0, -0.3, 1.0, -0.4], [-1.1, -0.7, 0.4, 1.0, 0.5, 0.2, -0.5, 1.0],
  [0.6, 1.1, -0.5, -0.5, -1.0, 0.5, 0.7, -0.8], [0.3, 0.4, 1.1, -0.9, 0.9, 1.1, 1.1, 0.2], [-0.5, -1.0, -0.9, 0.9, -0.8, -0.8, -1.1, 0.8], [1.0, 0.2, 0.8, 0.5, 0.1, 0.8, -0.8, -0.9],
];
const ease = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * k * (k * (k * 6 - 15) + 10); };
const FIELD = /* glsl */ `
uniform sampler2D uRelief, uSlope, uPaint;
uniform vec2 uFace[${FACES}]; // where round the head each face looks, and how far it has come out
uniform vec4 uEyes[${FACES}], uMouth[${FACES}]; // who each one is now (see WHO)
uniform vec4 uPose;           // turned, tipped, how large, how far up
uniform vec3 uLamp;
uniform float uGaze;           // where the irises stand
const float UNDER = -0.87; // where the chins end and the head closes
const float SPAN = 2.61799, TOP = 1.570796, TALL = 2.96706, MELT = 1.3; // the maps: 150 degrees across, 90 to -80 down; how softly faces meet (mm)
vec3 toward(float th, float ph) { return vec3(sin(th) * cos(ph), sin(ph), cos(th) * cos(ph)); }
float off(float th, int k) { return mod(th - uFace[k].x + PI, TAU) - PI; }
float hump(float x, float w) { return exp(-x * x / (w * w)); }
// the one sculpture, seen as somebody else: where on it this spot is taken from
vec2 as_(float d, float ph, int k) {
  vec4 e = uEyes[k], m = uMouth[k]; float s = abs(d), y = ph, x = d, eye = hump(s - 0.37, 0.24) * hump(ph - 0.045, 0.11), lips = hump(ph + 0.44, 0.13) * hump(s, 0.55);
  y -= e.x * 0.30 * (ph - 0.045) * eye + e.y * 0.17 * (s - 0.36) * eye * 1.3 + e.z * 0.050 * hump(ph - 0.22, 0.09) * hump(s - 0.33, 0.30) * (1.0 + 0.5 * e.y * (s - 0.3));
  y += e.w * 0.055 * hump(ph + 0.24, 0.13) * hump(s, 0.40); y -= m.y * 0.60 * s * s * lips; x *= 1.0 - m.x * 0.20 * lips - e.w * -0.10 * hump(ph + 0.2, 0.12) * hump(s, 0.22);
  return vec2(x, y);
}
float built(float d, float ph, int k) { vec4 m = uMouth[k]; float s = abs(d); return 1.0 + m.z * 0.075 * hump(ph + 0.38, 0.36) * smoothstep(0.12, 0.75, s) * smoothstep(1.5, 0.9, s) + m.w * 0.060 * hump(ph + 0.74, 0.17) * hump(s, 0.34) - m.w * 0.018 * hump(ph - 0.18, 0.12) * hump(s, 0.5); } // its bones
float faceR(float d, float ph, float out_, float lod, int k) {
  vec2 q = as_(d, ph, k); float r = textureLod(uRelief, vec2(clamp(q.x / SPAN + 0.5, 0.004, 0.996), (TOP - q.y) / TALL), lod).r * built(d, ph, k);
  return r * mix(0.86, 1.0, out_) * (1.0 - 0.05 * smoothstep(1.2, 2.6, abs(d)));
}
// the head's radius that way: every face laid round it, the highest showing, softly joined
#ifdef JOIN
float headR(float th, float ph) {
  float top_ = 0.0, s = 0.0; float r[${FACES}];
  for (int k = 0; k < ${FACES}; k++) { r[k] = uFace[k].y > 0.001 ? faceR(off(th, k), ph, uFace[k].y, 0.0, k) : 0.0; top_ = max(top_, r[k]); }
  for (int k = 0; k < ${FACES}; k++) s += exp((r[k] - top_) / MELT);
  return top_ + MELT * log(max(s, 1.0));
}
#else
uniform sampler2D uJoined; // worked out beforehand, and again only while the faces change
float headR(float th, float ph, float lod) { return textureLod(uJoined, vec2(th / TAU + 0.5, (TOP - ph) / TALL), lod).r; }
#endif
vec3 pose(vec3 v) { v.xz = mat2(cos(uPose.x), -sin(uPose.x), sin(uPose.x), cos(uPose.x)) * v.xz; v.yz = mat2(cos(uPose.y), sin(uPose.y), -sin(uPose.y), cos(uPose.y)) * v.yz; return v; }
`;
const EYE = 620; // mm from the head to the eye that sees it
// the room it reflects: tall windows, warm walls, dark above and below
const ROOM = /* glsl */ `
uniform vec2 uDim; // at the end the light goes: first the amber at the sides, then all of it
vec3 room(vec3 d, float rough) {
  float a = atan(d.x, d.z), up = d.y, s = 0.05 + rough * 0.6;
  vec3 c = vec3(0.012, 0.009, 0.006) + vec3(0.9, 0.42, 0.08) * 0.5 * smoothstep(0.5 - s, 0.95 + s * 0.4, abs(d.x)) * smoothstep(0.95, 0.2, abs(up)) * (0.7 + 0.5 * uBass) * uDim.x; // the amber at the sides
  float la = atan(uLamp.x, uLamp.z), da = mod(a - la + PI, TAU) - PI;
  // the lamp: a window of six panes
  float w = smoothstep(0.34 + s, 0.34 - s * 0.5, abs(da)) * smoothstep(0.24 + s, 0.24 - s * 0.5, abs(up - 0.52));
  float bars = 1.0 - 0.85 * (1.0 - smoothstep(0.0, 0.03 + s * 0.2, abs(abs(da) - 0.115))) * (1.0 - smoothstep(0.02, 0.3, rough)) - 0.8 * (1.0 - smoothstep(0.0, 0.03 + s * 0.2, abs(up - 0.52))) * (1.0 - smoothstep(0.02, 0.3, rough));
  c += vec3(1.0, 0.86, 0.62) * w * max(bars, 0.05) * 3.4;
  float w2 = smoothstep(0.1 + s, 0.1 - s * 0.5, abs(mod(a + 1.5 + PI, TAU) - PI)) * smoothstep(0.7 + s, 0.7 - s, abs(up - 0.1));
  c += vec3(1.0, 0.72, 0.4) * w2 * 0.9;
  c += vec3(0.35, 0.12, 0.03) * smoothstep(0.1, -0.9, up) * 0.5; // the robe's glow from below
  return c;
}
`;

export default {
  name: "Juno",
  scale: 1.45,
  samples: 2,
  still: 1,
  lead: 32,
  uniforms: { uLamp: (THREE) => new THREE.Vector3(-0.5, 0.6, 0.7), uPose: (THREE) => new THREE.Vector4(0, 0, 1, 0), uSummit: 0, uFocus: 0.9, uFade: 1, uLate: 0, uDuck: 1, uPast: (THREE) => Object.assign(new THREE.DataTexture(new Uint8Array(4), 1, 1), { needsUpdate: true }), uPart: (THREE) => new THREE.Vector4(1, 0.2, 0.3, 0.3), uDim: (THREE) => new THREE.Vector2(1, 1), uAt: (THREE) => new THREE.Vector4(0, 1.7, 30, 0) },
  build(THREE, scene, U, state) {
    const at = (f) => new URL(`../../../data/juno/${f}`, import.meta.url).href;
    const pic = (f) => new THREE.TextureLoader().loadAsync(at(f)).then((t) => { t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; });
    const four = () => ({ value: Array.from({ length: FACES }, () => new THREE.Vector4()) }), own = { uEyes: four(), uMouth: four(), uFace: { value: Array.from({ length: FACES }, () => new THREE.Vector2()) }, uRelief: { value: null }, uSlope: { value: null }, uPaint: { value: null }, uGaze: { value: 0.335 }, uJoined: { value: null } };
    state.own = own;
    state.make = (shared_) => { // once the maps are here
      const rt = new THREE.WebGLRenderTarget(1536, 768, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
      own.uJoined.value = rt.texture; const shared = { ...shared_ };
      const flat = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ defines: { JOIN: 1 }, uniforms: { ...U, ...shared, uEyes: own.uEyes, uMouth: own.uMouth, uFace: own.uFace, uRelief: own.uRelief, uSlope: own.uSlope, uPaint: own.uPaint, uGaze: own.uGaze }, depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: `${PRELUDE}${FIELD}\nvoid main() { gl_FragColor = vec4(headR((vUv.x - 0.5) * TAU, TOP - vUv.y * TALL), 0.0, 0.0, 1.0); }` }));
      quad.frustumCulled = false;
      flat.add(quad);
      let was = "";
      state.join = (renderer) => {
        const now = own.uFace.value.map((f) => f.y.toFixed(5)).join() + state.who;
        if (now === was) return;
        was = now;
        renderer.setRenderTarget(rt);
        renderer.render(flat, cam);
      };
      const COLS = 540, ROWS = 300, geo = new THREE.BufferGeometry(), P = new Float32Array((COLS + 1) * (ROWS + 1) * 3), I = new Uint32Array(COLS * ROWS * 6);
      let n = 0;
      for (let y = 0; y <= ROWS; y += 1) for (let x = 0; x <= COLS; x += 1) { P[n++] = (x / COLS) * Math.PI * 2 - Math.PI; P[n++] = Math.PI / 2 - (y / ROWS) * 2.96; P[n++] = 0; }
      n = 0;
      for (let y = 0; y < ROWS; y += 1) for (let x = 0; x < COLS; x += 1) { const a = y * (COLS + 1) + x, b = a + COLS + 1; I[n++] = a; I[n++] = b; I[n++] = a + 1; I[n++] = a + 1; I[n++] = b; I[n++] = b + 1; }
      geo.setAttribute("position", new THREE.BufferAttribute(P, 3));
      geo.setIndex(new THREE.BufferAttribute(I, 1));
      const mat = new THREE.ShaderMaterial({ uniforms: { ...U, ...own, ...shared, uFace: own.uFace, uJoined: own.uJoined, uGaze: own.uGaze }, vertexShader: `${PRELUDE.replace("varying vec2 vUv;", "")}${FIELD}
varying vec2 vAt; varying vec3 vPos;
void main() {
  vAt = position.xy;
  float r = headR(vAt.x, vAt.y, 0.0);
  vec3 v = toward(vAt.x, vAt.y) * r;
  if (vAt.y < UNDER) { float u = clamp((UNDER - vAt.y) / 0.44, 0.0, 1.0), r0 = mix(headR(vAt.x, UNDER, 0.0), headR(vAt.x, UNDER, 5.5), smoothstep(0.0, 0.25, u)), rr = r0 * cos(UNDER) * cos(u * PI * 0.5); v = vec3(sin(vAt.x) * rr, r0 * sin(UNDER) - 1.5 * sin(u * PI * 0.5), cos(vAt.x) * rr); } // no neck: closed and rounded underneath
  v.xz = mat2(cos(uPose.x), -sin(uPose.x), sin(uPose.x), cos(uPose.x)) * v.xz; v.yz = mat2(cos(uPose.y), sin(uPose.y), -sin(uPose.y), cos(uPose.y)) * v.yz;
  vPos = v;
  float w = ${EYE}.0 - v.z, s = uPose.z * uZoom * 2.0 * min(uRes.x, uRes.y);
  gl_Position = vec4((v.x * s) / uRes.x, ((v.y + uPose.w) * s) / uRes.y, w * ((w - 300.0) / 700.0 * 2.0 - 1.0), w);
}`, fragmentShader: `${PRELUDE.replace("varying vec2 vUv;", "")}${FIELD}${ROOM}
varying vec2 vAt; varying vec3 vPos; uniform float uSummit;
void main() {
  float th = vAt.x, ph = vAt.y;
  float lod = max(0.0, log2(max(fwidth(ph) / TALL * 1536.0, 1e-4)) - 0.4);
  float r[${FACES}]; float top_ = 0.0;
  for (int k = 0; k < ${FACES}; k++) { float d = off(th, k); r[k] = uFace[k].y > 0.001 && (abs(d) < 0.9 || uFace[2].y < 1.0) ? faceR(d, ph, uFace[k].y, 0.0, k) : 0.0; top_ = max(top_, r[k]); }
  vec2 slope = vec2(0.0); float hollow = 0.0, sum = 0.0, most = 0.0; vec3 paint = vec3(0.0); float eyeAt = 9.0, eyeY = ph, gem = 0.0;
  for (int k = 0; k < ${FACES}; k++) {
    if (r[k] < top_ - 7.0) continue;
    float w = exp((r[k] - top_) / MELT), d = off(th, k);
    vec2 q = as_(d, ph, k), uv = vec2(clamp(q.x / SPAN + 0.5, 0.004, 0.996), (TOP - q.y) / TALL);
    // (the slopes are kept in 256 steps: five readings round the spot, turned at random from pixel to pixel, melt the steps out of the gloss)
    vec3 t = vec3(0.0); vec2 e = vec2(0.0); float turn_ = 6.2832 * hash21(gl_FragCoord.xy), wide_ = mix(2.6, 0.5, textureLod(uPaint, uv, lod + 1.0).r);
    for (int j = 0; j < 5; j++) { float a = turn_ + float(j) * 2.399963, rr = wide_ * sqrt((float(j) + 0.5) / 5.0); vec3 u = textureLod(uSlope, uv + vec2(cos(a), sin(a)) * rr / vec2(1024.0, 1536.0), lod).rgb; vec2 f_ = u.rg * 2.0 - 1.0; f_ = sign(f_) * f_ * f_; e += f_ / max(1.0 - abs(f_), 0.03); t += u; }
    t /= 5.0; e /= 5.0;
    float b0 = built(d, ph, k); e += vec2((built(d + 0.02, ph, k) - b0) / max(cos(ph), 0.05), built(d, ph + 0.02, k) - b0) / 0.02; // and the slope of its bones
    slope += e * w; hollow += t.b * w; paint += textureLod(uPaint, uv, lod).rgb * w;
    if (abs(abs(q.x) - uGaze) < eyeAt) { eyeAt = abs(abs(q.x) - uGaze); eyeY = ph; } gem += smoothstep(0.075, 0.066, length(vec2(q.x * 0.95, q.y - 0.319))) * w; sum += w; most = max(most, w);
  }
  slope /= sum; hollow /= sum; paint /= sum; gem /= sum;
  vec3 dir = toward(th, ph), eT = vec3(cos(th), 0.0, -sin(th)), eP = vec3(-sin(th) * sin(ph), cos(ph), -cos(th) * sin(ph));
  float below = smoothstep(UNDER + 0.03, UNDER - 0.03, ph), un = clamp((UNDER - ph) / 0.44, 0.0, 1.0);
  vec3 N = normalize(pose(normalize(mix(normalize(dir - eT * slope.x - eP * slope.y), normalize(vec3(sin(th) * 0.55 * (1.0 - un), -1.0, cos(th) * 0.55 * (1.0 - un))), below))));
  if (below > 0.5) { hollow = 0.5; paint = vec3(0.0); gem = 0.0; }
  vec3 V = normalize(vec3(0.0, 0.0, ${EYE}.0) - vPos), L = normalize(uLamp);
  if (dot(N, V) < 0.02) N = normalize(N + V * (0.02 - dot(N, V)));
  // the lamp's shadow, felt out over the relief; and the wide hollows
  vec3 back = vec3(L.x, L.y * cos(uPose.y) + L.z * sin(uPose.y), 0.0); back.z = L.z * cos(uPose.y) - L.y * sin(uPose.y);
  vec3 l = vec3(cos(uPose.x) * back.x + sin(uPose.x) * back.z, back.y, 0.0); l.z = -sin(uPose.x) * back.x + cos(uPose.x) * back.z;
  vec3 p0 = dir * top_; float shade = 1.0;
  for (int i = 1; i <= 7 && shade > 0.02; i++) {
    float t = 1.8 * float(i) * (1.0 + 0.32 * float(i)); vec3 q = p0 + l * t; float rq = length(q);
    float h = rq - headR(atan(q.x, q.z), asin(clamp(q.y / rq, -1.0, 1.0)), 0.0);
    shade = min(shade, smoothstep(-0.14 * t - 0.8, 0.08 * t + 0.1, h));
  }
  shade = mix(0.1, 1.0, shade);
  float wide = headR(th, ph, 4.5), ao = smoothstep(-0.62, 0.12, (top_ - wide) / 9.0) * smoothstep(0.02, 0.5, hollow);
  ao *= mix(0.72, 1.0, smoothstep(0.5, 0.95, most / sum)); // where two faces meet
  ao = mix(ao, 0.12, below); shade = mix(shade, 0.05, below);
  // lacquer: the sleeve's orange, deeper where it is thick; black hair; painted brows, lids and lips
  float hair = paint.r, eye = paint.g * step(-0.12, ph), lip = paint.g * step(ph, -0.12);
  vec3 skin = mix(vec3(0.42, 0.045, 0.008), vec3(0.72, 0.135, 0.018), smoothstep(0.2, 0.75, hollow));
  skin = mix(skin, vec3(0.2, 0.012, 0.012), lip * 0.85);
  skin = mix(skin, vec3(0.9, 0.5, 0.12), gem);
  float iris = length(vec2(eyeAt, eyeY - 0.045)) / mix(0.066, 0.05, sat((uGaze - 0.335) / 0.057));
  vec3 ball = mix(vec3(0.62, 0.5, 0.33), vec3(0.07, 0.022, 0.006), smoothstep(1.05, 0.9, iris)); ball = mix(ball, vec3(0.004), smoothstep(0.5, 0.4, iris));
  skin = mix(skin, ball, smoothstep(0.35, 0.65, eye));
  skin = mix(skin, vec3(0.006, 0.004, 0.004), smoothstep(0.2, 0.75, paint.b));
  vec3 base = mix(skin, vec3(0.006, 0.006, 0.010) + vec3(0.02, 0.009, 0.006) * smoothstep(0.5, 0.8, hollow), hair);
  float nl = max(dot(N, L), 0.0);
  vec3 light = vec3(1.0, 0.86, 0.68) * 1.45 * nl * shade
    + vec3(1.0, 0.45, 0.09) * (0.42 + 0.3 * uBass) * uDim.x * pow(max(abs(N.x) * 0.9 + 0.1 * N.z, 0.0), 1.6) * ao // amber from both sides
    + vec3(0.6, 0.2, 0.06) * 0.34 * max(-N.y * 0.7 + 0.3, 0.0) * ao + vec3(0.2, 0.17, 0.12) * (0.35 + 0.65 * ao);
  vec3 col = base * light;
  col += base * vec3(1.0, 0.25, 0.05) * 0.22 * smoothstep(0.0, 0.5, dot(N, L) + 0.35) * (1.0 - nl) * ao; // light that has been inside it
  vec3 R = reflect(-V, N); float nv = max(dot(N, V), 0.0), F = 0.045 + 0.955 * pow(1.0 - nv, 5.0);
  float dullish = mix(0.06, 0.22, hair);
  col += room(R, dullish) * F * mix(1.0, 0.8, hair) * smoothstep(0.05, 0.6, ao) * mix(0.35, 1.0, shade);       // the clear coat
  col += room(R, 0.55) * 0.05 * mix(base * 3.0, vec3(0.5, 0.42, 0.4), hair) * ao;                             // the broad sheen under it
  vec3 Hv = normalize(L + V); float nh = max(dot(N, Hv), 0.0);
  col += vec3(1.0, 0.8, 0.52) * (pow(nh, 700.0) * 2.2 + pow(nh, 60.0) * 0.12 * (1.0 + hair)) * shade * nl * 1.4;
  gl_FragColor = vec4(pow(aces(col * 1.05 * uDim.y), vec3(0.4545)), 1.0);
}`, toneMapped: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      scene.add(mesh); own.mesh = mesh;
    };
    Promise.all([pic("relief.jpg"), pic("paint.jpg"), fetch(at("relief.bin")).then((r) => r.arrayBuffer())]).then(([slope, paint, bin]) => {
      const src = new Uint16Array(bin), half = new Uint16Array(src.length);
      for (let i = 0; i < src.length; i += 1) half[i] = THREE.DataUtils.toHalfFloat(src[i] / 256);
      const full = new Float32Array(src.length);
      for (let i = 0; i < src.length; i += 1) full[i] = src[i] / 256;
      const float = state.floats, tex = new THREE.DataTexture(float ? full : half, 256, 384, THREE.RedFormat, float ? THREE.FloatType : THREE.HalfFloatType);
      tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
      own.uRelief.value = tex; own.uSlope.value = slope; own.uPaint.value = paint;
      state.ready = true;
    }).catch(() => { state.failed = true; });
  },
  frame(own, U, L, sec, state, renderer) {
    if (state.ready && !state.made) { state.made = true; state.make({ uSummit: own.uSummit, uLamp: own.uLamp, uPose: own.uPose, uDim: own.uDim }); }
    const T = U.uProg.value, live = U.uLive.value;
    state.pace = (state.pace ?? 0.4) + ((0.25 + 0.75 * U.uHeat.value + 0.4 * U.uDrive.value) * live - (state.pace ?? 0.4)) * Math.min(1, sec / 2.5);
    state.lamp = (state.lamp ?? 0) + sec * (0.1 + 0.5 * U.uLead.value * live);
    state.sway = (state.sway ?? 0) + sec * (0.2 + 0.5 * state.pace);
    const wait = T < 0 ? -T * 241 : 0, jump = state.last === undefined || Math.abs(T - state.last) > 0.01; state.last = T; // seconds until its track begins
    // one slow turn, a little quicker when the music is full
    const go = ease(0.0, 0.05, T); if (jump) state.turn = Math.max(0, T - 0.02) * 30;
    state.turn += sec * state.pace * 0.19 * go * live * U.uMotion.value;
    // the end: the light round the head goes down and down, then all of it, to black (the next scene comes up out of that)
    { const at = T * 241, down = (a, b) => { const k = 1 - Math.max(0, Math.min(1, (at - a) / (b - a))); return (k * k * (3 - 2 * k)) ** 2.2; }; own.uDim.value.set(down(181, 200), down(192, 209)); }
    const f = state.own.uFace.value; for (let k = 0; k < FACES; k += 1) f[k].set((k * Math.PI) / 2, 1);
    // who they are: every half a minute each slowly becomes the next, never two alike
    { const at = Math.max(0, (T * 241) / EVERY), step = Math.floor(at), m = step ? ease(0, 1, ((at - step) * EVERY) / TAKES) : 1; state.who = `${step} ${m.toFixed(4)}`;
      for (let k = 0; k < FACES; k += 1) { const from = WHO[(Math.max(0, step - 1) * 3 + k * 2) % 8 ^ (k & 1)], to = WHO[(step * 3 + k * 2) % 8 ^ (k & 1)], v = to.map((x, i) => from[i] + (x - from[i]) * m); state.own.uEyes.value[k].set(v[0], v[1], v[2], v[3]); state.own.uMouth.value[k].set(v[4], v[5], v[6], v[7]); } }
    const tip = -0.1 + 0.025 * Math.sin(state.sway * 0.43);
    own.uPose.value.set(state.turn + 0.16 * Math.sin(state.sway * 0.6) * (1 - 0.6 * go), tip, 2.35, -22);
    // before its track: the summit. First it is seen through the mouth of the hall, from the hall's own eye (climb.js); then
    // the eye comes out onto the terrace at the pace it climbed with, slows, and goes in to the head
    if (wait > 0) {
      if (jump) state.out_ = 0; let D, high, look_, foc = FOCUS;
      if (ride.on) { D = EDGE + ride.left; high = ride.high; look_ = ride.look; state.out_ = 0; }
      else { const all = (state.out_ ||= jump ? 232 - OUT : wait), far = EDGE - 2.85, u = Math.min(1, 1 - wait / all), in_ = ease(0.1, 1, u); D = EDGE - far * (1 - (1 - u) ** Math.max(2, (SPEED * all) / far)); high = 1.7 + (4.464 - 1.7) * in_; look_ = 0; foc = FOCUS + (0.9 - FOCUS) * in_; }
      if (ride.listen) { if (!ride.on) ride.listen(U, L, sec, 1 - wait / 232); for (const k in ride.floor) own[k].value = ride.floor[k].value; }
      own.uFade.value = 1 - ease(0.25, 0.92, 1 - (D - 2.85) / (EDGE - 2.85)); // the floor's lights go down as one comes to the head
      const near_ = ease(0.62, 1, 1 - wait / 15.2), dy = 4.2 - high, zc = dy * Math.sin(look_) + D * Math.cos(look_), yc = dy * Math.cos(look_) - D * Math.sin(look_), z = (620 * foc * 0.012) / Math.max(0.5, zc);
      own.uAt.value.set(0, high, D, look_); own.uFocus.value = foc; own.uSummit.value = 1 - near_; own.uPose.value.set(state.turn + 0.16 * Math.sin(state.sway * 0.6) * near_, tip - look_ * 0.9, z, ((foc * yc) / Math.max(0.5, zc)) * 620 / z); if (state.own.mesh) state.own.mesh.visible = zc > 0.5;
    } else { own.uSummit.value = 0; if (state.own.mesh) state.own.mesh.visible = true; }
    ride.on = false;
    const a = -0.42 + 0.42 * Math.sin(state.lamp * 0.45);
    if (state.join) state.join(renderer);
    own.uLamp.value.set(Math.sin(a) * 0.8, 0.62 + 0.08 * Math.sin(state.lamp * 0.31), Math.cos(a) * 0.8).normalize();
  },
  fs: /* glsl */ `
uniform vec3 uLamp;
uniform vec4 uPose;
uniform float uSummit, uFocus; uniform vec4 uAt; // uAt: where the eye is on the summit, and how far it looks up
${ROOM}
// ---- outside, at the top: the hall's own black floor going on into the open, nothing over it, over a sea of cloud
uniform sampler2D uPast; uniform float uLate, uDuck, uFade; uniform vec4 uPart;
vec2 rolled(float ch, float ahead) { return textureLod(uPast, vec2((floor(ch + 0.5) + 0.5) / 24.0, (max(0.0, max(0.0, ahead - 2.0) * 2.0 - uLate) + 0.5) / 200.0), 0.0).rg; } // as in the hall (corridor.js)
float line(float d, float w, float px) { return smoothstep(w + px * 0.75, w - px * 0.75, d) * min(1.0, 2.2 * w / px); }
float puff(vec2 g) { vec2 o = vec2(uT * 0.05, uT * 0.02); float a = noise2(g * 0.030 + o), b = noise2(g * 0.075 + o * 2.0 + 7.0), c = noise2(g * 0.19 + o * 3.0 + 3.0); return a * 0.62 + (1.0 - abs(2.0 * b - 1.0)) * 0.26 + (1.0 - abs(2.0 * c - 1.0)) * 0.12; } // heaped, round-headed
vec3 clouds(vec3 e, vec3 d) {
  if (d.y > -0.004) return vec3(0.0);
  const float LOW = -34.0, HIGH = -9.0; float t = (HIGH - e.y) / d.y, dt = 0.0, h = 0.0; vec3 q = e;
  for (int i = 0; i < 34; i++) { q = e + d * t; h = mix(LOW, HIGH, puff(q.xz)); if (q.y < h || t > 900.0) break; dt = max(0.4, (q.y - h) * mix(0.9, 2.2, sat(t / 300.0))); t += dt; }
  if (t > 900.0) return vec3(0.0);
  float k = 0.9 + t * 0.012; vec2 s = vec2(puff(q.xz + vec2(k, 0.0)) - puff(q.xz - vec2(k, 0.0)), puff(q.xz + vec2(0.0, k)) - puff(q.xz - vec2(0.0, k))) * (HIGH - LOW) / (2.0 * k); vec3 n = normalize(vec3(-s.x, 1.0, -s.y));
  float deep = smoothstep(0.30, 0.80, puff(q.xz)), fluff = 0.80 + 0.4 * fbm2(q.xz * 0.55 + uT * 0.05), side = 0.5 + 0.5 * dot(n, normalize(vec3(-0.75, 0.35, -0.55)));
  vec3 c = vec3(0.040, 0.049, 0.074) * (0.10 + 0.9 * side * side) * mix(0.12, 1.0, deep) * fluff;
  float near_ = length(q - vec3(0.0, 4.2, 0.0)); c += vec3(1.0, 0.36, 0.08) * 0.045 * exp(-near_ / 26.0) * deep * (0.3 + 0.7 * side); // a breath of the gold on the nearest
  return c * exp(-t / 260.0);
}
vec3 summit(vec2 p) {
  float cl = cos(uAt.w), sl = sin(uAt.w); vec3 d = normalize(vec3(p / uFocus, -1.0)); d = vec3(d.x, d.y * cl - d.z * sl, d.z * cl + d.y * sl); vec3 e = uAt.xyz, c = vec3(0.0), lamp_ = vec3(0.0, 4.4, 0.0);
  float t = d.y < -1e-4 ? -e.y / d.y : 1e9; vec3 q = e + d * t;
  if (e.y > 0.0 && t < 200.0 && abs(q.x) < 7.0 && q.z > -7.0) { // the floor
    float px = t * 0.78 / uFocus * 0.68 / min(uRes.x, uRes.y), py = px / max(0.05, -d.y), ahead = max(0.0, e.z - q.z), way = ${(MOUTH + EDGE).toFixed(3)} - q.z;
    const float cell = ${STEP}; float lane = floor(q.x / cell + 0.5), lx = abs(q.x - lane * cell), lz = abs(way - floor(way / cell + 0.5) * cell), fade = smoothstep(95.0, 30.0, t);
    vec2 a1 = rolled(6.0 + abs(lane) * 6.0, ahead), k = rolled(0.0, ahead); float g1 = line(lx, 0.0032, px), g2 = line(lz, 0.0030, py) * smoothstep(0.30, 0.08, py), halo = exp(-lx * lx / 0.0016), kick = k.y * k.y, p1 = abs(abs(lane) - 3.0) < 0.5 ? 4.6 * kick : 1.6 * pow(a1.y, 1.5) * uDuck * step(abs(lane), 2.5);
    const vec3 GOLD = vec3(1.0, 0.43, 0.06), AMBER = vec3(1.0, 0.27, 0.03), HOT = vec3(1.0, 0.49, 0.10);
    c = ((mix(AMBER, HOT, abs(lane) > 2.5 ? 1.0 : 0.0) * (g1 + 0.10 * halo) * p1 + mix(GOLD, HOT, 0.6) * g2 * 2.4 * kick) * uLive + AMBER * g1 * 0.018 * step(abs(lane), 3.5)) * fade * 1.5 * exp(-pow(t / 78.0, 1.7)) * uFade * smoothstep(0.5, 9.0, length(q.xz));
    // polished: the head stands in it upside down, soft and dim
    vec3 r = vec3(d.x, -d.y, d.z); float s = max(0.0, dot(vec3(0.0, 4.2, 0.0) - q, vec3(r.x, 0.0, r.z)) / max(1e-4, dot(r.xz, r.xz))); vec3 at = q + r * s; float fres = 0.05 + 0.6 * pow(1.0 - sat(-d.y), 4.0);
    c += vec3(1.0, 0.24, 0.03) * fres * 0.42 * (exp(-at.x * at.x / 0.80) * smoothstep(6.9, 4.4, at.y) * smoothstep(2.9, 4.4, at.y));
    vec3 l = lamp_ - q; float d2 = dot(l, l); c += vec3(1.0, 0.36, 0.06) * 0.012 * (l.y / sqrt(d2)) * 9.0 / (5.0 + d2);
  } else c = clouds(e, d);
  float near_ = length(cross(lamp_ - e, d)); return c + vec3(1.0, 0.36, 0.06) * 0.022 / (0.5 + near_ * near_) * step(d.z, 0.0); // the glow of the gold in the damp air
}
vec3 scene(vec2 p) {
  p /= uZoom;
  // the dark: olive in the middle going to black above and below, amber coming in from the sides
  vec2 wide = p * vec2(min(uRes.x, uRes.y) / uRes.x, min(uRes.x, uRes.y) / uRes.y) * 2.0;
  float haze = fbm2(p * 1.7 + vec2(uT * 0.03, -uT * 0.02)) - 0.47;
  float side = abs(wide.x) + haze * 0.1; // amber at both sides
  float amber = smoothstep(0.52, 1.22, side + 0.22 * wide.y * wide.y - 0.04 + 0.05 * uBass);
  vec3 col = vec3(0.036, 0.034, 0.02) * (1.0 + 0.8 * haze) * smoothstep(1.35, 0.25, abs(wide.y));
  col = mix(col, vec3(0.78, 0.31, 0.03) * (0.8 + 0.25 * uBass) * uDim.x, uDim.x * amber * amber * smoothstep(1.5, 0.35, abs(wide.y)));
  if (uSummit > 0.0) col = mix(col, summit(p), uSummit);
  return pow(aces(col * 1.05 * uDim.y * mix(0.35, 1.0, uDim.x)), vec3(0.4545));
}
`,
};
