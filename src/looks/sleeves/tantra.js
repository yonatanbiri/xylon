import { fetchData } from "../../core/util.js";
import { PRELUDE } from "../sleeves.js";
import { pastOf, listen, HEARD } from "./notes.js";

// Tantra Mantra (Space Tribe; from the world of its sleeve): one endless checkered surface runs out of a single point and opens
// round us, and before that point, alone, stands a mushroom, all one piece. It is printed as the sleeve is: ink, shade made of ink
// dots, the seams in acid green.
// What it is made of comes from what people report seeing (research/trips, 107 reports): surfaces that breathe; spirals that divide and
// unfold like fern fronds; bark that falls into a pattern that keeps getting smaller; things that interlock; colour that turns with the angle.
// So the cap is two families of spirals crossing, as in a sunflower: scales born at its crown that travel out, grow, and open into
// smaller scales. Under it real gills, forking as they go out; round the stem a skirt, and the stem itself a weave of strands.
// The trip only ever builds: it begins as a drawing in near darkness with the cap still closed; the cap opens; colour is born at the far
// point and spreads out ring by ring; then the inks begin to stream, the squares open into squares, and at the end the inks take the mushroom too.
// On the music: each of the 24 channels owns a ray of the checkers (low ones underfoot, high ones overhead), a scale in every 24, and a
// share of the gills, the skirt and the weave, and its sound runs from the crown outward; every kick sends a ring of light down the
// mushroom, from its crown to its foot, and on through the squares. The eye itself never shakes: it only goes slowly nearer.
const START = 3186, AROUND = 40; // the track's start; squares round the surface
const TIP = 9.5, STAND = 2.3; // where the point lies, and where the idol stands before it
const radius = (z) => { const k = Math.max(0, TIP - z); return 0.155 * k + 0.0052 * k * k; }; // of the surface, z along the way to the point
const FOOT = -radius(STAND) - 0.02, TALL = 0.96;

// the mushroom's outline, from under its foot to its crown, how wide and how high: closed at first, and open. Point answers point.
const OPEN = [[0, 0], [0.24, 0], [0.345, 0.035], [0.385, 0.135], [0.350, 0.265], [0.285, 0.385], [0.245, 0.53], [0.222, 0.70], [0.208, 0.88], [0.200, 1.05], [0.198, 1.20],
  [0.204, 1.285], [0.250, 1.275], [0.330, 1.205], [0.408, 1.095], [0.424, 1.100], [0.360, 1.245], [0.270, 1.355], [0.212, 1.410],
  [0.206, 1.49], [0.218, 1.565], [0.262, 1.622], [0.400, 1.672], [0.580, 1.715], [0.770, 1.768], [0.905, 1.822], [0.938, 1.850], [0.930, 1.905], [0.875, 2.050], [0.755, 2.220], [0.570, 2.375], [0.335, 2.480], [0.120, 2.522], [0, 2.528]];
const SHUT = [[0, 0], [0.26, 0], [0.385, 0.045], [0.440, 0.165], [0.415, 0.315], [0.350, 0.440], [0.310, 0.56], [0.292, 0.67], [0.282, 0.77], [0.276, 0.86], [0.272, 0.93],
  [0.274, 0.975], [0.290, 0.970], [0.312, 0.952], [0.335, 0.925], [0.345, 0.930], [0.325, 0.975], [0.300, 1.010], [0.276, 1.030],
  [0.270, 1.05], [0.272, 1.075], [0.290, 1.090], [0.345, 1.080], [0.410, 1.060], [0.480, 1.040], [0.540, 1.035], [0.572, 1.060], [0.590, 1.130], [0.610, 1.320], [0.575, 1.530], [0.465, 1.715], [0.290, 1.835], [0.112, 1.888], [0, 1.896]];
const SKIRT = 11, HEM = 14.5, NECK = 18, GILLS = 21, EDGE = 26, CROWN = OPEN.length - 1; // where along the outline each part begins

