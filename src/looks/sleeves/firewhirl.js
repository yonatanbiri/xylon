// The burning bush (Underhead, "Whirlrain of Fire"; the sleeve is a plain label, so the scene is the
// title): in the middle of a dark plain at night a leafless thorn bush burns and is not consumed. Flames
// rise off every branch, the wood stays whole, charred black with embers glowing in it, the ground lit
// by the fire's flicker, sparks climbing into the dark and a little smoke above.
// On the music: the flames climb with the heat and the bass, surge up on each kick, grow taller in a
// build and bloom on a drop; a breakdown burns low and steady; the hats throw sparks.
// The bush is drawn once in the browser (branches, twigs and thorns on a canvas, with two blurred copies
// of it as the flames' source); the shader carries that source upward through turbulence, so the fire
// is real fire-shaped, smooth at any resolution.

export function makeBush(THREE) {
  const N = 1024;
  const cv = document.createElement("canvas");
  cv.width = cv.height = N;
  const g = cv.getContext("2d");
  let s = 20011;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = "#fff";
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  g.lineJoin = "round";
  const thorn = (x, y, a, len, w) => {
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
    const nx = -Math.sin(a) * w, ny = Math.cos(a) * w;
    g.beginPath();
    g.moveTo(x + nx, y + ny);
    g.lineTo(ex, ey);
    g.lineTo(x - nx, y - ny);
    g.closePath();
    g.fill();
  };
  // a crooked branch: short bent segments, thorns along it, forks along the way and at its end
  const branch = (x, y, a, len, w, depth) => {
    const steps = 6;
    let cx = x, cy = y, ca = a;
    for (let i = 0; i < steps; i += 1) {
      ca += (rnd() - 0.5) * 0.4 + (-Math.PI / 2 - ca) * 0.04; // crooked, leaning a little back toward the sky
      const nx = cx + (Math.cos(ca) * len) / steps, ny = cy + (Math.sin(ca) * len) / steps;
      const ww = Math.max(1.1, w * (1 - (i / steps) * 0.45));
      g.lineWidth = ww;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(nx, ny);
      g.stroke();
      const tn = Math.floor(len / steps / 8);
      for (let k = 0; k < tn; k += 1) {
        if (rnd() < 0.6) {
          const f = rnd();
          const side = rnd() < 0.5 ? -1 : 1;
          thorn(cx + (nx - cx) * f, cy + (ny - cy) * f, ca + side * (0.75 + rnd() * 0.5), 5 + ww * 1.1 + rnd() * 7, ww * 0.32 + 0.6);
        }
      }
      cx = nx;
      cy = ny;
      if (depth > 0 && i >= 2 && i < steps - 1 && rnd() < 0.4) branch(cx, cy, ca + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5), len * (0.4 + rnd() * 0.25), ww * 0.6, depth - 1);
    }
    if (depth > 0) {
      const k = 2 + (rnd() < 0.45 ? 1 : 0);
      for (let j = 0; j < k; j += 1) branch(cx, cy, ca + (j - (k - 1) / 2) * (0.45 + rnd() * 0.35) + (rnd() - 0.5) * 0.3, len * (0.55 + rnd() * 0.2), w * 0.56, depth - 1);
    }
  };
  const bx = N / 2, by = N * 0.96;
  // the gnarled foot, then the main stems fanning up and out into a wide crown
  g.lineWidth = 34;
  g.beginPath();
  g.moveTo(bx - 6, by + 4);
  g.quadraticCurveTo(bx - 2, by - 30, bx + 4, by - 60);
  g.stroke();
  const stems = 7;
  for (let i = 0; i < stems; i += 1) {
    const f = i / (stems - 1) - 0.5;
    branch(bx + f * 40, by - 50 - rnd() * 25, -Math.PI / 2 + f * 1.6 + (rnd() - 0.5) * 0.2, N * (0.13 + 0.05 * (1 - Math.abs(f)) + rnd() * 0.025), 15 + rnd() * 6, 4);
  }
  // the silhouette, and two blurred copies of it: the flames' source near the wood and further out
  const img = g.getImageData(0, 0, N, N);
  const a = new Float32Array(N * N);
  for (let i = 0; i < N * N; i += 1) a[i] = img.data[i * 4 + 3] / 255;
  const blur = (src, r) => {
    const tmp = new Float32Array(N * N), out = new Float32Array(N * N);
    const pass = (from, to, horiz) => {
      for (let line = 0; line < N; line += 1) {
        let acc = 0;
        const at = (k) => (horiz ? line * N + k : k * N + line);
        for (let k = -r; k <= r; k += 1) acc += from[at(Math.min(N - 1, Math.max(0, k)))];
        for (let k = 0; k < N; k += 1) {
          to[at(k)] = acc / (2 * r + 1);
          acc += from[at(Math.min(N - 1, k + r + 1))] - from[at(Math.max(0, k - r))];
        }
      }
    };
    pass(src, tmp, true);
    pass(tmp, out, false);
    pass(out, tmp, true);
    pass(tmp, out, false);
    return out;
  };
  const near = blur(a, 10);
  const far = blur(a, 34);
  for (let i = 0; i < N * N; i += 1) {
    img.data[i * 4] = Math.round(a[i] * 255);
    img.data[i * 4 + 1] = Math.round(Math.min(1, near[i] * 2.4) * 255);
    img.data[i * 4 + 2] = Math.round(Math.min(1, far[i] * 4.5) * 255);
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

export default {
  name: "Burning Bush",
  scale: 1.6,
  uniforms: { uBush: (THREE) => makeBush(THREE) },
  fs: /* glsl */ `
uniform sampler2D uBush;
const float S = 0.5;                // the bush's square, in screen units
const vec2 BASE = vec2(0.0, -0.27); // where it stands
const float HZ = -0.05;             // the horizon
vec3 blackbody(float t) {
  t = clamp(t, 0.0, 2.0);
  vec3 c = vec3(0.9, 0.12, 0.01) * smoothstep(0.0, 0.3, t);
  c = mix(c, vec3(1.0, 0.42, 0.06), smoothstep(0.25, 0.7, t));
  c = mix(c, vec3(1.0, 0.78, 0.3), smoothstep(0.65, 1.2, t));
  c = mix(c, vec3(1.0, 0.95, 0.82), smoothstep(1.15, 1.8, t));
  return c;
}
vec4 bush(vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  vec2 m = smoothstep(0.0, 0.04, uv) * smoothstep(1.0, 0.96, uv);
  return texture2D(uBush, uv) * vec4(1.0, vec3(m.x * m.y));
}
vec3 scene(vec2 p) {
  p /= uZoom;
  float tm = uTime;
  float H = (0.62 + 0.3 * uHeat + 0.28 * uBass + 0.25 * uBuild + 0.4 * uDrop) * (1.0 - 0.3 * uCalm) * (0.7 + 0.3 * uLive);
  float surge = uPunch;
  float flick = 0.82 + 0.12 * noise2(vec2(tm * 7.0, 1.0)) + 0.08 * noise2(vec2(tm * 17.0, 4.0)) + 0.15 * surge;

  // the night: no stars, a faint glow of the fire on the low sky
  vec3 col = mix(vec3(0.025, 0.02, 0.04), vec3(0.006, 0.006, 0.016), smoothstep(HZ, 0.5, p.y));
  col += vec3(0.5, 0.16, 0.04) * exp(-length((p - vec2(0.0, -0.05)) * vec2(0.9, 1.6)) * 3.2) * 0.22 * H * flick;
  // far low hills
  float hill = HZ + 0.03 * smoothstep(0.3, 0.7, noise2(vec2(p.x * 2.0 + 7.0, 0.0))) + 0.008 * noise2(vec2(p.x * 11.0, 2.0));
  float px = 1.0 / min(uRes.x, uRes.y) / uZoom;
  col = mix(col, vec3(0.012, 0.01, 0.016), sat((hill - p.y) / px + 0.5));
  // the ground: dark stony earth, lit orange round the bush
  if (p.y < HZ) {
    float z = 0.05 / (HZ - p.y);
    vec2 gp = vec2(p.x * z, z);
    float zb = 0.05 / (HZ - BASE.y);
    float n = noise2(gp * 6.0) * 0.6 + noise2(gp * 23.0) * 0.4;
    vec3 earth = vec3(0.028, 0.02, 0.016) * (0.7 + 0.6 * n);
    float lite = exp(-length(vec2(gp.x, (gp.y - zb) * 1.4)) * 4.5) * H * flick;
    earth += vec3(1.0, 0.42, 0.12) * lite * (0.55 + 0.45 * n) * 0.32;
    col = mix(earth, col, smoothstep(0.0, 0.01, p.y - HZ + 0.004));
  }

  vec2 uv = (p - BASE) / S + vec2(0.5, 0.0);
  vec4 b0 = bush(uv);
  // the fire: the branches' glow carried upward and torn into tongues by turbulence
  float fire = 0.0;
  if (uv.x > -0.15 && uv.x < 1.15 && uv.y > -0.05 && uv.y < 1.7) {
    vec2 q = vec2(uv.x * 5.0, uv.y * 3.0 - tm * (1.3 + 0.7 * H));
    float w1 = fbm2(q * 0.8 + vec2(0.0, -tm * 0.3));
    vec2 warp = vec2(fbm2(q * 1.3 + 4.0) - 0.5, 0.0) * (0.06 + 0.12 * uv.y);
    float hgt = 0.035 + 0.04 * H + 0.035 * surge;
    float src = 0.0;
    for (int i = 0; i < 7; i++) {
      float fi = float(i);
      vec2 su = uv + warp * (0.4 + 0.15 * fi) - vec2(0.0, fi * hgt);
      vec4 bb = bush(su);
      float twig = su.x > 0.0 && su.x < 1.0 && su.y > 0.0 && su.y < 1.0 ? texture2D(uBush, su, 2.5).r : 0.0; // the twigs carry flame too
      src += (bb.g * 0.55 + twig * 0.6 + bb.b * 0.12) * exp(-fi * 0.42) * (0.35 + 0.65 * smoothstep(0.08, 0.32, su.y)); // the crown burns more than the foot
    }
    src /= 2.5;
    float tongues = fbm2(q * 1.7 + vec2(w1 * 1.6, 0.0));
    fire = src * smoothstep(0.42, 0.95, tongues + src * 0.3) * H * 1.9;
  }
  // the wood: charred, embers breathing in it, rimmed by the fire's light; never consumed
  // embers: a dull red breathing slowly through the wood, smooth (no speckle)
  float ember = (0.25 + 0.75 * noise2(uv * 14.0 + vec2(0.0, -tm * 0.2))) * (0.7 + 0.3 * noise2(vec2(tm * 1.5, uv.x * 5.0)));
  vec3 wood = vec3(0.016, 0.01, 0.008) + vec3(0.9, 0.16, 0.02) * ember * 0.22 * (0.5 + 0.5 * H) * smoothstep(0.4, 0.9, b0.g);
  col = mix(col, wood, b0.r);
  vec3 flame = blackbody(fire * 1.25) * fire * 1.1;
  col += flame * (1.0 - 0.92 * b0.r); // the wood stays dark against its own fire
  // sparks climbing out of it, more with the hats
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    vec2 sg = vec2(p.x * (16.0 + 8.0 * fk) + 2.0 * noise2(vec2(p.y * 3.0 - tm * 0.5, fk)), p.y * (16.0 + 8.0 * fk) - tm * (1.6 + 0.6 * H + fk * 0.5));
    vec2 si = floor(sg), sf = fract(sg) - 0.3 - 0.4 * hash22(si + fk * 7.0);
    float on = step(0.965 - 0.04 * uHats - 0.02 * uDrop, hash21(si + fk * 3.0));
    float zone = exp(-abs(p.x) * 9.0) * smoothstep(BASE.y + 0.15, BASE.y + 0.3, p.y) * smoothstep(0.38, 0.1, p.y);
    col += vec3(1.0, 0.55, 0.15) * on * exp(-dot(sf, sf) * 300.0) * zone * 0.9;
  }
  // a little smoke above, lit from beneath
  float sm = fbm2(vec2(p.x * 3.0, p.y * 2.0 - tm * 0.12)) * smoothstep(0.05, 0.3, p.y - BASE.y - S * 0.6) * exp(-abs(p.x) * 2.5);
  col = mix(col, vec3(0.05, 0.035, 0.03) + vec3(0.3, 0.1, 0.02) * 0.2 * H, smoothstep(0.45, 0.85, sm) * 0.35);
  return aces(col * 1.05);
}
`,
};
