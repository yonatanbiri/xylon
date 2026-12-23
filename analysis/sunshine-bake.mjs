// Bakes the Sunshine look's dancers into data/sunshine/: the robot body (from Three.js's X Bot, a Mixamo
// mannequin) as a compact skinned mesh, and CMU motion-capture dances retargeted onto its skeleton.
//
//   node analysis/sunshine-bake.mjs <Xbot.glb> <out dir> <clip.bvh> [clip.bvh ...]
//
// Retarget: both rigs stand in a T-pose facing +Z with left on +X (the X Bot's rest rotations are all zero;
// every CMU BVH from the 2010 cgspeed conversion starts with a T-pose frame). Each mapped bone takes the
// source bone's world rotation relative to its own T-pose, so the shapes match whatever the bone axes are.
// The hips move by the same ratio as the hip heights; their drift across the floor is taken out (a dancer
// stays on its spot) but the sway is kept.
// Beats: each clip's own pulse is found from the hips' bounce (autocorrelation), and the bottom of each
// bounce near that grid is marked. The look plays a clip from mark to mark, one mark per kick, so every
// step lands on the kick.
// The X Bot's own idle is baked too: the calm pose a dancer eases toward in a breakdown or on pause.
//
// Output: sunshine.json (skeleton, mesh layout, clips) and sunshine.bin (little endian):
//   mesh parts: positions float32 xyz, normals int16 xyz, joints uint8 x4, weights uint8 x4, indices uint16
//   clips: per frame, per animated bone a quaternion int16 x4, then the hips position float32 xyz (cm)

import fs from "fs";
import path from "path";
import { pathToFileURL } from "url";

const THREE_CORE = process.env.THREE_CORE || "/private/tmp/claude-501/s/091111774788/scratchpad/dl/npm/package/build/three.core.js";
const { Quaternion, Vector3, Matrix4, Euler } = await import(pathToFileURL(THREE_CORE).href);

const [glbPath, outDir, ...bvhPaths] = process.argv.slice(2);
if (!glbPath || !outDir || !bvhPaths.length) {
  console.error("usage: node analysis/sunshine-bake.mjs <Xbot.glb> <out dir> <clip.bvh> [...]");
  process.exit(1);
}
const FPS = 30;

// ---------- the robot (glTF binary) ----------
const glb = fs.readFileSync(glbPath);
const jsonLen = glb.readUInt32LE(12);
const gltf = JSON.parse(glb.slice(20, 20 + jsonLen).toString());
const binStart = 20 + jsonLen + 8;
const bin = glb.slice(binStart, binStart + glb.readUInt32LE(20 + jsonLen));
const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function accessor(i) {
  const a = gltf.accessors[i];
  const bv = gltf.bufferViews[a.bufferView];
  const T = COMP[a.componentType];
  const n = SIZE[a.type];
  const stride = bv.byteStride ? bv.byteStride / T.BYTES_PER_ELEMENT : n;
  const base = new T(bin.buffer, bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0), (a.count - 1) * stride + n);
  const out = new (T === Float32Array ? Float32Array : T)(a.count * n);
  for (let k = 0; k < a.count; k += 1) for (let c = 0; c < n; c += 1) out[k * n + c] = base[k * stride + c];
  return { data: out, count: a.count, n, normalized: !!a.normalized, T };
}

const skin = gltf.skins[0];
const jointNodes = skin.joints;
const boneNames = jointNodes.map((i) => gltf.nodes[i].name.replace("mixamorig:", ""));
const nodeParent = new Map();
gltf.nodes.forEach((node, i) => (node.children || []).forEach((c) => nodeParent.set(c, i)));
const parents = jointNodes.map((i) => jointNodes.indexOf(nodeParent.get(i)));
const restT = jointNodes.map((i) => gltf.nodes[i].translation || [0, 0, 0]);
const restR = jointNodes.map((i) => gltf.nodes[i].rotation || [0, 0, 0, 1]);
const maxRot = Math.max(...restR.map((r) => Math.abs(r[0]) + Math.abs(r[1]) + Math.abs(r[2])));
if (maxRot > 1e-4) console.warn("warning: the robot's rest pose has rotations; the retarget assumes none", maxRot);
const ibm = accessor(skin.inverseBindMatrices).data;

