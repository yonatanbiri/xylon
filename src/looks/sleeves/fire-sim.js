// A real fire, worked out as moving gas on the graphics card (after the "stable fluids" method), for the Burning Bush.
// What is burning, and why it looks the way it does (the anatomy of a wood fire):
//   Heated wood lets off gas. The gas does not burn where it is thick, only in the thin sheet where it meets air,
//   so a flame is hollow: bright along its folds, clear in its body. The sheet glows because soot in it is hot:
//   yellow where it is hottest, orange and then red as it cools on the way up, and gone when it is burnt.
//   Hot gas is light: it speeds up as it climbs, so a flame draws out, necks and pinches off, and air rushing in at
//   its foot rolls up into curls along both sides. Big fires breathe: a puff leaves the foot, and climbs.
// Here all of that is simply computed: gas is let off, drawn upward by its heat, kept whole by pressure, wound by its own
// eddies, burnt and cooled. The breath is the kick: each one lets off a puff. The figure standing now (its
// tongues and hollows) says where gas is let off and which way the draught pulls; the gas does the rest.
// Only the right half is computed, against a wall of still air down the middle, and mirrored.

export const BOX = [0.8, 0.96, -0.235]; // the half's width and height, and where its floor lies, in the scene's units
const VW = 160, VH = 192, DW = 640, DH = 768, PRESS = 22;

