// A thorn bush for the fire (Underhead, "Whirlrain of Fire"): grown once in the browser as a solid thing and drawn
// once, large, from the front: every stem, twig and thorn with its own bark and its own slopes, so the scene can light
// it by the very flames round it. It grows as shrubs do: each stem carries as much wood as the twigs it feeds
// (a fork's branches together are as thick as what they left), bends and leans to the light, and dies back to thorns.

export const SIZE = [0.62, 0.496]; // the square it stands in, in the scene's units
const W = 2560, H = 2048, N = 1024;

function grow() {
  let s = 48271;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, bell = () => rnd() + rnd() + rnd() - 1.5;
  const limbs = []; // each: a list of [x, y, z, radius], and how far along the tree it starts
  const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
  const limb = (p, d, r, len, depth, from) => {
    const n = Math.max(4, Math.round(len / 0.011)), step = len / n, pts = [[...p, r]];
    let bend = [bell(), bell(), bell()], cur = [...p], dir = [...d];
    const thin = depth === 0 ? 0.25 : 0.72, forks = [];
    for (let i = 1; i <= n; i += 1) {
      const t = i / n, crook = 0.17 + 0.06 * (3 - Math.min(3, depth));
      bend = bend.map((b) => b * 0.72 + bell() * 0.62);
      dir = norm([dir[0] + bend[0] * crook, dir[1] + bend[1] * crook + 0.020 + (cur[1] < 0.03 ? 0.05 : 0), dir[2] + bend[2] * crook]);
      cur = cur.map((c, k) => c + dir[k] * step);
      const rr = r * (1 - (1 - thin) * t) * (1 + 0.10 * Math.sin(i * 2.1 + p[0] * 90) * (r > 0.003 ? 1 : 0.3));
      pts.push([...cur, rr]);
      if (depth > 0 && t > 0.22 && t < 0.95 && rnd() < (depth > 2 ? 0.10 : 0.17)) forks.push([[...cur], [...dir], rr, t]);
      if (rnd() < (depth > 2 ? 0.08 : depth > 1 ? 0.22 : 0.34)) { // a thorn
        const side = norm([bell(), bell() * 0.7 + 0.2, bell()]), along = side[0] * dir[0] + side[1] * dir[1] + side[2] * dir[2], out = norm(side.map((q, k) => q - along * dir[k] + 0.35 * dir[k])), long = 0.007 + 0.011 * rnd(), tr = Math.min(rr * 0.6, 0.00125);
        limbs.push({ pts: [[...cur, tr * 1.3], [...cur.map((c, k) => c + out[k] * long * 0.45), tr * 0.7], [...cur.map((c, k) => c + out[k] * long), 0.0001]], from: from + t * len, thorn: 1 });
      }
    }
    limbs.push({ pts, from, thorn: 0 });
    const side = (d0, much) => { const q = norm([bell(), bell() * 0.75, bell()]), a = q[0] * d0[0] + q[1] * d0[1] + q[2] * d0[2], o = norm(q.map((v, k) => v - a * d0[k])); return norm(d0.map((v, k) => v * Math.cos(much) + o[k] * Math.sin(much))); };
    for (const [at, d0, rr, t] of forks) limb(at, side(d0, 0.6 + 0.5 * rnd()), Math.max(0.00062, rr * (0.42 + 0.2 * rnd())), len * (0.42 + 0.34 * rnd()) * (1.1 - 0.4 * t), depth - 1, from + t * len);
    if (depth > 0) { const k = rnd() < 0.4 ? 3 : 2, end = r * thin; for (let j = 0; j < k; j += 1) limb([...cur], side(dir, 0.28 + 0.42 * rnd()), Math.max(0.00062, end * (k === 3 ? 0.62 : 0.76) * (0.85 + 0.3 * rnd())), len * (0.60 + 0.28 * rnd()), depth - 1, from + len); }
  };
  const stems = 15;
  for (let i = 0; i < stems; i += 1) {
    const f = (i + 0.5) / stems - 0.5, a = i * 2.39996, lean = 0.10 + 1.22 * Math.abs(f) * 2 * (0.85 + 0.3 * rnd());
    limb([f * 0.11 + 0.006 * bell(), -0.02, 0.028 * Math.sin(a)], norm([Math.sin(lean) * Math.sign(f || 1), Math.cos(lean), Math.sin(lean) * 0.75 * Math.sin(a)]), 0.0064 + 0.0046 * rnd(), 0.105 + 0.035 * rnd(), 5, 0);
  }
  return limbs;
}