const chunks = [];
let offset = 0;
function push(typed) {
  const pad = (4 - (offset % 4)) % 4;
  if (pad) {
    chunks.push(Buffer.alloc(pad));
    offset += pad;
  }
  const at = offset;
  const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
  chunks.push(Buffer.from(buf));
  offset += buf.length;
  return at;
}

const parts = [];
for (const node of gltf.nodes) {
  if (node.mesh == null) continue;
  const prim = gltf.meshes[node.mesh].primitives[0];
  const pos = accessor(prim.attributes.POSITION);
  const nor = accessor(prim.attributes.NORMAL);
  const joints = accessor(prim.attributes.JOINTS_0);
  const weights = accessor(prim.attributes.WEIGHTS_0);
  const index = accessor(prim.indices);
  const count = pos.count;
  const n16 = new Int16Array(count * 3);
  for (let k = 0; k < count * 3; k += 1) n16[k] = Math.round(Math.max(-1, Math.min(1, nor.data[k])) * 32767);
  const j8 = new Uint8Array(count * 4);
  for (let k = 0; k < count * 4; k += 1) j8[k] = joints.data[k];
  // weights to bytes that still sum to 255
  const w8 = new Uint8Array(count * 4);
  for (let v = 0; v < count; v += 1) {
    const w = [0, 1, 2, 3].map((c) => (weights.T === Float32Array ? weights.data[v * 4 + c] : weights.data[v * 4 + c] / (weights.T === Uint8Array ? 255 : 65535)));
    const sum = w.reduce((a, b) => a + b, 0) || 1;
    const q = w.map((x) => Math.round((x / sum) * 255));
    let big = 0;
    for (let c = 1; c < 4; c += 1) if (q[c] > q[big]) big = c;
    q[big] += 255 - q.reduce((a, b) => a + b, 0);
    for (let c = 0; c < 4; c += 1) w8[v * 4 + c] = q[c];
  }
  if (count > 65535) throw new Error("part too big for 16-bit indices");
  const i16 = Uint16Array.from(index.data);
  parts.push({
    name: node.name,
    material: gltf.materials[prim.material].name,
    vertices: count,
    triangles: index.count / 3,
    position: push(pos.data),
    normal: push(n16),
    joints: push(j8),
    weights: push(w8),
    index: push(i16),
  });
}

// ---------- the skeleton the clips drive ----------
const ANIM = ["Hips", "Spine", "Spine1", "Spine2", "Neck", "Head", "LeftShoulder", "LeftArm", "LeftForeArm", "LeftHand", "RightShoulder", "RightArm", "RightForeArm", "RightHand", "LeftUpLeg", "LeftLeg", "LeftFoot", "LeftToeBase", "RightUpLeg", "RightLeg", "RightFoot", "RightToeBase"];
// target bone -> CMU joint
const FROM = { Hips: "Hips", Spine: "LowerBack", Spine1: "Spine", Spine2: "Spine1", Neck: "Neck", Head: "Head" };
for (const side of ["Left", "Right"]) for (const b of ["Shoulder", "Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot", "ToeBase"]) FROM[side + b] = side + b;
const animIdx = ANIM.map((name) => boneNames.indexOf(name));
if (animIdx.includes(-1)) throw new Error("missing bone " + ANIM[animIdx.indexOf(-1)]);

// ---------- BVH ----------
function parseBVH(text) {
  const tokens = text.split(/\s+/).filter(Boolean);
  let p = 0;
  const joints = [];
  const stack = [];
  let channelCount = 0;
  while (tokens[p] !== "MOTION") {
    const t = tokens[p++];
    if (t === "ROOT" || t === "JOINT") {
      joints.push({ name: tokens[p++], parent: stack.length ? stack[stack.length - 1] : -1, offset: null, channels: [], start: 0 });
    } else if (t === "End") {
      p += 1; // Site
      joints.push({ name: "end", parent: stack[stack.length - 1], offset: null, channels: [], start: 0, end: true });
    } else if (t === "{") stack.push(joints.length - 1);
    else if (t === "}") stack.pop();
    else if (t === "OFFSET") joints[joints.length - 1].offset = [+tokens[p++], +tokens[p++], +tokens[p++]];
    else if (t === "CHANNELS") {
      const j = joints[joints.length - 1];
      const n = +tokens[p++];
      j.start = channelCount;
      for (let k = 0; k < n; k += 1) j.channels.push(tokens[p++]);
      channelCount += n;
    }
  }
  p += 1; // MOTION
  p += 1; // Frames:
  const frames = +tokens[p++];
  p += 2; // Frame Time:
  const frameTime = +tokens[p++];
  const data = new Float32Array(frames * channelCount);
  for (let k = 0; k < data.length; k += 1) data[k] = +tokens[p++];
  return { joints, frames, frameTime, channelCount, data }; // end sites stay, so parent indices hold
}

