# The moon's face: the near side as we see it at full moon, from NASA's CGI Moon Kit (LRO colour and height maps, public domain)
#   python3 -I analysis/moon-bake.py <colour 2:1 map> <height 2:1 map> <out.jpg> [size]
# Seen from far off (every point straight on), lit from behind us as a full moon is: its face is its seas and its rays, evenly bright to the edge.
# Out: one channel, 1 = as bright as the highlands; a shader gives it its colour.
import sys, math; import site; sys.path.append(site.getusersitepackages())
from PIL import Image, ImageFilter
Image.MAX_IMAGE_PIXELS = None
C, H, out = Image.open(sys.argv[1]).convert('L'), Image.open(sys.argv[2]).convert('L').filter(ImageFilter.GaussianBlur(1.6)), sys.argv[3]
N = int(sys.argv[4]) if len(sys.argv) > 4 else 1024; W, Hh = C.size; c, h = C.load(), H.load(); K = Image.new('L', (N, N), 0); o = K.load()
sun = (-0.045, 0.035); sz = math.sqrt(1 - sun[0] ** 2 - sun[1] ** 2); BUMP = 0.012
def at(im, u, v): # between the pixels
    x, y = u * W - 0.5, min(Hh - 1.001, max(0, v * Hh - 0.5)); i, j = int(math.floor(x)), int(y); f, g = x - i, y - j; i %= W; k = (i + 1) % W
    return (im[i, j] * (1 - f) + im[k, j] * f) * (1 - g) + (im[i, j + 1] * (1 - f) + im[k, j + 1] * f) * g
def face(x, y):
    r = x * x + y * y
    if r > 0.9995: s = math.sqrt(0.9995 / r); x *= s; y *= s; r = 0.9995
    z = math.sqrt(1 - r); lat, lon = math.asin(y), math.atan2(x, z); u, v = 0.5 + lon / (2 * math.pi), 0.5 - lat / math.pi; a = at(c, u, v) / 255
    e = 1.5 / W; k = max(0.15, math.cos(lat)); he = (at(h, u + e / k, v) - at(h, u - e / k, v)); hn = (at(h, u, v - 2 * e) - at(h, u, v + 2 * e)) # the slope, east and north
    he *= min(1, max(0, (0.965 - r) / 0.10)); hn *= min(1, max(0, (0.965 - r) / 0.10)) # at the very edge the map is too thin to measure a slope in
    E = (math.cos(lon), 0, -math.sin(lon)); M = (-math.sin(lat) * math.sin(lon), math.cos(lat), -math.sin(lat) * math.cos(lon)); n = [p - BUMP * (he * q + hn * w) for p, q, w in zip((x, y, z), E, M)]; l = math.sqrt(sum(q * q for q in n)); n = [q / l for q in n]
    m0, m = max(0.0, n[0] * sun[0] + n[1] * sun[1] + n[2] * sz), max(0.05, z); lit = 0.82 * 2 * m0 / (m0 + m) + 0.18 * m0 # the moon's dust throws light back the way it came: hardly darker to the edge
    a = min(1.25, max(0.0, (a - 0.26) / 0.42)); return (0.40 + 0.62 * a) * min(1.06, lit)
S = 2
for j in range(N):
    for i in range(N):
        if math.hypot((i + 0.5) / N * 2 - 1, (j + 0.5) / N * 2 - 1) > 1.02: o[i, j] = 170; continue
        o[i, j] = int(min(255, 212 * sum(face(((i + (p + 0.5) / S) / N) * 2 - 1, 1 - ((j + (q + 0.5) / S) / N) * 2) for p in range(S) for q in range(S)) / S / S))
K.save(out, quality=90); print(out, K.getextrema())
