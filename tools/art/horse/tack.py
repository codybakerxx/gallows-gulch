# the saddle, blanket, girth, breast strap and bridle, laid on the horse's own surface: tack.npz (whole, both sides), pieces with codes: 0 leather, 1 metal, 2 wood/rawhide, 3 blanket
import sys, numpy as np; sys.path.insert(0, '/home/claude/horse'); import sdf, rig; from make import D, compact; from mesh import mc; from scipy.spatial import cKDTree
A = lambda *a: np.array(a, np.float32); body = lambda P: sdf.body(np.asarray(P, np.float32))
def hang(P, y=1.21): Q = np.array(P, np.float32); Q[..., 1] = np.maximum(Q[..., 1], y); return sdf.body(Q)  # the same, but falling straight down below the widest place
def gr(fn, P, e=.002): I = np.eye(3, dtype=np.float32) * e; G = np.stack([fn(P + I[k]) - fn(P - I[k]) for k in range(3)], -1); return G / (np.linalg.norm(G, axis=-1, keepdims=True) + 1e-9)
def onto(P, h, fn=body, it=7, ax=None):  # slide points to stand h off the surface
    P = np.array(P, np.float32)
    for k in range(it): G = gr(fn, P); G = G if ax is None else G * ax; P = P - G * np.clip(fn(P) - h, -.03, .03)[..., None]
    return P
OUT = []  # (P, F, N, UV, edge, code, tint)
def add(P, F, N, UV, E, code, tint=1.0, rigid=None): OUT.append((np.asarray(P, np.float32), np.asarray(F, np.int64), np.asarray(N, np.float32), np.asarray(UV, np.float32), np.asarray(E, np.float32), code, tint, rigid))
def grid_f(nr, nc, off=0): i = np.arange((nr - 1) * nc).reshape(nr - 1, nc)[:, :-1].ravel(); return np.concatenate([np.stack([i, i + 1, i + nc], 1), np.stack([i + 1, i + nc + 1, i + nc], 1)]) + off
def fixwind(P, F, N): c = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); bad = (c * N[F].sum(1)).sum(1) < 0; F[bad] = F[bad][:, ::-1]; return F
def down(z, h, S, ns, fn=body, s0=0.):  # from the spine at z, down the side along the skin: a point at each arc length
    n = 160; st = S.max() / n; p = np.stack([np.zeros_like(z), np.full_like(z, 1.75), z], 1).astype(np.float32); p = onto(p, h, fn, 14, A(0, 1, 0)); tr = [p]
    for i in range(n): g = gr(fn, p); t = np.stack([g[:, 1], -g[:, 0], 0 * z], 1); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9; p = onto(p + t * st, h, fn, 2, A(1, 1, 0)); tr.append(p)
    tr = np.stack(tr); s = np.arange(n + 1) * st; o = []
    for j in range(len(z)): u = s0 + (S[j] - s0) * ns; o.append(np.stack([np.interp(u, s, tr[:, j, k]) for k in range(3)], 1))
    return np.stack(o, 1)  # (ns, nz, 3)
