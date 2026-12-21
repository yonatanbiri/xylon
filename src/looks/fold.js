// Fold: one sheet folded in a zigzag (Miura-ori), lit by a single lamp and seen in perspective, drawn
// per pixel on the GPU. The folds are real height: each pixel's ray is marched into the folded sheet, so
// folds stand in front of each other, cast shadows toward the lamp's far side, and the paper's cut edge
// shows its zigzag profile. Long creases, faces lit in UV ink, deep shade, dark hairline valleys, ridges
// that catch the light, and fine pleats riding up every face (density).
// The sheet is whole columns and half rows with a leaf-shaped outline, so it always ends on a crease. It
// changes size the way paper does: the whole sheet folds up or opens out (an accordion), never cut; a new
// fold count folds whole columns and rows in or out at its edges: an edge column narrows and lies down as if
// folded under, so the outline stays crisp (nothing fades).
// Music: every column of the sheet listens to one band (bass in the middle, air at the edges): a loud
// band folds its column taller and flattens its ridge into a glossy strip, and its high band deepens its
// fine pleats. Sub deepens every fold; each kick sends a fold wave across the sheet and pumps it like an
// accordion; the lead bends the zigzag; pads make the columns meander; hats sparkle along the ridges;
// the air deepens the fine pleats; acid drifts the colour. Each bar the lamp cuts to a new place (the
// shadows swing with it) and the sheet takes a new pose; each phrase it turns, refolds to a new count and
// takes a new fold family: soft curved creases when calm, the sharp Miura as it builds, a finer chevron
// inside the zigzag at the peaks, with more fine pleats the more intense it is. Builds tighten the folds;
// a drop unfolds it over the whole screen. Calm: a floating leaf. Its size follows the passage, eased,
// so it never jitters; the kick squeezes it on the beat.
// Pause: the sheet folds up into a small packet that turns slowly under the lamp; play unfolds it.
// C: Portal's colour lessons, to compare (off by default): the same inks in the same places, voiced like a
// print; the inks run into one another over a spread the music sets (soft in the calm, column by column
// when it drives); the deep ink in the valleys, the body ink on the ridges; the two faces of each fold
// turn the hue a little apart (dichroic); lit faces keep their full ink and only the gloss goes white.

import { hash01 } from "../core/util.js";
import { driveLook } from "../core/drive.js";
import { createFlavour } from "../gfx/flavour.js";
import { log, describeError } from "../core/log.js";
import { spectrum } from "../core/spectrum.js";
import { inkSets, inkSetsRich } from "../gfx/inks.js";

const TAU = Math.PI * 2;
const RENDER = 1; // full resolution: the field is cheap and the creases must stay razor sharp
const NSETS = 8;
const CAMERA = 2.6; // eye distance, in units of half the shorter side
const HEIGHT = 0.8; // the folds stand as real height now: a little lower than the old shading slope reads as paper
const LEAN = 0.2; // the sheet always leans away a little, so its folds stand up in depth
const TAPER = 1.1; // half rows over which a pleat closes down toward its rounded end
const OUTLINE = 0.45; // the side columns are shorter: the sheet's outline is a leaf

