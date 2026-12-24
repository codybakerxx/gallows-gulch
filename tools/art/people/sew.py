# garments: cut from the fitted body, pushed out, smoothed, then draped with a cloth simulation in the reference pose
import sys; sys.path.insert(0, '/home/claude/art'); from bpyu import *; import fit, bmesh, pickle, os, time
Zm = lambda V: np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1); Ym = lambda V: np.stack([V[:, 0], V[:, 2], -V[:, 1]], 1)
class Body:
    def __init__(s, **k):
        h = mh.Human(**k); s.h = h; s.V, s.W, s.A, s.s0 = fit.fit(h); F, FU = mh.faces(h.r); s.F = np.array([f for f in F if max(f) < 13380]); s.V = s.V[:13380]; s.W = s.W[:13380]; s.arm = s.W[:, [i for i, n in enumerate(fit.X.names) if 'Arm' in n or 'Hand' in n]].sum(1); s.hand = s.W[:, [i for i, n in enumerate(fit.X.names) if 'Hand' in n]].sum(1); s.leg = s.W[:, [i for i, n in enumerate(fit.X.names) if 'Leg' in n]].sum(1)
        # how far along the arm (0 shoulder .. 1 wrist)
        P = fit.REF[1]; s.at = np.zeros(len(s.V)); s.bt = np.zeros(len(s.V))
        for S in ('Left', 'Right'):
            a, e, w = P[S + 'Arm'], P[S + 'ForeArm'], P[S + 'Hand']; sd = (s.V[:, 0] > 0) == (S == 'Left'); L1, L2 = np.linalg.norm(e - a), np.linalg.norm(w - e); t1 = (s.V - a) @ (e - a) / L1; t2 = (s.V - e) @ (w - e) / L2
            s.at[sd] = np.where(t2 > 0, L1 + t2, np.minimum(t1, L1))[sd]
        s.L = L1 + L2
def vnormals(V, F):
    F = np.asarray(F); n = np.zeros_like(V); 
    if F.shape[1] == 4: T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
    else: T = F
    c = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); 
    for k in range(3): np.add.at(n, T[:, k], c)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
def edges(F): k = F.shape[1]; return np.concatenate([F[:, [i, (i + 1) % k]] for i in range(k)])
def adj(F, n):
    from scipy.sparse import coo_matrix
    E = edges(F); E = np.concatenate([E, E[:, ::-1]]); A = coo_matrix((np.ones(len(E)), (E[:, 0], E[:, 1])), (n, n)).tocsr(); A.data[:] = 1; return A
def smooth(V, F, it, lam=.5, fix=None, keep=None):
    A = adj(F, len(V)); d = np.asarray(A.sum(1)).ravel()[:, None]; V = V.copy(); V0 = V.copy()
    for _ in range(it):
        U = V + lam * (A @ V / np.maximum(d, 1) - V)
        if fix is not None: U[fix] = V0[fix]
        V = U
    return V
def boundary(F):
    E = np.sort(edges(F), 1); u, c = np.unique(E, axis=0, return_counts=True); return u[c == 1]
def sub(F, *arrs):  # drop unused verts
    u = np.unique(F); m = np.full(F.max() + 1, -1); m[u] = np.arange(len(u)); return m[F], [a[u] for a in arrs], u
def subdiv(V, F, W, n=1):
    """linear+smooth (Catmull-Clark) subdivision through Blender, weights carried as linear"""
    for _ in range(n):
        E = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]), 1); ue, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.ravel(); nf = len(F); nv = len(V); ne = len(ue); ei = inv.reshape(4, nf) + nv; fi = np.arange(nf) + nv + ne
        def lin(X_): return np.concatenate([X_, X_[ue].mean(1), X_[F].mean(1)])
        F2 = np.concatenate([np.stack([F[:, 0], ei[0], fi, ei[3]], 1), np.stack([F[:, 1], ei[1], fi, ei[0]], 1), np.stack([F[:, 2], ei[2], fi, ei[1]], 1), np.stack([F[:, 3], ei[3], fi, ei[2]], 1)]); V2 = lin(V); W = lin(W)
        b = np.unique(boundary(F2)); fx = np.zeros(len(V2), bool); fx[b] = True; V = smooth(V2, F2, 1, .35, fx); F = F2
    return V, F, W
