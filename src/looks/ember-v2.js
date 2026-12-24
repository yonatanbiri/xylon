// Ember V2 (draft): one huge field of tiny voxels, a pin screen in the Electric Universe colours. Nothing
// stands on it: everything is the field. Ember's forms (ring = kick and bass, spiral = the lead, ribbon =
// the pads, burst = the hats) rise out of it as relief and morph into one another as the music moves; now
// and then a pagan object, from a library of antiquities and idols, presses up out of the same surface and
// sinks back. Kicks send rings out across the whole field, the bass rolls swells over it, every distance
// listens to its band, the hats glint. The camera hovers right above, and some phrases drops to a low angle.
import { threeStage, createBeat, spring, freeScene } from "../gfx/three-stage.js";
import { createAccents } from "../core/accents.js";
import { createFlavour } from "../gfx/flavour.js";
import { driveLook } from "../core/drive.js";
import { createAtlas, COUNT, NAMES } from "./pagan/reliefs.js";
import { ORDER } from "./pagan/order.js";
import { clipProgress } from "../core/clips.js";

// the Electric Universe clip: One Love opens on its sleeve's world, drawn here from scratch (no picture):
// a red glowing disc with a dark swirling X in it, rippled as if seen through moving glass, on a mottled
// violet-blue field with black splotches. It breathes with the kick, its X turning on the beat; from about
// four seconds in it melts away from the edges inward, a burning edge running ahead of the melt, and the
// disc goes last, into Ember's own red figure on its blue field
const SLEEVE_FS = /* glsl */ `
varying vec2 vUv;
uniform vec2 uAspect;
uniform float uP, uT, uKick, uTurn;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.02 + 7.1; a *= 0.5; } return s; }
void main() {
  vec2 q = (vUv - 0.5) * uAspect * 2.0; // units of half the shorter side
  float r = length(q);
  // the field: violet-blue, mottled lighter, black splotches drifting slowly
  vec2 fq = q * 1.6 + vec2(uT * 0.03, -uT * 0.02);
  float m = fbm(fq);
  vec3 col = mix(vec3(0.16, 0.12, 0.55), vec3(0.42, 0.36, 0.95), smoothstep(0.35, 0.75, m));
  float spl = smoothstep(0.6, 0.66, fbm(q * 3.2 + 11.0 + vec2(0.0, uT * 0.015))) + smoothstep(0.72, 0.76, fbm(q * 9.0 + 3.0)) * 0.8;
  col *= 1.0 - clamp(spl, 0.0, 1.0) * 0.92;
  // the black band across the bottom with its jagged edge, and a darker top
  float jag = (fbm(vec2(q.x * 6.0, 1.0)) - 0.5) * 0.18;
  col *= smoothstep(-0.86 + jag, -0.8 + jag, q.y) * 0.85 + 0.15;
  col *= 0.75 + 0.25 * smoothstep(1.0, 0.6, q.y);
  // the disc: glowing red, a darker rim ring and a lit inner edge, breathing on the kick
  float R = 0.64 * (1.0 + 0.025 * uKick);
  float disc = smoothstep(R + 0.006, R - 0.006, r);
  vec3 red = vec3(1.0, 0.07, 0.04) * (0.85 + 0.25 * uKick);
  red *= 0.72 + 0.28 * smoothstep(R, R * 0.2, r);
  red = mix(red, red * 0.45, smoothstep(R * 0.9, R * 0.97, r) * smoothstep(R, R * 0.97, r));
  // the X: four curled arms, twisting toward the rim, turning on the beat; rippled sideways like moving glass
  // seen through moving glass: every row of the disc is pushed sideways a little, rippling
  vec2 g = q + vec2(sin(q.y * 46.0 + uT * 2.0) * 0.018 + (fbm(vec2(q.y * 18.0, uT * 0.4)) - 0.5) * 0.05, 0.0);
  float gr = length(g);
  float th = atan(g.y, g.x) + uTurn - 1.3 * gr * gr;
  float arm = smoothstep(0.62, 0.18, abs(sin(2.0 * th + 0.5 * sin(gr * 8.0)))) * smoothstep(0.08, 0.22, gr) * smoothstep(R * 0.97, R * 0.72, gr);
  // each arm curls back into a hook near the rim
  float hook = smoothstep(0.6, 0.25, abs(sin(2.0 * th - 1.35))) * smoothstep(R * 0.5, R * 0.66, gr) * smoothstep(R * 0.93, R * 0.8, gr);
  float rows = 0.6 + 0.4 * (sin(g.y * 150.0) * 0.5 + 0.5);
  float x = clamp(arm + hook * 0.85, 0.0, 1.0) * rows;
  red *= 0.86 + 0.14 * (sin(g.y * 150.0 + 1.0) * 0.5 + 0.5);
  red = mix(red, vec3(0.32, 0.0, 0.03), x * 0.88);
  col = mix(col, red, disc);
  // its glow bleeding into the blue
  col += vec3(0.9, 0.05, 0.15) * exp(-max(0.0, r - R) * 9.0) * (1.0 - disc) * (0.35 + 0.3 * uKick);
  // the melt: away from the edges inward (fbm-ragged), a burning edge ahead of it, the disc last
  float n = r * 0.62 + fbm(q * 2.5 + 40.0) * 0.38 + disc * 0.12;
  float t = mix(1.25, -0.08, clamp((uP - 0.16) / 0.8, 0.0, 1.0));
  float alpha = smoothstep(t + 0.05, t - 0.05, n);
  float edge = exp(-abs(n - t) * 38.0) * step(0.18, uP);
  col += vec3(1.0, 0.25, 0.08) * edge * 0.8;
  gl_FragColor = vec4(col * max(alpha, edge), max(alpha, edge * 0.8));
}`;

