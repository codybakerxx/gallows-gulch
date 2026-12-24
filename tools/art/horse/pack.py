# everything of the horse in one file the game reads: assets/models/Horse.glb
import json, struct, sys, numpy as np; sys.path.insert(0, '/home/claude/horse'); import sdf, rig; from make import D
SC, US = 2.2, 2.0; bufs, views, acc, meshes = [], [], [], []; off = 0
def put(a, comp, typ, target=None):
    global off
    b = a.tobytes(); b += b'\0' * (-len(b) % 4); views.append(dict(buffer=0, byteOffset=off, byteLength=len(a.tobytes()))); acc.append(dict(bufferView=len(views) - 1, componentType=comp, count=len(a), type=typ)); bufs.append(b); off += len(b); return len(acc) - 1
def prim(name, P, N, UV, J, W, X, F, L=None):
    n = len(P); p = np.zeros((n, 4), np.int16); p[:, :3] = np.round(P / SC * 32767); q = np.zeros((n, 4), np.int8); q[:, :3] = np.round(N * 127); w = np.round(W * 255).astype(int); w[:, 0] += 255 - w.sum(1); assert (w >= 0).all() and np.abs(UV).max() <= US, np.abs(UV).max()
    a = dict(POSITION=put(p, 5122, 'VEC4'), _NRM=put(q, 5120, 'VEC4'), _UV=put(np.round(UV / US * 32767).astype(np.int16), 5122, 'VEC2'), _SI=put(J.astype(np.uint8), 5121, 'VEC4'), _SW=put(w.astype(np.uint8), 5121, 'VEC4'), _EX=put(np.clip(np.round(X * 255), 0, 255).astype(np.uint8), 5121, 'VEC4')); pr = [dict(attributes=a, indices=put(F.astype(np.uint16).ravel(), 5123, 'SCALAR'))]
    if L is not None: pr.append(dict(attributes=a, indices=put(L.astype(np.uint16).ravel(), 5123, 'SCALAR')))
    meshes.append(dict(name=name, primitives=pr)); print(name, n, len(F), 0 if L is None else len(L))
q = np.load(D + 'half.npz'); V, F, N, UV, J, W, lo = [q[k] for k in ('V', 'F', 'N', 'UV', 'J', 'W', 'lo')]; n = len(V); sw = np.array([rig.ID[x[:-1] + {'L': 'R', 'R': 'L'}[x[-1]]] if x[-1] in 'LR' else rig.ID[x] for x in rig.N])
mid = np.abs(V[:, 0]) < 1e-5; mp = np.where(mid, np.arange(n), np.cumsum(~mid) - 1 + n); keep = np.where(~mid)[0]; N[mid, 0] = 0; N /= np.linalg.norm(N, axis=1, keepdims=True); M = np.array([-1, 1, 1])
P2 = np.concatenate([V, V[keep] * M]); N2 = np.concatenate([N, N[keep] * M]); U2 = np.concatenate([UV, UV[keep]]); J2 = np.concatenate([J, sw[J[keep]]]); W2 = np.concatenate([W, W[keep]]); F2 = np.concatenate([F, mp[F][:, ::-1]]); L2 = np.concatenate([lo, mp[lo][:, ::-1]])
X = np.zeros((len(P2), 4)); E = np.array(sdf.EYE); R = sdf.EYE_R; a, b = np.meshgrid(np.linspace(0, np.pi, 9), np.linspace(0, 2 * np.pi, 15), indexing='ij'); s = np.stack([np.cos(a), np.sin(a) * np.cos(b), np.sin(a) * np.sin(b)], -1).reshape(-1, 3); i = np.arange(8 * 15).reshape(8, 15)[:, :-1].ravel(); f = np.concatenate([np.stack([i, i + 1, i + 15], 1), np.stack([i + 1, i + 16, i + 15], 1)]); c = np.cross(s[f[:, 1]] - s[f[:, 0]], s[f[:, 2]] - s[f[:, 0]]); f = np.where(((c * s[f].sum(1)).sum(1) < 0)[:, None], f[:, ::-1], f)
f = f[np.linalg.norm(c, axis=1) > 1e-6]; f = f[(s[f].mean(1)[:, 0] > -.25)]
for g in (1, -1):
    k = len(P2); m = np.array([g, 1, 1]); P2 = np.concatenate([P2, E * m + s * m * R]); N2 = np.concatenate([N2, s * m]); U2 = np.concatenate([U2, s[:, [2, 1]] * .5 + .5]); e = np.zeros((len(s), 4)); e[:, 0] = 1; X = np.concatenate([X, e]); jj = np.zeros((len(s), 4), int); jj[:] = rig.ID['head']; ww = np.zeros((len(s), 4)); ww[:, 0] = 1; J2 = np.concatenate([J2, jj]); W2 = np.concatenate([W2, ww]); ff = (f if g > 0 else f[:, ::-1]) + k; F2 = np.concatenate([F2, ff]); L2 = np.concatenate([L2, ff[::1]])
prim('body', P2, N2, U2, J2, W2, X, F2, L2)
t = np.load(D + 'tack.npz'); C = t['C']; X = np.stack([np.clip(t['E'] / .05, 0, 1), C / 255, np.clip(t['T'] * .8, 0, 1), C * 0], 1); tf = t['F']; c = C[tf[:, 0]]; bl = c == 3
# saddle, blanket, bridle and girth in one piece, with a light version for a horse seen from further off
from make import meshopt
def light(P, N, U, F, tgt):
    return meshopt(P, F, [tgt], attr=N, w=[.01] * 3)[0]
u = np.arange(len(t['P'])); lt = light(t['P'].astype(np.float32), t['N'].astype(np.float32), t['UV'], tf.astype(np.uint32), 3000)
prim('kit', t['P'], t['N'], np.clip(t['UV'], -1.99, 1.99), t['J'], t['W'], X, tf, lt)
h = np.load(D + 'hair.npz'); X = np.stack([np.clip(h['S'], 0, 1), (h['ID'] * 37 % 255) / 255, h['K'] / 255, h['UV'][:, 1]], 1); prim('hair', h['P'], h['N'], h['UV'], h['J'], h['W'], X, h['F'])
cl = json.load(open(D + 'clips.json')); extra = dict(sc=SC, us=US, bones=[[nm, p, [round(float(v), 4) for v in o]] for nm, p, o in zip(rig.N, rig.PAR, rig.POS)], tail=[[round(float(v), 4) for v in p] for p in h['tail']], ends={k: [round(float(x), 4) for x in v] for k, v in rig.TAILS.items()}, clips=cl, eye=[round(float(v), 4) for v in E])
J_ = json.dumps(dict(asset=dict(version='2.0', generator='horse/pack.py'), extras=extra, buffers=[dict(byteLength=off)], bufferViews=views, accessors=acc, meshes=meshes), separators=(',', ':')).encode(); J_ += b' ' * (-len(J_) % 4); B = b''.join(bufs); out = sys.argv[1]; open(out, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J_) + len(B)) + struct.pack('<II', len(J_), 0x4E4F534A) + J_ + struct.pack('<II', len(B), 0x004E4942) + B); print('bytes', 28 + len(J_) + len(B), 'json', len(J_))
