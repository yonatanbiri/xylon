import { spectrum } from "../../core/spectrum.js";

// Chakra (Martin Cooper, "Polivoks"): a figure in meditation, a soft, full, solid body dark as aubergine that takes its
// shape from thin electric blue light, before a slow blur of the sleeve's colours running into one another: red, orange
// and yellow where they burn, green at their hearts, cyan and blue where they are cold. The eyes are plain almonds of
// light and the mouth is level, as they are there. Nothing else is on
// it but the third eye, so that is where one looks.
// On the music: the third eye is a flower of 24 rays, a channel each; its petals open with the lead, and the whole of it
// swells on the kick. Every kick also starts there: a brightness leaves the eye and runs down over the body, and the
// colours round the head warm for a moment. The bass moves the colours. The figure only breathes.
export default {
  name: "Chakra",
  scale: 1.35,
  still: 1,
  uniforms: { uWave: () => [9, 9, 9, 9], uEar: () => new Array(24).fill(0), uHeart: 0, uSong: 0, uFlow: 0, uTurn: 0 },
  frame(own, U, L, sec, state) {
    const w = own.uWave.value, live = U.uLive.value, ear = own.uEar.value;
    state.hi ||= new Float32Array(24).fill(0.3); state.lo ||= new Float32Array(24);
    for (let i = 0; i < 4; i += 1) w[i] += sec;
    if (L.beat && live > 0.5) { state.next = ((state.next ?? -1) + 1) % 4; w[state.next] = 0; }
    for (let b = 0; b < 24; b += 1) { // each channel against its own last few seconds
      const v = spectrum.values[b] || 0, k = Math.min(1, sec / 3.5); state.hi[b] = Math.max(v, state.hi[b] + (v - state.hi[b]) * k); state.lo[b] = Math.min(v, state.lo[b] + (v - state.lo[b]) * k);
      const x = Math.max(0, Math.min(1, (v - state.lo[b]) / Math.max(0.09, state.hi[b] - state.lo[b]))) ** 1.6 * live; ear[b] = x > ear[b] ? ear[b] + (x - ear[b]) * (1 - Math.exp(-sec / 0.015)) : x + (ear[b] - x) * Math.exp(-sec / 0.13);
    }
    const soft = (k, goal, s) => { own[k].value += (goal - own[k].value) * (1 - Math.exp(-sec / s)); };
    soft("uHeart", U.uPunch.value * live, U.uPunch.value > own.uHeart.value ? 0.02 : 0.2);
    soft("uSong", U.uLead.value * live, 0.2);
    own.uFlow.value += sec * live * (0.05 + 0.16 * U.uBass.value + 0.07 * U.uHeat.value) * U.uMotion.value;
    own.uTurn.value += sec * live * U.uMotion.value;
  },
  fs: /* glsl */ `
uniform float uWave[4], uEar[24], uHeart, uSong, uFlow, uTurn; // uWave: seconds since each of the last four kicks
const vec3 AUB = vec3(0.040, 0.0, 0.020), MAR = vec3(0.20, 0.006, 0.050), RED = vec3(0.80, 0.010, 0.022), ORA = vec3(0.92, 0.20, 0.010), YEL = vec3(0.94, 0.72, 0.02), GRN = vec3(0.16, 0.62, 0.05);
const vec3 CYAN = vec3(0.02, 0.62, 0.78), BLUE = vec3(0.020, 0.13, 0.55), ICE = vec3(0.62, 0.90, 0.95), NAVY = vec3(0.010, 0.020, 0.13);
// the colours behind: one soft field, bent slowly by itself, with nothing sharp anywhere in it
vec2 fold(vec2 p, out vec2 bend) {
  float t = uFlow; vec2 q = p * 0.98; bend = vec2(noise3(vec3(q * 0.9, t * 0.5)), noise3(vec3(q * 0.9 + 7.3, t * 0.5 + 4.0))) - 0.5; q += 1.5 * bend;
  vec2 b2 = vec2(noise3(vec3(q * 1.15 + 3.1, t * 0.6)), noise3(vec3(q * 1.15 + 11.0, t * 0.5 + 9.0))) - 0.5; q += 0.75 * b2;
  return vec2(noise3(vec3(q * 1.15, t * 0.4 + 20.0)), noise3(vec3(q * 0.6 + 31.0, t * 0.25)));
}
vec3 ink(float h, float m) { // from the cold through maroon and red to the burning heart, each melting into the next
  vec3 c = mix(NAVY * 1.6 + BLUE * 0.3, BLUE, smoothstep(0.02, 0.20, h)); c = mix(c, CYAN, smoothstep(0.12, 0.34, h) * (0.55 + 0.45 * m)); c = mix(c, BLUE * 0.75 + MAR * 0.35, smoothstep(0.30, 0.46, h));
  c = mix(c, MAR * 1.5, smoothstep(0.40, 0.52, h)); c = mix(c, RED, smoothstep(0.45, 0.62, h)); c = mix(c, ORA, smoothstep(0.58, 0.76, h)); c = mix(c, YEL, smoothstep(0.68, 0.88, h)); return mix(c, GRN, smoothstep(0.84, 1.0, h) * m);
}
vec3 field(vec2 p) { // looked at through a wide soft lens
  vec3 c = vec3(0.0); vec2 bend; for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708 + 0.6; vec2 f = fold(p + 0.05 * vec2(cos(a), sin(a)), bend); c += ink(smoothstep(0.20, 0.76, f.x), smoothstep(0.25, 0.75, f.y)); }
  return c * 0.25 * (0.80 + 0.12 * uBass) + (hash21(gl_FragCoord.xy) - 0.5) * 0.004;
}
float ell(vec3 p, vec3 c, vec3 r) { p -= c; float a = length(p / r), b = length(p / (r * r)); return a * (a - 1.0) / max(b, 1e-4); }
float cap(vec3 p, vec3 a, vec3 b, float r0, float r1) { vec3 u = p - a, v = b - a; float h = clamp(dot(u, v) / dot(v, v), 0.0, 1.0); return length(u - v * h) - mix(r0, r1, h); }
float head(vec3 p, vec3 q) { // q: p folded at the middle
  float d = ell(q, vec3(0.0, 0.316, 0.0), vec3(0.116, 0.124, 0.122)); d = smin(d, ell(q, vec3(0.0, 0.250, 0.022), vec3(0.100, 0.074, 0.094)), 0.050);
  d = smin(d, ell(q, vec3(0.0, 0.432, -0.012), vec3(0.050, 0.034, 0.050)), 0.030);
  d = smin(d, ell(q, vec3(0.056, 0.268, 0.066), vec3(0.043, 0.038, 0.038)), 0.034); // full cheeks
  d = smin(d, cap(q, vec3(0.018, 0.334, 0.113), vec3(0.088, 0.330, 0.074), 0.008, 0.005), 0.020); // brows
  d = smax(d, -ell(q, vec3(0.050, 0.309, 0.132), vec3(0.034, 0.016, 0.026)), 0.016); // the hollows of the eyes
  d = smin(d, ell(q, vec3(0.049, 0.307, 0.092), vec3(0.033, 0.0155, 0.022)), 0.004); // plain eyes
  d = smin(d, cap(q, vec3(0.0, 0.330, 0.115), vec3(0.0, 0.280, 0.139), 0.008, 0.0135), 0.013); d = smin(d, ell(q, vec3(0.014, 0.275, 0.126), vec3(0.011, 0.009, 0.014)), 0.007); // nose
  float lip = min(smin(ell(q, vec3(0.010, 0.2462, 0.1050), vec3(0.027, 0.0056, 0.0135)), ell(q, vec3(0.0, 0.2455, 0.1060), vec3(0.012, 0.0050, 0.013)), 0.003), ell(q, vec3(0.0, 0.2362, 0.1040), vec3(0.029, 0.0068, 0.0145))); d = smin(d, lip, 0.004); // a level mouth
  d = smin(d, ell(q, vec3(0.0, 0.203, 0.082), vec3(0.030, 0.018, 0.024)), 0.022); // chin
  float ear = ell(q, vec3(0.121, 0.292, -0.004), vec3(0.013, 0.040, 0.026)); ear = smax(ear, -ell(q, vec3(0.133, 0.294, 0.004), vec3(0.010, 0.026, 0.015)), 0.005); ear = smin(ear, ell(q, vec3(0.121, 0.238, 0.002), vec3(0.010, 0.026, 0.013)), 0.010);
  return smin(d, ear, 0.008);
}
float body(vec3 p) {
  float br = sin(uTurn * 0.55); vec3 q = vec3(sqrt(p.x * p.x + 1e-6), p.yz);
  float far = length(p - vec3(0.0, 0.31, 0.0)) - 0.20, d = 1.0; if (far < 0.05) d = head(p, q); else d = far + 0.05;
  float neck = cap(q, vec3(0.0, 0.215, -0.008), vec3(0.0, 0.125, -0.022), 0.066, 0.078); neck += 0.0028 * smoothstep(0.7, 1.0, cos((p.y - 0.17 - 0.12 * p.x * p.x) * 330.0)) * smoothstep(0.012, 0.02, p.y - 0.125) * step(0.0, p.z); // its three folds
  d = smin(d, neck, 0.018); if (p.y > 0.27) return d;
  float t = ell(q, vec3(0.0, 0.010, -0.005), vec3(0.236 + 0.003 * br, 0.172, 0.128 + 0.004 * br)); t = smin(t, ell(q, vec3(0.0, -0.185, 0.030), vec3(0.226, 0.190, 0.158 + 0.004 * br)), 0.10); // a full round belly
  t = smin(t, ell(q, vec3(0.105, 0.020, 0.060), vec3(0.105, 0.082, 0.054)), 0.070); t = smin(t, cap(q, vec3(0.04, 0.135, -0.022), vec3(0.235, 0.070, -0.016), 0.064, 0.078), 0.075); // sloping shoulders
  t = smin(t, length(q - vec3(0.272, 0.050, -0.010)) - 0.086, 0.085);
  float arm = cap(q, vec3(0.300, 0.030, -0.008), vec3(0.366, -0.160, 0.020), 0.081, 0.074); arm = smin(arm, cap(q, vec3(0.366, -0.166, 0.024), vec3(0.128, -0.290, 0.168), 0.072, 0.036), 0.050); t = smin(t, arm, 0.030); // round soft arms
  d = smin(d, t, 0.030);
  if (p.y < -0.22) { // the lap and the hands in it
    float leg = cap(q, vec3(0.110, -0.350, 0.0), vec3(0.405, -0.392, 0.080), 0.112, 0.098); leg = smin(leg, cap(p, vec3(0.400, -0.402, 0.100), vec3(-0.080, -0.396, 0.200), 0.080, 0.046), 0.050); leg = smin(leg, cap(p, vec3(-0.400, -0.405, 0.100), vec3(0.060, -0.428, 0.225), 0.080, 0.048), 0.045); leg = smin(leg, ell(q, vec3(0.0, -0.390, 0.02), vec3(0.20, 0.09, 0.15)), 0.05); leg = smin(leg, ell(p, vec3(-0.150, -0.372, 0.196), vec3(0.082, 0.026, 0.040)), 0.022); leg = smin(leg, ell(q, vec3(0.300, -0.385, 0.130), vec3(0.120, 0.060, 0.080)), 0.05);
    d = smin(d, leg, 0.020);
    float h = ell(p, vec3(0.014, -0.318, 0.194), vec3(0.082, 0.020, 0.044)); h = smin(h, ell(p, vec3(-0.014, -0.340, 0.196), vec3(0.086, 0.018, 0.048)), 0.008); h = smin(h, cap(q, vec3(0.120, -0.292, 0.170), vec3(0.075, -0.316, 0.188), 0.030, 0.022), 0.018);
    for (int i = 0; i < 4; i++) { float k = float(i); h = smin(h, cap(p, vec3(0.034, -0.309 - 0.002 * k, 0.176 + 0.0165 * k), vec3(-0.060 + 0.007 * abs(k - 1.4), -0.313 - 0.002 * k, 0.176 + 0.0165 * k), 0.0095, 0.0078), 0.0028); }
    h = smin(h, cap(q, vec3(0.066, -0.302, 0.196), vec3(0.030, -0.284, 0.204), 0.0125, 0.0100), 0.008); h = smin(h, cap(q, vec3(0.030, -0.284, 0.204), vec3(0.003, -0.279, 0.205), 0.0100, 0.0085), 0.004);
    d = smin(d, h, 0.005);
  }
  return d;
}
vec3 grad(vec3 p, float e) { vec2 k = vec2(1.0, -1.0); return normalize(k.xyy * body(p + k.xyy * e) + k.yyx * body(p + k.yyx * e) + k.yxy * body(p + k.yxy * e) + k.xxx * body(p + k.xxx * e)); }
const vec3 EYE = vec3(0.0, 0.390, 0.095); // the third eye
vec3 scene(vec2 p) {
  p /= uZoom; vec2 p0 = p; p = p * 1.24 + vec2(0.0, 0.070);
  float yaw = 0.46 * sin(uTurn * 0.115), pit = 0.05 + 0.05 * sin(uTurn * 0.083 + 1.0); mat2 A = rot(yaw), B = rot(pit);
  vec3 ro = vec3(0.0, 0.0, 2.6), rd = normalize(vec3(p.x, p.y + 0.0, -2.6)); ro.yz = B * ro.yz; rd.yz = B * rd.yz; ro.xz = A * ro.xz; rd.xz = A * rd.xz; ro.y += 0.0;
  vec3 col = vec3(0.0); float t = 1.95, near_ = 9.0, hit = 0.0, px = 1.24 / min(uRes.x, uRes.y); // march only where the figure can be
  if (abs(p.x) < 0.86 && p.y > -0.80) {
    vec3 q = ro;
    for (int i = 0; i < 104; i++) {
      q = ro + rd * t; float d = body(q); near_ = min(near_, d); if (d < px * 0.35) { hit = 1.0; break; } t += d * 0.92; if (t > 3.35) break;
    }
    if (hit > 0.5) {
      vec3 n = grad(q, 0.0024), v = -rd, r = reflect(rd, n); float nv = max(dot(n, v), 0.0), fr = pow(1.0 - nv, 3.0), ao = clamp(0.35 + 9.0 * (body(q + n * 0.035)) + 5.0 * (body(q + n * 0.09)), 0.0, 1.0); ao = clamp(ao * 0.75, 0.0, 1.0);
      float crease = smoothstep(0.02, 0.22, 1.0 - dot(grad(q, 0.0060), n)); // where the form turns sharply: the sleeve draws its lines there
      float far = length(q - EYE), run = 0.0; for (int i = 0; i < 4; i++) run += exp(-pow((far - 0.05 - uWave[i] * 1.5) / 0.075, 2.0)) * exp(-uWave[i] * 1.9); run *= uLive;
      float tooth = 0.6 + 0.8 * noise3(q * 520.0) * (0.6 + 0.8 * noise3(q * 80.0));
      vec3 key = normalize(vec3(-0.55, 0.75, 0.55)), c = AUB * (0.5 + 0.9 * ao); // form, from cold light above and the colours behind
      c += vec3(0.012, 0.045, 0.22) * pow(max(dot(n, key), 0.0), 2.6) * ao * 0.42 + vec3(0.022, 0.001, 0.010) * max(dot(n, normalize(vec3(0.8, -0.1, 0.3))), 0.0) * ao;
      c += vec3(0.25, 0.55, 0.95) * pow(max(dot(r, key), 0.0), 60.0) * 0.16 * ao; vec2 bend; c += ink(smoothstep(0.16, 0.86, fold(r.xy * 1.2 + p * 0.3, bend).x), 0.5) * fr * 0.22;
      vec3 line = mix(vec3(0.05, 0.30, 0.86), ICE, sat(0.25 + 0.8 * run)); float power_ = 0.62 + 0.10 * uPad + 1.9 * run;
      c += vec3(0.03, 0.16, 0.42) * (0.10 + 0.55 * uHeart + 0.25 * uSong) * exp(-far * far / 0.022) * (0.4 + 0.6 * ao) + vec3(0.02, 0.10, 0.26) * run * max(nv, 0.2) * ao; // what the eye throws on the face, and each kick going down
      c += line * (pow(fr, 1.25) * 1.25 + 0.16 * crease) * power_ * (0.75 + 0.25 * ao);
      // the third eye
      float front = step(0.0, q.z), er = 0.0400 * (0.90 + 0.30 * uSong + 0.22 * uHeart); vec2 eq = (q.xy - EYE.xy) / er; float el = length(eq);
      if (el < 2.6 && front > 0.5) { // a flower of rays round a small bright eye, each ray a channel, turning slowly
        float a = atan(eq.x, eq.y) + 0.10 * uTurn, s = fract(a / TAU) * 24.0, w = uEar[int(s)], ray = abs(fract(s) - 0.5) * TAU / 24.0 * el, len = 0.98 + 0.75 * w; float pw = px * 0.9 / er;
        float rays = smoothstep(0.020 + pw, 0.006, ray) * smoothstep(0.52, 0.60, el) * smoothstep(len, len - 0.25, el), pet = 0.50 + 0.30 * uSong * 0.6 + 0.10 * cos(a * 8.0), rim = smoothstep(0.05 + pw, 0.02, abs(el - pet)), pet2 = smoothstep(0.045 + pw, 0.02, abs(el - 0.33 - 0.07 * cos(a * 8.0 + 3.1416)));
        c += mix(vec3(0.10, 0.45, 1.0), ICE, sat(w + 0.3)) * rays * (0.22 + 0.95 * w) + mix(CYAN, ICE, 0.5) * (rim + 0.7 * pet2) * (0.55 + 0.8 * uSong) + ICE * smoothstep(0.17 + pw, 0.12, el) * (0.7 + 0.9 * uHeart) + vec3(0.05, 0.20, 0.60) * exp(-el * el * 1.6) * (0.35 + 0.9 * uSong);
      }
      // the eyes: plain almonds of light, nothing in them; the mouth, a level line
      vec2 eye = vec2(abs(q.x) - 0.049, q.y - 0.3075); float lid = 0.0118 * (1.0 - pow(abs(eye.x) / 0.0305, 2.0)), al = smoothstep(0.0012, -0.0012, abs(eye.y + 0.002 * eye.x / 0.03) - lid) * step(abs(eye.x), 0.0305) * step(0.05, q.z);
      c = mix(c, ICE * (0.80 + 0.12 * uSong), al); c = mix(c, vec3(0.05, 0.28, 0.80), 0.8 * step(0.05, q.z) * smoothstep(0.0016, 0.0006, abs(abs(eye.y) - lid - 0.0012)) * step(abs(eye.x), 0.033));
      vec2 m = q.xy - vec2(0.0, 0.2415); float mw = step(0.06, q.z) * smoothstep(0.037, 0.034, abs(m.x)); float mx = abs(m.x) / 0.037, up_ = 0.0088 * sqrt(max(1.0 - mx * mx, 0.0)) * (1.0 - 0.22 * exp(-m.x * m.x / 0.00003)), lo_ = 0.0108 * pow(max(1.0 - mx * mx, 0.0), 0.8), in_ = m.y > 0.0 ? smoothstep(0.0012, -0.0012, m.y - up_) : smoothstep(0.0012, -0.0012, -m.y - lo_); c = mix(c, c * 0.6 + line * 0.34 * (0.45 + 0.55 * nv), mw * in_); c = mix(c, ICE * 0.75, mw * smoothstep(0.0013, 0.0004, abs(m.y)));
      col = c * mix(1.0, 0.0, smoothstep(-0.36, -0.50, q.y) * 0.75);
    }
  }
  if (hit < 0.5) { // the colours deepen round the body, its outline laid over them softly; they warm round the head on the kick
    float e = length(p - vec2(0.0, 0.33)); col = field(p0) * (1.0 - 0.55 * exp(-near_ * 16.0)) * (1.0 + 0.45 * uHeart * exp(-e * e / 0.10)); col = mix(col, vec3(0.10, 0.26, 0.55), sat(1.0 - near_ / (px * 1.2)) * 0.8);
  }
  return pow(max(col, 0.0), vec3(0.4545));
}
`,
};