// the figures in the order that morphs most cleanly (worked out in advance, pagan/order.js); any figure
// not in it joins at the end
const SEQ = (() => {
  const seq = ORDER.map((name) => NAMES.indexOf(name)).filter((i) => i >= 0);
  for (let i = 0; i < COUNT; i += 1) if (!seq.includes(i)) seq.push(i);
  return seq;
})();

// the figures' atlas, kept for the visit: the first time Ember opens it draws a figure a frame (each a few
// milliseconds) instead of all at once, so opening it never stalls the picture
let ATLAS = null;

const FIELD = 450; // pins a side (V2: finer than before, each ending in a point)
const GRID = 0.015; // the pin pitch: the field still reaches ~3.4 each way
const RIPS = 6;

// the field's height is worked out once per pin per frame into a texture (one texel a pin), so each
// pin's eight faces only read it: that is what lets the field be this fine
const HEIGHT_FS = /* glsl */ `
uniform sampler2D uAtlas;
uniform float uCols, uObjA, uObjB, uObjMix, uObjOn, uObjSize, uObjH, uObjTurn;
uniform vec4 uW;
uniform float uT, uScale, uGrid, uBass, uPop, uHats, uFormH, uSpin, uFar;
uniform vec4 uRip[${RIPS}];
uniform float uBands[24];
const float TAU = 6.2831853;
float bandAt(float t) {
  float x = clamp(t, 0.0, 1.0) * 23.0;
  int i = int(min(22.0, floor(x)));
  return mix(uBands[i], uBands[i + 1], x - float(i));
}
// a figure's height (x) and its outline's signed distance in atlas pixels (y, negative inside)
vec2 relief(float idx, vec2 lc) {
  if (lc.x < 0.0 || lc.y < 0.0 || lc.x > 1.0 || lc.y > 1.0) return vec2(0.0, 40.0);
  vec2 cell = vec2(mod(idx, uCols), floor(idx / uCols));
  vec4 t = texture2D(uAtlas, (cell + clamp(lc, 0.003, 0.997)) / uCols);
  return vec2(t.r, (t.g * 255.0 - 128.0) / 3.0);
}
float sq(float x) { return x * x; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 aCell = gl_FragCoord.xy - 0.5 - ${((FIELD - 1) / 2).toFixed(1)};
  vec2 q = aCell * uGrid;
  float R = length(q);
  // Ember's forms as relief, in the field's own polar frame (turning slowly)
  vec2 f = q / max(uScale, 1e-3);
  float r = length(f);
  float th = atan(f.y, f.x) + uSpin;
  float ringR = 0.75 + 0.25 * pow(abs(cos(th * 1.5)), 2.0);
  float hRing = exp(-sq((r - ringR) / 0.08));
  float u = clamp((r - 0.2) / 0.7, 0.0, 1.0);
  float dS = mod(th - u * 9.42478 - uT * 0.4 + 3.14159, TAU) - 3.14159;
  float hSpiral = exp(-sq(dS * r / 0.09)) * step(0.15, r) * step(r, 0.95);
  float ribR = 0.6 + 0.2 * sin(2.0 * th + uT * 0.5);
  float hRibbon = exp(-sq((r - ribR) / 0.07)) * (0.7 + 0.3 * sin(3.0 * th - uT * 0.6));
  float hBurst = pow(max(0.0, cos(th * 5.0)), 18.0) * smoothstep(0.3, 0.45, r) * (1.0 - smoothstep(0.9, 1.15, r));
  vec4 W = uW / max(1e-3, uW.x + uW.y + uW.z + uW.w);
  float forms = hRing * W.x + hSpiral * W.y + hRibbon * W.z + hBurst * W.w;
  forms *= 1.0 + bandAt(r * 0.8) * uPop * 4.0;
  // a pagan object pressing up out of the same surface
  float ct = cos(uObjTurn), st = sin(uObjTurn);
  vec2 lq = vec2(ct * q.x + st * q.y, -st * q.x + ct * q.y) / uObjSize + 0.5;
  // the morph: the outline flows from one figure into the next (their distance fields blend), carrying a
  // low body mid-way so it never breaks apart, while the carved detail changes over in a wave rising from
  // the feet to the crown. At either end it is exactly one figure
  vec2 A = relief(uObjA, lq);
  vec2 B = relief(uObjB, lq);
  float m = uObjMix;
  float inside = smoothstep(0.7, -0.7, mix(A.y, B.y, m));
  float dm = smoothstep(0.0, 1.0, m * 1.6 - lq.y * 0.6);
  float body = 0.16 * (1.0 - abs(2.0 * m - 1.0));
  float obj = inside * max(mix(A.x, B.x, dm), body);
  float h = mix(forms * uFormH, obj * uObjH, uObjOn);
  // the field's own music: kick rings out across it, bass swells rolling over it, each distance its band
  float vib = 0.0;
  for (int i = 0; i < ${RIPS}; i++) {
    float d = (R - uRip[i].x) / 0.22;
    vib += uRip[i].y * exp(-d * d);
  }
  vib += uBass * (0.5 + 0.5 * sin(q.x * 1.1 + uT * 1.3) * sin(q.y * 0.9 - uT * 1.05));
  vib += bandAt(R / 3.4) * 0.08;
  // the focus stays at the centre: the field's own motion calms toward the edges
  vib *= 1.0 - 0.65 * smoothstep(0.9, 2.8, R);
  h += vib;
  // V2: the pins stand at any height, as on a real pin screen (no steps)
  gl_FragColor = vec4(max(0.0, h), vib, 0.0, 1.0);
}`;