const VS = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FS = `#version 300 es
precision highp float;
uniform vec2 uCenter;    // screen centre, px
uniform float uUnit;     // px per unit (half the shorter side)
uniform vec3 uTilt;      // the sheet's tilt about x and y, and the eye distance
uniform vec2 uRot;       // the sheet's turn in its own plane (cos, sin)
uniform vec4 uSheet;     // x: columns across the sheet, y: how far each pleat's rounded end reaches (half rows), z: how long its closing is
uniform vec2 uBound;     // the sheet's half size in its own frame, with room for the zigzag's lean: no paper past it
uniform vec4 uRows[20];  // each column's half rows above and below the middle (columns -40..39, four to a vector)
uniform vec2 uPer;       // fold period: across (columns) and along (rows)
uniform float uSkew;     // how far the zigzag leans
uniform float uDepth;    // fold steepness
uniform float uBandW;    // half width the 24 bands spread over
uniform float uSpec[24];
uniform vec4 uWave;      // the last two kick waves: position, energy, position, energy
uniform vec3 uSun;       // the lamp over the sheet: x, y, height
uniform vec3 uBend;      // the sheet's large curve (light only): amount, frequency, phase
uniform vec3 uInkA;      // lit ink
uniform vec3 uInkB;      // deep ink
uniform vec3 uInkC;      // light accent
uniform vec3 uInkD;      // the next set's lit ink: columns drift between the two
uniform float uHueT;
uniform float uGlow;
uniform float uSat;
uniform float uGlint;
uniform float uNeon;
uniform float uTwinkle;
uniform float uTop;
uniform float uPool;     // how tightly the lamp's pool of light falls off
uniform vec4 uShape;     // x: curved creases (0 a sharp zigzag, 1 a soft wave), y: a finer chevron inside it, z: the columns' meander, w: its phase
uniform vec3 uMicro;     // fine pleats on every face: count, slope, how much the high bands deepen them
uniform float uHMax;     // the tallest a fold can stand: the march starts there
uniform float uShadow;   // how dark the folds' shadows fall
uniform float uRich;     // C key: 0 the original inks, 1 Portal's lessons (print voicing, dichroic turn, gradients, lit glass)
uniform vec2 uGrad;      // the gradients' spread: wide and soft in the calm, tight when the music drives (x the sheet, y its phase)
uniform vec4 uCol[80];   // each column, worked out once a frame: steepness, where its strip starts, its high band, the kick wave on it
out vec4 frag;

const float PI = 3.14159265;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// turn a colour's hue round the grey axis, keeping its brightness (YIQ)
vec3 hueTurn(vec3 c, float a) {
  vec3 y = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312) * c;
  float ca = cos(a);
  float sa = sin(a);
  y.yz = vec2(y.y * ca - y.z * sa, y.y * sa + y.z * ca);
  return max(mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703) * y, 0.0);
}

// the rows shift the columns sideways (the zigzag); returns the shift and its slope along y
float rowShift(float y, out float dS) {
  float ry = y / uPer.y;
  float f = fract(ry);
  float z = mix(1.0 - abs(2.0 * f - 1.0), 0.5 - 0.5 * cos(2.0 * PI * ry), uShape.x);
  float dz = mix(f < 0.5 ? 2.0 : -2.0, PI * sin(2.0 * PI * ry), uShape.x);
  // the finer chevron is half rounded, so the peaks never break into shards
  float f3 = fract(ry * 3.0);
  z += uShape.y * 0.24 * mix(0.5 - abs(2.0 * f3 - 1.0), -0.5 * cos(6.0 * PI * ry), 0.6);
  dz += uShape.y * 0.24 * mix(f3 < 0.5 ? 6.0 : -6.0, 3.0 * PI * sin(6.0 * PI * ry), 0.6);
  float mw = uShape.z * uPer.x;
  dS = uSkew * uPer.x * dz / uPer.y + mw * 1.3 * cos(y * 1.3 + uShape.w);
  return uSkew * uPer.x * (z - 0.5) + mw * sin(y * 1.3 + uShape.w);
}

struct Fold { float fc; float col; float ti; float band; float hi; float wv; float amp; float top; float u; float mh; float h; float dS; float hr; float p; float ec; float er; float tp; float h0; };

float rowsAt(float col) {
  int i = int(clamp(col + 40.0, 0.0, 79.0));
  return uRows[i >> 2][i & 3];
}

// the sheet's outline. It is whole columns and half rows, so at rest it ends on a crease, never across a
// face. A column or row on its way out narrows and lies down at once, as if folded under (it never fades).
// x: how much the cell stands; y: how far inside the side edge (columns); z: inside the top or bottom
// (half rows). No paper where y or z is below 0.
// Each column ends in a rounded tongue (ti: 0 in its valleys, 1 on its ridge): the ridge reaches furthest.
vec3 presence(float c, float y2, float ti) {
  float hw = uSheet.x * 0.5;
  float ac = abs(c);
  float R = rowsAt(floor(c));
  float ay = abs(y2);
  float tongue = uSheet.y * sqrt(ti * (2.0 - ti));
  return vec3(clamp(hw - floor(ac), 0.0, 1.0) * clamp(R - floor(min(ay, R - 1e-3)), 0.0, 1.0), hw - ac, R + tongue - ay);
}

// the sheet at a point of its plane: which column, how far up its face, how tall
Fold fold(vec2 q, float micro) {
  Fold F;
  float c = (q.x + rowShift(q.y, F.dS)) / uPer.x;
  F.col = floor(c);
  F.fc = c - F.col;
  F.ti = 1.0 - abs(2.0 * F.fc - 1.0);
  vec4 cd = uCol[int(clamp(F.col + 40.0, 0.0, 79.0))];
  F.amp = cd.x;
  F.top = cd.y;
  F.hi = cd.z;
  F.wv = cd.w;
  F.band = 0.0; // read once, in the shading
  float tc = min(F.ti, F.top);
  // fine pleats ride up each face, from the valley to the ridge (or the strip's edge)
  F.u = tc / F.top * uMicro.x;
  F.mh = uMicro.y * (0.35 + uMicro.z * F.hi) * micro * uPer.x * F.top / (4.0 * uMicro.x);
  float y2 = q.y / uPer.y * 2.0;
  F.hr = floor(y2);
  vec3 pr = presence(c, y2, F.ti);
  F.p = pr.x;
  F.ec = pr.y;
  F.er = pr.z;
  // toward its rounded end each pleat closes down to the paper, so the sheet never ends in a cut face
  F.tp = smoothstep(0.0, uSheet.z, F.er);
  F.h0 = (F.amp * uPer.x * 0.5 * tc + F.mh * (1.0 - abs(2.0 * fract(F.u) - 1.0))) * F.p;
  F.h = F.h0 * F.tp;
  return F;
}

float sheetH(vec2 q, float micro) {
  if (abs(q.x) > uBound.x || abs(q.y) > uBound.y) return -1.0; // far off the sheet: nothing to work out
  Fold F = fold(q, micro);
  return min(F.ec, F.er) <= 0.0 ? -1.0 : F.h; // no paper here
}

void main() {
  vec2 p = (gl_FragCoord.xy - uCenter) / uUnit;
  float cx = cos(uTilt.x), sx = sin(uTilt.x), cy = cos(uTilt.y), sy = sin(uTilt.y);
  vec3 Ux = vec3(cy, 0.0, -sy);
  vec3 Uy = vec3(sy * sx, cx, cy * sx);
  vec3 N = vec3(sy * cx, -sx, cy * cx);
  vec3 E = vec3(0.0, 0.0, uTilt.z);
  vec3 d = vec3(p, -uTilt.z);
  // the eye's ray in the sheet's own frame (x, y along the paper, z up off it), turned with the sheet
  mat2 R = mat2(uRot.x, -uRot.y, uRot.y, uRot.x);
  vec3 ro = vec3(R * vec2(dot(E, Ux), dot(E, Uy)), dot(E, N));
  vec3 rd = vec3(R * vec2(dot(d, Ux), dot(d, Uy)), min(dot(d, N), -1e-4));
  vec3 lampQ = vec3(R * uSun.xy, uSun.z);

  // where the ray meets the paper's base: its pixel size sets every hairline (all rates before branching)
  float tb = ro.z / -rd.z;
  vec2 qb = ro.xy + rd.xy * tb;
  vec2 fq = fwidth(qb);
  float pxq = max(max(fq.x, fq.y), 1e-5);
  float dSb;
  float cb = (qb.x + rowShift(qb.y, dSb)) / uPer.x;
  float fwc = max(fwidth(cb), 1e-5);
  float fwr = max(fwidth(qb.y / uPer.y), 1e-5);
  float micro = smoothstep(2.0, 5.0, uPer.x / (2.0 * uMicro.x) / pxq); // fine pleats only where they stay sharp

  // march down from the tallest fold to the base: the first place the ray goes under the paper
  float tTop = (ro.z - uHMax) / -rd.z;
  float t0 = tTop;
  float t1 = tb;
  // as many steps as the ray's sideways travel through the folds needs (a step is an eighth of a column)
  // a ray that passes wholly beside the sheet meets no paper: skip the march
  vec2 qt = ro.xy + rd.xy * tTop;
  bool miss = max(qt.x, qb.x) < -uBound.x || min(qt.x, qb.x) > uBound.x || max(qt.y, qb.y) < -uBound.y || min(qt.y, qb.y) > uBound.y;
  if (!miss) {
    int steps = int(clamp(ceil((tb - tTop) * length(rd.xy) / (0.12 * uPer.x)), 2.0, 24.0));
    float stepT = (tb - tTop) / float(steps);
    for (int i = 1; i <= 24; i++) {
      if (i > steps) break;
      float t = tTop + stepT * float(i);
      vec3 P = ro + rd * t;
      if (P.z <= sheetH(P.xy, micro)) { t1 = t; break; }
      t0 = t;
    }
    for (int j = 0; j < 6; j++) {
      float tm = 0.5 * (t0 + t1);
      vec3 P = ro + rd * tm;
      if (P.z <= sheetH(P.xy, micro)) t1 = tm; else t0 = tm;
    }
  }
  vec3 P = ro + rd * t1;
  float fwt = fwidth(t1); // jumps where a fold stands in front of what lies behind it
  if (miss) { frag = vec4(0.0, 0.0, 0.0, 1.0); return; } // (after the last rate, so the sheet's edge keeps its own)

  Fold F = fold(P.xy, micro);
  F.band = uSpec[int(clamp(abs((F.col + 0.5) * uPer.x) / max(uBandW, 1e-3), 0.0, 1.0) * 23.0 + 0.5)];
  bool plateau = F.ti >= F.top;
  float ts = F.fc < 0.5 ? 1.0 : -1.0;
  float dmt = fract(F.u) < 0.5 ? 2.0 : -2.0;
  float dhdti = plateau ? 0.0 : F.amp * uPer.x * 0.5 + F.mh * dmt * uMicro.x / F.top;
  float gx = dhdti * 2.0 * ts / uPer.x * F.tp;
  float gy = gx * F.dS;
  float ez = clamp(F.er / max(uSheet.z, 1e-3), 0.0, 1.0);
  gy += F.h0 * 6.0 * ez * (1.0 - ez) / max(uSheet.z, 1e-3) * (P.y > 0.0 ? -2.0 : 2.0) / uPer.y; // the closing slope
  float bArg = P.y * uBend.y + uBend.z;
  gx -= uBend.x * sin(bArg) * 0.32 * sin(P.x * 0.8);
  gy += uBend.x * uBend.y * cos(bArg) * (0.6 + 0.4 * cos(P.x * 0.8));
  vec3 n = normalize(vec3(-gx, -gy, 1.0));
  bool wall = P.z < F.h - 0.02 * uPer.x; // the ray came in under the paper's cut edge

  // one lamp hanging over the sheet; the folds cast shadows across each other
  vec3 Ls = lampQ - P;
  float Ldist = length(Ls);
  vec3 Ld = Ls / Ldist;
  vec3 V = normalize(ro - P);
  float diff = dot(n, Ld);
  float sh = 1.0;
  if (diff > 0.0 && uShadow > 0.0 && min(F.ec, F.er) > 0.0) { // no shadow to trace where there is no paper
    vec3 P0 = P + n * (0.01 * uPer.x);
    float tEnd = min(Ldist, max(0.0, uHMax - P0.z) / max(Ld.z, 0.08));
    int ns = int(clamp(ceil(tEnd * length(Ld.xy) / (0.15 * uPer.x)), 2.0, 14.0));
    for (int i = 1; i <= 14; i++) {
      if (i > ns) break;
      float s = tEnd * float(i) / float(ns);
      vec3 Q = P0 + Ld * s;
      sh = min(sh, clamp(14.0 * (Q.z - sheetH(Q.xy, 0.0)) / s + 0.25, 0.0, 1.0));
    }
    sh = mix(1.0, sh, uShadow);
  }
  float spec = pow(max(dot(n, normalize(Ld + V)), 0.0), 60.0) * sh;
  vec2 toSun = P.xy - lampQ.xy;
  float near = exp(-dot(toSun, toSun) * uPool);
  // deep in a crease less light gets in
  float ao = plateau ? 1.0 : 1.0 - (1.0 - smoothstep(0.0, 0.6, F.ti)) * 0.5 * clamp(F.amp, 0.0, 1.0);

  // inks: a lit ink that drifts across the columns, a deep ink in the shade, a light accent
  float colX = (F.col + 0.5) * uPer.x;
  float m = 0.5 + 0.5 * sin(colX * 1.1 + uHueT);
  float m2 = 0.5 + 0.5 * sin(P.y * 0.9 - uHueT * 0.7 + colX * 0.3);
  float m3 = 0.5 + 0.5 * sin(colX * 0.37 - uHueT * 0.6 + P.y * 0.21);
  vec3 lit = mix(mix(uInkA, uInkD, m3), uInkB, m * 0.55);
  vec3 accent = mix(uInkC, uInkA, m2 * 0.5);
  vec3 shade = mix(uInkB, uInkC, 0.4) * 0.09;
  vec3 mid = mix(lit, accent, 0.45) * 0.5;
  float k = clamp(diff * 1.15, 0.0, 1.0) * sh;
  vec3 face = k < 0.5 ? mix(shade, mid, k * 2.0) : mix(mid, lit * 1.35, (k - 0.5) * 2.0);
  face *= (0.14 + 1.1 * near) * (0.7 + 0.6 * F.band) * ao; // a pool of light on black; loud columns glow
  if (plateau) face = mix(lit, accent, 0.4) * (0.3 + 1.2 * near) * (0.9 + 0.5 * F.band) * (0.35 + 0.65 * sh);
  face += mix(lit, vec3(1.0), 0.5) * spec * (plateau ? 1.6 : 1.1) * (0.4 + 0.9 * near);
  vec3 neonC = mix(lit, vec3(1.0), 0.35);
  if (uRich > 0.0) {
    // Fold's own inks in the same places, voiced like Portal: the inks run into one another over a
    // spread the music sets, wide and soft in the calm, drawn tight (column by column, almost stained
    // glass) when it drives; inside every face the deep ink settles into the valley and the body ink
    // climbs to the ridge, so the folds read in colour as well as in light
    float gs = uGrad.x;
    float m3s = smoothstep(-gs, gs, sin(colX * 0.37 - uHueT * 0.6 + P.y * 0.21));
    float ms = smoothstep(-gs, gs, sin(colX * 1.1 + uHueT));
    float m2s = smoothstep(-gs, gs, sin(P.y * 0.9 - uHueT * 0.7 + colX * 0.3 + uGrad.y * 0.3));
    vec3 A = mix(mix(uInkA, uInkD, m3s), uInkB, ms * 0.55);
    vec3 acc = mix(uInkC, uInkA, m2s * 0.5);
    float up = smoothstep(0.0, 1.0, min(F.ti / max(F.top, 1e-3), 1.0));
    vec3 body = mix(mix(uInkB, A, 0.55), A, up);
    // dichroic: the two faces of every fold turn the hue a little apart, one each way, so the paper
    // shimmers between them while the track keeps its colour; a loud column turns further
    float dch = ts * (0.1 + 0.1 * F.band);
    vec3 sR = hueTurn(mix(uInkB, A, 0.3), -0.22) * 0.13;
    vec3 mR = hueTurn(mix(body, acc, 0.45), -dch * 0.5) * 0.5;
    // lit glass: the fully lit face keeps its full ink, the pale only in the gloss
    vec3 lR = hueTurn(body, dch) * 1.12;
    vec3 rich = k < 0.5 ? mix(sR, mR, k * 2.0) : mix(mR, lR, (k - 0.5) * 2.0);
    // the light pools toward the lamp; the far side of a lit face keeps the deep, full ink
    rich *= (0.16 + 1.04 * near) * (0.7 + 0.6 * F.band) * ao;
    if (plateau) rich = mix(A, acc, 0.25) * (0.34 + 1.05 * near) * (0.9 + 0.5 * F.band) * (0.35 + 0.65 * sh);
    rich += mix(lR, vec3(1.0), 0.55) * spec * (plateau ? 1.5 : 1.05) * (0.4 + 0.9 * near);
    face = mix(face, rich, uRich);
    // the ridge hairline in another ink of the set: pale and pearly
    neonC = mix(neonC, mix(mix(acc, A, 0.3), vec3(1.0), 0.3), uRich);
  }
  face *= 1.0 + F.wv * 0.9 * k; // the kick wave lights the faces it passes

  // creases: dark hairline valleys and row folds; ridges and strip edges catch the lamp
  float dv = min(F.fc, 1.0 - F.fc) / fwc;
  float dr = abs(F.fc - 0.5) / fwc;
  float ry = P.y / uPer.y;
  float fr2 = fract(ry * 2.0);
  float dz = min(fr2, 1.0 - fr2) / (2.0 * fwr);
  float fr6 = fract(ry * 6.0);
  float dz6 = min(fr6, 1.0 - fr6) / (6.0 * fwr);
  face *= mix(0.06, 1.0, clamp(dv - 0.35, 0.0, 1.0));
  face *= mix(mix(0.25, 1.0, clamp(dz * 1.2 - 0.25, 0.0, 1.0)), 1.0, uShape.x);
  face *= mix(1.0, mix(0.6, 1.0, clamp(dz6 * 1.2 - 0.25, 0.0, 1.0)), 0.5 * uShape.y * (1.0 - uShape.x));
  // the fine pleats' own valleys: faint hairlines
  float fu = fract(F.u);
  float dmv = min(fu, 1.0 - fu) / (fwc * 2.0 * uMicro.x / F.top);
  face *= plateau ? 1.0 : mix(1.0, mix(0.5, 1.0, clamp(dmv - 0.3, 0.0, 1.0)), micro * clamp(F.mh / (0.01 * uPer.x), 0.0, 1.0));
  float ridge = plateau ? 0.0 : clamp(1.0 - dr / 0.9, 0.0, 1.0);
  float topLine = F.top < 0.999 ? clamp(1.0 - abs(F.ti - F.top) / (2.0 * fwc) / 0.8, 0.0, 1.0) : 0.0;
  float sparkle = step(1.0 - uGlint * 0.45, hash(vec2(F.col, floor(ry * 2.0)) + floor(uTwinkle * 9.0)));
  face += neonC * (ridge * (uNeon * (0.25 + 0.9 * near) * (0.4 + 0.6 * sh) + sparkle * 1.6) + topLine * 0.5 * uNeon);
  // a fold standing in front of another: a crisp dark contour, so the layers read
  face *= 1.0 - 0.85 * smoothstep(5.0, 12.0, fwt / pxq);

  // the paper's edge: its cut face where the ray came in under it, and a fine bright rim
  if (wall) face = shade * 0.7;
  // the outline runs along the creases: a fine bright rim where a cell meets no paper
  float ecPx = F.ec / fwc;
  float erPx = F.er / (2.0 * fwr);
  float nb = F.col + (F.fc < 0.5 ? -1.0 : 1.0);
  bool open = abs(ry * 2.0) > rowsAt(nb) || abs(nb + 0.5) > uSheet.x * 0.5; // the next column is shorter here
  float rimC = max(clamp(1.0 - ecPx / 1.2, 0.0, 1.0), open ? clamp(1.0 - dv / 1.2, 0.0, 1.0) : 0.0);
  float rimR = clamp(1.0 - erPx / 1.2, 0.0, 1.0);
  face += wall ? vec3(0.0) : neonC * max(rimC, rimR) * 0.5;
  float inside = clamp(min(ecPx, erPx) + 0.5, 0.0, 1.0);

  vec3 o = face * uGlow;
  o = mix(vec3(dot(o, vec3(0.299, 0.587, 0.114))), o, uSat);
  float peak = max(o.r, max(o.g, o.b));
  if (peak > 1.0) o = mix(o / peak, vec3(1.0), clamp((peak - 1.25) * 0.55, 0.0, 0.8));
  frag = vec4(o * inside, 1.0);
}`;

