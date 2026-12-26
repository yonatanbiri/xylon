// Sleeves: a world for every track, after its sleeve. The covers are only a reference (nothing of them is
// drawn: every scene is made from scratch in a shader); each scene lives in ./sleeves/<id>.js and is
// fetched when its track comes near. The track playing picks the scene (its clip in core/clips.js
// switches to Sleeves when the track starts); a new track crossfades into its own world over a bar or two.
//
// Every scene reads the same music, already shaped here so each one only decides what it moves:
//   uBeats   the beat clock (beats since the start, pulled onto every kick), uBeat where in the beat (0 on the
//            kick), uBar where in the bar
//   uKick    the kick as a cone moves (out at once, back through rest), uPunch the last kick, decaying
//   uBass uPad uLead uHats  the bands, eased; uHeat the passage's intensity; uDrive its drive
//   uCalm    1 in a breakdown, uBuild 1 in a build, uDrop 1 when a drop lands, easing out over a few seconds
//   uT       a music clock in seconds: it runs faster when the music drives, slows in the calm, stops paused
//   uProg    how far into its track (0..1), uLive 1 playing and 0 paused (eased)
import { threeStage, createBeat, freeScene } from "../gfx/three-stage.js";
import { driveLook } from "../core/drive.js";
import { SECTION } from "../core/util.js";
import { ride } from "./sleeves/climb.js";

// which scene each track opens (by track number); tracks with a world elsewhere (Holy Men, Zen, Ember) and
// the intro have none, and show the next track's scene if Sleeves is picked by hand
export const SLEEVES = {
  1: "vortex", 2: "glider", 3: "cloud", 4: "cave", 5: "cave", 6: "temple", 7: "chakra", 8: "corridor", 9: "gilded",
  10: "firewhirl", 11: "pearls", 12: "fronds", 13: "blossom", 14: "tantra", 16: "fronds", 17: "splinters",
  20: "terrace", 21: "seed", 22: "playa", 23: "cabinet", 24: "chrome", 25: "torii", 26: "membrane",
  27: "vertigo", 28: "outline", 29: "specimen",
};
const LOADERS = {
  vortex: () => import("./sleeves/vortex.js"), terrace: () => import("./sleeves/terrace.js"), glider: () => import("./sleeves/glider.js"), liquid: () => import("./sleeves/liquid.js"), cloud: () => import("./sleeves/cloud.js"), spores: () => import("./sleeves/spores.js"), cave: () => import("./sleeves/cave.js"),
  smoke: () => import("./sleeves/smoke.js"), temple: () => import("./sleeves/temple.js"), chakra: () => import("./sleeves/chakra.js"),
  corridor: () => import("./sleeves/corridor.js"), gilded: () => import("./sleeves/gilded.js"), firewhirl: () => import("./sleeves/firewhirl.js"),
  pearls: () => import("./sleeves/pearls.js"), fronds: () => import("./sleeves/fronds.js"), blossom: () => import("./sleeves/blossom.js"),
  tantra: () => import("./sleeves/tantra.js"), bamboo: () => import("./sleeves/bamboo.js"), splinters: () => import("./sleeves/splinters.js"), cyclone: () => import("./sleeves/cyclone.js"),
  seed: () => import("./sleeves/seed.js"), shaft: () => import("./sleeves/shaft.js"), playa: () => import("./sleeves/playa.js"), cabinet: () => import("./sleeves/cabinet.js"),
  chrome: () => import("./sleeves/chrome.js"), torii: () => import("./sleeves/torii.js"), membrane: () => import("./sleeves/membrane.js"),
  vertigo: () => import("./sleeves/vertigo.js"), outline: () => import("./sleeves/outline.js"), specimen: () => import("./sleeves/specimen.js"),
};
// a hall that ends in an open mouth: the next track's scene is seen through it (where the hall's alpha is not 1) until
// the eye has gone out (its state.through), and then it is simply there: no fade
const MOUTHS = { corridor: "gilded", chakra: "corridor" };
export const SCENE_IDS = Object.keys(LOADERS);

