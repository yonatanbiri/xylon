// Fold V2: Fold, built as a real sheet in 3D. Everything that gives Fold its charm is Fold's own, run as it
// is: the sheet whole columns and half rows with a leaf outline and rounded tongues, curved creases in the
// calm turning to the sharp Miura as it builds and a finer chevron at the peaks, fine pleats on every face,
// each column standing with its band and flattening into a glossy strip, a fold wave across the sheet on
// every kick, the lamp's pool of light on black cutting to a new place each bar, the inks voiced like a
// print, a new count and family each phrase, a strip in the calm and the whole screen at the peaks, a
// packet on pause. Its shading and its shadows are worked out per pixel exactly as in Fold.
// What 3D adds: the folds are real geometry seen through a real lens, so the paper truly curls with the
// pads and lifts as each kick wave runs across it, it leans into steeper poses each bar, the camera drifts
// so the folds show their depth, and the paused packet turns in space, showing its sides.

import { hash01 } from "../core/util.js";
import { driveLook } from "../core/drive.js";
import { createFlavour } from "../gfx/flavour.js";
import { spectrum } from "../core/spectrum.js";
import { inkSets, inkSetsRich } from "../gfx/inks.js";
import { threeStage, freeScene } from "../gfx/three-stage.js";

const TAU = Math.PI * 2;
const RENDER = 1; // full resolution: the field is cheap and the creases must stay razor sharp
const NSETS = 8;
const CAMERA = 2.6; // eye distance, in units of half the shorter side
const HEIGHT = 0.8; // the folds stand as real height now: a little lower than the old shading slope reads as paper
const LEAN = 0.2; // the sheet always leans away a little, so its folds stand up in depth
const TAPER = 1.1; // half rows over which a pleat closes down toward its rounded end
const OUTLINE = 0.45; // the side columns are shorter: the sheet's outline is a leaf

const SPEC = [["uCenter", "vec2", 0], ["uUnit", "float", 0], ["uTilt", "vec3", 0], ["uRot", "vec2", 0], ["uSheet", "vec4", 0], ["uBound", "vec2", 0], ["uRows", "vec4", 20], ["uPer", "vec2", 0], ["uSkew", "float", 0], ["uDepth", "float", 0], ["uBandW", "float", 0], ["uSpec", "float", 24], ["uWave", "vec4", 0], ["uSun", "vec3", 0], ["uBend", "vec3", 0], ["uInkA", "vec3", 0], ["uInkB", "vec3", 0], ["uInkC", "vec3", 0], ["uInkD", "vec3", 0], ["uHueT", "float", 0], ["uGlow", "float", 0], ["uSat", "float", 0], ["uGlint", "float", 0], ["uNeon", "float", 0], ["uTwinkle", "float", 0], ["uTop", "float", 0], ["uPool", "float", 0], ["uShape", "vec4", 0], ["uMicro", "vec3", 0], ["uHMax", "float", 0], ["uShadow", "float", 0], ["uRich", "float", 0], ["uGrad", "vec2", 0], ["uCol", "vec4", 80]];

