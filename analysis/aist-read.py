# reads AIST++ motions (smpl_poses, smpl_trans, smpl_scaling) without running anything a pickle might carry: only plain
# number arrays are allowed, everything else is refused
import io, pickle, struct, zipfile
class Arr:
    def __init__(s, *a): s.shape = None; s.data = None; s.dt = None
    def __setstate__(s, st): _, s.shape, s.dt, s.f, s.data = st
    def values(s):
        n = len(s.data) // s.dt.size; return struct.unpack('<%d%s' % (n, {8: 'd', 4: 'f'}[s.dt.size]), s.data)
class Dt:
    def __init__(s, code='f8', *a): s.code = code; s.size = int(code[1:])
    def __setstate__(s, st): pass
def scalar(dt, raw): return struct.unpack('<' + {8: 'd', 4: 'f'}[dt.size], raw)[0]
OK = {('numpy.core.multiarray', '_reconstruct'): lambda *a: Arr(), ('numpy.core.multiarray', 'scalar'): scalar, ('numpy', 'ndarray'): Arr, ('numpy', 'dtype'): Dt, ('_codecs', 'encode'): lambda t, e: t.encode(e)}
class Safe(pickle.Unpickler):
    def find_class(s, m, n):
        if (m, n) in OK: return OK[(m, n)]
        raise pickle.UnpicklingError('refused: %s.%s' % (m, n))
def load(zf, name):
    with zf.open(name) as f: d = Safe(io.BytesIO(f.read()), encoding='latin1').load()
    return {k: (v.values() if isinstance(v, Arr) else v, getattr(v, 'shape', None)) for k, v in d.items()}
if __name__ == '__main__':
    import sys
    z = zipfile.ZipFile(sys.argv[1]); N = [n for n in z.namelist() if n.endswith('.pkl')]; d = load(z, [n for n in N if sys.argv[2] in n][0])
    for k, (v, s) in d.items(): print(k, s, v[:6] if isinstance(v, tuple) else v)