def drape(name, V, F, pin, bodyV, bodyF, frames=50, shrink=-.06, bend=.35, tens=15, mass=.25, selfd=.004, thick=.003, others=(), stiff=1.0, grav=1.0, fric=8, quality=7, verbose=True):
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.frame_start = 1; S.frame_end = frames; S.gravity = (0, 0, -9.81 * grav)
    for i, (bv, bf) in enumerate([(bodyV, bodyF)] + list(others)):
        b = mesh(S, f'body{i}', Zm(bv), np.asarray(bf)); b.modifiers.new('c', 'COLLISION'); b.collision.thickness_outer = thick; b.collision.thickness_inner = .02; b.collision.cloth_friction = fric; b.collision.damping = .4
    o = mesh(S, name, Zm(V), np.asarray(F)); g = o.vertex_groups.new(name='pin')
    for w in np.unique(np.round(pin[pin > 0], 2)): g.add(np.nonzero(np.round(pin, 2) == w)[0].tolist(), float(w), 'REPLACE')
    m = o.modifiers.new('cl', 'CLOTH'); c = m.settings; c.quality = quality; c.mass = mass; c.tension_stiffness = c.compression_stiffness = tens; c.shear_stiffness = tens * .4; c.bending_stiffness = bend; c.tension_damping = c.compression_damping = 8; c.shear_damping = 5; c.bending_damping = .6; c.air_damping = 2.0; c.vertex_group_mass = 'pin'; c.pin_stiffness = stiff
    if np.isscalar(shrink): c.shrink_min = shrink
    else:
        q = o.vertex_groups.new(name='sh'); lo, hi = shrink[0].min(), shrink[0].max(); 
        for w in np.unique(np.round((shrink[0] - lo) / max(hi - lo, 1e-9), 1)): q.add(np.nonzero(np.round((shrink[0] - lo) / max(hi - lo, 1e-9), 1) == w)[0].tolist(), float(w), 'REPLACE')
        c.vertex_group_shrink = 'sh'; c.shrink_min = lo; c.shrink_max = hi
    k = m.collision_settings; k.use_collision = True; k.collision_quality = 3; k.distance_min = .003; k.use_self_collision = selfd > 0; k.self_distance_min = max(selfd, .001); k.self_friction = 4; m.point_cache.frame_end = frames
    for f in range(1, frames + 1): S.frame_set(f)
    d = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(d).to_mesh(); R = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', R); R = Ym(R.reshape(-1, 3))
    if verbose: print(name, len(V), 'verts', round(time.time() - t0, 1), 's; moved', round(float(np.abs(R - V).mean()), 4), 'max', round(float(np.abs(R - V).max()), 3), flush=True)
    return R
def save(name, **k): os.makedirs('/home/claude/art/g', exist_ok=True); pickle.dump(k, open(f'/home/claude/art/g/{name}.pkl', 'wb'))
def load(name): return pickle.load(open(f'/home/claude/art/g/{name}.pkl', 'rb'))
from mathutils.bvhtree import BVHTree
from mathutils import Vector
def bvh(V, F): return BVHTree.FromPolygons(V.tolist(), [list(map(int, f)) for f in F])
def even(V, F, tree, off, it=40, every=8, fix=None):
    """spread vertices evenly over the pushed-out body, so dense spots of the body mesh leave no mark in the cloth"""
    for k in range(it // every):
        V = smooth(V, F, every, .5, fix); 
        for i in range(len(V)):
            if fix is not None and fix[i]: continue
            p, n, _, d = tree.find_nearest(Vector(V[i])); V[i] = np.array(p) + np.array(n) * off[i]
    return smooth(V, F, 4, .5, fix)
def loops(F):
    b = boundary(F); nx = {}
    for a, c in b: nx.setdefault(a, []).append(c); nx.setdefault(c, []).append(a)
    out = []; left = set(nx)
    while left:
        s = min(left); L = [s]; left.discard(s); p = s
        while True:
            q = [v for v in nx[p] if v in left]
            if not q: break
            p = q[0]; L.append(p); left.discard(p)
        out.append(L)
    return out
def extrude(V, F, W, loop, rings, cut=False):
    """rings: list of functions pos(k, P0)->positions ; adds faces between successive rings (loop closed unless cut)"""
    loop = np.array(loop); P0 = V[loop].copy(); prev = loop; n = len(loop); VV = [V]; FF = [F]; WW = [W]; o = len(V)
    # which way round so the new faces look the same way as their neighbours
    ed = set(map(tuple, np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]], F[:, [3, 0]]]).tolist())); fwd = (int(loop[0]), int(loop[1])) in ed
    for r in rings:
        VV.append(r(P0)); WW.append(W[loop]); cur = np.arange(o, o + n); o += n; a = np.arange(n - 1 if cut else n); b = (a + 1) % n
        FF.append(np.stack([prev[b], prev[a], cur[a], cur[b]], 1) if fwd else np.stack([prev[a], prev[b], cur[b], cur[a]], 1)); prev = cur
    return np.concatenate(VV), np.concatenate(FF), np.concatenate(WW)
def splitfront(V, F, W, zmin=-.0, ymin=-9, ymax=9, eps=2e-4):
    """open the front along x = 0"""
    c = (np.abs(V[:, 0]) < eps) & (V[:, 2] > zmin) & (V[:, 1] > ymin) & (V[:, 1] < ymax); ids = np.nonzero(c)[0]; m = np.arange(len(V)); m[ids] = len(V) + np.arange(len(ids)); lf = V[F][:, :, 0].mean(1) < 0; F = F.copy(); F[lf] = m[F[lf]]; return np.concatenate([V, V[ids]]), F, np.concatenate([W, W[ids]]), ids, m[ids]
