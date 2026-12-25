import { PRELUDE } from "../sleeves.js";

// Juno (Zig Zag, "Juno Transportation"; the sleeve's lacquered Buddha): a head in the middle of the dark, a
// saint's halo behind it like the sleeve's glossy orange disc, amber light coming in from the sides of an
// olive dark that goes to black. It begins before its own track does, on a summit above every other mountain, at the
// edge of a shrine over a sea of fog: the last hall climbed up to here, and the eye goes in to the head until there is
// nothing else.
// The head is faces all the way round: one, then four, then twenty (eight, eight more in a crown above them and four at
// the top), and back, a change every four bars and later every two, each part of it on a kick. The eye goes all the way
// round it one way while it turns the other, and each tier turns against the one below.
// The faces are a real sculpture's: a museum's scan of a Gandharan head (CC0, data/juno/CREDITS.txt),
// unwrapped into a relief round the head's axis, so any number of them can be laid round it and flow together.
// On the music: it sets how fast everything turns, eased over seconds; the melody carries the lamp round and
// slides its gloss over the lacquer; the bass warms the amber at the sides. Nothing flashes.
const FACES = 8;
const ease = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * k * (k * (k * 6 - 15) + 10); };
const FIELD = /* glsl */ `
uniform sampler2D uRelief, uSlope, uPaint;
uniform vec2 uFace[${FACES}]; // where round the head each face looks, and how far it has come out
uniform vec4 uPose;           // turned, tipped, how large, how far up
uniform vec3 uLamp;
uniform vec2 uTier;            // which tier: how large it is, how far up it sits (mm)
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
  lead: 24,
  uniforms: { uLamp: (THREE) => new THREE.Vector3(-0.5, 0.6, 0.7), uPose: (THREE) => new THREE.Vector4(0, 0, 1, 0), uTier: (THREE) => new THREE.Vector2(1, 0), uOrbit: 0, uHalo: 1, uTop: 0, uSummit: 0, uAt: (THREE) => new THREE.Vector4(0, 1.7, 30, 0) },
  build(THREE, scene, U, state) {
    const at = (f) => new URL(`../../../data/juno/${f}`, import.meta.url).href;
    const pic = (f) => new THREE.TextureLoader().loadAsync(at(f)).then((t) => { t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; });
    const own = { uFace: { value: Array.from({ length: FACES }, () => new THREE.Vector2()) }, uRelief: { value: null }, uSlope: { value: null }, uPaint: { value: null }, uGaze: { value: 0.335 }, uJoined: { value: null } };
    state.own = own;
    const crown = { ...own, uFace: { value: Array.from({ length: FACES }, (_, k) => new THREE.Vector2((k * Math.PI) / 4, 1)) }, uJoined: { value: null }, uPose: { value: new THREE.Vector4() }, uTier: { value: new THREE.Vector2(0.62, 0) } };
    const top_ = { ...own, uFace: { value: Array.from({ length: FACES }, (_, k) => new THREE.Vector2((k * Math.PI) / 4, k % 2 ? 0 : 1)) }, uJoined: { value: null }, uPose: { value: new THREE.Vector4() }, uTier: { value: new THREE.Vector2(0.42, 0) } };
    state.tiers = [own, crown, top_]; state.halo = { uOrbit: null };
    state.make = (shared_) => { // once the maps are here
      const joins = []; let geo = null;
      const one = (own, n_) => {
      let shared; const small = n_ > 0, rt = new THREE.WebGLRenderTarget(small ? 1024 : 1536, small ? 512 : 768, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
      own.uJoined.value = rt.texture; shared = { ...shared_ }; if (small) { delete shared.uPose; delete shared.uTier; }
      const flat = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ defines: { JOIN: 1 }, uniforms: { ...U, ...shared, uFace: own.uFace, uRelief: own.uRelief, uSlope: own.uSlope, uPaint: own.uPaint, uGaze: own.uGaze }, depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: `${PRELUDE}${FIELD}\nvoid main() { gl_FragColor = vec4(headR((vUv.x - 0.5) * TAU, TOP - vUv.y * TALL), 0.0, 0.0, 1.0); }` }));
      quad.frustumCulled = false;
      flat.add(quad);
      let was = "";
      joins.push((renderer) => {
        const now = own.uFace.value.map((f) => f.y.toFixed(5)).join();
        if (now === was) return;
        was = now;
        renderer.setRenderTarget(rt);
        renderer.render(flat, cam);
      });
      if (!geo) { const COLS = 540, ROWS = 300; geo = new THREE.BufferGeometry(); const P = new Float32Array((COLS + 1) * (ROWS + 1) * 3), I = new Uint32Array(COLS * ROWS * 6);
      let n = 0;
      for (let y = 0; y <= ROWS; y += 1) for (let x = 0; x <= COLS; x += 1) { P[n++] = (x / COLS) * Math.PI * 2 - Math.PI; P[n++] = Math.PI / 2 - (y / ROWS) * 2.96; P[n++] = 0; }
      n = 0;
      for (let y = 0; y < ROWS; y += 1) for (let x = 0; x < COLS; x += 1) { const a = y * (COLS + 1) + x, b = a + COLS + 1; I[n++] = a; I[n++] = b; I[n++] = a + 1; I[n++] = a + 1; I[n++] = b; I[n++] = b + 1; }
      geo.setAttribute("position", new THREE.BufferAttribute(P, 3));
      geo.setIndex(new THREE.BufferAttribute(I, 1)); }
      const mat = new THREE.ShaderMaterial({ uniforms: { ...U, ...own, ...shared, uFace: own.uFace, uJoined: own.uJoined, uGaze: own.uGaze }, vertexShader: `${PRELUDE.replace("varying vec2 vUv;", "")}${FIELD}
