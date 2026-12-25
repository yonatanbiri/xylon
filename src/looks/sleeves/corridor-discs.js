// The carved discs of the temple hall: eight figures of sacred geometry, each in a ring of beads and a ring of 24
// petals (one for every channel of the music), with leaves in the corners. Drawn once, in one sheet of 4 x 2.
// red: the fine lines that take the light; green: how far the stone stands out
export const DISC = 640;
export function discs() {
  const S = DISC, R = S * 0.47, make = () => { const c = document.createElement("canvas"); c.width = S * 4; c.height = S * 2; return c.getContext("2d", { willReadFrequently: true }); }, A = make(), B = make(), T = Math.PI * 2;
  const each = (f) => { for (const g of [A, B]) f(g, g === B); };
  const line = (w, path) => each((g, b) => { g.lineWidth = b ? w * 2.6 : w; g.strokeStyle = b ? "rgba(255,255,255,0.75)" : "#fff"; g.beginPath(); path(g); g.stroke(); });
  const circle = (x, y, r, w = 2.6) => line(w, (g) => g.arc(x, y, r, 0, T)), poly = (p, w = 2.6, close = true) => line(w, (g) => { p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (close) g.closePath(); });
  const at = (r, a) => [Math.cos(a) * r, Math.sin(a) * r], ngon = (n, r, a = -Math.PI / 2) => Array.from({ length: n }, (_, i) => at(r, a + (i / n) * T));
  const petals = (n, r0, r1, wide, w = 2.4, turn = 0) => { for (let i = 0; i < n; i += 1) { const a = turn + (i / n) * T, d = (wide * Math.PI) / n, p = at(r0, a), q = at(r1, a), l = at(r0 + (r1 - r0) * 0.5, a - d), m = at(r0 + (r1 - r0) * 0.5, a + d); each((g, b) => { g.beginPath(); g.moveTo(...p); g.quadraticCurveTo(l[0], l[1], ...q); g.quadraticCurveTo(m[0], m[1], ...p); if (b) { g.fillStyle = "rgba(255,255,255,0.5)"; g.fill(); } g.lineWidth = b ? 3 : w; g.strokeStyle = "#fff"; g.stroke(); }); line(w * 0.6, (g) => { g.moveTo(...at(r0 + (r1 - r0) * 0.2, a)); g.lineTo(...at(r0 + (r1 - r0) * 0.72, a)); }); } };
  const r = R * 0.74; // the room inside the rings
  const inside = [
    () => { const q = r / 3; for (let i = -3; i <= 3; i += 1) for (let j = -3; j <= 3; j += 1) { const x = (i + j / 2) * q, y = j * q * 0.8660254; if (Math.hypot(x, y) < 2.05 * q) circle(x, y, q, 2.4); } circle(0, 0, r, 3); }, // the flower of life
    () => { // the Sri Yantra: nine triangles through one another, lotus rings round them
      const k = r * 0.76; for (const [apex, base, half] of [[1, -0.31, 0.95], [0.66, -0.64, 0.74], [0.42, -0.12, 0.5], [0.2, -0.42, 0.44], [-1, 0.31, 0.95], [-0.74, 0.62, 0.76], [-0.55, 0.16, 0.62], [-0.32, 0.44, 0.46], [-0.16, 0.05, 0.2]]) poly([[0, -apex * k], [half * k, -base * k], [-half * k, -base * k]], 2.6);
      circle(0, 0, 4, 5); circle(0, 0, k * 1.01, 2.6); petals(16, k * 1.02, r, 1.8); },
    () => { const q = r / 5, p = [[0, 0], ...ngon(6, 2 * q), ...ngon(6, 4 * q)]; for (let i = 0; i < 13; i += 1) for (let j = i + 1; j < 13; j += 1) poly([p[i], p[j]], 1.5, false); for (const [x, y] of p) circle(x, y, q, 2.8); }, // Metatron's cube
    () => { for (let i = 0; i < 12; i += 1) circle(...at(r * 0.5, (i / 12) * T), r * 0.5, 2.0); circle(0, 0, r, 3); petals(12, r * 0.04, r * 0.26, 0.9); }, // the seed, turned twelve times
    () => { for (const a of [0, 1, 2, 3]) { const q = r * (0.98 - a * 0.2); poly(ngon(3, q), 2.8); poly(ngon(3, q, Math.PI / 2), 2.8); } circle(0, 0, r, 3); petals(6, 0, r * 0.3, 0.9); for (const p of ngon(6, r * 0.78, 0)) circle(p[0], p[1], r * 0.13, 2.2); }, // the star
    () => { petals(24, r * 0.72, r, 0.95); petals(16, r * 0.45, r * 0.72, 0.95); petals(12, r * 0.2, r * 0.45, 0.95); petals(8, r * 0.03, r * 0.2, 0.9); for (const q of [0.2, 0.45, 0.72, 1]) circle(0, 0, r * q, 2.4); }, // a lotus in a lotus
    () => { for (let k = 0; k < 6; k += 1) poly(ngon(4, r * 0.98 * 0.86 ** k, (k * Math.PI) / 8), 2.4); for (let k = 0; k < 6; k += 1) poly(ngon(8, r * 0.98 * 0.84 ** (k + 0.5), (k * Math.PI) / 16), 1.6); circle(0, 0, r, 3); petals(8, 0, r * 0.3, 0.9); }, // squares turning inward
    () => { for (let i = 0; i < 24; i += 1) { const a = (i / 24) * T; line(1.8, (g) => { for (let k = 0; k <= 40; k += 1) { const s = k / 40, p = at(r * s, a + s * 2.1); if (k) g.lineTo(...p); else g.moveTo(...p); } }); line(1.8, (g) => { for (let k = 0; k <= 40; k += 1) { const s = k / 40, p = at(r * s, a - s * 2.1); if (k) g.lineTo(...p); else g.moveTo(...p); } }); } circle(0, 0, r, 3); circle(0, 0, r * 0.16, 2.6); }, // the sunflower's two spirals
  ];
  inside.forEach((draw, i) => {
    each((g, b) => { g.setTransform(1, 0, 0, 1, (i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2); g.save(); g.beginPath(); g.rect(-S / 2, -S / 2, S, S); g.clip(); g.lineJoin = "round"; if (b) { g.fillStyle = "rgba(255,255,255,0.16)"; g.beginPath(); g.arc(0, 0, R, 0, T); g.fill(); } });
    draw(); circle(0, 0, R * 0.765, 2.4); circle(0, 0, R * 0.835, 2.4);
    for (let k = 0; k < 72; k += 1) { const [x, y] = at(R * 0.8, (k / 72) * T); each((g, b) => { g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, R * (b ? 0.026 : 0.012), 0, T); g.fill(); }); }
    petals(24, R * 0.84, R, 1.85, 2.6, T / 48); circle(0, 0, R * 1.005, 2.6);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { each((g) => { g.save(); g.translate((x * S) / 2, (y * S) / 2); }); petals(12, S * 0.02, S * 0.17, 0.95, 2.2); circle(0, 0, S * 0.02, 2.2); each((g) => g.restore()); }
    each((g) => g.restore());
  });
  const a = A.getImageData(0, 0, S * 4, S * 2).data; B.setTransform(1, 0, 0, 1, 0, 0); B.filter = "blur(1.6px)"; B.drawImage(B.canvas, 0, 0); const b = B.getImageData(0, 0, S * 4, S * 2).data, out = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i += 4) { out[i] = a[i + 3] * (a[i] / 255); out[i + 1] = b[i + 3] * (b[i] / 255); out[i + 3] = 255; }
  return { data: out, width: S * 4, height: S * 2 };
}
