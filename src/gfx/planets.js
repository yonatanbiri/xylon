// Planets passing by on a flight through space, and the fine, still stars behind them (Three.js passed in).
//
// createPlanets: a handful of small worlds in flight at once, psychedelic, every one different: banded gas
// giants, marbled swirls, spotted moons, ocean worlds, ice giants and lava worlds, in colours drawn fresh
// each time (magenta, acid green, cyan, orange, violet...), round or squashed, some ringed, some with a moon
// of their own. Each comes up out of the distance beside the flight line at its own size and speed, grows
// as it nears and slides past the edge of the screen, lit from behind the camera with a glowing rim. The
// look calls launch() when it wants one and update() each frame with how far it has flown.
//
// createStars: a few thousand fine stars on a far sphere, of different warmths and brightness, steady (no
// twinkle), so the black reads as deep space.

const NOISE = /* glsl */ `
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n3(p); p = p * 2.02 + 7.3; a *= 0.5; } return s; }`;

const PLANET_VS = /* glsl */ `
varying vec3 vP;
varying vec3 vN;
varying vec3 vW;
void main() {
  vP = position;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const PLANET_FS = /* glsl */ `
uniform float uKind, uSeed, uSpin, uFade;
uniform vec3 uSun, uA, uB, uC, uAtmo;
uniform vec4 uVar; // each planet its own: feature scale, swirl, band count, contrast
varying vec3 vP;
varying vec3 vN;
varying vec3 vW;
${NOISE}
// ---- the solar system's own planets, in their true colours (display values, measured from spacecraft
// images), each with its real features. No atan anywhere: every streak and spot is placed with 3D noise
// and tangent frames, so there is no seam.
vec3 gGlow; // light of its own (Earth's cities on the night side)
float gSea; // where the sun can glint (Earth's oceans)
// a spot's own frame on the sphere: east and north at the point (latitude as sin, longitude in radians)
vec3 spotQ(vec3 p, float sl, float lon, vec2 rad) {
  float cl = sqrt(1.0 - sl * sl);
  vec3 d = vec3(cl * cos(lon), sl, cl * sin(lon));
  vec3 e = normalize(vec3(d.z, 0.0, -d.x));
  vec3 n = cross(d, e);
  return vec3(dot(p, e) / rad.x, dot(p, n) / rad.y, dot(p, d));
}
float crater(vec3 c, float sd) {
  vec3 ci = floor(c);
  vec3 o = 0.3 + 0.4 * vec3(h3(ci + sd), h3(ci + sd + 3.1), h3(ci + sd + 7.7));
  float R = 0.1 + 0.15 * h3(ci + sd + 11.3);
  float d = length(fract(c) - o) / R;
  float sh = -0.2 * smoothstep(1.0, 0.7, d) + 0.22 * smoothstep(0.75, 1.0, d) * smoothstep(1.35, 1.0, d);
  return sh * (0.25 + 0.75 * h3(ci + sd + 23.0)) * step(0.25, h3(ci + sd + 17.0)); // old craters worn soft
}
float belt(float y, float c, float w) { return smoothstep(w, w * 0.35, abs(y - c)); }
vec3 solar(vec3 p) {
  float k = uKind;
  float sd = uSeed;
  gGlow = vec3(0.0);
  gSea = 0.0;
  if (k < 11.5) {
    // Mercury: grey-brown rock, cratered on every scale, one young crater bright with rays
    vec3 c = mix(vec3(0.36, 0.34, 0.32), vec3(0.58, 0.55, 0.51), fbm(p * 3.0 + sd));
    c = mix(c, vec3(0.5, 0.48, 0.45), smoothstep(0.55, 0.62, fbm(p * 1.6 + sd + 5.0)) * 0.6); // smooth plains
    float cr = crater(p * 3.0 + sd, 1.0) + crater(p * 6.5 + sd, 2.0) + crater(p * 6.5 + sd + 0.5, 4.0) * 0.8 + crater(p * 14.0 + sd, 3.0) * 0.7 + crater(p * 28.0 + sd, 5.0) * 0.5;
    vec3 q = spotQ(p, 0.3, sd + 2.0, vec2(1.0));
    float rq = length(q.xy);
    float ray = q.z > 0.0 ? smoothstep(0.42, 0.03, rq) * smoothstep(0.58, 0.72, fbm(vec3(q.xy / max(0.02, rq) * 4.0, sd))) + smoothstep(0.08, 0.02, rq) : 0.0;
    return c * (1.0 + cr) + vec3(0.3) * ray * 0.45;
  }
  if (k < 12.5) {
    // Venus: one thick pale veil, the faintest chevrons in it
    float sw = fbm(vec3(p.x * 1.3 + p.y * 2.5, p.y * 6.0, p.z * 1.3) + sd);
    return mix(vec3(0.93, 0.86, 0.68), vec3(0.82, 0.72, 0.52), smoothstep(0.35, 0.75, sw) * 0.55) * (0.96 + 0.06 * fbm(p * 9.0 + sd));
  }
  if (k < 13.5) {
    // Earth: deep oceans, continents (forest, grassland, desert, mountains), ice at the poles, swirling
    // weather, and its cities lit on the night side
    vec3 q = p * 2.0 + sd;
    q += (vec3(n3(q * 1.3), n3(q * 1.3 + 5.2), n3(q * 1.3 + 9.1)) - 0.5) * 0.9;
    float e = fbm(q);
    float land = smoothstep(0.515, 0.53, e);
    float lat = abs(p.y);
    vec3 ocean = mix(vec3(0.015, 0.05, 0.16), vec3(0.03, 0.14, 0.3), smoothstep(0.4, 0.515, e));
    float dry = clamp(smoothstep(0.12, 0.28, lat) * smoothstep(0.58, 0.4, lat) * 1.3 + (fbm(q * 2.5 + 3.0) - 0.5) * 1.2, 0.0, 1.0);
    vec3 lc = mix(mix(vec3(0.1, 0.19, 0.07), vec3(0.28, 0.31, 0.15), fbm(q * 4.0)), vec3(0.67, 0.55, 0.37), dry);
    lc = mix(lc, vec3(0.36, 0.31, 0.27), smoothstep(0.62, 0.7, e));
    lc = mix(lc, vec3(0.42, 0.45, 0.38), smoothstep(0.62, 0.8, lat)); // tundra
    vec3 col = mix(ocean, lc * (0.85 + 0.3 * fbm(q * 9.0)), land);
    float ice = smoothstep(0.84, 0.9, lat + 0.06 * (fbm(q * 3.0) - 0.5));
    col = mix(col, vec3(0.9, 0.93, 0.96), ice);
    vec3 cq = p * 2.6 + sd * 1.7 + vec3(uSpin * 0.25, 0.0, 0.0);
    cq += (vec3(fbm(cq + 1.0), fbm(cq + 4.0), fbm(cq + 7.0)) - 0.5) * 1.8;
    float cl = smoothstep(0.52, 0.76, fbm(cq * 1.7)) * (0.55 + 0.45 * smoothstep(0.05, 0.3, abs(lat - 0.45) + 0.1));
    col = mix(col, vec3(0.95, 0.96, 0.97), cl * 0.92);
    gSea = (1.0 - land) * (1.0 - cl) * (1.0 - ice);
    float city = land * (1.0 - ice) * (1.0 - dry * 0.7) * smoothstep(0.62, 0.8, n3(p * 70.0 + sd)) * smoothstep(0.45, 0.7, fbm(q * 3.0 + 9.0));
    gGlow = vec3(1.0, 0.62, 0.28) * city * (1.0 - cl) * 0.9;
    return col;
  }
  if (k < 14.5) {
    // Mars: butterscotch dust, dark basaltic plains, the long canyon, white caps
    float n = fbm(p * 2.6 + sd);
    vec3 c = mix(vec3(0.74, 0.44, 0.25), vec3(0.42, 0.25, 0.16), smoothstep(0.47, 0.62, n));
    c *= 0.82 + 0.32 * fbm(p * 11.0 + sd);
    vec3 v = spotQ(p, -0.15, sd + 1.0, vec2(0.55, 0.035));
    float can = v.z > 0.0 ? smoothstep(1.0, 0.3, abs(v.y + 0.25 * sin(v.x * 2.5)) ) * smoothstep(1.0, 0.7, abs(v.x)) : 0.0;
    c *= 1.0 - 0.45 * can;
    c = mix(c, vec3(0.95, 0.94, 0.92), smoothstep(0.88, 0.94, abs(p.y) + 0.05 * n));
    return c;
  }
  if (k < 15.5) {
    // Jupiter: cream zones and rust-brown belts, torn at their edges, fine streaks, the Great Red Spot in
    // its pale hollow, white ovals to the south, grey poles
    float t = fbm(vec3(p.x * 3.0, p.y * 10.0, p.z * 3.0) + sd) - 0.5;
    float w = fbm(vec3(p.x * 10.0, p.y * 42.0, p.z * 10.0) + sd * 1.3) - 0.5;
    float y = p.y + t * 0.05 + w * 0.028;
    float lon = fbm(vec3(p.x * 5.0, p.y * 16.0, p.z * 5.0) + sd + 9.0); // each band changes along its length
    vec3 c = mix(vec3(0.88, 0.84, 0.75), vec3(0.93, 0.87, 0.71), lon);
    c = mix(c, vec3(0.91, 0.79, 0.6), exp(-pow(y / 0.11, 2.0)) * 0.7); // the equatorial zone, ochre-cream
    vec3 bD = mix(vec3(0.48, 0.3, 0.2), vec3(0.62, 0.41, 0.27), lon);
    vec3 bL = mix(vec3(0.64, 0.48, 0.35), vec3(0.74, 0.6, 0.45), lon);
    c = mix(c, bD, belt(y, 0.21, 0.1)); // the broad north equatorial belt
    c = mix(c, bD, belt(y, -0.17, 0.06)); // the south equatorial belt, two lanes
    c = mix(c, bD * 1.08, belt(y, -0.3, 0.05));
    c = mix(c, bL, belt(y, 0.42, 0.045) * 0.9);
    c = mix(c, bL, belt(y, -0.46, 0.045) * 0.85);
    c = mix(c, bL, belt(y, 0.56, 0.03) * 0.7);
    c = mix(c, bL, belt(y, -0.6, 0.03) * 0.7);
    c = mix(c, mix(vec3(0.5, 0.48, 0.45), vec3(0.6, 0.56, 0.5), 0.5 + 0.5 * sin(y * 60.0)), smoothstep(0.62, 0.86, abs(y))); // grey banded poles
    // festoons: dark blue-grey plumes off the north belt's southern edge
    float fe = smoothstep(0.6, 0.75, fbm(vec3(p.x * 7.0, p.y * 18.0, p.z * 7.0) + sd + 4.0)) * belt(y, 0.12, 0.04);
    c = mix(c, vec3(0.38, 0.4, 0.45), fe * 0.6);
    c *= 0.86 + 0.28 * fbm(vec3(p.x * 18.0, p.y * 110.0, p.z * 18.0) + sd);
    vec3 g = spotQ(p, -0.38, sd, vec2(0.21, 0.12));
    if (g.z > 0.0) {
      float r = length(g.xy);
      float a = 2.2 * (1.0 - min(r, 1.0));
      vec2 qs = mat2(cos(a), sin(a), -sin(a), cos(a)) * g.xy;
      float sw = fbm(vec3(qs * 2.2, sd));
      vec3 red = mix(vec3(0.72, 0.36, 0.24), vec3(0.82, 0.52, 0.36), sw * 0.9 + 0.3 * smoothstep(0.5, 0.0, r));
      c = mix(c, vec3(0.92, 0.88, 0.8), smoothstep(1.55, 1.15, r) * 0.85); // the pale hollow
      c = mix(c, red, smoothstep(1.0, 0.82, r));
    }
    for (int i = 0; i < 3; i++) {
      vec3 o = spotQ(p, -0.53, sd + 1.6 + float(i) * 0.75, vec2(0.05, 0.033));
      if (o.z > 0.0) c = mix(c, vec3(0.96, 0.94, 0.9), smoothstep(1.0, 0.6, length(o.xy)) * 0.9);
    }
    return c;
  }
  if (k < 16.5) {
    // Saturn: soft butterscotch bands under a haze, a bright equator, a blue-grey north pole
    float t = fbm(vec3(p.x * 2.0, p.y * 14.0, p.z * 2.0) + sd) - 0.5;
    float y = p.y + t * 0.025;
    vec3 c = vec3(0.88, 0.78, 0.58);
    c = mix(c, vec3(0.76, 0.62, 0.42), (0.5 + 0.5 * sin(y * 26.0 + 0.6)) * 0.4 * smoothstep(0.08, 0.3, abs(y)));
    c = mix(c, vec3(0.95, 0.88, 0.7), exp(-pow(y / 0.13, 2.0)) * 0.6);
    c = mix(c, vec3(0.52, 0.58, 0.64), smoothstep(0.68, 0.93, y));
    c = mix(c, vec3(0.68, 0.6, 0.48), smoothstep(0.7, 0.95, -y));
    return c * (0.94 + 0.1 * fbm(vec3(p.x * 16.0, p.y * 90.0, p.z * 16.0) + sd));
  }
  if (k < 17.5) {
    // Uranus: pale cyan, almost without a feature, its sunlit pole a little brighter
    vec3 c = mix(vec3(0.6, 0.84, 0.87), vec3(0.67, 0.88, 0.9), 0.5 + 0.5 * sin(p.y * 9.0 + (fbm(p * 2.0 + sd) - 0.5) * 0.6));
    return mix(c, vec3(0.76, 0.92, 0.93), smoothstep(0.45, 0.95, p.y));
  }
  // Neptune: deep azure with darker bands, the dark spot and its white companions, high white streaks
  float t = fbm(vec3(p.x * 2.0, p.y * 8.0, p.z * 2.0) + sd) - 0.5;
  vec3 c = mix(vec3(0.24, 0.42, 0.86), vec3(0.17, 0.31, 0.72), (0.5 + 0.5 * sin((p.y + t * 0.1) * 11.0)) * 0.55);
  vec3 g = spotQ(p, -0.35, sd, vec2(0.17, 0.09));
  if (g.z > 0.0) {
    float r = length(g.xy);
    c = mix(c, vec3(0.08, 0.15, 0.42), smoothstep(1.0, 0.7, r));
    vec3 w = spotQ(p, -0.45, sd + 0.1, vec2(0.12, 0.025));
    c = mix(c, vec3(0.9, 0.93, 0.98), smoothstep(1.0, 0.4, length(w.xy)) * smoothstep(0.5, 0.65, fbm(vec3(w.xy * 3.0, sd))) * 0.9);
  }
  float st = smoothstep(0.62, 0.8, fbm(vec3(p.x * 2.5, p.y * 30.0, p.z * 2.5) + sd + 2.0));
  return mix(c, vec3(0.92, 0.95, 1.0), st * 0.65);
}

