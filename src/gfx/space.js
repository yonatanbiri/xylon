// Deep space and light rays for the 3D looks (Three.js passed in, so nothing loads it twice).
//
// createSpace: what you travel through. A nebula on a far sphere (soft gas in two inks of the track and
// dark dust lanes, drifting as you move) and fine dust streaming toward the camera in depth, so the scene
// moves forward through space. No twinkle and no bright points: the dust is fine and dim, and it fades in
// far away and out before it reaches the lens.
//
// createRays: thin rays of light shot from a core outward. Each one is a ribbon a pixel or two wide,
// facing the camera, its head bright and its tail fading; it flies out and dies in about half a second.
// Rays are fired in bursts (spawn), in object space, so they turn with the object they come out of.

// the nebula is soft, so it is worked out per vertex of a dense sphere (a few thousand points, not millions
// of pixels) and blended across each triangle
const NEB_NOISE = /* glsl */ `
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * noise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 4.1);
    a *= 0.5;
  }
  return s;
}`;

const NEB_VS = /* glsl */ `
uniform vec3 uInkA;
uniform vec3 uInkB;
uniform vec3 uDrift;
uniform float uBright;
varying vec3 vCol;
${NEB_NOISE}
void main() {
  vec3 d = normalize(position);
  vec3 p = d * 2.4 + uDrift;
  // the gas: two inks in broad soft clouds and finer wisps; dust lanes cut darker channels through them
  float warp = fbm(p * 0.8);
  float gas = fbm(p + warp * 1.6);
  float lanes = smoothstep(0.45, 0.6, fbm(p * 2.6 - warp));
  float cloud = pow(smoothstep(0.42, 0.82, gas), 1.6);
  float wisp = pow(smoothstep(0.55, 0.75, fbm(p * 3.1 + warp * 2.0)), 2.0);
  vec3 col = mix(uInkA, uInkB, smoothstep(0.3, 0.7, warp));
  col *= (cloud + wisp * 0.5 * cloud) * (1.0 - 0.8 * lanes);
  // a faint glow behind the object, so it floats in front of something
  float behind = pow(max(0.0, -d.z), 6.0);
  col += mix(uInkA, uInkB, 0.5) * behind * 0.35;
  vCol = col * uBright;
  vec4 q = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = q.xyww; // always at the far plane
}`;

const NEB_FS = /* glsl */ `
varying vec3 vCol;
void main() {
  gl_FragColor = vec4(vCol, 1.0);
}`;

const DUST_VS = /* glsl */ `
attribute vec4 aDust; // size, shade, hue mix, seed
uniform float uTravel;
uniform float uSpan;
uniform float uNear;
uniform float uPx;
uniform float uStretch;
varying float vA;
varying float vMix;
void main() {
  vec3 p = position;
  p.z = mod(p.z + uTravel, uSpan) - (uSpan - uNear);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float depth = uNear - p.z;                              // 0 at the front of the field, uSpan at its back
  float fadeFar = 1.0 - smoothstep(uSpan * 0.55, uSpan, depth);
  float fadeNear = 1.0 - smoothstep(uNear - 3.0, uNear - 0.2, p.z); // gone before it reaches the lens
  vA = aDust.y * fadeFar * fadeNear;
  vMix = aDust.z;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = max(1.0, aDust.x * uPx / -mv.z) * (1.0 + uStretch);
}`;

const DUST_FS = /* glsl */ `
uniform vec3 uInkA;
uniform vec3 uInkB;
uniform float uBright;
varying float vA;
varying float vMix;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = dot(q, q);
  if (r > 1.0) discard;
  float a = (1.0 - r) * (1.0 - r) * vA * uBright;
  vec3 c = mix(vec3(0.85), mix(uInkA, uInkB, vMix) * 1.6, 0.55);
  gl_FragColor = vec4(c * a, 1.0);
}`;

