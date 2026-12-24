# hair, beards, hats, hood and bandana fitted to the scan head; everything in scan units until the end
from heads4 import *; from heads2 import B as MB; from export import OUT, IX, ao, smooth, vnormals, tri, bvh, mesh, Zm, bpy
from scipy.interpolate import RBFInterpolator; from scipy.ndimage import gaussian_filter as gf
HO, HS = np.array([0, 1.578, -.008]), .0555; rs = np.random.RandomState(5); T_ = mh.A + 'textures/'; OUTT = '/home/claude/gallows-gulch/assets/textures/'
sub_ = rs.choice(np.where(good)[0], 700, replace=False); warp = RBFInterpolator(P0[HV][sub_], Q[sub_], kernel='thin_plate_spline', smoothing=.002)
sbv = BVHTree.FromPolygons(V[:, :].tolist(), Fh.tolist()); C0 = np.array([-.09, 1.9, -.1]); VN = vnormals(V, F)
def raw(name, P, N, UV, F, part=12, ao_=None, W=None, extras=None):
    P = np.asarray(P, float); N = np.asarray(N, float); N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); J = np.zeros((len(P), 4), int); J[:, 0] = IX['Head']; w = np.zeros((len(P), 4)); w[:, 0] = 1
    if W is not None: J[:, 1] = IX['Neck']; w[:, 0] = W; w[:, 1] = 1 - W; 
    OUT[name] = dict(P=HO + P * HS, N=N, UV=np.asarray(UV, float), J=J, W=w, AO=np.ones(len(P)) if ao_ is None else ao_, PT=np.full(len(P), float(part)), F=np.asarray(F, int), extras=extras or {}); print(name.ljust(10), len(P), 'v', len(F), 't', P.min(0).round(2), P.max(0).round(2), flush=True)
def corners(P, fs, uvs, fu, N=None, out=.6):
    A = []; U_ = []
    for f, u in zip(fs, fu):
        for k in range(1, len(f) - 1): A.append([f[0], f[k], f[k + 1]]); U_.append([uvs[u[0]], uvs[u[k]], uvs[u[k + 1]]])
    A = np.array(A); U_ = np.array(U_); N = vnormals(P, A) if N is None else N; o = P - C0; o /= np.linalg.norm(o, axis=1, keepdims=True); s = np.sign((N * o).sum(1, keepdims=True)); N = N * s * (1 - out) + o * out
    k = np.concatenate([A.reshape(-1, 1), np.round(U_.reshape(-1, 2) * 4000)], 1).astype(np.int64); u, ix, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); a = A.reshape(-1)[ix]; return P[a], N[a], U_.reshape(-1, 2)[ix], inv.reshape(-1, 3)
def dec(P, F, UV, n):
    bpy.ops.wm.read_factory_settings(use_empty=True); S_ = bpy.context.scene; o = mesh(S_, 'h', Zm(P), F); l = o.data.uv_layers.new(name='u'); l.data.foreach_set('uv', UV[np.asarray(F)].reshape(-1)); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / len(F)); m.use_collapse_triangulate = True; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    p = np.array([v.co for v in e.vertices]); p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1); e.calc_loop_triangles(); f = np.array([t.vertices[:] for t in e.loop_triangles]); lt = np.array([t.loops[:] for t in e.loop_triangles]); u = np.array([d.uv[:] for d in e.uv_layers[0].data])[lt]; return p, f, u
def proxy(i, H):
    m, r, PV = H.proxy('hair_' + i); f, fu = mh.faces(r); return PV, f, fu, r['uvs'].reshape(-1, 2)
def push(P, gap):  # nothing under the skin
    Q_ = P.copy(); hid = 0
    for i, p in enumerate(P):
        co, no, k, d = sbv.find_nearest(p.tolist()); co = np.array(co); n = VN[Fh[k]].mean(0); n /= np.linalg.norm(n); s = (p - co) @ n
        if s < gap: Q_[i] = co + n * gap; hid += 1
    return Q_
def clear(P, gap, heads):
    for _ in range(2):
        for h in heads: on(h); P = push(P, gap)
    on('scan'); return P
