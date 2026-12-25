# hats, holster, spurs, wrist ropes: lofted by formula, in scan units (hats: origin at the hat group) or metres (the rest)
import numpy as np, math
def grid(P, closeu=True):  # P[j][i] rows -> verts, quads split
    m, n = P.shape[:2]; F = []
    for j in range(m - 1):
        for i in range(n - (0 if closeu else 1)): a, b = j * n + i, j * n + (i + 1) % n; c, d = b + n, a + n; F += [[a, b, c], [a, c, d]]
    return P.reshape(-1, 3), np.array(F)
def nz(x, y, s=0): # soft noise
    r = np.random.RandomState(s); return sum(a * np.sin(fx * x + p) * np.sin(fy * y + q) for a, fx, fy, p, q in zip([.5, .3, .2, .15], r.randint(1, 5, 4), r.uniform(.6, 3, 4), r.uniform(0, 6, 4), r.uniform(0, 6, 4)))
A0, B0 = 1.80, 2.16   # inside of the crown at the brim, half width and half depth
def ell(th, a, b, p=2.15): c, s = np.sin(th), np.cos(th); r = (np.abs(c / a) ** p + np.abs(s / b) ** p) ** (-1 / p); return r * c, r * s
def hat(kind, n=48, lod=False):
    if lod: n = 26
    th = np.arange(n) / n * 2 * np.pi; ang = np.abs(np.arctan2(np.sin(th), np.cos(th))); side = np.abs(np.sin(th)); fr = np.cos(th); parts = {}
    # crown: profile of (inset, height)
    K = dict(cattle=dict(h=2.25, tap=.20, r=.42, brim=1.62, curl=.62, dip=.16), plains=dict(h=1.85, tap=.10, r=.30, brim=1.55, curl=.22, dip=.05), boss=dict(h=2.15, tap=.16, r=.85, brim=1.75, curl=.30, dip=.10), bowler=dict(h=1.95, tap=.02, r=1.45, brim=.72, curl=.46, dip=.14), boater=dict(h=1.55, tap=.03, r=.10, brim=1.18, curl=.05, dip=.03))[kind]
    h, r = K['h'], K['r']; ns = 5 if lod else 6; nr = 4 if lod else 7; nt = 3 if lod else 7; rows = []
    wall = [(K['tap'] * t ** 1.3, (h - r) * t) for t in np.linspace(0, 1, ns)]; arc = [(K['tap'] + r * (1 - math.cos(a)) * (1.0 if kind != 'bowler' else .92), h - r + r * math.sin(a)) for a in np.linspace(0, math.pi / 2, nr + 1)[1:]]
    prof = wall + arc; a, b = A0 - prof[-1][0], B0 - prof[-1][0]
    def crown(off=0.0):
        rows = []
        for q, (ins, y) in enumerate(prof): x, z = ell(th, A0 - ins - off, B0 - ins - off); rows.append(np.stack([x, np.full(n, y - off * (y / h)), z], 1))
        for t in np.linspace(1, 0, nt + 1)[1:]:
            x, z = ell(th, max((a - off) * t, 1e-3), max((b - off) * t, 1e-3)); rows.append(np.stack([x, np.full(n, h - off + (.10 if kind not in ('boater', 'plains') else .02) * (1 - t * t)), z], 1))
        P = np.array(rows); X, Y, Z = P[..., 0], P[..., 1].copy(), P[..., 2]
        up = np.clip((Y - h * .45) / (h * .55), 0, 1); up = up * up * (3 - 2 * up)
        if kind == 'cattle': # front pinch each side, centre crease, front lower than the back
            f = np.clip((Z + .2) / 1.7, 0, 1); P[..., 0] = X * (1 - .34 * up * f ** 1.2 * np.exp(-((np.abs(X) - 1.1) / .8) ** 2)); Y -= .62 * np.exp(-(X / .36) ** 2) * up * (np.abs(Z) < 9) * (1 - .35 * np.clip(-Z / 1.6, 0, 1)); Y -= .16 * up * np.clip(Z / 2, -1, 1); Y -= .26 * np.exp(-((np.abs(X) - .95) / .30) ** 2) * up * np.exp(-((Z - .95) / .8) ** 2)
        if kind == 'plains': rr = np.sqrt((X / a) ** 2 + (Z / b) ** 2); Y -= .26 * up * np.clip((.86 - rr) / .16, 0, 1) * (rr < .9)
        if kind == 'boss': Y -= .34 * np.exp(-((X / .9) ** 2 + ((Z - .35) / 1.2) ** 2)) * up; Y -= .1 * up * np.clip(Z / 2, -1, 1)
        w = nz(th[None], Y * 2.2, 3) * (.045 if kind in ('cattle', 'plains', 'boss') else .008); s = 1 + w * np.clip(Y / h * 2, 0, 1); P[..., 0] *= s; P[..., 2] *= s; P[..., 1] = Y + (nz(th[None] * 1, X * 2 + Z, 5) * .035 * up if kind in ('cattle', 'plains', 'boss') else 0); return P
    parts['crown'] = [grid(crown())]
    if False: parts["crown"].append(tuple((lambda v, f: (v, f[:, ::-1]))(*grid(crown(.05)))))
    # brim: top and bottom with a rolled edge, one closed skin
    W_ = K['brim']; nb = 5 if lod else 8; t = np.linspace(0, 1, nb)
    def brim(t, off):
        R_ = []
        for u in t:
            x, z = ell(th, A0 + W_ * u * (1.0 if kind != 'cattle' else .98), B0 + W_ * u * .98); k = u ** 1.7; y = K['curl'] * k * side ** 2.2 - K['dip'] * k * (np.clip(fr, 0, 1) ** 1.5 + .5 * np.clip(-fr, 0, 1) ** 2); 
            if kind in ('cattle', 'plains', 'boss'): y = y + nz(th, np.full(n, u * 1.5), 8) * .10 * u
            if kind == 'cattle': x = x * (1 - .10 * k * side)
            if kind == 'bowler': y = y + .20 * max(0, (u - .72) / .28) ** 1.5 * (.35 + .65 * side)
            R_.append(np.stack([x, y + off, z], 1))
        return np.array(R_)
    th_ = .055 if kind != 'boater' else .04; top = brim(t, 0); edge = brim(np.array([1.012]), -th_ / 2); bot = brim(t[::-1], -th_); parts['brim'] = [grid(np.concatenate([top, edge, bot]))]
    if kind == 'bowler' and not lod: e = brim(np.array([.955, .97, 1.02, 1.02, .97, .955]), 0); e[1, :, 1] += .035; e[2, :, 1] += .02; e[3, :, 1] -= .075; e[4, :, 1] -= .09; e[5, :, 1] -= .05; parts['band'] = [grid(e)]
    else: parts['band'] = []
    # ribbon band with a flat bow on the left; a sweatband inside
    bh = dict(cattle=.36, plains=.40, boss=.34, bowler=.46, boater=.46)[kind]; g = .022
    def ring(y0, y1, off, k=3): R_ = []; [R_.append(np.stack([*(lambda p: (p[0], np.full(n, y), p[1]))(ell(th, A0 - np.interp(y, [p_[1] for p_ in prof], [p_[0] for p_ in prof]) + off, B0 - np.interp(y, [p_[1] for p_ in prof], [p_[0] for p_ in prof]) + off))], 1)) for y in np.linspace(y0, y1, k)]; return np.array(R_)
    wv = 1 + (nz(th, 0 * th, 3) * .02 if kind in ('cattle', 'plains', 'boss') else 0); rb = np.concatenate([ring(.03, .03, 0, 1), ring(.03, bh, g, 3), ring(bh, bh, -.03, 1)]); rb[..., 0] *= np.asarray(wv)[..., None][:, 0] if np.ndim(wv) else 1; rb[..., 2] *= np.asarray(wv)[..., None][:, 0] if np.ndim(wv) else 1; parts['band'].append(grid(rb))
    if not lod:
        bx = []
        for s_, l in ((-1, .55), (1, .55), (0, .1)):  # bow loops lie on the crown, left side (x > 0)
            zz = np.linspace(-1, 1, 9); yy = np.linspace(-1, 1, 4); Rr = []
            for q in yy:
                z = (s_ * .34 + zz * (.32 if s_ else .09)); w = (.17 if s_ else .20) * (1 - .35 * (1 - np.abs(z) / .66) if s_ else 1); Rr.append(np.stack([A0 + g + (.05 + .05 * (1 - zz ** 2)) * (1 - .3 * q * q) - .03 * z * z, np.full(9, bh * .52) + q * w, z], 1))
            bx.append(grid(np.array(Rr), False)); bx.append((lambda v, f: (v, f[:, ::-1]))(*bx[-1]))
        parts['band'] += bx; sw = ring(-.02, .5, -.045, 3); parts['sweat'] = [(lambda v, f: (v, f[:, ::-1]))(*grid(sw))]
    return parts
