// Chakra (Martin Cooper, "Polivoks"): a figure in meditation, its body dark as aubergine and drawn only in thin
// electric blue light, before a slow field of heat: red, with yellow and green where it burns hottest and
// cyan veins where it is cold, maroon at every border. The colours are measured from the sleeve; the figure is
// drawn here, line by line (draw below), so its lines stay sharp at any size.
// On the music: the kick lights the disc at the heart and sends a brightness out along every line from there;
// the third eye and its rays open with the lead, the halo with the pads; the bass moves the heat. The figure
// itself breathes slowly and never bumps.
const W = 2048, H = 1792; // the drawing: x -0.57..0.57 of the short side across, y up from the bottom
const SX = W / 1.14;
const px = (x) => W / 2 + x * SX, py = (y) => H / 2 - y * SX;

// red: the body, green: its lines, blue: soft shading of blue light inside it
function draw() {
  const make = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, W, H); g.lineCap = g.lineJoin = "round"; g.strokeStyle = g.fillStyle = "#fff"; return [c, g]; };
  const [body, b] = make(), [line, l] = make(), [soft, s] = make();
  // a path through points, smooth; mirrored if asked. Each point [x, y]
  const curve = (g, pts, flip = 1, close = false) => {
    const P = pts.map(([x, y]) => [px(x * flip), py(y)]), n = P.length, at = (i) => (close ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]);
    g.beginPath(); g.moveTo(...P[0]);
    for (let i = 0; i < (close ? n : n - 1); i += 1) { const a = at(i - 1), c = at(i), d = at(i + 1), e = at(i + 2); g.bezierCurveTo(c[0] + (d[0] - a[0]) / 6, c[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - c[0]) / 6, d[1] - (e[1] - c[1]) / 6, d[0], d[1]); }
  };
  const both = (pts, w, g = l, alpha = 1) => { for (const f of [-1, 1]) { g.globalAlpha = alpha; g.lineWidth = w; curve(g, pts, f); g.stroke(); } g.globalAlpha = 1; };
  const one = (pts, w, g = l, alpha = 1) => { g.globalAlpha = alpha; g.lineWidth = w; curve(g, pts); g.stroke(); g.globalAlpha = 1; };
  // half of each outline, from the middle out; the other half is its mirror
  const mirror = (half) => [...half, ...half.slice().reverse().filter(([x]) => x > 1e-4).map(([x, y]) => [-x, y])];
  const HEAD = mirror([[0, 0.432], [0.038, 0.424], [0.07, 0.398], [0.108, 0.366], [0.128, 0.318], [0.13, 0.272], [0.118, 0.232], [0.092, 0.202], [0.05, 0.186], [0, 0.181]]);
  const TRUNK = mirror([[0, 0.2], [0.075, 0.202], [0.098, 0.186], [0.17, 0.17], [0.27, 0.157], [0.35, 0.118], [0.392, 0.05], [0.416, -0.04], [0.432, -0.13], [0.424, -0.178], [0.372, -0.226], [0.28, -0.292], [0.19, -0.346], [0.115, -0.376], [0.04, -0.386], [0, -0.387]]);
  const GAP = [[0.224, -0.012], [0.244, -0.05], [0.272, -0.094], [0.3, -0.122], [0.262, -0.154], [0.222, -0.178], [0.216, -0.12], [0.223, -0.06]]; // between arm and side
  const EAR = [[0.128, 0.318], [0.146, 0.324], [0.152, 0.298], [0.145, 0.262], [0.146, 0.224], [0.13, 0.21], [0.118, 0.232]];
  for (const g of [b]) { curve(g, HEAD, 1, true); g.fill(); curve(g, TRUNK, 1, true); g.fill(); for (const f of [-1, 1]) { curve(g, EAR, f, true); g.fill(); g.fillStyle = "#000"; curve(g, GAP, f, true); g.fill(); g.fillStyle = "#fff"; } }
  const tri = [[0, -0.288], [0.03, -0.302], [0.08, -0.308], [0.135, -0.308], [0.142, -0.313], [0.115, -0.322], [0.075, -0.322], [0.04, -0.312], [0.016, -0.304], [0, -0.303]]; // light where the forearms meet
  l.lineWidth = 5; curve(l, HEAD.slice(0, 19), 1, true); l.stroke(); curve(l, TRUNK, 1, true); l.stroke();
  l.globalCompositeOperation = "source-over"; l.fillStyle = "#000"; // the neck is open: no line between it and the trunk
  l.fillRect(px(-0.088), py(0.214), px(0.088) - px(-0.088), py(0.178) - py(0.214)); l.fillStyle = "#fff";
  both(EAR, 4); both([[0.137, 0.3], [0.139, 0.27], [0.133, 0.244]], 2.5, l, 0.8); both([[0.144, 0.292], [0.138, 0.258], [0.139, 0.226]], 2, l, 0.5);
  both(GAP.concat([GAP[0]]), 5);
  both([[0.118, 0.232], [0.09, 0.201], [0.04, 0.188], [0, 0.185]], 4); // the chin
  // the face: lowered lids, long brows, a quiet smile
  both([[0.026, 0.331], [0.05, 0.341], [0.078, 0.341], [0.103, 0.329]], 4.5);
  both([[0.024, 0.307], [0.045, 0.317], [0.066, 0.316], [0.092, 0.304]], 5); both([[0.026, 0.306], [0.048, 0.3], [0.068, 0.301], [0.09, 0.304]], 3, l, 0.85); both([[0.03, 0.321], [0.055, 0.327], [0.086, 0.317]], 2, l, 0.5);
  both([[0.013, 0.322], [0.01, 0.296], [0.014, 0.28], [0.021, 0.27], [0.015, 0.262], [0.004, 0.264], [0, 0.26]], 3.5);
  both([[0, 0.247], [0.01, 0.25], [0.03, 0.245], [0.041, 0.249]], 4); both([[0, 0.228], [0.016, 0.23], [0.032, 0.239], [0.041, 0.249]], 4); one([[-0.036, 0.243], [0, 0.238], [0.036, 0.243]], 2.5, l, 0.9);
  both([[0, 0.212], [0.012, 0.213], [0.022, 0.218]], 2, l, 0.45);
  for (const f of [-1, 1]) { s.globalAlpha = 1; curve(s, [[0.034, 0.306], [0.05, 0.313], [0.066, 0.312], [0.082, 0.305], [0.064, 0.302], [0.048, 0.301]], f, true); s.fill(); s.globalCompositeOperation = "destination-out"; s.beginPath(); s.arc(px(0.058 * f + 0.0015), py(0.3085), 0.0062 * SX, 0, 7); s.fill(); s.globalCompositeOperation = "source-over"; }
  curve(s, [[-0.032, 0.245], [0, 0.246], [0.032, 0.245], [0.018, 0.234], [0, 0.231], [-0.018, 0.234]], 1, true); s.globalAlpha = 0.85; s.fill();
  // three folds of the neck, the collar bones, the chest, the sides
  for (let i = 0; i < 4; i += 1) one([[-0.07 - 0.005 * i, 0.176 - 0.013 * i], [0, 0.168 - 0.014 * i], [0.07 + 0.005 * i, 0.176 - 0.013 * i]], 3.5 - 0.4 * i, l, 0.95 - 0.13 * i);
  both([[0.035, 0.118], [0.1, 0.129], [0.17, 0.146], [0.23, 0.148]], 2.5, l, 0.4);
  both([[0.05, -0.018], [0.1, -0.037], [0.16, -0.035], [0.206, -0.01], [0.232, 0.022]], 4); both([[0.12, -0.033], [0.18, -0.02], [0.226, 0.012]], 2.5, l, 0.6);
  both([[0.224, -0.012], [0.216, -0.09], [0.214, -0.17], [0.186, -0.236], [0.145, -0.3]], 4); both([[0.21, -0.06], [0.203, -0.13], [0.2, -0.18], [0.17, -0.244]], 2, l, 0.45);
  both([[0.3, -0.122], [0.33, -0.114], [0.352, -0.108]], 3, l, 0.7); both([[0.262, 0.03], [0.256, 0.0], [0.24, -0.03]], 2, l, 0.5);
  both([[0.145, -0.306], [0.2, -0.27], [0.222, -0.178]], 3, l, 0.6);
  // the hands, one laid in the other, thumbs touching
  curve(s, mirror(tri), 1, true); s.globalAlpha = 0.9; s.fill(); both(tri, 4);
  for (let i = 3; i >= 0; i -= 1) { // four fingers of the upper hand, one under another, then the thumbs, tip to tip
    const x0 = 0.074 - 0.004 * i, x1 = -0.058 + 0.009 * i, y = -0.341 - 0.0098 * i, r = 0.0062 - 0.0004 * i;
    const f = [[x0, y + r - 0.004], [0.03, y + r + 0.002], [x1 + 0.01, y + r], [x1, y], [x1 + 0.01, y - r], [0.03, y - r + 0.002], [x0, y - r - 0.004]];
    l.fillStyle = "#000"; curve(l, f); l.fill(); l.fillStyle = "#fff"; one(f, 3, l, 0.95 - 0.1 * i); one([[x1 + 0.036, y + r - 0.001], [x1 + 0.034, y], [x1 + 0.036, y - r + 0.001]], 1.8, l, 0.5);
  }
  both([[0.066, -0.33], [0.04, -0.314], [0.016, -0.306], [0.002, -0.309], [0.004, -0.317], [0.026, -0.323], [0.05, -0.335]], 3.4);
  both([[0.07, -0.336], [0.098, -0.349], [0.12, -0.372]], 2.5, l, 0.5);
  // the glow inside each edge, and soft light modelling the flesh
  const [glow, g] = make(); g.filter = "blur(16px)"; g.drawImage(line, 0, 0); g.filter = "blur(5px)"; g.globalCompositeOperation = "lighter"; g.globalAlpha = 0.6; g.drawImage(line, 0, 0); g.filter = "none"; g.globalAlpha = 1; g.drawImage(soft, 0, 0);
  // into one picture
  const B = b.getImageData(0, 0, W, H), L = l.getImageData(0, 0, W, H).data, G = g.getImageData(0, 0, W, H).data;
  for (let i = 0; i < B.data.length; i += 4) { B.data[i + 1] = L[i]; B.data[i + 2] = G[i]; B.data[i + 3] = 255; }
  b.putImageData(B, 0, 0);
  return body;
}