// the shared head of every scene's shader: the music, the view, noise, and small tools
export const PRELUDE = /* glsl */ `
uniform vec2 uRes;
uniform float uTime, uT, uBeats, uBeat, uBar, uKick, uPunch, uBass, uPad, uLead, uHats, uHeat, uDrive;
uniform float uCalm, uBuild, uDrop, uLive, uProg, uSeed, uMotion, uZoom;
varying vec2 vUv;
#define PI 3.14159265
#define TAU 6.2831853
float hash11(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 hash22(vec2 p) { float n = hash21(p); return vec2(n, hash21(p + n * 19.19)); }
float hash31(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
}
float noise3(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash31(i), hash31(i + vec3(1, 0, 0)), f.x), mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x), mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm2(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; a *= 0.5; } return s; }
float fbm3(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise3(p); p = p * 2.03 + 7.3; a *= 0.5; } return s; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
float sat(float x) { return clamp(x, 0.0, 1.0); }
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
vec3 hsv(float h, float s, float v) { vec3 k = clamp(abs(fract(h + vec3(0.0, 2.0, 1.0) / 3.0) * 6.0 - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1.0), k, s); }
`;

const VS = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const tail = (body) => `${PRELUDE}
${body}
void main() {
  vec2 p = (vUv - 0.5) * uRes / min(uRes.x, uRes.y); // the short side spans -0.5..0.5 (a phone held upright sees all of it)
  vec3 col = scene(p);
  col += (hash21(vUv * uRes + fract(uTime)) - 0.5) / 255.0; // dither: no banding in the dark gradients
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}`;

const COMPOSE_FS = /* glsl */ `
uniform sampler2D uA, uB;
uniform float uMix, uGlow, uColor, uFade, uGate;
varying vec2 vUv;
// a scene drawn below the screen's resolution is laid in with a Catmull-Rom (sharp bicubic) upscale in five
// taps, not a soft linear one; at full resolution it lands on the texel centres and is exact
vec3 sharp(sampler2D tex, vec2 uv) {
  vec2 size = vec2(textureSize(tex, 0));
  vec2 sp = uv * size;
  vec2 t1 = floor(sp - 0.5) + 0.5;
  vec2 f = sp - t1;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f));
  vec2 w1 = 1.0 + f * f * (-2.5 + 1.5 * f);
  vec2 w2 = f * (0.5 + f * (2.0 - 1.5 * f));
  vec2 w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2;
  vec2 p0 = (t1 - 1.0) / size, p3 = (t1 + 2.0) / size, p12 = (t1 + w2 / w12) / size;
  vec3 r = texture2D(tex, vec2(p12.x, p0.y)).rgb * (w12.x * w0.y)
    + texture2D(tex, vec2(p0.x, p12.y)).rgb * (w0.x * w12.y)
    + texture2D(tex, p12).rgb * (w12.x * w12.y)
    + texture2D(tex, vec2(p3.x, p12.y)).rgb * (w3.x * w12.y)
    + texture2D(tex, vec2(p12.x, p3.y)).rgb * (w12.x * w3.y);
  return max(r / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), 0.0);
}
void main() {
  vec3 a = sharp(uA, vUv);
  vec3 b = uMix < 0.999 || uGate > 0.5 ? sharp(uB, vUv) : a;
  vec3 c = mix(b, a, uGate > 0.5 ? texture2D(uA, vUv).a : uMix) * uGlow;
  c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, uColor);
  gl_FragColor = vec4(max(c, 0.0) * uFade, 1.0);
}`;

let white = false;
const paper = (on) => { if (on !== white) document.body.classList.toggle("on-white", (white = on)); };

