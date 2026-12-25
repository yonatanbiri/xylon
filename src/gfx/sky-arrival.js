// One scene handing its sky to the next: Relic's crash ends looking up at the stars, and Portal comes down out of those
// same stars. The baked sky itself is passed on, so the cut between the two looks does not show.
// What comes down is a dark thing, a closed bud of black glass: first only stars going out behind it, then its edges
// catching the nebula's light, then close over us. On the phrase kick it opens as a flower does, quickly and not at once:
// a ring of petals lets go on each kick, the outer first, and sweeps out past us; the look's own light comes up from its heart.
export const handoff = { sky: null, shiftX: 0, shiftY: 0, turn: 0, bright: 0.9, clean: 0 };
export const LOOKED_UP = 0.86; // how far the stars have thinned when the view has come up from the crash: a clean night

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// p: 0 as the track starts, 1 as it opens. Where the bud is on the screen (-1..1), and how far off what is inside it stands
export function fallAt(p) {
  const q = Math.max(0, Math.min(1, p));
  const e = q * q * (3 - 2 * q);
  return { x: 0.2 * (1 - e) + 0.05 * Math.sin(q * Math.PI), y: 0.5 * (1 - e), far: 5 + 12 * (1 - q) ** 1.5 };
}

const RINGS = [[9, 1.0, 0.44], [8, 0.86, 0.42], [7, 0.70, 0.38], [5, 0.50, 0.34]]; // petals, how long, how wide; the outer ring first
const VS = /* glsl */ `
attribute vec4 aPetal; // its place round the bud, its length, its width, its ring
uniform vec2 uAt, uView; // where it is; half the screen, in units of half its shorter side
uniform float uSize, uTurn, uOpen[4], uTime, uBreath;
varying vec3 vN, vP;
varying vec4 vK; // along, across, ring, how open
// the petal's middle line: straight out of the heart and bent over it when closed, laid back and curling when open
vec2 mid(float t, float o) {
  vec2 p = vec2(0.03, 0.0); float d = t / 9.0;
  for (int i = 0; i < 9; i++) {
    float s = (float(i) + 0.5) * d, shut = mix(1.42, -1.18, smoothstep(0.0, 1.0, s)), wide = mix(1.10, 1.72 + 0.55 * s, s), a = mix(shut, wide, o);
    p += vec2(sin(a), cos(a)) * d;
  }
  return p;
}
vec3 leaf(float t, float x, float o) {
  vec2 m = mid(t, o) * aPetal.y; float w = aPetal.z * aPetal.y * pow(sin(3.14159 * pow(clamp(t, 0.0, 1.0), 0.72)), 0.8) * (1.0 - 0.25 * t);
  float cup = mix(0.62, 0.16, o) * x * x * w; // hollow across, more so while it holds the bud
  return vec3(m.x - cup, x * w, m.y + cup * mix(-0.2, 0.7, o) + 0.012 * sin(t * 9.0 + x * 2.0) * o);
}
void main() {
  float t = uv.y, x = uv.x * 2.0 - 1.0, o = clamp(uOpen[int(aPetal.w)], 0.0, 1.06), e = 0.012;
  vec3 a = leaf(t, x, o), n = normalize(cross(leaf(t + e, x, o) - leaf(t - e, x, o), leaf(t, x + e * 4.0, o) - leaf(t, x - e * 4.0, o)));
  float th = aPetal.x + uTurn * (1.0 + 0.16 * aPetal.w) + 0.25 * o, c = cos(th), s = sin(th); mat2 R = mat2(c, s, -s, c);
  a.xy = R * a.xy; n.xy = R * n.xy; vN = n; vP = a; vK = vec4(t, x, aPetal.w, o);
  float w = max(0.05, 3.2 - a.z * min(1.0, uSize * 1.4)); vec2 q = uAt * uView + a.xy * uSize * 3.2 / w;
  gl_Position = vec4(q / uView, clamp(0.5 - a.z * 0.2 - (3.0 - aPetal.w) * 0.0, -0.99, 0.99), 1.0);
}`;
const FS = /* glsl */ `
uniform float uCh[24], uGlow, uTime, uLit;
varying vec3 vN, vP;
varying vec4 vK;
void main() {
  vec3 n = normalize(vN); if (n.z < 0.0) n = -n; float t = vK.x, x = vK.y, o = clamp(vK.w, 0.0, 1.0);
  // black glass: it takes its shape from what little light runs along its edges
  float rim = pow(1.0 - n.z, 3.0); vec3 V = vec3(0.0, 0.0, 1.0), r = reflect(-V, n);
  vec3 c = vec3(0.0045, 0.0035, 0.0085) + rim * (vec3(0.115, 0.030, 0.036) * smoothstep(-0.2, 0.9, r.y) + vec3(0.040, 0.034, 0.115) * smoothstep(0.3, -0.8, r.y)) * uLit;
  c += vec3(0.24, 0.20, 0.34) * pow(max(0.0, dot(n, normalize(vec3(-0.45, 0.62, 0.65)))), 60.0) * 0.30 * uLit;
  // veins, fine as hair, that light with the music as it opens: each its own channel
  float vein = abs(fract(x * 3.0 * (0.4 + 0.6 * t) + 0.5) - 0.5), w = fwidth(x * 3.0) * 0.9 + 0.012, edge = smoothstep(0.90, 0.985, abs(x)); int ch = int(clamp(floor((abs(x) * 0.6 + vK.z) * 5.9), 0.0, 23.0));
  float run = 0.35 + 0.65 * smoothstep(0.25, 0.0, abs(fract(t * 0.8 - uTime * 0.35 + vK.z * 0.21) - 0.5));
  c += mix(vec3(0.32, 0.20, 1.0), vec3(0.75, 0.30, 0.95), t) * (smoothstep(w, 0.0, vein) * 0.35 + edge * 0.55) * uCh[ch] * run * o * uGlow;
  c += vec3(0.20, 0.13, 0.62) * exp(-length(vP.xy) * 3.2) * o * uGlow * 0.5; // the light from its heart on the petals' feet
  gl_FragColor = vec4(pow(max(c, 0.0), vec3(0.4545)), 1.0);
}`;

