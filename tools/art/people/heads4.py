# face variants for the scan: shape from MakeHuman differences, skin from its photo skins
import sys, pickle, json, numpy as np, math; sys.argv = sys.argv[:1] + sys.argv[1:]
from heads2 import V, F, U, mh, human, BVHTree, eye, ec, sp, sl
from PIL import Image; from scipy.ndimage import map_coordinates, gaussian_filter, distance_transform_edt; from scipy.interpolate import RBFInterpolator
G = pickle.load(open('/home/claude/art/g/headreg.pkl', 'rb')); Q, HT, HTU, HV, P0, UVM = G['Q'], G['HT'], G['HTU'], G['HV'], G['P0'], G['UVM']
S = 2.13; E1, E2 = np.array([-.72, 1.655, 1.635]), np.array([.53, 1.655, 1.635]); NV = len(V)
hv = V[:, 1] > -1.3; Fh = F[hv[F].all(1)]
sb = BVHTree.FromPolygons(V.tolist(), F.tolist()); dq = np.array([sb.find_nearest(p.tolist())[3] for p in Q]); good = dq < .05; GT = np.where(good[HT].all(1))[0]
qb = BVHTree.FromPolygons(Q.tolist(), HT[GT].tolist())
def bary(p, a, b, c): v0, v1, v2 = b - a, c - a, p - a; d00, d01, d11, d20, d21 = v0 @ v0, v0 @ v1, v1 @ v1, v2 @ v0, v2 @ v1; dn = d00 * d11 - d01 * d01 + 1e-12; v = (d11 * d20 - d01 * d21) / dn; w = (d00 * d21 - d01 * d20) / dn; return np.clip([1 - v - w, v, w], 0, 1)
ti = np.zeros((NV, 3), int); tw = np.zeros((NV, 3)); 
for i in np.where(V[:, 1] > -1.7)[0]: co, no, fi, d = qb.find_nearest(V[i].tolist()); t = HT[GT[fi]]; ti[i] = t; w = bary(np.array(co), *Q[t]); tw[i] = w / w.sum()
Es = np.unique(np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)
# the scan's seams split vertices: weld by position for smoothing
_, wi = np.unique(V.round(4), axis=0, return_inverse=True); wi = wi.ravel(); nw = wi.max() + 1; Ew = np.unique(np.sort(wi[Es], 1), axis=0); W = sp.coo_matrix((np.ones(len(Ew)), (Ew[:, 0], Ew[:, 1])), (nw, nw)); W = W + W.T; L = sp.diags(np.asarray(W.sum(1)).ravel()) - W; SM = sl.splu((sp.eye(nw) + 6.0 * L @ L * .2 + 1.0 * L).tocsc()); cnt = np.bincount(wi)
sm = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
eyeV = np.where((np.abs(np.abs(P0[:, 0]) - .3) < .2) & (np.abs(P0[:, 1] - 8.18) < .09) & (P0[:, 2] > 1.2))[0]; mouV = np.where((np.abs(P0[:, 0]) < .28) & (np.abs(P0[:, 1] - 7.57) < .05) & (P0[:, 2] > 1.3))[0]
def shape(k=1.0, nk=-.95, **kw):
    H = human(**kw); P = H.P[:13380]; e = H.proxy('eyes_high-poly')[2]; a, b = ec(e[e[:, 0] > 0]), ec(e[e[:, 0] < 0]); a0, b0 = ec(eye[eye[:, 0] > 0]), ec(eye[eye[:, 0] < 0])
    s = np.linalg.norm(a0 - b0) / np.linalg.norm(a - b); s = s * .5 + .5 * 1.0 * np.ptp(P0[HV][:, 1]) / np.ptp(P0[HV][:, 1]); X = (P - (a + b) / 2) * s + (a0 + b0) / 2
    # eyes, mouth stay put
    c = np.concatenate([eyeV[::3], mouV[::3]]); r = RBFInterpolator(P0[c] + np.random.RandomState(1).normal(0, 1e-4, (len(c), 3)), (P0[c] - X[c]), kernel='gaussian', epsilon=3.2, smoothing=1e-2, degree=-1); X = X + r(X)
    D = ((X - P0) * S * k)[HV]; d = (D[ti] * tw[..., None]).sum(1)
    w = np.zeros((nw, 3)); np.add.at(w, wi, d); w /= cnt[:, None]; w = SM.solve(w); d = w[wi]
    m = sm(nk, nk + .8 if nk > -1 else nk + .4, V[:, 1]); em = np.ones(NV)
    for E in (E1, E2): em *= np.where(V[:, 2] > 1.0, sm(.30, .62, np.hypot(V[:, 0] - E[0], V[:, 1] - E[1])), 1)
    mm = np.where(V[:, 2] > 1.6, sm(.02, .16, np.abs(V[:, 1] - .43)) * .75 + .25, 1)
    mm = np.where(np.abs(V[:, 0] + .06) < .6, mm, 1); d = d * (m * em)[:, None]; d[:, 1] *= mm; hl = np.maximum(sm(2.35, 2.95, V[:, 1]), sm(-.7, .1, -V[:, 2]) * sm(.5, 1.1, V[:, 1])); d *= (1 - hl)[:, None]; return V + d, H
