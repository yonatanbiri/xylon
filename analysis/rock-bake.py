# The cave's rock: two real scans (Poly Haven, CC0) each packed into one picture: red and green its relief (the normal
# map's x and y), blue its tone (how light it is, times what lies in its own shade), evened so no patch stands out when it repeats.
#   python3 analysis/rock-bake.py <folder with the scans> data/cave
import sys
import site; sys.path.append(site.getusersitepackages())
from PIL import Image, ImageChops, ImageFilter, ImageStat
src, out = sys.argv[1:3]
for name, to, side, q in (('rock_boulder_dry', 'rock-near.jpg', 1536, 86), ('rock_wall_02', 'rock-far.jpg', 1024, 88)):
    op = lambda k, m: Image.open('%s/%s-%s.jpg' % (src, name, k)).convert(m).resize((side, side), Image.LANCZOS)
    tone = ImageChops.multiply(op('Diffuse', 'L'), op('AO', 'L').point(lambda v: 110 + v * 145 // 255))
    big = Image.new('L', (side * 3, side * 3)) # blurred over its own edges, so it still meets itself
    for x in range(3):
        for y in range(3): big.paste(tone, (x * side, y * side))
    low = big.resize((side * 3 // 8, side * 3 // 8), Image.BOX).filter(ImageFilter.GaussianBlur(side / 8 / 7)).resize((side * 3, side * 3), Image.BICUBIC).crop((side, side, 2 * side, 2 * side))
    a, b = tone.load(), low.load(); t = Image.new('L', (side, side)); c = t.load()
    for y in range(side):
        for x in range(side): c[x, y] = max(0, min(255, int(128 + (a[x, y] - b[x, y]) * 1.25 + (b[x, y] - 128) * 0.12)))
    m = ImageStat.Stat(t).mean[0]; t = t.point(lambda v: max(0, min(255, int(v + 128 - m))))
    n = op('nor_gl', 'RGB').split(); Image.merge('RGB', (n[0], n[1], t)).save('%s/%s' % (out, to), quality=q, subsampling=0); print(to, ImageStat.Stat(t).mean, ImageStat.Stat(t).stddev)
