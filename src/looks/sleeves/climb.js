// The way from Tetragrammaton's hall up to Juno's shrine, shared by the two scenes: the hall becomes a grand stairway,
// climbs through the track's break and its build, levels out, and ends in an open mouth at the top of the temple, on
// the drop. Both scenes measure from the same mouth and look with the same eye, so the shrine is really there, outside.
export const SPEED = 7.2, OUT = 216.8, MOUTH = 90 + OUT * SPEED; // metres a second; when the mouth is reached, seconds into the track; and where it is
export const STEEP = 0.72, FROM = MOUTH - 150, IN = 26, TOP = MOUTH - 29, OVER = 20, STEP = 0.44; // how steep; where the climb begins and over how long it bends; the same at the top; a step's depth
export const EDGE = 38.6, FOCUS = 0.68; // the mouth in the shrine's own measure (z); how the hall's eye sees
const area = (x, l) => { if (x <= 0) return 0; if (x >= l) return x - l / 2; const u = x / l; return l * u * u * u * (1 - u / 2); };
export const rise = (d) => STEEP * (area(d - FROM, IN) - area(d - TOP, OVER));
export const RISE = /* glsl */ `
float area_(float x, float l) { float u = clamp(x / l, 0.0, 1.0); return l * u * u * u * (1.0 - u * 0.5) + max(0.0, x - l); }
float rise(float d) { return ${STEEP.toFixed(3)} * (area_(d - ${FROM.toFixed(3)}, ${IN.toFixed(1)}) - area_(d - ${TOP.toFixed(3)}, ${OVER.toFixed(1)})); }
float steep(float d) { return ${STEEP.toFixed(3)} * (smoothstep(0.0, ${IN.toFixed(1)}, d - ${FROM.toFixed(3)}) - smoothstep(0.0, ${OVER.toFixed(1)}, d - ${TOP.toFixed(3)})); }
`;
// where the eye is, for whoever draws what lies outside: on (the hall is being drawn), how far the mouth still is, how
// high the eye stands over the terrace, how far it looks up, and the part of the picture the mouth takes (0..1)
export const ride = { on: false, left: 0, high: 1.7, look: 0, box: [0, 0, 1, 1], listen: null, floor: null }; // and the hall's ears, and the lights of its floor

// The way in, shared with the third eye (chakra.js): the eye's frames and the hall's gates are one tunnel, one behind another at the same
// distance, and we go through it with one camera. way(t): how far we are, t seconds into the hall's track; before it (t under 0) we start from
// almost standing, at the lids, and are at the hall's own speed when its track begins.
export const PER = SPEED * 2 * 0.41678, GATE0 = 90 + SPEED * 177.951; // from gate to gate (two beats), and where one of them stands (measured from the kicks)
export const LIDS = 36, SLOW = 0.1044; // seconds before the hall's track when we are at the lids, and how fast then (metres a second)
export const way = (t) => { if (t >= 0) return 90 + t * SPEED; const l = Math.min(LIDS, -t), u = 1 - l / LIDS; return 90 + SLOW * t - (SPEED - SLOW) * LIDS * ((1 - u ** 6) - (5 / 7) * (1 - u ** 7)); };
export const PETALS = 9, HALLWAY = GATE0 - PER * Math.round((GATE0 - 75) / PER); // how many of them are still the eye's; where the first that is a gate stands
export const entry = { t: null }; // the eye's clock, while the hall is seen from inside it
