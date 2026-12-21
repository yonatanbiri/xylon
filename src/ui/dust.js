// Dust: names that gather out of floating particles and settle into their own regular type, then
// dissolve back into particles when they leave. Each arrival has a choreography (how the grains come
// in) and each departure its own (how they go), and the music shapes both: the calm brings them in
// slowly from close by, the intense quickly from far, bursts wait for the next beat, letters land
// on the beat one by one, and every kick jolts the grains still in flight. Once the grains have
// landed the real text fades in over them, so the name reads in its regular font; as it leaves the
// text gives way to its grains again. Used for the XYLON mark and the Now playing ident.
// The element keeps its text for layout, links and screen readers; its paint is mixed in through
// --dust-solid (0 hidden, 1 the regular text), so hover and colour transitions still show.

const TAU = Math.PI * 2;
export const GATHERS = ["sweep", "vortex", "rain", "rise", "burst", "letters"];
export const EXITS = ["smoke", "wind", "fall", "implode", "scatter", "sparkle", "swirl"];
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const ease3 = (p) => 1 - (1 - p) ** 3;
const easeExpo = (p) => (p >= 1 ? 1 : 1 - 2 ** (-10 * p));
const easeBack = (p) => {
  const c = 1.25;
  return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2;
};
// grain fields: home x y, colour, alpha, across (0 left .. 1 right), letter, r1 r2 r3 r4, phase, size
const PER = 12;

