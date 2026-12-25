from sew import *
b = load('body_m'); V, W, F, arm, at, L = b['V'], b['W'], b['F'], b['arm'], b['at'], b['L']; sh = load('shirt_m'); tr = load('trousers_m'); ve = load('vest_m'); P = fit.REF[1]; neck = P['Neck']
cuff = L + .012; ny = V[:, 1] - (neck[1] + .012) + (V[:, 2] - neck[2]) * .42; y0 = 1.0
keep = (V[:, 1] > y0 - .06) & ((ny < 0) | (np.abs(V[:, 0]) > .1) | (arm > .5)) & (at < cuff + .05) & (b['leg'] < .97) | ((arm > .5) & (at < cuff + .05))
f, (v, w, a, ar), u = sub(F[keep[F].all(1)], V, W, at, arm); fix = np.zeros(len(v), bool); fix[np.unique(boundary(f))] = True
v = even(v, f, bvh(V, F), np.full(len(v), .018), 40, 8, fix)
v, f, X_ = quads(v, f, 3000, np.concatenate([w, a[:, None], ar[:, None]], 1)); v, f, X_ = subdiv(v, f, X_, 1); a, ar = X_[:, -2], X_[:, -1]
v, f, X_ = trim(v, f, X_, np.where((ar > .5), cuff - a, .1)); v, f, X_ = trim(v, f, X_, np.where(X_[:, -1] < .5, v[:, 1] - y0, .1))
X_ = np.concatenate([X_, np.zeros((len(v), 1))], 1); lp = min(loops(f), key=lambda l: abs(v[l][:, 1].mean() - y0)); print([len(l) for l in loops(f)], len(lp)); nr = 48; n0 = len(v)
c0 = np.array([0, 0, .008])
def ring(t):
    def g(P0):
        d = P0 - c0; th = np.arctan2(d[:, 2], d[:, 0]); r = np.hypot(d[:, 0], d[:, 2]); r = r * (1.0 + .50 * t + .05 * min(1, t * 5)) + .014 * min(1, t * 6) + .013 * min(1, t * 3) ** 2 * np.sin(th * 11 + 1.3 * np.sin(th * 2)); q = P0.copy(); q[:, 0] = np.cos(th) * r; q[:, 2] = c0[2] + np.sin(th) * r * (1 + .14 * t); q[:, 1] = y0 - .70 * t; return q
    return g
v, f, X_ = extrude(v, tri(f), X_, lp, [ring((k + 1) / nr) for k in range(nr)]) if False else (v, f, X_)
def extr(V, F, W, loop, rings):
    Fq = F; loop = np.array(loop); P0 = V[loop].copy(); n = len(loop); ed = set(map(tuple, edges(F).tolist())); fwd = (int(loop[0]), int(loop[1])) in ed; prev = loop; o = len(V); VV, FF, WW = [V], [F], [W]
    for r in rings:
        VV.append(r(P0)); WW.append(W[loop]); cur = np.arange(o, o + n); o += n; i = np.arange(n); j = (i + 1) % n; q = np.stack([prev[j], prev[i], cur[i], cur[j]], 1) if fwd else np.stack([prev[i], prev[j], cur[j], cur[i]], 1); FF.append(tri(q)); prev = cur
    return np.concatenate(VV), np.concatenate(FF), np.concatenate(WW)
v, f, X_ = extr(v, f, X_, lp, [ring((k + 1) / nr) for k in range(nr)]); X_[n0:, -1] = np.repeat((np.arange(nr) + 1) / nr, len(lp))
# clear of the vest and trousers before the cloth is let go
N = vnormals(v, f); y = v[:, 1]; sl = np.clip((X_[:, -3] - .02) / .06, 0, 1) * X_[:, -2]; up = X_[:, -1] < .01
v = v + N * np.where(up, .010 * (1 - sl) + sl * (.014 + .010 * np.clip((X_[:, -3] - .1) / .3, 0, 1)), 0)[:, None]; z = v[:, 2]; x = v[:, 0]
wid = np.interp(y, [.30, .95, 1.10, 1.28, 1.40, 1.47], [.085, .050, .040, .046, .064, .075]); neckl = -(y - (neck[1] + .012) + (z - neck[2]) * .42)
v, f, X_ = trim(v, f, X_, np.where(z > c0[2] + .02, np.abs(x) - wid, .1)); y, z, x = v.T[1], v.T[2], v.T[0]
nk = -(y - (neck[1] + .012) + (z - neck[2]) * .42); v, f, X_ = trim(v, f, X_, np.where((np.abs(x) < .12) & (y > 1.4), nk, .1)); y = v[:, 1]
ws = np.exp(-((v[:, 1] - 1.0) / .05) ** 2) * (X_[:, -2] < .3); Aj = adj(f, len(v)); dg = np.asarray(Aj.sum(1)).ravel()[:, None]
for _ in range(30): v = v + (Aj @ v / dg - v) * (ws[:, None] * .5)
y = v[:, 1]
print('coat', len(v), len(f), [len(l) for l in loops(f)])
w, a, ar, sk = X_[:, :-3], X_[:, -3], X_[:, -2], X_[:, -1]; pin = np.where((y > 1.452) & (ar < .35), 1.0, 0)
R = drape('coat', v, f, pin, V, F, others=[(tr['V'], tr['F']), (ve['V'], ve['F']), (sh['V'], sh['F'])], frames=40, shrink=-.03, bend=1.2, tens=20, mass=.5, thick=.004, selfd=0, fric=12)
save('coat_m', V=R, F=f, W=w, at=a, arm=ar, sk=sk, V0=v)
