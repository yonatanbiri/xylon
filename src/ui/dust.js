// Dust: text made of fine floating particles. The words gather out of drifting dust, sweeping in from
// the left, then hold: most grains stay put and only breathe, a few wander off in small loops and come
// back, so the word is alive but stays sharp. On the kick the grains breathe a little wider. Then they
// dissolve again on the air, drifting up and away. Used for the XYLON mark and the Now playing ident.
// The element keeps its text for layout, links and screen readers; only its paint is hidden while the
// grains draw it, in the element's own colour, so hover and colour transitions still show.

const TAU = Math.PI * 2;
const ease3 = (p) => 1 - (1 - p) * (1 - p) * (1 - p);
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const PER = 12; // floats per grain: home x y, start dx dy, alpha, delay, dur, phase, wander, colour, exit angle, exit dist

export function createDust(el, { pad = 90, spread = 1, wander = 0.12, energy = () => 0 } = {}) {
  if (!el || !document.createElement("canvas").getContext) return null;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const canvas = document.createElement("canvas");
  canvas.className = "dust";
  canvas.setAttribute("aria-hidden", "true");
  el.append(canvas);
  el.classList.add("has-dust");
  const ctx = canvas.getContext("2d");
  const off = document.createElement("canvas");
  const octx = off.getContext("2d", { willReadFrequently: true });
  let sets = []; // { g, n, hosts, state: "in" | "hold" | "out", t0, end, key }
  let raf = 0;
  let kick = 0;
  let size = { w: 0, h: 0, dpr: 1 };

  // every character of every visible text node, drawn where the page laid it out, in its own font;
  // a grain wherever there is ink
  function sample() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const box = el.getBoundingClientRect();
    const w = Math.ceil(box.width + pad * 2);
    const h = Math.ceil(box.height + pad * 2);
    if (w !== size.w || h !== size.h || dpr !== size.dpr) {
      size = { w, h, dpr };
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.cssText = `left:${-pad}px;top:${-pad}px;width:${w}px;height:${h}px`;
    }
    off.width = w * dpr;
    off.height = h * dpr;
    const grains = [];
    const hosts = [];
    const range = document.createRange();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const host = node.parentElement;
      if (!host || host.closest("[hidden]") || !node.data.trim()) continue;
      const cs = getComputedStyle(host);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const fs = parseFloat(cs.fontSize) || 12;
      const step = fs < 13 ? 1 : 2; // device pixels between grains: denser for the small labels
      const upper = cs.textTransform === "uppercase";
      octx.setTransform(dpr, 0, 0, dpr, 0, 0);
      octx.clearRect(0, 0, w, h);
      octx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      octx.textBaseline = "middle";
      octx.textAlign = "left";
      octx.fillStyle = "#fff";
      let x0 = Infinity;
      let y0 = Infinity;
      let x1 = -Infinity;
      let y1 = -Infinity;
      for (let i = 0; i < node.data.length; i += 1) {
        const ch = upper ? node.data[i].toUpperCase() : node.data[i];
        if (!ch.trim()) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const r = range.getBoundingClientRect();
        if (!r.width) continue;
        const x = r.left - box.left + pad;
        const y = (r.top + r.bottom) / 2 - box.top + pad;
        octx.fillText(ch, x, y);
        x0 = Math.min(x0, x - 2);
        x1 = Math.max(x1, r.right - box.left + pad + 2);
        y0 = Math.min(y0, r.top - box.top + pad - 2);
        y1 = Math.max(y1, r.bottom - box.top + pad + 2);
      }
      if (x1 <= x0) continue;
      const px0 = Math.max(0, Math.floor(x0 * dpr));
      const py0 = Math.max(0, Math.floor(y0 * dpr));
      const pw = Math.min(off.width, Math.ceil(x1 * dpr)) - px0;
      const ph = Math.min(off.height, Math.ceil(y1 * dpr)) - py0;
      if (pw <= 0 || ph <= 0) continue;
      const data = octx.getImageData(px0, py0, pw, ph).data;
      const ci = hosts.push(host) - 1;
      for (let y = 0; y < ph; y += step) {
        for (let x = 0; x < pw; x += step) {
          let a = 0;
          for (let yy = y; yy < Math.min(ph, y + step); yy += 1) for (let xx = x; xx < Math.min(pw, x + step); xx += 1) a = Math.max(a, data[(yy * pw + xx) * 4 + 3]);
          if (a < 60) continue;
          grains.push((px0 + x + step / 2) / dpr, (py0 + y + step / 2) / dpr, a / 255, ci, step / dpr);
        }
      }
    }
    // shape each grain's journey: where it comes from, when, how long, how it wanders and leaves
    const n = grains.length / 5;
    const g = new Float32Array(n * PER);
    let minX = Infinity;
    let maxX = -Infinity;
    for (let i = 0; i < n; i += 1) {
      minX = Math.min(minX, grains[i * 5]);
      maxX = Math.max(maxX, grains[i * 5]);
    }
    const spanX = Math.max(1, maxX - minX);
    for (let i = 0; i < n; i += 1) {
      const o = i * PER;
      const hx = grains[i * 5];
      const a = Math.random() * TAU;
      const d = (14 + Math.random() * Math.random() * 70) * spread;
      g[o] = hx;
      g[o + 1] = grains[i * 5 + 1];
      g[o + 2] = Math.cos(a) * d - 26 * spread; // gathers from a cloud drifting in from the left
      g[o + 3] = Math.sin(a) * d * 0.7;
      g[o + 4] = grains[i * 5 + 2];
      g[o + 5] = ((hx - minX) / spanX) * 0.5 + Math.random() * 0.3; // the sweep: left to right
      g[o + 6] = 1.0 + Math.random() * 0.7;
      g[o + 7] = Math.random() * TAU;
      g[o + 8] = Math.random() < wander ? 1.5 + Math.random() * 4.5 : 0; // wanderers: their loop's reach
      g[o + 9] = grains[i * 5 + 3];
      g[o + 10] = -1.2 + (Math.random() - 0.5) * 2.0; // leaves mostly up and to the right
      g[o + 11] = (16 + Math.random() * 60) * spread;
    }
    return { g, n, hosts, dot: Math.max(0.5, (grains[4] || 0.5) * 0.85), key: el.textContent };
  }

  function start() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    const t = now / 1000;
    kick = Math.max(kick * 0.9, Math.min(1, energy() || 0));
    const { w, h, dpr } = size;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (const s of sets) if (s.t0 < 0) s.t0 = t; // a set starts on the first frame that draws it
    sets = sets.filter((s) => !(s.state === "out" && t - s.t0 > s.end));
    for (const s of sets) {
      const ts = t - s.t0;
      if (s.state === "in" && ts > s.end) s.state = "hold";
      const colours = s.hosts.map((hst) => getComputedStyle(hst).color);
      const still = 0.16 + kick * 0.5;
      for (let i = 0; i < s.n; i += 1) {
        const o = i * PER;
        const g = s.g;
        const ph = g[o + 7];
        // holding: breathe in place; the wanderers loop out and back
        let x = g[o] + Math.sin(t * 1.3 + ph) * still;
        let y = g[o + 1] + Math.cos(t * 1.1 + ph * 1.7) * still;
        let a = g[o + 4];
        const reach = g[o + 8];
        if (reach > 0) {
          const out = 0.5 - 0.5 * Math.cos(t * 0.45 + ph * 3.1);
          const r = reach * out * out * (1 + kick * 0.6);
          x += Math.sin(t * 0.7 + ph) * r;
          y += Math.sin(t * 0.53 + ph * 2.3) * r;
          a *= 1 - 0.45 * out;
        }
        if (s.state === "in") {
          const p = Math.min(1, Math.max(0, (ts - g[o + 5]) / g[o + 6]));
          const e = ease3(p);
          const curl = Math.sin(Math.PI * p) * (1 - p) * 0.35;
          x += g[o + 2] * (1 - e) - g[o + 3] * curl;
          y += g[o + 3] * (1 - e) + g[o + 2] * curl;
          a *= smooth(0, 0.55, p);
        } else if (s.state === "out") {
          const p = Math.min(1, Math.max(0, (ts - g[o + 5] * 0.8) / (g[o + 6] * 1.1)));
          const e = p * p;
          const ang = g[o + 10];
          x += Math.cos(ang) * g[o + 11] * e + Math.sin(t * 2.1 + ph) * 3 * e;
          y += Math.sin(ang) * g[o + 11] * e + Math.cos(t * 1.7 + ph) * 3 * e;
          a *= 1 - smooth(0.2, 1, p);
        }
        if (a < 0.01) continue;
        ctx.globalAlpha = Math.min(1, a);
        ctx.fillStyle = colours[g[o + 9]];
        ctx.fillRect(x - s.dot / 2, y - s.dot / 2, s.dot, s.dot);
      }
    }
    ctx.globalAlpha = 1;
    if (sets.length) start();
  }

  // dissolve what is shown, and gather the current text (unless it is already the one holding)
  function show() {
    const holding = sets.find((s) => s.state !== "out");
    if (holding && holding.key === el.textContent) return;
    leave();
    const s = sample();
    if (!s.n) return;
    sets.push({ ...s, state: "in", t0: -1, end: 0.8 + 1.7 });
    start();
  }

  function leave() {
    for (const s of sets) {
      if (s.state === "out") continue;
      s.state = "out";
      s.t0 = -1;
      s.end = 0.8 + 1.9;
    }
    start();
  }

  // the layout changed (a resize): the holding text simply moves to its new place
  function relayout() {
    const holding = sets.find((s) => s.state === "hold");
    if (!holding) return;
    sets = sets.filter((s) => s !== holding);
    const s = sample();
    if (s.n) sets.push({ ...s, state: "hold", t0: -1, end: 0 });
    start();
  }
  let resizeT = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(relayout, 150);
  });

  return { show, hide: leave, get showing() { return sets.some((s) => s.state !== "out"); } };
}
