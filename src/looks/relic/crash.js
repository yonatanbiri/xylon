// Relic's end, for "Beyond Third Spring". On the phrase twenty seconds from the end a planet as black as
// the space round it rises ahead, with no light of its own: only a thin rim where the light behind it
// grazes its edge, and the relic's red fire on its face as it closes. On the next phrase the relic dives
// into it and sinks in, its fire left glowing through the cracks of the crater, breathing with the kick,
// a ring of dust running out over the ground. The flight stops dead; the view glides on over the crater,
// low over the black ground, and tilts up to the stars, one of which is the next track's Portal coming down.
// Everything is placed from the time as heard, so a pause holds the moment and a seek lands in place.

const R = 14; // the planet's radius (the relic is about half a unit across)
const DIVE = (30 * Math.PI) / 180; // how steeply it strikes the ground
const SWALLOW = 2; // how far the ground runs on past the strike, so the relic sinks in
const FAR = 300; // where the planet starts, along the flight
const NEAR = 22; // past this it is drawn scaled toward the camera (same size on screen), in front of the stars
const GLIDE = 6.67; // the glide and the look up, after the strike (two bars at 145)

const VS = /* glsl */ `
varying vec3 vW;
varying vec3 vO;
void main() {
  vO = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FS = /* glsl */ `
