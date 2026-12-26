// The cloud (Kundalini, "Cow Den"): night over a black plain, one star, and a wisp of cloud with something alight inside it. It is made of the music: it is heaped up
// from forty-eight billows, two for each channel of the track (data/channels/03.bin), the lows at its foot and the highs at its crown, and each swells as its own channel
// plays. Each channel also has a light of its own inside, and the kick is lit deep in the foot and goes up through it.
//   So it builds as the track does: a wisp for the first minute; at 1:13, 3:38 and 5:22 (the drops) it climbs; while the kick is away it only glows, room by room;
// from 5:43, when the kick has gone for good, day finds its top and comes down it, while the plain is still in the night.
//   Its surface is a real cloud's: the skin of a cumulus measured from a photograph (data/cloud/skin.gz, analysis/cloud-skin.py, CREDITS.txt) is laid on it at two sizes; how dense
// its edge is and how the low sun colours it were measured too.
//   How it is drawn: its shape (how far to the nearest billow) and its light (what reaches each place inside from all the lights, and from the sun) are worked out every
// frame in two small blocks of points on the graphics chip; the picture walks through them and adds the skin and the finest fluff (data/cloud/noise.bin, analysis/cloud-noise.mjs).
import { fetchData } from "../../core/util.js";
import { SND, channels, ease, table } from "./channels.js";

const START = 401, LEN = 402, N = 48, V = 1, FOC = 1.55, LO = [-3.1, 0.9, -2.3], SIZE = [6.2, 6.0, 4.6], SHAPE = [52, 52, 36], LIGHT = [32, 36, 22];
const URGE = [[0, 0.5], [60, 0.5], [72.4, 0.7], [73.0, 34], [79, 7], [96, 1.2], [159, 0.9], [164, 0.3], [216, 0.4], [217.6, 0.6], [218.2, 14], [225, 4], [240, 1.3], [308, 1.1], [312, 0.3], [321.4, 0.4], [322.0, 14], [329, 4], [343, 1.2], [350, 0.35], [402, 0.2]];
const WAKE = [0, 0, 1, 3, 8, 16, 28, 40, 52, 62, 70, 72, 74, 90, 112, 135, 160, 214, 217, 219, 236, 262, 300, 320]; // when each channel's billows begin
const FAR = [[0, 7.2], [66, 7.6], [92, 8.9], [214, 9.8], [240, 11.5], [318, 12.0], [345, 12.8], [402, 13.4]], LOOK = [[0, 1.95], [66, 2.05], [92, 2.35], [214, 2.5], [240, 2.95], [318, 3.05], [345, 3.3], [402, 3.4]];
const LEAN = (u) => 0.30 * Math.sin(u * 4.2) - 0.12; // the tower is not quite straight
const vec = (a) => `vec3(${a.map((x) => x.toFixed(3)).join(", ")})`;

const BOX = /* glsl */ `precision highp sampler3D; const vec3 LO = ${vec(LO)}, SIZE = ${vec(SIZE)}; const vec3 SUN = normalize(vec3(0.90, 0.16, -0.12)); const vec3 PEACH = vec3(1.0, 0.44, 0.17);
vec3 own(float u) { return mix(mix(vec3(0.05, 0.12, 0.85), vec3(0.04, 0.46, 0.86), smoothstep(0.0, 0.45, u)), vec3(0.30, 0.80, 0.66), smoothstep(0.42, 1.0, u)); } // the cover's waves: deep blue, blue, sea green
`;
const FILL_VS = "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }";
const SHAPE_FS = /* glsl */ `${BOX} uniform vec4 uBall[${N}]; uniform float uLayer;
void main() { vec3 p = LO + SIZE * vec3(gl_FragCoord.xy / vec2(${SHAPE[0]}.0, ${SHAPE[1]}.0), (uLayer + 0.5) / ${SHAPE[2]}.0); float d = 9.0; vec3 n = vec3(0.0, 0.0, 1.0); for (int i = 0; i < ${N}; i++) { if (uBall[i].w < 0.015) continue; float e = length((p - uBall[i].xyz) * vec3(1.0, 1.08, 1.0)) - uBall[i].w, h = clamp(0.5 + 0.5 * (d - e) / 0.20, 0.0, 1.0); d = mix(d, e, h) - 0.20 * h * (1.0 - h); n = mix(n, normalize(p - uBall[i].xyz + 1e-4), h); }
  float foot = 1.34 + 0.10 * sin(p.x * 2.1 + 0.6) * sin(p.z * 1.7) + 0.05 * sin(p.x * 5.3) - p.y, k = 0.22; d = 0.5 * (d + foot + sqrt((d - foot) * (d - foot) + k * k)) - 0.04; gl_FragColor = vec4(d, n); }`; // flat underneath, as they are