def tube(P, r, m=8, close=False):  # P: path points, r scalar or per point
    P = np.asarray(P, float); n = len(P); T = np.gradient(P, axis=0) if not close else np.roll(P, -1, 0) - np.roll(P, 1, 0); T /= np.linalg.norm(T, axis=1, keepdims=True); u = np.cross(T[0], [0.3, 1, .2]); u /= np.linalg.norm(u); R_ = []
    r = np.broadcast_to(r, (n,))
    for i in range(n): u = u - T[i] * (u @ T[i]); u /= np.linalg.norm(u); v = np.cross(T[i], u); a = np.arange(m) / m * 2 * np.pi; R_.append(P[i] + r[i] * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v))
    R_ = np.array(R_); 
    if close: R_ = np.concatenate([R_, R_[:1]])
    return grid(R_)
def loft(secs):  # list of (centre, ax, ay, u, v) ellipses, power p
    R_ = []
    for c, a, b, u, v, p in secs: t = np.arange(16) / 16 * 2 * np.pi; ct, st = np.cos(t), np.sin(t); q = (np.abs(ct / a) ** p + np.abs(st / b) ** p) ** (-1 / p); R_.append(np.asarray(c) + (q * ct)[:, None] * np.asarray(u) + (q * st)[:, None] * np.asarray(v))
    c0, c1 = R_[0].mean(0), R_[-1].mean(0); R_ = [np.repeat(c0[None], 16, 0)] + R_ + [np.repeat(c1[None], 16, 0)]; return grid(np.array(R_))
