// Holy Men: the sleeve of Holymen's "C4" as a living scene, everything where the sleeve has it (holy/place.js).
// Under a pointed arch of glossy red fibre (blue as on the CD every other stretch; holy/arch.js) a chrome man
// stands with his arms out and his head thrown back (holy/man.js); in his fists he holds the electricity that
// runs down from a great head (holy/bolts.js), a real scanned one worn by two hundred holy men, one rising
// through the next on the bar (holy/scan.js, holy/men.js); at his sides two balls of pink glass trail ridged
// tails, tied to his flanks by the same electricity (holy/glass.js). A photographed studio lights it all.
// The music: a strike on every kick, his chest and arms heave with kick and bass, light climbs the arch, the
// head warms with the lead, the spheres turn. Pause: everything held, the cords dim but still alive.
import { threeStage, createBeat, spring, freeScene } from "../gfx/three-stage.js";
import { SECTION } from "../core/util.js";
import { driveLook } from "../core/drive.js";
import { createHead, loadScan } from "./holy/scan.js";
import { createMan, loadMan } from "./holy/man.js";
import { studio, loadStudio } from "./holy/studio.js";
import { createArch } from "./holy/arch.js";
import { createGlass } from "./holy/glass.js";
import { createBolts } from "./holy/bolts.js";
import { at, EYE, FOV } from "./holy/place.js";

const HEAD_AT = [294, 174, -1.6]; // the sleeve's pixel of the head's middle, and its depth
const HEAD_SIZE = 0.406;

