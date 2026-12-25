# The temple's carved gods: 24 sculptures (Cleveland Museum of Art, CC0 photographs) turned into stone relief,
# one sheet of 8 x 3 cells of 340 x 680: relief.jpg (red, green: slope; blue: the carving's own light and dark)
# and depth.jpg (how far it stands out; 0 is the wall behind).
#   python3 -I analysis/temple-bake.py <folder of <id>.jpg> <work folder>   (needs Pillow and node)
import os, site, subprocess, sys
site.addsitedir(site.getusersitepackages())
from PIL import Image, ImageOps
SRC, WORK = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.abspath(__file__))
IDS = "138692 145407 111811 140437 137023 154793 137128 164838 165154 145695 126240 137220 135716 134215 137129 141270 145968 147449 149035 150996 169342 149965 143880 135837".split()
W, H = 340, 680
os.makedirs(WORK, exist_ok=True)
with open(f"{WORK}/in.bin", "wb") as f, open(f"{WORK}/sizes.txt", "w") as g:
    for i in IDS:
        im = Image.open(f"{SRC}/{i}.jpg").convert("RGB"); im.thumbnail((900, 900)); f.write(im.tobytes()); g.write(f"{im.width} {im.height}\n")
subprocess.run(["node", f"{HERE}/temple-relief.mjs", WORK, str(W), str(H)], check=True)
raw, dep = open(f"{WORK}/relief.bin", "rb").read(), open(f"{WORK}/depth.bin", "rb").read()
A, B = Image.new("RGB", (8 * W, 3 * H), (128, 128, 128)), Image.new("L", (8 * W, 3 * H))
for k in range(len(IDS)):
    at = ((k % 8) * W, (k // 8) * H)
    A.paste(Image.frombytes("RGB", (W, H), raw[k * W * H * 3:(k + 1) * W * H * 3]), at); B.paste(Image.frombytes("L", (W, H), dep[k * W * H:(k + 1) * W * H]), at)
A.save(f"{HERE}/../data/temple/relief.jpg", quality=88, subsampling=0); B.save(f"{HERE}/../data/temple/depth.jpg", quality=85)
