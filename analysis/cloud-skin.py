#!/usr/bin/env python3
"""The skin of a real cloud, for the cloud of Cow Den.
   python3 -I analysis/cloud-skin.py <density.npy> <out folder>      (needs numpy, scipy, pillow)
density.npy is the Walt Disney Animation Studios Cloud (quarter size) as an array [x, y up, z]; that volume was modelled from a photograph of a real cumulus.
   1. how far every point is from the cloud's surface; 2. the same for the cloud with its smaller heaps smoothed away; 3. sheets of the surface, 160 points wide, taken all
round it: at each place of the smooth surface, and at each height over it, how far the real surface is; 4. the sheets sewn together, along the lines where they differ least,
into one of 512 x 512 that repeats. Also measured: how the density rises from the edge inward.  ->  skin.bin (512 x 512 x 27, one byte), skin.json, skin.png"""
import sys, json, time, numpy as np
from scipy.ndimage import gaussian_filter as blur, distance_transform_edt as edt, map_coordinates as at
from PIL import Image
src, out = sys.argv[1:3]; t0 = time.time(); say = lambda *a: print(round(time.time() - t0), "s", *a, flush=True)
SMOOTH, P, OV, T, DEEP, STEP = 17.0, 160, 32, 512, 13, 2.5 # voxels; T = 4 * (P - OV)
G = np.load(src).astype(np.float32); pad = 40; G = np.pad(G, pad); K = blur(G, 0.7); S = np.clip(edt(K < 0.2).astype(np.float32) - edt(K >= 0.2).astype(np.float32), -70, 70); S = blur(S, 0.6); say("distance", S.shape)
L = blur(S, SMOOTH); say("smooth")
prof = {}; ys = np.arange(G.shape[1]); live = np.nonzero(G.sum((0, 2)) > 50)[0]; y0, y1 = live[0], live[-1]
for name, a, b in (("foot", 0.0, 0.25), ("middle", 0.35, 0.65), ("crown", 0.65, 1.0)):
    s = slice(int(y0 + a * (y1 - y0)), int(y0 + b * (y1 - y0))); q, g = S[:, s].ravel(), G[:, s].ravel(); prof[name] = [round(float(g[(q > -d - 1) & (q <= -d)].mean()), 3) for d in range(0, 24, 2)]
say("density from the edge inward", prof)
near = np.argwhere((np.abs(L) < 0.6)); near = near[near[:, 1] > y0 + 0.30 * (y1 - y0)]; rng = np.random.default_rng(3); grid = np.stack(np.meshgrid(np.arange(P) - P / 2, np.arange(P) - P / 2, indexing="ij"), -1).reshape(-1, 2); sheets, tries = [], 0
def grad(F, x): return np.stack([at(F, x + e[:, None], order=1) - at(F, x - e[:, None], order=1) for e in np.eye(3) * 2.0]) / 4.0
while len(sheets) < 260 and tries < 6000:
    tries += 1; x0 = near[rng.integers(len(near))].astype(float); n = grad(L, x0[:, None])[:, 0]; ln = np.linalg.norm(n)
    if ln < 0.35: continue
    n /= ln
    if not -0.15 < n[1] < 0.85: continue
    u = np.cross([0, 1, 0], n); u /= np.linalg.norm(u); w = np.cross(n, u); base = x0[:, None] + u[:, None] * grid[:, 0] + w[:, None] * grid[:, 1]; h = np.zeros(P * P); ok = True
    for i in range(9):
        x = base + n[:, None] * h; f = at(L, x, order=1, mode="nearest"); k = np.maximum((grad(L, x) * n[:, None]).sum(0), 0.25); h -= np.clip(f / k, -8, 8)
        if i == 3 and (np.abs(h) > 85).any(): ok = False; break
    if not ok or np.abs(at(L, base + n[:, None] * h, order=1, mode="nearest")).max() > 2.0 or np.abs(h).max() > 75: continue
    x = base + n[:, None] * h; g = grad(L, x); g /= np.linalg.norm(g, axis=0) + 1e-6; g = np.stack([blur(c.reshape(P, P), 4) for c in g]).reshape(3, -1)
    s = np.stack([at(S, x + g * (d * STEP), order=1, mode="nearest") for d in range(-DEEP, DEEP + 1)], -1).reshape(P, P, 2 * DEEP + 1); mid = s[..., DEEP]
    if mid.std() < 3.0 or np.abs(mid).max() > 45: continue
    sheets.append(s.astype(np.float32))