// { mesh, update({ p, since, beat, aspect, kick, sec, ch }) }: p as fallAt's; since: seconds since it began to open (below 0 while shut)
export function createBud(THREE) {
  const g = new THREE.PlaneGeometry(1, 1, 14, 34), list = [];
  RINGS.forEach(([n, len, wide], k) => { for (let i = 0; i < n; i += 1) list.push((i / n) * Math.PI * 2 + k * 0.37, len, wide, k); });
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = g.index; geo.setAttribute("position", g.attributes.position); geo.setAttribute("uv", g.attributes.uv);
  geo.setAttribute("aPetal", new THREE.InstancedBufferAttribute(new Float32Array(list), 4)); geo.instanceCount = list.length / 4;
  const u = { uAt: { value: new THREE.Vector2() }, uView: { value: new THREE.Vector2(1, 1) }, uSize: { value: 0.01 }, uTurn: { value: 0 }, uOpen: { value: [0, 0, 0, 0] }, uTime: { value: 0 }, uBreath: { value: 0 }, uCh: { value: new Float32Array(24) }, uGlow: { value: 0 }, uLit: { value: 0 } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: u, side: THREE.DoubleSide, toneMapped: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = -5; // in front of the sky, behind what comes out of it
  mesh.onAfterRender = (r) => r.clearDepth();
  let turn = 0;
  return {
    mesh,
    update({ p, since, beat, aspect, kick, sec, ch }) {
      const q = Math.max(0, Math.min(1, p)), done = since > beat * 9;
      mesh.visible = p > 0 && !done;
      if (!mesh.visible) return;
      const at = fallAt(p);
      u.uAt.value.set(at.x, at.y);
      u.uView.value.set(Math.max(1, aspect), Math.max(1, 1 / aspect));
      const out = Math.max(0, since / beat);
      u.uSize.value = (0.62 / (1 + 34 * (1 - q) ** 1.6)) * (1 + 0.10 * out + 0.17 * Math.max(0, out - 2) ** 2);
      turn += sec * (0.16 + 0.5 * smooth(0, 2, out));
      u.uTurn.value = turn;
      for (let k = 0; k < 4; k += 1) { // each ring lets go on its own kick, and takes a little over two beats, with the slightest give at the end
        const s = Math.max(0, Math.min(1, (out - k) / 2.3));
        u.uOpen.value[k] = 1 - (1 - s) ** 3 * (1 + 2.2 * s) + 0.035 * Math.sin(s * Math.PI) * kick;
        for (let i = 0; i < 6; i += 1) u.uCh.value[k * 6 + i] += ((ch[k * 6 + i] || 0) - u.uCh.value[k * 6 + i]) * Math.min(1, sec * 12);
      }
      u.uTime.value += sec;
      u.uGlow.value = smooth(-0.3, 2.5, out);
      u.uLit.value = smooth(0.15, 0.9, q);
    },
  };
}
