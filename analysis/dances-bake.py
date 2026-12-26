# Dances: real dancers' whole routines, from AIST++ (motions.zip, CC BY 4.0, Google; danced for the AIST Dance Video Database)
#   python3 -I analysis/dances-bake.py <motions.zip> <out folder> <name part>:<beats per minute>[:from beat:to beat] ...
# out: dances.bin (Int16) and dances.json. Every frame: where the hips are (across, off the floor, along: in half millimetres; the middle one is how
# far the whole of them is in the air), then 22 joints' turns (their first three numbers; the fourth is what is left of 1). Frames are per beat, not per
# second (STEPS a beat), so a routine lies on any track's beats as it is.
import importlib.util, json, math, os, struct, sys, zipfile
here = os.path.dirname(os.path.abspath(__file__)); sp = importlib.util.spec_from_file_location('aist', os.path.join(here, 'aist-read.py')); aist = importlib.util.module_from_spec(sp); sp.loader.exec_module(aist)
STEPS, NJ, ROAM = 16, 22, 1.3 # frames a beat; joints; how far from their spot a dancer may wander on the whole (metres, all told)
UP = [-1, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 9, 9, 12, 13, 14, 16, 17, 18, 19]
REST = [[-.0018, -.2233, .0282], [.0695, -.3139, .0239], [-.0677, -.3147, .0214], [-.0043, -.1144, .0015], [.1023, -.6899, .0169], [-.1078, -.6964, .0150], [.0011, .0208, .0026], [.0884, -1.0879, -.0268], [-.0920, -1.0951, -.0273], [.0026, .0737, .0280], [.1148, -1.1437, .0925], [-.1174, -1.1430, .0961], [-.0002, .2876, -.0148], [.0815, .1955, -.0060], [-.0791, .1926, -.0106], [.0050, .3526, .0365], [.1724, .2260, -.0149], [-.1752, .2251, -.0197], [.4320, .2132, -.0424], [-.4289, .2118, -.0411], [.6813, .2222, -.0435], [-.6842, .2196, -.0467]]
TOUCH = {7: .065, 8: .065, 10: .02, 11: .02, 4: .05, 5: .05, 20: .04, 21: .04, 0: .11} # what can stand on the floor, and how thick it is
def turned(q, v): x, y, z, w = q; tx, ty, tz = 2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]
def times(a, b): ax, ay, az, aw = a; bx, by, bz, bw = b; return [aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz]
def lowest(qs, hip): # the lowest part of them that could touch the floor
    G, W = [qs[0]], [hip]; low = hip - TOUCH[0]
    for j in range(1, 22):
        u = UP[j]; W.append(W[u] + turned(G[u], [REST[j][c] - REST[u][c] for c in range(3)])[1]); G.append(times(G[u], qs[j]))
        if j in TOUCH: low = min(low, W[j] - TOUCH[j])
    return low
def quat(v):
    a = math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2); s = math.sin(a / 2) / a if a > 1e-8 else 0.5; return [v[0] * s, v[1] * s, v[2] * s, math.cos(a / 2)]