const HEAD = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uVel, uGas, uPre, uAux;
uniform vec2 uCell; // one step of the velocity grid
uniform float uDt, uClock;
const vec2 BOX = vec2(${BOX[0].toFixed(3)}, ${BOX[1].toFixed(3)});
vec2 vel(vec2 uv) { vec2 v = texture2D(uVel, vec2(abs(uv.x), uv.y)).xy; return uv.x < 0.0 ? vec2(-v.x, v.y) : v; } // mirrored past the middle
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
uniform vec4 uLobe[4], uEye2[4];
uniform float uCh[26], uPuff, uStand, uLow;
uniform vec4 uBurst; // how hard this kick throws each tongue out
// the figure at q (from the bush's foot): x how much it draws the fire here, y how far along a tongue this is (1 at its tip); zw the draught's direction
vec4 shape(vec2 q) {
  float len = length(q), th = atan(max(q.x, 0.0), max(q.y, 0.0) + 1e-4);
  vec4 best = vec4(0.0, 1.0, 0.0, 0.0);
  for (int i = 0; i < 4; i++) {
    float turn = uLobe[i].w * 0.55, a = th - uLobe[i].x - turn * (len - 0.22);
    float c = (1.0 - clamp(uLobe[i].x / 1.6, 0.0, 1.0)) * 21.0; int ci = int(c);
    float ch = max(uCh[ci], uCh[ci + 1]);
    float reach = uLobe[i].z * (0.50 + 0.38 * ch + 0.62 * uBurst[i]) * uStand;
    float s = len / max(reach, 0.04), wide = uLobe[i].y * (0.95 - 0.4 * clamp(s, 0.0, 1.0));
    float g = exp(-a * a / (wide * wide)) * smoothstep(1.1, 0.5, s) * (0.45 + 0.4 * ch + 1.1 * uBurst[i]), d = th + turn * len;
    best.zw += g * vec2(sin(d), cos(d));
    if (g > best.x) best.xy = vec2(g, s);
  }
  best.zw /= length(best.zw) + 0.05;
  return best;
}
`;

const PASS = {
  // the gas carries its own motion along
  drift: `void main() { vec2 uv = vUv - uDt * vel(vUv) / BOX; gl_FragColor = vec4(vel(uv) * exp(-uDt * 0.55), 0.0, 1.0); }`,
  curl: `void main() { float c = vel(vUv + vec2(uCell.x, 0.0)).y - vel(vUv - vec2(uCell.x, 0.0)).y - vel(vUv + vec2(0.0, uCell.y)).x + vel(vUv - vec2(0.0, uCell.y)).x; gl_FragColor = vec4(c, 0.0, 0.0, 1.0); }`,
  // what moves it: its heat lifts it, the figure's draught draws it, its eddies are kept alive, and it winds round the hollows
  push: `float cu(vec2 o) { return abs(texture2D(uAux, vUv + o * uCell).x); }
    void main() {
      vec2 v = vel(vUv), q = vUv * BOX, e = vec2(1.0, 0.0);
      vec4 g = texture2D(uGas, vUv), s = shape(q);
      v.y += uDt * 2.3 * g.b;
      v += uDt * s.zw * s.x * (2.4 + 15.0 * uPuff) * smoothstep(0.0, 0.05, length(q));
      vec2 n = vec2(cu(e) - cu(-e), cu(e.yx) - cu(-e.yx)); n /= length(n) + 1e-4;
      v += uDt * 5.6 * vec2(n.y, -n.x) * texture2D(uAux, vUv).x * (0.35 + g.b);
      for (int i = 0; i < 4; i++) { vec2 d = q - uEye2[i].xy; float R = uEye2[i].z; v += uDt * uEye2[i].w * 34.0 * vec2(d.y, -d.x) * exp(-dot(d, d) / (R * R * 1.6)) * uStand; }
      // the air is never still
      v += uDt * (0.2 + g.b) * (3.4 * (vec2(ns(q * 14.0 + vec2(3.0, -uClock * 3.0)), ns(q * 14.0 + vec2(31.0, -uClock * 3.0))) - 0.5) + 4.2 * (vec2(ns(q * 34.0 + vec2(8.0, -uClock * 7.0)), ns(q * 34.0 + vec2(63.0, -uClock * 7.0))) - 0.5));
      float sp = length(v); v *= min(1.0, (0.95 + 1.9 * uPuff) / max(sp, 1e-3));
      if (vUv.x < uCell.x) v.x = 0.0;
      if (vUv.y < uCell.y * 2.0) v = vec2(v.x * 0.5, max(v.y, 0.0));
      gl_FragColor = vec4(v, 0.0, 1.0);
    }`,
  spread: `void main() { float d = vel(vUv + vec2(uCell.x, 0.0)).x - vel(vUv - vec2(uCell.x, 0.0)).x + vel(vUv + vec2(0.0, uCell.y)).y - vel(vUv - vec2(0.0, uCell.y)).y; gl_FragColor = vec4(0.5 * d, 0.0, 0.0, 1.0); }`,
  press: `void main() { float p = texture2D(uPre, vUv + vec2(uCell.x, 0.0)).x + texture2D(uPre, abs(vUv - vec2(uCell.x, 0.0))).x + texture2D(uPre, vUv + vec2(0.0, uCell.y)).x + texture2D(uPre, vUv - vec2(0.0, uCell.y)).x;
      if (vUv.y > 1.0 - uCell.y * 1.5 || vUv.x > 1.0 - uCell.x * 1.5) p = 0.0; // open air
      gl_FragColor = vec4((p - texture2D(uAux, vUv).x) * 0.25, 0.0, 0.0, 1.0); }`,
  hold: `void main() { vec2 g = vec2(texture2D(uPre, vUv + vec2(uCell.x, 0.0)).x - texture2D(uPre, abs(vUv - vec2(uCell.x, 0.0))).x, texture2D(uPre, vUv + vec2(0.0, uCell.y)).x - texture2D(uPre, vUv - vec2(0.0, uCell.y)).x);
      vec2 v = vel(vUv) - 0.5 * g; if (vUv.x < uCell.x) v.x = 0.0; gl_FragColor = vec4(v, 0.0, 1.0); }`,
  // the gas itself: two sheets of it (r, g: how much unburnt gas), and its heat (b)
  burn: `uniform vec2 uFine;
    vec4 at(vec2 uv) { return texture2D(uGas, vec2(abs(uv.x), uv.y)); }
    vec4 crisp(vec2 uv) { // read between the points without smearing
      vec2 p = uv / uFine - 0.5, f = fract(p), c = (floor(p) + 0.5) * uFine;
      vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w = w1 + w2;
      vec2 t0 = c - uFine, t1 = c + uFine * w2 / w, t3 = c + 2.0 * uFine;
      vec4 s = at(vec2(t1.x, t0.y)) * w.x * w0.y + at(vec2(t0.x, t1.y)) * w0.x * w.y + at(t1) * w.x * w.y + at(vec2(t3.x, t1.y)) * w3.x * w.y + at(vec2(t1.x, t3.y)) * w.x * w3.y;
      return max(s / (w.x * w0.y + w0.x * w.y + w.x * w.y + w3.x * w.y + w.x * w3.y), 0.0);
    }
    void main() {
      vec2 q = vUv * BOX, uv = vUv - uDt * vel(vUv) / BOX;
      vec4 g = crisp(uv), s = shape(q);
      float len = length(q);
      // it burns away, faster where it is thin and well mixed with air, and cools
      g.rg -= uDt * (0.24 + 0.55 * (1.0 - g.rg) + 2.6 * smoothstep(0.30, 0.66, q.y) + 1.4 * smoothstep(0.40, 0.72, q.x)) * (0.45 + 1.1 * ns(q * vec2(34.0, 17.0) + vec2(5.0, -uClock * 8.0))) * step(0.0001, g.rg);
      float sheet = max(exp(-pow((g.r - 0.36) / 0.2, 2.0)), exp(-pow((g.g - 0.36) / 0.2, 2.0)));
      g.b += uDt * (3.4 * sheet * step(0.03, max(g.r, g.g)) - g.b * (0.75 + 0.8 * g.b));
      // new gas: off the crown of the bush, and off the inner part of each tongue, in lumps and strands
      vec2 lump = vec2(ns(q * vec2(24.0, 13.0) + vec2(0.0, -uClock * 2.6)), ns(q * vec2(21.0, 12.0) + vec2(50.0, -uClock * 2.1)));
      vec2 fine = vec2(ns(q * vec2(60.0, 30.0) + vec2(9.0, -uClock * 4.5)), ns(q * vec2(52.0, 28.0) + vec2(70.0, -uClock * 3.9)));
      vec2 gate = smoothstep(vec2(0.36), vec2(0.72), lump * 0.68 + fine * 0.32);
      float crown = exp(-pow((q.x - 0.0) / 0.13, 2.0)) * smoothstep(0.05, 0.09, q.y) * smoothstep(0.23, 0.12, q.y) * uLow;
      float vein = s.x * smoothstep(0.78, 0.2, s.y) * smoothstep(0.07, 0.15, len);
      float eye = 0.0; for (int i = 0; i < 2; i++) { vec2 d = q - uEye2[i].xy; eye += exp(-dot(d, d) / (uEye2[i].z * uEye2[i].z * 0.55)); }
      float let_ = (crown * 0.8 + vein * 1.15) * (0.5 + 2.8 * uPuff);
      g.rg += uDt * 5.5 * let_ * gate * (1.0 - clamp(eye, 0.0, 1.0));
      g.rg *= 1.0 - clamp(uDt * 9.0 * eye, 0.0, 0.6);
      g.b = max(g.b, 0.45 * let_ * max(gate.x, gate.y) * step(0.02, max(g.r, g.g)));
      float edge = smoothstep(0.0, 0.03, 1.0 - vUv.x) * smoothstep(0.0, 0.03, 1.0 - vUv.y) * smoothstep(0.0, 0.02, vUv.y);
      gl_FragColor = vec4(clamp(g.rg, 0.0, 1.0), clamp(g.b, 0.0, 2.0), 1.0) * edge;
    }`,
};

export function createFire(THREE, own) {
  const target = (w, h) => { const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); return t; };
  let v0 = target(VW, VH), v1 = target(VW, VH), p0 = target(VW, VH), p1 = target(VW, VH), g0 = target(DW, DH), g1 = target(DW, DH);
  const aux = target(VW, VH);
  const U = {
    uVel: { value: null }, uGas: { value: null }, uPre: { value: null }, uAux: { value: null },
    uCell: { value: new THREE.Vector2(1 / VW, 1 / VH) }, uFine: { value: new THREE.Vector2(1 / DW, 1 / DH) },
    uDt: { value: 0 }, uClock: { value: 0 }, uPuff: { value: 0 }, uStand: { value: 0 }, uLow: { value: 1 },
    uLobe: own.uLobe, uEye2: own.uEye2, uCh: own.uCh, uBurst: own.uBurst,
  };
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  quad.frustumCulled = false;
  scene.add(quad);
  const mat = {};
  for (const k in PASS) mat[k] = new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: HEAD + PASS[k] });
  const run = (r, name, to) => { quad.material = mat[name]; r.setRenderTarget(to); r.render(scene, cam); };
  return {
    get gas() { return g0.texture; },
    step(r, dt, puff, stand, low) {
      U.uDt.value = dt;
      U.uClock.value += dt;
      U.uPuff.value = puff;
      U.uStand.value = stand;
      U.uLow.value = low;
      U.uGas.value = g0.texture;
      U.uVel.value = v0.texture;
      run(r, "drift", v1); [v0, v1] = [v1, v0]; U.uVel.value = v0.texture;
      run(r, "curl", aux); U.uAux.value = aux.texture;
      run(r, "push", v1); [v0, v1] = [v1, v0]; U.uVel.value = v0.texture;
      run(r, "spread", aux);
      for (let i = 0; i < PRESS; i += 1) { U.uPre.value = p0.texture; run(r, "press", p1); [p0, p1] = [p1, p0]; }
      U.uPre.value = p0.texture;
      run(r, "hold", v1); [v0, v1] = [v1, v0]; U.uVel.value = v0.texture;
      run(r, "burn", g1); [g0, g1] = [g1, g0];
    },
  };
}
