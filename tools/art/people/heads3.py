# non-rigid fit of the MakeHuman head onto the scan
from heads2 import *
S = 2.13; C0 = np.array([-.095, 1.62, 0]); me = (ec(eL) + ec(eR)) / 2
def near(P, p, w): d = ((P - p) * w); return int(np.argmin((d * d).sum(1)))
A = P0; idx = {}; T = {}
def L(name, p_mh, p_scan, w=(1, 1, 1)): i = near(A, np.array(p_mh, float), np.array(w)); idx[name] = i; T[name] = p_scan
def sc(p, w=(1, 1, 1)): return V[near(V, np.array(p, float), np.array(w))]
f = (1, 1, .0)   # front points: match x, y; take the frontmost
def front(P, x, y, r):  # surface point at x, y seen from the front
    m = (np.abs(P[:, 0] - x) < r) & (np.abs(P[:, 1] - y) < r); i = np.where(m)[0]; z = P[i, 2]; k = i[z > z.max() - r * 1.5]; return k[np.argmin((P[k, 0] - x) ** 2 + (P[k, 1] - y) ** 2)]
def FL(name, mx, my, sx, sy): idx[name] = front(A, mx, my, .05); T[name] = V[front(V, sx, sy, .1)]
FL('nose', 0, 7.81, -.08, 1.12); FL('sub', 0, 7.70, -.075, .90); FL('mouth', 0, 7.57, -.06, .45); FL('chin', 0, 7.27, -.07, -.27); FL('brow', 0, 8.50, -.09, 2.22); FL('root', 0, 8.22, -.09, 1.70); FL('fore', 0, 8.9, -.09, 3.05)
for s in (1, -1): 
    x = lambda a: -.095 + s * a; n = 'LR'[s < 0]
    FL('mc' + n, s * .235, 7.565, -.06 + s * .42, .40); FL('ala' + n, s * .17, 7.78, x(.37), 1.05); FL('chk' + n, s * .42, 7.9, x(.92), 1.05); FL('browo' + n, s * .42, 8.45, x(.92), 2.12)
    FL('eyei' + n, s * .16, 8.20, x(.34), 1.64); FL('eyeo' + n, s * .455, 8.21, x(.93), 1.63); FL('eyec' + n, s * .293, 8.18, x(.625), 1.60)
    def side(P, y, z, r):
        o = .095 if P is V else 0; x_ = (P[:, 0] + o) * s; c = np.where(x_ > (.35 if P is A else .7))[0]; d = np.hypot(P[c, 1] - y, P[c, 2] - z); c = c[d < max(r * 1.6, np.sort(d)[2])]; return c[np.argmax(x_[c])]
    for nm, a, b in (('eart', (8.24, .42), (1.88, .15)), ('earl', (7.77, .55), (.74, .42)), ('earb', (8.1, .30), (1.55, -.12)), ('earf', (8.0, .68), (1.35, .55)), ('jaw', (7.42, .6), (.12, .55)), ('temp', (8.45, .85), (2.2, 1.0)), ('par', (8.75, .1), (2.75, -.3)), ('jawf', (7.3, 1.1), (-.18, 1.25))): idx[nm + n] = side(A, *a, .05); T[nm + n] = V[side(V, *b, .1)]
