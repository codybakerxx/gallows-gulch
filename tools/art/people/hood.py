# the executioner's sack hood and the host's bandana, draped as cloth over the scanned head
import sys; which = sys.argv[1]; sys.argv = sys.argv[:1]
from sew import *; import heads0; V0, F0 = heads0.V, heads0.F; HO, HS = np.array([0, 1.578, -.008]), .0555; hv = V0[:, 1] > -3.9; Fh = F0[hv[F0].all(1)]; HB = HO + V0 * HS; K = 10.0 # the sim runs ten times real size, so collisions are well above the solver's floor
A = lambda x: (x - HO) * K; B_ = lambda x: x / K / HS
sh = load('shirt_m'); shV, shF = A(sh['V'] + 0), tri(sh['F']); 
if which == 'hood':
    nu, nv = 96, 64; th = np.arange(nu) / nu * 2 * np.pi; R = []
    top = 4.75
    for j in range(nv + 1):
        y = -3.3 + (top + 3.3) * j / nv; k = np.clip((top - y) / 1.1, 0, 1) ** .55; a, b = 2.62 * (.62 + .38 * k ** .8), 2.75 * k + .02; flare = 1 + .55 * np.clip((-1.0 - y) / 2.2, 0, 1); c, s = np.sin(th), np.cos(th); p = 2.6; r = (np.abs(c / a) ** p + np.abs(s / b) ** p) ** (-1 / p); R.append(np.stack([r * c * flare - .09, np.full(nu, y) + .04 * np.sin(th * 3), r * s * flare + .05], 1))
    V = np.concatenate(R); F = np.array([[j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i] for j in range(nv) for i in range(nu)])
    last = nv * nu; mp = np.arange(len(V)); i_ = np.arange(nu); mp[last + i_] = last + np.minimum(i_, (nu - i_) % nu); F = mp[F]; V[last:, 2] = .05
    F = np.array([f for f in F if len(set(f)) == 4]); cen = np.array([-.09, 1.5, 0]); 
    if ((V[F].mean(1) - cen) * np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])).sum() < 0: F = F[:, ::-1]
    V = V * HS * K; hd = V0 * HS * K; pin = np.zeros(len(V)); 
    D = drape('hood', V, F, pin, hd, Fh, others=[(shV, shF)], frames=26, shrink=0.0, bend=1.2, tens=25, mass=.3, thick=.018, selfd=.015, grav=.9, fric=14)
    # draw the neck in with a cord, a little at a time, then let the cloth settle round it
    j0 = int(round((-.80 + 3.3) / (top + 3.3) * nv)); rowy = np.repeat(np.arange(nv + 1), nu)
    for step, (rad, fr) in enumerate(((1.75, 10), (1.42, 22))):
        X = D.copy(); row = np.arange(j0 * nu, (j0 + 1) * nu); c0 = np.array([-.09, D[row, 1].mean() / HS / K, -.18]) * HS * K; pin = np.zeros(len(V))
        for dj in range(-7, 8):
            rw = np.arange((j0 + dj) * nu, (j0 + dj + 1) * nu); w = math.exp(-(dj / 2.2) ** 2); q = X[rw] - c0; rr = np.hypot(q[:, 0], q[:, 2]); a_ = np.arctan2(q[:, 0], q[:, 2]); t = rad * HS * K * (1 + .05 * np.sin(a_ * 13) + .03 * np.sin(a_ * 21 + 1)) * (1 + .12 * np.cos(a_) ** 2); f = 1 + (np.minimum(t / rr, 1) - 1) * w; X[rw, 0] = c0[0] + q[:, 0] * f; X[rw, 2] = c0[2] + q[:, 2] * f; X[rw, 1] += (c0[1] - X[rw, 1]) * w * .5
            if abs(dj) <= 1: pin[rw] = 1
        D = drape('hood%d' % step, X, F, pin, hd, Fh, others=[(shV, shF)], frames=fr, shrink=0.0, bend=1.0, tens=25, mass=.3, thick=.018, selfd=.015, grav=.9, fric=12)
    neck = D[np.arange(j0 * nu, (j0 + 1) * nu)] / K / HS; V2, F2, _ = rim(D, F, np.zeros((len(D), 1)), .02, .06); save('hood', V=V2 / K / HS, F=F2, neck=neck, UV=np.stack([np.concatenate([np.tile(th / 2 / np.pi, nv + 1)]), rowy / nv], 1)); print('neck', neck.min(0), neck.max(0))