export default {
  name: "Chakra",
  scale: 1.5,
  still: 1,
  uniforms: {
    uDraw: (THREE) => { const t = new THREE.CanvasTexture(draw()); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t; },
    uWave: () => [9, 9, 9, 9], uHeart: 0, uSong: 0, uFlow: 0,
  },
  frame(own, U, L, sec, state) {
    const w = own.uWave.value, live = U.uLive.value;
    for (let i = 0; i < 4; i += 1) w[i] += sec;
    if (L.beat && live > 0.5) { state.next = ((state.next ?? -1) + 1) % 4; w[state.next] = 0; }
    const soft = (k, goal, s) => { own[k].value += (goal - own[k].value) * (1 - Math.exp(-sec / s)); };
    soft("uHeart", U.uPunch.value, U.uPunch.value > own.uHeart.value ? 0.04 : 0.2);
    soft("uSong", U.uLead.value * live, 0.25);
    own.uFlow.value += sec * (0.035 + live * (0.05 + 0.2 * U.uBass.value + 0.08 * U.uHeat.value)) * U.uMotion.value;
  },
  fs: /* glsl */ `
uniform sampler2D uDraw;
uniform float uWave[4], uHeart, uSong, uFlow; // seconds since each of the last four kicks
const vec3 AUB = vec3(0.052, 0.0, 0.019), MAR = vec3(0.26, 0.012, 0.055), RED = vec3(0.90, 0.012, 0.03), YEL = vec3(0.96, 0.88, 0.02), GRN = vec3(0.24, 0.78, 0.04);
const vec3 CYAN = vec3(0.03, 0.74, 0.86), BLUE = vec3(0.03, 0.20, 0.62), ICE = vec3(0.62, 0.90, 0.95);
// the heat: smooth slow swells; its cold veins run where one of them changes sign
vec3 field(vec2 p) {
  float t = uFlow;
  vec2 q = p * 1.55 + vec2(0.7, 0.0);
  q += 0.55 * vec2(sin(q.y * 1.7 + t * 1.1) + 0.5 * sin(q.y * 3.1 - t * 0.7 + 1.0), cos(q.x * 1.5 - t * 0.9) + 0.5 * cos(q.x * 2.9 + t * 0.8 + 2.0));
  float a = sin(q.x * 1.9 + 0.6 * sin(t * 0.5)) + sin(q.y * 1.7 + 0.4 + 0.5 * cos(t * 0.4)) + 0.6 * sin((q.x + q.y) * 1.6 - t * 0.6);
  float b = sin(q.x * 2.3 + 1.7 - t * 0.35) * sin(q.y * 1.9 + 0.8 + t * 0.3) + 0.35 * sin(q.x * 4.1 + q.y * 1.3 + t);
  float grain = (noise2(p * 720.0) + noise2(p * 410.0 + 9.0) - 1.0) * 0.024; // the print's fine tooth
  float vein = abs(a + 0.25 * b) + grain, hot = b + 0.22 * a + grain;
  vec3 c = mix(RED, MAR, smoothstep(0.62, 0.36, vein));
  c = mix(c, YEL, smoothstep(0.62, 0.76, hot) * smoothstep(0.5, 0.75, vein));
  c = mix(c, vec3(0.93, 0.36, 0.02), 0.8 * exp(-pow((hot - 0.65) / 0.07, 2.0)) * smoothstep(0.5, 0.75, vein));
  c = mix(c, GRN, smoothstep(1.1, 1.24, hot) * smoothstep(0.5, 0.75, vein));
  c = mix(c, BLUE * 0.8, smoothstep(0.36, 0.26, vein));
  return mix(c, CYAN, smoothstep(0.27, 0.18, vein));
}
vec3 scene(vec2 p) {
  p /= uZoom;
  p.y += 0.035;
  float breath = sin(uTime * 0.55);
  vec2 q = p * 0.98;
  q.y -= 0.003 * breath * smoothstep(-0.35, 0.15, q.y);
  q.x /= 1.0 + 0.008 * breath * exp(-pow((q.y + 0.02) / 0.16, 2.0));
  vec2 uv = vec2(q.x / 1.14 + 0.5, q.y * ${(SX / H).toFixed(6)} + 0.5);
  vec3 d = texture2D(uDraw, uv).rgb * step(abs(uv.x - 0.5), 0.5) * step(abs(uv.y - 0.5), 0.5);
  vec3 col = field(p);
  // the halo: an open band behind the head, brighter with the pads
  vec2 hq = (q - vec2(0.0, 0.302)) / vec2(0.305, 0.198);
  float hr = length(hq), hw = 0.05 + 0.028 * abs(hq.x), hd = abs(hr - 1.0) / hw, he = fwidth(hr) / hw * 1.5;
  float band = smoothstep(1.0 + he, 1.0 - he, hd);
  vec3 halo = mix(mix(CYAN, BLUE, 0.35 + 0.3 * sin(atan(hq.y, hq.x) * 3.0 + uFlow * 2.0)), ICE, smoothstep(0.55, 0.95, hd) + 0.35 * uPad);
  col = mix(col, halo * (0.75 + 0.45 * uPad), band);
  col *= 1.0 - 0.45 * (1.0 - d.r) * smoothstep(0.0, 0.6, d.b); // the field darkens round the body's edge
  vec3 body = AUB * (0.85 + 0.35 * noise2(q * 5.0)) + vec3(0.012, 0.0, 0.02) * (noise2(q * 720.0) - 0.5);
  // light within: the disc at the heart, the third eye, and rays falling from it over the throat
  vec2 heart = (q - vec2(0.0, -0.032)) / vec2(0.075, 0.045), eye = (q - vec2(0.0, 0.392)) / vec2(0.031, 0.017);
  float hl = length(heart), el = length(eye), tooth = 0.55 + 0.75 * noise2(q * 620.0) * (0.6 + 0.8 * noise2(q * 90.0));
  float disc = smoothstep(1.02, 0.86, hl) * (0.4 + 0.75 * smoothstep(0.5, 0.86, hl)) + 0.14 * exp(-max(hl - 0.9, 0.0) * 2.4) * smoothstep(0.8, 1.0, hl);
  body += vec3(0.06, 0.24, 0.72) * disc * tooth * (0.55 + 1.3 * uHeart);
  body += vec3(0.07, 0.28, 0.78) * smoothstep(1.05, 0.8, el) * tooth * (0.6 + 0.8 * uSong);
  vec2 rq = q - vec2(0.0, 0.385); float ang = rq.x / max(-rq.y, 0.02);
  float rays = 0.0; for (int i = 0; i < 6; i++) { float f = (float(i) - 2.5) * 0.105; rays += smoothstep(0.011, 0.0, abs(ang - f - 0.01 * sin(uTime * 0.3 + f * 30.0))) * (0.5 + 0.5 * noise2(vec2(f * 40.0, uTime * 0.5))); }
  body += vec3(0.06, 0.25, 0.7) * rays * smoothstep(0.02, 0.08, -rq.y) * smoothstep(0.4, 0.16, -rq.y) * (0.1 + 0.5 * uSong) * tooth;
  // blue light along the lines; each kick sends a brightness out from the heart
  float far = length(q - vec2(0.0, -0.032)), run = 0.0;
  for (int i = 0; i < 4; i++) run += exp(-pow((far - uWave[i] * 0.62) / 0.05, 2.0)) * exp(-uWave[i] * 1.5);
  float lit = 0.72 + 0.12 * uPad + 1.15 * run * uLive;
  body += vec3(0.035, 0.17, 0.60) * d.b * (0.55 + 0.5 * noise2(q * 14.0 + 3.0)) * lit * (0.8 + 0.3 * tooth);
  vec3 ink = mix(vec3(0.10, 0.42, 0.88), ICE, sat(0.15 + 0.55 * d.b + 0.6 * run));
  body = mix(body, ink * lit * 1.05, sat(d.g * 1.1));
  body = mix(body, ICE * (0.8 + 0.2 * lit), smoothstep(0.86, 1.0, d.b) * 0.9);
  col = mix(col, body, d.r);
  col += ink * d.g * (1.0 - d.r) * lit * 0.8;
  col = max(col, 0.0);
  col = pow(col, vec3(0.4545)); // these are the sleeve's inks in light; the screen's own curve
  return col;
}
`,
};
