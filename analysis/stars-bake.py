"""The naked-eye sky for the desert night (Underhead): the Yale Bright Star Catalogue (5th ed., Hoffleit & Warren, public),
the part of it that stands over Sinai on a winter evening, each star where it is, as bright as it is and of its own colour.
usage: python3 analysis/stars-bake.py <bsc5.dat> data/sky/stars.json   (x, y in the scene's units, light, colour index)"""
import json, math, sys
CENTRE = (math.radians(86.0), math.radians(13.0)); ROLL = math.radians(-24); SCALE = 1.06
ra0, de0 = CENTRE; out = []
for line in open(sys.argv[1], encoding='latin-1'):
    try:
        ra = math.radians(15 * (float(line[75:77]) + float(line[77:79]) / 60 + float(line[79:83]) / 3600)); de = math.radians((float(line[84:86]) + float(line[86:88]) / 60 + float(line[88:90]) / 3600) * (-1 if line[83] == '-' else 1)); mag = float(line[102:107])
    except ValueError: continue
    try: bv = float(line[109:114])
    except ValueError: bv = 0.4
    c = math.sin(de0) * math.sin(de) + math.cos(de0) * math.cos(de) * math.cos(ra - ra0)
    if c < 0.2: continue
    k = 2 / (1 + c); x = -k * math.cos(de) * math.sin(ra - ra0); y = k * (math.cos(de0) * math.sin(de) - math.sin(de0) * math.cos(de) * math.cos(ra - ra0))
    x, y = x * math.cos(ROLL) - y * math.sin(ROLL), x * math.sin(ROLL) + y * math.cos(ROLL); x *= SCALE; y = y * SCALE + 0.36
    if abs(x) > 1.5 or y < -0.1 or y > 1.0: continue
    out.append((round(x, 4), round(y, 4), round(10 ** (-0.4 * mag), 5), round(bv, 2)))
out.sort(key=lambda s: -s[2]); json.dump(out, open(sys.argv[2], 'w'), separators=(',', ':')); print(len(out), 'stars; brightest', out[:6])