def holster():
    """y up along the leg, x outward (to the wearer's right is -x, so built for x outward = -1), z forward; origin at the belt line, metres"""
    X, Y, Z = np.eye(3); L_ = []; W_ = []; M_ = []
    # pouch follows barrel and cylinder, leaning a little back
    ax = lambda t: np.array([-.004 * t, -.045 - .235 * t, .006 - .035 * t]); 
    L_.append(loft([(ax(t), a, b, Z, X, 2.6) for t, a, b in ((0, .050, .021), (.02, .051, .023), (.06, .0505, .024), (.25, .047, .025), (.42, .040, .022), (.55, .032, .018), (.8, .027, .015), (.97, .025, .014), (1, .022, .011))]))
    L_.append(loft([(ax(t) + X * .024, a, .003, Z, X, 6) for t, a in ((-.25, .040), (-.1, .062), (.1, .070), (.45, .066), (.8, .052), (.92, .035))]))  # skirt behind the pouch (x inward)
    for t in (.20, .62): c = ax(t); a = np.interp(t, [0, .42, .55, 1], [.053, .043, .034, .026]); L_.append(loft([(c + Y * d, a + .003 + e, .0275 + e if t < .5 else .0205 + e, Z, X, 2.8) for d, e in ((-.011, -.002), (-.0105, .001), (.0105, .001), (.011, -.002))]))
    for z0 in (-.030, .030): L_.append(loft([(np.array([.022, y, z0 * w]), .016, .003, Z, X, 5) for y, w in ((-.10, 1), (.0, .9), (.03, .85))]))
    # revolver butt: grip straps in steel, walnut scales, hammer, back of the cylinder
    g = lambda t: np.array([.0, -.045 + .098 * math.sin(t * 1.15) , .012 + .015 * t - .115 * t * t * .9 ]); 
    ts = np.linspace(0, 1, 9); gr = []
    for t in ts: d = g(min(t + .01, 1.01)) - g(t); d /= np.linalg.norm(d); f = np.cross(X, d); gr.append((g(t) + np.array([-.001, .025, -.004]), np.interp(t, [0, .3, .7, 1], [.0125, .0135, .016, .019]), np.interp(t, [0, .3, .7, 1], [.0105, .012, .0145, .0135]), f, X, 2.3))
    W_.append(loft(gr)); M_.append(loft([(np.array([-.001, y, .010]), .0215, .0185, Z, X, 2.2) for y in (-.05, -.028, -.024)])); M_.append(loft([(np.array([-.001, y, z]), a, .0055, Z, X, 3) for y, z, a in ((-.03, -.018, .012), (-.012, -.022, .009), (.002, -.030, .006), (.006, -.038, .004))]))
    M_.append(tube([(-.001, -.035, .03), (-.001, -.02, .034)], .008))
    return dict(leather=L_, wood=W_, metal=M_)