export function createDust(el, { pad = 90, reach = 1, levels = () => null } = {}) {
  if (!el || !document.createElement("canvas").getContext) return null;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const canFade = !!(window.CSS && CSS.supports && CSS.supports("color", "color-mix(in srgb, red 50%, transparent)"));
  const canvas = document.createElement("canvas");
  canvas.className = "dust";
  canvas.setAttribute("aria-hidden", "true");
  el.append(canvas);
  el.classList.add("has-dust");
  const ctx = canvas.getContext("2d");
  const off = document.createElement("canvas");
  const octx = off.getContext("2d", { willReadFrequently: true });
  let sets = []; // { g, n, hosts, cx, cy, key, state: "in" | "hold" | "out", t0, end, plan }
  let raf = 0;
  let kick = 0;
  let solidNow = -1;
  let size = { w: 0, h: 0, dpr: 1 };

  function setSolid(v) {
    const s = canFade ? Math.round(clamp01(v) * 1000) / 1000 : 0;
    if (s === solidNow) return;
    solidNow = s;
    el.style.setProperty("--dust-solid", String(s));
  }

  // every character of every visible text node, drawn where the page laid it out, in its own font;
  // a grain wherever there is ink
  function sample() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const box = el.getBoundingClientRect();
    // never narrower than a name still on its way out, so its grains are not cut off
    const busy = sets.length > 0 && dpr === size.dpr;
    const w = Math.max(Math.ceil(box.width + pad * 2), busy ? size.w : 0);
    const h = Math.max(Math.ceil(box.height + pad * 2), busy ? size.h : 0);
    if (w !== size.w || h !== size.h || dpr !== size.dpr) {
      size = { w, h, dpr };
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.cssText = `left:${-pad}px;top:${-pad}px;width:${w}px;height:${h}px`;
    }
    off.width = w * dpr;
    off.height = h * dpr;
    const raw = [];
    const hosts = [];
    const range = document.createRange();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let letter = 0;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const host = node.parentElement;
      if (!host || host.closest("[hidden]") || !node.data.trim()) continue;
      const cs = getComputedStyle(host);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const fs = parseFloat(cs.fontSize) || 12;
      const step = fs < 13 ? 1 : 2; // device pixels between grains: denser for the small labels
      const upper = cs.textTransform === "uppercase";
      const ci = hosts.push(host) - 1;
      octx.setTransform(dpr, 0, 0, dpr, 0, 0);
      octx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      octx.textBaseline = "middle";
      octx.textAlign = "left";
      octx.fillStyle = "#fff";
      // one letter at a time, so each grain knows which letter it belongs to
      for (let i = 0; i < node.data.length; i += 1) {
        const ch = upper ? node.data[i].toUpperCase() : node.data[i];
        if (!ch.trim()) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const r = range.getBoundingClientRect();
        if (!r.width) continue;
        const x = r.left - box.left + pad;
        const y = (r.top + r.bottom) / 2 - box.top + pad;
        const px0 = Math.max(0, Math.floor((x - 3) * dpr));
        const py0 = Math.max(0, Math.floor((r.top - box.top + pad - 3) * dpr));
        const pw = Math.min(off.width, Math.ceil((r.right - box.left + pad + 3) * dpr)) - px0;
        const ph = Math.min(off.height, Math.ceil((r.bottom - box.top + pad + 3) * dpr)) - py0;
        if (pw <= 0 || ph <= 0) continue;
        octx.clearRect(px0 / dpr, py0 / dpr, pw / dpr, ph / dpr);
        octx.fillText(ch, x, y);
        const data = octx.getImageData(px0, py0, pw, ph).data;
        octx.clearRect(px0 / dpr, py0 / dpr, pw / dpr, ph / dpr);
        for (let yy = 0; yy < ph; yy += step) {
          for (let xx = 0; xx < pw; xx += step) {
            let a = 0;
            for (let sy = yy; sy < Math.min(ph, yy + step); sy += 1) for (let sx = xx; sx < Math.min(pw, xx + step); sx += 1) a = Math.max(a, data[(sy * pw + sx) * 4 + 3]);
            if (a < 60) continue;
            raw.push((px0 + xx + step / 2) / dpr, (py0 + yy + step / 2) / dpr, ci, a / 255, letter, step / dpr);
          }
        }
        letter += 1;
      }
    }
    const n = raw.length / 6;
    const g = new Float32Array(n * PER);
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (let i = 0; i < n; i += 1) {
      x0 = Math.min(x0, raw[i * 6]);
      x1 = Math.max(x1, raw[i * 6]);
      y0 = Math.min(y0, raw[i * 6 + 1]);
      y1 = Math.max(y1, raw[i * 6 + 1]);
    }
    for (let i = 0; i < n; i += 1) {
      const o = i * PER;
      g[o] = raw[i * 6];
      g[o + 1] = raw[i * 6 + 1];
      g[o + 2] = raw[i * 6 + 2];
      g[o + 3] = raw[i * 6 + 3];
      g[o + 4] = (raw[i * 6] - x0) / Math.max(1, x1 - x0);
      g[o + 5] = raw[i * 6 + 4];
      g[o + 6] = Math.random();
      g[o + 7] = Math.random();
      g[o + 8] = Math.random();
      g[o + 9] = Math.random();
      g[o + 10] = Math.random() * TAU;
      g[o + 11] = raw[i * 6 + 5];
    }
    return { g, n, hosts, letters: Math.max(1, letter), cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, wide: Math.max(1, x1 - x0), key: el.textContent };
  }

  // when each grain sets off and how long it travels, for this arrival
  function plan(s, { gather = "sweep", exit = "smoke", energy = 0.5, beat = 0.42, toBeat = 0 } = {}) {
    const speed = 1.35 - 0.6 * clamp01(energy); // calm: slower; intense: quicker
    const far = (0.7 + 0.7 * clamp01(energy)) * reach; // and from further away
    const q = Math.max(0.05, beat / 4); // a sixteenth: letters land on the grid
    const spin = Math.random() < 0.5 ? -1 : 1;
    const delay = new Float32Array(s.n);
    const dur = new Float32Array(s.n);
    const letterStep = Math.min(beat / 2, 1.5 / s.letters);
    let end = 0;
    for (let i = 0; i < s.n; i += 1) {
      const o = i * PER;
      const g = s.g;
      const across = g[o + 4];
      const r3 = g[o + 8];
      const r4 = g[o + 9];
      let d;
      if (gather === "sweep") d = across * 0.55 + r3 * 0.3;
      else if (gather === "vortex") d = r3 * 0.55;
      else if (gather === "rain") d = Math.round((across * 0.7 + r3 * 0.12) / q) * q;
      else if (gather === "rise") d = (1 - across) * 0.25 + r3 * 0.5;
      else if (gather === "burst") d = toBeat + r3 * 0.12; // goes off on the next beat
      else d = toBeat + g[o + 5] * letterStep + r3 * 0.05; // letters: one by one, on the beat
      delay[i] = d;
      dur[i] = (gather === "burst" ? 0.9 + r4 * 0.5 : 1.0 + r4 * 0.7) * speed;
      end = Math.max(end, delay[i] + dur[i]);
    }
    return { gather, exit, far, speed, spin, delay, dur, end, beat, toBeat };
  }

  function start() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    const t = now / 1000;
    const L = levels() || {};
    kick = Math.max(kick * 0.86, clamp01(L.kick || 0));
    const { w, h, dpr } = size;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (const s of sets) if (s.t0 < 0) s.t0 = t; // a set starts on the first frame that draws it
    sets = sets.filter((s) => !(s.state === "out" && t - s.t0 > s.end));
    let solid = null;
    for (const s of sets) {
      const ts = t - s.t0;
      const P = s.plan;
      let fadeGrains = 1;
      if (s.state === "in") {
        // the real text comes up as the last grains land, and the grains give way to it
        const sol = canFade ? smooth(P.end - 0.5, P.end + 0.05, ts) : 0;
        solid = sol;
        fadeGrains = 1 - sol;
        if (ts > P.end + 0.05) s.state = canFade ? "hold" : "rest";
      } else if (s.state === "hold") {
        solid = 1;
        continue; // the regular text alone
      } else if (s.state === "out" && solid === null) {
        solid = 1 - smooth(0, 0.18, ts); // the text gives way to its grains
      }
      const colours = s.hosts.map((hst) => getComputedStyle(hst).color);
      for (let i = 0; i < s.n; i += 1) {
        const o = i * PER;
        const g = s.g;
        const hx = g[o];
        const hy = g[o + 1];
        const r1 = g[o + 6];
        const r2 = g[o + 7];
        const ph = g[o + 10];
        let x = hx;
        let y = hy;
        let a = g[o + 3];
        if (s.state === "in") {
          const p = clamp01((ts - P.delay[i]) / P.dur[i]);
          const left = 1 - p;
          if (P.gather === "sweep") {
            // a cloud drifting in from the left, each grain on a small curl
            const ang = r1 * TAU;
            const d = (14 + r2 * r2 * 70) * P.far;
            const ox = Math.cos(ang) * d - 26 * P.far;
            const oy = Math.sin(ang) * d * 0.7;
            const e = ease3(p);
            const curl = Math.sin(Math.PI * p) * left * 0.35;
            x += ox * (1 - e) - oy * curl;
            y += oy * (1 - e) + ox * curl;
          } else if (P.gather === "vortex") {
            // in from a ring round the name, spiralling down onto it
            const ang = r1 * TAU;
            const R = (55 + r2 * 85) * P.far;
            const vx = s.cx + Math.cos(ang) * R * 1.6 - hx;
            const vy = s.cy + Math.sin(ang) * R * 0.7 - hy;
            const e = ease3(p);
            const k = (1 - e) ** 1.15;
            const turn = P.spin * (1 - e) * 2.4;
            x += (vx * Math.cos(turn) - vy * Math.sin(turn)) * k;
            y += (vx * Math.sin(turn) + vy * Math.cos(turn)) * k;
          } else if (P.gather === "rain") {
            // falling onto the line, each letter on a sixteenth, landing with a small give
            const e = easeBack(p);
            x += (r1 - 0.5) * 14 * (1 - e);
            y += -(40 + r2 * 110) * P.far * (1 - e);
          } else if (P.gather === "rise") {
            // rising like smoke and condensing into the letters
            const e = ease3(p);
            x += (r1 - 0.5) * 30 * P.far * (1 - e) + Math.sin(p * TAU + ph) * 6 * left;
            y += (30 + r2 * 70) * P.far * (1 - e);
          } else if (P.gather === "burst") {
            // everything from one point, thrown out to its place on the beat
            const e = easeExpo(p);
            const vx = s.cx - hx + (r1 - 0.5) * 4;
            const vy = s.cy - hy + (r2 - 0.5) * 4;
            const bow = Math.sin(Math.PI * p) * left * 0.18;
            x += vx * (1 - e) - vy * bow;
            y += vy * (1 - e) + vx * bow;
          } else {
            // letters: each from its own small cloud, one after another
            const ang = r1 * TAU;
            const d = (8 + r2 * 22) * P.far;
            const e = ease3(p);
            x += Math.cos(ang) * d * (1 - e);
            y += Math.sin(ang) * d * (1 - e);
          }
          // the kick jolts what is still in flight
          if (left > 0 && kick > 0.05) {
            x += Math.cos(ph) * kick * 2.4 * left;
            y += Math.sin(ph) * kick * 2.4 * left;
          }
          a *= smooth(0, 0.45, p) * fadeGrains;
        } else if (s.state === "out") {
          // leaving: the grains appear over the fading text, then go their way
          const dly = P.exit === "wind" ? g[o + 4] * 0.45 + g[o + 8] * 0.2 : P.exit === "fall" ? g[o + 4] * 0.3 + g[o + 8] * 0.35 : P.exit === "sparkle" ? g[o + 8] * 0.9 : P.exit === "scatter" || P.exit === "implode" ? P.toBeat + g[o + 8] * 0.1 : g[o + 4] * 0.4 + g[o + 8] * 0.3;
          const dr = (1.0 + g[o + 9] * 0.8) * P.speed;
          const p = clamp01((ts - dly) / dr);
          a *= smooth(0, 0.08, ts);
          if (P.exit === "smoke") {
            const ang = -1.2 + (r1 - 0.5) * 2.0;
            const d = (16 + r2 * 60) * P.far;
            const e = p * p;
            x += Math.cos(ang) * d * e + Math.sin(t * 2.1 + ph) * 3 * e;
            y += Math.sin(ang) * d * e + Math.cos(t * 1.7 + ph) * 3 * e;
            a *= 1 - smooth(0.2, 1, p);
          } else if (P.exit === "wind") {
            const e = p ** 1.6;
            x += (40 + r2 * 120) * P.far * e;
            y += Math.sin(p * 4 + ph) * 6 * p - 10 * e;
            a *= 1 - smooth(0.35, 1, p);
          } else if (P.exit === "fall") {
            x += (r1 - 0.5) * 20 * p;
            y += (50 + r2 * 80) * P.far * p * p;
            a *= 1 - smooth(0.5, 1, p);
          } else if (P.exit === "implode") {
            const e = p * p * p;
            x += (s.cx - hx) * e;
            y += (s.cy - hy) * e;
            a *= 1 - smooth(0.55, 1, p);
          } else if (P.exit === "scatter") {
            const vx = hx - s.cx;
            const vy = hy - s.cy;
            const len = Math.hypot(vx, vy) || 1;
            const d = (24 + r2 * 80) * P.far * ease3(p);
            x += (vx / len) * d + (r1 - 0.5) * 8 * p;
            y += (vy / len) * d * 0.8 + (r1 - 0.5) * 8 * p;
            a *= 1 - smooth(0.3, 1, p);
          } else if (P.exit === "sparkle") {
            y -= 8 * p;
            a *= (1 - p) * (0.55 + 0.45 * Math.sin(t * 18 + ph));
          } else {
            // swirl: round the name's centre and outward
            const vx = hx - s.cx;
            const vy = hy - s.cy;
            const turn = P.spin * p * 1.6;
            const grow = 1 + p * 1.4;
            x = s.cx + (vx * Math.cos(turn) - vy * Math.sin(turn)) * grow;
            y = s.cy + (vx * Math.sin(turn) + vy * Math.cos(turn)) * grow * 0.7;
            a *= 1 - smooth(0.25, 1, p);
          }
          if (kick > 0.05 && p > 0 && p < 1) {
            x += Math.cos(ph) * kick * 2 * p;
            y += Math.sin(ph) * kick * 2 * p;
          }
        }
        if (a < 0.01) continue;
        const dot = g[o + 11] * 0.85;
        ctx.globalAlpha = Math.min(1, a);
        ctx.fillStyle = colours[g[o + 2]];
        ctx.fillRect(x - dot / 2, y - dot / 2, dot, dot);
      }
    }
    ctx.globalAlpha = 1;
    if (solid !== null) setSolid(solid);
    if (sets.some((s) => s.state === "in" || s.state === "out")) start();
  }

  // gather the current text (dissolving whatever is shown), unless it is already the one shown
  function show(opts = {}) {
    const shown = sets.find((s) => s.state !== "out");
    if (shown && shown.key === el.textContent) return;
    leave({ toBeat: opts.toBeat }); // the old name leaves its own way
    const s = sample();
    if (!s.n) return;
    s.plan = plan(s, opts);
    sets.push({ ...s, state: "in", t0: -1, end: s.plan.end });
    start();
  }

  function leave(opts = {}) {
    for (const s of sets) {
      if (s.state === "out") continue;
      s.state = "out";
      s.t0 = -1;
      s.plan = { ...s.plan, toBeat: opts.toBeat || 0, ...(opts.exit ? { exit: opts.exit } : {}) };
      s.end = 3.2 * s.plan.speed + 1.2;
    }
    start();
  }

  // the layout changed (a resize): the shown text simply moves to its new place
  function relayout() {
    const shown = sets.find((s) => s.state === "hold" || s.state === "rest");
    if (!shown) return;
    const s = sample();
    if (!s.n) return;
    shown.g = s.g;
    shown.n = s.n;
    shown.hosts = s.hosts;
    shown.cx = s.cx;
    shown.cy = s.cy;
    shown.plan = plan(s, shown.plan);
    start();
  }
  let resizeT = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(relayout, 150);
  });

  return { show, hide: leave };
}