def grey(f, size, box=None):
    im = Image.open(T_ + f).convert('RGBA'); a = np.asarray(im).astype(float) / 255; l = a[..., :3] @ [.3, .59, .11]; A = a[..., 3]; m = A > .6; g = gf(l * m, 60 * im.size[0] / 2048) / np.maximum(gf(m.astype(float), 60 * im.size[0] / 2048), 1e-3)
    q = np.clip(l / np.maximum(g, .02) * .5 * (.55 + .45 * np.clip(g / np.median(g[m]), .5, 1.6)), 0, 1); q = np.where(A > .02, q, .4); o = np.stack([q, A], -1); return Image.fromarray((o * 255).astype(np.uint8), 'LA').resize(size, Image.LANCZOS)
def side_hair():
    pass
def run_hair():
    # women: hair pulled back into a low knot
    H = human(gender=1.0, muscle=.5, weight=.5, height=.5, closed=0); P, f, fu, uv = proxy('ponytail01', H); X = warp(P); lab = np.arange(len(P)); 
    import scipy.sparse.csgraph as cg; E = np.array([[a, b] for g in f for a, b in zip(g, g[1:])]); nc, cl = cg.connected_components(sp.coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (len(P), len(P)))); 
    keep = [k for k in range(nc) if X[cl == k][:, 1].min() > -.5]; print([(int((cl == k).sum()), X[cl == k].min(0).round(1).tolist(), X[cl == k].max(0).round(1).tolist()) for k in np.argsort(-np.bincount(cl))[:14]]); print('islands', nc, 'kept', len(keep)); sel = [j for j, g in enumerate(f) if cl[g[0]] in keep]; X = clear(X, .04, ('scan', 'w1', 'w2', 'w3')); fs = [f[j] for j in sel]; fus = [fu[j] for j in sel]
    p, n, u, t = corners(X, fs, uv, fus); 
    # the knot: two turns of a twisted lock
    c = np.array([-.09, 1.35, -2.12]); K = 60; R = 12; pp, nn, uu, tt = [], [], [], []
    for strand in range(3):
        b0 = sum(map(len, pp))
        for i in range(K + 1):
            s = i / K; a = s * 2 * np.pi * 2.15 + .6; rad = .60 - .34 * s; ctr = c + np.array([math.cos(a) * rad, math.sin(a) * rad * .92, -.02 - .26 * s]); tw = s * 26 + strand * 2.094; rr = .17 * (1 - .25 * s) * min(1, s * 9 + .4, (1 - s) * 7 + .25)
            tang = np.array([-math.sin(a), math.cos(a), -.1]); e1 = np.array([math.cos(a), math.sin(a), 0]); e2 = np.cross(tang, e1); e2 /= np.linalg.norm(e2); cc = ctr + (e1 * math.cos(tw) + e2 * math.sin(tw)) * rr * .55; r2 = rr * .72
            for j in range(R + 1): b = j / R * 2 * np.pi; d = e1 * math.cos(b) + e2 * math.sin(b); pp.append((cc + d * r2 * (1 + .05 * math.sin(b * 5 + strand)))[None]); nn.append(d[None]); uu.append([[.035 + .05 * (j / R), .06 + .36 * (.5 + .5 * math.sin(s * 9 + strand))]])
        for i in range(K):
            for j in range(R): q = b0 + i * (R + 1) + j; tt += [[q, q + 1, q + R + 2], [q, q + R + 2, q + R + 1]]
    bp, bn, bu = map(np.concatenate, (pp, nn, uu)); tt = np.array(tt); 
    if (np.cross(bp[tt[:, 1]] - bp[tt[:, 0]], bp[tt[:, 2]] - bp[tt[:, 0]]) * bn[tt[:, 0]]).sum() < 0: tt = tt[:, ::-1]
    aob = np.clip(.45 + .8 * (np.linalg.norm(bp - c, axis=1) - .25) + .4 * np.clip(-(bp[:, 2] - c[2]), 0, 1), .35, 1)
    raw('hair_w', np.concatenate([p, bp]), np.concatenate([n, bn]), np.concatenate([u, bu]), np.concatenate([t, tt + len(p)]), ao_=np.concatenate([np.ones(len(p)), aob]))
    pl, fl, ul = dec(X, tri(np.array([g if len(g) == 4 else g + [g[-1]] for g in fs])) if False else np.array([[g[0], g[k], g[k + 1]] for g in fs for k in range(1, len(g) - 1)]), None, 0) if False else (None,) * 3
    g_ = np.array(grey('hair_ponytail01.png', (1024, 1024))); g_[:26, 860:] = 0; Image.fromarray(g_, 'LA').save(OUTT + 'hair_w.webp', quality=82, method=6)
    # men
    A = Image.new('LA', (1024, 1024)); 
    for k, (i, fn) in enumerate((('short02', 'hair_short02.png'), ('short04', 'hair_short04.png'))):
        P, f, fu, uv = proxy(i, H); X = clear(warp(P), .035, ('scan', 'm1', 'm2', 'm3', 'm4', 'm5')); uv = np.stack([uv[:, 0] * .5 + .5 * k, uv[:, 1]], 1); p, n, u, t = corners(X, f, uv, fu); raw('hair_m%d' % (k + 1), p, n, u, t); A.paste(grey(fn, (512, 1024)), (512 * k, 0))
    # beard strands: three tapering locks of fine hairs
    import PIL.ImageDraw as ID; r = np.random.RandomState(2); a = np.array(A); a[940:, 380:512] = 0; W_, H_ = 32 * 4, 370 * 4
    for k in range(3):
        L = Image.new('L', (W_, H_), 0); M = Image.new('L', (W_, H_), 110); dl, dm = ID.Draw(L), ID.Draw(M)
        for h in range(46):
            x0 = r.uniform(.08, .92) * W_; x1 = W_ / 2 + (x0 - W_ / 2) * r.uniform(.15, .75) + r.normal(0, 5); e = r.uniform(.6, 1) * H_; am = r.uniform(-7, 7); ph = r.uniform(0, 6); g = int(np.clip(r.normal(128, 38), 40, 225)); p = [(x0 + (x1 - x0) * t ** 1.4 + am * math.sin(ph + t * 5), t * e) for t in np.linspace(0, 1, 24)]
            for q in range(23): w = max(2, int(7 * (1 - q / 23) ** .6 + 1)); dm.line([p[q], p[q + 1]], fill=int(g * (.62 + .38 * min(1, q / 7))), width=w + 5); dl.line([p[q], p[q + 1]], fill=255, width=w)
        x = 512 + 6 + k * 35; y = 1024 - int(.374 * 1024); a[y:y + 370, x:x + 32, 0] = np.asarray(M.resize((32, 370), Image.LANCZOS)); a[y:y + 370, x:x + 32, 1] = np.asarray(L.resize((32, 370), Image.LANCZOS))
    A = Image.fromarray(a, 'LA')
    A.save(OUTT + 'hair_m.webp', quality=80, method=6)
