// Prism V2 (sketch): Prism's kaleidoscope built from glass. Thousands of thin triangular prisms take the
// places Prism's points took: pulled toward a blend of its four forms (ring = kick and bass, spiral =
// the lead, ribbon = the pads, burst = the hats) and mirrored into a kaleidoscope. Each shard splits
// the light into a spectrum across its facets, so the mandala glitters in rainbow edges on black.
// Its colours are Diu's (Phushmataha; it plays on that track): see spectral() below. The full-rainbow version it was
// before is kept, unchanged, in archive/prism-v2-rainbow.js.
// Every radius listens to its band, so each hit pops its own ring of shards; the turn surges on each
// kick and settles. The kaleidoscope tilts toward you on each phrase, so its depth reads. Pause: a
// small slow cluster.
import { threeStage, createBeat, spring, freeScene } from "../gfx/three-stage.js";
import { createAccents } from "../core/accents.js";
import { createFlavour } from "../gfx/flavour.js";
import { driveLook } from "../core/drive.js";

const BASE = 170; // glass prisms tumbling in the kaleidoscope's one wedge in the pause
const FINE = 420; // while it plays, small faceted crystals fill in around them
const FOLDS = 6; // mirrored into 2 x FOLDS wedges on screen

const COMMON = /* glsl */ `
const float TAU = 6.2831853;
uniform float uT, uFold, uPop, uPump, uScale, uSpin;
uniform vec4 uW; // ring, spiral, ribbon, burst
uniform float uBands[24];
float bandAt(float t) {
  float x = clamp(t, 0.0, 1.0) * 23.0;
  int i = int(min(22.0, floor(x)));
  return mix(uBands[i], uBands[i + 1], x - float(i));
}
vec3 form(vec4 s, float u) {
  float v = s.y, w = s.z;
  float aR = u * TAU;
  // a six-pointed star, not a circle
  vec3 ring = vec3(cos(aR), sin(aR), 0.0) * (0.78 + 0.22 * pow(abs(cos(aR * 3.0)), 3.0) + (v - 0.5) * 0.08) + vec3(0.0, 0.0, (v - 0.5) * 0.12);
  float aS = u * TAU * 2.0 + uT * 0.35;
  float rS = 0.12 + u * 1.05;
  vec3 spiral = vec3(cos(aS) * rS, sin(aS) * rS, (u - 0.5) * 0.7 * sin(uT * 0.4 + w * 3.0));
  float aB = u * TAU;
  float rB = 0.55 + 0.3 * sin(3.0 * aB + uT * 0.45) + (v - 0.5) * 0.12;
  vec3 ribbon = vec3(cos(aB) * rB, sin(aB) * rB, 0.4 * sin(2.0 * aB - uT * 0.5));
  float zb = v * 2.0 - 1.0;
  float rb = sqrt(max(0.0, 1.0 - zb * zb));
  vec3 burst = vec3(cos(u * TAU * 7.0) * rb, sin(u * TAU * 7.0) * rb, zb * 0.2) * (0.25 + w * 1.05);
  vec4 W = uW / max(1e-3, uW.x + uW.y + uW.z + uW.w);
  return ring * W.x + spiral * W.y + ribbon * W.z + burst * W.w;
}
// fold into one wedge, then place in copy c (mirrored every other copy)
vec3 kaleido(vec3 p, float c) {
  float wedge = TAU / uFold;
  // the turn happens before the fold: the glass flows through the mirrors and never leaves the wedge
  float a = atan(p.y, p.x) + uSpin;
  float r = length(p.xy);
  a = mod(a, wedge);
  if (a > wedge * 0.5) a = wedge - a;
  float k = floor(c * 0.5);
  if (mod(c, 2.0) > 0.5) a = -a;
  a += k * wedge;
  return vec3(cos(a) * r, sin(a) * r, p.z);
}
`;