const VS3 = /* glsl */ `
attribute float aK;
attribute float aJ;
uniform vec4 uRows[20];
uniform vec4 uCol[80];
uniform vec2 uPer;
uniform float uSkew;
uniform vec4 uShape;
uniform vec4 uSheet;
uniform vec4 uWave;
uniform vec3 uBend;
uniform float uColOff;
uniform float uLift;
uniform float uCurl;
uniform float uWrapOpen; // V2: 0 wrapped into a closed lantern ball (the pause), 1 the open sheet
uniform vec2 uBound;
uniform vec3 uLampQ;
uniform vec3 uSaddle; // V2 shape: the sheet bends into a saddle, as a Miura fold really does (amount, axis cos, sin)
varying vec3 vQ;
varying float vWrapLit;
const float PI = 3.14159265;
float saddle(vec2 q) {
  vec2 r = vec2(uSaddle.y * q.x + uSaddle.z * q.y, -uSaddle.z * q.x + uSaddle.y * q.y);
  return uSaddle.x * (r.x * r.x - r.y * r.y);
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

float rowsAt(float col) {
  int i = int(clamp(col + 40.0, 0.0, 79.0));
  return uRows[i >> 2][i & 3];
}

void main() {
  float col = float(gl_InstanceID) - uColOff;
  vec4 cd = uCol[int(clamp(col + 40.0, 0.0, 79.0))];
  float top = cd.y;
  // five samples across a column: valley, the flat top's edges (or the ridge), the ridge, the next valley
  float fc = aK < 0.5 ? 0.0 : aK < 1.5 ? top * 0.5 : aK < 2.5 ? 0.5 : aK < 3.5 ? 1.0 - top * 0.5 : 1.0;
  float ti = 1.0 - abs(2.0 * fc - 1.0);
  float R = rowsAt(col);
  float yEnd = R + uSheet.y * sqrt(ti * (2.0 - ti));
  float y2 = clamp(aJ / 6.0, -yEnd - 0.25 - uSheet.y * 0.35, yEnd + 0.25 + uSheet.y * 0.35); // past the end: folded flat, cut per pixel
  float y = y2 * uPer.y * 0.5;
  float dS;
  float x = (col + fc) * uPer.x - rowShift(y, dS);
  // Fold's height: the column's steepness up to its flat top, its edge columns narrowing, closing to the paper at its end
  float c = col + clamp(fc, 0.001, 0.999);
  float ay = abs(y2);
  float pres = clamp(uSheet.x * 0.5 - floor(abs(c)), 0.0, 1.0) * clamp(R - floor(min(ay, R - 1e-3)), 0.0, 1.0);
  float tp = smoothstep(0.0, uSheet.z, yEnd - ay);
  float h = cd.x * uPer.x * 0.5 * min(ti, top) * pres * tp;
  float sad = saddle(vec2(x, y));
  vQ = vec3(x, y, h + sad);
  // in 3D the paper really curls, and each kick wave lifts it as it runs across
  float bArg = y * uBend.y + uBend.z;
  float curl = uBend.x * uCurl * sin(bArg) * (0.6 + 0.4 * cos(x * 0.8));
  float cx = (col + fc) * uPer.x;
  float r0 = (cx - uWave.x) / (1.7 * uPer.x);
  float r1 = (cx - uWave.z) / (1.7 * uPer.x);
  float lift = (uWave.y * exp(-r0 * r0) + uWave.w * exp(-r1 * r1)) * uPer.x * uLift;
  vec3 flatP = vec3(x, y, h + sad + curl + lift);
  vWrapLit = 1.0;
  if (uWrapOpen < 0.999) {
    // closed: the pleated sheet wraps round into a lantern, its columns round the axis, its rows closing
    // toward the poles, the pleats standing out from the ball; it unrolls from the middle out on play
    float Wx = max(uBound.x, 1e-3);
    float Wy = max(uBound.y, 1e-3);
    float Rb = 0.5 * (Wx / PI + Wy / 1.35);
    float ph = clamp(x / Wx, -1.0, 1.0) * PI * 0.97;
    float th = clamp(y / Wy, -1.0, 1.0) * 1.35;
    vec3 nb = vec3(cos(th) * sin(ph), sin(th), cos(th) * cos(ph));
    float Sb = clamp(0.55 / Rb, 1.0, 6.0); // the paused packet is small: the lantern is shown at a readable size
    vec3 ball = (vec3(0.0, 0.0, -Rb) + nb * (Rb + h * 0.8)) * Sb;
    float ax = abs(x) / Wx;
    float k = clamp(uWrapOpen * 1.8 - ax * 0.8, 0.0, 1.0);
    k = k * k * (3.0 - 2.0 * k);
    flatP = mix(ball, flatP, k);
    flatP.z += sin(PI * k) * 0.35 * Rb * ax;
    // the ball's own light: lit toward the lamp, falling into shade round its back
    float lb = max(0.0, dot(nb, normalize(uLampQ - ball)));
    vWrapLit = mix(1.0, 0.28 + 0.95 * lb + 0.35 * pow(1.0 - abs(nb.z), 3.0), 1.0 - k);
  }
  gl_Position = projectionMatrix * modelViewMatrix * vec4(flatP, 1.0);
}`;

