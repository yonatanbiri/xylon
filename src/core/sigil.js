// The point net: every lit pixel of the sigil artwork (sampled every `step` px) becomes one point,
// with its home position, colour, angle, radius and a stable random seed. The static part is built
// once per step and shared; each look gets its own positions and velocities.

let imageData = null;
const loaded = new Promise((resolve) => {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext("2d");
    g.drawImage(img, 0, 0);
    imageData = g.getImageData(0, 0, c.width, c.height);
    resolve();
  };
  img.onerror = () => resolve();
  img.src = "assets/sigil.jpg";
});
const cache = new Map();

function buildStatic(step) {
  const { data, width, height } = imageData;
  const hx = [];
  const hy = [];
  const hz = [];
  const rr = [];
  const gg = [];
  const bb = [];
  const seed = [];
  const angle = [];
  const radius = [];
  const cx = width / 2;
  const cy = height / 2;
  const maxR = Math.min(cx, cy);
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (r < 18 && g < 18 && b < 18) continue;
      const dx = x - cx;
      const dy = y - cy;
      const nx = (x / width) * 2 - 1;
      const ny = (y / height) * 2 - 1;
      hx.push(nx);
      hy.push(ny);
      const shell = Math.sqrt(Math.max(0.04, 1.08 - Math.min(1.05, nx * nx + ny * ny)));
      hz.push(shell * ((((x * 13 + y * 7) % 100) / 50) - 1));
      rr.push(r);
      gg.push(g);
      bb.push(b);
      seed.push((x * 12.9898 + y * 78.233) % 1);
      angle.push(Math.atan2(dy, dx));
      radius.push(Math.sqrt(dx * dx + dy * dy) / maxR);
    }
  }
  return {
    count: hx.length,
    hx: Float32Array.from(hx),
    hy: Float32Array.from(hy),
    hz: Float32Array.from(hz),
    r: Uint8Array.from(rr),
    g: Uint8Array.from(gg),
    b: Uint8Array.from(bb),
    seed: Float32Array.from(seed),
    angle: Float32Array.from(angle),
    cosa: Float32Array.from(angle, Math.cos),
    sina: Float32Array.from(angle, Math.sin),
    radius: Float32Array.from(radius),
    cosb: Float32Array.from(angle, (a, k) => Math.cos(a + seed[k])),
    sinb: Float32Array.from(angle, (a, k) => Math.sin(a + seed[k])),
    washK: Float32Array.from(rr, (r, k) => 1 - Math.min(1, (Math.max(r, gg[k], bb[k]) - Math.min(r, gg[k], bb[k])) / 78)),
  };
}

// resolves to a fresh net (shared static arrays + own px/py/pz/vx/vy/vz), or null without the image
export async function pointNet(step) {
  await loaded;
  if (!imageData) return null;
  if (!cache.has(step)) cache.set(step, buildStatic(step));
  const s = cache.get(step);
  return {
    ...s,
    px: Float32Array.from(s.hx),
    py: Float32Array.from(s.hy),
    pz: Float32Array.from(s.hz),
    vx: new Float32Array(s.count),
    vy: new Float32Array(s.count),
    vz: new Float32Array(s.count),
  };
}