// all the wood as one mesh: rings round each limb, joined
function wood(THREE, limbs) {
  const P = [], Nn = [], B = [], I = [];
  for (const { pts, from, thorn } of limbs) {
    const sides = thorn ? 5 : pts[0][3] > 0.004 ? 14 : pts[0][3] > 0.0016 ? 9 : 6;
    let up = [0, 0, 1], along = from;
    const first = P.length / 3;
    pts.forEach(([x, y, z, r], i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; d.forEach((v, k) => { d[k] = v / l; });
      if (i) along += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1], z - pts[i - 1][2]);
      const k = up[0] * d[0] + up[1] * d[1] + up[2] * d[2]; let u = up.map((v, q) => v - k * d[q]); const ul = Math.hypot(...u); u = ul < 0.05 ? [1, 0, 0] : u.map((v) => v / ul); up = u;
      const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      for (let j = 0; j <= sides; j += 1) { const t = (j / sides) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), n = u.map((v, q) => v * c + w[q] * s); P.push(x + n[0] * r, y + n[1] * r, z + n[2] * r); Nn.push(...n); B.push(c, s, along, thorn ? -r : r); }
      if (i) for (let j = 0; j < sides; j += 1) { const q = first + i * (sides + 1) + j, o = q - sides - 1; I.push(o, o + 1, q, o + 1, q + 1, q); }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute("aBark", new THREE.Float32BufferAttribute(B, 4)); g.setIndex(I);
  return g;
}

// uWood: its slopes (rg), how near (b) and where it is (a). uBark: how pale the bark is (r), its cracks (g), how thick the limb (b)
export function growBush(THREE, renderer) {
  const limbs = grow(), geo = wood(THREE, limbs), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.8 * 0.965, -0.8 * 0.035, -2, 2);
  cam.rotation.x = -0.10; cam.updateMatrixWorld();
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, blending: THREE.NoBlending, toneMapped: false, uniforms: { uKind: { value: 0 } }, vertexShader: "attribute vec4 aBark; varying vec4 vB; varying vec3 vN, vQ; void main() { vB = aBark; vN = mat3(viewMatrix) * normal; vec4 q = viewMatrix * vec4(position, 1.0); vQ = q.xyz; gl_Position = projectionMatrix * q; }", fragmentShader: `uniform float uKind; varying vec4 vB; varying vec3 vN, vQ;
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1)), f.x), f.y), f.z); }
void main() {
  float r = abs(vB.w), thick = smoothstep(0.0012, 0.009, r); vec3 q = vec3(normalize(vB.xy) * (1.3 + 2.6 * thick), vB.z * 62.0);
  q.xy += 0.5 * (n3(vec3(vB.xy * 1.4, vB.z * 34.0)) - 0.5); // the grain winds a little
  float a = abs(n3(q * vec3(1.6, 1.6, 0.9)) * 2.0 - 1.0), b = abs(n3(q * vec3(3.4, 3.4, 2.2) + 7.0) * 2.0 - 1.0), ring = n3(vec3(vB.xy * 0.8, vB.z * 420.0));
  float h = (0.62 * smoothstep(0.0, 0.55, a) + 0.28 * smoothstep(0.0, 0.6, b) + 0.10 * ring) * mix(0.35, 1.0, thick); // furrows between long plates
  vec3 n = normalize(vN); if (n.z < 0.0) n = -n;
  vec3 dx = dFdx(vQ), dy = dFdy(vQ), r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1), high = h * r * 0.30; vec3 g = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
  n = normalize(max(abs(det), 1e-12) * n - g); if (n.z < 0.0) n.z = 0.02;
  gl_FragColor = uKind < 0.5 ? vec4(n.xy * 0.5 + 0.5, clamp(vQ.z * 2.2 + 0.5, 0.0, 1.0), 1.0) : vec4(0.35 + 0.65 * n3(vec3(vB.xy * 2.0, vB.z * 90.0)), 1.0 - h, vB.w < 0.0 ? 0.0 : clamp(r / 0.013, 0.0, 1.0), 1.0);
}` });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; scene.add(mesh);
  const was = renderer.getRenderTarget(), clear = new THREE.Color(), alpha = renderer.getClearAlpha(); renderer.getClearColor(clear); renderer.setClearColor(0x000000, 0);
  const out = [0, 1].map((k) => {
    const t = new THREE.WebGLRenderTarget(W, H, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); t.texture.anisotropy = 4;
    mat.uniforms.uKind.value = k; renderer.setRenderTarget(t); renderer.clear(); renderer.render(scene, cam); return t.texture;
  });
  renderer.setRenderTarget(was); renderer.setClearColor(clear, alpha); geo.dispose(); mat.dispose();
  return { limbs, wood: out[0], bark: out[1] };
}