const LIGHT_FS = /* glsl */ `${BOX} ${SND} uniform sampler3D uShape; uniform vec4 uRoom[24]; uniform vec3 uFoot; uniform float uLayer, uSpread, uAmp;
float form(vec3 p) { return texture(uShape, (p - LO) / SIZE).r; }
void main() { vec3 p = LO + SIZE * vec3(gl_FragCoord.xy / vec2(${LIGHT[0]}.0, ${LIGHT[1]}.0), (uLayer + 0.5) / ${LIGHT[2]}.0), c = vec3(0.0); if (form(p) > 0.75) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  for (int k = 0; k < 24; k++) { vec3 e = uRoom[k].xyz - p; float r2 = dot(e, e), r = sqrt(r2), way = 0.0; for (int j = 1; j < 4; j++) way += clamp(-form(p + e * float(j) * 0.25) * 2.2, 0.0, 1.0); c += own(float(k) / 23.0) * snd(float(k), r / 9.0) * exp(-r * uSpread * (0.35 + way * 0.24)) / (0.05 + r2); }
  vec3 e = uFoot - p; float r = length(e); c = c * 0.150 * uAmp + PEACH * (0.12 + 0.88 * uAmp) * snd(24.0, r / 13.0) * exp(-r * 0.95) / (0.55 + r * r) * 0.50;
  float t = 0.0; for (int j = 1; j < 9; j++) t += clamp(-form(p + SUN * (float(j) * 0.20 - 0.06)) * 4.0 + 0.10, 0.0, 1.0); gl_FragColor = vec4(c, exp(-t * 0.85)); }`;