export function createSpace(THREE, { dust = 1600, span = 26, near = 4 } = {}) {
  const group = new THREE.Group();
  const inkA = new THREE.Color(0x3a1e8c);
  const inkB = new THREE.Color(0x0c6a7a);
  const neb = new THREE.Mesh(
    new THREE.SphereGeometry(30, 256, 128),
    new THREE.ShaderMaterial({
      vertexShader: NEB_VS,
      fragmentShader: NEB_FS,
      side: THREE.BackSide,
      depthWrite: false,
      toneMapped: false,
      uniforms: { uInkA: { value: inkA }, uInkB: { value: inkB }, uDrift: { value: new THREE.Vector3() }, uBright: { value: 0.3 } },
    })
  );
  neb.renderOrder = -10;
  neb.frustumCulled = false;
  group.add(neb);

  // dust in a tube round the view axis (none straight down the middle, where the object is)
  const pos = new Float32Array(dust * 3);
  const att = new Float32Array(dust * 4);
  for (let i = 0; i < dust; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const r = 1.2 + Math.pow(Math.random(), 0.7) * 9;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = Math.sin(a) * r;
    pos[i * 3 + 2] = Math.random() * span;
    att[i * 4] = 0.5 + Math.pow(Math.random(), 3) * 2.2;
    att[i * 4 + 1] = 0.25 + Math.random() * 0.75;
    att[i * 4 + 2] = Math.random();
    att[i * 4 + 3] = Math.random();
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  dg.setAttribute("aDust", new THREE.BufferAttribute(att, 4));
  const du = { uTravel: { value: 0 }, uSpan: { value: span }, uNear: { value: near }, uPx: { value: 3 }, uStretch: { value: 0 }, uInkA: { value: inkA }, uInkB: { value: inkB }, uBright: { value: 0.6 } };
  const dustMesh = new THREE.Points(dg, new THREE.ShaderMaterial({ vertexShader: DUST_VS, fragmentShader: DUST_FS, uniforms: du, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  dustMesh.renderOrder = -5;
  dustMesh.frustumCulled = false;
  group.add(dustMesh);

  return {
    group,
    nebula: neb,
    inkA,
    inkB,
    // travel: distance flown (only grows); px: device pixels per unit at distance 1; bright: 0..1
    update({ travel, px, bright, nebula, stretch = 0 }) {
      du.uTravel.value = travel % span;
      du.uPx.value = px;
      du.uBright.value = bright;
      du.uStretch.value = stretch;
      neb.material.uniforms.uDrift.value.set(travel * 0.004, travel * 0.0025, -travel * 0.012);
      neb.material.uniforms.uBright.value = nebula;
    },
  };
}

const RAY_VS = /* glsl */ `
attribute vec3 aDir;
attribute vec4 aRay;    // birth time, speed, length, strength
attribute vec2 aCorner; // 0 tail / 1 head, side -1 / 1
attribute float aHue;   // ink mix
uniform float uTime;
uniform float uR0;
uniform float uWidth;   // device px
uniform vec2 uView;     // drawing buffer px
uniform float uDecay;
varying float vA;
varying float vSide;
varying float vAlong;
varying float vHue;
void main() {
  float age = uTime - aRay.x;
  float head = uR0 + aRay.y * age;
  float tail = max(uR0, head - aRay.z);
  vec4 ch = projectionMatrix * modelViewMatrix * vec4(aDir * head, 1.0);
  vec4 ct = projectionMatrix * modelViewMatrix * vec4(aDir * tail, 1.0);
  vec2 sh = ch.xy / ch.w * uView * 0.5;
  vec2 st = ct.xy / ct.w * uView * 0.5;
  vec2 d = sh - st;
  float l = length(d);
  d = l > 1e-3 ? d / l : vec2(1.0, 0.0);
  vec2 perp = vec2(-d.y, d.x);
  vec4 c = aCorner.x > 0.5 ? ch : ct;
  float alive = age >= 0.0 ? exp(-age * uDecay) * aRay.w : 0.0;
  float w = alive > 0.003 ? uWidth * (aCorner.x > 0.5 ? 1.0 : 0.55) : 0.0;
  float hwid = w * 2.5 + 1.0;                             // the core and a soft glow round it
  c.xy += perp * aCorner.y * hwid / (uView * 0.5) * c.w;
  gl_Position = c;
  vA = alive;
  vSide = aCorner.y * hwid / max(w * 0.5, 1e-3);          // in units of the core's half width
  vAlong = aCorner.x;
  vHue = aHue;
}`;

const RAY_FS = /* glsl */ `
uniform vec3 uInkA;
uniform vec3 uInkB;
uniform float uGain;
varying float vA;
varying float vSide;
varying float vAlong;
varying float vHue;
void main() {
  float x = abs(vSide);
  float core = clamp(1.5 - x, 0.0, 1.0);                  // the thin core, crisp to a pixel
  float halo = exp(-x * 0.9) * 0.22;                      // a soft glow in the ink round it
  float along = pow(vAlong, 1.6);
  vec3 ink = mix(uInkA, uInkB, vHue);
  vec3 hot = mix(ink * 1.3, vec3(1.0), 0.45 + 0.4 * pow(vAlong, 4.0));
  vec3 c = (hot * core + ink * 1.6 * halo) * vA * along * uGain;
  gl_FragColor = vec4(c, 1.0);
}`;

export function createRays(THREE, max = 384) {
  const v = max * 4;
  const dir = new Float32Array(v * 3);
  const ray = new Float32Array(v * 4).fill(-99);
  const corner = new Float32Array(v * 2);
  const hue = new Float32Array(v);
  const index = [];
  for (let i = 0; i < max; i += 1) {
    const b = i * 4;
    [
      [0, -1],
      [0, 1],
      [1, -1],
      [1, 1],
    ].forEach((c, k) => {
      corner[(b + k) * 2] = c[0];
      corner[(b + k) * 2 + 1] = c[1];
    });
    index.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  const aDir = new THREE.BufferAttribute(dir, 3).setUsage(THREE.DynamicDrawUsage);
  const aRay = new THREE.BufferAttribute(ray, 4).setUsage(THREE.DynamicDrawUsage);
  const aHue = new THREE.BufferAttribute(hue, 1).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(v * 3), 3));
  g.setAttribute("aDir", aDir);
  g.setAttribute("aRay", aRay);
  g.setAttribute("aCorner", new THREE.BufferAttribute(corner, 2));
  g.setAttribute("aHue", aHue);
  g.setIndex(index);
  const inkA = new THREE.Color(0x7cffe0);
  const inkB = new THREE.Color(0xb06cff);
  const u = { uTime: { value: 0 }, uR0: { value: 0.04 }, uWidth: { value: 2 }, uView: { value: new THREE.Vector2(1, 1) }, uDecay: { value: 5 }, uInkA: { value: inkA }, uInkB: { value: inkB }, uGain: { value: 1 } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: RAY_VS, fragmentShader: RAY_FS, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  let next = 0;
  let time = 0;
  const tmp = new THREE.Vector3();
  function put(d, speed, len, strength, mix) {
    const b = next * 4;
    for (let k = 0; k < 4; k += 1) {
      dir[(b + k) * 3] = d.x;
      dir[(b + k) * 3 + 1] = d.y;
      dir[(b + k) * 3 + 2] = d.z;
      ray[(b + k) * 4] = time;
      ray[(b + k) * 4 + 1] = speed;
      ray[(b + k) * 4 + 2] = len;
      ray[(b + k) * 4 + 3] = strength;
      hue[b + k] = mix;
    }
    next = (next + 1) % max;
  }
  const randDir = (out) => {
    const z = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const s = Math.sqrt(1 - z * z);
    return out.set(s * Math.cos(a), s * Math.sin(a), z);
  };
  return {
    mesh,
    inkA,
    inkB,
    uniforms: u,
    // a burst: n rays, some gathered into a few jets, the rest scattered; speed and length in object units
    spawn(n, { speed = 6, length = 0.9, strength = 1, jets = 3, spread = 0.28 } = {}) {
      const axes = [];
      for (let j = 0; j < jets; j += 1) axes.push(randDir(new THREE.Vector3()));
      for (let i = 0; i < n; i += 1) {
        const d = randDir(tmp);
        if (axes.length && Math.random() < 0.6) d.multiplyScalar(spread).add(axes[i % axes.length]).normalize();
        put(d, speed * (0.75 + Math.random() * 0.5), length * (0.6 + Math.random() * 0.8), strength * (0.55 + Math.random() * 0.45), Math.random());
      }
      aDir.needsUpdate = true;
      aRay.needsUpdate = true;
      aHue.needsUpdate = true;
    },
    update(sec, view) {
      time += sec;
      u.uTime.value = time;
      u.uView.value.set(view.w, view.h);
    },
  };
}