m = np.where(hd)[0]
idx['crown'] = m[np.argmax(A[m, 1])]; T['crown'] = V[np.argmax(V[:, 1])]; b = np.where((np.abs(A[:, 0]) < .05) & (np.abs(A[:, 1] - 8.4) < .06))[0]; idx['back'] = b[np.argmin(A[b, 2])]; b = np.where((np.abs(V[:, 0] + .095) < .1) & (np.abs(V[:, 1] - 2.0) < .1))[0]; T['back'] = V[b[np.argmin(V[b, 2])]]
b = np.where((np.abs(A[:, 0]) < .05) & (np.abs(A[:, 1] - 7.62) < .06))[0]; idx['nape'] = b[np.argmin(A[b, 2])]; b = np.where((np.abs(V[:, 0] + .095) < .1) & (np.abs(V[:, 1] - .6) < .1))[0]; T['nape'] = V[b[np.argmin(V[b, 2])]]
ks = list(idx); src = A[[idx[k] for k in ks]]; dst = np.array([T[k] for k in ks])
for k, a, b_ in zip(ks, src, dst): print(k, a.round(2), b_.round(2), end='; ')
sim = lambda P: (P - me) * S + np.array([-.095, 1.655, 1.635])
rb = RBFInterpolator(sim(src), dst - sim(src), kernel='linear', smoothing=.02, degree=1)
HV = np.where(P0[:, 1] > ec(eL)[1] - 1.6)[0]; inv = np.full(13380, -1); inv[HV] = np.arange(len(HV)); HF = [[inv[i] for i in f] for f in fv]; keep = [k for k, f in enumerate(HF) if min(f) >= 0]; HFU = [fu[k] for k in keep]; HF = [HF[k] for k in keep]
Q = sim(P0[HV]); Q = Q + rb(Q)
tri = lambda fs: np.array([[f[0], f[i], f[i + 1]] for f in fs for i in range(1, len(f) - 1)]); HT = tri(HF); HTU = tri(HFU)
def norms(P, T): n = np.zeros_like(P); c = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); [np.add.at(n, T[:, i], c) for i in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
sn = norms(V, F); bv = BVHTree.FromPolygons(V.tolist(), F.tolist())
E = np.unique(np.sort(np.concatenate([HT[:, [0, 1]], HT[:, [1, 2]], HT[:, [2, 0]]]), 1), axis=0); n = len(HV); W = sp.coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (n, n)); W = W + W.T; Lp = sp.diags(np.asarray(W.sum(1)).ravel()) - W
# inner parts (mouth cavity, eye sockets, nostrils) follow, they do not lead
q0 = Q.copy()
for it, lam in enumerate((30, 15, 8, 4, 2, 1, .6, .4, .3)):
    nq = norms(Q, HT); D = np.zeros_like(Q); w = np.zeros(n)
    for i in range(n):
        co, no, fi, di = bv.find_nearest(Q[i].tolist())
        a, b, c = F[fi]; nn = sn[a] + sn[b] + sn[c]; ok = nn @ nq[i] > 1.0 and di < .5
        if ok: D[i] = np.array(co) - Q[i]; w[i] = 1
    M = sp.diags(w) + lam * (Lp @ Lp) * .5 + 1e-4 * sp.eye(n); X = sl.splu(M.tocsc()).solve(D * w[:, None]); Q = Q + X
    print(it, 'used %.2f' % w.mean(), 'mean gap %.4f' % np.linalg.norm(D[w > 0], axis=1).mean(), 'moved %.4f' % np.linalg.norm(X, axis=1).mean())
pickle.dump(dict(HV=HV, HT=HT, HTU=HTU, HF=HF, HFU=HFU, Q=Q, q0=q0, P0=P0, UVM=UVM, me=me), open('/home/claude/art/g/headreg.pkl', 'wb'))
import bpyu; from sew import bpy
from mathutils import Vector
def pic(items, out, rot=0.0, w=1500, hgt=620, half=6.6, cx=0, hdr='interior.exr', spp=24):
    R = bpyu.reset(w, hgt, spp, hdr, 1.0); 
    for k, (v, f_, uv, fu_, tex, x) in enumerate(items):
        a = rot; v = np.stack([v[:, 0] * math.cos(a) + v[:, 2] * math.sin(a), v[:, 1], -v[:, 0] * math.sin(a) + v[:, 2] * math.cos(a)], 1); v[:, 0] += x; bpyu.mesh(R, 'h%d' % k, np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1), f_, uv, fu_, bpyu.mat('m%d' % k, tex, rough=.55))
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = half * 2; o = bpy.data.objects.new('c', c); R.collection.objects.link(o); R.camera = o; o.location = (cx, -60, 1.3); o.rotation_euler = (math.pi / 2, 0, 0); c.clip_end = 1000; bpyu.render(R, out)
import math
if __name__ == '__main__':
    sk = mh.A + 'textures/skin_middleage_caucasian_male.jpg'; col = '/home/claude/gallows-gulch/assets/textures/Map-COL.jpg'; hv = V[:, 1] > -1.3; Fh = F[hv[F].all(1)]
    for k, a in enumerate((0, -.9)): pic([(V, Fh, U, Fh, col, -4.4), (Q, HF, UVM, HFU, sk, 0), (q0, HF, UVM, HFU, sk, 4.4)], f'/tmp/hr{k}.png', a)