def raster(N):
    P = np.zeros((N, N, 3)); M = np.zeros((N, N), bool); px = np.stack([U[:, 0] * N - .5, (1 - U[:, 1]) * N - .5], 1)
    for t in Fh:
        a, b, c = px[t]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1; x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, N - 1), min(y1, N - 1)
        if x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); dn = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(dn) < 1e-9: continue
        l1 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / dn; l2 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / dn; l3 = 1 - l1 - l2; m = (l1 >= -1e-3) & (l2 >= -1e-3) & (l3 >= -1e-3)
        P[Y[m], X[m]] = l1[m][:, None] * V[t[0]] + l2[m][:, None] * V[t[1]] + l3[m][:, None] * V[t[2]]; M[Y[m], X[m]] = True
    return P, M
def bakemap(N):
    P, M = raster(N); ys, xs = np.where(M); uv = np.zeros((N, N, 2)); B = np.zeros((N, N, 3)); fv = P0[HV]
    for y, x in zip(ys, xs):
        co, no, fi, d = qb.find_nearest(P[y, x].tolist()); k = GT[fi]; t = HT[k]; w = bary(np.array(co), *Q[t]); w /= w.sum(); uv[y, x] = w @ UVM[HTU[k]]; B[y, x] = w @ fv[t]
    return P, M, uv, B
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); gam = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 0) ** (1 / 2.4) - .055)
def samp(img, uv): h, w = img.shape[:2]; c = [(1 - uv[..., 1]) * h - .5, uv[..., 0] * w - .5]; return np.stack([map_coordinates(img[..., i], c, order=1, mode='nearest') for i in range(img.shape[2])], -1)
def bake(skin, brow=None, browc=(.10, .065, .045), lips=None, keep=.0, N=1024, stub=0.0):
    P, M, uv, B = MAP; col = lin(np.asarray(Image.open('/home/claude/gallows-gulch/assets/textures/Map-COL.jpg').convert('RGB').resize((N, N), Image.LANCZOS)) / 255.); sk = lin(np.asarray(Image.open(mh.A + 'textures/' + skin).convert('RGB')) / 255.)
    k = max(1, int(round(sk.shape[0] / 2048 * 1.0))); o = samp(sk, uv)
    msk = M.astype(float); bl = lambda I, s: np.stack([gaussian_filter(I[..., i] * msk, s) for i in range(3)], -1) / np.maximum(gaussian_filter(msk, s), 1e-3)[..., None]
    # eyes and lips: the scan's own photo, moved to the new skin's colour
    eyem = np.zeros((N, N)); 
    for E in (E1, E2): eyem = np.maximum(eyem, (1 - sm(.30, .52, np.hypot(P[..., 0] - E[0], (P[..., 1] - E[1] + .02) * 1.15))) * (P[..., 2] > 1.0))
    lp = (1 - sm(.0, .14, np.maximum(np.abs(P[..., 1] - .43) - .13, 0) + np.maximum(np.abs(P[..., 0] + .06) - .46, 0))) * (P[..., 2] > 1.5)
    s_ = N / 1024 * 34; clo, olo = bl(col, s_), bl(o, s_); 
    # skin tone round the eye taken from the cheeks and forehead near it, not from the painted lash line
    far = msk * (1 - eyem) * (P[..., 2] > .6); ol2 = np.stack([gaussian_filter(o[..., i] * far, s_ * 1.4) for i in range(3)], -1) / np.maximum(gaussian_filter(far, s_ * 1.4), 1e-3)[..., None]
    eyec = col * np.clip(ol2 / np.maximum(clo, 1e-3), 0, 4) * .92
    rr = np.minimum(np.hypot((P[..., 0] - E1[0]) * .85, P[..., 1] - 1.6), np.hypot((P[..., 0] - E2[0]) * .85, P[..., 1] - 1.6)); er = (1 - sm(.62, .85, rr)) * (P[..., 2] > .9); lu = lambda I: I @ np.array([.2126, .7152, .0722])
    dk = er * (1 - sm(.78, .98, lu(gaussian_filter(o, (1.5, 1.5, 0))) / np.maximum(lu(ol2), 1e-4))); dk = gaussian_filter(dk, 3)[..., None]; o = o * (1 - dk) + (col * np.clip(ol2 / np.maximum(clo, 1e-3), 0, 4)) * .95 * dk
    nl = msk * ((np.abs(P[..., 0] + .06) > .52) | (np.abs(P[..., 1] - .43) > .17)) * (P[..., 1] < 1.0) * (P[..., 2] > .8); nb = lambda I, s: np.stack([gaussian_filter(I[..., i] * nl, s) for i in range(3)], -1) / np.maximum(gaussian_filter(nl, s), 1e-3)[..., None]
    lipc = col * np.clip(nb(o, s_ * 1.3) / np.maximum(nb(col, s_ * 1.3), 1e-3), 0, 4)
    if lips is not None: lm_ = lp * np.clip((col[..., 0] / np.maximum(col[..., 1], 1e-3) - clo[..., 0] / np.maximum(clo[..., 1], 1e-3)) * 1.6, 0, 1); lipc = lipc * (1 - lm_[..., None]) + (lipc * np.array(lips)) * lm_[..., None]
    o = o * (1 - eyem[..., None]) + eyec * eyem[..., None]; o = o * (1 - lp[..., None]) + lipc * lp[..., None]
    if keep: det = col / np.maximum(bl(col, s_ * .25), 1e-3); o = o * (1 - keep + keep * det)
    if brow:
        C = json.load(open(mh.A + 'catalog.json')); c = next(x for x in C['eyebrows'] if x['id'] == brow); H = G.get('Hb') or human(gender=1.0, muscle=.5, weight=.5, height=.5); G['Hb'] = H; m, r, BV = H.proxy(c['file'][8:-5]); bf, bu = mh.faces(r); bt = [([f[0], f[i], f[i + 1]], [g[0], g[i], g[i + 1]]) for f, g in zip(bf, bu) for i in range(1, len(f) - 1)]; bb = BVHTree.FromPolygons(BV.tolist(), [a for a, b in bt]); im = np.asarray(Image.open(mh.A + 'textures/' + c['material']['diffuse']).convert('RGBA')) / 255.; buv = r['uvs'].reshape(-1, 2); al = np.zeros((N, N))
        ys, xs = np.where(M & (P[..., 1] > 1.75) & (P[..., 1] < 2.7) & (P[..., 2] > 1.0)); 
        for y, x in zip(ys, xs):
            co, no, fi, d = bb.find_nearest(B[y, x].tolist(), .06)
            if co is None: continue
            a, b = bt[fi]; w = bary(np.array(co), *BV[a]); q = w @ buv[b] / w.sum(); h_, w_ = im.shape[:2]; A = im[min(h_ - 1, int((1 - q[1]) % 1 * h_)), min(w_ - 1, int(q[0] % 1 * w_)), 3]; al[y, x] = A * (1 - sm(.03, .06, d))
        al = gaussian_filter(al, .6)[..., None]; o = o * (1 - al * .88) + np.array(browc) * al * .88
    o = np.where(M[..., None], o, 0); ix = distance_transform_edt(~M, return_distances=False, return_indices=True); o = o[ix[0], ix[1]]
    return Image.fromarray((np.clip(gam(o), 0, 1) * 255 + .5).astype(np.uint8))
MAP = None
def setmap(N):
    global MAP; f = f'/home/claude/art/g/headmap{N}.pkl'
    try: MAP = pickle.load(open(f, 'rb'))
    except Exception: MAP = bakemap(N); pickle.dump(MAP, open(f, 'wb'))
