// Fold: one sheet folded in a zigzag (Miura-ori), lit by a single lamp and seen in perspective, drawn
// per pixel on the GPU. Long straight creases, flat parallelogram faces: the faces toward the lamp lit
// in UV ink, the faces away in deep shade, dark hairline valleys, ridges that catch the light.
// Music: every column of the sheet listens to one band (bass in the middle, air at the edges): a loud
// band folds its column deeper and flattens its ridge into a glossy strip. Sub deepens every fold;
// each kick sends a fold wave across the sheet and pumps it like an accordion; the lead bends the
// zigzag; pads curve the sheet; hats sparkle along the ridges; acid drifts the colour. Each bar the
// lamp cuts to a new place and the sheet tilts to a new pose; each phrase it turns and refolds to a new
// count. Builds tighten the folds; a drop unfolds it over the whole screen. Calm: a narrow strip.
// Pause: the sheet folds up into a small packet that turns slowly under the lamp; play unfolds it.

import { hash01 } from "../core/util.js";
import { driveLook } from "../core/drive.js";
import { createFlavour } from "../gfx/flavour.js";
import { log, describeError } from "../core/log.js";
import { spectrum } from "../core/spectrum.js";
import { inkSets } from "../gfx/inks.js";

const TAU = Math.PI * 2;
const RENDER = 1; // full resolution: the field is cheap and the creases must stay razor sharp
const NSETS = 8;
const CAMERA = 2.6; // eye distance, in units of half the shorter side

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
uniform vec2 uExt;       // the sheet's half size
uniform vec2 uPer;       // fold period: across (columns) and along (rows)
uniform float uSkew;     // how far the zigzag leans
uniform float uDepth;    // fold steepness
uniform float uBandW;    // half width the 24 bands spread over
uniform float uSpec[24];
uniform vec4 uWave;      // the last two kick waves: position, energy, position, energy
uniform vec3 uSun;       // the lamp over the sheet: x, y, height
uniform vec3 uBend;      // the sheet's large curve: amount, frequency, phase
uniform vec3 uInkA;      // lit ink
uniform vec3 uInkB;      // deep ink
uniform vec3 uInkC;      // light accent
uniform vec3 uInkD;      // the next set's lit ink, 60 degrees on: columns drift between the two
uniform float uHueT;
uniform float uGlow;
uniform float uSat;
uniform float uGlint;
uniform float uNeon;
uniform float uTwinkle;
uniform float uTop;
uniform float uPool;     // how tightly the lamp's pool of light falls off
out vec4 frag;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main() {
  vec2 p = (gl_FragCoord.xy - uCenter) / uUnit;
  // the eye's ray onto the tilted sheet
  float cx = cos(uTilt.x), sx = sin(uTilt.x), cy = cos(uTilt.y), sy = sin(uTilt.y);
  vec3 Ux = vec3(cy, 0.0, -sy);
  vec3 Uy = vec3(sy * sx, cx, cy * sx);
  vec3 N = vec3(sy * cx, -sx, cy * cx);
  vec3 E = vec3(0.0, 0.0, uTilt.z);
  vec3 d = vec3(p, -uTilt.z);
  float dn = min(dot(d, N), -1e-4);
  vec3 X = E + (-dot(E, N) / dn) * d;
  vec2 w = vec2(dot(X, Ux), dot(X, Uy));
  vec2 q = vec2(uRot.x * w.x + uRot.y * w.y, -uRot.y * w.x + uRot.x * w.y);

  // the fold: rows zigzag the columns sideways; a column rises from a valley to a ridge and back
  float ry = q.y / uPer.y;
  float zig = 1.0 - abs(2.0 * fract(ry) - 1.0);
  float zs = fract(ry) < 0.5 ? 1.0 : -1.0;
  float c = (q.x + uSkew * uPer.x * (zig - 0.5)) / uPer.x;
  // every screen-space rate first, before anything branches
  vec2 fq = fwidth(q);
  float pxq = max(max(fq.x, fq.y), 1e-5);
  float fwc = max(fwidth(c), 1e-5);
  float fwr = max(fwidth(ry * 2.0), 1e-5);

  float col = floor(c);
  float fc = c - col;
  float ti = 1.0 - abs(2.0 * fc - 1.0);
  float ts = fc < 0.5 ? 1.0 : -1.0;

  // each column listens to its band: bass in the middle, air at the edges
  float colX = (col + 0.5) * uPer.x;
  int bi = int(clamp(abs(colX) / max(uBandW, 1e-3), 0.0, 1.0) * 23.0 + 0.5);
  float band = uSpec[bi];
  float r0 = (colX - uWave.x) / (1.7 * uPer.x);
  float r1 = (colX - uWave.z) / (1.7 * uPer.x);
  float wv = uWave.y * exp(-r0 * r0) + uWave.w * exp(-r1 * r1);
  float amp = uDepth * (0.45 + 1.0 * band + 0.9 * wv);
  // a loud column flattens its ridge into a glossy strip
  float top = 1.0 - uTop * smoothstep(0.45, 0.95, band) * 0.6;
  bool plateau = ti > top;

  // the face's slope (planar facets), plus the sheet's large curve
  float gx = plateau ? 0.0 : amp * ts;
  float gy = plateau ? 0.0 : amp * ts * uSkew * uPer.x * 2.0 * zs / uPer.y;
  float bArg = q.y * uBend.y + uBend.z;
  gx -= uBend.x * sin(bArg) * 0.32 * sin(q.x * 0.8);
  gy += uBend.x * uBend.y * cos(bArg) * (0.6 + 0.4 * cos(q.x * 0.8));
  vec3 nl = normalize(vec3(-gx, -gy, 1.0));
  vec2 nw = vec2(uRot.x * nl.x - uRot.y * nl.y, uRot.y * nl.x + uRot.x * nl.y);
  vec3 n = normalize(Ux * nw.x + Uy * nw.y + N * nl.z);

  // one lamp hanging over the sheet
  vec3 lamp = Ux * uSun.x + Uy * uSun.y + N * uSun.z;
  vec3 Ld = normalize(lamp - X);
  vec3 V = normalize(E - X);
  float diff = dot(n, Ld);
  float spec = pow(max(dot(n, normalize(Ld + V)), 0.0), 60.0);
  vec2 toSun = w - uSun.xy;
  float near = exp(-dot(toSun, toSun) * uPool);

  // inks: a lit ink that drifts across the columns, a deep ink in the shade, a light accent
  float m = 0.5 + 0.5 * sin(colX * 1.1 + uHueT);
  float m2 = 0.5 + 0.5 * sin(q.y * 0.9 - uHueT * 0.7 + colX * 0.3);
  float m3 = 0.5 + 0.5 * sin(colX * 0.37 - uHueT * 0.6 + q.y * 0.21);
  vec3 lit = mix(mix(uInkA, uInkD, m3), uInkB, m * 0.55);
  vec3 accent = mix(uInkC, uInkA, m2 * 0.5);
  vec3 shade = mix(uInkB, uInkC, 0.4) * 0.09;
  vec3 mid = mix(lit, accent, 0.45) * 0.5;
  float k = clamp(diff * 1.15, 0.0, 1.0);
  vec3 face = k < 0.5 ? mix(shade, mid, k * 2.0) : mix(mid, lit * 1.35, (k - 0.5) * 2.0);
  face *= (0.14 + 1.1 * near) * (0.7 + 0.6 * band); // a pool of light on black; loud columns glow
  if (plateau) face = mix(lit, accent, 0.4) * (0.3 + 1.2 * near) * (0.9 + 0.5 * band);
  face += mix(lit, vec3(1.0), 0.5) * spec * (plateau ? 1.6 : 1.1) * (0.4 + 0.9 * near);
  face *= 1.0 + wv * 0.9 * k; // the kick wave lights the faces it passes

  // creases: dark hairline valleys and row folds; ridges and strip edges catch the lamp
  float dv = min(fc, 1.0 - fc) / fwc;
  float dr = abs(fc - 0.5) / fwc;
  float frr = fract(ry * 2.0);
  float dz = min(frr, 1.0 - frr) / fwr;
  face *= mix(0.06, 1.0, clamp(dv - 0.35, 0.0, 1.0)) * mix(0.25, 1.0, clamp(dz * 1.2 - 0.25, 0.0, 1.0));
  float ridge = plateau ? 0.0 : clamp(1.0 - dr / 0.9, 0.0, 1.0);
  float topLine = top < 0.999 ? clamp(1.0 - abs(ti - top) / (2.0 * fwc) / 0.8, 0.0, 1.0) : 0.0;
  float sparkle = step(1.0 - uGlint * 0.45, hash(vec2(col, floor(ry * 2.0)) + floor(uTwinkle * 9.0)));
  vec3 neonC = mix(lit, vec3(1.0), 0.35);
  face += neonC * (ridge * (uNeon * (0.25 + 0.9 * near) + sparkle * 1.6) + topLine * 0.5 * uNeon);

  // the paper's edge: crisp, with a fine bright rim
  float edge = min(uExt.x - abs(q.x), uExt.y - abs(q.y));
  float inside = clamp(edge / pxq + 0.5, 0.0, 1.0);
  face += neonC * clamp(1.0 - edge / pxq / 1.2, 0.0, 1.0) * 0.45;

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

const UNIFORMS = ["uInkD", "uPool", "uCenter", "uUnit", "uTilt", "uRot", "uExt", "uPer", "uSkew", "uDepth", "uBandW", "uSpec", "uWave", "uSun", "uBend", "uInkA", "uInkB", "uInkC", "uHueT", "uGlow", "uSat", "uGlint", "uNeon", "uTwinkle", "uTop"];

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
  let cols = 11; // columns across the screen, refolding toward colsGoal
  let colsGoal = 11;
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
  const waves = [
    { age: 9, e: 0, dir: 1 },
    { age: 9, e: 0, dir: 1 },
  ];
  let spread = 40;
  let hueBase = 18;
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
          const options = heat > 0.6 ? [14, 17, 21] : heat > 0.35 ? [10, 12, 15] : [7, 9, 11];
          colsGoal = options[Math.floor(hash01(kickBeats, 87) * 3) % 3];
          rowGoal = 0.7 + hash01(kickBeats, 88) * 0.7;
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

    const fixed = app.lookUser.folds || 0; // Folds: a fixed count (4-16 -> 6-24 columns), or Auto
    if (fixed) colsGoal = fixed * 1.5;
    cols += (colsGoal - cols) * Math.min(1, 0.05 * dt * look.morph);
    rowRatio += (rowGoal - rowRatio) * Math.min(1, 0.04 * dt * look.morph);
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
    const playX = (0.5 * halfW + (diag * 1.3 - 0.5 * halfW) * cover) * look.zoom;
    const playY = (0.32 + (diag * 1.3 - 0.32) * Math.pow(cover, 1.25)) * look.zoom;
    const idle = (intro ? 0.17 + (L.pulse || 0) * 0.02 : 0.2) * Math.max(look.zoom, 0.9) * (1 + 0.05 * Math.sin(idleT * 0.9));
    const k = Math.min(1, (hold ? 0.095 : 0.2) * dt);
    extX += (playX * (1 - rest) + idle * rest - extX) * k;
    extY += (playY * (1 - rest) + idle * rest - extY) * k;
    // fold size: set by the screen, squeezed by builds and the kick (an accordion), and when the sheet
    // is smaller than four columns it folds up with it
    const pump = 1 - sm.pop * 0.07 * look.motion;
    const playPer = ((2 * halfW) / cols) * look.zoom * pump * (1 - tension * 0.22);
    const perX = Math.min(playPer, extX / 2);
    const perY = perX * rowRatio;
    const bandW = Math.max(perX * 2, Math.min(extX, halfW));
    const depth = (intro ? 0.85 + (L.pulse || 0) * 0.3 : 0.5 + sm.sub * 1.15 + sm.pop * 0.1) * look.depth * (hold ? 1.15 : 1);
    const wavePos = (wv) => wv.dir * (-bandW - 2 * perX + (wv.age * (2 * bandW + 4 * perX)) / (lv.beatLen * 0.6));
    const waveE = (wv) => wv.e * Math.exp(-wv.age * 1.8) * (1 - rest);
    const sunR = (0.45 + sm.mid * 0.5) * (1 - sceneRest * 0.4) * (hold ? 0.8 : 1);
    const sunW = sunA + 0.15 * Math.sin(bendT * 1.7) * sm.mid; // the mids keep the lamp alive between cues
    const lookGlow = look.glow + (app.lookUser.glow - look.glow) * (1 - wake);
    const glow = (1.0 + heat * 0.15 + sm.pop * (0.14 + heat * 0.16)) * lookGlow * (1 - sceneRest * 0.3) * (intro ? 1 + (L.pulse || 0) * 0.25 : 1);

    const pw = Math.max(1, Math.floor(view.pxW * RENDER));
    const ph = Math.max(1, Math.floor(view.pxH * RENDER));
    gfx.resize(pw, ph);
    gfx.draw((gl, u) => {
      gl.uniform2f(u.uCenter, pw / 2, ph / 2);
      gl.uniform1f(u.uUnit, Math.min(pw, ph) / 2);
      gl.uniform3f(u.uTilt, tiltX, tiltY, CAMERA);
      gl.uniform2f(u.uRot, Math.cos(angle), Math.sin(angle));
      gl.uniform2f(u.uExt, extX, extY);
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
    key() {
      return null;
    },
    dispose() {
      if (gfx) gfx.show(false);
    },
  };
}