const FS3 = /* glsl */ `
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
uniform float uWrapOpen;
uniform float uRich;     // 0 the first inks, 1 Portal's lessons (print voicing, dichroic turn, gradients, lit glass)
uniform vec2 uGrad;      // the gradients' spread: wide and soft in the calm, tight when the music drives (x the sheet, y its phase)
uniform vec4 uCol[80];   // each column, worked out once a frame: steepness, where its strip starts, its high band, the kick wave on it
uniform vec3 uEye;   // the eye in the sheet's frame
uniform vec3 uLampQ; // the lamp in the sheet's frame
uniform float uIri;   // V2: how far the paper's hue turns with the angle it is seen at
uniform float uEdgeT; // V2: light running along the outline
uniform vec3 uSaddle;
uniform vec4 uSkin;   // V2 snake skin: scales across a column, their relief, the markings' size, how far the scales stand
varying float vWrapLit;
varying vec3 vQ;
const float PI = 3.14159265;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float saddle(vec2 q) {
  vec2 r = vec2(uSaddle.y * q.x + uSaddle.z * q.y, -uSaddle.z * q.x + uSaddle.y * q.y);
  return uSaddle.x * (r.x * r.x - r.y * r.y);
}
vec2 saddleG(vec2 q) {
  vec2 r = vec2(uSaddle.y * q.x + uSaddle.z * q.y, -uSaddle.z * q.x + uSaddle.y * q.y);
  return 2.0 * uSaddle.x * vec2(r.x * uSaddle.y + r.y * uSaddle.z, r.x * uSaddle.z - r.y * uSaddle.y);
}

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
  return min(F.ec, F.er) <= 0.0 ? -1e3 : F.h + saddle(q); // no paper here
}

// ---- snake skin. Overlapping scales in the leather's own coordinates, so they fold with it: staggered rows
// along the column, each scale a rounded diamond whose free tip lies over the bases of the row behind
// (smaller rows lie on top, like tiles on a roof). The markings are worked out once per scale, so the
// pattern is built from whole scales, as on a real snake.
float scaleF(vec2 l) {
  vec2 a = abs(vec2(l.x / 0.64, l.y / (l.y > 0.0 ? 0.8 : 0.52)));
  return pow(pow(a.x, 1.6) + pow(a.y, 1.6), 0.625);
}
float scaleH(vec2 l) {
  float f = scaleF(l);
  return 0.6 * (1.0 - f * f) + 0.32 * (l.y + 0.52) / 1.32; // a low dome, rising toward the free tip
}
struct Skin { vec2 c; vec2 l; float f; float occ; float rnd; };
Skin skinAt(vec2 m) {
  Skin S;
  S.c = vec2(0.0);
  S.l = vec2(0.0);
  S.f = 1.0;
  S.occ = 9.0;
  float j0 = floor(m.y / 0.5);
  bool found = false;
  for (int k = -1; k <= 1; k++) {
    float j = j0 + float(k);
    float off = 0.5 * mod(j, 2.0);
    float i0 = floor(m.x - off + 0.5);
    float iN = m.x - off - i0 > 0.0 ? i0 + 1.0 : i0 - 1.0;
    vec2 cA = vec2(i0 + off, j * 0.5);
    vec2 cB = vec2(iN + off, j * 0.5);
    float fA = scaleF(m - cA);
    float fB = scaleF(m - cB);
    if (fB < fA) { float t = fA; fA = fB; fB = t; vec2 tc = cA; cA = cB; cB = tc; }
    if (fA < 1.0) { S.c = cA; S.l = m - cA; S.f = fA; found = true; break; }
    S.occ = min(S.occ, fA - 1.0); // a row on top that just misses: its tip's shadow falls here
  }
  if (!found) { S.c = vec2(floor(m.x + 0.5), floor(m.y / 0.5 + 0.5) * 0.5); S.l = m - S.c; S.f = 1.0; }
  S.rnd = hash(S.c * 1.7 + 3.1);
  return S;
}
vec2 hash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
// cellular markings: x the distance to the nearest blotch edge (cell units), y the blotch's own hash
vec2 marks(vec2 x) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  float d1 = 8.0;
  float d2 = 8.0;
  float id = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 r = g + 0.15 + 0.7 * hash2(n + g) - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = hash(n + g + 7.7); }
      else if (d < d2) d2 = d;
    }
  }
  return vec2(sqrt(d2) - sqrt(d1), id);
}

void main() {
  vec3 P = vQ;
  vec3 ro = uEye;
  vec3 lampQ = uLampQ;
  // every hairline is one pixel wide: rates from the point's own place on the sheet
  float dSb;
  float cb = (P.x + rowShift(P.y, dSb)) / uPer.x;
  float fwc = max(fwidth(cb), 1e-5);
  float fwr = max(fwidth(P.y / uPer.y), 1e-5);
  vec2 fq = fwidth(P.xy);
  float pxq = max(max(fq.x, fq.y), 1e-5);
  float micro = smoothstep(2.0, 5.0, uPer.x / (2.0 * uMicro.x) / pxq); // fine pleats only where they stay sharp
  // the wrapped lantern has no fine pleats: its mesh carries none, and the eye's ray is in the flat frame
  micro *= smoothstep(0.9, 1.0, uWrapOpen);
  float fwt = 0.0;
  // the mesh is the sheet without its fine pleats; they stand on it as Fold's own relief. A short march
  // along the eye's ray through that relief finds the point Fold's rays would, so a pleat hides the facet
  // behind it exactly as in Fold
  float mhMax = uMicro.y * (0.35 + uMicro.z) * micro * uPer.x / (4.0 * uMicro.x);
  // (and none while wrapped into the ball: the eye's ray is in the flat sheet's frame, so the march would
  // land on the wrong pleats and blot dark patches over the lantern)
  if (mhMax > 0.004 * uPer.x && uWrapOpen > 0.97) { // pleats too shallow to hide anything need no march
    vec3 Ve = normalize(ro - P);
    vec3 M = vec3(P.xy, max(sheetH(P.xy, 0.0), saddle(P.xy)));
    float tTop = mhMax * 1.05 / max(Ve.z, 0.12);
    float ta = tTop;
    float tb = 0.0;
    for (int i = 1; i <= 5; i++) {
      float t = tTop * (1.0 - float(i) / 5.0);
      vec3 Rp = M + Ve * t;
      if (Rp.z <= sheetH(Rp.xy, micro)) { tb = t; break; }
      ta = t;
    }
    for (int j = 0; j < 3; j++) {
      float tm = 0.5 * (ta + tb);
      vec3 Rp = M + Ve * tm;
      if (Rp.z <= sheetH(Rp.xy, micro)) tb = tm; else ta = tm;
    }
    P = M + Ve * tb;
  }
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
  vec2 sg = saddleG(P.xy);
  gx += sg.x;
  gy += sg.y;
  // snake skin: the scale here, its relief on the fold's face, the shadow of the tip above it
  // (measured along the folded leather itself, not on its shadow on the floor: a face is longer than it looks from
  // above and its columns run aslant, so scales laid out flat came out squashed and sheared)
  float dT_; const float LONG = 1.6, TALL = 1.7;
  vec2 mS = vec2((F.col + F.fc) * LONG - rowShift(P.y, dT_) / (LONG * uPer.x), P.y / uPer.x * TALL) * uSkin.x;
  vec2 fwS = fwidth(mS);
  float skinAA = smoothstep(3.2, 5.5, 1.0 / max(max(fwS.x, fwS.y), 1e-4)); // scales only where they stay crisp (px per scale)
  Skin S = skinAt(mS);
  float eS = 0.02;
  float h0S = scaleH(S.l);
  float gxS = (scaleH(S.l + vec2(eS, 0.0)) - h0S) / eS;
  float gyS = (scaleH(S.l + vec2(0.0, eS)) - h0S) / eS;
  float relief = uSkin.y * (1.0 + 0.8 * F.wv) * skinAA;
  gx += relief * gxS;
  gy += relief * (gxS * F.dS * (1.0 - 1.0 / (LONG * LONG)) + gyS);
  float lip = mix(1.0, mix(0.22, 1.0, smoothstep(0.0, 0.16, S.occ)), skinAA); // the overlapping tip's shadow
  float edgeS = mix(0.0, smoothstep(0.82, 1.0, S.f), skinAA); // the scale's own rim
  vec3 n = normalize(vec3(-gx, -gy, 1.0));
  bool wall = uWrapOpen > 0.97 && P.z < F.h + saddle(P.xy) - 0.02 * uPer.x; // the ray came in under the paper's cut edge

  // one lamp hanging over the sheet; the folds cast shadows across each other
  vec3 Ls = lampQ - P;
  float Ldist = length(Ls);
  vec3 Ld = Ls / Ldist;
  vec3 V = normalize(ro - P);
  float diff = dot(n, Ld);
  float sh = 1.0;
  if (diff > 0.0 && uShadow > 0.0 && min(F.ec, F.er) > 0.0) { // no shadow to trace where there is no paper
    vec3 P0 = P + n * (0.01 * uPer.x);
    float tEnd = min(Ldist, max(0.0, uHMax + saddle(P0.xy) + 0.02 - P0.z) / max(Ld.z, 0.08));
    int ns = int(clamp(ceil(tEnd * length(Ld.xy) / (0.15 * uPer.x)), 2.0, 14.0));
    for (int i = 1; i <= 14; i++) {
      if (i > ns) break;
      float s = tEnd * float(i) / float(ns);
      vec3 Q = P0 + Ld * s;
      sh = min(sh, clamp(14.0 * (Q.z - sheetH(Q.xy, 0.0)) / s + 0.25, 0.0, 1.0));
    }
    // the march follows the flat sheet, so while it is wrapped into the lantern ball it would throw
    // shadows in the wrong places: no traced shadows until the sheet has opened out
    sh = mix(1.0, sh, uShadow * smoothstep(0.85, 1.0, uWrapOpen));
  }
  float spec = pow(max(dot(n, normalize(Ld + V)), 0.0), 60.0) * sh * lip;
  sh *= lip;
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
  // the markings, one tone per scale: blotches in the body ink, a dark band round each, pale flecks along it
  // (every tone is the lit face's own colour, darker or paler, so the markings keep the light and shade)
  vec2 mk = marks(S.c / uSkin.z + vec2(0.0, uSkin.w));
  // no dark bands: each blotch has its own neighbouring ink and melts into the next across a few scales
  float seam = 1.0 - smoothstep(0.03, 0.34, mk.x + 0.10 * (S.rnd - 0.5));
  float fleck = step(0.95, S.rnd);
  vec3 scaleC = face * (0.88 + 0.22 * S.rnd);
  float lumC = dot(scaleC, vec3(0.299, 0.587, 0.114));
  vec3 inkA = hueTurn(scaleC, (mk.y - 0.5) * 1.1);
  vec3 inkB = hueTurn(scaleC, 0.62) * 1.12; // the ink the blotches meet in
  scaleC = mix(inkA * (0.82 + 0.3 * mk.y), inkB, seam * 0.8);
  scaleC = mix(scaleC, mix(scaleC, vec3(lumC), 0.35) * 1.5, fleck * 0.45);
  scaleC *= 1.0 - 0.4 * edgeS;
  face = mix(face, scaleC, skinAA);
  // the scales are iridescent: each one's gloss turns through the hues with the angle it meets the eye
  float ndv = clamp(dot(n, V), 0.0, 1.0);
  vec3 film = 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + 1.6 * (1.0 - ndv) + 0.35 * S.rnd + uHueT * 0.05));
  face += film * spec * (0.9 + 0.8 * F.band) * (0.4 + 0.9 * near) * skinAA;
  face *= 1.0 + F.wv * 0.9 * k; // the kick wave lights the faces it passes
  // V2 colour: the kick wave turns the hue of the faces it passes, the fine pleats alternate their inks,
  // a loud column turns its own way, and the paper is iridescent, its hue turning with the angle it is seen at
  float side = step(0.5, fract(F.u));
  face = mix(face, hueTurn(face, 0.55 * side - 0.25), 0.55 * micro * clamp(F.mh / (0.01 * uPer.x), 0.0, 1.0));
  face = hueTurn(face, F.wv * 1.3 + (F.band - 0.4) * 0.6 * sin(F.col * 2.3));
  face = hueTurn(face, uIri * (1.0 - clamp(dot(n, V), 0.0, 1.0)) * 2.2);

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
  // the ridges shimmer: their hairline runs through the set's hues along its length
  vec3 ridgeC = hueTurn(neonC, 1.2 * sin(P.y * 2.1 - uEdgeT * 1.7 + F.col * 0.9));
  face += ridgeC * (ridge * (uNeon * (0.25 + 0.9 * near) * (0.4 + 0.6 * sh) + sparkle * 1.6) + topLine * 0.5 * uNeon);
  // a fold standing in front of another: a crisp dark contour, so the layers read
  // (not while wrapped: in the ball the pleats turn edge-on and this would blot them with dark patches)
  face *= 1.0 - 0.85 * smoothstep(5.0, 12.0, fwt / pxq) * smoothstep(0.9, 1.0, uWrapOpen);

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
  // V2 edges: a second contour a few pixels inside the rim, in another ink, with light running along it
  // in dashes on each kick, so the outline reads as a cut edge with a printed border
  float inPx = min(ecPx, erPx);
  float rim2 = (1.0 - smoothstep(0.0, 1.0, abs(inPx - 4.0))) * (open || ecPx < erPx ? 1.0 : 1.0);
  float runAlong = 0.5 + 0.5 * sin((P.y + F.col * uPer.x) * 9.0 - uEdgeT * 6.0);
  vec3 rimInk = hueTurn(mix(uInkC, uInkA, 0.4), 0.9);
  face += wall ? vec3(0.0) : rimInk * rim2 * (0.25 + 0.75 * runAlong) * uNeon * 0.9;
  face *= vWrapLit;
  float inside = clamp(min(ecPx, erPx) + 0.5, 0.0, 1.0);

  vec3 o = face * uGlow;
  o = mix(vec3(dot(o, vec3(0.299, 0.587, 0.114))), o, uSat);
  float peak = max(o.r, max(o.g, o.b));
  if (peak > 1.0) o = mix(o / peak, vec3(1.0), clamp((peak - 1.25) * 0.55, 0.0, 0.8));
  if (inside <= 0.0) discard;
  gl_FragColor = vec4(o * inside, 1.0);
}`;