const SEE = /* glsl */ `
uniform vec3 uEye; uniform mat3 uCam; uniform float uFocal;
vec4 clip(vec3 at) { vec3 v = (at - uEye) * uCam; float s = 2.0 * uFocal * uZoom * min(uRes.x, uRes.y), w = -v.z; return vec4(v.x * s / uRes.x, v.y * s / uRes.y, w * ((w - 0.05) / 60.0 * 2.0 - 1.0), w); }
// the sleeve's inks by how far out: magenta at the point, violet, cyan, green, yellow, orange
vec3 inks(float s) {
  vec3 c = mix(vec3(1.0, 0.045, 0.30), vec3(0.30, 0.030, 0.62), smoothstep(0.55, 1.35, s));
  c = mix(c, vec3(0.03, 0.27, 0.90), smoothstep(1.35, 1.85, s)); c = mix(c, vec3(0.02, 0.50, 0.62), smoothstep(2.0, 2.45, s));
  c = mix(c, vec3(0.02, 0.30, 0.035), smoothstep(2.55, 2.95, s)); c = mix(c, vec3(0.80, 0.72, 0.01), smoothstep(3.10, 3.40, s)); return mix(c, vec3(0.98, 0.26, 0.008), smoothstep(3.45, 3.85, s));
}
vec3 under(float s) { return mix(vec3(0.045, 0.010, 0.30), vec3(0.003, 0.030, 0.38), smoothstep(0.8, 2.2, s)); } // the second ink of the checkers
float checks(vec2 x, vec2 w) { w = max(w, vec2(1e-4)); vec2 i = 2.0 * (abs(fract((x - 0.5 * w) * 0.5) - 0.5) - abs(fract((x + 0.5 * w) * 0.5) - 0.5)) / w; return 0.5 - 0.5 * i.x * i.y; }
`;
const HEAD = PRELUDE.replace("varying vec2 vUv;", "");

const FIELD_VS = /* glsl */ `${HEAD}${SEE}${HEARD}
attribute vec2 aAt; varying vec2 vC; varying vec3 vP, vN; varying float vS, vH; uniform float uFlow, uWave, uTall; uniform sampler2D uWay;
// the squares themselves travel: a point keeps its square, and the square moves along the surface
vec3 way(float v) { v = clamp(v * 8.0, 0.0, float(textureSize(uWay, 0).x) - 1.001); int i = int(v); return mix(texelFetch(uWay, ivec2(i, 0), 0).xyz, texelFetch(uWay, ivec2(i + 1, 0), 0).xyz, fract(v)); } // z, how wide, how steep
float lift(vec2 id) { // how far the notes of its ray lift a square
  float a = abs(mod(id.x + 0.5, ${AROUND}.0) - ${AROUND / 2}.0), w = id.y + 0.5 + uFlow - 9.0, c = clamp((${AROUND / 2}.0 - a) * ${(24 / (AROUND / 2)).toFixed(3)}, 0.0, 23.0); // low underfoot, high overhead
  if (w < 0.0) return 0.0; float k = fract((w - uWave * 9.0) / 9.0); return (heard(c, w * 2.1) * 0.95 + 0.34 * pow(1.0 - k, 6.0) * exp(-w * 0.035)) * smoothstep(0.0, 4.0, w) * uLive;
}
void main() {
  vec3 g = way(aAt.y + uFlow); float a = aAt.x * ${(Math.PI * 2 / AROUND).toFixed(7)}, s = sin(a), c = -cos(a), l = sqrt(1.0 + g.z * g.z); vN = vec3(-s, -c, -g.z) / l; vC = aAt;
  float still_ = c < 0.0 ? smoothstep(0.55, 1.35, length(vec2(s * g.y, g.x - ${STAND.toFixed(1)}))) : 1.0; // calm where the idol stands
  vec2 id = floor(aAt - 1e-4), f = aAt - id, e = 1.0 - pow(abs(2.0 * f - 1.0), vec2(5.0)); vH = lift(floor(aAt)); float up = aAt.y == floor(aAt.y) || aAt.x == floor(aAt.x) ? 0.0 : lift(id);
  vS = 1.8 + 1.56 * log(max(g.y, 0.02) / 0.6); vP = vec3(s * g.y, c * g.y, g.x) + vN * g.y * ${(Math.PI * 2 / AROUND).toFixed(5)} * up * still_ * uTall * max(e.x, 0.0) * max(e.y, 0.0); vH = up * still_; gl_Position = clip(vP);
}`;
const FIELD_FS = /* glsl */ `${HEAD}${SEE}${HEARD}
varying vec2 vC; varying vec3 vP, vN; varying float vS, vH; uniform float uFlow, uFoot, uGlow, uHigh, uTrip, uStream;
vec3 round_(float s) { float x = mod(s, 6.6); return inks(0.6 + (x < 3.3 ? x : 6.6 - x)); } // the inks with no end to them
void main() {
  vec2 c = vC, w = fwidth(vC), f = fract(c), m = 2.0 * f - 1.0; float k = checks(c, w), fine = smoothstep(0.9, 0.3, max(w.x, w.y));
  float up = vH; vec3 X = normalize(cross(vec3(0.0, 0.0, 1.0), vN)), Y = cross(vN, X), n = normalize(vN - (X * pow(abs(m.x), 4.0) * sign(m.x) * -1.0 + Y * pow(abs(m.y), 4.0) * sign(m.y)) * (0.10 + 1.1 * up) * fine * 0.6);
  float T = uTrip, on = smoothstep(-0.1, 0.9, T * 6.3 - vS + 0.55), run = smoothstep(0.52, 0.70, T), deep = smoothstep(0.68, 0.94, T);
  float inner = checks(c * 3.0, w * 3.0), ink3 = smoothstep(0.55, 0.15, max(w.x, w.y) * 3.0) * deep; // late, every square opens into squares
  vec3 a = mix(inks(vS), round_(vS - uStream), run), b = mix(under(vS), round_(vS - uStream + 2.6) * 0.30, 0.75 * deep); a = mix(a, mix(a, round_(vS * 1.0 - uStream + 1.7), 1.0 - inner), ink3 * 0.85); b = mix(b, mix(b, round_(vS - uStream + 4.0) * 0.55, inner), ink3 * 0.6);
  vec3 ga = vec3(0.105, 0.120, 0.225) * (0.55 + 0.25 * smoothstep(1.0, 4.0, vS)), gb = vec3(0.006, 0.008, 0.030); a = mix(ga, a * (0.58 + 0.95 * smoothstep(0.1, 0.98, T)), on); b = mix(gb, b * (0.7 + 0.5 * T), on); vec3 col = mix(b, a, k); // before that it is only a drawing
  // printed: each square a little lighter to one side, and shaded where the surface turns from the light at the point
  float sheen = 0.80 + 0.34 * f.y * fine + 0.10 * (1.0 - fine); vec3 L = normalize(vec3(-0.35, 0.55, -0.75)), G = normalize(vec3(0.0, 0.0, ${TIP.toFixed(1)}) - vP);
  col *= sheen * (0.34 + 0.34 * max(dot(n, L), 0.0) + 0.30 * max(dot(n, G), 0.0)); col += col * up * (1.9 + 1.2 * k) + a * up * up * 0.25;
  col *= mix(1.0, 0.94 + 0.12 * step(0.5, fract(dot(gl_FragCoord.xy, vec2(0.25)))), 0.35);
  col += vec3(1.0, 0.10, 0.42) * smoothstep(0.0, 0.12, T) * exp(-length(vP.xy) * 2.6) * smoothstep(3.0, 8.0, vP.z) * (0.55 + 0.45 * uGlow);
  vec2 q = (vP.xz - vec2(0.0, ${STAND.toFixed(1)})) * vec2(1.0, 0.85); float r = length(q); if (vP.y < 0.0) col *= 1.0 - 0.72 * exp(-pow(max(r - 0.42, 0.0) * 2.4, 1.4)) * smoothstep(0.0, 0.3, uFoot); // the idol's own dark at its foot
  float back = length((vP.xy - vec2(0.0, uHigh)) * vec2(1.0, 0.55)); col *= 0.70 + 0.30 * smoothstep(0.35, 1.6, back); // darker right behind the idol, so it stands clear of it
  col *= 0.90 - 0.22 * smoothstep(4.2, 5.4, vS);
  gl_FragColor = vec4(aces(col * 1.18), 1.0);
}`;