const AX = { X: new Vector3(1, 0, 0), Y: new Vector3(0, 1, 0), Z: new Vector3(0, 0, 1) };
const tmpQ = new Quaternion();
function bvhWorld(bvh, frame) {
  // world rotations and the hips position at one frame
  const row = frame * bvh.channelCount;
  const world = [];
  let hips = null;
  bvh.joints.forEach((j, i) => {
    const q = new Quaternion();
    j.channels.forEach((ch, c) => {
      const v = bvh.data[row + j.start + c];
      if (ch.endsWith("rotation")) q.multiply(tmpQ.setFromAxisAngle(AX[ch[0]], (v * Math.PI) / 180));
    });
    if (j.parent < 0) {
      const get = (axis) => bvh.data[row + j.start + j.channels.indexOf(axis + "position")];
      hips = new Vector3(get("X"), get("Y"), get("Z"));
      world.push(q);
    } else world.push(world[j.parent].clone().multiply(q));
  });
  return { world, hips };
}

function sampleFrames(totalSec, fn) {
  const n = Math.floor(totalSec * FPS);
  const out = [];
  for (let f = 0; f < n; f += 1) out.push(fn(f / FPS));
  return out;
}

// local rotations of the animated bones from their world rotations (the robot's rest is all identity)
function toLocal(worldByName) {
  const world = new Array(boneNames.length);
  const local = [];
  for (let b = 0; b < boneNames.length; b += 1) {
    const parentWorld = parents[b] >= 0 ? world[parents[b]] : new Quaternion();
    const want = worldByName[boneNames[b]];
    if (want) {
      world[b] = want.clone();
      local[b] = parentWorld.clone().invert().multiply(want).normalize();
    } else {
      world[b] = parentWorld.clone();
      local[b] = new Quaternion();
    }
  }
  return animIdx.map((b) => local[b]);
}

function retarget(bvh) {
  const index = new Map(bvh.joints.filter((j) => !j.end).map((j) => [j.name, bvh.joints.indexOf(j)]));
  const rest = bvhWorld(bvh, 0);
  const restInv = rest.world.map((q) => q.clone().invert());
  const scale = restT[boneNames.indexOf("Hips")][1] / rest.hips.y;
  const dur = (bvh.frames - 2) * bvh.frameTime;
  const raw = sampleFrames(dur - 1 / FPS, (sec) => {
    const x = 1 + sec / bvh.frameTime; // frame 0 is the T-pose
    const f = Math.floor(x);
    const a = bvhWorld(bvh, f);
    const b = bvhWorld(bvh, Math.min(bvh.frames - 1, f + 1));
    const t = x - f;
    const worldByName = {};
    for (const name of ANIM) {
      const j = index.get(FROM[name]);
      const qa = a.world[j].clone().multiply(restInv[j]);
      const qb = b.world[j].clone().multiply(restInv[j]);
      worldByName[name] = qa.slerp(qb, t);
    }
    const hips = a.hips.clone().lerp(b.hips, t).sub(new Vector3(rest.hips.x, 0, rest.hips.z)).multiplyScalar(scale);
    return { quats: toLocal(worldByName), hips };
  });
  // take out the drift across the floor: subtract a 2.5 s moving average of the hips' x and z
  const W = Math.round(2.5 * FPS);
  const xs = raw.map((r) => r.hips.x);
  const zs = raw.map((r) => r.hips.z);
  const avg = (arr, i) => {
    let s = 0;
    let n = 0;
    for (let k = Math.max(0, i - W); k <= Math.min(arr.length - 1, i + W); k += 1) {
      s += arr[k];
      n += 1;
    }
    return s / n;
  };
  raw.forEach((r, i) => {
    r.hips.x -= avg(xs, i);
    r.hips.z -= avg(zs, i);
  });
  return raw;
}

