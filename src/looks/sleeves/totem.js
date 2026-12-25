// Totem (Space Tribe, "Tantra Mantra"; only the colours are the sleeve's): an abstract tower of mushroom
// forms built one on another (gilled caps, ribbed bulbs, fat rings, beads), rooted in the floor; on its wide
// top cap grows a garden of small mushrooms, more of them on the lower caps and round its foot. Round it an
// arched hall of checkers runs away to one point behind it, in the sleeve's inks: orange, yellow and royal
// blue near us, then green and cyan, violet and magenta at the far end.
// On the music: the colours travel along the hall with the pads, the tower breathes and its garden sways and
// swells with the bass, a drop opens the glow at the end of the hall.
// The hall is found exactly (no marching) and its checkers are averaged over each pixel, so they never
// shimmer; the tower is marched only inside its own bounds, each ray looking only at the small mushrooms it
// can meet.
const GARDEN = 40;
const CAP = { y: 1.3, r: 0.64, h: 0.4 };

// where the small mushrooms grow: over the cap from its crown outward, and in the ground round the foot
function plant() {
  const out = [];
  const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
  const top = 25;
  for (let i = 0; i < GARDEN; i += 1) {
    const a = i * 2.39996 + rnd(i, 1) * 0.5;
    if (i < top) {
      const phi = 1.12 * Math.sqrt((i + 0.25) / top); // from the crown down the slope
      const sp = Math.sin(phi), cp = Math.cos(phi);
      const n = [(sp * Math.cos(a)) / CAP.r, cp / CAP.h, (sp * Math.sin(a)) / CAP.r];
      const l = Math.hypot(...n);
      const d = [n[0] / l, n[1] / l + 0.55, n[2] / l], m = Math.hypot(...d);
      const size = (0.3 * (1 - 0.62 * (i / top)) + 0.05) * (0.7 + 0.6 * rnd(i, 2));
      out.push({ at: [CAP.r * sp * Math.cos(a) * 0.97, CAP.y + CAP.h * cp * 0.97, CAP.r * sp * Math.sin(a) * 0.97], up: d.map((v) => v / m), size, hue: rnd(i, 3) });
    } else if (i < top + 7) { // on the two lower caps, out toward their rims
      const low = i % 2, c = low ? { y: 0.375, r: 0.4, h: 0.16 } : { y: 0.86, r: 0.5, h: 0.19 };
      const sp = 0.8, cp = 0.6, size = 0.08 + 0.09 * rnd(i, 2);
      const d = [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], m = Math.hypot(...d);
      out.push({ at: [c.r * sp * Math.cos(a), c.y + c.h * cp - 0.006, c.r * sp * Math.sin(a)], up: d.map((v) => v / m), size, hue: rnd(i, 3) });
    } else {
      const r = 0.4 + 0.2 * rnd(i, 4), size = 0.1 + 0.15 * rnd(i, 2);
      const d = [Math.cos(a) * 0.25, 1, Math.sin(a) * 0.25], m = Math.hypot(...d);
      out.push({ at: [r * Math.cos(a), -0.01, r * Math.sin(a)], up: d.map((v) => v / m), size, hue: rnd(i, 3) });
    }
  }
  return out;
}