def panel(z, S, h, thick, ns, code, tint=1.0, fn=body, uvs=1.0, belly=0.0, smooth=0):
    z = A(*z); S = A(*S); P = down(z, h, S, ns, fn); nr, nc = P.shape[:2]
    for k in range(2): Q = P.copy(); Q[:, 1:-1] = (P[:, :-2] + 2 * P[:, 1:-1] + P[:, 2:]) / 4; Q[..., 2] = P[..., 2]; P = Q; G = gr(fn, P.reshape(-1, 3)).reshape(P.shape); arc = (ns[:, None] * S[None]); 
    ez = np.minimum(z - z.min(), z.max() - z); E = np.minimum(S[None] - arc, ez[None] * 1.0); E = np.maximum(E, 0); UV = np.stack([np.broadcast_to(z, (nr, nc)), arc], -1) * uvs
    F = grid_f(nr, nc); add(P.reshape(-1, 3), fixwind(P.reshape(-1, 3), F, G.reshape(-1, 3)), G.reshape(-1, 3), UV.reshape(-1, 2), E.ravel(), code, tint)
    # the cut edge, down to what it lies on
    ring = np.concatenate([P[:, 0], P[-1, 1:], P[::-1, -1][1:]]); g = np.concatenate([G[:, 0], G[-1, 1:], G[::-1, -1][1:]]); lo = ring - g * thick; ctr = np.gradient(ring, axis=0); nn = np.cross(ctr, g); mid = P[nr // 3, nc // 2]; nn *= np.sign((nn * (ring - mid)).sum(1).mean()); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
    n = len(ring); PP = np.concatenate([ring, lo]); f = np.concatenate([np.stack([np.arange(n - 1), np.arange(1, n), np.arange(n - 1) + n], 1), np.stack([np.arange(1, n), np.arange(1, n) + n, np.arange(n - 1) + n], 1)]); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(ring, axis=0), axis=1))])
    add(PP, fixwind(PP, f, np.concatenate([nn, nn])), np.concatenate([nn, nn]), np.concatenate([np.stack([L, L * 0], 1), np.stack([L, L * 0 + thick], 1)]) * uvs, np.zeros(2 * n), code, tint * .75); return P, G
def strap(pts, w, h, code=0, tint=1.0, fn=body, n=None, lift=.0015, close=False, th=None):  # a strap laid along a path on the skin
    pts = np.asarray(pts, np.float32); s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); n = n or max(3, int(s[-1] / .035)); u = np.linspace(0, s[-1], n)
    from scipy.interpolate import PchipInterpolator; P = np.stack([PchipInterpolator(s, pts[:, k])(u) for k in range(3)], 1).astype(np.float32); P = onto(P, lift, fn, 10) if fn else P
    for k in range(3): Q = P.copy(); Q[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4; P = np.where(np.arange(n)[:, None] % (n - 1) == 0, P, onto(Q, lift, fn, 3) if fn else Q)
    G = gr(fn, P) if fn else np.broadcast_to(A(*th), P.shape); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); B = np.cross(T, G); B /= np.linalg.norm(B, axis=1, keepdims=True); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))])
    pr = [(-1, 0, -1, .1), (-1, .75, -.8, .6), (-.86, 1, -.15, 1), (.86, 1, .15, 1), (1, .75, .8, .6), (1, 0, 1, .1)]; X, NN, UV, E = [], [], [], []
    for a, b, na, nb in pr: X.append(P + B * a * w / 2 + G * b * h); nv = B * na + G * nb; NN.append(nv / np.linalg.norm(nv, axis=1, keepdims=True)); UV.append(np.stack([np.full(n, (a + 1) * w / 2), L], 1)); E.append(np.full(n, (1 - abs(a)) * w / 2 + (.0 if abs(a) > .9 else 0)))
    X = np.stack(X, 1).reshape(-1, 3); NN = np.stack(NN, 1).reshape(-1, 3); F = grid_f(n, 6); add(X, fixwind(X, F, NN), NN, np.stack(UV, 1).reshape(-1, 2), np.stack(E, 1).ravel(), code, tint); return P, G
def ring(c, ax1, ax2, R, r, code=1, seg=16, sd=7, tint=1.0, R2=None):  # a metal ring in the plane of ax1, ax2
    c, a, b = A(*c), A(*ax1), A(*ax2); a /= np.linalg.norm(a); b /= np.linalg.norm(b); n = np.cross(a, b); R2 = R2 or R; X, N, U = [], [], []
    for i in range(seg + 1):
        t = 2 * np.pi * i / seg; o = a * np.cos(t) + b * np.sin(t); q = c + a * np.cos(t) * R + b * np.sin(t) * R2
        for j in range(sd + 1): v = 2 * np.pi * j / sd; m = o * np.cos(v) + n * np.sin(v); X.append(q + m * r); N.append(m); U.append((t * R, v * r))
    X, N = np.array(X), np.array(N); F = grid_f(seg + 1, sd + 1); add(X, fixwind(X, F, N), N, U, np.full(len(X), .01), code, tint)