const VS = /* glsl */ `
attribute vec4 aSeed; // u, v, w, hue
attribute float aCopy;
uniform float uShard, uThick;
varying vec3 vN;
varying float vDepth;
varying vec3 vV;
varying float vHue;
varying float vAcc;
varying float vOut;
${COMMON}
void main() {
  vec4 s = aSeed;
  float u = fract(s.x + uT * 0.004 * (0.5 + s.z));
  vec3 p0 = form(s, u);
  vec3 p1 = form(s, u + 0.004);
  float acc = bandAt(length(p0.xy) * 0.85);
  vAcc = acc;
  vOut = length(p0.xy); // how far out it stands
  float grow = 1.0 + acc * uPop + uPump;
  vec3 c0 = kaleido(p0, aCopy) * grow;
  vec3 c1 = kaleido(p1, aCopy) * grow;
  vec3 dir = c1 - c0;
  dir = length(dir) > 1e-5 ? normalize(dir) : vec3(1.0, 0.0, 0.0);
  // the shard: its long axis along its path, its flat face toward the camera's side of the disc
  vec3 up = abs(dir.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  vec3 side = normalize(cross(dir, up));
  vec3 nrm = cross(side, dir);
  float tw = s.z * 6.0 + uT * (0.25 + 0.5 * s.y);
  vec3 sd = side * cos(tw) + nrm * sin(tw);
  vec3 nd = cross(dir, sd);
  float len = (0.12 + 0.3 * s.y * s.y) * (1.0 + acc * 0.6);
  float wid = (0.02 + 0.035 * s.w) * uThick;
  vec3 lp = position;
  // the prism keeps the size it has in the pause however wide the kaleidoscope opens
  vec3 world = c0 * uScale + (dir * lp.y * len + sd * lp.x * wid + nd * lp.z * wid) * uShard;
  vec4 mv = modelViewMatrix * vec4(world, 1.0);
  vN = normalize(normalMatrix * (dir * normal.y + sd * normal.x + nd * normal.z));
  vV = -mv.xyz;
  vDepth = -mv.z;
  vHue = s.w;
  gl_Position = projectionMatrix * mv;
}`;

const FS = /* glsl */ `
uniform float uHue, uSpread, uGlow, uSat, uHueT;
uniform vec3 uLight;
varying vec3 vN;
varying vec3 vV;
varying float vHue;
varying float vAcc;
varying float vOut;
varying float vDepth;
uniform float uDepthFall;
// the colours of Diu's sleeve, measured from it, each given as much of the turn as it has of the picture: the
// orange flower (with its red and its gold), the leaves' greens, the violets and purples of the outer petals,
// the lilac of the lettering's edge. A fifth of the glass's own rainbow stays in the glints between them
const vec3 INK[12] = vec3[12](vec3(1.0, 0.18, 0.004), vec3(1.0, 0.36, 0.0), vec3(1.0, 0.42, 0.0), vec3(1.0, 0.70, 0.0), vec3(0.96, 0.92, 0.08), vec3(0.36, 0.96, 0.03),
  vec3(0.10, 0.72, 0.09), vec3(0.70, 0.66, 1.0), vec3(0.42, 0.26, 1.0), vec3(0.50, 0.14, 0.98), vec3(0.66, 0.10, 0.90), vec3(1.0, 0.14, 0.30));
vec3 spectral(float h) {
  float x = fract(h) * 12.0; int i = int(x); float f = smoothstep(0.38, 0.62, fract(x));
  vec3 c = mix(INK[i % 12], INK[(i + 1) % 12], f);
  return mix(c, clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0), 0.2);
}
void main() {
  vec3 n = normalize(vN);
  vec3 V = normalize(vV);
  if (dot(n, V) < 0.0) n = -n;
  vec3 L = normalize(uLight);
  float facing = max(0.0, dot(n, L));
  float fres = pow(1.0 - abs(dot(n, V)), 2.0);
  // the facet splits the light: its hue turns with the angle to the light and to the eye
  // and it stands where it does on the sleeve: the orange flower in the middle, the leaves round it, the violet
  // petals outside, each shard straying from its place and the whole drifting a little
  float place = 0.17 + 0.31 * smoothstep(0.34, 0.64, vOut) + 0.27 * smoothstep(0.64, 0.95, vOut);
  float h = place + (vHue - 0.5) * uSpread + (dot(reflect(-V, n), L) - 0.4) * 0.3 + fres * 0.2 + 0.07 * sin(6.2832 * (uHue + uHueT * 2.0));
  vec3 c = spectral(fract(h));
  float grey = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(grey), c, uSat);
  vec3 H = normalize(L + V);
  float spec = pow(max(0.0, dot(n, H)), 60.0);
  // dark glass: the body barely shows, the light splits into a spectrum along the edges and the lit facets
  float body = 0.04 + 0.75 * pow(facing, 3.0) + 1.3 * fres;
  float warmInk = smoothstep(0.1, 0.5, c.r - c.b);
  // in the shade a warm ink turns toward red, as it does in the sleeve, and at last to the sleeve's violet: never olive or brown
  float shade = 1.0 - smoothstep(0.12, 0.75, body);
  c.g *= 1.0 - 0.72 * shade * warmInk * step(0.5, c.r);
  c = mix(c, vec3(0.36, 0.10, 0.90), 0.75 * warmInk * (1.0 - smoothstep(0.05, 0.22, body)));
  body += 0.24 * shade * warmInk;
  vec3 col = c * body * (0.5 + 0.7 * vAcc) * uGlow + vec3(spec) * 1.1;
  // layers: glass further back is dimmer, so the kaleidoscope has depth
  col *= mix(1.0, mix(1.0, 0.3, smoothstep(-0.25, 0.5, vDepth - uDepthFall)), step(0.001, uDepthFall));
  gl_FragColor = vec4(col, 1.0);
}`;

