# The sun (Elixir, src/looks/sleeves/playa.js) from two pictures by NASA's Solar Dynamics Observatory, taken at the same hour:
#   python3 analysis/sun-bake.py <folder with latest_4096_0304.jpg and latest_4096_0171.jpg> data/sun/sun.jpg
# https://sdo.gsfc.nasa.gov/assets/img/latest/ (public domain; "Courtesy of NASA/SDO and the AIA, EVE, and HMI science teams").
# Red holds the hot gas at the surface (304), green the loops of the corona (171), blue the surface again, blurred: which way it lies.
import sys, os
sys.path.append(os.path.expanduser('~/Library/Python/3.9/lib/python/site-packages'))
from PIL import Image, ImageFilter, ImageOps, ImageDraw, ImageChops
src, out = sys.argv[1:3]; N = 2560
def picture(chan):
    return Image.open(f'{src}/latest_4096_{chan}.jpg').convert('RGB')
def light(chan): # the pictures are tinted: the brightest colour carries the light, the next takes over where it is full
    r, g, b = picture(chan).split(); return Image.blend(r, g, 0.42) if chan == '0304' else Image.blend(r, g, 0.5)
def level(im, lo, hi, gamma):
    return im.point([round(255 * min(1, max(0, (i / 255 - lo) / (hi - lo))) ** gamma) for i in range(256)])
def quant(im, q): # the value below which a share q of the disc lies
    h = im.crop((700, 700, 3396, 3396)).histogram(); n = sum(h) * q; s = 0
    for i, c in enumerate(h):
        s += c
        if s >= n: return i / 255
hot, loops = light('0304'), light('0171')
mask = Image.new('L', (4096, 4096), 0); ImageDraw.Draw(mask).ellipse((40, 40, 4056, 4056), fill=255); ImageDraw.Draw(mask).rectangle((0, 3860, 2300, 4096), fill=0); mask = mask.filter(ImageFilter.GaussianBlur(24)) # the writing in the corners goes
print('304', quant(hot, .01), quant(hot, .5), quant(hot, .997), '171', quant(loops, .01), quant(loops, .5), quant(loops, .997))
hot = ImageChops.multiply(level(hot, quant(hot, .004) * 0.6, quant(hot, .9985), 0.85), mask); loops = ImageChops.multiply(level(loops, quant(loops, .01) * 0.5, quant(loops, .9985), 0.95), mask)
hot, loops = [im.resize((N, N), Image.LANCZOS) for im in (hot, loops)]
os.makedirs(os.path.dirname(out), exist_ok=True)
Image.merge('RGB', (hot, loops, hot.filter(ImageFilter.GaussianBlur(9)))).save(out, quality=86, subsampling=0); print(os.path.getsize(out) // 1024, 'KB')
