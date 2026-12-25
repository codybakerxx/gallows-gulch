from sew import *
# riding boot: a leather shaft and foot lofted round the body's own foot, with a stacked heel, welt and sole
b = load('body_m'); V, W, F = b['V'], b['W'], b['F']; P = fit.REF[1]; an, toe, kn = P['LeftFoot'], P['LeftToeBase'], P['LeftLeg']
# sections along the foot: (z from the heel, half width, top height, bottom)
nu = 28; rows = []
def shaft(y):
    t = (y - an[1]) / (kn[1] - an[1]); c = an + (kn - an) * t; r = np.interp(y, [.085, .12, .17, .25, .33, .40], [.047, .045, .047, .054, .060, .064]); rz = np.interp(y, [.085, .12, .17, .25, .33, .40], [.060, .055, .056, .062, .068, .072]); zo = np.interp(y, [.085, .12, .2, .4], [-.004, -.006, -.008, -.012]); return c, r, rz, zo
ys = np.concatenate([[.392, .40], np.linspace(.385, .10, 20)])
for k, y in enumerate(ys):
    c, r, rz, zo = shaft(y); th = np.arange(nu) / nu * 2 * np.pi; s = np.sin(th); g = .0025 * np.sin(th * 3 + y * 40) * np.exp(-((y - .15) / .05) ** 2) + .003 * np.sin(y * 170 + s * 2) * np.exp(-((y - .135) / .03) ** 2)
    yy = y + (.022 * (np.abs(np.cos(th)) ** 2 * 0 + np.maximum(0, s) ** 3 + .6 * np.maximum(0, -s) ** 3) * np.clip((y - .33) / .06, 0, 1)); rr = -.004 if k == 0 else 0
    rows.append(np.stack([c[0] + (r + rr + g) * np.cos(th), yy, c[2] + zo + (rz + rr + g) * s], 1))
# from the ankle the rings swing forward into the foot
z0, z1 = an[2] - .062, toe[2] + .085; sole = -.004
# foot as rings in vertical planes from heel to toe, joined under the shaft
foot = []; nz = 22
zz = np.linspace(0, 1, nz); top = np.interp(zz, [0, .08, .25, .42, .55, .72, .88, 1], [.075, .10, .118, .112, .088, .062, .046, .022]); hw = np.interp(zz, [0, .05, .2, .4, .6, .74, .88, .96, 1], [.014, .028, .034, .033, .042, .046, .036, .022, .010]); bend = np.interp(zz, [0, .5, .75, 1], [.0, .002, .004, .001]); lift = np.interp(zz, [0, .28, .45, .65, 1], [.022, .020, .010, .002, .008])
for k in range(nz):
    th = np.arange(nu) / nu * 2 * np.pi; c = np.cos(th); s = np.sin(th); h = top[k] - lift[k]; w = hw[k]; e = .72; x = np.sign(c) * np.abs(c) ** e * w; y = lift[k] + h * np.where(s > 0, .32 + .68 * np.abs(s) ** 1.05, .32 - .32 * np.abs(s) ** .35); crease = .0022 * np.sin((zz[k] - .52) * 95) * np.exp(-((zz[k] - .57) / .07) ** 2) * (s > .2); foot.append(np.stack([an[0] + x * (1 - .0) + bend[k] + .004 * np.sin(zz[k] * 3), y + crease + sole + .004, np.full(nu, z0 + (z1 - z0) * zz[k])], 1))
def tube(R, cap0=False, cap1=False, flip=False):
    v = np.concatenate(R); n = len(R[0]); f = []
    for i in range(len(R) - 1):
        for j in range(n): a, b_, c, d = i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j; f.append([a, d, c, b_] if flip else [a, b_, c, d])
    for cp, i in ((cap0, 0), (cap1, len(R) - 1)):
        if cp:
            m = len(v); v = np.concatenate([v, R[i].mean(0)[None]])
            for j in range(n): a, b_ = i * n + j, i * n + (j + 1) % n; f.append(([m, b_, a, a] if (i == 0) != flip else [m, a, b_, b_]))
    return v, np.array(f)
def soleplate(z_a, z_b, y0, y1, grow, n=26):
    out = []; zs = np.linspace(z_a, z_b, n); w = np.interp((zs - z0) / (z1 - z0), zz, hw) * 1.0 + grow; cx = an[0] + np.interp((zs - z0) / (z1 - z0), zz, bend); per = np.concatenate([np.stack([cx + w, zs], 1), np.stack([cx - w, zs], 1)[::-1]]); return per
parts = {}
A = tube(rows); B_ = tube(foot, True, True)
def slab(per, ytop, ybot): # closed outline extruded
    n = len(per); lt = ytop(per[:, 1]); lb = ybot(per[:, 1]); v = np.concatenate([np.stack([per[:, 0], lt, per[:, 1]], 1), np.stack([per[:, 0], lb, per[:, 1]], 1)]); f = [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]; h = n // 2
    for i in range(h - 1): f.append([i, i + 1, n - 2 - i, n - 1 - i]); f.append([n + n - 1 - i, n + n - 2 - i, n + i + 1, n + i])
    return v, np.array(f)
lf = lambda z: np.interp((z - z0) / (z1 - z0), zz, lift) + sole + .006
S1 = slab(soleplate(z0 + .012, z1 + .002, 0, 0, .004), lf, lambda z: lf(z) - .0065); H1 = slab(soleplate(z0 + .008, z0 + .066, 0, 0, .001, 8), lambda z: lf(z) - .004, lambda z: np.zeros_like(z) - .012 + 0 * z)
def join(L): 
    o = 0; v, f, g = [], [], []
    for k, (a, b_) in enumerate(L): v.append(a); f.append(b_ + o); g.append(np.full(len(a), k)); o += len(a)
    return np.concatenate(v), np.concatenate(f), np.concatenate(g)
v, f, g = join([A, B_, S1, H1]); ft = tri(f); ft = ft[(ft[:, 0] != ft[:, 1]) & (ft[:, 1] != ft[:, 2]) & (ft[:, 0] != ft[:, 2])]
# facing outward
def outward(v, f, g):
    f = f.copy(); 
    for k in range(4):
        m = g[f[:, 0]] == k; q = v[f[m]]; c = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); mid = q.mean(1); ce = v[g == k].mean(0); 
        if k == 0: ce = np.stack([np.full(len(mid), an[0]), mid[:, 1], np.full(len(mid), an[2])], 1)
        if (c * (mid - ce)).sum() < 0: f[m] = f[m][:, ::-1]
    return f
ft = outward(v, ft, g); I = fit.X.ix; w = np.zeros((len(v), 67)); y = v[:, 1]; kf = np.clip((.13 - y) / .06, 0, 1); kt = np.clip((v[:, 2] - (toe[2] - .015)) / .03, 0, 1) * kf; w[:, I['LeftLeg']] = 1 - kf; w[:, I['LeftFoot']] = kf * (1 - kt); w[:, I['LeftToeBase']] = kf * kt
n = len(v); v2 = v * [-1, 1, 1]; w2 = np.zeros_like(w); 
for q in ('Leg', 'Foot', 'ToeBase'): w2[:, I['Right' + q]] = w[:, I['Left' + q]]
save('boots_m', V=np.concatenate([v, v2]), F=np.concatenate([ft, ft[:, ::-1] + n]), W=np.concatenate([w, w2]), g=np.concatenate([g, g])); print('boots', 2 * n, 2 * len(ft))