function compile(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
  return sh;
}

const UNIFORMS = ["uRich", "uGrad", "uBound", "uRows", "uCol", "uShape", "uMicro", "uHMax", "uShadow", "uInkD", "uPool", "uCenter", "uUnit", "uTilt", "uRot", "uSheet", "uPer", "uSkew", "uDepth", "uBandW", "uSpec", "uWave", "uSun", "uBend", "uInkA", "uInkB", "uInkC", "uHueT", "uGlow", "uSat", "uGlint", "uNeon", "uTwinkle", "uTop"];

function createRenderer(stage) {
  const canvas = document.createElement("canvas");
  canvas.className = "stage stage-gl";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
  if (!gl) throw new Error("WebGL2 unavailable");
  stage.insertAdjacentElement("afterend", canvas);
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  const u = {};
  for (const name of UNIFORMS) u[name] = gl.getUniformLocation(prog, name);
  const vao = gl.createVertexArray();
  gl.useProgram(prog);
  return {
    resize(w, h) {
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    },
    draw(set) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(prog);
      set(gl, u);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    show(on) {
      canvas.hidden = !on;
    },
  };
}

let shared;
function renderer(stage) {
  if (shared === undefined) {
    try {
      shared = createRenderer(stage);
    } catch (error) {
      log("fold-webgl-failed", describeError(error));
      shared = null;
    }
  }
  return shared;
}

