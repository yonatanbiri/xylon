import { PRELUDE } from "../sleeves.js";

// Juno (Zig Zag, "Juno Transportation"; the sleeve's lacquered Buddha): a head in the middle of the dark, a
// saint's halo behind it like the sleeve's glossy orange disc, amber light coming in from the sides of an
// olive dark that goes to black. The head is faces all the way round: it begins as one, turns, and more
// come up out of it, four, then eight, until every eye belongs to two faces at once.
// The faces are a real sculpture's: a museum's scan of a Gandharan head (CC0, data/juno/CREDITS.txt),
// unwrapped into a relief round the head's axis, so any number of them can be laid round it and flow together.
// On the music: it sets how fast the head turns, eased over seconds; the melody carries the lamp round and
// slides its gloss over the lacquer; the bass warms the amber at the sides. Nothing jumps and nothing flashes.
const FACES = 8;
const ease = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * k * (k * (k * 6 - 15) + 10); };
const FIELD = /* glsl */ `
uniform sampler2D uRelief, uSlope, uPaint;
uniform vec2 uFace[${FACES}]; // where round the head each face looks, and how far it has come out
uniform vec4 uPose;           // turned, tipped, how large, how far up
uniform vec3 uLamp;
uniform float uGaze;           // where the irises stand
const float SPAN = 2.61799, TOP = 1.570796, TALL = 2.96706, MELT = 1.3; // the maps: 150 degrees across, 90 to -80 down; how softly faces meet (mm)
vec3 toward(float th, float ph) { return vec3(sin(th) * cos(ph), sin(ph), cos(th) * cos(ph)); }
float off(float th, int k) { return mod(th - uFace[k].x + PI, TAU) - PI; }
float faceR(float d, float ph, float out_, float lod) {
  float r = textureLod(uRelief, vec2(clamp(d / SPAN + 0.5, 0.004, 0.996), (TOP - ph) / TALL), lod).r;
  return r * mix(0.86, 1.0, out_) * (1.0 - 0.05 * smoothstep(1.2, 2.6, abs(d)));
}
// the head's radius that way: every face laid round it, the highest showing, softly joined
#ifdef JOIN
float headR(float th, float ph) {
  float top_ = 0.0, s = 0.0; float r[${FACES}];
  for (int k = 0; k < ${FACES}; k++) { r[k] = uFace[k].y > 0.001 ? faceR(off(th, k), ph, uFace[k].y, 0.0) : 0.0; top_ = max(top_, r[k]); }
  for (int k = 0; k < ${FACES}; k++) s += exp((r[k] - top_) / MELT);
  return top_ + MELT * log(max(s, 1.0));
}
#else
uniform sampler2D uJoined; // worked out beforehand, and again only while a face is coming out
float headR(float th, float ph, float lod) { return textureLod(uJoined, vec2(th / TAU + 0.5, (TOP - ph) / TALL), lod).r; }
#endif
vec3 pose(vec3 v) { v.xz = mat2(cos(uPose.x), -sin(uPose.x), sin(uPose.x), cos(uPose.x)) * v.xz; v.yz = mat2(cos(uPose.y), sin(uPose.y), -sin(uPose.y), cos(uPose.y)) * v.yz; return v; }
`;
const EYE = 620; // mm from the head to the eye that sees it
// the room it reflects: tall windows, warm walls, dark above and below
const ROOM = /* glsl */ `
vec3 room(vec3 d, float rough) {
  float a = atan(d.x, d.z), up = d.y, s = 0.05 + rough * 0.6;
  vec3 c = vec3(0.012, 0.009, 0.006) + vec3(0.9, 0.42, 0.08) * 0.5 * smoothstep(0.5 - s, 0.95 + s * 0.4, abs(d.x)) * smoothstep(0.95, 0.2, abs(up)) * (0.7 + 0.5 * uBass); // the amber at the sides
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
  uniforms: { uLamp: (THREE) => new THREE.Vector3(-0.5, 0.6, 0.7), uPose: (THREE) => new THREE.Vector4(0, 0, 1, 0) },
  build(THREE, scene, U, state) {
    const at = (f) => new URL(`../../../data/juno/${f}`, import.meta.url).href;
    const pic = (f) => new THREE.TextureLoader().loadAsync(at(f)).then((t) => { t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; });
    const own = { uFace: { value: Array.from({ length: FACES }, () => new THREE.Vector2()) }, uRelief: { value: null }, uSlope: { value: null }, uPaint: { value: null }, uGaze: { value: 0.335 }, uJoined: { value: null } };
    state.own = own;
    state.make = (shared) => { // once the maps are here
      const rt = new THREE.WebGLRenderTarget(1536, 768, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
      own.uJoined.value = rt.texture;
      const flat = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ defines: { JOIN: 1 }, uniforms: { ...U, ...shared, uFace: own.uFace, uRelief: own.uRelief, uSlope: own.uSlope, uPaint: own.uPaint, uGaze: own.uGaze }, depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: `${PRELUDE}${FIELD}\nvoid main() { gl_FragColor = vec4(headR((vUv.x - 0.5) * TAU, TOP - vUv.y * TALL), 0.0, 0.0, 1.0); }` }));
      quad.frustumCulled = false;
      flat.add(quad);
      let was = "";
      state.join = (renderer) => {
        const now = own.uFace.value.map((f) => f.y.toFixed(5)).join();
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
      const mat = new THREE.ShaderMaterial({ uniforms: { ...U, ...own, ...shared }, vertexShader: `${PRELUDE.replace("varying vec2 vUv;", "")}${FIELD}