// the clip's pulse: each of three signals (the hips' bounce, the legs' speed, the whole body's speed) is
// autocorrelated over 0.28-1.4 s; the strongest wins. Marks walk that grid, each snapped to the signal's
// beat point within a third of a period: the bottom of the bounce, or the moment the legs are stillest
// (a foot planted on the beat).
function findBeats(frames) {
  const n = frames.length;
  const smooth = (arr, w) => arr.map((_, i) => {
    let s = 0;
    let c = 0;
    for (let k = Math.max(0, i - w); k <= Math.min(n - 1, i + w); k += 1) {
      s += arr[k];
      c += 1;
    }
    return s / c;
  });
  const highpass = (arr) => {
    const lo = smooth(arr, Math.round(0.6 * FPS));
    return arr.map((v, i) => v - lo[i]);
  };
  const speed = (bones) => frames.map((f, i) => {
    if (i === 0) return 0;
    let s = 0;
    for (const b of bones) s += f.quats[b].angleTo(frames[i - 1].quats[b]);
    return s * FPS;
  });
  const LEGS = ["LeftUpLeg", "LeftLeg", "LeftFoot", "RightUpLeg", "RightLeg", "RightFoot"].map((name) => ANIM.indexOf(name));
  const ALLB = ANIM.map((_, b) => b);
  const signals = {
    bounce: highpass(frames.map((f) => f.hips.y)),
    legs: highpass(smooth(speed(LEGS), 1)),
    body: highpass(smooth(speed(ALLB), 1)),
  };
  const pearson = (x, lag) => {
    let sa = 0;
    let sb = 0;
    let saa = 0;
    let sbb = 0;
    let sab = 0;
    const m = n - lag;
    for (let i = 0; i < m; i += 1) {
      const a = x[i];
      const b = x[i + lag];
      sa += a;
      sb += b;
      saa += a * a;
      sbb += b * b;
      sab += a * b;
    }
    const cov = sab / m - (sa / m) * (sb / m);
    const va = saa / m - (sa / m) ** 2;
    const vb = sbb / m - (sb / m) ** 2;
    return cov / Math.sqrt(va * vb || 1);
  };
  let best = { r: -1 };
  const report = {};
  for (const [name, x] of Object.entries(signals)) {
    let top = { r: -1, lag: 0 };
    for (let lag = Math.round(0.28 * FPS); lag <= Math.round(1.4 * FPS); lag += 1) {
      const r = pearson(x, lag);
      // a peak, not the slope of a longer one
      if (r > top.r && r >= pearson(x, lag - 1) && r >= pearson(x, lag + 1)) top = { r, lag };
    }
    report[name] = `${(top.lag / FPS).toFixed(2)}s r${top.r.toFixed(2)}`;
    if (top.r > best.r) best = { ...top, name, x };
  }
  const period = best.lag;
  // the beat point: lowest hips for the bounce, stillest legs for the speeds
  const score = best.x.map((v) => -v);
  let first = 0;
  for (let i = 1; i < Math.min(n, period); i += 1) if (score[i] > score[first]) first = i;
  const marks = [first];
  while (true) {
    const guess = marks[marks.length - 1] + period;
    if (guess >= n - 2) break;
    let at = guess;
    const r = Math.round(period / 3);
    for (let i = Math.max(marks[marks.length - 1] + 2, guess - r); i <= Math.min(n - 1, guess + r); i += 1) if (score[i] > score[at]) at = i;
    marks.push(at);
  }
  return { period: period / FPS, strength: best.r, signal: best.name, report, marks };
}