varying vec2 vAt; varying vec3 vPos;
void main() {
  vAt = position.xy;
  float r = headR(vAt.x, vAt.y, 0.0);
  vec3 v = toward(vAt.x, vAt.y) * r * uTier.x; v.xz = mat2(cos(uPose.x), -sin(uPose.x), sin(uPose.x), cos(uPose.x)) * v.xz; v.y += uTier.y; v.yz = mat2(cos(uPose.y), sin(uPose.y), -sin(uPose.y), cos(uPose.y)) * v.yz;
  vPos = v;
  float w = ${EYE}.0 - v.z, s = uPose.z * uZoom * 2.0 * min(uRes.x, uRes.y);
  gl_Position = vec4((v.x * s) / uRes.x, ((v.y + uPose.w) * s) / uRes.y, w * ((w - 300.0) / 700.0 * 2.0 - 1.0), w);
}`, fragmentShader: `${PRELUDE.replace("varying vec2 vUv;", "")}${FIELD}${ROOM}
varying vec2 vAt; varying vec3 vPos; uniform float uSummit;
void main() {
  if (uSummit > 0.0 && vPos.y < -138.0) discard; // it stands in its pedestal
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
  gl_FragColor = vec4(pow(aces(col * 1.05), vec3(0.4545)) * (uTier.y > 0.0 ? smoothstep(-1.55, -0.95, ph) * 0.65 + 0.35 : smoothstep(-215.0, -95.0, vPos.y)), 1.0);
}`, toneMapped: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      scene.add(mesh); own.mesh = mesh;
      };
      state.tiers.forEach(one); state.join = (renderer) => { state.tiers.forEach((t, i) => { if (t.mesh.visible) joins[i](renderer); }); };
      // the halo, a solid dished disc with a rolled rim, so the eye can go round it
      const PR = [], SEG = 180, R = 107, W = 6.4; for (let i = 0; i <= 14; i += 1) { const q = (i / 14) * (R - 2 * W); PR.push([q, -3.4 * (1 - (q / R) ** 2), 1]); } for (let i = 0; i <= 18; i += 1) { const a = Math.PI * (1 - i / 18) * 1.0; PR.push([R - W + Math.cos(a) * W, Math.sin(a) * W * 0.8, 1]); } for (let i = 0; i <= 8; i += 1) PR.push([R - (i / 8) * R, -4.5 - 1.5 * (i / 8), -1]);
      const hp = [], hx = [], hz = []; PR.forEach(([r_, z_, f_]) => { for (let k = 0; k <= SEG; k += 1) { const a = (k / SEG) * Math.PI * 2; hp.push(Math.sin(a) * r_, Math.cos(a) * r_, z_); hz.push(f_); } }); for (let i = 0; i < PR.length - 1; i += 1) for (let k = 0; k < SEG; k += 1) { const a = i * (SEG + 1) + k, b = a + SEG + 1; hx.push(a, a + 1, b, a + 1, b + 1, b); }
      const hg = new THREE.BufferGeometry(); hg.setAttribute("position", new THREE.Float32BufferAttribute(hp, 3)); hg.setAttribute("aF", new THREE.Float32BufferAttribute(hz, 1)); hg.setIndex(hx); hg.computeVertexNormals();
      const halo = new THREE.Mesh(hg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, toneMapped: false, uniforms: { ...U, ...shared_, uOrbit: state.shared.uOrbit, uHalo: state.shared.uHalo, uSummit: shared_.uSummit }, vertexShader: `${PRELUDE.replace("varying vec2 vUv;", "")}