// the mushroom: one surface. a: round it; u: how far along its outline; s: the same measured in its own width, so that a pattern drawn on (a, s) is never stretched
const SKIN = /* glsl */ `
uniform float uTrip, uUnfold, uWoven, uBreath, uLevel[24], uRing;
const float PI_ = 3.14159265, CROWN = ${CROWN.toFixed(1)};
const vec2 CAPS = vec2(21.0, 13.0), WEAVE = vec2(9.0, 7.0); // how many spirals run each way
vec2 lattice(vec2 mn, float a, float s) { return vec2(mn.x * a + mn.y * s, mn.y * a - mn.x * s) / ${(Math.PI * 2).toFixed(7)}; }
float rank(vec2 mn, vec2 id) { return mn.y * id.x - mn.x * id.y; } // which scale it is, counted from the crown: the same wherever one starts to count
// a scale: a cushion that rises to its outer tip, with a keel down its middle
float scale_(vec2 p, vec2 out_) { vec2 f = fract(p) - 0.5, q = f * f * 4.0; float d = dot(f, out_), k = f.x * out_.y - f.y * out_.x; return (1.0 - q.x * q.x) * (1.0 - q.y * q.y) * (0.62 + 0.62 * d + 0.20 * exp(-k * k * 90.0)); }
// the weave: at every crossing one strand passes over the other, turn about
float strand(vec2 p, out vec2 g) { vec2 i = floor(p), f = fract(p) - 0.5; g = mod(i.x + i.y, 2.0) < 0.5 ? f : f.yx; float w = g.x / 0.47; return sqrt(max(0.0, 1.0 - w * w)) * (0.60 + 0.40 * cos(g.y * PI_)); }
// gills: 60 run all the way, as many again join them, and twice as many near the edge
float gill(float a, float v) { float x = fract(a * 60.0 / ${(Math.PI * 2).toFixed(7)} + 0.035 * sin(v * 9.0 + a * 7.0)), b0 = min(x, 1.0 - x), b1 = abs(x - 0.5), b2 = min(abs(x - 0.25), abs(x - 0.75)), w = mix(0.17, 0.062, v); 
  return max(max(1.0 - b0 / w, (1.0 - b1 / w) * smoothstep(0.24, 0.46, v)), (1.0 - b2 / w) * smoothstep(0.58, 0.80, v)); }
float part(float u, float a, float b) { return step(a, u) * step(u, b); }
float carved() { return 0.30 + 0.70 * smoothstep(0.02, 0.50, uTrip); } // the relief itself deepens
float swell(float s) { return 0.016 * uBreath * sin(s * 1.7 - uWoven); }
`;
const CAP_VS = /* glsl */ `${HEAD}${SEE}${SKIN}
attribute vec4 aO, aU; attribute vec2 aS; attribute float aT; varying vec3 vP, vN, vO, vX, vY; varying vec4 vQ; uniform vec4 uAt; uniform float uOpen, uTurn; // aO: open and closed, wide and high; aU: which way each runs; uAt: where it stands, and how large
float along;
vec3 on_(float a, vec2 at, float s) {
  float u = along, rim = exp(-pow((u - ${EDGE.toFixed(1)}) / 2.6, 2.0)), skirt = smoothstep(${SKIRT.toFixed(1)}, ${HEM.toFixed(1)}, u) * smoothstep(${NECK.toFixed(1)}, ${HEM.toFixed(1)}, u);
  float r = at.x * (1.0 + swell(s) + rim * uOpen * (0.016 * sin(a * 5.0 + 0.7) + 0.010 * sin(a * 9.0 + 2.0)) + skirt * (0.075 * cos(a * 24.0) + 0.03 * sin(a * 5.0))), y = at.y + rim * uOpen * (0.016 * sin(a * 3.0 + 1.0) + 0.008 * sin(a * 7.0)) - skirt * 0.022 * (0.5 + 0.5 * cos(a * 24.0 + PI_));
  float lean = 0.045 * sin(y * 1.9) * uOpen; return vec3(sin(a) * r + lean, y, -cos(a) * r);
}
void main() {
  float a = aT, e = 0.004, u = along = aO.w; vec2 at = mix(aU.xy, aO.xy, uOpen); float s = mix(aS.y, aS.x, uOpen); 
  vec2 run = normalize(at - mix(position.xy, vec2(position.z, aU.w), uOpen) + vec2(1e-7)); // the way the outline runs here
  vec3 p = on_(a, at, s), pa = on_(a + e, at, s), pu = on_(a, at + run * e, s + e / max(at.x, 0.05)), X = normalize(pa - p + vec3(1e-9)), Y = normalize(pu - p), n = cross(X, Y); n = length(n) < 0.1 || at.x < 0.012 ? vec3(0.0, sign(at.y - 0.5), 0.0) : normalize(n);
  if (dot(n, vec3(sin(a) * run.y, -run.x, -cos(a) * run.y)) < 0.0) n = -n;
  float up = 0.0; vec2 g; if (u < ${SKIRT.toFixed(1)}) up = 0.080 * at.x * strand(lattice(WEAVE, a, s), g) * carved() * smoothstep(0.6, 2.2, u); else if (u > ${EDGE.toFixed(1)}) up = 0.060 * at.x * scale_(lattice(CAPS, a, s - uUnfold), vec2(CAPS.y, -CAPS.x) / length(CAPS)) * carved() * smoothstep(${EDGE.toFixed(1)}, ${(EDGE + 0.8).toFixed(1)}, u); p += n * up;
  float c = cos(uTurn), sn = sin(uTurn); mat3 R = mat3(c, 0.0, -sn, 0.0, 1.0, 0.0, sn, 0.0, c); vO = p; vQ = vec4(a, u, s, at.x); vN = R * n; vX = R * X; vY = R * Y; vP = uAt.xyz + R * p * uAt.w; gl_Position = clip(vP);
}`;
const CAP_FS = /* glsl */ `${HEAD}${SEE}${HEARD}${SKIN}
varying vec3 vP, vN, vO, vX, vY; varying vec4 vQ; uniform vec4 uAt; uniform float uTake, uStream, uOpen;
const vec3 ACID = vec3(0.13, 0.62, 0.030), DARK = vec3(0.030, 0.006, 0.012), CAP = vec3(0.98, 0.150, 0.010), WOOD = vec3(0.40, 0.070, 0.012);
vec3 round_(float s) { float x = mod(s, 6.6); return inks(0.6 + (x < 3.3 ? x : 6.6 - x)); }
float stipple(vec3 g, float shade, float pd) { // loose dots of ink, each somewhere in its own place; more of them, and larger, the darker it is
  vec3 i = floor(g); float h = hash31(i), k = hash31(i + 31.7); vec3 o = vec3(fract(h * 17.31), fract(k * 41.7), fract((h + k) * 23.1)) - 0.5; float r = 0.20 + 0.42 * shade * (0.5 + k); return smoothstep(r + pd, r - pd, length(g - i - 0.5 - o * 0.55)) * step(h, smoothstep(0.12, 0.72, shade));
}
float T, deep1, deep2, fine1, fine2; vec2 OUT_;
float caps(float a, float s) { vec2 p = lattice(CAPS, a, s - uUnfold); float h = scale_(p, OUT_); if (deep1 > 0.0) { float h1 = scale_(p * 3.0, OUT_); h += 0.26 * deep1 * fine1 * (h1 - 0.4); if (deep2 > 0.0) h += 0.14 * deep2 * fine2 * (scale_(p * 9.0, OUT_) - 0.4); } return h; }
float woven(float a, float s) { vec2 g, p = lattice(WEAVE, a, s); float h = strand(p, g); return h + 0.050 * sin(g.x * 46.0 + 1.6 * noise2(vec2(g.x * 7.0, g.y * 2.0) + floor(p) * 7.1)) * h * fine1; }
void main() {
  vec3 v = normalize(vP - uEye), n = normalize(vN), X = normalize(vX), Y = normalize(vY); if (dot(n, v) > 0.0) n = -n; T = uTrip; OUT_ = vec2(CAPS.y, -CAPS.x) / length(CAPS);
  float a = vQ.x, u = vQ.y, s = vQ.z, wide = max(vQ.w, 0.004), px = length(vP - uEye) / (uFocal * uZoom * min(uRes.x, uRes.y)) * 0.75 / uAt.w, born = smoothstep(0.02, 0.30, T), foot = 1.0 - u / CROWN;
  float cap = step(${EDGE.toFixed(1)}, u), gills = part(u, ${GILLS.toFixed(1)}, ${EDGE.toFixed(1)}) * (1.0 - cap), skirt = part(u, ${SKIRT.toFixed(1)}, ${NECK.toFixed(1)}), stem = 1.0 - max(cap, max(gills, skirt)), e = max(px * 0.8, 0.0016) / wide, h = 0.0, seam = 9.0, note = 0.0, tip = 0.5, odd = 0.0, open_ = 1.0;
  float band = exp(-pow((foot - uRing) / 0.055, 2.0)) * exp(-uRing * 0.55) * uLive; // the kick, on its way down
  deep1 = smoothstep(0.30, 0.62, T); deep2 = smoothstep(0.62, 0.90, T); vec3 col, base; float amp = 0.0, hx = 0.0, hy = 0.0;
  if (cap > 0.5) {
    float cell = wide * 6.2832 / length(CAPS); fine1 = smoothstep(4.0, 9.0, cell / px / 3.0); fine2 = smoothstep(4.0, 9.0, cell / px / 9.0); float all = smoothstep(2.5, 7.0, cell / px), edge = smoothstep(${EDGE.toFixed(1)}, ${(EDGE + 0.7).toFixed(1)}, u);
    vec2 p = lattice(CAPS, a, s - uUnfold), id = floor(p), f = fract(p) - 0.5; h = caps(a, s); hx = caps(a + e, s) - h; hy = caps(a, s + e) - h; amp = 0.42 * cell * carved() * edge * all; tip = 0.5 + 0.72 * dot(f, OUT_); odd = mod(id.x + id.y, 2.0);
    float k = mod(rank(CAPS, id), 24.0), far = clamp((CROWN - u) / ${(CROWN - EDGE).toFixed(1)}, 0.0, 1.0); note = heard(k, far * 7.0) * uLive; seam = (0.5 - max(abs(f.x), abs(f.y))) * cell; open_ = all * edge;
    vec2 f3 = fract(p * 3.0) - 0.5; float s3 = (0.5 - max(abs(f3.x), abs(f3.y))) * cell / 3.0; seam = min(seam, s3 + 0.0022 + 0.03 * (1.0 - deep1 * fine1)); 
    vec2 i3 = floor(p * 3.0); float o3 = mod(i3.x + i3.y, 2.0); col = mix(vec3(0.60, 0.030, 0.006), CAP, smoothstep(0.05, 0.62, tip)); col = mix(col, vec3(1.0, 0.42, 0.012), smoothstep(0.60, 1.0, tip) * 0.85); col *= 0.86 + 0.28 * mix(0.5, o3, deep1 * fine1); col = mix(CAP * 0.9, col, all);
  } else if (gills > 0.5) {
    float w = (u - ${GILLS.toFixed(1)}) / ${(EDGE - GILLS).toFixed(1)}, aa = smoothstep(2.0, 5.0, wide * 0.0262 / px * (1.0 + w)); h = clamp(gill(a, w), 0.0, 1.0); hx = clamp(gill(a + e, w), 0.0, 1.0) - h; amp = 0.030 * aa; h = mix(0.42, h, aa);
    float k = floor(abs(fract(a / 6.2832 + 0.5) - 0.5) * 47.9); note = heard(k, 7.0 + (1.0 - w) * 5.0) * uLive; tip = h; col = mix(vec3(0.070, 0.008, 0.010), vec3(0.96, 0.33, 0.045), pow(h, 1.3)); col *= 0.55 + 0.55 * w;
  } else if (skirt > 0.5) {
    float hem = 1.0 - abs(u - ${HEM.toFixed(1)}) / ${(HEM - SKIRT).toFixed(1)}, x = fract(a / 6.2832 * 72.0) - 0.5, k = mod(floor(a / 6.2832 * 24.0 + 0.5), 24.0); h = 0.5 + 0.5 * cos(x * 6.2832); hx = 0.5 + 0.5 * cos((x + e * 11.46) * 6.2832) - h; amp = 0.010; note = heard(k, 9.0 + hem * 3.0) * uLive; tip = hem;
    col = mix(WOOD * 1.3, vec3(0.98, 0.40, 0.030), smoothstep(0.1, 1.0, hem)) * (0.72 + 0.35 * h); seam = min(abs(x) * wide * 0.0873 + 0.004 + 0.02 * (1.0 - hem), abs(hem - 0.86) * 0.32);
  } else {
    float cell = wide * 6.2832 / length(WEAVE); fine1 = smoothstep(18.0, 45.0, cell / px); vec2 p = lattice(WEAVE, a, s), id = floor(p), g; h = woven(a, s); strand(p, g); hx = woven(a + e, s) - h; hy = woven(a, s + e) - h; float in_ = smoothstep(0.6, 2.2, u) * smoothstep(${(GILLS + 0.2).toFixed(1)}, ${(NECK + 0.4).toFixed(1)}, u); amp = 0.30 * cell * carved() * in_; odd = mod(id.x + id.y, 2.0); open_ = in_;
    note = heard(mod(rank(WEAVE, id), 24.0), 12.0 + (1.0 - u / ${SKIRT.toFixed(1)}) * 9.0) * uLive; seam = abs(0.47 - abs(g.x)) * cell; tip = h; col = mix(WOOD * 0.42, vec3(0.74, 0.150, 0.016), h) * (0.82 + 0.30 * noise2(vec2(g.x * 15.0, g.y * 2.4) + id * 3.7));
  }
  { vec2 sl = clamp(vec2(hx, hy) * amp / (e * wide), -1.6, 1.6); n = normalize(n - X * sl.x - Y * sl.y * (dot(cross(X, Y), n) > 0.0 ? 1.0 : 1.0)); if (dot(n, v) > 0.0) n = normalize(n - v * dot(n, v) * 1.02); }
  // late, its own inks: two that stream and answer each other scale by scale, and turn with the angle one sees them at
  float face_ = max(dot(n, -v), 0.0), take = smoothstep(-0.12, 0.12, uTake * 1.25 - foot - 0.10 * noise2(vec2(a * 4.0, u))), iris = smoothstep(0.35, 0.80, T); vec3 s1 = round_(foot * 4.6 - uStream + 1.3 * (1.0 - face_)), s2 = round_(foot * 4.6 - uStream + 2.8 + 1.3 * (1.0 - face_));
  vec3 L = normalize(vec3(0.80, 0.42, -0.42)); float dif = dot(n, L); col = mix(col, (mix(s2 * 0.55, s1, odd * 0.80 + 0.20 * tip) + 0.03) * (0.85 + 0.95 * tip), take * (gills > 0.5 ? 0.65 : 0.92));
  col = mix(col, col * 0.55 + round_(2.2 + 2.4 * (1.0 - face_) + 0.7 * tip - uStream) * 0.62, iris * pow(1.0 - face_, 1.4) * 0.75 * (1.0 - take));
  col = mix(vec3(dot(col, vec3(0.45, 0.45, 0.1))) * vec3(0.55, 0.60, 0.95), col, 0.25 + 0.75 * born) * mix(0.55, 1.0, born);
  float under_ = max(gills * (0.55 - 0.25 * (u - ${GILLS.toFixed(1)}) / ${(EDGE - GILLS).toFixed(1)}), stem * smoothstep(8.0, 11.0, u) * 0.45 + part(u, ${NECK.toFixed(1)}, ${GILLS.toFixed(1)}) * 0.7) , low = 1.0 - smoothstep(0.35, 0.95, h); 
  float shade = sat(0.56 - 0.84 * dif + 0.45 * under_ + (gills > 0.5 ? 0.35 * low : 0.16 * low * open_)), pd = px / 0.0100, dots = max(stipple(vO / 0.0100, shade, pd), stipple(vO.yzx * mat3(0.8, 0.6, 0.0, -0.6, 0.8, 0.0, 0.0, 0.0, 1.0) / 0.0145 + 7.3, shade, pd * 0.69)); dots = mix(dots, smoothstep(0.1, 0.95, shade), smoothstep(0.30, 0.7, pd));
  vec3 lit = col * (0.52 + 0.68 * max(dif, 0.0)); lit = mix(lit, DARK + col * 0.09, dots * mix(0.90, 0.62, take));
  float gloss = pow(max(dot(n, normalize(L - v)), 0.0), 34.0) * (cap * 0.42 + stem * 0.14 + skirt * 0.10); lit += vec3(1.0, 0.72, 0.45) * gloss * born;
  // the seams: a dark lip and the acid green in it; it brightens as its channel sounds, and most of all as the kick passes
  vec3 acid = mix(ACID, round_(foot * 3.0 - uStream + 1.0) * 1.1 + 0.02, smoothstep(0.62, 0.85, T)); float power = 1.5 * note * note + 0.9 * note + 1.9 * band, th = 0.0042 + 0.0020 * min(power, 1.5), line = smoothstep(th + px, th - px, seam) * open_, lip = smoothstep(th + 0.010 + px, th, seam) * open_;
  lit = mix(lit, DARK * 0.6, lip * 0.70); lit = mix(lit, acid * (mix(0.30, 0.50, born) + power), line * min(1.0, 2.0 * th / px));
  lit += acid * (gills > 0.5 ? pow(h, 2.0) * (0.05 + 0.85 * note + 0.95 * band) : h * h * (0.10 * note + 0.22 * band)) * (0.35 + 0.65 * born) + col * band * 0.45 * h; // the gills carry the light themselves
  float rim = pow(1.0 - max(dot(normalize(vN) * sign(-dot(vN, v)), -v), 0.0), 2.8); lit += (vec3(1.0, 0.06, 0.36) * smoothstep(-0.2, 0.9, vN.z) * 0.7 + vec3(0.02, 0.22, 0.75) * smoothstep(0.1, 0.9, abs(vN.x)) * 0.42) * rim * born;
  gl_FragColor = vec4(aces(lit * 1.18), 1.0);
}`;