export default {
  name: "Totem",
  scale: 1.15,
  uniforms: {
    uAt: (THREE) => plant().map((m) => new THREE.Vector4(...m.at, m.size)),
    uUp: (THREE) => plant().map((m) => new THREE.Vector4(...m.up, m.hue)),
  },
  frame(own, U, L, sec, state) {
    // the garden leans and swells, slowly, each its own way
    state.home = state.home || plant();
    state.bass = (state.bass || 0) + (U.uBass.value - (state.bass || 0)) * Math.min(1, sec * 2.5);
    const t = U.uT.value;
    state.home.forEach((m, i) => {
      const lean = 0.07 + 0.06 * state.bass;
      own.uUp.value[i].x = m.up[0] + lean * Math.sin(t * 0.9 + i * 1.7);
      own.uUp.value[i].z = m.up[2] + lean * Math.cos(t * 0.7 + i * 2.3);
      own.uAt.value[i].w = m.size * (1 + 0.1 * state.bass * (0.6 + 0.4 * Math.sin(i * 2.1 + t * 0.6)));
    });
  },
  fs: /* glsl */ `
uniform vec4 uAt[${GARDEN}], uUp[${GARDEN}];
const vec3 TP = vec3(0.0, 0.0, 2.2); // where the tower stands
const float VR = 3.1119;             // the hall's arch: its checkers meet the floor's without a seam
const float CY = ${CAP.y.toFixed(2)}, CR = ${CAP.r.toFixed(2)}, CH = ${CAP.h.toFixed(2)};
int gSel[10];
int gN = 0;
float gMat;   // the tower's forms: 1 root, 2 the top cap, 3 middle cap, 4 low cap, 5-7 bulbs, 8 9 rings, 0 stem;
              // 10+ a small mushroom's cap, 60+ its stem

float rbox(vec2 q, vec2 b, float r) { vec2 d = abs(q) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
float caps(vec3 p, vec3 a, vec3 b, float r) { vec3 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)) - r; }
float ell(vec3 p, vec3 r) { float k = length(p / r); return k * (k - 1.0) / max(length(p / (r * r)), 1e-4); }

// a mushroom cap: a wide dome with a thin turned lip, hollow beneath
float capOf(vec3 q, float R, float H, float a) {
  float w = R * (1.0 + 0.018 * sin(a * 3.0 + R * 9.0) + 0.012 * sin(a * 7.0 + R * 5.0));
  return smax(max(ell(q, vec3(w, H, w)), -q.y - 0.09 * R * 0.6), -ell(q + vec3(0.0, H * 0.25, 0.0), vec3(w * 0.985, H * 0.43, w * 0.985)), 0.012) * 0.85;
}
void take(inout float d, float s, float k, float id) { if (s < d) gMat = id; d = smin(d, s, k); }
float tower(vec3 p) {
  float r = length(p.xz), a = atan(p.x, -p.z);
  gMat = 2.0;
  float d = capOf(p - vec3(0.0, CY, 0.0), CR, CH, a);
  if (r > 0.62 && p.y < 1.2) return min(d, r - 0.55); // well clear of the rest, this is all we need to know
  if (p.y > 1.5) return d;
  float br = 1.0 + 0.035 * uBass;
  // the stem through it all, then the forms from the floor up, each pressed softly into the next
  take(d, max(r - 0.085 - 0.012 * cos(a * 9.0), p.y - 1.32), 0.02, 0.0);
  float root = 0.1 + 0.36 * exp(-max(p.y, 0.0) * 13.0) + 0.028 * cos(a * 8.0) * exp(-max(p.y, 0.0) * 9.0); // roots spreading over the floor
  if (p.y < 0.55) {
  take(d, max(r - root, p.y - 0.3) * 0.7, 0.03, 1.0);
  take(d, ell(p - vec3(0.0, 0.225, 0.0), vec3(0.205 * br, 0.125, 0.205 * br) * (1.0 + 0.035 * cos(a * 16.0))) * 0.9, 0.025, 5.0);
  take(d, capOf(p - vec3(0.0, 0.375, 0.0), 0.4, 0.16, a + 1.0), 0.016, 4.0);
  } else d = min(d, p.y - 0.5);
  take(d, length(vec2(r - 0.115, p.y - 0.565)) - 0.052, 0.014, 8.0);
  take(d, ell(p - vec3(0.0, 0.705, 0.0), vec3(0.165 * br, 0.115, 0.165 * br)), 0.014, 6.0);
  take(d, capOf(p - vec3(0.0, 0.86, 0.0), 0.5, 0.19, a + 2.4), 0.016, 3.0);
  if (p.y < 0.95) return min(d, 1.02 - p.y);
  float sect = (fract(a / TAU * 13.0) - 0.5) * TAU / 13.0; // a ring of beads
  take(d, length(vec3(r * cos(sect) - 0.135, p.y - 1.075, r * sin(sect))) - 0.036, 0.01, 9.0);
  take(d, ell(p - vec3(0.0, 1.19, 0.0), vec3(0.15 * br, 0.105, 0.15 * br) * (1.0 + 0.045 * cos(a * 11.0))) * 0.9, 0.018, 7.0);
  return d;
}
// a small mushroom: a stem, and a cap that is a bell or a flat dome
float shroom(int i, vec3 p, inout float mat) {
  vec3 ax = normalize(uUp[i].xyz);
  float s = uAt[i].w;
  vec3 q = p - uAt[i].xyz;
  float h = dot(q, ax) / s, r = length(q - ax * h * s) / s;
  float bell = step(0.5, fract(uUp[i].w * 7.3));
  float stem = max(r - (0.075 + 0.05 * (1.0 - h) * (1.0 - h)), abs(h - 0.36) - 0.4);
  vec2 k = bell > 0.5 ? vec2(0.3, 0.4) : vec2(0.44, 0.27);
  vec2 c = vec2(r, h - 0.64);
  float l = length(c / k);
  float dome = l * (l - 1.0) / max(length(c / (k * k)), 1e-3);
  float cap = smax(dome, -(c.y + 0.02 - 0.12 * (0.4 - r)), 0.03);
  mat = cap < stem ? 10.0 + float(i) : 60.0 + float(i);
  return min(cap, stem) * s;
}
float map(vec3 p) {
  float d = tower(p);
  for (int j = 0; j < 10; j++) {
    if (j >= gN) break;
    float m, s = shroom(gSel[j], p, m);
    if (s < d) gMat = m;
    d = smin(d, s, 0.008);
  }
  return d;
}

// checkers, averaged over the pixel's footprint w (in checker units, across and along)
float checkers(vec2 x, vec2 w) {
  w = max(w, vec2(1e-4));
  vec2 i = 2.0 * (abs(fract((x - 0.5 * w) * 0.5) - 0.5) - abs(fract((x + 0.5 * w) * 0.5) - 0.5)) / w;
  return 0.5 - 0.5 * i.x * i.y;
}
// the sleeve's inks along the hall, near to far
vec3 ink(float s) {
  vec3 c = mix(vec3(1.0, 0.4, 0.02), vec3(0.95, 0.8, 0.03), smoothstep(0.7, 1.3, s));
  c = mix(c, vec3(0.05, 0.42, 0.06), smoothstep(1.4, 1.85, s));
  c = mix(c, vec3(0.04, 0.42, 0.85), smoothstep(2.0, 2.6, s));
  c = mix(c, vec3(0.28, 0.07, 0.75), smoothstep(2.7, 3.2, s));
  return mix(c, vec3(1.0, 0.07, 0.42), smoothstep(3.2, 3.9, s));
}
float reach(float z) { return log(max(z + 2.0, 0.2)) * 1.22 - 0.42 + 0.14 * sin(uT * 0.21) + 0.3 * (uPad - 0.4); }
vec3 hall(vec3 ro, vec3 rd, float pix, out float t, out vec3 pos, out vec3 n) {
  float tf = rd.y < 0.0 ? -ro.y / rd.y : 1e9;
  float a = dot(rd.xy, rd.xy), b = dot(ro.xy, rd.xy), c = dot(ro.xy, ro.xy) - VR * VR;
  float tv = (-b + sqrt(max(b * b - a * c, 0.0))) / max(a, 1e-7);
  t = min(tf, tv);
  pos = ro + rd * t;
  vec2 g;
  if (tf < tv) { n = vec3(0.0, 1.0, 0.0); g = vec2(pos.x, pos.z); }
  else { n = vec3(-pos.xy / VR, 0.0); g = vec2(VR + VR * atan(pos.y, pos.x), pos.z); }
  float foot = 2.0 * t * pix;
  vec2 w = vec2(foot, foot / max(abs(dot(n, rd)), 1e-3));
  float k = checkers(g * 2.0 + 0.5, w);
  float s = reach(pos.z);
  vec3 blue = mix(vec3(0.008, 0.06, 0.5), vec3(0.03, 0.02, 0.3), smoothstep(2.6, 3.6, s));
  vec3 col = mix(blue, ink(s), k);
  // the far end glows
  col += vec3(1.0, 0.12, 0.5) * smoothstep(3.0, 5.2, s) * (0.35 + 0.5 * uDrop);
  return col;
}

// the tower's enamels: the sleeve's inks, drifting slowly from one to the next with the pads
vec3 enamel(float id) {
  float k = fract(id * 0.381 + uT * 0.006 + 0.08 * uPad) * 7.0;
  vec3 c = mix(vec3(1.0, 0.13, 0.02), vec3(1.0, 0.45, 0.02), smoothstep(0.6, 1.0, k));
  c = mix(c, vec3(0.98, 0.76, 0.05), smoothstep(1.6, 2.0, k));
  c = mix(c, vec3(0.12, 0.6, 0.09), smoothstep(2.6, 3.0, k));
  c = mix(c, vec3(0.03, 0.48, 0.9), smoothstep(3.6, 4.0, k));
  c = mix(c, vec3(0.36, 0.1, 0.85), smoothstep(4.6, 5.0, k));
  c = mix(c, vec3(1.0, 0.08, 0.45), smoothstep(5.6, 6.0, k));
  return mix(c, vec3(1.0, 0.13, 0.02), smoothstep(6.6, 7.0, k));
}

vec3 scene(vec2 p) {
  float turn = 0.32 * sin(uT * 0.07);
  vec3 ta = vec3(0.0, 1.03, TP.z);
  vec3 ro = ta + vec3(4.1 * sin(turn), 0.2 + 0.1 * sin(uT * 0.05), -4.1 * cos(turn));
  vec3 fw = normalize(ta - ro), rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw)), up = cross(fw, rt);
  float fl = 1.42 * uZoom;
  vec3 rd = normalize(fw * fl + p.x * rt + p.y * up);
  float pix = 1.0 / (min(uRes.x, uRes.y) * fl); // one pixel's angle

  float th;
  vec3 hp, hn;
  vec3 col = hall(ro, rd, pix, th, hp, hn);
  vec3 L = normalize(vec3(-0.55, 0.75, -0.6)), warm = vec3(1.0, 0.93, 0.82);
  if (hn.y > 0.5) {
    // the floor: lit from the upper left, the tower's shadow lying on it, close and dark at the foot
    vec2 f = hp.xz - TP.xz;
    float along = dot(f, normalize(-L.xz)), across = dot(f, normalize(vec2(L.z, -L.x)));
    float wd = 0.3 + 0.34 * smoothstep(0.6, 1.3, along);
    float shade = smoothstep(wd + 0.12 + 0.12 * along, wd - 0.1, abs(across)) * smoothstep(-0.2, 0.1, along) * smoothstep(2.4, 0.8, along);
    col *= 1.0 - 0.62 * shade;
    col *= 1.0 - 0.8 * exp(-pow(max(length(f) - 0.33, 0.0) * 9.0, 1.3)) ;
  }
  col *= 0.42 + 0.34 * smoothstep(0.1, 0.8, length(p)); // the hall a little back, so the tower stands out

  // the tower, inside its own cylinder
  vec3 o = ro - TP;
  float a = dot(rd.xz, rd.xz), b = dot(o.xz, rd.xz), c = dot(o.xz, o.xz) - 0.78 * 0.78, disc = b * b - a * c;
  if (disc > 0.0) {
    float t0 = max((-b - sqrt(disc)) / a, 0.0), t1 = min((-b + sqrt(disc)) / a, th);
    if (rd.y < 0.0) t0 = max(t0, (2.2 - o.y) / rd.y); else t1 = min(t1, (2.2 - o.y) / rd.y);
    // the small mushrooms this ray can meet
    for (int i = 0; i < ${GARDEN}; i++) {
      if (gN >= 10) break;
      vec3 m = uAt[i].xyz + normalize(uUp[i].xyz) * uAt[i].w * 0.5 - o;
      float along = dot(m, rd), rr = uAt[i].w * 0.72;
      if (dot(m, m) - along * along < rr * rr) { gSel[gN] = i; gN++; }
    }
    float t = t0, hit = 0.0, near = 1e3, tn = t0;
    for (int i = 0; i < 90; i++) {
      if (t > t1) break;
      float d = map(o + rd * t);
      if (d < 0.0005 * t) { hit = 1.0; break; }
      if (d / t < near) { near = d / t; tn = t; }
      t += d * 0.85;
    }
    float cov = hit > 0.5 ? 1.0 : 1.0 - smoothstep(0.0, 1.3, near / pix); // its outline smoothed over a pixel
    if (hit < 0.5) t = tn;
    if (cov > 0.0) {
      vec3 q = o + rd * t;
      map(q);
      float mat = gMat, e = max(0.0012, pix * t);
      vec2 k = vec2(1.0, -1.0);
      vec3 n = normalize(k.xyy * map(q + k.xyy * e) + k.yyx * map(q + k.yyx * e) + k.yxy * map(q + k.yxy * e) + k.xxx * map(q + k.xxx * e));
      float occ = 0.0;
      for (int i = 1; i <= 3; i++) { float h = 0.024 * float(i) * float(i); occ += (h - map(q + n * h)) / h * (0.5 / float(i)); }
      occ = sat(1.0 - 0.95 * occ);
      float sh = 1.0, s = 0.02;
      for (int i = 0; i < 10; i++) { float h = tower(q + n * 0.004 + L * s); sh = min(sh, 9.0 * h / s); s += clamp(h, 0.03, 0.18); if (sh < 0.02) break; }
      sh = smoothstep(0.0, 1.0, sat(sh));
      // the ink's stipple
      float g1 = fbm3(q * 9.0), grain = noise3(q * 70.0) * 0.6 + noise3(q * 150.0) * 0.4;
      vec3 base;
      float gloss = 0.1, sss = 0.0;
      float ta2 = atan(q.x, -q.z), tr = length(q.xz);
      if (mat < 0.5) { base = mix(vec3(0.55, 0.68, 0.2), vec3(0.95, 0.86, 0.6), 0.5 + 0.5 * cos(ta2 * 18.0)); sss = 0.2; }
      else if (mat < 1.5) {
        // the roots: moss over warm bark
        base = mix(vec3(0.4, 0.16, 0.04), vec3(0.16, 0.36, 0.04), smoothstep(0.35, 0.65, g1 + 0.2 * n.y)) * (0.6 + 0.7 * grain);
      } else if (mat < 4.5) {
        // a cap: enamel deepening to its rim, inked with stipple into its shade, a pale lip; gills beneath
        float R = mat < 2.5 ? CR : mat < 3.5 ? 0.5 : 0.4, y0 = mat < 2.5 ? CY : mat < 3.5 ? 0.86 : 0.375, cr = tr / R;
        vec3 ink1 = mat < 2.5 ? mix(vec3(1.0, 0.17, 0.02), vec3(0.95, 0.07, 0.08), 0.5 + 0.5 * sin(uT * 0.05)) : enamel(mat);
        if (n.y < -0.12 && cr < 0.94) {
          base = mix(mix(ink1, vec3(0.5, 0.2, 0.08), 0.5) * 0.55, vec3(1.0, 0.8, 0.5), 0.5 + 0.5 * cos(ta2 * (mat < 2.5 ? 84.0 : 64.0)));
          sss = 0.32;
        } else {
          base = mix(ink1 * 1.1, ink1 * 0.55, smoothstep(0.25, 1.0, cr)) * (0.92 + 0.16 * noise2(vec2(ta2 * 24.0, cr * 3.0)));
          if (mat > 2.5) { // rows of pale spots round the lower caps, smaller toward the crown
            float row = floor(cr * 7.0), ns = floor(6.0 + row * 5.0);
            vec2 sp = vec2((fract(ta2 / TAU * ns + 0.5 * mod(row, 2.0)) - 0.5) * TAU / ns * cr * 7.0, fract(cr * 7.0) - 0.5);
            base = mix(base, vec3(1.0, 0.92, 0.72), smoothstep(0.27, 0.22, length(sp)) * step(1.5, row) * step(row, 5.5) * 0.9);
          }
          float dark = sat(0.62 - dot(n, L) * 0.75);
          base = mix(base, base * vec3(0.12, 0.08, 0.12), smoothstep(dark + 0.12, dark - 0.08, grain) * smoothstep(0.12, 0.6, dark));
          if (mat < 2.5) base = mix(base, mix(vec3(0.1, 0.24, 0.02), vec3(0.4, 0.62, 0.05), grain), smoothstep(0.62, 0.3, cr + 0.42 * (g1 - 0.5) + 0.12 * (grain - 0.5))); // moss where the garden grows
          base = mix(base, vec3(1.0, 0.72, 0.3), smoothstep(-0.022, -0.032, (q.y - y0) / (R / 0.64)) * 0.8);
          gloss = 0.6;
        }
      } else {
        // bulbs, rings and beads: glossy enamel, the bulbs with fine stripes of a second ink down their ribs
        vec3 e1 = enamel(mat), e2 = enamel(mat + 2.0);
        float ribs = mat < 5.5 ? 16.0 : mat < 6.5 ? 22.0 : mat < 7.5 ? 11.0 : 0.0;
        base = ribs > 0.0 ? mix(e1, e2, smoothstep(0.35, 0.6, cos(ta2 * ribs + (mat > 5.5 && mat < 6.5 ? q.y * 26.0 : 0.0)))) : e1;
        if (mat > 8.5) base = mix(vec3(1.0, 0.9, 0.65), e1, 0.35);
        gloss = 0.85;
      }
      if (mat > 9.5) {
        bool stem = mat > 59.5;
        int id = int(mat - (stem ? 60.0 : 10.0) + 0.5);
        vec3 ax = normalize(uUp[id].xyz), w = (q - uAt[id].xyz) / uAt[id].w;
        float h = dot(w, ax), hue = uUp[id].w;
        vec3 rad = w - ax * h;
        float r = length(rad);
        if (stem) { base = mix(vec3(0.95, 0.85, 0.6), vec3(0.5, 0.72, 0.18), smoothstep(0.45, 0.0, h)) * (0.8 + 0.3 * grain); sss = 0.3; }
        else {
          vec3 c1 = hue < 0.24 ? vec3(0.98, 0.16, 0.03) : hue < 0.42 ? vec3(1.0, 0.6, 0.03) : hue < 0.58 ? vec3(0.95, 0.07, 0.42) : hue < 0.74 ? vec3(0.03, 0.42, 0.9) : hue < 0.88 ? vec3(0.42, 0.12, 0.85) : vec3(0.2, 0.62, 0.08);
          base = mix(c1 * 1.15, c1 * 0.55, smoothstep(0.1, 0.45, r));
          // pale warts on some, a pale rim on all, gills beneath
          vec3 cell = w * 9.0 + hue * 40.0, ci = floor(cell);
          vec3 off = 0.3 + 0.4 * vec3(hash31(ci), hash31(ci + 7.0), hash31(ci + 13.0));
          float wart = smoothstep(0.34, 0.24, length(fract(cell) - off)) * step(0.35, hash31(ci + 3.0)) * step(0.45, fract(hue * 13.7));
          base = mix(base, vec3(1.0, 0.93, 0.78), wart * 0.9);
          if (dot(n, ax) < -0.25) { base = mix(c1, vec3(1.0, 0.85, 0.6), 0.6) * 0.7; }
          gloss = 0.7;
          sss = 0.18;
        }
      }
      float dif = max(dot(n, L), 0.0) * sh;
      float fill = max(dot(n, normalize(vec3(-0.25, 0.05, -1.0))), 0.0); // a soft light from our side: its forms are always seen
      vec3 R = reflect(rd, n);
      vec3 around = mix(ink(1.0 + 1.6 * sat(R.z + 0.5)), vec3(0.02, 0.1, 0.6), 0.5);
      vec3 lit = warm * (dif * 1.7 + fill * 0.62 * (0.5 + 0.5 * occ)) + vec3(0.16, 0.2, 0.5) * (0.55 + 0.45 * n.y) * occ + ink(0.8) * 0.16 * sat(-n.y) * occ; // key, the hall's blue, the floor's bounce
      lit += vec3(1.0, 0.15, 0.5) * pow(sat(dot(n, normalize(vec3(0.75, 0.15, 0.62)))), 2.0) * 0.75 * occ; // magenta from the far end, along its edge
      lit += vec3(0.1, 0.6, 1.0) * pow(sat(dot(n, normalize(vec3(-0.85, 0.1, 0.5)))), 2.0) * 0.4 * occ;
      vec3 c2 = base * (lit * (0.35 + 0.65 * occ) + sss * warm * (0.4 + 0.6 * sh));
      float fr = 0.04 + 0.96 * pow(1.0 - sat(dot(n, -rd)), 5.0);
      c2 += around * fr * gloss * occ * 0.7;
      c2 += warm * pow(sat(dot(R, L)), 42.0) * gloss * 0.9 * sh;
            col = mix(col, c2, cov);
    }
  }
  return aces(col * 1.12);
}
`,
};