uniform vec4 uPose; uniform float uOrbit, uHalo, uSummit; attribute float aF; varying vec3 vL, vV, vNv; varying float vF;
vec3 swing(vec3 v) { float c = cos(uOrbit), s = sin(uOrbit); return vec3(c * v.x - s * v.z, v.y, s * v.x + c * v.z); }
void main() { vL = position; vF = aF; vec3 v = swing(vec3(position.xy * uHalo, position.z * uHalo - 88.0 * mix(1.0, uHalo, 0.35))); v.y += 22.0 - (uPose.w + 12.0) * (1.0 - step(1e-4, uSummit)); // on the summit it goes with the head, wherever that is seen
  vNv = swing(normalize(normal)); vV = v;
  float w = ${EYE}.0 - v.z, s = uPose.z * uZoom * 2.0 * min(uRes.x, uRes.y); gl_Position = vec4((v.x * s) / uRes.x, ((v.y + uPose.w) * s) / uRes.y, w * ((w - 300.0) / 700.0 * 2.0 - 1.0), w); }`, fragmentShader: `${PRELUDE.replace("varying vec2 vUv;", "")}
uniform vec3 uLamp; uniform vec4 uPose; uniform float uOrbit, uHalo; varying vec3 vL, vV, vNv; varying float vF;
${ROOM}
vec3 swing(vec3 v) { float c = cos(uOrbit), s = sin(uOrbit); return vec3(c * v.x - s * v.z, v.y, s * v.x + c * v.z); }
void main() {
  vec2 c = vL.xy * (0.405 / 107.0); float R = 0.405, r = length(c), a = atan(c.x, c.y), px = fwidth(r);
  float behind = smoothstep(-0.05, -0.75, cos(uOrbit)), hole = 0.352 * behind; if (r < hole) discard; // seen from behind it opens, and only its rim is left round the head
  float rim = smoothstep(R - 0.052, R - 0.044, r), t = (r - (R - 0.024)) / 0.024;
  float n = 32.0, pa = (fract(a / TAU * n + 0.5) - 0.5) * 2.0, pr = (r - 0.235) / 0.11, petal = abs(pa) - sqrt(max(0.0, 1.0 - pr * pr)) * (0.96 - 0.25 * pr);
  float line = exp(-petal * petal / 0.006) * step(abs(pr), 1.0) + 0.7 * exp(-pow((r - 0.351) / 0.0016, 2.0)), vein = exp(-pa * pa / 0.004) * smoothstep(1.0, 0.2, abs(pr + 0.1));
  float slope = mix(-0.55 * r / R, 0.95 * t, rim) + (1.0 - rim) * 0.1 * line * sign(pr + 0.001);
  vec2 out_ = c / max(r, 1e-4), round_ = vec2(-out_.y, out_.x); vec3 V = normalize(vec3(0.0, 0.0, ${EYE}.0) - vV), N = vF > 0.5 ? swing(normalize(vec3(out_ * slope + round_ * (1.0 - rim) * (0.14 * line * sign(pa) - 0.05 * vein * sign(pa)), 1.0))) : normalize(vNv);
  if (abs(cos(uOrbit)) < 0.8 && rim > 0.5) N = normalize(mix(normalize(vNv), N, 0.4)); if (dot(N, V) < 0.0) N = normalize(N - 2.0 * dot(N, V) * V);
  vec3 L = normalize(uLamp), base = mix(vec3(0.62, 0.155, 0.03), vec3(0.5, 0.06, 0.01), rim); base = mix(base, vec3(0.8, 0.33, 0.07), 0.45 * (line + vein * 0.6) * (1.0 - rim) * step(0.5, vF));
  vec2 h = (c - vec2(-L.x, -L.y * 0.4) * 0.075) * vec2(1.0, 0.72); float dark = mix(1.0, smoothstep(0.13, 0.36, length(h)), smoothstep(0.2, 0.9, cos(uOrbit)));
  vec3 lit = base * (vec3(1.0, 0.84, 0.62) * 1.25 * max(dot(N, L), 0.0) * mix(0.16, 1.0, dark) + vec3(0.32, 0.17, 0.07) * mix(0.5, 1.0, dark)), Q = reflect(-V, N); float F = 0.05 + 0.95 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  lit += (room(Q, 0.05) * F * 1.4 + room(Q, 0.5) * 0.06 * base * 2.0) * mix(0.3, 1.0, dark);
  float run = mod(a - uT * 0.35 + PI, TAU) - PI; lit += vec3(1.0, 0.6, 0.2) * rim * exp(-run * run * 5.0) * (0.12 + 0.6 * uLead) * smoothstep(1.0, 0.0, abs(t)) * 0.5; // a light that travels round the rim with the melody
  gl_FragColor = vec4(pow(aces(lit * 1.05), vec3(0.4545)), 1.0);
}` }));
      halo.frustumCulled = false; halo.renderOrder = 0.5; scene.add(halo);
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
    if (state.ready && !state.made) { state.made = true; state.shared = { uOrbit: own.uOrbit, uHalo: own.uHalo }; state.make({ uSummit: own.uSummit, uLamp: own.uLamp, uPose: own.uPose, uTier: own.uTier }); }
    const T = U.uProg.value, live = U.uLive.value;
    state.pace = (state.pace ?? 0.4) + ((0.25 + 0.75 * U.uHeat.value + 0.4 * U.uDrive.value) * live - (state.pace ?? 0.4)) * Math.min(1, sec / 2.5);
    state.lamp = (state.lamp ?? 0) + sec * (0.1 + 0.5 * U.uLead.value * live);
    state.sway = (state.sway ?? 0) + sec * (0.2 + 0.5 * state.pace);
    const wait = T < 0 ? -T * 241 : 0, jump = state.last === undefined || Math.abs(T - state.last) > 0.01; state.last = T; // seconds until its track begins
    if (jump) { state.turn = Math.max(0, T) * -16; state.orbit = Math.max(0, T - 0.03) * 22; state.beats = Math.round(Math.max(0, T) * 560); state.at = 0; }
    // how many heads: one, four, twenty; a change every sixteen kicks, later every eight, and each part of it on its own kick
    const SHOW = [0, 1, 0, 1, 2, 1, 2, 0, 2, 1, 0, 2], half = T > 0.45 ? 8 : 16;
    if (L.beat && live > 0.5 && T >= 0) state.beats += 1;
    const step_ = Math.floor(state.beats / half), show = T < 0.012 ? 0 : SHOW[step_ % SHOW.length], part = state.beats % half; // part: kicks since the change
    const goal = [show > 0 ? 1 : 0, show > 1 ? 1 : 0, show > 1 && (part >= 1) ? 1 : 0, show > 1 && (part >= 2) ? 1 : 0], out = (state.out ||= [0, 0, 0, 0]), vel = (state.vel ||= [0, 0, 0, 0]);
    for (let k = 0; k < 4; k += 1) { if (jump) { out[k] = goal[k]; vel[k] = 0; } const dt = Math.min(sec, 0.033); vel[k] += ((goal[k] - out[k]) * 62 - vel[k] * 13.5) * dt * (0.15 + 0.85 * live); out[k] += vel[k] * dt; out[k] = Math.max(0, Math.min(1.03, out[k])); } // a spring, just short of a bounce
    // it turns one way, the eye goes round it the other, and each tier against the one below
    const go = T < 0 ? 0 : ease(0.0, 0.05, T), spin = sec * live * go * U.uMotion.value; state.turn -= spin * (0.10 + 0.20 * state.pace); state.orbit += spin * (0.14 + 0.17 * state.pace);
    own.uOrbit.value = state.orbit;
    const f = state.own.uFace.value; for (let k = 0; k < FACES; k += 1) f[k].set((k * Math.PI) / 4, k === 0 ? 1 : Math.min(1, k % 2 === 0 ? out[0] : out[1]));
    state.own.uGaze.value = 0.335 + 0.057 * Math.min(1, out[1]);
    const up = 0.55 * out[2] + 0.45 * out[3], size = 2.35 + (1.20 - 2.35) * up, tip = -0.1 + 0.025 * Math.sin(state.sway * 0.43) + 0.05 * up;
    own.uPose.value.set(state.turn - state.orbit + 0.16 * Math.sin(state.sway * 0.6) * (1 - 0.6 * go), tip, size, -12 - 98 * up); own.uHalo.value = 1 + (2.35 / size - 1) * 0.98; own.uTop.value = up;
    const lift = [0, -20 + 192 * out[2], 60 * out[2] + 226 * out[3]]; state.tiers.forEach((t, i) => { if (i && t.mesh) { t.mesh.visible = out[i + 1] > 0.02; const k = Math.min(1, out[i + 1]); t.uTier.value.set([1, 0.62, 0.42][i] * (0.35 + 0.65 * k), lift[i]); t.uPose.value.copy(own.uPose.value); t.uPose.value.x = (i === 1 ? -state.turn * 1.5 : state.turn * 2.2) - state.orbit; } });
    // before its track: the summit. The eye comes over the top looking up, bows to the fog below, then goes in to the head
    if (wait > 0) {
      const u = 24 - wait, in_ = ease(8, 24, u), D = 30 + (2.85 - 30) * in_, high = 5.4 + (4.344 - 5.4) * in_, look_ = 1.15 * (1 - ease(-1, 6.5, u)) - 0.30 * ease(2, 8, u) * (1 - ease(10, 19, u)), dy = 4.2 - high, zc = dy * Math.sin(look_) + D * Math.cos(look_), yc = dy * Math.cos(look_) - D * Math.sin(look_), K = 620 * 0.9 * 0.012;
      const z = K / Math.max(0.5, zc); own.uAt.value.set(0, high, D, look_); own.uSummit.value = 1 - ease(18.5, 24, u); own.uPose.value.set(0.16 * Math.sin(state.sway * 0.6) * in_, tip - look_ * 0.9, z, ((0.9 * yc) / Math.max(0.5, zc)) * 620 / z); own.uHalo.value = 1; own.uOrbit.value = 0; state.tiers.forEach((t) => { if (t.mesh) t.mesh.visible = zc > 0.5; });
      if (state.tiers[1].mesh) state.tiers[1].mesh.visible = state.tiers[2].mesh.visible = false;
    } else { own.uSummit.value = 0; if (state.own.mesh) state.own.mesh.visible = true; }
    const a = -0.42 + 0.42 * Math.sin(state.lamp * 0.45);
    if (state.join) state.join(renderer);
    own.uLamp.value.set(Math.sin(a) * 0.8, 0.62 + 0.08 * Math.sin(state.lamp * 0.31), Math.cos(a) * 0.8).normalize();
  },
  fs: /* glsl */ `
