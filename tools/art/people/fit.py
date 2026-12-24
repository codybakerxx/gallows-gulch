# MakeHuman body -> the game's skeleton, in a relaxed reference pose (arms down and a little out); inverse skinning gives the game's T-pose bind space
import sys; sys.path.insert(0, '/home/claude/art'); import mh, xb, numpy as np, math
X = xb.X()
def bmap(n):
    b, _, sd = n.partition('.'); S = {'L': 'Left', 'R': 'Right'}.get(sd, '')
    if b in ('root', 'pelvis', 'spine05', 'special01') : return 'Hips'
    if b == 'spine04': return 'Spine'
    if b == 'spine03': return 'Spine1'
    if b in ('spine02', 'spine01', 'breast'): return 'Spine2'
    if b.startswith('neck'): return 'Neck'
    if b in ('clavicle', 'shoulder01'): return S + 'Shoulder'
    if b.startswith('upperarm'): return S + 'Arm'
    if b.startswith('lowerarm'): return S + 'ForeArm'
    if b == 'wrist' or b.startswith('metacarpal'): return S + 'Hand'
    if b.startswith('finger'): f, k = b[6:].split('-'); return S + 'Hand' + ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'][int(f) - 1] + k
    if b.startswith('upperleg'): return S + 'UpLeg'
    if b.startswith('lowerleg'): return S + 'Leg'
    if b == 'foot': return S + 'Foot'
    if b.startswith('toe'): return S + 'ToeBase'
    return 'Head'
FIRST = {'Hips': 'spine05', 'Spine': 'spine04', 'Spine1': 'spine03', 'Spine2': 'spine02', 'Neck': 'neck01', 'Head': 'head', 'Shoulder': 'clavicle', 'Arm': 'upperarm01', 'ForeArm': 'lowerarm01', 'Hand': 'wrist', 'UpLeg': 'upperleg01', 'Leg': 'lowerleg01', 'Foot': 'foot', 'ToeBase': 'toe1-1'}
F5 = ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky')
def weights(r, meta):
    n = len(r['wOff']) - 1; W = np.zeros((n, len(X.names)))
    m = np.array([X.ix[bmap(b['name'])] for b in meta['bones']]); own = np.repeat(np.arange(n), np.diff(r['wOff'].astype(int))); np.add.at(W, (own, m[r['wBone']]), r['wVal']); W /= np.maximum(W.sum(1, keepdims=True), 1e-9); return W
