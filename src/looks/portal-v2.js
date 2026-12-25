// Portal V2 (sketch): Portal itself, its web, cells, pyramids, inks, flashes and choreography, drawn by
// its own shader on a real dome. The camera stands inside it as Portal's does, pushed up on each kick,
// and also drifts off the axis and leans, so the dome turns over you with real depth.
import { hash01, SECTION } from "../core/util.js";
import { driveLook } from "../core/drive.js";
import { createFlavour } from "../gfx/flavour.js";
import { spectrum } from "../core/spectrum.js";
import { clipProgress } from "../core/clips.js";
import { createDeepSky } from "../gfx/deep-sky.js";
import { createBud, fallAt, handoff, LOOKED_UP } from "../gfx/sky-arrival.js";

// its arrival, for "Spiritual Chaos" (after Relic's crash, looking up at a clean night sky): something dark comes down out of
// that same sky, a closed bud (gfx/sky-arrival.js), and opens on the phrase kick about two bars in, a ring of petals a kick, the dome
// coming up out of its heart; without a music map, two bars at the track's tempo. The sky stays behind the dome and goes on losing
// its stars and its gas through the track's first minute and a half, until only a few are left
function arrivalTimes(app, track) {
  const start = track.start;
  let open = start + 6.67;
  const k = app.music.map && app.music.map.kickT;
  if (k && k.length) {
    let best = -1;
    for (let i = 0; i < k.length; i += 1) if (Math.abs(k[i] - open) < 1.2 && (best < 0 || Math.abs(k[i] - open) < Math.abs(k[best] - open))) best = i;
    if (best >= 0) open = k[best];
  }
  return { start, open };
}

const TAU = Math.PI * 2;
const RINGS = 64; // ring table size (rings on screen at once stay well under this)
const BASE_H = TAU / 20; // ring height in log units: square cells at 20 petals
// the camera: lens and depth below the sphere's centre; the tunnel is scaled 1:1 at the screen centre
const FOCAL = 0.9;
const CAM = 0.5;
const K = (2 * FOCAL) / (1 + CAM);
// V2 from below: the dome is cut to a cupola (polar angle BOWL x pi) and the camera stands BELOW under
// its rim, looking up into it at a slow-turning slant, so it hangs over you; the light stays inside
const BOWL = 0.6;
const BELOW = 0.3;
const NEAR = 0.7; // how far into the dome the camera comes at its closest: the dome covers the whole screen

// colour: eight ink sets (KURO below), each an OKLCH triad from the "K.U.R.O. Charm" cover; the music
// walks from set to set, and a drop jumps two. The triads are voiced like a print (paletteRich): a clear body ink, a deep one and a pale accent, and
// the faces turn the hue like dichroic glass. Gradients run the inks into one another across the dome
// and inside each cell, wide and soft in the calm, tight when the music drives. The fully lit faces
// are lit glass: the light pools toward the lamp, the far side keeps the full ink, and only the gloss
// goes to white.
const NSETS = 8;
const RENDER = 0.75; // GPU pixels relative to the view
function oklab(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const q = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * q, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * q, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * q];
}
const fits = (rgb) => rgb.every((c) => c >= -0.001 && c <= 1.001);
const encode = (c) => {
  const v = Math.min(1, Math.max(0, c));
  return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
};
// the ink at this lightness, colourfulness and hue (degrees), as colourful as the screen can show it
function ink(L, C, h, out, o) {
  const ca = Math.cos((h * Math.PI) / 180);
  const sa = Math.sin((h * Math.PI) / 180);
  let rgb = oklab(L, C * ca, C * sa);
  if (!fits(rgb)) {
    let lo = 0;
    let hi = C;
    for (let i = 0; i < 12; i += 1) {
      const mid = (lo + hi) / 2;
      if (fits(oklab(L, mid * ca, mid * sa))) lo = mid;
      else hi = mid;
    }
    rgb = oklab(L, lo * ca, lo * sa);
  }
  for (let c = 0; c < 3; c += 1) out[o + c] = encode(rgb[c]);
}
// V2's inks, after the "K.U.R.O. Charm" cover (OKLCh hues measured off it): blue-violet carries half of
// it, then magenta and purple, the cyan-white light at its centre, its shadows indigo, and a single
// touch of acid green (under 1% of the cover). Each set: body, deep (the shadowed facets) and pale ink
const KURO = [
  [285, 281, 195], // violet, indigo, cyan
  [347, 290, 200], // magenta, violet, cyan
  [272, 281, 340], // periwinkle, indigo, hot pink
  [200, 285, 230], // the cyan glow, violet, ice
  [328, 281, 195], // purple, indigo, cyan
  [290, 300, 165], // violet, grape, a touch of acid green-teal
  [265, 285, 335], // blue-violet, violet, pink
  [305, 281, 205], // grape-violet, indigo, pale cyan
];
function palette(out) {
  for (let i = 0; i < NSETS; i += 1) {
    const [a, b, c] = KURO[i % KURO.length];
    ink(0.74, 0.21, a, out, i * 9);
    ink(0.6, 0.24, b, out, i * 9 + 3);
    ink(0.82, 0.17, c, out, i * 9 + 6);
  }
}
// richer colours: the same triads, voiced like a print rather than a poster. A clear body ink, a
// deep ink a step darker, and a pale luminous ink kept for the accents, each a little less loud, so
// the colour comes from the light turning on the facets rather than from the pigment
function paletteRich(out) {
  for (let i = 0; i < NSETS; i += 1) {
    const [a, b, c] = KURO[i % KURO.length];
    ink(0.66, 0.2, a, out, i * 9);
    ink(0.45, 0.19, b, out, i * 9 + 3);
    ink(0.88, 0.13, c, out, i * 9 + 6);
  }
}

// ring designs: 0 lotus, 1 arch, 2 bead (nested bands, jewel); 3 lotus, 4 arch, 5 bead (chevron
// stripes); 6 braid; 7 honeycomb cell (nested bands, jewel). A track walks one of these sequences ring
// by ring; phrases, sections and drops move on.
const SEQUENCES = [
  [0, 6],
  [1, 7, 3],
  [2, 6, 0],
  [7, 7, 0],
  [3, 0],
  [1, 4, 6],
  [0, 2, 7],
  [3, 6, 1],
  [4, 0, 6],
  [7, 5, 1],
  [0, 3, 6],
  [2, 7, 4],
  [6, 0, 0],
];

// where a ring at this screen radius (units of half the shorter side) lands in the tunnel's own
// space on the dome, for the resting camera: sizes from the music stay in screen terms
function norm3(x, y, z) {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
}

function domeRadius(rho) {
  const l = Math.hypot(rho, FOCAL);
  const dx = rho / l;
  const dz = FOCAL / l;
  const b = -CAM * dz;
  const t = -b + Math.sqrt(b * b - (CAM * CAM - 1));
  const hx = t * dx;
  const hz = -CAM + t * dz;
  const len = Math.hypot(hx, hz);
  return (K * (hx / len)) / (1 + hz / len);
}

const FREQ = 6;
const BACK_FREQ = 9; // the deeper web behind: finer, on a larger sphere
const BACK2_FREQ = 4; // the deepest layer: a honeycomb (the web's dual), coarse, furthest out
const ICO = (() => {
  const v = [[0, 0, 1]];
  const z = 1 / Math.sqrt(5);
  const rr = 2 / Math.sqrt(5);
  for (let i = 0; i < 5; i += 1) v.push([rr * Math.cos((i * TAU) / 5), rr * Math.sin((i * TAU) / 5), z]);
  for (let i = 0; i < 5; i += 1) v.push([rr * Math.cos(((i + 0.5) * TAU) / 5), rr * Math.sin(((i + 0.5) * TAU) / 5), -z]);
  v.push([0, 0, -1]);
  const f = [];
  for (let i = 0; i < 5; i += 1) {
    const j = (i + 1) % 5;
    f.push([0, 1 + i, 1 + j], [1 + i, 6 + i, 1 + j], [6 + i, 6 + j, 1 + j], [11, 6 + j, 6 + i]);
  }
  const n = f.map(([a, b, c]) => {
    const m = [0, 1, 2].map((k) => v[a][k] + v[b][k] + v[c][k]);
    const l = Math.hypot(...m);
    return m.map((x) => x / l);
  });
  const vec = (x) => `vec3(${x.map((y) => y.toFixed(7)).join(", ")})`;
  const vf = Array.from({ length: 12 }, () => []);
  f.forEach((face, fi) => face.forEach((vi) => vf[vi].push(fi)));
  return `const vec3 IV[12] = vec3[12](${v.map(vec).join(", ")});
const ivec3 IF[20] = ivec3[20](${f.map((x) => `ivec3(${x.join(", ")})`).join(", ")});
const vec3 IN[20] = vec3[20](${n.map(vec).join(", ")});
const int VF[60] = int[60](${vf.flat().join(", ")});`;
})();

import { threeStage, freeScene } from "../gfx/three-stage.js";

const SPEC = [["uEye", "vec3", 0], ["uCenter", "vec2", 0], ["uUnit", "float", 0], ["uDome", "float", 0], ["uMode", "float", 0], ["uFront", "float", 0], ["uSeqA", "vec4", 0], ["uSeqB", "vec4", 0], ["uTilePulse", "float", 0], ["uOutline", "float", 0], ["uBackR", "float", 0], ["uBackTurn", "float", 0], ["uBackGlow", "float", 0], ["uBackFill", "float", 0], ["uBack2R", "float", 0], ["uBack2Turn", "float", 0], ["uBack2Glow", "float", 0], ["uSplit", "float", 0], ["uSpec", "float", 24], ["uRelief", "float", 0], ["uApex", "vec2", 0], ["uForm", "vec3", 0], ["uShape", "vec3", 0], ["uGlint", "float", 0], ["uFluid", "vec2", 0], ["uHueMix", "float", 0], ["uShadowOff", "float", 0], ["uSun", "vec3", 0], ["uBevel", "float", 0], ["uShadow", "float", 0], ["uGlass", "float", 0], ["uTrunc", "float", 0], ["uGlassDim", "float", 0], ["uOpen", "float", 0], ["uRay", "vec3", 0], ["uFocal", "float", 0], ["uCam", "float", 0], ["uK", "float", 0], ["uSeam", "float", 0], ["uShade", "float", 0], ["uKey", "vec3", 0], ["uSheen", "float", 0], ["uLat", "vec4", 0], ["uLat2", "vec4", 0], ["uGrid", "float", 0], ["uGridT", "float", 0], ["uInkNow", "float", 0], ["uArms", "float", 0], ["uSwirlDir", "float", 0], ["uWind", "float", 0], ["uCross", "float", 0], ["uPhi", "float", 0], ["uH", "float", 0], ["uRim", "float", 0], ["uRimW", "float", 0], ["uPupil", "float", 0], ["uSpin", "float", 0], ["uWarp", "vec2", 0], ["uSwell", "float", 0], ["uGlow", "float", 0], ["uDetail", "float", 0], ["uLightPos", "float", 0], ["uLight", "float", 0], ["uLamp", "float", 0], ["uOutside", "float", 0], ["uHot", "float", 0], ["uSat", "float", 0], ["uRich", "float", 0], ["uLitGlass", "float", 0], ["uGrad", "vec2", 0], ["uNeon", "float", 0], ["uChev", "float", 0], ["uFlow", "float", 0], ["uRing", "vec4", 64], ["uInk", "vec3", 36]];

const VS3 = /* glsl */ `in vec3 position;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
out vec3 vHs;
void main() {
  vHs = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FS3 = /* glsl */ `precision highp float;
precision highp int;
out vec4 outColor;
in vec3 vHs;
uniform vec3 uEye;     // V2: the camera, in the dome's own space

uniform vec2 uCenter;    // device px, GL coordinates
uniform float uUnit;     // device px per unit (half the shorter side)
uniform float uDome;     // 1: projected on the dome, 0: flat
uniform float uMode;     // 0: triangle tiles in the web, 1: petal rings
uniform float uFront;    // a new set of tile designs opens out from the zenith up to here (polar angle)
uniform vec4 uSeqA;      // tile designs before the front: three designs and how many are in use
uniform vec4 uSeqB;      // and after it
uniform float uTilePulse;// how much a kick pulse swells the tiles it passes
uniform float uOutline;  // hollow tiles beyond the lit zone: how bright their neon outline is
uniform float uBackR;    // the deeper web's sphere radius
uniform float uBackTurn; // its slow turn about the axis
uniform float uBackGlow; // its glow
uniform float uBackFill; // its panels' faint fill
uniform float uBack2R;   // the honeycomb's sphere radius
uniform float uBack2Turn;// its turn
uniform float uBack2Glow;// its glow
uniform float uSplit;    // how readily big tiles split into four (and again)
uniform float uSpec[24]; // the spectrum, sub to air, as it moves (each tile listens to one band)
uniform float uRelief;   // how high the tiles' facets stand (the sub pumps it)
uniform vec2 uApex;      // the pyramids' apex: how far off centre, its turn (the lead)
uniform vec3 uForm;      // the large height field: its sway, the phase of its outward rings, how strongly it shows
uniform vec3 uShape;     // the form's lobe counts (the last and the next) and how far it has morphed between them
uniform float uGlint;    // the air: lit facets glint
uniform vec2 uFluid;     // the flashes' fronts: how fluid, their phase
uniform float uHueMix;   // a slow field of colour flowing across the dome
uniform float uShadowOff;// how far the tiles' shadows fall on the deeper webs
uniform vec3 uSun;       // toward the moving light
uniform float uBevel;    // raised tile edges catching it
uniform float uShadow;   // the tiles' shadows on the deeper webs
uniform float uGlass;    // how solid the designs are (glassy in breakdowns, solid on the kick)
uniform float uTrunc;    // tile shape: 0 a sharp triangle, 1/3 a hexagon (corners cut)
uniform float uGlassDim; // the glass tiles' brightness (dimmer on pause)
uniform float uOpen;     // 0: pause and intro keep the small cluster; 1: the playing field fills the ceiling
uniform vec3 uRay;       // flash ray sharpness: ring, arms; the arms' turn (locked to the beat)
uniform float uFocal;    // lens, units of half the shorter side
uniform float uCam;      // camera below the sphere's centre (radius 1), looking straight up its axis
uniform float uK;        // dome to tunnel scale (1:1 at the centre of the screen)
uniform float uSeam;     // panel seam half width, world units
uniform float uShade;    // panel shading
uniform vec3 uKey;       // sheen light, toward the light
uniform float uSheen;
uniform vec4 uLat;       // the web's flow: amplitude, phase; kick pulses: front, strength
uniform vec4 uLat2;      // the previous kick pulse: front, strength
uniform float uGrid;     // the web's own glow where nothing is projected
uniform float uGridT;    // its inks flowing outward
uniform float uInkNow;   // the current ink set position
uniform float uArms;     // swirl arms of the flashes
uniform float uSwirlDir; // which way they wind (changes each section)
uniform float uWind;     // how far a flash winds from a ring into a swirl
uniform float uCross;    // mirror swirl crossing it, in the peaks
uniform float uPhi;      // rings advanced (wrapped)
uniform float uH;        // ring height, log units
uniform float uRim;      // log radius where the rings have shrunk away
uniform float uRimW;     // rim zone width, log units
uniform float uPupil;    // log radius below which rings shrink away
uniform float uSpin;     // ring turn (alternate rings turn the other way)
uniform vec2 uWarp;      // ripple amplitude, phase
uniform float uSwell;    // petal size
uniform float uGlow;
uniform float uDetail;   // hats: finer bands
uniform float uLightPos; // flashes, one per beat
uniform float uLight;
uniform float uLamp;      // the lamp inside: 1 playing, 0 paused (no face lit, no edge glowing)
uniform float uOutside;   // the light from outside when the lamp is out: 1 paused and before the first play
uniform float uHot;      // hot core
uniform float uSat;
uniform float uRich;     // richer colours: 0 the original inks, 1 the dichroic print voicing
uniform float uLitGlass; // fully lit faces as lit glass: 0 flat and pale as they were, 1 pooled light and tinted edges
uniform vec2 uGrad;      // gradients: x how much (0 off), y their spread (wide in calm, tight when it drives)
uniform float uNeon;     // neon contour inside each keyline
uniform float uChev;     // chevron stripes flowing outward (wraps at 2)
uniform float uFlow;     // contour bands rising out of each petal (wraps at 3)
uniform vec4 uRing[64];  // per ring: ink position, design, petals, offset
uniform vec3 uInk[36];