uniform vec4 uCamK;     // the camera, and how far the planet is scaled toward it
uniform vec3 uRimC;     // the light round it
uniform vec3 uBack;     // toward the light behind it
uniform vec3 uCoreP;    // the relic's fire
uniform vec3 uCoreC;
uniform vec3 uHit;      // where it struck
uniform float uAge;     // since the strike (negative before)
uniform float uPulse;   // the kick, for the crater's breath
uniform float uFade;
uniform float uRimPow;  // the rim's tightness: a fine line seen from far, finer still skimming the ground
uniform vec3 uAlong, uSide; // the ground's axes at the strike (for the cracks)
varying vec3 vW;
varying vec3 vO;
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return 0.5 * n3(p) + 0.27 * n3(p * 2.03 + 7.1) + 0.14 * n3(p * 4.1 + 3.3) + 0.07 * n3(p * 8.3 + 1.7); }
void main() {
  vec3 n0 = normalize(vO);
  vec3 P = uCamK.xyz + (vW - uCamK.xyz) / uCamK.w;      // where this point truly is
  // rough ground: the normal tipped by a rocky field (only the rim and the fire ever show it)
  vec3 q = n0 * 26.0;
  float h = fbm(q);
  float e = 0.04;
  vec3 g = vec3(fbm(q + vec3(e, 0.0, 0.0)), fbm(q + vec3(0.0, e, 0.0)), fbm(q + vec3(0.0, 0.0, e))) - h;
  g /= e;
  g -= dot(g, n0) * n0;
  vec3 n = normalize(n0 - g * 0.045);
  vec3 V = normalize(cameraPosition - vW);
  float nv = max(dot(n0, V), 0.0);
  // the light from behind: a thin rim on the limb, brightest toward it, broken by the rocks
  float rim = pow(1.0 - nv, uRimPow) * smoothstep(-0.5, 0.7, dot(n0, uBack)) * (0.7 + 0.6 * max(dot(n, uBack), 0.0)) * 2.2;
  vec3 col = uRimC * rim;
  col += uRimC * 0.006 * (0.5 + h) * max(dot(n, uBack) + 0.4, 0.0); // the faintest starlight
  // the relic's fire as it closes in
  vec3 L = uCoreP - P;
  float d2 = dot(L, L);
  L *= inversesqrt(d2);
  col += uCoreC * max(dot(n, L), 0.0) / (1.0 + d2 * 1.6) * (0.3 + 0.9 * h);
  // the crater: the fire under the ground showing through its cracks, the ring of dust it threw out
  if (uAge > 0.0) {
    vec3 d = P - uHit;
    float r = length(d);
    float up = smoothstep(0.0, 0.2, uAge);
    float fw = fwidth(r) + 1e-4;
    float breath = 0.75 + 0.45 * uPulse;
    float live = exp(-uAge * 0.12) * up * breath;
    // the hole it went in by: white-hot at the heart, orange round it
    float hole = exp(-r * r / 0.012);
    col += vec3(1.0, 0.62, 0.3) * hole * 1.3 * live + vec3(1.0, 0.3, 0.07) * exp(-r * r / 0.06) * 0.6 * live;
    // a few jagged cracks running out from it, the fire showing in them, each its own length
    float th = atan(dot(d, uSide), dot(d, uAlong));
    float q = th * 7.0 / 6.2832 + 0.45 * (n3(vec3(r * 3.0, th * 2.0, 1.7)) - 0.5) + 0.15 * (n3(P * 9.0) - 0.5);
    float id = floor(q + 0.5);
    float len = 0.35 + 0.75 * fract(sin(id * 37.7) * 4375.5);
    float dist = abs(q - id) * 6.2832 * r / 7.0;
    float crack = (1.0 - smoothstep(0.004, 0.012 + fw * 1.5, dist)) * smoothstep(0.05, 0.12, r) * (1.0 - smoothstep(len * 0.6, len, r));
    col += vec3(1.0, 0.27, 0.05) * crack * 0.9 * live * exp(-r * 1.2);
    // the crater's light on the ground round it: a raised lip, rocks catching it
    vec3 Lc = normalize(uHit + n0 * 0.25 - P);
    col += vec3(1.0, 0.3, 0.08) * max(dot(n, Lc), 0.0) * 0.5 / (1.0 + r * r * 3.0) * live * (0.35 + 0.9 * h);
    // the ring of dust it threw out, lit from the crater
    float rr = 2.6 * sqrt(uAge);
    float ring = exp(-pow((r - rr) / (0.15 + 0.25 * uAge), 2.0)) * exp(-uAge * 1.2);
    col += vec3(0.9, 0.4, 0.18) * ring * 0.12 * (0.3 + h);
  }
  gl_FragColor = vec4(col * uFade, 1.0);
}`;

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// when it all happens on this track: the strike on the kick nearest two bars before the end, the planet
// rising on the kick 32 before it (a phrase); without a music map, the same spacing from the end
export function crashTimes(app, track) {
  const end = track.start + track.duration;
  let impact = end - GLIDE;
  let appear = impact - 13.35;
  const k = app.music.map && app.music.map.kickT;
  if (k && k.length) {
    let best = -1;
    for (let i = 0; i < k.length; i += 1) if (Math.abs(k[i] - impact) < 1.2 && (best < 0 || Math.abs(k[i] - impact) < Math.abs(k[best] - impact))) best = i;
    if (best >= 32) {
      impact = k[best];
      appear = k[best - 32];
    }
  }
  return { appear, impact, end };
}

export function createCrash(THREE) {
  const N = new THREE.Vector3(0, Math.cos(DIVE), Math.sin(DIVE)); // the ground's normal where it strikes
  const T = new THREE.Vector3(0, Math.sin(DIVE), -Math.cos(DIVE)); // along the ground, the way it dove
  const B = new THREE.Vector3(1, 0, 0); // across it
  const dir = new THREE.Vector3();
  const u = {
    uCamK: { value: new THREE.Vector4(0, 0, 4.6, 1) },
    uRimC: { value: new THREE.Color(0.5, 0.75, 1) },
    uBack: { value: new THREE.Vector3(-0.25, 0.75, -1).normalize() },
    uCoreP: { value: new THREE.Vector3() },
    uCoreC: { value: new THREE.Color() },
    uHit: { value: new THREE.Vector3() },
    uAge: { value: -1 },
    uPulse: { value: 0 },
    uFade: { value: 1 },
    uRimPow: { value: 9 },
    uAlong: { value: new THREE.Vector3(0, Math.sin(DIVE), -Math.cos(DIVE)) },
    uSide: { value: new THREE.Vector3(1, 0, 0) },
  };
  let mesh = null;
  const make = () => {
    mesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 512, 256),
      new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: u, transparent: true, depthWrite: true, depthTest: true, toneMapped: false }),
    );
    mesh.renderOrder = -8; // over the nebula and the stars, under the dust
    mesh.frustumCulled = false;
    return mesh;
  };
  const C = new THREE.Vector3();
  const v = new THREE.Vector3();
  const hitF = new THREE.Vector3();
  const pts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const out = { on: false, rise: 0, age: -1, up1: 0, stop: 0, core: 1, wobble: 1, pos: new THREE.Vector3(), target: new THREE.Vector3(), up: new THREE.Vector3() };
  return {
    get mesh() {
      return mesh;
    },
    // now: the time as heard; times from crashTimes (or null); cam: the camera's own position this frame
    step(scene, now, times, cam, coreColor, pulse) {
      out.on = !!times && now >= times.appear - 0.05 && now < times.end + 0.5;
      if (!out.on) {
        if (mesh) mesh.visible = false;
        out.age = -1;
        out.up1 = 0;
        out.stop = 0;
        out.core = 1;
        out.wobble = 1;
        out.rise = 0;
        return out;
      }
      if (!mesh) scene.add(make());
      mesh.visible = true;
      const a = now - times.impact;
      out.age = a;
      // the planet: from far down the flight straight on to the strike, then on a little as it sinks in
      const Ta = times.impact - times.appear;
      const D = a < 0 ? FAR * Math.min(1, -a / Ta) : -SWALLOW * (1 - Math.exp(-a * 6));
      C.copy(N).multiplyScalar(-R);
      C.z -= D;
      hitF.copy(N).multiplyScalar(R).add(C);
      // the camera: its own wander until the strike, stilled over the last seconds, as it rises and steps
      // aside to watch the dive; then the glide, low over the crater, and the look up
      out.wobble = 1 - smooth(times.impact - 3, times.impact - 1, now);
      const deg = Math.PI / 180;
      const fin = hitF.set(0, 0, SWALLOW); // where the crater ends up once the ground has run on
      pts[0].set(0, 0, 4.6);
      pts[1].set(0, 0, 0).addScaledVector(T, -2.4).addScaledVector(N, 2.0).addScaledVector(B, 1.5);
      out.rise = smooth(times.impact - 2.6, times.impact + 0.15, now);
      if (a < 0.15) {
        out.pos.copy(pts[0]).lerp(pts[1], out.rise);
        out.target.set(0, 0, 0);
        out.up.set(0, 1, 0).lerp(N, out.rise).normalize();
      } else {
        const g = a - 0.15;
        const P0 = pts[1];
        const P1 = pts[2].copy(fin).addScaledVector(T, -0.9).addScaledVector(N, 1.15).addScaledVector(B, 0.9);
        const P2 = pts[3].copy(fin).addScaledVector(T, 1.9).addScaledVector(N, 0.8).addScaledVector(B, 0.25);
        const P3 = v.copy(fin).addScaledVector(T, 4.0).addScaledVector(N, 0.95);
        const s1 = Math.min(1, g / (GLIDE - 0.15));
        const w = 0.5 * s1 * s1 * (3 - 2 * s1) + 0.5 * (1 - (1 - s1) * (1 - s1)); // away from the strike, easing to a drift
        const b0 = (1 - w) ** 3, b1 = 3 * w * (1 - w) ** 2, b2 = 3 * w * w * (1 - w), b3 = w ** 3;
        out.pos.set(0, 0, 0).addScaledVector(P0, b0).addScaledVector(P1, b1).addScaledVector(P2, b2).addScaledVector(P3, b3);
        // the look: on the crater as it passes beneath, then on along the ground, then up into the sky
        const phi = -18 * deg + 90 * deg * smooth(GLIDE * 0.5, GLIDE, a);
        dir.copy(T).multiplyScalar(Math.cos(phi)).addScaledVector(N, Math.sin(phi));
        const m = smooth(0.6, 2.8, a);
        out.target.copy(fin).multiplyScalar(1 - m).addScaledVector(dir.clone().multiplyScalar(10).add(out.pos), m);
        out.up.copy(N).multiplyScalar(Math.cos(phi * m)).addScaledVector(T, -Math.sin(phi * m)).normalize();
      }
      hitF.copy(N).multiplyScalar(R).add(C);
      // far off it is drawn scaled toward the camera, the same size on screen, so it stays in front of the stars
      const eye = out.rise > 0 ? out.pos : cam;
      v.copy(C).sub(eye);
      const k = Math.min(1, NEAR / Math.max(1e-3, v.length()));
      mesh.position.copy(eye).addScaledVector(v, k);
      mesh.scale.setScalar(R * k);
      u.uCamK.value.set(eye.x, eye.y, eye.z, k);
      u.uHit.value.copy(hitF);
      u.uAge.value = a;
      u.uPulse.value = pulse;
      u.uCoreP.value.set(0, 0, 0);
      u.uCoreC.value.copy(coreColor).multiplyScalar(1 - smooth(0, 0.25, a));
      u.uFade.value = smooth(times.appear - 0.05, times.appear + 2.5, now);
      // what the rest of Relic does: the flight stops dead at the strike; the near dust thins out as the
      // view tilts up (up1), and the stars stay for the next look to come down from; the core's glow goes under with it
      out.stop = smooth(0, 0.35, a);
      out.core = 1 - smooth(-0.12, 0.06, a);
      u.uRimPow.value = 9 + 30 * out.rise;
      out.up1 = smooth(GLIDE * 0.45, GLIDE * 0.95, a);
      return out;
    },
  };
}
