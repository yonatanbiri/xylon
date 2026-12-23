// Holy Men (sketch): the cover of Holymen's "C4" in 3D. Under a blue arch of twisted plasma strands, a
// chrome man stands with his arms raised, head thrown back, gripping two cords of lightning that run up to
// a great floating head in thermal colours; ribbed pink spheres hang at his sides. The music: light runs
// up the arch's strands with each kick, the lightning strikes anew on every kick and crackles on the hats,
// the man's chest heaves with the kick and his arms pull with the bass, the head glows with the lead,
// the spheres turn and swell. Pause: everything held, the arch breathing slowly.
import { threeStage, createBeat, spring, freeScene } from "../gfx/three-stage.js";
import { fetchData } from "../core/util.js";
import { driveLook } from "../core/drive.js";

const V = 2; // data/sunshine version (the figure is Sunshine's)
const STRANDS = 34;

const ARCH_VS = /* glsl */ `
attribute float aStrand;
varying vec2 vUv;
varying float vStrand;
void main() {
  vUv = uv;
  vStrand = aStrand;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const ARCH_FS = /* glsl */ `
uniform float uT, uPulse, uPulseAge, uGlow, uBreath;
varying vec2 vUv;
varying float vStrand;
void main() {
  // along the arch: 0 at the left foot, 0.5 at the apex, 1 at the right foot
  float s = vUv.x;
  float up = 1.0 - abs(s - 0.5) * 2.0; // 0 at the feet, 1 at the apex
  float h = fract(vStrand * 0.618);
  float flow = 0.5 + 0.5 * sin(s * 30.0 - uT * (1.2 + h * 1.5) + h * 40.0);
  float fib = 0.35 + 0.65 * pow(flow, 3.0);
  // each kick: light runs up both legs of the arch from the feet to the apex
  float front = uPulseAge * 1.6;
  float pulse = uPulse * exp(-pow((up - front) / 0.08, 2.0)) * (1.0 - smoothstep(0.9, 1.2, front));
  vec3 deep = vec3(0.04, 0.16, 0.6);
  vec3 bright = vec3(0.35, 0.75, 1.0);
  vec3 c = mix(deep, bright, fib * (0.4 + 0.6 * h)) * (0.55 + 0.45 * uBreath);
  c += vec3(0.6, 0.85, 1.0) * pulse * 1.6;
  gl_FragColor = vec4(c * uGlow, 1.0);
}`;

function archPath(THREE, s) {
  // a tall pointed arch: s 0..1 from the left foot over the apex to the right foot
  const side = s < 0.5 ? -1 : 1;
  const u = s < 0.5 ? s * 2 : (1 - s) * 2; // 0 at a foot, 1 at the apex
  const a = (u * Math.PI) / 2;
  const x = side * (3.7 - 3.7 * (1 - Math.cos(a)) * 0.98) * (1 - 0.12 * u * u);
  const y = -3.4 + 7.2 * Math.sin(a) ** 0.85;
  return new THREE.Vector3(x * (1 - u * 0.02), y, -1.8 - 0.6 * Math.sin(u * Math.PI));
}

function bolt(a, b, depth, rough, out) {
  // midpoint displacement: a jagged zigzag from a to b
  const pts = [a, b];
  for (let d = 0; d < depth; d += 1) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i += 1) {
      const p = pts[i];
      const q = pts[i + 1];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const nx = -(q[1] - p[1]) / (len || 1);
      const ny = (q[0] - p[0]) / (len || 1);
      const k = (Math.random() - 0.5) * len * rough;
      next.push([(p[0] + q[0]) / 2 + nx * k, (p[1] + q[1]) / 2 + ny * k, (p[2] + q[2]) / 2], q);
    }
    pts.length = 0;
    pts.push(...next);
    rough *= 0.62;
  }
  for (let i = 0; i < pts.length - 1; i += 1) out.push(...pts[i], ...pts[i + 1]);
}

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
  let crackle = 0;
  let lastFrac = 0;
  const cam = { push: { x: 0, v: 0 } };

  Promise.all([threeStage(app), fetchData(`data/sunshine/sunshine.json?v=${V}`), fetchData(`data/sunshine/sunshine.bin?v=${V}`, "arrayBuffer")]).then(([stage, meta, bin]) => {
    if (!alive || !stage || !meta || !bin) return;
    st = stage;
    const { THREE } = stage;
    const scene = new THREE.Scene();

    // the arch: strands twisted round one pointed curve, like a rope of blue plasma
    const archU = { uT: { value: 0 }, uPulse: { value: 0 }, uPulseAge: { value: 9 }, uGlow: { value: 1 }, uBreath: { value: 1 } };
    const archMat = new THREE.ShaderMaterial({ vertexShader: ARCH_VS, fragmentShader: ARCH_FS, uniforms: archU, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
    const arch = new THREE.Group();
    const N = 260;
    for (let i = 0; i < STRANDS; i += 1) {
      const ph = (i / STRANDS) * Math.PI * 2;
      const turns = 1.2 + (i % 5) * 0.35; // long fibres running along the arch, gently twisted
      const rad = 0.24 + 0.16 * ((i * 7) % 11) / 11;
      const pts = [];
      for (let k = 0; k <= N; k += 1) {
        const s = k / N;
        const p = archPath(THREE, s);
        const t = archPath(THREE, Math.min(1, s + 0.002)).sub(archPath(THREE, Math.max(0, s - 0.002))).normalize();
        const nrm = new THREE.Vector3(-t.y, t.x, 0);
        const bz = new THREE.Vector3(0, 0, 1);
        const a = ph + s * Math.PI * 2 * turns;
        const r = rad * (1 + 0.25 * Math.sin(s * 9 + i * 1.7));
        pts.push(p.addScaledVector(nrm, Math.cos(a) * r).addScaledVector(bz, Math.sin(a) * r * 1.4));
      }
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N, 0.007 + 0.006 * ((i * 3) % 4) / 3, 4, false);
      g.setAttribute("aStrand", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1));
      const m = new THREE.Mesh(g, archMat);
      m.frustumCulled = false;
      arch.add(m);
    }
    scene.add(arch);

    // the studio the chrome reflects: blue from the arch, a white light above, pink from the spheres
    const envScene = new THREE.Scene();
    const panel = (color, x, y, z, w, h) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      envScene.add(m);
    };
    panel(new THREE.Color(0.35, 0.55, 1.1), -6, 2, -2, 1.2, 9);
    panel(new THREE.Color(0.35, 0.55, 1.1), 6, 2, -2, 1.2, 9);
    panel(new THREE.Color(1.9, 1.9, 2.0), 0, 1, 7, 6, 4);
    panel(new THREE.Color(2.2, 2.2, 2.3), -3, 3, 6, 3, 5);
    panel(new THREE.Color(1.6, 0.5, 0.25), 3, -1, 6, 1.5, 4);
    panel(new THREE.Color(2.5, 2.5, 2.5), 0, 7, 3, 8, 2);
    panel(new THREE.Color(1.8, 0.4, 1.4), -4, -5, 3, 3, 2);
    panel(new THREE.Color(1.8, 0.4, 1.4), 4, -5, 3, 3, 2);
    panel(new THREE.Color(1.2, 0.5, 0.2), 0, 0, 7, 3, 3);
    const pmrem = new THREE.PMREMGenerator(st.renderer);
    const envRT = pmrem.fromScene(envScene, 0.03);
    pmrem.dispose();
    freeScene(envScene);
    scene.environment = envRT.texture;

    // the figure: Sunshine's X Bot, posed as the cover's man
    const geos = meta.parts.map((p) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(bin, p.position, p.vertices * 3), 3));
      g.setAttribute("normal", new THREE.BufferAttribute(new Int16Array(bin, p.normal, p.vertices * 3), 3, true));
      g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(bin, p.joints, p.vertices * 4), 4));
      g.setAttribute("skinWeight", new THREE.BufferAttribute(new Uint8Array(bin, p.weights, p.vertices * 4), 4, true));
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, p.index, p.triangles * 3), 1));
      return g;
    });
    const figure = (material) => {
      const root = new THREE.Group();
      const armature = new THREE.Group();
      armature.scale.setScalar(meta.armatureScale);
      root.add(armature);
      const bones = meta.bones.map((name) => Object.assign(new THREE.Bone(), { name }));
      bones.forEach((b, k) => {
        b.position.fromArray(meta.rest[k]);
        const p = meta.parents[k];
        (p >= 0 ? bones[p] : armature).add(b);
      });
      const skeleton = new THREE.Skeleton(bones, bones.map((_, k) => new THREE.Matrix4().fromArray(meta.inverseBind, k * 16)));
      const meshes = geos.map((g) => {
        const m = new THREE.SkinnedMesh(g, material);
        m.frustumCulled = false;
        armature.add(m);
        return m;
      });
      root.updateMatrixWorld(true);
      meshes.forEach((m) => m.bind(skeleton, new THREE.Matrix4()));
      const bone = (name) => bones[meta.bones.indexOf(name)];
      return { root, bone, bones };
    };
    // the man: chrome, warm where the light of the head falls, blue in the shadows
    const chrome = new THREE.MeshStandardMaterial({ color: 0xf4f2f0, metalness: 0.92, roughness: 0.26, envMapIntensity: 1.25 });
    const man = figure(chrome);
    man.root.scale.setScalar(2.55);
    man.root.position.set(0, -4.6, 0.3);
    scene.add(man.root);
    for (const b of man.bones) {
      const m = /^(Left|Right)Hand(Index|Middle|Ring|Pinky)(\d)$/.exec(b.name);
      if (m) b.rotation.z = (m[1] === "Left" ? 1 : -1) * 1.1; // fists round the cords
    }
    // the head: a second figure, only its head drawn, huge, in thermal colours
    const thermal = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6, metalness: 0 });
    const headU = { uHeat: { value: 0.5 }, uHeadGlow: { value: 1 } };
    thermal.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, headU);
      shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vBind;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvBind = position;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vBind;\nuniform float uHeat, uHeadGlow;")
        .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (vBind.y < 1.53) discard;")
        .replace(
          "#include <emissivemap_fragment>",
          `#include <emissivemap_fragment>
          // a thermal image: the face hot, orange and red; its edges and the skull cool, blue and violet
          float facing = clamp(dot(normal, vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
          vec2 f = vec2(abs(vBind.x), vBind.y);
          float eyes = exp(-pow((f.x - 0.034) / 0.016, 2.0) - pow((f.y - 1.668) / 0.011, 2.0));
          float brow = exp(-pow((f.y - 1.69) / 0.008, 2.0)) * smoothstep(0.07, 0.02, f.x);
          float nose = exp(-pow(f.x / 0.012, 2.0) - pow((f.y - 1.632) / 0.025, 2.0));
          float mouth = exp(-pow(f.x / 0.03, 2.0) - pow((f.y - 1.6) / 0.006, 2.0));
          float cheek = exp(-pow((f.x - 0.045) / 0.02, 2.0) - pow((f.y - 1.635) / 0.02, 2.0));
          float t = clamp(pow(facing, 1.6) * 0.85 + uHeat * 0.3 - (vBind.y - 1.64) * 1.6 + nose * 0.5 + cheek * 0.35 - eyes * 0.7 - mouth * 0.6 + brow * 0.25, 0.0, 1.0);
          vec3 cold = vec3(0.12, 0.1, 0.55), mid = vec3(0.6, 0.2, 0.7), warm = vec3(1.0, 0.35, 0.08), hot = vec3(1.0, 0.7, 0.3);
          vec3 th = t < 0.4 ? mix(cold, mid, t / 0.4) : t < 0.75 ? mix(mid, warm, (t - 0.4) / 0.35) : mix(warm, hot, (t - 0.75) / 0.25);
          totalEmissiveRadiance += th * 0.9 * uHeadGlow;`
        );
    };
    const head = figure(thermal);
    head.root.scale.setScalar(4.6);
    head.root.position.set(0, 1.55 - 1.64 * 4.6, -1.4);
    scene.add(head.root);

    // the spheres: ribbed pink balls lying on their sides
    const prof = [];
    for (let k = 0; k <= 96; k += 1) {
      const ph = (k / 96) * Math.PI;
      const rib = 0.86 + 0.14 * Math.pow(Math.abs(Math.cos(ph * 5.5)), 0.6);
      prof.push(new THREE.Vector2(Math.sin(ph) * rib * 0.5 + 1e-4, -Math.cos(ph) * 0.5));
    }
    const ballGeo = new THREE.LatheGeometry(prof, 64);
    const ballMat = new THREE.MeshStandardMaterial({ color: 0xf0a8e0, emissive: 0x2a0a26, roughness: 0.25, metalness: 0.1, envMapIntensity: 0.9, transparent: true, opacity: 0.9 });
    const balls = [-1, 1].map((side) => {
      const m = new THREE.Mesh(ballGeo, ballMat);
      m.position.set(side * 2.35, -1.95, 1.0);
      m.rotation.z = (side * Math.PI) / 2;
      m.scale.setScalar(0.8);
      scene.add(m);
      return m;
    });

    // the lightning: two cords from the head's jaw out and down to his fists, arcs to the spheres
    const boltGeo = new THREE.BufferGeometry();
    boltGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6 * 600), 3));
    const boltMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const bolts = new THREE.LineSegments(boltGeo, boltMat);
    bolts.frustumCulled = false;
    scene.add(bolts);
    const glowMat = new THREE.LineBasicMaterial({ color: 0xa890ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    for (const [dx, dy, mat] of [[0.008, 0, boltMat], [0, 0.008, boltMat], [0.018, 0.01, glowMat], [-0.016, -0.012, glowMat], [0.03, -0.02, glowMat], [-0.026, 0.024, glowMat]]) {
      const copy = new THREE.LineSegments(boltGeo, mat);
      copy.frustumCulled = false;
      copy.position.set(dx, dy, 0);
      scene.add(copy);
    }
    scene.add(new THREE.HemisphereLight(0x9098b0, 0x180810, 0.5));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(0.5, 3, 4);
    scene.add(key);
    const blue = new THREE.PointLight(0x4090ff, 6, 0, 1.4);
    blue.position.set(0, 1.5, -1);
    scene.add(blue);

    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 60);
    world = { THREE, scene, camera, arch, archU, man, head, headU, balls, bolts, boltGeo, boltMat, glowMat, envRT, blue };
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

  function restrike() {
    const { THREE, man, head, boltGeo } = world;
    const v = new THREE.Vector3();
    const handL = man.bone("LeftHand").getWorldPosition(new THREE.Vector3());
    const handR = man.bone("RightHand").getWorldPosition(new THREE.Vector3());
    const jawL = head.root.localToWorld(v.set(0.085, 1.6, 0.02)).clone();
    const jawR = head.root.localToWorld(v.set(-0.085, 1.6, 0.02)).clone();
    const out = [];
    // from each side of the head: out sideways, then down to the fist, angular like the cover's
    for (const [jaw, hand] of [[jawL, handL], [jawR, handR]]) {
      const knee = [jaw.x + (hand.x - jaw.x) * 0.75, jaw.y - 0.05, 0];
      bolt([jaw.x, jaw.y, jaw.z], knee, 4, 0.35, out);
      bolt(knee, [hand.x, hand.y, hand.z], 4, 0.45, out);
    }
    for (const [hand, ball] of [[handL, world.balls[1]], [handR, world.balls[0]]]) {
      bolt([hand.x, hand.y, hand.z], [ball.position.x * 0.82, ball.position.y + 0.3, ball.position.z], 4, 0.6, out);
    }
    const arr = boltGeo.attributes.position.array;
    arr.fill(0);
    arr.set(out.slice(0, arr.length));
    boltGeo.setDrawRange(0, Math.min(out.length, arr.length) / 3);
    boltGeo.attributes.position.needsUpdate = true;
  }

  function frame(L) {
    if (!world || !alive) return;
    const { camera, archU, man, head, headU, balls, boltMat, glowMat, blue } = world;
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

    // the man: chest heaves on the kick, the arms pull the cords with the bass, the head thrown back
    const th = Math.max(0, beat.thump) * live * motion;
    const bass = (L.bass || 0) * live;
    man.bone("LeftArm").rotation.z = 0.42 + 0.06 * bass + 0.05 * th;
    man.bone("RightArm").rotation.z = -(0.42 + 0.06 * bass + 0.05 * th);
    man.bone("LeftForeArm").rotation.z = 0.38 - 0.1 * bass;
    man.bone("RightForeArm").rotation.z = -(0.38 - 0.1 * bass);
    man.bone("LeftArm").rotation.y = -0.25;
    man.bone("RightArm").rotation.y = 0.25;
    man.bone("Spine1").rotation.x = -0.08 - 0.06 * th;
    man.bone("Spine2").rotation.x = -0.1 - 0.05 * th;
    man.bone("Neck").rotation.x = -0.25;
    man.bone("Head").rotation.x = -0.55 - 0.08 * (L.lead || 0) * live;
    // the great head looks down on him, turning slightly with the lead
    head.bone("Head").rotation.x = 0.18;
    head.bone("Head").rotation.y = Math.sin(clock * 0.3) * 0.12 * (0.3 + live);
    headU.uHeat.value = 0.35 + 0.5 * (L.lead || 0) * live + 0.3 * th;
    headU.uHeadGlow.value = (0.75 + 0.35 * live) * glow;

    // the arch: light runs up it from the feet on every kick
    if (L.beat && live > 0.5) pulseAge = 0;
    pulseAge += sec;
    archU.uT.value = clock;
    archU.uPulseAge.value = pulseAge;
    archU.uPulse.value = beat.amp * (0.6 + 0.6 * beat.energy) * live;
    archU.uBreath.value = 0.7 + 0.3 * Math.sin(clock * 0.8) * rest + 0.3 * live * (L.pad || 0.5);
    archU.uGlow.value = glow * (0.8 + 0.3 * beat.energy * live);
    blue.intensity = (4 + 6 * Math.exp(-pulseAge * 4) * live) * glow;

    // the lightning: a new strike on every kick, crackles on the off-beat hats, a glow between
    man.root.updateMatrixWorld(true);
    head.root.updateMatrixWorld(true);
    if ((L.beat && live > 0.5) || !world.struck) {
      restrike();
      world.struck = true;
      strike = 1;
    }
    if (lastFrac < 0.5 && beat.frac >= 0.5 && live > 0.5 && (L.hats || 0) > 0.4) {
      restrike();
      crackle = 0.6;
    }
    lastFrac = beat.frac;
    strike *= Math.exp(-sec * 9);
    crackle *= Math.exp(-sec * 12);
    const lit = Math.min(1, 0.25 + 0.15 * beat.energy * live + strike + crackle) * glow;
    boltMat.opacity = Math.min(1, lit);
    glowMat.opacity = Math.min(1, lit * 0.6);

    // the spheres turn and swell
    balls.forEach((b, i) => {
      b.rotation.x += sec * (0.2 + 0.8 * live * (0.5 + beat.energy)) * (i ? 1 : -1);
      b.scale.setScalar(0.8 * (1 + 0.05 * th + 0.03 * bass));
    });

    // the camera: framed on the cover, a slow drift, a push on the kick; Zoom frames it closer
    spring(cam.push, th * 0.25, 18, sec);
    const zoom = Math.max(0.6, Math.min(1.6, look.zoom || 1));
    camera.position.set(Math.sin(clock * 0.07) * 0.3, Math.sin(clock * 0.05) * 0.12 - 0.1, (7.4 - cam.push.x) / zoom);
    camera.lookAt(0, 0, 0);
    const aspect = camera.aspect;
    camera.fov = aspect < 1 ? (2 * Math.atan(Math.tan((40 * Math.PI) / 360) / Math.max(0.5, aspect)) * 180) / Math.PI : 40;
    camera.updateProjectionMatrix();
    const r = st.renderer;
    r.toneMapping = world.THREE.NeutralToneMapping;
    r.toneMappingExposure = 1;
    r.shadowMap.enabled = false;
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
        world.scene.environment = null;
        freeScene(world.scene);
        world.envRT.dispose();
      }
      world = null;
    },
  };
}
