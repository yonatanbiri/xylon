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
import { createAtlas, COUNT, NAMES, RES } from "./pagan/reliefs.js";
import { ORDER } from "./pagan/order.js";
import { clipProgress } from "../core/clips.js";

// the Electric Universe clip: One Love opens on its sleeve's red disc, made here of the field's own pins: a
// glowing red dome stands in the middle of the surface, a dark swirling X cut into it, turning on the beat.
// On a kick a few seconds in it melts into the first figure (the same morph the figures melt by, over two
// bars), its glow going down with it
const SPHERE = 900; // the dome's index, past every figure in the atlas

// every figure, in the worked-out order (pagan/order.js); any not in it joins at the end
const SEQ = (() => {
  const seq = ORDER.map((name) => NAMES.indexOf(name)).filter((i) => i >= 0);
  for (let i = 0; i < COUNT; i += 1) if (!seq.includes(i)) seq.push(i);
  return seq;
})();
// a figure's outline as a coarse grid of filled squares, to tell how unlike another it is
const shapes = new Map();
function shapeOf(atlas, idx) {
  if (shapes.has(idx)) return shapes.get(idx);
  const K = 24, m = new Uint8Array(K * K), ox = (idx % atlas.cols) * RES, oy = Math.floor(idx / atlas.cols) * RES;
  for (let y = 0; y < K; y += 1) for (let x = 0; x < K; x += 1) m[y * K + x] = atlas.data[((oy + Math.floor(((y + 0.5) * RES) / K)) * atlas.size + ox + Math.floor(((x + 0.5) * RES) / K)) * 4 + 1] < 128 ? 1 : 0;
  shapes.set(idx, m);
  return m;
}
const unlike = (a, b) => { let both = 0, any = 0; for (let i = 0; i < a.length; i += 1) { both += a[i] & b[i]; any += a[i] | b[i]; } return any ? 1 - both / any : 0; }; // 0 the same, 1 nothing in common

// the figures' atlas, kept for the visit: the first time Ember opens it draws a figure a frame (each a few
// milliseconds) instead of all at once, so opening it never stalls the picture
let ATLAS = null;

const FIELD = 300; // pins a side, each ending in a four-sided point big enough to see
const GRID = 0.0225; // the pin pitch: the field still reaches ~3.4 each way
const RIPS = 6;

// the field's height is worked out once per pin per frame into a texture (one texel a pin), so each
// pin's eight faces only read it: that is what lets the field be this fine
const HEIGHT_FS = /* glsl */ `
uniform sampler2D uAtlas;
uniform float uCols, uObjA, uObjB, uObjMix, uObjOn, uObjSize, uObjH, uObjTurn, uXTurn, uDomeGlow;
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
  if (idx > ${SPHERE - 1}.5) {
    // the sleeve's disc as a dome of pins, a dark X swirling in it (four arms curling toward the rim)
    vec2 d = lc - 0.5;
    float r = length(d);
    const float RS = 0.2;
    float dome = sqrt(max(0.0, 1.0 - r * r / (RS * RS)));
    float th = atan(d.y, d.x) + uXTurn - 7.0 * r;
    float arm = 1.0 - smoothstep(0.18, 0.55, abs(sin(2.0 * th + 0.785)));
    arm *= smoothstep(0.02, 0.06, r) * (1.0 - smoothstep(RS * 0.7, RS * 0.95, r));
    return vec2(dome * (0.86 - 0.3 * arm), (r - RS) * ${RES}.0);
  }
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
  float sd = mix(A.y, B.y, m);
  float inside = smoothstep(0.7, -0.7, sd);
  float dm = smoothstep(0.0, 1.0, m * 1.6 - lq.y * 0.6);
  float body = 0.16 * (1.0 - abs(2.0 * m - 1.0));
  // its edges rounded over, as if the surface were pressed up from below rather than cut
  float shoulder = mix(0.5, 1.0, smoothstep(0.0, 6.0, -sd));
  float obj = inside * max(mix(A.x, B.x, dm) * shoulder, body);
  // the figure grows out of the field rather than standing on it: the pins round its foot rise toward it in
  // a soft slope, and its foot shades the pins next to it
  float out0 = max(sd, 0.0);
  float skirt = (1.0 - inside) * (0.24 * exp(-out0 / 6.0) + 0.08 * exp(-out0 / 24.0));
  float h = mix(forms * uFormH, (obj + skirt) * uObjH, uObjOn);
  float ao = 1.0 - 0.5 * exp(-out0 / 9.0) * (1.0 - inside) * uObjOn;
  // the dome glows (the sleeve's disc), the glow going down as it melts
  float glow = 0.0;
  if (uObjA > ${SPHERE - 1}.5) glow = inside * A.x * (1.0 - m);
  if (uObjB > ${SPHERE - 1}.5) glow = inside * B.x * m;
  glow *= uDomeGlow * uObjOn;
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
  gl_FragColor = vec4(max(0.0, h), vib, ao, glow);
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
varying float vAO;
varying float vGlowP;
varying float vOff;
varying vec3 vView;
void main() {
  vec4 hv4 = texture2D(uH, (aCell + ${((FIELD - 1) / 2).toFixed(1)} + 0.5) / ${FIELD.toFixed(1)});
  vec2 hv = hv4.xy;
  vAO = hv4.z;
  vGlowP = hv4.w;
  float h = hv.x + uGrid;
  vec2 q = aCell * uGrid;
  float R = length(q);
  vOff = R;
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
  vView = -mv.xyz;
  vLitUp = max(0.0, dot(normalize(normalMatrix * vec3(0.0, 0.0, 1.0)), normalize(uLight)));
  gl_Position = projectionMatrix * mv;
}`;