def solid(fn, lo, hi, h, code, tint=1.0, target=None, uv='box'):
    from make import meshopt; P, F = mc(fn, lo, hi, h); P = P.astype(np.float32); N = gr(fn, P, .003)
    if target: F, = meshopt(P, F, [target], attr=N, w=[.012] * 3); P, F, N = compact(P, F, N)
    N = gr(fn, P, .004); fixwind(P, F, N); k = np.abs(N).argmax(1); UV = np.where((k == 0)[:, None], P[:, [2, 1]], np.where((k == 1)[:, None], P[:, [2, 0]], P[:, [0, 1]])); add(P, F, N, UV, np.full(len(P), .02), code, tint); print('solid', len(P), len(F))
if __name__ == '__main__':
    lin = np.linspace; rc = lambda z, z0, z1, S, r: S - r + np.sqrt(np.maximum(r * r - np.maximum(np.maximum(z0 + r - z, z - (z1 - r)), 0)**2, 0))
    ends = lambda z0, z1, r, n: np.unique(np.concatenate([z0 + r * (1 - np.cos(lin(0, np.pi / 2, 5))), lin(z0 + r, z1 - r, n), z1 - r * (1 - np.cos(lin(0, np.pi / 2, 5)))]).round(5))
    # the blanket: thick wool, folded; the skirts of the saddle on it, square cornered with a round
    z = ends(-.665, .165, .05, 12); panel(z, rc(z, -.665, .165, .60, .05) + .008 * np.sin(z * 23), .019, .018, np.unique(np.r_[lin(0, .97, 13), 1]), 3)
    z = ends(-.565, .085, .11, 11); S = rc(z, -.565, .085, .43, .11) - .035 * np.exp(-((z + .22) / .10)**2); panel(z, S, .035, .016, np.unique(np.r_[lin(0, .93, 11), .975, 1]), 0, .92)
    # the seat, swell and cantle, one shape: a dished top cut from a block that sits on the skirts
    def seat(p):
        x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
        wx = np.interp(z, [-.50, -.44, -.34, -.20, -.08, .0, .06], [.115, .175, .195, .165, .125, .115, .10]); top = 1.652 + .150 * ss(-.33, -.525, z)**1.35 * (1 - .55 * np.clip(x / .19, 0, 1)**2.2) + .055 * ss(-.14, -.03, z) + .10 * ss(-.05, .0, z) * np.exp(-(x / .16)**4) + .10 * (x / .2)**2 * ss(-.28, -.44, z) - .75 * np.maximum(x - wx * .62, 0)**1.35 * (1 - ss(-.3, -.45, z) * .8)
        f = (y - top) * .8; o = np.hypot(np.maximum((x - wx) * .9, 0), 0) + np.minimum(x - wx, 0); e = np.maximum(z - .065 - .0 * x, -.525 + .55 * x * x / .2 - z); f = sdf.smax(f, o, .03); f = sdf.smax(f, e, .035)
        sw = sdf.ell(np.stack([x, y, z], -1).astype(np.float32), (.0, 1.722, .020), (.158, .072, .050)); sw = sdf.smin(sw, sdf.ell(np.stack([x, y, z], -1).astype(np.float32), (.088, 1.715, .015), (.068, .062, .050)), .03); f = sdf.smin(f, sw, .035)
        # the rolled edge of the cantle
        C = [(0, 1.800, -.525), (.07, 1.795, -.515), (.13, 1.768, -.488), (.172, 1.722, -.442), (.192, 1.672, -.375), (.190, 1.640, -.31)]; q = np.stack([x, y, z], -1).astype(np.float32); r = np.min([sdf.cap(q, C[i], C[i + 1], .0125, .0125 if i < 3 else .009) for i in range(5)], axis=0); f = sdf.smin(f, r, .02)
        f = sdf.smax(f, -(body(p) + .010), .006); return f
    solid(seat, (-.23, 1.50, -.57), (.23, 1.86, .11), .007, 0, 1.0, 2600)
    def horn(p): q = p; d = sdf.cap(q, (0, 1.75, .030), (0, 1.888, .062), .026, .0195); d = sdf.smin(d, sdf.ell(q, (0, 1.900, .066), (.050, .0135, .050), .16), .012); return d
    solid(horn, (-.07, 1.73, -.03), (.07, 1.93, .14), .005, 0, .8, 420)
    # each side the same
    n0 = len(OUT); hg = lambda P: hang(P, 1.24)
    # the seat jockey: a flap over the stirrup leather
    z = ends(-.34, -.02, .10, 7); 
    # the fender: hung from the tree, swinging a little forward, wider toward its foot
    ns = lin(0, 1, 13); st = down(A(-.19), .040, A(1.02), lin(0, 1, 103), hg)[:, 0]; s = lin(.17, .60, 13); c = np.stack([np.interp(s, lin(0, 1.02, 103), st[:, k]) for k in range(3)], 1); wv = np.interp(s, [.17, .24, .36, .46, .54, .60], [.050, .070, .086, .096, .080, .036]); cz = -.185 + .05 * (s - .17); u = A(-1, -.86, -.5, 0, .5, .86, 1)
    P = np.stack([np.stack([c[:, 0], c[:, 1], cz + a * wv], 1) for a in u], 1).reshape(-1, 3); P = onto(P, .040, hg, 6, A(1, 1, 0)); G = gr(hg, P); E = (np.minimum((1 - np.abs(u))[None] * wv[:, None], np.minimum(s - .17 + .02, .60 - s)[:, None])).ravel(); F = grid_f(13, 7); fixwind(P, F, G); UV = np.stack([(cz[:, None] + u[None] * wv[:, None]).ravel(), np.repeat(s, 7)], 1); add(P, F, G, UV, E, 0, 1.0); PB = P - G * .007; add(PB, F[:, ::-1], -G, UV, E, 0, .55)
    foot = P.reshape(13, 7, 3)[-1, 3]; print('fender foot', foot)
    # the stirrup leather's end, a buckled keeper, and a bell stirrup of steamed wood bound in leather
    sx, sy, sz = .392, 1.055, -.165; strap([tuple(foot + A(-.003, .05, 0)), ((foot[0] + sx) / 2, foot[1] - .012, foot[2] + .006), (sx, sy + .073, sz)], .042, .008, 0, .8, None, 5, 0, th=(1, .15, 0))
    a = lin(0, 2 * np.pi, 25); ox = np.sin(a); oy = np.cos(a); W = .062 * np.sign(ox) * np.abs(ox)**.8 * np.interp(oy, [-1, -.4, 1], [1.08, 1.05, .52]); Yv = np.where(oy > 0, .070 * oy, .062 * np.sign(oy) * np.abs(oy)**.55); X, N, U = [], [], []
    for i in range(25):
        t = A(W[(i + 1) % 24] - W[(i - 1) % 24], Yv[(i + 1) % 24] - Yv[(i - 1) % 24]); t /= np.linalg.norm(t); o = A(-t[1], t[0]); hd = .030 if oy[i] < .3 else .030 - .012 * (oy[i] - .3) / .7
        for zz, r, nz, no in ((-1, 0, -.9, .3), (-1, .009, -.7, .7), (-.7, .012, -.15, 1), (.7, .012, .15, 1), (1, .009, .7, .7), (1, 0, .9, .3), (.7, -.004, .1, -1), (-.7, -.004, -.1, -1), (-1, 0, -.9, .3)): X.append((sx + W[i] + o[0] * r, sy + Yv[i] + o[1] * r, sz + zz * hd)); n = A(o[0] * no, o[1] * no, nz); N.append(n / np.linalg.norm(n)); U.append((a[i] * .065, zz * .03 + r))
    X, N = np.array(X), np.array(N); 
    if ((X[:, :2] - A(sx, sy)) * N[:, :2])[abs(N[:, 2]) < .2].sum() < 0: pass
    F = grid_f(25, 9); add(X, fixwind(X, F, N), N, U, np.full(len(X), .02), 2, 1.0)
    # the rigging: a ring, the strap to the girth; the girth itself of corded mohair; the flank strap
    side = lambda z, y, h=.004: tuple(onto(A(.36, y, z)[None], h, body, 12, A(1, 0, 0))[0]); g = lambda z, ys: [side(z, y) for y in ys]
    strap(g(-.005, [1.42, 1.36, 1.30, 1.24, 1.19]), .044, .006, 0, .8, body, 8, .030); ring(np.array(side(-.005, 1.165, .012)), (0, 1, .1), (0, 0, 1), .032, .0045)
    def under(z, y0, h, w, code, tint, n=14):
        p = A(*side(z, y0, .003)); q = [p]; 
        for i in range(60): G = gr(body, p[None])[0]; t = A(G[1], -G[0], 0); t /= np.linalg.norm(t) + 1e-9; p = onto((p + t * .015)[None], .003, body, 3, A(1, 1, 0))[0]; q.append(p); 
        q = np.array(q); k = np.argmax(q[:, 0] < .0); q = q[:k + 1]; q[-1] = q[-2] * A(0, 1, 1); strap(q, w, h, code, tint, body, n, .003)
    under(-.005, 1.14, .010, .105, 3 + 1, .9); under(-.475, 1.20, .006, .030, 0, .7); strap(g(-.475, [1.40, 1.33, 1.26, 1.20]), .030, .005, 0, .75, body, 6, .030); ring(np.array(side(-.475, 1.205, .010)), (0, 1, .1), (0, 0, 1), .021, .0035)
    # the breast strap: round the point of the shoulder to the middle of the chest
    zz = lin(.06, .52, 9); q = [side(v, 1.385 - (v - .06) * .36, .006) for v in zz]; e = onto(A(.0, 1.205, .66)[None], .006, body, 14, A(0, 0, 1))[0]; m = onto(A(.095, 1.212, .62)[None], .006, body, 14, A(.3, 0, 1))[0]; strap(q + [tuple(m), tuple(e)], .034, .006, 0, .85, body, 20, .006); ring(tuple(e * A(0, 1, 1) + A(0, 0, .006)), (1, 0, 0), (0, 1, 0), .024, .0040)
    # the bridle (the head's own frame: s down the face, n out through it)
    H = lambda s, n, x=.12: A(*sdf.H(s, n, x)); hs = lambda pts, h=.004: [tuple(onto(H(*p)[None], h, body, 16, A(1, .15, .15))[0]) for p in pts]
    top = [tuple(onto(H(-.012, .16, 0)[None], .004, body, 16, A(0, 1, 1))[0]), tuple(onto(H(-.008, .15, .03)[None], .004, body, 16)[0])]
    ck = top + hs([(.018, .055, .10), (.055, .000, .12), (.10, -.036, .12), (.18, -.056, .12), (.28, -.060, .12), (.37, -.058, .12), (.425, -.054, .1)]); strap(ck, .019, .0045, 0, .8, body, 26)
    strap(hs([(.050, .012, .12), (.062, .045, .11), (.075, .072, .09)]) + [tuple(onto(H(.088, .14, .045)[None], .004, body, 16)[0]), tuple(onto(H(.092, .14, 0)[None], .004, body, 16, A(0, 1, 1))[0])], .024, .0045, 0, .8, body, 12)   # over the brow
    strap(hs([(.045, -.02, .12), (.085, -.09, .1), (.115, -.150, .08)]) + [tuple(onto(H(.13, -.24, .03)[None], .010, body, 16)[0]), tuple(onto(H(.135, -.26, 0)[None], .012, body, 16, A(0, 1, 1))[0])], .013, .004, 0, .75, body, 14)   # under the throat
    b = A(*hs([(.432, -.058, .1)])[0]); ring(b + A(.004, 0, 0), (0, 1, 0), (0, 0, 1), .027, .0035, seg=14, sd=6); sh = np.array([b + A(.005, 0, 0), b + A(.007, -.045, -.020), b + A(.005, -.095, -.022)]); strap(sh, .009, .006, 1, 1, None, 5, 0, th=(1, 0, 0)); strap([tuple(b), tuple(b * A(.5, 1, 1) + A(0, -.018, -.004)), tuple(onto(H(.445, -.16, 0)[None], .004, body, 16, A(0, 1, 1))[0])], .013, .004, 0, .7, None, 6, 0, th=(.5, -.6, -.4))
    R = OUT[n0:]; 
    for o in R: OUT.append((o[0] * A(-1, 1, 1), o[1][:, ::-1], o[2] * A(-1, 1, 1), o[3], o[4], o[5], o[6], o[7]))
    # panels were half too: mirror the blanket and the skirts
    for o in OUT[:4]: OUT.append((o[0] * A(-1, 1, 1), o[1][:, ::-1], o[2] * A(-1, 1, 1), o[3], o[4], o[5], o[6], o[7]))
    P, F, N, UV, E, C, T, n = [], [], [], [], [], [], [], 0
    for o in OUT: P.append(o[0]); F.append(o[1] + n); N.append(o[2]); UV.append(o[3]); E.append(o[4]); C.append(np.full(len(o[0]), o[5])); T.append(np.full(len(o[0]), o[6], np.float32)); n += len(o[0])
    P, F, N, UV, E, C, T = [np.concatenate(a) for a in (P, F, N, UV, E, C, T)]; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    # bones: straps and blanket move with the skin under them; the saddle is stiff on the back; stirrups and fenders with it
    q = np.load(D + 'half.npz'); V = q['V']; sw = [rig.ID[x[:-1] + {'L': 'R', 'R': 'L'}[x[-1]]] if x[-1] in 'LR' else rig.ID[x] for x in rig.N]; VV = np.concatenate([V, V * [-1, 1, 1]]); JJ = np.concatenate([q['J'], np.array(sw)[q['J']]]); WW = np.concatenate([q['W'], q['W']]); d, i = cKDTree(VV).query(P, k=4); w = 1 / (d + .004); w /= w.sum(1, keepdims=True); X = np.zeros((len(P), len(rig.N)))
    for a in range(4):
        for b in range(4): np.add.at(X, (np.arange(len(P)), JJ[i[:, a], b]), w[:, a] * WW[i[:, a], b])
    sad = (C == 0) & (P[:, 2] < .12) & (P[:, 1] > .9) & (np.abs(P[:, 2] + .24) < .36) | (C == 2); np.savez(D + 'tack_raw.npz', P=P); flank = (np.abs(P[:, 2] + .475) < .03) & (P[:, 1] < 1.24); girth = (np.abs(P[:, 2] + .005) < .075) & (P[:, 1] < 1.21) & (np.abs(P[:, 0]) < .335); sad &= ~flank & ~girth
    X[sad] = 0; X[sad, rig.ID['back']] = 1; bl = C == 3; k = np.clip((P[:, 2] + .60) / .1, 0, 1) * np.clip((.12 - P[:, 2]) / .1, 0, 1); k = (np.clip(k, 0, 1) * bl)[:, None]; Z = np.zeros_like(X); Z[:, rig.ID['back']] = 1; X = X * (1 - k) + Z * k
    o = np.argsort(-X, 1)[:, :4]; w = np.take_along_axis(X, o, 1); w /= w.sum(1, keepdims=True); print('tack', len(P), len(F), {int(c): int((C[F[:, 0]] == c).sum()) for c in np.unique(C)}); np.savez(D + 'tack.npz', P=P, F=F, N=N, UV=UV, E=E, C=C, T=T, J=o, W=w)
