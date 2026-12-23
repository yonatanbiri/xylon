// Planets passing by on a flight through space, and the fine, still stars behind them (Three.js passed in).
//
// createPlanets: one planet at a time comes up out of the distance beside the flight line, grows as it
// nears and slides past the edge of the screen, lit by a far sun (a day side, a night side, an atmosphere
// glowing on its rim). Five kinds, each drawn on the GPU from noise: a banded gas giant (sometimes with
// rings), a rust-red desert world, an ocean world under clouds, a pale blue ice giant, a cratered grey moon.
// The look calls launch() on a phrase boundary and update() each frame with how far it has flown.
//
// createStars: a few thousand fine stars on a far sphere, of different warmths and brightness, steady (no
// twinkle), so the black reads as deep space.

const NOISE = /* glsl */ `
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n3(p); p = p * 2.02 + 7.3; a *= 0.5; } return s; }`;

const PLANET_VS = /* glsl */ `
varying vec3 vP;
varying vec3 vN;
varying vec3 vW;
void main() {
  vP = position;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const PLANET_FS = /* glsl */ `
uniform float uKind, uSeed, uSpin, uFade;
uniform vec3 uSun, uA, uB, uC, uAtmo;
varying vec3 vP;
varying vec3 vN;
varying vec3 vW;
${NOISE}
void main() {
  vec3 p = normalize(vP);
  float cs = cos(uSpin), sn = sin(uSpin);
  p = vec3(cs * p.x + sn * p.z, p.y, -sn * p.x + cs * p.z);
  vec3 s = p + uSeed;
  vec3 col;
  if (uKind < 0.5) {
    // gas giant: bands bent by storms
    float t = fbm(s * 3.0);
    float b = 0.5 + 0.5 * sin((p.y + (t - 0.5) * 0.25) * 20.0 + uSeed * 3.0);
    float b2 = 0.5 + 0.5 * sin((p.y + (t - 0.5) * 0.4) * 52.0);
    col = mix(uA, uB, b);
    col = mix(col, uC, b2 * 0.3);
    float spot = exp(-pow(length(vec2((atan(p.z, p.x) - 1.0) * 1.6, (p.y + 0.25) * 6.0)), 2.0));
    col = mix(col, uC * 0.8, spot * 0.8);
  } else if (uKind < 1.5) {
    // desert world: dunes, dark plains, pale poles
    float n = fbm(s * 3.5);
    col = mix(uA, uB, smoothstep(0.38, 0.66, n)) * (0.75 + 0.5 * fbm(s * 14.0));
    col = mix(col, vec3(0.95, 0.92, 0.9), smoothstep(0.82, 0.92, abs(p.y)));
  } else if (uKind < 2.5) {
    // ocean world: seas, land, clouds drifting over
    float land = smoothstep(0.5, 0.54, fbm(s * 2.6));
    col = mix(uA, uB * (0.7 + 0.5 * fbm(s * 9.0)), land);
    float cl = smoothstep(0.48, 0.72, fbm(s * 4.0 + vec3(uSpin * 0.4, 0.0, 0.0)));
    col = mix(col, vec3(1.0), cl * 0.85);
  } else if (uKind < 3.5) {
    // ice giant: faint bands
    float b = 0.5 + 0.5 * sin((p.y + (fbm(s * 2.0) - 0.5) * 0.12) * 11.0);
    col = mix(uA, uB, b * 0.45);
  } else {
    // moon: grey, mottled, cratered
    float n = fbm(s * 4.0);
    col = mix(uA, uB, n);
    vec3 c = s * 6.0;
    vec3 ci = floor(c);
    float cr = 0.0;
    for (int k = 0; k < 2; k++) {
      vec3 o = vec3(h3(ci + float(k)), h3(ci + 3.1 + float(k)), h3(ci + 7.7 + float(k)));
      float d = length(fract(c) - o);
      cr += smoothstep(0.32, 0.26, d) * 0.25 - smoothstep(0.26, 0.2, d) * 0.4;
    }
    col *= 0.9 + cr;
  }
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float ndl = dot(N, uSun);
  float day = smoothstep(-0.08, 0.35, ndl);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 c = col * (0.025 + 1.15 * day * max(ndl, 0.0) + 0.25 * day) + uAtmo * rim * (0.15 + 0.85 * smoothstep(-0.35, 0.5, ndl));
  gl_FragColor = vec4(c * uFade, 1.0);
}`;

const RING_FS = /* glsl */ `
uniform float uSeed, uFade;
uniform vec3 uA;
varying vec3 vP;
varying vec3 vN;
varying vec3 vW;
float h1(float x) { return fract(sin(x * 91.3) * 43758.5); }
void main() {
  float r = length(vP.xy);
  float u = (r - 1.45) / 0.9;
  if (u < 0.0 || u > 1.0) discard;
  float b = 0.35 + 0.65 * h1(floor(u * 40.0) + uSeed) * (0.6 + 0.4 * sin(u * 60.0));
  float gap = smoothstep(0.02, 0.0, abs(u - 0.62));
  float a = b * (1.0 - gap) * smoothstep(0.0, 0.05, u) * smoothstep(1.0, 0.9, u);
  gl_FragColor = vec4(uA * a * 0.9 * uFade, 1.0);
}`;

const KINDS = [
  { kind: 0, a: [0.78, 0.6, 0.42], b: [0.95, 0.86, 0.7], c: [0.7, 0.36, 0.2], atmo: [0.9, 0.75, 0.55], rings: true },
  { kind: 0, a: [0.55, 0.45, 0.62], b: [0.85, 0.78, 0.9], c: [0.45, 0.3, 0.6], atmo: [0.7, 0.6, 1.0], rings: false },
  { kind: 1, a: [0.62, 0.25, 0.12], b: [0.9, 0.55, 0.32], c: [0, 0, 0], atmo: [1.0, 0.55, 0.4], rings: false },
  { kind: 2, a: [0.03, 0.12, 0.35], b: [0.25, 0.42, 0.18], c: [0, 0, 0], atmo: [0.35, 0.6, 1.0], rings: false },
  { kind: 3, a: [0.35, 0.62, 0.85], b: [0.75, 0.9, 0.98], c: [0, 0, 0], atmo: [0.5, 0.8, 1.0], rings: true },
  { kind: 4, a: [0.35, 0.34, 0.33], b: [0.72, 0.7, 0.68], c: [0, 0, 0], atmo: [0.2, 0.2, 0.22], rings: false },
];

export function createPlanets(THREE) {
  const group = new THREE.Group();
  const sun = new THREE.Vector3(-0.6, 0.45, 0.65).normalize();
  const U = {
    uKind: { value: 0 }, uSeed: { value: 0 }, uSpin: { value: 0 }, uFade: { value: 0 }, uSun: { value: sun },
    uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() }, uAtmo: { value: new THREE.Color() },
  };
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({ vertexShader: PLANET_VS, fragmentShader: PLANET_FS, uniforms: U, toneMapped: false }));
  planet.frustumCulled = false;
  const RU = { uSeed: U.uSeed, uFade: U.uFade, uA: { value: new THREE.Color() } };
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.45, 2.35, 160, 1), new THREE.ShaderMaterial({ vertexShader: PLANET_VS, fragmentShader: RING_FS, uniforms: RU, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  ring.frustumCulled = false;
  planet.add(ring);
  group.add(planet);
  group.visible = false;
  let bag = [];
  const st = { z: -999, x: 0, y: 0, size: 1, active: false, spin: 0, spinV: 0.05 };
  const FAR = -90;
  const NEAR = 12;
  return {
    group,
    get active() {
      return st.active;
    },
    // a new planet comes up out of the distance, off to one side of the flight line
    launch(k) {
      if (!bag.length) bag = KINDS.map((_, i) => i).sort(() => Math.random() - 0.5);
      const K = KINDS[k ?? bag.pop()];
      U.uKind.value = K.kind;
      U.uSeed.value = Math.random() * 50;
      U.uA.value.setRGB(...K.a);
      U.uB.value.setRGB(...K.b);
      U.uC.value.setRGB(...K.c);
      U.uAtmo.value.setRGB(...K.atmo);
      RU.uA.value.setRGB(...K.b);
      ring.visible = K.rings;
      ring.rotation.set(1.2 + Math.random() * 0.25, 0.2 * (Math.random() - 0.5), Math.random());
      st.size = K.kind === 4 ? 1.4 + Math.random() * 1.2 : 2.2 + Math.random() * 3.2;
      const a = Math.random() * Math.PI * 2;
      const r = st.size * 1.25 + 3.5 + Math.random() * 3;
      st.x = Math.cos(a) * r;
      st.y = Math.sin(a) * r * 0.75;
      st.z = FAR;
      st.spinV = (0.03 + Math.random() * 0.05) * (Math.random() < 0.5 ? -1 : 1);
      // the far sun stands behind the camera, a little to the flight line's side of the planet, so the
      // face turned to us is lit and the night side falls away on its outer edge
      sun.set(-Math.cos(a) * 0.55, -Math.sin(a) * 0.4 + 0.25, 0.8).normalize();
      st.active = true;
      group.visible = true;
    },
    // dz: how far it came this frame (the flight)
    update(dz, sec) {
      if (!st.active) return;
      st.z += dz;
      st.spin += st.spinV * sec;
      U.uSpin.value = st.spin;
      planet.position.set(st.x, st.y, st.z);
      planet.scale.setScalar(st.size);
      U.uFade.value = Math.min(1, (st.z - FAR) / 25);
      if (st.z > NEAR) {
        st.active = false;
        group.visible = false;
      }
    },
  };
}

const STAR_VS = /* glsl */ `
attribute vec3 aStar; // size, brightness, warmth
uniform float uPx;
uniform float uBright;
varying vec3 vC;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aStar.x * uPx;
  vec3 cool = vec3(0.75, 0.85, 1.0), warm = vec3(1.0, 0.85, 0.65);
  vC = mix(cool, warm, aStar.z) * aStar.y * uBright;
}`;
const STAR_FS = /* glsl */ `
varying vec3 vC;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = dot(q, q);
  if (r > 1.0) discard;
  gl_FragColor = vec4(vC * (1.0 - r) * (1.0 - r), 1.0);
}`;

export function createStars(THREE, { count = 3500, radius = 28 } = {}) {
  const pos = new Float32Array(count * 3);
  const att = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    // a band thicker along one great circle, like the plane of a galaxy
    let v;
    do v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
    while (v.lengthSq() > 1 || v.lengthSq() < 0.01);
    v.normalize();
    if (Math.random() < 0.45) {
      v.y *= 0.18;
      v.normalize();
    }
    v.applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.5).multiplyScalar(radius);
    pos.set([v.x, v.y, v.z], i * 3);
    const b = Math.pow(Math.random(), 3);
    att.set([1.2 + b * 2.2, 0.25 + b * 0.9, Math.random()], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aStar", new THREE.BufferAttribute(att, 3));
  const u = { uPx: { value: 1 }, uBright: { value: 1 } };
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: STAR_VS, fragmentShader: STAR_FS, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  pts.renderOrder = -9;
  pts.frustumCulled = false;
  return { points: pts, u };
}