// ---------- the idle from the X Bot's own animation ----------
function bakeIdle() {
  const anim = gltf.animations.find((a) => a.name === "idle");
  const tracks = {};
  for (const ch of anim.channels) {
    const name = gltf.nodes[ch.target.node].name.replace("mixamorig:", "");
    const sampler = anim.samplers[ch.sampler];
    tracks[name + "." + ch.target.path] = { times: accessor(sampler.input).data, values: accessor(sampler.output).data };
  }
  const at = (track, sec, n) => {
    const { times, values } = track;
    let i = 0;
    while (i < times.length - 2 && times[i + 1] <= sec) i += 1;
    const t = Math.max(0, Math.min(1, (sec - times[i]) / Math.max(1e-6, times[i + 1] - times[i])));
    if (n === 4) {
      const a = new Quaternion().fromArray(values, i * 4);
      const b = new Quaternion().fromArray(values, (i + 1) * 4);
      return a.slerp(b, t);
    }
    return new Vector3().fromArray(values, i * 3).lerp(new Vector3().fromArray(values, (i + 1) * 3), t);
  };
  const dur = Math.max(...Object.values(tracks).map((t) => t.times[t.times.length - 1]));
  return sampleFrames(dur, (sec) => ({
    quats: ANIM.map((name) => (tracks[name + ".rotation"] ? at(tracks[name + ".rotation"], sec, 4) : new Quaternion())),
    hips: tracks["Hips.translation"] ? at(tracks["Hips.translation"], sec, 3) : new Vector3(0, restT[0][1], 0),
  }));
}

function writeClip(name, frames, beats) {
  const q = new Int16Array(frames.length * ANIM.length * 4);
  const h = new Float32Array(frames.length * 3);
  frames.forEach((f, i) => {
    f.quats.forEach((quat, b) => {
      // keep w >= 0 so neighbouring frames interpolate the short way after quantising
      const s = quat.w < 0 ? -1 : 1;
      const o = (i * ANIM.length + b) * 4;
      q[o] = Math.round(quat.x * s * 32767);
      q[o + 1] = Math.round(quat.y * s * 32767);
      q[o + 2] = Math.round(quat.z * s * 32767);
      q[o + 3] = Math.round(quat.w * s * 32767);
    });
    h[i * 3] = f.hips.x;
    h[i * 3 + 1] = f.hips.y;
    h[i * 3 + 2] = f.hips.z;
  });
  return { name, frames: frames.length, quats: push(q), hips: push(h), ...beats };
}

const clips = [];
clips.push(writeClip("idle", bakeIdle(), {}));
for (const file of bvhPaths) {
  const bvh = parseBVH(fs.readFileSync(file, "utf8"));
  const frames = retarget(bvh);
  const beats = findBeats(frames);
  const name = path.basename(file, ".bvh");
  const hy = frames.map((f) => f.hips.y);
  console.log(`${name}: ${(frames.length / FPS).toFixed(1)} s, pulse ${beats.period.toFixed(3)} s (${(60 / beats.period).toFixed(0)} bpm) from ${beats.signal} r ${beats.strength.toFixed(2)} [${Object.entries(beats.report).map(([k, v]) => k + ' ' + v).join(', ')}], ${beats.marks.length} marks, hips ${Math.min(...hy).toFixed(0)}-${Math.max(...hy).toFixed(0)} cm`);
  clips.push(writeClip(name, frames, { period: beats.period, strength: +beats.strength.toFixed(3), signal: beats.signal, marks: beats.marks }));
}

fs.mkdirSync(outDir, { recursive: true });
const binOut = Buffer.concat(chunks);
fs.writeFileSync(path.join(outDir, "sunshine.bin"), binOut);
const meta = {
  version: 1,
  fps: FPS,
  bones: boneNames,
  parents,
  rest: restT.map((t) => t.map((v) => +v.toFixed(4))),
  inverseBind: Array.from(ibm, (v) => +v.toFixed(6)),
  armatureScale: 0.01,
  anim: ANIM,
  parts,
  clips,
  source: "Body: X Bot (Mixamo) from the three.js examples. Dances: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), 2010 cgspeed BVH conversion.",
};
fs.writeFileSync(path.join(outDir, "sunshine.json"), JSON.stringify(meta));
console.log(`wrote ${path.join(outDir, "sunshine.bin")} ${(binOut.length / 1024).toFixed(0)} KB, ${parts.map((p) => p.name + " " + p.triangles + " tris").join(", ")}`);
