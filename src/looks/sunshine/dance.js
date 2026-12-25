// The dances: motion capture read back smoothly. Shared by Sunshine and by the dancer's shadow in the cave (sleeves/cave.js).

export const V = 2; // data/sunshine version
// the kick's knee bend, in each leg bone's own frame: [animated bone index, share of phi]
// (anim order: 14 LeftUpLeg, 15 LeftLeg, 16 LeftFoot, 18 RightUpLeg, 19 RightLeg, 20 RightFoot)
export const BOUNCE = [
  [14, -1],
  [15, 2],
  [16, -1],
  [18, -1],
  [19, 2],
  [20, -1],
];

// beat marks with their spacing evened out (70% the local average of five, 30% as detected), so the
// playback speed barely changes from beat to beat
function steadyMarks(m, frames) {
  if (!m || m.length < 4) return m;
  const gaps = m.slice(1).map((v, k) => v - m[k]);
  const out = [m[0]];
  for (let k = 0; k < gaps.length; k += 1) {
    let sum = 0;
    let n = 0;
    for (let j = Math.max(0, k - 2); j <= Math.min(gaps.length - 1, k + 2); j += 1) {
      sum += gaps[j];
      n += 1;
    }
    out.push(Math.min(frames - 1, out[k] + (sum / n) * 0.7 + gaps[k] * 0.3));
  }
  return out;
}

// a clip's rotations as floats, each bone's track kept in one hemisphere and lightly smoothed over time
// (a 1-4-6-4-1 filter), which takes out the capture's small tremor before the spline reads it
function smoothQuats(raw, frames, nb) {
  const q = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) q[i] = raw[i] / 32767;
  for (let b = 0; b < nb; b += 1) {
    for (let f = 1; f < frames; f += 1) {
      const o = (f * nb + b) * 4;
      const p = o - nb * 4;
      if (q[o] * q[p] + q[o + 1] * q[p + 1] + q[o + 2] * q[p + 2] + q[o + 3] * q[p + 3] < 0) for (let k = 0; k < 4; k += 1) q[o + k] = -q[o + k];
    }
  }
  // capture glitches: a frame that jumps away from both neighbours (by more than ~25 degrees) while
  // they agree with each other is replaced by their midpoint; up to two frames in a row
  const dot = (a, b) => q[a] * q[b] + q[a + 1] * q[b + 1] + q[a + 2] * q[b + 2] + q[a + 3] * q[b + 3];
  const jump = 0.976; // cos(12.5 degrees): a quaternion dot below this is a turn over ~25 degrees
  for (let pass = 0; pass < 2; pass += 1) {
    for (let b = 0; b < nb; b += 1) {
      for (let f = 1; f < frames - 1; f += 1) {
        const o = (f * nb + b) * 4;
        const p = o - nb * 4;
        const n = o + nb * 4;
        const far = Math.min(f + 2, frames - 1);
        const n2 = (far * nb + b) * 4;
        if (dot(o, p) < jump && dot(o, n) < jump && dot(p, n) > jump) {
          for (let k = 0; k < 4; k += 1) q[o + k] = (q[p + k] + q[n + k]) / 2;
        } else if (far > f + 1 && dot(o, p) < jump && dot(n2, p) > jump && dot(n2, o) < jump) {
          // two bad frames: f and f + 1 both go, from p to n2
          for (let k = 0; k < 4; k += 1) {
            q[o + k] = (2 * q[p + k] + q[n2 + k]) / 3;
            q[n + k] = (q[p + k] + 2 * q[n2 + k]) / 3;
          }
        } else continue;
        let len = Math.hypot(q[o], q[o + 1], q[o + 2], q[o + 3]) || 1;
        for (let k = 0; k < 4; k += 1) q[o + k] /= len;
        len = Math.hypot(q[n], q[n + 1], q[n + 2], q[n + 3]) || 1;
        for (let k = 0; k < 4; k += 1) q[n + k] /= len;
      }
    }
  }
  const out = new Float32Array(q.length);
  const W = [1, 4, 6, 4, 1];
  for (let f = 0; f < frames; f += 1) {
    for (let b = 0; b < nb; b += 1) {
      const o = (f * nb + b) * 4;
      for (let k = 0; k < 4; k += 1) {
        let sum = 0;
        for (let t = -2; t <= 2; t += 1) sum += W[t + 2] * q[(Math.max(0, Math.min(frames - 1, f + t)) * nb + b) * 4 + k];
        out[o + k] = sum / 16;
      }
    }
  }
  return out;
}

