# The cave's paintings: 24 shapes as one sheet of signed distances (data/cave/shapes.png, 6 x 4 cells of 320),
# so a drawing's edge stays sharp at any size and its patterns can follow its outline.
# Animals: CC0 / public domain silhouettes from PhyloPic; people, hands, fish and lizard are drawn here.
#   python3 -I analysis/cave-bake.py <folder of phylopic pngs> <work folder>   (needs Pillow and node)
import glob, math, os, site, subprocess, sys
site.addsitedir(site.getusersitepackages())
from PIL import Image, ImageDraw
SRC, WORK = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
N, BIG, FIT = 640, 1280, 1130
ANIMALS = "d44d834e d65f6782 aae1d17f 938008ab 2b07a361 cc03f5c2 570d32a2 e6e864fd f39f0aa9 6f0acd79 9f550f9e e6d3526b e2015ba3 9e2e1fe6 ac286b37 e60cd072".split()

def spline(p, n=24):
    q = [p[0]] + p + [p[-1]]; out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) for j in range(3)))
    return out + [tuple(p[-1])]

class Pen:
    def __init__(s): s.im = Image.new("L", (BIG, BIG)); s.d = ImageDraw.Draw(s.im)
    def limb(s, *p, ink=255):  # (x, y, half width) in units of 100 across, y up
        for x, y, r in spline([tuple(map(float, q)) for q in p]): s.d.ellipse([(x - r) * 12.8, BIG - (y + r) * 12.8, (x + r) * 12.8, BIG - (y - r) * 12.8], fill=ink)

def dancer(kind):
    p = Pen(); L = p.limb
    if kind == 0:  # tall, tasselled, arms hanging, a high plumed headdress
        L((50, 74, 3), (50, 66, 4.6), (50, 55, 3.6), (50, 46, 5.2)); L((50, 82, 4.2), (50, 79, 4)); L((50, 74, 2.2), (50, 79, 2.6))
        L((50, 84, 4), (52, 90, 4.6), (57, 95, 2.4), (62, 94, 1)); L((47, 85, 2.4), (43, 91, 1.6), (40, 96, 0.8)); L((50, 86, 2.4), (49, 93, 1.6), (48, 98, 0.8))
        for f in (-1, 1):
            L((50 + 4 * f, 70, 2.4), (50 + 11 * f, 61, 1.7), (50 + 12 * f, 50, 1.3), (50 + 15 * f, 42, 1)); L((50 + 12 * f, 52, 0.8), (50 + 17 * f, 46, 2), (50 + 18 * f, 38, 0.8))
            L((50 + 2.5 * f, 45, 4), (50 + 4 * f, 28, 3.2), (50 + 4 * f, 14, 1.8), (50 + 4 * f, 5, 1.4), (50 + 8 * f, 3, 1.1))
            for k in range(3): L((50 + (3 + k) * f, 45, 1.8), (50 + (8 + 3 * k) * f, 32 - k, 1.4), (50 + (9 + 4.5 * k) * f, 20 + 3 * k, 0.6))
    elif kind == 1:  # leaping, arms thrown up
        L((50, 72, 3.2), (49, 62, 4.4), (51, 50, 4.6)); L((51, 80, 4), (51, 78, 3.8)); L((50, 72, 2), (51, 78, 2.4))
        L((52, 83, 3), (58, 90, 2.2), (66, 92, 0.8)); L((50, 84, 3), (52, 92, 1.8), (57, 98, 0.7)); L((49, 83, 2.6), (45, 91, 1.6), (46, 97, 0.7))
        L((47, 70, 2.3), (37, 73, 1.7), (31, 83, 1.3), (27, 91, 1)); L((53, 70, 2.3), (64, 70, 1.7), (72, 78, 1.3), (76, 87, 1))
        L((49, 48, 3.8), (38, 38, 3), (27, 31, 2), (15, 33, 1.5), (11, 37, 1.1)); L((53, 48, 3.8), (64, 36, 3), (66, 22, 2), (74, 11, 1.4), (80, 10, 1.1))
        for a, b in (((40, 34), (30, 18)), ((46, 32), (41, 13)), ((55, 32), (54, 12))): L((50, 48, 2), (*a, 1.5), (*b, 0.6))
    elif kind == 2:  # striding, a staff in one hand, long hair behind
        L((50, 72, 3), (52, 62, 4.6), (50, 48, 4.4)); L((47, 80, 3.8), (47, 78, 3.6)); L((49, 72, 2), (47, 78, 2.4))
        L((49, 83, 3.4), (57, 85, 3.4), (65, 79, 2.2), (70, 71, 0.8)); L((46, 84, 2.2), (45, 91, 1.4), (41, 97, 0.7)); L((49, 85, 2), (51, 92, 1.4), (50, 98, 0.7))
        L((48, 69, 2.3), (37, 63, 1.7), (28, 67, 1.2)); L((28, 92, 0.8), (28, 60, 0.9), (30, 14, 0.8)); L((53, 69, 2.3), (62, 60, 1.7), (68, 51, 1.2), (70, 45, 1))
        L((48, 46, 3.8), (39, 32, 3), (36, 18, 1.9), (30, 6, 1.4), (25, 5, 1.1)); L((52, 46, 3.8), (62, 34, 3), (70, 20, 1.9), (80, 13, 1.4), (84, 9, 1))
        for x, y in ((66, 38), (58, 28), (49, 24)): L((51, 49, 2.2), ((51 + x) / 2 + 2, (49 + y) / 2, 1.8), (x, y, 0.6))
    else:  # face on, arms and knees bent, a sun of rays for hair
        L((50, 68, 4), (50, 58, 5), (50, 46, 4.6)); L((50, 78, 5), (50, 77.9, 5)); L((50, 68, 2.4), (50, 74, 2.4))
        for k in range(11): a = math.pi * (0.02 + 0.96 * k / 10); L((50 + 6 * math.cos(a), 79 + 6 * math.sin(a), 1), (50 + 15 * math.cos(a), 79 + 15 * math.sin(a), 0.7), (50 + 18 * math.cos(a), 79 + 18 * math.sin(a), 0.4))
        for f in (-1, 1):
            L((50 + 4 * f, 65, 2.5), (50 + 16 * f, 60, 1.8), (50 + 25 * f, 64, 1.5), (50 + 27 * f, 74, 1.3))
            for k in (-1, 0, 1): L((50 + 27 * f, 74, 0.9), (50 + (27 + 3 * k) * f, 80 - abs(k), 0.6))
            L((50 + 3 * f, 45, 4), (50 + 16 * f, 36, 3), (50 + 15 * f, 20, 2), (50 + 13 * f, 7, 1.5), (50 + 19 * f, 4, 1.2)); L((50 + 4 * f, 44, 1.6), (50 + 9 * f, 32, 1.4), (50 + 7 * f, 22, 0.5))
    return p.im