export function createFold(app) {
  const audio = app.audio.el;
  const gfx = renderer(app.stage);
  if (gfx) gfx.show(true);
  const flavour = createFlavour({ sat: [0.86, 0.78, 0.58], satDefault: 1 });
  const fl = flavour.cur;
  const look = { glow: 1, pixel: 1, zoom: 1, spin: 1, folds: 0, trail: 1, motion: 1, morph: 1, color: 1, depth: 1 };
  const lv = { kick: 0, bass: 0.5, sub: 0.4, pad: 0.42, mid: 0.4, lead: 0.4, presence: 0.3, air: 0.28, hats: 0.32, leadPitch: 0.5, tension: 0, beatLen: 60 / 145 };
  const sm = { heat: 0.55, sub: 0, bass: 0, pad: 0, mid: 0, lead: 0, pres: 0, acid: 0, air: 0, sheen: 0, hats: 0, pop: 0 };
  const specAvg = new Float32Array(24);
  const specOut = new Float32Array(24);
  const specView = new Float32Array(24); // each band against the others, so the loud columns stand out
  const inks = new Float32Array(NSETS * 9);
  const inkNow = new Float32Array(12);
  const colTab = new Float32Array(80 * 4); // per column: steepness, strip start, high band, kick wave

  let rest = app.rest;
  let wake = 0; // 0 folded up (pause), 1 once play has unfolded the sheet
  let wasHold = false;
  let idleT = 0;
  let beatPos = 0;
  let beatCorr = 0;
  let kickBeats = 0;
  let punch = 0;
  let section = -1;
  let dropLatched = false;
  let flood = 0;
  let extX = 0.2; // the sheet's half size
  let extY = 0.2;
  // the sheet: whole columns and half rows. It folds up or out as one object; a new count folds whole
  // columns and rows in or out at its edges
  let sheetN = 6;
  let sheetR = 3;
  let phraseN = 10; // the sheet's column count, back after a pause
  let phraseD = 9; // the phrase's fold density: columns across the screen's width
  let phraseMin = 10; // and the fewest columns the sheet has, so a small sheet is still a leaf
  let refold = true; // count the columns again (a new phrase, a drop)
  let lastFixed = 0;
  const rowsCol = new Float32Array(80).fill(3); // each column's half rows: whole numbers, so every edge is a crease
  let rowsGoal = 3;
  let coverS = 0.3; // how far the sheet is open: the music's energy, eased so it never jitters
  let rowRatio = 1; // row period over column period
  let rowGoal = 1;
  let angle = 0; // the sheet's turn, cut to a new angle each phrase
  let angleGoal = 0;
  let tiltX = 0; // its pose in space, a new one each bar
  let tiltY = 0;
  let tiltGoalX = 0;
  let tiltGoalY = 0;
  let sunA = 0.8; // the lamp's heading, cut to a new place each bar
  let sunGoal = 0.8;
  let skew = 0.5;
  let skewSign = 1;
  let bendT = 0;
  let waveDir = 1;
  // the fold's family, a new one each phrase: soft curved creases when calm, the sharp Miura zigzag as it
  // builds, a finer chevron inside the zigzag at the peaks; and the fine pleats on every face
  let curve = 1;
  let curveGoal = 1;
  let chev = 0;
  let chevGoal = 0;
  let microN = 2;
  let microGoal = 2;
  const waves = [
    { age: 9, e: 0, dir: 1 },
    { age: 9, e: 0, dir: 1 },
  ];
  let spread = 40;
  let hueBase = 18;
  // C: Portal's colour lessons, eased in and out (off by default until it is chosen)
  let richOn = false;
  let rich = 0;
  let gradSpread = 0.9;
  let gradT = 0;
  const inksRich = new Float32Array(NSETS * 9);
  let hueT = 0;
  let inkPos = 0;
  let inkTarget = 0;
  let inkTrack = -2;
  let introTrack = -1;

  function trackLook(index, instant) {
    const tr = app.tracks.list[index];
    const n = tr && tr.number ? tr.number : index + 1;
    const want = Math.floor(hash01(n, 41) * NSETS);
    if (instant || inkTrack === -2) inkPos = inkTarget = want;
    else {
      let base = Math.ceil(inkTarget - 0.001);
      while (((base % NSETS) + NSETS) % NSETS !== want) base += 1;
      inkTarget = base;
    }
    skewSign = hash01(n, 42) > 0.5 ? 1 : -1;
    angleGoal = Math.round(angleGoal / TAU) * TAU + (hash01(n, 43) - 0.5) * 1.2;
    if (instant) angle = angleGoal;
    inkTrack = index;
  }

  function frame(L) {
    const dt = app.frameDt;
    const sec = dt / 60;
    idleT += sec;
    const paused = audio.paused;
    const intro = paused && !!app.intro;
    const moving = !paused || intro;
    const hold = paused && !intro; // a pause folds the sheet up
    const wakeGoal = hold || intro ? 0 : 1;
    wake += (wakeGoal - wake) * Math.min(1, (wakeGoal < wake ? 0.1 : 0.038) * dt);
    rest = Math.max(app.rest, 1 - wake);
    driveLook(look, app.lookUser, L, { dynamic: app.lookDynamic, rest, punch, variant: "swarm" });
    if (!gfx) return;
    const sceneRest = intro ? rest * 0.3 : rest * 0.18;
    const pace = intro ? 1 : 0.18 + 0.82 * (1 - rest);

    const rate = hold ? 0 : Math.min(1, 0.1 + 0.9 * wake);
    lv.kick += ((hold ? 0 : L.kick || 0) - lv.kick) * (hold ? Math.min(1, 0.085 * dt) : 1);
    lv.bass += ((L.bass || 0) - lv.bass) * rate;
    lv.sub += ((L.sub == null ? L.bass || 0 : L.sub) - lv.sub) * rate;
    lv.pad += ((L.pad || 0) - lv.pad) * rate;
    lv.mid += ((L.mid == null ? L.lead || 0 : L.mid) - lv.mid) * rate;
    lv.lead += ((L.lead || 0) - lv.lead) * rate;
    lv.presence += ((L.presence == null ? L.air || 0 : L.presence) - lv.presence) * rate;
    lv.air += ((L.air || 0) - lv.air) * rate;
    lv.hats += ((L.hats || 0) - lv.hats) * rate;
    lv.leadPitch += ((L.leadPitch == null ? 0.5 : L.leadPitch) - lv.leadPitch) * rate;
    lv.tension += ((L.tension || 0) - lv.tension) * rate;
    if (L.beatLen && moving) lv.beatLen = L.beatLen;
    const glide = hold ? 0 : Math.min(1, (intro ? 0.2 : 0.4) * dt);
    sm.heat += ((L.intensity || 0) - sm.heat) * glide;
    const heat = sm.heat * (1 - sceneRest * 0.82);
    const tension = lv.tension * (1 - sceneRest);
    // envelopes rise on the frame and only ease on the way down
    const fall = (cur, v, k) => (v >= cur ? v : cur + (v - cur) * Math.min(1, k * dt));
    sm.pop = lv.kick >= sm.pop ? sm.pop + (lv.kick - sm.pop) * Math.min(1, 0.7 * dt) : sm.pop + (lv.kick - sm.pop) * Math.min(1, 0.5 * dt);
    for (let b = 0; b < 24; b += 1) {
      const v = spectrum.values[b] || 0;
      if (intro) specOut[b] += (0.22 + (L.pulse || 0) * 0.3 * (1 - b / 24) - specOut[b]) * Math.min(1, 0.2 * dt);
      else if (!moving) specOut[b] += (0.2 - specOut[b]) * Math.min(1, 0.04 * dt);
      else {
        specAvg[b] += (v - specAvg[b]) * Math.min(1, 0.012 * dt);
        const want = Math.max(0, Math.min(1, (v - specAvg[b]) * 2.6 + v * 0.35)) * (1 - sceneRest);
        specOut[b] = want > specOut[b] ? want : specOut[b] + (want - specOut[b]) * Math.min(1, 0.12 * dt);
      }
    }
    let specMean = 0;
    for (let b = 0; b < 24; b += 1) specMean += specOut[b] / 24;
    for (let b = 0; b < 24; b += 1) specView[b] = Math.max(0, Math.min(1, 0.45 + (specOut[b] - specMean) * 2.4 + specOut[b] * 0.25));
    const mean = (a, b) => {
      let s = 0;
      for (let i = a; i <= b; i += 1) s += specOut[i];
      return s / (b - a + 1);
    };
    const live = moving && !intro;
    const holdV = (cur, v) => (live ? v : intro ? 0.28 : cur);
    sm.sub = fall(sm.sub, holdV(sm.sub, Math.max(mean(0, 1), lv.sub * 0.45)), 0.32);
    sm.bass = fall(sm.bass, holdV(sm.bass, Math.max(mean(2, 4), lv.bass * 0.4)), 0.38);
    sm.pad = fall(sm.pad, holdV(sm.pad, Math.max(mean(10, 11), lv.pad * 0.3)), 0.26);
    sm.mid = fall(sm.mid, holdV(sm.mid, Math.max(mean(12, 13), lv.mid * 0.35)), 0.3);
    sm.lead = fall(sm.lead, holdV(sm.lead, Math.max(mean(14, 15), lv.lead * 0.3)), 0.28);
    sm.pres = fall(sm.pres, holdV(sm.pres, Math.max(mean(16, 17), lv.presence * 0.3)), 0.22);
    sm.acid = fall(sm.acid, holdV(sm.acid, mean(18, 19)), 0.1);
    sm.air = fall(sm.air, holdV(sm.air, mean(20, 21)), 0.22);
    sm.sheen = fall(sm.sheen, holdV(sm.sheen, specOut[22]), 0.2);
    sm.hats = fall(sm.hats, holdV(sm.hats, Math.max(specOut[23], lv.hats * 0.35)), 0.18);

    // the intro walks through the tracks' colours, a new one every 8 heartbeats
    const tl = app.tracks;
    if (intro && L.beat && L.count > 0 && L.count % 8 === 0 && tl.list.length > 1) {
      introTrack = ((introTrack < 0 ? Math.max(0, tl.current) : introTrack) + 1) % tl.list.length;
      flavour.setTrack(tl.list[introTrack], introTrack, false);
      trackLook(introTrack, false);
    }
    if (!intro && tl.current >= 0 && tl.current !== inkTrack) trackLook(tl.current, inkTrack === -2);
    flavour.blend(Math.min(1, (intro ? 0.03 : 0.1) * dt));

    // beat clock: free-runs at the tempo, each real kick pulls it onto the beat
    const beatNow = !!L.beat && moving;
    beatPos += (sec / lv.beatLen) * (moving ? 1 : 0.3);
    if (beatNow && !intro) beatCorr = -(beatPos - Math.round(beatPos)) * 0.7;
    if (beatCorr) {
      const c = beatCorr * Math.min(1, 0.12 * dt);
      beatPos += c;
      beatCorr -= c;
    }
    const cue = Math.min(1.6, 0.4 + 0.6 * look.spin); // Spin: how far the cuts move the lamp and the sheet
    if (beatNow) {
      kickBeats += 1;
      if (!intro) {
        // the kick sends a fold wave across the sheet; a harder kick sends a stronger one
        waves[1].age = waves[0].age;
        waves[1].e = waves[0].e;
        waves[1].dir = waves[0].dir;
        waves[0].age = 0;
        waves[0].e = (0.35 + heat * 0.35 + (L.kick || 0) * 0.3) * look.motion;
        waves[0].dir = waveDir;
        // each bar: the lamp cuts to a new place, the sheet takes a new pose, the waves turn round
        if (kickBeats % 4 === 0) {
          sunGoal = sunA + (1.2 + hash01(kickBeats, 81) * 1.5) * (hash01(kickBeats, 82) > 0.5 ? 1 : -1) * cue;
          const tAmt = (0.14 + heat * 0.22) * cue;
          tiltGoalX = (hash01(kickBeats, 83) - 0.5) * 2 * tAmt;
          tiltGoalY = (hash01(kickBeats, 84) - 0.5) * 2 * tAmt;
          waveDir = -waveDir;
        }
        // each phrase: the sheet turns to a new angle and refolds to a new count, more folds when intense
        if (kickBeats % 16 === 0) {
          angleGoal += (0.3 + hash01(kickBeats, 85) * 0.5) * (hash01(kickBeats, 86) > 0.5 ? 1 : -1) * Math.min(1.6, look.spin);
          const pick = Math.floor(hash01(kickBeats, 87) * 3) % 3;
          phraseD = (heat > 0.6 ? [14, 17, 21] : heat > 0.35 ? [10, 12, 15] : [7, 9, 11])[pick];
          phraseMin = [8, 10, 12][pick];
          refold = true;
          rowGoal = 0.7 + hash01(kickBeats, 88) * 0.7;
          const fams = heat > 0.6 ? [[0, 1], [0, 0.7], [0.35, 1]] : heat > 0.35 ? [[0, 0], [0.45, 0], [0, 0.5]] : [[1, 0], [0.75, 0], [1, 0.4]];
          const fam = fams[Math.floor(hash01(kickBeats, 90) * 3) % 3];
          curveGoal = fam[0];
          chevGoal = fam[1];
          microGoal = heat > 0.6 ? (hash01(kickBeats, 91) > 0.5 ? 5 : 4) : heat > 0.35 ? 3 : 2;
          if (heat > 0.35) inkTarget += 1;
        }
      }
      punch = intro ? 0.3 : 0.55 + heat * 0.45;
    }
    punch *= Math.pow(0.9, dt);
    if (!intro && moving && L.section != null && L.section !== section) {
      if (section >= 0) skewSign = -skewSign; // a new section leans the zigzag the other way
      section = L.section;
    }
    // drop: the sheet unfolds over the whole screen, new inks, a hard turn
    if ((L.dropFlash || 0) > 0.97 && !dropLatched && !paused) {
      dropLatched = true;
      flood = Math.max(flood, 0.9);
      inkTarget = Math.round(inkTarget) + 2;
      phraseD = Math.max(phraseD, 17); // a drop opens a big, finely folded sheet
      refold = true;
      angleGoal += 0.6 * (hash01(kickBeats, 89) > 0.5 ? 1 : -1) * Math.min(1.6, look.spin);
      sunGoal = sunA + 2.2 * cue;
    }
    if ((L.dropFlash || 0) < 0.5) dropLatched = false;
    flood *= Math.pow(0.55, sec);

    if (hold) {
      // paused: the packet turns slowly in space and the lamp glides round it, facets catching the light
      sunGoal += 0.5 * sec * Math.max(0.3, look.spin) * skewSign;
      tiltGoalX = 0.22 * Math.sin(idleT * 0.55);
      tiltGoalY = 0.22 * Math.cos(idleT * 0.43);
    } else if (wasHold && !intro) {
      // play: the sheet unfolds with a wave and a lamp cue
      waves[0].age = 0;
      waves[0].e = 1.1 * look.motion;
      waves[0].dir = waveDir;
      sunGoal = sunA + 1.8 * skewSign;
    }
    wasHold = hold;

    const fixed = app.lookUser.folds || 0; // Folds: a fixed density (4-16 -> 6-24 columns across the screen), or Auto
    if (fixed !== lastFixed) refold = true;
    lastFixed = fixed;
    rowRatio += (rowGoal - rowRatio) * Math.min(1, 0.04 * dt * look.morph);
    curve += (curveGoal - curve) * Math.min(1, 0.05 * dt * look.morph);
    chev += (chevGoal - chev) * Math.min(1, 0.05 * dt * look.morph);
    microN += (microGoal - microN) * Math.min(1, 0.08 * dt);
    angle += (angleGoal - angle) * Math.min(1, 0.2 * dt);
    tiltX += (tiltGoalX - tiltX) * Math.min(1, (hold ? 0.05 : 0.16) * dt);
    tiltY += (tiltGoalY - tiltY) * Math.min(1, (hold ? 0.05 : 0.16) * dt);
    sunA += (sunGoal - sunA) * Math.min(1, 0.22 * dt);
    // the lead bends the zigzag, its pitch most of all
    const skewGoal = (0.3 + sm.lead * 1.1 + Math.abs(lv.leadPitch - 0.5) * 0.4) * look.morph * skewSign;
    skew += (skewGoal - skew) * Math.min(1, 0.3 * dt);
    bendT += (0.25 + sm.pad * 0.6) * sec * pace;
    for (const wv of waves) wv.age += sec * (moving ? 1 : 0.3);

    // colour: the inks spread with the presence, drift round the wheel with the acid
    spread += ((46 + sm.pres * 16) * (0.6 + 0.4 * look.color) - spread) * Math.min(1, 0.05 * dt);
    hueBase += (((fl.hueShift - hueBase + 540) % 360) - 180) * Math.min(1, 0.08 * dt);
    if (moving && !intro) inkTarget += sm.acid * 0.18 * sec;
    inkPos += (inkTarget - inkPos) * Math.min(1, 0.03 * dt * (0.6 + look.color * 0.4));
    hueT += (0.15 + sm.acid * 1.1) * sec * pace;
    inkSets(inks, NSETS, spread, hueBase);
    rich += ((richOn ? 1 : 0) - rich) * Math.min(1, 0.06 * dt);
    if (Math.abs(rich - (richOn ? 1 : 0)) < 0.002) rich = richOn ? 1 : 0;
    if (rich > 0) {
      inkSetsRich(inksRich, NSETS, spread, hueBase);
      for (let i = 0; i < inks.length; i += 1) inks[i] += (inksRich[i] - inks[i]) * rich;
    }
    // the gradients: wide and soft in the calm, tight when the music drives; they drift with the pads
    gradSpread += (0.14 + 1.05 * Math.pow(1 - Math.min(1, heat), 1.4) - gradSpread) * Math.min(1, 0.02 * dt);
    gradT += (0.1 + sm.pad * 0.35 + sm.acid * 0.4) * sec * pace;
    const s0 = Math.floor(inkPos);
    let sf = inkPos - s0;
    sf = sf * sf * (3 - 2 * sf);
    const ia = (((s0 % NSETS) + NSETS) % NSETS) * 9;
    const ib = ((((s0 + 1) % NSETS) + NSETS) % NSETS) * 9;
    for (let i = 0; i < 9; i += 1) inkNow[i] = inks[ia + i] + (inks[ib + i] - inks[ia + i]) * sf;
    const ic = ((((s0 + 2) % NSETS) + NSETS) % NSETS) * 9;
    const id = ((((s0 + 3) % NSETS) + NSETS) % NSETS) * 9;
    for (let i = 0; i < 3; i += 1) inkNow[9 + i] = inks[ic + i] + (inks[id + i] - inks[ic + i]) * sf;

    // size: a narrow strip in calm, the whole screen in the peaks; folded into a packet on pause
    const view = app.view;
    const halfW = view.pxW / Math.min(view.pxW, view.pxH);
    const halfH = view.pxH / Math.min(view.pxW, view.pxH);
    const diag = Math.hypot(halfW, halfH);
    // this mix rarely drops below 0.45 intensity: calm passages (~0.45) show a floating strip, only the
    // peaks (~0.85+) and drops flood the screen
    const hs = Math.max(0, Math.min(1, (heat - 0.4) / 0.48));
    const cover = Math.max(0, Math.min(1, hs * hs * (3 - 2 * hs) * 0.92 + flood * 0.6 + sm.bass * 0.1 - tension * 0.25));
    // the sheet opens over about half a second and folds back a little slower: it follows the
    // passage, not every flicker of the level (the kick still squeezes it on the beat)
    coverS += (cover - coverS) * Math.min(1, (cover > coverS ? 0.035 : 0.024) * dt);
    const playX = (0.5 * halfW + (diag * 1.3 - 0.5 * halfW) * coverS) * look.zoom;
    const playY = (0.32 + (diag * 1.3 - 0.32) * Math.pow(coverS, 1.25)) * look.zoom;
    const idle = (intro ? 0.17 + (L.pulse || 0) * 0.02 : 0.2) * Math.max(look.zoom, 0.9) * (1 + 0.05 * Math.sin(idleT * 0.9));
    const k = Math.min(1, (hold ? 0.095 : 0.2) * dt);
    extX += (playX * (1 - rest) + idle * rest - extX) * k;
    extY += (playY * (1 - rest) + idle * rest - extY) * k;
    // fold size: set by the screen, squeezed by builds and the kick (an accordion), and when the sheet
    // is smaller than four columns it folds up with it
    // the column count suits where the sheet is heading: the phrase's density over its width. A change in
    // size squeezes or stretches the folds (an accordion); only when they are far off does the count follow
    const nWant = Math.max(fixed ? 6 : phraseMin, ((fixed ? fixed * 1.5 : phraseD) * playX) / (halfW * Math.max(0.3, look.zoom)));
    if (refold || Math.abs(nWant / phraseN - 1) > 0.35) {
      phraseN = Math.min(72, 2 * Math.round(nWant / 2)); // even, so both sides end on a crease
      refold = false;
    }
    // the counts: the sheet's columns (a small packet when paused), and rows to give the sheet the shape
    // it should have now; a change folds whole columns and rows in or out at the edges
    const nGoal = hold || intro ? 6 : phraseN;
    // rows for the shape it should have now; a new count only once it is clearly needed, so rows never flicker
    const rWant = (nGoal * (playY / playX)) / rowRatio;
    if (hold || intro) rowsGoal = 3;
    else if (Math.abs(rWant - rowsGoal) > 0.75) rowsGoal = Math.max(2, Math.min(40, Math.round(rWant)));
    const rGoal = rowsGoal;
    const kN = Math.min(1, (hold ? 0.09 : 0.06) * dt);
    sheetN += (nGoal - sheetN) * kN;
    if (Math.abs(nGoal - sheetN) < 0.002) sheetN = nGoal; // land on whole counts: no slivers at the edges
    sheetR += (rGoal - sheetR) * kN;
    // the outline: the side columns are shorter (a leaf), each by whole half rows
    for (let i = 0; i < 80; i += 1) {
      const e = Math.min(1, Math.abs(i - 40 + 0.5) / Math.max(1, nGoal / 2));
      const want = Math.max(1, Math.round(rGoal * (1 - OUTLINE * e * e)));
      rowsCol[i] += (want - rowsCol[i]) * kN;
      if (Math.abs(want - rowsCol[i]) < 0.002) rowsCol[i] = want;
    }
    // its size comes from the fold period, never from cutting it: the whole sheet folds up or opens out
    // (an accordion), and builds and the kick squeeze it
    const pump = 1 - sm.pop * 0.07 * look.motion;
    const perX = ((2 * extX) / Math.max(2, sheetN)) * pump * (1 - tension * 0.22);
    const perY = perX * rowRatio;
    const bandW = Math.max(perX * 2, Math.min(sheetN * perX * 0.5, halfW * 1.1));
    const depth = (intro ? 0.85 + (L.pulse || 0) * 0.3 : 0.5 + sm.sub * 1.15 + sm.pop * 0.1) * look.depth * (hold ? 1.15 : 1) * (1 + 0.25 * (1 - cover) * (1 - rest)) * HEIGHT; // a folded-up sheet stands steeper
    const wavePos = (wv) => wv.dir * (-bandW - 2 * perX + (wv.age * (2 * bandW + 4 * perX)) / (lv.beatLen * 0.6));
    const waveE = (wv) => wv.e * Math.exp(-wv.age * 1.8) * (1 - rest);
    // fine pleats: deeper with the intensity and the air; each column's own high band deepens it further
    const microSlope = (0.1 + 0.2 * hs + sm.air * 0.5) * Math.min(1.5, look.depth) * (1 - sceneRest * 0.3);
    const wMax = waveE(waves[0]) + waveE(waves[1]);
    const hMax = (depth * (1.45 + 0.9 * wMax) * perX * 0.5 + (microSlope * 1.75 * perX) / (4 * microN)) * 1.04 + 0.002;
    const sunR = (0.45 + sm.mid * 0.5) * (1 - sceneRest * 0.4) * (hold ? 0.8 : 1);
    const sunW = sunA + 0.15 * Math.sin(bendT * 1.7) * sm.mid; // the mids keep the lamp alive between cues
    const lookGlow = look.glow + (app.lookUser.glow - look.glow) * (1 - wake);
    const glow = (1.0 + heat * 0.15 + sm.pop * (0.14 + heat * 0.16)) * lookGlow * (1 - sceneRest * 0.3) * (intro ? 1 + (L.pulse || 0) * 0.25 : 1);

    // every column's state, once a frame (columns -40..39 around the centre)
    const w0x = wavePos(waves[0]);
    const w0e = waveE(waves[0]);
    const w1x = wavePos(waves[1]);
    const w1e = waveE(waves[1]);
    const topK = (0.6 + sm.pres * 0.6) * (1 - sceneRest * 0.5);
    for (let i = 0; i < 80; i += 1) {
      const colX = (i - 40 + 0.5) * perX;
      const bi = Math.round(Math.max(0, Math.min(1, Math.abs(colX) / Math.max(bandW, 1e-3))) * 23);
      const band = specView[bi];
      const r0 = (colX - w0x) / (1.7 * perX);
      const r1 = (colX - w1x) / (1.7 * perX);
      const wv = w0e * Math.exp(-r0 * r0) + w1e * Math.exp(-r1 * r1);
      const st = Math.max(0, Math.min(1, (band - 0.45) / 0.5));
      colTab[i * 4] = depth * (0.45 + band + 0.9 * wv);
      colTab[i * 4 + 1] = 1 - topK * st * st * (3 - 2 * st) * 0.38;
      colTab[i * 4 + 2] = specView[Math.min(bi + 9, 23)];
      colTab[i * 4 + 3] = wv;
    }

    const pw = Math.max(1, Math.floor(view.pxW * RENDER));
    const ph = Math.max(1, Math.floor(view.pxH * RENDER));
    gfx.resize(pw, ph);
    gfx.draw((gl, u) => {
      gl.uniform2f(u.uCenter, pw / 2, ph / 2);
      gl.uniform1f(u.uUnit, Math.min(pw, ph) / 2);
      gl.uniform3f(u.uTilt, tiltX + LEAN, tiltY, CAMERA);
      const meander = (0.12 + sm.pad * 0.7) * look.morph * (1 - sceneRest * 0.5);
      gl.uniform4f(u.uShape, curve, chev, meander, bendT * 0.8);
      const tongue = Math.min(0.9, 0.5 / rowRatio); // each pleat ends in a soft rounded curl, never a point
      let maxRows = 0;
      for (let i = 0; i < 80; i += 1) maxRows = Math.max(maxRows, rowsCol[i]);
      gl.uniform2f(u.uBound, (sheetN * 0.5 + 1) * perX + perX * (Math.abs(skew) * 0.65 + meander) + 0.01, (maxRows + tongue + 1.5) * perY * 0.5 + 0.01);
      gl.uniform3f(u.uMicro, microN, microSlope, 1.4);
      gl.uniform1f(u.uHMax, hMax);
      gl.uniform1f(u.uShadow, 0.85 * (1 - sceneRest * 0.3));
      gl.uniform4fv(u.uCol, colTab);
      gl.uniform2f(u.uRot, Math.cos(angle), Math.sin(angle));
      gl.uniform4f(u.uSheet, sheetN, tongue, TAPER, 0);
      gl.uniform4fv(u.uRows, rowsCol);
      gl.uniform2f(u.uPer, perX, perY);
      gl.uniform1f(u.uSkew, skew);
      gl.uniform1f(u.uDepth, depth);
      gl.uniform1f(u.uBandW, bandW);
      gl.uniform1fv(u.uSpec, specView);
      gl.uniform1f(u.uPool, (hold ? 1.6 : 1.5 - heat * 0.7) / Math.max(0.6, look.zoom));
      gl.uniform4f(u.uWave, wavePos(waves[0]), waveE(waves[0]), wavePos(waves[1]), waveE(waves[1]));
      gl.uniform3f(u.uSun, sunR * Math.cos(sunW), sunR * Math.sin(sunW), 0.75);
      gl.uniform3f(u.uBend, (0.16 + sm.pad * 0.4) * look.morph * (1 - sceneRest * 0.5), 1.4, bendT);
      gl.uniform3f(u.uInkA, inkNow[0], inkNow[1], inkNow[2]);
      gl.uniform3f(u.uInkB, inkNow[3], inkNow[4], inkNow[5]);
      gl.uniform3f(u.uInkC, inkNow[6], inkNow[7], inkNow[8]);
      gl.uniform3f(u.uInkD, inkNow[9], inkNow[10], inkNow[11]);
      gl.uniform1f(u.uHueT, hueT % (TAU * 20));
      gl.uniform1f(u.uRich, rich);
      gl.uniform2f(u.uGrad, gradSpread, gradT % (TAU * 20));
      gl.uniform1f(u.uGlow, glow);
      gl.uniform1f(u.uSat, Math.min(1.2, 0.94 + look.color * 0.1 + sm.pad * 0.05));
      gl.uniform1f(u.uGlint, hold ? 0.25 + 0.15 * Math.sin(idleT * 2.1) : Math.max(sm.air * 1.05, sm.hats * 1.3) * (1 - sceneRest));
      gl.uniform1f(u.uNeon, (0.55 + sm.sheen * 0.35 + sm.pop * 0.25) * (1 - sceneRest * 0.35));
      gl.uniform1f(u.uTwinkle, idleT);
      gl.uniform1f(u.uTop, (0.6 + sm.pres * 0.6) * (1 - sceneRest * 0.5));
    });
  }

  return {
    look,
    frame,
    resize() {},
    play() {},
    track(index, first) {
      flavour.setTrack(app.tracks.list[index], index, first);
      trackLook(index, first);
    },
    key(k) {
      if (k === "c") {
        richOn = !richOn;
        return richOn ? "colour: new" : "colour: original";
      }
      return null;
    },
    dispose() {
      if (gfx) gfx.show(false);
    },
  };
}