def rot(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b
    K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def unit(v): v = np.array(v, float); return v / np.linalg.norm(v)
def refpose(arm=20, fwd=6, elbow=16, leg=3.0, clip='idle', t=0.5):
    """trunk, neck and shoulders as the standing clip holds them; arms down and a little out; world rotation over the bind and joint positions"""
    R = {}; P = {}; Wd = X.world(X.local(clip, t)); par = {n: (X.names[X.jn.index(X.par[X.jn[i]])] if X.par.get(X.jn[i]) in X.jn else None) for i, n in enumerate(X.names)}
    a, f, e, l = [math.radians(v) for v in (arm, fwd, elbow, leg)]
    for i, n in enumerate(X.names):
        p = par[n]; Rp = R[p] if p else np.eye(3); D = Wd[i] @ X.ibm[i]; D = D[:3, :3] / np.cbrt(np.linalg.det(D[:3, :3]))
        P[n] = P[p] + Rp @ (X.head(n) - X.head(p)) if p else np.array([0, Wd[i][1, 3], Wd[i][2, 3]]); s = -1 if n.startswith('Right') else 1; b = n.replace('Left', '').replace('Right', '')
        if b == 'Arm': R[n] = rot([s, 0, 0], unit([s * math.sin(a), -math.cos(a) * math.cos(f), math.sin(f)]))
        elif b == 'ForeArm': R[n] = rot(R[p] @ [s, 0, 0], unit([s * math.sin(a * .55), -math.cos(a * .55) * math.cos(f + e), math.sin(f + e)])) @ R[p]
        elif b == 'UpLeg': R[n] = rot([0, -1, 0], unit([s * math.sin(l), -1, 0]))
        elif b == 'Leg': R[n] = R[p]
        elif b == 'Foot': R[n] = np.eye(3)
        elif b in ('Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'): # symmetric version of the clip's trunk: keep only the pitch
            z = D @ [0, 1, 0]; th = math.atan2(z[2], z[1]); c, q = math.cos(th), math.sin(th); R[n] = np.array([[1, 0, 0], [0, c, -q], [0, q, c]])
        elif b == 'Shoulder':
            M = [Wd[X.ix[S + 'Shoulder']] @ X.ibm[X.ix[S + 'Shoulder']] for S in ('Left', 'Right')]; v = [m[:3, :3] @ (X.head(S + 'Arm') - X.head(S + 'Shoulder')) * [k, 1, 1] for m, S, k in zip(M, ('Left', 'Right'), (1, -1))]; v = (v[0] + v[1]) / 2; R[n] = rot(X.head(n.replace('Shoulder', 'Arm')) - X.head(n), v * [s, 1, 1])
        else: R[n] = Rp
    return R, P
REF = refpose()
def refmats(ref=REF):  # skinning matrices of the reference pose (bind space -> reference pose)
    M = np.zeros((len(X.names), 3, 4))
    for i, n in enumerate(X.names): M[i, :, :3] = ref[0][n]; M[i, :, 3] = ref[1][n] - ref[0][n] @ X.head(n)
    return M
def tobind(V, W, ref=REF, N=None):
    B = np.einsum('vb,bij->vij', W, refmats(ref)); I = np.linalg.inv(B[:, :, :3]); o = np.einsum('vij,vj->vi', I, V - B[:, :, 3])
    if N is None: return o
    n = np.einsum('vji,vj->vi', B[:, :, :3], N); return o, n / np.linalg.norm(n, axis=1, keepdims=True)
def fit(h, lat=None, ref=REF):
    """body verts in the reference pose, the weights, and the per joint maps"""
    meta, r = h.meta, h.r; P = h.P * 0.1; W = weights(r, meta); J = {k: P[v].mean(0) for k, v in meta['joints'].items()}; bn = {b['name']: b for b in meta['bones']}
    hd = lambda b: J[bn[b]['head']]; tl = lambda b: J[bn[b]['tail']]; RR, RP = ref
    def mj(n):
        for S, s in (('Left', '.L'), ('Right', '.R')):
            if n.startswith(S):
                q = n[len(S):]
                if q in FIRST: return hd(FIRST[q] + s)
                f = q[4:-1]; k = q[-1]; i = F5.index(f) + 1
                return tl(f'finger{i}-3{s}') if k == '4' else hd(f'finger{i}-{k}{s}')
        return hd(FIRST[n])
    H = np.ptp(P[:13380, 1]); s0 = 1.80 / H; A = {}; lat = lat or {}
    # trunk: one smooth warp (height, depth and width by height), so nothing shears between bones
    g0 = P[:13380, 1].min(); Q = (P - [0, g0, 0]) * s0; q = lambda n: (mj(n) - [0, g0, 0]) * s0; kn = [('UpLeg', 1), ('Arm', 1), ('Neck', 0), ('Head', 0)]
    a = np.array([q('Left' + n if k else n) for n, k in kn]); b_ = np.array([RP['Left' + n if k else n] for n, k in kn]); SH = lat.get('shoulder', .022)
    ys = np.concatenate([[a[0, 1] - .5], a[:, 1], [a[-1, 1] + .5]]); yt = np.concatenate([[b_[0, 1] - .5], b_[:, 1], [b_[-1, 1] + .5]]); from scipy.interpolate import PchipInterpolator as Pc
    dz = b_[:, 2] - a[:, 2]; zf = Pc(ys, np.concatenate([[dz[0]], dz, [dz[-1]]])); yf = Pc(ys, yt); kx = (b_[1, 0] + SH) / a[1, 0]; kh = lat.get('hips', .94)
    xf = Pc([a[0, 1] - .5, a[0, 1], a[0, 1] + .16, a[1, 1] - .08, a[1, 1], a[2, 1], a[3, 1] + .5], [kh, kh, .97 * lat.get('waist', 1), min(1, kx + .03), kx, 1, 1]); hs = lat.get('Head', 1.0)
    Tq = np.stack([Q[:, 0] * xf(Q[:, 1]), yf(Q[:, 1]), Q[:, 2] + zf(Q[:, 1])], 1); hj = q('Head'); up = np.clip((Q[:, 1] - hj[1] + .06) / .08, 0, 1)[:, None]; Tq = Tq * (1 - up) + (RP['Head'] + (Q - hj) * hs) * up
    trunk = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'RightShoulder']; ti = [X.ix[n] for n in trunk]
    for S, sg in (('Left', 1), ('Right', -1)):
        lim = [('Arm', 'ForeArm'), ('ForeArm', 'Hand'), ('Hand', 'HandMiddle1'), ('UpLeg', 'Leg'), ('Leg', 'Foot'), ('Foot', 'ToeBase')] + [(f'Hand{f}{k}', f'Hand{f}{k+1}') for f in F5 for k in (1, 2, 3)]
        G = {}; off = {'Arm': SH, 'ForeArm': SH * .45, 'UpLeg': a[0, 0] * kh - b_[0, 0], 'Leg': .004}
        for u, c in lim:
            n, m = S + u, S + c; a0, a1, b0, b1 = mj(n), mj(m), RP[n] + [sg * off.get(u, 0), 0, 0], RP[m] + [sg * off.get(c, 0), 0, 0]; d, e = b1 - b0, a1 - a0; w = s0 * lat.get(u if not u.startswith('Hand') else 'Hand', 1.0)
            base = G['ForeArm'] if u == 'Hand' else G['Hand'] if u.startswith('Hand') else np.eye(3)
            R = rot(base @ e, d) @ base; G[u] = R; un = unit(d); k = np.linalg.norm(d) / np.linalg.norm(e); M = (w * np.eye(3) + (k - w) * np.outer(un, un)) @ R; A[n] = (M, b0 - M @ a0)
        M = A[S + 'Foot'][0]; A[S + 'ToeBase'] = (M, RP[S + 'ToeBase'] - M @ mj(S + 'ToeBase'))
    V = W[:, ti].sum(1, keepdims=True) * Tq
    # trunk weights follow our own spine joints
    sp = ['Hips', 'Spine', 'Spine1', 'Spine2']; tot = W[:, [X.ix[n] for n in sp]].sum(1); y = Tq[:, 1]; yj = np.array([RP[n][1] for n in sp]); u = np.clip(np.interp(y, yj, np.arange(4)), 0, 3)
    for i, n in enumerate(sp): W[:, X.ix[n]] = tot * np.clip(1 - np.abs(u - i), 0, 1)
    for n, (M, t) in A.items():
        w = W[:, X.ix[n]:X.ix[n] + 1]
        if w.max() > 0: V += w * (P @ M.T + t)
    return V, W, A, s0
def pose(V, W, clip='idle', t=0.5, World=None):
    M = (World if World is not None else X.world(X.local(clip, t))) @ X.ibm; H = np.concatenate([V, np.ones((len(V), 1))], 1); return np.einsum('vb,bij,vj->vi', W, M[:, :3, :], H)