uniform vec3 uLamp;
uniform vec4 uPose;
uniform float uOrbit, uHalo, uTop, uSummit; uniform vec4 uAt; // uAt: where the eye is on the summit, and how far it looks up
${ROOM}
// ---- the summit: a shrine at the edge of the highest rock, night, the thinnest moon, and a sea of fog far below
float box3(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float shrine(vec3 p) {
  vec3 q = vec3(abs(p.x), p.y, p.z); float rock = 0.0, d = box3(p - vec3(0.0, -0.6, 18.0), vec3(6.4, 0.6, 20.6)); // the terrace, its last edge just behind the head
  d = min(d, box3(p - vec3(0.0, -1.9, 17.8), vec3(7.2, 0.8, 21.4)));
  float z = p.z - 5.8 * clamp(floor(p.z / 5.8 + 0.5), 0.0, 4.0); vec3 c = vec3(q.x - 4.7, p.y, z); float a = atan(c.z, c.x), l = length(c.xz);
  float shaft_ = 0.40 + 0.022 * cos(a * 16.0) + 0.16 * smoothstep(0.9, 0.0, p.y) + 0.10 * exp(-pow((p.y - 1.6) / 0.22, 2.0)) + 0.10 * exp(-pow((p.y - 4.9) / 0.20, 2.0)) + 0.55 * smoothstep(6.0, 7.2, p.y);
  d = min(d, max(l - shaft_, p.y - 7.2) * 0.75); d = min(d, box3(c - vec3(0.0, 0.18, 0.0), vec3(0.78, 0.18, 0.78)));
  d = min(d, box3(vec3(q.x - 4.7, p.y - 7.5, p.z - 11.6), vec3(0.55, 0.32, 13.0))); d = min(d, box3(vec3(q.x, p.y - 7.5, z), vec3(4.7, 0.30, 0.34)));
  float ped = max(length(p.xz) - (0.86 + 0.42 * smoothstep(0.9, 0.0, p.y) + 0.24 * smoothstep(1.7, 2.45, p.y) + 0.05 * cos(atan(p.z, p.x) * 16.0) * smoothstep(1.6, 2.4, p.y)), p.y - 2.5); return min(d, ped * 0.7);
}
vec3 night(vec3 d) {
  float up = d.y, a = atan(d.x, -d.z); vec3 c = mix(vec3(0.0052, 0.0076, 0.0165), vec3(0.0010, 0.0016, 0.0044), 1.0 - exp(-max(up, 0.0) * 3.0)), m = normalize(vec3(-0.42, 0.44, -0.80)), mx = normalize(cross(vec3(0.0, 1.0, 0.0), m)), my = cross(m, mx); vec2 q = vec2(dot(d, mx), dot(d, my)) / 0.021; float on = step(0.0, dot(d, m)), e = 0.9 / (0.9 * min(uRes.x, uRes.y) * 0.021);
  c += vec3(0.80, 0.88, 1.0) * smoothstep(1.0 + e, 1.0 - e, length(q)) * smoothstep(1.0 - e, 1.0 + e, length(q + vec2(0.050, 0.034))) * on * 0.9 + vec3(0.5, 0.65, 1.0) * 0.004 * on * exp(-length(q) * 0.22);
  if (up < 0.03) { // down to the fog, with the heads of lower mountains standing out of it, nearest last
    float flat_ = max(length(d.xz), 1e-3); vec3 fog = vec3(0.030, 0.043, 0.078);
    float far = 26.0 / max(-up, 0.004); vec2 g = d.xz * far; float bank = fbm2(g * 0.016 + vec2(uT * 0.02, 0.0)), lit = clamp(0.5 + 3.4 * (bank - fbm2(g * 0.016 + vec2(uT * 0.02 + 0.10, 0.08))), 0.0, 1.0); vec3 sea = fog * (0.32 + 0.60 * bank + 0.95 * lit * lit) ; sea = mix(sea, c * 1.5 + fog * 0.35, 1.0 - exp(-far / 620.0)); c = mix(c, sea, smoothstep(0.018, -0.02, up));
    for (int i = 4; i >= 0; i--) { float k = float(i), dist = 90.0 + 125.0 * k + 26.0 * k * k, y = uAt.y + up / flat_ * dist, u = a * (3.2 + 0.8 * k) + k * 17.0, h = -44.0 + 58.0 * pow(noise2(vec2(u * 1.1, k * 5.0 + 2.0)), 1.5) + 11.0 * (noise2(vec2(u * 5.2, k + 8.0)) - 0.5) + 4.5 * (noise2(vec2(u * 17.0, k + 3.0)) - 0.5) + 1.6 * (noise2(vec2(u * 53.0, k)) - 0.5); h = min(h, -5.0 - 1.5 * k);
      float in_ = smoothstep(0.35, -0.35, (y - h) / (0.5 + 0.004 * dist)); if (in_ > 0.0) { vec2 s = vec2(u * 7.0, y * 0.16); float face = clamp(0.35 + 4.0 * (fbm2(s) - fbm2(s + vec2(0.30, 0.22))), 0.0, 1.0); vec3 rock = vec3(0.0035, 0.0045, 0.0085) + vec3(0.040, 0.054, 0.088) * face * face; float deep = smoothstep(-6.0 - 1.5 * k, -27.0, y + 7.0 * (fbm2(vec2(u * 2.0 + uT * 0.015, y * 0.05)) - 0.5)); rock = mix(rock, fog * (0.55 + 0.35 * bank), max(deep, 1.0 - exp(-dist / 900.0))); c = mix(c, rock, in_); } }
  }
  return c;
}
vec3 summit(vec2 p) {
  float cl = cos(uAt.w), sl = sin(uAt.w); vec3 d = normalize(vec3(p / 0.9, -1.0)); d = vec3(d.x, d.y * cl - d.z * sl, d.z * cl + d.y * sl); vec3 e = vec3(uAt.x, uAt.y, uAt.z), c = night(d); float t = 0.05, hit = 0.0;
  for (int i = 0; i < 84; i++) { vec3 q = e + d * t; float s = shrine(q); if (s < 0.0012 * t) { hit = 1.0; break; } t += s; if (t > 60.0) break; }
  vec3 lamp_ = vec3(0.0, 4.4, 1.7);
  if (hit > 0.5) {
    vec3 q = e + d * t; vec2 k = vec2(1.0, -1.0) * (0.002 + 0.0006 * t); vec3 n = normalize(k.xyy * shrine(q + k.xyy) + k.yyx * shrine(q + k.yyx) + k.yxy * shrine(q + k.yxy) + k.xxx * shrine(q + k.xxx)); float ao = clamp(0.3 + 1.1 * shrine(q + n * 0.5), 0.0, 1.0), grain = 0.75 + 0.5 * fbm3(q * 3.1);
    vec3 l = lamp_ - q; float d2 = dot(l, l); l /= sqrt(d2); float nl = max(dot(n, l), 0.0); vec3 m = normalize(vec3(-0.42, 0.44, -0.80)), base = vec3(0.34, 0.25, 0.18) * grain;
    c = base * (vec3(1.0, 0.42, 0.09) * (nl * 9.0 + 0.5 * ao) / (5.0 + d2) * (0.85 + 0.35 * uPunch) + vec3(0.10, 0.14, 0.24) * (0.35 * max(dot(n, m), 0.0) + 0.10 * ao));
    if (n.y > 0.8 && q.y < 0.1) { float lane = floor(q.x / 0.88 + 0.5), lx = abs(q.x - lane * 0.88), px = t * 1.2 / min(uRes.x, uRes.y); float w = smoothstep(0.010 + px, 0.004, lx) * min(1.0, 0.02 / px) + 0.10 * exp(-lx * lx / 0.006), run = exp(-pow((fract(q.z / 22.0 + uBeats * 0.25 + 0.07 * abs(lane)) - 0.5) * 7.0, 2.0)); c += vec3(1.0, 0.56, 0.14) * w * (0.05 + 0.75 * run * uLive) * smoothstep(5.6, 4.4, abs(q.x)); } // the hall's lines of light run on here, to the head
    c = mix(c, vec3(0.010, 0.014, 0.028), 1.0 - exp(-t / 70.0));
  }
  float near_ = length(cross(lamp_ - vec3(0.0, 0.0, 1.6) - e, d)); c += vec3(1.0, 0.36, 0.06) * 0.030 / (0.5 + near_ * near_) * step(d.z, 0.0); // the glow of the gold in the damp air
  return c * 1.35;
}
vec3 scene(vec2 p) {
  p /= uZoom;
  // the dark: olive in the middle going to black above and below, amber coming in from the sides
  vec2 wide = p * vec2(min(uRes.x, uRes.y) / uRes.x, min(uRes.x, uRes.y) / uRes.y) * 2.0;
  float haze = fbm2(p * 1.7 + vec2(uT * 0.03, -uT * 0.02)) - 0.47;
  float side = abs(wide.x) + haze * 0.1, turn_ = atan(p.x / 2.35) + uOrbit, P = 0.70, fold_ = 1.0 - abs(mod(turn_ + 0.5 * P, P) - 0.5 * P) / (0.5 * P); // amber at both sides; and fainter hangings all round the room, passing as the eye goes round
  float amber = smoothstep(0.52, 1.22, side + 0.22 * wide.y * wide.y - 0.04 + 0.05 * uBass);
  vec3 col = vec3(0.036, 0.034, 0.02) * (1.0 + 0.8 * haze) * smoothstep(1.35, 0.25, abs(wide.y));
  col = mix(col, vec3(0.78, 0.31, 0.03) * (0.8 + 0.25 * uBass), amber * amber * smoothstep(1.5, 0.35, abs(wide.y)));
  float drape = smoothstep(0.35, 1.0, 1.0 - fold_ + 0.25 * haze); col += vec3(0.30, 0.115, 0.014) * drape * drape * (0.55 + 0.25 * uBass) * smoothstep(1.3, 0.3, abs(wide.y)) * smoothstep(0.02, 0.10, abs(sin(uOrbit * 0.5)));
  float r = length(p - vec2(0.0, 0.038)); col *= 1.0 - 0.55 * smoothstep(0.525, 0.405, r); // the halo's shade on the wall
  if (uSummit > 0.0) col = mix(col, summit(p), uSummit);
  return pow(aces(col * 1.05), vec3(0.4545));
}
`,
};
