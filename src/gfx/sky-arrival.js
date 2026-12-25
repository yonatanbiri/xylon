// One scene handing its sky to the next: Relic's crash ends looking up at the stars, and Portal's crystal
// comes down out of those same stars. The baked sky itself is passed on, and the falling star is drawn by
// both looks from one clock, so the cut between them does not show.
export const handoff = { sky: null, shiftX: 0, shiftY: 0, turn: 0, bright: 0.9 };

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const FALL = 6.67; // two bars: how long it takes to come down

// p: 0 as the track starts, 1 as it opens (below 0 it is only a star that begins to brighten).
// Where it is on the screen (-1..1), and how far off
export function fallAt(p) {
  const q = Math.max(0, Math.min(1, p));
  const e = q * q * (3 - 2 * q);
  return { x: 0.2 * (1 - e) + 0.05 * Math.sin(q * Math.PI), y: 0.55 * (1 - e), far: 17 * (1 - q) ** 1.5 };
}

const FS = /* glsl */ `
varying vec2 vP;
uniform float uSize, uGain, uTurn;
void main() {
  float r = length(vP) / uSize;
  float core = exp(-r * r * 1.6);
  float halo = 0.16 / (1.0 + r * r * 0.35) * smoothstep(1.0, 0.2, length(vP));
  float s = 0.0;
  for (int k = 0; k < 2; k++) {
    float a = uTurn + float(k) * 1.5708;
    vec2 d = vec2(cos(a), sin(a));
    s += exp(-abs(dot(vP, vec2(-d.y, d.x))) / uSize * 3.0) * exp(-abs(dot(vP, d)) / uSize * 0.22);
  }
  vec3 col = vec3(1.0, 0.97, 0.95) * core * 1.4 + vec3(0.62, 0.7, 1.0) * halo + vec3(0.75, 0.8, 1.0) * s * 0.35 * smoothstep(1.0, 0.1, length(vP));
  gl_FragColor = vec4(col * uGain, 1.0);
}`;

// { mesh, update(p, aspect, kick, time) }: in front of the sky, on the screen itself
export function createFallingStar(THREE) {
  const u = { uAt: { value: new THREE.Vector2() }, uBox: { value: new THREE.Vector2(1, 1) }, uSize: { value: 0.02 }, uGain: { value: 0 }, uTurn: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: "uniform vec2 uAt, uBox;\nvarying vec2 vP;\nvoid main() { vP = position.xy; gl_Position = vec4(uAt + position.xy * uBox, 0.0, 1.0); }",
    fragmentShader: FS, uniforms: u, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 20;
  return {
    mesh,
    update(p, aspect, kick, time) {
      const gain = smooth(-0.42, 0.05, p) * (1 - smooth(0.5, 0.86, p));
      mesh.visible = gain > 0.002;
      const at = fallAt(p);
      u.uAt.value.set(at.x, at.y);
      const h = 0.34; // of half the screen's height
      u.uBox.value.set(h / Math.max(0.3, aspect), h);
      u.uSize.value = 0.012 + 0.05 * smooth(-0.3, 0.6, p);
      u.uGain.value = gain * (0.85 + 0.3 * kick + 0.06 * Math.sin(time * 9));
      u.uTurn.value = 0.12 + p * 0.25;
    },
  };
}
