// The sun itself, and the way down onto it (the last part of Elixir, playa.js). What it looks like comes from NASA's Solar Dynamics
// Observatory (data/sun, analysis/sun-bake.py): the hot gas of its surface and the loops of its corona, photographed at one hour.
// The eye is held in the sun's own measure: its middle is the origin, its radius 1, and the picture faces along z. We come from
// far off along z, fall toward it, level out close over its surface and fly on up the picture (along y), under its arches.
export const RIM = 0.397; // the sun's radius in the picture, whose side is 1
const HIGH = 0.024, FAST = 0.027; // how close we fly, and how fast
const BAR = 1.742; // four beats of the track: an arch goes by on each

// smooth through its marks, and still where they are level
const along = (marks, t) => {
  if (t <= marks[0][0]) return marks[0][1]; const n = marks.length; if (t >= marks[n - 1][0]) return marks[n - 1][1];
  let i = 0; while (t > marks[i + 1][0]) i += 1; const slope = (k) => { if (k <= 0 || k >= n - 1) return 0; const a = (marks[k][1] - marks[k - 1][1]) / (marks[k][0] - marks[k - 1][0]), b = (marks[k + 1][1] - marks[k][1]) / (marks[k + 1][0] - marks[k][0]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const [x0, y0] = marks[i], [x1, y1] = marks[i + 1], h = x1 - x0, u = (t - x0) / h; return y0 + (y1 - y0) * u * u * (3 - 2 * u) + h * (slope(i) * u * (1 - u) ** 2 + slope(i + 1) * u * u * (u - 1));
};
const LEVEL = 224; // seconds into the track: we are down
// the whole journey by the clock: what the valley's horizon and the eye do, and where we are over the sun
export function journey(t) {
  const over = Math.exp(along([[60, 3.35], [96, 2.95], [128, 1.55], [152, 0.42], [182, -0.10], [206, -1.25], [LEVEL, Math.log(HIGH)]], t)); // how far from its surface, in its own radii
  return {
    here: 1, // one solid sun from the first second
    hor: along([[140, -0.15], [168, -0.62], [196, -3.8]], t), high: 1.75 + 2600 * along([[142, 0], [196, 1]], t) ** 1.6, space: along([[156, 0], [190, 1]], t),
    far: 1 + over, tilt: along([[60, 0.055], [128, -0.02], [156, -0.05], [190, 0], [206, 0.32], [LEVEL + 2, 1.10], [251, 1.13]], t),
    phi: along([[0, -0.26], [190, -0.34]], Math.min(t, 190)) + (t > 190 ? FAST * (t < LEVEL ? (t - 190) ** 2 / (2 * (LEVEL - 190)) : (LEVEL - 190) / 2 + t - LEVEL) : 0), low: along([[198, 0], [218, 1]], t),
  };
}
export const SUN = /* glsl */ `
uniform sampler2D uSun; uniform vec3 uAt, uFore, uUp; uniform float uHere, uLow, uSpace, uSunT; // uAt: the eye; uFore, uUp: which way it looks; uLow: 1 when we fly close
vec3 fire(float l) { // dark ember, orange, gold, white
  vec3 c = mix(vec3(0.045, 0.004, 0.002), vec3(0.42, 0.055, 0.004), smoothstep(0.02, 0.27, l)); c = mix(c, vec3(0.90, 0.285, 0.018), smoothstep(0.20, 0.52, l)); c = mix(c, vec3(1.0, 0.62, 0.10), smoothstep(0.46, 0.78, l)); return mix(c, vec3(1.0, 0.93, 0.66), smoothstep(0.74, 1.12, l));
}
// each kick runs out over it as a brighter front, from under us to the edge of the sun
float front(float far) { float s = 0.0; for (int i = 0; i < 4; i++) { float w = (log(far + 0.02) - (-3.6 + uWave[i] * 5.4)) / 0.34; s += exp(-w * w) * exp(-uWave[i] * 1.3); } return s * uLive; }
vec3 taken(vec3 n, float foot) { return textureLod(uSun, 0.5 + n.xy * ${RIM}, clamp(log2(foot * ${(RIM * 2560).toFixed(1)}), 0.0, 9.0)).rgb; }
float threads(vec2 q, float t) { vec2 w = vec2(noise2(q * 0.55 + t * 0.30), noise2(q * 0.55 + 9.0 - t * 0.26)) - 0.5; q += w * 1.9; float a = 1.0 - abs(2.0 * noise2(q * vec2(1.0, 0.62) + vec2(0.0, t * 0.5)) - 1.0); return a * a; } // fine hot threads, combed and drifting
float grain(vec3 n, float foot, float t) { // what the picture cannot hold, at three sizes; each fades out before it could shimmer
  vec2 q = vec2(asin(clamp(n.x, -1.0, 1.0)), atan(n.y, n.z)); float a = threads(q * 46.0, t), b = threads(q * 150.0 + 3.0, t * 1.6), c = threads(q * 520.0 + 7.0, t * 2.4), e = threads(q * 1900.0 + 1.0, t * 3.0); float ke = smoothstep(0.00034, 0.00012, foot), ka = smoothstep(0.012, 0.004, foot), kb = smoothstep(0.0040, 0.0013, foot), kc = smoothstep(0.0011, 0.0004, foot);
  return mix(0.42, a, ka) * 0.36 + mix(0.42, b, kb) * 0.28 + mix(0.42, c, kc) * 0.21 + mix(0.42, e, ke) * 0.15;
}
float stand(vec3 n) { vec2 q = vec2(asin(clamp(n.x, -1.0, 1.0)), atan(n.y, n.z)); vec3 s = textureLod(uSun, 0.5 + n.xy * ${RIM}, 1.5).rgb; float a = threads(q * 95.0, uSunT * 1.2), b = threads(q * 330.0 + 5.0, uSunT * 2.0); return 0.0085 * (0.30 * s.b + 0.42 * a * a + 0.28 * a * b); } // how high the flames stand
vec4 sunAt(vec2 p) { // its colour here, and how much of what is behind it hides
  vec3 X = vec3(1.0, 0.0, 0.0), d = normalize(uFore * FOC + X * p.x + uUp * p.y); float b = dot(uAt, d), c = dot(uAt, uAt), near2 = c - b * b, disc = 1.0 - near2, px = 2.0 / min(uRes.x, uRes.y) / FOC, close = sqrt(max(near2, 0.0)); vec3 col = vec3(0.0); float hide = 0.0;
  if (uLow > 0.0) { // close over it: the flames stand up, and are met one behind the other
    float R1 = 1.0085, top = R1 * R1 - near2; if (top > 0.0 && b < 0.0) {
      float t = max(0.0, -b - sqrt(top)), end = disc > 0.0 ? -b - sqrt(disc) : -b + sqrt(top), was = t; vec3 q = uAt + d * t; bool hit = false;
      for (int i = 0; i < 64; i++) { q = uAt + d * t; float r = length(q), gap = r - 1.0 - stand(q / r) * uLow; if (gap < 0.00002 + px * t * 0.5) { hit = true; break; } was = t; t += max(gap * 0.62, 0.0002 + t * 0.0032); if (t > end) { hit = disc > 0.0; t = end; break; } }
      if (hit && t < end) { float a = was, e = t; for (int k = 0; k < 5; k++) { float m = 0.5 * (a + e); q = uAt + d * m; float r = length(q); if (r - 1.0 - stand(q / r) * uLow < 0.0) e = m; else a = m; } t = e; } // the very place it is met
      if (hit) { q = uAt + d * t; vec3 n = normalize(q); float up = (length(q) - 1.0) / 0.0085, foot = px * t / max(0.12, dot(n, -d)) ; vec3 s = taken(n, foot); float g = grain(n, foot * 0.5, uSunT); float k = max(0.0, (g - 0.30) / 0.40), l = 0.015 + (0.30 + 0.62 * s.r + 0.30 * s.g) * (0.10 + 0.72 * k * k) + 0.70 * up * up * up;
        l += 0.16 * front(t) * (0.35 + g); l = mix(l, 0.36, smoothstep(0.06, 0.40, t) * 0.60); col = fire(l) * 0.95; hide = 1.0; }
    }
  } 
  if (hide < 0.5 && disc > 0.0 && b < 0.0) { float t = -b - sqrt(disc); vec3 n = normalize(uAt + d * t); float mu = max(dot(n, -d), 0.0), foot = px * t / max(mu, 0.15); vec3 s = taken(n, foot * 0.7); float g = foot < 0.012 ? grain(n, foot, uSunT * 0.6) : 0.42, l = 0.03 + 0.78 * pow(s.r, 1.35) + 0.46 * s.g * s.g; l *= mix(1.0, 0.18 + 1.9 * g * g * 2.0, smoothstep(0.012, 0.0028, foot) * 0.9); l += 0.16 * pow(1.0 - mu, 3.0);
    float small = smoothstep(5.0, 24.0, c * 0.08); l = mix(l, 1.16, small); col = mix(fire(l), vec3(1.16, 1.0, 0.66), small); hide = smoothstep(0.0, 1.0, disc / (px * t * 2.5 + 0.30 * small)); }
  col *= hide; // its own edge, soft, with what is behind it showing through
  { // the corona: seen from afar it is the photograph's; close by, a glow lying along the edge
    vec3 q = uAt - d * b; float at = max(b > 0.0 ? sqrt(c) : close, 1.0), foot = px * max(-b, 0.05); vec2 way = normalize(vec2(dot(q, X), dot(q, normalize(cross(X, d)) * -1.0)) + 1e-6); vec2 where_ = way * vec2(1.0, 1.0) * at; float ph = textureLod(uSun, 0.5 + where_ * ${RIM}, clamp(log2(foot * 1016.0), 0.0, 9.0)).g, red = textureLod(uSun, 0.5 + where_ * ${RIM}, 1.0).r;
    float out_ = at - 1.0, air = exp(-out_ / 0.10) * 0.34 + exp(-out_ / 0.55) * 0.13, line = exp(-out_ / 0.010) * 0.50; float seen = 1.0 - hide, rise_ = asin(clamp(dot(d, uAt) / sqrt(c), -1.0, 1.0)) + acos(clamp(1.0 / sqrt(c), -1.0, 1.0)); air = mix(air, exp(-max(rise_, 0.0) / 0.050) * 0.34 + exp(-max(rise_, 0.0) / 0.24) * 0.13, uLow); line = mix(line, exp(-max(rise_, 0.0) / 0.007) * 0.42, uLow); ph *= smoothstep(0.0, -0.12, b); red *= smoothstep(0.0, -0.12, b); vec3 halo = fire(0.95 * ph * smoothstep(0.235, 0.16, out_) * (1.0 - 0.9 * uLow) + 0.5 * red * (1.0 - uLow) * smoothstep(0.2, 0.05, out_)) * smoothstep(0.02, 0.22, ph + red) + vec3(1.0, 0.24, 0.02) * air + vec3(1.0, 0.56, 0.14) * line * mix(0.6 * smoothstep(12.0, 4.0, sqrt(c)), 1.0, uLow);
    col += halo * seen * (1.0 - 0.85 * smoothstep(5.0, 11.0, sqrt(c))); }
  return vec4(col, hide);
}
`;
const LOOP_VS = /* glsl */ `
attribute vec4 aFeet, aHow; varying float vS, vX, vA, vLit; varying vec2 vWay;
float age() { return fract(uSunT * (0.16 + 0.10 * aHow.z) + aHow.z * 37.0); } // every thread lives a few seconds: it rises out of the sun, opens, thins out and is gone
vec3 on_(float s) { float x = mix(aFeet.x, aFeet.z, s), f = mix(aFeet.y, aFeet.w, s), u = 4.0 * s * (1.0 - s), g = age(), h = aHow.x * pow(u, 0.72) * mix(0.30, 1.18, 1.0 - (1.0 - g) * (1.0 - g)), k = aHow.z * 40.0; f += aHow.y * u + u * 0.011 * sin(uSunT * 1.5 + k + s * 3.0); x += u * 0.009 * sin(uSunT * 1.1 + k * 1.7 + s * 4.0); vec3 n = normalize(vec3(sin(x), sin(f) * cos(x), cos(f) * cos(x))); return n * (1.0005 + h); }
vec3 seen(vec3 at) { vec3 v = at - uAt; return vec3(v.x, dot(v, uUp), dot(v, uFore)); }
void main() {
  float s = position.x, e = 0.012; vec3 w = on_(s), a = seen(on_(max(0.0, s - e))), b = seen(on_(min(1.0, s + e))), c = seen(w); float m = min(uRes.x, uRes.y), z = max(c.z, 0.004), px = 2.0 / m / FOC * z;
  vec2 way = b.xy / max(b.z, 0.004) - a.xy / max(a.z, 0.004); way = length(way) < 1e-6 ? vec2(1.0, 0.0) : normalize(way); float wide = 0.00007 + 0.00017 * aHow.z, real = max(wide, px * 0.75); c.xy += vec2(-way.y, way.x) * position.y * real * 2.0;
  vec3 d = w - uAt; float l = length(d); d /= l; float ca = -dot(uAt, d), h2 = dot(uAt, uAt) - ca * ca; float hid = ca > 0.0 && ca < l ? smoothstep(0.0, 0.004, 1.0 - h2) : 0.0; // behind the sun's own edge
  vA = smoothstep(0.0, 0.22, age()) * smoothstep(1.0, 0.55, age()) * pow(wide / real, 0.6) * (1.0 - hid) * smoothstep(0.0045, 0.012, length(w) - 1.0) * smoothstep(0.006, 0.03, c.z) * smoothstep(1.1, 0.35, l); vS = s; vX = position.y; vLit = uCh[int(aHow.w)]; vWay = vec2(aHow.z * 91.0, l); gl_Position = vec4(c.xy * FOC * m / uRes, c.z * 0.5, max(c.z, -1.0)); if (c.z < 0.0) gl_Position = vec4(3.0, 3.0, 3.0, 1.0);
}`;
const LOOP_FS = /* glsl */ `
varying float vS, vX, vA, vLit; varying vec2 vWay;
void main() { // the thread itself is hardly there: what shows is hot gas pouring along it from one foot to the other, each on its own channel
  float r = vWay.x, s = fract(r * 7.3) > 0.5 ? vS : 1.0 - vS, foot = min(vS, 1.0 - vS), p = fract(s * 1.3 - uSunT * (0.75 + 0.5 * fract(r * 3.1)) + r), head = exp(-(1.0 - p) * 6.5) * smoothstep(1.0, 0.965, p), grit = 0.55 + 0.45 * noise2(vec2(s * 60.0 - uSunT * 9.0, r));
  float l = 0.035 + (0.30 + 0.95 * vLit * vLit) * head * grit + 0.16 * exp(-foot / 0.05) + 0.20 * front(vWay.y) * head, k = exp(-vX * vX * 5.0) - 0.0067; l = min(l * 1.15, 1.0);
  gl_FragColor = vec4(fire(l + 0.12) * k * vA * l * 1.25 * uLow, 1.0);
}`;
// the arches: bundles of fine threads, rooted on both sides of our way, one bundle to a bar
export function arches(THREE, HEAD, uniforms, scene) {
  const rnd = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); }, bell = (i, k) => rnd(i, k) + rnd(i, k + 1) - 1, feet = [], how = [], strip = [], idx = [], N = 56;
  for (let j = 0; j <= N; j += 1) { strip.push(j / N, -1, 0, j / N, 1, 0); if (j < N) { const q = j * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } }
  const step = FAST * BAR, first = journey(214).phi; let id = 0;
  const bundle = (x, f, half, high, turn, count, spread) => { for (let i = 0; i < count; i += 1) { id += 1; const k = rnd(id, 1) ** 0.7, a = half * (0.45 + 0.75 * k) + spread * bell(id, 2) * 0.5, b = half * (0.45 + 0.75 * k) + spread * bell(id, 4) * 0.5, d = spread * bell(id, 6) * 0.8; feet.push(x - a * Math.cos(turn), f - a * Math.sin(turn) + d, x + b * Math.cos(turn), f + b * Math.sin(turn) + d * 0.4); how.push(high * (0.35 + 0.95 * k) * (0.82 + 0.36 * rnd(id, 8)), spread * bell(id, 9) * 0.6, rnd(id, 11), Math.floor(rnd(id, 12) * 24)); } };
  for (let i = 0; i < 24; i += 1) { const f = first + (i + 1) * step, r = (k) => rnd(i + 50, k); bundle(0.012 * bell(i, 30), f, 0.052 + 0.022 * r(1), 0.062 + 0.034 * r(2), 0.5 * bell(i, 3), 46, 0.022); if (i % 2) bundle((i % 4 > 1 ? 1 : -1) * (0.20 + 0.10 * r(4)), f + step * 0.4, 0.06 + 0.05 * r(5), 0.09 + 0.09 * r(6), 1.2 * bell(i, 7), 38, 0.035); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(strip, 3)); g.setIndex(idx); g.setAttribute("aFeet", new THREE.InstancedBufferAttribute(new Float32Array(feet), 4)); g.setAttribute("aHow", new THREE.InstancedBufferAttribute(new Float32Array(how), 4)); g.instanceCount = id;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader: HEAD + SUN + LOOP_VS, fragmentShader: HEAD + SUN + LOOP_FS, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true, toneMapped: false })); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.visible = false; scene.add(mesh); return mesh;
}
