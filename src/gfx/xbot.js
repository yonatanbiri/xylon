// The X Bot, Sunshine's dancer, shared by the looks that borrow it (Holy Men's man and head, Relic's
// pilot): its data is fetched once per visit, and figure() builds a skinned copy of it in any material.
// The mesh is in metres under an armature scaled 0.01 (bones in cm); the rest rotations are all identity,
// so bone axes are the world's: +Z forward, left on +X. Arms down from the T-pose: LeftArm z negative.
import { fetchData } from "../core/util.js";

export const XBOT_V = 3; // data/sunshine version: bump with sunshine.js when the bake changes

let data = null;

// resolves to { meta, bin }, or null if it could not be fetched (the next call tries again)
export function loadXBot() {
  if (!data) {
    data = Promise.all([fetchData(`data/sunshine/sunshine.json?v=${XBOT_V}`), fetchData(`data/sunshine/sunshine.bin?v=${XBOT_V}`, "arrayBuffer")]).then(([meta, bin]) => {
      if (meta && bin) return { meta, bin };
      data = null;
      return null;
    });
  }
  return data;
}

// the body's parts as geometries: views into the one shared buffer, so never write to them (Sunshine,
// which reshapes its dancers, fetches its own copy); build once per look and share among its figures
export function xbotGeometries(THREE, { meta, bin }) {
  return meta.parts.map((p) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(bin, p.position, p.vertices * 3), 3));
    g.setAttribute("normal", new THREE.BufferAttribute(new Int16Array(bin, p.normal, p.vertices * 3), 3, true));
    g.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(bin, p.joints, p.vertices * 4), 4));
    g.setAttribute("skinWeight", new THREE.BufferAttribute(new Uint8Array(bin, p.weights, p.vertices * 4), 4, true));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, p.index, p.triangles * 3), 1));
    return g;
  });
}

// a figure: { root, bone(name), has(name), bones, meshes }, bound like GLTFLoader does (identity bind matrix)
export function xbotFigure(THREE, { meta }, geos, material, renderOrder = 0) {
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
    m.renderOrder = renderOrder;
    armature.add(m);
    return m;
  });
  root.updateMatrixWorld(true);
  meshes.forEach((m) => m.bind(skeleton, new THREE.Matrix4()));
  const index = (name) => meta.bones.indexOf(name);
  return { root, bones, meshes, bone: (name) => bones[index(name)], has: (name) => index(name) >= 0 };
}