def on(v):
    global V, VN, sbv
    V = V_ if v == 'scan' else pickle.load(open(f'/home/claude/art/g/head_{v}.pkl', 'rb')); VN = vnormals(V, F); sbv = BVHTree.FromPolygons(V.tolist(), Fh.tolist())
V_ = V
def cards(name, N_, mask, length, flow, width, lift, seg=3, seed=1, curl=0.0):
    r = np.random.RandomState(seed); ar = np.linalg.norm(np.cross(V[Fh[:, 1]] - V[Fh[:, 0]], V[Fh[:, 2]] - V[Fh[:, 0]]), axis=1); cen = V[Fh].mean(1); w = ar * np.array([mask(c) for c in cen]); w /= w.sum(); fi = r.choice(len(Fh), N_, p=w); 
    pp, nn, uu, tt = [], [], [], []
    for k in fi:
        b = r.dirichlet([1, 1, 1]); x = b @ V[Fh[k]]; n = VN[Fh[k]].mean(0); n /= np.linalg.norm(n); d = np.array(flow(x, n), float) + r.normal(0, .16, 3); d -= n * (d @ n) * .75; d /= np.linalg.norm(d); L_ = length(x) * r.uniform(.75, 1.2) * mask(x) ** .5; wd = width * r.uniform(.7, 1.25); s = np.cross(d, n); s /= np.linalg.norm(s); lk = r.randint(0, 3); u0, u1 = .506 + .034 * lk, .506 + .034 * lk + .031; base = len(pp); y0, y1 = .372, .012
        q = x - n * .01; tn = n
        for j in range(seg + 1):
            t = j / seg; 
            if j: q = q + d * L_ / seg + n * lift * (1 - t) * L_ / seg; d = d + np.array([0, -.35, 0]) / seg + n * curl / seg; d /= np.linalg.norm(d)
            co, no, kk, dd = sbv.find_nearest(q.tolist()); co = np.array(co); m = VN[Fh[kk]].mean(0); m /= np.linalg.norm(m); h = (q - co) @ m
            if h < .012 + .03 * t and j: q = co + m * (.012 + .03 * t)
            for e in (-1, 1): pp.append(q + s * e * wd * .5); nn.append(m * .75 + s * e * .5 + np.array([0, .1, 0])); uu.append([u0 if e < 0 else u1, y0 + (y1 - y0) * t])
        for j in range(seg): a = base + j * 2; tt += [[a, a + 1, a + 3], [a, a + 3, a + 2]]
    pp = np.array(pp); aoo = np.clip(.55 + .45 * np.tile(np.repeat(np.linspace(0, 1, seg + 1), 2), N_), 0, 1); return pp, np.array(nn), np.array(uu), np.array(tt), aoo