varying vec2 vAt; varying vec3 vPos;
void main() {
  vAt = position.xy;
  float r = headR(vAt.x, vAt.y, 0.0);
  vec3 v = pose(toward(vAt.x, vAt.y) * r);
  vPos = v;
  float w = ${EYE}.0 - v.z, s = uPose.z * uZoom * 2.0 * min(uRes.x, uRes.y);
  gl_Position = vec4((v.x * s) / uRes.x, ((v.y + uPose.w) * s) / uRes.y, w * ((w - 300.0) / 700.0 * 2.0 - 1.0), w);
}`, fragmentShader: `${PRELUDE.replace("varying vec2 vUv;", "")}${FIELD}${ROOM}
varying vec2 vAt; varying vec3 vPos;
void main() {
  float th = vAt.x, ph = vAt.y;
  float lod = max(0.0, log2(max(fwidth(ph) / TALL * 1536.0, 1e-4)) - 0.4);
  float r[${FACES}]; float top_ = 0.0;
  for (int k = 0; k < ${FACES}; k++) { float d = off(th, k); r[k] = uFace[k].y > 0.001 && (abs(d) < 0.9 || uFace[2].y < 1.0) ? faceR(d, ph, uFace[k].y, 0.0) : 0.0; top_ = max(top_, r[k]); }
  vec2 slope = vec2(0.0); float hollow = 0.0, sum = 0.0, most = 0.0; vec3 paint = vec3(0.0); float eyeAt = 9.0, gem = 0.0;
  for (int k = 0; k < ${FACES}; k++) {
    if (r[k] < top_ - 7.0) continue;
    float w = exp((r[k] - top_) / MELT), d = off(th, k);
    vec2 uv = vec2(clamp(d / SPAN + 0.5, 0.004, 0.996), (TOP - ph) / TALL);
    vec3 t = textureLod(uSlope, uv, lod).rgb;
    vec2 e = t.rg * 2.0 - 1.0; e = sign(e) * e * e; e = e / max(1.0 - abs(e), 0.03);
    slope += e * w; hollow += t.b * w; paint += textureLod(uPaint, uv, lod).rgb * w;
    eyeAt = min(eyeAt, abs(abs(d) - uGaze)); gem += smoothstep(0.075, 0.066, length(vec2(d * 0.95, ph - 0.319))) * w; sum += w; most = max(most, w);
  }
  slope /= sum; hollow /= sum; paint /= sum; gem /= sum;
  vec3 dir = toward(th, ph), eT = vec3(cos(th), 0.0, -sin(th)), eP = vec3(-sin(th) * sin(ph), cos(ph), -cos(th) * sin(ph));
  vec3 N = normalize(pose(normalize(dir - eT * slope.x - eP * slope.y)));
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
  // lacquer: the sleeve's orange, deeper where it is thick; black hair; painted brows, lids and lips
  float hair = paint.r, eye = paint.g * step(-0.12, ph), lip = paint.g * step(ph, -0.12);
  vec3 skin = mix(vec3(0.42, 0.045, 0.008), vec3(0.72, 0.135, 0.018), smoothstep(0.2, 0.75, hollow));
  skin = mix(skin, vec3(0.2, 0.012, 0.012), lip * 0.85);
  skin = mix(skin, vec3(0.9, 0.5, 0.12), gem);
  float iris = length(vec2(eyeAt, ph - 0.045)) / mix(0.066, 0.05, sat((uGaze - 0.335) / 0.057));
  vec3 ball = mix(vec3(0.62, 0.5, 0.33), vec3(0.07, 0.022, 0.006), smoothstep(1.05, 0.9, iris)); ball = mix(ball, vec3(0.004), smoothstep(0.5, 0.4, iris));
  skin = mix(skin, ball, smoothstep(0.35, 0.65, eye));
  skin = mix(skin, vec3(0.006, 0.004, 0.004), smoothstep(0.2, 0.75, paint.b));
  vec3 base = mix(skin, vec3(0.006, 0.006, 0.010) + vec3(0.02, 0.009, 0.006) * smoothstep(0.5, 0.8, hollow), hair);
  float nl = max(dot(N, L), 0.0);
  vec3 light = vec3(1.0, 0.86, 0.68) * 1.45 * nl * shade
    + vec3(1.0, 0.45, 0.09) * (0.42 + 0.3 * uBass) * pow(max(abs(N.x) * 0.9 + 0.1 * N.z, 0.0), 1.6) * ao // amber from both sides
    + vec3(0.6, 0.2, 0.06) * 0.34 * max(-N.y * 0.7 + 0.3, 0.0) * ao + vec3(0.2, 0.17, 0.12) * (0.35 + 0.65 * ao);
  vec3 col = base * light;
  col += base * vec3(1.0, 0.25, 0.05) * 0.22 * smoothstep(0.0, 0.5, dot(N, L) + 0.35) * (1.0 - nl) * ao; // light that has been inside it
  vec3 R = reflect(-V, N); float nv = max(dot(N, V), 0.0), F = 0.045 + 0.955 * pow(1.0 - nv, 5.0);
  float dullish = mix(0.06, 0.22, hair);
  col += room(R, dullish) * F * mix(1.0, 0.8, hair) * smoothstep(0.05, 0.6, ao) * mix(0.35, 1.0, shade);       // the clear coat
  col += room(R, 0.55) * 0.05 * mix(base * 3.0, vec3(0.5, 0.42, 0.4), hair) * ao;                             // the broad sheen under it
  vec3 Hv = normalize(L + V); float nh = max(dot(N, Hv), 0.0);
  col += vec3(1.0, 0.8, 0.52) * (pow(nh, 700.0) * 2.2 + pow(nh, 60.0) * 0.12 * (1.0 + hair)) * shade * nl * 1.4;
  gl_FragColor = vec4(pow(aces(col * 1.05), vec3(0.4545)) * smoothstep(-215.0, -95.0, vPos.y), 1.0);
}`, toneMapped: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      scene.add(mesh);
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
    if (state.ready && !state.made) { state.made = true; state.make({ uLamp: own.uLamp, uPose: own.uPose }); }
    const T = U.uProg.value, live = U.uLive.value;
    state.pace = (state.pace ?? 0.4) + ((0.25 + 0.75 * U.uHeat.value + 0.4 * U.uDrive.value) * live - (state.pace ?? 0.4)) * Math.min(1, sec / 2.5);
    state.lamp = (state.lamp ?? 0) + sec * (0.1 + 0.5 * U.uLead.value * live);
    state.sway = (state.sway ?? 0) + sec * (0.2 + 0.5 * state.pace);
    if (state.turn === undefined || Math.abs(T - state.last) > 0.01) state.turn = Math.max(0, T - 0.07) * 24; // a seek lands where the head would be
    state.last = T;
    // one face to begin with, only swaying; then it turns, and the others come up out of it
    const go = ease(0.05, 0.16, T);
    state.turn += sec * state.pace * 0.17 * go * U.uMotion.value;
    const four = [ease(0.06, 0.15, T), ease(0.1, 0.2, T), ease(0.07, 0.17, T)], f = state.own.uFace.value;
    for (let k = 0; k < FACES; k += 1) {
      const out = k === 0 ? 1 : k % 2 === 0 ? four[k / 2 - 1] : ease(0.34 + 0.02 * k, 0.5 + 0.02 * k, T);
      f[k].set((k * Math.PI) / 4, out);
    }
    state.own.uGaze.value = 0.335 + 0.057 * ease(0.36, 0.6, T);
    own.uPose.value.set(state.turn + 0.16 * Math.sin(state.sway * 0.6) * (1 - 0.6 * go), -0.1 + 0.025 * Math.sin(state.sway * 0.43), 2.35, -12);
    const a = -0.42 + 0.42 * Math.sin(state.lamp * 0.45);
    if (state.join) state.join(renderer);
    own.uLamp.value.set(Math.sin(a) * 0.8, 0.62 + 0.08 * Math.sin(state.lamp * 0.31), Math.cos(a) * 0.8).normalize();
  },
  fs: /* glsl */ `