export function createSleeves(app) {
  let alive = true;
  let st = null;
  let world = null;
  const beat = createBeat();
  const look = { glow: 1, pixel: 1, zoom: 1, spin: 1, folds: 0, trail: 0, motion: 1, morph: 1, color: 1, depth: 1 };
  const mods = {}; // loaded scene modules
  const mats = {}; // compiled scene materials
  let cur = null; // { id, mat }
  let prev = null;
  let mixS = 1;
  let restS = 1;
  let appear = 0;
  let clock = 0;
  let t = 0;
  let dropS = 0;
  let punch = 0;
  let wanted = null;
  let guest = null; // the scene seen through a mouth
  let early = 0; // a scene that opens before its own track (lead: seconds): how far the track still playing is
  const sm = { bass: 0, pad: 0, lead: 0, hats: 0, calm: 0, build: 0 };
  const ease = (k, v, up, down, sec) => (sm[k] += (v - sm[k]) * Math.min(1, sec * (v > sm[k] ? up : down)));

  const sceneFor = (index) => {
    const list = app.tracks.list;
    for (let i = Math.max(0, index); i < list.length + 2; i += 1) {
      const tr = list[i % list.length];
      const id = tr && SLEEVES[tr.number || i + 1];
      if (id) return id;
    }
    return "liquid";
  };

  const U = {
    uRes: { value: null }, uTime: { value: 0 }, uT: { value: 0 }, uBeats: { value: 0 }, uBeat: { value: 0 }, uBar: { value: 0 },
    uKick: { value: 0 }, uPunch: { value: 0 }, uBass: { value: 0 }, uPad: { value: 0 }, uLead: { value: 0 }, uHats: { value: 0 },
    uHeat: { value: 0.4 }, uDrive: { value: 0.3 }, uCalm: { value: 0 }, uBuild: { value: 0 }, uDrop: { value: 0 }, uLive: { value: 0 },
    uProg: { value: 0 }, uSeed: { value: 0 }, uMotion: { value: 1 }, uZoom: { value: 1 }, uTrack: { value: 0 },
  };

  function material(id) {
    if (mats[id] || !world || !mods[id]) return mats[id];
    const { THREE } = world;
    const m = mods[id];
    const own = {};
    for (const [k, v] of Object.entries(m.uniforms || {})) own[k] = { value: typeof v === "function" ? v(THREE) : v };
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: tail(m.fs), uniforms: { ...U, ...own }, depthTest: false, depthWrite: false, toneMapped: false });
    const scene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    quad.frustumCulled = false;
    scene.add(quad);
    mats[id] = { id, mat, scene, own, mod: m, state: {} };
    if (m.build) m.build(THREE, scene, U, mats[id].state); // a scene may add meshes of its own over the picture
    // compile it now, off the frame if the browser can, so its first frame never stalls the picture
    if (st.renderer.compileAsync) st.renderer.compileAsync(scene, world.camera).catch(() => {});
    return mats[id];
  }

  function load(id) {
    if (!id || mods[id] || !LOADERS[id]) return;
    mods[id] = null;
    LOADERS[id]()
      .then((m) => {
        if (!alive) return;
        mods[id] = m.default;
        if (world) material(id);
      })
      .catch(() => delete mods[id]);
  }

  function want(id) {
    wanted = id;
    load(id);
  }

  threeStage(app).then((stage) => {
    if (!alive || !stage) return;
    st = stage;
    const { THREE } = stage;
    U.uRes.value = new THREE.Vector2(1, 1);
    const opts = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, generateMipmaps: false };
    const rtA = new THREE.WebGLRenderTarget(4, 4, opts);
    const rtB = new THREE.WebGLRenderTarget(4, 4, opts);
    const CU = { uA: { value: rtA.texture }, uB: { value: rtB.texture }, uMix: { value: 1 }, uGlow: { value: 1 }, uColor: { value: 1 }, uFade: { value: 0 }, uGate: { value: 0 } };
    const compose = new THREE.Scene();
    const cq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: COMPOSE_FS, uniforms: CU, depthTest: false, depthWrite: false, toneMapped: false }));
    cq.frustumCulled = false;
    compose.add(cq);
    world = { THREE, camera: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), rtA, rtB, CU, compose, U, mats };
    if (window.xylon) window.xylon.sleeves = Object.defineProperty(Object.assign(world, { show: (id) => want(id), ids: SCENE_IDS }), "cur", { get: () => cur && cur.id });
    for (const id of Object.keys(mods)) if (mods[id]) material(id);
    resize();
    st.show(true);
  });

  function resize() {
    if (!st || !world) return;
    st.size(app.view);
  }

  // each scene draws at its own resolution (scale: pixels per CSS pixel, 2 = the full resolution of a
  // retina screen), laid in with the sharp upscale in COMPOSE_FS
  function sizeFor(entry, rt) {
    const v = app.view;
    // its own resolution, and a step less whenever the app takes one. The scale is set for a laptop's window: a phone's has a
    // quarter of the area and is held close, so it is drawn finer there, for less than the laptop's work, and never coarser than 1
    const small = Math.max(1, Math.sqrt((0.6 * 1440 * 900) / (v.width * v.height))), full = Math.min(v.dpr / v.quality, (entry.mod.scale || 1.25) * small), k = Math.max(Math.min(1, full), full * v.quality);
    const w = Math.max(2, Math.round(v.width * k));
    const h = Math.max(2, Math.round(v.height * k));
    const samples = entry.mod.samples || 0; // smooth edges for a scene built of meshes
    if (rt.samples !== samples) { rt.dispose(); rt.samples = samples; }
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    return rt;
  }

  function draw(entry, rt, L, sec, box) {
    sizeFor(entry, rt);
    rt.scissorTest = !!box; // only the part of it that will be seen
    if (box) { const x = Math.max(0, Math.floor(box[0] * rt.width) - 4), y = Math.max(0, Math.floor(box[1] * rt.height) - 4); rt.scissor.set(x, y, Math.max(1, Math.min(rt.width, Math.ceil(box[2] * rt.width) + 4) - x), Math.max(1, Math.min(rt.height, Math.ceil(box[3] * rt.height) + 4) - y)); }
    U.uRes.value.set(rt.width, rt.height);
    // a still scene (still: how far out it is seen from) keeps its zoom and pace: only the sliders move them
    const still = entry.mod.still, user = app.lookUser || {};
    U.uZoom.value = still ? still * Math.max(0.6, Math.min(1.5, user.zoom || 1)) : Math.max(0.6, Math.min(1.5, look.zoom || 1));
    U.uMotion.value = Math.max(0.2, Math.min(2, (still ? user.motion : look.motion) || 1));
    // a scene on its way out stays where its own track ended, while the next one begins
    const prog = U.uProg.value, track = U.uTrack.value;
    if (entry === cur || entry.prog === undefined) { entry.prog = prog; entry.track = track; } else if (early && entry === prev) entry.prog = early; // its track is still playing
    U.uProg.value = entry.prog; U.uTrack.value = entry.track;
    if (entry.mod.frame) entry.mod.frame(entry.own, U, L, sec, entry.state, st.renderer);
    st.renderer.setRenderTarget(rt);
    st.renderer.render(entry.scene, world.camera);
    U.uProg.value = prog; U.uTrack.value = track;
  }

  function frame(L) {
    if (!world || !alive) return;
    const dt = app.frameDt;
    const sec = Math.min(0.1, dt / 60);
    const paused = app.audio.el.paused;
    const intro = paused && !!app.intro;
    const restGoal = Math.max(app.rest, paused && !intro ? 1 : 0);
    restS += (restGoal - restS) * Math.min(1, sec * (restGoal > restS ? 1.2 : 0.9));
    const live = 1 - restS;
    appear = Math.min(1, appear + sec / 1.4);
    beat.update(L, sec, restS);
    driveLook(look, app.lookUser, L, { dynamic: app.lookDynamic, rest: restS, punch: Math.max(0, beat.thump), variant: "swarm" });

    // the music, shaped once for every scene
    const beatLen = Math.max(0.25, L.beatLen || 0.43);
    clock += (sec / beatLen) * live;
    if (L.beat && live > 0.5) clock += Math.max(-0.33, Math.min(0.33, (Math.round(clock) - clock) * 0.5));
    if (L.beat && live > 0.5) punch = beat.amp;
    punch *= Math.exp(-sec * 3.2);
    if (beat.drop) dropS = 1;
    dropS = Math.max(0, dropS - sec / 4);
    ease("bass", (L.bass || 0) * live, 6, 1.6, sec);
    ease("pad", (L.pad || 0) * live, 2, 0.8, sec);
    ease("lead", (L.lead || 0) * live, 4, 1.2, sec);
    ease("hats", (L.hats || 0) * live, 8, 2.5, sec);
    ease("calm", L.section === SECTION.break ? 1 : 0, 0.5, 0.35, sec);
    ease("build", L.section === SECTION.build ? 1 : 0, 0.6, 0.6, sec);
    const motion = Math.max(0.2, Math.min(2, look.motion || 1));
    t += sec * (0.12 + live * (0.45 + 0.75 * beat.energy) * (1 - 0.4 * sm.calm)) * motion;
    U.uTime.value += sec;
    U.uT.value = t;
    U.uBeats.value = clock;
    U.uBeat.value = beat.frac;
    U.uBar.value = beat.bar;
    U.uKick.value = Math.max(0, beat.thump);
    U.uPunch.value = punch * live;
    U.uBass.value = sm.bass;
    U.uPad.value = sm.pad;
    U.uLead.value = sm.lead;
    U.uHats.value = sm.hats;
    U.uHeat.value = beat.energy * live + 0.25 * (1 - live);
    U.uDrive.value = beat.drive * live;
    U.uCalm.value = sm.calm;
    U.uBuild.value = sm.build;
    U.uDrop.value = dropS * dropS * (3 - 2 * dropS);
    U.uLive.value = live;
    const tl = app.tracks;
    const tr = tl.list[tl.current];
    U.uTrack.value = tr ? tr.number || tl.current + 1 : 0;
    U.uProg.value = tr && tr.duration ? Math.max(0, Math.min(1, (app.audio.position() - tr.start) / tr.duration)) : 0;

    // a scene may open before its track does (lead: how many seconds), its uProg counting up to 0 from below
    const after = tl.list[tl.current + 1], id_ = after && SLEEVES[after.number || tl.current + 2], lead = id_ && mods[id_] && mods[id_].lead, left = tr && tr.duration ? tr.start + tr.duration - app.audio.position() : 1e9;
    const here = tr && sceneFor(tl.current), hall = here && MOUTHS[here] === id_ ? mats[here] : null, was = guest && guest.id;
    if (here && MOUTHS[here] === id_ && lead && left < lead) { load(here); material(here); } // (its floor's lights go on outside)
    const inside = here && MOUTHS[here] === id_ && (here !== "corridor" || (left > 11 && !(left < 16 && hall && hall.state.through))); guest = null;
    if (lead && left < lead && left > 0 && mats[id_] && inside) { early = 0; if (wanted !== here) want(here); if (cur && cur === hall) { guest = mats[id_]; guest.prog = -left / after.duration; guest.track = after.number || tl.current + 2; } }
    else if (lead && left < lead && left > 0 && mats[id_]) { early = Math.max(1e-6, U.uProg.value); if (wanted !== id_) want(id_); U.uProg.value = -left / after.duration; U.uTrack.value = after.number || tl.current + 2; }
    else { if (early && tr && wanted !== sceneFor(tl.current)) want(sceneFor(tl.current)); early = 0; }
    // the scene: the track's own; the next track's is fetched and compiled ahead
    if (!wanted) want(sceneFor(tl.current));
    if (U.uProg.value > 0.4 || U.uProg.value < 0) load(sceneFor(tl.current + 1));
    const next = wanted && material(wanted);
    if (next && (!cur || cur.id !== next.id)) {
      prev = cur;
      cur = next;
      if (was === cur.id) prev = null; // the eye has gone out through the mouth into it
      if (prev && MOUTHS[cur.id] === prev.id) { prev = null; cur.state.through = false; } // gone back inside: what waits outside must not be seen before the way up to it
      mixS = prev ? 0 : 1;
      U.uSeed.value = Math.random() * 10;
    }
    if (!cur) return;
    mixS = Math.min(1, mixS + sec / (2.2 * Math.max(0.6, beatLen * 4) / 1.6));
    const r = st.renderer;
    r.toneMapping = world.THREE.NoToneMapping;
    draw(cur, world.rtA, L, sec);
    if (guest) draw(guest, world.rtB, L, sec, cur.state.box === undefined ? ride.box : cur.state.box);
    world.CU.uGate.value = guest ? 1 : 0;
    const fading = prev && mixS < 1;
    if (fading) draw(prev, world.rtB, L, sec);
    else prev = null;
    r.setRenderTarget(null);
    const m = mixS * mixS * (3 - 2 * mixS);
    world.CU.uMix.value = fading ? m : 1;
    // the Glow slider only: the scenes answer the music themselves, and a whole frame brightening on the
    // kick reads as a flash (and clips a bright scene to white)
    world.CU.uGlow.value = Math.min(1.6, Math.max(0.3, (app.lookUser && app.lookUser.glow) || 1));
    const tone = (e) => (e && e.mod.still ? (app.lookUser && app.lookUser.color) ?? 1 : look.color ?? 1); // a still scene's colours never swell with the music
    world.CU.uColor.value = Math.max(0, Math.min(1.8, fading ? tone(prev) + (tone(cur) - tone(prev)) * m : tone(cur)));
    world.CU.uFade.value = appear * appear * (3 - 2 * appear);
    paper(!!(cur && cur.mod.white && mixS > 0.5 && restS < 0.5)); // a white page: the names and the buttons over it turn dark
    r.setClearColor(0x000000, 1);
    r.render(world.compose, world.camera);
  }

  return {
    look,
    frame,
    resize,
    play() {},
    track(index) {
      want(sceneFor(index));
    },
    key() {
      return null;
    },
    dispose() {
      paper(false);
      alive = false;
      if (st) st.show(false);
      if (world) {
        for (const m of Object.values(mats)) freeScene(m.scene);
        freeScene(world.compose);
        world.rtA.dispose();
        world.rtB.dispose();
      }
      world = null;
    },
  };
}