const float TAU = 6.283185307179586;
const float FRONT_FREQ = ${FREQ}.0;
const float BACK_FREQ = ${BACK_FREQ}.0;
const float BACK2_FREQ = ${BACK2_FREQ}.0;
${ICO}

// turn a colour's hue round the grey axis, keeping its brightness (YIQ)
vec3 hueTurn(vec3 c, float a) {
  vec3 y = mat3(0.299, 0.596, 0.211, 0.587, -0.274, -0.523, 0.114, -0.322, 0.312) * c;
  float ca = cos(a);
  float sa = sin(a);
  y.yz = vec2(y.y * ca - y.z * sa, y.y * sa + y.z * ca);
  return max(mat3(1.0, 1.0, 1.0, 0.956, -0.272, -1.106, 0.621, -0.647, 1.703) * y, 0.0);
}

vec3 inkAt(float pos, int j) {
  float s0 = floor(pos);
  float f = pos - s0;
  f = f * f * (3.0 - 2.0 * f);
  int a = int(mod(s0, 8.0));
  int b = int(mod(s0 + 1.0, 8.0));
  return mix(uInk[a * 3 + j], uInk[b * 3 + j], f);
}

float sdUnevenCapsule(vec2 p, float r1, float r2, float h) {
  p.x = abs(p.x);
  float b = (r1 - r2) / h;
  float a = sqrt(max(0.0, 1.0 - b * b));
  float k = dot(p, vec2(-b, a));
  if (k < 0.0) return length(p) - r1;
  if (k > a * h) return length(p - vec2(0.0, h)) - r2;
  return dot(p, vec2(a, b)) - r1;
}

float ndot(vec2 a, vec2 b) { return a.x * b.x - a.y * b.y; }
float sdRhombus(vec2 p, vec2 b) {
  p = abs(p);
  float h = clamp(ndot(b - 2.0 * p, b) / dot(b, b), -1.0, 1.0);
  float d = length(p - 0.5 * b * vec2(1.0 - h, 1.0 + h));
  return d * sign(p.x * b.y + p.y * b.x - b.x * b.y);
}

// hexagon with flat sides at y = +-r (r is the apothem)
float sdHexagon(vec2 p, float r) {
  const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
  p = abs(p);
  p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}

// coverage of the depth range [lo, hi], anti-aliased over one pixel
float span(float e, float lo, float hi, float px) {
  return clamp((e - lo) / px + 0.5, 0.0, 1.0) * clamp((hi - e) / px + 0.5, 0.0, 1.0);
}

// petal outline, cell units: x in [-a, a], y in [-1, 1] for its own ring, tips reach y = 1.6
float silhouette(int shape, vec2 c, float w) {
  if (shape == 1) { // arch: a tall rounded tab
    float r = 0.9 * w;
    float y1 = -0.92 + r;
    float y2 = max(y1 + 0.001, 1.5 - r);
    return sdUnevenCapsule(c - vec2(0.0, y1), r, r, y2 - y1);
  }
  if (shape == 2) { // bead: a rounded lozenge
    float rr = 0.55 * w;
    return sdRhombus(c - vec2(0.0, 0.3), vec2(0.92 * w, 1.24) - rr) - rr;
  }
  if (shape == 3) { // cell: a rounded hexagon pointing along the radius, a honeycomb ring by ring
    float R = min(1.3, 1.06 * w);
    float rr = 0.2 * R;
    return sdHexagon((c - vec2(0.0, 0.3)).yx, R * 0.866 - rr) - rr;
  }
  float r1 = 0.9 * w; // lotus: a soft drop with a round tip (never a spike), shorter when slender
  float r2 = 0.46 * r1;
  float y1 = -0.92 + r1;
  float y2 = 1.15 + 0.4 * min(1.0, w) - r2;
  return sdUnevenCapsule(c - vec2(0.0, y1), r1, r2, max(0.001, y2 - y1));
}

// where each shape's jewel sits
float heart(int shape, float w) {
  if (shape == 0) return -0.92 + 0.9 * w;
  if (shape == 1) return 0.29;
  return 0.3;
}

// one ring's shape at this pixel: rgb already weighted by coverage, a = coverage with its keyline
vec4 ringLayer(float k, float y, float th, float s, float pxU, float lightK) {
  vec4 R = uRing[int(mod(k, 64.0))];
  float uc = uRim + uH * (k + 0.5 + uPhi);              // the ring's centre, log radius
  float rim = 1.0 - smoothstep(-uRimW, 0.0, uc - uRim);
  rim *= rim;
  float cellPx = exp(uc) * uUnit * uH;
  float sz = rim * smoothstep(5.0, 16.0, cellPx) * smoothstep(uPupil, uPupil + 0.6, uc) * uSwell;
  if (sz < 0.05) return vec4(0.0);
  float N = R.z;
  float turn = mod(k, 2.0) < 1.0 ? uSpin : -uSpin;       // alternate rings turn against each other
  float q = (th + turn) * N / TAU + R.w;
  float g = q - floor(q) - 0.5;
  float a = (TAU / N) / uH;
  float w = min(a, 1.2);
  float px = 2.0 * pxU / uH;                             // one device pixel in cell units
  vec2 c = vec2(g * a * 2.0, y);
  int dsg = int(R.y + 0.5);
  int j0 = int(mod(k, 3.0));
  vec3 A = inkAt(R.x, j0);
  vec3 B = inkAt(R.x, (j0 + 1) - ((j0 + 1) / 3) * 3);
  vec3 C = inkAt(R.x, (j0 + 2) - ((j0 + 2) / 3) * 3);
  if (dsg != 6 && mod(floor(q), 2.0) > 0.5) { vec3 t = A; A = B; B = t; } // neighbours alternate
  float kw = max(0.06 * w * sz, 1.1 * px);               // black keyline
  float hot = uHot * (1.0 - smoothstep(-3.6, -1.3, uc));
  vec3 neon = mix(C, vec3(1.0), 0.32) * uNeon * (1.0 + lightK * 1.2);
  vec3 col;
  float alpha;

  if (dsg == 6) {
    // braid: two ribbons weaving over and under, a centre stripe in the third ink
    float ph = 3.14159265 / a;
    float amp = 0.5 * sz;
    float hw = 0.2 * sz;
    c.y += (1.0 - sz) * 0.75;                             // a shrinking braid sinks toward the last ring
    float y1 = amp * cos(ph * c.x);
    float sl = amp * ph * sin(ph * c.x);
    float nrm = inversesqrt(1.0 + sl * sl);
    float d1 = abs(c.y - y1) * nrm - hw;
    float d2 = abs(c.y + y1) * nrm - hw;
    bool firstTop = c.x < 0.0;
    float dTop = firstTop ? d1 : d2;
    float dLow = firstTop ? d2 : d1;
    vec3 inkTop = firstTop ? A : B;
    vec3 inkLow = firstTop ? B : A;
    float lod = smoothstep(1.5, 3.5, hw * 0.35 / px);
    float sw = hw * 0.32;
    float nw = max(0.09 * hw, 0.9 * px);
    // lower ribbon
    float eL = -dLow;
    float covL = clamp(eL / px + 0.5, 0.0, 1.0);
    vec3 lowCol = inkLow * covL;
    lowCol = mix(lowCol, neon * span(eL, 0.0, nw, px) + inkLow * span(eL, nw * 1.8, hw - sw - kw * 0.6, px) + C * clamp((eL - hw + sw) / px + 0.5, 0.0, 1.0), lod);
    // upper ribbon with a keyline around it
    float eT = -dTop;
    float covT = clamp(eT / px + 0.5, 0.0, 1.0);
    vec3 topCol = inkTop * covT;
    topCol = mix(topCol, neon * span(eT, 0.0, nw, px) + inkTop * span(eT, nw * 1.8, hw - sw - kw * 0.6, px) + C * clamp((eT - hw + sw) / px + 0.5, 0.0, 1.0), lod);
    float aT = clamp((kw - dTop) / px + 0.5, 0.0, 1.0);
    col = lowCol * (1.0 - aT) + topCol;
    alpha = max(clamp((kw - dLow) / px + 0.5, 0.0, 1.0), aT);
    float edge = span(eT, 0.0, max(1.4 * px, 0.05 * sz), px) + span(eL, 0.0, max(1.4 * px, 0.05 * sz), px) * (1.0 - aT);
    col += (vec3(0.55) + inkTop * 0.45) * edge * lightK;
    float shade = 0.84 + 0.3 * clamp(max(eT, eL) / hw, 0.0, 1.0);
    col *= shade * (1.0 + lightK * 0.6);
  } else {
    int shape = dsg == 7 ? 3 : dsg - (dsg / 3) * 3;
    bool chevron = dsg >= 3 && dsg <= 5;
    vec2 pc = vec2(0.0, -0.7);                            // petals shrink toward their base, under the last ring
    float d = silhouette(shape, (c - pc) / sz + pc, w) * sz;
    float e = -d;
    float cover = clamp(e / px + 0.5, 0.0, 1.0);
    alpha = clamp((kw - d) / px + 0.5, 0.0, 1.0);
    if (alpha <= 0.0) return vec4(0.0);
    // from the edge in: a neon line, a black hairline, the outer band, then the inner pattern
    float nw = max(0.045 * w * sz, 0.9 * px);
    float e0 = nw + max(0.55 * kw, 0.8 * px);
    float t1 = e0 + 0.12 * w * sz;
    float lod = smoothstep(1.5, 3.5, (t1 - e0) / px);
    float inner = clamp((e - t1 - kw) / px + 0.5, 0.0, 1.0);
    vec3 banded;
    if (chevron) {
      // chevrons pointing outward, rounded at the tip, two inks in turn, flowing out with the beat
      float period = 0.36 * w * sz;
      float xr = sqrt(c.x * c.x + 0.02 * w * w);
      float v = (c.y - xr * 0.85) / period - uChev;
      float fv = v - floor(v);
      float pxv = px * 1.31 / period;
      float kv = kw * 1.31 / period;
      vec3 stripe = mod(floor(v), 2.0) < 1.0 ? B : C;
      banded = stripe * span(fv, kv, 1.0, pxv) * inner;
    } else {
      // nested contour bands in the three inks, keylined, rising out of the petal's heart with the
      // beat; finer when the hats are busy, merged into one ink where they would be under 4 px
      float period = (0.13 - 0.045 * uDetail) * w * sz;
      float v = (e - t1 - kw) / period + uFlow;
      float fv = v - floor(v);
      float iv = mod(floor(v), 3.0);
      vec3 ring = iv < 1.0 ? B : iv < 2.0 ? C : A;
      float pxv = px / period;
      float kv = kw / period;
      float fine = smoothstep(3.0, 6.0, period / px);
      banded = mix(B, ring * span(fv, kv, 1.0, pxv), fine) * inner;
      // a keylined jewel at the heart in the brightest ink
      float js = 0.3 * min(w, 1.0) * sz;
      vec2 jc = pc + (vec2(0.0, heart(shape, w)) - pc) * sz;
      float dj = sdRhombus(c - jc, vec2(0.62, 1.0) * js) ;
      float jl = smoothstep(2.0, 4.5, js / px);
      float jk = clamp((kw * 0.8 - dj) / px + 0.5, 0.0, 1.0) * jl;
      float jf = clamp(-dj / px + 0.5, 0.0, 1.0) * jl;
      banded = banded * (1.0 - jk) + mix(C, vec3(1.0), 0.18) * jf * (0.85 + 0.3 * clamp(-dj / js * 2.0, 0.0, 1.0));
    }
    banded += neon * span(e, 0.0, nw, px) + A * span(e, e0, t1, px);
    col = mix(A * cover, banded, lod);
    float shade = 0.8 + 0.38 * clamp(e / (0.7 * w * sz), 0.0, 1.0); // lit from within
    float edge = span(e, 0.0, max(1.4 * px, 0.045 * w * sz), px);
    col = col * shade * (1.0 + lightK * 0.6) + (vec3(0.55) + A * 0.45) * edge * lightK;
  }
  col = mix(col, col * 0.55 + vec3(0.45) * alpha, hot * 0.55);
  return vec4(col, alpha);
}