def hand(flip, spread):
    p = Pen(); L = p.limb; m = lambda x: 100 - x if flip else x
    L((m(50), 2, 9), (m(50), 20, 9.5), (m(50), 32, 15), (m(50), 40, 15.5), (m(51), 46, 14.5))
    for x0, x1, x2, y, w in ((38, 33, 28, 84, 4.4), (46, 44.5, 43, 93, 4.8), (54.5, 56, 58, 90, 4.6), (62, 67, 71, 78, 3.9)):
        x2 = 50 + (x2 - 50) * spread; L((m(x0), 48, w + 0.5), (m((x0 + x2) / 2), (48 + y) / 2 + 2, w), (m(x2), y - w, w * 0.85))
    L((m(36), 32, 6), (m(24), 44, 4.9), (m(14), 56, 4))
    return p.im

def fish():
    p = Pen(); L = p.limb
    L((8, 52, 2), (18, 53, 8), (34, 54, 14), (52, 53, 14), (68, 51, 8), (80, 50, 3.4)); L((80, 50, 3), (88, 58, 3), (95, 68, 0.8)); L((80, 50, 3), (88, 42, 3), (95, 32, 0.8))
    for k in range(6): L((30 + 6 * k, 66, 2), (34 + 6.4 * k, 73 - k, 1.6), (38 + 6.6 * k, 78 - 2 * k, 0.5))
    L((38, 42, 2.4), (44, 34, 2.4), (52, 30, 0.6)); L((60, 44, 1.6), (66, 38, 1.8), (72, 36, 0.5))
    return p.im

def lizard():
    p = Pen(); L = p.limb
    L((50, 97, 2), (50, 91, 4.4), (50, 84, 3), (50, 74, 7.4), (50, 60, 8), (50, 48, 5), (52, 36, 3), (57, 24, 2), (54, 12, 1.2), (47, 4, 0.5))
    for f in (-1, 1):
        L((50 + 5 * f, 76, 2.4), (50 + 18 * f, 78, 1.9), (50 + 24 * f, 88, 1.4)); L((50 + 5 * f, 54, 2.6), (50 + 19 * f, 52, 2), (50 + 25 * f, 40, 1.4))
        for a in (-1, 0, 1): L((50 + 24 * f, 88, 1), (50 + (24 + 4.5 * a + 2) * f, 95 - abs(a) * 1.5, 0.5)); L((50 + 25 * f, 40, 1), (50 + (25 + 4.5 * a + 2) * f, 33 + abs(a) * 1.5, 0.5))
    return p.im

cells = []
for a in ANIMALS:
    im = Image.open(glob.glob(f"{SRC}/{a}*.png")[0]).convert("RGBA").split()[3]; im = im.crop(im.getbbox())
    k = min(FIT / im.width, FIT / im.height); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    c = Image.new("L", (BIG, BIG)); c.paste(im, ((BIG - im.width) // 2, (BIG - im.height) // 2)); cells.append(c)
cells += [dancer(k) for k in range(4)] + [hand(False, 1), hand(True, 1.25), fish(), lizard()]
os.makedirs(WORK, exist_ok=True)
open(f"{WORK}/m.bin", "wb").write(b"".join(c.resize((N, N), Image.LANCZOS).tobytes() for c in cells))
subprocess.run(["node", f"{HERE}/cave-sdf.mjs", f"{WORK}/m.bin", f"{WORK}/s.bin", str(N), str(len(cells))], check=True)
raw, H = open(f"{WORK}/s.bin", "rb").read(), N // 2
sheet = Image.new("L", (6 * H, 4 * H))
for k in range(len(cells)): sheet.paste(Image.frombytes("L", (H, H), raw[k * H * H:(k + 1) * H * H]), ((k % 6) * H, (k // 6) * H))
sheet.save(f"{HERE}/../data/cave/shapes.png", optimize=True)
print("shapes", sheet.size, os.path.getsize(f"{HERE}/../data/cave/shapes.png"))
