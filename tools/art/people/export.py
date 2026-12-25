# export.py out.glb : every garment at two sizes, in the game's bind space, with normals from the full simulation, occlusion, part ids and skin weights
from sew import *
import json, struct
IX = fit.X.ix; REF = fit.REF; P = REF[1]
def decimate(V, F, n):
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; o = mesh(S, 'd', Zm(V), F); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, n / len(F)); m.use_collapse_triangulate = True; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); q = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', q); return Ym(q.reshape(-1, 3)), np.array([list(p.vertices) for p in e.polygons])
def carry(P2, V, F, X_, T=None):
    T = T or bvh(V, F); out = np.zeros((len(P2), X_.shape[1])); 
    for i, p in enumerate(P2):
        q, nn, k, d = T.find_nearest(Vector(p)); a, b, c = V[F[k]]; M = np.stack([a - c, b - c], 1); uv = np.linalg.lstsq(M, np.array(q) - c, rcond=None)[0]; l = np.clip([uv[0], uv[1], 1 - uv.sum()], 0, 1); out[i] = (l / l.sum()) @ X_[F[k]]
    return out
rng = np.random.default_rng(3); _d = rng.normal(size=(56, 3)); _d /= np.linalg.norm(_d, axis=1, keepdims=True)
def ao(P2, N2, trees, R=.35):
    out = np.zeros(len(P2)); 
    for i in range(len(P2)):
        n = N2[i]; D = _d * np.sign(_d @ n)[:, None] + n * .35; D /= np.linalg.norm(D, axis=1, keepdims=True); o = Vector(P2[i] + n * .004); h = 0
        for d in D:
            best = R
            for t in trees:
                q = t.ray_cast(o, Vector(d), best)
                if q[0] is not None: best = q[3]
            h += (best / R) ** .6
        out[i] = h / len(D)
    return out
def skirtw(V):
    w = np.zeros((len(V), 67)); y, x = V[:, 1], V[:, 0]; st = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1)); wl = st(1.02, .5, y) * .62; m = st(-.06, .06, x); w[:, IX['Hips']] = 1 - wl; w[:, IX['LeftUpLeg']] = wl * m; w[:, IX['RightUpLeg']] = wl * (1 - m); return w
def cyl(V, F, at, arm, kind):
    """u, v in metres per face corner: round the sleeve, the leg or the trunk; seams under the arm, inside the leg and down the back"""
    C = V[F]; uv = np.zeros((len(F), 3, 2)); am = arm[F].mean(1); cy = C[:, :, 1].mean(1); cx = C[:, :, 0].mean(1)
    def ang(px, pz, seam): a = np.arctan2(px, pz) - seam; a = (a + np.pi) % (2 * np.pi) - np.pi; ref = a[:, :1]; return a + np.where(a - ref > np.pi, -2 * np.pi, np.where(a - ref < -np.pi, 2 * np.pi, 0))
    tr = np.ones(len(F), bool)
    for S, s in (('Left', 1), ('Right', -1)):
        m = (am > .5) & (cx * s > 0)
        if m.any():
            a, e, h = P[S + 'Arm'], P[S + 'ForeArm'], P[S + 'Hand']; q = C[m]; t = at[F[m]]; L1 = np.linalg.norm(e - a); L2 = np.linalg.norm(h - e); ax = np.where((t < L1)[..., None], a + (e - a) * (t / L1)[..., None], e + (h - e) * ((t - L1) / L2)[..., None]); d = q - ax; uv[m, :, 0] = ang(d[..., 0] * s, d[..., 2], -np.pi / 2) * .062 + .5 * s; uv[m, :, 1] = -t; tr &= ~m
        if kind == 'legs':
            m = (cy < .84) & (cx * s > 0); a, k_, f = P[S + 'UpLeg'], P[S + 'Leg'], P[S + 'Foot']; q = C[m]; y = q[..., 1]; ax = np.where((y > k_[1])[..., None], k_ + (a - k_) * ((y - k_[1]) / (a[1] - k_[1]))[..., None], f + (k_ - f) * ((y - f[1]) / (k_[1] - f[1]))[..., None]); d = q - ax; uv[m, :, 0] = ang(d[..., 0] * s, d[..., 2], -np.pi / 2 + np.pi) * .085 + .6 * s; uv[m, :, 1] = y; tr &= ~m
    q = C[tr]; a = ang(q[..., 0], q[..., 2] - .005, np.pi * 0); r = .16 if kind != 'skirt' else np.interp(q[..., 1], [0, 1.0, 1.1], [.36, .19, .15]); uv[tr, :, 0] = a * r; uv[tr, :, 1] = q[..., 1] + .45 * np.abs(q[..., 0]) * np.clip((q[..., 1] - 1.40) / .05, 0, 1); return uv
def split(F, uv, A):
    k = np.concatenate([F.reshape(-1, 1).astype(np.int64), np.round(uv.reshape(-1, 2) * 2000).astype(np.int64)], 1); u, ix, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); return inv.reshape(-1, 3), uv.reshape(-1, 2)[ix], F.reshape(-1)[ix]