const FS = /* glsl */ `
uniform float uGlow, uHot, uColor, uSee;
uniform vec3 uLight;
varying vec3 vN;
varying float vHeat;
varying vec3 vLocal;
varying float vFade;
varying float vCap;
varying float vDetail;
varying float vLitUp;
varying float vAO;
varying float vGlowP;
varying float vOff;
varying vec3 vView;
vec3 ember(float h) {
  // the Electric Universe cover: deep ultramarine and violet, heating to its scarlet disc, hot pink-white
  vec3 c = mix(vec3(0.03, 0.01, 0.16), vec3(0.2, 0.1, 0.85), smoothstep(0.0, 0.3, h));
  c = mix(c, vec3(1.0, 0.06, 0.04), smoothstep(0.32, 0.62, h));
  c = mix(c, vec3(1.0, 0.55, 0.5), smoothstep(0.8, 1.0, h));
  return c;
}
void main() {
  vec3 n = normalize(vN);
  vec3 Lk = normalize(uLight);
  // the points take a low, raking light, so each of a point's four faces has its own tone: one bright,
  // two in half light, one dark, and the ridges between them read sharp
  vec3 Lr = normalize(vec3(Lk.xy * 2.2, Lk.z * 0.7));
  float lit = max(0.0, dot(n, mix(Lk, Lr, vCap)));
  lit = mix(vLitUp * 0.85, lit, vDetail);
  // a torch held over the figure: a soft pool of light that stays with it whichever way the raking light
  // swings, thinning away over the surface with no edge to it
  float torch = exp(-vOff * vOff / 1.7);
  lit += torch * 0.92 * max(0.0, 0.74 - lit); // it only fills what the raking light leaves dark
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
    rim = 1.0 + 0.7 * (1.0 - smoothstep(0.0, 0.1, rd)) * vDetail;
  }
  rim = mix(0.85, rim, vDetail);
  vec3 col = c * (0.14 + 1.2 * lit * lit) * (0.55 + 0.7 * h) * uGlow;
  col *= (0.4 + 0.6 * rim) * vFade * mix(0.5, 1.0, 1.0 / (1.0 + pow(vOff / 1.75, 4.0)));
  // a glint where a lit face of a point turns to the eye
  vec3 Hh = normalize(Lr + normalize(vView));
  col += mix(c, vec3(1.0), 0.5) * pow(max(dot(n, Hh), 0.0), 60.0) * 0.55 * vCap * vDetail * vFade * uGlow;
  // the pins round a figure's foot sit in its shade
  col *= vAO;
  // the dome's own glow (the sleeve's disc burning red)
  col += vec3(1.0, 0.07, 0.05) * vGlowP * (0.35 + 0.25 * vCap) * vFade;
  col = max(mix(vec3(dot(col, vec3(0.3, 0.59, 0.11))), col, uColor), 0.0);
  gl_FragColor = vec4(col * uSee, smoothstep(0.0, 0.55, vFade) * uSee);
}`;