const step01 = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export default {
  name: "Tantra",
  still: 1,
  scale: 1.6,
  samples: 4,
  uniforms: { uPast: pastOf, uNow: 0, uEye: (T) => new T.Vector3(), uCam: (T) => new T.Matrix3(), uFocal: 1.0, uFlow: 0, uWave: 0, uTall: 1, uFoot: 0, uGlow: 0, uHigh: 0, uWay: null, uTake: 0, uTrip: 0, uStream: 0, uRing: 9, uOpen: 0, uUnfold: 0, uWoven: 0, uBreath: 0, uTurn: 0, uLevel: () => new Array(24).fill(0), uAt: (T) => new T.Vector4(0, FOOT, STAND, TALL) },
  build(THREE, scene, U, state) {
    fetchData("data/tantra/score.bin", "arrayBuffer").then((b) => { state.score = new Uint8Array(b); }).catch(() => {});
    scene.children[0].visible = false; const own = (state.own = scene.children[0].material.uniforms), add = (geo, vs, fs, more = {}) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...U, ...own, ...more }, vertexShader: vs, fragmentShader: fs, side: THREE.DoubleSide, toneMapped: false })); m.frustumCulled = false; scene.add(m); return m; };
    // the surface: rings of points, so many to a square, from the point out past us
    const PER = 10, K = AROUND * PER, way = []; let z = TIP - 0.12; const NEAR = -4.9;
    while (z > NEAR) { const r = radius(z), e = 0.01, dr = (radius(z - e) - radius(z + e)) / (2 * e); way.push(z, r, dr, 0); z -= (Math.PI * 2 * r) / AROUND / 8 / Math.hypot(1, dr); }
    own.uWay.value = Object.assign(new THREE.DataTexture(new Float32Array(way), way.length / 4, 1, THREE.RGBAFormat, THREE.FloatType), { needsUpdate: true });
    const n = way.length / 4 + 16, A = new Float32Array(n * (K + 1) * 2), I = new Uint32Array((n - 1) * K * 6); let q = 0; // (from two squares before the point: they move on by up to two)
    for (let j = 0; j < n; j += 1) for (let k = 0; k <= K; k += 1) { const i = j * (K + 1) + k, h = i - K - 1; A[i * 2] = k / PER; A[i * 2 + 1] = j / 8 - 2; if (j && k < K) { I.set([h, i, h + 1, h + 1, i, i + 1], q); q += 6; } }
    const g = new THREE.BufferGeometry(); g.setAttribute("aAt", new THREE.BufferAttribute(A, 2)); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * (K + 1) * 3), 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); add(g, FIELD_VS, FIELD_FS);
    // the mushroom, one piece from foot to crown
    const M = CROWN * 18, W = 540, both = [OPEN, SHUT].map((list) => { const c = new THREE.SplineCurve(list.map(([x, y]) => new THREE.Vector2(x, y))), at = []; let s = 0; for (let k = 0; k <= M; k += 1) { const q = c.getPoint(k / M), b = k ? at[k - 1] : null, wide = Math.max(0, q.x); if (b) s += Math.hypot(wide - b[0], q.y - b[1]) / Math.max(0.006, 0.5 * (wide + b[0])); at.push([wide, q.y, s]); } const zero = at[EDGE * 18][2]; for (const q of at) q[2] -= zero; return at; }), [A1, A2] = both, O = [], Q = [], V = [], S = [], R = [], X = [];
    for (let j = 0; j <= M; j += 1) { const b = Math.max(0, j - 1), f = j ? 0 : 1; for (let k = 0; k <= W; k += 1) { O.push(A1[j][0], A1[j][1], 0, (j / M) * CROWN); Q.push(A2[j][0], A2[j][1], 0, f ? A1[0][1] : A1[b][1]); V.push(f ? A2[0][0] - 0.01 : A2[b][0], A2[b][1], f ? A1[0][0] - 0.01 : A1[b][0]); S.push(A1[j][2], A2[j][2]); R.push((k / W - 0.5) * Math.PI * 2); if (j && k < W) { const i = j * (W + 1) + k, h = i - W - 1; X.push(h, i, h + 1, h + 1, i, i + 1); } } }
    const body = new THREE.BufferGeometry(); body.setAttribute("aO", new THREE.Float32BufferAttribute(O, 4)); body.setAttribute("aU", new THREE.Float32BufferAttribute(Q, 4)); body.setAttribute("position", new THREE.Float32BufferAttribute(V, 3)); body.setAttribute("aS", new THREE.Float32BufferAttribute(S, 2)); body.setAttribute("aT", new THREE.Float32BufferAttribute(R, 1)); body.setIndex(X); add(body, CAP_VS, CAP_FS);
    state.v = new THREE.Vector3(); state.m = new THREE.Matrix4(); state.up = new THREE.Vector3(0, 1, 0); state.ready = true;
  },
  frame(own, U, L, sec, state) {
    const env = listen(state, own, (L.now ?? START) - START), live = U.uLive.value, p = U.uProg.value, lv = own.uLevel.value; if (!state.ready) return;
    for (let c = 0; c < 24; c += 1) lv[c] += (env[c] * live - lv[c]) * (1 - Math.exp(-sec / (env[c] > lv[c] ? 0.03 : 0.26)));
    const T = (own.uTrip.value = p ** 0.92); // the trip: it only builds, all the way to the end
    own.uFlow.value = (state.flow = ((state.flow || 0) + sec * live * (0.55 + 0.75 * T)) % 2); own.uWave.value = U.uBeats.value; own.uTall.value = 0.25 + 1.55 * step01(0.12, 0.90, T); own.uStream.value += sec * live * (0.25 + 1.1 * step01(0.5, 1.0, T)) * step01(0.48, 0.60, T);
    own.uGlow.value += (U.uPad.value * live - own.uGlow.value) * (1 - Math.exp(-sec / 0.8)); own.uTake.value = step01(0.82, 0.975, p);
    own.uRing.value = Math.min(9, (L.sinceKick ?? 9) / Math.max(0.3, L.beatLen || 0.42) * 0.95); // the kick runs from its crown to its foot within its beat
    own.uOpen.value = 0.16 + 0.84 * step01(0.0, 0.62, p); own.uUnfold.value += sec * live * (0.035 + 0.11 * T); own.uWoven.value += sec * live * 0.9; own.uBreath.value = step01(0.10, 0.80, T); // it opens; its scales travel out; it breathes
    // we stand straight before it, and go slowly nearer; only the idol turns a little, one way and the other
    const tall = U.uRes.value.x < U.uRes.value.y, far = (4.9 - 1.15 * step01(0, 1, p)) * (tall ? 1.28 : 1), mid = FOOT + 1.24 * TALL; own.uTurn.value = 0.30 * Math.sin(p * 11 + 0.4); own.uFoot.value = 1; own.uHigh.value = mid;
    const eye = own.uEye.value.set(0, -0.02, STAND - far); state.m.lookAt(eye, state.v.set(0, mid * 0.72, STAND), state.up); own.uCam.value.setFromMatrix4(state.m); own.uFocal.value = 1.20;
  },
  fs: "vec3 scene(vec2 p) { return vec3(0.0); }",
};