uniform vec3 uLamp;
uniform vec4 uPose;
${ROOM}
vec3 scene(vec2 p) {
  p /= uZoom;
  // the dark: olive in the middle going to black above and below, amber coming in from the sides
  vec2 wide = p * vec2(min(uRes.x, uRes.y) / uRes.x, min(uRes.x, uRes.y) / uRes.y) * 2.0;
  float haze = fbm2(p * 1.7 + vec2(uT * 0.03, -uT * 0.02)) - 0.47;
  float side = abs(wide.x) + haze * 0.1;
  float amber = smoothstep(0.52, 1.22, side + 0.22 * wide.y * wide.y - 0.04 + 0.05 * uBass);
  vec3 col = vec3(0.036, 0.034, 0.02) * (1.0 + 0.8 * haze) * smoothstep(1.35, 0.25, abs(wide.y));
  col = mix(col, vec3(0.78, 0.31, 0.03) * (0.8 + 0.25 * uBass), amber * amber * smoothstep(1.5, 0.35, abs(wide.y)));
  // the halo: the sleeve's lacquered disc, dished, with a rolled rim
  vec2 c = p - vec2(0.0, (uPose.w + 22.0) * uPose.z / 640.0);
  float R = 0.405, r = length(c), px = 1.0 / min(uRes.x, uRes.y) / uZoom;
  float a = atan(c.x, c.y);
  col *= 1.0 - 0.55 * smoothstep(R + 0.12, R, r); // its shade on the wall
  if (r < R + 2.0 * px) {
    float rim = smoothstep(R - 0.052, R - 0.044, r), t = (r - (R - 0.024)) / 0.024;
    // cut into its face: a wreath of long petals, very shallow
    float n = 32.0, pa = (fract(a / TAU * n + 0.5) - 0.5) * 2.0, pr = (r - 0.235) / 0.11;
    float petal = abs(pa) - sqrt(max(0.0, 1.0 - pr * pr)) * (0.96 - 0.25 * pr);
    float line = exp(-petal * petal / 0.006) * step(abs(pr), 1.0) + 0.7 * exp(-pow((r - 0.351) / 0.0016, 2.0));
    float vein = exp(-pa * pa / 0.004) * smoothstep(1.0, 0.2, abs(pr + 0.1));
    float slope = mix(-0.55 * r / R, 0.95 * t, rim) + (1.0 - rim) * 0.1 * line * sign(pr + 0.001);
    vec2 out_ = c / max(r, 1e-4), round_ = vec2(-out_.y, out_.x);
    vec3 N = normalize(vec3(out_ * slope + round_ * (1.0 - rim) * (0.14 * line * sign(pa) - 0.05 * vein * sign(pa)), 1.0));
    vec3 L = normalize(uLamp), V = normalize(vec3(-p * 0.9, 1.0));
    vec3 base = mix(vec3(0.62, 0.155, 0.03), vec3(0.5, 0.06, 0.01), rim);
    base = mix(base, vec3(0.8, 0.33, 0.07), 0.45 * (line + vein * 0.6) * (1.0 - rim));
    // the head's shadow lies on it, away from the lamp
    vec2 h = (c - vec2(-L.x, -L.y * 0.4) * 0.075) * vec2(1.0, 0.72);
    float dark = smoothstep(0.13, 0.36, length(h));
    vec3 lit = base * (vec3(1.0, 0.84, 0.62) * 1.25 * max(dot(N, L), 0.0) * mix(0.16, 1.0, dark) + vec3(0.32, 0.17, 0.07) * mix(0.5, 1.0, dark));
    vec3 Q = reflect(-V, N); float F = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
    lit += (room(Q, 0.05) * F * 1.4 + room(Q, 0.5) * 0.06 * base * 2.0) * mix(0.3, 1.0, dark);
    // a light that travels round the rim with the melody
    float run = mod(a - uT * 0.35 + PI, TAU) - PI;
    lit += vec3(1.0, 0.6, 0.2) * rim * exp(-run * run * 5.0) * (0.12 + 0.6 * uLead) * smoothstep(1.0, 0.0, abs(t)) * 0.5;
    col = mix(col, lit, smoothstep(R + px, R - px, r));
  }
  return pow(aces(col * 1.05), vec3(0.4545));
}
`,
};
