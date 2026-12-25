# bakes the Lee Perry-Smith head scan (CC BY 3.0, see data/holy/CREDITS.txt) into data/holy/:
#   python3 -I analysis/holy-bake.py <folder with the scan> <compiled holy-ao> data/holy
# head.bin: int32 nv, ni; float pos[3nv], nrm[3nv], uv[2nv]; uint8 ao[nv] (padded to 4); uint16 idx[ni]
# mask.png: where hair grows, in the scan's texture space: R beard, G moustache, B scalp
import sys, struct, subprocess, os, site
sys.path.append(site.getusersitepackages()) # Pillow lives there; -I leaves it out
from PIL import Image, ImageDraw, ImageFilter
src, ao_bin, out = sys.argv[1:4]
b = open(os.path.join(src, "LeePerrySmith.glb"), "rb").read()
o = 20 + struct.unpack("<I", b[12:16])[0] + 8
nv, ni = 9279, 53052
idx = b[o:o + ni * 2]
pos = b[o + 106104:o + 106104 + nv * 12]
nrm = b[o + 217452:o + 217452 + nv * 12]
uv = b[o + 328800:o + 328800 + nv * 8]
import array
from concurrent.futures import ThreadPoolExecutor
def part(k):
    return subprocess.run([ao_bin, str(k), "6"], input=struct.pack("<ii", nv, ni) + pos + nrm + idx, capture_output=True, check=True).stdout
with ThreadPoolExecutor(6) as ex:
    ao = list(array.array("f", b"".join(ex.map(part, range(6)))))
print("ao", min(ao), sum(ao) / nv, max(ao))
# every triangle in four, the new points lifted onto the curve the normals describe (Phong tessellation),
# so the skull's outline is round
P, N, T, I = (list(array.array(t, d)) for t, d in (("f", pos), ("f", nrm), ("f", uv), ("H", idx)))
mids = {}
def mid(i, j):
    k = (min(i, j), max(i, j))
    if k not in mids:
        i, j = k
        a, c, n, m = P[3*i:3*i+3], P[3*j:3*j+3], N[3*i:3*i+3], N[3*j:3*j+3]
        q = [(x + y) / 2 for x, y in zip(a, c)]
        da = sum((q[x] - a[x]) * n[x] for x in range(3)); dc = sum((q[x] - c[x]) * m[x] for x in range(3))
        P.extend(q[x] - 0.6 * (da * n[x] + dc * m[x]) / 2 for x in range(3))
        s = [x + y for x, y in zip(n, m)]; l = sum(x * x for x in s) ** 0.5 or 1
        N.extend(x / l for x in s)
        T.extend(((T[2*i] + T[2*j]) / 2, (T[2*i+1] + T[2*j+1]) / 2))
        ao.append((ao[i] + ao[j]) / 2)
        mids[k] = len(P) // 3 - 1
    return mids[k]
J = []
for t in range(0, ni, 3):
    a, c, d = I[t:t+3]
    # the inside of the mouth stays out: it pokes through the chins of the reshaped men
    if all(T[2*i+1] * 1024 < 135 and abs(P[3*i]) < 0.95 and P[3*i+1] > -0.5 for i in (a, c, d)): continue
    e, f, g = mid(a, c), mid(c, d), mid(d, a)
    J += [a, e, g, e, c, f, g, f, d, e, f, g]
nv, ni = len(P) // 3, len(J)
print("vertices", nv, "triangles", ni // 3); assert nv < 65536
a8 = bytes(int(max(0, min(1, v)) * 255) for v in ao)
a8 += b"\0" * (-len(a8) % 4)
open(os.path.join(out, "head.bin"), "wb").write(struct.pack("<ii", nv, ni) + b"".join(array.array("f", v).tobytes() for v in (P, N, T)) + a8 + array.array("H", J).tobytes())
def layer(polys, blur, cut=()):
    im = Image.new("L", (1024, 1024), 0); d = ImageDraw.Draw(im)
    for p in polys:
        d.polygon(p, fill=255); d.polygon([(1024 - x, y) for x, y in p], fill=255)
    for p in cut:
        d.polygon(p, fill=0); d.polygon([(1024 - x, y) for x, y in p], fill=0)
    return im.filter(ImageFilter.GaussianBlur(blur)).resize((512, 512), Image.LANCZOS)
beard = layer([[(318, 350), (345, 350), (362, 420), (400, 470), (440, 505), (478, 512), (512, 508), (512, 690), (440, 660), (370, 600), (325, 520)]], 9, [[(440, 455), (512, 450), (512, 505), (470, 503)]])
mou = layer([[(452, 462), (470, 442), (497, 436), (512, 440), (512, 459), (480, 462), (452, 482), (440, 500), (436, 486)]], 4)
scalp = layer([[(0, 0), (512, 0), (512, 118), (430, 120), (372, 150), (338, 205), (322, 270), (322, 350), (304, 350), (300, 270), (240, 255), (170, 290), (160, 400), (190, 500), (150, 560), (0, 560)]], 12)
Image.merge("RGB", (beard, mou, scalp)).save(os.path.join(out, "mask.png"), optimize=True)
for f, t, q in (("Map-COL.jpg", "skin.jpg", 92), ("Map-SPEC.jpg", "spec.jpg", 80), ("Infinite-Level_02_Tangent_SmoothUV.jpg", "normal.jpg", 92)):
    Image.open(os.path.join(src, f)).convert("L" if t == "spec.jpg" else "RGB").save(os.path.join(out, t), quality=q)
