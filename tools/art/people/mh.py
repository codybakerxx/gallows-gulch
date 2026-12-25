# reads the MakeHuman (CC0) data packed in ara3d-data
import gzip, json, struct, numpy as np, os
A = '/home/claude/dl/ara3d/x/package/assets/'
T = dict(Uint32Array=np.uint32, Uint16Array=np.uint16, Uint8Array=np.uint8, Float32Array=np.float32, Int16Array=np.int16, Int8Array=np.int8, Int32Array=np.int32)
def pack(f):
    b = gzip.decompress(open(A + f, 'rb').read()); n = struct.unpack('<I', b[4:8])[0]; j = json.loads(b[8:8 + n]); o = 8 + n
    r = {a['name']: np.frombuffer(b, T[a['type']], a['length'], o + a['offset']) for a in j['arrays']}
    return j['meta'], r
_t = None
def targets():
    global _t
    if _t is None: _t = pack('targets.pack')
    return _t
class Human:
    """a body from macro sliders; pos in decimetres like MakeHuman, y up, +z front"""
    def __init__(s, gender=1.0, age='young', muscle=0.5, weight=0.5, height=0.5, race='caucasian', old=0.0, extra=None):
        m, r = pack('base.pack'); s.meta, s.r = m, r; P = r['positions'].reshape(-1, 3).astype(np.float64).copy(); s.P = P
        # macros: age young..old blend
        ag = {'young': 1 - old, 'old': old}; g = {'male': gender, 'female': 1 - gender}
        mu = {'minmuscle': max(0, 1 - 2 * muscle), 'averagemuscle': 1 - abs(2 * muscle - 1), 'maxmuscle': max(0, 2 * muscle - 1)}
        we = {'minweight': max(0, 1 - 2 * weight), 'averageweight': 1 - abs(2 * weight - 1), 'maxweight': max(0, 2 * weight - 1)}
        he = {'minheight': max(0, 1 - 2 * height), 'maxheight': max(0, 2 * height - 1)}
        for a, wa in ag.items():
            for q, wq in g.items():
                if wa * wq <= 0: continue
                s.add(f'macrodetails/{race}-{q}-{a}', wa * wq)
                for x, wx in mu.items():
                    for y, wy in we.items():
                        if wx * wy <= 0: continue
                        s.add(f'macrodetails/universal-{q}-{a}-{x}-{y}', wa * wq * wx * wy)
                        for h, wh in he.items():
                            if wh > 0: s.add(f'macrodetails/height/{q}-{a}-{x}-{y}-{h}', wa * wq * wx * wy * wh)
                        s.add(f'macrodetails/proportions/{q}-{a}-{x}-{y}-idealproportions', wa * wq * wx * wy * 0.35)
        for k, w in (extra or {}).items(): s.add(k, w, True)
    def delta(s, k):
        m, r = targets(); t = m['targets'].get(k)
        if t is None: return None
        o, n, sc = t; q = lambda a, b: (r[a][o:o + n].astype(np.uint16) | (r[b][o:o + n].astype(np.uint16) << 8)).astype(np.int16).astype(np.int64).cumsum().astype(np.float64) * sc
        ix = np.cumsum(r['idx'][o:o + n].astype(np.int64)); return ix, np.stack([q('xlo', 'xhi'), q('ylo', 'yhi'), q('zlo', 'zhi')], 1)
    def add(s, k, w, must=False):
        d = s.delta(k)
        if d is None:
            if must: print('missing target', k)
            return
        s.P[d[0]] += d[1] * w
    def proxy(s, f):
        m, r = pack(f'proxies/{f}.pack'); n = m['vertexCount']; P = s.P; sc = np.ones(3)
        if m.get('scale'):
            for i, a in enumerate(m['scale']):
                if a: sc[i] = abs(P[a[0]][i] - P[a[1]][i]) / a[2]
        ref = r['refs'].reshape(-1, 3).astype(int); w = r['weights'].reshape(-1, 3); of = r['offsets'].reshape(-1, 3)
        V = (P[ref] * w[..., None]).sum(1) + of * sc
        return m, r, V
def faces(r):
    fs = r['faceSizes'].astype(int) if 'faceSizes' in r else np.full(len(r['faceVerts']) // 4, 4)
    fv, fu = r['faceVerts'].astype(int), r['faceUVs'].astype(int); o = np.concatenate([[0], np.cumsum(fs)]); return [fv[o[i]:o[i + 1]].tolist() for i in range(len(fs))], [fu[o[i]:o[i + 1]].tolist() for i in range(len(fs))]
