// UV inks: OKLCH colours as colourful as the screen can show them, and analogous ink sets round a hue.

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

// the ink at this lightness, colourfulness and hue (degrees), written as sRGB into out[o..o+2]
export function ink(L, C, h, out, o) {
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

// `sets` analogous triads, each 30 degrees on round the wheel from the last; the darker ink of a set
// turns toward violet, so no set goes muddy
export function inkSets(out, sets, spread, baseHue) {
  const gap = Math.min(62, Math.max(32, spread));
  for (let i = 0; i < sets; i += 1) {
    const h = baseHue + i * 30;
    const dir = ((((300 - h) % 360) + 540) % 360) - 180 >= 0 ? 1 : -1;
    ink(0.74, 0.21, h, out, i * 9);
    ink(0.62, 0.24, h + dir * gap, out, i * 9 + 3);
    ink(0.8, 0.19, h - dir * gap * 0.8, out, i * 9 + 6);
  }
}

// the same sets voiced like a print rather than a poster: a clear body ink, a deep ink a step darker
// and a pale luminous accent, each a little less loud, so the colour comes from the light turning on
// the facets rather than from the pigment (Portal's richer voicing)
export function inkSetsRich(out, sets, spread, baseHue) {
  const gap = Math.min(62, Math.max(32, spread));
  for (let i = 0; i < sets; i += 1) {
    const h = baseHue + i * 30;
    const dir = ((((300 - h) % 360) + 540) % 360) - 180 >= 0 ? 1 : -1;
    ink(0.71, 0.155, h, out, i * 9);
    ink(0.52, 0.175, h + dir * gap, out, i * 9 + 3);
    ink(0.86, 0.12, h - dir * gap * 0.8, out, i * 9 + 6);
  }
}
