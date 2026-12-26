// A track's own notes, remembered: which of its 24 channels sounded when, over the last three seconds, as a picture a shader can
// read (one row a step). The notes come from a score made beforehand (analysis/score.mjs), so each can begin to swell a little
// before it sounds and be at its fullest on its own moment.
export const STEPS = 128, DT = 0.024;
const RISE = 6, FALL = 11; // how many steps a note takes to come and to go
export const pastOf = (THREE) => Object.assign(new THREE.DataTexture(new Uint8Array(24 * STEPS), 24, STEPS, THREE.RedFormat), { wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
export const HEARD = /* glsl */ `uniform sampler2D uPast; uniform float uNow; float heard(float c, float back) { return textureLod(uPast, vec2((c + 0.5) / 24.0, uNow - back / ${STEPS}.0), 0.0).r; } // channel c, so many steps ago
`;
// own: uPast and uNow; now: seconds since the score begins; returns how loud each channel is
export function listen(state, own, now) {
  const S = state.score, tex = own.uPast.value, past = tex.image.data, k = Math.floor(now / DT), env = (state.env ||= new Float32Array(24)), when = (i) => (S[i * 4] + S[i * 4 + 1] * 256) / (state.per || 250); // per: the steps a second its score was made with
  own.uNow.value = now / DT / STEPS; if (!S) return env;
  const N = S.length >> 2, R = STEPS * 2, raw = (state.raw ||= new Float32Array(24 * R)), row = (x) => (((x % R) + R) % R) * 24;
  if (state.k === undefined || k < state.k || k > state.k + 40) { state.k = k - STEPS; raw.fill(0); let lo = 0, hi = N; const from = state.k - FALL; while (lo < hi) { const m = (lo + hi) >> 1; if (when(m) < from * DT) lo = m + 1; else hi = m; } state.n = lo; state.r = from - 1; }
  if (k > state.k) tex.needsUpdate = true;
  while (state.k < k) {
    state.k += 1; while (state.r < state.k + RISE) { state.r += 1; const o = row(state.r); raw.fill(0, o, o + 24); for (; state.n < N && when(state.n) < (state.r + 1) * DT; state.n += 1) { const c = S[state.n * 4 + 2]; raw[o + c] = Math.max(raw[o + c], (S[state.n * 4 + 3] / 255) ** 1.3); } }
    const at = (((state.k % STEPS) + STEPS) % STEPS) * 24; env.fill(0);
    for (let j = -FALL; j <= RISE; j += 1) { const o = row(state.k + j), w = 0.5 + 0.5 * Math.cos((Math.PI * j) / (j > 0 ? RISE + 1 : FALL + 1)); for (let c = 0; c < 24; c += 1) env[c] = Math.max(env[c], raw[o + c] * w); }
    for (let c = 0; c < 24; c += 1) past[at + c] = Math.round(255 * Math.min(1, env[c]));
  }
  return env;
}