def main():
    zf, out, picks = sys.argv[1], sys.argv[2], sys.argv[3:]; z = zipfile.ZipFile(zf); names = [n for n in z.namelist() if n.endswith('.pkl') and '/._' not in n and not n.split('/')[-1].startswith('.')]; blob = bytearray(); meta = []
    for p in picks:
        f = p.split(':'); hit = [n for n in names if f[0] in n]; assert len(hit) == 1, (f[0], hit); d = aist.load(z, hit[0]); P, (T, _) = d['smpl_poses']; R = d['smpl_trans'][0]; S = d['smpl_scaling'][0][0]; per = 3600.0 / float(f[1]); a, b = (float(f[2]), float(f[3])) if len(f) > 3 else (0.0, float(round(T / per)))
        Q = [[quat(P[t * 72 + j * 3:t * 72 + j * 3 + 3]) for t in range(T)] for j in range(NJ)]
        for q in Q:
            for t in range(1, T):
                if sum(x * y for x, y in zip(q[t], q[t - 1])) < 0: q[t] = [-x for x in q[t]]
        # the measuring's own tremor, taken out over about a twentieth of a second; the steps stay
        sig = 1.7; K = [math.exp(-0.5 * (i / sig) ** 2) for i in range(-5, 6)]
        def soft(rows, wide=1):
            o = []
            for t in range(len(rows)):
                acc = [0.0] * len(rows[0]); w = 0
                for i, k in zip(range(-5, 6), K):
                    r = rows[min(len(rows) - 1, max(0, t + i * wide))]; w += k
                    for c in range(len(acc)): acc[c] += r[c] * k
                o.append([x / w for x in acc])
            return o
        Q = [soft(q) for q in Q]; H = soft([[R[t * 3 + c] / S for c in range(3)] for t in range(T)])
        def at(rows, t):
            t = min(T - 1.001, max(0, t)); i = int(t); f_ = t - i; return [x + (y - x) * f_ for x, y in zip(rows[i], rows[i + 1])]
        # where they land: the moments the whole body slows right down. First where in the beat those fall on the whole, then
        # beat by beat, time is eased (never more than a fifth of a beat) so each landing falls on its beat
        E = [0.0] * T
        for q in Q[1:]:
            for t in range(1, T - 1): E[t] += 2 * math.acos(min(1.0, abs(sum(x * y for x, y in zip(q[t - 1], q[t + 1])))))
        for t in range(1, T - 1): E[t] += 6 * math.sqrt(sum((H[t + 1][c] - H[t - 1][c]) ** 2 for c in range(3)))
        E[0], E[-1] = E[1], E[-2]; mean = sum(E) / T; lows = []
        for t in range(6, T - 6):
            if E[t] == min(E[t - 5:t + 6]): lows.append((t / per, min(1.0, (min(max(E[max(0, t - 16):t + 1]), max(E[t:t + 17])) - E[t]) / mean)))
        ph = max((sum(w * math.exp(-((((x - f_ / 48 + 0.5) % 1) - 0.5) / 0.12) ** 2) for x, w in lows), f_ / 48) for f_ in range(48))[1]; ph = ph - 1 if ph > 0.5 else ph
        def ease(n_):
            num, den = 0.0, 0.8
            for x, w in lows:
                k = round(x - ph); dev = x - ph - k
                if abs(dev) < 0.32: g = w * math.exp(-0.5 * ((k - n_) / 0.7) ** 2) * 2.2; num += g * dev; den += g
            return max(-0.2, min(0.2, num / den))
        off = [ease(k) for k in range(-1, int(round(T / per)) + 3)]
        def when(x): i = int(math.floor(x)); f_ = x - i; f_ = f_ * f_ * (3 - 2 * f_); return x + ph + off[i + 1] + (off[i + 2] - off[i + 1]) * f_
        score = lambda g: sum(w * math.cos(2 * math.pi * g(x)) for x, w in lows) / sum(w for x, w in lows)
        def back(x): 
            y = x - ph
            for _ in range(8): y -= when(y) - x if y > -0.9 and y < b + 0.9 else 0
            return y
        print('   lands at %.2f; on the beat: %.2f as danced, %.2f shifted, %.2f eased' % (ph, score(lambda x: x), score(lambda x: x - ph), score(back)))
        n = int(round((b - a) * STEPS)) + 1; start = len(blob) // 2
        unit = lambda v: [x / math.sqrt(sum(y * y for y in v)) for x in v]
        air = [[lowest([unit(q[t]) for q in Q], H[t][1])] for t in range(T)]; ground = sorted(x[0] for x in air)[T // 8]; air = soft([[max(0.0, x[0] - ground - 0.035)] for x in air])
        slow = soft([H[t * 12] for t in range(T // 12)], 2); slow = [at(slow, min(len(slow) - 1.01, t / 12)) for t in range(T)]; mid = [sum(h[c] for h in H) / T for c in range(3)]
        keep = [min(1.0, ROAM / max(1e-6, max(h[c] for h in slow) - min(h[c] for h in slow))) for c in range(3)]
        H = [[(slow[t][c] - mid[c]) * keep[c] + H[t][c] - slow[t][c] for c in range(3)] for t in range(T)]
        for i in range(n):
            t = when(a + i / STEPS) * per; h = at(H, t); blob += struct.pack('<3h', *[max(-32767, min(32767, round(v_ * 2000))) for v_ in (h[0], at(air, t)[0], h[2])])
            for q in Q:
                v = at(q, t); l = math.sqrt(sum(x * x for x in v)); s = -1 if v[3] < 0 else 1; blob += struct.pack('<3h', *[round(s * x / l * 32767) for x in v[:3]])
        meta.append({'name': f[0], 'at': start, 'frames': n, 'beats': b - a, 'bpm': float(f[1])}); print(meta[-1], 'highest %.2f m, keeps %.2f %.2f' % (max(x[0] for x in air), keep[0], keep[2]))
    os.makedirs(out, exist_ok=True); open(os.path.join(out, 'dances.bin'), 'wb').write(blob); json.dump({'steps': STEPS, 'joints': NJ, 'dances': meta}, open(os.path.join(out, 'dances.json'), 'w')); print(len(blob))
main()