else:
    nu, nv = 110, 34; u = np.linspace(-1, 1, nu + 1); R = []; am = 3.02
    for j in range(nv + 1):
        t = j / nv; a = u * am; top = 1.42 - .52 * np.clip((np.abs(a) - 1.0) / 1.6, 0, 1); L = .55 + 3.35 * np.clip(1 - np.abs(a) / 2.5, 0, 1) ** 1.05; y = top - L * t; x = np.sin(a) * 2.12 - .08; z = np.cos(a) * np.where(np.cos(a) > 0, 2.95, 2.35) - .12; fl = 1 - .10 * np.clip((-.6 - y) / 1.5, 0, 1); R.append(np.stack([x * fl, y, z * fl], 1))
    V = np.concatenate(R); n1 = nu + 1; F = np.array([[j * n1 + i, j * n1 + i + 1, (j + 1) * n1 + i + 1, (j + 1) * n1 + i] for j in range(nv) for i in range(nu)]); cen = np.array([-.09, .5, -.1])
    if ((V[F].mean(1) - cen) * np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]])).sum() < 0: F = F[:, ::-1]
    from mathutils import Vector as Ve
    tr = BVHTree.FromPolygons(V0.tolist(), Fh.tolist())
    def rad(a, y):
        o = np.array([-.09, y, -.1]); d = np.array([np.sin(a), 0, np.cos(a)]); q = tr.ray_cast(Ve(o + d * 6), Ve(-d)); return 6 - q[3] if q[0] is not None else 0
    aa = np.linspace(-np.pi, np.pi, 73); yy = np.linspace(-3, 2, 51); RR = np.array([[rad(a, y) for a in aa] for y in yy]); RR[:, np.abs(aa) > 1.2] = np.minimum(RR[:, np.abs(aa) > 1.2], 2.0)
    from scipy.ndimage import map_coordinates as mc; hr = lambda a, y: mc(RR, [(y + 3) / 5 * 50, (a + np.pi) / (2 * np.pi) * 72], order=1, mode='nearest')
    a = np.tile(u * am, nv + 1); y = V[:, 1].copy(); chin = hr(a, np.full(len(a), -.05)); r = np.maximum(hr(a, y) + .10, np.where(y < -.05, chin * np.clip(1 + (y + .05) * .06, .8, 1), 0)); r = np.maximum(r, np.maximum.reduce([hr(a, y + k_) for k_ in (.1, .2, .3)]) * .97 + .05); V = np.stack([-.09 + np.sin(a) * r, y, -.1 + np.cos(a) * r], 1)
    V = V * HS * K; pin = np.zeros(len(V)); uu = np.tile(np.abs(u), nv + 1); vv = np.repeat(np.arange(nv + 1) / nv, n1)
    # pull the ends in to the knot at the nape
    X = V.copy(); hd = V0 * HS * K; pin[(uu > .93)] = 1; pin[(vv == 0) & (uu < .16)] = 1; pin[(vv == 0) & (uu >= .16) & (uu < .8)] = .5
    D = drape('band0', X, F, pin, hd, Fh, others=[(shV, shF)], frames=30, shrink=.03, bend=.45, tens=20, mass=.25, thick=.012, selfd=.012, grav=1.0, fric=10)
    V2, F2, _ = rim(D, F, np.zeros((len(D), 1)), .012, .04); save('band', V=V2 / K / HS, F=F2, UV=np.stack([np.tile((u * .5 + .5) * 2.4, nv + 1), vv * 1.6 * np.tile(np.clip(1 - np.abs(u * am) / 2.5, 0, 1) * .85 + .15, nv + 1)], 1)); print(D.min(0) / K / HS, D.max(0) / K / HS)