say(len(sheets), "sheets from", tries); assert len(sheets) >= 40
def seam(e): # the line of least difference through a strip, top to bottom: which column at each row
    c = e.copy()
    for i in range(1, len(c)): l = np.pad(c[i - 1], 1, constant_values=1e9); c[i] += np.minimum(np.minimum(l[:-2], l[1:-1]), l[2:])
    j = int(c[-1].argmin()); r = [j]
    for i in range(len(c) - 2, -1, -1): a = max(0, j - 1); j = a + int(c[i, a:j + 2].argmin()); r.append(j)
    return np.array(r[::-1])
C = np.zeros((T, T, 2 * DEEP + 1), np.float32); F = np.zeros((T, T), bool); used = set(); N = T // (P - OV)
for a in range(N):
    for b in range(N):
        ii, jj = np.meshgrid((a * (P - OV) + np.arange(P)) % T, (b * (P - OV) + np.arange(P)) % T, indexing="ij"); old, full = C[ii, jj], F[ii, jj]; err = [(((s - old)[full][::3] ** 2).mean() if full.any() else 0) + 1e6 * (k in used) for k, s in enumerate(sheets)]; k = int(np.argmin(err)) if full.any() else int(rng.integers(len(sheets))); used.add(k); s = sheets[k]; M = np.ones((P, P), np.float32); e = ((s - old) ** 2).mean(-1); i0 = np.arange(P)
        if full[P // 2, :OV].all(): c = seam(e[:, :OV]); M[np.arange(P)[None, :] < c[:, None]] = 0
        if full[P // 2, -OV:].all(): c = seam(e[:, -OV:]); M[np.arange(P)[None, :] > P - OV + c[:, None]] = 0
        if full[:OV, P // 2].all(): c = seam(e[:OV].T); M[np.arange(P)[:, None] < c[None, :]] = 0
        if full[-OV:, P // 2].all(): c = seam(e[-OV:].T); M[np.arange(P)[:, None] > P - OV + c[None, :]] = 0
        M = blur(M, 2.0); M[~full] = 1; C[ii, jj] = old + (s - old) * M[..., None]; F[ii, jj] = True; say("sewn", a, b, "difference", round(float(err[k]), 1))
C = C.transpose(2, 1, 0) # depth, up, along
C -= np.median(C[DEEP]); q = np.uint8(np.clip(np.round(127.5 + C * 5.0), 0, 255)); q.tofile(out + "/skin.bin"); m = C[DEEP]
json.dump({"size": T, "deep": 2 * DEEP + 1, "step": STEP, "unit": 5.0, "spread": round(float(m.std()), 2), "skew": round(float(((m - m.mean()) ** 3).mean() / m.std() ** 3), 2), "density": prof}, open(out + "/skin.json", "w"))
sh = np.full((T, T), 1e3, np.float32) # a look at it: the height of the outermost surface, lit from the upper right
for d in range(2 * DEEP + 1): sh = np.where((C[d] < 0), (d - DEEP) * STEP - C[d], sh)
sh = np.where(sh > 900, -DEEP * STEP, sh); gy, gx = np.gradient(np.tile(sh, (1, 2))); l = (gx * -0.6 + gy * -0.6 + 0.7) / np.sqrt(gx ** 2 + gy ** 2 + 1); Image.fromarray(np.uint8(np.clip(l * 0.8 + 0.15, 0, 1) * 255)[::-1]).save(out + "/skin.png"); say("done", {"spread": float(m.std())})
