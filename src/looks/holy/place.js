// Holy Men's places: everything stands where it does on the sleeve. The sleeve (600 pixels square) fills the
// height of the view; at(x, y, z) is the point of the scene that lies on the sleeve's pixel (x, y) at depth z.
export const EYE = 7.4;
export const FOV = 40;
const PX = (EYE * Math.tan((FOV * Math.PI) / 360)) / 300;
export const size = (px, z) => px * PX * ((EYE - z) / EYE);
export const at = (x, y, z) => [size(x - 300, z), size(300 - y, z), z];

// the arch's left side, from its point (over the top of the sleeve) down, and how deep it stands
export const ARCH_Z = -1.8;
export const ARCH_X = 296;
export const LEG = [[316, -160], [218, 0], [152, 100], [86, 200], [23, 350], [-10, 480], [-20, 600], [-36, 760], [-48, 1000]];
export const ARCH_HALF = 39; // half its width

// for the shaders: the arch as seen in a mirror or through glass, a ray from P along r met with its plane
const Y0 = -160, STEP = 47;
const legAt = (y) => {
  let i = 0;
  while (i < LEG.length - 2 && LEG[i + 1][1] < y) i += 1;
  const [a, b] = [LEG[i], LEG[i + 1]];
  return ARCH_X - (a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]));
};
const table = Array.from({ length: 24 }, (_, i) => size(legAt(Y0 + i * STEP), ARCH_Z).toFixed(4));
export const ARCH_SEEN = /* glsl */ `
uniform vec3 uArchCol;
const float LEGS[24] = float[24](${table.join(", ")});
vec3 archSeen(vec3 P, vec3 r) {
  if (r.z > -0.02) return vec3(0.0);
  vec2 q = P.xy + r.xy * ((${ARCH_Z.toFixed(2)} - P.z) / r.z);
  float k = (${size(300 - Y0, ARCH_Z).toFixed(4)} - q.y) / ${size(STEP, ARCH_Z).toFixed(4)};
  if (k < 0.0 || k > 22.99) return vec3(0.0);
  int i = int(k);
  float c = mix(LEGS[i], LEGS[i + 1], fract(k));
  float d = abs(abs(q.x - ${size(ARCH_X - 300, ARCH_Z).toFixed(4)}) - c) / ${(size(ARCH_HALF, ARCH_Z) * 1.15).toFixed(4)};
  return uArchCol * smoothstep(1.15, 0.6, d) * (0.6 + 0.4 * sqrt(max(0.0, 1.0 - d * d)));
}`;
