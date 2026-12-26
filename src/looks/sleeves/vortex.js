// Vortex (track 1, the first 47 seconds of the film): pitch black, and far off in it a speck. It is a way through: a hundred and twenty sheets as thin
// as paper, one behind another, each with the same three-sided opening turned a little further. We walk toward it for the whole track. The first sounds
// light a corner of it (0:00.8), the first big hit all of its mouth (0:09), and each passage after that more of its depth. At 0:38 the bass comes
// to stay and it takes hold of us; at 0:46 we are inside. What lies at its end is never seen: it is dark down there.
//   Each sheet is one of 24 channels. The light follows the sound for as long as it lasts (data/vortex/sound.bin, made by analysis/hear.mjs): it is struck
// at one point of a sheet's line and runs both ways round it, and from sheet to sheet inward. In silence there is all but nothing. The camera follows a
// table of its own.
import { fetchData } from "../../core/util.js";

const RATE = 120, ROWS = 64, CH = 26, LEN = 47;
const smooth = (T, x) => { // through every point of a table, without a corner and without going past it
  let i = 1; while (i < T.length - 1 && T[i][0] < x) i += 1; const k = (j) => (T[j + 1][1] - T[j][1]) / (T[j + 1][0] - T[j][0]), m = (j) => { if (j <= 0) return k(0); if (j >= T.length - 1) return k(T.length - 2); const a = k(j - 1), b = k(j); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
  const [x0, y0] = T[i - 1], [x1, y1] = T[i], h = x1 - x0, u = Math.max(0, Math.min(1, (x - x0) / h)), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * y0 + (u3 - 2 * u2 + u) * h * m(i - 1) + (3 * u2 - 2 * u3) * y1 + (u3 - u2) * h * m(i); };
const FAR = [[0, 125], [9, 78], [16, 54], [26, 28], [32.5, 17.5], [38.3, 10], [42.5, 4.4], [45.5, 0.9], [47, -0.9], [52, -7]].map(([t, d]) => [t, Math.log(d + 9)]); // metres to its mouth
const LIT = [[0, 0], [0.48, 0], [0.8, 0.24], [5.5, 0.25], [6.6, 0.38], [9.02, 0.44], [9.18, 0.70], [15, 0.72], [26, 0.82], [38, 0.92], [40, 1], [60, 1]]; // how much of it has woken
const DEEP = [[0, 5], [5, 12], [9, 34], [16, 48], [26, 74], [38, 104], [42, 126], [60, 126]]; // how many sheets of it

export default {
  name: "Vortex", scale: 2, still: 1,
  uniforms: { uFar: 125, uLit: 0, uDeep: 5, uNow: 0, uIdle: 0, uSnd: (T) => Object.assign(new T.DataTexture(new Uint8Array(CH * ROWS), CH, ROWS, T.RedFormat), { minFilter: T.LinearFilter, magFilter: T.LinearFilter, unpackAlignment: 1 }) },
  build(THREE, scene, U, state) { fetchData("data/vortex/sound.bin", "arrayBuffer").then((b) => { state.sound = new Uint8Array(b); }).catch(() => {}); },
  frame(own, U, L, sec, state) {
    const t = Math.max(0, L.now === undefined ? U.uProg.value * LEN : L.now), live = U.uLive.value, S = state.sound, tex = own.uSnd.value, d = tex.image.data;
    own.uFar.value = Math.exp(smooth(FAR, t)) - 9; own.uLit.value = smooth(LIT, t); own.uDeep.value = smooth(DEEP, t); own.uNow.value = 10 + t;
    if (S) { const n = S.length / CH, x = (t + 0.016) * RATE; for (let j = 0; j < ROWS; j += 1) { const y = x - j, a = Math.floor(y), f = y - a; for (let c = 0; c < CH; c += 1) d[j * CH + c] = a < 0 || a + 1 >= n ? 0 : (S[a * CH + c] * (1 - f) + S[(a + 1) * CH + c] * f) * (0.45 + 0.55 * live); } tex.needsUpdate = true; }
    // before the film is started: the speck, breathing
    state.idle = (state.idle ?? 0) + ((L.intro ? 1 : 0) - (state.idle ?? 0)) * Math.min(1, sec * 3); own.uIdle.value = state.idle * (0.5 + 0.3 * Math.sin(U.uTime.value * 0.9)); if (state.idle > 0.01) own.uLit.value = Math.max(own.uLit.value, 0.5 * state.idle);
  },
  fs: /* glsl */ `
uniform float uFar, uLit, uDeep, uNow, uIdle; uniform sampler2D uSnd;
float snd(float c, float ago) { return textureLod(uSnd, vec2((c + 0.5) / 26.0, (ago * 120.0 + 0.5) / 64.0), 0.0).r; }
float hh(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y), mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 heat(float t) { t = clamp(t, 0.0, 1.0) * 4.0; vec3 a = vec3(0.30, 0.72, 1.0), b = vec3(0.24, 0.20, 1.0), c = vec3(0.86, 0.10, 0.72), d = vec3(1.0, 0.24, 0.10), e = vec3(1.0, 0.68, 0.28); return t < 1.0 ? mix(a, b, t) : t < 2.0 ? mix(b, c, t - 1.0) : t < 3.0 ? mix(c, d, t - 2.0) : mix(d, e, t - 3.0); } // near is ice, deep is gold
vec3 look(vec2 p, float px) { float slope = length(p) / 0.95, a0 = atan(p.x, p.y), seen = 1.0; vec3 c = vec3(0.0);
  float z0 = -9.0, f0 = 119.0; for (int i = 0; i < 4; i++) { z0 = 0.90 * (1.30 - 0.0035 * f0) / max(slope, 1e-4) - uFar; f0 = clamp((-0.13 + sqrt(max(0.0, 0.0169 + 0.024 * z0))) / 0.012, 0.0, 119.0); if (z0 < 0.0) f0 = 0.0; } // the first sheet this line of sight can meet
  if (z0 > 102.0) return c;
  for (float f = floor(f0); f < 120.0; f += 1.0) { float t = 0.13 * f + 0.0060 * f * f + uFar; if (t < 0.03) continue; float l = slope * t, a = a0 + 0.020 * f + 0.55 * sin(f * 0.034 + uNow * 0.21) + 0.10 * uNow, wide = 1.62 + 0.30 * sin(f * 0.085 - uNow * 0.5) - 0.0035 * f, s = TAU / 3.0, m = a - s * floor(a / s + 0.5), d = mix(l * cos(m) - wide * 0.80, l - wide * 1.18, 0.40 + 0.10 * sin(f * 0.05)), w = px * t; if (d < -w) continue; float on = smoothstep(-w, w, d);
    // the light: it starts at one point of the sheet's line when its channel sounds, and runs round both ways
    float ch = mod(f * 7.0, 24.0), seat = hash11(f * 1.7 + 0.3), along = abs(fract(a / TAU + seat) - 0.5) * 2.0, ago = f * 0.0022 + along * 0.26, own = snd(ch, ago), all = snd(24.0, ago), low = snd(25.0, f * 0.0022), near = smoothstep(11.0, 3.0, uFar);
    float wave = mix(0.12 * low + 0.36 * all + 0.60 * own, 0.05 * low + 0.03 * all + 1.10 * own * own * own, near) + 0.45 * uIdle, vein = 0.30 + 1.15 * vn(vec3(cos(a) * 1.6, sin(a) * 1.6, f * 0.05 + 3.0)), k = f / 119.0;
    float woke = smoothstep(0.80 - 0.85 * uLit, 1.02 - 0.80 * uLit, vn(vec3(cos(a0 + f * 0.02) * 1.7, sin(a0 + f * 0.02) * 1.7, f * 0.035 + uNow * 0.12))) * smoothstep(0.0, 8.0, uDeep - f); vec3 h = heat(k * 1.05); // (thin: where the lines crowd together each gives less, so that the colour stays a colour)
    float line = smoothstep(1.5 * w + 0.003, 0.4 * w, abs(d - w)), thin = clamp(0.30 + (0.13 + 0.012 * f) * slope / (5.0 * w), 0.30, 1.0), sheen = exp(-max(d, 0.0) / 0.07) * 0.055 + exp(-max(d, 0.0) / 0.6) * 0.012; vec2 q = l * vec2(sin(a), cos(a)); float grain = 0.6 + 0.8 * vn(vec3(q * 38.0, f));
    c += seen * woke * (0.25 + uLit) * smoothstep(-3.0, 6.0, f) * (h * (line * thin * (0.025 + 1.75 * wave * vein) + sheen * grain * step(0.0, d) * (0.02 + mix(1.2, 0.45, near) * wave)) + mix(h, vec3(0.80, 0.92, 1.0), 0.6) * line * thin * near * smoothstep(0.55, 1.0, own) * 1.1 * vein);
    seen *= 1.0 - on * 0.985; if (seen < 0.02) break; }
  return c; }
vec3 scene(vec2 p) { p /= uZoom; float one = 1.0 / min(uRes.x, uRes.y), px = 0.75 * one / 0.95; vec3 c = vec3(0.0); float rim = 2.4 / max(uFar, 0.1);
  if (uFar > 7.0) { if (length(p) < rim * 1.3 + 0.02) { for (int i = 0; i < 4; i++) { vec2 o = (vec2(i == 0 || i == 3 ? 0.125 : -0.375, 0.0) + vec2(i == 0 ? 0.0 : i == 1 ? 0.0 : i == 2 ? 0.5 : -0.5, i == 0 ? -0.375 : i == 1 ? -0.125 : i == 2 ? 0.375 : 0.125)); c += 0.25 * look(p + o * one, px); } } else c = look(p, px); } else c = look(p, px);
  c *= 1.25 * 1.5; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)) + (hash21(gl_FragCoord.xy) - 0.5) / 255.0; }`,
};