// each pin: four sides and a four-faceted point (normal.z = 1 marks a facet of the point, xy its heading)
const VS = /* glsl */ `
attribute vec2 aCell;
uniform sampler2D uH;
uniform float uGrid, uFar, uTip, uPxScale;
uniform vec3 uLight;
varying vec3 vN;
varying float vHeat;
varying vec3 vLocal;
varying float vFade;
varying float vCap;
varying float vDetail;
varying float vLitUp;
void main() {
  vec2 hv = texture2D(uH, (aCell + ${((FIELD - 1) / 2).toFixed(1)} + 0.5) / ${FIELD.toFixed(1)}).xy;
  float h = hv.x + uGrid;
  vec2 q = aCell * uGrid;
  float R = length(q);
  vFade = 1.0 - smoothstep(uFar * 0.55, uFar, R);
  vHeat = clamp(h * 1.15 + hv.y * 1.5, 0.0, 1.0);
  float a = 0.43 * uGrid;
  vec3 n = normal.z > 0.5 ? normalize(vec3(normal.xy * uTip, a)) : normal;
  vN = normalize(normalMatrix * n);
  vCap = step(0.5, normal.z);
  vLocal = position;
  float z = position.z < 0.51 ? (position.z + 0.5) * h : h + (position.z - 0.5) * uTip;
  // a pin too small to draw cleanly closes the gap to its neighbours and blends its faces into one
  // tone (no moire in the far field)
  vec4 mv0 = modelViewMatrix * vec4(q, h, 1.0);
  vDetail = smoothstep(4.0, 9.0, uGrid * uPxScale / max(0.05, -mv0.z));
  vec3 world = vec3(q + position.xy * uGrid * mix(1.0, 0.86, vDetail), z);
  vec4 mv = modelViewMatrix * vec4(world, 1.0);
  vLitUp = max(0.0, dot(normalize(normalMatrix * vec3(0.0, 0.0, 1.0)), normalize(uLight)));
  gl_Position = projectionMatrix * mv;
}`;