export function decodeClips(meta, bin) {
  const nb = meta.anim.length;
  return meta.clips.map((c) => ({
    name: c.name,
    frames: c.frames,
    q: smoothQuats(new Int16Array(bin, c.quats, c.frames * nb * 4), c.frames, nb),
    h: new Float32Array(bin, c.hips, c.frames * 3),
    marks: steadyMarks(c.marks || null, c.frames),
    period: c.period || 0,
  }));
}

// one pose of a dance at fractional frame f: a uniform cubic B-spline over four samples (quaternions in
// one hemisphere, then normalised). It glides near the samples rather than through them, which smooths
// the capture's small noise, and it has no corner at any sample, so nothing jolts at any frame rate
export function sample(clip, f, outQ, outH) {
  const nb = outQ.length;
  const last = clip.frames - 1;
  const x = Math.max(0, Math.min(last - 0.001, f));
  const i = Math.floor(x);
  const t = x - i;
  const t2 = t * t;
  const t3 = t2 * t;
  const u1 = 1 - t;
  const w0 = (u1 * u1 * u1) / 6;
  const w1 = (3 * t3 - 6 * t2 + 4) / 6;
  const w2 = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6;
  const w3 = t3 / 6;
  const r0 = Math.max(0, i - 1) * nb * 4;
  const r1 = i * nb * 4;
  const r2 = Math.min(last, i + 1) * nb * 4;
  const r3 = Math.min(last, i + 2) * nb * 4;
  const q = clip.q;
  for (let b = 0; b < nb; b += 1) {
    const o = b * 4;
    const a0 = r0 + o;
    const a1 = r1 + o;
    const a2 = r2 + o;
    const a3 = r3 + o;
    const dot = (p) => q[p] * q[a1] + q[p + 1] * q[a1 + 1] + q[p + 2] * q[a1 + 2] + q[p + 3] * q[a1 + 3];
    const s0 = dot(a0) < 0 ? -w0 : w0;
    const s2 = dot(a2) < 0 ? -w2 : w2;
    const s3 = dot(a3) < 0 ? -w3 : w3;
    outQ[b]
      .set(
        s0 * q[a0] + w1 * q[a1] + s2 * q[a2] + s3 * q[a3],
        s0 * q[a0 + 1] + w1 * q[a1 + 1] + s2 * q[a2 + 1] + s3 * q[a3 + 1],
        s0 * q[a0 + 2] + w1 * q[a1 + 2] + s2 * q[a2 + 2] + s3 * q[a3 + 2],
        s0 * q[a0 + 3] + w1 * q[a1 + 3] + s2 * q[a2 + 3] + s3 * q[a3 + 3]
      )
      .normalize();
  }
  const h = clip.h;
  const h0 = Math.max(0, i - 1) * 3;
  const h1 = i * 3;
  const h2 = Math.min(last, i + 1) * 3;
  const h3 = Math.min(last, i + 2) * 3;
  outH.set(
    w0 * h[h0] + w1 * h[h1] + w2 * h[h2] + w3 * h[h3],
    w0 * h[h0 + 1] + w1 * h[h1 + 1] + w2 * h[h2 + 1] + w3 * h[h3 + 1],
    w0 * h[h0 + 2] + w1 * h[h1 + 2] + w2 * h[h2 + 2] + w3 * h[h3 + 2]
  );
}

// frame of a dance at beat position u (marks are frame numbers): a monotone cubic through the marks,
// so the playback speed glides from one beat's length to the next instead of jumping at each mark
export function frameAt(clip, u) {
  const m = clip.marks;
  const n = m.length;
  const k = Math.max(0, Math.min(n - 2, Math.floor(u)));
  const t = Math.max(0, Math.min(1, u - k));
  const p0 = m[k];
  const p1 = m[k + 1];
  const d = p1 - p0;
  const m0 = Math.min(3 * d, k > 0 ? (m[k + 1] - m[k - 1]) / 2 : d);
  const m1 = Math.min(3 * d, k + 2 < n ? (m[k + 2] - m[k]) / 2 : d);
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * p1 + (t3 - t2) * m1;
}
