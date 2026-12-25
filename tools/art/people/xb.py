# Xbot.glb: skeleton in the game's bind space, poses from its clips
import json, struct, numpy as np
G = '/home/claude/gallows-gulch/assets/models/'
def glb(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); return j, b[28 + n:]
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; NC = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)
def acc(j, B, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); t = CT[a['componentType']]; n = NC[a['type']]; st = v.get('byteStride', 0); sz = np.dtype(t).itemsize * n
    if st and st != sz: r = np.stack([np.frombuffer(B, t, n, o + k * st) for k in range(a['count'])])
    else: r = np.frombuffer(B, t, a['count'] * n, o).reshape(-1, n)
    r = r.astype(np.float64) if t == np.float32 else r
    if a.get('normalized'): r = r / np.iinfo(t).max
    return r
def q2m(q):
    x, y, z, w = q; return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def slerp(a, b, t):
    d = a @ b; b = b if d >= 0 else -b; d = abs(d)
    if d > .9995: r = a + (b - a) * t; return r / np.linalg.norm(r)
    th = np.arccos(d); return (np.sin((1 - t) * th) * a + np.sin(t * th) * b) / np.sin(th)
class X:
    def __init__(s):
        s.j, s.B = glb(G + 'Xbot.glb'); j = s.j; s.skin = j['skins'][0]; s.jn = s.skin['joints']; s.names = [j['nodes'][i]['name'].replace('mixamorig', '').replace(':', '') for i in s.jn]; s.ix = {n: i for i, n in enumerate(s.names)}
        s.ibm = acc(j, s.B, s.skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1); s.bind = np.linalg.inv(s.ibm); s.par = {}
        for i, n in enumerate(j['nodes']):
            for c in n.get('children', []): s.par[c] = i
        s.anim = {a['name']: a for a in j['animations']}
    def head(s, n): return s.bind[s.ix[n]][:3, 3]
    def local(s, clip=None, t=0.0, over=None):
        L = {}
        for i, n in enumerate(s.j['nodes']):
            L[i] = [np.array(n.get('translation', [0, 0, 0.]), float), np.array(n.get('rotation', [0, 0, 0, 1.]), float), np.array(n.get('scale', [1, 1, 1.]), float)]
        if clip:
            a = s.anim[clip]
            for c in a['channels']:
                sm = a['samplers'][c['sampler']]; T = acc(s.j, s.B, sm['input'])[:, 0]; V = acc(s.j, s.B, sm['output']); k = np.clip(np.searchsorted(T, t) - 1, 0, len(T) - 2); u = np.clip((t - T[k]) / (T[k + 1] - T[k]), 0, 1); p = c['target']['path']; n = c['target']['node']
                if p == 'rotation': L[n][1] = slerp(V[k], V[k + 1], u)
                else: L[n][0 if p == 'translation' else 2] = V[k] * (1 - u) + V[k + 1] * u
        return L
    def world(s, L):
        W = {}
        def g(i):
            if i in W: return W[i]
            t, q, c = L[i]; M = np.eye(4); M[:3, :3] = q2m(q / np.linalg.norm(q)) * c; M[:3, 3] = t; W[i] = (g(s.par[i]) @ M) if i in s.par else M; return W[i]
        return np.stack([g(i) for i in s.jn])
    def mesh(s, name):
        for n in s.j['nodes']:
            if 'mesh' in n and n['name'] == name:
                p = s.j['meshes'][n['mesh']]['primitives'][0]; A = p['attributes']; return acc(s.j, s.B, A['POSITION']), acc(s.j, s.B, p['indices']).reshape(-1, 3).astype(int), acc(s.j, s.B, A['JOINTS_0']).astype(int), acc(s.j, s.B, A['WEIGHTS_0'])