const FS = /* glsl */ `
uniform float uGlow, uHot, uColor;
uniform vec3 uLight;
varying vec3 vN;
varying float vHeat;
varying vec3 vLocal;
varying float vFade;
varying float vCap;
varying float vDetail;
varying float vLitUp;
vec3 ember(float h) {
  // the Electric Universe cover: deep ultramarine and violet, heating to its scarlet disc, hot pink-white
  vec3 c = mix(vec3(0.03, 0.01, 0.16), vec3(0.2, 0.1, 0.85), smoothstep(0.0, 0.3, h));
  c = mix(c, vec3(1.0, 0.06, 0.04), smoothstep(0.32, 0.62, h));
  c = mix(c, vec3(1.0, 0.55, 0.5), smoothstep(0.8, 1.0, h));
  return c;
}
void main() {
  vec3 n = normalize(vN);
  float lit = max(0.0, dot(n, normalize(uLight)));
  lit = mix(vLitUp * 0.85, lit, vDetail);
  float tipK = vCap * smoothstep(0.9, 1.5, vLocal.z); // toward the point
  float h = clamp(vHeat + uHot + 0.07 * tipK * vHeat, 0.0, 1.0);
  vec3 c = ember(h);
  float rim;
  if (vCap < 0.5) {
    vec3 e = abs(vLocal) * 2.0;
    float edge = max(max(min(e.x, e.y), min(e.y, e.z)), min(e.x, e.z));
    rim = 1.0 - smoothstep(0.86, 0.95, edge);
  } else {
    // the point's four ridges (where |x| = |y|) catch the light: the pins read as sharp
    float rd = abs(abs(vLocal.x) - abs(vLocal.y)) / max(0.05, 1.5 - vLocal.z);
    rim = 1.0 + 0.45 * (1.0 - smoothstep(0.0, 0.18, rd)) * vDetail;
  }
  rim = mix(0.85, rim, vDetail);
  vec3 col = c * (0.18 + 1.05 * lit * lit) * (0.55 + 0.7 * h) * uGlow;
  col *= (0.4 + 0.6 * rim) * vFade;
  col = max(mix(vec3(dot(col, vec3(0.3, 0.59, 0.11))), col, uColor), 0.0);
  gl_FragColor = vec4(col, 1.0);
}`;