// the panel a direction from the sphere's centre passes through: its corners (on the sphere), where
// in it the direction falls (barycentric) and an id for it
void panel(vec3 s, float FREQ, out vec3 A, out vec3 B, out vec3 C, out vec3 bary, out vec3 pid) {
  int bestV = 0;
  float vd = -2.0;
  for (int i = 0; i < 12; i++) {
    float d = dot(s, IV[i]);
    if (d > vd) { vd = d; bestV = i; }
  }
  int best = 0;
  float bd = -2.0;
  for (int k = 0; k < 5; k++) {
    int i = VF[bestV * 5 + k];
    float d = dot(s, IN[i]);
    if (d > bd) { bd = d; best = i; }
  }
  ivec3 f = IF[best];
  vec3 a = IV[f.x];
  vec3 e0 = IV[f.y] - a;
  vec3 e1 = IV[f.z] - a;
  vec3 n = IN[best];
  vec3 e2 = s * (dot(a, n) / dot(s, n)) - a;            // on the face's plane
  float d00 = dot(e0, e0), d01 = dot(e0, e1), d11 = dot(e1, e1), d20 = dot(e2, e0), d21 = dot(e2, e1);
  float den = d00 * d11 - d01 * d01;
  vec2 q = vec2(d11 * d20 - d01 * d21, d00 * d21 - d01 * d20) / den * FREQ;
  vec2 i0 = clamp(floor(q), 0.0, FREQ - 1.0);
  vec2 fr = q - i0;
  bool up = fr.x + fr.y < 1.0 || i0.x + i0.y > FREQ - 2.0;
  vec2 c0 = up ? i0 : i0 + 1.0;
  vec2 c1 = i0 + vec2(1.0, 0.0);
  vec2 c2 = i0 + vec2(0.0, 1.0);
  A = normalize(a + (e0 * c0.x + e1 * c0.y) / FREQ);
  B = normalize(a + (e0 * c1.x + e1 * c1.y) / FREQ);
  C = normalize(a + (e0 * c2.x + e1 * c2.y) / FREQ);
  bary = max(vec3(0.0), up ? vec3(1.0 - fr.x - fr.y, fr.x, fr.y) : vec3(fr.x + fr.y - 1.0, 1.0 - fr.y, 1.0 - fr.x));
  bary /= bary.x + bary.y + bary.z;
  pid = vec3(float(best), c0);
}

// distance from a point on the sphere to the great circle through a and b (a panel's edge)
float edgeDist(vec3 p, vec3 a, vec3 b) {
  return abs(dot(p, normalize(cross(a, b))));
}

// the web flows: waves travel out from the zenith, so its lines snake side to side and breathe in
// and out (five-fold, never leaning one way), and each kick sends a pulse running out through it
vec3 flowWeb(vec3 p) {
  vec3 s = normalize(p);
  float al = acos(clamp(s.z, -1.0, 1.0));
  float ph = atan(s.y, s.x);
  float A = uLat.x;
  float T = uLat.y;
  ph += A * sin(al * 7.0 - T) * (0.65 + 0.35 * sin(al * 3.0 + T * 0.37)) * smoothstep(0.05, 0.45, al);
  float calm = smoothstep(0.05, 0.45, al);                // the zenith stays clean
  al += A * 0.7 * sin(ph * 5.0) * sin(al * 11.0 - T * 1.3) * calm;
  float d1 = (al - uLat.z) / 0.15;
  float d2 = (al - uLat2.x) / 0.15;
  al += (uLat.w * exp(-d1 * d1) + uLat2.y * exp(-d2 * d2)) * calm;
  al = max(al, 0.0);
  return vec3(sin(al) * cos(ph), sin(al) * sin(ph), cos(al));
}


// the flashes: one a beat, each born as a ring at the centre and travelling out. The front is fluid
// and amorphous: slow low-frequency sines of angle and time warp the ring. With swirls on, and only
// with a strong lead in the peaks, the ring winds into arms that curve and wobble with radius and time
float flash(float s, float u, float th) {
  float ph = uFluid.y;
  float wob = uFluid.x * (0.55 * sin(2.0 * th + ph + s * 0.35) + 0.3 * sin(3.0 * th - ph * 0.7 + s * 0.55) + 0.2 * sin(th + s * 0.8 - ph * 0.4));
  float x = TAU * (s * 0.5 - uLightPos) + wob;
  float ring = pow(max(0.0, cos(x)), uRay.x);
  float wind = smoothstep(uRim - 3.4, uRim - 0.5, u) * uWind;
  if (wind < 0.001) return uLight * ring;
  float bend = 0.65 * sin(s * 1.05 - ph) + 0.3 * sin(s * 2.2 + ph * 0.55);
  float sway = 0.4 * sin(2.0 * th + s * 0.7 - ph);
  float a1 = pow(max(0.0, cos(x + uArms * (th + uRay.z + bend + sway) * uSwirlDir)), uRay.y);
  float a2 = pow(max(0.0, cos(x - uArms * (th - uRay.z - bend - sway) * uSwirlDir)), uRay.y);
  return uLight * mix(ring, mix(a1, max(a1, a2), uCross), wind);
}

// the web's inks, flowing outward along it in turn
vec3 webInk(float x) {
  float c0 = 0.5 + 0.5 * cos(x);
  float c1 = 0.5 + 0.5 * cos(x - TAU / 3.0);
  float c2 = 0.5 + 0.5 * cos(x - 2.0 * TAU / 3.0);
  float w0 = c0 * c0; w0 *= w0; w0 *= w0; w0 *= c0 * c0;
  float w1 = c1 * c1; w1 *= w1; w1 *= w1; w1 *= c1 * c1;
  float w2 = c2 * c2; w2 *= w2; w2 *= w2; w2 *= c2 * c2;
  return (inkAt(uInkNow, 0) * w0 + inkAt(uInkNow, 1) * w1 + inkAt(uInkNow, 2) * w2) / (w0 + w1 + w2);
}

// one of the three inks of the ring k a tile sits on
vec3 tileInk(float k, int j) {
  return inkAt(uRing[int(mod(k, 64.0))].x, j);
}

// inset depth of a tile whose corners are cut by tau (0 triangle, 1/3 hexagon): 0 at its outline,
// 1 at its centre, so every design inside follows the shape
float shapeE(vec3 b, float tau) {
  return min(3.0 * min(b.x, min(b.y, b.z)), (1.0 - tau - max(b.x, max(b.y, b.z))) / (2.0 / 3.0 - tau));
}

float hash3(vec3 p) {
  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}

// the spectrum at r (0 sub, 1 air)
float specAt(float r) {
  float x = clamp(r, 0.0, 1.0) * 23.0;
  int i = min(22, int(x));
  return mix(uSpec[i], uSpec[i + 1], x - float(i));
}

// where a point of the dome lands on screen for the resting camera (units of half the shorter side)
vec2 restProj(vec3 p) {
  return p.xy / max(p.z + ${CAM}, 0.05) * uFocal;
}


// how the barycentrics of a point in the triangle ABC change when it moves by v (along the surface)
vec3 baryShift(vec3 v, vec3 A, vec3 B, vec3 C) {
  vec3 e0 = B - A;
  vec3 e1 = C - A;
  float d00 = dot(e0, e0), d01 = dot(e0, e1), d11 = dot(e1, e1);
  float v0 = dot(v, e0), v1 = dot(v, e1);
  float den = d00 * d11 - d01 * d01;
  float y = (d11 * v0 - d01 * v1) / den;
  float z = (d00 * v1 - d01 * v0) / den;
  return vec3(-y - z, y, z);
}

// a faceted relief over a tile: it rises from the outline to an apex at barycentric P. For the point b:
// which face (0-2, the face on the edge opposite that corner), how high (0 at the outline, 1 at the
// apex) and how far to the nearest ridge (tile inset units)
vec3 facet(vec3 b, vec3 P) {
  vec3 r = b / P;
  float m1 = min(r.x, min(r.y, r.z));
  float fi = r.x <= m1 ? 0.0 : r.y <= m1 ? 1.0 : 2.0;
  float m2 = fi < 0.5 ? min(r.y, r.z) : fi < 1.5 ? min(r.x, r.z) : min(r.x, r.y);
  float Pi = fi < 0.5 ? P.x : fi < 1.5 ? P.y : P.z;
  return vec3(fi, m1, (m2 - m1) * 3.0 * Pi);
}

// how bright a facet is: it tilts toward its edge (out) with this slope, up (dn < 0) or down
float facetLight(float slope, float towardLight, float Lz) {
  return (slope * towardLight + Lz) / (Lz * sqrt(1.0 + slope * slope));
}

// one height over the whole dome: a crown, three broad lobes and a slow swell. Neighbours sample
// nearly the same value, so the cells read as one larger object rather than separate pyramids
float formHeight(vec3 p) {
  float al = acos(clamp(p.z, -1.0, 1.0));
  float ph = atan(p.y, p.x);
  float crown = pow(max(p.z, 0.0), 1.15);
  // lobes that morph from one count to the next (whole numbers, so the form closes round the dome);
  // they only sway, never spin
  float lobeA = cos(uShape.x * ph + uForm.x);
  float lobeB = cos(uShape.y * ph - uForm.x);
  float lobes = 0.5 + 0.5 * mix(lobeA, lobeB, uShape.z) * (0.55 + 0.45 * sin(al * 1.7));
  // rings of high ground travelling out from the middle; every kick pushes them a step further
  float rings = 0.5 + 0.5 * sin(al * 6.0 - uForm.y);
  float h = 0.2 * crown + 0.4 * lobes + 0.4 * rings;
  return clamp((h - 0.2) / 0.64, 0.0, 1.0);
}

