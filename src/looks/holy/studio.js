// The light Holy Men's chrome and glass reflect: a real photographed studio (Poly Haven's "Studio Small 09",
// CC0), tinted cool, with the sleeve's own colours round it: red from below, the violet of the lightning.
import { fetchData } from "../../core/util.js";

const V = 1; // bump when data/holy/studio.bin changes
let data = null;
export function loadStudio() {
  data = data || fetchData(`data/holy/studio.bin?v=${V}`, "arrayBuffer").then((b) => (b ? new Uint8Array(b) : ((data = null), null)));
  return data;
}

// { soft: for three's own materials, cube: sharp, for the glass, dispose() }
export function studio(THREE, renderer, rgbe) {
  const W = 512, H = 256;
  const px = new Uint16Array(W * H * 4);
  const one = THREE.DataUtils.toHalfFloat(1);
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const s = (y * W + x) * 4, d = ((H - 1 - y) * W + x) * 4; // bottom row first
      const e = 2 ** (rgbe[s + 3] - 136);
      for (let c = 0; c < 3; c += 1) px[d + c] = THREE.DataUtils.toHalfFloat(Math.min(40, rgbe[s + c] * e));
      px[d + 3] = one;
    }
  }
  const map = new THREE.DataTexture(px, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  map.colorSpace = THREE.LinearSRGBColorSpace;
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.wrapS = THREE.RepeatWrapping;
  map.needsUpdate = true;
  const scene = new THREE.Scene();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(40, 64, 32), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.1, 1.1, 1.14), side: THREE.BackSide, toneMapped: false }));
  sky.scale.x = -1;
  sky.rotation.y = 1.2;
  scene.add(sky);
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(45, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.07, 0.068, 0.1), side: THREE.BackSide, toneMapped: false })));
  sky.material.blending = THREE.AdditiveBlending;
  sky.material.transparent = true;
  const panel = (r, g, b, x, y, z, w, h) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide, toneMapped: false }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    scene.add(m);
  };
  panel(3.2, 3.3, 3.6, 0, 7, 9, 9, 3.4);
  panel(2.4, 2.4, 2.5, -4.6, 13, -1, 7.5, 13);
  panel(2.4, 2.4, 2.5, 4.6, 13, -1, 7.5, 13);
  panel(2.6, 2.7, 3.0, -9, 2, 6, 2.2, 7);
  panel(2.6, 2.7, 3.0, 9, 2, 6, 2.2, 7);
  panel(0.55, 0.5, 1.3, -4, -1, 10, 1.6, 5);
  panel(0.55, 0.5, 1.3, 4, -1, 10, 1.6, 5);
  panel(0.4, 0.05, 0.015, -7, -8, 5, 6, 4);
  panel(0.4, 0.05, 0.015, 7, -8, 5, 6, 4);
  const cube = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const tone = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  new THREE.CubeCamera(0.1, 100, cube).update(renderer, scene);
  renderer.toneMapping = tone;
  const pm = new THREE.PMREMGenerator(renderer);
  const soft = pm.fromCubemap(cube.texture);
  pm.dispose();
  scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  map.dispose();
  return { soft: soft.texture, cube: cube.texture, dispose() { soft.dispose(); cube.dispose(); } };
}