def quads(V, F, n, Wsrc=None, bodyV=None, seed=0):
    """even quad grid over the same surface (QuadriFlow), open edges kept; attributes carried over from the nearest point of the old mesh"""
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; o = mesh(S, 'q', Zm(V), np.asarray(F)); bpy.context.view_layer.objects.active = o; o.select_set(True)
    r = bpy.ops.object.quadriflow_remesh(use_mesh_symmetry=False, use_preserve_sharp=False, use_preserve_boundary=True, preserve_attributes=False, smooth_normals=False, mode='FACES', target_faces=n, seed=seed)
    m = o.data; P = np.zeros(len(m.vertices) * 3); m.vertices.foreach_get('co', P); P = Ym(P.reshape(-1, 3)); Q = [list(p.vertices) for p in m.polygons]; tri = [q for q in Q if len(q) != 4]
    if tri: print('non quads', len(tri))
    Q = np.array([q if len(q) == 4 else q[:3] + [q[2]] for q in Q]); T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); t = BVHTree.FromPolygons(V.tolist(), T.tolist()); out = None
    if Wsrc is not None:
        out = np.zeros((len(P), Wsrc.shape[1]))
        for i, p in enumerate(P):
            q, nn, k, d = t.find_nearest(Vector(p)); a, b, c = V[T[k]]; q = np.array(q); M = np.stack([a - c, b - c], 1); uv = np.linalg.lstsq(M, q - c, rcond=None)[0]; l = np.clip([uv[0], uv[1], 1 - uv.sum()], 0, 1); l /= l.sum(); out[i] = l @ Wsrc[T[k]]
    return P, Q, out

def tri(F): return F if F.shape[1] == 3 else np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]])
def trim(V, F, X_, g, snap=.18):
    """keep the part of a triangle mesh where g > 0, cut exactly along g = 0"""
    F = tri(F); g = g.copy(); V = V.copy(); X_ = X_.copy(); E = np.unique(np.sort(edges(F), 1), axis=0)
    # slide vertices that sit almost on the line onto it, so no slivers are left
    a, b = E[:, 0], E[:, 1]; c = g[a] * g[b] < 0; a, b = a[c], b[c]; t = g[a] / (g[a] - g[b]); done = np.zeros(len(V), bool)
    for i in np.argsort(np.minimum(t, 1 - t)):
        k, o, u = (a[i], b[i], t[i]) if t[i] < .5 else (b[i], a[i], 1 - t[i])
        if u < snap and not done[k] and not done[o]: V[k] += (V[o] - V[k]) * u; X_[k] += (X_[o] - X_[k]) * u; done[k] = True
    g[done] = 0; g = np.where(np.abs(g) < 1e-9, 0, g); nv = [V]; nx = [X_]; m = {}; n = len(V); out = []
    def mid(p, q):
        nonlocal n
        k = (min(p, q), max(p, q))
        if k not in m: t = g[p] / (g[p] - g[q]); nv.append((V[p] + (V[q] - V[p]) * t)[None]); nx.append((X_[p] + (X_[q] - X_[p]) * t)[None]); m[k] = n; n += 1
        return m[k]
    for f in F:
        s = np.sign(g[f])
        if (s >= 0).all():
            if (s > 0).any(): out.append(list(f))
            continue
        if (s <= 0).all(): continue
        poly = []
        for i in range(3):
            p, q = f[i], f[(i + 1) % 3]
            if g[p] >= 0: poly.append(p)
            if g[p] * g[q] < 0: poly.append(mid(p, q))
        for i in range(1, len(poly) - 1): out.append([poly[0], poly[i], poly[i + 1]])
    F2, (V2, X2), _ = sub(np.array(out), np.concatenate(nv), np.concatenate(nx)); return V2, F2, X2
def rim(V, F, X_, t=.003, inn=.010, sel=None):
    """turned edge: a little thickness and a facing on the inside along every open edge"""
    N = vnormals(V, F); ed = boundary(F); fs = set(map(tuple, edges(F).tolist())); A = adj(F, len(V))
    if sel is not None: ed = ed[sel[ed].all(1)]
    b = np.unique(ed); m = {int(k): i for i, k in enumerate(b)}; into = np.asarray(A[b] @ V / np.maximum(np.asarray(A[b].sum(1)).ravel(), 1)[:, None]) - V[b]; into -= N[b] * (into * N[b]).sum(1, keepdims=True); into /= np.maximum(np.linalg.norm(into, axis=1, keepdims=True), 1e-9); n = len(V); k = len(b)
    P0 = V[b]; P1 = P0 - N[b] * t; P2 = P1 + into * inn; Fn = []
    for p, q in ed:
        if (int(p), int(q)) not in fs: p, q = q, p
        i, j = m[int(p)], m[int(q)]
        for r in range(2): a, c, d, e = n + r * k + j, n + r * k + i, n + (r + 1) * k + i, n + (r + 1) * k + j; Fn += [[a, c, d], [a, d, e]]
    return np.concatenate([V, P0, P1, P2]), np.concatenate([tri(F), np.array(Fn)]), np.concatenate([X_, X_[b], X_[b], X_[b]])