void main() {
  // V2: the point of the dome comes from the mesh and the camera moves freely inside it; the tunnel's
  // rings and angles are laid out as Portal's resting camera sees them, so the design is Portal's own
  vec3 Hs = normalize(vHs);
  vec3 cam = uEye;
  float t = length(Hs - cam);
  vec2 sp = restProj(Hs);
  float rho = length(sp);
  float th = atan(sp.y, sp.x);
  // the tunnel on the dome: stereographic from the nadir, which keeps every shape true
  float rS = uK * length(Hs.xy) / (1.0 + Hs.z);
  float uS = log(max(rS, 1e-6));
  float duS = length(vec2(dFdx(uS), dFdy(uS)));
  float pxU = max(duS, 1.0 / max(rho * uUnit, 1e-3));    // log units per device pixel
  float u = uS;
  float s = (u - uRim) / uH - uPhi;
  float light = flash(s, u, th);                          // the flashes at this pixel

  // the web
  vec3 sw = flowWeb(Hs);
  vec3 Pa, Pb, Pc, l, pid;
  panel(sw, FRONT_FREQ, Pa, Pb, Pc, l, pid);
  vec3 n = normalize(cross(Pb - Pa, Pc - Pa));
  n *= sign(dot(n, Pa));
  // the projector sits with the viewer: panels facing it are lit full, oblique ones less, the far
  // end a little dimmer; a slow light gives each panel its own sheen
  vec3 toCam = normalize(cam - Hs);
  float lam = max(0.0, dot(-n, toCam));
  float key = dot(-n, uKey);
  float shade = mix(1.0, (0.6 + 0.4 * lam) * (0.93 + 0.14 * key) * pow(1.5 / t, 0.3), uShade);
  float ed = min(min(edgeDist(sw, Pa, Pb), edgeDist(sw, Pb, Pc)), edgeDist(sw, Pc, Pa));
  float foot = max(max(length(dFdx(Hs)), length(dFdy(Hs))), 1e-5); // V2: one pixel on the dome
  float hw = max(uSeam, 0.5 * foot);
  float seam = clamp((ed - hw) / foot + 0.5, 0.0, 1.0);
  float web = 1.0 - seam;
  float webX = acos(clamp(sw.z, -1.0, 1.0)) * 7.0 - uGridT;
  float e = 3.0 * min(l.x, min(l.y, l.z));               // 0 at a panel's edge, 1 at its centre
  float pxE = max(length(vec2(dFdx(e), dFdy(e))), 1e-4);


  vec3 col = vec3(0.0);
  float cover = 0.0;
  float tileS = 0.0;                                      // the tile's size in its panel (for its shadow)
  if (uMode < 0.5) {
    // ---- tiles: each panel of the web carries a triangle that meets its neighbours edge to edge
    vec3 cD = normalize(Pa + Pb + Pc);
    float ac = acos(clamp(cD.z, -1.0, 1.0));
    float uc = log(max(uK * length(cD.xy) / (1.0 + cD.z), 1e-6));
    float sc = (uc - uRim) / uH - uPhi;                   // the tunnel's rings flow out across the tiles
    float kc = floor(sc);
    float fc = sc - kc;
    float hsh = hash3(pid);
    // every panel keeps a hollow neon triangle filled with tinted glass; where the music reaches (the
    // lit zone, its edge ragged tile by tile) a design grows out from each tile's centre until it fills
    // it. A kick pulse swells the tiles it runs through; a new set of designs opens out from the
    // zenith, each tile swapping at nothing
    float bandP = specAt(ac / 1.3 + (hsh - 0.5) * 0.2);   // each tile listens to its band: bass at the centre, air at the edges
    // the lit zone: ragged tile by tile, and beyond it any tile whose band is loud lights up too, so
    // designs bloom out to the corners with the music
    float rimF = 1.0 - smoothstep(-uRimW, 0.0, uc + (hsh - 0.5) * 0.3 - uRim);
    float open = uOpen;
    float q1 = (ac - uLat.z) / 0.2;
    float q2 = (ac - uLat2.x) / 0.2;
    float pulse = (uLat.w * exp(-q1 * q1) + uLat2.y * exp(-q2 * q2)) * uTilePulse;
    // big tiles (on screen, for the resting camera, so a kick never re-splits one) split into four,
    // and again, the harder the music plays: each shrinks to nothing and comes back as four
    float tileU = length(restProj(Pa) - restProj(cD));
    float lvR = uSplit + log2(max(tileU, 1e-4) / 0.15) + (hsh - 0.5) * 0.7 + bandP * 0.25;
    int lvl = int(clamp(floor(lvR), 0.0, 1.0));
    float swap = smoothstep(0.0, 0.05, abs(lvR - clamp(floor(lvR + 0.5), 1.0, 3.0)));
    float freqP = clamp(ac / 1.3 + (hsh - 0.5) * 0.2, 0.0, 1.0);
    float gallopC = smoothstep(0.18, 0.26, freqP) * (1.0 - smoothstep(0.34, 0.42, freqP));
    float padC = smoothstep(0.40, 0.48, freqP) * (1.0 - smoothstep(0.54, 0.60, freqP));
    // the cells sit in a thin black leading, like stained glass, so the sculpted field reads as one
    // object drawn in ink on black. Beyond the music's reach they shrink away into their centres
    float litZone = smoothstep(0.0, 0.32, rimF);
    float S = (1.0 - 0.7 * pxE) * litZone * (2.0 - litZone);   // a hairline of black between cells, at any size
    float pxS = pxE / max(S, 1e-3);
    // a pixel in the black leading (or where a cell has shrunk away) is black: skip the shading
    if (S > 0.03 && (e - (1.0 - S)) / S > -pxS) {
      tileS = S;
      float pxC = pxE / S;                                // one pixel in tile units
      float ec = (e - (1.0 - S)) / S;                     // 0 at the tile's edge, 1 at its centre
      vec3 lc = (l - 1.0 / 3.0) / S + 1.0 / 3.0;          // where in the tile
      float alphaP = clamp(ec / pxC + 0.5, 0.0, 1.0);
      vec3 Q0 = Pa;
      vec3 Q1 = Pb;
      vec3 Q2 = Pc;
      float hc = hsh;
      for (int i = 0; i < 3; i++) {
        if (i >= lvl) break;
        vec3 m01 = 0.5 * (Q0 + Q1);
        vec3 m12 = 0.5 * (Q1 + Q2);
        vec3 m02 = 0.5 * (Q0 + Q2);
        float ci;
        if (lc.x > 0.5) { ci = 0.0; lc = vec3(2.0 * lc.x - 1.0, 2.0 * lc.y, 2.0 * lc.z); Q1 = m01; Q2 = m02; }
        else if (lc.y > 0.5) { ci = 1.0; lc = vec3(2.0 * lc.x, 2.0 * lc.y - 1.0, 2.0 * lc.z); Q0 = m01; Q2 = m12; }
        else if (lc.z > 0.5) { ci = 2.0; lc = vec3(2.0 * lc.x, 2.0 * lc.y, 2.0 * lc.z - 1.0); Q0 = m02; Q1 = m12; }
        else { ci = 3.0; lc = 1.0 - 2.0 * lc; Q0 = m12; Q1 = m02; Q2 = m01; }
        pxC *= 2.0;
        hc = fract(sin(hc * 91.7 + ci * 17.3 + float(i) * 7.1) * 43758.5453);
      }
      float freq = clamp(ac / 1.3 + (hc - 0.5) * 0.3, 0.0, 1.0);
      float bandV = specAt(freq);
      float alpha = alphaP;
      float pxT = 2.0 / max(tileU * uUnit * S, 1.0) * exp2(float(lvl));   // a pixel in tile units, steady across the tile
      if (lvl > 0) {
        // split pieces sit in a finer leading of their own
        float SC = 1.0 - 0.7 * pxC;
        ec = (3.0 * min(lc.x, min(lc.y, lc.z)) - (1.0 - SC)) / SC;
        lc = (lc - 1.0 / 3.0) / SC + 1.0 / 3.0;
        pxC /= SC;
        alpha *= clamp(ec / pxC + 0.5, 0.0, 1.0);
      }
      float kw = max(0.004, 0.72 * pxC);
      // one hue per tile: the ring passing it, turning into the next as it arrives. Neighbours share
      // that hue; the facets differ in lightness. A slow field only nudges the lightness, never the hue
      // inks come from the current set, not the ring under the cell, so colour travels in patches
      // rather than closing into rings around the centre
      vec3 ink0 = inkAt(uInkNow, 0);
      vec3 ink1 = inkAt(uInkNow, 1);
      vec3 ink2 = inkAt(uInkNow, 2);
      float phC = atan(cD.y, cD.x);
      float drift = fract(hc * 0.3 + phC * 0.42 + uHueMix * 0.18 + bandV * 0.34 + freq * 0.38);
      float tA = mix(0.34, 0.56, uRich);                  // richer: mostly the body ink, some deep, a few pale accents
      float tB = mix(0.67, 0.87, uRich);
      vec3 A = drift < tA ? ink0 : drift < tB ? ink1 : ink2;
      vec3 B = drift < tA ? ink1 : drift < tB ? ink2 : ink0;
      if (uGrad.x > 0.0) {
        // gradients: the inks run into one another across the dome instead of switching tile by
        // tile, over a spread that changes from place to place and with the music: wide and soft when
        // it is calm, tight, almost stained glass, when it drives
        float spF = max(0.006, uGrad.y * mix(0.35, 1.7, 0.5 + 0.5 * sin(phC * 2.0 + ac * 2.3 - uHueMix * 0.7)));
        vec3 S = mix(ink2, ink0, smoothstep(-spF, spF, drift));
        S = mix(S, ink1, smoothstep(tA - spF, tA + spF, drift));
        S = mix(S, ink2, smoothstep(tB - spF, tB + spF, drift));
        S = mix(S, ink0, smoothstep(1.0 - spF, 1.0 + spF, drift));
        A = mix(A, S, uGrad.x);
      }
      float hm = 0.5 + 0.5 * sin(phC * 3.0 - uHueMix * 1.5 + ac * 1.4 + hc * 4.0);
      A = mix(A, B, 0.1 + 0.24 * hm);
      float presC = smoothstep(0.64, 0.72, freq) * (1.0 - smoothstep(0.78, 0.84, freq));
      A *= 0.94 + 0.16 * hm + presC * bandV * 0.18;
      vec3 C = mix(A, vec3(1.0), 0.34);                    // the same hue, lighter: the lit face
      float lightC = flash(sc, uc, atan(cD.y, cD.x));     // flashes light whole tiles
      // the lamp orbits: each cell takes the direction from itself to the lamp, so the lit side of
      // the web travels and neighbouring cells catch the light at different angles
      vec3 cT = (Q0 + Q1 + Q2) / 3.0;
      vec3 nT = normalize(cT);
      vec3 sunD = normalize(uSun - cT);
      vec3 Lt = sunD - nT * dot(sunD, nT);
      vec3 litE = vec3(dot(normalize(0.5 * (Q1 + Q2) - Q0), Lt), dot(normalize(0.5 * (Q0 + Q2) - Q1), Lt), dot(normalize(0.5 * (Q0 + Q1) - Q2), Lt));
      float lampNear = smoothstep(1.35, 0.15, length(uSun.xy - cT.xy));
      float midC = smoothstep(0.48, 0.56, freq) * (1.0 - smoothstep(0.62, 0.70, freq));
      lampNear = max(lampNear, midC * bandV * 0.7);
      float nw = 1.0 * pxC;                               // the neon contour: one pixel
      float ng = nw;                                      // the face begins right inside it
      float inner = clamp((ec - ng) / pxC + 0.5, 0.0, 1.0);
      // the fill is a pyramid: three flat faces, the one toward the light bright, the one away in
      // shade, a black ridge between them. Height comes from one field over the dome, and every apex
      // leans the same world way, so neighbouring cells build one larger object
      float Lz = max(0.22, -dot(sunD, nT));
      float subC = 1.0 - smoothstep(0.05, 0.16, freq);
      float leadC = smoothstep(0.56, 0.64, freq) * (1.0 - smoothstep(0.70, 0.78, freq));
      // one crown over the dome: cells near the zenith stand tall, neighbours share that height,
      // and the rim settles, so the filled cells read as one larger object
      float crown = pow(max(cT.z, 0.0), 0.72);
      float Hform = mix(crown, formHeight(cT), 0.78);
      vec3 t1 = normalize(cross(nT, abs(nT.z) < 0.92 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0)));
      vec3 t2 = cross(nT, t1);
      float Hx = mix(pow(max(normalize(cT + t1 * 0.07).z, 0.0), 0.72), formHeight(normalize(cT + t1 * 0.07)), 0.78);
      float Hy = mix(pow(max(normalize(cT + t2 * 0.07).z, 0.0), 0.72), formHeight(normalize(cT + t2 * 0.07)), 0.78);
      vec3 uphill = (t1 * (Hx - Hform) + t2 * (Hy - Hform)) * 2.4;
      float H = clamp(Hform * 0.7 + bandV * 0.3, 0.0, 1.0);
      // tall regions of the shared form stand up; low regions settle, and a loud band lifts its own cells
      float relief = uRelief * (0.18 + 2.55 * mix(0.12, H, uForm.z) + 0.95 * bandV + 0.32 * subC * bandV + 0.28 * pulse);
      // the apex travels: the lead turns it, and each cell's band pushes it further, so the ridges
      // inside the triangle keep moving instead of holding one pose
      float turn = uApex.y + bandV * 1.6;
      vec3 leanW = vec3(cos(turn), sin(turn), 0.0);
      vec3 lean = leanW - nT * dot(leanW, nT);
      float leanL = length(lean);
      lean = leanL > 1e-4 ? lean / leanL : Lt;
      float upL = length(uphill);
      if (upL > 1e-4) lean = normalize(mix(lean, -uphill / upL, 0.4));
      vec3 pull = vec3(dot(Q0 - cT, lean), dot(Q1 - cT, lean), dot(Q2 - cT, lean));
      float apexOff = 0.12 + uApex.x * 0.45 + bandV * 0.3 + leadC * bandV * 0.12;
      float pullM = max(max(abs(pull.x), abs(pull.y)), abs(pull.z)) + 1e-4;
      vec3 P = vec3(1.0 / 3.0) + apexOff * pull / pullM;
      P = max(P, vec3(0.2));
      P /= P.x + P.y + P.z;
      vec3 f = facet(lc, P);
      int fi = int(f.x);
      float Pi = fi == 0 ? P.x : fi == 1 ? P.y : P.z;
      float slope = (0.7 + relief * 1.55) / (3.0 * Pi);
      float sunk = H < 0.16 ? -1.0 : 1.0;                 // the valleys of the form sink into wells
      float raw = facetLight(slope, sunk * litE[fi], Lz);
      // its high ground is cut flat: a plateau that fills more of the cell the louder the cell's own
      // band plays (a third of it when quiet, three quarters on a hit), and widens smoothly as the
      // ground rises, so a cell never pops from pointed to flat
      float bigC = smoothstep(0.14, 0.42, tileU * exp2(-float(lvl)));   // 0 for the small middle cells, 1 for the big outer ones
      float top = mix(1.02, 0.44 - 0.32 * bandV, smoothstep(0.42, 0.72, H));
      top = mix(top, 1.02, 0.55 * bigC);                  // big cells keep a smaller flat top
      if (f.y > top) raw = 1.0;
      float largeLit = clamp(0.82 + 3.6 * dot(-uphill, Lt) * uForm.z, 0.62, 1.28);
      // three readable planes: shade, body, lit. The dark face stays a face, never a hole
      float plane = clamp((raw - 0.32) / 0.9, 0.0, 1.0);
      plane = plane * plane * (3.0 - 2.0 * plane);
      plane *= mix(0.75, 1.0, uLamp); // lamp out: the faces shade by the outside key, matte and subdued
      if (uGrad.x > 0.0) {
        // and inside each cell the ink runs into the next one along the cell's own angle: some cells
        // blend softly, some split almost crisp, and a loud band tightens its own
        vec3 pG = lc.x * Q0 + lc.y * Q1 + lc.z * Q2 - cT;
        float hG = fract(sin(dot(cT.xy, vec2(41.3, 289.1)) + cT.z * 17.7) * 43758.547);
        float aG = hG * 6.2832 + uHueMix * 0.3;
        float sG = dot(pG.xy, vec2(cos(aG), sin(aG))) / max(length(Q0 - cT), 1e-4);
        float spC = mix(0.06, 1.1, fract(hG * 7.31)) * mix(1.2, 0.45, bandV);
        float oG = 0.4 * sin(uHueMix * 0.8 + hG * 12.0);
        A = mix(A, mix(A, B, 0.8 * smoothstep(-spC, spC, sG - oG)), uGrad.x);
      }
      vec3 shadeCol = mix(ink1, A, 0.3) * 0.12;           // the face away from the lamp: a dark tone of the ink, never a hole
      vec3 midCol = mix(A, ink1, 0.2) * 0.6;              // the middle face turns toward the cool ink rather than greying
      vec3 litCol = A * 1.3;                              // the lit face: the same ink, bright, not washed
      if (uRich > 0.0) {
        // richer: like dichroic glass, each face shows a neighbouring hue as it turns to the lamp. The
        // shade cools and quietens, the body keeps most of its colour, the lit face turns and fills.
        // Each face sits lower than before, inside what the screen can show, so it keeps its full colour
        // instead of washing to pastel; only the glossy highlights go past it to white
        vec3 sR = hueTurn(mix(ink1, A, 0.25), -0.5) * 0.15;
        vec3 mR = mix(vec3(dot(midCol, vec3(0.299, 0.587, 0.114))), midCol, 0.86) * 0.9;
        vec3 lR = hueTurn(A, 0.32 + 0.22 * bandV) * 1.08;
        shadeCol = mix(shadeCol, sR, uRich);
        midCol = mix(midCol, hueTurn(mR, -0.14), uRich);
        litCol = mix(litCol, lR, uRich);
      }
      vec3 face = plane < 0.5 ? mix(shadeCol, midCol, plane * 2.0) : mix(midCol, litCol, (plane - 0.5) * 2.0);
      // in a big cell only the upper part of a lit face, toward the ridge, takes the bright ink
      float litMask = smoothstep(0.5 * bigC, 0.5 * bigC + 0.12, f.y);
      if (plane > 0.5) face = mix(midCol, face, litMask);
      if (f.y > top) face = mix(A, C, 0.3) * mix(0.3, 1.0, uLamp);
      face *= mix(0.5, 1.0, uLamp);
      // where this point lies across the cell toward the lamp (-1 the far side, 1 the near side)
      float gR = dot(lc.x * Q0 + lc.y * Q1 + lc.z * Q2 - cT, Lt) / max(length(Q0 - cT), 1e-4);
      if (uRich > 0.0) {
        if (f.y > top) face = mix(face, hueTurn(A, 0.16) * 0.98 * mix(0.3, 1.0, uLamp), uRich);   // the plateau: full ink, not pale
        // and the hue slides across each cell with the lamp, so the colour travels as the light orbits
        face = mix(face, hueTurn(face, 0.3 * clamp(gR, -1.0, 1.0)), uRich);
      }
      float litPool = 1.0;
      if (uLitGlass > 0.0) {
        // fully lit faces as lit glass: the light pools toward the lamp while the far side keeps the
        // full ink, a deeper tint gathers along the edges, and the hue turns a little as it brightens,
        // like a dichroic film. The face stays coloured; only the glossy spot goes on to white
        float litW = f.y > top ? 1.0 : smoothstep(0.55, 0.95, plane) * litMask;
        float toward = smoothstep(-0.85, 0.85, gR);
        float eN = 3.0 * min(lc.x, min(lc.y, lc.z));      // 0 at the cell's edge, 1 at its heart
        float rimG = 1.0 - smoothstep(0.0, 0.42, eN);
        vec3 deep = hueTurn(mix(A, B, 0.3), -0.28) * 0.62;
        vec3 glow = hueTurn(mix(A, ink2, 0.4), 0.38) * 0.92;
        vec3 glassC = mix(deep, glow, toward);
        glassC = mix(glassC, hueTurn(mix(B, ink1, 0.5), -0.15) * 0.56, rimG * rimG * 0.5);
        face = mix(face, glassC, litW * uLitGlass);
        litPool = mix(1.0, smoothstep(0.3, 1.0, toward), uLitGlass);
      }
      float crease = clamp((f.z - kw * 0.45) / pxC + 0.5, 0.0, 1.0);
      float airC = smoothstep(0.82, 0.88, freq) * (1.0 - smoothstep(0.92, 0.96, freq));
      float acidC = smoothstep(0.72, 0.80, freq) * (1.0 - smoothstep(0.86, 0.92, freq));
      float sheenC = smoothstep(0.90, 0.94, freq) * (1.0 - smoothstep(0.97, 0.995, freq));
      float hatC = smoothstep(0.95, 0.985, freq);
      float glint = smoothstep(0.74, 1.0, plane) * uGlint * (0.28 + 1.05 * airC) * (0.42 + 0.72 * bandV);
      float creaseW = kw * (0.45 - 0.12 * hatC * bandV);
      crease = clamp((f.z - creaseW) / pxC + 0.5, 0.0, 1.0);
      // the plateau is one clean face: no ridges cross it, a fine crease runs round its rim
      if (f.y > top) crease = clamp(((f.y - top) * 3.0 * Pi - creaseW) / pxC + 0.5, 0.0, 1.0);
      // the ridge stays a darker face, not a heavy black stroke
      // shine: a facet turned square to the lamp, or a flat top under it, takes a glossy highlight
      // that burns toward white (the final tone lets only these go past the ink)
      float shine = smoothstep(1.12, 1.55, raw) * (0.55 + 0.6 * lampNear);
      if (f.y > top) shine = lampNear * lampNear * 0.85;
      shine *= litMask * (1.0 - 0.4 * bigC) * litPool;     // lit glass: the gloss sits on the side toward the lamp
      vec3 hiInk = mix(A, mix(A, ink2, 0.5), uRich);       // richer: highlights turn pearly toward the pale ink
      vec3 body = (face + mix(hiInk, vec3(1.0), 0.55) * glint * 0.9 + mix(hiInk, vec3(1.0), 0.45) * shine * 1.4) * mix(0.12, 1.0, crease) * inner;
      body *= 1.0 + 0.1 * acidC * bandV + 0.12 * sheenC * bandV;
      vec3 neon = vec3(0.0);                              // set below, once the lamp's edge is known
      float hot = uHot * (1.0 - smoothstep(-3.0, -1.2, uc));
      // light and shadow: raised edges catch the moving light on one side and fall into shade on the
      // other, and the face brightens toward it; louder bands glow brighter
      int ie = lc.x <= lc.y && lc.x <= lc.z ? 0 : lc.y <= lc.z ? 1 : 2;
      float bw = max(0.12, 3.0 * pxC);
      float bev = litE[ie] * (1.0 - smoothstep(ng, ng + bw, ec)) * step(ng, ec);
      vec3 pT = lc.x * Q0 + lc.y * Q1 + lc.z * Q2 - cT;
      float grad = dot(pT, Lt) / max(length(Q0 - cT), 1e-4);
      float lit = max(0.3, 1.0 + uBevel * (bev * 1.4 + grad * 0.35));
      // only the edges facing the lamp glow; the rest of the contour stays black leading
      vec3 edgeInk = mix(C, mix(drift < tB ? ink2 : ink0, vec3(1.0), 0.3), uRich);   // richer: the hairline in another ink of the set
      neon = mix(edgeInk, vec3(1.0), 0.2) * uNeon * uLamp * 1.3 * (0.06 + 1.3 * smoothstep(0.0, 0.8, litE[ie]) + 0.5 * light) * (0.8 + 0.5 * bandV);
      body *= (0.9 + 0.28 * lampNear) * (1.0 + lightC * 0.16) * max(0.66, 1.0 + uBevel * bev * 0.7) * (0.94 + 0.24 * bandV) * largeLit * (0.78 + 0.46 * H);
      // the design grows from the centre, keylined at its edge; outside it the tile is tinted glass.
      // The design is glassy in breakdowns and solid on the kick; the glass shows the deeper webs
      float glassC = smoothstep(0.32, 0.40, freq) * (1.0 - smoothstep(0.48, 0.56, freq));
      float fo = clamp(uGlass + bandV * 0.16 - glassC * bandV * 0.32, 0.22, 1.0);
      // where the music reaches, the pyramids, on black: small in a breakdown, flooding the ceiling at a peak
      float ring = span(ec, 0.0, nw, pxC);
      float opq = alpha;
      vec3 tileCol = body * (0.78 + 0.22 * fo) * 1.45;
      tileCol = mix(tileCol, tileCol * 0.55 + mix(vec3(0.45), mix(ink2, vec3(1.0), 0.45) * 0.5, uLitGlass) * opq, hot * 0.5);
      tileCol *= mix(0.92, 1.08, smoothstep(0.0, 0.4, rimF));
      // which parts are lit follows the music: a quiet band falls into shade and thins, a loud one
      // stays open, and a slow field moves that light across the dome
      float voice = smoothstep(0.08, 0.72, bandV);
      float driftLit = 0.5 + 0.5 * sin(phC * 2.4 + uHueMix * 1.1 + ac * 1.6 + hc * 3.1);
      float voiceLit = mix(0.74, 1.12, voice) * mix(0.88, 1.06, driftLit);
      float op = mix(0.86, 1.0, voice) * mix(0.92, 1.0, driftLit);
      tileCol *= voiceLit;
      tileCol = mix(vec3(0.0), tileCol, op);
      tileCol *= 1.0 + pulse * 0.45;
      tileCol = tileCol * (1.0 - ring) + neon * ring;
      // now and then a wave of light opens out from the zenith and crosses the filled field
      float opening = 1.0 - smoothstep(1.55, 1.9, uFront);
      float flow = opening * (1.0 - smoothstep(0.0, 0.22, abs(ac + (hsh - 0.5) * 0.08 - uFront)));
      tileCol *= 1.0 + flow * 0.38;
      tileCol = mix(tileCol, mix(tileCol, C, 0.4), flow * 0.5);

      col = tileCol * alpha;                              // nothing outside the cell: the black stays black
      cover = opq;
    }
    seam = 1.0;                                           // the black leading between the cells is the seam
  } else {
    // ---- petal rings, as projected before
    float uP = u;
    float thP = th;
    if (uWarp.x > 0.0005) {
      // breakdown ripple: rings breathe in and out, petals sway five-fold, never twisting one way
      uP += uWarp.x * sin(uP * 2.2 - uWarp.y);
      thP += uWarp.x * 0.35 * sin(thP * 5.0) * sin(uP * 1.7 - uWarp.y * 0.8);
    }
    float sP = (uP - uRim) / uH - uPhi;
    float k = floor(sP);
    float f = sP - k;
    vec4 own = ringLayer(k, f * 2.0 - 1.0, thP, sP, pxU, light);
    col = own.rgb;
    cover = own.a;
    if (f < 0.36) {
      vec4 inner = ringLayer(k - 1.0, f * 2.0 + 1.0, thP, sP, pxU, light);   // its petal tips lie over this ring
      col = col * (1.0 - inner.a) + inner.rgb;
      cover = max(cover, inner.a);
    }
  }

  col *= uGlow;
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = max(vec3(0.0), mix(vec3(lum), col, uSat));
  float sheen = uMode < 0.5 ? 0.0 : (1.0 - smoothstep(hw, hw + 2.5 * uSeam + foot, ed)) * uSheen * max(0.0, key);
  // on the cells the web is a black seam; in the leading between them, a fine glowing line that pulses
  // with every kick and that the flashes light as they pass, and the deeper web behind it
  col = col * shade * (1.0 + sheen) * seam;
  if (uMode > 0.5) col += webInk(webX) * (uGrid + light * 1.6) * web * (1.0 - cover);
  float peak = max(col.r, max(col.g, col.b));
  // keep the ink; only the hottest highlights burn toward white, so the shiny parts shine
  if (peak > 1.0) col = mix(col / peak, vec3(1.0), clamp((peak - 1.25) * 0.55, 0.0, 0.8));
  // the lamp out (a pause, and before the first play): nothing glows from inside and every highlight
  // folds down, so the dome is a dark sculpture; a soft raking key from outside picks out each facet by
  // how it faces the light, a low fill keeps the far side readable, a faint sheen where a facet faces it
  col *= mix(0.95 / (1.0 + 1.2 * max(col.r, max(col.g, col.b))), 1.0, uLamp) * (1.0 + 1.1 * uOutside);
  {
    vec3 kOut = normalize(vec3(-0.6, 0.5, -0.62));
    float fk = max(0.0, dot(-n, kOut));
    col += uOutside * cover * vec3(0.42, 0.44, 0.52) * (0.008 + 0.035 * fk * fk); // a faint fill, only on the tiles
  }
  // V2 overhead: no border. The dome's own edge, the cut of the shell, is a fine clean line: the last
  // pixel or two fade out so it never steps or rings
  {
    float ph = acos(clamp(Hs.z, -1.0, 1.0));
    float pxA = max(foot, 1e-5);
    col *= smoothstep(0.0, 1.6 * pxA, ${(Math.PI * BOWL).toFixed(6)} - ph);
  }
  // seen from below its rim, the outside of the shell shows as dark metal; the light is inside
  if (gl_FrontFacing) col *= 0.22;
  outColor = vec4(col, 1.0);
}`;

export function createPortalV2(app) {
  const audio = app.audio.el;
  let gfx = null;
  let alive = true;
  let st = null;
  let world = null;
  const U = {};
  for (const [name, type, size] of SPEC) {
    const n = size ? size * { float: 1, vec2: 2, vec3: 3, vec4: 4 }[type] : 0;
    U[name] = { value: size ? new Float32Array(n) : type === "float" ? 0 : null };
  }
  const cam3 = { sway: 0, swayT: 0, push: 0, roll: 0, look: 0, lift: 0, amp: 1, clock: 0, swoop: 0, swoopHold: 0 };
  threeStage(app).then((stage) => {
    if (!alive || !stage) return;
    st = stage;
    const { THREE } = stage;
    for (const [name, type, size] of SPEC) if (!size && type !== "float") U[name].value = new THREE[{ vec2: "Vector2", vec3: "Vector3", vec4: "Vector4" }[type]]();
    U.uEye = { value: new THREE.Vector3(0, 0, -CAM) };
    U.uRelief3 = { value: 0 };
    // the dome: a cupola, the upper part of the unit sphere down to a little past its equator, its pole on
    // +Z (Portal's axis), hanging over the viewer, who looks up into it from below its rim
    const geo = new THREE.SphereGeometry(1, 360, 120, 0, Math.PI * 2, 0, Math.PI * BOWL);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VS3, fragmentShader: FS3, uniforms: U, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(mesh);
    const camera = new THREE.PerspectiveCamera(90, 1, 0.01, 90);
    camera.up.set(0, 1, 0);
    world = { THREE, scene, camera, mesh, mat, geo, U, cam3, sky: null, skyK: 0, drop: { x: 0, y: 0 } };
    if (window.xylon) window.xylon.portalV2 = world;
    const vec = (name) => U[name].value;
    const shim = {
      uniform1f: (n, v) => (U[n].value = v),
      uniform2f: (n, a, b) => vec(n).set(a, b),
      uniform3f: (n, a, b, c) => vec(n).set(a, b, c),
      uniform4f: (n, a, b, c, d) => vec(n).set(a, b, c, d),
      uniform4fv: (n, arr) => vec(n).set(arr),
      uniform3fv: (n, arr) => vec(n).set(arr),
      uniform1fv: (n, arr) => vec(n).set(arr),
    };
    const names = {};
    for (const [name] of SPEC) names[name] = name;
    gfx = {
      resize() {},
      draw(set) {
        set(shim, names);
        render3d();
      },
      show() {},
    };
    resize3d();
    st.show(true);
  });

  function resize3d() {
    if (!st || !world) return;
    st.size(app.view);
  }

  // the camera inside the dome: Portal's own (on the axis, pushed up on each kick) plus a slow drift
  // off the axis and a lean, so the dome turns around you and its curve and depth read
  function render3d() {
    if (!world) return;
    const { THREE, scene, camera } = world;
    const v = app.view;
    const aspect = v.width / Math.max(1, v.height);
    const shorter = aspect >= 1 ? 1 : 1 / aspect; // half the screen height in units of half the shorter side
    camera.aspect = aspect;
    camera.fov = (2 * Math.atan(shorter / FOCAL) * 180) / Math.PI;
    const live = 1 - Math.min(1, rest);
    // every move of the camera runs on the beat clock (tempo-locked, slowed right down in a pause)
    cam3.swayT = cam3.clock * 0.18;
    const amt = (0.08 + 0.1 * live) * look.motion;
    const ex = Math.sin(cam3.swayT * 1.3) * amt;
    const ey = Math.cos(cam3.swayT * 0.9) * amt * 0.8;
    const ez = -U.uCam.value;
    // the light and shading keep Portal's own eye, inside the dome
    U.uEye.value.set(ex, ey, ez);
    // the camera stands below the rim, off to one side, the side turning slowly round, and looks up at the
    // dome's crown: the near rim passes overhead and the far side opens up deep above you
    const a = (cam3.clock / 32) * Math.PI; // half a turn round the rim a phrase
    const off = 0.26 + 0.06 * Math.sin(cam3.swayT * 0.5);
    camera.position.set(ex + Math.cos(a) * off, ey + Math.sin(a) * off, ez - BELOW - cam3.lift);
    const lx = -Math.cos(a) * 0.12 + Math.sin(cam3.swayT * 0.55) * 0.1 * live * look.motion;
    const ly = -Math.sin(a) * 0.12 + Math.cos(cam3.swayT * 0.42) * 0.08 * live * look.motion;
    camera.up.set(Math.sin(cam3.swayT * 0.3) * 0.25 * live, 1, 0).normalize();
    camera.lookAt(lx, ly, 0.35);
    camera.updateProjectionMatrix();
    // arriving, it hangs off the middle of the view and comes down to it
    camera.projectionMatrix.elements[8] -= world.drop.x;
    camera.projectionMatrix.elements[9] -= world.drop.y;
    U.uUnit.value = Math.min(v.pxW || v.width * v.dpr, v.pxH || v.height * v.dpr) / 2;
    const r = st.renderer;
    r.toneMapping = THREE.NoToneMapping;
    r.shadowMap.enabled = false;
    r.setClearColor(0x000000, 1);
    r.render(scene, camera);
  }
  // the starry sky it comes down from: Relic's own, handed over (or a new one when the mix is joined here).
  // The crystal is added over it, so the stars show between its facets; as it opens the sky goes dark
  function arrivalSky(arriving, p, sec) {
    const { THREE, scene, mat } = world;
    if (arriving && !world.sky) {
      const given = handoff.sky;
      handoff.sky = null;
      world.sky = given || createDeepSky(THREE, st.renderer);
      if (!given) {
        world.sky.next(4711);
        Object.assign(handoff, { shiftX: 0, shiftY: 0, turn: 0, bright: 0.9, clean: LOOKED_UP });
      }
      world.skyAt = { ...handoff };
      world.skyK = 1;
      world.fall = createBud(THREE);
      scene.add(world.sky.mesh, world.fall.mesh);
      mat.transparent = true;
      mat.blending = THREE.CustomBlending;
      mat.blendSrc = mat.blendDst = THREE.OneFactor;
      mat.needsUpdate = true;
    }
    if (!world.sky) return;
    const since = arriveAt ? app.audio.audibleTime() - arriveAt.open : 1e3, on = !!arriveAt && clipProgress(app, "portal-v2", "track") != null;
    world.skyK += ((on ? 1 : 0) - world.skyK) * Math.min(1, sec * 1.1);
    const s = world.skyAt, ease = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    s.shiftY -= sec * 0.0016 * (since < 0 ? 1 : 0.25); // the view still drifts up
    world.sky.update({ sec, travel: sec * 3, shiftX: s.shiftX, shiftY: s.shiftY, turn: s.turn, bright: s.bright * world.skyK, clean: LOOKED_UP + (0.905 - LOOKED_UP) * ease(4, 85, since), gas: 1 - 0.55 * ease(0, 5, since) - 0.41 * ease(5, 60, since) });
    world.fall.update({ p, since, beat: beatLenNow(), aspect: app.view.width / Math.max(1, app.view.height), kick: Math.max(0, Math.min(1, punch)), sec: audio.paused ? 0 : sec, ch: spectrum.values });
    world.mesh.visible = !arriving; // the dome is inside it until it opens
    if (!on && world.skyK < 0.004) endSky();
  }
  function endSky() {
    if (!world || !world.sky) return;
    const { THREE, scene, mat } = world;
    scene.remove(world.sky.mesh, world.fall.mesh);
    world.sky.dispose();
    freeScene(world.fall.mesh);
    world.sky = world.fall = null;
    world.mesh.visible = true;
    mat.transparent = false;
    mat.blending = THREE.NormalBlending;
    mat.needsUpdate = true;
  }
  const flavour = createFlavour({ sat: [0.86, 0.78, 0.58], satDefault: 1 });
  const fl = flavour.cur;
  const look = { glow: 1, pixel: 1, zoom: 1, spin: 1, folds: 0, trail: 1, motion: 1, morph: 1, color: 1, depth: 1 };
  const ring = new Float32Array(RINGS * 4);
  const lv = { kick: 0, bass: 0.5, sub: 0.4, pad: 0.42, mid: 0.4, lead: 0.4, presence: 0.3, air: 0.28, hats: 0.32, leadPitch: 0.5, tension: 0, beatLen: 60 / 145 };
  const sm = { heat: 0.55, kb: 0, bass: 0, sub: 0, gallop: 0, low: 0, pad: 0, mid: 0, lead: 0, pres: 0, acid: 0, air: 0, sheen: 0, hats: 0, pop: 0 };
  const inks = new Float32Array(NSETS * 9);
  const inksRich = new Float32Array(NSETS * 9);
  const rich = 1; // the richer, dichroic voicing of the inks (0 would be the first, poster voicing)
  const grad = 1; // gradients: the inks run into one another across the dome and inside each cell
  let gradSpread = 0.12;
  const litGlass = 1; // fully lit faces as lit glass: pooled light, a turning hue, deeper edges

  let rest = app.rest;
  let wake = 0; // 0 in the pause cluster, 1 once play has opened the field again
  let lightsOut = audio.paused ? 1 : 0; // the pause (and before the first play): the lamp inside is out
  let idleT = 0;
  let phi = 0; // rings advanced since the start (only ever grows)
  let phiTarget = 0;
  let beatPos = 0; // beat clock, snapped to every real kick
  let beatCorr = 0;
  let kickBeats = 0;
  let punch = 0;
  let rim = 0.17; // where the rings shrink away, units of half the shorter side
  let hMul = 1;
  let spinA = 0;
  let spinSign = 1;
  let dome = true;
  const tiles = true; // triangle tiles in the web (the old petal rings are no longer offered)
  // tile designs per ring design: lotus and hex -> nested triangles, arch -> pyramid, bead and braid ->
  // split triangles, chevron petals -> chevrons
  const TILE = [0, 1, 2, 3, 4, 3, 4, 1];
  let seqA = -1; // the design set before the opening front, and after it
  let seqB = -1;
  let front = 9; // polar angle the new set has opened out to
  let opened = 0; // a drop opens the seams a little, then they settle
  let warpAmp = 0;
  let warpT = 0;
  let flood = 0;
  let webT = 0; // the web's wave phase
  let backTurn = 0; // the deeper web's slow turn
  let back2Turn = 0; // the honeycomb's
  let split = -1.2; // how readily big tiles split
  let glass = 0.5; // how solid the designs are, before the kick
  let trunc = 0.12; // tile shape: triangles in the peaks, hexagons in calm
  let sunA = 0; // the moving light's heading
  let swirlRot = 0; // the flash arms' turn, in arm spacings (advances by whole beats)
  let swirlRate = 0.25; // arm spacings a beat: a quarter in calm, a half in grooves, one in the peaks
  let swirls = false; // X: the flashes wind into swirl arms in the peaks (off: fluid rings only)
  let apexA = 0; // the pyramids' apex wanders round with the lead
  let ringT = 0; // the outward rings' phase
  let ringGoal = 0; // where the next kick sends it
  let lobeA = 3; // the form's lobe count, morphing to lobeB
  let lobeB = 3;
  let lobeMix = 1;
  let sunGoal = 0; // the light's next cue
  let apexGoal = 0; // the peaks' next lean
  let wasHold = false; // to catch the moment play resumes
  let fluidT = 0; // the flash fronts' waves
  let hueMixT = 0; // the field of colour flowing across the dome
  const specAvg = new Float32Array(24);
  const specOut = new Float32Array(24);
  let webInkT = 0; // its inks flowing outward
  const pulses = [
    { age: 9, e: 0 },
    { age: 9, e: 0 },
  ]; // the last two kicks running out through the web
  let cross = 0;
  let dropLatched = false;
  let section = -1;
  let born = null; // lowest ring id that has its design
  let inkPos = 0;
  let inkTarget = 0;
  let inkTrack = -2;
  let seqBase = 0;
  let seqStep = 0;
  let introTrack = -1;
  let arriveAt = null; // the clip's arrival: when it starts, when it opens
  let arriveKey = "";
  let arriveK = 0; // 1 while it arrives, easing out once it has opened

  const sequence = () => SEQUENCES[(seqBase + seqStep) % SEQUENCES.length];
  // 16-24 petals a ring; the Folds slider overrides
  const petals = () => (look.folds ? look.folds * 2 : Math.min(24, Math.max(16, Math.round(fl.folds) * 2 + 4)));

  function assign(k) {
    const i = ((k % RINGS) + RINGS) % RINGS;
    const seq = sequence();
    const n = -k;
    ring[i * 4] = inkPos;
    ring[i * 4 + 1] = seq[((n % seq.length) + seq.length) % seq.length];
    ring[i * 4 + 2] = petals();
    ring[i * 4 + 3] = (n & 1) * 0.5; // alternate rings sit between the petals of the last
  }

  // the track's ink set and design sequence (its colours arrive with the new rings)
  function trackLook(index, instant) {
    const tr = app.tracks.list[index];
    const n = tr && tr.number ? tr.number : index + 1;
    const want = Math.floor(hash01(n, 21) * NSETS);
    if (instant || inkTrack === -2) inkPos = inkTarget = want;
    else {
      let base = Math.ceil(inkTarget - 0.001);
      while (((base % NSETS) + NSETS) % NSETS !== want) base += 1;
      inkTarget = base;
    }
    seqBase = Math.floor(hash01(n, 31) * SEQUENCES.length);
    seqStep = 0;
    spinSign = hash01(n, 32) > 0.5 ? 1 : -1;
    inkTrack = index;
  }

  let beatLenLast = 0.43;
  const beatLenNow = () => beatLenLast;
  function frame(L) {
    beatLenLast = Math.max(0.25, L.beatLen || 0.43);
    cam3.kick = Math.max(L.beat && !audio.paused ? 1 : 0, (cam3.kick || 0) * Math.exp(-app.frameDt / 6));
    const dt = app.frameDt;
    const sec = dt / 60;
    idleT += sec;
    const paused = audio.paused;
    const intro = paused && !!app.intro;
    const moving = !paused || intro;
    const hold = paused && !intro; // a pause keeps the last moment
    // the clip's arrival: the small cluster, far off and dim, coming in until the kick that opens it
    {
      const ti = app.tracks.current;
      const onClip = clipProgress(app, "portal-v2", "track") != null;
      const key = `${ti}:${onClip}:${!!app.music.map}`;
      if (key !== arriveKey) {
        arriveKey = key;
        arriveAt = onClip && app.tracks.list[ti] ? arrivalTimes(app, app.tracks.list[ti]) : null;
      }
    }
    const heard = app.audio.audibleTime();
    const arriving = !!arriveAt && heard >= arriveAt.start - 1 && heard < arriveAt.open;
    const arriveP = arriving ? Math.max(0, Math.min(1, (heard - arriveAt.start) / (arriveAt.open - arriveAt.start))) : 1;
    arriveK += ((arriving ? 1 : 0) - arriveK) * Math.min(1, sec * (arriving ? 30 : 1.5));
    // play snaps the shared rest to 0; the field still opens back out from the pause cluster
    const wakeGoal = hold || intro || arriving ? 0 : 1;
    wake += (wakeGoal - wake) * Math.min(1, (wakeGoal < wake ? 0.1 : 0.038) * dt);
    rest = Math.max(app.rest, 1 - wake);
    driveLook(look, app.lookUser, L, { dynamic: app.lookDynamic, rest, punch, variant: "swarm" });
    if (!gfx) return;
    const sceneRest = intro ? rest * 0.3 : rest * 0.18;
    lightsOut += ((paused ? 1 : 0) - lightsOut) * Math.min(1, sec * (paused ? 1.1 : 1.6));
    const lit = 1 - lightsOut * lightsOut * (3 - 2 * lightsOut); // 1 playing, 0 paused: a dark sculpture
    const pace = intro ? 1 : 0.18 + 0.82 * (1 - rest); // slow motion on pause, never frozen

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
    const kickL = lv.kick;
    const padL = lv.pad;
    const midL = lv.mid;
    const leadL = lv.lead;
    const airL = lv.air;
    const presenceL = lv.presence;
    const tension = lv.tension * (1 - sceneRest);
    // envelopes rise at once and only ease on the way down
    const fall = (cur, v, k) => (v >= cur ? v : cur + (v - cur) * Math.min(1, k * dt));
    sm.kb = fall(sm.kb, Math.max(kickL, lv.bass * 0.8), 0.45);
    sm.pop = kickL >= sm.pop ? sm.pop + (kickL - sm.pop) * Math.min(1, 0.7 * dt) : sm.pop + (kickL - sm.pop) * Math.min(1, 0.5 * dt);
    // twelve voices from the 24 spectrum bands, two bands each, so neighbouring frequencies move apart
    for (let b = 0; b < 24; b += 1) {
      const v = spectrum.values[b] || 0;
      if (intro) specOut[b] += (0.22 + (L.pulse || 0) * 0.3 * (1 - b / 24) - specOut[b]) * Math.min(1, 0.2 * dt);
      else if (!moving) specOut[b] += (0.2 - specOut[b]) * Math.min(1, 0.04 * dt);
      else {
        specAvg[b] += (v - specAvg[b]) * Math.min(1, 0.012 * dt);
        const want = Math.max(0, Math.min(1, (v - specAvg[b]) * 2.6 + v * 0.35)) * (1 - sceneRest);
        // a hit lands on the frame it arrives; only the release eases
        specOut[b] = want > specOut[b] ? want : specOut[b] + (want - specOut[b]) * Math.min(1, 0.12 * dt);
      }
    }
    const mean = (a, b) => {
      let s = 0;
      for (let i = a; i <= b; i += 1) s += specOut[i];
      return s / (b - a + 1);
    };
    const live = moving && !intro;
    const holdV = (cur, v) => (live ? v : intro ? 0.28 : cur);
    sm.sub = fall(sm.sub, holdV(sm.sub, Math.max(mean(0, 1), lv.sub * 0.45)), 0.32);
    sm.bass = fall(sm.bass, holdV(sm.bass, Math.max(mean(2, 4), lv.bass * 0.4)), 0.38);
    sm.gallop = fall(sm.gallop, holdV(sm.gallop, mean(5, 7)), 0.42);
    sm.low = fall(sm.low, holdV(sm.low, Math.max(mean(8, 9), padL * 0.35)), 0.28);
    sm.pad = fall(sm.pad, holdV(sm.pad, Math.max(mean(10, 11), padL * 0.3)), 0.26);
    sm.mid = fall(sm.mid, holdV(sm.mid, Math.max(mean(12, 13), midL * 0.35)), 0.3);
    sm.lead = fall(sm.lead, holdV(sm.lead, Math.max(mean(14, 15), leadL * 0.3)), 0.28);
    sm.pres = fall(sm.pres, holdV(sm.pres, Math.max(mean(16, 17), presenceL * 0.3)), 0.22);
    sm.acid = fall(sm.acid, holdV(sm.acid, mean(18, 19)), 0.1);
    sm.air = fall(sm.air, holdV(sm.air, mean(20, 21)), 0.22);
    sm.sheen = fall(sm.sheen, holdV(sm.sheen, specOut[22]), 0.2);
    sm.hats = fall(sm.hats, holdV(sm.hats, Math.max(specOut[23], lv.hats * 0.35)), 0.18);

    // the intro walks through the tracks' designs: a new one every 8 heartbeats
    const tl = app.tracks;
    if (intro && L.beat && L.count > 0 && L.count % 8 === 0 && tl.list.length > 1) {
      introTrack = ((introTrack < 0 ? Math.max(0, tl.current) : introTrack) + 1) % tl.list.length;
      flavour.setTrack(tl.list[introTrack], introTrack, false);
      trackLook(introTrack, false);
    }
    if (!intro && tl.current >= 0 && tl.current !== inkTrack) trackLook(tl.current, inkTrack === -2);
    flavour.blend(Math.min(1, (intro ? 0.03 : 0.1) * dt));

    // beat clock: free-runs at the tempo, each real kick pulls it onto the beat over ~0.15 s
    const beatNow = !!L.beat && moving;
    beatPos += (sec / lv.beatLen) * (moving ? 1 : 0.3);
    if (beatNow && !intro) beatCorr = -(beatPos - Math.round(beatPos)) * 0.7;
    if (beatCorr) {
      const c = beatCorr * Math.min(1, 0.12 * dt);
      beatPos += c;
      beatCorr -= c;
    }

    // kick: the tunnel surges a ring forward and the petals swell; new inks every 16 beats,
    // the next design every 32 and on every new section
    if (beatNow) {
      kickBeats += 1;
      if (!intro) {
        // every kick pushes the rings of high ground outward, a harder kick further
        ringGoal += (0.9 + sm.sub * 0.5 + (L.kick || 0) * 0.7) * look.motion;
        // every bar the light cuts to a new place, and the peaks lean toward it
        if (kickBeats % 4 === 0) {
          const jump = (1.3 + hash01(kickBeats, 71) * 1.6) * (hash01(kickBeats, 72) > 0.5 ? 1 : -1) * Math.min(1.6, 0.4 + 0.6 * look.spin);
          sunGoal = sunA + jump;
          apexGoal = sunGoal + (hash01(kickBeats, 73) - 0.5) * 1.2;
        }
        // every phrase the form morphs to a new number of lobes: more when the music is intense
        if (kickBeats % 16 === 0) {
          const fixed = app.lookUser.folds ? app.lookUser.folds / 2 : 0;
          const options = fixed ? [fixed, fixed] : heat > 0.6 ? [4, 5, 6] : heat > 0.35 ? [3, 4, 5] : [2, 3, 4];
          let next = options[Math.floor(hash01(kickBeats, 74) * options.length) % options.length];
          if (next === lobeB && !fixed) next = options[(options.indexOf(next) + 1) % options.length];
          if (next !== lobeB) {
            lobeA = lobeB;
            lobeB = next;
            lobeMix = 0;
          }
        }
      }
      punch = intro ? 0.3 : 0.55 + heat * 0.45;
      phiTarget += (intro ? 0.22 : 0.3 + heat * 0.42) * look.motion;
      if (!intro && kickBeats % 16 === 0 && heat > 0.35) inkTarget += 1;
      if (!intro && kickBeats % 32 === 0) seqStep += 1;
    }
    if (!intro && moving && L.section != null && L.section !== section) {
      if (section >= 0) {
        seqStep += 1;
        spinSign = -spinSign;
      }
      section = L.section;
    }
    // depth, all on the music: one smooth rise and fall every two phrases. On the kick that opens it the dome
    // fills the screen, right over you; then it rises a little and comes back down for the next. A drop
    // swoops it down to you and holds it there a bar. Paused, it hangs midway
    const beatLen = Math.max(0.25, L.beatLen || 0.43);
    cam3.clock += (sec / beatLen) * (moving && !hold ? 1 : 0.12);
    // locked to the kicks: each kick pulls the clock a little toward the kick count (phase within 64 beats),
    // never more than a third of a beat at a time, so it never jumps
    if (L.beat && moving) {
      const err = ((((kickBeats - cam3.clock) % 64) + 96) % 64) - 32;
      cam3.clock += Math.max(-0.3, Math.min(0.3, err * 0.35));
    }
    const brk = L.section === SECTION.break;
    // mostly it stays in close: one slow swing every two phrases between filling the screen and just above
    // you, lingering close. Only every fourth swing, and in a breakdown, does it travel far away
    const period = 64;
    const farTrip = brk || Math.floor(cam3.clock / period) % 4 === 3;
    const ampGoal = hold ? 0.9 : intro ? 0.8 : farTrip ? (brk ? 2.6 : 1.5) * Math.min(1.5, look.motion) : -0.1;
    cam3.amp += (ampGoal - cam3.amp) * Math.min(1, sec * 0.25);
    const wave = Math.pow(0.5 - 0.5 * Math.cos(((cam3.clock % period) / period) * Math.PI * 2), 1.6);
    cam3.swoopHold = Math.max(0, cam3.swoopHold - sec);
    const swoopGoal = cam3.swoopHold > 0 ? 1 : 0;
    cam3.swoop += (swoopGoal - cam3.swoop) * Math.min(1, sec * (swoopGoal > cam3.swoop ? 3 : 0.4));
    // at the bottom of each swing (and through a drop's swoop) it comes right down over you, into the dome,
    // until it covers the whole screen
    cam3.lift = hold ? cam3.lift + (cam3.amp * 0.5 - cam3.lift) * Math.min(1, sec * 0.5) : (cam3.amp + NEAR) * wave * (1 - cam3.swoop) - NEAR;
    world.drop.x = world.drop.y = 0;
    if (arriveK > 0.001) {
      // arriving: out of the stars, closer and closer over the two bars, then it hands over to the swing
      const at = fallAt(arriveP);
      cam3.lift += (0.3 + at.far - cam3.lift) * arriveK;
      world.drop.x = at.x * arriveK;
      world.drop.y = at.y * arriveK;
    }
    arrivalSky(arriving, arriveP, sec);
    // drop: fly through, new inks and design, flood
    if ((L.dropFlash || 0) > 0.97 && !dropLatched && !paused) {
      cam3.swoopHold = beatLenNow() * 4;
      dropLatched = true;
      phiTarget += 2.4 * look.motion;
      inkTarget = Math.round(inkTarget) + 2;
      seqStep += 1;
      hMul = 1.25;
      flood = Math.max(flood, 0.85);
      opened = 1;
    } else if ((L.dropFlash || 0) < 0.5) dropLatched = false;
    punch *= Math.pow(moving ? 0.76 : 0.28, dt);
    if (moving) inkPos += (inkTarget - inkPos) * Math.min(1, 0.03 * dt * (0.6 + look.color * 0.4));

    // a new design set opens out from the zenith, tile by tile
    const seqNow = (seqBase + seqStep) % SEQUENCES.length;
    if (seqB < 0) seqA = seqB = seqNow;
    else if (seqNow !== seqB) {
      seqA = seqB;
      seqB = seqNow;
      front = 0;
    }
    front = Math.min(9, front + sec * (0.58 + heat * 0.28) * (moving ? 1 : 0.3));
    if (front >= 9) seqA = seqB;

    // forward flight: slow in breakdowns, fast in peaks, racing through builds
    const cruise = (0.08 + heat * 0.6 + padL * 0.08 + tension * 1.3) * look.motion * Math.min(1.3, Math.max(0.75, fl.pace));
    phiTarget += cruise * sec * pace;
    phi += (phiTarget - phi) * Math.min(1, 0.3 * dt);

    // size: small in breakdowns, large in grooves, flooding the ceiling at peaks and drops
    const dropBloom = (L.dropFlash || 0) * (1 - sceneRest);
    const floodT = Math.max(Math.min(1, Math.max(0, (heat - 0.74) / 0.2)), dropBloom) * (1 - sceneRest);
    flood += (floodT - flood) * Math.min(1, (floodT > flood ? 0.03 : 0.012) * dt);
    // a build closes in (smaller, tighter, faster), so the drop can burst open to the corners
    // tiles fill wider: the web is the whole ceiling, lit further out the harder it plays
    const corner = Math.hypot(app.view.width || 1, app.view.height || 1) / Math.max(1, Math.min(app.view.width || 1, app.view.height || 1));
    // calm stays small, grooves fill most of the dome, peaks and drops flood to the corners
    const playRim = (tiles ? Math.min(corner + 0.42, 0.62 + heat * (1.4 - tension * 0.6) + flood * (corner + 0.5) - tension * 0.25) : 0.34 + heat * (0.9 - tension * 0.6) + flood * 1.7 - tension * 0.25) * look.zoom;
    const idleRim = (intro ? 0.17 : 0.2) * Math.max(look.zoom, 0.9) * (1 + 0.05 * Math.sin(idleT * 0.9));
    const rimTarget = playRim * (1 - rest) + idleRim * rest;
    rim += (rimTarget - rim) * Math.min(1, (hold ? 0.095 : 0.2) * dt);
    // the field grows out from the pause cluster; the corners fill only once that rim has reached them
    const grown = Math.min(1, Math.max(0, (rim - idleRim) / Math.max(0.001, playRim - idleRim)));
    const fieldOpen = intro ? 0 : grown * grown * (3 - 2 * grown) * (1 - Math.min(1, rest));
    // pops out on the kick and with the bass gallop, frame-exact (not through the eased size)
    const rimNow = rim * (1 + (sm.pop * 0.04 + sm.gallop * 0.04) * (1 - sceneRest));
    const uRim = Math.log(Math.max(0.02, dome ? domeRadius(rimNow) : rimNow));
    // the camera pushes up into the dome on the kick, frame-exact
    const depthUser = app.lookUser && app.lookUser.depth != null ? app.lookUser.depth : 1;
    const cam = CAM - sm.pop * 0.07 * depthUser * (1 - sceneRest);
    opened *= Math.pow(0.985, dt);

    // builds draw the rings tighter; a drop stretches them, then they settle
    hMul += (1 - tension * 0.28 - hMul) * Math.min(1, 0.04 * dt);
    const uH = BASE_H * hMul;

    // alternate rings turn against each other with the lead; the turn changes hands each section
    const spinRate = (0.02 + heat * 0.04 + leadL * 0.06 + tension * 0.06) * look.spin * Math.min(1.4, Math.max(0.6, fl.spinMul));
    spinA += spinRate * sec * pace * spinSign;
    // breakdowns ripple it with the pads
    const warpTg = (0.004 + padL * 0.04 * (1 - heat * 0.7) + (L.section === SECTION.break ? 0.01 : 0)) * look.morph * (1 - sceneRest * 0.5);
    warpAmp += (warpTg - warpAmp) * Math.min(1, 0.03 * dt);
    warpT += (0.3 + padL * 0.5) * sec * pace;
    // the web: waves flow through it with the pads; each kick sends a pulse
    // running out from the zenith (frame-exact), the last one fading as the next begins
    webT += (0.38 + sm.pad * 1.7) * sec * pace;
    webInkT += (0.25 + heat * 0.5) * sec * pace;
    backTurn -= (0.012 + heat * 0.02 + sm.lead * 0.015) * sec * pace * spinSign;
    back2Turn += (0.007 + heat * 0.012) * sec * pace * spinSign;
    // Each of the twelve voices has one job. A cell also answers its own band with that job's accent.
    // Kick: a pulse out through the web and the camera pushed in.
    // Sub: pyramid height. Bass: triangle-to-hexagon. Gallop: cells swell between kicks.
    // Low mids: glass. Pads: the web's waves. Mids: the lamp's orbit. Lead: the apex wander.
    // Presence: hue spread. Acid: colour drift. Air: glints. High: neon. Hats: cells splitting.
    // hats: cells split into four, and again
    const splitT = moving && !intro ? -1.85 + sm.hats * 1.55 : -1.9;
    split += (splitT - split) * Math.min(1, 0.04 * dt);
    // low mids: the fills turn glassy
    const glassT = 0.78 - sm.low * 0.52;
    glass += (glassT - glass) * Math.min(1, 0.04 * dt);
    // bass: sharp triangles while it rolls, hexagons when it drops out
    const truncT = Math.max(0, Math.min(0.24, 0.22 - sm.bass * 0.22));
    trunc += (truncT - trunc) * Math.min(1, 0.07 * dt);
    // sub: how high the pyramids stand. The large form turns slowly with it
    const relief = (intro ? 0.7 : 0.46 + sm.sub * 1.25 + heat * 0.18 + sm.pop * 0.7) * (1 - sceneRest * 0.5);
    // the rings snap out on the kick and hold; the form morphs to its new lobes over about two beats
    ringT += (ringGoal - ringT) * Math.min(1, 0.55 * dt * (moving ? 1 : 0.25));
    lobeMix = Math.min(1, lobeMix + (sec / (lv.beatLen * 2)) * look.morph * (moving ? 1 : 0.3));
    // a Folds setting the user just changed morphs in at once
    const fixedNow = app.lookUser.folds ? app.lookUser.folds / 2 : 0;
    if (fixedNow && lobeB !== fixedNow && lobeMix >= 1) {
      lobeA = lobeB;
      lobeB = fixedNow;
      lobeMix = 0;
    }
    if (hold) {
      // paused: the light glides slowly round the crystal and rings drift through it, so its facets
      // catch the shine in turn: small, calm, alive
      sunGoal += 0.5 * sec * Math.max(0.3, look.spin) * spinSign;
      ringGoal += 0.35 * sec;
    } else if (wasHold && !intro) {
      // play: the field opens with a burst of rings outward and a light cue
      ringGoal += 2.6 * look.motion;
      sunGoal = sunA + 1.8 * spinSign;
    }
    wasHold = hold;
    // the light eases to its cue in a quarter of a second; the mids keep it alive between cues
    sunA += (sunGoal - sunA) * Math.min(1, 0.22 * dt);
    const sunR = (0.34 + sm.mid * 0.44) * (1 - sceneRest * 0.45);
    apexA += (apexGoal - apexA) * Math.min(1, 0.18 * dt);
    const apexAmp = Math.min(0.48, (0.14 + Math.abs(lv.leadPitch - 0.5) * 0.5 + sm.lead * 0.34) * (1 - sceneRest * 0.6));
    // acid: the colour drifts on through the sets
    if (moving && !intro) inkTarget += sm.acid * 0.18 * sec;
    hueMixT += (0.18 + sm.acid * 1.05) * sec * pace;
    // the flash fronts: liquid in calm and with the pads, firmer in the peaks
    const fluidAmp = (0.35 + sm.pad * 0.7) * (1 - heat * 0.4);
    fluidT += (0.5 + sm.pad * 0.8 + heat * 0.4) * sec * pace;
    // the flash arms turn in time: a quarter, a half or a whole arm a beat, by the energy
    const rateT = heat > 0.72 || flood > 0.5 ? 1 : heat > 0.42 ? 0.5 : 0.25;
    if (beatNow && rateT !== swirlRate) swirlRate = rateT;
    swirlRot += (sec / lv.beatLen) * swirlRate * (moving ? 1 : 0.3);
    for (const p of pulses) p.age += sec * (moving ? 1 : 0.3);
    if (beatNow && !intro) {
      pulses[1].age = pulses[0].age;
      pulses[1].e = pulses[0].e;
      pulses[0].age = 0;
      pulses[0].e = (0.035 + heat * 0.035 + sm.gallop * 0.012) * (1 - sceneRest);
    }
    const pulse = (p) => [0.04 + p.age * 1.7, p.e * Math.exp(-p.age * 2.2) * (1 - rest)];
    const webAmp = (0.03 + sm.pad * 0.1) * look.morph * (1 - sceneRest * 0.5);
    // flashes wind into swirls; in the peaks a mirror swirl crosses them
    cross += (Math.min(1, Math.max(0, (heat - 0.62) / 0.25)) * (1 - sceneRest) - cross) * Math.min(1, 0.04 * dt);

    const swell = Math.min(1.08, 0.9 + sm.pop * 0.06 + sm.gallop * 0.09);
    // Dynamic dims the glow when the music rests; the paused crystal keeps the user's own glow
    const lookGlow = look.glow + (app.lookUser.glow - look.glow) * (1 - wake);
    const arriveDim = 1 - arriveK * (1 - (0.75 + 0.25 * arriveP));
    const glow = (dome ? 1.04 : 1.08) * (1.02 + heat * 0.16 + sm.pop * (0.14 + heat * 0.16)) * lookGlow * (1 - sceneRest * 0.3) * (intro ? 1 + (L.pulse || 0) * 0.25 : 1) * arriveDim;
    const hot = (0.22 + sm.sub * 0.22 + sm.pop * 0.35) * (1 - sceneRest * 0.5);
    const light = (0.32 + sm.lead * 0.45 + sm.hats * 0.3 + sm.pop * 0.35) * (1 - rest * 0.75);
    const sat = Math.min(1.15, 0.94 + look.color * 0.1 + sm.pad * 0.05);
    // the gradients' spread: wide and soft in the calm, tight when the music drives
    gradSpread += (0.03 + 0.19 * Math.pow(1 - Math.min(1, heat), 1.4) - gradSpread) * Math.min(1, 0.02 * dt);
    const neon = (0.64 + sm.sheen * 0.32 + sm.pop * 0.16) * (1 - sceneRest * 0.35);
    const sheen = (0.3 + sm.sheen * 0.4 + sm.hats * 0.2) * (1 - sceneRest * 0.6);
    const keyA = sunA;
    // the house light: steady, a little brighter in grooves and with the pads, dimmer on pause
    // the web glows a little on its own, calmer on pause
    const grid = (0.32 + heat * 0.14 + padL * 0.08) * (1 - rest * 0.5) * (intro ? 0.8 : 1);

    // every ring about to come out of the pupil gets the design of this moment
    const sMin = (Math.log(0.004) - uRim) / uH - phi;
    const kNew = Math.floor(sMin) - 1;
    if (born === null) {
      for (let k = kNew; k < kNew + RINGS; k += 1) assign(k);
      born = kNew;
    }
    while (born > kNew) {
      born -= 1;
      assign(born);
    }

    const view = app.view;
    const pw = Math.max(1, Math.floor(view.pxW * RENDER));
    const ph = Math.max(1, Math.floor(view.pxH * RENDER));
    gfx.resize(pw, ph);
    const phiW = phi - RINGS * Math.floor(phi / RINGS);
    gfx.draw((gl, u) => {
      gl.uniform2f(u.uCenter, pw / 2, ph / 2);
      gl.uniform1f(u.uUnit, Math.min(pw, ph) / 2);
      gl.uniform1f(u.uPhi, phiW);
      gl.uniform1f(u.uH, uH);
      gl.uniform1f(u.uRim, uRim);
      gl.uniform1f(u.uRimW, uH * 1.3);
      gl.uniform1f(u.uPupil, Math.log(0.012));
      gl.uniform1f(u.uSpin, spinA % TAU);
      gl.uniform2f(u.uWarp, warpAmp, warpT % (TAU * 10));
      gl.uniform1f(u.uDome, dome ? 1 : 0);
      gl.uniform1f(u.uMode, tiles ? 0 : 1);
      gl.uniform1f(u.uFront, front);
      const pack = (i) => {
        const q = SEQUENCES[i];
        return [TILE[q[0]], TILE[q[1 % q.length]], TILE[q[2 % q.length]], q.length];
      };
      gl.uniform4fv(u.uSeqA, pack(seqA));
      gl.uniform4fv(u.uSeqB, pack(seqB));
      gl.uniform1f(u.uTilePulse, 3.5);
      gl.uniform1f(u.uOutline, (0.32 + heat * 0.25) * (1 - rest * 0.6));
      gl.uniform1f(u.uBackR, 1.75);
      gl.uniform1f(u.uBackTurn, backTurn % TAU);
      gl.uniform1f(u.uBackGlow, grid * 1.05 * (1 + sm.bass * 0.3) * lit);
      gl.uniform1f(u.uBackFill, (0.05 + heat * 0.04 + sm.pop * 0.04 + sm.pad * 0.03) * (1 - rest * 0.5));
      gl.uniform1f(u.uBack2R, 3.2);
      gl.uniform1f(u.uBack2Turn, back2Turn % TAU);
      gl.uniform1f(u.uBack2Glow, grid * 0.75 * lit);
      gl.uniform1f(u.uSplit, split);
      gl.uniform1f(u.uTrunc, Math.max(0, trunc - sm.pop * 0.1 * (1 - sceneRest)));
      gl.uniform1f(u.uGlassDim, 1 - rest * 0.55);
      gl.uniform1f(u.uOpen, fieldOpen);
      gl.uniform1fv(u.uSpec, specOut);
      palette(inks);
      if (rich > 0) {
        // the richer voicing of the same triads
        paletteRich(inksRich);
        for (let i = 0; i < inks.length; i += 1) inks[i] += (inksRich[i] - inks[i]) * rich;
      }
      gl.uniform3fv(u.uInk, inks);
      gl.uniform1f(u.uRich, rich);
      gl.uniform2f(u.uGrad, grad, gradSpread);
      gl.uniform1f(u.uLitGlass, litGlass * lit);
      gl.uniform1f(u.uRelief, relief);
      gl.uniform2f(u.uApex, apexAmp, apexA % TAU);
      // bass: how deeply the dome is sculpted. A breakdown without bass flattens it, the bass coming
      // back raises the form again
      // the form sways a little with the phrase (never spins), its rings travel out with the kicks
      const sway = 0.28 * look.spin * Math.sin((beatPos / 16) * TAU) * spinSign;
      const lm = lobeMix * lobeMix * (3 - 2 * lobeMix);
      gl.uniform3f(u.uForm, sway, ringT % (TAU * 64), Math.min(1.15, 0.4 + sm.bass * 1.1 + sm.pop * 0.15) * (1 - sceneRest * 0.35));
      gl.uniform3f(u.uShape, lobeA, lobeB, lm);
      gl.uniform1f(u.uGlint, Math.max(sm.air * 1.05, sm.hats * 1.3) * (1 - sceneRest) * lit);
      gl.uniform2f(u.uFluid, fluidAmp, fluidT % (TAU * 20));
      gl.uniform1f(u.uHueMix, hueMixT % (TAU * 20));
      gl.uniform1f(u.uShadowOff, 0.11 * sunR);
      const sunW = sunA + 0.18 * Math.sin(fluidT * 1.3) * sm.mid;   // the mids keep the light alive between cues
      // the light: the lamp inside, moving with the music; when it is out, a fixed key from outside, low
      // and to one side, so the facets shade from there like a sculpture under a gallery light
      const out = 1 - lit;
      gl.uniform3f(u.uSun, sunR * Math.cos(sunW) * lit - 3.2 * out, sunR * Math.sin(sunW) * lit + 2.4 * out, -0.18 * lit - 2.6 * out);
      gl.uniform1f(u.uBevel, 0.55 * (1 - sceneRest * 0.5));
      gl.uniform1f(u.uShadow, (0.6 + heat * 0.25) * (1 - rest * 0.4));
      gl.uniform1f(u.uGlass, Math.min(1, glass + sm.pop * 0.28) * (1 - rest * 0.2) * lit);
      // flash rays: soft and wide in calm and with the pads, thin and sharp with the hats and peaks
      const sharp = Math.min(1, heat * 0.6 + sm.hats * 0.5 + tension * 0.3);
      gl.uniform3f(u.uRay, 5 + sharp * 9, 3.5 + sharp * 10, ((swirlRot % 64) * TAU) / 5);
      gl.uniform1f(u.uFocal, FOCAL);
      gl.uniform1f(u.uCam, cam);
      gl.uniform1f(u.uK, K);
      gl.uniform1f(u.uSeam, 0.0017 * (1 + opened * 0.5));
      gl.uniform1f(u.uShade, Math.min(1.3, depthUser));
      gl.uniform3f(u.uKey, 0.62 * Math.cos(keyA), 0.62 * Math.sin(keyA), -0.78);
      gl.uniform1f(u.uSheen, sheen * lit);
      const p0 = pulse(pulses[0]);
      const p1 = pulse(pulses[1]);
      gl.uniform4f(u.uLat, webAmp, webT % (TAU * 40), p0[0], p0[1]);
      gl.uniform4f(u.uLat2, p1[0], p1[1], 0, 0);
      gl.uniform1f(u.uGrid, grid * 0.7 * lit);
      gl.uniform1f(u.uGridT, webInkT % (TAU * 40));
      gl.uniform1f(u.uInkNow, inkPos);
      gl.uniform1f(u.uArms, 5);
      gl.uniform1f(u.uSwirlDir, spinSign);
      // swirls (X): only in the peaks, and only as far as the lead carries them
      gl.uniform1f(u.uWind, swirls ? Math.min(1, Math.max(0, (heat - 0.62) / 0.28)) * Math.min(1, Math.max(0, (sm.lead - 0.28) / 0.4)) : 0);
      gl.uniform1f(u.uCross, cross);
      gl.uniform1f(u.uNeon, neon);
      gl.uniform1f(u.uSwell, swell);
      gl.uniform1f(u.uGlow, glow);
      gl.uniform1f(u.uDetail, sm.hats);
      gl.uniform1f(u.uLightPos, beatPos - Math.floor(beatPos));
      gl.uniform1f(u.uLight, light * lit);
      gl.uniform1f(u.uLamp, lit);
      gl.uniform1f(u.uOutside, 1 - lit);
      gl.uniform1f(u.uHot, hot * lit);
      gl.uniform1f(u.uSat, sat);
      gl.uniform1f(u.uChev, (beatPos * 0.5) % 2);
      gl.uniform1f(u.uFlow, (beatPos * 0.5) % 3);
      gl.uniform4fv(u.uRing, ring);
    });
  }

  return {
    look,
    frame,
    resize: resize3d,
    play() {},
    track(index, first) {
      flavour.setTrack(app.tracks.list[index], index, first);
      trackLook(index, first);
      if (first) {
        born = null; // the whole tunnel starts in this track's design
        seqB = -1;
      } else {
        front = 0; // a new track opens the edge ring out from the zenith
      }
    },
    key(k) {
      if (k === "x") {
        swirls = !swirls;
        return swirls ? "swirls" : "no swirls";
      }
      return null;
    },
    dispose() {
      alive = false;
      if (st) st.show(false);
      endSky();
      if (world) freeScene(world.scene);
      world = null;
      gfx = null;
    },
  };
}