export function createEmberV2(app) {
  let alive = true;
  let st = null;
  let world = null;
  const beat = createBeat();
  const accents = createAccents();
  const flavour = createFlavour({ sat: [0.86, 0.78, 0.58], satDefault: 1 });
  const fl = flavour.cur;
  const look = { glow: 1, pixel: 1, zoom: 1, spin: 1, folds: 0, trail: 1, motion: 1, morph: 1, color: 1, depth: 1 };
  const sm = { scale: { x: 0.5, v: 0 }, w: [1, 0.3, 0.3, 0.1], spin: 0, spinV: 0, tilt: { x: 0.08, v: 0 }, tiltGoal: 0.08, orbit: 0, on: { x: 0, v: 0 }, objA: -1, objB: -1, mix: 1, turn: 0 };
  const rips = Array.from({ length: RIPS }, () => ({ r: 99, s: 0 }));
  let ripNext = 0;
  let clock = 0;
  let wake = 0;
  let restS = 1; // rest, eased over a second or so: pausing, playing and silences settle in, never snap
  let appear = 0; // fades the whole field in when Ember is switched to
  // the figures come round the loop of cleanest morphs, starting anywhere on it
  let seqAt = Math.floor(Math.random() * SEQ.length);
  const nextObject = () => {
    seqAt = (seqAt + 1) % SEQ.length;
    const idx = SEQ[seqAt];
    // a figure not drawn yet is drawn now (one, a few milliseconds)
    if (ATLAS && !ATLAS.built.has(idx)) {
      ATLAS.drawFigure(idx);
      if (world) world.tex.needsUpdate = true;
    }
    return idx;
  };

  threeStage(app).then((stage) => {
    if (!alive || !stage) return;
    st = stage;
    const { THREE } = stage;
    // one pin: four sides (z -0.5..0.5, stretched to its height) and a point (tip at z 1.5, raised by uTip)
    const pos = [];
    const nor = [];
    const ids = [];
    const tri = (a, b, c, n) => {
      // wind each face outward
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const cx = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const out = cx[0] * n[0] + cx[1] * n[1] + cx[2] * (n[2] > 0.5 ? 0.5 : 0) >= 0;
      const k = pos.length / 3;
      for (const p of out ? [a, b, c] : [a, c, b]) pos.push(...p), nor.push(...n);
      ids.push(k, k + 1, k + 2);
    };
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ox = dx ? dx * 0.5 : 0;
      const oy = dy ? dy * 0.5 : 0;
      const sx = dy ? 0.5 : 0;
      const sy = dx ? 0.5 : 0;
      const p0 = [ox - sx, oy - sy, -0.5];
      const p1 = [ox + sx, oy + sy, -0.5];
      const p2 = [ox + sx, oy + sy, 0.5];
      const p3 = [ox - sx, oy - sy, 0.5];
      tri(p0, p1, p2, [dx, dy, 0]);
      tri(p0, p2, p3, [dx, dy, 0]);
      tri(p3, p2, [0, 0, 1.5], [dx, dy, 1]);
    }
    const geo = new THREE.InstancedBufferGeometry();
    geo.setIndex(ids);
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    const cells = new Float32Array(FIELD * FIELD * 2);
    for (let i = 0; i < FIELD; i += 1) for (let j = 0; j < FIELD; j += 1) cells.set([i - (FIELD - 1) / 2, j - (FIELD - 1) / 2], (i * FIELD + j) * 2);
    geo.setAttribute("aCell", new THREE.InstancedBufferAttribute(cells, 2));
    geo.instanceCount = FIELD * FIELD;
    const atlas = ATLAS || (ATLAS = createAtlas());
    const tex = new THREE.DataTexture(atlas.data, atlas.size, atlas.size, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    const U = {
      uAtlas: { value: tex }, uCols: { value: atlas.cols },
      uObjA: { value: 0 }, uObjB: { value: 0 }, uObjMix: { value: 1 }, uObjOn: { value: 0 }, uObjSize: { value: 2.75 }, uObjH: { value: 0.75 }, uObjTurn: { value: 0 },
      uW: { value: new THREE.Vector4(1, 0.3, 0.3, 0.1) }, uT: { value: 0 }, uScale: { value: 1 }, uGrid: { value: GRID }, uBass: { value: 0 }, uPop: { value: 0.1 }, uHats: { value: 0 },
      uFormH: { value: 0.45 }, uSpin: { value: 0 }, uFar: { value: 3.3 }, uTip: { value: GRID * 1.3 }, uH: { value: null }, uPxScale: { value: 1000 },
      uRip: { value: Array.from({ length: RIPS }, () => new THREE.Vector4(99, 0, 0, 0)) },
      uBands: { value: new Float32Array(24) },
      uGlow: { value: 1 }, uHot: { value: 0 }, uColor: { value: 1 }, uLight: { value: new THREE.Vector3(0.4, 0.5, 0.8) },
    };
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, toneMapped: false });
    const heightRT = new THREE.WebGLRenderTarget(FIELD, FIELD, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
    U.uH.value = heightRT.texture;
    const heightScene = new THREE.Scene();
    const heightQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: HEIGHT_FS, uniforms: U, depthTest: false, depthWrite: false, toneMapped: false }));
    heightQuad.frustumCulled = false;
    heightScene.add(heightQuad);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 50);
    // the clip's sleeve, over everything while it plays
    const sleeveU = { uAspect: { value: new THREE.Vector2(1, 1) }, uP: { value: 0 }, uT: { value: 0 }, uKick: { value: 0 }, uTurn: { value: 0 } };
    const sleeve = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: SLEEVE_FS,
        uniforms: sleeveU,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      }),
    );
    sleeve.frustumCulled = false;
    sleeve.renderOrder = 100;
    sleeve.visible = false;
    scene.add(sleeve);
    world = { THREE, scene, camera, mesh, U, tex, sleeve, sleeveU, heightRT, heightScene };
    if (window.xylon) window.xylon.emberV2 = Object.assign(world, { names: NAMES });
    resize();
    st.show(true);
  });

  function resize() {
    if (!st || !world) return;
    st.size(app.view);
    world.camera.aspect = app.view.width / Math.max(1, app.view.height);
    world.camera.updateProjectionMatrix();
  }

  function frame(L) {
    if (!world || !alive) return;
    const { camera, U } = world;
    // the rest of the atlas, a figure a frame, uploaded every eight
    if (ATLAS.built.size < ATLAS.count) {
      // the next figures round the loop first
      for (let k = 1; k <= SEQ.length; k += 1) {
        const i = SEQ[(seqAt + k) % SEQ.length];
        if (!ATLAS.built.has(i)) {
          ATLAS.drawFigure(i);
          break;
        }
      }
      if (ATLAS.built.size % 8 === 0 || ATLAS.built.size === ATLAS.count) world.tex.needsUpdate = true;
    }
    const dt = app.frameDt;
    const sec = Math.min(0.1, dt / 60);
    const paused = app.audio.el.paused;
    const intro = paused && !!app.intro;
    const held = paused && !intro;
    wake += ((held ? 0 : 1) - wake) * Math.min(1, (held ? 0.05 : 0.035) * dt);
    const restGoal = Math.max(app.rest, 1 - wake);
    restS += (restGoal - restS) * Math.min(1, sec * (restGoal > restS ? 1.2 : 0.9));
    const rest = restS;
    const live = 1 - rest;
    appear = Math.min(1, appear + sec / 1.4);
    const fade = appear * appear * (3 - 2 * appear);
    beat.update(L, sec, rest);
    accents.update(dt, !paused || intro, rest * 0.7);
    flavour.blend(Math.min(1, 0.06 * dt));
    driveLook(look, app.lookUser, L, { dynamic: app.lookDynamic, rest, punch: beat.thump, variant: "ember" });
    const motion = Math.max(0.2, Math.min(2, look.motion));
    const surge = Math.exp(-(L.sinceKick == null ? 9 : L.sinceKick) / 0.12) * beat.on;
    clock += sec * (0.15 + live * (0.5 + 1.6 * surge) * motion);

    // the forms morph with the music, as Ember's always did
    const goals = [
      0.25 + 1.2 * Math.max(L.bass || 0, beat.thump) * (fl.ring || 1),
      0.1 + 1.3 * (L.lead || 0) * (fl.spiral || 1),
      0.1 + 1.1 * (L.pad || 0) * (fl.ribbon || 1),
      0.02 + 1.3 * Math.max(0, (L.hats || 0) - 0.25) * (fl.burst || 1),
    ];
    const morph = Math.min(2, look.morph || 1);
    for (let i = 0; i < 4; i += 1) sm.w[i] += (goals[i] * live + (i === 2 ? rest : 0) - sm.w[i]) * Math.min(1, sec * (0.8 + 1.5 * morph));
    const goal = (0.5 + live * (0.5 + 0.6 * beat.energy * beat.energy)) * (0.6 + 0.4 * (look.zoom || 1));
    spring(sm.scale, goal + beat.thump * 0.04 * live, 3, sec);
    if (L.beat && live > 0.5) sm.spinV += (0.25 + 0.35 * beat.energy) * (look.spin || 0.5) * (Math.random() < 0.8 ? 1 : -1);
    sm.spinV *= Math.exp(-sec * 2.5);
    sm.spin += (sm.spinV + 0.03 * live + 0.01) * sec;

    // kicks: a ring out across the whole field
    if (L.beat && live > 0.5) {
      const rp = rips[ripNext];
      ripNext = (ripNext + 1) % RIPS;
      rp.r = 0.1;
      rp.s = (0.06 + 0.12 * beat.energy) * beat.amp * motion;
    }
    for (let i = 0; i < RIPS; i += 1) {
      rips[i].r += sec * (1.8 + 1.4 * beat.energy);
      rips[i].s *= Math.exp(-sec * 1.1);
      U.uRip.value[i].set(rips[i].r, rips[i].s, 0, 0);
    }

    // a deity always stands in the middle of the field; on the kick that starts each phrase it melts into
    // the next (every four bars when the music is up, eight in the calm; Morph halves or doubles that), the
    // melt taking two beats; a drop or a new section melts at once, in one beat. A shuffled bag, so every
    // figure comes round before any repeats
    if (sm.objA < 0) sm.objA = sm.objB = nextObject();
    const mk = Math.max(0.25, Math.min(2, look.morph || 1));
    const period = mk < 0.6 ? 64 : mk > 1.3 ? 8 : beat.energy > 0.55 ? 16 : 32;
    const newSection = sm.section != null && (L.section || 0) !== sm.section;
    sm.section = L.section || 0;
    if (L.beat && live > 0.5 && (beat.kicks % period === 0 || beat.drop || newSection) && sm.mix >= 1) {
      sm.objA = sm.objB;
      sm.objB = nextObject();
      sm.mix = 0;
      sm.melt = (beat.drop || newSection ? 2 : 4) * Math.max(0.25, L.beatLen || 0.43); // a bar (half on a drop)
      sm.turn = (Math.random() - 0.5) * 0.25;
    }
    sm.mix = Math.min(1, sm.mix + sec / (sm.melt || 1));
    spring(sm.on, 1, 1.4, sec);
    const on = Math.max(0, Math.min(1, sm.on.x));

    // the camera never holds a fixed frame: each phrase it either rises right above the surface or drops
    // to the lower angle, and always keeps circling, drifting over the surface and breathing with the music
    if (L.beat && live > 0.5 && beat.kicks % 32 === 0) sm.tiltGoal = Math.random() < 0.5 ? 0.1 + Math.random() * 0.15 : 0.55 + Math.random() * 0.15;
    spring(sm.tilt, rest > 0.5 ? 0.15 : Math.min(sm.tiltGoal, 0.7), 0.5, sec);
    if (L.beat && live > 0.5) sm.orbitV = (sm.orbitV || 0) + (0.05 + 0.08 * beat.energy) * motion;
    sm.orbitV = (sm.orbitV || 0) * Math.exp(-sec * 1.5);
    sm.orbit += sec * (0.04 + 0.06 * live + sm.orbitV);

    U.uT.value = clock;
    U.uW.value.set(sm.w[0], sm.w[1], sm.w[2], sm.w[3]);
    for (let b = 0; b < 24; b += 1) U.uBands.value[b] = accents.values[b] * (0.2 + 0.8 * live);
    U.uPop.value = (0.1 + 0.14 * beat.energy) * motion;
    U.uScale.value = sm.scale.x * 1.35;
    U.uGrid.value = GRID * Math.max(1, Math.min(4, look.pixel || 1));
    // the points sharpen and lengthen with the hats
    U.uTip.value = U.uGrid.value * (1.6 + 1.2 * Math.max(0, (L.hats || 0) - 0.2) * live);
    U.uPxScale.value = (app.view.height * app.view.dpr) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    U.uFormH.value = (0.22 + 0.4 * live * (0.5 + beat.energy)) * (1 + 0.25 * beat.thump);
    U.uSpin.value = sm.spin;
    U.uBass.value = (0.02 + 0.12 * (L.bass || 0) * live) * motion;
    U.uHats.value = Math.max(0, (L.hats || 0) - 0.2) * live;
    U.uObjA.value = sm.objA;
    U.uObjB.value = sm.objB;
    U.uObjMix.value = sm.mix * sm.mix * (3 - 2 * sm.mix);
    U.uObjOn.value = on * on * (3 - 2 * on);
    U.uObjH.value = 0.7 * (1 + 0.08 * beat.thump * live) * (1 - 0.3 * Math.sin(Math.PI * sm.mix)); // it sinks a little as it melts
    U.uObjTurn.value = sm.turn + Math.sin(clock * 0.2) * 0.08;
    U.uGlow.value = (0.85 + 0.2 * live + 0.3 * beat.thump * live) * Math.min(1.6, look.glow || 1) * fade;
    U.uHot.value = beat.thump * 0.12 * live + (beat.drop ? 0.3 : 0);
    U.uColor.value = Math.max(0, Math.min(1.8, look.color ?? 1));
    U.uLight.value.set(Math.cos(sm.orbit * 2 + 1) * 0.6, Math.sin(sm.orbit * 2 + 1) * 0.6, 0.8);

    const tilt = sm.tilt.x;
    // fully zoomed out, so the whole figure is always in frame (Zoom brings it closer); the kick a small push
    const d = (6.4 - 0.25 * live * beat.energy) * (1 + 0.03 * Math.sin(clock * 0.31)) / Math.max(0.7, Math.min(1.5, look.zoom || 1)) - beat.thump * 0.12 * live;
    // the point it looks at wanders a little round the centre, so overhead frames slide too
    const fx = Math.sin(clock * 0.13) * 0.25 * live;
    const fy = Math.cos(clock * 0.11) * 0.25 * live;
    // the camera swings to and fro in front of the figure's feet (never round behind its head, where it
    // would stand on its head), the kicks pushing the swing along; "up" keeps the figure upright
    const th = -Math.PI / 2 + 0.38 * Math.sin(sm.orbit * 0.8);
    camera.position.set(fx + Math.cos(th) * Math.sin(tilt) * d, fy + Math.sin(th) * Math.sin(tilt) * d, Math.cos(tilt) * d);
    camera.up.set(-Math.cos(th) * Math.cos(tilt), -Math.sin(th) * Math.cos(tilt), Math.sin(tilt));
    camera.lookAt(fx, fy, 0.15);
    // the Electric Universe clip, when it is playing
    const cp = clipProgress(app, "ember-v2", "sleeve");
    world.sleeve.visible = cp !== null;
    if (cp !== null) {
      const su = world.sleeveU;
      const v = app.view;
      su.uAspect.value.set(v.width >= v.height ? v.width / v.height : 1, v.height > v.width ? v.height / v.width : 1);
      su.uP.value = cp;
      su.uT.value = clock;
      su.uKick.value = Math.max(0, beat.thump) * live;
      su.uTurn.value += sec * 0.25 + (L.beat ? 0.06 : 0);
    }
    const r = st.renderer;
    r.toneMapping = world.THREE.NoToneMapping;
    r.shadowMap.enabled = false;
    r.setClearColor(0x000000, 1);
    r.setRenderTarget(world.heightRT);
    r.render(world.heightScene, camera);
    r.setRenderTarget(null);
    r.render(world.scene, camera);
  }

  return {
    look,
    frame,
    resize,
    play() {},
    track(index, first) {
      flavour.setTrack(app.tracks.list[index], index, first);
    },
    key() {
      return null;
    },
    dispose() {
      alive = false;
      if (st) st.show(false);
      if (world) {
        freeScene(world.scene);
        freeScene(world.heightScene);
        world.heightRT.dispose();
        world.tex.dispose();
      }
      world = null;
    },
  };
}