const FS3_DEPTH = /* glsl */ `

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
uniform float uRich;     // 0 the first inks, 1 Portal's lessons (print voicing, dichroic turn, gradients, lit glass)
uniform vec2 uGrad;      // the gradients' spread: wide and soft in the calm, tight when the music drives (x the sheet, y its phase)
uniform vec4 uCol[80];   // each column, worked out once a frame: steepness, where its strip starts, its high band, the kick wave on it
uniform vec3 uEye;   // the eye in the sheet's frame
uniform vec3 uLampQ; // the lamp in the sheet's frame
uniform float uIri;   // V2: how far the paper's hue turns with the angle it is seen at
uniform float uEdgeT; // V2: light running along the outline
uniform vec3 uSaddle;
uniform vec4 uSkin;   // V2 snake skin: scales across a column, their relief, the markings' size, how far the scales stand
varying float vWrapLit;
varying vec3 vQ;
const float PI = 3.14159265;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float saddle(vec2 q) {
  vec2 r = vec2(uSaddle.y * q.x + uSaddle.z * q.y, -uSaddle.z * q.x + uSaddle.y * q.y);
  return uSaddle.x * (r.x * r.x - r.y * r.y);
}
vec2 saddleG(vec2 q) {
  vec2 r = vec2(uSaddle.y * q.x + uSaddle.z * q.y, -uSaddle.z * q.x + uSaddle.y * q.y);
  return 2.0 * uSaddle.x * vec2(r.x * uSaddle.y + r.y * uSaddle.z, r.x * uSaddle.z - r.y * uSaddle.y);
}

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
  return min(F.ec, F.er) <= 0.0 ? -1e3 : F.h + saddle(q); // no paper here
}

void main() {
  Fold F = fold(vQ.xy, 0.0);
  if (min(F.ec, F.er) <= 0.0) discard; // no paper here: nothing in front of what lies behind
  gl_FragColor = vec4(0.0);
}`;