void main() {
  vec3 p = normalize(vP);
  float cs = cos(uSpin), sn = sin(uSpin);
  p = vec3(cs * p.x + sn * p.z, p.y, -sn * p.x + cs * p.z);
  vec3 s = p * uVar.x + uSeed;
  s += (vec3(n3(s * 1.7), n3(s * 1.7 + 5.2), n3(s * 1.7 + 9.4)) - 0.5) * uVar.y;
  vec3 col;
  gGlow = vec3(0.0);
  gSea = 0.0;
  if (uKind > 10.5) {
    col = solar(p);
  } else if (uKind < 0.5) {
    // gas giant: bands bent by storms
    float t = fbm(s * 3.0);
    float b = 0.5 + 0.5 * sin((p.y + (t - 0.5) * 0.25 * (1.0 + uVar.y)) * 20.0 * uVar.z + uSeed * 3.0);
    float b2 = 0.5 + 0.5 * sin((p.y + (t - 0.5) * 0.4) * 52.0 * uVar.z);
    col = mix(uA, uB, b);
    col = mix(col, uC, b2 * 0.3);
    float spot = exp(-pow(length(vec2((atan(p.z, p.x) - 1.0) * 1.6, (p.y + 0.25) * 6.0)), 2.0));
    col = mix(col, uC * 0.8, spot * 0.8);
  } else if (uKind < 1.5) {
    // desert world: dunes, dark plains, pale poles
    float n = fbm(s * 3.5);
    col = mix(uA, uB, smoothstep(0.38, 0.66, n)) * (0.75 + 0.5 * fbm(s * 14.0));
    col = mix(col, vec3(0.95, 0.92, 0.9), smoothstep(0.82, 0.92, abs(p.y)));
  } else if (uKind < 2.5) {
    // ocean world: seas, land, clouds drifting over
    float land = smoothstep(0.5, 0.54, fbm(s * 2.6));
    col = mix(uA, uB * (0.7 + 0.5 * fbm(s * 9.0)), land);
    float cl = smoothstep(0.48, 0.72, fbm(s * 4.0 + vec3(uSpin * 0.4, 0.0, 0.0)));
    col = mix(col, vec3(1.0), cl * 0.85);
  } else if (uKind < 3.5) {
    // ice giant: faint bands
    float b = 0.5 + 0.5 * sin((p.y + (fbm(s * 2.0) - 0.5) * 0.12) * 11.0 * uVar.z);
    col = mix(uA, uB, b * 0.45);
    // a dark storm and bright streaks of high cloud, as on Neptune
    float sp = exp(-pow(length(vec2((atan(p.z, p.x) + 0.6) * 2.2, (p.y - 0.2) * 7.0)), 2.0));
    col = mix(col, uA * 0.35, sp * 0.8);
    col = mix(col, vec3(0.95), smoothstep(0.62, 0.8, fbm(vec3(s.x * 1.5, p.y * 24.0, s.z * 1.5))) * 0.6);
  } else if (uKind > 4.5 && uKind < 5.5) {
    // marbled swirl: three inks folded into each other
    vec3 q = s * 2.2;
    q += vec3(fbm(q + 1.3), fbm(q + 4.1), fbm(q + 8.7)) * 1.8;
    float m = fbm(q * 1.4);
    col = mix(mix(uA, uB, smoothstep(0.3, 0.55, m)), uC, smoothstep(0.55, 0.75, m));
  } else if (uKind > 6.5 && uKind < 7.5) {
    // ice moon (Europa): smooth pale ice crossed by long reddish cracks
    col = mix(uA, uB, fbm(s * 2.0) * 0.6);
    float l1 = abs(fbm(s * 2.4) - 0.5);
    float l2 = abs(fbm(s * 4.8 + 3.0) - 0.5);
    col = mix(col, uC, (1.0 - smoothstep(0.0, 0.018, l1)) * 0.85 + (1.0 - smoothstep(0.0, 0.012, l2)) * 0.5);
  } else if (uKind > 7.5 && uKind < 8.5) {
    // volcanic moon (Io): sulphur yellows and oranges, dark calderas ringed in red
    col = mix(uA, uB, smoothstep(0.35, 0.7, fbm(s * 3.0)));
    vec3 c = s * 5.0;
    vec3 ci = floor(c);
    vec3 o = vec3(h3(ci), h3(ci + 3.1), h3(ci + 7.7));
    float d = length(fract(c) - o);
    col = mix(col, uC, smoothstep(0.3, 0.18, d) * 0.7);
    col = mix(col, vec3(0.05, 0.03, 0.02), smoothstep(0.12, 0.06, d));
  } else if (uKind > 8.5 && uKind < 9.5) {
    // cloud world (Venus): one thick veil, swirled into chevrons, almost no contrast
    float sw = fbm(vec3(s.x * 1.2 + p.y * 3.0, p.y * 5.0, s.z * 1.2));
    col = mix(uA, uB, smoothstep(0.3, 0.75, sw)) * (0.92 + 0.1 * fbm(s * 8.0));
  } else if (uKind > 9.5 && uKind < 10.5) {
    // rust world (Mars): ochre plains, dark highlands, a long canyon, white polar caps
    float n = fbm(s * 2.8);
    col = mix(uA, uB * 0.6, smoothstep(0.45, 0.62, n)) * (0.8 + 0.35 * fbm(s * 12.0));
    float can = abs(p.y - 0.1 + 0.15 * sin(atan(p.z, p.x) * 2.0 + uSeed) + 0.06 * (fbm(s * 7.0) - 0.5));
    col *= 0.6 + 0.4 * smoothstep(0.004, 0.05, can);
    col = mix(col, vec3(0.96, 0.95, 0.94), smoothstep(0.86, 0.93, abs(p.y) + 0.04 * n));
  } else if (uKind > 5.5) {
    // lava world: dark crust, glowing cracks in the second ink
    float n = fbm(s * 3.0);
    float crack = 1.0 - smoothstep(0.0, 0.06, abs(n - 0.5));
    col = uA * (0.25 + 0.3 * fbm(s * 9.0)) + uB * crack * 1.6;
  } else {
    // moon: grey, mottled, cratered
    float n = fbm(s * 4.0);
    col = mix(uA, uB, n);
    vec3 c = s * 6.0;
    vec3 ci = floor(c);
    float cr = 0.0;
    for (int k = 0; k < 2; k++) {
      vec3 o = vec3(h3(ci + float(k)), h3(ci + 3.1 + float(k)), h3(ci + 7.7 + float(k)));
      float d = length(fract(c) - o);
      cr += smoothstep(0.32, 0.26, d) * 0.25 - smoothstep(0.26, 0.2, d) * 0.4;
    }
    col *= 0.9 + cr;
  }
  col = mix(vec3(dot(col, vec3(0.3, 0.55, 0.15))), col, uVar.w); // how vivid this one is
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float ndl = dot(N, uSun);
  float day = smoothstep(-0.08, 0.35, ndl);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  vec3 c = col * (0.025 + 1.15 * day * max(ndl, 0.0) + 0.25 * day) + uAtmo * rim * (0.15 + 0.85 * smoothstep(-0.35, 0.5, ndl));
  // Earth: the sun glints off the open sea, the cities shine where it is night
  c += vec3(1.0, 0.95, 0.85) * pow(max(dot(reflect(-uSun, N), V), 0.0), 40.0) * gSea * 0.6 * day;
  c += gGlow * (1.0 - smoothstep(-0.25, 0.1, ndl));
  gl_FragColor = vec4(c * uFade, 1.0);
}`;

// rings as the real ones look: hundreds of fine ringlets (each band fading out before it is finer than a
// pixel, so they never shimmer), a faint inner ring, a dark Cassini-like division and a thin gap near the
// rim, pale ice-and-dust colours only lightly tinted by the planet, see-through, and the planet's shadow
// falling across them
const RING_FS = /* glsl */ `
uniform float uSeed, uFade, uRad, uOpaque;
uniform vec3 uA, uCenter, uSunW;
varying vec3 vP;
varying vec3 vN;
varying vec3 vW;
float h1(float x) { return fract(sin(x * 91.3 + uSeed) * 43758.5); }
float bands(float u, float f, float fw) {
  float i = floor(u * f);
  float v = mix(h1(i), h1(i + 1.0), smoothstep(0.0, 1.0, fract(u * f)));
  return mix(0.5, v, smoothstep(0.6, 0.2, fw * f));
}
void main() {
  float r = length(vP.xy);
  float u = (r - 1.45) / 0.9;
  if (u < 0.0 || u > 1.0) discard;
  float fw = fwidth(u);
  float d = 0.25 + 0.75 * bands(u, 9.0, fw);
  d *= 0.55 + 0.45 * bands(u, 47.0, fw);
  d *= 0.7 + 0.3 * bands(u, 190.0, fw);
  d *= mix(0.25, 1.0, smoothstep(0.12, 0.3, u)); // the faint inner ring
  d *= 1.0 - 0.92 * smoothstep(0.035, 0.0, abs(u - 0.63)); // the division
  d *= 1.0 - 0.8 * smoothstep(0.008, 0.0, abs(u - 0.9)); // a thin gap
  d *= smoothstep(0.0, 0.03, u) * smoothstep(1.0, 0.96, u);
  // the planet's shadow: does the way to the sun pass through the planet?
  vec3 o = vW - uCenter;
  float b = dot(o, uSunW);
  float c = dot(o, o) - uRad * uRad;
  float lit = (b < 0.0 && b * b - c > 0.0) ? 0.12 : 1.0;
  vec3 col = mix(vec3(0.86, 0.8, 0.68), uA, 0.22) * (0.55 + 0.45 * d) * lit;
  float a = clamp(d * 0.8 * uOpaque, 0.0, 0.92) * uFade;
  gl_FragColor = vec4(col * a, a);
}`;

// colours drawn fresh for every planet: a hue and its partners round the wheel, vivid
function hsl(THREE, c, h, sat, l) {
  return c.setHSL(((h % 1) + 1) % 1, sat, l);
}

const SLOTS = 6;

// the real planets (kinds 11-18): sizes in their true order (not to scale, or Jupiter would fill the
// sky), flattening, the colour of the air at the limb, rings, the chance of a moon alongside, axial tilt
const SOLAR = {
  11: { name: "Mercury", size: [0.35, 0.5], squash: 1, atmo: [0, 0, 0], moon: 0 },
  12: { name: "Venus", size: [0.75, 0.95], squash: 1, atmo: [0.5, 0.45, 0.3], moon: 0 },
  13: { name: "Earth", size: [0.8, 1.0], squash: 1, atmo: [0.3, 0.5, 0.95], moon: 0.6 },
  14: { name: "Mars", size: [0.45, 0.62], squash: 1, atmo: [0.35, 0.2, 0.14], moon: 0 },
  15: { name: "Jupiter", size: [1.8, 2.2], squash: 0.935, atmo: [0.4, 0.37, 0.32], moon: 0.4 },
  16: { name: "Saturn", size: [1.3, 1.6], squash: 0.9, atmo: [0.4, 0.36, 0.26], moon: 0.3, ring: true },
  17: { name: "Uranus", size: [1.0, 1.2], squash: 0.98, atmo: [0.35, 0.6, 0.62], moon: 0, tilt: 1.7 },
  18: { name: "Neptune", size: [1.0, 1.2], squash: 0.98, atmo: [0.25, 0.4, 0.9], moon: 0 },
};

export function createPlanets(THREE) {
  const group = new THREE.Group();
  const geo = new THREE.SphereGeometry(1, 64, 40);
  const ringGeo = new THREE.RingGeometry(1.45, 2.35, 128, 1);
  const moonGeo = new THREE.SphereGeometry(1, 32, 20);
  const FAR = -90;
  const NEAR = 12;
  const slots = [];
  const recent = []; // the last few surfaces, none of which comes again until others have passed
  for (let i = 0; i < SLOTS; i += 1) {
    const sun = new THREE.Vector3(0, 0, 1);
    const U = {
      uKind: { value: 0 }, uSeed: { value: 0 }, uSpin: { value: 0 }, uFade: { value: 0 }, uSun: { value: sun },
      uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() }, uAtmo: { value: new THREE.Color() },
      uVar: { value: new THREE.Vector4(1, 0, 1, 1) },
    };
    const planet = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: PLANET_VS, fragmentShader: PLANET_FS, uniforms: U, toneMapped: false }));
    planet.frustumCulled = false;
    const RU = { uSeed: U.uSeed, uFade: U.uFade, uA: { value: new THREE.Color() }, uCenter: { value: new THREE.Vector3() }, uRad: { value: 1 }, uSunW: { value: sun }, uOpaque: { value: 1 } };
    const ring = new THREE.Mesh(ringGeo, new THREE.ShaderMaterial({ vertexShader: PLANET_VS, fragmentShader: RING_FS, uniforms: RU, side: THREE.DoubleSide, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false, toneMapped: false }));
    ring.frustumCulled = false;
    planet.add(ring);
    const MU = { ...U, uKind: { value: 4 }, uSeed: { value: 0 }, uSpin: { value: 0 }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uVar: { value: new THREE.Vector4(1, 0, 1, 0.6) } };
    const moon = new THREE.Mesh(moonGeo, new THREE.ShaderMaterial({ vertexShader: PLANET_VS, fragmentShader: PLANET_FS, uniforms: MU, toneMapped: false }));
    moon.frustumCulled = false;
    const pivot = new THREE.Group();
    pivot.add(moon);
    planet.add(pivot);
    planet.visible = false;
    group.add(planet);
    slots.push({ planet, ring, moon, pivot, U, RU, MU, sun, active: false, x: 0, y: 0, z: FAR, size: 1, speed: 1, spin: 0, spinV: 0.05, orbit: 0, orbitV: 0.3 });
  }
  return {
    group,
    get active() {
      return slots.filter((p) => p.active).length;
    },
    // a new planet comes up out of the distance, off to one side of the flight line (none if all six are
    // already in flight)
    launch(kind) {
      const sl = slots.find((p) => !p.active);
      if (!sl) return false;
      const { U, RU, MU } = sl;
      // eleven surfaces (gas giant, desert, ocean, ice giant, moon, marbled, lava, ice moon, volcanic moon,
      // cloud world, rust world), none again until five others have passed
      let K = kind;
      if (K == null) {
        const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].filter((k) => !recent.includes(k));
        K = pool[Math.floor(Math.random() * pool.length)];
      }
      recent.push(K);
      if (recent.length > 5) recent.shift();
      U.uKind.value = K;
      RU.uOpaque.value = 1;
      U.uSeed.value = Math.random() * 50;
      // and each its own grain: features fine or broad, calm or swirled, few bands or many, vivid or muted
      U.uVar.value.set(0.6 + Math.random() * 1.3, Math.random() < 0.4 ? 0.6 + Math.random() * 1.2 : Math.random() * 0.3, 0.55 + Math.random() * 1.2, 0.55 + Math.random() * 0.45);
      const h = Math.random();
      const pal = [[0, 0.33, 0.5], [0, 0.5, 0.83], [0, 0.08, 0.6], [0, 0.42, 0.75]][Math.floor(Math.random() * 4)];
      hsl(THREE, U.uA.value, h + pal[0], 0.85, K === 6 ? 0.18 : 0.42);
      hsl(THREE, U.uB.value, h + pal[1], 0.9, K === 6 ? 0.55 : 0.62);
      hsl(THREE, U.uC.value, h + pal[2], 0.95, 0.5);
      hsl(THREE, U.uAtmo.value, h + pal[1] + 0.05, 1, 0.65);
      hsl(THREE, RU.uA.value, h + pal[2], 0.5, 0.7);
      // the real-world kinds keep their own colours, nudged a little
      const j = (Math.random() - 0.5) * 0.06;
      const natural = {
        7: [[0.09, 0.25, 0.82], [0.58, 0.2, 0.9], [0.04, 0.55, 0.42], [0.55, 0.6, 0.8]],
        8: [[0.15, 0.85, 0.6], [0.09, 0.9, 0.5], [0.02, 0.8, 0.42], [0.12, 0.9, 0.7]],
        9: [[0.12, 0.45, 0.72], [0.1, 0.55, 0.86], [0.1, 0.4, 0.8], [0.12, 0.7, 0.8]],
        10: [[0.05, 0.65, 0.45], [0.03, 0.5, 0.3], [0.05, 0.6, 0.5], [0.04, 0.6, 0.65]],
      }[K];
      if (natural) {
        hsl(THREE, U.uA.value, natural[0][0] + j, natural[0][1], natural[0][2]);
        hsl(THREE, U.uB.value, natural[1][0] + j, natural[1][1], natural[1][2]);
        hsl(THREE, U.uC.value, natural[2][0] + j, natural[2][1], natural[2][2]);
        hsl(THREE, U.uAtmo.value, natural[3][0] + j, natural[3][1], natural[3][2]);
        U.uVar.value.w = 1;
      }
      // only the gas and ice giants wear rings, and not all of them
      sl.ring.visible = (K === 0 || K === 1 || K === 3) && Math.random() < 0.45;
      sl.ring.rotation.set(1.15 + Math.random() * 0.3, 0.25 * (Math.random() - 0.5), Math.random() * 3);
      // its own moon, sometimes
      sl.moon.visible = Math.random() < 0.3;
      MU.uSeed.value = Math.random() * 50;
      hsl(THREE, MU.uA.value, h + 0.5, 0.3, 0.35);
      hsl(THREE, MU.uB.value, h + 0.5, 0.25, 0.7);
      sl.moon.scale.setScalar(0.18 + Math.random() * 0.12);
      sl.moon.position.set(1.9 + Math.random() * 0.8, 0, 0);
      sl.pivot.rotation.set(0.3 * (Math.random() - 0.5), 0, Math.random() * 6);
      sl.orbitV = (0.25 + Math.random() * 0.35) * (Math.random() < 0.5 ? -1 : 1);
      // small to middling, round or a little squashed, at its own speed
      sl.size = 0.35 + Math.pow(Math.random(), 1.6) * 1.9;
      let squash = Math.random() < 0.3 ? 0.78 + Math.random() * 0.12 : 1;
      sl.planet.rotation.set(0.4 * (Math.random() - 0.5), 0, 0.5 * (Math.random() - 0.5));
      const real = SOLAR[K];
      if (real) {
        // the solar system's own: true colours in the shader, their sizes in order, their real shapes
        const r = Math.random();
        sl.size = real.size[0] + (real.size[1] - real.size[0]) * r;
        squash = real.squash;
        U.uVar.value.set(1, 0, 1, 1);
        U.uAtmo.value.setRGB(...real.atmo);
        sl.ring.visible = !!real.ring;
        RU.uOpaque.value = real.ring ? 2.6 : 1;
        if (real.ring) {
          sl.ring.rotation.set(Math.PI / 2, 0, 0); // in the equator's plane
          sl.planet.rotation.set((0.34 + Math.random() * 0.14) * (Math.random() < 0.5 ? 1 : -1), 0, 0.2 * (Math.random() - 0.5));
          RU.uA.value.setRGB(0.86, 0.76, 0.58);
        }
        if (real.tilt) sl.planet.rotation.set(0.2 * (Math.random() - 0.5), 0, real.tilt);
        sl.moon.visible = Math.random() < real.moon;
        MU.uA.value.setRGB(0.3, 0.29, 0.28);
        MU.uB.value.setRGB(0.62, 0.6, 0.57);
        MU.uVar.value.w = 0;
      }
      sl.planet.scale.set(sl.size, sl.size * squash, sl.size);
      sl.speed = 0.55 + Math.random() * 1.1;
      const a = Math.random() * Math.PI * 2;
      const r = sl.size * 1.3 + 2.6 + Math.random() * 4;
      sl.x = Math.cos(a) * r;
      sl.y = Math.sin(a) * r * 0.75;
      sl.z = FAR - Math.random() * 10;
      sl.spinV = (0.04 + Math.random() * 0.08) * (Math.random() < 0.5 ? -1 : 1);
      // lit from behind the camera, a little to the flight line's side, so the face we see is lit
      sl.sun.set(-Math.cos(a) * 0.55, -Math.sin(a) * 0.4 + 0.25, 0.8).normalize();
      sl.active = true;
      sl.planet.visible = true;
      return true;
    },
    // every planet gone at once
    clear() {
      for (const sl of slots) {
        sl.active = false;
        sl.planet.visible = false;
      }
    },
    // dz: how far the flight came this frame; each planet passes at its own speed
    update(dz, sec) {
      for (const sl of slots) {
        if (!sl.active) continue;
        sl.z += dz * sl.speed;
        sl.spin += sl.spinV * sec;
        sl.U.uSpin.value = sl.spin;
        sl.MU.uSpin.value = sl.spin * 2;
        sl.pivot.rotation.y += sl.orbitV * sec;
        sl.planet.position.set(sl.x, sl.y, sl.z);
        sl.planet.updateWorldMatrix(true, false);
        sl.planet.getWorldPosition(sl.RU.uCenter.value); // the ring's shadow test is in world space
        sl.RU.uRad.value = sl.size;
        sl.U.uFade.value = Math.min(1, Math.max(0, (sl.z - FAR) / 25));
        if (sl.z > NEAR) {
          sl.active = false;
          sl.planet.visible = false;
        }
      }
    },
  };
}

const STAR_VS = /* glsl */ `
attribute vec3 aStar; // size, brightness, warmth
uniform float uPx;
uniform float uBright;
varying vec3 vC;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aStar.x * uPx;
  vec3 cool = vec3(0.75, 0.85, 1.0), warm = vec3(1.0, 0.85, 0.65);
  vC = mix(cool, warm, aStar.z) * aStar.y * uBright;
}`;
const STAR_FS = /* glsl */ `
varying vec3 vC;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r = dot(q, q);
  if (r > 1.0) discard;
  gl_FragColor = vec4(vC * (1.0 - r) * (1.0 - r), 1.0);
}`;

export function createStars(THREE, { count = 3500, radius = 28 } = {}) {
  const pos = new Float32Array(count * 3);
  const att = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    // a band thicker along one great circle, like the plane of a galaxy
    let v;
    do v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
    while (v.lengthSq() > 1 || v.lengthSq() < 0.01);
    v.normalize();
    if (Math.random() < 0.45) {
      v.y *= 0.18;
      v.normalize();
    }
    v.applyAxisAngle(new THREE.Vector3(0, 0, 1), 0.5).multiplyScalar(radius);
    pos.set([v.x, v.y, v.z], i * 3);
    const b = Math.pow(Math.random(), 3);
    att.set([1.2 + b * 2.2, 0.25 + b * 0.9, Math.random()], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aStar", new THREE.BufferAttribute(att, 3));
  const u = { uPx: { value: 1 }, uBright: { value: 1 } };
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: STAR_VS, fragmentShader: STAR_FS, uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  pts.renderOrder = -9;
  pts.frustumCulled = false;
  return { points: pts, u };
}
