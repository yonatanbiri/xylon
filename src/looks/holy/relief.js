// The chrome man's fine modelling, drawn where the sleeve has it (its 600-pixel square) and laid on him from
// the front: collarbones, the hollows under them, the chest's edge, ribs, the bands of the belly, the arms'
// long muscles; the orange-red streams that run in the hollows and the violet that lies between.
// One side is drawn; the other mirrors it. Channels: height (0.5 is flat), red, violet.
import { EYE, FOV } from "./place.js";

const X0 = 16, Y0 = 326, W = 280, H = 340, SCALE = 1.5, MID = 294.5;

// [points, half-width, amount]
const HEIGHT = [
  [[[294, 436], [294, 506]], 3.2, -1], [[[294, 506], [294, 666]], 2.4, -0.9],
  [[[289, 434], [272, 430], [254, 427], [236, 430], [212, 427]], 3.6, 1.3],
  [[[288, 446], [272, 446], [258, 440]], 5, -1.4], [[[256, 442], [250, 456]], 5, -0.9],
  [[[291, 497], [274, 503], [252, 498], [232, 484], [216, 466]], 3.6, -1.3],
  [[[286, 462], [240, 446]], 1.6, -0.35], [[[286, 472], [234, 456]], 1.6, -0.4], [[[286, 482], [232, 467]], 1.6, -0.4], [[[285, 490], [238, 480]], 1.6, -0.35],
  [[[268, 510], [265, 530], [266, 556], [267, 590], [274, 666]], 2.8, -1.1],
  [[[292, 526], [280, 528], [267, 533]], 2.6, -1], [[[292, 552], [280, 554], [266, 556]], 2.6, -1], [[[292, 580], [280, 582], [267, 584]], 2.6, -1], [[[292, 618], [270, 624]], 2.6, -0.8],
  [[[290, 510], [274, 516], [256, 534], [244, 556], [237, 580]], 2.6, -0.9],
  [[[224, 494], [240, 505]], 2.2, -0.9], [[[226, 507], [243, 518]], 2.2, -0.9], [[[228, 520], [244, 531]], 2.2, -0.9], [[[230, 534], [242, 545]], 2.2, -0.8],
  [[[232, 556], [250, 590], [262, 640]], 2.6, -0.7], [[[240, 548], [258, 578]], 2, -0.45],
  [[[290, 430], [280, 412], [272, 396]], 2.6, 1], [[[284, 430], [273, 410]], 2.2, -0.9], [[[294, 428], [293, 402]], 2.4, 0.6],
  // the shoulder and the arm
  [[[222, 440], [206, 452], [190, 456]], 3, -1], [[[204, 436], [186, 442], [168, 440]], 2.6, -0.9],
  [[[188, 452], [160, 450], [132, 442]], 2.8, -1], [[[172, 434], [146, 436], [124, 430]], 2, -0.6],
  [[[126, 434], [100, 420], [74, 402], [56, 388]], 2.2, -0.9], [[[118, 442], [92, 428], [66, 408]], 1.8, -0.7], [[[112, 422], [84, 404], [60, 384]], 1.6, -0.6],
];
// [x, y, half-width, half-height, amount]
const MOUNDS = [
  [262, 474, 26, 18, 0.9], [281, 517, 9, 7, 0.8], [280, 541, 10, 10, 0.9], [280, 567, 10, 11, 0.9], [281, 600, 10, 15, 0.8],
  [150, 443, 20, 6, 0.6], [96, 418, 18, 5, 0.5], [210, 440, 12, 9, 0.6],
];
const RED = [
  [[[255, 440], [252, 450], [249, 462], [254, 484], [255, 502], [251, 522], [255, 538], [248, 560], [250, 600], [246, 666]], 1.7, 1],
  [[[256, 441], [251, 456]], 4.4, 1], [[[265, 536], [267, 556], [265, 580], [268, 606], [264, 666]], 1.6, 0.95],
  [[[286, 440], [287, 462], [285, 484]], 1.3, 0.9], [[[228, 436], [240, 430], [256, 428]], 1.8, 0.95], [[[214, 424], [190, 432], [160, 434]], 1.2, 0.8],
  [[[274, 366], [275, 390], [277, 404], [284, 420]], 1.4, 0.9], [[[282, 402], [279, 420], [271, 424]], 1.2, 0.8],
  [[[180, 441], [170, 442]], 3.6, 1], [[[116, 427], [102, 419], [88, 407]], 3.8, 1], [[[74, 398], [58, 384]], 1.6, 0.8], [[[230, 560], [231, 610], [229, 666]], 1.2, 0.8],
  [[[196, 456], [204, 462], [196, 468]], 1.4, 0.7],
];
const VIOLET = [
  [[[288, 447], [272, 448], [260, 442]], 5.5, 1], [[[242, 490], [262, 489]], 4.5, 0.75], [[[290, 525], [268, 529], [250, 531]], 4, 0.8],
  [[[290, 547], [270, 548]], 5.5, 0.8], [[[290, 580], [270, 581]], 4.5, 0.8], [[[250, 544], [243, 552]], 4.5, 0.8], [[[286, 372], [286, 398]], 7, 0.85],
  [[[204, 460], [176, 460], [146, 452]], 6, 0.95], [[[120, 446], [92, 432], [62, 410]], 3, 0.7], [[[222, 470], [240, 484]], 2.6, 0.6],
];