// the hot gas standing off every branch, thickest at the wood and thinning upward: a short plume (g) and a tall one (b)
export function plumes(THREE, limbs) {
  const cv = document.createElement("canvas"); cv.width = cv.height = N;
  const g = cv.getContext("2d", { willReadFrequently: true }); g.strokeStyle = "#fff"; g.lineCap = "round";
  const c = Math.cos(-0.10), s = Math.sin(-0.10), X = (x) => (x + 0.5) * N, Y = (y, z) => (1 - ((y * c + z * s) / 0.8 + 0.035)) * N;
  for (const { pts, thorn } of limbs) if (!thorn) for (let i = 1; i < pts.length; i += 1) { const [a, b, d, r] = pts[i - 1], [e, f, h] = pts[i]; g.lineWidth = Math.max(1.1, r * 2 * N); g.beginPath(); g.moveTo(X(a), Y(b, d)); g.lineTo(X(e), Y(f, h)); g.stroke(); }
  const img = g.getImageData(0, 0, N, N), a = new Float32Array(N * N);
  for (let i = 0; i < N * N; i += 1) a[i] = img.data[i * 4 + 3] / 255;
  const blur = (src, r) => {
    const tmp = new Float32Array(N * N), out = new Float32Array(N * N);
    const pass = (from, to, horiz) => { for (let line = 0; line < N; line += 1) { let acc = 0; const at = (k) => (horiz ? line * N + k : k * N + line); for (let k = -r; k <= r; k += 1) acc += from[at(Math.min(N - 1, Math.max(0, k)))]; for (let k = 0; k < N; k += 1) { to[at(k)] = acc / (2 * r + 1); acc += from[at(Math.min(N - 1, k + r + 1))] - from[at(Math.max(0, k - r))]; } } };
    pass(src, tmp, true); pass(tmp, out, false); pass(out, tmp, true); pass(tmp, out, false); return out;
  };
  const plume = (len, gain, soft) => { const up = new Float32Array(N * N), keep = Math.exp(-1 / (N * len)); for (let x = 0; x < N; x += 1) { let v = 0; for (let y = N - 1; y >= 0; y -= 1) { v = v * keep + a[y * N + x] * gain * (1 - v); up[y * N + x] = v; } } return blur(up, soft); };
  const near = plume(0.055, 0.06, 2), far = plume(0.2, 0.016, 4);
  for (let i = 0; i < N * N; i += 1) { img.data[i * 4] = Math.round(a[i] * 255); img.data[i * 4 + 1] = Math.round(Math.min(1, near[i]) * 255); img.data[i * 4 + 2] = Math.round(Math.min(1, far[i]) * 255); img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return tex;
}