export function createPrismV2(app) {
  let alive = true;
  let st = null;
  let world = null;
  const beat = createBeat();
  const accents = createAccents();
  const flavour = createFlavour({ sat: [0.86, 0.78, 0.58], satDefault: 1 });
  const fl = flavour.cur;
  const look = { glow: 1, pixel: 1, zoom: 1, spin: 1, folds: 0, trail: 1, motion: 1, morph: 1, color: 1, depth: 1 };
  const sm = { scale: { x: 0.35, v: 0 }, w: [1, 0.3, 0.3, 0.1], spin: 0, spinV: 0, tilt: { x: 0, v: 0 }, tiltGoal: 0.35, yaw: 0, hueT: 0, many: 0 };
  let clock = 0;
  let wake = 0;

  threeStage(app).then((stage) => {
    if (!alive || !stage) return;
    st = stage;
    const { THREE } = stage;
    // a triangular prism with flat facets (each face its own normal)
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 3, 1, false);
    const prism = cyl.toNonIndexed();
    cyl.dispose();
    prism.computeVertexNormals();
    prism.translate(0, 0.5, 0);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute("position", prism.getAttribute("position"));
    geo.setAttribute("normal", prism.getAttribute("normal"));
    const n = BASE;
    const seed = new Float32Array(n * 4);
    const copy = new Float32Array(n);
    let rnd = 1234567;
    const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
    for (let b = 0; b < n; b += 1) {
      const s = [rand(), rand(), rand(), rand()];
      seed.set(s, b * 4);
      copy[b] = 0;
    }
    geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4));
    geo.setAttribute("aCopy", new THREE.InstancedBufferAttribute(copy, 1));
    geo.instanceCount = n;
    const U = {
      uT: { value: 0 },
      uFold: { value: FOLDS },
      uPop: { value: 0.1 },
      uPump: { value: 0 },
      uScale: { value: 1 },
      uSpin: { value: 0 },
      uW: { value: new THREE.Vector4(1, 0.3, 0.3, 0.1) },
      uBands: { value: new Float32Array(24) },
      uHue: { value: 0 },
      uSpread: { value: 0.35 },
      uGlow: { value: 1 },
      uSat: { value: 1 },
      uHueT: { value: 0 },
      uLight: { value: new THREE.Vector3(0.4, 0.6, 1) },
      uShard: { value: 0.4 },
      uThick: { value: 1 },
      uDepthFall: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, toneMapped: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    const holder = new THREE.Group();
    holder.add(mesh);
    // the fine crystals: pointed hexagonal prisms with facets, so each has volume
    const lathe = new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(1, 0.22), new THREE.Vector2(1, 0.72), new THREE.Vector2(0, 1)], 6);
    const crystal = lathe.toNonIndexed();
    lathe.dispose();
    crystal.computeVertexNormals();
    const fineGeo = new THREE.InstancedBufferGeometry();
    fineGeo.setAttribute("position", crystal.getAttribute("position"));
    fineGeo.setAttribute("normal", crystal.getAttribute("normal"));
    const fseed = new Float32Array(FINE * 4);
    for (let b = 0; b < FINE; b += 1) fseed.set([rand(), rand(), rand(), rand()], b * 4);
    fineGeo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(fseed, 4));
    fineGeo.setAttribute("aCopy", new THREE.InstancedBufferAttribute(new Float32Array(FINE), 1));
    fineGeo.instanceCount = 0;
    const FU = { ...U, uShard: { value: 0 }, uThick: { value: 1.6 } };
    const fine = new THREE.Mesh(fineGeo, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: FU, toneMapped: false, side: THREE.DoubleSide }));
    fine.frustumCulled = false;
    holder.add(fine);
    const scene = new THREE.Scene();
    scene.add(holder);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 50);
    camera.position.set(0, 0, 4.2);
    // the kaleidoscope's mirrors: the wedge is drawn once, then mirrored round the centre on screen
    const rt = new THREE.WebGLRenderTarget(4, 4, { samples: 4, depthBuffer: true });
    const KU = { tMap: { value: rt.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uFold: { value: FOLDS }, uRot: { value: 0 } };
    const post = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: KU,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
        fragmentShader: `uniform sampler2D tMap; uniform vec2 uRes; uniform float uFold, uRot; varying vec2 vUv;
          void main() {
            float m = min(uRes.x, uRes.y);
            vec2 p = (vUv - 0.5) * uRes / m;
            float r = length(p);
            float w = 3.14159265 / uFold;
            float a = mod(atan(p.y, p.x) - uRot, 2.0 * w);
            if (a > w) a = 2.0 * w - a;
            vec2 uv = vec2(cos(a), sin(a)) * r * m / uRes + 0.5;
            gl_FragColor = texture2D(tMap, uv);
          }`,
      }),
    );
    post.frustumCulled = false;
    const postScene = new THREE.Scene();
    postScene.add(post);
    const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    world = { THREE, scene, camera, holder, mesh, fine, U, FU, rt, KU, postScene, postCam };
    if (window.xylon) window.xylon.prismV2 = world;
    resize();
    st.show(true);
  });

  function resize() {
    if (!st || !world) return;
    st.size(app.view);
    world.camera.aspect = app.view.width / Math.max(1, app.view.height);
    world.camera.updateProjectionMatrix();
    const v = st.renderer.getDrawingBufferSize(new world.THREE.Vector2());
    world.rt.setSize(v.x, v.y);
    world.KU.uRes.value.copy(v);
  }

  function frame(L) {
    if (!world || !alive) return;
    const { camera, holder, U } = world;
    const dt = app.frameDt;
    const sec = Math.min(0.1, dt / 60);
    const paused = app.audio.el.paused;
    const intro = paused && !!app.intro;
    const held = paused && !intro;
    wake += ((held ? 0 : 1) - wake) * Math.min(1, (held ? 0.05 : 0.035) * dt);
    const rest = Math.max(app.rest, 1 - wake);
    const live = 1 - rest;
    beat.update(L, sec, rest);
    accents.update(dt, !paused || intro, rest * 0.7);
    flavour.blend(Math.min(1, 0.06 * dt));
    driveLook(look, app.lookUser, L, { dynamic: app.lookDynamic, rest, punch: beat.thump, variant: "swarm" });
    // Folds: the kaleidoscope's mirrors (Auto keeps six; 4-16 sets 2-8)
    const fq = look.folds > 0 ? Math.max(2, look.folds / 2) : FOLDS;
    U.uFold.value = fq;
    world.KU.uFold.value = fq;
    const motion = Math.max(0.2, Math.min(2, look.motion));
    const surge = Math.exp(-(L.sinceKick == null ? 9 : L.sinceKick) / 0.14) * beat.on;
    clock += sec * (0.2 + live * (0.5 + 1.4 * surge) * motion);

    // the forms each voice pulls toward (ring = kick and bass, spiral = lead, ribbon = pads, burst = hats)
    const goals = [
      0.25 + 1.2 * Math.max(L.bass || 0, beat.thump) * (fl.ring || 1),
      0.1 + 1.3 * (L.lead || 0) * (fl.spiral || 1),
      0.1 + 1.1 * (L.pad || 0) * (fl.ribbon || 1),
      0.02 + 1.2 * Math.max(0, (L.hats || 0) - 0.25) * (fl.burst || 1),
    ];
    const morph = Math.min(2, look.morph || 1);
    for (let i = 0; i < 4; i += 1) sm.w[i] += (goals[i] * live + (i === 2 ? rest : 0) - sm.w[i]) * Math.min(1, sec * (0.8 + 1.5 * morph));
    // size: a small cluster in the pause, open in the calm, flooding the screen at the peaks
    const goal = (0.4 + live * (0.45 + 0.65 * beat.energy * beat.energy)) * (0.6 + 0.4 * (look.zoom || 1));
    spring(sm.scale, goal + beat.thump * 0.05 * live, 3, sec);
    // the turn: surges on each kick, settles between
    if (L.beat && live > 0.5) sm.spinV += (0.25 + 0.35 * beat.energy) * (Math.random() < 0.85 ? 1 : -1) * (look.spin || 0.5);
    sm.spinV *= Math.exp(-sec * 2.5);
    sm.spin += (sm.spinV + 0.03 * live) * sec;
    // each phrase the kaleidoscope tilts toward you another way
    if (L.beat && live > 0.5 && beat.kicks % 16 === 0) sm.tiltGoal = 0.25 + Math.random() * 0.55;
    spring(sm.tilt, rest > 0.5 ? 0.3 : sm.tiltGoal, 1.2, sec);
    sm.yaw += sec * 0.06 * (0.3 + live);
    sm.hueT += sec * 0.015 * (fl.hueSpeed || 1) * (0.3 + live);

    U.uT.value = clock;
    U.uW.value.set(sm.w[0], sm.w[1], sm.w[2], sm.w[3]);
    for (let b = 0; b < 24; b += 1) U.uBands.value[b] = accents.values[b] * (0.2 + 0.8 * live);
    U.uPop.value = (0.08 + 0.12 * beat.energy) * motion;
    U.uPump.value = beat.thump * 0.06 * motion;
    U.uScale.value = sm.scale.x * 1.15;
    // while it plays: more prisms, each the size it is in the pause but fatter, so they have volume
    sm.many += (live - sm.many) * Math.min(1, sec * 0.8);
    const pauseSize = 0.4 * 1.15 * (0.6 + 0.4 * (look.zoom || 1));
    U.uShard.value = pauseSize;
    U.uThick.value = 1;
    world.fine.geometry.instanceCount = sm.many > 0.01 ? FINE : 0;
    world.FU.uShard.value = pauseSize * 0.55 * Math.min(1, sm.many * 1.5);
    U.uDepthFall.value = sm.many > 0.01 ? world.camera.position.length() : 0;
    U.uSpin.value = sm.spin;
    U.uHue.value = (fl.hueShift || 0) / 360;
    U.uHueT.value = sm.hueT;
    U.uSpread.value = 0.3 + 0.2 * Math.min(2, look.color || 1);
    U.uSat.value = Math.min(1.1, 0.55 + 0.45 * (look.color || 1));
    U.uGlow.value = (0.7 + 0.25 * live + 0.4 * beat.thump) * Math.min(1.6, look.glow || 1);
    const la = clock * 0.25;
    U.uLight.value.set(Math.cos(la) * 0.6, Math.sin(la) * 0.6, 1);
    // the glass tumbles in depth inside the wedge (the tilt), the mirrors turn slowly
    holder.rotation.set(-sm.tilt.x * 0.6 * Math.sin(sm.yaw * 3.0), sm.tilt.x * 0.5 * Math.cos(sm.yaw * 2.0), 0);
    camera.position.set(0, 0, 4.2 - beat.thump * 0.1 * live);
    camera.lookAt(0, 0, 0);
    world.KU.uRot.value = sm.yaw * 0.5;
    const r = st.renderer;
    r.toneMapping = world.THREE.NoToneMapping;
    r.shadowMap.enabled = false;
    r.setRenderTarget(world.rt);
    r.clear();
    r.render(world.scene, camera);
    r.setRenderTarget(null);
    r.render(world.postScene, world.postCam);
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
        freeScene(world.postScene);
        world.rt.dispose();
      }
      world = null;
    },
  };
}
