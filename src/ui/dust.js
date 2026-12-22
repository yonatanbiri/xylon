// Dust: names made of particles that flock. A name arrives as a flock: a ribbon streaming along the
// line, a murmuration hovering over it, a little flock for each line, or a loop round the name. As
// the flock passes over its letters, grains peel off and settle into them, and the name ends in its
// own regular type. Leaving, the grains lift off again: into a ribbon that flies away, a
// murmuration that drifts off, letters taking off one by one, letters loosening into groups that
// drift apart, or a loop that spirals out. Grains travel together as one rippling body, each with a
// small loop of its own; they never fall in on a point or shrink into place, they group and degroup. The music shapes it:
// calm flies slowly, intense quickly, arrivals and departures start on the beat, and every kick
// makes the flock breathe. Used for the XYLON mark and the Now playing ident.
// The flocks fly only inside their zone (the ident's lower left, the mark's corner), so they never
// sweep over the visual. Each grain is one block of the letter as the page draws it, at the block's
// own coverage, so the landed grains are the type itself and the regular text takes over unseen.
// The element keeps its text for layout, links and screen readers; its paint is mixed in through
// --dust-solid (0 hidden, 1 the regular text), so hover and colour transitions still show.

const TAU = Math.PI * 2;
const FAST = 0.6; // every flight takes this share of its first length: quick, light
const NB = 32; // grains are drawn in this many alpha levels, one batch each (few state changes)
export const GATHERS = ["stream", "murmur", "flocks", "orbit"];
export const EXITS = ["lift", "murmur", "flocks", "degroup", "orbit"];
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const ease3 = (p) => 1 - (1 - p) ** 3;
const easeIO = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
// grain fields: home x y, line (host), alpha, across (0 left .. 1 right), letter, r1 r2 r3 r4, phase, size
const PER = 12;