def spur():
    """round the heel: z back is -, origin at the heel button, metres"""
    a = np.linspace(-1.75, 1.75, 17); yoke = np.stack([.036 * np.sin(a), 0 * a, -.034 * np.cos(a) + .034], 1); yoke[:, 2] += np.where(np.abs(a) > 1.4, .012, 0); P = [loft([(p, .0065, .0022, np.array([0, 1, 0]), np.array([math.sin(t), 0, -math.cos(t)]), 3) for p, t in zip(yoke, a)])]
    P.append(tube([(0, 0, 0), (0, .002, -.012), (0, .001, -.024), (0, -.004, -.034)], [.0045, .0036, .0032, .0030])); n = 10; b = np.arange(n * 2) / (n * 2) * 2 * np.pi; r = np.where(np.arange(n * 2) % 2 == 0, .0145, .0065); c = np.array([0, -.005, -.040]); ring = np.stack([0 * b, r * np.sin(b), r * np.cos(b)], 1) + c
    for s in (-1, 1): v = np.concatenate([ring + [s * .0007, 0, 0], [c + [s * .0016, 0, 0]]]); f = np.array([[i, (i + 1) % (2 * n), 2 * n] if s > 0 else [(i + 1) % (2 * n), i, 2 * n] for i in range(2 * n)]); P.append((v, f))
    return dict(metal=P)
def wrist():
    """three turns of hemp round a wrist lying along x, a hitch on the underside"""
    t = np.linspace(0, 1, 80); a = t * 2 * np.pi * 3.05; x = (t - .5) * .034; r = np.where(True, .034 + .002 * np.sin(a * 2 + 1), 0); P = [tube(np.stack([x, r * np.cos(a) * 1.0, r * np.sin(a) * 1.18], 1), .0062, 7)]
    P.append(tube([(-.016, -.030, .018), (-.006, -.043, .010), (.004, -.040, -.006), (.012, -.044, -.012), (.018, -.036, .002)], .006, 7)); P.append(tube([(.010, -.040, -.004), (.013, -.058, -.002), (.008, -.078, .004), (.010, -.094, .003)], [.006, .0058, .0055, .0065], 7)); return dict(rope=P)
def knot():
    # the bandana's knot at the nape, scan units
    c = np.array([-.09, .93, -1.93]); X, Y, Z = np.eye(3); P = [loft([(c + X * t * .20, .13 * (1 - .75 * t * t) , .16 * (1 - .6 * t * t), Z, Y, 2.2) for t in np.linspace(-1, 1, 7)])]
    for s_, l in ((-1, .95), (1, .75)):
        ts = np.linspace(0, 1, 7); P.append(loft([(c + np.array([s_ * (.05 + .30 * t), -.05 - l * t, -.05 - .10 * math.sin(t * 3)]), .07 + .20 * t ** .8 * (1 if t < 1 else .3), .035 - .015 * t, X * .95 + Y * .3 * s_, Z, 2.4) for t in ts]))
    return P
def cat(parts, uvscale=1.0):
    V, F, o = [], [], 0
    for v, f in parts: V.append(v); F.append(f + o); o += len(v)
    return np.concatenate(V), np.concatenate(F)
