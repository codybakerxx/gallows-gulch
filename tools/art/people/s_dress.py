from sew import *
b = load('body_f'); V, W, F = b['V'], b['W'], b['F']; sh = load('shirt_f'); P = fit.REF[1]; y0 = 1.075
keep = (V[:, 1] > y0 - .0) & (V[:, 1] < y0 + .07) & (b['arm'] < .02); f, (v, w), u = sub(F[keep[F].all(1)], V, W); v = v + vnormals(v, f) * .012
lp = min(loops(f), key=lambda l: v[l][:, 1].mean()); H = y0 - .035; n = 44
def ring(t):
    def g(P0):
        d = P0 - [0, 0, .012]; th = np.arctan2(d[:, 2], d[:, 0]); r = np.hypot(d[:, 0], d[:, 2]); rr = r + (.02 + .20 * t ** .75) + .012 * min(1, t * 5) * np.sin(th * 20); q = P0.copy(); q[:, 0] = np.cos(th) * rr; q[:, 2] = np.sin(th) * rr * .96 + .012 - .03 * t; k = min(1, t * 10); q[:, 1] = P0[:, 1] * (1 - k) + (y0 - H * t) * k; return q
    return g
o = np.zeros(len(v)); X_ = np.concatenate([w, o[:, None]], 1); n0 = len(v); nr = 34
# more columns than the body has, for pleats
def dens(v, f, X_): return subdiv(v, f, X_, 1)
v, f, X_ = dens(v, f, X_); lp = min(loops(f), key=lambda l: v[l][:, 1].mean()); n0 = len(v); v, f, X_ = extrude(v, f, X_, lp, [ring((k + 1) / nr) for k in range(nr)]); X_[n0:, -1] = np.repeat((np.arange(nr) + 1) / nr, len(lp)); print(len(lp), 'columns')
w, sk = X_[:, :-1], X_[:, -1]; pin = np.where(sk < .02, 1.0, 0)
R = drape('skirt', v, f, pin, V, F, frames=50, shrink=-.03, bend=.8, tens=15, mass=.35, thick=.006, selfd=.004)
save('skirt_f', V=R, F=f, W=w, sk=sk, V0=v)