export function reliefMap(THREE) {
  const w = W * SCALE, h = H * SCALE;
  const f = [new Float32Array(w * h), new Float32Array(w * h), new Float32Array(w * h)];
  const wave = (y, a, b) => Math.sin(y * 0.19 + a) * 0.6 + Math.sin(y * 0.47 + b) * 0.4;
  const stroke = (out, [pts, r, k], blend) => {
    const reach = r * 2.6 + 3, ph = pts[0][0] * 1.7 + pts[0][1];
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.max(0, Math.floor((Math.min(...xs) - reach - X0) * SCALE)), x1 = Math.min(w - 1, Math.ceil((Math.max(...xs) + reach - X0) * SCALE));
    const y0 = Math.max(0, Math.floor((Math.min(...ys) - reach - Y0) * SCALE)), y1 = Math.min(h - 1, Math.ceil((Math.max(...ys) + reach - Y0) * SCALE));
    for (let j = y0; j <= y1; j += 1) for (let i = x0; i <= x1; i += 1) {
      const py = j / SCALE + Y0, px0 = i / SCALE + X0, px = px0 + (blend ? 1.7 * wave(py + px0 * 0.3, ph, ph * 2) : 0);
      const wide = blend ? r * (1 + 0.55 * wave(py * 1.3 + px0 * 0.6, ph * 3, ph)) : r;
      let d = 1e9;
      for (let s = 0; s + 1 < pts.length; s += 1) {
        const [ax, ay] = pts[s], bx = pts[s + 1][0] - ax, by = pts[s + 1][1] - ay;
        const t = Math.max(0, Math.min(1, ((px - ax) * bx + (py - ay) * by) / (bx * bx + by * by)));
        d = Math.min(d, Math.hypot(px - ax - bx * t, py - ay - by * t));
      }
      const v = k * Math.exp(-((d / wide) ** 2));
      const q = j * w + i;
      out[q] = blend ? Math.max(out[q], v) : out[q] + v;
    }
  };
  for (const s of HEIGHT) stroke(f[0], s, false);
  for (const [x, y, rx, ry, k] of MOUNDS) for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) f[0][j * w + i] += k * Math.exp(-(((i / SCALE + X0 - x) / rx) ** 2) - ((j / SCALE + Y0 - y) / ry) ** 2);
  for (const s of RED) stroke(f[1], s, true);
  for (const s of VIOLET) stroke(f[2], s, true);
  const px = new Uint16Array(w * h * 4), half = THREE.DataUtils.toHalfFloat;
  for (let q = 0; q < w * h; q += 1) px.set([half(0.5 + 0.235 * f[0][q]), half(Math.min(1, f[1][q])), half(Math.min(1, f[2][q])), 15360], q * 4);
  const t = new THREE.DataTexture(px, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// a point of the man at rest -> its place on the map
export const RELIEF = /* glsl */ `
uniform sampler2D uRelief;
vec2 reliefAt(vec3 p) {
  vec2 s = p.xy * ${(300 / (EYE * Math.tan((FOV * Math.PI) / 360))).toFixed(5)} * ${EYE.toFixed(2)} / (${EYE.toFixed(2)} - p.z);
  s = vec2(300.0 + s.x, 300.0 - s.y);
  s.x = ${MID.toFixed(1)} - abs(s.x - ${MID.toFixed(1)});
  return (s - vec2(${X0.toFixed(1)}, ${Y0.toFixed(1)})) / vec2(${W.toFixed(1)}, ${H.toFixed(1)});
}`;