export default {
  name: "The Cloud", scale: 1.5, still: 1,
  uniforms: { uShape: null, uLight: null, uNoise: null, uSkin: null, uSky: 0, uSunk: 9, uBoil: 0, uWake: 0, uYoung: 1, uEye: (T) => new T.Vector3(0, 0.55, 8), uTo: (T) => new T.Vector3(0, 2, 0), uGlowAt: (T) => new T.Vector3(), uGlow: (T) => new T.Vector3() },
  build(THREE, scene, U, state) {
    const own = scene.children[0].material.uniforms, block = ([x, y, z]) => new THREE.WebGL3DRenderTarget(x, y, z, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    state.shape = block(SHAPE); state.light = block(LIGHT); own.uShape.value = state.shape.texture; own.uLight.value = state.light.texture; state.snd = channels(THREE, { number: 3, start: START, length: LEN, urge: URGE, wake: WAKE });
    const noise = own.uNoise.value = Object.assign(new THREE.Data3DTexture(new Uint8Array(8).fill(157), 2, 2, 2), { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });
    fetchData(`data/cloud/noise.bin?v=${V}`, "arrayBuffer").then((b) => { const t = new THREE.Data3DTexture(new Uint8Array(b), 96, 96, 96); Object.assign(t, { format: THREE.RedFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true }); own.uNoise.value = t; noise.dispose(); }).catch(() => {});
    const flat = own.uSkin.value = Object.assign(new THREE.Data3DTexture(new Uint8Array(27).map((_, i) => Math.max(0, Math.min(255, 127.5 + (i - 13) * 12.5))), 1, 1, 27), { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });
    fetchData(`data/cloud/skin.gz?v=${V}`, "arrayBuffer").then((b) => new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()).then((b) => { own.uSkin.value = Object.assign(new THREE.Data3DTexture(new Uint8Array(b), 512, 512, 27), { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true }); flat.dispose(); }).catch(() => {});
    let sd = 5; const g = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; }; // where each billow comes to rest, the low ones first
    state.home = Array.from({ length: N }, (_, i) => { const u = Math.floor(i / 2) / 23, a = i * 2.39996 + 0.4, wide = 0.42 + 1.42 * (1 - u) ** 0.85 + 0.16 * Math.sin(u * 17), arm = i % 4 === 1 && u > 0.25 && u < 0.62 ? 0.62 : 0, lean = LEAN(u) + arm, q = 0.50 + 0.50 * g(); return { x: Math.cos(a) * wide * q + lean, y: 1.62 + 4.05 * u ** 0.92 - arm * 0.5 + 0.25 * (g() - 0.5), z: Math.sin(a) * wide * 0.72 * q, r: (0.80 - 0.22 * u + 0.30 * (g() - 0.5)) * (i % 5 === 3 ? 0.74 : 1) }; });
    state.room = Array.from({ length: 24 }, (_, k) => { const a = k * 2.39996 + 1.1, w = 0.30 + 1.05 * (1 - k / 23); return { x: Math.cos(a) * w, z: 0.35 + 0.35 * w + 0.25 * Math.sin(a) * w }; });
    const fill = (fragmentShader, uniforms) => { const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: FILL_VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false })); m.frustumCulled = false; s.add(m); return s; }; state.eye = new THREE.Camera();
    state.su = { uBall: { value: Array.from({ length: N }, () => new THREE.Vector4()) }, uLayer: { value: 0 } }; state.lu = { uShape: own.uShape, uSnd: { value: state.snd.tex }, uRoom: { value: Array.from({ length: 24 }, () => new THREE.Vector4()) }, uFoot: { value: new THREE.Vector3() }, uSpread: { value: 2 }, uAmp: { value: 1 }, uLayer: { value: 0 } };
    state.shapeScene = fill(SHAPE_FS, state.su); state.lightScene = fill(LIGHT_FS, state.lu);
  },
  frame(own, U, L, sec, state, renderer) {
    const t = Math.max(0, L.now === undefined ? U.uProg.value * LEN : L.now - START), S = state.snd, now = S.at(t, U.uLive.value), B = state.su.uBall.value, R = state.lu.uRoom.value, far = table(FAR, t), yaw = -0.20 + 0.42 * t / LEN; let all = 0; for (let k = 0; k < 24; k += 1) all += S.grown[k] / 24;
    const small = 0.06 + 0.22 * ease(t, 0, 72) + 0.70 * ease(all, 0.03, 0.66); let top = 1.7; for (let i = 0; i < N; i += 1) { const h = state.home[i], k = i >> 1, on = Math.min(1, S.grown[k] * 1.25 + (k < 4 ? 0.40 : 0)), up = on ** 0.7, bob = 0.035 * Math.sin(t * 0.21 + i * 1.7); // it comes up out of the one below, and swells
      const y = 1.62 + (h.y - 1.62) * (0.62 + 0.38 * up) * (0.55 + 0.45 * small) + bob, r = h.r * on ** 0.6 * (0.40 + 0.60 * small); const thin = (1 - small) ** 3, along = ((i * 5) % 8 - 3.5) / 3.5; B[i].set(h.x * small * (0.45 + 0.55 * up) + along * 0.62 * thin, y + thin * (0.10 * Math.sin(i * 2.3) + 0.10 * along - 0.02), h.z * small * (0.45 + 0.55 * up), r * (1 - thin * (0.25 + 0.40 * along * along))); if (on > 0.2) top = Math.max(top, y + r * 0.35); }
    const C = [0, 0, 0]; let loud = 0; for (let k = 0; k < 24; k += 1) { const u = k / 23, r = state.room[k], w = small; R[k].set(r.x * w + LEAN(u) * small + ((k * 7) % 24 / 11.5 - 1) * 0.42 * (1 - small) ** 3, 1.60 + (top - 1.75) * u + 0.06, r.z * w, 1); loud += S.level[k] / 24; C[0] += S.level[k] * (0.05 + 0.2 * u) / 24; C[1] += S.level[k] * (0.12 + 0.6 * u) / 24; C[2] += S.level[k] * 0.8 / 24; }
    state.lu.uFoot.value.set(-0.05, 1.80, 0.75 * small); state.lu.uSpread.value = 5.2 - 3.3 * small; state.lu.uAmp.value = 0.05 + 1.10 * small; own.uGlowAt.value.set(0, (1.6 + top) / 2, 0); own.uGlow.value.set(C[0] + now * 0.30, C[1] + now * 0.14, C[2] + now * 0.05).multiplyScalar(0.4 + 0.6 * small);
    own.uSky.value = ease(t, 340, 401.5); own.uSunk.value = 7.2 - 3.9 * ease(t, 338, 404); own.uBoil.value = t; own.uYoung.value = 1 - small; own.uWake.value = ease(t, -2, 7); own.uEye.value.set(Math.sin(yaw) * far, 0.55, Math.cos(yaw) * far); own.uTo.value.set(0.05, table(LOOK, t), 0);
    for (const [rt, scene, u, n] of [[state.shape, state.shapeScene, state.su, SHAPE[2]], [state.light, state.lightScene, state.lu, LIGHT[2]]]) for (let z = 0; z < n; z += 1) { u.uLayer.value = z; renderer.setRenderTarget(rt, z); renderer.render(scene, state.eye); }
  },
  fs: /* glsl */ `${BOX}
uniform sampler3D uShape, uLight, uNoise, uSkin; uniform float uSky, uSunk, uBoil, uWake, uYoung; uniform vec3 uEye, uTo, uGlowAt, uGlow;
vec3 heaven(vec3 d, float right) { float y = max(d.y, 0.0); vec3 c = mix(vec3(0.0052, 0.0078, 0.034), vec3(0.0009, 0.0014, 0.0080), smoothstep(0.0, 0.62, y));
  float veil = 0.6 * noise2(vec2(right * 2.0 + 3.0, y * 13.0)) + 0.28 * noise2(vec2(right * 5.0, y * 31.0)) + 0.12 * noise2(vec2(right * 13.0, y * 70.0)); c += vec3(0.0085, 0.0085, 0.036) * smoothstep(0.42, 0.80, veil) * exp(-pow((y - 0.13) * 8.0, 2.0));
  c += (PEACH * exp(-y * 13.0) * 0.34 + vec3(0.21, 0.085, 0.30) * exp(-y * 4.2) * 0.34) * uSky * uSky * (0.55 + 0.45 * smoothstep(-0.5, 0.6, right)); return c; }
const mat3 TURN = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
float form(vec3 p) { return texture(uShape, (p - LO) / SIZE).r; }
float fine(vec3 q) { return textureLod(uNoise, TURN * (q - vec3(0.0, 1.8, 0.0)) * (3.4 + 2.0 * uYoung * uYoung) + vec3(0.3, -uBoil * 0.009, 0.0), 0.0).r; }
// the skin of a real cloud: at this place on the smooth shape, and this far (d) out from it, how far the real surface is. Laid on from the front, the side and the top, whichever it faces
float sheet(vec2 at, float d, float z) { return (textureLod(uSkin, vec3(at * z / 512.0, (d * z / 2.5 + 13.5) / 27.0), 0.0).r * 255.0 - 127.5) / (5.0 * z); }
float laid(vec3 q, vec3 w, float d, float z) { float lim = 0.33 * 96.0 / z, m = 0.0, k = 0.0; d = clamp(d, -lim, lim); vec2 up = vec2(0.0, -uBoil * 0.0035);
  if (w.z > 0.0) { m += w.z * sheet(q.xy + up, d, z); k += w.z; } if (w.x > 0.0) { m += w.x * sheet(vec2(q.z + 2.1, q.y + 1.3) + up, d, z); k += w.x; } if (w.y > 0.0) { m += w.y * sheet(q.xz * vec2(-1.0, 1.0) + vec2(1.2, 3.1), d, z); k += w.y; } return m / k; }
// twice: large heaps, and on them small ones, since a real cloud looks the same at every size. x: how far the surface is, y: how far the large heaps are
vec2 skin(vec3 q, vec4 f) { float z = 96.0 * (1.0 + 1.2 * uYoung * uYoung); vec3 w = abs(f.yzw); w = max(pow(w / (length(w) + 1e-4), vec3(3.0)) - 0.10, 0.0); w /= w.x + w.y + w.z;
  float big = f.x + (0.56 - 0.25 * uYoung * uYoung) * (laid(q.zyx + vec3(0.9, 0.4, 2.2), w.zyx, f.x, z * 0.40) - f.x), m = laid(q, w, big, z); return vec2(max(m, big - 0.30), big); }
vec3 scene(vec2 p) {
  vec3 o = uEye, f = normalize(uTo - o), r = normalize(cross(f, vec3(0, 1, 0))), u = cross(r, f), d = normalize(f * ${FOC.toFixed(2)} * uZoom + r * p.x + u * p.y); float right = dot(d, r); vec3 back;
  if (d.y > 0.0) { back = heaven(d, right); float s = length(vec2(right - 0.232, d.y - 0.150)), px = 1.0 / min(uRes.x, uRes.y) / ${FOC.toFixed(2)}; back += vec3(0.85, 0.90, 1.0) * (2.6 * smoothstep(0.0021 + px, 0.0021 - px, s) + 0.030 * exp(-s * 42.0)) * (1.0 - 0.55 * uSky); } // the one star
  else { float s = -o.y / d.y; vec3 q = o + d * s; float g = noise2(q.xz * vec2(1.3, 0.8)) * 0.6 + noise2(q.xz * vec2(5.0, 2.6)) * 0.3 + noise2(q.xz * vec2(17.0, 8.0)) * 0.1; vec3 e = uGlowAt - q; back = vec3(0.0010, 0.0014, 0.0046) * (0.6 + 0.8 * g) + uGlow * 0.30 * e.y / pow(dot(e, e) + 0.4, 1.5) * (0.15 + 1.5 * g * g); back = mix(back, heaven(vec3(d.x, 0.0, d.z), right) * 0.62, 1.0 - exp(-s * 0.016)); } // the plain, lit by it
  vec3 inv = 1.0 / d, a = (LO - o) * inv, b = (LO + SIZE - o) * inv, lo = min(a, b), hi = max(a, b); float s = max(max(lo.x, lo.y), max(lo.z, 0.0)), end = min(hi.x, min(hi.y, hi.z)), T = 1.0; vec3 c = vec3(0.0);
  if (end > s) { s += 0.02 * hash21(gl_FragCoord.xy); for (int i = 0; i < 96; i++) { if (s > end || T < 0.015) break; vec3 q = o + d * s; vec4 form4 = texture(uShape, (q - LO) / SIZE); float far = form4.x; if (far > 0.46) { s += far - 0.40; continue; }
      float b2 = fine(q), b1; vec2 k = skin(q, form4); float m = k.x - 0.045 * (b2 - 0.60); b1 = clamp(0.52 + 1.1 * far + 1.9 * k.y, 0.0, 1.0); if (m > 0.0) { s += max(0.016, m * 0.62); continue; }
      vec4 l = texture(uLight, (q - LO) / SIZE); float step_ = 0.034 + 0.05 * min(1.0, -m * 2.5), thick = clamp(-m * mix(mix(15.0, 42.0, smoothstep(1.5, 3.4, q.y)), 5.0, uYoung * uYoung), 0.0, 1.0), crease = clamp(1.32 - b1 * 0.85 - b2 * 0.30, 0.18, 1.0), high = clamp((q.y - 1.3) / 4.6, 0.0, 1.0);
      vec3 li = l.rgb * (1.0 - 0.62 * uSky * smoothstep(-1.0, 1.0, q.y - uSunk)) * (0.42 + 1.15 * mix(crease, 0.62, max(0.5 * uYoung * uYoung, 0.45 * (1.0 - uSky)))); // its own light comes from within: brightest down in the folds, where the wall is thin
      li += (vec3(0.0050, 0.0085, 0.030) + vec3(0.045, 0.030, 0.080) * uSky * uSky) * (0.25 + 0.95 * smoothstep(0.10, 0.80, b1)) * (0.45 + 0.65 * high);
      if (uSky > 0.002) { float day = smoothstep(-0.9, 1.1, q.y - uSunk + 0.3 * (b1 - 0.5)) * smoothstep(0.0, 0.12, uSky); if (day > 0.0) { vec3 z = q + SUN * 0.07, y = q + SUN * 0.20; float sh = clamp(-skin(z, texture(uShape, (z - LO) / SIZE)).x * 9.0, 0.0, 1.0) + 1.3 * clamp(-skin(y, texture(uShape, (y - LO) / SIZE)).x * 6.0, 0.0, 1.0); li += mix(vec3(1.34, 0.40, 0.23), vec3(1.42, 0.68, 0.30), smoothstep(-0.2, 2.6, q.y - uSunk)) * day * l.a * (0.72 * exp(-sh * 1.7) + 0.30 * exp(-sh * 0.25)) * 0.84; } }
      float al = 1.0 - exp(-thick * step_ * mix(26.0, 13.0, uYoung * uYoung)); c += T * al * li; T *= 1.0 - al; s += step_; } }
  c = (c + back * T) * uWake * 1.35; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}`,
};