OUT = {}; FACES = {}; IDX_ = {}
def add(name, V, F, W, part, n, kind='body', at=None, arm=None, near=(), sm=1, uvs=3.3, sk=None, hid=None):
    F = tri(np.asarray(F)); at = np.zeros(len(V)) if at is None else at; arm = np.zeros(len(V)) if arm is None else arm; Vh = smooth(V, F, sm, .4) if sm else V; N = vnormals(Vh, F); 
    if sk is not None: sw = skirtw(V); u = np.clip(sk * 14, 0, 1)[:, None]; W = W * (1 - u) + sw * u
    part = np.full(len(V), part, float) if np.isscalar(part) else part
    X_ = np.concatenate([W, N, at[:, None], arm[:, None], part[:, None]], 1); T = bvh(V, F); P2, F2 = decimate(V, F, n) if n < len(F) else (V, F); Y = carry(P2, V, F, X_, T); w, nn, a2, r2, pt = Y[:, :67], Y[:, 67:70], Y[:, 70], Y[:, 71], np.round(Y[:, 72]); nn /= np.linalg.norm(nn, axis=1, keepdims=True); o = ao(P2, nn, [T] + list(near)); uv = cyl(P2, F2, a2, r2, kind) * uvs; B, NB = fit.tobind(P2, w, REF, nn); F3, uv3, src = split(F2, uv, None); s4 = np.argsort(-w, 1)[:, :4]; w4 = np.take_along_axis(w, s4, 1); w4 /= w4.sum(1, keepdims=True)
    OUT[name] = dict(P=B[src], N=NB[src], UV=uv3, J=s4[src], W=w4[src], AO=o[src], PT=pt[src], F=F3); print(name.ljust(12), len(src), 'v', len(F3), 't', 'ao', round(float(o.mean()), 2), B.min(0).round(2), B.max(0).round(2), flush=True); return P2, F2
def under(V, F, cover, d=.05):
    """faces hidden below another garment"""
    F = tri(F); N = vnormals(V, F); T = bvh(*cover); hit = np.array([T.ray_cast(Vector(V[i] - N[i] * .004), Vector(N[i]), d)[0] is not None for i in range(len(V))]); 
    A = adj(F, len(V)); 
    for _ in range(3): hit = hit & ~(np.asarray((A @ (~hit).astype(float))).ravel() > 0)  # keep a margin
    return ~hit[F].all(1)
def pick(g, m): F = tri(g['F'])[m]; ks = [k for k in ('V', 'W', 'at', 'arm') if k in g]; f, ar, _ = sub(F, *[g[k] for k in ks]); return dict(zip(ks, ar), F=f)
def write(path):
    J = dict(asset=dict(version='2.0', generator='gulch'), scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], accessors=[], bufferViews=[], buffers=[]); B = bytearray()
    def ac(a, ct, ty, norm=False, tgt=34962, mm=False):
        while len(B) % 4: B.append(0)
        st = {}; r = a.tobytes(); J['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=len(r), target=tgt)); B.extend(r); d = dict(bufferView=len(J['bufferViews']) - 1, componentType=ct, count=len(a), type=ty)
        if norm: d['normalized'] = True
        if mm: d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
        J['accessors'].append(d); return len(J['accessors']) - 1
    for n, g in OUT.items():
        pq = np.concatenate([np.round(np.clip(g['P'] / 2, -1, 1) * 32767).astype(np.int16), np.zeros((len(g['P']), 1), np.int16)], 1); nq = np.concatenate([np.round(g['N'] * 127).astype(np.int8), np.zeros((len(g['P']), 1), np.int8)], 1); wq = np.round(g['W'] * 255).astype(int); wq[:, 0] += 255 - wq.sum(1); ex = np.stack([np.round(np.clip(g['AO'], 0, 1) * 255), g['PT'], g['PT'] * 0, g['PT'] * 0], 1).astype(np.uint8)
        A = dict(POSITION=ac(pq, 5122, 'VEC4', True, mm=True), _NRM=ac(nq, 5120, 'VEC4', True), _UV=ac(np.round(np.clip(g['UV'] / 8, -1, 1) * 32767).astype(np.int16), 5122, 'VEC2', True), _SI=ac(g['J'].astype(np.uint8), 5121, 'VEC4'), _SW=ac(wq.astype(np.uint8), 5121, 'VEC4', True), _EX=ac(ex, 5121, 'VEC4'))
        J['meshes'].append(dict(name=n, primitives=[dict(attributes=A, indices=ac(g['F'].astype(np.uint16 if len(g['P']) < 65536 else np.uint32).reshape(-1), 5123 if len(g['P']) < 65536 else 5125, 'SCALAR', tgt=34963))], extras=g.get('extras', {}))); J['nodes'].append(dict(name=n, mesh=len(J['meshes']) - 1)); J['scenes'][0]['nodes'].append(len(J['nodes']) - 1)
    for n, d in FACES.items(): # face shapes: shifts of the scan's own vertices, scan units, int16 of 1.0
        J['meshes'].append(dict(name='face_' + n, primitives=[dict(attributes=dict(POSITION=ac(np.concatenate([np.round(np.clip(d, -1, 1) * 32767).astype(np.int16), np.zeros((len(d), 1), np.int16)], 1), 5122, 'VEC4', True, mm=True)))])); J['nodes'].append(dict(name='face_' + n, mesh=len(J['meshes']) - 1)); J['scenes'][0]['nodes'].append(len(J['nodes']) - 1)
    for n, d in IDX_.items(): # coarser triangle lists over the scan's own points
        J['meshes'].append(dict(name='lod_' + n, primitives=[dict(attributes=dict(POSITION=ac(np.asarray(d, np.uint16), 5123, 'SCALAR')))])); J['nodes'].append(dict(name='lod_' + n, mesh=len(J['meshes']) - 1)); J['scenes'][0]['nodes'].append(len(J['nodes']) - 1)
    while len(B) % 4: B.append(0)
    J['buffers'].append(dict(byteLength=len(B))); J['extensionsUsed'] = ['KHR_mesh_quantization']; j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(B)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B)); print(path, 28 + len(j) + len(B))
