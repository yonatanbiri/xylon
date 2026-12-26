// The glider (Paradise Connection, "Longbaceglider On Solstice"): what was at the end of the vortex. The lines we fell through go on past us, and the
// last of them close up, one by one, into a huge winged creature gliding away in the dark (0:04 to 0:17). We follow it, come up beside it, go round
// its head, and at the end we ride on its back as it goes down toward the ground where the next track grows.
//   The beat of this track is a broken one: seven low hits in every four seconds, at the same places each time (data/glider/beat.json, made by
// analysis/bass.mjs). Each is one beat of the wings: it starts at the spine and runs out to the tips, and a light runs with it. The 26 lines along
// the wings are the 24 channels, each lit by its own sound (data/glider/sound.bin, made by analysis/hear.mjs), from the body outward too. Behind the wings
// hang threads of light that keep the shape of the last beats. Over the six minutes the lines wake one after another, then finer ones between
// them, then the threads. The camera follows a table of its own and never the music.
import { fetchData } from "../../core/util.js";

const START = 47, LEN = 354, HEAR0 = 45, CH = 26, COLS = 28, ROWS = 256, PER = 60, V = 1, FOC = 0.95;
const ease = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const smooth = (T, x, n = 1) => { // through every point of a table, without a corner and without going past it (n: which column)
  let i = 1; while (i < T.length - 1 && T[i][0] < x) i += 1; const k = (j) => (T[j + 1][n] - T[j][n]) / (T[j + 1][0] - T[j][0]), m = (j) => { if (j <= 0 || j >= T.length - 1) return 0; const a = k(j - 1), b = k(j); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const x0 = T[i - 1][0], y0 = T[i - 1][n], x1 = T[i][0], y1 = T[i][n], h = x1 - x0, u = Math.max(0, Math.min(1, (x - x0) / h)), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * h * m(i - 1) + (3 * u2 - 2 * u3) * y1 + (u3 - u2) * h * m(i); };
const FAR = [[42.5, 4.4], [45.5, 0.9], [47, -0.9], [52, -7], [60, -8.3]].map(([t, d]) => [t, Math.log(d + 9)]); // the vortex's own pace (vortex.js), run out
// where we are, seen from the creature (it flies toward +z, its wings reach 3.7 to each side), and the point we look at
const EYE = [[0, 0, 1.5, -17, 0, 0.3, 0], [18, 0, 2.0, -15.5, 0, 0.3, 0], [70, -3.2, 3.1, -10.4, 0, 0.35, 0], [122, -9.4, 2.4, -2.2, 0, 0.3, 0], [160, -6.6, 2.1, 6.4, 0, 0.2, 0], [200, -1.4, 3.7, 7.6, 0.2, 0.15, 0], [240, 6.2, 5.0, 4.4, 0, 0.2, 0], [276, 4.6, 6.2, -5.4, 0, 0.2, 0], [308, 0.4, 3.6, -6.4, 0, 0.2, 1.2], [332, 0, 2.05, -4.7, 0, 0.35, 2.4], [354, 0, 1.75, -4.3, 0, -0.5, 3.0], [362, 0, 1.7, -4.2, 0, -0.9, 3.0]];
const NEAR = [[0, 1], [18, 0.94], [60, 0.78], [225, 0.78], [262, 1.08], [312, 1], [362, 1]]; // (all of it nearer or farther)
const SEA = [[0, -13], [120, -10], [240, -8.5], [310, -7.5], [354, -3.2], [362, -2.6]]; // how far below us the clouds lie

const SHARED = /* glsl */ `
uniform highp sampler2D uSnd; uniform float uT_, uNow, uFar, uGrow, uFine; uniform vec3 uRo, uBank; uniform mat3 uEye;
float h1_(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vn_(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h1_(i), h1_(i + vec3(1,0,0)), f.x), mix(h1_(i + vec3(0,1,0)), h1_(i + vec3(1,1,0)), f.x), f.y), mix(mix(h1_(i + vec3(0,0,1)), h1_(i + vec3(1,0,1)), f.x), mix(h1_(i + vec3(0,1,1)), h1_(i + vec3(1,1,1)), f.x), f.y), f.z); }
const mat3 TR = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64); float cloud(vec3 p, int n) { float s = 0.0, a = 0.5; for (int i = 0; i < n; i++) { s += a * vn_(p); p = TR * p * 2.03 + 1.7; a *= 0.5; } return s; }
float snd(int c, float ago) { float y = clamp(ago * ${PER}.0, 0.0, ${ROWS - 2}.0); int i = int(y); return mix(texelFetch(uSnd, ivec2(c, i), 0).r, texelFetch(uSnd, ivec2(c, i + 1), 0).r, y - float(i)); } // 0..23 the channels, 24 all, 25 all softened, 26 the stroke of the wings, 27 the light of the hits
vec3 heat(float t) { t = clamp(t, 0.0, 1.0) * 5.0; vec3 a = vec3(0.10, 0.78, 1.0), b = vec3(0.10, 0.20, 1.0), c = vec3(0.48, 0.08, 0.95), d = vec3(1.0, 0.05, 0.30), e = vec3(1.0, 0.30, 0.04), f = vec3(1.0, 0.78, 0.16); return t < 1.0 ? mix(a, b, t) : t < 2.0 ? mix(b, c, t - 1.0) : t < 3.0 ? mix(c, d, t - 2.0) : t < 4.0 ? mix(d, e, t - 3.0) : mix(e, f, t - 4.0); }
vec3 heatV(float t) { t = clamp(t, 0.0, 1.0) * 4.0; vec3 a = vec3(0.30, 0.72, 1.0), b = vec3(0.24, 0.20, 1.0), c = vec3(0.86, 0.10, 0.72), d = vec3(1.0, 0.24, 0.10), e = vec3(1.0, 0.68, 0.28); return t < 1.0 ? mix(a, b, t) : t < 2.0 ? mix(b, c, t - 1.0) : t < 3.0 ? mix(c, d, t - 2.0) : mix(d, e, t - 3.0); } // the vortex's own
vec3 tone(vec3 c) { c *= 1.875; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
`;

// the creature: u runs along the wings (-1 a tip, 0 the spine, 1 the other tip), v from its tail to its brow (-1 to 1), s is +1 on its back and -1 on its belly
const BODY = /* glsl */ `
const float SP = 3.7;
float front(float u) { return 1.00 + 0.16 * exp(-u * u * 90.0) - 0.10 * u - 1.22 * u * u - 0.98 * pow(u, 4.0); } float back(float u) { return -1.05 + 0.95 * smoothstep(0.0, 0.46, u) - 1.22 * pow(u, 2.6); }
vec3 bank(vec3 p) { float c = cos(uBank.x), s = sin(uBank.x); p.xy = vec2(c * p.x - s * p.y, s * p.x + c * p.y); c = cos(uBank.y); s = sin(uBank.y); p.yz = vec2(c * p.y - s * p.z, s * p.y + c * p.z); return p; }
vec3 wing(float us, float v, float s) { float u = abs(us), a = front(u), b = back(u), h = 0.5 * (a - b), z = 0.5 * (a + b) + h * v, ago = 0.20 * u + 0.07 * (1.0 - v) * smoothstep(0.1, 0.7, u) * smoothstep(1.0, 0.72, u);
  float st = snd(26, ago), up = 1.02 * pow(u, 1.7) - 0.42 * u * u * u * u, y = up + st * (0.10 * u + 1.30 * pow(u, 1.55)) + 0.05 * z - 0.10 * z * z * (1.0 - u);
  float x = SP * u; x = sqrt(max(x * x - 0.80 * y * y * smoothstep(0.0, 0.3, u), 0.0)); // a wing keeps its length: raised or lowered, it reaches less far
  float hump = 0.33 * exp(-u * u * 19.0) * (1.0 - 0.35 * smoothstep(0.2, 1.0, v)) + 0.110 * (1.0 - u) + 0.005, th = hump * pow(max(0.0, 1.0 - v * v), 0.62); y += (s > 0.0 ? th : -0.52 * th) - 0.13 * snd(26, 0.0) * (1.0 - u);
  return bank(vec3(sign(us) * x, y, z)); }
// the same line while it was still a sheet of the vortex (its formula, vortex.js), in the eye's own space
vec3 sheet(float us, float f) { float a0 = 3.14159265 * (1.0 - us), a = a0 + 0.020 * f + 0.55 * sin(f * 0.034 + uNow * 0.21) + 0.10 * uNow, wide = 1.62 + 0.30 * sin(f * 0.085 - uNow * 0.5) - 0.0035 * f, s = 6.2831853 / 3.0, m = a - s * floor(a / s + 0.5), q = 0.40 + 0.10 * sin(f * 0.05), l = wide * ((1.0 - q) * 0.80 + q * 1.18) / ((1.0 - q) * cos(m) + q); return vec3(l * sin(a0), l * cos(a0), 0.13 * f + 0.0060 * f * f + uFar); }
float formed(float us, float v) { return smoothstep(0.0, 1.0, (uT_ - 4.2 - 1.6 * (1.0 - v) - 1.5 * (sqrt(us * us + 0.02) - 0.14)) / 7.6); }
vec3 place(float us, float v, float s, float f, out float k) { k = formed(us, v); vec3 w = wing(us, v, s); return k >= 1.0 ? w : mix(uRo + uEye * sheet(us, f), w, k); }
uniform vec2 uRes; uniform float uZoom;
vec4 seen(vec3 x) { vec3 q = (x - uRo) * uEye; vec2 p = q.xy * ${FOC} * uZoom * 2.0 * min(uRes.x, uRes.y) / uRes; return vec4(p, q.z * 1.001 - 0.2001, q.z); }
`;

const SKIN_VS = /* glsl */ `${SHARED}${BODY}
varying vec3 vX, vN; varying vec2 vUV; varying float vK, vS;
void main() { float u = position.x, v = position.y, s = position.z, f = 43.0 + (v + 1.0) * 26.0, k, k2; vec3 x = place(u, v, s, f, k); float e = 0.012, uu = abs(u) < 0.98 ? u + e : u - sign(u) * e, ev = v < 0.9 ? 0.02 : -0.02; vec3 du = (place(uu, v, s, f, k2) - x) * sign(uu - u), dv = (place(u, v + ev, s, f + ev * 26.0, k2) - x) * sign(ev);
  vX = x; vN = normalize(cross(dv, du) + vec3(0.0, 1e-7, 0.0)) * s; vUV = vec2(u, v); vK = k; vS = s; gl_Position = seen(x); }`;
const LIGHT = /* glsl */ `
// the light in the line of one channel, at u along the wing: it leaves the spine when the channel sounds, and with each low hit
float run_(float id, float u) { int ch = int(mod(id * 7.0, 24.0)); float own = snd(ch, 0.02 + 0.34 * u), hit = snd(27, 0.13 * u); return 0.95 * own * own * (0.22 + 0.78 * hit) + 0.85 * hit * hit; }
float woke_(float id) { float r = fract(id * 0.618 + 0.31); return smoothstep(r - 0.06, r + 0.06, uGrow * 1.12 - 0.06); }
`;
const SKIN_FS = /* glsl */ `${SHARED}${LIGHT}
uniform vec2 uRes; varying vec3 vX, vN; varying vec2 vUV; varying float vK, vS;
void main() { if (vK < 0.988) discard; float u = abs(vUV.x), v = vUV.y; vec3 see = vX - uRo; float dist = length(see); vec3 rd = see / dist, n = normalize(vN); if (dot(n, rd) > 0.0) n = -n;
  float px = dist / (${FOC} * min(uRes.x, uRes.y)), fr = pow(1.0 - abs(dot(n, rd)), 3.0), form = smoothstep(0.988, 1.0, vK); vec3 h = heat(0.05 + 0.95 * pow(u, 0.9));
  float grain = 0.55 + 0.9 * cloud(vec3(vUV * vec2(26.0, 7.0), 2.0), 5); vec3 skin = vec3(0.0045, 0.0060, 0.0125) * grain; float key = max(0.0, dot(n, normalize(vec3(0.3, 0.9, -0.35))));
  float hit = snd(27, 0.13 * u); vec3 c = skin * (0.35 + 1.1 * key) + heat(0.10 + 0.5 * u) * fr * (0.05 + 0.10 * hit);
  // the 26 lines
  float k = (v + 1.0) * 13.0, id = floor(k), gap = 1.0 / max(length(vec2(dFdx(k), dFdy(k))), 1e-5), off = abs(fract(k) - 0.5) * gap, wide = max(0.75, 0.0042 / px), line = smoothstep(wide + 0.65, wide - 0.65, off); line = mix(line, min(1.0, 2.0 * wide / gap), smoothstep(4.5, 2.0, gap)) * smoothstep(0.4, 1.4, gap);
  line *= 1.0 - 0.94 * smoothstep(0.50, 0.70, v) * smoothstep(0.34, 0.18, u); float w = run_(id, u), on = woke_(id), belly = vS > 0.0 ? 1.0 : 0.55, lit = (0.034 + 1.55 * w) * on; c += belly * h * line * lit; c += belly * vec3(0.80, 0.92, 1.0) * line * on * 0.55 * smoothstep(0.62, 1.05, w);
  // the light they throw on the skin beside them, on its grain
  c += belly * h * on * (0.006 + 0.075 * w) * grain * grain;
  // later, finer lines between them, and the ribs that cross them
  float k3 = k * 5.0 + 0.5, gap3 = gap / 5.0, off3 = abs(fract(k3) - 0.5) * gap3, l3 = smoothstep(1.15, 0.25, off3) * smoothstep(2.2, 5.0, gap3); float r3 = h1_(vec3(floor(k3), 4.0, vS)); c += belly * h * l3 * (0.012 + 0.42 * snd(int(mod(floor(k3) * 5.0, 24.0)), 0.02 + 0.34 * u) * (0.4 + 0.6 * hit)) * smoothstep(r3 - 0.1, r3 + 0.1, uFine * 1.2 - 0.1);
  float rb = u * 46.0 + 1.2 * (1.0 - v), gr = 1.0 / max(length(vec2(dFdx(rb), dFdy(rb))), 1e-5), rib = smoothstep(1.1, 0.2, abs(fract(rb) - 0.5) * gr) * smoothstep(5.0, 14.0, gr); c += belly * h * rib * smoothstep(0.10, 0.2, u) * (0.010 + 0.20 * hit * hit) * smoothstep(0.35, 1.0, uFine);
  // its rim
  float ev = (1.0 - abs(v)) / max(length(vec2(dFdx(v), dFdy(v))), 1e-5); c += h * smoothstep(2.4 + 0.004 / px, 0.6, ev) * (0.12 + 0.95 * hit) * 0.8;
  gl_FragColor = vec4(tone(c * form), 1.0); }`;

// the lines of the vortex as ribbons a pixel or two wide: all hundred and twenty of them, until the creature is made
const LINE_VS = /* glsl */ `${SHARED}${BODY}
varying float vAcross, vF, vK, vU, vZ, vThin; varying vec2 vA;
void main() { float u = position.x, f = position.z, v = clamp((f - 43.0) / 26.0 - 1.0, -0.962, 0.962), k, k2; vec3 x = place(u, v, 1.0, f, k), y = place(u + 0.004, v, 1.0, f, k2); vec4 a = seen(x), b = seen(y); vec2 half_ = 0.5 * uRes, d = (b.xy / max(b.w, 0.05) - a.xy / max(a.w, 0.05)) * half_; float l = length(d); d = l > 1e-6 ? d / l : vec2(1.0, 0.0);
  float a0 = 3.14159265 * (1.0 - u), ang = a0 + 0.020 * f + 0.55 * sin(f * 0.034 + uNow * 0.21) + 0.10 * uNow; vA = vec2(cos(ang), sin(ang)); { vec4 c = seen(place(u, clamp((f - 42.0) / 26.0 - 1.0, -0.962, 0.962), 1.0, f + 1.0, k2)); vThin = clamp(0.10 + length((c.xy / max(c.w, 0.05) - a.xy / max(a.w, 0.05)) * half_) / 9.0, 0.0, 1.0); } vAcross = position.y * 2.4; vF = f; vK = k; vU = u; vZ = a.w; a.xy += vec2(-d.y, d.x) * vAcross / half_ * a.w; a.z -= 0.004 * a.w; gl_Position = a; }`;
const LINE_FS = /* glsl */ `${SHARED}${LIGHT}
varying float vAcross, vF, vK, vU, vZ, vThin; varying vec2 vA;
void main() { float f = vF, own_ = abs(mod(f - 44.0, 2.0)) < 0.1 && f > 43.5 && f < 95.0 ? 1.0 : 0.0, gone = smoothstep(0.988, 1.0, vK), stay = mix(1.0 - smoothstep(0.25, 0.8, vK), 1.0, own_) * (1.0 - gone); if (stay < 0.004 || vZ < 0.03) discard;
  float ch = mod(f * 7.0, 24.0), seat = fract(sin((f * 1.7 + 0.3) * 127.1) * 43758.5453), a = atan(vA.y, vA.x), along = abs(fract(a / 6.2831853 + seat) - 0.5) * 2.0, ago = f * 0.0022 + along * 0.26, o = snd(int(ch), ago), vein = 0.30 + 1.15 * vn_(vec3(vA * 1.6, f * 0.05 + 3.0)); float wave = 0.05 * snd(25, f * 0.0022) + 0.03 * snd(24, ago) + 1.10 * o * o * o, id = (f - 44.0) * 0.5, w = run_(id, abs(vU)), m = smoothstep(0.1, 0.9, vK);
  vec3 hv = heatV(f / 119.0 * 1.05), hc = heat(0.05 + 0.95 * pow(abs(vU), 0.9)), c = mix(1.25 * (hv * (0.025 + 1.75 * wave * vein) + mix(hv, vec3(0.80, 0.92, 1.0), 0.6) * smoothstep(0.55, 1.0, o) * 1.1 * vein) * smoothstep(-3.0, 6.0, f), hc * (0.10 + 1.55 * w) + vec3(0.8, 0.92, 1.0) * 0.55 * smoothstep(0.62, 1.05, w), m);
  gl_FragColor = vec4(tone(c * stay * vThin * mix(1.0, smoothstep(0.0, 0.30, 1.0 - abs(vU)), smoothstep(0.0, 0.05, vK) * smoothstep(1.0, 0.9, vK))) * smoothstep(1.55, 0.45, abs(vAcross)), 1.0); }`;

// tail, brow fins, eyes. aWhat.x: 0 tail, 1 a fin, 2 an eye
const PART_VS = /* glsl */ `${SHARED}${BODY}
attribute vec2 aWhat; varying vec3 vX, vN; varying float vL, vWhat;
void main() { float l = position.x, a = position.y, w = aWhat.x, sd = aWhat.y; vec2 o = vec2(cos(a), sin(a)); vec3 x, n; float lag = snd(26, 0.12 + 1.1 * l);
  if (w < 0.5) { float r = (0.050 * pow(1.0 - l, 1.6) + 0.0035) * smoothstep(-0.004, 0.035, l); vec3 c = vec3(0.16 * sin(l * 4.0 - uNow * 0.7) * l, 0.055 * (1.0 - l) + 0.10 * sin(l * 3.0) + lag * 0.42 * l - 0.13 * snd(26, 0.0) * (1.0 - l), -0.80 - 6.0 * l); x = c + vec3(o.x, o.y, 0.0) * r; n = vec3(o, 0.0); }
  else if (w < 1.5) { float r = sin(3.14159 * min(1.0, 0.10 + l * 0.93)), bend = 0.10 * snd(26, 0.0); vec3 c = vec3(sd * (0.31 - 0.10 * l * l + 0.05 * l), 0.02 - 0.16 * l * l + bend * l * 0.5 - 0.13 * snd(26, 0.0), 0.94 + 0.62 * l); x = c + vec3(o.x * 0.026 * r, o.y * 0.105 * r, 0.0); n = normalize(vec3(o.x / 0.026, o.y / 0.105, 0.0)); }
  else { float t = l * 3.14159; vec3 q = vec3(sin(t) * o.x, sin(t) * o.y, cos(t)); x = vec3(sd * 0.405, 0.085 - 0.13 * snd(26, 0.0), 0.80) + q * vec3(0.040, 0.036, 0.062); n = q; }
  vX = bank(x); vN = bank(n); vL = l; vWhat = w; gl_Position = seen(vX); }`;
const PART_FS = /* glsl */ `${SHARED}
varying vec3 vX, vN; varying float vL, vWhat;
void main() { float made = smoothstep(12.6, 15.6, uT_); if (made < 0.01) discard; vec3 rd = normalize(vX - uRo), n = normalize(vN); float fr = pow(1.0 - abs(dot(n, rd)), 2.5), hit = snd(27, vWhat < 0.5 ? 0.02 + 0.35 * vL : 0.02); vec3 h = heat(vWhat < 0.5 ? 0.08 + 0.92 * vL : 0.04), c = vec3(0.004, 0.006, 0.012);
  if (vWhat < 0.5) c += h * (0.05 + 0.45 * fr + 0.9 * hit * hit); else if (vWhat < 1.5) c += h * (0.30 * fr * (0.4 + hit) + 0.02 + 0.10 * hit * vL); else c = vec3(0.001) + vec3(0.6, 0.85, 1.0) * pow(max(0.0, dot(reflect(rd, n), normalize(vec3(-0.2, 0.9, 0.3)))), 60.0) * 1.2 + heat(0.05) * fr * 0.25;
  gl_FragColor = vec4(tone(c * made), 1.0); }`;
// the threads behind the wings: each point is where that part of the edge was, a little while ago
const WAKE_VS = /* glsl */ `${SHARED}${BODY}
varying float vAcross, vAge, vU, vI;
vec3 trail(float us, float age) { float u = abs(us), b = back(u), st = snd(26, 0.20 * u + 0.14 * smoothstep(0.1, 0.7, u) * smoothstep(1.0, 0.72, u) + age), up = 1.02 * pow(u, 1.7) - 0.42 * u * u * u * u, y = up + st * (0.10 * u + 1.30 * pow(u, 1.55)) + 0.05 * b; float x = sqrt(max(SP * SP * u * u - 0.8 * y * y, 0.0)); vec3 p = bank(vec3(sign(us) * x, y - 0.03 * age * age, b)); p.z -= 3.1 * age; return p; }
void main() { float us = position.x, age = position.y * 3.6; vec4 a = seen(trail(us, age)), b = seen(trail(us, age + 0.03)); vec2 half_ = 0.5 * uRes, d = (b.xy / max(b.w, 0.05) - a.xy / max(a.w, 0.05)) * half_; float l = length(d); d = l > 1e-6 ? d / l : vec2(1.0, 0.0); vAcross = position.z * 2.4; vAge = age; vU = abs(us); vI = floor(abs(us) * 64.0); a.xy += vec2(-d.y, d.x) * vAcross / half_ * a.w; gl_Position = a; }`;
const WAKE_FS = /* glsl */ `${SHARED}
varying float vAcross, vAge, vU, vI; uniform float uWake;
void main() { float r = 1.0 - (vU - 0.55) / 0.45, on = smoothstep(r - 0.08, r + 0.08, uWake * 1.16 - 0.08); if (on < 0.01) discard; float a = vAge / 3.6, hit = snd(27, 0.13 * vU + vAge), own = snd(int(mod(vI * 7.0, 24.0)), 0.30 * vU + vAge); vec3 h = heat(0.05 + 0.95 * pow(vU, 0.9) - 0.45 * a); float f = pow(max(0.0, 1.0 - a), 1.6) * smoothstep(0.0, 0.05, vAge);
  gl_FragColor = vec4(tone(h * on * f * (0.022 + 0.34 * hit * hit + 0.30 * own * own)) * smoothstep(1.55, 0.45, abs(vAcross)), 1.0); }`;

export default {
  name: "Glider", scale: 2, still: 1, samples: 4,
  uniforms: { uT_: 0, uNow: 0, uFar: 0, uGrow: 0, uFine: 0, uWake: 0, uSea: -12, uFly: 0, uRo: (T) => new T.Vector3(), uBank: (T) => new T.Vector3(), uEye: (T) => new T.Matrix3(), uSnd: (T) => Object.assign(new T.DataTexture(new Float32Array(COLS * ROWS), COLS, ROWS, T.RedFormat, T.FloatType), { minFilter: T.NearestFilter, magFilter: T.NearestFilter }) },
  build(THREE, scene, U, state) {
    fetchData(`data/glider/sound.bin?v=${V}`, "arrayBuffer").then((b) => { state.sound = new Uint8Array(b); }).catch(() => {});
    fetchData(`data/glider/beat.json?v=${V}`, "json").then((j) => { state.hits = j.hits.map(([t, s]) => [t, s < 0.42 ? 0.22 * s : 0.35 + 0.65 * s]); }).catch(() => {});
    const own = scene.children[0].material.uniforms, geo = (P, I, extra) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); if (extra) g.setAttribute("aWhat", new THREE.BufferAttribute(new Float32Array(extra), 2)); g.setIndex(I); return g; };
    const add = (g, vertexShader, fragmentShader, more) => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: own, side: THREE.DoubleSide, toneMapped: false, ...more })); m.frustumCulled = false; scene.add(m); return m; };
    const glow = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false };
    { const P = [], I = [], A = 260, B = 60; for (const s of [1, -1]) { const o = P.length / 3; for (let i = 0; i <= A; i += 1) for (let j = 0; j <= B; j += 1) { const q = (i / A) * 2 - 1; P.push(Math.sign(q) * Math.pow(Math.abs(q), 1.12), Math.sin((j / B - 0.5) * Math.PI), s); if (i < A && j < B) { const a = o + i * (B + 1) + j, b = a + B + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } } } add(geo(P, I), SKIN_VS, SKIN_FS); }
    { const P = [], I = [], W = []; const tube = (w, sd, L, R) => { const o = P.length / 3; for (let i = 0; i <= L; i += 1) for (let j = 0; j <= R; j += 1) { P.push(i / L, (j / R) * 2 * Math.PI, 0); W.push(w, sd); if (i < L && j < R) { const a = o + i * (R + 1) + j, b = a + R + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } } }; tube(0, 1, 90, 12); for (const s of [-1, 1]) { tube(1, s, 30, 20); tube(2, s, 14, 20); } add(geo(P, I, W), PART_VS, PART_FS); }
    { const P = [], I = [], N = 300; for (let f = 0; f < 119; f += 1) { const o = P.length / 3; for (let i = 0; i <= N; i += 1) { P.push((i / N) * 2 - 1, -1, f, (i / N) * 2 - 1, 1, f); if (i < N) { const a = o + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } } state.lines = add(geo(P, I), LINE_VS, LINE_FS, glow); }
    { const P = [], I = [], N = 150; for (const s of [-1, 1]) for (let q = 0; q < 26; q += 1) { const o = P.length / 3, u = s * (0.55 + 0.45 * (q + 1) / 26); for (let i = 0; i <= N; i += 1) { P.push(u, i / N, -1, u, i / N, 1); if (i < N) { const a = o + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } } state.wake = add(geo(P, I), WAKE_VS, WAKE_FS, glow); }
  },
  frame(own, U, L, sec, state) {
    const t = L.now === undefined ? U.uProg.value * LEN : L.now - START, live = U.uLive.value, d = own.uSnd.value.image.data, S = state.sound, H = state.hits, o = (k) => own[k];
    o("uT_").value = t; o("uNow").value = 10 + START + t; o("uFar").value = Math.exp(smooth(FAR, START + t)) - 9; o("uGrow").value = 0.22 + 0.78 * ease(t, 8, 150); o("uFine").value = ease(t, 90, 250); o("uWake").value = ease(t, 40, 280) * (1 - 0.75 * ease(t, 296, 322)); o("uFly").value = t * 3.1; o("uSea").value = smooth(SEA, t);
    // where we stand
    const e = [1, 2, 3, 4, 5, 6].map((n) => smooth(EYE, t, n)), near = smooth(NEAR, t), f = [e[3] - (e[0] *= near), e[4] - (e[1] *= near), e[5] - (e[2] *= near)], l = Math.hypot(...f); f.forEach((v, i) => { f[i] = v / l; }); const rl = Math.hypot(f[2], f[0]), r = [f[2] / rl, 0, -f[0] / rl], up = [f[1] * r[2], f[2] * r[0] - f[0] * r[2], -f[1] * r[0]];
    o("uRo").value.set(e[0], e[1], e[2]); o("uEye").value.set(r[0], up[0], f[0], r[1], up[1], f[1], r[2], up[2], f[2]);
    const g = ease(t, 16, 40); o("uBank").value.set(g * (0.13 * Math.sin(t * 0.115) + 0.05 * Math.sin(t * 0.27)), g * (0.05 * Math.sin(t * 0.17)) - 0.10 * ease(t, 322, 354), 0);
    // the last four seconds of the sound, and what the wings did in them
    if (S) { const n = S.length / CH; for (let j = 0; j < ROWS; j += 1) { const y = (t + START - HEAR0 + 0.012 - j / PER) * 40, a = Math.floor(y), w = y - a; for (let c = 0; c < CH; c += 1) d[j * COLS + c] = a < 0 || a + 1 >= n ? 0 : (S[a * CH + c] * (1 - w) + S[(a + 1) * CH + c] * w) / 255 * (0.35 + 0.65 * live); } }
    if (H) { let i = 0; { let a = 0, b = H.length; while (a < b) { const m = (a + b) >> 1; if (H[m][0] <= t + 0.06) a = m + 1; else b = m; } i = a - 1; }
      for (let j = 0; j < ROWS; j += 1) { const y = t - j / PER; let st = 0, li = 0; for (let k = i; k >= 0; k -= 1) { const q = y - H[k][0]; if (q > 1.7) break; if (q > -0.05) { const x = (q + 0.05) / 0.20; st -= H[k][1] * x * x * Math.exp(2 - 2 * x); } if (q > -0.02) li = Math.max(li, H[k][1] * Math.min(1, (q + 0.02) / 0.03) * Math.exp(-Math.max(0, q - 0.01) / 0.17)); }
        d[j * COLS + 26] = 0.34 + 0.62 * Math.max(-1.5, st) + 0.10 * Math.sin(y * 0.52); d[j * COLS + 27] = li * (0.25 + 0.75 * live); } }
    own.uSnd.value.needsUpdate = true; state.lines.visible = t < 17; state.wake.visible = t > 30;
  },
  fs: /* glsl */ `${SHARED}
uniform float uSea, uFly;
// far below, clouds: they show only where its light falls on them
vec3 scene(vec2 p) { vec3 rd = uEye * normalize(vec3(p / uZoom, ${FOC})), c = vec3(0.0); if (rd.y < -0.01 && uT_ > 12.0) { float t = (uSea - uRo.y) / rd.y; vec3 x = uRo + rd * t; vec2 q = (x.xz + vec2(0.0, uFly)) * 0.16; float a = cloud(vec3(q, 1.0), 5), b = cloud(vec3(q * 2.2 + 3.0 * a, 4.0 + uFly * 0.004), 7), e = 1.0 - abs(2.0 * cloud(vec3(q * 4.0 + 2.0 * b, 9.0), 6) - 1.0), puff = smoothstep(0.30, 0.80, b) * smoothstep(0.38, 0.62, a) * (0.25 + 1.5 * pow(e, 5.0)), r = length(x.xz * vec2(1.0, 0.8)), fall = exp(-r * r / 70.0) * exp(-t / 24.0), hit = snd(27, 0.05 + r * 0.02);
    c = heat(0.14 + 0.30 * smoothstep(0.0, 14.0, r)) * puff * fall * (0.04 + 0.12 * hit) * smoothstep(12.0, 40.0, uT_); }
  return tone(c); }`,
};