export function createDust(el, { pad = 90, levels = () => null, zone = null } = {}) {
  if (!el || !document.createElement("canvas").getContext) return null;
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const canFade = !!(window.CSS && CSS.supports && CSS.supports("color", "color-mix(in srgb, red 50%, transparent)"));
  const canvas = document.createElement("canvas");
  canvas.className = "dust";
  canvas.setAttribute("aria-hidden", "true");
  el.append(canvas);
  el.classList.add("has-dust");
  if (canFade) el.style.setProperty("--dust-solid", "0");
  const ctx = canvas.getContext("2d");
  const off = document.createElement("canvas");
  const octx = off.getContext("2d", { willReadFrequently: true });
  let sets = []; // a name on screen: its grains, geometry, state "in" | "hold" | "out", start, plan
  let raf = 0;
  let kick = 0;
  let lastT = 0;
  let solidNow = -1;
  let size = { w: 0, h: 0, dpr: 1 };
  const at = { x: 0, y: 0, a: 1 }; // where the flock carries a grain (reused, no garbage per grain)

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
      octx.textBaseline = "alphabetic";
      octx.textAlign = "left";
      octx.fillStyle = "#fff";
      // the page puts the baseline at the top of the text box plus the font's ascent
      const asc = octx.measureText("H").fontBoundingBoxAscent || fs * 0.8;
      const tab = /tabular/.test(cs.fontVariantNumeric);
      const ls = parseFloat(cs.letterSpacing) || 0;
      // one letter at a time, so each grain knows which letter it belongs to
      for (let i = 0; i < node.data.length; i += 1) {
        const ch = upper ? node.data[i].toUpperCase() : node.data[i];
        if (!ch.trim()) continue;
        range.setStart(node, i);
        range.setEnd(node, i + 1);
        const r = range.getBoundingClientRect();
        if (!r.width) continue;
        let x = r.left - box.left + pad;
        // tabular figures sit in the middle of their wider box (the canvas only draws proportional ones)
        if (tab && ch >= "0" && ch <= "9") x += (r.width - ls - octx.measureText(ch).width) / 2;
        const y = r.top - box.top + pad + asc;
        const px0 = Math.max(0, Math.floor((r.left - box.left + pad - 4) * dpr));
        const py0 = Math.max(0, Math.floor((r.top - box.top + pad - 3) * dpr));
        const pw = Math.min(off.width, Math.ceil((r.right - box.left + pad + 4) * dpr)) - px0;
        const ph = Math.min(off.height, Math.ceil((r.bottom - box.top + pad + 3) * dpr)) - py0;
        if (pw <= 0 || ph <= 0) continue;
        octx.clearRect(px0 / dpr, py0 / dpr, pw / dpr, ph / dpr);
        octx.fillText(ch, x, y);
        const data = octx.getImageData(px0, py0, pw, ph).data;
        octx.clearRect(px0 / dpr, py0 / dpr, pw / dpr, ph / dpr);
        for (let yy = 0; yy < ph; yy += step) {
          for (let xx = 0; xx < pw; xx += step) {
            // the block's own coverage (not its darkest pixel), so the landed grains keep the letter's weight
            let sum = 0;
            for (let sy = yy; sy < Math.min(ph, yy + step); sy += 1) for (let sx = xx; sx < Math.min(pw, xx + step); sx += 1) sum += data[(sy * pw + sx) * 4 + 3];
            const a = sum / (step * step);
            if (a < 6) continue;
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
    const lines = hosts.map(() => ({ x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, cx: 0, cy: 0, w: 1 }));
    const lsum = new Float32Array(Math.max(1, letter) * 3);
    for (let i = 0; i < n; i += 1) {
      const x = raw[i * 6];
      const y = raw[i * 6 + 1];
      const ln = lines[raw[i * 6 + 2]];
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      ln.x0 = Math.min(ln.x0, x);
      ln.x1 = Math.max(ln.x1, x);
      ln.y0 = Math.min(ln.y0, y);
      ln.y1 = Math.max(ln.y1, y);
      const L = raw[i * 6 + 4] * 3;
      lsum[L] += x;
      lsum[L + 1] += y;
      lsum[L + 2] += 1;
    }
    for (const ln of lines) {
      ln.cx = (ln.x0 + ln.x1) / 2;
      ln.cy = (ln.y0 + ln.y1) / 2;
      ln.w = Math.max(1, ln.x1 - ln.x0);
    }
    const lc = new Float32Array(Math.max(1, letter) * 2);
    for (let L = 0; L < letter; L += 1) {
      lc[L * 2] = lsum[L * 3] / Math.max(1, lsum[L * 3 + 2]);
      lc[L * 2 + 1] = lsum[L * 3 + 1] / Math.max(1, lsum[L * 3 + 2]);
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
    // where the flocks may fly: the canvas, on screen, inside the zone. An edge on the screen's own edge
    // is open (a flock may leave through it); any other edge is a wall it turns or fades before
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const z = zone ? zone(box, vw, vh) : { l: 0, r: vw, t: 0, b: vh };
    const zl = Math.max(0, z.l);
    const zr = Math.min(vw, z.r);
    const zt = Math.max(0, z.t);
    const zb = Math.min(vh, z.b);
    const stage = {
      l: Math.max(0, pad + zl - box.left) + 6,
      r: Math.min(w, pad + zr - box.left) - 6,
      t: Math.max(0, pad + zt - box.top) + 6,
      b: Math.min(h, pad + zb - box.top) - 6,
      open: { l: zl <= 0 && pad >= box.left, r: zr >= vw && pad + vw - box.left <= w, t: zt <= 0 && pad >= box.top, b: zb >= vh && pad + vh - box.top <= h },
    };
    // where each grain was last drawn and how strongly (a name called away or back leaves from there)
    const px = new Float32Array(n);
    const py = new Float32Array(n);
    for (let i = 0; i < n; i += 1) {
      px[i] = g[i * PER];
      py[i] = g[i * PER + 1];
    }
    return { px, py, pa: new Float32Array(n), kk: new Int32Array(n), ord: new Int32Array(n), g, n, hosts, lines, lc, letters: Math.max(1, letter), x0, x1, y0, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, wide: Math.max(1, x1 - x0), high: Math.max(1, y1 - y0), stage, key: el.textContent };
  }

  // A flock's body. Every grain has its own place in it, not a clump: how far it trails behind the
  // head (dense at the head, thinning along the tail), how far to one side (most near the middle),
  // and a small loop of its own. The body ripples along its length and breathes with the kick.
  const LAG = 0.22; // the tail's length, as a share of the flight
  const trail = (g, o) => g[o + 9] ** 1.6 * LAG;
  const side = (g, o) => g[o + 6] + g[o + 7] - 1;

  // a grain's own small loop, growing as the flock loosens
  function loop(g, o, ts, grow) {
    const ang = g[o + 6] * TAU + (0.6 + g[o + 8] * 1.8) * ts * (g[o + 10] > Math.PI ? 1 : -1);
    const r = (1.5 + 3 * g[o + 7]) * grow * (1 + 0.6 * kick);
    at.x += Math.cos(ang) * r;
    at.y += Math.sin(ang) * r * 0.8;
  }

  // a ribbon's body round its centre line at (x, y) heading (tx, ty): out to the side, rippling
  function ribbon(P, g, o, ts, x, y, tx, ty, thick, lag) {
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;
    const ripple = Math.sin(lag * 28 + ts * 3.1 + P.phi) * 0.55 + Math.sin(lag * 11 - ts * 1.7) * 0.35;
    const off = (side(g, o) * (0.8 + 0.35 * Math.sin(lag * 17 + ts * 2.3)) + ripple * 0.6) * thick * (1 + 0.18 * kick);
    at.x = x + nx * off;
    at.y = y + ny * off;
  }

  // a murmuration's body round (x, y): a soft cloud turning faster inside than out, its edge rippling
  function cloud(P, g, o, ts, x, y, rx, ry) {
    const rad = (g[o + 7] + g[o + 9]) / 2; // most grains toward the middle
    const ang = g[o + 10] + P.spin * ts * (1.6 - rad);
    const edge = 1 + 0.22 * Math.sin(3 * ang + ts * 1.3 + P.phi) + 0.12 * Math.sin(5 * ang - ts * 0.9);
    const b = 1 + 0.12 * kick;
    at.x = x + Math.cos(ang) * rx * rad * edge * b;
    at.y = y + Math.sin(ang) * ry * rad * edge * b;
  }

  // room round the name on each side, on screen
  const roomOf = (s) => ({ l: Math.max(0, s.x0 - s.stage.l), r: Math.max(0, s.stage.r - s.x1), u: Math.max(0, s.y0 - s.stage.t), d: Math.max(0, s.stage.b - s.y1) });

  // how far a flock may go from (x, y) along (fx, fy) before a wall (open edges let it fly out)
  function reach(s, x, y, fx, fy) {
    const S = s.stage;
    let r = Infinity;
    if (fx > 0.01) r = Math.min(r, ((S.open.r ? S.r + 60 : S.r) - x) / fx);
    if (fx < -0.01) r = Math.min(r, (x - (S.open.l ? S.l - 60 : S.l)) / -fx);
    if (fy > 0.01) r = Math.min(r, ((S.open.b ? S.b + 60 : S.b) - y) / fy);
    if (fy < -0.01) r = Math.min(r, (y - (S.open.t ? S.t - 60 : S.t)) / -fy);
    return Math.max(0, r);
  }

  // a loop round the name that fits in its zone: centre moved toward the side with room
  function ellipse(s, room) {
    const Rx = s.wide / 2 + Math.min(room.l, room.r, 70) * 0.6 + 8;
    const Ry = s.high / 2 + Math.min(Math.max(room.u, room.d), 50, 16 + 1.8 * s.high) * 0.6 + 6; // a small loop for a small name
    const fitU = s.high / 2 + room.u - 4;
    const fitD = s.high / 2 + room.d - 4;
    const cy = s.cy + (Ry > fitU ? Ry - fitU : 0) - (Ry > fitD ? Ry - fitD : 0);
    return { Rx, Ry, cy };
  }

  // the arrival: the flock's path, and when each grain peels off it and how long it takes to settle
  function planIn(s, { gather = "stream", exit = "lift", energy = 0.5, toBeat = 0, quick = false } = {}) {
    const E = clamp01(energy);
    const speed = (1.3 - 0.55 * E) * FAST * (quick ? 0.65 : 1); // calm: slower; intense: quicker
    const dir = Math.random() < 0.5 ? -1 : 1;
    const room = roomOf(s);
    const P = { kind: "in", mode: gather, exit, energy: E, speed, dir, t0: toBeat, phi: Math.random() * TAU, spin: (0.35 + Math.random() * 0.25) * dir };
    const rel = new Float32Array(s.n);
    const dur = new Float32Array(s.n);
    const g = s.g;
    P.thick = Math.min(26, s.high * 0.55 + 6);
    if (gather === "stream") {
      // a ribbon streams in along the line, dropping each letter as it passes over it
      P.xS = dir > 0 ? Math.min(s.x0 - 30, s.stage.l - 10) : Math.max(s.x1 + 30, s.stage.r + 10);
      P.soft = (dir > 0 ? s.stage.open.l : s.stage.open.r) ? 0.06 : 0.22; // from a wall it materialises
      P.xE = dir > 0 ? s.x1 + 0.06 * s.wide : s.x0 - 0.06 * s.wide;
      P.A = Math.min(room.u, room.d, 30) * 0.6 + 3;
      P.T = (Math.abs(P.xE - P.xS) / (240 + 280 * E)) * speed;
      for (let i = 0; i < s.n; i += 1) {
        const o = i * PER;
        const u = clamp01((g[o] - P.xS) / (P.xE - P.xS));
        rel[i] = P.t0 + P.T * (u + trail(g, o)) - 0.05 + g[o + 8] * 0.1;
        dur[i] = (0.38 + g[o + 8] * 0.3) * speed;
      }
    } else if (gather === "murmur") {
      // a murmuration flies in, hovers over the name, breathing, and pours down into it
      const above = room.u >= room.d * 0.8;
      const space = Math.min(above ? room.u : room.d, 60, 20 + 1.4 * s.high);
      P.hv = (above ? -1 : 1) * (space * 0.55 + 8);
      P.Ex = dir > 0 ? s.stage.l - 30 : s.stage.r + 30;
      P.Tin = (0.7 + Math.random() * 0.3) * speed;
      P.om = 1.1 + Math.random() * 0.5;
      P.Rx = 0.28 * s.wide + 16;
      P.Ry = Math.abs(P.hv) * 0.6 + 6;
      const pour = 1.1 * speed;
      for (let i = 0; i < s.n; i += 1) {
        const o = i * PER;
        const order = dir > 0 ? g[o + 4] : 1 - g[o + 4];
        rel[i] = P.t0 + P.Tin * 0.85 + (order * 0.55 + g[o + 8] * 0.45) * pour;
        dur[i] = (0.5 + g[o + 8] * 0.3) * speed;
      }
    } else if (gather === "flocks") {
      // a flock for each line, flying in from alternate sides and unfolding from its middle
      P.lineArrive = s.lines.map((ln, h) => P.t0 + h * 0.14 * speed + (0.75 + Math.random() * 0.2) * speed);
      P.lineTravel = s.lines.map(() => (0.75 + Math.random() * 0.2) * speed);
      P.lineFrom = s.lines.map((ln, h) => {
        const sd = h % 2 === 0 ? dir : -dir;
        const lift = (h % 2 === 0 ? -1 : 1) * Math.min(room.u + room.d, 80) * 0.35;
        const R = Math.min(50, 0.18 * ln.w + 10) * 1.8; // the cloud's reach as it comes in
        const x = sd > 0 ? (s.stage.open.l ? s.stage.l - 20 - R : s.stage.l + R) : s.stage.open.r ? s.stage.r + 20 + R : s.stage.r - R;
        return { x, y: Math.max(s.stage.t + 24, Math.min(s.stage.b - 24, ln.cy + lift)), bend: (Math.random() - 0.5) * 40 };
      });
      for (let i = 0; i < s.n; i += 1) {
        const o = i * PER;
        const ln = s.lines[g[o + 2]];
        rel[i] = P.lineArrive[g[o + 2]] - 0.12 + (Math.abs(g[o] - ln.cx) / (ln.w / 2 + 1)) * 0.45 * speed + g[o + 8] * 0.06;
        dur[i] = (0.32 + g[o + 8] * 0.2) * speed;
      }
    } else {
      // orbit: a ribbon loops round the name once and drops the letters on its pass underneath
      Object.assign(P, ellipse(s, room));
      P.om = TAU / (2.1 * speed);
      P.th0 = dir > 0 ? Math.PI : 0;
      for (let i = 0; i < s.n; i += 1) {
        const o = i * PER;
        const al = Math.acos(Math.max(-1, Math.min(1, (g[o] - s.cx) / P.Rx)));
        const turn = dir > 0 ? Math.PI + al : TAU - al; // angle travelled when the ribbon is under it
        rel[i] = P.t0 + (turn + trail(g, o) * 6) / P.om - 0.04 + g[o + 8] * 0.08;
        dur[i] = (0.4 + g[o + 8] * 0.25) * speed;
      }
    }
    let end = 0;
    for (let i = 0; i < s.n; i += 1) end = Math.max(end, rel[i] + dur[i]);
    P.rel = rel;
    P.dur = dur;
    P.end = end;
    return P;
  }

  // the departure: when each grain lifts off, and the flock it joins
  function planOut(s, { exit = "lift", energy = 0.5, toBeat = 0, quick = false } = {}) {
    const E = clamp01(energy);
    const speed = (1.3 - 0.55 * E) * FAST * (quick ? 0.8 : 1); // a name making way for the next goes quicker
    const dir = Math.random() < 0.5 ? -1 : 1;
    const room = roomOf(s);
    const up = room.u >= room.d ? -1 : 1;
    const P = { kind: "out", mode: exit, exit, energy: E, speed, dir, up, t0: toBeat, phi: Math.random() * TAU, spin: (0.35 + Math.random() * 0.25) * dir };
    const rel = new Float32Array(s.n);
    const dur = new Float32Array(s.n);
    const g = s.g;
    let end = 0;
    P.thick = Math.min(26, s.high * 0.55 + 6);
    if (exit === "lift") {
      // a ribbon runs along the line from one end, gathering the letters, and flies off and away
      P.xA = dir > 0 ? s.x0 - 10 : s.x1 + 10;
      P.xB = dir > 0 ? (s.stage.open.r ? s.stage.r + 60 : s.stage.r - 10) : s.stage.open.l ? s.stage.l - 60 : s.stage.l + 10;
      P.climb = Math.min(up < 0 ? room.u : room.d, 80) * 0.8 + 10;
      P.A = Math.min(room.u, room.d, 30) * 0.4 + 2;
      P.T = (Math.abs(P.xB - P.xA) / (260 + 300 * E)) * speed;
      for (let i = 0; i < s.n; i += 1) {
        const o = i * PER;
        const u = clamp01((g[o] - P.xA) / (P.xB - P.xA));
        rel[i] = P.t0 + P.T * (u + trail(g, o)) - 0.06 + g[o + 8] * 0.08;
        dur[i] = (0.35 + g[o + 8] * 0.3) * speed;
      }
      end = P.t0 + P.T * (1.05 + LAG) + 0.3;
    } else if (exit === "murmur") {
      // the grains rise into a murmuration over the name, which breathes a moment and drifts off
      const space = Math.min(up < 0 ? room.u : room.d, 60, 20 + 1.4 * s.high);
      P.hv = up * (space * 0.55 + 8);
      P.om = 1.1 + Math.random() * 0.5;
      P.Rx = 0.28 * s.wide + 16;
      P.Ry = Math.abs(P.hv) * 0.6 + 6;
      P.Th = 0.8 * speed;
      P.Td = 1.3 * speed;
      // it drifts out through an open edge, or fades before a wall
      P.away = dir > 0 ? (s.stage.open.r ? s.stage.r + 60 + P.Rx : s.stage.r - P.Rx) - s.cx : (s.stage.open.l ? s.stage.l - 60 - P.Rx : s.stage.l + P.Rx) - s.cx;
      for (let i = 0; i < s.n; i += 1) {
        const o = i * PER;
        const order = dir > 0 ? g[o + 4] : 1 - g[o + 4];
        rel[i] = P.t0 + (g[o + 8] * 0.45 + order * 0.35) * speed;
        dur[i] = (0.55 + g[o + 8] * 0.35) * speed;
      }
      end = P.t0 + P.Th + P.Td + 0.2;
    } else if (exit === "flocks") {
      // the letters take off one after another, each a little flock of its own, loosening as it goes
      P.fly = new Float32Array(s.letters * 5); // per letter: direction x y, distance, spin, time
      for (let L = 0; L < s.letters; L += 1) {
        const ax = dir * (0.55 + Math.random() * 0.5) + (Math.random() - 0.5) * 0.5;
        const ay = up * (0.45 + Math.random() * 0.6);
        const len = Math.hypot(ax, ay) || 1;
        P.fly[L * 5] = ax / len;
        P.fly[L * 5 + 1] = ay / len;
        P.fly[L * 5 + 2] = Math.max(24, Math.min(70 + Math.random() * 110, reach(s, s.lc[L * 2], s.lc[L * 2 + 1], ax / len, ay / len) - 10));
        P.fly[L * 5 + 3] = (Math.random() - 0.5) * 1.6;
        P.fly[L * 5 + 4] = (1.3 + Math.random() * 0.4) * speed;
      }
      for (let i = 0; i < s.n; i += 1) {
        const o = i * PER;
        const L = g[o + 5];
        const order = dir > 0 ? L / s.letters : 1 - L / s.letters;
        rel[i] = P.t0 + order * 0.7 * speed + g[o + 8] * 0.04;
        dur[i] = P.fly[L * 5 + 4];
      }
    } else if (exit === "degroup") {
      // each letter loosens into three groups of its grains that drift apart, thin out and fade
      const n3 = s.letters * 3;
      P.drift = new Float32Array(n3 * 3); // per group: direction x y, distance
      for (let c = 0; c < n3; c += 1) {
        const L = Math.floor(c / 3);
        const ox = s.lc[L * 2] - s.cx;
        const oy = s.lc[L * 2 + 1] - s.cy;
        const ang = Math.atan2(oy * 2 + up * 14, ox) + (Math.random() - 0.5) * 2.2;
        P.drift[c * 3] = Math.cos(ang);
        P.drift[c * 3 + 1] = Math.sin(ang) * 0.75;
        P.drift[c * 3 + 2] = 16 + Math.random() * 38;
      }
      P.T = (1.7 + 0.3 * (1 - E)) * speed;
      for (let i = 0; i < s.n; i += 1) {
        const o = i * PER;
        const order = dir > 0 ? g[o + 4] : 1 - g[o + 4];
        rel[i] = P.t0 + order * 0.3 * speed + g[o + 8] * 0.12;
        dur[i] = P.T;
      }
    } else {
      // orbit: a ribbon runs under the line picking the letters up, loops over and spirals away
      Object.assign(P, ellipse(s, room));
      P.om = TAU / (2.0 * speed);
      P.th0 = dir > 0 ? Math.PI : 0; // starts at one end, under the line
      for (let i = 0; i < s.n; i += 1) {
        const o = i * PER;
        const al = Math.acos(Math.max(-1, Math.min(1, (g[o] - s.cx) / P.Rx)));
        const turn = dir > 0 ? Math.PI - al : al;
        rel[i] = P.t0 + (turn + trail(g, o) * 6) / P.om - 0.04 + g[o + 8] * 0.06;
        dur[i] = (0.4 + g[o + 8] * 0.25) * speed;
      }
      P.grow0 = (Math.PI + 0.4) / P.om;
      // the spiral opens out only as far as the zone's walls allow
      const S = s.stage;
      let rr = 2.2;
      if (!S.open.r) rr = Math.min(rr, (S.r - s.cx) / P.Rx);
      if (!S.open.l) rr = Math.min(rr, (s.cx - S.l) / P.Rx);
      if (!S.open.t) rr = Math.min(rr, (P.cy - S.t) / P.Ry);
      if (!S.open.b) rr = Math.min(rr, (S.b - P.cy) / P.Ry);
      P.rrMax = Math.max(1.1, rr);
      end = P.t0 + P.grow0 + (LAG * 6) / P.om + 1.2 * speed + 0.3;
    }
    for (let i = 0; i < s.n; i += 1) end = Math.max(end, rel[i] + dur[i]);
    P.rel = rel;
    P.dur = dur;
    P.end = end;
    return P;
  }

  // where the flock carries grain i at time ts (seconds into the set)
  function flock(s, P, i, ts) {
    const g = s.g;
    const o = i * PER;
    const tt = ts - P.t0;
    at.a = 1;
    if (P.kind === "in") {
      if (P.mode === "back") {
        at.x = s.bx[i];
        at.y = s.by[i];
        at.a = g[o + 3] > 0 ? Math.min(1, s.ba[i] / g[o + 3]) : 0;
      } else if (P.mode === "stream") {
        const lag = trail(g, o);
        const u = tt / P.T - lag;
        const fade = 1 - 0.5 * clamp01(u);
        const w = u * Math.PI * 1.6 + P.phi;
        const x = P.xS + (P.xE - P.xS) * u;
        const y = s.cy + P.A * Math.sin(w) * fade;
        ribbon(P, g, o, ts, x, y, P.xE - P.xS, P.A * Math.PI * 1.6 * Math.cos(w) * fade, P.thick, lag);
        loop(g, o, ts, 1);
        at.a = smooth(-0.03, P.soft, u);
      } else if (P.mode === "murmur") {
        const hx = s.cx + 0.28 * s.wide * Math.sin(P.om * ts + P.phi);
        const hy = (P.hv < 0 ? s.y0 : s.y1) + P.hv + Math.abs(P.hv) * 0.25 * Math.sin(2 * P.om * ts + P.phi * 1.7);
        const e = ease3(clamp01(tt / P.Tin));
        const rx = P.Rx * (1 + 0.15 * Math.sin(1.7 * ts));
        const ry = P.Ry * (1 - 0.15 * Math.sin(1.7 * ts + 0.6));
        cloud(P, g, o, ts, P.Ex + (hx - P.Ex) * e, hy - P.hv * 0.3 * (1 - e), rx, ry);
        loop(g, o, ts, 1.2);
        at.a = smooth(0, 0.25, tt);
      } else if (P.mode === "flocks") {
        const h = g[o + 2];
        const ln = s.lines[h];
        const from = P.lineFrom[h];
        const u = (tt - (P.lineArrive[h] - P.lineTravel[h] - P.t0)) / P.lineTravel[h];
        const e = ease3(clamp01(u));
        // a curve in from the side to the line's middle, the flock drawn out along it
        const mx = (from.x + ln.cx) / 2;
        const my = (from.y + ln.cy) / 2 + from.bend;
        const q = 1 - e;
        const bx = q * q * from.x + 2 * q * e * mx + e * e * ln.cx;
        const by = q * q * from.y + 2 * q * e * my + e * e * ln.cy;
        const R = Math.min(50, 0.18 * ln.w + 10);
        const stretch = 1 + 0.8 * (1 - e);
        cloud(P, g, o, ts, bx, by, R * stretch, R * 0.42);
        loop(g, o, ts, 1);
        at.a = smooth(-0.05, 0.2, u);
      } else {
        const lag = trail(g, o) * 6;
        const th = P.th0 + P.dir * (P.om * tt - lag);
        const x = s.cx + Math.cos(th) * P.Rx;
        const y = P.cy + Math.sin(th) * P.Ry;
        ribbon(P, g, o, ts, x, y, -Math.sin(th) * P.Rx * P.dir, Math.cos(th) * P.Ry * P.dir, P.thick * 0.8, lag / 6);
        loop(g, o, ts, 1);
        at.a = smooth(-0.02, 0.25, tt - lag / P.om);
      }
      return;
    }
    // leaving
    if (P.mode === "lift") {
      const lag = trail(g, o);
      const u = tt / P.T - lag;
      const uc = clamp01(u);
      const w = u * Math.PI * 1.3 + P.phi;
      const x = P.xA + (P.xB - P.xA) * u;
      const y = s.cy + P.up * P.climb * smooth(0.2, 1, u) + P.A * Math.sin(w);
      ribbon(P, g, o, ts, x, y, P.xB - P.xA, P.up * P.climb * 1.5 * (u > 0.2 && u < 1 ? 1 : 0) + P.A * 4 * Math.cos(w), P.thick * (1 + 0.7 * uc), lag);
      loop(g, o, ts, 1 + 1.5 * uc);
      at.a = 1 - smooth(0.7, 1.05, u);
    } else if (P.mode === "murmur") {
      const d = smooth(P.Th, P.Th + P.Td, tt);
      const hx = s.cx + 0.22 * s.wide * Math.sin(P.om * ts + P.phi) + P.away * d * d;
      const hy = (P.hv < 0 ? s.y0 : s.y1) + P.hv + Math.abs(P.hv) * 0.25 * Math.sin(2 * P.om * ts + P.phi * 1.7) + P.hv * 0.4 * d;
      const loose = 1 + 0.9 * d;
      cloud(P, g, o, ts, hx, hy, P.Rx * loose, P.Ry * loose);
      loop(g, o, ts, 1.2 * loose);
      at.a = 1 - smooth(0.35, 1, d);
    } else if (P.mode === "flocks") {
      const L = g[o + 5];
      const f = P.fly;
      const p = clamp01((ts - P.rel[i]) / f[L * 5 + 4]);
      const lx = s.lc[L * 2];
      const ly = s.lc[L * 2 + 1];
      const e = p * p * (1.6 - 0.6 * p); // lifts gently, then away
      const dist = f[L * 5 + 2] * e;
      const wave = Math.sin(p * Math.PI * 2 + L) * 10 * p;
      const cx = lx + f[L * 5] * dist - f[L * 5 + 1] * wave;
      const cy = ly + f[L * 5 + 1] * dist + f[L * 5] * wave;
      const spin = f[L * 5 + 3] * p;
      const loose = 1 + 1.3 * p;
      const vx = ((s.bx ? s.bx[i] : g[o]) - lx) * loose;
      const vy = ((s.by ? s.by[i] : g[o + 1]) - ly) * loose;
      at.x = cx + vx * Math.cos(spin) - vy * Math.sin(spin);
      at.y = cy + vx * Math.sin(spin) + vy * Math.cos(spin);
      loop(g, o, ts, p * 2.5);
      at.a = 1 - smooth(0.45, 1, p);
    } else if (P.mode === "degroup") {
      const cl = g[o + 5] * 3 + Math.floor(g[o + 8] * 3);
      const p = clamp01((ts - P.rel[i]) / P.T);
      const e = ease3(p);
      const D = P.drift;
      const curl = Math.sin(p * 3 + cl) * 8 * p;
      at.x = (s.bx ? s.bx[i] : g[o]) + D[cl * 3] * D[cl * 3 + 2] * e - D[cl * 3 + 1] * curl;
      at.y = (s.by ? s.by[i] : g[o + 1]) + D[cl * 3 + 1] * D[cl * 3 + 2] * e + D[cl * 3] * curl;
      loop(g, o, ts, p * 3);
      at.a = 1 - smooth(0.3, 1, p);
    } else {
      const lag = trail(g, o) * 6;
      const th = P.th0 - P.dir * (P.om * tt - lag);
      const grow = smooth(P.grow0, P.grow0 + 1.2 * P.speed, tt - lag / P.om);
      const rr = 1 + (P.rrMax - 1) * grow * grow;
      const x = s.cx + Math.cos(th) * P.Rx * rr;
      const y = P.cy + Math.sin(th) * P.Ry * rr;
      ribbon(P, g, o, ts, x, y, Math.sin(th) * P.Rx * P.dir, -Math.cos(th) * P.Ry * P.dir, P.thick * 0.8 * (1 + grow), lag / 6);
      loop(g, o, ts, 1 + 2 * grow);
      at.a = 1 - smooth(0.25, 1, grow);
    }
  }

  function start() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    const t = now / 1000;
    const dt = lastT ? Math.min(0.1, Math.max(0, t - lastT)) : 1 / 60;
    lastT = t;
    const L = levels() || {};
    // the kick, eased in time: the flock breathes with it instead of jumping on the frame it lands
    const kt = clamp01(L.kick || 0);
    kick += (kt - kick) * (1 - Math.exp(-dt / (kt > kick ? 0.05 : 0.2)));
    const { w, h, dpr } = size;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (const s of sets) if (s.t0 < 0) s.t0 = t; // a set starts on the first frame that draws it
    sets = sets.filter((s) => !(s.state === "out" && t - s.t0 > s.plan.end));
    let solid = null;
    for (const s of sets) {
      const ts = t - s.t0;
      const P = s.plan;
      let fadeGrains = 1;
      if (s.state === "in") {
        // the real text comes up as the last grains land, and the grains give way to it (a name called
        // back keeps what it still had of its text)
        const sol = canFade ? Math.max(smooth(P.end - 0.3, P.end + 0.05, ts), (s.solidBack || 0) * (1 - smooth(0, 0.15, ts))) : 0;
        solid = sol;
        s.solid = sol;
        fadeGrains = 1 - sol;
        if (ts > P.end + 0.05) s.state = canFade ? "hold" : "rest";
      } else if (s.state === "hold") {
        solid = 1;
        continue; // the regular text alone
      } else if (s.state === "out" && solid === null) {
        solid = s.solid0 * (1 - smooth(0, 0.15, ts)); // the text gives way to its grains
      }
      const g = s.g;
      const X = s.px;
      const Y = s.py;
      const A = s.pa;
      const out = s.state === "out";
      const gIn = out ? 1 - s.solid0 * (1 - smooth(0, 0.08, ts)) : 1;
      for (let i = 0; i < s.n; i += 1) {
        const o = i * PER;
        let x = g[o];
        let y = g[o + 1];
        let a = g[o + 3];
        if (s.state === "in") {
          const p = clamp01((ts - P.rel[i]) / P.dur[i]);
          if (p < 1) {
            flock(s, P, i, ts);
            const e = p * p * (3 - 2 * p); // peels off the flock and lands softly, never darting
            x = at.x + (x - at.x) * e;
            y = at.y + (y - at.y) * e;
            a *= at.a + (1 - at.a) * e;
          }
        } else if (out) {
          const hx = s.bx ? s.bx[i] : x;
          const hy = s.by ? s.by[i] : y;
          x = hx;
          y = hy;
          a = (s.ba ? s.ba[i] : a) * gIn;
          if (ts > P.rel[i]) {
            flock(s, P, i, ts);
            if (P.mode === "flocks" || P.mode === "degroup") {
              x = at.x;
              y = at.y;
            } else {
              const e = easeIO(clamp01((ts - P.rel[i]) / P.dur[i]));
              x = hx + (at.x - hx) * e;
              y = hy + (at.y - hy) * e;
            }
            a *= at.a;
          }
        }
        X[i] = x;
        Y[i] = y;
        A[i] = a;
      }
      paint(s, fadeGrains);
    }
    ctx.globalAlpha = 1;
    if (solid !== null) setSolid(solid);
    if (sets.some((s) => s.state === "in" || s.state === "out")) start();
  }

  // draw a set's grains in batches of one colour and one alpha level: a handful of state changes a frame
  function paint(s, mul) {
    const { n, g, px: X, py: Y, pa: A, kk, ord } = s;
    const keys = s.hosts.length * NB;
    if (!s.cnt || s.cnt.length !== keys + 1) {
      s.cnt = new Int32Array(keys + 1);
      s.cur = new Int32Array(keys);
    }
    const { cnt, cur } = s;
    cnt.fill(0);
    for (let i = 0; i < n; i += 1) {
      const b = Math.min(NB, Math.round(A[i] * mul * NB));
      if (b <= 0) {
        kk[i] = -1;
        continue;
      }
      const k = g[i * PER + 2] * NB + b - 1;
      kk[i] = k;
      cnt[k + 1] += 1;
    }
    for (let k = 0; k < keys; k += 1) {
      cnt[k + 1] += cnt[k];
      cur[k] = cnt[k];
    }
    for (let i = 0; i < n; i += 1) if (kk[i] >= 0) ord[cur[kk[i]]++] = i;
    let host = -1;
    for (let k = 0; k < keys; k += 1) {
      const j1 = cnt[k + 1];
      if (j1 === cnt[k]) continue;
      const hi = (k / NB) | 0;
      if (hi !== host) {
        host = hi;
        ctx.fillStyle = getComputedStyle(s.hosts[hi]).color;
      }
      ctx.globalAlpha = ((k % NB) + 1) / NB;
      for (let j = cnt[k]; j < j1; j += 1) {
        const i = ord[j];
        const d = g[i * PER + 11]; // a grain is its block: landed, the grains tile into the letter
        ctx.fillRect(X[i] - d / 2, Y[i] - d / 2, d, d);
      }
    }
  }

  // the name called back while it was leaving: it regroups from where its grains are
  function planBack(s, exit) {
    const rel = new Float32Array(s.n);
    const dur = new Float32Array(s.n);
    let end = 0;
    for (let i = 0; i < s.n; i += 1) {
      const r = s.g[i * PER + 8];
      rel[i] = r * 0.1;
      dur[i] = (0.32 + r * 0.22) * (FAST / 0.6);
      end = Math.max(end, rel[i] + dur[i]);
    }
    return { kind: "in", mode: "back", exit, energy: 0.5, speed: FAST, dir: 1, t0: 0, phi: 0, spin: 0, thick: 0, rel, dur, end };
  }

  // gather the current text (the name shown leaves its own way), unless it is already the one shown.
  // A name taking another's place waits `delay` seconds, so the old one clears first; with `back`, a
  // name called back while it is still leaving regroups from where its grains are; `quick` gathers fast
  function show(opts = {}) {
    const key = el.textContent;
    const shown = sets.find((s) => s.state !== "out");
    if (shown && shown.key === key) return;
    const back = opts.back && !shown && sets.find((s) => s.state === "out" && s.key === key);
    if (back) {
      back.bx = back.px.slice();
      back.by = back.py.slice();
      back.ba = back.pa.slice();
      back.solidBack = solidNow > 0 ? solidNow : 0;
      back.plan = planBack(back, back.plan.exit);
      back.state = "in";
      back.t0 = -1;
      el.dataset.dustIn = "back";
      start();
      return;
    }
    leave({ toBeat: opts.toBeat, energy: opts.energy, quick: !!shown });
    const s = sample();
    if (!s.n) return;
    s.plan = planIn(s, { ...opts, toBeat: (opts.toBeat || 0) + (shown ? opts.delay || 0 : 0) });
    el.dataset.dustIn = s.plan.mode; // (which way it came in, for checking)
    sets.push({ ...s, state: "in", t0: -1 });
    start();
  }

  // the shown name lifts off: its own departure unless one is given. Called away mid-flight, the grains
  // leave from where they are and the text from as far as it had come
  function leave(opts = {}) {
    for (const s of sets) {
      if (s.state === "out") continue;
      const mid = s.state === "in";
      s.bx = mid ? s.px.slice() : null;
      s.by = mid ? s.py.slice() : null;
      s.ba = mid ? s.pa.slice() : null;
      s.solid0 = mid ? s.solid || 0 : s.state === "rest" ? 0 : 1;
      s.state = "out";
      s.t0 = -1;
      s.plan = planOut(s, { exit: opts.exit || s.plan.exit, energy: opts.energy != null ? opts.energy : s.plan.energy, toBeat: opts.toBeat || 0, quick: !!opts.quick });
      el.dataset.dustOut = s.plan.mode;
    }
    start();
  }

  // the layout changed (a resize): the shown text simply moves to its new place
  function relayout() {
    const shown = sets.find((s) => s.state === "hold" || s.state === "rest");
    if (!shown) return;
    const s = sample();
    if (!s.n) return;
    const keep = shown.plan;
    Object.assign(shown, s);
    shown.plan = planIn(s, { gather: GATHERS.includes(keep.mode) ? keep.mode : "stream", exit: keep.exit, energy: keep.energy });
    start();
  }
  let resizeT = 0;
  window.addEventListener("resize", () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(relayout, 150);
  });

  return { show, hide: leave };
}