def join(*g): o = 0; r = [[], [], [], [], []]; [(r[0].append(a[0]), r[1].append(a[1]), r[2].append(a[2]), r[3].append(a[3] + sum(map(len, r[0][:-1]))), r[4].append(a[4])) for a in g]; return [np.concatenate(x) for x in r]
CX = -.07
def m_stache(p): x, y, z = p[0] - CX, p[1], p[2]; return float(sm(.96, .86, np.array(y)) if False else (abs(x) < .56) * np.clip((.90 - y) / .06, 0, 1) * np.clip((y - .53 + .22 * max(0, abs(x) - .3)) / .05, 0, 1) * (z > 1.7) * np.clip((.58 - abs(x)) / .1, 0, 1) + 1e-9)
def m_beard(p):
    x, y, z = abs(p[0] - CX), p[1], p[2]; lip = np.clip(1 - max((x - .42) / .12, (abs(y - .43) - .12) / .06), 0, 1) * (z > 1.6); up = np.interp(z, [.25, .7, 1.2, 1.7, 2.2], [1.25, 1.0, .72, .5, .22]); return float(np.clip((up - y) / .12, 0, 1) * np.clip((y + .85) / .2, 0, 1) * np.clip((z - .30) / .2, 0, 1) * (1 - lip) + 1e-9)
def m_chops(p): x, y, z = abs(p[0] - CX), p[1], p[2]; return float(np.clip((np.interp(z, [.3, .7, 1.2], [1.5, 1.35, .75]) - y) / .1, 0, 1) * np.clip((y + .1) / .15, 0, 1) * np.clip((z - .32) / .15, 0, 1) * np.clip((1.45 - z) / .2, 0, 1) + 1e-9)
def run_beards():
    sf = lambda p, n: (np.sign(p[0] - CX) * (.9 if abs(p[0] - CX) > .06 else .4), -.75, .1); df = lambda p, n: (-(p[0] - CX) * .25, -1, .25)
    st = lambda N_, L_: cards('s', N_, m_stache, lambda p: L_ * (1 + .7 * min(1, abs(p[0] - CX) / .4)), sf, .13, .45, 3, 3, .1)
    g5 = lambda g: (g[0], g[1], g[2], g[3], 12, g[4])
    on('m2'); raw('stache_m2', *g5(st(260, .27))); on('m4'); raw('stache_m4', *g5(st(200, .22)))
    on('m3'); raw('beard_m3', *g5(join(cards('b', 900, m_beard, lambda p: .22 + .36 * np.clip((.35 - p[1]) / .9, 0, 1) * np.clip((p[2] - .6) / 1.2, 0, 1), df, .17, .35, 3, 4), st(230, .25))))
    on('scan'); raw('beard_scan', *g5(join(cards('b', 900, m_beard, lambda p: .24 + .5 * np.clip((.35 - p[1]) / .9, 0, 1) * np.clip((p[2] - .6) / 1.2, 0, 1), df, .17, .35, 3, 4), st(230, .27))))
    on('m1'); raw('beard_m1', *g5(join(cards('b', 900, m_beard, lambda p: .26 + 1.15 * np.clip((.35 - p[1]) / .9, 0, 1) * np.clip((p[2] - .5) / 1.3, 0, 1), df, .19, .4, 4, 5), st(240, .32))))
    on('m5'); raw('chops_m5', *g5(join(cards('b', 420, m_chops, lambda p: .28, df, .16, .5, 3, 6), st(240, .27)))); on('scan')
if __name__ == '__main__':
    run_hair(); run_beards(); pickle.dump(OUT, open('/home/claude/art/g/heads6.pkl', 'wb')); import os; print({f: os.path.getsize(OUTT + f) for f in ('hair_w.webp', 'hair_m.webp')})
