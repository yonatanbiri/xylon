# Elixir's desert: the real valley between the Eilat and Edom mountains, cut out of public elevation data along its axis,
# and two scanned grounds. usage: python3 -I analysis/desert-bake.py <all.png of terrarium tiles, zoom 12> <textures dir> <out dir> [site-packages]
import sys, math
if len(sys.argv) > 4: sys.path.append(sys.argv[4])
from PIL import Image
src, tex, out = sys.argv[1:4]
im = Image.open(src).convert('RGB'); W, H = im.size; p = im.tobytes()
def h(x, y):
    x = max(0, min(W - 2, x)); y = max(0, min(H - 2, y)); i, j = int(x), int(y); f, g = x - i, y - j
    def a(i, j): k = (j * W + i) * 3; return p[k] * 256 + p[k + 1] + p[k + 2] / 256 - 32768
    return (a(i, j) * (1 - f) + a(i + 1, j) * f) * (1 - g) + (a(i, j + 1) * (1 - f) + a(i + 1, j + 1) * f) * g
PX = 33.2 # metres a pixel here
A, B = (752, 1070), (547, 1963); L = math.dist(A, B); dx, dy = (B[0] - A[0]) / L, (B[1] - A[1]) / L
CW, CH, STEP = 768, 1088, 40.0 # the strip: 30.7 km across, 43.5 km along, a point every 40 m
hs = []
for j in range(CH):
    for i in range(CW):
        al = j * STEP / PX; ac = (i - CW / 2 + 0.5) * STEP / PX
        hs.append(h(A[0] + dx * al - dy * ac, A[1] + dy * al + dx * ac)) # looking down the valley, left is left
# the valley's own floor, row by row, is taken away, so it lies level
floor = [min(sorted(hs[j * CW + i] for i in range(CW // 2 - 60, CW // 2 + 60))[20:22]) for j in range(CH)]
floor = [sum(floor[max(0, j - 30):j + 31]) / len(floor[max(0, j - 30):j + 31]) for j in range(CH)]
b = bytearray(CW * CH * 3)
for j in range(CH):
    for i in range(CW):
        v = max(0, min(65535, int((hs[j * CW + i] - floor[j]) * 20))); k = (j * CW + i) * 3; b[k] = v >> 8; b[k + 1] = v & 255
Image.frombytes('RGB', (CW, CH), bytes(b)).save(f'{out}/heights.png', optimize=True)
print('floor', floor[0], floor[-1], 'highest', max(hs))
for a, b_ in (('dry_ground_rocks', 'near'), ('aerial_ground_rock', 'wide')):
    Image.open(f'{tex}/{a}-Diffuse.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS).save(f'{out}/{b_}.jpg', quality=84, optimize=True)
    Image.open(f'{tex}/{a}-nor_gl.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS).save(f'{out}/{b_}-n.jpg', quality=86, optimize=True)