export function createEmberV2(app) {
  // come down to through Goa Generator's sea (zen.js): the same field, dome and all, that was drawn on the way down goes on
  if (app.diving) { const e = app.diving; app.diving = null; e.arrive(); return e; }
  let alive = true;
  let st = null;
  let world = null;
  let deepOnly = !!app.below; // made during the dive, to be seen from above first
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
  // the next figure is always one plainly unlike the one standing: of the figures not seen lately, the most different
  // in outline out of a handful, so each change reads as a change
  let seqAt = Math.floor(Math.random() * SEQ.length);
  const seen = [];
  const nextObject = () => {
    const from = sm.objB >= 0 && sm.objB !== SPHERE ? sm.objB : -1;
    let best = -1, far = -1;
    for (let k = 0, got = 0; k < 60 && got < 12; k += 1) {
      const idx = SEQ[(seqAt + 1 + Math.floor(Math.random() * (SEQ.length - 1))) % SEQ.length];
      if (idx === from || seen.includes(idx) || (ATLAS && !ATLAS.built.has(idx) && best >= 0)) continue;
      const d = ATLAS && from >= 0 && ATLAS.built.has(idx) && ATLAS.built.has(from) ? unlike(shapeOf(ATLAS, idx), shapeOf(ATLAS, from)) : 0;
      if (d > far) { far = d; best = idx; }
      got += 1;
    }
    const idx = best < 0 ? SEQ[(seqAt + 1) % SEQ.length] : best;
    seqAt = SEQ.indexOf(idx);
    seen.push(idx);
    if (seen.length > Math.min(48, SEQ.length >> 1)) seen.shift();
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
      uSee: { value: 1 }, uXTurn: { value: 0 }, uDomeGlow: { value: 0 },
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
    // the dome's glow round it, for the Electric Universe clip (a soft red halo, added over the field)
    const hc = document.createElement("canvas");
    hc.width = hc.height = 256;
    const hg = hc.getContext("2d");
    const grad = hg.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, "rgba(255,40,25,0.55)");
    grad.addColorStop(0.32, "rgba(255,25,30,0.3)");
    grad.addColorStop(0.62, "rgba(190,10,60,0.08)");
    grad.addColorStop(1, "rgba(120,0,80,0)");
    hg.fillStyle = grad;
    hg.fillRect(0, 0, 256, 256);
    const haloTex = new THREE.CanvasTexture(hc);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true, toneMapped: false }));
    halo.renderOrder = 10;
    halo.visible = false;
    scene.add(halo);
    world = { THREE, scene, camera, mesh, U, tex, halo, haloTex, heightRT, heightScene };
    if (window.xylon) window.xylon.emberV2 = Object.assign(world, { names: NAMES });
    resize();
    if (!deepOnly) st.show(true);
  });

  function resize() {
    if (!st || !world) return;
    st.size(app.view);
    world.camera.aspect = app.view.width / Math.max(1, app.view.height);
    world.camera.updateProjectionMatrix();
  }

  // seen from the sea above (Goa Generator's dive): how near (0 far off, 1 here), how far below the middle, how lit; null otherwise
  let deep = null;
  function frame(L, from = null) {
    deep = from;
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
    if (deep) { appear = 1; sm.on.x = 1; sm.on.v = 0; }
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

    // a deity always stands in the middle of the field; on a kick it melts into
    // the next (every two bars when the music is up, four in the calm; Morph halves or doubles that), the
    // melt taking two beats; a drop or a new section melts at once, in one beat. A shuffled bag, so every
    // figure comes round before any repeats
    if (sm.objA < 0) sm.objA = sm.objB = nextObject();
    // the Electric Universe clip: the dome stands in the middle until a kick a few seconds in (by nine
    // seconds at the latest) melts it into the first figure over two bars, in step with the music
    const cp = clipProgress(app, "ember-v2", "sleeve");
    const clipT = deep ? 0 : cp !== null && app.clip ? cp * app.clip.length : null;
    if (clipT !== null && clipT < 3.5 && sm.objB !== SPHERE) {
      sm.objA = sm.objB = SPHERE;
      sm.mix = 1;
      sm.on.x = Math.max(sm.on.x, 0.6);
    }
    if (sm.objB === SPHERE && sm.mix >= 1 && (clipT === null || (clipT >= 4 && L.beat && beat.kicks % 8 === 0) || clipT >= 9)) {
      sm.objA = SPHERE;
      sm.objB = nextObject();
      sm.mix = 0;
      sm.melt = 8 * Math.max(0.25, L.beatLen || 0.43);
      sm.turn = 0;
    }
    if (L.beat && live > 0.5) sm.xv = (sm.xv || 0) + 0.7;
    sm.xv = (sm.xv || 0) * Math.exp(-sec * 3);
    U.uXTurn.value += (0.35 + sm.xv) * sec;
    U.uDomeGlow.value = (0.8 + 0.5 * beat.thump * live) * fade;
    const mk = Math.max(0.25, Math.min(2, look.morph || 1));
    const period = mk < 0.6 ? 32 : mk > 1.3 ? 4 : beat.energy > 0.5 ? 8 : 16;
    sm.stood = sm.mix < 1 || live < 0.5 ? 0 : (sm.stood || 0) + sec; // and in the quiet, with no kicks to go by, every eight seconds
    const newSection = sm.section != null && (L.section || 0) !== sm.section;
    sm.section = L.section || 0;
    if (live > 0.5 && ((L.beat && (beat.kicks % period === 0 || beat.drop || newSection)) || sm.stood > (mk < 0.6 ? 16 : 8)) && sm.mix >= 1 && sm.objB !== SPHERE) {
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
    // while the clip's dome stands, the camera leans over so its round side shows
    const domeUp = sm.objB === SPHERE || (sm.objA === SPHERE && sm.mix < 1);
    spring(sm.tilt, domeUp ? 0.55 : rest > 0.5 ? 0.15 : Math.min(sm.tiltGoal, 0.7), 0.5, sec);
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
    U.uGlow.value = Math.max(0.72 * live, (0.85 + 0.2 * live + 0.3 * beat.thump * live) * Math.min(1.6, look.glow || 1)) * fade; // the quiet parts dim it, never out of sight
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
    // the Electric Universe clip: the dome's glow and its X turning; the halo goes as it melts
    const dg = sm.objB === SPHERE ? 1 : sm.objA === SPHERE ? 1 - U.uObjMix.value : 0;
    world.halo.visible = dg > 0.01;
    if (world.halo.visible) {
      const hs = 0.2 * U.uObjSize.value * 4.2;
      world.halo.scale.set(hs, hs, 1);
      world.halo.position.set(0, 0, 0.3);
      world.halo.material.opacity = dg * (0.55 + 0.35 * beat.thump * live) * fade;
    }
    U.uFar.value = 3.3; U.uSee.value = 1;
    if (deep) { // far below: the same dome, small in the dark; the field round it comes up out of it as we near
      const k = deep.near, far = 1 + 24 * (1 - k) ** 1.5;
      camera.position.sub(new world.THREE.Vector3(fx, fy, 0.15)).multiplyScalar(far).add(new world.THREE.Vector3(fx, fy, 0.15));
      camera.lookAt(fx, fy, 0.15);
      U.uFar.value = 0.95 + 2.35 * k ** 3; U.uSee.value = deep.lit; world.halo.material.opacity *= deep.lit;
    }
    camera.updateProjectionMatrix();
    if (deep) { camera.projectionMatrix.elements[9] = -deep.low; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); }
    world.mesh.material.transparent = !!deep;
    const r = st.renderer;
    if (deep) r.autoClear = false;
    r.toneMapping = world.THREE.NoToneMapping;
    r.shadowMap.enabled = false;
    r.setClearColor(0x000000, 1);
    r.setRenderTarget(world.heightRT);
    r.render(world.heightScene, camera);
    r.setRenderTarget(null);
    if (deep) r.clearDepth();
    r.render(world.scene, camera);
    r.autoClear = true;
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
    // the dive is over: from here on it is the look itself
    arrive() { deepOnly = false; deep = null; if (st) st.show(true); },
    dispose(quiet) {
      alive = false;
      if (st && !quiet) st.show(false);
      if (world) {
        freeScene(world.scene);
        freeScene(world.heightScene);
        world.heightRT.dispose();
        world.tex.dispose();
        world.haloTex.dispose();
      }
      world = null;
    },
  };
}