export function createHolyMen(app) {
  let alive = true;
  let st = null;
  let world = null;
  const beat = createBeat();
  const look = { glow: 1, pixel: 1, zoom: 1, spin: 1, folds: 0, trail: 1, motion: 1, morph: 1, color: 1, depth: 1 };
  let clock = 0;
  let wake = 0;
  let pulseAge = 9;
  let strike = 0;
  let lastFrac = 0;
  const cam = { push: { x: 0, v: 0 } };

  Promise.all([threeStage(app), loadMan(), loadScan(), loadStudio()]).then(([stage, body, scan, light]) => {
    if (!alive || !stage || !body || !scan || !light) return;
    st = stage;
    const { THREE } = stage;
    const scene = new THREE.Scene();
    const env = studio(THREE, st.renderer, light);
    const arch = createArch(THREE, env, st.renderer);
    const man = createMan(THREE, body, env);
    const glass = createGlass(THREE, env);
    const bolts = createBolts(THREE);
    scene.add(arch.mesh, man.root, ...glass.map((g) => g.group), bolts.mesh);

    // the head: turns about the middle of the skull
    const faces = createHead(THREE, scan, { start: 0 });
    const head = new THREE.Group();
    head.position.set(...at(...HEAD_AT));
    head.scale.setScalar(HEAD_SIZE);
    faces.mesh.position.y = -1.6;
    const turn = new THREE.Group();
    turn.add(faces.mesh);
    head.add(turn);
    scene.add(head);

    // the glow round each fist, behind it, so the fist stands in it
    const oc = document.createElement("canvas");
    oc.width = oc.height = 128;
    const o2 = oc.getContext("2d");
    const im = o2.createImageData(128, 128);
    for (let i = 0; i < 128 * 128; i += 1) {
      const r = Math.hypot((i % 128) - 63.5, Math.floor(i / 128) - 63.5) / 63.5;
      const v = Math.max(0, 1 - r) ** 2 / (1 + 9 * r * r);
      im.data.set([200 + 55 * v, 190 + 65 * v, 255, 255 * v], i * 4);
    }
    o2.putImageData(im, 0, 0);
    const orbTex = new THREE.CanvasTexture(oc);
    // the head's halo: brightest at its outline, gone a little way out
    const hc = document.createElement("canvas");
    hc.width = hc.height = 256;
    const h2 = hc.getContext("2d");
    const hi = h2.createImageData(256, 256);
    for (let i = 0; i < 256 * 256; i += 1) {
      const r = Math.hypot((i % 256) - 127.5, Math.floor(i / 256) - 127.5) / 127.5;
      const v = r < 0.55 ? 1 : Math.max(0, (1 - r) / 0.45) ** 2.2;
      hi.data.set([255, 255, 255, 255 * v], i * 4);
    }
    h2.putImageData(hi, 0, 0);
    const haloTex = new THREE.CanvasTexture(hc);
    const orbs = [0, 1].map(() => {
      const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: orbTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
      o.renderOrder = 1;
      scene.add(o);
      return o;
    });
    // and the soft halo the sleeve gives the head
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: 0x9fa9b4, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    halo.position.set(...at(294, 166, -2.6));
    halo.scale.set(2.95, 3.95, 1);
    halo.renderOrder = -1;
    scene.add(halo);
    // the lightning's light, at the fists and by the flanks; a soft light from the front for the arch
    const flash = [0, 1, 2, 3].map(() => {
      const l = new THREE.PointLight(0xb9acff, 0, 0, 1.8);
      scene.add(l);
      return l;
    });
    const key = new THREE.DirectionalLight(0xfff2e8, 1.5);
    key.position.set(-1.5, 3, 5);
    scene.add(key);

    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
    world = { THREE, scene, camera, env, arch, archU: arch.uniforms, man, head, turn, headU: faces.uniforms, faces, glass, bolts, orbs, halo, flash, redGoal: 1 };
    world.jaw = [faces.jaw(-1), faces.jaw(1)];
    if (window.xylon) window.xylon.holyMen = world;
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
    const { THREE, camera, archU, man, turn, headU, faces, glass, bolts } = world;
    const dt = app.frameDt;
    const sec = Math.min(0.1, dt / 60);
    const paused = app.audio.el.paused;
    const intro = paused && !!app.intro;
    const held = paused && !intro;
    wake += ((held ? 0 : 1) - wake) * Math.min(1, (held ? 0.05 : 0.035) * dt);
    const rest = Math.max(app.rest, 1 - wake);
    const live = 1 - rest;
    beat.update(L, sec, rest);
    driveLook(look, app.lookUser, L, { dynamic: app.lookDynamic, rest, punch: Math.max(0, beat.thump), variant: "swarm" });
    const motion = Math.max(0.2, Math.min(2, look.motion));
    const glow = Math.max(0.4, Math.min(1.8, look.glow));
    clock += sec * (0.3 + 0.7 * live);

    // the man: his chest heaves on the kick, the arms pull at the cords with the bass, the head falls back
    // further with the lead; he breathes always. All of it round the sleeve's pose
    const th = Math.max(0, beat.thump) * live * motion;
    const bass = (L.bass || 0) * live;
    const lead = (L.lead || 0) * live;
    const breath = Math.sin(clock * 1.1);
    const pull = 0.05 * bass * motion + 0.03 * th + 0.012 * breath;
    man.bone("spine03").rotation.x = -0.012 * breath - 0.03 * th;
    man.bone("spine02").rotation.x = -0.012 * breath - 0.035 * th;
    man.bone("spine01").rotation.y = Math.sin(clock * 0.37) * 0.02 * motion;
    man.bone("neck02").rotation.x = -0.03 * th;
    man.bone("head").rotation.x = -0.05 * lead - 0.03 * th + 0.01 * breath;
    man.bone("head").rotation.z = Math.sin(clock * 0.29) * 0.035 * motion;
    for (const [s, sgn] of [["L", 1], ["R", -1]]) {
      man.bone(`clavicle.${s}`).rotation.z = sgn * (0.35 * pull + 0.01 * breath);
      man.bone(`upperarm01.${s}`).rotation.z = sgn * pull * 0.6;
      man.bone(`lowerarm01.${s}`).rotation.z = sgn * pull * 0.9;
      man.bone(`wrist.${s}`).rotation.x = Math.sin(clock * 0.9 + sgn) * 0.03;
    }
    // the great head: a new holy face rises through the old on the bar, every two bars (every four in a
    // break, every bar in a build); it warms with the lead and the kick, drifts a little
    const section = L.section || 0;
    const every = section === SECTION.break ? 16 : section === SECTION.build ? 4 : 8;
    const beatLen = Math.max(0.25, Math.min(1, L.beatLen || 0.43));
    if (L.beat && live > 0.5 && beat.kicks % every === 0) faces.start(beatLen * (section === SECTION.break ? 4 : 2));
    faces.update(sec * (0.15 + 0.85 * live));
    // it looks down on him, turning slightly with the lead
    turn.rotation.x = 0.06;
    turn.rotation.y = Math.sin(clock * 0.3) * 0.13 * (0.4 + 0.6 * live);
    headU.uHeat.value = 0.35 + 0.5 * (L.lead || 0) * live + 0.3 * th;
    headU.uGlow.value = (0.8 + 0.2 * live + 0.12 * th) * glow;

    // the arch: light runs up it from the feet on every kick
    if (L.beat && live > 0.5) pulseAge = 0;
    pulseAge += sec;
    archU.uT.value = clock;
    archU.uAge.value = pulseAge;
    archU.uPulse.value = beat.amp * (0.6 + 0.6 * beat.energy) * live;
    archU.uGlow.value = (0.85 + 0.12 * Math.sin(clock * 0.8) * rest + 0.2 * beat.energy * live) * glow;

    // the electricity: on every kick a strike with two quick return strokes, new branches each time; a small
    // one on the off-beat hats; between them the cords stay lit, as on the sleeve
    if ((L.beat && live > 0.5) || !world.struck) {
      bolts.strike(true);
      world.struck = true;
      world.strokeT = 0;
      world.strokes = [[0, 1], [0.075, 0.6], [0.18, 0.38]];
      world.nextStroke = 1;
    }
    if (lastFrac < 0.5 && beat.frac >= 0.5 && live > 0.5 && (L.hats || 0) > 0.4) {
      world.strokeT = 0;
      world.strokes = [[0, 0.4], [0.06, 0.25]];
      world.nextStroke = 0;
    }
    lastFrac = beat.frac;
    world.strokeT = (world.strokeT ?? 9) + sec;
    const strokes = world.strokes || [];
    while (world.nextStroke < strokes.length && world.strokeT >= strokes[world.nextStroke][0]) {
      bolts.strike(false);
      world.nextStroke += 1;
    }
    let burst = 0;
    for (const [t0, a] of strokes) if (world.strokeT >= t0) burst += a * Math.exp(-(world.strokeT - t0) * 14);
    strike = Math.min(1, burst) * live;
    const hum = (0.62 + 0.12 * beat.energy * live + 0.05 * Math.sin(clock * 5)) * (0.55 + 0.45 * live);
    man.root.updateMatrixWorld(true);
    world.head.updateMatrixWorld(true);
    const p = world.p || (world.p = Array.from({ length: 8 }, () => new THREE.Vector3()));
    ["R", "L"].forEach((s, i) => {
      man.bone(`finger3-1.${s}`).getWorldPosition(p[i]); // where he holds it
      faces.mesh.localToWorld(p[2 + i].copy(world.jaw[i]));
      const g = glass[i];
      p[4 + i].set(g.group.position.x + g.r * 0.72 * g.out, g.group.position.y + g.r * 0.3, g.group.position.z + g.r * 0.6);
      p[6 + i].set(...at(i ? 376 : 222, i ? 512 : 508, 0.25)); // his flanks
      g.uniforms.forEach((u) => u.uBolt.value.copy(p[4 + i]));
      world.orbs[i].position.copy(p[i]);
      world.orbs[i].position.z -= 0.25;
      world.orbs[i].scale.setScalar((1.0 + 0.3 * strike) * Math.sqrt(glow));
      world.orbs[i].material.opacity = Math.min(1, 0.5 * hum + 0.35 * strike);
      world.flash[i].position.copy(p[i]);
      world.flash[i].position.z += 0.35;
      world.flash[i].intensity = (0.35 * hum + 1.6 * strike) * glow;
      world.flash[2 + i].position.copy(p[6 + i]);
      world.flash[2 + i].position.z += 0.2;
      world.flash[2 + i].intensity = (0.4 * hum + 2 * strike) * glow;
    });
    const v = (q) => [q.x, q.y, q.z];
    bolts.update([[v(p[2]), v(p[0])], [v(p[3]), v(p[1])], [v(p[4]), v(p[6])], [v(p[5]), v(p[7])]], clock, sec);
    const dpr = app.view.dpr || 1;
    const bu = bolts.uniforms;
    bu.uMain.value = Math.min(1.5, hum + 0.6 * strike) * Math.min(1.3, glow);
    bu.uBranch.value = Math.min(1.2, strike * 1.2) * glow;
    bu.uScale.value = (1 + 0.45 * strike) * (app.view.height / 800);
    bu.uDpr.value = dpr;
    bu.uRes.value.set(st.renderer.domElement.width, st.renderer.domElement.height);

    // the arch: red as on the sleeve, blue as on the CD; it turns every sixteen bars. Its colour lies on
    // the head's edges, in the chrome and in the glass
    if (L.beat && live > 0.5 && beat.kicks % 64 === 0) world.redGoal = world.redGoal ? 0 : 1;
    archU.uRed.value += (world.redGoal - archU.uRed.value) * Math.min(1, sec * 0.6);
    const red = archU.uRed.value;
    const lit = (0.8 + 0.5 * live * beat.energy + 0.5 * th) * glow;
    headU.uRimCol.value.set(lit * 1.7 * (0.22 + 0.35 * red), lit * 1.7 * (0.55 - 0.43 * red), lit * 1.7 * (1.5 - 1.4 * red));
    headU.uFlash.value = 0.25 * hum + 1.5 * strike;
    man.uniforms.uArchCol.value.setRGB(0.03 + 0.85 * red, 0.3 - 0.27 * red, 0.9 - 0.89 * red).multiplyScalar(lit);
    man.uniforms.uVein.value = Math.min(1, 0.3 * live * beat.energy + 0.8 * th);
    man.uniforms.uGlow.value = 0.85 + 0.15 * glow + 0.1 * strike;
    man.halo.uCol.value.setRGB(0.62, 0.62, 0.78).multiplyScalar((0.45 + 0.35 * strike) * glow);

    world.halo.material.opacity = Math.min(1, (0.26 + 0.2 * strike + 0.1 * lead) * glow);

    // the spheres: they turn, swell a little on the kick; the tails sway
    glass.forEach((g, i) => {
      const o = g.out;
      g.group.position.set(g.base.x, g.base.y + Math.sin(clock * 0.6 + i * 2) * 0.025 * motion, g.base.z);
      g.group.rotation.z = Math.sin(clock * 0.43 + i) * 0.05 * motion;
      g.group.rotation.y = o * Math.sin(clock * 0.31 + i) * 0.08 * motion;
      g.ball.scale.setScalar(1 + 0.035 * th);
      for (const u of g.uniforms) {
        u.uT.value = clock * (0.6 + 0.8 * live) + i * 9;
        u.uGlow.value = (0.85 + 0.15 * live) * Math.sqrt(glow);
        u.uKick.value = th;
        u.uFlash.value = 0.05 * hum + 0.4 * strike;
        u.uArchCol.value.copy(man.uniforms.uArchCol.value);
      }
    });

    // the camera: framed on the cover, a slow drift, a push on the kick; Zoom frames it closer
    spring(cam.push, th * 0.14, 18, sec);
    // (never further back than the sleeve's own frame, unless the Zoom slider asks for it)
    const zoom = Math.max(0.6, Math.min(1, app.lookUser.zoom || 1), Math.min(1.6, look.zoom || 1));
    camera.position.set(Math.sin(clock * 0.07) * 0.22 * motion, Math.sin(clock * 0.05) * 0.08 * motion, (EYE - cam.push.x) / zoom);
    camera.lookAt(0, 0, 0);
    const aspect = camera.aspect;
    camera.fov = aspect < 1 ? (2 * Math.atan(Math.tan((FOV * Math.PI) / 360) / Math.max(0.5, aspect)) * 180) / Math.PI : FOV;
    camera.updateProjectionMatrix();
    const r = st.renderer;
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1;
    r.shadowMap.enabled = false;
    world.faces.prepare(r);
    r.render(world.scene, camera);
  }

  return {
    look,
    frame,
    resize,
    play() {},
    track() {},
    key() {
      return null;
    },
    dispose() {
      alive = false;
      if (st) st.show(false);
      if (world) {
        world.faces.dispose();
        world.man.dispose();
        world.arch.dispose();
        freeScene(world.scene);
        world.env.dispose();
      }
      world = null;
    },
  };
}