export function createFoldV2(app) {
  const audio = app.audio.el;
  // Fold's own uniforms, set through a small stand-in for its WebGL calls so its choreography runs as it is
  let gfx = null;
  let world = null;
  let st = null;
  let alive = true;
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
  // V2 shape: the sheet bends into a saddle (the way a Miura fold bends), deeper with the bass; its axes
  // glide a quarter turn each phrase. V2 surface: snake skin, a new pattern per track
  let saddleA = 0;
  let saddleAx = 0.6;
  let saddleAxGoal = 0.6;
  let skinSeed = 0;
  let skinN = 12; // scales across a column, chosen each refold: as fine as stays crisp on this screen
  const waves = [
    { age: 9, e: 0, dir: 1 },
    { age: 9, e: 0, dir: 1 },
  ];
  let spread = 40;
  let hueBase = 18;
  // the print voicing (Portal's colour lessons); 0 would be the first, poster inks
  const rich = 1;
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
    skinSeed = Math.floor(hash01(n, 44) * 40) * 3.7;
    angleGoal = Math.round(angleGoal / TAU) * TAU + (hash01(n, 43) - 0.5) * 1.2;
    if (instant) angle = angleGoal;
    inkTrack = index;
  }


  // ---- the 3D sheet: one strip of mesh per column (instanced), rows drawn outward from the middle only as
  // far as the sheet reaches; Fold's shading per pixel on it, its shadows marched over Fold's own folds
  const JM = 276; // row samples each side of the middle: six to a half row
  const U = {};
  for (const [name, type, size] of SPEC) {
    const n = size ? size * ({ float: 1, vec2: 2, vec3: 3, vec4: 4 }[type]) : 0;
    U[name] = { value: size ? new Float32Array(n) : type === "float" ? 0 : null };
  }
  threeStage(app).then((stage) => {
    if (!alive || !stage) return;
    st = stage;
    const { THREE } = stage;
    for (const [name, type, size] of SPEC) if (!size && type !== "float") U[name].value = new THREE[{ vec2: "Vector2", vec3: "Vector3", vec4: "Vector4" }[type]]();
    U.uEye = { value: new THREE.Vector3(0, 0, CAMERA) };
    U.uLampQ = { value: new THREE.Vector3(0, 0, 0.75) };
    U.uWrapOpen = { value: 0 };
    U.uIri = { value: 0.15 };
    U.uEdgeT = { value: 0 };
    U.uColOff = { value: 4 };
    U.uLift = { value: 0.5 };
    U.uCurl = { value: 0.5 };
    U.uSaddle = { value: new THREE.Vector3(0, 1, 0) };
    U.uSkin = { value: new THREE.Vector4(6, 0.2, 4.5, 0) };
    const KS = 5;
    const rows = 2 * JM + 1;
    const aK = new Float32Array(rows * KS);
    const aJ = new Float32Array(rows * KS);
    for (let j = -JM; j <= JM; j += 1) {
      for (let k = 0; k < KS; k += 1) {
        aK[(j + JM) * KS + k] = k;
        aJ[(j + JM) * KS + k] = j;
      }
    }
    // bands of rows sorted outward from the middle, so a draw range keeps just the rows the sheet needs
    const index = [];
    for (let key = 1; key <= JM; key += 1) {
      for (const j of [key - 1, -key]) {
        for (let k = 0; k < KS - 1; k += 1) {
          const a = (j + JM) * KS + k;
          const c = a + KS;
          index.push(a, a + 1, c + 1, a, c + 1, c);
        }
      }
    }
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(rows * KS * 3), 3));
    geo.setAttribute("aK", new THREE.BufferAttribute(aK, 1));
    geo.setAttribute("aJ", new THREE.BufferAttribute(aJ, 1));
    geo.setIndex(index);
    geo.instanceCount = 8;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50);
    // the folds stand in front of one another: a depth pass first, then each pixel is shaded once, for
    // the fold you see (the shading is the costly part)
    // the depth pass sits a hair behind the colour pass, so the two never fight over the same pixel (they did
    // on the wrapped lantern, where the ball's math rounds slightly differently in the two programs)
    const depthMat = new THREE.ShaderMaterial({ vertexShader: VS3, fragmentShader: FS3_DEPTH, uniforms: U, side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
    const mat = new THREE.ShaderMaterial({ vertexShader: VS3, fragmentShader: FS3, uniforms: U, side: THREE.DoubleSide, toneMapped: false, depthWrite: false, depthFunc: THREE.LessEqualDepth });
    const pre = new THREE.Mesh(geo, depthMat);
    pre.frustumCulled = false;
    pre.renderOrder = 0;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    mesh.add(pre);
    const tilt = new THREE.Group();
    tilt.add(mesh);
    const scene = new THREE.Scene();
    scene.add(tilt);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 40);
    world = { THREE, scene, camera, mesh, tilt, geo, U };
    if (window.xylon) window.xylon.foldV2 = world;
    const vec = (name) => U[name].value;
    const shim = {
      uniform1f: (n, v) => (U[n].value = v),
      uniform2f: (n, a, b) => vec(n).set(a, b),
      uniform3f: (n, a, b, c) => vec(n).set(a, b, c),
      uniform4f: (n, a, b, c, d) => vec(n).set(a, b, c, d),
      uniform4fv: (n, arr) => vec(n).set(arr),
      uniform1fv: (n, arr) => vec(n).set(arr),
    };
    const names = {};
    for (const [name] of SPEC) names[name] = name;
    gfx = { resize() {}, draw: (set) => set(shim, names), show() {} };
    resize3d();
    st.show(true);
  });

  function resize3d() {
    if (!st || !world) return;
    st.size(app.view);
    world.camera.aspect = app.view.width / Math.max(1, app.view.height);
  }

  let wrapOpen = 0;
  let camCalm = 0;
  let edgeKick = 0;
  function render3d(lk) {
    if (!world) return;
    const { THREE, camera, mesh, tilt, geo } = world;
    // the sheet's pose and turn, as Fold sets them; the lamp in the sheet's own frame, as Fold works it out
    const t = U.uTilt.value;
    tilt.rotation.set(t.x, t.y, 0, "YXZ");
    const r = U.uRot.value;
    mesh.rotation.z = Math.atan2(r.y, r.x);
    const s = U.uSun.value;
    U.uLampQ.value.set(r.x * s.x + r.y * s.y, -r.y * s.x + r.x * s.y, s.z);
    // columns drawn: the sheet's, plus one each side; rows: as far as its longest column reaches
    const half = Math.ceil(sheetN / 2) + 1;
    geo.instanceCount = 2 * half;
    U.uColOff.value = half;
    let maxRows = 0;
    for (let i = 0; i < 80; i += 1) maxRows = Math.max(maxRows, rowsCol[i]);
    const K = Math.min(JM, Math.ceil(6 * (maxRows + U.uSheet.value.y + 1.2)) + 2);
    geo.setDrawRange(0, K * 2 * 4 * 6);
    // the camera: Fold's lens (half the shorter side spans atan(1 / CAMERA)), drifting a little so the
    // folds show their depth
    const aspect = camera.aspect;
    const halfV = aspect >= 1 ? 1 : 1 / aspect;
    camera.fov = (2 * Math.atan(halfV / CAMERA) * 180) / Math.PI;
    camera.updateProjectionMatrix();
    const sway = 1 - rest;
    // V2: calm music draws the camera back so the sheet sits at ease in the frame; it comes in as it builds
    const calmGoal = audio.paused ? 0 : 1 - Math.min(1, sm.heat * 1.4);
    camCalm += (calmGoal - camCalm) * Math.min(1, (app.frameDt / 60) * 0.35);
    const camD = CAMERA * (1 + 0.55 * camCalm);
    camera.position.set(Math.sin(idleT * 0.05) * 0.16 * sway, Math.sin(idleT * 0.037) * 0.1 * sway, camD);
    camera.lookAt(0, 0, 0);
    world.scene.updateMatrixWorld();
    U.uEye.value.copy(camera.position);
    mesh.worldToLocal(U.uEye.value);
    // V2: the paper's curl and the kick wave's lift are real height (half the curl the light shows)
    U.uCurl.value = 0.5;
    // V2: wrapped into a lantern in the pause, unrolling as it plays
    const wantOpen = audio.paused ? 0 : 1;
    wrapOpen += (wantOpen - wrapOpen) * Math.min(1, (app.frameDt / 60) * (wantOpen ? 0.9 : 1.4));
    U.uWrapOpen.value = wrapOpen;
    U.uIri.value = 0.12 + 0.18 * (1 - rest);
    U.uEdgeT.value = idleT + edgeKick;
    U.uLift.value = 0.55 * Math.min(1.5, lk.motion);
    st.renderer.toneMapping = THREE.NoToneMapping;
    st.renderer.shadowMap.enabled = false;
    st.renderer.render(world.scene, camera);
  }

  function frame(L) {
    const dt = app.frameDt;
    const sec = dt / 60;
    idleT += sec;
    if (L.beat && !audio.paused) edgeKick += 0.5; // V2: light runs along the outline on each kick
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
          const tAmt = (0.05 + heat * 0.3) * cue * 1.5; // V2: steep poses at the peaks, almost level in the calm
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
          saddleAxGoal += (Math.PI / 2) * (hash01(kickBeats, 92) > 0.5 ? 1 : -1);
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
      tiltGoalX = 0.4 * Math.sin(idleT * 0.55); // V2: the packet turns in space, showing its sides
      tiltGoalY = 0.55 * Math.cos(idleT * 0.43);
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
    // V2: the new pose is glided into over a couple of seconds, never snapped
    tiltX += (tiltGoalX - tiltX) * Math.min(1, (hold ? 0.05 : 0.025) * dt);
    tiltY += (tiltGoalY - tiltY) * Math.min(1, (hold ? 0.05 : 0.025) * dt);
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
      const colPx = ((2 * playX) / phraseN) * (Math.min(view.width, view.height) / 2);
      skinN = Math.max(5, Math.min(24, Math.round(colPx / (view.pxW / Math.max(1, view.width) > 1.4 ? 6.5 : 9))));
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
    // the kick's wave starts already on the sheet (not off its edge), so the hit lands on the kick frame
    const wavePos = (wv) => wv.dir * (-0.7 * bandW + (wv.age * (2 * bandW + 4 * perX)) / (lv.beatLen * 0.6));
    const waveE = (wv) => wv.e * Math.exp(-wv.age * 1.8) * (1 - rest);
    // fine pleats: deeper with the intensity and the air; each column's own high band deepens it further
    const microSlope = 0; // V2: the fine pleats gave way to the snake skin's scales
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

    // the saddle: deeper with the bass and the kick, flat when folded up; strongest on a small sheet
    const sadGoal = (0.13 + 0.18 * sm.bass + 0.1 * heat + 0.06 * sm.pop) * (1 - rest) * look.morph / Math.max(0.8, Math.min(1.8, Math.max(extX, extY)));
    saddleA += (sadGoal - saddleA) * Math.min(1, 0.06 * dt);
    saddleAx += (saddleAxGoal - saddleAx) * Math.min(1, 0.012 * dt);
    if (U.uSaddle) {
      U.uSaddle.value.set(saddleA, Math.cos(saddleAx), Math.sin(saddleAx));
      // the scales stand up with the hats and the drive (and the kick wave lifts them as it passes)
      U.uSkin.value.set(skinN, (0.16 + 0.14 * sm.hats + 0.1 * heat) * (1 - sceneRest * 0.5), 9, skinSeed);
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
    render3d(look);
  }

  return {
    look,
    frame,
    resize: resize3d,
    play() {},
    track(index, first) {
      flavour.setTrack(app.tracks.list[index], index, first);
      trackLook(index, first);
    },
    key() {
      return null;
    },
    dispose() {
      alive = false;
      if (st) st.show(false);
      if (world) freeScene(world.scene);
      world = null;
      gfx = null;
    },
  };
}
